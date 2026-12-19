import * as THREE from 'three';

// ================================================================================================
// INTERNAL ONLY: a temporary test body, styled as closely as we can on a real classic sports car.
// It must NOT ship: before launch set INTERNAL_ONLY to false (the body disappears everywhere) or
// delete this file and the lines tagged "INTERNAL_ONLY" in car.js, ui.js and carStyle.js.
// No maker names or badges anywhere.
// Unlike the other (faceted) bodies this one is smooth: its panels are lofted from cross-sections
// described by curves below, with smooth shading.
// ================================================================================================
export const INTERNAL_ONLY = true;

const ID = 'classic';
export const INTERNAL_BODY = INTERNAL_ONLY
  ? { id: ID, group: 'Sport', name: 'Classic (test)', tag: 'Internal test car, not for sale: frog-eye lamps, fastback, wide hips, ducktail.', size: '9 cm', internal: true }
  : null;

// --- small maths -------------------------------------------------------------------------------------
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const SE = (c, p) => Math.sign(c) * Math.pow(Math.abs(c), p);
// a smooth curve through [x, y] points (Catmull-Rom in x), flat beyond its ends
function curve(pts) {
  const P = [...pts].sort((a, b) => a[0] - b[0]), n = P.length;
  return (x) => {
    if (x <= P[0][0]) return P[0][1];
    if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0;
    while (x > P[i + 1][0]) i++;
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
    const h = p2[0] - p1[0], t = (x - p1[0]) / h;
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * h, m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
}

// --- the body: rounded cross-sections along x (x forward, y up, z to the side) -----------------------
// Drawn from Alex's four-view sheet (v67): a short, tall, wide toy coupe with bug-eye lamps standing out
// of the front wings, a tall glasshouse, wide rear hips and a big ducktail.
const NOSE = 1.14, TAIL = -1.14, RF = 0.2, RR = 0.16, NBX = 3.2;
const Wb = curve([[1.14, 0.48], [1.06, 0.58], [0.9, 0.62], [0.65, 0.62], [0.4, 0.58], [0.15, 0.55], [-0.1, 0.56], [-0.3, 0.62], [-0.5, 0.7], [-0.75, 0.73], [-0.95, 0.71], [-1.14, 0.64]]); // half width
const Mb = curve([[1.14, 0.4], [0.8, 0.45], [0, 0.47], [-0.78, 0.5], [-1.12, 0.46]]); // height of the widest line
const Bb = curve([[1.14, 0.15], [1.0, 0.18], [0.9, 0.19], [-0.95, 0.19], [-1.12, 0.21]]); // the bottom
const Fb = curve([[1.14, 0.6], [1.05, 0.66], [0.9, 0.68], [0.7, 0.69], [0.5, 0.71], [0.35, 0.73], [0.15, 0.742], [-0.5, 0.745], [-0.8, 0.74], [-0.95, 0.72], [-1.05, 0.69], [-1.14, 0.64]]); // wing tops and belt
const Db = curve([[1.14, 0.56], [1.05, 0.625], [0.9, 0.65], [0.7, 0.665], [0.5, 0.7], [0.35, 0.725]]); // the bonnet, between the wings
const Rs = curve([[-0.6, 0.74], [-0.72, 0.755], [-0.85, 0.78], [-1.0, 0.81], [-1.1, 0.835], [-1.14, 0.845]]); // the ducktail, rising from the deck
const topY = (x, au) => {
  const F = Fb(x);
  return F - (F - Db(x)) * sm(0.3, 0.42, x) * (1 - sm(0.35, 0.75, au)) + Math.max(0, Rs(x) - F) * sm(-0.6, -0.72, x) * (1 - sm(0.5, 0.88, au));
};
// rounded nose and tail: quarter ellipses, with their own lengths for the top, the bottom and the plan
const q = (d, r) => (d >= r ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / r) ** 2)));
function ends(x) {
  if (x > NOSE - RF) { const d = NOSE - x; return { eu: q(d, 0.11), el: q(d, 0.05), ez: q(d, 0.2), piv: 0.4 }; }
  if (x < TAIL + RR) { const d = x - TAIL; return { eu: q(d, 0.045), el: q(d, 0.14), ez: q(d, RR), piv: Mb(x) }; }
  return null;
}
let ARCHES = []; // (set per car from its wheels: the body is pushed up out of these circles)
function bodyPt(x, phi, arches = true) {
  const c = Math.cos(phi), s = Math.sin(phi), u = SE(c, 2 / NBX), v = SE(s, 2 / NBX), M = Mb(x);
  let z = Wb(x) * u, y = v >= 0 ? M + (topY(x, Math.abs(u)) - M) * v : M + (M - Bb(x)) * v;
  if (arches) for (const a of ARCHES) {
    const dx = x - a.x;
    if (Math.abs(z) > a.zin && Math.abs(dx) < a.r) { const ay = a.y + Math.sqrt(a.r * a.r - dx * dx); if (y < ay) y = ay; }
  }
  const E = ends(x);
  if (E) { z *= E.ez; y = E.piv + (y - E.piv) * (y >= E.piv ? E.eu : E.el); }
  return [x, y, z];
}
// the height of the body's top at (x, z)
function bodyTopAt(x, z) {
  const E = ends(x), M = Mb(x), au = Math.min(1, Math.abs(z) / (Wb(x) * Math.max(E ? E.ez : 1, 1e-3)));
  const y = M + (topY(x, au) - M) * Math.pow(1 - Math.pow(au, NBX), 1 / NBX);
  return E ? E.piv + (y - E.piv) * E.eu : y;
}
// the side of the body at height y (no arches): how far out it is
function sideZ(x, y) {
  const M = Mb(x), T = topY(x, 1), v = y >= M ? clamp01((y - M) / (T - M)) : clamp01((M - y) / (M - Bb(x)));
  return Wb(x) * Math.pow(1 - Math.pow(v, NBX), 1 / NBX);
}
// where the nose (dir 1) or the tail (dir -1) surface is at (y, z): march in from the tip
function endX(y, z, dir) {
  const inside = (x) => {
    const N = 96, P = [];
    for (let k = 0; k < N; k++) { const p = bodyPt(x, (k / N) * Math.PI * 2, false); P.push([p[2], p[1]]); }
    let c = false;
    for (let i = 0, j = N - 1; i < N; j = i++) {
      const [zi, yi] = P[i], [zj, yj] = P[j];
      if ((yi > y) !== (yj > y) && z < ((zj - zi) * (y - yi)) / (yj - yi) + zi) c = !c;
    }
    return c;
  };
  let x = dir > 0 ? NOSE : TAIL;
  while (Math.abs(x) > 0.5 && !inside(x)) x -= dir * 0.003;
  return x;
}

