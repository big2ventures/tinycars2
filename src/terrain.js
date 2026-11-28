import * as THREE from 'three';
import { P } from './palette.js';

// The first diorama tile: a 24 x 24 board with soft hills, a pond,
// and one road winding across it from edge to edge (so later tiles can connect).
export const SIZE = 24;
export const HALF = SIZE / 2;
export const BASE_Y = -2.4;
export const ROAD_W = 2.4;
const SEGMENTS = 72;

const hills = [
  { x: -6.5, z: 6.8, h: 2.6, r: 3.6 },
  { x: 7.2, z: 6.4, h: 3.4, r: 4.2 },
  { x: 8.6, z: -7.6, h: 2.2, r: 3.2 },
  { x: -1.0, z: -8.8, h: 1.6, r: 3.0 },
  { x: -10.0, z: -1.2, h: 1.2, r: 2.4 },
  { x: 2.2, z: 9.8, h: 1.3, r: 2.6 },
];
export const pond = { x: -6.2, z: -5.6, r: 2.6 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
// smoothstep that also works when a > b
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function rawHeight(x, z) {
  let h = 0.16 * Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.47 - 0.4) + 0.1 * Math.sin(x * 1.3 + z * 0.9);
  for (const k of hills) {
    const d2 = (x - k.x) ** 2 + (z - k.z) ** 2;
    h += k.h * Math.exp(-d2 / (k.r * k.r));
  }
  const dp = Math.hypot(x - pond.x, z - pond.z);
  const t = smooth(pond.r + 1.2, pond.r - 0.6, dp);
  return h * (1 - t) + -0.9 * t;
}

// --- Road -------------------------------------------------------------
const curve = new THREE.CatmullRomCurve3(
  [
    [-12, 3.5], [-8.5, 3.6], [-4.5, 1.6], [-0.5, -1.6],
    [3.5, -2.4], [7, -0.4], [9.6, 1.2], [12, 1.2],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal'
);
const N = 260;
export const road = curve.getSpacedPoints(N).map((p) => ({ x: p.x, z: p.z, y: rawHeight(p.x, p.z) }));
// smooth the road's height profile so it rolls gently instead of following every bump
{
  const ys = road.map((p) => p.y);
  road.forEach((p, i) => {
    let s = 0, c = 0;
    for (let k = -14; k <= 14; k++) {
      const j = Math.min(N, Math.max(0, i + k));
      s += ys[j]; c++;
    }
    p.y = Math.max(0.05, s / c);
  });
  road.forEach((p, i) => {
    const a = road[Math.max(0, i - 1)], b = road[Math.min(N, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz);
    p.tx = tx / l; p.tz = tz / l;
    p.nx = -p.tz; p.nz = p.tx; // left-hand normal
  });
}

export function nearestRoad(x, z) {
  let best = Infinity, bi = 0;
  for (let i = 0; i < road.length; i++) {
    const d = (road[i].x - x) ** 2 + (road[i].z - z) ** 2;
    if (d < best) { best = d; bi = i; }
  }
  return { d: Math.sqrt(best), i: bi, p: road[bi] };
}

export function heightAt(x, z) {
  const raw = rawHeight(x, z);
  const { d, p } = nearestRoad(x, z);
  const t = smooth(ROAD_W / 2 + 0.3, ROAD_W / 2 + 2.4, d);
  return p.y * (1 - t) + raw * t;
}

// Place something beside the road: sample index, side (+1 left / -1 right), distance from centre.
export function beside(i, side, offset) {
  const p = road[i];
  const x = p.x + p.nx * side * offset;
  const z = p.z + p.nz * side * offset;
  const yaw = Math.atan2(-p.nx * side, -p.nz * side); // face the road
  return { x, z, y: heightAt(x, z), yaw };
}

// --- Meshes -------------------------------------------------------------
const flat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, metalness: 0, ...extra });

function paintFaces(geo, colorFor) {
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    colorFor(cx, cy, cz, c, i / 3);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}

