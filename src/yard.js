import * as THREE from 'three';
import { P } from './palette.js';
import { heightAt } from './terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat, glow, shadowy, rng } from './props.js';

// The backyard: the finale of the test drive, behind the board's back edge. Two wooden plank
// roads leave the board (one from the raceway's exit lane, one from the bottom of the Lantern
// Ridge drift road), curve round behind it and meet at an open garden door in a picket fence.
// Past the door the road crosses a little stone patio and runs down a plank ramp into a big
// sandbox: soft dunes that take tyre tracks, a bucket sand castle, a toy shovel to jump, a
// half-buried toy excavator, a watering-can puddle, a photo spot with the "Buy this car" button,
// and a gymkhana drift park built from toys. The sky here is a big warm sunset (main.js).
//
// It's at the bedroom floor's level (the board stands on the lawn), toy scale like the desk.

export const LAWN = -3;
export const PATIO = { x0: 22, x1: 34, z0: -61, z1: -54.6, y: -1.6 };
export const BOX = { x0: -2, x1: 58, z0: -110, z1: -66, wall: 1.2, top: -2.3 }; // the sand inside the frame
const SAND = -2.75;
export const GATE = { x: 28, z: -53.2 };
export const PHOTO = { x: 43, z: -80, r: 2.3, yaw: 2.35 }; // the car parks here, nose to the north-west and the sunset
export const PUDDLE = { x: 52, z: -74.5, r: 3.1 };
export const BUCKET = { x: 20.5, z: -90, r: 1.15 }; // donut round this
export const GAP = { x: 5, z: -102, half: 1.4 }; // between two castles, slide through sideways
export const TOP = { x: 9, z: -90, r: 3.2 }; // the spinning top's orbit
// the jumps: a big toy shovel in the main sandbox, a little one in the drift park (into a 180)
const jump = (ax, az, yaw, L, h, hw, land, boost) => ({ ax, az, ux: Math.cos(yaw), uz: -Math.sin(yaw), yaw, L, h, hw, land, boost });
export const JUMPS = [jump(40, -100, -Math.PI / 2, 4, 1.15, 1.3, 9, 11.5), jump(10.5, -102, 0, 3.4, 0.75, 1.2, 6, 9.5)];
export const SPIN180 = { x0: 15, x1: 27, z0: -108, z1: -99 }; // where the drift park's shovel lands

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const inBox = (x, z, m = 0) => x > BOX.x0 + m && x < BOX.x1 - m && z > BOX.z0 + m && z < BOX.z1 - m;
const onPatio = (x, z, m = 0) => x > PATIO.x0 + m && x < PATIO.x1 - m && z > PATIO.z0 + m && z < PATIO.z1 - m;
const jl = (j, x, z) => ({ u: (x - j.ax) * j.ux + (z - j.az) * j.uz, v: -(x - j.ax) * j.uz + (z - j.az) * j.ux });

// --- The sand ----------------------------------------------------------------------
function sandRaw(x, z) {
  // rolling dunes, flatter in the drift park (the west half) so it's good for sliding
  const park = smooth(30, 26, x);
  let h = (0.3 * Math.sin(x * 0.33 + 0.7) * Math.cos(z * 0.29) + 0.16 * Math.sin(x * 0.7 - z * 0.52 + 1.1)) * (1 - 0.7 * park);
  for (const [dx, dz, dh, dr] of [[47, -98, 0.7, 4], [32, -104, 0.55, 3.5], [55.5, -84, 0.5, 3], [33, -73, 0.35, 3], [1, -70, 0.45, 3], [26, -108, 0.4, 3]]) h += dh * Math.exp(-((x - dx) ** 2 + (z - dz) ** 2) / (dr * dr));
  // sand piles up a little against the frame
  const edge = Math.min(x - BOX.x0, BOX.x1 - x, z - BOX.z0, BOX.z1 - z);
  h += 0.35 * smooth(2.2, 0, edge);
  // flat spots: the photo spot, round the ramp's foot, the jumps' run-ups and landings
  const flat = (cx, cz, r) => smooth(r + 2, r, Math.hypot(x - cx, z - cz));
  let f = Math.max(flat(PHOTO.x, PHOTO.z, 3), flat(28, -72, 3.5), flat(BUCKET.x, BUCKET.z, 4.5), flat(GAP.x, GAP.z, 3.2), flat(PUDDLE.x, PUDDLE.z, PUDDLE.r + 1.6));
  for (const j of JUMPS) {
    const { u, v } = jl(j, x, z);
    f = Math.max(f, smooth(j.hw + 2.5, j.hw + 0.8, Math.abs(v)) * smooth(-7, -5, u) * smooth(j.L + j.land + 3, j.L + j.land + 1, u));
  }
  h *= 1 - f;
  // the watering can's puddle sits in a hollow
  const dp = Math.hypot(x - PUDDLE.x, z - PUDDLE.z);
  h -= 0.6 * smooth(PUDDLE.r + 1.6, PUDDLE.r - 0.6, dp);
  return SAND + h;
}
function sandAt(x, z) {
  let h = sandRaw(x, z);
  for (const j of JUMPS) {
    const { u, v } = jl(j, x, z);
    if (u >= 0 && u <= j.L && Math.abs(v) <= j.hw) h = Math.max(h, sandRaw(j.ax, j.az) + (j.h * u) / j.L);
  }
  return h;
}

