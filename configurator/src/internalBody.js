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
const NOSE = 1.31, TAIL = -1.31, RF = 0.13, RR = 0.22, TIPF = 0.34, NBX = 3.2;
const Wb = curve([[1.31, 0.42], [1.2, 0.465], [1.0, 0.49], [0.76, 0.5], [0.5, 0.49], [0.2, 0.476], [-0.05, 0.48], [-0.25, 0.51], [-0.45, 0.55], [-0.68, 0.57], [-0.9, 0.565], [-1.08, 0.535], [-1.2, 0.49], [-1.31, 0.44]]); // half width
const Mb = curve([[1.31, 0.34], [1.0, 0.38], [0.5, 0.4], [-0.4, 0.41], [-0.8, 0.42], [-1.31, 0.4]]); // height of the widest line
const Bb = curve([[1.31, 0.24], [1.15, 0.2], [0.95, 0.17], [-0.9, 0.17], [-1.15, 0.2], [-1.31, 0.25]]); // the bottom
const Fb = curve([[1.31, 0.42], [1.25, 0.53], [1.17, 0.615], [1.08, 0.65], [0.9, 0.665], [0.7, 0.66], [0.5, 0.62], [0.3, 0.582], [0.0, 0.572], [-0.2, 0.578], [-0.42, 0.62], [-0.65, 0.67], [-0.85, 0.668], [-1.0, 0.64], [-1.12, 0.6], [-1.22, 0.57], [-1.31, 0.53]]); // wing tops
const Db = curve([[1.31, 0.38], [1.24, 0.44], [1.12, 0.5], [0.9, 0.545], [0.65, 0.57], [0.45, 0.585], [0.3, 0.592]]); // the bonnet, between the wings
const Lb = curve([[-0.8, 0.73], [-0.9, 0.69], [-1.0, 0.648], [-1.1, 0.608], [-1.17, 0.598], [-1.25, 0.618], [-1.31, 0.645]]); // the engine lid, between the hips, kicking up into the ducktail
const topY = (x, au) => {
  const F = Fb(x);
  return F - (F - Db(x)) * sm(0.36, 0.52, x) * (1 - sm(0.3, 0.74, au)) + Math.max(0, Lb(x) - F) * sm(-0.86, -0.98, x) * (1 - sm(0.45, 0.95, au));
};
// rounded nose and tail: quarter ellipses, with their own lengths for the top, the bottom and the plan
const q = (d, r) => (d >= r ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / r) ** 2)));
function ends(x) {
  if (x > NOSE - RF) { const e = q(NOSE - x, RF); return { eu: e, el: e, ez: e, piv: TIPF }; }
  if (x < TAIL + RR) { const d = x - TAIL; return { eu: q(d, 0.045), el: q(d, RR), ez: q(d, 0.15), piv: Mb(x) }; }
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
  while (Math.abs(x) > 0.6 && !inside(x)) x -= dir * 0.004;
  return x;
}

