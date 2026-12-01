import * as THREE from 'three';

// A copy of the world's car (../../src/car.js) and its parts (../../src/carStyle.js), so the car you
// build here is the one you drive there. Copied on purpose: the configurator never changes the world's
// files. If the world's car changes, copy the change here too.

export const C = {
  car: '#f29a3a', trim: '#3a3f4a', glass: '#34475a', tyre: '#2d313b', hub: '#f4ead6',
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
export const SLOTS = {
  spoiler: [{ id: 'none', name: 'No spoiler' }, { id: 'gold', name: 'Golden Spoiler' }, { id: 'wing', name: 'Big Wing' }],
  rims: [{ id: 'cream', name: 'Cream hubs' }, { id: 'star', name: 'Star Rims' }, { id: 'neon', name: 'Neon Rims' }],
  roof: [{ id: 'bag', name: 'Suitcase' }, { id: 'bare', name: 'Bare roof' }, { id: 'surf', name: 'Surfboard' }],
  exhaust: [{ id: 'none', name: 'Tucked away' }, { id: 'twin', name: 'Twin Pipes' }],
};
// the special things hidden in the world's capsule boxes, and where (from the world's capsules.js)
export const WHERE = {
  'paint:lava': 'at the top of the volcano', 'paint:gold': "with the pirates' treasure", 'paint:aurora': 'near the yeti',
  'paint:neon': 'in the Grand Hotel tunnel', 'spoiler:gold': 'on the trophy island in the sky', 'spoiler:wing': 'in the canyon',
  'rims:star': 'in the jungle temple', 'rims:neon': 'under the bed', 'roof:surf': 'in the desert ruins', 'exhaust:twin': 'at the top of Lantern Ridge',
};
export const BODIES = [
  { id: 'hatch', name: 'Hatch', tag: 'The original. Short, chunky, made for jumps.', size: '8 cm' },
  { id: 'suv', name: 'SUV', tag: 'Big wheels, high up, ready for mud.', size: '9 cm' },
  { id: 'sport', name: 'Sport', tag: 'Low, long and very fast.', size: '9 cm' },
  { id: 'formula', name: 'Formula', tag: 'Open wheels and a tiny driver.', size: '10 cm' },
];
SLOTS.body = BODIES;
// (body goes last, so the world, which reads the first five, still understands the code)
export const DEFAULT = { paint: 'tangerine', spoiler: 'none', rims: 'cream', roof: 'bag', exhaust: 'none', body: 'hatch' };
export const KEYS = Object.keys(DEFAULT);
export const isSpecial = (slot, id) => (slot + ':' + id) in WHERE;
const valid = (slot, id) => (slot === 'paint' ? [...BASIC, ...SPECIAL].some((p) => p.id === id) : SLOTS[slot]?.some((o) => o.id === id));
export const clean = (s) => { const o = { ...DEFAULT }; for (const k of KEYS) if (s && valid(k, s[k])) o[k] = s[k]; return o; };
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
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, metalness: 0, ...extra });
function prism(points, depth, bevel, material) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}
const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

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
  },
  suv: {
    wheels: [[0.76, 0.58, 0.36, 0.3], [0.76, -0.58, 0.36, 0.3], [-0.76, 0.58, 0.36, 0.3], [-0.76, -0.58, 0.36, 0.3]],
    head: [1.22, 0.66, 0.36], tail: [-1.23, 0.7, 0.36],
    deck: [-0.98, 1.3], roof: [-0.28, 1.3], spoilerY: 0.45, roofLift: 0.07, exhaust: [-1.24, 0.34, 0.3], length: 2.5,
  },
  sport: {
    wheels: [[0.74, 0.55, 0.27, 0.26], [0.74, -0.55, 0.27, 0.26], [-0.74, 0.56, 0.29, 0.3], [-0.74, -0.56, 0.29, 0.3]],
    head: [1.24, 0.34, 0.36], tail: [-1.24, 0.5, 0.36],
    deck: [-1.06, 0.6], roof: [-0.2, 0.84], exhaust: [-1.25, 0.26, 0.26], length: 2.55,
  },
  formula: {
    wheels: [[0.92, 0.62, 0.25, 0.24], [0.92, -0.62, 0.25, 0.24], [-0.76, 0.64, 0.31, 0.32], [-0.76, -0.64, 0.31, 0.32]],
    head: [1.22, 0.2, 0.52], tail: [-1.3, 0.6, 0],
    deck: [-1.2, 0.48], roof: null, exhaust: [-1.25, 0.42, 0.12], length: 2.7,
  },
};
export const bodySpec = (id) => BODY_SPEC[id] || BODY_SPEC.hatch;

