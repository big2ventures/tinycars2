import * as THREE from 'three';
import { P } from './palette.js';

// The car's look: its paint and the parts fitted to it. The basic paints can be changed any time
// from the paint menu; the special paints and the parts are found in the hidden capsule boxes
// (capsules.js) and fitted at a garage (garages.js). What's fitted is saved in the browser, and goes
// with the share link and the Buy button.

export const BASIC = [
  { id: 'tangerine', name: 'Tangerine', color: P.car },
  { id: 'cherry', name: 'Cherry', color: '#e8504a' },
  { id: 'sky', name: 'Sky', color: '#4a9be8' },
  { id: 'mint', name: 'Mint', color: '#4fc98a' },
  { id: 'bubblegum', name: 'Bubblegum', color: '#ff8fc0' },
  { id: 'sunny', name: 'Sunny', color: '#ffd04a' },
  { id: 'cream', name: 'Cream', color: '#f4ecdc' },
  { id: 'grape', name: 'Grape', color: '#9c7ae8' },
];
// the ten things hidden round the board: four special paints and six parts
export const SPECIAL = [
  { id: 'lava', name: 'Lava Glow', color: '#7a2414', emissive: '#ff5a1a', glow: 0.55, swatch: 'linear-gradient(135deg,#ffb03a,#ff4a1a 45%,#5a1410)' },
  { id: 'gold', name: 'Gold', color: '#f0be3c', emissive: '#a86a00', glow: 0.22, metal: 0.35, rough: 0.28, swatch: 'linear-gradient(135deg,#fff0a8,#f0be3c 45%,#b27d10)' },
  { id: 'aurora', name: 'Aurora', color: '#4ff0c0', emissive: '#7a5aff', glow: 0.25, swatch: 'linear-gradient(135deg,#4ff0c0,#7a8aff 55%,#c070ff)' },
  { id: 'neon', name: 'Neon Pink', color: '#ff3fb4', emissive: '#ff3fb4', glow: 0.5, swatch: 'linear-gradient(135deg,#ffb3e6,#ff3fb4 50%,#c0168a)' },
];
export const SLOTS = [
  { id: 'spoiler', name: 'Spoiler', base: 'none', opts: [{ id: 'none', name: 'No spoiler' }, { id: 'gold', name: 'Golden Spoiler' }, { id: 'wing', name: 'Big Wing' }] },
  { id: 'rims', name: 'Rims', base: 'cream', opts: [{ id: 'cream', name: 'Cream hubs' }, { id: 'star', name: 'Star Rims' }, { id: 'neon', name: 'Neon Rims' }] },
  { id: 'roof', name: 'Roof', base: 'bag', opts: [{ id: 'bag', name: 'Suitcase' }, { id: 'bare', name: 'Bare roof' }, { id: 'surf', name: 'Surfboard' }] },
  { id: 'exhaust', name: 'Exhaust', base: 'none', opts: [{ id: 'none', name: 'Tucked away' }, { id: 'twin', name: 'Twin Pipes' }] },
];
// every findable thing, by the key the capsules and the found list use
export const ITEMS = [
  ...SPECIAL.map((p) => ({ key: 'paint:' + p.id, name: p.name, kind: 'paint' })),
  { key: 'spoiler:gold', name: 'Golden Spoiler', kind: 'part' },
  { key: 'spoiler:wing', name: 'Big Wing', kind: 'part' },
  { key: 'rims:star', name: 'Star Rims', kind: 'part' },
  { key: 'rims:neon', name: 'Neon Rims', kind: 'part' },
  { key: 'roof:surf', name: 'Surfboard', kind: 'part' },
  { key: 'exhaust:twin', name: 'Twin Pipes', kind: 'part' },
];
export const itemName = (key) => ITEMS.find((i) => i.key === key)?.name ?? key;
// (the options anyone has without finding anything)
const isBase = (slot, id) => (slot === 'paint' ? BASIC.some((b) => b.id === id) : !ITEMS.some((i) => i.key === slot + ':' + id));
export const DEFAULT = { paint: 'tangerine', spoiler: 'none', rims: 'cream', roof: 'bag', exhaust: 'none' };

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* (private window: just not kept) */ } },
};
const valid = (slot, id) => (slot === 'paint' ? [...BASIC, ...SPECIAL].some((p) => p.id === id) : SLOTS.find((s) => s.id === slot)?.opts.some((o) => o.id === id));
const clean = (s) => { const o = { ...DEFAULT }; for (const k of Object.keys(DEFAULT)) if (s && valid(k, s[k])) o[k] = s[k]; return o; };

