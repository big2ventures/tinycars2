import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, mat, box, prism, chromeMat, glowMat, WHEEL, spoiler, surfboard, pipes } from './car.js';

// Every swappable part. A builder gets the car (its spec, body id and materials) and returns a group.
// frame 'hatch': built where it sits on the Hatch, then moved to the same spot on this body (spoilers,
// roof items, rear pipes). frame 'shell': built straight onto this body from its spec.
const cream = mat(C.hub, { roughness: 0.5 });
const steel = mat('#c9ced9', { metalness: 0.35, roughness: 0.35 });
const gold = mat('#f0be3c', { emissive: '#a86a00', emissiveIntensity: 0.25, metalness: 0.35, roughness: 0.28 });
const yellow = mat('#ffd35a', { roughness: 0.45 });
const orange = mat('#ff8a2a', { roughness: 0.45 });
const red = mat('#e8423b', { roughness: 0.5 });
const dark = mat('#2b2a33');
const cyl = (r0, r1, len, seg, m) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, seg), m);
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const group = (frame, ...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); g.userData.frame = frame; return g; };
const pipeTip = (r, len, x, y, z) => [at(cyl(r, r * 1.12, len, 10, chromeMat), x, y, z, 0, 0, Math.PI / 2), at(new THREE.Mesh(new THREE.CircleGeometry(r * 0.78, 10), dark), x - len / 2 - 0.002, y, z, 0, -Math.PI / 2, 0)];

// --- spoilers (Hatch frame: deck at x -0.95, y 0.62) --------------------------------------------------
const SPOILER = {
  gold: () => spoiler('gold'),
  wing: () => spoiler('wing'),
  duck: (c) => group('hatch', prism([[-0.72, 0.6], [-1.02, 0.6], [-1.08, 0.73], [-0.98, 0.72]], 0.92, 0.02, c.bodyMat)),
  lip: (c) => group('hatch', at(box(0.22, 0.03, 0.92, c.trimMat, 0, 0, 0), -0.98, 0.68, 0, 0, 0, 0.28), box(0.05, 0.06, 0.05, c.trimMat, -0.95, 0.65, 0.3), box(0.05, 0.06, 0.05, c.trimMat, -0.95, 0.65, -0.3)),
  gt: (c) => {
    const g = group('hatch', at(box(0.36, 0.04, 1.2, c.trimMat, 0, 0, 0), -1.0, 1.02, 0, 0, 0, 0.1));
    for (const z of [-1, 1]) g.add(at(box(0.05, 0.42, 0.04, c.trimMat, 0, 0, 0), -0.9, 0.82, z * 0.26, 0, 0, -0.3), box(0.38, 0.2, 0.03, c.bodyMat, -1.0, 1.02, z * 0.61), box(0.02, 0.04, 0.02, glowMat, -1.19, 1.06, z * 0.61));
    return g;
  },
  twin: (c) => {
    const g = group('hatch', at(box(0.28, 0.04, 1.02, c.trimMat, 0, 0, 0), -0.94, 0.84, 0, 0, 0, 0.1), at(box(0.24, 0.04, 1.02, c.bodyMat, 0, 0, 0), -1.0, 0.98, 0, 0, 0, 0.16));
    for (const z of [-1, 1]) g.add(box(0.34, 0.26, 0.03, c.trimMat, -0.97, 0.9, z * 0.53), box(0.05, 0.24, 0.05, chromeMat, -0.9, 0.73, z * 0.3));
    return g;
  },
  fin: (c) => group('hatch', prism([[-0.5, 0.62], [-1.0, 0.62], [-1.02, 0.96], [-0.93, 0.96]], 0.04, 0.01, c.bodyMat), at(box(0.24, 0.04, 0.92, c.trimMat, 0, 0, 0), -0.98, 0.97, 0, 0, 0, 0.1), box(0.26, 0.14, 0.03, c.trimMat, -0.98, 0.93, 0.46), box(0.26, 0.14, 0.03, c.trimMat, -0.98, 0.93, -0.46)),
};
SPOILER.gold = () => { const g = spoiler('gold'); g.userData.frame = 'hatch'; return g; };
SPOILER.wing = () => { const g = spoiler('wing'); g.userData.frame = 'hatch'; return g; };