// --- the glasshouse: a second, rounder loft on top, tall and upright -----------------------------------
const CX0 = 0.42, CX1 = -0.74, NCX = 4;
const Rc = curve([[0.42, 0.69], [0.37, 0.74], [0.27, 0.89], [0.15, 1.03], [0.03, 1.12], [-0.1, 1.165], [-0.25, 1.16], [-0.37, 1.11], [-0.48, 1.0], [-0.58, 0.89], [-0.66, 0.8], [-0.74, 0.74]]);
const Wc = curve([[0.42, 0.43], [0.3, 0.46], [0, 0.47], [-0.3, 0.48], [-0.6, 0.48], [-0.74, 0.46]]);
const cabinBase = (x) => Math.min(bodyTopAt(x, Wc(x)) - 0.035, Rc(x) - 0.012);
function cabinPt(x, phi) {
  const c = Math.cos(phi), u = SE(c, 2 / NCX), v = Math.pow(Math.max(0, Math.sin(phi)), 2 / NCX);
  const b = cabinBase(x), R = Rc(x);
  return [x, b + (R - b) * v, Wc(x) * u];
}
const phiAtY = (x, y) => { const b = cabinBase(x), v = clamp01((y - b) / (Rc(x) - b)); return Math.asin(Math.pow(v, NCX / 2)); };
// --- where everything goes (the same layout as the other bodies) ------------------------------------
export const SPEC = {
  wheels: [[0.56, 0.48, 0.273, 0.24], [0.56, -0.48, 0.273, 0.24], [-0.74, 0.56, 0.273, 0.26], [-0.74, -0.56, 0.273, 0.26]],
  head: [1.0, 0.515, 0.45], round: true, tail: [-1.12, 0.4, 0.42],
  deck: [-0.95, 0.8], roof: [-0.15, 1.15], exhaust: [-1.1, 0.22, 0.25], length: 2.3,
  bump: [1.14, 0.22, 0.5], rbump: [-1.12, 0.24], decal: [-0.08, 0.5, 0.5, 0.14, 0.52],
  noFlares: true, noRack: true, // (no dark arch flares: the arches are cut into the body)
  d: { side: 0.51, seams: [], belt: null, handles: [], mirror: null, grille: null, plateF: null, plateR: null,
    seats: [], steer: null, cabinZ: 0.2, sill: 0.22, scoop: [0.75, 0.64, 0.3, 0.36, -0.12], fog: null },
};
// the bug-eye lamps stand out of the front of the wings
const LAMP = (() => {
  const [, hy, hz] = SPEC.head;
  let xl = -9;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; xl = Math.max(xl, endX(hy + 0.12 * Math.sin(a), hz + 0.12 * Math.cos(a), 1)); }
  return xl + 0.012;
})();
SPEC.head[0] = LAMP;
SPEC.lensGeo = (z) => {
  const g = new THREE.SphereGeometry(0.096, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  g.rotateZ(-Math.PI / 2); g.scale(0.62, 1, 1); g.translate(LAMP - 0.004, SPEC.head[1], z);
  return g;
};
export const STANCE = 1.08;
export const BUMPERS = ['stock', 'splitter', 'canards', 'lip', 'rally', 'bubble', 'chrome', 'ram'];
export const PRICE = 30, REV = 1.15, VARIANT = 'race';
export const STATS = { speed: 2, drift: 3, style: 4, cute: 1 };
// picked along with the body (it looks most like the sheet with these): five-spoke rims, slick tyres, nothing on top
export const LOOK = { rims: 'spokes', tyres: 'slick', hood: 'smooth', roof: 'bare', skirt: 'bare' };
const W = (cx, r) => `<circle cx="${cx}" cy="${62 - r}" r="${r}" fill="#2d313b"/><circle cx="${cx}" cy="${62 - r}" r="${r * 0.42}" fill="#c9ced9"/>`;
export const svg = (c) => `<path d="M7 52V40q1-9 10-11l15-2q5-15 17-18h11q10 1 16 13l4 6 10-6q4 1 3 9l-2 11v10z" fill="${c}"/><path d="M38 26q4-11 11-13h7v13zM60 13q7 1 11 13H60z" fill="#22262d"/><circle cx="11" cy="37" r="4" fill="#fff4d6"/>${W(30, 11)}${W(76, 11)}`;

// --- mesh builders ------------------------------------------------------------------------------------
const geo = (P, idx, N) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(idx);
  if (!N) g.computeVertexNormals();
  return g;
};
// a closed loft: rings of N points (phi all the way round) at each x (ascending), capped at both ends
function loft(xs, N, pt) {
  const P = [], idx = [], S = xs.length;
  for (const x of xs) for (let k = 0; k < N; k++) P.push(...pt(x, (k / N) * Math.PI * 2));
  for (let i = 0; i < S - 1; i++) for (let k = 0; k < N; k++) {
    const a = i * N + k, b = i * N + ((k + 1) % N), c = a + N, d = b + N;
    idx.push(a, c, b, b, c, d);
  }
  for (const [i, out] of [[0, -1], [S - 1, 1]]) {
    let cy = 0, cz = 0;
    for (let k = 0; k < N; k++) { cy += P[(i * N + k) * 3 + 1]; cz += P[(i * N + k) * 3 + 2]; }
    const ci = P.length / 3;
    P.push(xs[i] + out * 0.002, cy / N, cz / N);
    for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + ((k + 1) % N); out > 0 ? idx.push(ci, b, a) : idx.push(ci, a, b); }
  }
  return geo(P, idx);
}
// the cabin: an open half loft (phi 0..PI) plus a flat bottom and end caps
function halfLoft(xs, N, pt) {
  const P = [], idx = [], S = xs.length, R = N + 1;
  for (const x of xs) for (let k = 0; k <= N; k++) P.push(...pt(x, (k / N) * Math.PI));
  for (let i = 0; i < S - 1; i++) for (let k = 0; k < N; k++) {
    const a = i * R + k, b = a + 1, c = a + R, d = b + R;
    idx.push(a, c, b, b, c, d);
  }
  // bottom (own vertices: a crisp edge)
  const b0 = P.length / 3;
  for (let i = 0; i < S; i++) { const l = (i * R + N) * 3, r = i * R * 3; P.push(P[l], P[l + 1], P[l + 2], P[r], P[r + 1], P[r + 2]); }
  for (let i = 0; i < S - 1; i++) { const a = b0 + i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
  for (const [i, out] of [[0, -1], [S - 1, 1]]) {
    let cy = 0, cz = 0;
    for (let k = 0; k <= N; k++) { cy += P[(i * R + k) * 3 + 1]; cz += P[(i * R + k) * 3 + 2]; }
    const ci = P.length / 3;
    P.push(xs[i], cy / R, cz / R);
    for (let k = 0; k <= N; k++) { const a = i * R + k, b = i * R + ((k + 1) % R); out > 0 ? idx.push(ci, b, a) : idx.push(ci, a, b); }
  }
  return geo(P, idx);
}
// a panel lying on a surface pt(x, phi): x from x0 to x1, phi from lo(x) to hi(x), lifted by off
function surfN(pt, x, ph) {
  const h = 1e-3, a = pt(x + h, ph), b = pt(x - h, ph), c = pt(x, ph + h), d = pt(x, ph - h);
  const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1;
  return n.map((q) => q / l);
}
function panel(pt, x0, x1, lo, hi, off, cols = 40, rows = 8) {
  const P = [], N = [], idx = [];
  for (let i = 0; i <= cols; i++) {
    const x = x0 + ((x1 - x0) * i) / cols, a = lo(x), b = Math.max(a, hi(x));
    for (let j = 0; j <= rows; j++) {
      const ph = a + ((b - a) * j) / rows, p = pt(x, ph), n = surfN(pt, x, ph);
      P.push(p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off); N.push(...n);
    }
  }
  const R = rows + 1;
  // (wind the faces the way the surface faces)
  const flip = (x1 - x0) < 0;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = i * R + j, b = a + 1, c = a + R, d = c + 1;
    flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d);
  }
  return geo(P, idx, N);
}
// the same panel on the other side of the car
function mirrorZ(g) {
  const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, ix = m.index.array;
  for (let i = 0; i < p.count; i++) { p.setZ(i, -p.getZ(i)); n.setZ(i, -n.getZ(i)); }
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  return m;
}