// --- The roads: two plank roads off the board, and the ramp down into the sandbox ------------
function pathOf(points, width, yOf) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const n = Math.round(curve.getLength() / 0.1);
  const pts = curve.getSpacedPoints(n).map((p) => ({ x: p.x, z: p.z }));
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz);
    p.tx = tx / l; p.tz = tz / l; p.nx = -p.tz; p.nz = p.tx;
    p.f = i / n;
  });
  pts.forEach((p) => (p.y = yOf(p.f, p)));
  pts.hw = width / 2;
  return pts;
}
const dropTo = (y0) => (f) => y0 + (PATIO.y - y0) * smooth(0.04, 0.82, f);
const yW = heightAt(-4.3, -36), yE = heightAt(59.8, -36);
// each starts a little way onto the board, on top of the road it carries on from
export const plankW = pathOf([[-4.3, -34.6], [-4.3, -38.6], [-1.6, -43.4], [5, -46.8], [13.5, -48.6], [21, -49.4], [25.6, -50.3], [27.7, -52.2], [28, -56]], 3.4, dropTo(yW));
export const plankE = pathOf([[59.8, -34.6], [59.8, -38.6], [57.1, -43.4], [50.6, -46.8], [42.5, -48.6], [35, -49.4], [30.4, -50.3], [28.3, -52.2], [28, -56]], 3.4, dropTo(yE));
const RAMP_Z0 = -60.6, RAMP_Z1 = -73.5;
export const ramp = pathOf([[28, -59.5], [28, -66], [28, RAMP_Z1]], 3.6, (f, p) => {
  const t = clamp01((RAMP_Z0 - p.z) / (RAMP_Z0 - RAMP_Z1));
  return PATIO.y + (sandRaw(28, RAMP_Z1) - PATIO.y) * t;
});
const roads = [plankW, plankE, ramp];
const CELL = 2, grid = new Map();
const key = (gx, gz) => gx * 100003 + gz;
roads.forEach((r) => r.forEach((p, i) => {
  const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push([r, i]);
}));
function roadNear(x, z) {
  const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
  let best = Infinity, br = null, bp = null;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    const list = grid.get(key(gx + a, gz + b));
    if (list) for (const [r, i] of list) {
      const p = r[i], d = Math.hypot(p.x - x, p.z - z) - r.hw;
      if (d < best) { best = d; br = r; bp = p; }
    }
  }
  return br ? { d: best, road: br, p: bp } : null; // d: how far past the road's edge (negative: on it)
}

// --- Things in the sandbox you bump into --------------------------------------------
const solids = []; // [x, z, r]
export const CASTLES = [{ x: 51.5, z: -90.5, r: 2.4, h: 2.5, flag: '#e45a4c' }, { x: GAP.x, z: GAP.z + GAP.half + 1.6, r: 1.6, h: 1.7, flag: '#3fb5a6' }, { x: GAP.x, z: GAP.z - GAP.half - 1.6, r: 1.6, h: 1.7, flag: '#ffd35a' }];
CASTLES.forEach((c) => solids.push([c.x, c.z, c.r]));
export const TYRES = [[23, -76.5], [18, -73.8], [13, -76.5], [8, -73.8], [3, -76.5]];
TYRES.forEach(([x, z]) => solids.push([x, z, 0.95]));
export const CONES = [[3.5, -82.5], [8.5, -82.5], [13.5, -82.5], [18.5, -82.5], [23.5, -82.5], [27.5, -102], [26.2, -99.4], [26.2, -104.6]];
solids.push([BUCKET.x, BUCKET.z, BUCKET.r]);
const EXC = { x: 51, z: -103, yaw: 2.6 };
solids.push([EXC.x, EXC.z, 2.0], [EXC.x - 1.6, EXC.z + 1.8, 1.0]);
const CAN = { x: 56.2, z: -70.4 }; // (its solid reaches the frame, so there's no pocket behind it)
solids.push([CAN.x, CAN.z, 1.3]);
// the shovels' handles lie on the sand off to one side of the blade, clear of the run-up
// (in the shovel's own frame: u along the run-up, v across it)
const HANDLE = { u0: 0.2, du: -0.34, dv: -0.94, len: 4.8 };
const handleAt = (j, k) => {
  const u = HANDLE.u0 + HANDLE.du * k, v = -(j.hw + 0.5) + HANDLE.dv * k;
  return [j.ax + u * j.ux + v * -j.uz, j.az + u * j.uz + v * j.ux];
};
for (const j of JUMPS) for (let k = 0; k <= HANDLE.len; k += 0.8) solids.push([...handleAt(j, k), 0.35]);

// --- Meshes ------------------------------------------------------------------------
const flat = (color, extra = {}) => mat(color, extra);
function painted(geo, colorFor) {
  geo = geo.toNonIndexed();
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    colorFor((pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3, c, i / 3);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}
// Fewer draw calls: meshes are flattened into one geometry with the colours baked into the
// vertices, so a whole toy (or the whole static backyard) is drawn in one go.
const tmpC = new THREE.Color();
function bakeColors(o, rel) {
  let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k);
  g.applyMatrix4(rel);
  const n = g.attributes.position.count, col = new Float32Array(n * 3), src = g.attributes.color;
  tmpC.copy(o.material.color);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpC.r * (src ? src.getX(i) : 1); col[i * 3 + 1] = tmpC.g * (src ? src.getY(i) : 1); col[i * 3 + 2] = tmpC.b * (src ? src.getZ(i) : 1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function fuse(root, name, extra = {}) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), parts = [];
  root.traverse((o) => { if (o.isMesh) parts.push(bakeColors(o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); });
  const m = new THREE.Mesh(mergeGeometries(parts), mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, ...extra }));
  m.name = name;
  m.castShadow = true;
  return m;
}
// the backyard's static meshes, merged by how they're drawn (shadows, sides, roughness)
function fuseStatic(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), sets = new Map(), done = [];
  group.traverse((o) => {
    if (!o.isMesh || o.name || Array.isArray(o.material)) return;
    const m = o.material;
    if (m.transparent || m.map || !m.isMeshStandardMaterial || (m.emissive && m.emissive.getHex() !== 0) || m.polygonOffset) return;
    const key = [o.castShadow, o.receiveShadow, m.side, m.roughness].join('|');
    if (!sets.has(key)) sets.set(key, { cast: o.castShadow, receive: o.receiveShadow, side: m.side, rough: m.roughness, parts: [] });
    sets.get(key).parts.push(bakeColors(o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    done.push(o);
  });
  done.forEach((o) => o.parent.remove(o));
  for (const set of sets.values()) {
    const m = new THREE.Mesh(mergeGeometries(set.parts), mat(0xffffff, { vertexColors: true, side: set.side, roughness: set.rough }));
    m.castShadow = set.cast;
    m.receiveShadow = set.receive;
    m.name = 'yard-static';
    group.add(m);
  }
}
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const LAWN_X0 = -36, LAWN_X1 = 100, LAWN_Z0 = -150, LAWN_Z1 = -36.4;
// the lawn round the sandbox (with a hole where the sandbox is, so the dunes and the puddle can dip
// below it), and the soil showing round its edges, like the board's tiles
function lawn() {
  const out = new THREE.Group();
  const c0 = new THREE.Color(P.lawn), c1 = new THREE.Color(P.lawnDark);
  const hx0 = BOX.x0 - BOX.wall, hx1 = BOX.x1 + BOX.wall, hz0 = BOX.z0 - BOX.wall, hz1 = BOX.z1 + BOX.wall;
  const rect = (x0, x1, z0, z1) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.max(1, Math.round((x1 - x0) / 4)), Math.max(1, Math.round((z1 - z0) / 4)));
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, LAWN - 0.02, (z0 + z1) / 2);
    const m = new THREE.Mesh(painted(g, (x, y, z, c, f) => c.copy(c0).lerp(c1, hash(f + x * 0.37) * 0.6)), flat(0xffffff, { vertexColors: true }));
    m.receiveShadow = true;
    out.add(m);
  };
  rect(LAWN_X0, LAWN_X1, hz1, LAWN_Z1); // in front of the sandbox (the garden by the board)
  rect(LAWN_X0, LAWN_X1, LAWN_Z0, hz0); // behind it
  rect(LAWN_X0, hx0, hz0, hz1); rect(hx1, LAWN_X1, hz0, hz1); // either side
  const soil = flat(P.soilSide), T = 1.4;
  const side = (x, z, sx, sz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, T, sz), soil); b.position.set(x, LAWN - 0.03 - T / 2, z); out.add(b); };
  const W = LAWN_X1 - LAWN_X0, D = LAWN_Z1 - LAWN_Z0;
  side((LAWN_X0 + LAWN_X1) / 2, LAWN_Z0 + 0.2, W, 0.4); side((LAWN_X0 + LAWN_X1) / 2, LAWN_Z1 - 0.2, W, 0.4);
  side(LAWN_X0 + 0.2, (LAWN_Z0 + LAWN_Z1) / 2, 0.4, D); side(LAWN_X1 - 0.2, (LAWN_Z0 + LAWN_Z1) / 2, 0.4, D);
  return out;
}