// --- roof items (Hatch frame: roof top y 1.07 at x -0.22, a rack on top) -------------------------------
const ROOF = {
  surf: () => { const g = surfboard(); g.userData.frame = 'hatch'; return g; },
  lights: (c) => {
    const g = group('hatch', box(0.08, 0.05, 0.74, c.trimMat, 0.08, 1.16, 0));
    for (let i = 0; i < 4; i++) { const z = -0.27 + i * 0.18; g.add(box(0.1, 0.1, 0.13, c.trimMat, 0.08, 1.23, z), box(0.02, 0.07, 0.09, glowMat, 0.135, 1.23, z)); }
    return g;
  },
  box: (c) => {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), cream);
    pod.scale.set(0.44, 0.11, 0.27); pod.position.set(-0.24, 1.22, 0);
    return group('hatch', pod, box(0.9, 0.02, 0.56, c.trimMat, -0.24, 1.22, 0), box(0.12, 0.03, 0.06, c.trimMat, -0.24, 1.33, 0));
  },
  basket: (c) => {
    const g = group('hatch');
    for (const z of [-0.33, 0.33]) g.add(box(0.76, 0.06, 0.04, c.trimMat, -0.22, 1.18, z));
    for (const x of [0.15, -0.59]) g.add(box(0.04, 0.06, 0.7, c.trimMat, x, 1.18, 0));
    const tyre = at(new THREE.Mesh(WHEEL.tyre, mat(C.tyre, { roughness: 0.9 })), -0.34, 1.21, 0, Math.PI / 2, 0, 0);
    tyre.scale.setScalar(0.7);
    g.add(tyre, at(cyl(0.09, 0.09, 0.13, 8, c.bodyMat), -0.34, 1.21, 0), box(0.14, 0.16, 0.1, red, 0.02, 1.22, 0.16), box(0.04, 0.04, 0.04, dark, 0.02, 1.32, 0.13));
    return g;
  },
  tent: (c) => group('hatch', box(0.74, 0.14, 0.62, yellow, -0.22, 1.2, 0), box(0.76, 0.03, 0.64, c.trimMat, -0.22, 1.285, 0), box(0.06, 0.15, 0.64, c.trimMat, -0.4, 1.2, 0), box(0.06, 0.15, 0.64, c.trimMat, -0.04, 1.2, 0)),
  duck: () => {
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), yellow); body.scale.set(0.3, 0.17, 0.22); body.position.set(-0.3, 1.26, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 7), yellow); head.position.set(-0.08, 1.45, 0);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), yellow); tail.position.set(-0.56, 1.33, 0);
    return group('hatch', body, head, tail, box(0.12, 0.045, 0.13, orange, 0.07, 1.42, 0), box(0.03, 0.035, 0.03, dark, 0.02, 1.49, 0.07), box(0.03, 0.035, 0.03, dark, 0.02, 1.49, -0.07));
  },
};

