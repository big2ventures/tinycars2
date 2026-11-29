import * as THREE from 'three';
import { P } from './palette.js';

// The world is a grid of 24 x 24 diorama tiles. The ground height is one continuous
// function over the whole world, so tiles join seamlessly, and one road runs across all of them.
export const SIZE = 24;
export const HALF = SIZE / 2;
export const BASE_Y = -2.4;
export const ROAD_W = 2.4;
const SEGMENTS = 72;

// Tiles sit on a grid. cx/cz are tile centres.
export const TILES = [
  { ix: 0, cx: 0, cz: 0, name: 'Meadow Road' },
  { ix: 1, cx: 24, cz: 0, name: 'Lighthouse Cove' },
  { ix: 2, cx: 24, cz: -24, name: 'Mountain Pass' },
  { ix: 3, cx: 48, cz: -24, name: 'Hilltop Raceway' },
  { ix: 4, cx: 72, cz: -24, name: 'Hilltop Raceway' },
  // the raceway's southern half, beside the cove: the bay carries on into the west one
  { ix: 5, cx: 48, cz: 0, name: 'Hilltop Raceway' },
  { ix: 6, cx: 72, cz: 0, name: 'Hilltop Raceway' },
];
export const tileAt = (cx, cz) => TILES.find((t) => t.cx === cx && t.cz === cz);
export const inTile = (tile, x, z) => Math.abs(x - tile.cx) <= HALF && Math.abs(z - tile.cz) <= HALF;
export const WORLD = {
  minX: Math.min(...TILES.map((t) => t.cx)) - HALF, maxX: Math.max(...TILES.map((t) => t.cx)) + HALF,
  minZ: Math.min(...TILES.map((t) => t.cz)) - HALF, maxZ: Math.max(...TILES.map((t) => t.cz)) + HALF,
};
export const CENTER_X = (WORLD.minX + WORLD.maxX) / 2;
export const CENTER_Z = (WORLD.minZ + WORLD.maxZ) / 2;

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
  // tile 3: Mountain Pass (foothills round the mountain; the mountain itself is a mesh, see mountain.js)
  { x: 13.6, z: -33.4, h: 2.8, r: 3.6 },
  { x: 35.0, z: -34.6, h: 2.2, r: 3.0 },
  { x: 13.4, z: -14.2, h: 1.7, r: 2.6 },
  { x: 21.2, z: -20.6, h: 1.0, r: 1.8 },
  // tiles 4-7: Hilltop Raceway, a figure-eight over four tiles. The start straight climbs onto a
  // broad shoulder for the banked turn, the bridge comes down off it across the middle, and the
  // southern loop runs round a little spring whose creek the jump flies over
  { x: 37.6, z: -13.6, h: 1.5, r: 2.4 },
  { x: 38.4, z: -35.2, h: 1.8, r: 2.6 },
  { x: 83.2, z: -12.8, h: 2.2, r: 3.0 },
  { x: 83.4, z: -35.0, h: 2.4, r: 3.2 },
  { x: 66.0, z: -31.4, h: 1.6, r: 3.4 }, // the climb after the start straight
  { x: 78.0, z: -22.0, h: 1.3, r: 6.5 }, // the shoulder the banked turn runs round
  { x: 53.0, z: -24.5, h: 1.4, r: 2.6 }, // infield hill with the trophy
  { x: 44.0, z: -17.6, h: 1.0, r: 3.0 },
  { x: 60.0, z: -22.0, h: 0.9, r: 3.0 },
  { x: 76.5, z: -1.5, h: 1.2, r: 3.2 }, // southern infield
  { x: 57.5, z: -9.5, h: 1.0, r: 2.8 },
  { x: 83.0, z: 10.5, h: 1.2, r: 2.6 },
  { x: 62.0, z: 1.8, h: 0.7, r: 2.4 },
];
export const pond = { x: -6.2, z: -5.6, r: 2.6 };
export const sea = { x: 38, z: 6, r: 13, level: -0.35, tiles: [1, 5] }; // the bay reaches over into the raceway's corner
// A little spring in the raceway's southern infield; its creek runs south under the jump and
// spills over the edge of the board
export const SPRING = { x: 71.2, z: 0.6, r: 1.5 };
export const CREEK = [[71.2, 0.6], [71.0, 3.4], [70.3, 6.4], [69.8, 9.2], [69.6, 13]];
const creekDist = (x, z) => {
  let best = Infinity;
  for (let k = 0; k < CREEK.length - 1; k++) {
    const [ax, az] = CREEK[k], [bx, bz] = CREEK[k + 1];
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
export const creekBed = -0.55;
export const headland = { x: 30.2, z: -3.2, h: 1.7, r: 1.7 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
// smoothstep that also works when a > b
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const seaDist = (x, z) => Math.hypot(x - sea.x, z - sea.z);

function rawHeight(x, z, creek = true) {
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
  if (creek && x > 60 && z > -6) {
    // the spring's pool and the creek: a shallow channel with soft banks
    const dc = Math.min(creekDist(x, z), Math.hypot(x - SPRING.x, z - SPRING.z) - SPRING.r + 0.7);
    const tc = smooth(1.9, 0.6, dc);
    h = h * (1 - tc) + creekBed * tc;
  }
  return h;
}

// --- Roads -------------------------------------------------------------
// Each road is a list of samples about 0.1 apart with height, tangent and left normal.
function makeRoad(points, { closed = false, width = ROAD_W, name, bump = null, creek = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
  const n = Math.round(curve.getLength() / 0.104);
  const pts = (closed ? curve.getSpacedPoints(n).slice(0, -1) : curve.getSpacedPoints(n)).map((p) => ({ x: p.x, z: p.z, y: rawHeight(p.x, p.z, creek), bk: 0 }));
  const last = pts.length - 1;
  const at = (i) => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.min(last, Math.max(0, i))]);
  // smooth the height profile so it rolls gently instead of following every bump
  const ys = pts.map((p) => p.y);
  pts.forEach((p, i) => {
    let s = 0;
    for (let k = -14; k <= 14; k++) s += closed ? ys[(i + k + ys.length) % ys.length] : ys[Math.min(last, Math.max(0, i + k))];
    p.y = Math.max(0.05, s / 29);
  });
  if (bump) pts.forEach((p) => (p.y += bump(p.x, p.z)));
  pts.forEach((p, i) => {
    const a = at(i - 1), b = at(i + 1);
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz);
    p.tx = tx / l; p.tz = tz / l;
    p.nx = -p.tz; p.nz = p.tx; // left-hand normal
  });
  pts.closed = closed;
  pts.width = width;
  pts.name = name;
  return pts;
}

// The tunnel through the mountain runs straight from portal A to portal B (mountain.js builds round it)
export const TUNNEL = { a: { x: 19, z: -25.4 }, b: { x: 32, z: -27.9 } };
const lerpT = (f) => [TUNNEL.a.x + (TUNNEL.b.x - TUNNEL.a.x) * f, TUNNEL.a.z + (TUNNEL.b.z - TUNNEL.a.z) * f];

// The main road: meadow -> along the cove -> down a hairpin -> through the tunnel -> into the raceway
export const road = makeRoad([
  [-12, 3.5], [-8.5, 3.6], [-4.5, 1.6], [-0.5, -1.6], [3.5, -2.4], [7, -0.4], [9.6, 1.2], [12, 1.2],
  [15.5, 1.4], [19.2, -0.2], [22.2, -3.4], [24.6, -7.2], [26, -12],
  [25.2, -15.4], [22.2, -18.4], [18.2, -20.4], [15.7, -22.4], [15.9, -24.6], [17.4, -25.3],
  lerpT(0), lerpT(0.25), lerpT(0.5), lerpT(0.75), lerpT(1),
  [33.6, -28.2], [35.6, -28.1], [37.4, -27.6], [38.9, -27.2],
  // into the raceway: it runs straight on into the circuit's start straight
  [41.2, -27.5], [44.2, -28.2],
], { name: 'main' });
// Hilltop Raceway (ref 29): a figure-eight over four tiles. The start straight runs east and
// climbs onto a shoulder for a long, steeply banked right-hander. Off the bank, the track comes
// down over a bridge across the middle of the eight, swings left round the southern loop, flies
// over the creek on the jump, comes back north and runs under the bridge, and bends round to the
// start again.
const BANK_C = { x: 74, z: -24, r: 7.4 };
export const BRIDGE = { i: 0, low: 0, top: 0 };
// the jump along the southern straight (by x): ramp up from up0 to the lip, the gap, landing ramp
export const JUMP = { up0: 65.4, lip: 68.6, land: 71.2, down1: 75.8, h: 0.95, hl: 0.75, boost: 12, z: 8.6, y: 0, yaw: 0 };
const arcPt = (deg) => { const a = (deg * Math.PI) / 180; return [BANK_C.x + BANK_C.r * Math.sin(a), BANK_C.z - BANK_C.r * Math.cos(a)]; };
export const CROSS = { x: 69.9, z: -10.53 }; // where the eight crosses itself
export const track = makeRoad([
  [45.6, -28.35], [50.5, -28.5], [56, -28.8], [61, -29.4], [65.6, -30.6], [70, -31.3],
  arcPt(0), arcPt(35), arcPt(70), arcPt(105), arcPt(138.6), // the banked turn
  [74.4, -14.5], [CROSS.x, CROSS.z], [65.4, -6.57], [61.65, -3.27], [58.65, -0.63], // down over the bridge
  [56.9, 3.27], [58.4, 6.95], [62.08, 8.47], // round the southern loop's west end
  [66, 8.6], [70, 8.6], [74, 8.5], [76.5, 8.5], // the jump straight
  [80.25, 6.95], [81.8, 3.2], [81.8, -0.5], [80.9, -3.3], [78.3, -5.13], // up the east side
  [74.1, -7.83], [65.7, -13.23], [61.5, -15.93], [57.3, -18.6], // under the bridge
  [52.5, -20.4], [47.6, -21.4], [43.6, -22.9], [41.5, -25.4], [42.9, -27.6],
], { closed: true, width: 3.6, name: 'track', creek: false });
{
  const N = track.length, hw = track.width / 2;
  const wrap = (i) => ((i % N) + N) % N;
  const near = (x, z, ok = () => true) => {
    let best = Infinity, bi = 0;
    track.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best && ok(p)) { best = d; bi = i; } });
    return bi;
  };
  // the banked turn: the outside edge rises, about 32 degrees at its steepest
  const TAN = Math.tan((32 * Math.PI) / 180);
  track.forEach((p) => {
    const dx = p.x - BANK_C.x, dz = p.z - BANK_C.z, d = Math.hypot(dx, dz);
    if (d < BANK_C.r - 2.5 || d > BANK_C.r + 2.5) return;
    const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const w = smooth(-14, 14, deg) * smooth(140, 112, deg);
    const out = Math.sign(p.nx * dx + p.nz * dz); // which side of the track faces away from the centre
    p.bk = TAN * w * out;
  });
  // the bridge: the southbound run off the bank lifts up and over the northbound run, which dips
  // a little into a cutting to go under it
  const iUp = near(CROSS.x, CROSS.z, (p) => p.tz > 0), iDn = near(CROSS.x, CROSS.z, (p) => p.tz < 0);
  for (let k = -60; k <= 60; k++) track[wrap(iDn + k)].y -= 0.6 * Math.exp(-(((k * 0.104) / 3.2) ** 2));
  const top = track[iDn].y + 2.55;
  const base0 = track[wrap(iUp - 96)].y, base1 = track[wrap(iUp + 125)].y;
  for (let k = -96; k <= 125; k++) {
    const p = track[wrap(iUp + k)], s = k * 0.104;
    const prof = s < -3 ? base0 + (top - base0) * smooth(-10, -3, s) : s > 3 ? base1 + (top - base1) * smooth(13, 3, s) : top;
    const lift = prof - p.y;
    if (lift > 0.05) { p.y = prof; p.deck = 'bridge'; p.bk = 0; p.open = Math.abs(s) < 4.2; p.s = s; }
  }
  BRIDGE.i = iUp;
  BRIDGE.top = top;
  BRIDGE.low = iDn;
  // the jump: a ramp up, a gap over the creek, and a long landing ramp, with a boost strip on the way
  // up so the car always clears it. In the gap the samples follow the flight, for the race cars.
  const onJump = (p) => p.z > 6 && p.x > 60 && p.x < 80;
  let lipY = 0, landY = 0;
  track.forEach((p) => {
    if (!onJump(p)) return;
    if (p.x >= JUMP.up0 && p.x <= JUMP.lip) { p.y += JUMP.h * (p.x - JUMP.up0) / (JUMP.lip - JUMP.up0); p.deck = 'ramp'; lipY = p.y; }
    else if (p.x > JUMP.lip && p.x < JUMP.land) p.gap = true;
    else if (p.x >= JUMP.land && p.x <= JUMP.down1) {
      p.y += JUMP.hl * (JUMP.down1 - p.x) / (JUMP.down1 - JUMP.land);
      p.deck = 'ramp';
      p.dw = hw + 0.8 * smooth(JUMP.land + 3, JUMP.land + 0.8, p.x); // the landing flares out a bit
      if (!landY) landY = p.y;
    }
  });
  track.forEach((p) => {
    if (!p.gap) return;
    const f = (p.x - JUMP.lip) / (JUMP.land - JUMP.lip);
    p.y = lipY + (landY - lipY) * f + 3.2 * f * (1 - f);
  });
  const lip = track[near(JUMP.lip, 8.6, onJump)];
  JUMP.z = lip.z;
  JUMP.y = lipY;
  JUMP.yaw = Math.atan2(-lip.tz, lip.tx);
}
// After a lap, the exit lane peels off the start straight to the north and runs to the tile edge,
// where the next area (the backyard sandbox) will join on.
export const exitLane = makeRoad([
  [53.4, -29.25], [56.2, -29.95], [58.4, -31.4], [59.5, -33.6], [59.8, -36],
], { width: 2.8, name: 'exit' });
export const roads = [road, track, exitLane];