function sandMesh() {
  const W = BOX.x1 - BOX.x0, D = BOX.z1 - BOX.z0;
  let g = new THREE.PlaneGeometry(W, D, Math.round(W * 2), Math.round(D * 2));
  g.rotateX(-Math.PI / 2);
  g.translate((BOX.x0 + BOX.x1) / 2, 0, (BOX.z0 + BOX.z1) / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, sandRaw(pos.getX(i), pos.getZ(i)));
  const lo = new THREE.Color(P.sandLow), hi = new THREE.Color(P.sand), wet = new THREE.Color(P.sandWet);
  g = painted(g, (x, y, z, c, f) => {
    const dp = Math.hypot(x - PUDDLE.x, z - PUDDLE.z);
    if (dp < PUDDLE.r + 0.9) return c.copy(wet);
    c.copy(lo).lerp(hi, clamp01((y - SAND + 0.25) / 0.7));
    // the donut ring round the bucket and the photo spot's frame are raked darker
    const db = Math.hypot(x - BUCKET.x, z - BUCKET.z);
    if (Math.abs(db - 3.2) < 0.22) c.lerp(lo, 0.7);
    const px = Math.abs(x - PHOTO.x), pz = Math.abs(z - PHOTO.z);
    if (Math.max(px, pz) < 2.6 && Math.max(px, pz) > 2.3) c.lerp(new THREE.Color('#fff6e6'), 0.8);
    return c.offsetHSL(0, 0, (hash(f) - 0.5) * 0.025);
  });
  const m = new THREE.Mesh(g, flat(0xffffff, { vertexColors: true, roughness: 1 }));
  m.receiveShadow = true;
  return m;
}

// a box from its corners, with vertex colours, merged into one geometry per material later
function frame() {
  const g = new THREE.Group();
  const wood = flat(P.boxWood), wood2 = flat(P.boxWood2);
  const h = BOX.top - LAWN, t = BOX.wall;
  const add = (x, z, sx, sz, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), m); b.position.set(x, LAWN + h / 2, z); g.add(b); };
  const W = BOX.x1 - BOX.x0 + 2 * t, cx = (BOX.x0 + BOX.x1) / 2, cz = (BOX.z0 + BOX.z1) / 2;
  add(cx, BOX.z1 + t / 2, W, t, wood); add(cx, BOX.z0 - t / 2, W, t, wood);
  add(BOX.x0 - t / 2, cz, t, BOX.z1 - BOX.z0, wood2); add(BOX.x1 + t / 2, cz, t, BOX.z1 - BOX.z0, wood2);
  // corner seats, like a real sandbox
  [[BOX.x0, BOX.z0, 1, 1], [BOX.x1, BOX.z0, -1, 1], [BOX.x0, BOX.z1, 1, -1], [BOX.x1, BOX.z1, -1, -1]].forEach(([x, z, sx, sz]) => {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3.4, 0), new THREE.Vector2(0, 3.4)]);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, wood2);
    m.scale.set(sx, 1, -sz);
    m.position.set(x - sx * 0.6, BOX.top + 0.22, z + sz * 0.6);
    g.add(m);
  });
  return shadowy(g);
}