// --- exhausts (Hatch frame: tips at x -1.15, y 0.27, z ±0.27; or straight onto the body) ---------------
const EXHAUST = {
  twin: () => { const g = pipes(); g.userData.frame = 'hatch'; g.userData.pts = [[-1.3, 0.27, 0.27], [-1.3, 0.27, -0.27]]; return g; },
  single: () => { const g = group('hatch', ...pipeTip(0.085, 0.3, -1.16, 0.27, 0.27)); g.userData.pts = [[-1.32, 0.27, 0.27]]; return g; },
  quad: () => {
    const g = group('hatch'); g.userData.pts = [];
    for (const z of [-0.33, -0.2, 0.2, 0.33]) { g.add(...pipeTip(0.045, 0.24, -1.15, 0.27, z)); g.userData.pts.push([-1.28, 0.27, z]); }
    return g;
  },
  center: (c) => { const g = group('hatch', ...pipeTip(0.11, 0.26, -1.15, 0.29, 0), box(0.08, 0.04, 0.34, c.trimMat, -1.1, 0.42, 0)); g.userData.pts = [[-1.3, 0.29, 0]]; return g; },
  rally: (c) => {
    const g = group('hatch'); g.userData.pts = [];
    for (const z of [-0.27, 0.27]) {
      const p = at(cyl(0.065, 0.075, 0.3, 10, chromeMat), -1.16, 0.25, z, 0, 0, Math.PI / 2 + 0.25);
      g.add(p, at(box(0.22, 0.02, 0.16, c.trimMat, 0, 0, 0), -1.12, 0.33, z, 0, 0, 0.25));
      g.userData.pts.push([-1.31, 0.21, z]);
    }
    return g;
  },
  side: (c) => {
    const { spec } = c, d = spec.d, f = spec.wheels[0], r = spec.wheels[2];
    const x0 = r[0] + r[2] + 0.04, x1 = f[0] - f[2] - 0.04, len = x1 - x0;
    const z = c.body === 'formula' ? 0.52 : d.side + 0.08, y = c.body === 'formula' ? 0.22 : d.sill - 0.03;
    const g = group('shell'); g.userData.pts = [];
    for (const sz of [1, -1]) {
      g.add(at(cyl(0.045, 0.045, len, 10, chromeMat), (x0 + x1) / 2, y, sz * z, 0, 0, Math.PI / 2));
      for (let i = 0; i < 3; i++) g.add(box(len * 0.22, 0.05, 0.03, c.trimMat, x0 + len * (0.2 + i * 0.3), y + 0.03, sz * (z + 0.03)));
      g.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), dark), x0 - 0.001, y, sz * z, 0, -Math.PI / 2, 0));
      g.userData.pts.push([x0 - 0.02, y, sz * z]);
    }
    return g;
  },
  stacks: (c) => {
    const { spec } = c, d = spec.d, [rx, ry] = spec.rbump;
    const z = (c.body === 'formula' ? 0.3 : d.side) - 0.06, x = rx + 0.1, y0 = ry, h = 0.7;
    const g = group('shell'); g.userData.pts = [];
    for (const sz of [1, -1]) {
      g.add(at(cyl(0.05, 0.05, h, 10, chromeMat), x, y0 + h / 2, sz * (z + 0.1)), at(cyl(0.065, 0.055, 0.08, 10, c.trimMat), x, y0 + h + 0.02, sz * (z + 0.1)), box(0.1, 0.04, 0.12, c.trimMat, x, y0 + 0.1, sz * (z + 0.04)));
      g.userData.pts.push([x, y0 + h + 0.08, sz * (z + 0.1)]);
    }
    return g;
  },
};

