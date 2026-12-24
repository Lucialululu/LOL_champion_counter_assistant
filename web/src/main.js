import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import gsap from 'gsap';
import champions from './champions.json';
import { startGoo } from './goo.js';
import { startMagnets } from './magnetic.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const { dataset, aria, ...rest } = props;
  const n = Object.assign(document.createElement(tag), rest);
  Object.assign(n.dataset, dataset);
  for (const [k, v] of Object.entries(aria ?? {})) n.setAttribute(k === 'role' ? k : `aria-${k}`, v);
  n.append(...kids);
  return n;
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = new Map(champions.map((c) => [c.id, c]));
const plain = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const icon = (c) => el('img', { src: `/icons/${c.id}.webp`, alt: '', width: 48, height: 48 });
const render = (c) => el('img', { src: `/champs/${c.id}.webp`, alt: '', width: c.w, height: c.h });
const preload = (id) => { const i = new Image(); i.src = `/champs/${id}.webp`; return i.decode().catch(() => {}); };

const ROLES = { TOP: 'Top', JGL: 'Jungle', MID: 'Mid', BOT: 'Bot', SUPP: 'Support' };
const ROLE_NOUN = { TOP: 'top', JGL: 'jungle', MID: 'mid', BOT: 'bot', SUPP: 'support' };
const IDLE = ['Jinx', 'Yasuo', 'Ahri', 'Darius', 'Thresh', 'MissFortune', 'Ekko', 'LeeSin'].filter((id) => byId.has(id));

const state = { role: null, enemies: [], allies: [] };
let idle = Math.floor(Math.random() * IDLE.length);

/* Field colour follows the champion on stage. */
function setHue(hue) {
  const root = document.documentElement;
  const from = parseFloat(getComputedStyle(root).getPropertyValue('--hue')) || 0;
  const to = from + ((((hue - from) % 360) + 540) % 360) - 180; // shortest way round
  gsap.to(root, { '--hue': to, duration: calm ? 0 : 0.9, ease: 'power2.out', overwrite: true });
}

/* ---------- Loader ---------- */
const dots = [];
{
  const g = $('#loader g');
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
    const d = Math.hypot(x, y);
    if (d > 3.7) continue;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', x * 10); c.setAttribute('cy', y * 10); c.setAttribute('r', 0);
    g.append(c);
    dots.push({ c, d });
  }
}
let wave;
function loaderIn() {
  $('#loader').hidden = false;
  if (calm) return Promise.resolve();
  wave?.kill();
  gsap.set(dots.map((o) => o.c), { attr: { r: 0 } });
  gsap.set('#loader svg', { scale: 1 });
  wave = gsap.timeline();
  for (const { c, d } of dots) wave.to(c, { attr: { r: 6.9 - d * 0.8 }, duration: 0.55, ease: 'sine.inOut', repeat: -1, yoyo: true }, d * 0.13);
  return gsap.fromTo('#loader', { clipPath: 'circle(0% at 50% 100%)' }, { clipPath: 'circle(150% at 50% 100%)', duration: 0.6, ease: 'power3.inOut' }).then();
}
async function loaderOut(reveal) {
  if (calm) { reveal(); $('#loader').hidden = true; return; }
  wave?.kill();
  const rest = dots.filter((o) => o.d > 0).map((o) => o.c);
  const centre = dots.find((o) => o.d === 0).c;
  // Everything melts into the middle dot, which then floods the screen with the field colour.
  await gsap.timeline()
    .to(rest, { attr: { cx: 0, cy: 0, r: 1 }, duration: 0.5, ease: 'power3.in', stagger: { amount: 0.12, from: 'end' } })
    .to(centre, { attr: { r: 7 }, duration: 0.3, ease: 'power2.out' }, '-=.12')
    .to('#loader svg', { scale: 34, duration: 0.7, ease: 'power3.in' });
  reveal();
  $('#loader').hidden = true;
  let i = 0;
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.7) gsap.set(dots[i++].c, { attr: { cx: x * 10, cy: y * 10 } });
}

