import { createStage } from './stage.js';
import { sound } from './sound.js';
import { BASIC, SPECIAL, SLOTS, BODIES, WHERE, DEFAULT, KEYS, clean, decodeStyle, encodeStyle, paintOf, optName, isSpecial } from './car.js';

// The Tiny Cars garage: build your car, rev it, then test drive it in the world or buy it.
// The only link to the world: the chosen style goes to localStorage 'tinycars.style' and the
// share-link hash '#car=paint.spoiler.rims.roof.exhaust', which the world already reads.

const WORLD_URL = import.meta.env.VITE_WORLD_URL || (import.meta.env.MODE === 'preview' ? 'https://claude.ai/artifact/Uab9nZD7Wd4YzgJhGcjtvz' : '../');

// --- prices and stats (example numbers until the real ones are set) ---------------------------------
const BODY_PRICE = { hatch: 24, suv: 28, sport: 29, formula: 32 };
const bodyOf = (s) => BODIES.find((b) => b.id === s.body);
const noRoof = (s) => s.body === 'formula';
const COST = { 'paint:*special': 4, 'spoiler:gold': 5, 'spoiler:wing': 4, 'rims:star': 3, 'rims:neon': 4, 'roof:surf': 3, 'exhaust:twin': 2 };
const costOf = (slot, id, s = style) => (slot === 'body' ? 0 : slot === 'roof' && noRoof(s) ? 0 : slot === 'paint' ? (SPECIAL.some((p) => p.id === id) ? COST['paint:*special'] : 0) : COST[slot + ':' + id] || 0);
const priceOf = (s) => BODY_PRICE[s.body] + KEYS.reduce((n, k) => n + costOf(k, s[k], s), 0);
const STAT_BASE = { speed: 5, drift: 5, style: 4, cute: 8 };
const MOD = {
  'body:suv': { speed: -1, drift: -1, cute: 1, style: 1 }, 'body:sport': { speed: 3, drift: 2, style: 2, cute: -2 }, 'body:formula': { speed: 5, drift: 1, style: 2, cute: -1 },
  'paint:lava': { style: 3, speed: 1 }, 'paint:gold': { style: 3 }, 'paint:aurora': { style: 3, cute: 1 }, 'paint:neon': { style: 3 },
  'paint:bubblegum': { cute: 2 }, 'paint:cherry': { speed: 1 }, 'paint:sunny': { cute: 1 }, 'paint:grape': { style: 1 }, 'paint:sky': { drift: 1 }, 'paint:mint': { cute: 1 }, 'paint:cream': { style: 1 },
  'spoiler:gold': { style: 2, speed: 1, drift: 1 }, 'spoiler:wing': { speed: 2, drift: 2, cute: -1 },
  'rims:star': { style: 1, cute: 1 }, 'rims:neon': { style: 2, drift: 1 },
  'roof:bag': { cute: 1 }, 'roof:bare': { speed: 1, cute: -1 }, 'roof:surf': { style: 1, cute: 1, drift: -1 },
  'exhaust:twin': { speed: 1, style: 1 },
};
function statsOf(s) {
  const o = { ...STAT_BASE };
  KEYS.forEach((k) => { if (k === 'roof' && noRoof(s)) return; Object.entries(MOD[k + ':' + s[k]] || {}).forEach(([st, d]) => (o[st] += d)); });
  for (const k in o) o[k] = Math.max(1, Math.min(10, o[k]));
  return o;
}
const STATS = [['speed', 'Speed', '#ff9a3c'], ['drift', 'Drift', '#6fe3ff'], ['style', 'Style', '#c58bff'], ['cute', 'Cute', '#ff8fc0']];

// --- what's saved in this browser --------------------------------------------------------------------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* (private window: just not kept) */ } },
};
const found = new Set((store.get('tinycars.found') || []).filter((k) => k in WHERE));
const unlocked = (slot, id) => !isSpecial(slot, id) || found.has(slot + ':' + id);
let style;
{
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('car')) style = decodeStyle(h.get('car')); // (a shared car: shown as it was built)
  else {
    style = clean(store.get('tinycars.style'));
    for (const k of KEYS) if (!unlocked(k, style[k])) style[k] = DEFAULT[k];
  }
}
const save = () => {
  const keep = { ...style };
  for (const k of KEYS) if (!unlocked(k, keep[k])) keep[k] = DEFAULT[k];
  store.set('tinycars.style', keep);
};