// --- the cabin: a second, rounder loft on top (windscreen, roof, fastback into the engine lid) --------
const CX0 = 0.52, CX1 = -1.02, NCX = 2.6;
const Rc = curve([[0.52, 0.55], [0.46, 0.585], [0.3, 0.665], [0.15, 0.748], [0.05, 0.805], [-0.1, 0.852], [-0.22, 0.865], [-0.4, 0.85], [-0.6, 0.79], [-0.8, 0.71], [-0.95, 0.648], [-1.02, 0.625]]);
const Wc = curve([[0.52, 0.4], [0.4, 0.43], [0.1, 0.44], [-0.3, 0.44], [-0.6, 0.43], [-0.9, 0.41], [-1.02, 0.4]]);
const cabinBase = (x) => Math.min(bodyTopAt(x, Wc(x)) - 0.035, Rc(x) - 0.012);
function cabinPt(x, phi) {
  const c = Math.cos(phi), u = SE(c, 2 / NCX), v = Math.pow(Math.max(0, Math.sin(phi)), 2 / NCX);
  const b = cabinBase(x), R = Rc(x);
  return [x, b + (R - b) * v, Wc(x) * u];
}
const phiAtY = (x, y) => { const b = cabinBase(x), v = clamp01((y - b) / (Rc(x) - b)); return Math.asin(Math.pow(v, NCX / 2)); };
// --- where everything goes (the same layout as the other bodies) ------------------------------------
export const SPEC = {
  wheels: [[0.76, 0.365, 0.26, 0.22], [0.76, -0.365, 0.26, 0.22], [-0.68, 0.4, 0.28, 0.24], [-0.68, -0.4, 0.28, 0.24]],
  head: [1.2, 0.49, 0.345], round: true, lensSeg: 28, tail: [-1.28, 0.44, 0.29],
  deck: [-1.1, 0.62], roof: [-0.2, 0.866], exhaust: [-1.29, 0.22, 0.22], length: 2.6,
  bump: [1.3, 0.24, 0.46], rbump: [-1.32, 0.26], decal: [0.1, 0.4, 0.56, 0.13, 0.484],
  noFlares: true, noRack: true, // (no dark arch flares: the arches are cut into the body like the real thing)
  d: { side: 0.47, seams: [], belt: null, handles: [], mirror: null, grille: null, plateF: null, plateR: null,
    seats: [], steer: null, cabinZ: 0.19, sill: 0.2, scoop: [0.85, 0.55, 0.3, 0.36, -0.14], fog: null },
};
// the lamps sit where the wing tops come down to the nose; plates and tail lamps on the curved ends
const LAMP = (() => {
  const [, hy, hz] = SPEC.head;
  let xl = -9;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; xl = Math.max(xl, endX(hy + 0.1 * Math.sin(a), hz + 0.1 * Math.cos(a), 1)); }
  return xl + 0.006;
})();
SPEC.head[0] = LAMP - 0.015;
const outmost = (dir, ys, zs) => { let b = -9; for (const y of ys) for (const z of zs) b = Math.max(b, dir * endX(y, z, dir)); return dir * b; };
SPEC.tail[0] = endX(SPEC.tail[1], SPEC.tail[2], -1);
SPEC.d.plateF = [outmost(1, [0.21, 0.25, 0.29], [-0.13, 0, 0.13]) + 0.004, 0.25];
SPEC.d.plateR = [outmost(-1, [0.3, 0.34, 0.38], [-0.13, 0, 0.13]) - 0.004, 0.34];
export const STANCE = 1.08;
export const BUMPERS = ['stock', 'splitter', 'canards', 'lip', 'rally', 'bubble', 'chrome', 'ram'];
export const PRICE = 30, REV = 1.15, VARIANT = 'race';
export const STATS = { speed: 2, drift: 3, style: 4, cute: -1 };
// picked along with the body (it looks most like itself with these): five-spoke rims, a smooth bonnet, nothing on the roof
export const LOOK = { rims: 'spokes', hood: 'smooth', roof: 'bare', skirt: 'bare' };
const W = (cx, r) => `<circle cx="${cx}" cy="${62 - r}" r="${r}" fill="#2d313b"/><circle cx="${cx}" cy="${62 - r}" r="${r * 0.42}" fill="#c9ced9"/>`;
export const svg = (c) => `<path d="M5 52h90l1-5-2-6-8-4-9 1-7 1-4-1-11-13-10-1-8 2-11 8-10 4-4 1-1 4 1 4z" fill="${c}"/><path d="M47 26l11 12H45V26zM42 26h-5l-7 7 1 5h11z" fill="#34475a"/><circle cx="93" cy="42" r="2.8" fill="#fff4d6"/><path d="M3 40l8 1" stroke="${c}" stroke-width="2.5"/>${W(24, 9)}${W(78, 8.5)}`;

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

