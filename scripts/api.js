/**
 * api.js - shared helpers used by every page.
 * Talks to the Express server and has a few small UI helpers.
 */

// Call the server. Returns parsed JSON or throws an Error with a friendly message.
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}
export const get = (path) => api(path);
export const post = (path, body) => api(path, { method: 'POST', body });

// Format a number as Indian rupees: 74160 -> ₹74,160
export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

// Escape text before putting it in innerHTML (prevents HTML injection).
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// Small message at the bottom of the screen.
export function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// Disable a button and show a spinner while waiting for the server.
export function setLoading(button, loading, text = 'Working…') {
  if (loading) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span> ${esc(text)}`;
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.label || button.innerHTML;
  }
}

// Fill a <select> with the saved products.
export async function fillProductSelect(select) {
  const products = await get('/products');
  select.innerHTML = products.length
    ? products.map((p) => `<option value="${p.id}">${esc(p.name)} (${money(p.price)})</option>`).join('')
    : '<option value="">Add a product first</option>';
  return products;
}

// Show "Mock AI" or "Gemini live" badge in the top bar.
export async function showStatus() {
  const badge = document.getElementById('aiBadge');
  if (!badge) return;
  try {
    const { mock, model } = await get('/status');
    badge.textContent = mock ? 'Mock AI' : `Gemini live`;
    badge.title = mock ? 'No GEMINI_API_KEY found: showing built-in sample answers' : `Using ${model}`;
    badge.classList.add(mock ? 'mock' : 'live');
  } catch { badge.hidden = true; }
}

// Tell the user when an AI answer came from the built-in samples.
export function noteMock(isMock) {
  if (isMock) toast('Showing sample AI answers (no Gemini key set).', 'ok');
}