// --- icons ---------------------------------------------------------------------------------------------
const svg = (body, vb = '0 0 40 40') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
const ICON = {
  body: svg('<path d="M4 25h32l-1.5-6-6-1.6-3.6-5.4H14.4l-4 5.2L5.5 19z" fill="currentColor" opacity=".9"/><path d="M15.6 13.6h4.6v4h-7.4zM22 13.6h3.6l2.6 4H22z" class="d" opacity=".55"/><circle cx="12" cy="26" r="4" class="d" stroke="currentColor" stroke-width="2"/><circle cx="28" cy="26" r="4" class="d" stroke="currentColor" stroke-width="2"/>'),
  paint: svg('<path d="M9 30c0-4 3-5 3-9 0 0 9-12 17-15 2 0 3 1 3 3-3 8-15 17-15 17-4 0-5 3-9 3z" fill="currentColor"/><circle cx="10" cy="31" r="3.4" fill="#ff8fc0"/><circle cx="27" cy="10" r="2" class="d" opacity=".45"/>'),
  wheels: svg('<circle cx="20" cy="20" r="14" fill="currentColor"/><circle cx="20" cy="20" r="7.5" class="d" opacity=".55"/><circle cx="20" cy="20" r="3" fill="currentColor"/><g class="ds" stroke-width="2.4" opacity=".55"><path d="M20 6.5v5M20 28.5v5M6.5 20h5M28.5 20h5"/></g>'),
  spoiler: svg('<path d="M5 13.5l30-3v5l-30 3z" fill="currentColor"/><path d="M12 18v10M28 16.5v11" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M4 31h32" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".5"/>'),
  accessories: svg('<rect x="8" y="10" width="24" height="15" rx="3" fill="currentColor"/><path d="M16 10V7.5h8V10" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M20 10v15" class="ds" stroke-width="2.6" opacity=".5"/><path d="M5 30h30" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".5"/>'),
  rev: svg('<path d="M6 27a14 14 0 1 1 28 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M20 27l8-9" stroke="#ff9a3c" stroke-width="3.4" stroke-linecap="round"/><circle cx="20" cy="27" r="3" fill="currentColor"/>'),
  drive: svg('<circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="20" cy="20" r="3.4" fill="currentColor"/><path d="M8 18h9M23 18h9M20 23v9" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  cart: svg('<path d="M5 8h5l4 17h17l3-12H12" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="31" r="2.8" fill="currentColor"/><circle cx="28" cy="31" r="2.8" fill="currentColor"/>'),
  flag: svg('<path d="M9 34V6" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M10 7h22l-4 7 4 7H10z" fill="currentColor"/><path d="M15 7h5v7h-5zM25 14h5v7h-5zM20 14h5v7h-5z" fill="#2b2140" opacity=".6"/>'),
  lock: svg('<rect x="9" y="17" width="22" height="16" rx="4" fill="#fff6ea"/><path d="M13 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#fff6ea" stroke-width="3.6"/>'),
  soundOn: svg('<path d="M6 16h6l8-7v22l-8-7H6z" fill="currentColor"/><path d="M25 14a8 8 0 0 1 0 12M28.5 10a13 13 0 0 1 0 20" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  soundOff: svg('<path d="M6 16h6l8-7v22l-8-7H6z" fill="currentColor"/><path d="M25 15l9 10M34 15l-9 10" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
};
// thumbnails for the parts
const rear = '<path d="M8 46h44l-2-9-8-2-5-8H22l-6 8-7 2z" fill="#5a4a72"/><circle cx="18" cy="47" r="5" fill="#2d313b"/><circle cx="42" cy="47" r="5" fill="#2d313b"/>';
const wheel = (inner) => `<circle cx="30" cy="30" r="22" fill="#2d313b"/><circle cx="30" cy="30" r="22" fill="none" stroke="#3d4250" stroke-width="3" stroke-dasharray="7 4"/>${inner}`;
const star = (cx, cy, r1, r2) => { let d = ''; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? r2 : r1; d += (k ? 'L' : 'M') + (cx + Math.cos(a) * r).toFixed(1) + ' ' + (cy + Math.sin(a) * r).toFixed(1); } return d + 'Z'; };
const THUMB = {
  'spoiler:none': svg(rear + '<path d="M12 22h36" stroke="#fff6ea" stroke-width="2" stroke-dasharray="3 4" opacity=".5"/>', '0 0 60 60'),
  'spoiler:gold': svg(rear + '<path d="M21 27v-6M39 27v-6" stroke="#ffcc4a" stroke-width="3"/><path d="M10 18l40-2v5l-40 2z" fill="#ffcc4a"/><path d="M10 16h5v8h-5zM45 15h5v8h-5z" fill="#e8a820"/>', '0 0 60 60'),
  'spoiler:wing': svg(rear + '<path d="M21 27V15M39 27V14" stroke="#c9ced9" stroke-width="3"/><path d="M6 12l48-3v6L6 18z" fill="#2f3140"/><path d="M5 8h6v13H5zM49 6h6v13h-6z" fill="#e8504a"/>', '0 0 60 60'),
  'rims:cream': svg(wheel('<circle cx="30" cy="30" r="9" fill="#f4ead6"/><circle cx="30" cy="30" r="3" fill="#c9bfa8"/>'), '0 0 60 60'),
  'rims:star': svg(wheel(`<path d="${star(30, 30, 13, 5.5)}" fill="#ffcf4a"/>`), '0 0 60 60'),
  'rims:neon': svg(wheel('<circle cx="30" cy="30" r="13" fill="none" stroke="#3ff0ff" stroke-width="3.5"/><circle cx="30" cy="30" r="13" fill="none" stroke="#bffaff" stroke-width="1.2"/><circle cx="30" cy="30" r="8" fill="#bffaff"/>'), '0 0 60 60'),
  'roof:bag': svg('<path d="M6 48h48l-3-12H9z" fill="#5a4a72"/><rect x="10" y="33" width="40" height="3" fill="#3a3f4a"/><rect x="17" y="18" width="26" height="15" rx="2" fill="#3fb5a6"/><rect x="28" y="18" width="4" height="15" fill="#7a4b33"/>', '0 0 60 60'),
  'roof:bare': svg('<path d="M6 48h48l-3-12H9z" fill="#5a4a72"/><rect x="10" y="33" width="40" height="3" fill="#3a3f4a"/>', '0 0 60 60'),
  'roof:surf': svg('<path d="M6 48h48l-3-12H9z" fill="#5a4a72"/><rect x="10" y="33" width="40" height="3" fill="#3a3f4a"/><ellipse cx="30" cy="28" rx="27" ry="5" fill="#ffd35a"/><ellipse cx="30" cy="28" rx="27" ry="1.8" fill="#ff6f91"/>', '0 0 60 60'),
  'exhaust:none': svg(rear, '0 0 60 60'),
  'exhaust:twin': svg(rear + '<rect x="20" y="40" width="7" height="5" rx="2" fill="#e4e8f0"/><rect x="33" y="40" width="7" height="5" rx="2" fill="#e4e8f0"/><circle cx="23.5" cy="42.5" r="1.6" fill="#2b2a33"/><circle cx="36.5" cy="42.5" r="1.6" fill="#2b2a33"/><circle cx="16" cy="36" r="4" fill="#d9d2e6" opacity=".5"/><circle cx="44" cy="35" r="5" fill="#d9d2e6" opacity=".4"/>', '0 0 60 60'),
};
const W = (cx, r) => `<circle cx="${cx}" cy="${62 - r}" r="${r}" fill="#2d313b"/><circle cx="${cx}" cy="${62 - r}" r="${r * 0.42}" fill="#f4ead6"/>`;
const BODY_SVG = {
  hatch: (c) => svg(`<path d="M8 52h84l-4-13-13-4-9-13H33l-9 13-12 4z" fill="${c}"/><path d="M35 25h11v10H29zM50 25h9l6 10H50z" fill="#34475a"/><rect x="40" y="15" width="16" height="7" rx="1.5" fill="#3fb5a6"/>${W(27, 9)}${W(73, 9)}`, '0 0 100 66'),
  suv: (c) => svg(`<path d="M5 50h90l-3-16-11-4-7-14H24l-8 14-10 3z" fill="${c}"/><path d="M27 19h16v11H21zM47 19h15v11H47zM66 19h7l5 11H66z" fill="#34475a"/><rect x="25" y="13" width="44" height="3" fill="#3a3f4a"/><rect x="2" y="30" width="5" height="14" rx="2" fill="#2d313b"/>${W(25, 11)}${W(75, 11)}`, '0 0 100 66'),
  sport: (c) => svg(`<path d="M4 54h92l-2-7-8-3-24-8-12-9H37L26 37 8 42z" fill="${c}"/><path d="M38 30h13v7H32zM54 30h7l9 7H54z" fill="#34475a"/><path d="M6 40h12l1 3H6z" fill="#2f3140"/>${W(25, 8.5)}${W(76, 8)}`, '0 0 100 66'),
  formula: (c) => svg(`<path d="M10 50h82l2-5-30-6-16-3H32l-12 3-9 4z" fill="${c}"/><circle cx="44" cy="31" r="6" fill="#fff6ea"/><rect x="46" y="29" width="4" height="3" fill="#34475a"/><path d="M4 38h10v12H4z" fill="#3a3f4a"/><path d="M4 36h12v3H4z" fill="${c}"/><path d="M90 46h8v5h-8z" fill="${c}"/>${W(22, 10)}${W(80, 8)}`, '0 0 100 66'),
};

const CATS = [
  { id: 'body', name: 'Body', view: 'body' },
  { id: 'paint', name: 'Paint', view: 'paint' },
  { id: 'wheels', name: 'Wheels', view: 'wheels' },
  { id: 'spoiler', name: 'Spoiler', view: 'spoiler' },
  { id: 'accessories', name: 'Extras', view: 'roof' },
];
const REV = { hatch: 1, suv: 0.8, sport: 1.2, formula: 1.45 };
const SLOT_VIEW = { body: 'body', paint: 'paint', rims: 'wheels', spoiler: 'spoiler', roof: 'roof', exhaust: 'exhaust' };

// --- the stage ---------------------------------------------------------------------------------------
const stage = createStage(document.getElementById('stage'));
stage.fx.onClunk = () => sound.clunk();
stage.fx.onSpray = () => sound.spray();
stage.fx.onWhoosh = () => sound.whoosh();
stage.apply(style);
setTimeout(() => stage.flyTo('overview', 2.2), 150);

// --- UI ------------------------------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const catsEl = $('cats'), body = $('panel-body'), panel = $('panel'), hello = $('hello');
let cat = 'paint', finishing = false, lastStats = statsOf(style);
const euro = (n) => '€' + n;

catsEl.innerHTML = CATS.map((c) => `<button type="button" class="cat" data-cat="${c.id}" aria-pressed="false">${ICON[c.id]}<span>${c.name}</span></button>`).join('');
catsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  sound.wake(); sound.tab();
  greetDone();
  openCat(b.dataset.cat, true);
});

