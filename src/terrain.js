import * as THREE from 'three';
import { P } from './palette.js';

// The world is a row of 24 x 24 diorama tiles. The ground height is one continuous
// function over the whole world, so tiles join seamlessly, and one road runs across all of them.
export const SIZE = 24;
export const HALF = SIZE / 2;
export const BASE_Y = -2.4;
export const ROAD_W = 2.4;
const SEGMENTS = 72;

export const TILES = [
  { ix: 0, cx: 0, name: 'Meadow Road' },
  { ix: 1, cx: 24, name: 'Lighthouse Cove' },
];
export const WORLD = { minX: -HALF, maxX: TILES.at(-1).cx + HALF, minZ: -HALF, maxZ: HALF };
export const CENTER_X = (WORLD.minX + WORLD.maxX) / 2;

const hills = [
  // tile 1: Meadow Road
  { x: -6.5, z: 6.8, h: 2.6, r: 3.6 },
  { x: 7.2, z: 6.4, h: 3.4, r: 4.2 },
  { x: 8.6, z: -7.6, h: 2.2, r: 3.2 },
  { x: -1.0, z: -8.8, h: 1.6, r: 3.0 },
  { x: -10.0, z: -1.2, h: 1.2, r: 2.4 },
  { x: 2.2, z: 9.8, h: 1.3, r: 2.6 },
  // tile 2: Lighthouse Cove (land to the west and south, sea to the north-east)
  { x: 19.5, z: -8.2, h: 2.6, r: 3.8 },
  { x: 16.5, z: 8.4, h: 1.7, r: 3.0 },
  { x: 32.5, z: -9.0, h: 1.9, r: 3.0 },
];
export const pond = { x: -6.2, z: -5.6, r: 2.6 };
export const sea = { x: 38, z: 6, r: 13, level: -0.35, tile: 1 };
export const headland = { x: 30.2, z: -3.2, h: 1.7, r: 1.7 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
// smoothstep that also works when a > b
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const seaDist = (x, z) => Math.hypot(x - sea.x, z - sea.z);

function rawHeight(x, z) {
  let h = 0.16 * Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.47 - 0.4) + 0.1 * Math.sin(x * 1.3 + z * 0.9);
  for (const k of hills) {
    const d2 = (x - k.x) ** 2 + (z - k.z) ** 2;
    h += k.h * Math.exp(-d2 / (k.r * k.r));
  }
  const dp = Math.hypot(x - pond.x, z - pond.z);
  const tp = smooth(pond.r + 1.2, pond.r - 0.6, dp);
  h = h * (1 - tp) + -0.9 * tp;
  // the cove: land slopes down to a beach, then the sea floor
  const ts = smooth(sea.r + 2.2, sea.r - 2.6, seaDist(x, z));
  h = h * (1 - ts) + -1.75 * ts;
  // rocky headland for the lighthouse, poking out into the water
  h += headland.h * Math.exp(-((x - headland.x) ** 2 + (z - headland.z) ** 2) / (headland.r * headland.r));
  return h;
}

