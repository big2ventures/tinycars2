import { BASIC, SPECIAL, DEFAULT, KEYS, SLOTS as ALL_SLOTS, clean, encodeStyle, decodeStyle, paintOf, optName } from '../configurator/src/car.js';

// The car's look: its body, paint and parts. They're built in the garage (garage/, the start screen),
// from the configurator's list of eight bodies and their parts (configurator/src/car.js), and the
// garage's stage fits them onto the car. The special paints and the first six special parts are found
// in the hidden capsule boxes (capsules.js) and fitted in the garage or at a garage on the board
// (garages.js). What's fitted is saved in the browser, and goes with the share link and the Buy button.
export { BASIC, SPECIAL, DEFAULT, encodeStyle, decodeStyle };

// the in-world garages' fitting screens offer the four original parts (they have little pictures of those)
const OLD = { spoiler: ['none', 'gold', 'wing'], rims: ['cream', 'star', 'neon'], roof: ['bag', 'bare', 'surf'], exhaust: ['none', 'twin'] };
const NAMES = { spoiler: 'Spoiler', rims: 'Rims', roof: 'Roof', exhaust: 'Exhaust' };
export const SLOTS = Object.entries(OLD).map(([id, ids]) => ({ id, name: NAMES[id], base: ids[0], opts: ids.map((o) => ALL_SLOTS[id].find((x) => x.id === o)) }));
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
// which engine sound goes with which body
export const VARIANT_OF = { hatch: 'standard', sixties: 'standard', city: 'standard', suv: 'suv', trekker: 'suv', sport: 'race', coupe: 'race', formula: 'f1' };
VARIANT_OF.classic = 'race'; // INTERNAL_ONLY (the temporary test body: see configurator/src/internalBody.js)

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* (private window: just not kept) */ } },
};
// (the options anyone has without finding anything; creator mode, set in the garage, has them all)
const creatorAll = () => !!store.get('tinycars.creator') && (store.get('tinycars.creatorView') || 'creator') === 'creator';
const isBase = (slot, id) => (slot === 'paint' ? BASIC.some((b) => b.id === id) : !ITEMS.some((i) => i.key === slot + ':' + id));

// --- the style: what's on the car, what's been found, and fitting it --------------------------------
export function createCarStyle(stage) {
  let found = new Set((store.get('tinycars.found') || []).filter((k) => ITEMS.some((i) => i.key === k)));
  const ok = (k, id) => creatorAll() || isBase(k, id) || found.has(k + ':' + id);
  // (only what's been found can be kept: a shared car's parts are just for looking at)
  const keepable = (s) => { const o = { ...s }; for (const k of KEYS) if (!ok(k, o[k])) o[k] = DEFAULT[k]; return o; };
  let saved = keepable(clean(store.get('tinycars.style')));
  let cur = { ...saved };
  const listeners = new Set();
  const P = () => stage.car.userData.parts;

  function apply(s) {
    cur = clean({ ...cur, ...s });
    stage.apply(cur, { fresh: !stage.active }); // (out in the world it's swapped at once: the garage's print-in needs the garage)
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
    unlocked: (slot, id) => ok(slot, id),
    apply, // (try something on: the fitting screen and a shared car)
    // keep what's on the car (the garage's Fit button; a basic paint from the menu)
    keep(s = cur) { apply(s); saved = keepable(cur); store.set('tinycars.style', saved); },
    revert() { apply(saved); },
    // the garage built this car (and saved it itself): the world takes it as it is
    took(s) { cur = clean(s); saved = keepable(cur); listeners.forEach((f) => f(cur)); },
    find(key) { if (found.has(key)) return false; found.add(key); store.set('tinycars.found', [...found]); listeners.forEach((f) => f(cur)); return true; },
    onChange(f) { listeners.add(f); },
    // the aurora paint shimmers slowly through its colours (the garage does this itself while you're in it)
    tick(t) {
      if (cur.paint !== 'aurora') return;
      const k = (Math.sin(t * 0.7) + 1) / 2, j = (Math.sin(t * 0.43 + 1.3) + 1) / 2;
      P().bodyMat.color.setHSL(0.45 + 0.32 * k, 0.75, 0.6);
      P().bodyMat.emissive.setHSL(0.72 - 0.25 * j, 0.9, 0.5);
    },
    describe: (s = cur) => ({ paint: paintOf(s.paint).name, body: optName('body', s.body), ...Object.fromEntries(['spoiler', 'rims', 'roof', 'exhaust'].map((k) => [k, optName(k, s[k])])) }),
  };
}
