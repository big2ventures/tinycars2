import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as INTERNAL from './internalBody.js'; // INTERNAL_ONLY: a temporary test body (see that file)

// A copy of the world's car (../../src/car.js) and its parts (../../src/carStyle.js), so the car you
// build here is the one you drive there. Copied on purpose: the configurator never changes the world's
// files. If the world's car changes, copy the change here too.

export const C = {
  car: '#f29a3a', trim: '#3b2c2c', glass: '#2e3a48', tyre: '#2f2828', hub: '#f4ead6',
  luggage: '#3fb5a6', woodDark: '#7a4b33', head: '#fff4d6', tail: '#e8423b',
};

// --- the options, exactly as the world names them --------------------------------------------------
export const BASIC = [
  { id: 'tangerine', name: 'Tangerine', color: C.car },
  { id: 'cherry', name: 'Cherry', color: '#e8504a' },
  { id: 'sky', name: 'Sky', color: '#4a9be8' },
  { id: 'mint', name: 'Mint', color: '#4fc98a' },
  { id: 'bubblegum', name: 'Bubblegum', color: '#ff8fc0' },
  { id: 'sunny', name: 'Sunny', color: '#ffd04a' },
  { id: 'cream', name: 'Cream', color: '#f4ecdc' },
  { id: 'grape', name: 'Grape', color: '#9c7ae8' },
];
export const SPECIAL = [
  { id: 'lava', name: 'Lava Glow', color: '#7a2414', emissive: '#ff5a1a', glow: 0.55, swatch: 'linear-gradient(135deg,#ffb03a,#ff4a1a 45%,#5a1410)' },
  { id: 'gold', name: 'Gold', color: '#f0be3c', emissive: '#a86a00', glow: 0.22, metal: 0.35, rough: 0.28, swatch: 'linear-gradient(135deg,#fff0a8,#f0be3c 45%,#b27d10)' },
  { id: 'aurora', name: 'Aurora', color: '#4ff0c0', emissive: '#7a5aff', glow: 0.25, swatch: 'linear-gradient(135deg,#4ff0c0,#7a8aff 55%,#c070ff)' },
  { id: 'neon', name: 'Neon Pink', color: '#ff3fb4', emissive: '#ff3fb4', glow: 0.5, swatch: 'linear-gradient(135deg,#ffb3e6,#ff3fb4 50%,#c0168a)' },
];
const L = (...a) => a.map(([id, name]) => ({ id, name }));
export const SLOTS = {
  spoiler: L(['none', 'No spoiler'], ['gold', 'Golden Spoiler'], ['wing', 'Big Wing'], ['duck', 'Duck Tail'], ['lip', 'Little Lip'], ['gt', 'GT Wing'], ['twin', 'Double Decker'], ['fin', 'Shark Fin']),
  rims: L(['cream', 'Cream hubs'], ['star', 'Star Rims'], ['neon', 'Neon Rims'], ['chrome', 'Chrome'], ['midnight', 'Midnight'], ['gold', 'Gold Dish'], ['spokes', 'Five Spoke'], ['turbine', 'Turbine']),
  tyres: L(['chunky', 'Chunky'], ['slick', 'Slicks'], ['mud', 'Mud Monsters'], ['whitewall', 'Whitewalls'], ['redline', 'Red Line'], ['blueline', 'Blue Line'], ['candy', 'Candy Pink'], ['cream', 'Cream Tyres']),
  roof: L(['bag', 'Suitcase'], ['bare', 'Bare roof'], ['surf', 'Surfboard'], ['lights', 'Light Pods'], ['box', 'Roof Box'], ['basket', 'Spare Basket'], ['tent', 'Roof Tent'], ['duck', 'Big Duck']),
  exhaust: L(['none', 'Tucked away'], ['twin', 'Twin Pipes'], ['single', 'Big Single'], ['quad', 'Quad Tips'], ['center', 'Centre Cannon'], ['side', 'Side Pipes'], ['stacks', 'Smoke Stacks'], ['rally', 'Rally Pipes']),
  hood: L(['scoop', 'Bonnet Scoop'], ['smooth', 'Smooth'], ['vents', 'Twin Vents'], ['blower', 'Blower'], ['louvres', 'Louvres'], ['ram', 'Ram Air'], ['snorkel', 'Snorkel'], ['lamps', 'Spot Lamps']),
  skirt: L(['stock', 'Dark Sills'], ['bare', 'No sills'], ['race', 'Race Skirts'], ['step', 'Chrome Steps'], ['tube', 'Rock Sliders'], ['cream', 'Cream Sills'], ['vents', 'Side Fins'], ['lights', 'Side Lights']),
  glow: L(['none', 'No glow'], ['cyan', 'Cyan Glow'], ['pink', 'Pink Glow'], ['amber', 'Amber Glow'], ['lime', 'Lime Glow'], ['purple', 'Purple Glow'], ['white', 'White Glow'], ['rainbow', 'Rainbow']),
  decal: L(['none', 'Clean'], ['stripe', 'Twin Stripes'], ['flames', 'Flames'], ['bolt', 'Lightning'], ['number', 'Race Number'], ['checker', 'Checkers'], ['stars', 'Stars'], ['hearts', 'Hearts']),
};
// eight bumpers for each body (the formula car gets front wings)
export const BUMPERS = {
  hatch: ['stock', 'bullbar', 'rally', 'bubble', 'splitter', 'chrome', 'lip', 'tube'],
  sixties: ['stock', 'bullbar', 'rally', 'bubble', 'splitter', 'chrome', 'lip', 'tube'],
  city: ['stock', 'splitter', 'canards', 'lip', 'rally', 'bubble', 'chrome', 'bullbar'],
  trekker: ['stock', 'bullbar', 'winch', 'rally', 'skid', 'ram', 'chrome', 'tube'],
  coupe: ['stock', 'splitter', 'canards', 'lip', 'rally', 'bubble', 'chrome', 'ram'],
  suv: ['stock', 'bullbar', 'winch', 'rally', 'skid', 'ram', 'chrome', 'tube'],
  sport: ['stock', 'splitter', 'canards', 'lip', 'rally', 'bubble', 'chrome', 'ram'],
  formula: ['stock', 'twin', 'wide', 'spoon', 'delta', 'triple', 'stub', 'bubble'],
};
if (INTERNAL.INTERNAL_BODY) BUMPERS[INTERNAL.INTERNAL_BODY.id] = INTERNAL.BUMPERS; // INTERNAL_ONLY
const BUMPER_NAME = { stock: 'Stock', bullbar: 'Bull Bar', rally: 'Rally Lamps', bubble: 'Bubble Bumper', splitter: 'Splitter', chrome: 'Chrome Bar', lip: 'Lip Spoiler', tube: 'Tube Bumper',
  winch: 'Winch Bumper', skid: 'Skid Plate', ram: 'Ram Nose', canards: 'Canards', twin: 'Twin Plane', wide: 'Wide Wing', spoon: 'Spoon Wing', delta: 'Delta Wing', triple: 'Triple Stack', stub: 'Stub Nose' };