// --- the share link's car: "paint.spoiler.rims.roof.exhaust" ---------------------------------------
export const encodeStyle = (s) => Object.keys(DEFAULT).map((k) => s[k]).join('.');
export function decodeStyle(code) {
  const parts = String(code || '').split('.');
  const o = {};
  Object.keys(DEFAULT).forEach((k, i) => { if (parts[i]) o[k] = parts[i]; });
  return clean(o);
}

// --- the parts' little models (in the car's own frame: x forward, y up) ------------------------------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.5, metalness: 0, ...extra });
const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
function spoiler(kind) {
  const g = new THREE.Group();
  const gold = kind === 'gold';
  const plate = gold ? mat('#ffcc4a', { emissive: '#b07800', emissiveIntensity: 0.3, metalness: 0.3, roughness: 0.3 }) : mat('#2f3140', { roughness: 0.4 });
  const strutM = gold ? plate : mat('#c9ced9', { metalness: 0.3, roughness: 0.35 });
  const hi = gold ? 0.86 : 1.06;
  for (const z of [-0.3, 0.3]) g.add(box(0.07, hi - 0.62, 0.05, strutM, -0.93, (hi + 0.62) / 2, z));
  const w = box(gold ? 0.3 : 0.36, 0.05, gold ? 1.04 : 1.16, plate, -0.95, hi + 0.02, 0);
  w.rotation.z = 0.12;
  g.add(w);
  const endM = gold ? plate : mat('#e8504a');
  for (const z of [-1, 1]) g.add(box(gold ? 0.3 : 0.4, gold ? 0.12 : 0.2, 0.04, endM, -0.95, hi + 0.04, z * (gold ? 0.54 : 0.6)));
  return g;
}
function starGeo() {
  const sh = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2, r = k % 2 ? 0.07 : 0.17;
    if (k) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.27, bevelEnabled: false });
  g.translate(0, 0, -0.135);
  return g;
}
function surfboard() {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat('#ffd35a', { roughness: 0.4 }));
  board.scale.set(0.78, 0.045, 0.2);
  board.position.set(-0.22, 1.18, 0);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat('#ff6f91', { roughness: 0.4 }));
  stripe.scale.set(0.79, 0.04, 0.06);
  stripe.position.set(-0.22, 1.19, 0);
  const fin = box(0.14, 0.1, 0.03, mat('#3fb5a6'), -0.86, 1.13, 0);
  g.add(board, stripe, fin);
  return g;
}
function pipes() {
  const g = new THREE.Group();
  const chrome = mat('#e4e8f0', { metalness: 0.35, roughness: 0.25 }), dark = mat('#2b2a33');
  for (const z of [-0.27, 0.27]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.26, 8), chrome);
    p.rotation.z = Math.PI / 2;
    p.position.set(-1.15, 0.27, z);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 8), dark);
    hole.rotation.y = -Math.PI / 2;
    hole.position.set(-1.285, 0.27, z);
    g.add(p, hole);
  }
  return g;
}