// plank roads: a deck of boards across the road, a fascia, posts down to the lawn and low rails
const onOther = (r, x, z) => { const n = roadNear(x, z); return n && n.road !== r && n.d < -0.05; };
function planks(r, { rails = true, legs = true, top = false } = {}) {
  const pos = [], col = [];
  const c = new THREE.Color(), cs = [new THREE.Color(P.plankA), new THREE.Color(P.plankB), new THREE.Color(P.plankC)];
  const quad = (a, b, cc, d, color) => { pos.push(...a, ...b, ...cc, ...a, ...cc, ...d); for (let k = 0; k < 6; k++) col.push(color.r, color.g, color.b); };
  const hw = r.hw;
  let board = 0, acc = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const p = r[i], q = r[i + 1];
    acc += 0.1;
    if (acc > 0.5) { acc = 0; board++; }
    const color = cs[board % 3];
    const P0 = (s, d, dy = 0) => [p.x + p.nx * s * d, p.y + 0.06 + dy, p.z + p.nz * s * d], Q0 = (s, d, dy = 0) => [q.x + q.nx * s * d, q.y + 0.06 + dy, q.z + q.nz * s * d];
    quad(P0(-1, hw), P0(1, hw), Q0(1, hw), Q0(-1, hw), acc === 0 ? c.copy(color).multiplyScalar(0.8) : color);
    quad(P0(1, hw), P0(1, hw, -0.3), Q0(1, hw, -0.3), Q0(1, hw), cs[2]);
    quad(P0(-1, hw), P0(-1, hw, -0.3), Q0(-1, hw, -0.3), Q0(-1, hw), cs[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // where the two roads merge before the door, one deck lies over the other
  const deck = new THREE.Mesh(g, flat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, ...(top ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 } : {}) }));
  const grp = new THREE.Group();
  grp.add(deck);
  const post = flat(P.plankC), rail = flat(P.plankB);
  for (let i = 0; i < r.length; i += 15) {
    const p = r[i];
    if (p.z > -36.4) continue; // (not on the board)
    for (const s of [-1, 1]) {
      const x = p.x + p.nx * s * (hw - 0.12), z = p.z + p.nz * s * (hw - 0.12);
      if (legs && i % 30 === 0) {
        const ground = inBox(x, z) ? sandRaw(x, z) : onPatio(x, z) ? PATIO.y : LAWN;
        const hgt = p.y - ground;
        if (hgt > 0.3) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, hgt, 0.28), post); leg.position.set(x, ground + hgt / 2, z); grp.add(leg); }
      }
      if (rails && !onOther(r, x, z)) { const rp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), post); rp.position.set(x, p.y + 0.36, z); grp.add(rp); }
    }
  }
  if (rails) {
    const rpos = [];
    for (const s of [-1, 1]) for (let i = 0; i < r.length - 1; i++) {
      const p = r[i], q = r[i + 1];
      if (p.z > -36.4 || onOther(r, p.x + p.nx * s * (hw - 0.12), p.z + p.nz * s * (hw - 0.12))) continue;
      const a = [p.x + p.nx * s * (hw - 0.12), p.y + 0.52, p.z + p.nz * s * (hw - 0.12)], b = [q.x + q.nx * s * (hw - 0.12), q.y + 0.52, q.z + q.nz * s * (hw - 0.12)];
      rpos.push(...a, ...b, b[0], b[1] + 0.16, b[2], ...a, b[0], b[1] + 0.16, b[2], a[0], a[1] + 0.16, a[2]);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3));
    rg.computeVertexNormals();
    grp.add(new THREE.Mesh(rg, flat(P.plankB, { side: THREE.DoubleSide })));
  }
  return shadowy(grp);
}

function patio() {
  const g = new THREE.Group();
  const h = PATIO.y - LAWN;
  const base = new THREE.Mesh(new THREE.BoxGeometry(PATIO.x1 - PATIO.x0, h - 0.1, PATIO.z1 - PATIO.z0), flat(P.patioSide));
  base.position.set((PATIO.x0 + PATIO.x1) / 2, LAWN + (h - 0.1) / 2, (PATIO.z0 + PATIO.z1) / 2);
  g.add(base);
  const slabs = [P.slabA, P.slabB, P.slabC].map((c) => flat(c));
  const n = 4, m = 3, sx = (PATIO.x1 - PATIO.x0) / n, sz = (PATIO.z1 - PATIO.z0) / m;
  for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(sx - 0.14, 0.16, sz - 0.14), slabs[(a * 7 + b * 3) % 3]);
    s.position.set(PATIO.x0 + sx * (a + 0.5), PATIO.y - 0.08, PATIO.z0 + sz * (b + 0.5));
    g.add(s);
  }
  // flower pots on the corners
  [[PATIO.x0 + 1, PATIO.z1 - 1], [PATIO.x1 - 1, PATIO.z1 - 1], [PATIO.x0 + 1, PATIO.z0 + 1], [PATIO.x1 - 1, PATIO.z0 + 1]].forEach(([x, z], k) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 0.9, 7), flat(P.pot));
    pot.position.set(x, PATIO.y + 0.45, z);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), flat(P.leaf[k % 4]));
    bush.position.set(x, PATIO.y + 1.25, z);
    g.add(pot, bush);
    for (let f = 0; f < 4; f++) {
      const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), flat(P.flower[(k + f) % 4]));
      const a = f * 1.7 + k;
      fl.position.set(x + Math.cos(a) * 0.5, PATIO.y + 1.45 + (f % 2) * 0.2, z + Math.sin(a) * 0.5);
      g.add(fl);
    }
  });
  return shadowy(g);
}

