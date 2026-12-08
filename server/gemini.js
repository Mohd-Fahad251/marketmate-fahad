/**
 * gemini.js - all AI logic lives here.
 *
 * - Calls Google Gemini (server side only, the key never reaches the browser).
 * - Asks for JSON, validates the shape, retries once if it is wrong.
 * - If there is no API key (or Gemini keeps failing) we return MOCK data,
 *   so the app always works.
 *
 * Every public function returns { data, mock } where `mock` is true when the
 * built-in sample answer was used.
 */
const MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

const hasKey = () => {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  return key !== '' && key !== 'your_api_key_here';
};

/* ------------------------------------------------------------------ *
 * 1. Talking to Gemini
 * ------------------------------------------------------------------ */
async function callGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      // responseMimeType asks Gemini to answer with pure JSON
      generationConfig: { responseMimeType: 'application/json', temperature: 0.8 }
    })
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const body = await res.json();
  const text = body.candidates?.[0]?.content?.parts?.[0]?.text || '';
  // Remove ```json fences in case the model adds them anyway.
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

/**
 * Ask Gemini, validate, retry once, then fall back to mock data.
 * @param prompt   text sent to the model
 * @param validate function(json) -> true if the JSON has the shape we need
 * @param mock     function() -> sample data with the same shape
 */
async function askAI(prompt, validate, mock) {
  if (!hasKey()) return { data: mock(), mock: true };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const retryNote = attempt === 2
        ? '\n\nIMPORTANT: your previous answer was invalid. Reply with ONLY valid JSON in the exact shape requested.'
        : '';
      const json = await callGemini(prompt + retryNote);
      if (validate(json)) return { data: json, mock: false };
      console.warn(`[gemini] attempt ${attempt}: JSON did not match the expected shape`);
    } catch (err) {
      console.warn(`[gemini] attempt ${attempt} failed: ${err.message}`);
    }
  }
  console.warn('[gemini] giving up, using mock response');
  return { data: mock(), mock: true };
}

/* ------------------------------------------------------------------ *
 * 2. Small helpers
 * ------------------------------------------------------------------ */
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isList = (v, n) => Array.isArray(v) && v.length === n;
const city = (b) => (b.location || 'your city').split(',')[0].trim();
const slug = (s) => String(s).replace(/[^a-z0-9]/gi, '');

// Text that tells the model who the business is.
function describe(b) {
  return `Business: ${b.name || 'a small business'} (${b.type || 'small business'}) in ${b.location || 'India'}.
About: ${b.description || 'n/a'}
Target audience: ${b.targetAudience || 'local customers'}
Currency: Indian rupee (₹).`;
}

/* ------------------------------------------------------------------ *
 * 3. Captions
 * ------------------------------------------------------------------ */
const CAPTION_TEMPLATES = {
  Friendly: [
    'Hey {city}! ✨ Meet our {n} — made with care at {b} and just ₹{p}. Come say hi, we saved you a spot!',
    'Treat yourself today 💜 The {n} at {b} is waiting for you. Tag a friend who deserves one too!',
    'Small business, big heart! Every {n} you pick up supports a local team right here in {city}. Thank you for being the best part of {b}.'
  ],
  Professional: [
    'Introducing the {n} from {b}. Consistent quality, priced at ₹{p}. Visit us in {city} today.',
    'At {b}, we put care into every {n}. Experience the difference for ₹{p}.',
    'Looking for a reliable choice in {city}? Our {n} is crafted to a high standard. Order or visit {b} today.'
  ],
  Playful: [
    'Plot twist: your day just got better 🎉 The {n} is here for ₹{p}. You are welcome!',
    'Roses are red, our {n} is great, grab one at {b} before it is too late 😉',
    'Warning: side effects of our {n} may include big smiles and repeat visits 😄 Find us in {city}!'
  ],
  Urgent: [
    '⏰ Today only at {b}: grab the {n} for ₹{p}. Once it is gone, it is gone!',
    'Do not miss out! Limited {n} available at {b} in {city}. Come in before they sell out.',
    'Last call! 🔥 Our {n} is flying off the shelves. Get yours at ₹{p}.'
  ]
};