// --- the style: what's on the car, what's been found, and fitting it --------------------------------
export function createCarStyle(car) {
  const parts = car.userData.parts;
  const body = parts.bodyMat;
  let found = new Set((store.get('tinycars.found') || []).filter((k) => ITEMS.some((i) => i.key === k)));
  let saved = clean(store.get('tinycars.style'));
  // (only what's been found can be kept: a shared car's parts are just for looking at)
  const keepable = (s) => { const o = { ...s }; for (const k of Object.keys(o)) if (!isBase(k, o[k]) && !found.has(k + ':' + o[k])) o[k] = DEFAULT[k]; return o; };
  saved = keepable(saved);
  let cur = { ...saved };
  const extras = { spoiler: null, exhaust: null, surf: null, rims: [] };
  const hubMat = parts.hubs[0].material;
  const star = starGeo();
  const starMat = mat('#ffcf4a', { emissive: '#b07800', emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.3 });
  const neonMat = mat('#bffaff', { emissive: '#3ff0ff', emissiveIntensity: 1.2, roughness: 0.3 });
  const ringGeo = new THREE.TorusGeometry(0.22, 0.025, 4, 12);
  const listeners = new Set();
  const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

  function apply(s) {
    cur = clean(s);
    // paint
    const sp = SPECIAL.find((p) => p.id === cur.paint), b = BASIC.find((p) => p.id === cur.paint);
    body.color.set(sp ? sp.color : b.color);
    body.emissive.set(sp ? sp.emissive : '#000000');
    body.emissiveIntensity = sp ? sp.glow : 1;
    body.metalness = sp?.metal ?? 0;
    body.roughness = sp?.rough ?? 0.45;
    // spoiler
    if (extras.spoiler) { car.remove(extras.spoiler); extras.spoiler = null; }
    if (cur.spoiler !== 'none') car.add((extras.spoiler = shadowy(spoiler(cur.spoiler))));
    // rims
    extras.rims.forEach((m) => m.parent.remove(m));
    extras.rims = [];
    parts.hubs.forEach((h) => {
      h.material = cur.rims === 'neon' ? neonMat : hubMat;
      h.visible = cur.rims !== 'star';
      if (cur.rims === 'star') { const m = new THREE.Mesh(star, starMat); h.parent.add(m); extras.rims.push(m); }
      if (cur.rims === 'neon') { const m = new THREE.Mesh(ringGeo, neonMat); m.position.z = h.parent.position.z > 0 ? 0.125 : -0.125; h.parent.add(m); extras.rims.push(m); }
    });
    // roof
    parts.bag.visible = parts.strap.visible = cur.roof === 'bag';
    if (extras.surf) { car.remove(extras.surf); extras.surf = null; }
    if (cur.roof === 'surf') car.add((extras.surf = shadowy(surfboard())));
    // exhaust
    if (extras.exhaust) { car.remove(extras.exhaust); extras.exhaust = null; }
    if (cur.exhaust === 'twin') car.add((extras.exhaust = shadowy(pipes())));
    listeners.forEach((f) => f(cur));
  }
  apply(cur);

  return {
    get style() { return { ...cur }; },
    get saved() { return { ...saved }; },
    get found() { return new Set(found); },
    get count() { return found.size; },
    total: ITEMS.length,
    has: (key) => found.has(key),
    // what's allowed in a slot: the base options, and the found ones
    unlocked: (slot, id) => isBase(slot, id) || found.has(slot + ':' + id),
    apply, // (try something on: the fitting screen and a shared car)
    // keep what's on the car (the garage's Fit button; a basic paint from the menu)
    keep(s = cur) { apply(s); saved = keepable(cur); store.set('tinycars.style', saved); },
    revert() { apply(saved); },
    find(key) { if (found.has(key)) return false; found.add(key); store.set('tinycars.found', [...found]); listeners.forEach((f) => f(cur)); return true; },
    onChange(f) { listeners.add(f); },
    // the aurora paint shimmers slowly through its colours
    tick(t) {
      if (cur.paint !== 'aurora') return;
      const k = (Math.sin(t * 0.7) + 1) / 2, j = (Math.sin(t * 0.43 + 1.3) + 1) / 2;
      body.color.setHSL(0.45 + 0.32 * k, 0.75, 0.6);
      body.emissive.setHSL(0.72 - 0.25 * j, 0.9, 0.5);
    },
    describe: (s = cur) => ({ paint: [...BASIC, ...SPECIAL].find((p) => p.id === s.paint).name, ...Object.fromEntries(SLOTS.map((sl) => [sl.id, sl.opts.find((o) => o.id === s[sl.id]).name])) }),
  };
}