// the garden door: a white arbour with climbing roses in a picket fence, both doors swung open
function gate() {
  const g = new THREE.Group();
  const white = flat(P.picket), rose = flat(P.flower[0]), leaf = flat(P.leaf[3]);
  const top = PATIO.y + 5.2;
  [-1, 1].forEach((s) => {
    for (const dz of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, top - LAWN, 0.28), white);
      post.position.set(GATE.x + s * 2.35, (top + LAWN) / 2, GATE.z + dz);
      g.add(post);
    }
    for (let k = 0; k < 6; k++) { // trellis slats between the posts
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.2), white);
      slat.position.set(GATE.x + s * 2.35, PATIO.y + 0.4 + k * 0.75, GATE.z);
      g.add(slat);
    }
  });
  // the arch over the top
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * (k / 10);
    const piece = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 1.45), white);
    piece.position.set(GATE.x - Math.cos(a) * 2.35, top + Math.sin(a) * 1.1, GATE.z);
    piece.rotation.z = Math.atan2(Math.cos(a) * 1.1, Math.sin(a) * 2.35) * -1 + 0;
    piece.rotation.z = -Math.atan2(Math.cos(a) * 1.1, Math.sin(a) * 2.35);
    g.add(piece);
  }
  // roses climbing up and over
  const rand = rng(9);
  for (let k = 0; k < 34; k++) {
    const side = k % 2 ? 1 : -1, t = rand();
    const a = Math.PI * t * 0.5;
    const up = t < 0.6;
    const x = up ? GATE.x + side * 2.35 + (rand() - 0.5) * 0.5 : GATE.x + side * Math.cos(a) * 2.35;
    const y = up ? PATIO.y + 0.6 + (t / 0.6) * 4.4 : top + Math.sin(Math.PI / 2 - a) * 1.1 + 0.2;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22 + rand() * 0.15, 0), rand() < 0.45 ? rose : leaf);
    b.position.set(x, y, GATE.z + (rand() - 0.5) * 1.3);
    g.add(b);
  }
  // the two doors, swung open towards the patio
  [-1, 1].forEach((s) => {
    const door = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.3 + (k === 2 ? 0.3 : k % 2 ? 0.15 : 0), 0.1), white);
      p.position.set(s * (0.25 + k * 0.42), 0, 0);
      door.add(p);
    }
    [-0.6, 0.6].forEach((y) => { const bar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.1), white); bar.position.set(s * 1.1, y, -0.06); door.add(bar); });
    door.position.set(GATE.x + s * 2.2, PATIO.y + 1.3, GATE.z - 0.4);
    door.rotation.y = s * -1.35; // swung right round, against the fence
    g.add(door);
  });
  // the picket fence along the back of the garden
  for (const [x0, x1] of [[4, 25.4], [30.6, 52]]) {
    for (let x = x0; x <= x1; x += 0.55) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.3, 0.1), white);
      p.position.set(x, LAWN + 1.15, GATE.z);
      g.add(p);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.28, 4), white);
      tip.position.set(x, LAWN + 2.44, GATE.z);
      tip.rotation.y = Math.PI / 4;
      g.add(tip);
    }
    [0.6, 1.6].forEach((y) => { const rail = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.16, 0.1), white); rail.position.set((x0 + x1) / 2, LAWN + y, GATE.z - 0.1); g.add(rail); });
  }
  // fairy lights along the fence, for the sunset
  for (let x = 4.5; x < 52; x += 1.6) {
    if (Math.abs(x - GATE.x) < 2.8) continue;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), (Math.round(x / 1.6)) % 2 ? glow.lantern : glow.lamp);
    b.position.set(x, LAWN + 2.05 - Math.abs(Math.sin(x * 1.96)) * 0.18, GATE.z + 0.12);
    g.add(b);
  }
  return shadowy(g);
}

// a bucket-shaped sand castle: a fat ridged frustum, little battlements and a flag
function castle(c) {
  const g = new THREE.Group();
  const geo = painted(new THREE.CylinderGeometry(c.r * 0.8, c.r, c.h, 12, 4), (x, y, z, col, f) => col.set(P.sand).offsetHSL(0, 0, (Math.round((y + c.h) * 3) % 2 ? -0.04 : 0.01) + (hash(f) - 0.5) * 0.02));
  const body = new THREE.Mesh(geo, flat(0xffffff, { vertexColors: true }));
  body.position.y = c.h / 2;
  g.add(body);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(c.r * 0.32, c.r * 0.3, c.r * 0.32), flat(P.sand));
    b.position.set(Math.cos(a) * c.r * 0.68, c.h + c.r * 0.15, Math.sin(a) * c.r * 0.68);
    b.rotation.y = -a;
    g.add(b);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5), flat(P.woodDark));
  pole.position.y = c.h + 0.8;
  const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.75, -0.22, 0), new THREE.Vector3(0, -0.45, 0)]), flat(c.flag, { side: THREE.DoubleSide }));
  flag.geometry.computeVertexNormals();
  flag.position.set(0.03, c.h + 1.58, 0);
  g.add(pole, flag);
  return shadowy(g);
}

function tyreStack() {
  const g = new THREE.Group();
  const rubber = flat(P.tyre), rims = ['#ffd35a', '#e45a4c', '#3fb5a6'];
  for (let k = 0; k < 3; k++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.27, 6, 10), rubber);
    t.rotation.x = Math.PI / 2;
    t.position.y = 0.27 + k * 0.5;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.36, 10), flat(rims[k]));
    rim.position.y = 0.27 + k * 0.5;
    g.add(t, rim);
  }
  return shadowy(g);
}

function cone() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), flat(P.coneOrange));
  base.position.y = 0.04;
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 8), flat(P.coneOrange));
  body.position.y = 0.5;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 8), flat('#fff8ee'));
  band.position.y = 0.55;
  g.add(base, body, band);
  const out = new THREE.Group(); // (they get knocked about, so they're drawn on their own)
  out.add(fuse(g, 'cone'));
  return out;
}

function bucket() {
  const g = new THREE.Group();
  const blue = flat(P.bucket), dark = flat(P.bucketDark);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(BUCKET.r, BUCKET.r * 0.8, 1.7, 12, 1, true), blue);
  body.material.side = THREE.DoubleSide;
  body.position.y = 0.85;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(BUCKET.r, 0.08, 5, 14), dark);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.7;
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(BUCKET.r * 0.8, BUCKET.r * 0.8, 0.06, 12), blue);
  bottom.position.y = 0.03;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(BUCKET.r * 0.95, 0.05, 4, 12, Math.PI), dark);
  handle.position.y = 1.65;
  handle.rotation.z = 0.4;
  const sandIn = new THREE.Mesh(new THREE.CylinderGeometry(BUCKET.r * 0.95, BUCKET.r * 0.95, 0.05, 12), flat(P.sand));
  sandIn.position.y = 1.3;
  g.add(body, rim, bottom, handle, sandIn);
  return shadowy(g);
}

function shovel(j, colors) {
  const g = new THREE.Group();
  const blade = flat(colors[0]), handleMat = flat(colors[1]);
  // the blade is the ramp: from u = 0 on the sand up to the lip at u = L
  const L = j.L, ang = Math.atan2(j.h, L), len = Math.hypot(L, j.h);
  const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, j.hw * 2), blade);
  b.position.set(L / 2, j.h / 2 - 0.07, 0);
  b.rotation.z = ang;
  g.add(b);
  for (const s of [-1, 1]) { // raised sides of the blade
    const side = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, 0.12), blade);
    side.position.set(L / 2, j.h / 2 + 0.05, s * (j.hw + 0.02));
    side.rotation.z = ang;
    g.add(side);
  }
  // the handle lies on the sand off to one side, with a D-grip on the end (local x = u, z = v)
  const H = HANDLE, v0 = -(j.hw + 0.5), ha = Math.atan2(-H.dv, H.du);
  const mid = H.len / 2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, H.len, 6), handleMat);
  shaft.rotation.set(0, ha, Math.PI / 2, 'YXZ');
  shaft.position.set(H.u0 + H.du * mid, 0.15, v0 + H.dv * mid);
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 5, 10), handleMat);
  grip.position.set(H.u0 + H.du * (H.len + 0.4), 0.15, v0 + H.dv * (H.len + 0.4));
  grip.rotation.set(Math.PI / 2, 0, -ha);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.4), handleMat); // where the handle meets the blade
  collar.position.set(H.u0, 0.1, v0 + 0.15);
  g.add(shaft, grip, collar);
  g.position.set(j.ax, sandRaw(j.ax, j.az), j.az);
  g.rotation.y = j.yaw;
  return shadowy(g);
}