// a panel on the curved nose (dir 1) or tail (dir -1): z from z0 to z1, y from lo(z) to hi(z)
function endPanel(dir, z0, z1, lo, hi, off, nz = 12, ny = 4) {
  const P = [], N = [], idx = [], h = 0.003;
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nz; j++) {
    const z = z0 + ((z1 - z0) * j) / nz, a = lo(z), b = Math.max(a, hi(z)), y = a + ((b - a) * i) / ny, x = endX(y, z, dir);
    const dxdy = (endX(y + h, z, dir) - endX(y - h, z, dir)) / (2 * h), dxdz = (endX(y, z + h, dir) - endX(y, z - h, dir)) / (2 * h);
    const n = [dir, -dir * dxdy, -dir * dxdz], l = Math.hypot(...n);
    n.forEach((v, k) => (n[k] = v / l));
    P.push(x + n[0] * off, y + n[1] * off, z + n[2] * off); N.push(...n);
  }
  const R = nz + 1;
  for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) {
    const a = i * R + j, b = a + 1, c = a + R, d = c + 1;
    dir > 0 ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
  }
  return geo(P, idx, N);
}
// a rounded slot (stadium) centred on (yc, zc): w wide, t tall
const slot = (dir, yc, zc, w, t, off) => {
  const r = t / 2, hw = w / 2, half = (z) => { const e = Math.abs(z - zc) - (hw - r); return e <= 0 ? r : Math.sqrt(Math.max(0, r * r - e * e)); };
  return endPanel(dir, zc - hw, zc + hw, (z) => yc - half(z), (z) => yc + half(z), off, 16, 4);
};
// the tail lamps: pill shapes on the tail (car.js lights them with the brake-light material)
SPEC.tailGeo = (z) => slot(-1, SPEC.tail[1], z, 0.18, 0.055, 0.006);