// Road sample index at a fraction t (0..1) of the stretch of a road inside a tile
export function roadAt(tileIx, t, r = road) {
  const tile = TILES[tileIx];
  const idx = r.map((p, i) => (inTile(tile, p.x, p.z) ? i : -1)).filter((i) => i >= 0);
  return idx[Math.round(t * (idx.length - 1))];
}

// Distance from a point to the nearest road edge (as if every road were ROAD_W wide).
// Road samples go in a coarse grid so lookups only check nearby cells.
const CELL = 2;
const grid = new Map(), tgrid = new Map(), dgrid = new Map();
const key = (gx, gz) => gx * 100003 + gz;
const put = (g, r, i) => {
  const p = r[i], k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
  if (!g.has(k)) g.set(k, []);
  g.get(k).push([r, i]);
};
roads.forEach((r) => r.forEach((p, i) => {
  put(grid, r, i);
  if (p.deck) put(dgrid, r, i);
  else if (!p.gap) put(tgrid, r, i); // the ground under a bridge, a ramp or the jump's gap is just ground
}));
const REACH = 3; // cells searched in each direction (6 units)
export function nearestRoad(x, z, g = grid) {
  let best = Infinity, bp = road[0], br = road, bi = 0;
  const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
  for (let a = -REACH; a <= REACH; a++) {
    for (let b = -REACH; b <= REACH; b++) {
      const list = g.get(key(gx + a, gz + b));
      if (!list) continue;
      for (const [r, i] of list) {
        const p = r[i];
        const d = Math.hypot(p.x - x, p.z - z) - (r.width - ROAD_W) / 2;
        if (d < best) { best = d; bp = p; br = r; bi = i; }
      }
    }
  }
  if (best === Infinity) best = 99; // far from every road
  return { d: Math.max(0, best), i: bi, p: bp, road: br };
}

