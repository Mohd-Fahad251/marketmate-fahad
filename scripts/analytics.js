// analytics.js - KPI counters, trend chart and AI suggestions
import { get, post, esc, toast, setLoading, showStatus, noteMock } from './api.js';
import { pageLoad, stagger, countUp, reveal, reduced } from './animations.js';

showStatus();
pageLoad();

/* ---- 1. KPI cards: animated counters ---- */
function drawKpis(k) {
  countUp(document.getElementById('kpiReach'), k.totalReach, { scroll: true });
  countUp(document.getElementById('kpiRate'), k.conversionRate, { suffix: '%', decimals: 2, scroll: true });
  countUp(document.getElementById('kpiRevenue'), k.revenue, { prefix: '₹', scroll: true });
  countUp(document.getElementById('kpiActive'), k.activeCampaigns, { scroll: true });
  stagger('.kpi', { delay: 0.3 });
}

/* ---- 2. Line chart (Chart.js) ---- */
function drawChart(monthly) {
  Chart.defaults.color = '#a09db8';
  Chart.defaults.font.family = "'DM Sans', system-ui, sans-serif";
  const ctx = document.getElementById('trendChart').getContext('2d');

  // soft gradient under the reach line
  const fill = ctx.createLinearGradient(0, 0, 0, 340);
  fill.addColorStop(0, 'rgba(139, 92, 246, 0.35)');
  fill.addColorStop(1, 'rgba(139, 92, 246, 0)');

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: monthly.map((m) => m.month),
      datasets: [
        { label: 'Reach', data: monthly.map((m) => m.reach), borderColor: '#8b5cf6', backgroundColor: fill, fill: true, tension: 0.4, yAxisID: 'y', pointRadius: 4 },
        { label: 'Revenue (₹)', data: monthly.map((m) => m.revenue), borderColor: '#2dd4bf', tension: 0.4, yAxisID: 'y1', pointRadius: 4 },
        { label: 'Conversions', data: monthly.map((m) => m.conversions), borderColor: '#f9a8d4', borderDash: [6, 4], tension: 0.4, yAxisID: 'y2', pointRadius: 3 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      // animation is switched off for visitors who prefer reduced motion
      animation: reduced ? false : { duration: 1600, easing: 'easeOutQuart' },
      plugins: { legend: { labels: { usePointStyle: true } } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.06)' } },
        y: { position: 'left', grid: { color: 'rgba(255,255,255,0.06)' }, title: { display: true, text: 'Reach' } },
        y1: { position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'Revenue (₹)' } },
        y2: { display: false } // hidden axis so conversions use their own scale
      }
    }
  });
}

/* ---- 3. AI improvement suggestions ---- */
const sugBox = document.getElementById('suggestions');
const sugBtn = document.getElementById('improveBtn');

async function loadSuggestions() {
  setLoading(sugBtn, true, 'Analysing…');
  try {
    const { data, mock } = await post('/ai/improve');
    sugBox.innerHTML = data.suggestions.map((s) => `
      <article class="card suggestion">
        <div>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.detail)}</p>
        </div>
        ${s.impact ? `<span class="badge impact">${esc(s.impact)} impact</span>` : ''}
      </article>`).join('');
    stagger('.suggestion');
    noteMock(mock);
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(sugBtn, false); sugBtn.textContent = 'Refresh suggestions'; }
}
sugBtn.addEventListener('click', loadSuggestions);

/* ---- Start ---- */
(async () => {
  try {
    const { kpis, monthly } = await get('/analytics');
    drawKpis(kpis);
    drawChart(monthly);
    reveal('.chart-card');
    loadSuggestions();
  } catch (err) { toast(err.message, 'error'); }
})();