/* ---------- Giant word ---------- */
const letters = [...'Counterpick'].map((ch) => el('span', { textContent: ch, aria: { hidden: true } }));
$('#word').append(...letters);
function wordIn() {
  if (!calm) gsap.from(letters, { yPercent: 70, scaleY: 0.2, transformOrigin: '50% 100%', opacity: 0, duration: 0.95, ease: 'elastic.out(1,.75)', stagger: 0.035, clearProps: 'scale,opacity' });
}

/* ---------- Lineup on the draft stage ---------- */
function drawLineup() {
  const box = $('#lineup');
  const ids = state.enemies.length ? state.enemies : [IDLE[idle]];
  const have = new Map([...box.children].filter((n) => !n.dataset.leaving).map((n) => [n.dataset.id, n]));
  for (const [id, n] of have) {
    if (ids.includes(id)) continue;
    n.dataset.leaving = 1;
    // Leave the layout at once so the others can take the space.
    const r = n.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    Object.assign(n.style, { position: 'absolute', left: `${r.left - b.left}px`, top: `${r.top - b.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    gsap.to(n.firstChild, { yPercent: 115, rotation: -7, duration: calm ? 0 : 0.5, ease: 'power3.in', onComplete: () => n.remove() });
  }
  const before = new Map([...have].filter(([id]) => ids.includes(id)).map(([id, n]) => [id, n.getBoundingClientRect().left + n.offsetWidth / 2]));
  for (const id of ids) {
    if (have.has(id)) continue;
    const img = render(byId.get(id));
    box.append(el('div', { dataset: { id } }, img));
    if (!calm) gsap.from(img, { yPercent: 110, rotation: 9, duration: 1.1, ease: 'back.out(1.25)', delay: have.size && !state.enemies.length ? 0.2 : 0.05 });
  }
  for (const [id, x] of before) {
    const n = have.get(id);
    const now = n.getBoundingClientRect().left + n.offsetWidth / 2;
    if (!calm && Math.abs(now - x) > 1) gsap.fromTo(n, { x: x - now }, { x: 0, duration: 0.8, ease: 'power3.out' });
  }
  setHue(byId.get(ids.at(-1)).hue);
  if (!state.enemies.length) $('#enemies-in').placeholder = `Try ${byId.get(ids[0]).name}`;
}
const idleTimer = () => setInterval(async () => {
  if (state.enemies.length || document.hidden || document.body.dataset.view !== 'draft' || !$('#loader').hidden) return;
  const next = (idle + 1) % IDLE.length;
  await preload(IDLE[next]);
  if (state.enemies.length) return;
  idle = next;
  drawLineup();
}, 4200);

// The button fills in, with one small swell, once there is enough to search.
function ready() {
  const on = !!(state.role && state.enemies.length);
  const was = $('#dock').classList.contains('ready');
  $('#dock').classList.toggle('ready', on);
  if (on && !was && !calm) gsap.fromTo('.go', { scale: 0.9 }, { scale: 1, duration: 0.7, ease: 'back.out(3)', clearProps: 'transform' });
}
// Typing anywhere on the draft page goes to the enemy field.
addEventListener('keydown', (e) => {
  if (document.body.dataset.view !== 'draft' || !$('#loader').hidden || $('#about').open) return;
  if (e.metaKey || e.ctrlKey || e.altKey || !/^[a-z]$/i.test(e.key) || e.target.matches('input[type=text]')) return;
  if (state.enemies.length < 5) $('#enemies-in').focus();
});

/* ---------- Champion fields ---------- */
const X = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 1l8 8M9 1L1 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function find(query) {
  const q = plain(query);
  if (!q) return [];
  const taken = new Set([...state.enemies, ...state.allies]);
  const rank = (c) => {
    const n = plain(c.name);
    if (n === q || c.id.toLowerCase() === q) return 0;
    if (n.startsWith(q)) return 1;
    if (c.name.toLowerCase().split(/[^a-z]+/).some((w) => w.startsWith(q))) return 2;
    return n.includes(q) ? 3 : 9;
  };
  return champions.filter((c) => !taken.has(c.id)).map((c) => [rank(c), c]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
}

function champField(key, label, hint, max) {
  const root = $(`#${key}`);
  const input = el('input', { id: `${key}-in`, type: 'text', autocomplete: 'off', spellcheck: false, aria: { role: 'combobox', expanded: false, autocomplete: 'list', controls: `${key}-list` } });
  const box = el('div', { className: 'box' }, input);
  const menu = el('ul', { id: `${key}-list`, className: 'menu', hidden: true, aria: { role: 'listbox', label } });
  root.append(el('label', { htmlFor: input.id }, `${label} `, el('small', { textContent: hint })), menu, box);
  let options = [];
  let active = 0;

  const close = () => { menu.hidden = true; options = []; input.setAttribute('aria-expanded', false); input.removeAttribute('aria-activedescendant'); };
  const highlight = () => {
    [...menu.children].forEach((li, i) => li.setAttribute('aria-selected', i === active));
    if (options.length) { input.setAttribute('aria-activedescendant', `${key}-o${active}`); menu.children[active].scrollIntoView({ block: 'nearest' }); }
  };
  const suggest = () => {
    if (!plain(input.value)) return close();
    options = find(input.value).slice(0, 6);
    active = 0;
    menu.replaceChildren(...options.map((c, i) => {
      const li = el('li', { id: `${key}-o${i}`, aria: { role: 'option' } }, icon(c), c.name);
      li.addEventListener('pointerdown', (e) => { e.preventDefault(); add(c.id); });
      return li;
    }));
    if (!options.length) menu.append(el('li', { className: 'none', textContent: 'No available champion by that name' }));
    menu.hidden = false;
    input.setAttribute('aria-expanded', true);
    highlight();
  };
  const changed = () => { draw(); ready(); $('#msg').textContent = ''; if (key === 'enemies') drawLineup(); };
  const add = (id) => {
    input.value = '';
    close();
    if (state[key].length >= max) return;
    state[key].push(id);
    changed();
    if (!calm) gsap.from(box.querySelector('.chip:last-of-type'), { scale: 0.4, opacity: 0, duration: 0.5, ease: 'back.out(2)', clearProps: 'all' });
    if (state[key].length < max) input.focus();
    else (key === 'allies' ? $('.submit') : state.role ? $('#allies-in') : $('[name=role]')).focus();
  };
  const remove = (id) => { state[key] = state[key].filter((x) => x !== id); changed(); input.focus(); };
  function draw() {
    box.querySelectorAll('.chip').forEach((n) => n.remove());
    for (const id of state[key]) {
      const c = byId.get(id);
      const chip = el('button', { type: 'button', className: 'chip', aria: { label: `Remove ${c.name}` } }, icon(c), c.name);
      chip.insertAdjacentHTML('beforeend', X);
      chip.addEventListener('click', () => remove(id));
      input.before(chip);
    }
    input.hidden = state[key].length >= max;
    input.placeholder = state[key].length ? 'Add another' : 'Type a champion';
  }
  input.addEventListener('input', () => {
    if (input.value.includes(',')) { // pasted or typed list: "nami, ahri, garen"
      const parts = input.value.split(',');
      const rest = parts.pop();
      const unknown = [];
      for (const p of parts) {
        const hit = find(p)[0];
        if (hit && state[key].length < max) state[key].push(hit.id);
        else if (p.trim() && !hit) unknown.push(p.trim());
      }
      changed();
      input.value = rest.trim();
      if (unknown.length) $('#msg').textContent = `Couldn't add ${unknown.join(', ')}. Check the spelling or whether they're already picked.`;
    }
    suggest();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !input.value && state[key].length) return remove(state[key].at(-1));
    if (e.key === 'Escape') return close();
    if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); if (options[active]) add(options[active].id); return; }
    if (!options.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      highlight();
    } else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); add(options[active].id); }
  });
  input.addEventListener('blur', close);
  box.addEventListener('pointerdown', (e) => { if (e.target === box) { e.preventDefault(); input.focus(); } });
  return draw;
}