// the road surface's height across a sample (the banked turn tilts it)
const surface = (p, hw, x, z) => p.y + (p.bk ? Math.max(-hw, Math.min(hw, (x - p.x) * p.nx + (z - p.z) * p.nz)) * p.bk : 0);

export function heightAt(x, z) {
  const raw = rawHeight(x, z);
  const { d, p, road: r } = nearestRoad(x, z, tgrid);
  const t = smooth(ROAD_W / 2 + 0.3, ROAD_W / 2 + 2.4, d);
  return surface(p, r.width / 2, x, z) * (1 - t) + raw * t;
}

// The raised bits of the track (the bridge and the jump's ramps): the deck under a point, if any
export function deckAt(x, z) {
  const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
  let best = Infinity, bp = null;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const list = dgrid.get(key(gx + a, gz + b));
    if (list) for (const [r, i] of list) {
      const p = r[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; bp = p; }
    }
  }
  if (!bp) return null;
  const lat = (x - bp.x) * bp.nx + (z - bp.z) * bp.nz, lon = (x - bp.x) * bp.tx + (z - bp.z) * bp.tz;
  if (Math.abs(lat) > (bp.dw || track.width / 2) || Math.abs(lon) > 0.12) return null;
  return bp;
}

// Place something beside a road: sample index, side (+1 left / -1 right), distance from centre.
export function beside(i, side, offset, r = road) {
  const p = r[i];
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
  if (x > 60 && z > -6 && y < creekBed + 0.3 && (creekDist(x, z) < 1.4 || Math.hypot(x - SPRING.x, z - SPRING.z) < SPRING.r + 0.6)) return c.copy(colors.pondBed);
  if (nearestRoad(x, z, tgrid).d < ROAD_W / 2 + 0.55) return c.copy(colors.shoulder);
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
  group.add(buildSea());
  group.add(buildRoad());
  group.add(buildPond());
  return group;
}

