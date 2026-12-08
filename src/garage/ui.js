import { sound } from '../../configurator/src/sound.js';
import { BASIC, SPECIAL, SLOTS, BODIES, WHERE, DEFAULT, KEYS, BUMPERS, bumpersFor, clean, decodeStyle, encodeStyle, paintOf, optName, isSpecial } from '../../configurator/src/car.js';
import { THUMB } from '../../configurator/src/thumbs.js';
import * as INTERNAL from '../../configurator/src/internalBody.js'; // INTERNAL_ONLY
import './garage.css';

// The Tiny Cars garage: build your car, rev it, then test drive it or buy it. (The configurator's
// main.js, now the world's start screen: the stage is the world's garage on the desk, and Test drive
// opens the garage and hands the very same car to the world, see main.js.)
export function createGarageUI({ stage, onTestDrive, onMute }) {

// --- prices and stats (example numbers until the real ones are set) ---------------------------------
const BODY_PRICE = { hatch: 24, sixties: 24, city: 25, suv: 28, trekker: 29, sport: 29, coupe: 30, formula: 32 };
const IB = INTERNAL.INTERNAL_BODY; // INTERNAL_ONLY (the temporary test body: see configurator/src/internalBody.js)
if (IB) BODY_PRICE[IB.id] = INTERNAL.PRICE;
const bodyOf = (s) => BODIES.find((b) => b.id === s.body);
// a part that doesn't fit this body (no roof, bonnet or sills on the open-wheel formula car)
const NOFIT = { roof: 'No roof on a Formula', hood: 'No bonnet on a Formula', skirt: 'No sills on open wheels' };
const nofit = (slot, s = style) => (s.body === 'formula' && NOFIT[slot] ? NOFIT[slot] : null);
const noRoof = (s) => !!nofit('roof', s);
const COST = {
  'paint:*special': 4, 'spoiler:gold': 5, 'spoiler:wing': 4, 'rims:star': 3, 'rims:neon': 4, 'roof:surf': 3, 'exhaust:twin': 2,
  'spoiler:duck': 3, 'spoiler:lip': 2, 'spoiler:gt': 5, 'spoiler:twin': 5, 'spoiler:fin': 3,
  'rims:chrome': 3, 'rims:midnight': 2, 'rims:gold': 4, 'rims:spokes': 3, 'rims:turbine': 3,
  'tyres:slick': 2, 'tyres:mud': 3, 'tyres:whitewall': 2, 'tyres:redline': 2, 'tyres:blueline': 2, 'tyres:candy': 2, 'tyres:cream': 2,
  'roof:lights': 3, 'roof:box': 3, 'roof:basket': 3, 'roof:tent': 4, 'roof:duck': 4,
  'exhaust:single': 2, 'exhaust:quad': 3, 'exhaust:center': 3, 'exhaust:side': 4, 'exhaust:stacks': 4, 'exhaust:rally': 3,
  'hood:vents': 2, 'hood:blower': 4, 'hood:louvres': 2, 'hood:ram': 3, 'hood:snorkel': 3, 'hood:lamps': 3,
  'skirt:race': 3, 'skirt:step': 3, 'skirt:tube': 3, 'skirt:cream': 1, 'skirt:vents': 2, 'skirt:lights': 3,
  'glow:*': 3, 'glow:rainbow': 5, 'decal:*': 2, 'bumper:*': 3, 'bumper:winch': 4,
};
const costOf = (slot, id, s = style) => {
  if (slot === 'body' || nofit(slot, s) || id === DEFAULT[slot]) return 0;
  if (slot === 'paint') return SPECIAL.some((p) => p.id === id) ? COST['paint:*special'] : 0;
  if ((slot === 'glow' || slot === 'decal') && id === 'none') return 0;
  return COST[slot + ':' + id] ?? COST[slot + ':*'] ?? 0;
};
const priceOf = (s) => BODY_PRICE[s.body] + KEYS.reduce((n, k) => n + costOf(k, s[k], s), 0);
const STAT_BASE = { speed: 5, drift: 5, style: 4, cute: 8 };
const MOD = {
  'body:suv': { speed: -1, drift: -1, cute: 1, style: 1 }, 'body:sport': { speed: 3, drift: 2, style: 2, cute: -2 }, 'body:formula': { speed: 5, drift: 1, style: 2, cute: -1 },
  'body:sixties': { cute: 2, speed: -1, drift: 1 }, 'body:city': { speed: 1, style: 1 }, 'body:trekker': { speed: -2, cute: 1, style: 2 }, 'body:coupe': { speed: 2, drift: 3, style: 3, cute: -1 },
  'paint:lava': { style: 3, speed: 1 }, 'paint:gold': { style: 3 }, 'paint:aurora': { style: 3, cute: 1 }, 'paint:neon': { style: 3 },
  'paint:bubblegum': { cute: 2 }, 'paint:cherry': { speed: 1 }, 'paint:sunny': { cute: 1 }, 'paint:grape': { style: 1 }, 'paint:sky': { drift: 1 }, 'paint:mint': { cute: 1 }, 'paint:cream': { style: 1 },
  'spoiler:gold': { style: 2, speed: 1, drift: 1 }, 'spoiler:wing': { speed: 2, drift: 2, cute: -1 }, 'spoiler:duck': { style: 2, drift: 1 }, 'spoiler:lip': { speed: 1 },
  'spoiler:gt': { speed: 2, drift: 1, style: 1, cute: -1 }, 'spoiler:twin': { speed: 1, drift: 2, style: 1 }, 'spoiler:fin': { style: 2, speed: 1 },
  'rims:star': { style: 1, cute: 1 }, 'rims:neon': { style: 2, drift: 1 }, 'rims:chrome': { style: 2 }, 'rims:midnight': { style: 1, speed: 1 }, 'rims:gold': { style: 2 }, 'rims:spokes': { style: 1, drift: 1 }, 'rims:turbine': { speed: 1, style: 1 },
  'tyres:slick': { speed: 1, drift: 1 }, 'tyres:mud': { speed: -1, cute: 1, style: 1 }, 'tyres:whitewall': { style: 1, cute: 1 }, 'tyres:redline': { style: 1, speed: 1 }, 'tyres:blueline': { style: 1, drift: 1 }, 'tyres:candy': { cute: 2 }, 'tyres:cream': { cute: 1, style: 1 },
  'roof:bag': { cute: 1 }, 'roof:bare': { speed: 1, cute: -1 }, 'roof:surf': { style: 1, cute: 1, drift: -1 }, 'roof:lights': { style: 1 }, 'roof:box': { cute: 1 }, 'roof:basket': { cute: 1, style: 1 }, 'roof:tent': { cute: 2, speed: -1 }, 'roof:duck': { cute: 3, speed: -1 },
  'exhaust:twin': { speed: 1, style: 1 }, 'exhaust:single': { speed: 1 }, 'exhaust:quad': { speed: 1, style: 1 }, 'exhaust:center': { speed: 1, style: 1 }, 'exhaust:side': { style: 2 }, 'exhaust:stacks': { style: 2, cute: 1 }, 'exhaust:rally': { drift: 1, style: 1 },
  'hood:blower': { speed: 2, cute: -1 }, 'hood:ram': { speed: 1 }, 'hood:vents': { speed: 1 }, 'hood:louvres': { style: 1 }, 'hood:snorkel': { style: 1, cute: 1 }, 'hood:lamps': { style: 1, cute: 1 },
  'bumper:splitter': { speed: 1, drift: 1 }, 'bumper:canards': { drift: 1, style: 1 }, 'bumper:bubble': { cute: 2 }, 'bumper:bullbar': { style: 1, cute: 1 }, 'bumper:rally': { style: 1, drift: 1 },
  'skirt:race': { speed: 1, style: 1 }, 'skirt:lights': { style: 1 }, 'skirt:cream': { cute: 1 },
  'glow:*': { style: 2 }, 'glow:rainbow': { style: 2, cute: 1 }, 'decal:flames': { speed: 1, style: 1 }, 'decal:hearts': { cute: 2 }, 'decal:stars': { cute: 1, style: 1 }, 'decal:stripe': { speed: 1 }, 'decal:number': { speed: 1 }, 'decal:checker': { drift: 1 }, 'decal:bolt': { speed: 1, style: 1 },
};
if (IB) MOD['body:' + IB.id] = INTERNAL.STATS; // INTERNAL_ONLY
function statsOf(s) {
  const o = { ...STAT_BASE };
  KEYS.forEach((k) => { if (nofit(k, s) || ((k === 'glow' || k === 'decal') && s[k] === 'none')) return; Object.entries(MOD[k + ':' + s[k]] || MOD[k + ':*'] || {}).forEach(([st, d]) => (o[st] += d)); });
  for (const k in o) o[k] = Math.max(1, Math.min(10, o[k]));
  return o;
}
const STATS = [['speed', 'Speed', '#ff9a3c'], ['drift', 'Drift', '#6fe3ff'], ['style', 'Style', '#c58bff'], ['cute', 'Cute', '#ff8fc0']];

// --- what's saved in this browser --------------------------------------------------------------------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* (private window: just not kept) */ } },
};
let found = new Set((store.get('tinycars.found') || []).filter((k) => k in WHERE));
// Creator mode: everything unlocked on the creator's own device, with a switch back to the player's view.
// (Only a convenience switch kept in this browser, not security: real sign-in comes with the real website.)
const CREATOR_KEY = 'pitcrew-4417';
{
  const h = location.hash.slice(1), q = new URLSearchParams(location.search);
  if (h === 'creator-' + CREATOR_KEY || q.get('creator') === CREATOR_KEY) { store.set('tinycars.creator', true); history.replaceState(null, '', location.pathname + location.search.replace(/[?&]creator=[^&]*/, '')); }
}
const creator = { on: !!store.get('tinycars.creator'), view: store.get('tinycars.creatorView') || 'creator' };
const creatorAll = () => creator.on && creator.view === 'creator';
const unlocked = (slot, id) => creatorAll() || !isSpecial(slot, id) || found.has(slot + ':' + id);
let style;
{
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('car')) style = decodeStyle(h.get('car')); // (a shared car: shown as it was built)
  else {
    style = clean((store.get('tinycars.creator') && store.get('tinycars.creatorStyle')) || store.get('tinycars.style'));
    for (const k of KEYS) if (!unlocked(k, style[k])) style[k] = DEFAULT[k];
  }
}
const save = () => {
  const keep = { ...style };
  for (const k of KEYS) if (!unlocked(k, keep[k])) keep[k] = DEFAULT[k];
  store.set('tinycars.style', keep);
  if (creator.on) store.set('tinycars.creatorStyle', style);
};