function excavator() {
  const g = new THREE.Group();
  const yellow = flat(P.digger), dark = flat(P.tyre), glass = flat(P.glass);
  const tracks = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 2.4), dark);
  tracks.position.y = 0.35;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 2.0), yellow);
  body.position.y = 1.2;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.3), yellow);
  cab.position.set(-0.4, 2.2, 0.2);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 1.0), glass);
  win.position.set(0.22, 2.3, 0.2);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.4), yellow);
  arm.position.set(1.7, 2.2, -0.5);
  arm.rotation.z = 0.5;
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.3, 0.35), yellow);
  arm2.position.set(3.1, 2.1, -0.5);
  arm2.rotation.z = -0.9;
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 1.0), dark);
  scoop.position.set(3.6, 1.2, -0.5);
  scoop.rotation.z = 0.4;
  const pile = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), flat(P.sand));
  pile.position.set(3.6, 1.45, -0.5);
  g.add(tracks, body, cab, win, arm, arm2, scoop, pile);
  // half buried, tipped over a bit, with sand heaped round it
  g.position.set(EXC.x, sandRaw(EXC.x, EXC.z) - 0.75, EXC.z);
  g.rotation.set(0.18, EXC.yaw, -0.12);
  const heap = new THREE.Mesh(painted(new THREE.IcosahedronGeometry(1, 1), (x, y, z, c) => c.set(P.sand)), flat(0xffffff, { vertexColors: true }));
  heap.scale.set(2.8, 0.6, 2.2);
  heap.position.set(EXC.x, sandRaw(EXC.x, EXC.z) - 0.05, EXC.z);
  const out = new THREE.Group();
  out.add(g, heap);
  return shadowy(out);
}

function wateringCan() {
  const g = new THREE.Group();
  const green = flat(P.can);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 1.7, 10), green);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.2, 6), green);
  spout.position.set(-1.3, 0.5, 0);
  spout.rotation.z = 0.95;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.15, 0.25, 8), flat(P.canDark));
  rose.position.set(-2.15, 1.05, 0);
  rose.rotation.z = 0.95;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.1, 5, 10, Math.PI), green);
  handle.position.set(0.3, 0.85, 0);
  handle.rotation.z = -0.3;
  g.add(body, spout, rose, handle);
  // tipped over on its side, spout towards the puddle
  g.rotation.set(0, Math.atan2(-(PUDDLE.z - CAN.z), PUDDLE.x - CAN.x) + Math.PI, Math.PI / 2 - 0.15);
  g.position.set(CAN.x, sandRaw(CAN.x, CAN.z) + 0.85, CAN.z);
  return shadowy(g);
}

function spinningTop() {
  const g = new THREE.Group();
  const cols = ['#e45a4c', '#ffd35a', '#3fb5a6', '#8b70d9'];
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 12), flat(cols[0]));
  disc.position.y = 0.95;
  const lower = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.85, 12), flat(cols[1]));
  lower.rotation.x = Math.PI;
  lower.position.y = 0.42;
  const upper = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.4, 12), flat(cols[2]));
  upper.position.y = 1.26;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 6), flat(cols[3]));
  stem.position.y = 1.65;
  for (let k = 0; k < 4; k++) { // stripes so you can see it spin
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.5), flat('#fff8ee'));
    const a = (k / 4) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.8, 0.95, Math.sin(a) * 0.8);
    s.rotation.y = -a;
    g.add(s);
  }
  g.add(disc, lower, upper, stem);
  const out = new THREE.Group();
  out.add(fuse(g, 'top'));
  return out;
}

function woodSign(lines, color = P.woodDark) {
  const g = new THREE.Group();
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, 256, 128);
  c.strokeStyle = '#f6e7cc'; c.lineWidth = 6; c.strokeRect(8, 8, 240, 112);
  c.fillStyle = '#f6e7cc'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 34px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  c.fillText(lines[0], 128, 50);
  c.font = 'bold 24px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  c.fillText(lines[1], 128, 92);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.1), flat(color));
  board.position.y = 1.35;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  pic.position.set(0, 1.35, 0.052);
  g.add(board, pic);
  [-0.7, 0.7].forEach((x) => { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), flat(P.trunk)); post.position.set(x, 0.7, -0.08); g.add(post); });
  return shadowy(g);
}

function pennant(color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 5), flat('#fff8ee'));
  pole.position.y = 0.65;
  const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.55, -0.15, 0), new THREE.Vector3(0, -0.32, 0)]), flat(color, { side: THREE.DoubleSide }));
  flag.geometry.computeVertexNormals();
  flag.position.y = 1.28;
  g.add(pole, flag);
  return shadowy(g);
}

// a toy camera on a tripod, pointing at the photo spot
function tripodCamera() {
  const g = new THREE.Group();
  const leg = flat(P.lampPost);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 5), leg);
    l.position.set(Math.cos(a) * 0.3, 0.8, Math.sin(a) * 0.3);
    l.rotation.set(-Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35); // (splayed out at the feet)
    g.add(l);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.4), flat('#e45a4c'));
  body.position.y = 1.75;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.3, 8), flat(P.lampPost));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 1.75, 0.32);
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.1), glow.lamp);
  flash.position.set(-0.2, 2.02, 0.1);
  g.add(body, lens, flash);
  return shadowy(g);
}