function buildTile(tile) {
  const group = new THREE.Group();
  let geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  geo.translate(tile.cx, 0, tile.cz);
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
  const pad = (dx, dz) => (tileAt(tile.cx + dx, tile.cz + dz) ? -0.03 : 0.45);
  const x0 = tile.cx - HALF - pad(-SIZE, 0), x1 = tile.cx + HALF + pad(SIZE, 0);
  const z0 = tile.cz - HALF - pad(0, -SIZE), z1 = tile.cz + HALF + pad(0, SIZE);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.6, z1 - z0), flat(P.plinth));
  plinth.position.set((x0 + x1) / 2, BASE_Y - 0.3, (z0 + z1) / 2);
  plinth.receiveShadow = true;
  group.add(plinth);

  return group;
}

function buildSkirt(tile) {
  const verts = [], cols = [];
  const cSoil = new THREE.Color(P.soil), cDark = new THREE.Color(P.soilDark), cRoad = new THREE.Color(P.road), cTrack = new THREE.Color(P.track);
  const top = new THREE.Color();
  const x0 = tile.cx - HALF, x1 = tile.cx + HALF, z0 = tile.cz - HALF, z1 = tile.cz + HALF;
  // only the outside edges of the world get soil sides; shared edges are hidden inside the ground
  const edges = [];
  if (!tileAt(tile.cx, tile.cz + SIZE)) edges.push((t) => [x0 + t * SIZE, z1]);
  if (!tileAt(tile.cx, tile.cz - SIZE)) edges.push((t) => [x0 + t * SIZE, z0]);
  if (!tileAt(tile.cx - SIZE, tile.cz)) edges.push((t) => [x0, z0 + t * SIZE]);
  if (!tileAt(tile.cx + SIZE, tile.cz)) edges.push((t) => [x1, z0 + t * SIZE]);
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
      const nr = nearestRoad(mx, mz);
      if (nr.d < ROAD_W / 2) top.copy(nr.road.name === 'main' ? cRoad : cTrack);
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

// A see-through block of sea filling the cove's tile (and the raceway corner the bay reaches into),
// so the sides show the water like a glass diorama (ref 4)
function buildSea() {
  const h = sea.level - (BASE_Y + 0.02);
  const ts = sea.tiles.map((i) => TILES[i]);
  const x0 = Math.min(...ts.map((t) => t.cx)) - HALF, x1 = Math.max(...ts.map((t) => t.cx)) + HALF;
  const z0 = Math.min(...ts.map((t) => t.cz)) - HALF, z1 = Math.max(...ts.map((t) => t.cz)) + HALF;
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(x1 - x0 - 0.06, h, z1 - z0 - 0.06),
    flat(P.sea, { transparent: true, opacity: 0.74, roughness: 0.2 })
  );
  water.position.set((x0 + x1) / 2, BASE_Y + 0.02 + h / 2, (z0 + z1) / 2);
  water.name = 'sea';
  water.receiveShadow = true;
  return water;
}