// --- front bumpers (on this body: spec.bump = [x, y, half width]) -------------------------------------
const formulaWing = (c, w = 1.42, y = 0.12) => [box(0.3, 0.04, w, c.bodyMat, 1.2, y, 0), box(0.32, 0.16, 0.04, c.trimMat, 1.2, y + 0.04, w / 2), box(0.32, 0.16, 0.04, c.trimMat, 1.2, y + 0.04, -w / 2)];
const BUMPER = {
  bullbar: (c, [x, y, hw]) => {
    const g = group('shell', box(0.05, 0.05, hw * 1.25, c.trimMat, x + 0.12, y + 0.3, 0), box(0.05, 0.05, hw * 1.25, c.trimMat, x + 0.12, y + 0.12, 0));
    for (const sz of [1, -1]) g.add(box(0.05, 0.42, 0.05, c.trimMat, x + 0.12, y + 0.1, sz * hw * 0.55), box(0.12, 0.04, 0.04, c.trimMat, x + 0.06, y, sz * hw * 0.55));
    return g;
  },
  rally: (c, [x, y, hw]) => {
    const g = group('shell', box(0.06, 0.05, hw * 1.5, c.trimMat, x + 0.08, y + 0.2, 0));
    for (const z of [-0.45, -0.15, 0.15, 0.45]) g.add(at(cyl(0.065, 0.065, 0.07, 12, c.trimMat), x + 0.1, y + 0.29, z * hw * 1.2, 0, 0, Math.PI / 2), at(cyl(0.05, 0.05, 0.02, 12, glowMat), x + 0.14, y + 0.29, z * hw * 1.2, 0, 0, Math.PI / 2));
    return g;
  },
  bubble: (c, [x, y, hw]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), cream); b.scale.set(0.14, 0.1, hw * 1.05); b.position.set(x + 0.03, y, 0); return group('shell', b); },
  splitter: (c, [x, y, hw]) => group('shell', box(0.24, 0.025, hw * 2.1, c.trimMat, x + 0.06, y - 0.1, 0), box(0.02, 0.014, hw * 2, glowMat, x + 0.18, y - 0.1, 0)),
  chrome: (c, [x, y, hw]) => group('shell', box(0.08, 0.07, hw * 2.2, chromeMat, x + 0.05, y, 0), box(0.07, 0.15, 0.06, chromeMat, x + 0.08, y + 0.03, hw * 0.5), box(0.07, 0.15, 0.06, chromeMat, x + 0.08, y + 0.03, -hw * 0.5)),
  lip: (c, [x, y, hw]) => group('shell', at(box(0.16, 0.025, hw * 1.95, c.trimMat, 0, 0, 0), x + 0.06, y - 0.08, 0, 0, 0, -0.3)),
  tube: (c, [x, y, hw]) => {
    const g = group('shell', at(cyl(0.035, 0.035, hw * 2.1, 8, chromeMat), x + 0.1, y + 0.04, 0, Math.PI / 2, 0, 0));
    for (const sz of [1, -1]) g.add(at(cyl(0.03, 0.03, 0.24, 8, chromeMat), x + 0.08, y - 0.06, sz * hw * 0.7, 0, 0, 0.5));
    return g;
  },
  winch: (c, [x, y, hw]) => group('shell', box(0.14, 0.19, hw * 2.15, c.trimMat, x + 0.05, y, 0), at(cyl(0.05, 0.05, 0.32, 10, chromeMat), x + 0.13, y + 0.02, 0, Math.PI / 2, 0, 0), box(0.04, 0.06, 0.03, glowMat, x + 0.18, y - 0.03, 0)),
  skid: (c, [x, y, hw]) => group('shell', at(box(0.38, 0.03, hw * 1.4, steel, 0, 0, 0), x - 0.02, y - 0.13, 0, 0, 0, 0.35)),
  ram: (c, [x, y, hw]) => { const p = prism([[0, -0.12], [0.24, -0.1], [0.06, 0.12], [0, 0.12]], hw * 2.05, 0.02, c.trimMat); p.position.set(x, y, 0); return group('shell', p); },
  canards: (c, [x, y, hw]) => {
    const g = group('shell', box(0.22, 0.025, hw * 2.05, c.trimMat, x + 0.05, y - 0.1, 0));
    for (const sz of [1, -1]) for (const k of [0, 1]) g.add(at(box(0.14, 0.02, 0.1, c.bodyMat, 0, 0, 0), x - 0.04 - k * 0.06, y - 0.02 + k * 0.08, sz * (hw + 0.07), 0, 0, -0.25));
    return g;
  },
  // the formula car's front wings
  twin: (c) => group('shell', ...formulaWing(c), box(0.18, 0.03, 1.3, c.trimMat, 1.17, 0.21, 0)),
  wide: (c) => group('shell', ...formulaWing(c, 1.74)),
  spoon: (c) => {
    const g = group('shell', box(0.3, 0.04, 0.52, c.bodyMat, 1.2, 0.1, 0));
    for (const sz of [1, -1]) g.add(at(box(0.3, 0.04, 0.5, c.bodyMat, 0, 0, 0), 1.2, 0.14, sz * 0.5, sz * 0.15, 0, 0), box(0.32, 0.18, 0.04, c.trimMat, 1.2, 0.17, sz * 0.74));
    return g;
  },
  delta: (c) => {
    const g = group('shell');
    for (const sz of [1, -1]) g.add(at(box(0.3, 0.04, 0.82, c.bodyMat, 0, 0, 0), 1.12, 0.12, sz * 0.36, 0, sz * 0.32, 0), box(0.26, 0.15, 0.04, c.trimMat, 0.98, 0.16, sz * 0.74));
    return g;
  },
  triple: (c) => group('shell', ...formulaWing(c, 1.42, 0.1), box(0.22, 0.03, 1.36, c.trimMat, 1.16, 0.18, 0), box(0.16, 0.03, 1.3, c.bodyMat, 1.12, 0.25, 0)),
  stub: (c) => group('shell', box(0.26, 0.04, 0.96, c.bodyMat, 1.22, 0.13, 0), box(0.26, 0.12, 0.04, c.trimMat, 1.22, 0.16, 0.48), box(0.26, 0.12, 0.04, c.trimMat, 1.22, 0.16, -0.48)),
};
const formulaBubble = (c) => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), cream); b.scale.set(0.16, 0.1, 0.12); b.position.set(1.3, 0.22, 0); return group('shell', b); };

