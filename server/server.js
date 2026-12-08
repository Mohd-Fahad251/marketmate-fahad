/**
 * server.js - Express app: serves the pages and exposes the /api routes.
 * Run with:  npm start   ->  http://localhost:3000
 */
require('dotenv').config(); // loads GEMINI_API_KEY from the .env file
const path = require('path');
const express = require('express');
const store = require('./store');
const ai = require('./gemini');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = path.join(__dirname, '..');

app.use(express.json({ limit: '100kb' }));

/* ---------- Static files ----------
 * We only expose the styles/ and scripts/ folders and the HTML pages,
 * so data/, server/ and .env are never downloadable. */
app.use('/styles', express.static(path.join(ROOT, 'styles')));
app.use('/scripts', express.static(path.join(ROOT, 'scripts')));
const PAGES = ['index', 'profile', 'products', 'content', 'planner', 'segments', 'analytics'];
app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'index.html')));
PAGES.forEach((p) => app.get(`/${p}.html`, (req, res) => res.sendFile(path.join(ROOT, `${p}.html`))));

/* ---------- Helpers ---------- */
// Catches errors from async route handlers and sends them to the error handler.
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
// Trim and limit text coming from the browser.
const clean = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const bad = (res, message) => res.status(400).json({ error: message });
const nextId = (list) => list.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;

const PLATFORMS = ['Instagram', 'Facebook', 'WhatsApp', 'X'];
const TONES = ['Friendly', 'Professional', 'Playful', 'Urgent'];

// Business + products, used as context for AI prompts.
async function getContext() {
  const [businesses, products] = await Promise.all([store.read('businesses'), store.read('products')]);
  return { business: businesses[0] || {}, products };
}
async function findProduct(id) {
  const { business, products } = await getContext();
  return { business, products, product: products.find((p) => p.id === Number(id)) };
}

/* ---------- Status ---------- */
app.get('/api/status', (req, res) => {
  res.json({ mock: !ai.hasKey(), model: ai.MODEL });
});

/* ---------- Business profile (one business only) ---------- */
app.get('/api/business', wrap(async (req, res) => {
  const list = await store.read('businesses');
  res.json(list[0] || {});
}));

app.post('/api/business', wrap(async (req, res) => {
  const b = req.body;
  const business = {
    id: 1,
    name: clean(b.name, 100), type: clean(b.type, 50), location: clean(b.location, 100),
    email: clean(b.email, 100), phone: clean(b.phone, 30),
    description: clean(b.description, 600), targetAudience: clean(b.targetAudience, 300)
  };
  if (!business.name) return bad(res, 'Business name is required.');
  if (business.email && !/^\S+@\S+\.\S+$/.test(business.email)) return bad(res, 'Please enter a valid email.');
  await store.write('businesses', [business]);
  res.json(business);
}));

/* ---------- Products ---------- */
app.get('/api/products', wrap(async (req, res) => {
  res.json(await store.read('products'));
}));

app.post('/api/products', wrap(async (req, res) => {
  const b = req.body;
  const price = Number(b.price);
  if (!clean(b.name)) return bad(res, 'Product name is required.');
  if (!clean(b.category)) return bad(res, 'Category is required.');
  if (!Number.isFinite(price) || price < 0) return bad(res, 'Price must be a number (₹).');
  let created;
  await store.update('products', (list) => {
    created = { id: nextId(list), name: clean(b.name, 80), category: clean(b.category, 50), price, description: clean(b.description, 400) };
    return [...list, created];
  });
  res.status(201).json(created);
}));

/* ---------- Campaigns ---------- */
app.get('/api/campaigns', wrap(async (req, res) => {
  res.json(await store.read('campaigns'));
}));

app.post('/api/campaigns', wrap(async (req, res) => {
  const b = req.body;
  if (!clean(b.name)) return bad(res, 'Campaign name is required.');
  let created;
  await store.update('campaigns', (list) => {
    created = {
      id: nextId(list), name: clean(b.name, 120), platform: clean(b.platform, 30) || 'Instagram',
      product: clean(b.product, 80), audience: clean(b.audience, 200),
      description: clean(b.description, 800), budget: clean(b.budget, 30),
      status: 'draft', createdAt: new Date().toISOString(),
      results: { reach: 0, clicks: 0, conversions: 0, revenue: 0 }
    };
    return [...list, created];
  });
  res.status(201).json(created);
}));

/* ---------- Analytics ---------- */
app.get('/api/analytics', wrap(async (req, res) => {
  const analytics = await store.read('analytics', { kpis: {}, monthly: [] });
  const campaigns = await store.read('campaigns');
  // "Active campaigns" is calculated from the real campaign list.
  analytics.kpis.activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  res.json(analytics);
}));

/* ---------- AI routes ---------- */
app.post('/api/ai/captions', wrap(async (req, res) => {
  const { productId, platform, tone } = req.body;
  if (!PLATFORMS.includes(platform)) return bad(res, 'Choose a platform.');
  if (!TONES.includes(tone)) return bad(res, 'Choose a tone.');
  const { business, product } = await findProduct(productId);
  if (!product) return bad(res, 'Choose a product first.');
  res.json(await ai.captions({ business, product, platform, tone }));
}));

app.post('/api/ai/campaigns', wrap(async (req, res) => {
  const audience = clean(req.body.audience, 200);
  if (!audience) return bad(res, 'Describe your audience.');
  const { business, product } = await findProduct(req.body.productId);
  if (!product) return bad(res, 'Choose a product first.');
  res.json(await ai.campaigns({ business, product, audience }));
}));

app.post('/api/ai/segments', wrap(async (req, res) => {
  const { business, products } = await getContext();
  if (!business.name) return bad(res, 'Save your business profile first.');
  res.json(await ai.segments({ business, products }));
}));

app.post('/api/ai/offers', wrap(async (req, res) => {
  const { business, products } = await getContext();
  const segs = Array.isArray(req.body.segments) ? req.body.segments.slice(0, 3) : [];
  if (!segs.length) return bad(res, 'Find customer segments first.');
  res.json(await ai.offers({ business, products, segments: segs }));
}));

app.post('/api/ai/improve', wrap(async (req, res) => {
  const { business } = await getContext();
  const campaigns = await store.read('campaigns');
  const { monthly } = await store.read('analytics', { monthly: [] });
  res.json(await ai.improve({ business, campaigns, monthly }));
}));

/* ---------- Errors ---------- */
app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`MarketMate AI running at http://localhost:${PORT}`);
  console.log(ai.hasKey() ? `AI: Gemini (${ai.MODEL})` : 'AI: MOCK mode (add GEMINI_API_KEY to .env for real AI)');
});