function card(slot, o, i) {
  const key = slot + ':' + o.id;
  const locked = !unlocked(slot, o.id);
  const on = style[slot] === o.id;
  const cost = costOf(slot, o.id);
  const paintCol = paintOf(style.paint).color;
  const thumb = slot === 'paint' ? `<span class="swatch" style="background:${o.swatch || o.color}"></span>` : slot === 'body' ? BODY_SVG[o.id](paintCol) : THUMB[key];
  if (slot === 'roof' && noRoof(style)) {
    return `<button type="button" class="card nofit" style="--i:${i}" data-slot="roof" data-id="${o.id}" aria-disabled="true"><span class="thumb">${thumb}</span><b>${o.name}</b><small>No roof on a Formula</small></button>`;
  }
  if (slot === 'body') {
    return `<button type="button" class="card body${on ? ' on' : ''}" style="--i:${i}" data-slot="body" data-id="${o.id}" aria-pressed="${on}"><span class="thumb wide">${thumb}</span><b>${o.name}</b><small>${o.tag}</small><span class="cost">${euro(BODY_PRICE[o.id])}</span></button>`;
  }
  const name = locked ? (slot === 'paint' ? 'Secret paint' : 'Secret part') : o.name;
  const sub = locked ? `Hidden ${WHERE[key]}` : cost ? `<span class="cost">+${euro(cost)}</span>` : '<small>Included</small>';
  return `<button type="button" class="card${on ? ' on' : ''}${locked ? ' locked' : ''}" style="--i:${i}" data-slot="${slot}" data-id="${o.id}" aria-pressed="${on}" ${locked ? `aria-label="Locked: ${name}, hidden ${WHERE[key]}"` : ''}>
    <span class="thumb">${thumb}</span><span class="lock">${ICON.lock}</span><b>${name}</b>${locked ? `<small>${sub}</small>` : sub}</button>`;
}
const cardsFor = (slot, list, start = 0) => `<div class="cards">${list.map((o, i) => card(slot, o, i + start)).join('')}</div>`;