export function makeCar(bodyId = 'hatch') {
  const spec = bodySpec(bodyId);
  const car = new THREE.Group();
  const bodyMat = sprayable(mat(C.car, { roughness: 0.45 }));
  const trimMat = mat(C.trim, { roughness: 0.8 });
  const glassMat = mat(C.glass, { roughness: 0.2, metalness: 0.2 });
  const add = (...o) => car.add(...o);
  if (bodyId === 'suv') {
    // tall and boxy, with dark wheel-arch flares, a skid plate and a spare wheel on the back
    add(prism([[-1.18, 0.36], [1.15, 0.36], [1.22, 0.66], [1.1, 0.84], [-1.14, 0.86], [-1.22, 0.62]], 1.08, 0.06, bodyMat));
    add(prism([[0.62, 0.84], [0.42, 1.22], [-0.98, 1.22], [-1.06, 0.84]], 0.96, 0.03, glassMat));
    add(prism([[0.46, 1.21], [-1.02, 1.21], [-1.02, 1.3], [0.42, 1.3]], 1.0, 0.03, bodyMat));
    add(prism([[-0.14, 0.86], [-0.08, 1.22], [-0.2, 1.22], [-0.26, 0.86]], 0.98, 0.0, bodyMat)); // (the pillar between the windows)
    [[0.76, 1], [0.76, -1], [-0.76, 1], [-0.76, -1]].forEach(([x, sz]) => add(box(0.86, 0.12, 0.06, trimMat, x, 0.76, sz * 0.63)));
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
    [1, -1].forEach((sz) => add(box(0.42, 0.12, 0.03, trimMat, -0.25, 0.38, sz * 0.62)));
    add(box(0.08, 0.1, 1.04, trimMat, 1.27, 0.24, 0), box(0.08, 0.12, 1.06, trimMat, -1.27, 0.32, 0));
    add(box(0.3, 0.03, 0.9, trimMat, 1.1, 0.42, 0)); // (a dark stripe across the bonnet vent)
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
    add(box(0.3, 0.04, 1.42, bodyMat, 1.2, 0.12, 0));
    [1, -1].forEach((sz) => add(box(0.32, 0.14, 0.04, trimMat, 1.2, 0.16, sz * 0.71)));
    // a small rear wing that a fitted spoiler replaces
    const wing = new THREE.Group();
    wing.add(box(0.28, 0.05, 1.0, trimMat, -1.18, 0.82, 0));
    [1, -1].forEach((sz) => wing.add(box(0.3, 0.26, 0.04, bodyMat, -1.18, 0.76, sz * 0.5)));
    wing.add(box(0.06, 0.34, 0.06, trimMat, -1.1, 0.62, 0));
    add(wing);
    car.userData.baseWing = wing;
  } else {
    add(prism([[-1.05, 0.24], [1.02, 0.24], [1.1, 0.5], [0.96, 0.64], [-0.98, 0.66], [-1.1, 0.52]], 1.0, 0.06, bodyMat));
    add(prism([[0.52, 0.64], [0.2, 1.0], [-0.6, 1.0], [-0.82, 0.64]], 0.86, 0.03, glassMat));
    add(prism([[0.26, 0.99], [-0.66, 0.99], [-0.66, 1.07], [0.21, 1.07]], 0.92, 0.03, bodyMat));
    [[1.13, 0.32], [-1.13, 0.32]].forEach(([x, y]) => add(box(0.1, 0.14, 1.0, trimMat, x, y, 0)));
  }
  // lights
  const head = mat(C.head, { emissive: C.head, emissiveIntensity: 0.15 });
  const tail = mat(C.tail, { emissive: C.tail, emissiveIntensity: 0.3 });
  const [hx, hy, hz] = spec.head, [tx, ty, tz] = spec.tail;
  (hz ? [hz, -hz] : [0]).forEach((z) => add(box(0.06, 0.1, bodyId === 'formula' ? 0.1 : 0.2, head, hx, hy, z)));
  (tz ? [tz, -tz] : [0]).forEach((z) => add(box(0.06, 0.1, 0.18, tail, tx, ty, z)));
  // wheels: eight-sided tyres with cream hubs, each body with its own size (the spin group holds the scale)
  const tyreGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.24, 8);
  tyreGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.26, 6);
  hubGeo.rotateX(Math.PI / 2);
  const tyreMat = mat(C.tyre, { roughness: 0.9 }), hubMat = mat(C.hub);
  car.wheels = [];
  const hubs = [];
  spec.wheels.forEach(([x, z, r, w]) => {
    const g = new THREE.Group();
    const spin = new THREE.Group();
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hubs.push(hub);
    spin.add(new THREE.Mesh(tyreGeo, tyreMat), hub);
    spin.scale.set(r / 0.29, r / 0.29, w / 0.24);
    g.add(spin);
    g.userData.spin = spin;
    g.userData.home = new THREE.Vector3(x, r, z);
    g.position.copy(g.userData.home);
    add(g);
    car.wheels.push(g);
  });
  // the roof rack and the suitcase (not on the formula car, which has no roof)
  const roofBag = new THREE.Group();
  if (spec.roof) {
    const [rx, ry] = spec.roof;
    const big = bodyId === 'suv';
    add(box(big ? 0.9 : 0.7, 0.04, big ? 0.8 : 0.7, trimMat, rx, ry + 0.04, 0));
    if (big) [1, -1].forEach((sz) => add(box(1.0, 0.06, 0.05, trimMat, rx, ry + 0.09, sz * 0.4)));
    const bag = box(0.5, 0.22, 0.42, mat(C.luggage), rx - 0.02, ry + 0.17, 0.02);
    bag.rotation.y = 0.12;
    const strap = box(0.06, 0.235, 0.43, mat(C.woodDark), rx - 0.02, ry + 0.17, 0.02);
    strap.rotation.y = 0.12;
    roofBag.add(bag, strap);
  }
  add(roofBag);
  car.userData.parts = { bodyMat, hubs, hubMat, roofBag, head, tail };
  car.userData.body = bodyId;
  car.userData.spec = spec;
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