// --- icons ---------------------------------------------------------------------------------------------
const svg = (body, vb = '0 0 40 40') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
const ICON = {
  body: svg('<path d="M4 25h32l-1.5-6-6-1.6-3.6-5.4H14.4l-4 5.2L5.5 19z" fill="currentColor" opacity=".9"/><path d="M15.6 13.6h4.6v4h-7.4zM22 13.6h3.6l2.6 4H22z" class="d" opacity=".55"/><circle cx="12" cy="26" r="4" class="d" stroke="currentColor" stroke-width="2"/><circle cx="28" cy="26" r="4" class="d" stroke="currentColor" stroke-width="2"/>'),
  paint: svg('<path d="M9 30c0-4 3-5 3-9 0 0 9-12 17-15 2 0 3 1 3 3-3 8-15 17-15 17-4 0-5 3-9 3z" fill="currentColor"/><circle cx="10" cy="31" r="3.4" fill="#ff8fc0"/><circle cx="27" cy="10" r="2" class="d" opacity=".45"/>'),
  wheels: svg('<circle cx="20" cy="20" r="14" fill="currentColor"/><circle cx="20" cy="20" r="7.5" class="d" opacity=".55"/><circle cx="20" cy="20" r="3" fill="currentColor"/><g class="ds" stroke-width="2.4" opacity=".55"><path d="M20 6.5v5M20 28.5v5M6.5 20h5M28.5 20h5"/></g>'),
  spoiler: svg('<path d="M5 13.5l30-3v5l-30 3z" fill="currentColor"/><path d="M12 18v10M28 16.5v11" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M4 31h32" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".5"/>'),
  accessories: svg('<rect x="8" y="10" width="24" height="15" rx="3" fill="currentColor"/><path d="M16 10V7.5h8V10" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M20 10v15" class="ds" stroke-width="2.6" opacity=".5"/><path d="M5 30h30" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".5"/>'),
  front: svg('<path d="M6 30h28l-1-8-6-2-4-7H17l-4 7-6 2z" fill="currentColor"/><path d="M15 15h10l3 6H12z" class="d" opacity=".55"/><rect x="8" y="23" width="5" height="3" rx="1" class="d" opacity=".6"/><rect x="27" y="23" width="5" height="3" rx="1" class="d" opacity=".6"/><path d="M5 33h30" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  rev: svg('<path d="M6 27a14 14 0 1 1 28 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M20 27l8-9" stroke="#ff9a3c" stroke-width="3.4" stroke-linecap="round"/><circle cx="20" cy="27" r="3" fill="currentColor"/>'),
  drive: svg('<circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="20" cy="20" r="3.4" fill="currentColor"/><path d="M8 18h9M23 18h9M20 23v9" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>'),
  cart: svg('<path d="M5 8h5l4 17h17l3-12H12" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="31" r="2.8" fill="currentColor"/><circle cx="28" cy="31" r="2.8" fill="currentColor"/>'),
  flag: svg('<path d="M9 34V6" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M10 7h22l-4 7 4 7H10z" fill="currentColor"/><path d="M15 7h5v7h-5zM25 14h5v7h-5zM20 14h5v7h-5z" fill="#2b2140" opacity=".6"/>'),
  lock: svg('<rect x="9" y="17" width="22" height="16" rx="4" fill="#fff6ea"/><path d="M13 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#fff6ea" stroke-width="3.6"/>'),
  soundOn: svg('<path d="M6 16h6l8-7v22l-8-7H6z" fill="currentColor"/><path d="M25 14a8 8 0 0 1 0 12M28.5 10a13 13 0 0 1 0 20" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  soundOff: svg('<path d="M6 16h6l8-7v22l-8-7H6z" fill="currentColor"/><path d="M25 15l9 10M34 15l-9 10" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
};
const W = (cx, r) => `<circle cx="${cx}" cy="${62 - r}" r="${r}" fill="#2d313b"/><circle cx="${cx}" cy="${62 - r}" r="${r * 0.42}" fill="#f4ead6"/>`;
const BODY_SVG = {
  hatch: (c) => svg(`<path d="M8 52h84l-4-13-13-4-9-13H33l-9 13-12 4z" fill="${c}"/><path d="M35 25h11v10H29zM50 25h9l6 10H50z" fill="#34475a"/><rect x="40" y="15" width="16" height="7" rx="1.5" fill="#3fb5a6"/>${W(27, 9)}${W(73, 9)}`, '0 0 100 66'),
  suv: (c) => svg(`<path d="M5 50h90l-3-16-11-4-7-14H24l-8 14-10 3z" fill="${c}"/><path d="M27 19h16v11H21zM47 19h15v11H47zM66 19h7l5 11H66z" fill="#34475a"/><rect x="25" y="13" width="44" height="3" fill="#3a3f4a"/><rect x="2" y="30" width="5" height="14" rx="2" fill="#2d313b"/>${W(25, 11)}${W(75, 11)}`, '0 0 100 66'),
  sport: (c) => svg(`<path d="M4 54h92l-2-7-8-3-24-8-12-9H37L26 37 8 42z" fill="${c}"/><path d="M38 30h13v7H32zM54 30h7l9 7H54z" fill="#34475a"/><path d="M6 40h12l1 3H6z" fill="#2f3140"/>${W(25, 8.5)}${W(76, 8)}`, '0 0 100 66'),
  sixties: (c) => svg(`<path d="M14 50h72l-1-12-6-3-4-13H28l-4 13-8 3z" fill="${c}"/><path d="M31 24h15v10H27zM50 24h16l3 10H50z" fill="#34475a"/><rect x="28" y="19" width="46" height="5" rx="1.5" fill="#f4ead6"/><circle cx="85" cy="37" r="3" fill="#fff4d6"/>${W(28, 8)}${W(72, 8)}`, '0 0 100 66'),
  city: (c) => svg(`<path d="M6 50h88l-2-11-12-4-10-14H34l-14 15-12 3z" fill="${c}"/><path d="M37 24h16v11H26zM57 24h18l6 11H57z" fill="#34475a"/><path d="M82 38h10v2H82z" fill="#2f3140"/>${W(25, 9)}${W(75, 9)}`, '0 0 100 66'),
  trekker: (c) => svg(`<path d="M8 50h86V32l-3-2H62V15H14v15l-6 2z" fill="${c}"/><path d="M18 19h18v10H18zM40 19h18v10H40z" fill="#34475a"/><rect x="12" y="11" width="52" height="5" rx="1" fill="#f4ead6"/><circle cx="7" cy="38" r="6" fill="#2d313b"/><circle cx="91" cy="38" r="3" fill="#fff4d6"/>${W(27, 11)}${W(76, 11)}`, '0 0 100 66'),
  coupe: (c) => svg(`<path d="M4 52h92l-2-8-10-3-14-2-14-10H40L22 40l-16 3z" fill="${c}"/><path d="M41 31h14v8H31zM58 31h7l9 8H58z" fill="#34475a"/><circle cx="91" cy="44" r="3" fill="#fff4d6"/>${W(25, 8.5)}${W(76, 8.5)}`, '0 0 100 66'),
  formula: (c) => svg(`<path d="M10 50h82l2-5-30-6-16-3H32l-12 3-9 4z" fill="${c}"/><circle cx="44" cy="31" r="6" fill="#fff6ea"/><rect x="46" y="29" width="4" height="3" fill="#34475a"/><path d="M4 38h10v12H4z" fill="#3a3f4a"/><path d="M4 36h12v3H4z" fill="${c}"/><path d="M90 46h8v5h-8z" fill="${c}"/>${W(22, 10)}${W(80, 8)}`, '0 0 100 66'),
};

const CATS = [
  { id: 'body', name: 'Body', view: 'body' },
  { id: 'paint', name: 'Paint', view: 'paint' },
  { id: 'wheels', name: 'Wheels', view: 'wheels' },
  { id: 'spoiler', name: 'Spoiler', view: 'spoiler' },
  { id: 'front', name: 'Front', view: 'front' },
  { id: 'accessories', name: 'Extras', view: 'roof' },
];
const REV = { hatch: 1, sixties: 1.1, city: 1.05, suv: 0.8, trekker: 0.75, sport: 1.2, coupe: 1.15, formula: 1.45 };
if (IB) { REV[IB.id] = INTERNAL.REV; BODY_SVG[IB.id] = (c) => svg(INTERNAL.svg(c), '0 0 100 66'); } // INTERNAL_ONLY
const SLOT_VIEW = { body: 'body', paint: 'paint', decal: 'side', rims: 'wheels', tyres: 'wheels', spoiler: 'spoiler', bumper: 'front', hood: 'front', roof: 'roof', exhaust: 'exhaust', skirt: 'side', glow: 'side' };
const LABEL = { paint: 'Paint', decal: 'Decals', rims: 'Rims', tyres: 'Tyres', spoiler: 'Spoiler', bumper: 'Bumper', hood: 'Bonnet', roof: 'Roof', exhaust: 'Exhaust', skirt: 'Side skirts', glow: 'Underglow' };

// --- the stage ---------------------------------------------------------------------------------------
stage.fx.onClunk = () => sound.clunk();
stage.fx.onSpray = () => sound.spray();
stage.fx.onWhoosh = () => sound.whoosh();
stage.apply(style);
setTimeout(() => stage.flyTo('overview', 2.2), 150);

// --- UI ------------------------------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const uiRoot = $('garage-ui');
let shown = true;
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
  const thumb = slot === 'paint' ? `<span class="swatch" style="background:${o.swatch || o.color}"></span>` : slot === 'body' ? BODY_SVG[o.id](paintCol) : THUMB(slot, o.id, paintCol, style.body);
  const nf = nofit(slot);
  if (nf) return `<button type="button" class="card nofit" style="--i:${i}" data-slot="${slot}" data-id="${o.id}" aria-disabled="true"><span class="thumb">${thumb}</span><b>${o.name}</b><small>${nf}</small></button>`;
  if (slot === 'body') {
    return `<button type="button" class="card body${on ? ' on' : ''}" style="--i:${i}" data-slot="body" data-id="${o.id}" aria-pressed="${on}"><span class="thumb wide">${thumb}</span><b>${o.name}</b><small>${o.tag}</small><span class="cost">${euro(BODY_PRICE[o.id])}</span></button>`;
  }
  const name = locked ? (slot === 'paint' ? 'Secret paint' : 'Secret part') : o.name;
  const sub = locked ? `Hidden ${WHERE[key]}` : cost ? `<span class="cost">+${euro(cost)}</span>` : '<small>Included</small>';
  return `<button type="button" class="card${on ? ' on' : ''}${locked ? ' locked' : ''}" style="--i:${i}" data-slot="${slot}" data-id="${o.id}" aria-pressed="${on}" ${locked ? `aria-label="Locked: ${name}, hidden ${WHERE[key]}"` : ''}>
    <span class="thumb">${thumb}</span><span class="lock">${ICON.lock}</span><b>${name}</b>${locked ? `<small>${sub}</small>` : sub}</button>`;
}
const group = (slot, list, start = 0, label = LABEL[slot]) => `<div class="group-label">${label}</div>${cardsFor(slot, list, start)}`;
const cardsFor = (slot, list, start = 0) => `<div class="cards">${list.map((o, i) => card(slot, o, i + start)).join('')}</div>`;

function statsHTML() {
  const s = statsOf(style);
  return `<div class="stats" id="stats">${STATS.map(([k, label, c]) => `<div class="stat" data-k="${k}"><label>${label}</label><output>${s[k]}/10</output><div class="bar" style="--c:${c}"><i style="width:${s[k] * 10}%"></i></div></div>`).join('')}</div>`;
}
const actionsHTML = () => `<div class="actions"><button type="button" class="rev" id="rev" title="Rev the engine (R)">${ICON.rev}<span>Rev</span></button><button type="button" class="big" id="ready">${ICON.flag}Ready to roll</button></div>`;

function partsHTML() {
  if (cat === 'body') {
    const b = bodyOf(style);
    const groups = [...new Set(BODIES.map((x) => x.group))];
    let n = 0;
    return `<div class="panel-head"><h2>Body</h2><p>${BODIES.length} cars</p></div>
      <div class="scroll"><div class="scroll-inner">
        ${groups.map((g) => { const list = BODIES.filter((x) => x.group === g); const h = group('body', list, n, g); n += list.length; return h; }).join('')}
        <dl class="specs"><dt>Printed size</dt><dd>about ${b.size} long</dd><dt>Made</dt><dd>3D printed to order, just for you</dd><dt>Price</dt><dd>from ${euro(BODY_PRICE[b.id])} with paint and cream hubs</dd></dl>
      </div></div>`;
  }
  if (cat === 'paint') {
    const nf = SPECIAL.filter((p) => unlocked('paint', p.id)).length;
    return `<div class="panel-head"><h2>Paint</h2><p>${BASIC.length + SPECIAL.length} paints · ${SLOTS.decal.length} decals</p></div>
      <div class="scroll"><div class="scroll-inner">
        ${group('paint', BASIC, 0, 'Paints')}
        ${group('paint', SPECIAL, BASIC.length, `Special · ${nf}/${SPECIAL.length} found`)}
        ${group('decal', SLOTS.decal, BASIC.length + SPECIAL.length)}
        <p class="note">Special paints hide in glowing capsule boxes in the world. Find one on a test drive and it shows up here.</p>
      </div></div>`;
  }
  if (cat === 'wheels') {
    return `<div class="panel-head"><h2>Wheels</h2><p>Chunky tyres on every car</p></div>
      <div class="scroll"><div class="scroll-inner">${group('rims', SLOTS.rims)}${group('tyres', SLOTS.tyres, SLOTS.rims.length)}</div></div>`;
  }
  if (cat === 'spoiler') {
    return `<div class="panel-head"><h2>Spoiler</h2><p>For the fast and the fancy</p></div>
      <div class="scroll"><div class="scroll-inner">${cardsFor('spoiler', SLOTS.spoiler)}<p class="note">Spoilers clip onto the back of the car. Secret parts hide in glowing capsule boxes in the world: find one on a test drive and it shows up here.</p></div></div>`;
  }
  if (cat === 'front') {
    const f = style.body === 'formula';
    return `<div class="panel-head"><h2>Front</h2><p>Made for the ${bodyOf(style).name}</p></div>
      <div class="scroll"><div class="scroll-inner">${group('bumper', bumpersFor(style.body), 0, f ? 'Front wing' : 'Bumper')}${group('hood', SLOTS.hood, 8)}
      ${f ? '<p class="note">A Formula car has no bonnet, so bonnet parts stay in the box.</p>' : ''}</div></div>`;
  }
  return `<div class="panel-head"><h2>Extras</h2><p>Roof, pipes, sills and glow</p></div>
    <div class="scroll"><div class="scroll-inner">
      ${group('roof', SLOTS.roof, 0, 'On the roof')}${noRoof(style) ? '<p class="note">A Formula car has no roof, so roof extras stay in the box.</p>' : ''}
      ${group('exhaust', SLOTS.exhaust, 8)}${group('skirt', SLOTS.skirt, 16)}${group('glow', SLOTS.glow, 24)}
    </div></div>`;
}

function finishHTML() {
  const chips = [['body', bodyOf(style).name], ...KEYS.filter((k) => k !== 'body' && !nofit(k) && (k === 'paint' || style[k] !== DEFAULT[k])).map((k) => [k, optName(k, style[k])])];
  const col = paintOf(style.paint);
  return `<div class="finish">
    <h2>Ready to roll!</h2>
    <p class="sub">Your tiny ${bodyOf(style).name}, just as you built it.</p>
    <div class="chips">${chips.map(([k, n], i) => `<span class="chip" style="--i:${i}">${k === 'paint' ? `<i style="background:${col.swatch || col.color}"></i>` : ''}${n}</span>`).join('')}</div>
    ${statsHTML()}
    <div class="total"><span>Printed size about ${bodyOf(style).size} long</span><strong>${euro(priceOf(style))}</strong></div>
    <div class="row"><button type="button" class="big" id="drive">${ICON.drive}Test drive</button><button type="button" class="big alt" id="buy">${ICON.cart}Buy it</button></div>
    <div class="links"><button type="button" class="link" id="tune">‹ Keep tuning</button><button type="button" class="link" id="share">Copy share link</button></div>
  </div>`;
}

function render(animateCards = true) {
  catsEl.querySelectorAll('.cat').forEach((b) => { const on = !finishing && b.dataset.cat === cat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  body.innerHTML = finishing ? finishHTML() : partsHTML() + statsHTML() + actionsHTML();
  if (!animateCards) body.querySelectorAll('.card,.body-card').forEach((c) => (c.style.animation = 'none'));
  if (finishing) {
    $('drive').addEventListener('click', () => { save(); sound.pick(); onTestDrive({ ...style }); });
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
    toast(`${nofit(slot)}. Pick another body to use it.`);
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
  if (slot === 'body' && IB && id === IB.id) style = { ...style, ...INTERNAL.LOOK }; // INTERNAL_ONLY
  if (slot === 'body' && !BUMPERS[id].includes(style.bumper)) style.bumper = 'stock';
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
  const lines = [[`Tiny ${bodyOf(style).name}, printed and painted`, BODY_PRICE[style.body]], ...KEYS.filter((k) => k !== 'body' && !nofit(k)).map((k) => [`${LABEL[k]}: ${optName(k, style[k])}`, costOf(k, style[k])])];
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
  const t = $('g-toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), ms);
}
let greeted = false;
function greetDone() { if (!greeted) { greeted = true; hello.classList.add('gone'); } }
document.getElementById('app').addEventListener('pointerdown', () => { if (!shown) return; sound.wake(); setTimeout(greetDone, 1200); });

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
  if (wide && catsEl.parentElement !== uiRoot) uiRoot.appendChild(catsEl);
  if (!wide && catsEl.parentElement !== panel) panel.prepend(catsEl);
}
addEventListener('resize', placeCats);
placeCats();

// sound toggle
const muteBtn = $('mute');
const drawMute = () => { muteBtn.innerHTML = sound.muted ? ICON.soundOff : ICON.soundOn; muteBtn.setAttribute('aria-label', sound.muted ? 'Sound on' : 'Sound off'); };
muteBtn.addEventListener('click', () => { sound.setMuted(!sound.muted); drawMute(); onMute?.(sound.muted); if (!sound.muted) sound.tab(); });
drawMute();

addEventListener('keydown', (e) => {
  if (!shown || e.target.closest('input, textarea')) return;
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

// --- creator mode: a badge to switch views; hold the logo for 2 seconds to enter a creator code -------
const badge = $('creator');
function drawCreator() {
  badge.hidden = !creator.on;
  document.body.classList.toggle('creator-on', creator.on);
  badge.classList.toggle('player', creator.view !== 'creator');
  badge.innerHTML = creator.view === 'creator' ? '<i></i>Creator' : '<i></i>Player view';
  badge.title = creator.view === 'creator' ? 'Everything unlocked. Tap to see the player view.' : 'Seeing what players see. Tap for creator view.';
}
function setCreatorView(v) {
  creator.view = v; store.set('tinycars.creatorView', v);
  if (!creatorAll()) for (const k of KEYS) if (!unlocked(k, style[k])) style[k] = DEFAULT[k];
  stage.apply(style); drawCreator(); render(false); updatePrice(true); updateStats();
  toast(v === 'creator' ? 'Creator view: everything is unlocked' : 'Player view: locks are back, just like a player sees it');
}
badge.addEventListener('click', () => { sound.tab(); setCreatorView(creator.view === 'creator' ? 'player' : 'creator'); });
function creatorSheet() {
  const m = $('checkout');
  m.innerHTML = creator.on
    ? `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cr-title"><h3 id="cr-title">Creator mode is on</h3><p>Everything is unlocked in this browser. Use the badge at the top to switch between creator and player view.</p><div class="actions"><button type="button" class="rev" id="cr-off">Turn off</button><button type="button" class="big" id="cr-close">Done</button></div></div>`
    : `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cr-title"><h3 id="cr-title">Creator code</h3><p><input id="cr-code" type="password" autocomplete="off" placeholder="Enter code" aria-label="Creator code"></p><div class="actions"><button type="button" class="rev" id="cr-close">Cancel</button><button type="button" class="big" id="cr-go">Unlock</button></div></div>`;
  m.hidden = false;
  const close = () => { m.hidden = true; };
  $('cr-close').addEventListener('click', close);
  $('cr-off')?.addEventListener('click', () => { creator.on = false; store.set('tinycars.creator', false); for (const k of KEYS) if (!unlocked(k, style[k])) style[k] = DEFAULT[k]; stage.apply(style); drawCreator(); render(false); updatePrice(true); close(); toast('Creator mode off'); });
  const go = () => {
    if ($('cr-code').value.trim().toLowerCase() !== CREATOR_KEY) { sound.locked(); toast('That code is not right'); return; }
    creator.on = true; creator.view = 'creator'; store.set('tinycars.creator', true); store.set('tinycars.creatorView', 'creator');
    sound.fanfare(); drawCreator(); render(false); close(); toast('Creator mode on: everything is unlocked');
  };
  $('cr-go')?.addEventListener('click', go);
  $('cr-code')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  $('cr-code')?.focus();
}
{
  const logo = document.querySelector('.logo');
  let holdT = 0;
  logo.addEventListener('pointerdown', () => { holdT = setTimeout(creatorSheet, 2000); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => logo.addEventListener(ev, () => clearTimeout(holdT)));
}
drawCreator();

// handy for poking at it from the console and for the screenshot scripts
const api = {
  stage, get style() { return style; }, openCat, finish, rev, openCheckout, get found() { return found; }, creator, setCreatorView, toast,
  get shown() { return shown; },
  // back in the garage after a drive: what you found out there is unlocked here now, and the car is
  // what you drove (a paint picked on the way, say)
  show(s) {
    shown = true;
    found = new Set((store.get('tinycars.found') || []).filter((k) => k in WHERE));
    if (s) style = clean(s);
    uiRoot.classList.remove('leaving'); uiRoot.hidden = false;
    if (finishing) finish(false); else render(false);
    updatePrice(false); updateStats(); frameCar();
  },
  hide() { shown = false; uiRoot.classList.add('leaving'); },
  gone() { uiRoot.hidden = true; },
  setMuted(m) { sound.setMuted(m); drawMute(); },
};
window.garage = api;
return api;
}