SLOTS.bumper = Object.keys(BUMPER_NAME).map((id) => ({ id, name: BUMPER_NAME[id] }));
export const bumpersFor = (body) => BUMPERS[body].map((id) => SLOTS.bumper.find((o) => o.id === id));
// the special things hidden in the world's capsule boxes, and where (from the world's capsules.js)
export const WHERE = {
  'paint:lava': 'at the top of the volcano', 'paint:gold': "with the pirates' treasure", 'paint:aurora': 'near the yeti',
  'paint:neon': 'in the Grand Hotel tunnel', 'spoiler:gold': 'on the trophy island in the sky', 'spoiler:wing': 'in the canyon',
  'rims:star': 'in the jungle temple', 'rims:neon': 'under the bed', 'roof:surf': 'in the desert ruins', 'exhaust:twin': 'at the top of Lantern Ridge',
};
export const BODIES = [
  { id: 'hatch', group: 'Hatch', name: 'Original', tag: 'The first Tiny Car. Short, chunky, made for jumps.', size: '8 cm' },
  { id: 'sixties', group: 'Hatch', name: 'Sixties', tag: 'Round eyes, tiny wheels, cream roof.', size: '7 cm' },
  { id: 'city', group: 'Hatch', name: 'City', tag: 'A modern hatch: sleek, sharp and sporty.', size: '8 cm' },
  { id: 'suv', group: 'SUV', name: 'SUV', tag: 'Big wheels, high up, ready for mud.', size: '9 cm' },
  { id: 'trekker', group: 'SUV', name: 'Trekker', tag: 'Old-school boxy off-roader with a spare on the back.', size: '9 cm' },
  { id: 'sport', group: 'Sport', name: 'Wedge', tag: 'Low, long and very fast.', size: '9 cm' },
  { id: 'coupe', group: 'Sport', name: 'Coupe', tag: 'A classic coupe: round eyes, long fastback, wide hips.', size: '9 cm' },
  { id: 'formula', group: 'Formula', name: 'Formula', tag: 'Open wheels and a tiny driver.', size: '10 cm' },
];
if (INTERNAL.INTERNAL_BODY) BODIES.splice(BODIES.findIndex((b) => b.id === 'coupe') + 1, 0, INTERNAL.INTERNAL_BODY); // INTERNAL_ONLY
SLOTS.body = BODIES;
// (body goes last, so the world, which reads the first five, still understands the code)
export const DEFAULT = { paint: 'tangerine', spoiler: 'none', rims: 'cream', roof: 'bag', exhaust: 'none', body: 'hatch',
  tyres: 'chunky', bumper: 'stock', hood: 'scoop', skirt: 'stock', glow: 'none', decal: 'none' };
export const KEYS = Object.keys(DEFAULT);
export const isSpecial = (slot, id) => (slot + ':' + id) in WHERE;
const valid = (slot, id) => (slot === 'paint' ? [...BASIC, ...SPECIAL].some((p) => p.id === id) : SLOTS[slot]?.some((o) => o.id === id));
export const clean = (s) => {
  const o = { ...DEFAULT };
  for (const k of KEYS) if (s && valid(k, s[k])) o[k] = s[k];
  if (!BUMPERS[o.body].includes(o.bumper)) o.bumper = 'stock';
  return o;
};
export const encodeStyle = (s) => KEYS.map((k) => s[k]).join('.');
export function decodeStyle(code) {
  const parts = String(code || '').split('.');
  const o = {};
  KEYS.forEach((k, i) => { if (parts[i]) o[k] = parts[i]; });
  return clean(o);
}
export const paintOf = (id) => [...BASIC, ...SPECIAL].find((p) => p.id === id);
export const optName = (slot, id) => (slot === 'paint' ? paintOf(id).name : SLOTS[slot].find((o) => o.id === id).name);

// --- the car ---------------------------------------------------------------------------------------
export const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, metalness: 0, ...extra });
export function prism(points, depth, bevel, material) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}
export const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

// The body paint can sweep from the old colour to the new one, front to back, like a spray gun.
function sprayable(m) {
  m.userData.sweep = { value: -2 };
  m.userData.old = { value: new THREE.Color() };
  m.userData.oldEm = { value: new THREE.Color() };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSweep = m.userData.sweep;
    sh.uniforms.uOld = m.userData.old;
    sh.uniforms.uOldEm = m.userData.oldEm;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vCarX;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarX = position.x;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCarX;\nuniform float uSweep;\nuniform vec3 uOld;\nuniform vec3 uOldEm;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'float isNew = step(uSweep, vCarX);\nvec4 diffuseColor = vec4( mix(uOld, diffuse, isNew), opacity );')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = mix(uOldEm, emissive, isNew);');
  };
  return m;
}

