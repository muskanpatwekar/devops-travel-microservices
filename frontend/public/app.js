// ---------- state + helpers ----------
const state = {
  token: localStorage.getItem('token'),
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  wishlist: new Set(),
};
const $ = (s) => document.querySelector(s);
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  const res = await fetch('/api' + path, { ...options, headers });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token) { logout(); throw new Error('Session expired. Log in again.'); }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 2800);
}

function setAuth(token, user) {
  state.token = token; state.user = user;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function logout() {
  state.token = null; state.user = null; state.wishlist = new Set();
  localStorage.removeItem('token'); localStorage.removeItem('user');
  location.hash = '#/'; renderNav(); route();
}

async function loadWishlist() {
  if (!state.token) return;
  try { state.wishlist = new Set(await api('/wishlist')); } catch { /* ignore */ }
}

function renderNav() {
  $('#nav').innerHTML = state.user
    ? `<a href="#/">Destinations</a><a href="#/wishlist">Wishlist</a><a href="#/bookings">My trips</a><span style="color:#cfe3e1">${esc(state.user.name)}</span><button id="logout">Log out</button>`
    : `<a href="#/">Destinations</a><a href="#/login">Log in</a>`;
  const b = $('#logout'); if (b) b.onclick = logout;
}

// ---------- views ----------
async function viewDestinations() {
  app.innerHTML = `<h1>Where to next?</h1><p class="sub">Pick a destination, check what travellers say, and book your dates.</p>
    <div class="bar"><input id="q" placeholder="Search by name or country" aria-label="Search" />
    <select id="cat" aria-label="Category"><option value="">All categories</option></select></div>
    <div id="grid" class="grid"></div>`;
  try {
    const cats = await api('/destinations/categories');
    $('#cat').innerHTML += cats.map((c) => `<option>${esc(c)}</option>`).join('');
  } catch (e) { toast(e.message); }
  const load = async () => {
    const qs = new URLSearchParams({ q: $('#q').value, category: $('#cat').value });
    try { drawGrid(await api('/destinations?' + qs)); } catch (e) { $('#grid').innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
  };
  let t; $('#q').oninput = () => { clearTimeout(t); t = setTimeout(load, 250); };
  $('#cat').onchange = load;
  load();
}

function cardHtml(d) {
  const on = state.wishlist.has(d.id);
  return `<article class="card"><div class="pic" aria-hidden="true">${esc(d.emoji)}</div><div class="body">
    <h3>${esc(d.name)}</h3><div class="meta">${esc(d.country)} · ${esc(d.category)}</div>
    <div class="price">${money(d.price_per_day)} <span class="meta">per person / day</span></div>
    <div class="row"><button class="btn" data-view="${d.id}">View</button>
    <button class="heart ${on ? 'on' : ''}" data-heart="${d.id}" aria-label="${on ? 'Remove from wishlist' : 'Add to wishlist'}">${on ? '♥' : '♡'}</button></div></div></article>`;
}

function drawGrid(list, target = '#grid') {
  const grid = $(target);
  grid.innerHTML = list.length ? list.map(cardHtml).join('') : '<p class="empty">No destinations match.</p>';
  grid.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => openDestination(b.dataset.view)));
  grid.querySelectorAll('[data-heart]').forEach((b) => (b.onclick = () => toggleWish(Number(b.dataset.heart), list, target)));
}

async function toggleWish(id, list, target) {
  if (!state.token) { toast('Log in to save destinations'); location.hash = '#/login'; return; }
  try {
    if (state.wishlist.has(id)) { await api('/wishlist/' + id, { method: 'DELETE' }); state.wishlist.delete(id); }
    else { await api('/wishlist/' + id, { method: 'POST' }); state.wishlist.add(id); }
    if (target === '#wgrid') return viewWishlist();
    drawGrid(list, target);
  } catch (e) { toast(e.message); }
}

