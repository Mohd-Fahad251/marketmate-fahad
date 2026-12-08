// content.js - generate 3 captions for a product
import { post, esc, toast, setLoading, fillProductSelect, showStatus, noteMock } from './api.js';
import { pageLoad, stagger } from './animations.js';

showStatus();
pageLoad();
stagger('.content-layout > *', { delay: 0.3 });

const form = document.getElementById('captionForm');
const results = document.getElementById('captions');
const productSelect = document.getElementById('product');
const button = form.querySelector('button[type="submit"]');

fillProductSelect(productSelect).catch((err) => toast(err.message, 'error'));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  setLoading(button, true, 'Writing…');
  try {
    const { data: out, mock } = await post('/ai/captions', data);
    results.innerHTML = out.captions.map((c, i) => `
      <article class="card caption-card">
        <div class="caption-head">
          <span class="badge">Option ${i + 1} · ${esc(data.platform)}</span>
          <button class="btn ghost small copy-btn" type="button">Copy</button>
        </div>
        <p class="caption-text">${esc(c.text)}</p>
        <p class="hashtags">${esc((c.hashtags || []).join(' '))}</p>
      </article>`).join('');
    stagger('.caption-card');
    noteMock(mock);
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(button, false); }
});

// One click handler for all "Copy" buttons (event delegation).
results.addEventListener('click', async (event) => {
  const btn = event.target.closest('.copy-btn');
  if (!btn) return;
  const card = btn.closest('.caption-card');
  const text = card.querySelector('.caption-text').textContent + '\n' + card.querySelector('.hashtags').textContent;
  try { await navigator.clipboard.writeText(text.trim()); toast('Caption copied ✓'); }
  catch { toast('Could not copy. Select the text and copy it manually.', 'error'); }
});