// The four bodies. Each one says where its wheels sit and where the parts mount (spoiler deck, roof,
// exhaust), so every paint, rim, spoiler and extra fits every body. The Hatch is the world's car.
const BODY_SPEC = {
  hatch: {
    wheels: [[0.66, 0.5, 0.29, 0.24], [0.66, -0.5, 0.29, 0.24], [-0.66, 0.5, 0.29, 0.24], [-0.66, -0.5, 0.29, 0.24]],
    head: [1.12, 0.5, 0.33], tail: [-1.13, 0.52, 0.33],
    deck: [-0.95, 0.62], roof: [-0.22, 1.07], exhaust: [-1.15, 0.27, 0.27], length: 2.3,
    bump: [1.13, 0.32, 0.5], rbump: [-1.13, 0.32], decal: [0.07, 0.42, 0.72, 0.18, 0.56],
    d: { side: 0.56, seams: [[0.47, 0.27, 0.63], [-0.33, 0.27, 0.64]], belt: [0.5, -0.95, 0.645], handles: [[-0.2, 0.55]], mirror: [0.47, 0.7],
      grille: [1.085, 0.4, 0.15, 0.1], plateF: [1.185, 0.3], plateR: [-1.185, 0.32], seats: [[-0.3, 0.64]], steer: [0.1, 0.8], cabinZ: 0.19,
      sill: 0.27, scoop: [0.74, 0.715, 0.3, 0.36, 0], fog: [1.185, 0.32, 0.36] },
  },
  suv: {
    wheels: [[0.76, 0.58, 0.36, 0.3], [0.76, -0.58, 0.36, 0.3], [-0.76, 0.58, 0.36, 0.3], [-0.76, -0.58, 0.36, 0.3]],
    head: [1.22, 0.66, 0.36], tail: [-1.23, 0.7, 0.36],
    deck: [-0.98, 1.3], roof: [-0.28, 1.3], spoilerY: 0.45, roofLift: 0.07, exhaust: [-1.24, 0.34, 0.3], length: 2.5,
    bump: [1.24, 0.42, 0.55], rbump: [-1.25, 0.44], decal: [0.05, 0.6, 0.9, 0.22, 0.6],
    d: { side: 0.6, seams: [[0.6, 0.4, 0.85], [-0.17, 0.4, 0.86], [-0.92, 0.4, 0.86]], belt: [0.6, -1.12, 0.85], handles: [[0.32, 0.76], [-0.45, 0.76]], mirror: [0.62, 0.92],
      grille: [1.19, 0.56, 0.22, 0.16], plateF: [1.325, 0.42], plateR: [-1.33, 0.44], seats: [[-0.15, 0.86], [-0.65, 0.86]], steer: [0.3, 1.02], cabinZ: 0.22,
      sill: 0.4, scoop: [0.88, 0.915, 0.34, 0.46, 0], fog: [1.315, 0.42, 0.4], lightBar: [0.36, 1.33] },
  },
  sport: {
    wheels: [[0.74, 0.55, 0.27, 0.26], [0.74, -0.55, 0.27, 0.26], [-0.74, 0.56, 0.29, 0.3], [-0.74, -0.56, 0.29, 0.3]],
    head: [1.24, 0.34, 0.36], tail: [-1.24, 0.5, 0.36],
    deck: [-1.06, 0.6], roof: [-0.2, 0.84], exhaust: [-1.25, 0.26, 0.26], length: 2.55,
    bump: [1.27, 0.24, 0.52], rbump: [-1.27, 0.32], decal: [0.1, 0.36, 0.8, 0.15, 0.6],
    d: { side: 0.6, seams: [[0.5, 0.24, 0.52], [-0.45, 0.24, 0.6]], belt: null, handles: [[-0.05, 0.48]], mirror: [0.45, 0.6],
      grille: [1.255, 0.255, 0.3, 0.05], plateF: null, plateR: [-1.315, 0.32], seats: [[-0.32, 0.52]], steer: [0.06, 0.66], cabinZ: 0.19,
      sill: 0.23, scoop: [0.86, 0.535, 0.3, 0.42, 0.245], fog: [1.315, 0.25, 0.42] },
  },
  coupe: {
    // a classic rear-engined coupe of our own: round eyes on raised wings, a low nose, a long fastback and wide hips
    wheels: [[0.74, 0.55, 0.27, 0.26], [0.74, -0.55, 0.27, 0.26], [-0.74, 0.57, 0.29, 0.3], [-0.74, -0.57, 0.29, 0.3]],
    head: [1.2, 0.54, 0.36], round: true, tail: [-1.27, 0.42, 0.36],
    deck: [-1.08, 0.6], roof: [-0.14, 0.9], exhaust: [-1.27, 0.26, 0.2], length: 2.55,
    bump: [1.27, 0.26, 0.5], rbump: [-1.27, 0.28], decal: [0.2, 0.38, 0.72, 0.15, 0.56],
    d: { side: 0.56, seams: [[0.45, 0.26, 0.54], [-0.22, 0.26, 0.56]], belt: null, handles: [[-0.12, 0.47]], mirror: [0.4, 0.62],
      grille: null, plateF: [1.33, 0.27], plateR: [-1.335, 0.3], seats: [[-0.22, 0.52]], steer: [0.12, 0.68], cabinZ: 0.19,
      sill: 0.26, scoop: [0.82, 0.556, 0.3, 0.4, -0.11], fog: [1.32, 0.24, 0.42] },
  },
  sixties: {
    // a tiny round-eyed sixties city car of our own: wheels in the corners, upright glasshouse, cream roof, chrome bars
    wheels: [[0.62, 0.46, 0.24, 0.22], [0.62, -0.46, 0.24, 0.22], [-0.62, 0.46, 0.24, 0.22], [-0.62, -0.46, 0.24, 0.22]],
    head: [1.03, 0.48, 0.3], round: true, tail: [-1.06, 0.46, 0.33],
    deck: [-0.9, 0.62], roof: [-0.26, 1.03], exhaust: [-1.06, 0.25, 0.24], length: 2.1,
    bump: [1.06, 0.25, 0.46], rbump: [-1.07, 0.25], decal: [0.0, 0.41, 0.6, 0.15, 0.51],
    d: { side: 0.51, seams: [[0.42, 0.26, 0.62], [-0.42, 0.26, 0.62]], belt: [0.45, -0.92, 0.62], handles: [[-0.3, 0.53]], mirror: [0.42, 0.68],
      grille: [1.05, 0.38, 0.17, 0.09], plateF: null, plateR: [-1.075, 0.33], seats: [[-0.3, 0.62]], steer: [0.08, 0.8], cabinZ: 0.18,
      sill: 0.27, scoop: [0.7, 0.655, 0.26, 0.34, -0.09], fog: [1.085, 0.31, 0.36] },
  },
  city: {
    // a modern compact hatch of our own: slim eyes joined by a dark band, fast windscreen, long roof, upright tailgate
    wheels: [[0.72, 0.52, 0.28, 0.25], [0.72, -0.52, 0.28, 0.25], [-0.72, 0.52, 0.28, 0.25], [-0.72, -0.52, 0.28, 0.25]],
    head: [1.13, 0.47, 0.33], tail: [-1.18, 0.55, 0.36],
    deck: [-0.95, 1.03], spoilerY: 0.4, roof: [-0.38, 1.05], exhaust: [-1.18, 0.27, 0.28], length: 2.35,
    bump: [1.16, 0.3, 0.52], rbump: [-1.17, 0.3], decal: [0.02, 0.43, 0.76, 0.15, 0.58],
    d: { side: 0.58, seams: [[0.52, 0.27, 0.66], [-0.22, 0.27, 0.68]], belt: [0.52, -1.0, 0.69], handles: [[0.28, 0.59], [-0.46, 0.61]], mirror: [0.5, 0.72],
      grille: [1.13, 0.465, 0.2, 0.06], plateF: [1.19, 0.3], plateR: [-1.215, 0.37], seats: [[-0.25, 0.65]], steer: [0.18, 0.83], cabinZ: 0.2,
      sill: 0.28, scoop: [0.8, 0.63, 0.3, 0.4, -0.18], fog: [1.2, 0.3, 0.4] },
  },
  trekker: {
    // an old-school boxy off-roader of our own: flat panels, round lamps, a cream roof, a spare on the back door
    wheels: [[0.78, 0.6, 0.36, 0.3], [0.78, -0.6, 0.36, 0.3], [-0.78, 0.6, 0.36, 0.3], [-0.78, -0.6, 0.36, 0.3]],
    head: [1.25, 0.68, 0.36], round: true, tail: [-1.23, 0.72, 0.42],
    deck: [-1.02, 1.33], spoilerY: 0.45, roof: [-0.3, 1.33], roofLift: 0.07, exhaust: [-1.22, 0.4, 0.32], length: 2.5,
    bump: [1.27, 0.44, 0.56], rbump: [-1.25, 0.46], decal: [-0.12, 0.62, 0.86, 0.22, 0.59],
    d: { side: 0.59, seams: [[0.5, 0.42, 0.86], [-0.25, 0.42, 0.86], [-0.7, 0.42, 0.86]], belt: [0.5, -1.15, 0.87], handles: [[0.22, 0.78], [-0.52, 0.78]], mirror: [0.52, 0.96],
      grille: [1.245, 0.66, 0.22, 0.17], plateF: null, plateR: [-1.31, 0.47], seats: [[-0.15, 0.87], [-0.7, 0.87]], steer: [0.28, 1.02], cabinZ: 0.22,
      sill: 0.42, scoop: [0.85, 0.915, 0.34, 0.46, 0], fog: [1.34, 0.44, 0.44] },
  },
  formula: {
    wheels: [[0.92, 0.62, 0.25, 0.24], [0.92, -0.62, 0.25, 0.24], [-0.76, 0.64, 0.31, 0.32], [-0.76, -0.64, 0.31, 0.32]],
    head: [1.22, 0.2, 0.52], tail: [-1.3, 0.6, 0],
    deck: [-1.2, 0.48], roof: null, exhaust: [-1.25, 0.42, 0.12], length: 2.7,
    bump: [1.2, 0.12, 0.71], rbump: [-1.15, 0.28], decal: [-0.4, 0.28, 0.62, 0.13, 0.5],
    d: { side: 0.27, seams: [], belt: null, handles: [], mirror: [0.12, 0.5], grille: null, plateF: null, plateR: null, seats: [], steer: [0.08, 0.56], cabinZ: 0, roundel: [0.72, 0.28] },
  },
};
// chunkier tyres and a higher stance: wheels grow by K and the body is lifted to match (plus a bit)
const STANCE = { hatch: 1.14, sixties: 1.12, city: 1.12, suv: 1.1, trekker: 1.1, sport: 1.12, coupe: 1.12, formula: 1.0 };
if (INTERNAL.INTERNAL_BODY) { BODY_SPEC[INTERNAL.INTERNAL_BODY.id] = INTERNAL.SPEC; STANCE[INTERNAL.INTERNAL_BODY.id] = INTERNAL.STANCE; } // INTERNAL_ONLY
for (const [id, sp] of Object.entries(BODY_SPEC)) {
  const k = STANCE[id];
  sp.wheels = sp.wheels.map(([x, z, r, w]) => [x, z, r * k, w]);
  sp.lift = id === 'formula' ? 0 : sp.wheels.reduce((a, [, , r]) => a + r - r / k, 0) / 4 + 0.025;
}
export const bodySpec = (id) => BODY_SPEC[id] || BODY_SPEC.hatch;

