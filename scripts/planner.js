// planner.js - 3-step campaign planner with animated step transitions
import { post, esc, toast, setLoading, fillProductSelect, showStatus, noteMock, get } from './api.js';
import { pageLoad, stagger, swapStep } from './animations.js';

showStatus();
pageLoad();
stagger('.stepper li, .step-stage', { delay: 0.3 });

const panels = [...document.querySelectorAll('.step-panel')]; // index 0,1,2 = step 1,2,3
const stepItems = [...document.querySelectorAll('#stepper li')];
const ideaForm = document.getElementById('ideaForm');
const productSelect = document.getElementById('product');
const audienceInput = document.getElementById('audience');
const ideasBox = document.getElementById('ideas');
const summary = document.getElementById('savedSummary');

let current = 0;           // which step is showing (0-based)
let selected = { product: null, audience: '' };

// Prefill the audience from the business profile and fill the product list.
(async () => {
  try {
    const [products, business] = await Promise.all([fillProductSelect(productSelect), get('/business')]);
    selected.products = products;
    if (business.targetAudience) audienceInput.value = business.targetAudience;
  } catch (err) { toast(err.message, 'error'); }
})();

// Move to another step with an animation and update the stepper.
async function goTo(index) {
  const direction = index > current ? 1 : -1;
  const from = panels[current];
  current = index;
  stepItems.forEach((li, i) => {
    li.classList.toggle('active', i === index);
    li.classList.toggle('done', i < index);
  });
  await swapStep(from, panels[index], direction);
}

// STEP 1 -> 2: ask the AI for campaign ideas
ideaForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = ideaForm.querySelector('button[type="submit"]');
  const productId = productSelect.value;
  selected.product = (selected.products || []).find((p) => String(p.id) === productId);
  selected.audience = audienceInput.value.trim();
  setLoading(button, true, 'Thinking…');
  try {
    const { data, mock } = await post('/ai/campaigns', { productId, audience: selected.audience });
    ideasBox.innerHTML = data.ideas.map((idea, i) => `
      <article class="card idea-card stagger-item">
        <div class="idea-meta"><span class="badge">${esc(idea.platform)}</span>${idea.budget ? `<span class="badge">${esc(idea.budget)}</span>` : ''}</div>
        <h3>${esc(idea.title)}</h3>
        <p>${esc(idea.concept)}</p>
        <p class="hook">“${esc(idea.hook)}”</p>
        <button class="btn save-btn" type="button" data-index="${i}">Save as draft</button>
      </article>`).join('');
    ideasBox._ideas = data.ideas;   // remember the ideas so Save can find them
    noteMock(mock);
    await goTo(1);
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(button, false); }
});

// STEP 2 -> 3: save the chosen idea as a draft campaign
ideasBox.addEventListener('click', async (event) => {
  const btn = event.target.closest('.save-btn');
  if (!btn) return;
  const idea = ideasBox._ideas[Number(btn.dataset.index)];
  setLoading(btn, true, 'Saving…');
  try {
    const saved = await post('/campaigns', {
      name: idea.title, platform: idea.platform, budget: idea.budget,
      product: selected.product?.name || '', audience: selected.audience,
      description: `${idea.concept} Hook: "${idea.hook}"`
    });
    summary.innerHTML = `
      <h3>${esc(saved.name)}</h3>
      <div class="idea-meta"><span class="badge">${esc(saved.platform)}</span><span class="badge">Draft</span>${saved.budget ? `<span class="badge">${esc(saved.budget)}</span>` : ''}</div>
      <p class="muted" style="margin-top:.75rem">${esc(saved.description)}</p>`;
    await goTo(2);
  } catch (err) {
    toast(err.message, 'error');
    setLoading(btn, false);
  }
});

document.getElementById('backBtn').addEventListener('click', () => goTo(0));
document.getElementById('againBtn').addEventListener('click', () => goTo(0));