function statsHTML() {
  const s = statsOf(style);
  return `<div class="stats" id="stats">${STATS.map(([k, label, c]) => `<div class="stat" data-k="${k}"><label>${label}</label><output>${s[k]}/10</output><div class="bar" style="--c:${c}"><i style="width:${s[k] * 10}%"></i></div></div>`).join('')}</div>`;
}
const actionsHTML = () => `<div class="actions"><button type="button" class="rev" id="rev" title="Rev the engine (R)">${ICON.rev}<span>Rev</span></button><button type="button" class="big" id="ready">${ICON.flag}Ready to roll</button></div>`;

function partsHTML() {
  if (cat === 'body') {
    const b = bodyOf(style);
    return `<div class="panel-head"><h2>Body</h2><p>${BODIES.length} cars</p></div>
      <div class="scroll"><div class="scroll-inner">
        ${cardsFor('body', BODIES)}
        <dl class="specs"><dt>Printed size</dt><dd>about ${b.size} long</dd><dt>Made</dt><dd>3D printed to order, just for you</dd><dt>Price</dt><dd>from ${euro(BODY_PRICE[b.id])} with paint and cream hubs</dd></dl>
      </div></div>`;
  }
  if (cat === 'paint') {
    const nf = SPECIAL.filter((p) => found.has('paint:' + p.id)).length;
    return `<div class="panel-head"><h2>Paint</h2><p>${BASIC.length + SPECIAL.length} paints</p></div>
      <div class="scroll"><div class="scroll-inner">
        <div class="group-label">Paints</div>${cardsFor('paint', BASIC)}
        <div class="group-label">Special · ${nf}/${SPECIAL.length} found</div>${cardsFor('paint', SPECIAL, BASIC.length)}
        <p class="note">Special paints hide in glowing capsule boxes in the world. Find one on a test drive and it shows up here.</p>
      </div></div>`;
  }
  if (cat === 'wheels') {
    return `<div class="panel-head"><h2>Wheels</h2><p>Chunky tyres on every car</p></div>
      <div class="scroll"><div class="scroll-inner"><div class="group-label">Rims</div>${cardsFor('rims', SLOTS.rims)}</div></div>`;
  }
  if (cat === 'spoiler') {
    return `<div class="panel-head"><h2>Spoiler</h2><p>For the fast and the fancy</p></div>
      <div class="scroll"><div class="scroll-inner">${cardsFor('spoiler', SLOTS.spoiler)}<p class="note">Spoilers clip onto the back of the car. Secret parts hide in glowing capsule boxes in the world: find one on a test drive and it shows up here.</p></div></div>`;
  }
  return `<div class="panel-head"><h2>Extras</h2><p>Roof and exhaust</p></div>
    <div class="scroll"><div class="scroll-inner">
      <div class="group-label">On the roof</div>${cardsFor('roof', SLOTS.roof)}${noRoof(style) ? '<p class="note">A Formula car has no roof, so roof extras stay in the box.</p>' : ''}
      <div class="group-label">Exhaust</div>${cardsFor('exhaust', SLOTS.exhaust, SLOTS.roof.length)}
    </div></div>`;
}

