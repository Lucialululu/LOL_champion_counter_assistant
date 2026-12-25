import gsap from '/node_modules/gsap/index.js';
import champions from '/src/champions.json';
import { startGoo } from '/src/goo.js';

/* 120 bpm: one beat is 0.5 s, and every cut sits on one. */
const FPS = 60, END = 26;
const $ = (s) => document.querySelector(s);
const make = (tag, cls, parent, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; parent.append(n); return n; };
const champ = (id) => champions.find((c) => c.id === id);
const field = (h) => `oklch(0.8 0.15 ${h})`;
const cues = []; // sound cues, read by audio.py
const cue = (t, name, v = 1) => cues.push({ t, name, v });

const tl = gsap.timeline({ paused: true });
const show = (id, a, b) => { tl.set(id, { visibility: 'visible' }, a); if (b) tl.set(id, { visibility: 'hidden' }, b); };
tl.set({}, {}, END);

/* ---------- Posters: the opening and the end card ---------- */
const poster = $('#poster');
const tint = $('#poster .tint');
startGoo($('#ink'));
const ctx = document.createElement('canvas').getContext('2d');
function giant(text, top, width, maxSize = 999) {
  const n = make('div', 'giant', poster);
  ctx.font = '800 100px Archivo'; ctx.letterSpacing = '-4.5px';
  const size = Math.min((100 * width) / ctx.measureText(text).width, maxSize);
  n.style.fontSize = `${size}px`; n.style.top = `${top}px`; n.style.visibility = 'hidden';
  for (const ch of text) make('span', '', n, ch);
  return n;
}
function figure(id, x, height, bottom = 0) {
  const c = champ(id), w = (height * c.w) / c.h;
  const n = make('img', 'champ', poster);
  n.src = `/champs/${id}.webp`;
  Object.assign(n.style, { height: `${height}px`, left: `${x - w / 2}px`, bottom: `${bottom}px`, visibility: 'hidden' });
  return n;
}

const TEAM = ['Nami', 'Ahri', 'Garen', 'Lucian', 'Thresh'];
const SLAM = [0, 0.5, 1, 1.5, 1.75];
const BIG = { Nami: 1180, Ahri: 1150, Garen: 1240, Lucian: 1320, Thresh: 1150 };
const lineX = [215, 600, 900, 1330, 1660], lineH = [840, 790, 850, 850, 820];

