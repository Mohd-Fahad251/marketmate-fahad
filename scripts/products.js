// products.js - add products and list them
import { get, post, esc, money, toast, setLoading, showStatus } from './api.js';
import { pageLoad, stagger, popIn } from './animations.js';

showStatus();
pageLoad();

const form = document.getElementById('productForm');
const list = document.getElementById('productList');
const button = form.querySelector('button[type="submit"]');

// HTML for one product card.
const itemHtml = (p) => `
  <article class="card product-item" data-id="${p.id}">
    <div>
      <h3>${esc(p.name)}</h3>
      <span class="badge">${esc(p.category)}</span>
      <p>${esc(p.description) || 'No description yet.'}</p>
    </div>
    <div class="price">${money(p.price)}</div>
  </article>`;

async function load() {
  try {
    const products = await get('/products');
    list.innerHTML = products.length
      ? products.map(itemHtml).join('')
      : '<div class="empty">No products yet. Add your first one using the form.</div>';
    stagger('.product-item', { delay: 0.3 });
  } catch (err) { toast(err.message, 'error'); }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  setLoading(button, true, 'Adding…');
  try {
    const product = await post('/products', Object.fromEntries(new FormData(form)));
    list.querySelector('.empty')?.remove();
    list.insertAdjacentHTML('beforeend', itemHtml(product));
    popIn(list.lastElementChild);
    form.reset();
    toast('Product added ✓');
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(button, false); }
});

load();