async function openDestination(id) {
  const modal = $('#modal');
  try {
    const [d, r] = await Promise.all([api('/destinations/' + id), api('/reviews/destination/' + id)]);
    const today = new Date().toISOString().slice(0, 10);
    modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(d.name)}">
      <h2>${esc(d.emoji)} ${esc(d.name)}, ${esc(d.country)}</h2>
      <p>${esc(d.description)}</p>
      <p class="price">${money(d.price_per_day)} <span class="meta">per person / day</span>
        ${r.count ? `<span class="stars"> ${stars(r.average)}</span> <span class="meta">${r.average.toFixed(1)} from ${r.count} review${r.count > 1 ? 's' : ''}</span>` : '<span class="meta"> No reviews yet</span>'}</p>
      ${state.token ? `<h3>Book this trip</h3>
      <form id="bookForm" class="stack"><div class="two">
        <label>Start date<input type="date" name="start_date" min="${today}" required /></label>
        <label>End date<input type="date" name="end_date" min="${today}" required /></label></div>
        <label>Travelers<input type="number" name="travelers" min="1" max="20" value="1" required /></label>
        <div class="meta" id="estimate"></div>
        <button class="btn">Book trip</button></form>` : '<p><a href="#/login" id="loginLink">Log in</a> to book or review.</p>'}
      <h3>Reviews</h3>
      ${r.reviews.map((x) => `<div class="review"><span class="stars">${stars(x.rating)}</span> <strong>${esc(x.user_name)}</strong><div>${esc(x.comment)}</div></div>`).join('') || '<p class="meta">Be the first to review.</p>'}
      ${state.token ? `<form id="reviewForm" class="stack" style="margin-top:12px">
        <label>Rating<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
        <label>Comment<textarea name="comment" rows="2"></textarea></label>
        <button class="btn ghost">Post review</button></form>` : ''}
      <p style="text-align:right"><button class="btn ghost" id="closeModal">Close</button></p></div>`;
    modal.hidden = false;
    $('#closeModal').onclick = () => (modal.hidden = true);
    const ll = $('#loginLink'); if (ll) ll.onclick = () => (modal.hidden = true);

    const form = $('#bookForm');
    if (form) {
      const estimate = () => {
        const f = new FormData(form);
        const days = Math.round((new Date(f.get('end_date')) - new Date(f.get('start_date'))) / 86400000);
        $('#estimate').textContent = days > 0 ? `${days} day(s), estimated total ${money(days * Number(f.get('travelers')) * d.price_per_day)}` : '';
      };
      form.oninput = estimate;
      form.onsubmit = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(form));
        try {
          await api('/bookings', { method: 'POST', body: JSON.stringify({ destination_id: d.id, ...f }) });
          modal.hidden = true; toast('Trip booked'); location.hash = '#/bookings';
        } catch (err) { toast(err.message); }
      };
    }
    const rf = $('#reviewForm');
    if (rf) rf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('/reviews', { method: 'POST', body: JSON.stringify({ destination_id: d.id, ...Object.fromEntries(new FormData(rf)) }) });
        toast('Review posted'); openDestination(id);
      } catch (err) { toast(err.message); }
    };
  } catch (e) { toast(e.message); }
}
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') e.target.hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#modal').hidden = true; });

async function viewWishlist() {
  if (!state.token) { location.hash = '#/login'; return; }
  app.innerHTML = '<h1>Wishlist</h1><p class="sub">Destinations you saved.</p><div id="wgrid" class="grid"></div>';
  try {
    const ids = await api('/wishlist');
    state.wishlist = new Set(ids);
    const all = await api('/destinations');
    const list = ids.map((id) => all.find((d) => d.id === id)).filter(Boolean);
    drawGrid(list, '#wgrid');
    if (!list.length) $('#wgrid').innerHTML = '<p class="empty">Nothing saved yet. Tap the heart on a destination.</p>';
  } catch (e) { toast(e.message); }
}

async function viewBookings() {
  if (!state.token) { location.hash = '#/login'; return; }
  app.innerHTML = '<h1>My trips</h1><p class="sub">Your bookings.</p><div id="list"></div>';
  try {
    const rows = await api('/bookings/my');
    $('#list').innerHTML = rows.length ? rows.map((b) => `<div class="panel"><div>
      <strong>${esc(b.destination_name)}</strong> <span class="tag ${b.status}">${esc(b.status)}</span>
      <div class="meta">${esc(b.start_date.slice(0, 10))} to ${esc(b.end_date.slice(0, 10))} · ${b.travelers} traveler(s) · ${money(b.total_price)}</div></div>
      ${b.status === 'confirmed' ? `<button class="btn danger" data-cancel="${b.id}">Cancel</button>` : ''}</div>`).join('')
      : '<p class="empty">No trips yet. Pick a destination to get started.</p>';
    document.querySelectorAll('[data-cancel]').forEach((btn) => (btn.onclick = async () => {
      try { await api(`/bookings/${btn.dataset.cancel}/cancel`, { method: 'PATCH' }); toast('Booking cancelled'); viewBookings(); }
      catch (e) { toast(e.message); }
    }));
  } catch (e) { toast(e.message); }
}

function viewLogin() {
  let mode = 'login';
  const draw = () => {
    app.innerHTML = `<div class="auth-box"><h1>${mode === 'login' ? 'Log in' : 'Create account'}</h1>
      <form id="authForm" class="stack">
        ${mode === 'register' ? '<label>Name<input name="name" required /></label>' : ''}
        <label>Email<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" minlength="6" required /></label>
        <button class="btn">${mode === 'login' ? 'Log in' : 'Sign up'}</button></form>
      <p class="meta">${mode === 'login' ? 'New here?' : 'Already have an account?'}
        <a href="#" id="switch">${mode === 'login' ? 'Create an account' : 'Log in'}</a></p></div>`;
    $('#switch').onclick = (e) => { e.preventDefault(); mode = mode === 'login' ? 'register' : 'login'; draw(); };
    $('#authForm').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const data = await api('/auth/' + mode, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
        setAuth(data.token, data.user); await loadWishlist(); renderNav(); location.hash = '#/';
      } catch (err) { toast(err.message); }
    };
  };
  draw();
}

// ---------- router ----------
function route() {
  $('#modal').hidden = true;
  const h = location.hash || '#/';
  if (h.startsWith('#/login')) return viewLogin();
  if (h.startsWith('#/wishlist')) return viewWishlist();
  if (h.startsWith('#/bookings')) return viewBookings();
  return viewDestinations();
}
window.addEventListener('hashchange', route);
(async () => { await loadWishlist(); renderNav(); route(); })();

// ---------- AI assistant chat ----------
async function ask(message) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  const r = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({ message }),
  });
  return (await r.json()).reply;
}

const chatMsgs = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');

function addChat(who, text) {
  const div = document.createElement('div');
  div.style.margin = '6px 0';
  div.textContent = who + ': ' + text;
  chatMsgs.appendChild(div);
  chatMsgs.scrollTop = chatMsgs.scrollHeight;
}

async function sendChat() {
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  addChat('You', text);
  addChat('Assistant', '...thinking');
  try {
    const reply = await ask(text);
    chatMsgs.lastChild.textContent = 'Assistant: ' + reply;
  } catch (e) {
    chatMsgs.lastChild.textContent = 'Assistant: something went wrong.';
  }
}

document.getElementById('chat-send').addEventListener('click', sendChat);
chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChat(); });