// --- bonnets (on this body: spec.d.scoop = [x, y, length, width, tilt]) --------------------------------
const HOOD = {
  scoop: (c, sl, sw) => {
    const g = group('shell', box(sl, 0.05, sw, c.trimMat, 0, 0.025, 0), box(sl * 0.7, 0.03, sw * 0.7, c.trimMat, -0.03, 0.06, 0));
    for (const sz of [1, -1]) for (let i = 0; i < 4; i++) g.add(box(0.045, 0.02, 0.03, c.trimMat, -sl / 2 + 0.05 + i * (sl - 0.1) / 3, 0.013, sz * (sw / 2 + 0.07)));
    return g;
  },
  vents: (c, sl) => {
    const g = group('shell');
    for (const sz of [1, -1]) { g.add(box(sl * 0.8, 0.04, 0.12, c.trimMat, 0, 0.02, sz * 0.15)); for (let i = 0; i < 3; i++) g.add(box(sl * 0.6, 0.012, 0.015, dark, 0, 0.042, sz * 0.15 + (i - 1) * 0.03)); }
    return g;
  },
  blower: (c) => group('shell', box(0.22, 0.12, 0.22, chromeMat, 0, 0.06, 0), box(0.26, 0.08, 0.26, c.trimMat, -0.01, 0.16, 0), box(0.2, 0.02, 0.2, dark, -0.01, 0.205, 0), at(cyl(0.05, 0.05, 0.04, 10, chromeMat), 0.13, 0.06, 0, 0, 0, Math.PI / 2)),
  louvres: (c, sl, sw) => { const g = group('shell'); for (let i = 0; i < 6; i++) g.add(at(box(0.03, 0.018, sw, c.trimMat, 0, 0, 0), -sl / 2 + 0.03 + i * (sl / 6), 0.012, 0, 0, 0, 0.4)); return g; },
  ram: (c, sl, sw) => { const p = prism([[sl / 2, 0], [-sl / 2, 0], [-sl / 2, 0.15], [-sl / 2 + 0.06, 0.15]], sw * 0.6, 0.02, c.trimMat); return group('shell', p, box(0.02, 0.1, sw * 0.5, dark, -sl / 2 + 0.07, 0.08, 0)); },
  snorkel: (c, sl, sw, side) => group('shell', box(0.07, 0.5, 0.07, c.trimMat, -sl / 2, 0.25, side + 0.04), box(0.16, 0.07, 0.09, c.trimMat, -sl / 2 + 0.05, 0.52, side + 0.04), box(0.02, 0.05, 0.06, dark, -sl / 2 + 0.135, 0.52, side + 0.04)),
  lamps: (c, sl) => {
    const g = group('shell');
    for (const sz of [1, -1]) g.add(box(0.03, 0.06, 0.03, c.trimMat, sl / 2 - 0.08, 0.03, sz * 0.18), at(cyl(0.065, 0.065, 0.07, 12, c.trimMat), sl / 2 - 0.08, 0.1, sz * 0.18, 0, 0, Math.PI / 2), at(cyl(0.05, 0.05, 0.02, 12, glowMat), sl / 2 - 0.04, 0.1, sz * 0.18, 0, 0, Math.PI / 2));
    return g;
  },
};