function build() {
  show('#poster', 0, 3.6);
  TEAM.forEach((id, i) => {
    const t = SLAM[i], out = SLAM[i + 1] ?? 2;
    const word = giant(id, 0, 1800, 760);
    word.style.top = `${430 - parseFloat(word.style.fontSize) * 0.5}px`;
    const big = figure(id, 960, BIG[id], -190);
    const from = i ? t : -0.14; // the first one is already landing on frame 0
    tl.set(tint, { backgroundColor: field(champ(id).hue) }, t);
    tl.set([word, big], { visibility: 'visible' }, t).set(word, { visibility: 'hidden' }, out);
    tl.fromTo(word, { scale: 1.16 }, { scale: 1, duration: 0.5, ease: 'expo.out', immediateRender: false }, Math.max(from, 0));
    tl.fromTo(big, { yPercent: 30, rotation: 8, scale: 1 }, { yPercent: 0, rotation: 0, scale: 1.02, duration: 0.34, ease: 'back.out(1.9)', immediateRender: false }, Math.max(from, 0));
    tl.set(big, { visibility: 'hidden' }, out);
    cue(t, 'slam', i);
    // The same five come back as a line-up.
    const small = figure(id, lineX[i], lineH[i], -20);
    tl.set(small, { visibility: 'visible' }, 2);
    tl.fromTo(small, { yPercent: 60, rotation: 8 * (i % 2 ? -1 : 1) }, { yPercent: 0, rotation: 0, duration: 0.55, ease: 'back.out(1.5)' }, 2 + i * 0.045);
    tl.fromTo(small, { scale: 1 }, { scale: 1.035, duration: 1.4, ease: 'none', immediateRender: false }, 2.1);
    tl.set(small, { visibility: 'hidden' }, 3.6);
  });
  const ask = giant('Who beats this?', 70, 1800);
  tl.set(ask, { visibility: 'visible' }, 2).set(ask, { visibility: 'hidden' }, 3.6);
  tl.set(tint, { backgroundColor: field(65) }, 2);
  tl.fromTo(ask.children, { yPercent: 70, scaleY: 0.2, transformOrigin: '50% 100%' }, { yPercent: 0, scaleY: 1, duration: 0.7, ease: 'elastic.out(1,.75)', stagger: 0.018 }, 2);
  cue(2, 'line');

  /* The real site */
  show('#site', 2.95, 18.6);
  tl.fromTo('#site', { clipPath: 'circle(0% at 50% 100%)' }, { clipPath: 'circle(125% at 50% 100%)', duration: 0.6, ease: 'power3.inOut', immediateRender: false }, 2.95);
  cue(2.95, 'whoosh');

  /* 173 champions */
  const cols = 13, plane = $('#plane');
  const order = [...champions].sort((a, b) => ((a.hue * 7 + a.name.charCodeAt(1) * 31) % 97) - ((b.hue * 7 + b.name.charCodeAt(1) * 31) % 97));
  const colEls = Array.from({ length: cols }, () => make('div', 'col', plane));
  order.forEach((c, i) => {
    const tile = make('div', 'tile', colEls[i % cols]);
    tile.style.background = field(c.hue);
    make('img', '', tile).src = `/champs/${c.id}.webp`;
  });
  const T = 18;
  show('#wall', T, 20.6);
  tl.fromTo('#wall', { clipPath: 'circle(0% at 76% 82%)' }, { clipPath: 'circle(130% at 76% 82%)', duration: 0.55, ease: 'power3.inOut', immediateRender: false }, T);
  tl.fromTo(plane, { rotationX: 38, rotationZ: -16, y: -1880, z: 420 }, { rotationX: 24, rotationZ: -9, y: -1880, z: -60, duration: 2.6, ease: 'power2.out', immediateRender: false }, T);
  colEls.forEach((c, i) => tl.fromTo(c, { y: i % 2 ? -420 : 420 }, { y: i % 2 ? 230 : -230, duration: 2.6, ease: 'power1.out', immediateRender: false }, T));
  const n = { v: 0 }, count = $('#count');
  tl.fromTo(n, { v: 1 }, { v: champions.length, duration: 0.95, ease: 'power2.out', onUpdate: () => { count.textContent = `${Math.round(n.v)} champions`; } }, T + 0.05);
  ['Top', 'Jungle', 'Mid', 'Bot', 'Support'].forEach((r, i) => {
    const p = make('span', '', $('#pills'), r), at = T + 1 + i * 0.125, hue = [15, 65, 155, 235, 335][i];
    tl.to(p, { backgroundColor: field(hue), borderColor: field(hue), color: '#101010', duration: 0.12 }, at);
    tl.fromTo(p, { scale: 1 }, { keyframes: { scale: [1, 1.14, 1] }, duration: 0.35 }, at);
    cue(at, 'pop', i);
  });
  cue(T, 'whoosh'); cue(T + 0.05, 'count');

  /* On a phone */
  const P = 20;
  show('#phones', P, 22.4);
  tl.set('#phones', { backgroundColor: field(235) }, P);
  tl.fromTo('#phones', { clipPath: 'circle(0% at 84% 88%)' }, { clipPath: 'circle(130% at 84% 88%)', duration: 0.5, ease: 'power3.inOut', immediateRender: false }, P);
  tl.fromTo('#phones .words span', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger: 0.07 }, P + 0.12);
  gsap.set('#pa', { left: 990, top: 125 }); gsap.set('#pb', { left: 1420, top: 95 });
  tl.fromTo('#pa', { y: 1000, rotation: -16 }, { y: 0, rotation: -5, duration: 0.85, ease: 'back.out(1.2)' }, P + 0.1);
  tl.fromTo('#pb', { y: 1100, rotation: 18 }, { y: 0, rotation: 4, duration: 0.85, ease: 'back.out(1.2)' }, P + 0.22);
  tl.to('#pa', { y: -18, rotation: -4, duration: 1.4, ease: 'none' }, P + 0.95).to('#pb', { y: -26, rotation: 3, duration: 1.3, ease: 'none' }, P + 1.07);
  cue(P, 'whoosh'); cue(P + 0.3, 'thud', 1); cue(P + 0.45, 'thud', 2);

  /* End card */
  const E = 22, dock = make('div', 'dock', poster);
  dock.id = 'tagline';
  dock.innerHTML = '<span>Enter the enemy draft.</span><span>See who beats it.</span>';
  dock.style.visibility = 'hidden';
  tl.fromTo('#poster', { clipPath: 'circle(0% at 50% 60%)' }, { clipPath: 'circle(125% at 50% 60%)', duration: 0.42, ease: 'power3.in', immediateRender: false }, E - 0.36);
  tl.set('#poster', { visibility: 'visible', zIndex: 8 }, E - 0.36).set(tint, { backgroundColor: field(335) }, E - 0.36).set(dock, { visibility: 'visible' }, E - 0.36);
  const name = giant('Counterpick', 74, 1790);
  tl.set(name, { visibility: 'visible' }, E);
  tl.fromTo(name.children, { yPercent: 70, scaleY: 0.2, transformOrigin: '50% 100%' }, { yPercent: 0, scaleY: 1, duration: 0.95, ease: 'elastic.out(1,.75)', stagger: 0.03 }, E);
  [['Jinx', 960, 700], ['Yasuo', 560, 640], ['Ahri', 1370, 610], ['Darius', 215, 640], ['Thresh', 1700, 640]].forEach(([id, x, h], i) => {
    const f = figure(id, x, h, 186), at = E + 0.25 + i * 0.125;
    tl.set(f, { visibility: 'visible' }, at);
    tl.fromTo(f, { yPercent: 110, rotation: 9 }, { yPercent: 0, rotation: 0, duration: 0.8, ease: 'back.out(1.25)' }, at);
    cue(at, 'thud', i);
  });
  tl.fromTo(dock.children, { yPercent: 90, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger: 0.25 }, E + 0.75);
  cue(E, 'end');
}