function bush(rand, s) {
  const g = new THREE.Group();
  const m = flat(P.leaf[Math.floor(rand() * 4)]);
  for (let k = 0; k < 3; k++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.9 + rand() * 0.5) * s, 0), m);
    b.position.set((rand() - 0.5) * 1.4 * s, 0.7 * s, (rand() - 0.5) * 1.4 * s);
    g.add(b);
  }
  if (rand() < 0.6) for (let k = 0; k < 4; k++) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14 * s, 0), flat(P.flower[Math.floor(rand() * 4)]));
    f.position.set((rand() - 0.5) * 1.8 * s, (1 + rand() * 0.6) * s, (rand() - 0.5) * 1.8 * s);
    g.add(f);
  }
  return shadowy(g);
}

// --- Build it, and the bits drive mode needs -----------------------------------------
export function buildYard() {
  const group = new THREE.Group();
  const lights = [];
  group.add(lawn(), sandMesh(), frame(), patio(), gate());
  group.add(planks(plankW, { top: true }), planks(plankE), planks(ramp));

  const water = new THREE.Mesh(new THREE.CircleGeometry(PUDDLE.r + 0.5, 14), flat(P.water, { transparent: true, opacity: 0.85, roughness: 0.2 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(PUDDLE.x, SAND - 0.3, PUDDLE.z);
  water.receiveShadow = true;
  group.add(water);
  group.add(wateringCan(), excavator());
  for (const c of CASTLES) { const m = castle(c); m.position.set(c.x, sandRaw(c.x, c.z) - 0.1, c.z); group.add(m); }
  for (const [x, z] of TYRES) { const m = tyreStack(); m.position.set(x, sandRaw(x, z) - 0.05, z); group.add(m); }
  { const m = bucket(); m.position.set(BUCKET.x, sandRaw(BUCKET.x, BUCKET.z) - 0.05, BUCKET.z); group.add(m); }
  group.add(shovel(JUMPS[0], ['#e45a4c', '#ffd35a']), shovel(JUMPS[1], ['#3d8fe0', '#ff9a2e']));

  // signs: the drift park at the foot of the ramp, the photo spot, and a line of pennants to it
  const put = (o, x, z, yaw, dy = 0) => { o.position.set(x, sandRaw(x, z) - 0.05 + dy, z); o.rotation.y = yaw; group.add(o); return o; };
  put(woodSign(['DRIFT PARK', '← slide, spin, combo!'], '#3d6fb0'), 23.5, -71.2, 0.25);
  put(woodSign(['PHOTO SPOT', 'park here  →'], '#c2453a'), 34, -71.6, -0.2);
  solids.push([23.5, -71.2, 0.7], [34, -71.6, 0.7]);
  const flags = ['#e45a4c', '#ffd35a', '#3fb5a6', '#8b70d9'];
  const pennants = [];
  {
    const ax = 30.5, az = -73.5, bx = PHOTO.x - 1.2, bz = PHOTO.z + 2.4, L = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let k = 0; k < 5; k++) {
      const t = (k + 1) / 6, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      // they're bendy: drive into one and it leans out of the way and springs back (yard.tick)
      for (const s of [-1, 1]) {
        const px = x + s * nx * 2.1, pz = z + s * nz * 2.1;
        const o = put(pennant(flags[k % 4]), px, pz, 0);
        const inner = new THREE.Group(); // leans about its foot
        o.children.slice().forEach((m) => inner.add(m));
        inner.rotation.y = 0.8;
        o.add(fuse(inner, 'pennant'));
        pennants.push({ o, x: px, z: pz, ax: 0, az: 0, vx: 0, vz: 0 });
      }
    }
  }
  { // a toy camera on a tripod, watching the photo spot
    const cx = PHOTO.x + 2.2, cz = PHOTO.z + 5.4;
    put(tripodCamera(), cx, cz, Math.atan2(PHOTO.x - cx, PHOTO.z - cz));
    solids.push([cx, cz, 0.5]);
  }

  // the moving bits: cones that get knocked flying, and the spinning top
  const cones = CONES.map(([x, z]) => {
    const m = cone();
    m.position.set(x, sandRaw(x, z), z);
    group.add(m);
    return { m, x, z, y: sandRaw(x, z), t: -1, vx: 0, vy: 0, vz: 0, spin: 0 };
  });
  const top = spinningTop();
  group.add(top);
  const topMover = { x: TOP.x + TOP.r, z: TOP.z, r: 1.1 + 0.6, solid: true };

  // the garden round it: bushes and flowers along the fence, a hedge at the far end
  const rand = rng(17);
  for (let k = 0; k < 26; k++) {
    const x = LAWN_X0 + 4 + rand() * (LAWN_X1 - LAWN_X0 - 8), z = -40 - rand() * 80;
    if (x > BOX.x0 - 3 && x < BOX.x1 + 3 && z < BOX.z1 + 3 && z > BOX.z0 - 3) continue;
    if (Math.abs(z - GATE.z) < 2.5 || (z > -58 && z < -36) || (x > 18 && x < 38 && z > -64)) continue;
    const b = bush(rand, 1 + rand() * 0.8);
    b.position.set(x, LAWN, z);
    group.add(b);
  }
  for (let x = LAWN_X0 + 3; x < LAWN_X1 - 2; x += 2.6) { const b = bush(rand, 1.5); b.position.set(x, LAWN, -122 + rand()); group.add(b); }

  // where the sun goes down (main.js shows it in the backyard)
  const sun = new THREE.Mesh(new THREE.CircleGeometry(13, 32), new THREE.MeshBasicMaterial({ color: '#ffd98a', fog: false, transparent: true, opacity: 0 }));
  sun.position.set(28 - 120, 26, -86 - 120);
  sun.lookAt(28, 0, -86);
  sun.name = 'sunset';
  const halo = new THREE.Mesh(new THREE.CircleGeometry(24, 32), new THREE.MeshBasicMaterial({ color: '#ffc27a', fog: false, transparent: true, opacity: 0, depthWrite: false }));
  halo.position.set(-0.2, 0, -0.5);
  halo.name = 'sunset-halo';
  sun.add(halo);
  sun.renderOrder = -1;
  group.add(sun);

  // --- per frame: cones and the top --------------------------------------------------
  const events = [];
  function tick(dt, t, car, speed) {
    for (const p of pennants) {
      // pushed over by the car (lean away from it), then a damped spring back upright
      let gx = 0, gz = 0;
      if (car) {
        const dx = p.x - car.position.x, dz = p.z - car.position.z, d = Math.hypot(dx, dz);
        if (d < 1.1) { const k = (1.1 - d) / 1.1 * 1.3; gx = (dx / (d || 1)) * k; gz = (dz / (d || 1)) * k; }
      }
      p.vx += ((gx - p.ax) * 60 - p.vx * 7) * dt; p.vz += ((gz - p.az) * 60 - p.vz * 7) * dt;
      p.ax += p.vx * dt; p.az += p.vz * dt;
      if (Math.abs(p.ax) + Math.abs(p.az) + Math.abs(p.vx) + Math.abs(p.vz) < 1e-3) { p.ax = p.az = p.vx = p.vz = 0; }
      p.o.rotation.set(p.az, 0, -p.ax, 'XYZ');
    }
    const a = t * 0.55;
    topMover.x = TOP.x + Math.cos(a) * TOP.r * 1.2;
    topMover.z = TOP.z + Math.sin(a * 2) * TOP.r * 0.6;
    top.position.set(topMover.x, sandRaw(topMover.x, topMover.z) + 0.02, topMover.z);
    top.rotation.set(0.08 * Math.sin(t * 3), t * 14, 0.08 * Math.cos(t * 3));
    for (const c of cones) {
      if (c.t < 0 && car && Math.abs(speed) > 1.5 && Math.hypot(car.position.x - c.x, car.position.z - c.z) < 0.95) {
        // knocked flying in the direction the car's going
        const h = car.rotation.y;
        c.t = 0; c.vx = Math.cos(h) * Math.abs(speed) * 0.6 + (Math.random() - 0.5); c.vz = -Math.sin(h) * Math.abs(speed) * 0.6 + (Math.random() - 0.5); c.vy = 3 + Math.random() * 2; c.spin = (Math.random() - 0.5) * 14;
        events.push({ type: 'cone' });
      }
      if (c.t >= 0) {
        c.t += dt;
        if (c.t < 1.6) {
          c.vy -= 18 * dt;
          const p = c.m.position;
          p.x += c.vx * dt; p.z += c.vz * dt; p.y += c.vy * dt;
          const g = inBox(p.x, p.z) ? sandRaw(p.x, p.z) : LAWN;
          if (p.y < g) { p.y = g; c.vy = Math.abs(c.vy) * 0.3; c.vx *= 0.6; c.vz *= 0.6; }
          c.m.rotation.x += c.spin * dt;
          c.m.rotation.z += c.spin * 0.7 * dt;
        } else if (c.t > 5) { // and back where it was, as if someone set it up again
          c.t = -1;
          c.m.position.set(c.x, c.y, c.z);
          c.m.rotation.set(0, 0, 0);
        }
      }
    }
  }

  fuseStatic(group);
  return { group, lights, ticks: [], taken: [], tick, events, topMover, sun, halo };
}

// --- Drive mode in the backyard: board.js's world asks these for anything behind the board ---
const solidHit = (x, z, pad) => solids.some(([sx, sz, r]) => (x - sx) ** 2 + (z - sz) ** 2 < (r + pad) ** 2);
export const yardWorld = {
  // are we in the backyard's part of the world? (a little way onto the board, where the plank roads start)
  claims: (x, z) => z < -34.5,
  ground(x, z) {
    if (onPatio(x, z)) return PATIO.y;
    const r = roadNear(x, z);
    if (r && r.d <= 0.05) return r.p.y;
    if (inBox(x, z)) return sandAt(x, z);
    if (x > BOX.x0 - BOX.wall && x < BOX.x1 + BOX.wall && z > BOX.z0 - BOX.wall && z < BOX.z1 + BOX.wall) return BOX.top;
    return z > -36 ? heightAt(x, z) : LAWN;
  },
  // undefined: not the backyard's call (the board decides)
  blocked(x, z) {
    if (onPatio(x, z, 0.55)) return false;
    const r = roadNear(x, z);
    if (r && r.d <= -0.15) return false;
    if (inBox(x, z, 0.6)) return solidHit(x, z, 0.5) || Math.hypot(x - PUDDLE.x, z - PUDDLE.z) < PUDDLE.r + 0.3;
    return z > -36 ? undefined : true;
  },
  // a wall (not just a thing in the way): never driven through, even when the car is stuck in something
  hard(x, z) {
    if (onPatio(x, z, 0.55)) return false;
    const r = roadNear(x, z);
    if (r && r.d <= -0.15) return false;
    if (inBox(x, z, 0.6)) return false;
    return z > -36 ? undefined : true;
  },
  loose: (x, z) => inBox(x, z),
  sand: (x, z) => inBox(x, z),
  slippery: () => true,
  air(x, z) {
    for (const j of JUMPS) { const { u, v } = jl(j, x, z); if (u > j.L - 0.5 && u < j.L + j.land && Math.abs(v) < j.hw + 1) return true; }
    return false;
  },
  launch(fromX, fromZ, x, z) {
    for (const j of JUMPS) {
      const a = jl(j, fromX, fromZ), b = jl(j, x, z);
      if (a.u < j.L + 0.05 && a.u > 0 && b.u > j.L && b.u < j.L + j.land && Math.abs(b.v) < j.hw + 0.5) return true;
    }
    return false;
  },
  airYaw(x, z) {
    for (const j of JUMPS) { const { u, v } = jl(j, x, z); if (u > j.L - 0.5 && u < j.L + j.land && Math.abs(v) < j.hw + 1.5) return j.yaw; }
    return undefined;
  },
  boost(x, z) {
    for (const j of JUMPS) { const { u, v } = jl(j, x, z); if (u > -1.5 && u < j.L && Math.abs(v) < j.hw) return j.boost; }
    return 0;
  },
  nearest(x, z) {
    if (inBox(x, z)) return { x: 28, z: -75, y: sandAt(28, -75), yaw: -Math.PI / 2 };
    const r = roadNear(x, z) || { p: ramp[0] };
    return { x: r.p.x, z: r.p.z, y: r.p.y, yaw: Math.atan2(-r.p.tz, r.p.tx) };
  },
  inBox,
  atPhoto: (x, z) => Math.hypot(x - PHOTO.x, z - PHOTO.z) < PHOTO.r,
};