// --- the detail kit: tread, rims, seams, handles, mirrors, grille, plates, seats and a steering wheel
export const WHEEL = (() => {
  const parts = [new THREE.CylinderGeometry(0.27, 0.27, 0.22, 14)];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const b = new THREE.BoxGeometry(0.075, 0.032, i % 2 ? 0.2 : 0.235);
    b.rotateZ(a); b.translate(Math.cos(a + Math.PI / 2) * -0.268, Math.sin(a + Math.PI / 2) * -0.268, 0);
    parts.push(b);
  }
  parts[0].rotateX(Math.PI / 2);
  const tyre = mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g));
  const dish = new THREE.CylinderGeometry(0.185, 0.185, 0.235, 10); dish.rotateX(Math.PI / 2);
  const nuts = [];
  for (const side of [1, -1]) for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const n = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 5); n.rotateX(Math.PI / 2);
    n.translate(Math.cos(a) * 0.15, Math.sin(a) * 0.15, side * 0.123);
    nuts.push(n.toNonIndexed());
  }
  return { tyre, dish, nuts: mergeGeometries(nuts) };
})();
const seamMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false });
export const chromeMat = mat('#e4e8f0', { metalness: 0.5, roughness: 0.22 });
const seatMat = mat('#f4ecdc', { roughness: 0.7 });
export const glowMat = mat('#ffb340', { emissive: '#ffa024', emissiveIntensity: 1.1, roughness: 0.3 });
const plateTex = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 40;
  const g = c.getContext('2d');
  g.fillStyle = '#fff6ea'; g.fillRect(0, 0, 128, 40);
  g.strokeStyle = '#2b2140'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 36);
  g.fillStyle = '#2b2140'; g.font = 'bold 26px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('TINY·01', 64, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const roundelTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff6ea'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b2140'; g.font = 'bold 40px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('7', 32, 35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
// a half-ring arch over a wheel, squashed a little so it hugs the body
export function archGeo(r0, r1, depth) {
  const sh = new THREE.Shape(), n = 9;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; const p = [Math.cos(a) * r1, Math.sin(a) * r1 * 0.82]; i ? sh.lineTo(...p) : sh.moveTo(...p); }
  for (let i = n; i >= 0; i--) { const a = (i / n) * Math.PI; sh.lineTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.82); }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}