/* ---------- Camera over the real site: focus point in site pixels, and zoom ---------- */
const cam = { x: 720, y: 405, z: 1.12, r: 0 };
const shot = (t, d, to, ease = 'power3.inOut') => tl.to(cam, { ...to, duration: d, ease }, t);
function camera() {
  shot(3.9, 1.6, { z: 1 }, 'power3.out');
  shot(5.9, 0.75, { x: 400, y: 560, z: 1.72, r: -1.6 });      // the enemy field
  shot(6.85, 0.7, { x: 640, y: 420, z: 1.14, r: 0 });          // Nami lands
  shot(7.55, 1.9, { x: 720, y: 405, z: 1 }, 'sine.inOut');
  shot(9.6, 0.6, { x: 470, y: 600, z: 1.55, r: 1.2 });         // role
  shot(10.4, 0.55, { x: 950, y: 560, z: 1.45, r: 0 });         // find counters
  tl.to(cam, { x: 720, y: 405, duration: 0.6, ease: 'power3.inOut' }, 11);
  tl.fromTo(cam, { z: 1.45 }, { z: 1.7, duration: 2.8, ease: 'sine.inOut', immediateRender: false }, 11);
  tl.set(cam, { z: 1.05 }, 13.92); // hidden: the flood fills the frame here
  shot(13.95, 0.9, { z: 1 }, 'power3.out');
  shot(15.3, 0.7, { x: 425, y: 438, z: 1.72, r: -1 });         // win rates
  shot(16.7, 0.75, { x: 1000, y: 440, z: 1.15, r: 0 });         // the full record
  shot(17.45, 0.9, { z: 1.19 }, 'none');
}
function placeCamera() {
  const s = (1920 / 1440) * cam.z, w = 960 / s, h = 540 / s;
  // Never look past the edge of the page.
  const pad = Math.abs(cam.r) * 9 / cam.z;
  const x = gsap.utils.clamp(w + pad * 0.5, 1440 - w - pad * 0.5, cam.x), y = gsap.utils.clamp(h + pad, 810 - h - pad, cam.y);
  $('#cam').style.transform = `translate(960px,540px) rotate(${cam.r}deg) scale(${s}) translate(${-x}px,${-y}px)`;
}

