import * as THREE from 'three';

// ================================================================================================
// INTERNAL ONLY: a temporary test body, styled as closely as we can on a real classic sports car.
// It must NOT ship: before launch set INTERNAL_ONLY to false (the body disappears everywhere) or
// delete this file and the lines tagged "INTERNAL_ONLY" in car.js, ui.js and carStyle.js.
// No maker names or badges anywhere.
// ================================================================================================
export const INTERNAL_ONLY = true;

const ID = 'classic';
export const INTERNAL_BODY = INTERNAL_ONLY
  ? { id: ID, group: 'Sport', name: 'Classic (test)', tag: 'Internal test car, not for sale: frog-eye lamps, fastback, wide hips, ducktail.', size: '9 cm', internal: true }
  : null;

// --- where everything goes (x forward, y up, z to the side; the same layout as the other bodies) ---
export const SPEC = {
  wheels: [[0.76, 0.47, 0.26, 0.24], [0.76, -0.47, 0.26, 0.24], [-0.68, 0.5, 0.28, 0.28], [-0.68, -0.5, 0.28, 0.28]],
  head: [1.245, 0.52, 0.43], round: true, tail: [-1.29, 0.44, 0.36],
  deck: [-1.12, 0.62], roof: [-0.16, 0.9], exhaust: [-1.3, 0.22, 0.22], length: 2.6,
  bump: [1.3, 0.24, 0.48], rbump: [-1.32, 0.26], decal: [0.12, 0.4, 0.56, 0.13, 0.565],
  noFlares: true, noRack: true, // (no dark arch flares: the arches are cut into the body like the real thing)
  d: { side: 0.56, seams: [[0.4, 0.21, 0.56], [-0.2, 0.21, 0.57]], belt: null, handles: [[-0.15, 0.5]], mirror: [0.34, 0.64],
    grille: null, plateF: [1.31, 0.36], plateR: [-1.32, 0.36], seats: [[-0.2, 0.57]], steer: [0.12, 0.71], cabinZ: 0.19,
    sill: 0.2, scoop: [0.85, 0.57, 0.3, 0.36, -0.14], fog: [1.3, 0.27, 0.42] },
};
export const STANCE = 1.08;
export const BUMPERS = ['stock', 'splitter', 'canards', 'lip', 'rally', 'bubble', 'chrome', 'ram'];
export const PRICE = 30, REV = 1.15, VARIANT = 'race';
export const STATS = { speed: 2, drift: 3, style: 4, cute: -1 };
// picked along with the body (it looks most like itself with these): five-spoke rims, a smooth bonnet, nothing on the roof
export const LOOK = { rims: 'spokes', hood: 'smooth', roof: 'bare', skirt: 'bare' };
const W = (cx, r) => `<circle cx="${cx}" cy="${62 - r}" r="${r}" fill="#2d313b"/><circle cx="${cx}" cy="${62 - r}" r="${r * 0.42}" fill="#c9ced9"/>`;
export const svg = (c) => `<path d="M5 52h90l1-5-2-6-8-4-9 1-7 1-4-1-11-13-10-1-8 2-11 8-10 4-4 1-1 4 1 4z" fill="${c}"/><path d="M47 26l11 12H45V26zM42 26h-5l-7 7 1 5h11z" fill="#34475a"/><circle cx="93" cy="42" r="2.8" fill="#fff4d6"/><path d="M3 40l8 1" stroke="${c}" stroke-width="2.5"/>${W(24, 9)}${W(78, 8.5)}`;