// merge the shell's loose static meshes that share a material into one mesh each (fewer draw calls)
function mergeStatic(shell, mats) {
  for (const mt of mats) {
    const list = [];
    shell.traverse((o) => { if (o.isMesh && o.material === mt && o.parent && !o.parent.userData.keep) list.push(o); });
    const own = list.filter((o) => o.parent === shell || o.parent.parent === shell && !o.parent.userData.keepGroup);
    if (own.length < 2) continue;
    const geos = own.map((o) => {
      o.updateMatrix(); if (o.parent !== shell) o.parent.updateMatrix();
      const mtx = o.parent === shell ? o.matrix : o.parent.matrix.clone().multiply(o.matrix);
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(mtx);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      return g;
    });
    own.forEach((o) => o.parent.remove(o));
    const merged = new THREE.Mesh(mergeGeometries(geos), mt);
    if (mt === seamMat) merged.userData.noShadow = true;
    shell.add(merged);
  }
}
function details(bodyId, spec, add, m) {
  const d = spec.d;
  const sides = [1, -1];
  // chunky dark wheel-arch flares and sills (not on the open-wheel formula car)
  if (bodyId !== 'formula' && !spec.noFlares) {
    spec.wheels.forEach(([x, z, r, w]) => {
      const zIn = d.side - 0.07, zOut = Math.abs(z) + (w * 1.15) / 2 + 0.035;
      const a = archGeo(r + 0.02, r + 0.1, zOut - zIn);
      const f = new THREE.Mesh(a, m.trimMat);
      f.position.set(x, r - spec.lift, Math.sign(z) * (zIn + zOut) / 2);
      add(f);
    });
  }
  // amber fog lights in the front bumper, and a light bar on the roof
  if (d.fog) for (const sz of sides) add(box(0.03, 0.06, 0.12, glowMat, d.fog[0], d.fog[1], sz * d.fog[2]));
  if (d.lightBar) {
    const [lx, ly] = d.lightBar;
    add(box(0.08, 0.04, 0.78, m.trimMat, lx, ly + 0.02, 0));
    for (let i = 0; i < 4; i++) {
      const z = -0.27 + i * 0.18;
      add(box(0.08, 0.08, 0.12, m.trimMat, lx, ly + 0.08, z), box(0.02, 0.05, 0.08, glowMat, lx + 0.045, ly + 0.08, z));
    }
  }
  // panel seams: thin shadowed lines on both sides
  for (const sz of sides) {
    const z = sz * (d.side + 0.004);
    d.seams.forEach(([x, y0, y1]) => add(box(0.014, y1 - y0, 0.004, seamMat, x, (y0 + y1) / 2, z)));
    if (d.belt) add(box(d.belt[0] - d.belt[1], 0.014, 0.004, seamMat, (d.belt[0] + d.belt[1]) / 2, d.belt[2] - 0.035, z));
    d.handles.forEach(([x, y]) => add(box(0.1, 0.03, 0.03, chromeMat, x, y, sz * (d.side + 0.012))));
    // mirrors on little stalks
    if (d.mirror) {
      const [mx, my] = d.mirror;
      const out = bodyId === 'formula' ? 0.3 : d.side + 0.06;
      add(box(0.03, 0.03, 0.1, m.trimMat, mx, my - 0.02, sz * (out - 0.05)));
      add(box(0.06, 0.07, 0.1, m.bodyMat, mx, my + 0.02, sz * out));
      add(box(0.01, 0.05, 0.08, m.glassMat, mx - 0.032, my + 0.02, sz * out));
    }
  }
  // headlight and taillight bezels
  const [hx, hy, hz] = spec.head, [tx, ty, tz] = spec.tail;
  if (bodyId !== 'formula' && !spec.round) {
    for (const z of [hz, -hz]) add(box(0.05, 0.15, 0.25, m.trimMat, hx - 0.02, hy, z));
    for (const z of [tz, -tz]) add(box(0.05, 0.13, 0.23, m.trimMat, tx + 0.02, ty, z));
  }
  // grille with chrome slats
  if (d.grille) {
    const [gx, gy, gz, gh] = d.grille;
    add(box(0.04, gh, gz * 2, m.trimMat, gx, gy, 0));
    const n = gh > 0.08 ? 3 : 1;
    for (let i = 0; i < n; i++) add(box(0.05, 0.016, gz * 2 - 0.03, chromeMat, gx + 0.01, gy - gh / 2 + (gh / (n + 1)) * (i + 1), 0));
  }
  // number plates
  const plateM = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.6 });
  const plate = (x, y, back) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.08), plateM); p.position.set(x, y, 0); p.rotation.y = back ? -Math.PI / 2 : Math.PI / 2; add(p); };
  if (d.plateF) plate(d.plateF[0], d.plateF[1], false);
  if (d.plateR) plate(d.plateR[0], d.plateR[1], true);
  // seats and a steering wheel, seen through the glass
  d.seats.forEach(([x, y], k) => {
    const zs = k === 0 ? [d.cabinZ, -d.cabinZ] : [0];
    zs.forEach((z) => {
      const w = k === 0 ? 0.22 : 0.62;
      add(box(0.24, 0.07, w, seatMat, x, y + 0.04, z));
      const back = box(0.07, 0.26, w, seatMat, x - 0.13, y + 0.17, z); back.rotation.z = 0.18; add(back);
    });
  });
  if (d.steer) {
    const [sx, sy] = d.steer, z = bodyId === 'formula' ? 0 : d.cabinZ;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 4, 10), m.trimMat);
    wheel.position.set(sx, sy, z); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = 0; wheel.rotation.order = 'YXZ'; wheel.rotation.x = -0.5;
    add(wheel);
    if (bodyId !== 'formula') add(box(0.14, 0.03, 0.03, m.trimMat, sx - 0.07, sy - 0.04, z));
  }
  // the formula car's race numbers
  if (d.roundel) {
    const rm = new THREE.MeshBasicMaterial({ map: roundelTex, transparent: true });
    for (const sz of sides) {
      const r = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), rm);
      r.position.set(d.roundel[0], d.roundel[1], sz * (d.side + 0.003));
      r.rotation.y = sz > 0 ? 0 : Math.PI;
      add(r);
    }
  }
}