/* ---------- Pointer. Points are [time, x, y] in site pixels ---------- */
const PATH = {
  app: [
    [4.05, 1500, 60], [4.45, 1080, 190], [4.8, 760, 300], [5.1, 420, 130], [5.45, 180, 260], [5.8, 330, 470], [6.0, 460, 600], [6.01, null],
    [9.0, 1200, 60], [9.35, 830, 330], [9.75, 420, 560], [10.0, 366, 762], [10.3, 366, 762], [10.55, 700, 500], [10.85, 1240, 640], [11.1, 1303, 648], [11.2, null],
    [14.3, 1000, 780], [14.65, 830, 540], [14.88, 790, 330], [15.02, 640, 314], [15.35, 330, 312], [15.65, 300, 330], [15.8, 330, 374], [16.05, 520, 380], [16.25, 660, 432], [16.5, 520, 420], [16.72, 420, 318], [16.95, 560, 314], [17.2, 800, 330], [17.6, 900, 560], [18.0, 1080, 650], [18.5, 1100, 660], [18.51, null],
  ],
  top: [
    [0, 1500, 180], [0.2, 1100, 420], [0.45, 420, 300], [0.7, 260, 700], [1.0, 900, 560], [1.3, 1600, 300], [1.6, 1500, 760], [1.9, 700, 420], [2.2, 180, 250], [2.6, 900, 180], [3.0, 1650, 300], [3.3, 1800, 700], [3.31, null],
    [22.1, 1980, 760], [22.5, 1500, 560], [22.9, 1180, 200], [23.3, 780, 420], [23.7, 300, 180], [24.1, 120, 420], [24.5, 420, 560], [24.9, 800, 330], [25.3, 1200, 260], [25.7, 1560, 440], [26.1, 1900, 300],
  ],
};
function along(path, t) { // Catmull-Rom through the points
  const i = path.findLastIndex((p) => p[0] <= t);
  const a = path[i], b = path[i + 1];
  if (!a || a[1] === null || !b) return null;
  if (b[1] === null) return a.slice(1);
  const p = path[i - 1]?.[1] != null ? path[i - 1] : a, q = path[i + 2]?.[1] != null ? path[i + 2] : b;
  const u = (t - a[0]) / (b[0] - a[0]);
  return [1, 2].map((k) => {
    const m0 = ((b[k] - p[k]) / (b[0] - p[0])) * (b[0] - a[0]) * 0.8, m1 = ((q[k] - a[k]) / (q[0] - a[0])) * (b[0] - a[0]) * 0.8;
    return (2 * u ** 3 - 3 * u * u + 1) * a[k] + (u ** 3 - 2 * u * u + u) * m0 + (-2 * u ** 3 + 3 * u * u) * b[k] + (u ** 3 - u * u) * m1;
  });
}
const move = (win, x, y) => win.dispatchEvent(new win.PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
let hovered = null;
function pointers(t) {
  const site = app();
  const p = along(PATH.app, t);
  $('#cursor').style.visibility = p ? 'inherit' : 'hidden';
  if (p) {
    move(site, ...p);
    $('#cursor').style.transform = `translate(${p[0] - 3}px,${p[1] - 2}px)`;
    const over = site.document.elementFromPoint(...p)?.closest('#picks button') ?? null;
    if (over !== hovered) {
      hovered?.dispatchEvent(new site.PointerEvent('pointerleave', { pointerType: 'mouse' }));
      over?.dispatchEvent(new site.PointerEvent('pointerenter', { pointerType: 'mouse' }));
      if (over) cue(t + 0.09, 'hover');
      hovered = over;
    }
  }
  const q = along(PATH.top, t);
  if (q) move(window, ...q);
}

/* ---------- What the person does on the site ---------- */
const app = () => $('#app').contentWindow;
const todo = [];
const at = (t, fn) => todo.push({ t, fn });
function type(id, text, start, enter) {
  const gap = Math.min(0.13, (enter - start - 0.12) / text.length);
  [...text].forEach((ch, i) => { at(start + i * gap, () => {
    const w = app(), f = w.document.querySelector('#enemies-in');
    f.focus(); f.value += ch; f.dispatchEvent(new w.Event('input', { bubbles: true }));
  }); cue(start + i * gap, 'key'); });
  at(enter, () => { const w = app(); w.document.querySelector('#enemies-in').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
  cue(enter, 'enter'); cue(enter + 0.12, 'thud', TEAM.indexOf(id));
}
const press = (sel) => { const n = app().document.querySelector(sel); n.style.scale = 0.93; return n; };
function script() {
  type('Nami', 'nami', 6.3, 7);
  type('Ahri', 'ahri', 7.45, 8);
  type('Garen', 'gare', 8.15, 8.5);
  type('Lucian', 'luci', 8.65, 9);
  type('Thresh', 'thre', 9.15, 9.5);
  at(9.52, () => app().document.activeElement.blur()); // the next step is a mouse click
  at(10.12, () => press('#roles label:nth-child(5) span'));
  at(10.2, () => { const n = app().document.querySelector('#roles label:nth-child(5)'); n.querySelector('span').style.scale = ''; n.querySelector('input').click(); });
  cue(10.2, 'click');
  at(10.92, () => press('.submit'));
  at(11, () => { app().document.querySelector('.submit').style.scale = ''; app().document.querySelector('#dock').requestSubmit(); });
  cue(11, 'click'); cue(11, 'whoosh'); cue(14, 'reveal'); cue(4, 'drop');
  todo.sort((a, b) => a.t - b.t);
}
function caret() { // headless Chrome does not draw one
  const w = app(), f = w.document.querySelector('#enemies-in');
  let c = w.document.querySelector('#film-caret');
  if (!c) { c = w.document.createElement('i'); c.id = 'film-caret'; c.style.cssText = 'position:fixed;width:3px;height:32px;background:#101010;z-index:20;border-radius:2px'; w.document.body.append(c); f.style.caretColor = 'transparent'; }
  const on = w.document.activeElement === f && !f.hidden && w.document.body.dataset.view === 'draft' && w.document.querySelector('#loader').hidden;
  c.hidden = !on;
  if (!on) return;
  const r = f.getBoundingClientRect(), g = w.document.createElement('canvas').getContext('2d'), s = w.getComputedStyle(f);
  g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.letterSpacing = s.letterSpacing;
  c.style.left = `${r.left + 8 + g.measureText(f.value).width}px`; c.style.top = `${r.top + r.height / 2 - 16}px`;
}

/* ---------- Frame by frame ---------- */
const rest = (ms = 0) => new Promise((r) => __clock.real.setTimeout(r, ms));
// [frame, film time at which its own clock starts]. Offsets put each reveal on a beat.
const CLOCKS = [['#app', 1.33], ['#fa', 17.75], ['#fb', 17.85]];
window.__film = {
  frames: END * FPS, cues,
  async ready() {
    await document.fonts.load('800 100px Archivo');
    build(); camera(); script();
    await Promise.all([...document.images].map((i) => i.decode().catch(() => { throw new Error(`Missing ${i.src}`); })));
    for (const [f] of CLOCKS) { const w = $(f).contentWindow; await w.document.fonts.ready; }
    await rest(1500);
  },
  async frame(i) {
    const t = i / FPS;
    while (todo.length && todo[0].t <= t + 1e-6) todo.shift().fn();
    tl.seek(t + 0.001, false);
    placeCamera();
    pointers(t);
    caret();
    __clock.step(1000 / FPS);
    for (const [f, from] of CLOCKS) if (t >= from && !(f === '#app' && t > 18.7)) $(f).contentWindow.__clock.step(1000 / FPS);
    const b = $('#fb').contentWindow;
    if (t > 21) b.scrollTo(0, 430 * gsap.parseEase('power2.inOut')(Math.min(1, (t - 21) / 0.9)));
    await rest(0);
    return { t, view: app().document.body.dataset.view, loader: !app().document.querySelector('#loader').hidden, a: $('#fa').contentWindow.document.querySelector('#loader').hidden, b: b.document.querySelector('#loader').hidden };
  },
};