function hash(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

export function buildTerrain() {
  const group = new THREE.Group();

  // Ground
  let geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  const low = new THREE.Color(P.grassLow), high = new THREE.Color(P.grassHigh);
  const sand = new THREE.Color(P.shoulder), bed = new THREE.Color(P.pondBed);
  paintFaces(geo, (x, y, z, c, f) => {
    const dp = Math.hypot(x - pond.x, z - pond.z);
    if (dp < pond.r + 0.4) return c.copy(bed);
    if (nearestRoad(x, z).d < ROAD_W / 2 + 0.55) return c.copy(sand);
    c.copy(low).lerp(high, clamp01(y / 3.2));
    c.offsetHSL(0, 0, (hash(f) - 0.5) * 0.035);
  });
  const ground = new THREE.Mesh(geo, flat(0xffffff, { vertexColors: true }));
  ground.receiveShadow = true;
  group.add(ground);

  // Soil sides that follow the hill profile, like a cut-away diorama
  group.add(buildSkirt());

  // Wooden plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(SIZE + 0.9, 0.6, SIZE + 0.9), flat(P.plinth));
  plinth.position.y = BASE_Y - 0.3;
  plinth.receiveShadow = true;
  group.add(plinth);

  group.add(buildRoad());
  group.add(buildPond());
  return group;
}

function buildSkirt() {
  const verts = [], cols = [];
  const cGrass = new THREE.Color(P.grassEdge), cSoil = new THREE.Color(P.soil), cDark = new THREE.Color(P.soilDark);
  const cRoad = new THREE.Color(P.road);
  const steps = SEGMENTS;
  const edges = [
    (t) => [-HALF + t * SIZE, HALF],
    (t) => [HALF, HALF - t * SIZE],
    (t) => [HALF - t * SIZE, -HALF],
    (t) => [-HALF, -HALF + t * SIZE],
  ];
  const quad = (a, b, ya0, ya1, yb0, yb1, col) => {
    verts.push(a[0], ya0, a[1], b[0], yb0, b[1], b[0], yb1, b[1]);
    verts.push(a[0], ya0, a[1], b[0], yb1, b[1], a[0], ya1, a[1]);
    for (let k = 0; k < 6; k++) cols.push(col.r, col.g, col.b);
  };
  for (const edge of edges) {
    for (let s = 0; s < steps; s++) {
      const a = edge(s / steps), b = edge((s + 1) / steps);
      const ya = heightAt(a[0], a[1]), yb = heightAt(b[0], b[1]);
      const onRoad = nearestRoad((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).d < ROAD_W / 2;
      quad(a, b, ya, ya - 0.32, yb, yb - 0.32, onRoad ? cRoad : cGrass);
      quad(a, b, ya - 0.32, BASE_Y + 0.55, yb - 0.32, BASE_Y + 0.55, cSoil);
      quad(a, b, BASE_Y + 0.55, BASE_Y, BASE_Y + 0.55, BASE_Y, cDark);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, flat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

function ribbon(halfW, lift, from = 0, to = road.length - 1) {
  const v = [];
  for (let i = from; i < to; i++) {
    const a = road[i], b = road[i + 1];
    const al = [a.x + a.nx * halfW, a.y + lift, a.z + a.nz * halfW], ar = [a.x - a.nx * halfW, a.y + lift, a.z - a.nz * halfW];
    const bl = [b.x + b.nx * halfW, b.y + lift, b.z + b.nz * halfW], br = [b.x - b.nx * halfW, b.y + lift, b.z - b.nz * halfW];
    v.push(...al, ...ar, ...br, ...al, ...br, ...bl);
  }
  return v;
}

function buildRoad() {
  const group = new THREE.Group();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(ribbon(ROAD_W / 2, 0.04), 3));
  g.computeVertexNormals();
  const surface = new THREE.Mesh(g, flat(P.road, { roughness: 0.85, side: THREE.DoubleSide }));
  surface.receiveShadow = true;
  group.add(surface);

  // dashed centre line
  const dashes = [];
  for (let i = 4; i < road.length - 6; i += 9) dashes.push(...ribbon(0.07, 0.06, i, i + 4));
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.Float32BufferAttribute(dashes, 3));
  dg.computeVertexNormals();
  const line = new THREE.Mesh(dg, flat(P.roadLine, { side: THREE.DoubleSide }));
  line.receiveShadow = true;
  group.add(line);
  return group;
}

function buildPond() {
  const group = new THREE.Group();
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(pond.r + 1.0, 11),
    flat(P.water, { transparent: true, opacity: 0.82, roughness: 0.25 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(pond.x, -0.25, pond.z);
  water.receiveShadow = true;
  water.name = 'water';
  group.add(water);

  const padMat = flat(P.lily);
  [[0.9, 0.4, 0.34], [-0.8, -0.7, 0.28], [0.2, -1.2, 0.22], [-1.3, 0.6, 0.25]].forEach(([dx, dz, r]) => {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 7), padMat);
    pad.position.set(pond.x + dx, -0.22, pond.z + dz);
    pad.receiveShadow = true;
    group.add(pad);
  });
  return group;
}