function finishHTML() {
  const chips = [['body', bodyOf(style).name], ['paint', paintOf(style.paint).name], ['rims', optName('rims', style.rims)], ['spoiler', optName('spoiler', style.spoiler)], ...(noRoof(style) ? [] : [['roof', optName('roof', style.roof)]]), ['exhaust', optName('exhaust', style.exhaust)]];
  const col = paintOf(style.paint);
  return `<div class="finish">
    <h2>Ready to roll!</h2>
    <p class="sub">Your tiny ${bodyOf(style).name}, just as you built it.</p>
    <div class="chips">${chips.map(([k, n], i) => `<span class="chip" style="--i:${i}">${k === 'paint' ? `<i style="background:${col.swatch || col.color}"></i>` : ''}${n}</span>`).join('')}</div>
    ${statsHTML()}
    <div class="total"><span>Printed size about ${bodyOf(style).size} long</span><strong>${euro(priceOf(style))}</strong></div>
    <div class="row"><a class="big" id="drive" href="#" target="_blank" rel="noopener">${ICON.drive}Test drive</a><button type="button" class="big alt" id="buy">${ICON.cart}Buy it</button></div>
    <div class="links"><button type="button" class="link" id="tune">‹ Keep tuning</button><button type="button" class="link" id="share">Copy share link</button></div>
  </div>`;
}

