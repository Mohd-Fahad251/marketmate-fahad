// profile.js - load and save the business profile
import { get, post, toast, setLoading, showStatus } from './api.js';
import { pageLoad, stagger } from './animations.js';

showStatus();
pageLoad();
stagger('.profile-card', { delay: 0.3 });

const form = document.getElementById('profileForm');
const button = form.querySelector('button[type="submit"]');

// Fill the form with the saved profile.
async function load() {
  try {
    const business = await get('/business');
    for (const [key, value] of Object.entries(business)) {
      if (form.elements[key]) form.elements[key].value = value;
    }
  } catch (err) { toast(err.message, 'error'); }
}

// Save the form.
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  setLoading(button, true, 'Saving…');
  try {
    await post('/business', data);
    toast('Profile saved ✓');
  } catch (err) {
    toast(err.message, 'error');
  } finally { setLoading(button, false); }
});

load();