function mockCaptions({ business, product, platform, tone }) {
  const templates = CAPTION_TEMPLATES[tone] || CAPTION_TEMPLATES.Friendly;
  const tags = [`#${slug(product.name)}`, `#${slug(city(business))}`, '#ShopLocal'];
  return {
    captions: templates.map((t) => {
      let text = t
        .replaceAll('{n}', product.name).replaceAll('{b}', business.name || 'our store')
        .replaceAll('{p}', product.price).replaceAll('{city}', city(business));
      if (platform === 'WhatsApp') text += '\n\nReply YES to order, or drop by today!';
      if (platform === 'X') text = text.slice(0, 240);
      return { text, hashtags: platform === 'WhatsApp' ? [] : tags };
    })
  };
}

function captions({ business, product, platform, tone }) {
  const prompt = `You are a marketing copywriter for small businesses.
${describe(business)}
Product: ${product.name} (${product.category}), price ₹${product.price}. ${product.description || ''}
Write exactly 3 different ${platform} captions in a ${tone} tone.
Rules: respect the style of ${platform}${platform === 'X' ? ' (max 270 characters)' : ''}${platform === 'WhatsApp' ? ' (no hashtags, include a clear call to action)' : ''}.
Reply with JSON only: {"captions":[{"text":"...","hashtags":["#..."]}]}`;
  return askAI(
    prompt,
    (j) => j && isList(j.captions, 3) && j.captions.every((c) => isStr(c.text)),
    () => mockCaptions({ business, product, platform, tone })
  );
}

/* ------------------------------------------------------------------ *
 * 4. Campaign ideas
 * ------------------------------------------------------------------ */
function mockIdeas({ business, product, audience }) {
  return {
    ideas: [
      {
        title: `${product.name} Taste Challenge`, platform: 'Instagram', budget: '₹2,000',
        concept: `Invite ${audience} to try the ${product.name} and post a photo with your hashtag. One lucky winner each week gets a free one.`,
        hook: `Think you know your favourite ${product.category.toLowerCase()}? Prove it.`
      },
      {
        title: 'Regulars-Only Bundle', platform: 'WhatsApp', budget: '₹500',
        concept: `Send a WhatsApp broadcast to past customers with a limited-time bundle that includes the ${product.name}.`,
        hook: `A little thank-you from ${business.name} — just for our regulars.`
      },
      {
        title: 'Meet the Makers', platform: 'Facebook', budget: '₹1,500',
        concept: `Share a short behind-the-scenes video of how the ${product.name} is made, and boost it to people near ${city(business)}.`,
        hook: 'Ever wondered how it is made? Come take a look.'
      }
    ]
  };
}

function campaigns({ business, product, audience }) {
  const prompt = `You are a marketing strategist for small businesses with small budgets.
${describe(business)}
Product: ${product.name} (${product.category}), ₹${product.price}.
Campaign audience: ${audience}
Suggest exactly 3 low-cost campaign ideas. Reply with JSON only:
{"ideas":[{"title":"...","platform":"Instagram|Facebook|WhatsApp|X","concept":"2 sentences","hook":"one catchy line","budget":"e.g. ₹1,500"}]}`;
  return askAI(
    prompt,
    (j) => j && isList(j.ideas, 3) && j.ideas.every((i) => isStr(i.title) && isStr(i.concept) && isStr(i.hook) && isStr(i.platform)),
    () => mockIdeas({ business, product, audience })
  );
}

/* ------------------------------------------------------------------ *
 * 5. Customer segments
 * ------------------------------------------------------------------ */
function mockSegments({ business }) {
  return {
    segments: [
      { name: 'Office Regulars', traits: ['Age 25–40', `Works near ${city(business)} centre`, 'Visits on weekday mornings', 'Values speed and quality'], estimatedReach: 4200 },
      { name: 'College Crowd', traits: ['Age 18–24', 'Budget-conscious', 'Loves sharing on Instagram', 'Visits in groups'], estimatedReach: 6800 },
      { name: 'Weekend Families', traits: ['Age 30–50', 'Visits Saturday and Sunday', 'Likes group-friendly deals', 'Trusts word of mouth'], estimatedReach: 3100 }
    ]
  };
}

function segments({ business, products }) {
  const list = products.map((p) => `${p.name} (₹${p.price})`).join(', ') || 'n/a';
  const prompt = `You are a customer research analyst for small businesses.
${describe(business)}
Products: ${list}
Find exactly 3 distinct customer segments. Reply with JSON only:
{"segments":[{"name":"...","traits":["4 short traits"],"estimatedReach":1234}]}
estimatedReach is a realistic number of local people reachable (integer).`;
  return askAI(
    prompt,
    (j) => j && isList(j.segments, 3) && j.segments.every((s) => isStr(s.name) && Array.isArray(s.traits) && Number(s.estimatedReach) > 0),
    () => mockSegments({ business })
  );
}