// --- side skirts (on this body: between the wheels at sill height) -------------------------------------
const SKIRT = {
  stock: (c, x, len, y, z) => sill(c.trimMat, x, len, y, z),
  race: (c, x, len, y, z) => { const g = sill(c.trimMat, x, len, y - 0.02, z, 0.14, 0.09); for (const sz of [1, -1]) g.add(box(len, 0.02, 0.01, glowMat, x, y - 0.05, sz * (z + 0.05))); return g; },
  step: (c, x, len, y, z) => { const g = group('shell'); for (const sz of [1, -1]) { g.add(box(len, 0.03, 0.12, chromeMat, x, y - 0.06, sz * (z + 0.07))); for (const k of [-0.3, 0.3]) g.add(box(0.04, 0.06, 0.1, c.trimMat, x + k * len, y - 0.03, sz * (z + 0.03))); } return g; },
  tube: (c, x, len, y, z) => { const g = group('shell'); for (const sz of [1, -1]) { g.add(at(cyl(0.04, 0.04, len, 8, c.trimMat), x, y - 0.03, sz * (z + 0.08), 0, 0, Math.PI / 2)); for (const k of [-0.35, 0.35]) g.add(box(0.04, 0.04, 0.1, c.trimMat, x + k * len, y - 0.03, sz * (z + 0.03))); } return g; },
  cream: (c, x, len, y, z) => sill(cream, x, len, y, z),
  vents: (c, x, len, y, z) => { const g = sill(c.trimMat, x, len, y, z); for (const sz of [1, -1]) for (let i = 0; i < 3; i++) g.add(box(0.03, 0.1, 0.05, c.trimMat, x + len * 0.25 + i * 0.07, y + 0.1, sz * (z + 0.02))); return g; },
  lights: (c, x, len, y, z) => { const g = sill(c.trimMat, x, len, y, z); for (const sz of [1, -1]) for (const k of [-0.3, 0, 0.3]) g.add(box(0.07, 0.025, 0.01, glowMat, x + k * len, y, sz * (z + 0.04))); return g; },
};
function sill(m, x, len, y, z, h = 0.1, w = 0.07) { const g = group('shell'); for (const sz of [1, -1]) g.add(box(len, h, w, m, x, y, sz * z)); return g; }

// --- underglow -------------------------------------------------------------------------------------
export const GLOW = { cyan: '#3ff0ff', pink: '#ff4fc0', amber: '#ffae2a', lime: '#8aff4a', purple: '#a06aff', white: '#fff6ea', rainbow: '#ff4fc0' };
let glowTex = null;
function glowPlane(color, length) {
  if (!glowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 }));
  m.rotation.x = -Math.PI / 2; m.scale.set(length * 1.15, 1.7, 1); m.position.y = 0.012; m.renderOrder = 3;
  return group('car', m);
}

