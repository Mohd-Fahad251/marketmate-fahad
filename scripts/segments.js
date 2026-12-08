// segments.js - find 3 customer segments, then suggest 2 offers
import { post, esc, toast, setLoading, showStatus, noteMock } from './api.js';
import { pageLoad, stagger, countUp } from './animations.js';

showStatus();
pageLoad();

const segBtn = document.getElementById('segmentsBtn');
const offerBtn = document.getElementById('offersBtn');
const segBox = document.getElementById('segments');
const offerBox = document.getElementById('offers');
let segments = [];

segBtn.addEventListener('click', async () => {
  setLoading(segBtn, true, 'Analysing…');
  try {
    const { data, mock } = await post('/ai/segments');
    segments = data.segments;
    segBox.innerHTML = segments.map((s) => `
      <article class="card segment-card">
        <h3>${esc(s.name)}</h3>
        <div class="reach" data-reach="${Number(s.estimatedReach)}">0</div>
        <p class="reach-label">estimated people reachable</p>
        <div class="chips">${s.traits.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      </article>`).join('');
    stagger('.segment-card');
    segBox.querySelectorAll('.reach').forEach((el) => countUp(el, Number(el.dataset.reach)));
    offerBtn.disabled = false;
    noteMock(mock);
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(segBtn, false); segBtn.textContent = 'Refresh segments'; }
});

offerBtn.addEventListener('click', async () => {
  setLoading(offerBtn, true, 'Thinking…');
  try {
    const { data } = await post('/ai/offers', { segments });
    offerBox.innerHTML = data.offers.map((o) => `
      <article class="card offer-card">
        <h3>${esc(o.title)}</h3>
        <p>${esc(o.description)}</p>
        <p class="why"><strong>Why it works:</strong> ${esc(o.rationale)}</p>
      </article>`).join('');
    stagger('.offer-card');
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(offerBtn, false); }
});