/* ------------------------------------------------------------------ *
 * 6. Promotional offers
 * ------------------------------------------------------------------ */
function mockOffers({ business, products, segments: segs }) {
  const [a, b] = products;
  const s1 = segs[0]?.name || 'Office Regulars';
  const s2 = segs[1]?.name || 'College Crowd';
  return {
    offers: [
      {
        title: a && b ? `Combo: ${a.name} + ${b.name}` : 'Morning Combo',
        description: a && b ? `Get the ${a.name} and ${b.name} together at ₹${Math.round((a.price + b.price) * 0.85)} (15% off).` : 'Bundle two best-sellers at 15% off.',
        rationale: `${s1} want a quick, good-value routine. A bundle raises the basket size without cutting prices on single items.`
      },
      {
        title: 'Bring-a-Friend Day',
        description: `Show this offer at ${business.name} and bring a friend: the second item is half price on weekdays.`,
        rationale: `${s2} visit in groups and share on social media, so this brings new customers through word of mouth at low cost.`
      }
    ]
  };
}

function offers({ business, products, segments: segs }) {
  const prompt = `You are a promotions expert for small businesses.
${describe(business)}
Products: ${products.map((p) => `${p.name} (₹${p.price})`).join(', ')}
Customer segments: ${segs.map((s) => s.name).join(', ')}
Suggest exactly 2 promotional offers that protect profit margins. Reply with JSON only:
{"offers":[{"title":"...","description":"...","rationale":"why it works for these customers"}]}`;
  return askAI(
    prompt,
    (j) => j && isList(j.offers, 2) && j.offers.every((o) => isStr(o.title) && isStr(o.description) && isStr(o.rationale)),
    () => mockOffers({ business, products, segments: segs })
  );
}

/* ------------------------------------------------------------------ *
 * 7. Campaign improvement suggestions
 * ------------------------------------------------------------------ */
function mockImprove({ campaigns: list }) {
  // conversion rate = conversions / clicks
  const rate = (c) => (c.results.clicks ? c.results.conversions / c.results.clicks : 0);
  const withResults = list.filter((c) => c.results && c.results.clicks > 0).sort((a, b) => rate(b) - rate(a));
  const best = withResults[0];
  const worst = withResults[withResults.length - 1];
  return {
    suggestions: [
      {
        title: best ? `Repeat what worked in "${best.name}"` : 'Run your first campaign',
        detail: best
          ? `It converts ${(rate(best) * 100).toFixed(1)}% of clicks on ${best.platform}. Reuse its offer and creative style in your next campaign.`
          : 'Use the Campaign Planner to save a draft, then launch it and track results here.',
        impact: 'High'
      },
      {
        title: worst && worst !== best ? `Refresh the call-to-action in "${worst.name}"` : 'Test two versions of one caption',
        detail: 'Try a clearer call to action (for example "Order on WhatsApp today") and compare it with the current one for a week.',
        impact: 'Medium'
      },
      {
        title: 'Follow up with past customers on WhatsApp',
        detail: 'A short message with a small reward brings repeat visits at almost no cost compared with paid ads.',
        impact: 'Medium'
      }
    ]
  };
}

function improve({ business, campaigns: list, monthly }) {
  const prompt = `You are a marketing analyst for small businesses.
${describe(business)}
Campaign results (JSON): ${JSON.stringify(list.map((c) => ({ name: c.name, platform: c.platform, status: c.status, results: c.results })))}
Monthly trend (JSON): ${JSON.stringify(monthly)}
Give exactly 3 specific, practical suggestions to improve campaign performance. Reply with JSON only:
{"suggestions":[{"title":"...","detail":"1-2 sentences","impact":"High|Medium|Low"}]}`;
  return askAI(
    prompt,
    (j) => j && Array.isArray(j.suggestions) && j.suggestions.length >= 1 && j.suggestions.every((s) => isStr(s.title) && isStr(s.detail)),
    () => mockImprove({ campaigns: list })
  );
}

module.exports = { hasKey, MODEL, captions, campaigns, segments, offers, improve };