$('#roles').append(...Object.entries(ROLES).map(([value, name]) => {
  const input = el('input', { type: 'radio', name: 'role', value });
  input.addEventListener('change', () => { state.role = value; $('#msg').textContent = ''; ready(); });
  return el('label', {}, input, el('span', { textContent: name }));
}));
const drawEnemies = champField('enemies', 'Enemy team', 'Type up to 5 champions', 5);
const drawAllies = champField('allies', 'Your team', 'optional, up to 4', 4);
function syncForm() {
  document.querySelectorAll('[name=role]').forEach((r) => { r.checked = r.value === state.role; });
  drawEnemies();
  drawAllies();
  ready();
  drawLineup();
}

/* ---------- Results ---------- */
const names = (ids) => new Intl.ListFormat('en').format(ids.map((id) => byId.get(id).name));
let shown = null;
let settle;

function showPick(pick, instant) {
  if (shown === pick.id) return;
  shown = pick.id;
  const c = byId.get(pick.id);
  document.querySelectorAll('#picks button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === pick.id));
  setHue(c.hue);
  const hero = $('#hero');
  for (const old of hero.children) gsap.to(old, { yPercent: 30, opacity: 0, duration: calm ? 0 : 0.25, ease: 'power2.in', overwrite: true, onComplete: () => old.remove() });
  const img = render(c);
  hero.append(img);
  if (!calm) gsap.from(img, { yPercent: 45, rotation: 6, opacity: 0, duration: 0.9, delay: instant ? 0.15 : 0.1, ease: 'back.out(1.3)' });

  const rows = [...pick.matchups].sort((a, b) => b.games - a.games).map((m) => el('tr', {},
    el('th', { scope: 'row', textContent: `vs ${byId.get(m.enemy).name}` }),
    el('td', {}, `${Math.round((100 * m.wins) / m.games)}% won `, el('small', { textContent: `of ${m.games} ${m.games === 1 ? 'game' : 'games'}${m.otherLanes ? ', any lane' : ''}` })),
  ));
  $('#detail').replaceChildren(
    el('h3', {}, el('span', { textContent: c.name }), el('span', { textContent: `Score ${pick.score.toFixed(2)}` })),
    el('table', {}, el('tbody', {}, ...rows)),
  );
}

// Two matchups per row, lane opponent first. The panel has the full list.
function rowStats(pick, lane) {
  const by = [...pick.matchups].sort((a, b) => (b.enemy === lane) - (a.enemy === lane) || b.games - a.games);
  const games = by.reduce((n, m) => n + m.games, 0);
  return el('span', { className: 'stats' },
    ...by.slice(0, 2).map((m) => {
      const c = byId.get(m.enemy);
      return el('span', { className: 'vs', title: `Win rate against ${c.name}` }, Object.assign(icon(c), { alt: `vs ${c.name}` }), `${Math.round((100 * m.wins) / m.games)}%`);
    }),
    el('span', { className: 'games', textContent: `${games < 5 ? 'only ' : ''}${games} ${games === 1 ? 'game' : 'games'}` }));
}

function drawResults(data) {
  shown = null;
  $('#hero').replaceChildren();
  $('#detail').replaceChildren();
  $('#detail').hidden = !data.picks.length;
  $('#res-title').textContent = data.picks.length
    ? `Best ${ROLE_NOUN[data.role]} picks against ${names(state.enemies)}`
    : `No ${ROLE_NOUN[data.role]} pick stands out against ${names(state.enemies)}`;
  const notes = [];
  if (data.laneOpponent) notes.push(`You'll probably lane against ${byId.get(data.laneOpponent).name}, so that matchup counts most.`);
  if (data.noData.length) notes.push(`We have no games with ${names(data.noData)}.`);
  if (!data.picks.length) notes.push('Try adding more enemy champions or another role.');
  $('#res-note').textContent = notes.join(' ');
  $('#picks').replaceChildren(...data.picks.map((p) => {
    const b = el('button', { type: 'button', dataset: { id: p.id }, aria: { pressed: false } },
      el('span', { className: 'name', textContent: byId.get(p.id).name }), rowStats(p, data.laneOpponent));
    b.addEventListener('click', () => showPick(p));
    b.addEventListener('focus', () => showPick(p));
    // Wait until the pointer settles, so sweeping down the list doesn't flash every champion.
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(settle); settle = setTimeout(showPick, 90, p); } });
    b.addEventListener('pointerleave', () => clearTimeout(settle));
    return el('li', {}, b);
  }));
}