// --- the shape --------------------------------------------------------------------------------------
// extrude a side profile (centred on z = zc), with a bevel
function extrude(pts, depth, bevel, zc = 0) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  g.translate(0, 0, zc - depth / 2);
  return g;
}
// squeeze z towards zc: by k at the top (y1) and not at all below y0 (rounded tops, tumblehome)
function squeeze(g, zc, y0, y1, k) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
    p.setZ(i, zc + (p.getZ(i) - zc) * (1 - k * t));
  }
  g.computeVertexNormals();
  return g;
}
// squeeze z towards zc by f(x) (a hip that swells out behind the door)
function flare(g, zc, f) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, zc + (p.getZ(i) - zc) * f(p.getX(i)));
  g.computeVertexNormals();
  return g;
}
// a wheel arch: points over the top of a circle, from the back of the wheel to the front
const BOT = 0.18; // (the sills sit low, below the wheel centres, like the real thing)
const arch = (cx, cy, r, n = 11) => { const d = Math.asin(Math.min(1, Math.max(0, (cy - BOT) / r))); return Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI + d - (i / n) * (Math.PI + 2 * d); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }); };
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function buildInternal({ spec, add, box, mat, bodyMat, trimMat, glassMat, chromeMat }) {
  const M = (g, m) => new THREE.Mesh(g, m);
  const [fw, , rw] = spec.wheels;
  const fy = fw[2] - spec.lift, ry = rw[2] - spec.lift, fr = fw[2] + 0.035, rr = rw[2] + 0.035;
  // the tub down the middle: a low nose and bonnet that dips between the wings, the rear panel
  add(M(extrude([[-1.24, BOT], [1.2, BOT], [1.27, 0.26], [1.27, 0.4], [1.18, 0.47], [0.45, 0.565], [-0.85, 0.6], [-1.1, 0.535], [-1.24, 0.5], [-1.29, 0.3]], 0.58, 0.03), bodyMat));
  // the front wings: rising over the wheels, with the round lamps standing up at their front
  for (const s of [1, -1]) {
    const pts = [[-0.24, BOT], ...arch(fw[0], fy, fr), [1.2, BOT], [1.25, 0.3], [1.23, 0.5], [1.19, 0.6], [1.1, 0.655], [0.9, 0.665], [0.66, 0.64], [0.4, 0.585], [-0.24, 0.58]];
    // (the arch runs from the back of the wheel to the front, between the sill and the wing's nose)
    const g = squeeze(extrude(pts, 0.2, 0.03, s * 0.43), s * 0.43, 0.54, 0.68, 0.45);
    add(M(g, bodyMat));
  }
  // the rear hips: wide and round over the rear wheels, swelling out behind the doors
  for (const s of [1, -1]) {
    const pts = [[-0.24, BOT], [-0.24, 0.58], [-0.45, 0.61], [-0.68, 0.67], [-0.92, 0.64], [-1.12, 0.56], [-1.25, 0.47], [-1.28, 0.3], [-1.2, BOT], ...arch(rw[0], ry, rr)];
    let g = extrude(pts, 0.26, 0.03, s * 0.46);
    g = flare(g, s * 0.3, (x) => 0.55 + 0.45 * clamp01((-0.24 - x) / 0.32) - 0.12 * clamp01((-1.08 - x) / 0.2));
    g = squeeze(g, s * 0.46, 0.55, 0.7, 0.45);
    add(M(g, bodyMat));
  }
  // the cabin: see-through glass (so the seats show, like the other bodies), with a painted roof,
  // pillars and engine lid over it, narrowing to the top
  const TOP = (g) => squeeze(g, 0, 0.56, 0.87, 0.2);
  add(M(TOP(extrude([[0.44, 0.55], [0.44, 0.56], [0.06, 0.83], [-0.16, 0.865], [-0.4, 0.85], [-0.82, 0.655], [-0.82, 0.55]], 0.9, 0.02)), glassMat));
  add(M(TOP(extrude([[0.075, 0.83], [-0.16, 0.868], [-0.41, 0.853], [-0.45, 0.865], [-0.16, 0.885], [0.05, 0.85]], 0.9, 0.022)), bodyMat)); // (roof)
  add(M(TOP(extrude([[-0.8, 0.665], [-1.0, 0.578], [-1.0, 0.55], [-0.8, 0.55]], 0.84, 0.025)), bodyMat)); // (engine lid)
  for (const s of [1, -1]) {
    const z = s * 0.478, side = (pts, m = bodyMat) => add(M(TOP(extrude(pts, 0.014, 0, z)), m));
    side([[0.44, 0.56], [0.06, 0.83], [0.01, 0.83], [0.38, 0.56]]); // (A pillar)
    side([[-0.1, 0.862], [-0.16, 0.866], [-0.19, 0.56], [-0.13, 0.56]]); // (B pillar)
    side([[-0.36, 0.852], [-0.82, 0.656], [-0.82, 0.56], [-0.62, 0.56]]); // (C pillar, behind the pointed quarter window)
    side([[0.4, 0.578], [-0.64, 0.578], [-0.64, 0.592], [0.4, 0.592]], chromeMat); // (chrome under the windows)
    side([[0.42, 0.55], [-0.82, 0.55], [-0.82, 0.578], [0.4, 0.578]]); // (the sill of the windows)
  }
  add(M(extrude([[-0.96, 0.59], [-1.21, 0.645], [-1.27, 0.62], [-1.25, 0.53], [-1.0, 0.555]], 0.84, 0.025), bodyMat)); // (the ducktail)
  // engine lid grille slats, a bonnet handle, slim bumpers with rubber strips, horn grilles, a light band at the back
  for (let i = 0; i < 6; i++) {
    const x = -0.85 - i * 0.026, y = 0.655 - (0.077 / 0.18) * (-0.82 - x) + 0.035;
    const l = box(0.018, 0.012, 0.34, trimMat, x, y, 0); l.rotation.z = 0.4; add(l);
  }
  add(box(0.06, 0.012, 0.1, chromeMat, 1.13, 0.515, 0));
  add(box(0.04, 0.035, 0.64, trimMat, 1.3, 0.28, 0), box(0.04, 0.035, 0.64, trimMat, -1.32, 0.27, 0));
  for (const s of [1, -1]) add(box(0.02, 0.04, 0.1, trimMat, 1.3, 0.38, s * 0.19));
  add(box(0.02, 0.05, 0.5, mat('#8a1e1e', { emissive: '#e8423b', emissiveIntensity: 0.25 }), -1.305, 0.44, 0));
  // chrome rings round the lamps
  for (const s of [1, -1]) {
    const ring = M(new THREE.CylinderGeometry(0.094, 0.094, 0.06, 14), chromeMat);
    ring.rotation.z = Math.PI / 2; ring.position.set(spec.head[0], spec.head[1], s * spec.head[2]); add(ring);
  }
}