function render(animateCards = true) {
  catsEl.querySelectorAll('.cat').forEach((b) => { const on = !finishing && b.dataset.cat === cat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  body.innerHTML = finishing ? finishHTML() : partsHTML() + statsHTML() + actionsHTML();
  if (!animateCards) body.querySelectorAll('.card,.body-card').forEach((c) => (c.style.animation = 'none'));
  if (finishing) {
    $('drive').href = worldLink();
    $('drive').addEventListener('click', () => { save(); sound.pick(); toast('Opening the world with your car…'); });
    $('buy').addEventListener('click', () => { sound.pick(); openCheckout(); });
    $('tune').addEventListener('click', () => { sound.tab(); finish(false); });
    $('share').addEventListener('click', share);
  } else {
    $('rev').addEventListener('click', rev);
    $('ready').addEventListener('click', () => finish(true));
  }
  requestAnimationFrame(frameCar);
  // (on phones, slide the strip so the picked card is in view)
  const sc = body.querySelector('.scroll'), on = sc?.querySelector('.card.on');
  if (sc && on && innerWidth < 900) sc.scrollLeft = Math.max(0, on.offsetLeft - sc.offsetLeft - 14);
}

body.addEventListener('click', (e) => {
  const c = e.target.closest('.card');
  if (!c) return;
  sound.wake();
  greetDone();
  const { slot, id } = c.dataset;
  if (c.classList.contains('nofit')) {
    sound.locked();
    c.classList.remove('nope'); void c.offsetWidth; c.classList.add('nope');
    toast('A Formula car has no roof. Pick another body to use roof extras.');
    return;
  }
  if (!unlocked(slot, id)) {
    sound.locked();
    c.classList.remove('nope'); void c.offsetWidth; c.classList.add('nope');
    toast(`🔍 Find it ${WHERE[slot + ':' + id]} on a test drive`);
    return;
  }
  stage.flyTo(SLOT_VIEW[slot], 0.9);
  if (slot === 'body' && style.body !== id) sound.print();
  if (style[slot] === id) { stage.bounce(0.5); return; }
  sound.pick();
  style = { ...style, [slot]: id };
  stage.apply(style, { animate: slot });
  save();
  body.querySelectorAll(`.card[data-slot="${slot}"]`).forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
  updateStats();
  updatePrice(true);
  if (slot === 'body') setTimeout(() => render(false), 60);
});

function updateStats() {
  const s = statsOf(style);
  STATS.forEach(([k]) => {
    const el = body.querySelector(`.stat[data-k="${k}"]`);
    if (!el) return;
    el.querySelector('i').style.width = s[k] * 10 + '%';
    el.querySelector('output').textContent = s[k] + '/10';
    el.classList.remove('up', 'down');
    if (s[k] !== lastStats[k]) { void el.offsetWidth; el.classList.add(s[k] > lastStats[k] ? 'up' : 'down'); }
  });
  lastStats = s;
}
function updatePrice(tick) {
  const p = $('price');
  p.textContent = euro(priceOf(style));
  $('size').textContent = bodyOf(style).size + ' toy';
  if (tick) { p.classList.remove('tick'); void p.offsetWidth; p.classList.add('tick'); }
}

function openCat(id, fly) {
  if (finishing) { finishing = false; stage.setFinish(false); }
  cat = id;
  if (fly) stage.flyTo(CATS.find((c) => c.id === id).view);
  render();
}

function rev() {
  sound.wake(); sound.rev(REV[style.body]);
  greetDone();
  stage.rev();
  const b = $('rev');
  if (b) { b.classList.add('go'); setTimeout(() => b.classList.remove('go'), 300); }
}

function finish(on) {
  finishing = on;
  stage.setFinish(on);
  if (on) {
    sound.wake(); greetDone();
    stage.flyTo('finish', 1.6);
    sound.fanfare();
    setTimeout(() => { stage.rev(); sound.rev(REV[style.body]); }, 1300);
  } else stage.flyTo(CATS.find((c) => c.id === cat).view);
  render();
}

// --- hand-off, share, checkout ------------------------------------------------------------------------
function worldLink() { return WORLD_URL + '#car=' + encodeStyle(style); }
function shareLink() { return location.href.split('#')[0] + '#car=' + encodeStyle(style); }
async function share() {
  const url = shareLink();
  try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to a friend!'); }
  catch {
    const m = $('checkout');
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-title"><h3 id="sh-title">Share your car</h3><p>Copy this link and send it:</p><div class="code">${url}</div><div class="actions"><button type="button" class="big" id="sh-close">Done</button></div></div>`;
    m.hidden = false;
    $('sh-close').addEventListener('click', () => { m.hidden = true; });
  }
}
function openCheckout() {
  save();
  const m = $('checkout');
  const lines = [[`Tiny ${bodyOf(style).name}, printed and painted`, BODY_PRICE[style.body]], ...KEYS.filter((k) => k !== 'body' && !(k === 'roof' && noRoof(style))).map((k) => [`${{ paint: 'Paint', rims: 'Rims', spoiler: 'Spoiler', roof: 'Roof', exhaust: 'Exhaust' }[k]}: ${optName(k, style[k])}`, costOf(k, style[k])])];
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="co-title">
    <h3 id="co-title">Your order</h3>
    <table><tbody>${lines.map(([n, p]) => `<tr><td>${n}</td><td>${p ? euro(p) : 'Included'}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td><td>${euro(priceOf(style))}</td></tr></tfoot></table>
    <p>Checkout opens soon. This preview doesn't take payment, and your design is saved.</p>
    <p>Design code: <span class="code">${encodeStyle(style).toUpperCase().replaceAll('.', '-')}</span></p>
    <div class="actions"><button type="button" class="rev" id="co-close">Back</button><button type="button" class="big" id="co-copy">Copy design link</button></div>
  </div>`;
  m.hidden = false;
  $('co-close').focus();
  const close = () => { m.hidden = true; sound.tab(); };
  $('co-close').addEventListener('click', close);
  $('co-copy').addEventListener('click', share);
  m.addEventListener('click', (e) => { if (e.target === m) close(); }, { once: true });
}

let toastT = 0;
function toast(text, ms = 2600) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), ms);
}
let greeted = false;
function greetDone() { if (!greeted) { greeted = true; hello.classList.add('gone'); } }
stage.renderer.domElement.addEventListener('pointerdown', () => { sound.wake(); setTimeout(greetDone, 1200); });

// keep the car in the open part of the screen, beside the panel or above the sheet
function frameCar() {
  const wide = innerWidth >= 900;
  if (wide) stage.setShift(Math.round((panel.offsetWidth + 16 - 124) / 2), 0);
  else stage.setShift(0, Math.round(panel.offsetHeight * 0.42));
}
addEventListener('resize', frameCar);
// the category rail sits on its own at the left on wide screens, and at the top of the sheet on phones
function placeCats() {
  const wide = innerWidth >= 900;
  if (wide && catsEl.parentElement !== document.body) document.body.appendChild(catsEl);
  if (!wide && catsEl.parentElement !== panel) panel.prepend(catsEl);
}
addEventListener('resize', placeCats);
placeCats();

// sound toggle
const muteBtn = $('mute');
const drawMute = () => { muteBtn.innerHTML = sound.muted ? ICON.soundOff : ICON.soundOn; muteBtn.setAttribute('aria-label', sound.muted ? 'Sound on' : 'Sound off'); };
muteBtn.addEventListener('click', () => { sound.setMuted(!sound.muted); drawMute(); if (!sound.muted) sound.tab(); });
drawMute();

addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if (e.key === 'Escape' && !$('checkout').hidden) { $('checkout').hidden = true; return; }
  if ((e.key === 'r' || e.key === 'R') && !e.repeat) rev();
  const n = Number(e.key);
  if (n >= 1 && n <= CATS.length) { sound.wake(); sound.tab(); greetDone(); openCat(CATS[n - 1].id, true); }
});

updatePrice(false);
render();
if (new URLSearchParams(location.hash.slice(1)).get('car')) {
  const extra = KEYS.filter((k) => !unlocked(k, style[k]));
  setTimeout(() => toast(extra.length ? '👀 A shared car! Some of its parts are secrets you can find in the world.' : '👀 A shared car! Change anything you like.', 4200), 900);
}

// handy for poking at it from the console and for the screenshot scripts
window.garage = { stage, get style() { return style; }, openCat, finish, rev, openCheckout, found };