function view(name) {
  document.body.dataset.view = name;
  $('#draft').hidden = name !== 'draft';
  $('#results').hidden = name !== 'results';
  scrollTo(0, 0);
}

const query = () => new URLSearchParams({ role: state.role, enemies: state.enemies.join(','), ...(state.allies.length && { allies: state.allies.join(',') }) });

let busy = false;
async function search(push) {
  if (busy) return;
  busy = true;
  const q = query();
  const entering = loaderIn();
  try {
    const minimum = new Promise((r) => setTimeout(r, calm ? 0 : 1500)); // one full wave
    const res = await fetch(`/api/counters?${q}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(data?.error ?? 'The server had a problem. Try again in a moment.');
    await Promise.all([entering, minimum, data.picks[0] && preload(data.picks[0].id)]);
    if (data.picks[0]) setHue(byId.get(data.picks[0].id).hue);
    data.picks.slice(1).forEach((p) => preload(p.id));
    drawResults(data);
    if (push) history.pushState(null, '', `?${q}`);
    await loaderOut(() => {
      view('results');
      if (data.picks[0]) showPick(data.picks[0], true);
      if (!calm) gsap.from('#picks li', { yPercent: 60, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.05, clearProps: 'all' });
      $('#res-title').focus({ preventScroll: true });
    });
  } catch (e) {
    await entering;
    await loaderOut(() => { view('draft'); syncForm(); });
    $('#msg').textContent = e instanceof TypeError ? "Couldn't reach the server. Check your connection and try again." : e.message;
  }
  busy = false;
}

$('#dock').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!state.role) { $('#msg').textContent = 'Pick your role first.'; $('[name=role]').focus(); return; }
  if (!state.enemies.length) { $('#msg').textContent = 'Add at least one enemy champion.'; $('#enemies-in').focus(); return; }
  search(true);
});

function toDraft(clear) {
  if (busy) return;
  if (clear) Object.assign(state, { role: null, enemies: [], allies: [] });
  if (location.search) history.pushState(null, '', location.pathname);
  view('draft');
  syncForm();
  wordIn();
}
$('#edit').addEventListener('click', () => { toDraft(false); $('.submit').focus(); });
$('#reset').addEventListener('click', () => { toDraft(true); $('[name=role]').focus(); });
$('#home').addEventListener('click', () => toDraft(true));
$('#about-open').addEventListener('click', () => $('#about').showModal());
$('#about').addEventListener('click', (e) => { if (e.target.id === 'about') e.target.close(); });

function readUrl() {
  const q = new URLSearchParams(location.search);
  const ids = (k, max) => [...new Set((q.get(k) ?? '').split(','))].filter((id) => byId.has(id)).slice(0, max);
  if (!(q.get('role') in ROLES) || !ids('enemies', 5).length) return false;
  Object.assign(state, { role: q.get('role'), enemies: ids('enemies', 5), allies: ids('allies', 4) });
  return true;
}
addEventListener('popstate', () => { if (readUrl()) { syncForm(); search(false); } else { view('draft'); syncForm(); } });

/* ---------- Start ---------- */
view('draft');
if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  startGoo($('#goo'));
  startMagnets('.pill, .submit, #roles label');
}
if (readUrl()) {
  syncForm();
  search(false);
} else {
  setHue(byId.get(IDLE[idle]).hue);
  drawEnemies();
  drawAllies();
  loaderIn();
  await Promise.all([document.fonts.ready, preload(IDLE[idle]), new Promise((r) => setTimeout(r, calm ? 0 : 1200))]);
  await loaderOut(() => { drawLineup(); wordIn(); });
}
idleTimer();