// a panel on the curved nose (dir 1) or tail (dir -1), over a (y, z) window
function endPanel(dir, y0, y1, z0, z1, off, ny = 4, nz = 10) {
  const P = [], N = [], idx = [], h = 0.004;
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nz; j++) {
    const y = y0 + ((y1 - y0) * i) / ny, z = z0 + ((z1 - z0) * j) / nz, x = endX(y, z, dir);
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
// the tail lamps: curved to the tail (car.js lights them with the brake-light material)
SPEC.tailGeo = (z) => endPanel(-1, 0.415, 0.47, z - 0.065, z + 0.065, 0.006, 4, 10);

export function buildInternal({ spec, add, box, mat, bodyMat, trimMat, glassMat, chromeMat }) {
  const M = (g, m) => new THREE.Mesh(g, m);
  const both = (g, m) => add(M(g, m), M(mirrorZ(g), m));
  bodyMat.flatShading = false; // (smooth panels: this body only)
  const glass = new THREE.MeshStandardMaterial({ color: '#1e2833', roughness: 0.12, metalness: 0.35 });
  ARCHES = spec.wheels.filter(([, z]) => z > 0).map(([x, , r]) => ({ x, y: r - spec.lift, r: r + 0.045, zin: 0.215 }));

  // the body shell
  const xs = [], K = 12;
  for (let i = 16; i >= 1; i--) xs.push(TAIL + RR - RR * Math.sin((i / 16) * Math.PI * 0.49));
  const n = Math.ceil((NOSE - RF - TAIL - RR) / 0.016);
  for (let i = 0; i <= n; i++) xs.push(TAIL + RR + ((NOSE - RF - TAIL - RR) * i) / n);
  for (let i = 1; i <= K; i++) xs.push(NOSE - RF + RF * Math.sin((i / K) * Math.PI * 0.49));
  add(M(loft(xs, 104, bodyPt), bodyMat));

  // the cabin, windscreen to the engine lid
  const span = (a, b, step) => { const n = Math.ceil((b - a) / step); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
  add(M(halfLoft(span(CX1, CX0, 0.016), 56, cabinPt), bodyMat));

  // dark wheel wells (so the body's underside doesn't show through the arches)
  for (const a of ARCHES) {
    const P = [], Nn = [], idx = [], path = [];
    const by = Bb(a.x) + 0.01, r = a.r - 0.006;
    path.push([a.x + r, by, -1, 0]);
    for (let k = 0; k <= 24; k++) { const t = (k / 24) * Math.PI; path.push([a.x + Math.cos(t) * r, a.y + Math.sin(t) * r, -Math.cos(t), -Math.sin(t)]); }
    path.push([a.x - r, by, 1, 0]);
    for (const [x, y, nx, ny] of path) {
      const zo = Math.max(a.zin + 0.01, sideZ(x, Math.max(y, a.y)) - 0.012);
      P.push(x, y, a.zin - 0.01, x, y, zo); Nn.push(nx, ny, 0, nx, ny, 0);
    }
    for (let i = 0; i < path.length - 1; i++) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
    const g = geo(P, idx, Nn);
    both(g, trimMat);
  }

  // glass: windscreen, door windows, pointed quarter windows, rear window; chrome and rubber round them
  const BELT = 0.585, TOPW = 0.3 * Math.PI;
  const sideLo = (x) => phiAtY(x, BELT);
  const doorHi = () => TOPW;
  const quarterHi = (x) => Math.min(TOPW, sideLo(x) + (TOPW - sideLo(x)) * clamp01((x + 0.75) / 0.36));
  const pi = Math.PI;
  for (const [x0, x1, hi] of [[0.47, -0.152, doorHi], [-0.208, -0.75, quarterHi]]) {
    both(panel(cabinPt, x0 + 0.01, x1 - 0.012, (x) => phiAtY(x, BELT - 0.014), (x) => hi(x) + 0.03, 0.0025, 60, 6), chromeMat);
    both(panel(cabinPt, x0, x1, sideLo, hi, 0.005, 60, 8), glass);
  }
  add(M(panel(cabinPt, 0.47, 0.075, () => 0.323 * pi, () => 0.677 * pi, 0.0025, 30, 24), trimMat));
  add(M(panel(cabinPt, 0.47, 0.088, () => 0.338 * pi, () => 0.662 * pi, 0.005, 30, 24), glass));
  const rwLo = (x) => (0.345 + 0.045 * clamp01((-0.36 - x) / 0.44)) * pi;
  add(M(panel(cabinPt, -0.345, -0.815, (x) => rwLo(x) - 0.015 * pi, (x) => pi - rwLo(x) + 0.015 * pi, 0.0025, 30, 24), trimMat));
  add(M(panel(cabinPt, -0.36, -0.8, rwLo, (x) => pi - rwLo(x), 0.005, 30, 24), glass));
  // the engine lid grille: dark, with bright slats running fore and aft
  const bodyNA0 = (x, ph) => bodyPt(x, ph, false);
  add(M(panel(bodyNA0, -0.99, -1.15, () => 0.425 * pi, () => 0.575 * pi, 0.003, 12, 16), trimMat));
  for (let i = 0; i < 9; i++) { const p = (0.432 + i * 0.0168) * pi; add(M(panel(bodyNA0, -1.0, -1.14, () => p - 0.004, () => p + 0.004, 0.006, 8, 1), chromeMat)); }

  // panel lines: the doors and the front lid
  const yPhi = (x, y) => { let a = -pi / 2, b = 0.3 * pi; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; bodyPt(x, m, false)[1] < y ? (a = m) : (b = m); } return (a + b) / 2; };
  const bodyNA = (x, ph) => bodyPt(x, ph, false);
  for (const sx of [0.39, -0.235]) both(panel(bodyNA, sx, sx - 0.008, () => yPhi(sx, 0.215), () => yPhi(sx, 0.565), 0.002, 1, 12), trimMat);
  both(panel(bodyNA, 0.39, -0.235, (x) => yPhi(x, 0.215), (x) => yPhi(x, 0.223), 0.002, 16, 1), trimMat);
  const lidPhi = Math.acos(Math.pow(0.6, NBX / 2));
  both(panel(bodyNA, 0.5, 1.15, () => lidPhi - 0.008, () => lidPhi + 0.008, 0.002, 24, 1), trimMat);
  add(M(panel(bodyNA, 1.15, 1.142, () => lidPhi, () => pi - lidPhi, 0.002, 1, 16), trimMat));

  // the round lamps stand in bowls at the front of the wings
  const [hx, hy, hz] = spec.head, lip = hx + 0.015;
  const bowl = new THREE.LatheGeometry([[0.093, 0], [0.097, -0.03], [0.101, -0.07], [0.106, -0.12], [0.11, -0.2], [0.11, -0.26]].map(([r, h]) => new THREE.Vector2(r, h)), 32);
  bowl.rotateZ(-Math.PI / 2);
  for (const s of [1, -1]) {
    const b = M(bowl, bodyMat); b.position.set(lip, hy, s * hz); add(b);
    const ring = M(new THREE.TorusGeometry(0.084, 0.012, 8, 32), chromeMat);
    ring.rotation.y = Math.PI / 2; ring.position.set(lip + 0.012, hy, s * hz); add(ring);
  }
  // slim bumpers with rubber strips, following the curve of the nose and tail
  for (const [dir, y] of [[1, 0.3], [-1, 0.275]]) {
    const pts = [];
    for (let k = 0; k <= 20; k++) { const z = -0.43 + (0.86 * k) / 20; pts.push(new THREE.Vector3(endX(y, z, dir) + dir * 0.012, y, z)); }
    add(M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.02, 8), trimMat));
    for (const s of [1, -1]) { const e = M(new THREE.SphereGeometry(0.02, 8, 6), trimMat); e.position.copy(pts[s > 0 ? 20 : 0]); add(e); }
  }
  // horn grilles beside the front plate, a bonnet handle, a light band across the back, door handles
  for (const s of [1, -1]) {
    const z = s * 0.25, g = M(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 20), trimMat);
    g.scale.set(1, 1, 0.55); g.rotation.z = Math.PI / 2; g.rotation.y = -s * 0.35; g.position.set(endX(0.23, z, 1) - 0.002, 0.23, z); add(g);
  }
  add(box(0.05, 0.012, 0.1, chromeMat, 1.1, bodyTopAt(1.1, 0) + 0.004, 0));
  const [tx, ty, tz] = spec.tail;
  add(M(endPanel(-1, ty - 0.017, ty + 0.017, -tz + 0.075, tz - 0.075, 0.004, 2, 12), mat('#8a1e1e', { emissive: '#e8423b', emissiveIntensity: 0.25 })));
  for (const s of [1, -1]) {
    const hx2 = -0.13, z = sideZ(hx2, 0.52);
    add(box(0.09, 0.022, 0.02, chromeMat, hx2, 0.52, s * (z + 0.008)));
  }
  void tx;
  // amber indicators in the nose, under the lamps
  const amber = mat('#ffb340', { emissive: '#ffa024', emissiveIntensity: 0.8, roughness: 0.3 });
  for (const s of [1, -1]) {
    const z = s * 0.35, y = 0.35, ind = M(new THREE.SphereGeometry(0.04, 16, 10), amber);
    ind.scale.set(0.35, 0.55, 1.1); ind.position.set(endX(y, z, 1) - 0.002, y, z); add(ind);
  }
  // round mirrors on the doors
  for (const s of [1, -1]) {
    const mx = 0.36, my = 0.6, z = Wc(mx) - 0.01;
    const st = M(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 8), chromeMat); st.rotation.x = Math.PI / 2; st.position.set(mx, my + 0.02, s * (z + 0.02)); add(st);
    const h = M(new THREE.SphereGeometry(0.045, 20, 12), bodyMat); h.scale.set(1.25, 0.85, 0.75); h.position.set(mx - 0.01, my + 0.045, s * (z + 0.065)); add(h);
    const gl = M(new THREE.CircleGeometry(0.036, 20), glass); gl.rotation.y = -Math.PI / 2; gl.position.set(mx - 0.068, my + 0.045, s * (z + 0.065)); add(gl);
  }
}