// A strip along a road between two sideways offsets (a < b), lifted a little above the ground
export function band(r, a, b, lift, from = 0, to = r.length - 1) {
  const v = [];
  const n = r.length;
  for (let i = from; i < to + (r.closed && to === n - 1 ? 1 : 0); i++) {
    const p = r[i % n], q = r[(i + 1) % n];
    if (p.gap || q.gap) continue; // nothing over the jump's gap
    const pa = [p.x + p.nx * a, p.y + lift + a * (p.bk || 0), p.z + p.nz * a], pb = [p.x + p.nx * b, p.y + lift + b * (p.bk || 0), p.z + p.nz * b];
    const qa = [q.x + q.nx * a, q.y + lift + a * (q.bk || 0), q.z + q.nz * a], qb = [q.x + q.nx * b, q.y + lift + b * (q.bk || 0), q.z + q.nz * b];
    v.push(...pb, ...pa, ...qa, ...pb, ...qa, ...qb);
  }
  return v;
}

export function stripMesh(verts, color, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, flat(color, { side: THREE.DoubleSide, ...extra }));
  m.receiveShadow = true;
  return m;
}

function buildRoad() {
  const group = new THREE.Group();
  for (const r of roads) {
    const hw = r.width / 2;
    const race = r.name !== 'main';
    group.add(stripMesh(band(r, -hw, hw, r.name === 'track' ? 0.045 : r.name === 'exit' ? 0.043 : 0.04), race ? P.track : P.road, { roughness: 0.85 }));
    if (race) continue; // the track and exit lane get curbs, edge lines and arrows instead (raceway.js)
    const dashes = [];
    for (let i = 4; i < r.length - 30; i += 9) dashes.push(...band(r, -0.07, 0.07, 0.06, i, i + 4)); // stops before it joins the track
    group.add(stripMesh(dashes, P.roadLine));
  }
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