// --- Road -------------------------------------------------------------
const curve = new THREE.CatmullRomCurve3(
  [
    // tile 1
    [-12, 3.5], [-8.5, 3.6], [-4.5, 1.6], [-0.5, -1.6], [3.5, -2.4], [7, -0.4], [9.6, 1.2], [12, 1.2],
    // tile 2: along the cove, then out of the south edge towards the next tile
    [15.5, 1.4], [19.2, -0.2], [22.2, -3.4], [24.6, -7.2], [26, -12],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal'
);
const N = Math.round(curve.getLength() / 0.104);
export const road = curve.getSpacedPoints(N).map((p) => ({ x: p.x, z: p.z, y: rawHeight(p.x, p.z) }));
{
  const ys = road.map((p) => p.y);
  road.forEach((p, i) => {
    let s = 0, c = 0;
    for (let k = -14; k <= 14; k++) {
      s += ys[Math.min(N, Math.max(0, i + k))];
      c++;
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

// Road sample index at a fraction t (0..1) of the stretch of road inside a tile
export function roadAt(tileIx, t) {
  const cx = TILES[tileIx].cx;
  const idx = road.map((p, i) => (p.x >= cx - HALF && p.x <= cx + HALF ? i : -1)).filter((i) => i >= 0);
  return idx[Math.round(t * (idx.length - 1))];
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

const colors = {
  low: new THREE.Color(P.grassLow), high: new THREE.Color(P.grassHigh), shoulder: new THREE.Color(P.shoulder),
  pondBed: new THREE.Color(P.pondBed), beach: new THREE.Color(P.beach), seabed: new THREE.Color(P.seabed),
  rock: new THREE.Color(P.seaRock), edge: new THREE.Color(P.grassEdge),
};

// what colour the ground is at a spot (used for the top surface and the top band of the soil sides)
function groundColor(x, y, z, c, f = 0) {
  if (Math.hypot(x - pond.x, z - pond.z) < pond.r + 0.4) return c.copy(colors.pondBed);
  if (nearestRoad(x, z).d < ROAD_W / 2 + 0.55) return c.copy(colors.shoulder);
  const ds = seaDist(x, z);
  if (ds < sea.r + 4) {
    if (y < sea.level - 0.2) return c.copy(colors.seabed);
    if (Math.hypot(x - headland.x, z - headland.z) < headland.r * 1.25 && y > -0.1) return c.copy(colors.rock).offsetHSL(0, 0, (hash(f) - 0.5) * 0.06);
    if (y < 0.5) return c.copy(colors.beach).offsetHSL(0, 0, (hash(f) - 0.5) * 0.03);
  }
  c.copy(colors.low).lerp(colors.high, clamp01(y / 3.2));
  return c.offsetHSL(0, 0, (hash(f) - 0.5) * 0.035);
}

export function buildTerrain() {
  const group = new THREE.Group();
  for (const tile of TILES) group.add(buildTile(tile));
  group.add(buildRoad());
  group.add(buildPond());
  return group;
}

function buildTile(tile) {
  const group = new THREE.Group();
  let geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  geo.translate(tile.cx, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  paintFaces(geo, groundColor);
  const ground = new THREE.Mesh(geo, flat(0xffffff, { vertexColors: true }));
  ground.receiveShadow = true;
  group.add(ground);

  group.add(buildSkirt(tile));

  // Wooden plinth: flush with neighbours, with a thin seam so you can see where tiles meet
  const first = tile.ix === 0, last = tile.ix === TILES.length - 1;
  const x0 = tile.cx - HALF - (first ? 0.45 : -0.03), x1 = tile.cx + HALF + (last ? 0.45 : -0.03);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.6, SIZE + 0.9), flat(P.plinth));
  plinth.position.set((x0 + x1) / 2, BASE_Y - 0.3, 0);
  plinth.receiveShadow = true;
  group.add(plinth);

  if (tile.ix === sea.tile) group.add(buildSea(tile));
  return group;
}

function buildSkirt(tile) {
  const verts = [], cols = [];
  const cSoil = new THREE.Color(P.soil), cDark = new THREE.Color(P.soilDark), cRoad = new THREE.Color(P.road);
  const top = new THREE.Color();
  const x0 = tile.cx - HALF, x1 = tile.cx + HALF;
  // only the outside edges of the world get soil sides; shared edges are hidden inside the ground
  const edges = [
    (t) => [x0 + t * SIZE, HALF],
    (t) => [x0 + t * SIZE, -HALF],
  ];
  if (tile.ix === 0) edges.push((t) => [x0, -HALF + t * SIZE]);
  if (tile.ix === TILES.length - 1) edges.push((t) => [x1, HALF - t * SIZE]);
  const quad = (a, b, ya0, ya1, yb0, yb1, col) => {
    verts.push(a[0], ya0, a[1], b[0], yb0, b[1], b[0], yb1, b[1]);
    verts.push(a[0], ya0, a[1], b[0], yb1, b[1], a[0], ya1, a[1]);
    for (let k = 0; k < 6; k++) cols.push(col.r, col.g, col.b);
  };
  for (const edge of edges) {
    for (let s = 0; s < SEGMENTS; s++) {
      const a = edge(s / SEGMENTS), b = edge((s + 1) / SEGMENTS);
      const ya = heightAt(a[0], a[1]), yb = heightAt(b[0], b[1]);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (nearestRoad(mx, mz).d < ROAD_W / 2) top.copy(cRoad);
      else {
        groundColor(mx, (ya + yb) / 2, mz, top);
        if (top.equals(colors.low) || top.g > top.r) top.copy(colors.edge); // grass reads darker from the side
      }
      quad(a, b, ya, ya - 0.32, yb, yb - 0.32, top);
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

// A see-through block of sea filling the tile, so the sides show the water like a glass diorama (ref 4)
function buildSea(tile) {
  const h = sea.level - (BASE_Y + 0.02);
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(SIZE - 0.06, h, SIZE - 0.06),
    flat(P.sea, { transparent: true, opacity: 0.74, roughness: 0.2 })
  );
  water.position.set(tile.cx, BASE_Y + 0.02 + h / 2, 0);
  water.name = 'sea';
  water.receiveShadow = true;
  return water;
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