// --- decals (side planes, the front of the picture faces the car's nose) -------------------------------
const decalTex = {};
function drawDecal(id) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  const star = (cx, cy, r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  const heart = (cx, cy, r) => { g.beginPath(); g.moveTo(cx, cy + r * 0.9); g.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.6, cy - r * 1.3, cx, cy - r * 0.45); g.bezierCurveTo(cx + r * 0.6, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r * 0.9); g.fill(); };
  if (id === 'stripe') { g.fillStyle = '#fff6ea'; g.fillRect(0, 14, 256, 12); g.fillRect(0, 38, 256, 12); }
  if (id === 'flames') {
    for (const [col, k] of [['#ff5a1a', 1], ['#ffd35a', 0.62]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(256, 4);
      [[150, 10], [196, 22], [96, 26], [176, 34], [64, 42], [180, 50], [130, 60]].forEach(([x, y]) => g.lineTo(256 - (256 - x) * k, 32 + (y - 32) * k));
      g.lineTo(256, 60); g.closePath(); g.fill();
    }
  }
  if (id === 'bolt') { g.fillStyle = '#ffd35a'; g.beginPath(); [[250, 18], [150, 22], [168, 34], [60, 30], [110, 46], [8, 50], [120, 58], [104, 44], [200, 48], [180, 34], [250, 34]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  if (id === 'number') { g.fillStyle = '#fff6ea'; g.beginPath(); g.arc(128, 32, 29, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2b2140'; g.font = 'bold 40px Fredoka, Trebuchet MS, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('27', 128, 35); }
  if (id === 'checker') for (let x = 0; x < 256; x += 16) for (let y = 16; y < 48; y += 16) { g.fillStyle = ((x + y) / 16) % 2 ? '#2b2140' : '#fff6ea'; g.fillRect(x, y, 16, 16); }
  if (id === 'stars') { g.fillStyle = '#fff6ea'; star(60, 34, 22); star(130, 30, 15); star(186, 36, 10); }
  if (id === 'hearts') { g.fillStyle = '#ff8fc0'; heart(64, 34, 20); heart(132, 30, 14); heart(184, 36, 9); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const back = t.clone(); back.repeat.x = -1; back.offset.x = 1; back.needsUpdate = true;
  return { t, back: id === 'number' ? t : back };
}
function decal(id, spec) {
  const [x, y, w, h, z] = spec.decal;
  const tex = decalTex[id] || (decalTex[id] = drawDecal(id));
  const g = group('shell');
  for (const sz of [1, -1]) {
    const m = new THREE.MeshStandardMaterial({ map: sz > 0 ? tex.t : tex.back, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, sz * (z + 0.004)); p.rotation.y = sz > 0 ? 0 : Math.PI;
    g.add(p);
  }
  return g;
}

// --- one entry point ---------------------------------------------------------------------------------
export const NO_ROOF = (body) => body === 'formula';
export function buildPart(slot, id, c) {
  const { spec, body } = c;
  if (slot === 'spoiler') return SPOILER[id]?.(c) || null;
  if (slot === 'roof') return spec.roof ? ROOF[id]?.(c) || null : null;
  if (slot === 'exhaust') return EXHAUST[id]?.(c) || null;
  if (slot === 'bumper') {
    if (body === 'formula') return id === 'bubble' ? formulaBubble(c) : BUMPER[id] && id !== 'stock' ? BUMPER[id](c) : null;
    return id === 'stock' || !BUMPER[id] ? null : BUMPER[id](c, spec.bump);
  }
  if (slot === 'hood') {
    if (!spec.d.scoop || !HOOD[id]) return null;
    const [sx, sy, sl, sw, tilt] = spec.d.scoop;
    const g = HOOD[id](c, sl, sw, spec.d.side);
    g.position.set(sx, sy - 0.025, 0); g.rotation.z = tilt;
    return g;
  }
  if (slot === 'skirt') {
    if (body === 'formula' || !SKIRT[id]) return null;
    const d = spec.d, f = spec.wheels[0], r = spec.wheels[2];
    const x0 = r[0] + r[2] + 0.08, x1 = f[0] - f[2] - 0.08;
    return SKIRT[id](c, (x0 + x1) / 2, x1 - x0, d.sill, d.side + 0.01);
  }
  if (slot === 'glow') return id === 'none' ? null : glowPlane(GLOW[id], spec.length);
  if (slot === 'decal') return id === 'none' ? null : decal(id, spec);
  return null;
}

// --- wheels: rims and tyres change the wheels themselves ----------------------------------------------
const spokesGeo = (() => { const p = []; for (let i = 0; i < 5; i++) { const b = new THREE.BoxGeometry(0.05, 0.17, 0.25); b.translate(0, 0.095, 0); b.rotateZ((i / 5) * Math.PI * 2); p.push(b.toNonIndexed()); } return mergeGeometries(p); })();
const turbineGeo = (() => { const p = []; for (let i = 0; i < 8; i++) { const b = new THREE.BoxGeometry(0.03, 0.15, 0.25); b.rotateY(0.5); b.translate(0, 0.095, 0); b.rotateZ((i / 8) * Math.PI * 2); p.push(b.toNonIndexed()); } return mergeGeometries(p); })();
export const RIM = {
  cream: (P) => ({ dish: P.bodyMat, hub: P.hubMat }),
  chrome: (P) => ({ dish: chromeMat, hub: P.trimMat }),
  midnight: (P) => ({ dish: P.trimMat, hub: P.bodyMat }),
  gold: (P) => ({ dish: gold, hub: P.trimMat }),
  spokes: (P) => ({ dish: P.trimMat, hub: cream, extra: [spokesGeo, cream] }),
  turbine: (P) => ({ dish: cream, hub: P.trimMat, extra: [turbineGeo, P.trimMat] }),
};
const slickGeo = (() => { const g = new THREE.CylinderGeometry(0.27, 0.27, 0.22, 16); g.rotateX(Math.PI / 2); return g; })();
const mudGeo = (() => {
  const parts = [new THREE.CylinderGeometry(0.255, 0.255, 0.22, 12).toNonIndexed()];
  parts[0].rotateX(Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    for (const z of [-0.06, 0.06]) { const b = new THREE.BoxGeometry(0.11, 0.045, 0.1); b.rotateZ(a + (z > 0 ? 0.15 : -0.15)); b.translate(Math.sin(a) * 0.262, -Math.cos(a) * 0.262, z); parts.push(b.toNonIndexed()); }
  }
  return mergeGeometries(parts);
})();
const ringGeo = (() => { const a = new THREE.RingGeometry(0.192, 0.236, 18); a.translate(0, 0, 0.1115); const b = a.clone(); b.rotateY(Math.PI); return mergeGeometries([a, b]); })();
const ringMat = { white: mat('#fff6ea'), red: mat('#e8423b'), blue: mat('#3fd6ff', { emissive: '#1a8aff', emissiveIntensity: 0.3 }) };
const candy = mat('#ff8fc0', { roughness: 0.8 }), creamTyre = mat('#f4e6cc', { roughness: 0.8 });
export const TYRE = {
  chunky: (P) => ({ geo: WHEEL.tyre, mat: P.tyreMat }),
  slick: (P) => ({ geo: slickGeo, mat: P.tyreMat }),
  mud: (P) => ({ geo: mudGeo, mat: P.tyreMat }),
  whitewall: (P) => ({ geo: WHEEL.tyre, mat: P.tyreMat, ring: ringMat.white }),
  redline: (P) => ({ geo: slickGeo, mat: P.tyreMat, ring: ringMat.red }),
  blueline: (P) => ({ geo: WHEEL.tyre, mat: P.tyreMat, ring: ringMat.blue }),
  candy: () => ({ geo: WHEEL.tyre, mat: candy }),
  cream: () => ({ geo: WHEEL.tyre, mat: creamTyre }),
};
export { ringGeo };