export function buildInternal({ spec, add, mat, bodyMat, trimMat }) {
  const M = (g, m) => new THREE.Mesh(g, m);
  const both = (g, m) => add(M(g, m), M(mirrorZ(g), m));
  bodyMat.flatShading = false; // (smooth panels: this body only)
  const glass = new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.18, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#202328', roughness: 0.7 });
  ARCHES = spec.wheels.filter(([, z]) => z > 0).map(([x, , r]) => ({ x, y: r - spec.lift, r: r + 0.03, zin: 0.3 }));
  const span = (a, b, step) => { const n = Math.ceil((b - a) / step); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  const pi = Math.PI;

  // the body shell
  const xs = [];
  for (let i = 16; i >= 1; i--) xs.push(TAIL + RR - RR * Math.sin((i / 16) * pi * 0.49));
  xs.push(...span(TAIL + RR, NOSE - RF, 0.016));
  for (let i = 1; i <= 16; i++) xs.push(NOSE - RF + RF * Math.sin((i / 16) * pi * 0.49));
  add(M(loft(xs, 104, bodyPt), bodyMat));
  // the glasshouse
  add(M(halfLoft(span(CX1, CX0, 0.014), 56, cabinPt), bodyMat));

  // dark wheel wells (so the body's underside doesn't show through the arches)
  for (const a of ARCHES) {
    const P = [], Nn = [], idx = [], path = [];
    const by = Bb(a.x) + 0.01, r = a.r - 0.006;
    path.push([a.x + r, by, -1, 0]);
    for (let k = 0; k <= 24; k++) { const t = (k / 24) * pi; path.push([a.x + Math.cos(t) * r, a.y + Math.sin(t) * r, -Math.cos(t), -Math.sin(t)]); }
    path.push([a.x - r, by, 1, 0]);
    for (const [x, y, nx, ny] of path) {
      const zo = Math.max(a.zin + 0.01, sideZ(x, Math.max(y, a.y)) - 0.012);
      P.push(x, y, a.zin - 0.01, x, y, zo); Nn.push(nx, ny, 0, nx, ny, 0);
    }
    for (let i = 0; i < path.length - 1; i++) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
    both(geo(P, idx, Nn), trimMat);
  }

  // glass: a big windscreen, door windows, rounded quarter windows, a rear window
  const BELT = 0.79, TOPW = 0.17 * pi;
  const sideLo = (x) => phiAtY(x, BELT);
  const quarterHi = (x) => Math.min(TOPW, sideLo(x) + (TOPW - sideLo(x)) * Math.sqrt(clamp01((x + 0.665) / 0.17)));
  both(panel(cabinPt, 0.33, -0.31, sideLo, () => TOPW, 0.005, 60, 10), glass);
  both(panel(cabinPt, -0.38, -0.665, sideLo, quarterHi, 0.005, 40, 10), glass);
  add(M(panel(cabinPt, 0.385, 0.11, () => 0.35 * pi, () => 0.65 * pi, 0.005, 30, 24), glass));
  const rwLo = (x) => (0.35 + 0.03 * clamp01((-0.42 - x) / 0.26)) * pi;
  add(M(panel(cabinPt, -0.415, -0.69, rwLo, (x) => pi - rwLo(x), 0.005, 24, 24), glass));

  // panel lines round the doors
  const yPhi = (x, y) => { let a = -pi / 2, b = 0.3 * pi; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; bodyPt(x, m, false)[1] < y ? (a = m) : (b = m); } return (a + b) / 2; };
  const bodyNA = (x, ph) => bodyPt(x, ph, false);
  for (const sx of [0.2, -0.37]) both(panel(bodyNA, sx, sx - 0.008, () => yPhi(sx, 0.235), () => yPhi(sx, 0.735), 0.002, 1, 14), trimMat);
  both(panel(bodyNA, 0.2, -0.37, (x) => yPhi(x, 0.232), (x) => yPhi(x, 0.24), 0.002, 16, 1), trimMat);

  // the lamps' housings: short bowls from the wing out to the lamp
  const [hx, hy, hz] = spec.head;
  const bowl = new THREE.LatheGeometry([[0.104, 0.004], [0.112, -0.02], [0.118, -0.06], [0.122, -0.12], [0.124, -0.22]].map(([r, h]) => new THREE.Vector2(r, h)), 36);
  bowl.rotateZ(-pi / 2);
  const rim = new THREE.TorusGeometry(0.1, 0.009, 8, 36);
  rim.rotateY(pi / 2);
  for (const s of [1, -1]) {
    const b = M(bowl, bodyMat); b.position.set(hx, hy, s * hz); add(b);
    const r = M(rim, dark); r.position.set(hx + 0.002, hy, s * hz); add(r);
  }
  // dark intakes in the nose and vents under the tail
  add(M(slot(1, 0.235, 0, 0.5, 0.07, 0.004), dark));
  for (const s of [1, -1]) {
    add(M(slot(1, 0.235, s * 0.42, 0.19, 0.07, 0.004), dark));
    add(M(slot(-1, 0.25, s * 0.4, 0.19, 0.055, 0.004), dark));
  }
  void mat;
}