export function makeCar(bodyId = 'hatch') {
  const spec = bodySpec(bodyId);
  const car = new THREE.Group();
  const bodyMat = sprayable(mat(C.car, { roughness: 0.45 }));
  const trimMat = mat(C.trim, { roughness: 0.8 });
  const glassMat = mat(C.glass, { roughness: 0.15, metalness: 0.25, transparent: true, opacity: bodyId === 'formula' ? 1 : 0.6 });
  const shell = new THREE.Group(); // (everything but the wheels: it rides on the suspension)
  shell.position.y = spec.lift;
  car.add(shell);
  const add = (...o) => shell.add(...o);
  if (INTERNAL.INTERNAL_BODY && bodyId === INTERNAL.INTERNAL_BODY.id) INTERNAL.buildInternal({ spec, add, box, mat, bodyMat, trimMat, glassMat, chromeMat }); // INTERNAL_ONLY
  else if (bodyId === 'suv') {
    // tall and boxy, with dark wheel-arch flares, a skid plate and a spare wheel on the back
    add(prism([[-1.18, 0.36], [1.15, 0.36], [1.22, 0.66], [1.1, 0.84], [-1.14, 0.86], [-1.22, 0.62]], 1.08, 0.06, bodyMat));
    add(prism([[0.62, 0.84], [0.42, 1.22], [-0.98, 1.22], [-1.06, 0.84]], 0.96, 0.03, glassMat));
    add(prism([[0.46, 1.21], [-1.02, 1.21], [-1.02, 1.3], [0.42, 1.3]], 1.0, 0.03, bodyMat));
    add(prism([[-0.14, 0.86], [-0.08, 1.22], [-0.2, 1.22], [-0.26, 0.86]], 0.98, 0.0, bodyMat)); // (the pillar between the windows)
    add(box(0.14, 0.2, 1.1, trimMat, 1.24, 0.42, 0), box(0.14, 0.2, 1.1, trimMat, -1.25, 0.44, 0));
    add(box(0.5, 0.06, 0.8, mat('#c9ced9', { metalness: 0.3, roughness: 0.4 }), 1.08, 0.3, 0));
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 8), mat(C.tyre, { roughness: 0.9 }));
    spare.rotation.z = Math.PI / 2; spare.position.set(-1.33, 0.66, 0);
    const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 6), mat(C.hub));
    spareHub.rotation.z = Math.PI / 2; spareHub.position.copy(spare.position);
    add(spare, spareHub);
  } else if (bodyId === 'sport') {
    // low and long, a wedge nose, a bubble cabin set back, side intakes
    add(prism([[-1.22, 0.2], [1.2, 0.2], [1.28, 0.3], [1.16, 0.4], [0.6, 0.54], [-1.04, 0.62], [-1.24, 0.5]], 1.08, 0.06, bodyMat));
    add(prism([[0.5, 0.52], [0.08, 0.82], [-0.5, 0.82], [-0.86, 0.6]], 0.84, 0.03, glassMat));
    add(prism([[0.12, 0.81], [-0.48, 0.81], [-0.5, 0.86], [0.08, 0.86]], 0.88, 0.02, bodyMat));
    [1, -1].forEach((sz) => add(box(0.3, 0.07, 0.03, trimMat, -0.1, 0.4, sz * 0.62)));
    add(box(0.08, 0.1, 1.04, trimMat, 1.27, 0.24, 0), box(0.08, 0.12, 1.06, trimMat, -1.27, 0.32, 0));
  } else if (bodyId === 'coupe') {
    // the classic coupe: a low rounded nose, raised front wings with round lamps, a long fastback, wide rear hips
    add(prism([[-1.2, 0.22], [1.18, 0.22], [1.27, 0.32], [1.12, 0.45], [0.55, 0.5], [-0.85, 0.54], [-1.2, 0.46], [-1.25, 0.32]], 1.0, 0.06, bodyMat));
    add(prism([[-0.22, 0.24], [-1.18, 0.24], [-1.24, 0.34], [-1.12, 0.5], [-0.55, 0.55], [-0.22, 0.48]], 1.14, 0.05, bodyMat)); // (the hips)
    [1, -1].forEach((sz) => add(prism([[0.5, 0.36], [1.2, 0.36], [1.24, 0.46], [1.08, 0.6], [0.72, 0.58]], 0.3, 0.05, bodyMat).translateZ(sz * 0.33))); // (front wings)
    add(prism([[0.46, 0.5], [0.06, 0.84], [-0.34, 0.84], [-1.0, 0.56]], 0.84, 0.03, glassMat));
    add(prism([[0.1, 0.83], [-0.36, 0.86], [-1.07, 0.58], [-0.97, 0.55], [-0.36, 0.8], [0.08, 0.79]], 0.9, 0.03, bodyMat)); // (fastback roof)
    // round lamps with dark rims, louvres on the engine lid, slim bumper bars
    [1, -1].forEach((sz) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), trimMat);
      ring.rotation.z = Math.PI / 2; ring.position.set(1.205, 0.535, sz * 0.36); add(ring);
    });
    for (let i = 0; i < 5; i++) {
      const x = -0.66 - i * 0.075, y = 0.86 + 0.4 * (x + 0.36) + 0.035;
      const l = box(0.03, 0.015, 0.5, trimMat, x, y, 0); l.rotation.z = 0.38; add(l);
    }
    add(box(0.06, 0.06, 0.96, trimMat, 1.27, 0.26, 0), box(0.06, 0.06, 1.0, trimMat, -1.28, 0.3, 0));
    add(box(0.04, 0.05, 0.86, mat(C.tail, { emissive: C.tail, emissiveIntensity: 0.5 }), -1.27, 0.43, 0)); // (the tail light strip)
  } else if (bodyId === 'sixties') {
    const cream = mat(C.hub, { roughness: 0.5 });
    add(prism([[-0.98, 0.22], [0.95, 0.22], [1.0, 0.42], [0.92, 0.56], [0.5, 0.6], [-0.95, 0.6], [-1.0, 0.42]], 0.9, 0.06, bodyMat));
    add(prism([[0.48, 0.6], [0.38, 0.96], [-0.86, 0.96], [-0.9, 0.6]], 0.82, 0.03, glassMat));
    add(prism([[0.4, 0.95], [-0.9, 0.95], [-0.9, 1.02], [0.38, 1.02]], 0.88, 0.03, cream)); // (cream roof)
    [1, -1].forEach((sz) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 12), chromeMat);
      ring.rotation.z = Math.PI / 2; ring.position.set(1.035, 0.48, sz * 0.3); add(ring);
    });
    add(box(0.05, 0.05, 0.98, chromeMat, 1.06, 0.25, 0), box(0.05, 0.05, 0.98, chromeMat, -1.07, 0.25, 0));
  } else if (bodyId === 'city') {
    add(prism([[-1.1, 0.24], [1.08, 0.24], [1.16, 0.36], [1.1, 0.5], [0.55, 0.6], [-1.05, 0.65], [-1.15, 0.48]], 1.04, 0.06, bodyMat));
    add(prism([[0.55, 0.6], [0.12, 0.99], [-0.88, 0.99], [-1.04, 0.65]], 0.92, 0.03, glassMat));
    add(prism([[0.16, 0.98], [-0.92, 0.98], [-0.94, 1.05], [0.12, 1.05]], 0.96, 0.03, bodyMat));
    add(prism([[-0.2, 0.65], [-0.12, 0.99], [-0.26, 0.99], [-0.34, 0.65]], 0.94, 0.0, bodyMat)); // (the pillar)
    add(box(0.08, 0.14, 1.06, trimMat, 1.16, 0.3, 0), box(0.08, 0.14, 1.06, trimMat, -1.17, 0.3, 0));
    add(box(0.04, 0.12, 0.08, trimMat, 1.16, 0.3, 0.38), box(0.03, 0.05, 0.86, trimMat, -1.2, 0.55, 0)); // (lower intake, dark tail band)
  } else if (bodyId === 'trekker') {
    const cream = mat(C.hub, { roughness: 0.5 });
    add(prism([[-1.15, 0.38], [1.15, 0.38], [1.19, 0.42], [1.19, 0.78], [1.13, 0.84], [0.5, 0.85], [-1.15, 0.86]], 1.06, 0.05, bodyMat));
    add(prism([[0.48, 0.85], [0.44, 1.25], [-1.1, 1.25], [-1.12, 0.86]], 0.98, 0.02, glassMat));
    add(prism([[0.52, 1.24], [-1.15, 1.24], [-1.15, 1.33], [0.5, 1.33]], 1.06, 0.02, cream)); // (cream roof)
    [0.47, -0.2, -0.65, -1.12].forEach((x) => add(box(0.08, 0.4, 1.0, bodyMat, x, 1.05, 0))); // (pillars)
    [1, -1].forEach((sz) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), trimMat);
      ring.rotation.z = Math.PI / 2; ring.position.set(1.245, 0.68, sz * 0.36); add(ring);
    });
    add(box(0.12, 0.14, 1.16, trimMat, 1.27, 0.44, 0), box(0.12, 0.14, 1.12, trimMat, -1.25, 0.46, 0));
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10), mat(C.tyre, { roughness: 0.9 }));
    spare.rotation.z = Math.PI / 2; spare.position.set(-1.33, 0.78, 0);
    const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.18, 8), bodyMat);
    spareHub.rotation.z = Math.PI / 2; spareHub.position.copy(spare.position);
    add(spare, spareHub);
  } else if (bodyId === 'formula') {
    // open wheels: a pointy nose, a cockpit with a little helmeted driver, sidepods and a front wing
    add(prism([[1.25, 0.16], [1.25, 0.26], [0.4, 0.44], [-0.2, 0.5], [-0.9, 0.5], [-1.15, 0.38], [-1.15, 0.18], [0.4, 0.14]], 0.44, 0.05, bodyMat));
    [1, -1].forEach((sz) => add(prism([[0.15, 0.16], [0.15, 0.34], [-0.85, 0.4], [-0.95, 0.16]], 0.26, 0.04, bodyMat).translateZ(sz * 0.33)));
    add(prism([[0.22, 0.44], [0.0, 0.58], [-0.42, 0.58], [-0.42, 0.44]], 0.36, 0.02, trimMat)); // (cockpit rim)
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat('#fff6ea', { roughness: 0.35 }));
    helmet.position.set(-0.22, 0.68, 0);
    const visor = box(0.1, 0.07, 0.22, glassMat, -0.09, 0.69, 0);
    add(helmet, visor);
    add(box(0.12, 0.3, 0.22, bodyMat, -0.62, 0.62, 0)); // (the air box behind the driver)
    // front wing on two little pylons, with end plates in trim
    const front = new THREE.Group();
    front.add(box(0.3, 0.04, 1.42, bodyMat, 1.2, 0.12, 0));
    [1, -1].forEach((sz) => front.add(box(0.32, 0.14, 0.04, trimMat, 1.2, 0.16, sz * 0.71)));
    front.userData.keepGroup = true;
    add(front);
    car.userData.frontWing = front;
    // a small rear wing that a fitted spoiler replaces
    const wing = new THREE.Group();
    wing.add(box(0.28, 0.05, 1.0, trimMat, -1.18, 0.82, 0));
    [1, -1].forEach((sz) => wing.add(box(0.3, 0.26, 0.04, bodyMat, -1.18, 0.76, sz * 0.5)));
    wing.add(box(0.06, 0.34, 0.06, trimMat, -1.1, 0.62, 0));
    add(wing);
    wing.userData.keepGroup = true;
    car.userData.baseWing = wing;
  } else {
    add(prism([[-1.05, 0.24], [1.02, 0.24], [1.1, 0.5], [0.96, 0.64], [-0.98, 0.66], [-1.1, 0.52]], 1.0, 0.06, bodyMat));
    add(prism([[0.52, 0.64], [0.2, 1.0], [-0.6, 1.0], [-0.82, 0.64]], 0.86, 0.03, glassMat));
    add(prism([[0.26, 0.99], [-0.66, 0.99], [-0.66, 1.07], [0.21, 1.07]], 0.92, 0.03, bodyMat));
    [[1.13, 0.32], [-1.13, 0.32]].forEach(([x, y]) => add(box(0.1, 0.14, 1.0, trimMat, x, y, 0)));
  }
  // lights
  const head = mat(C.head, { emissive: '#ffd98a', emissiveIntensity: 0.6, roughness: 0.2 });
  const tail = mat(C.tail, { emissive: C.tail, emissiveIntensity: 0.7, roughness: 0.3 });
  const [hx, hy, hz] = spec.head, [tx, ty, tz] = spec.tail;
  (hz ? [hz, -hz] : [0]).forEach((z) => {
    if (spec.round && spec.lensGeo) add(new THREE.Mesh(spec.lensGeo(z), head));
    else if (spec.round) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, spec.lensSeg || 12), head); l.rotation.z = Math.PI / 2; l.position.set(hx + 0.02, hy, z); add(l); }
    else add(box(0.06, 0.1, bodyId === 'formula' ? 0.1 : 0.2, head, hx, hy, z));
  });
  (tz ? [tz, -tz] : [0]).forEach((z) => add(spec.tailGeo ? new THREE.Mesh(spec.tailGeo(z), tail) : box(0.06, 0.1, 0.18, tail, tx, ty, z)));
  // wheels: eight-sided tyres with cream hubs, each body with its own size (the spin group holds the scale)
  const tyreGeo = WHEEL.tyre;
  const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.26, 6);
  hubGeo.rotateX(Math.PI / 2);
  const tyreMat = mat(C.tyre, { roughness: 0.9 }), hubMat = mat(C.hub);
  car.wheels = [];
  const hubs = [], tyres = [], dishes = [];
  spec.wheels.forEach(([x, z, r, w]) => {
    const g = new THREE.Group();
    const spin = new THREE.Group();
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hubs.push(hub);
    const tyre = new THREE.Mesh(tyreGeo, tyreMat), dish = new THREE.Mesh(WHEEL.dish, bodyMat);
    tyres.push(tyre); dishes.push(dish);
    spin.add(tyre, dish, new THREE.Mesh(WHEEL.nuts, trimMat), hub);
    spin.scale.set(r / 0.29, r / 0.29, (w * 1.15) / 0.24);
    g.add(spin);
    g.userData.spin = spin;
    g.userData.home = new THREE.Vector3(x, r, z);
    g.position.copy(g.userData.home);
    car.add(g);
    car.wheels.push(g);
  });
  // the roof rack and the suitcase (not on the formula car, which has no roof)
  const roofBag = new THREE.Group();
  if (spec.roof) {
    const [rx, ry] = spec.roof;
    const big = bodyId === 'suv' || bodyId === 'trekker';
    if (!spec.noRack) add(box(big ? 0.9 : 0.7, 0.04, big ? 0.8 : 0.7, trimMat, rx, ry + 0.04, 0));
    if (big) [1, -1].forEach((sz) => add(box(1.0, 0.06, 0.05, trimMat, rx, ry + 0.09, sz * 0.4)));
    const bag = box(0.5, 0.22, 0.42, mat(C.luggage), rx - 0.02, ry + 0.17, 0.02);
    bag.rotation.y = 0.12;
    const strap = box(0.06, 0.235, 0.43, mat(C.woodDark), rx - 0.02, ry + 0.17, 0.02);
    strap.rotation.y = 0.12;
    roofBag.add(bag, strap);
  }
  add(roofBag);
  details(bodyId, spec, add, { bodyMat, trimMat, glassMat, head, tail });
  mergeStatic(shell, [trimMat, chromeMat, seamMat, glowMat]);
  car.userData.parts = { bodyMat, trimMat, glassMat, hubs, hubMat, dishes, tyres, tyreMat, roofBag, head, tail };
  car.userData.shell = shell;
  car.userData.body = bodyId;
  car.userData.spec = spec;
  car.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noShadow; o.receiveShadow = true; } });
  return car;
}

// --- the parts (in the car's own frame: x forward, y up) -------------------------------------------
export function spoiler(kind) {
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
export function surfboard() {
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat('#ffd35a', { roughness: 0.4 }));
  board.scale.set(0.78, 0.045, 0.2);
  board.position.set(-0.22, 1.18, 0);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat('#ff6f91', { roughness: 0.4 }));
  stripe.scale.set(0.79, 0.04, 0.06);
  stripe.position.set(-0.22, 1.19, 0);
  g.add(board, stripe, box(0.14, 0.1, 0.03, mat('#3fb5a6'), -0.86, 1.13, 0));
  return g;
}
export function pipes() {
  const g = new THREE.Group();
  const chrome = mat('#e4e8f0', { metalness: 0.45, roughness: 0.2 }), dark = mat('#2b2a33');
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
export const rimBits = {
  star: starGeo(),
  starMat: mat('#ffcf4a', { emissive: '#b07800', emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.3 }),
  neonMat: mat('#bffaff', { emissive: '#3ff0ff', emissiveIntensity: 1.2, roughness: 0.3 }),
  ring: new THREE.TorusGeometry(0.22, 0.025, 4, 12),
};
export const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
