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
  // Lantern Ridge: the notch west of the mountain and a strip down the whole west side of the board
  // (so the board stays one rectangle), for a mountain with a drift road over it
  { ix: 7, cx: 0, cz: -24, name: 'Lantern Ridge' },
  { ix: 8, cx: -24, cz: -24, name: 'Lantern Ridge' },
  { ix: 9, cx: -24, cz: 0, name: 'Lantern Ridge' },
  // two back rows, along the whole back edge: one big snowy mountain over the two tiles behind
  // Lantern Ridge, Lava Island over the two east of the jungle, the desert canyon in the back-right
  // corner, and for now plain grass and rock
  { ix: 10, cx: -24, cz: -48, name: 'Snowy Peaks' },
  { ix: 11, cx: 0, cz: -48, name: 'Back Country' },
  { ix: 12, cx: 24, cz: -48, name: 'Lava Island' },
  { ix: 13, cx: 48, cz: -48, name: 'Desert Canyon' },
  { ix: 14, cx: 72, cz: -48, name: 'Desert Canyon' },
  { ix: 15, cx: -24, cz: -72, name: 'Snowy Peaks' },
  { ix: 16, cx: 0, cz: -72, name: 'Back Country' },
  { ix: 17, cx: 24, cz: -72, name: 'Lava Island' },
  { ix: 18, cx: 48, cz: -72, name: 'Desert Canyon' },
  { ix: 19, cx: 72, cz: -72, name: 'Desert Canyon' },
  // the Sky Fair: a column of four tiles down the whole east side (so the board stays one rectangle),
  // a sea of cloud with floating islands, a raceway over them and a fair on the biggest
  { ix: 20, cx: 96, cz: 0, name: 'Sky Fair' },
  { ix: 21, cx: 96, cz: -24, name: 'Sky Fair' },
  { ix: 22, cx: 96, cz: -48, name: 'Sky Fair' },
  { ix: 23, cx: 96, cz: -72, name: 'Sky Fair' },
];
// where the back rows start (Lantern Ridge and the rest of the old board are south of them)
export const BACK_Z = -36;
export const BACK2_Z = -60;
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
  // the back row: for now plain grass and rock, gently rolling
  { x: 21, z: -51, h: 1.6, r: 5 },
  { x: 33, z: -56, h: 2.4, r: 5 },
  { x: 47, z: -47, h: 1.2, r: 6 },
  { x: 64, z: -55, h: 2.0, r: 5.5 },
  { x: 78, z: -45, h: 1.5, r: 4.5 },
  { x: 3, z: -50, h: 1.0, r: 4 },
  // and the second back row
  { x: 9, z: -73, h: 1.3, r: 5 },
  { x: 22, z: -79, h: 2.2, r: 5 },
  { x: 36, z: -67, h: 1.3, r: 6 },
  { x: 52, z: -77, h: 2.0, r: 5.5 },
  { x: 66, z: -66, h: 1.4, r: 5 },
  { x: 80, z: -78, h: 1.6, r: 4.5 },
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

// Lantern Ridge's mountain: a heightfield massif over the west strip and the notch. Its mask is
// exactly zero over the meadow and the Mountain Pass tile, so those tiles keep their shape.
const RIDGE = [
  { x: -21, z: -29, h: 12.6, r: 9.5 }, // the main massif behind the summit
  { x: -24, z: -32.5, h: 6.6, r: 3.8 }, // and its peak
  { x: -16.5, z: -33, h: 3.6, r: 3.2 }, // a second, lower peak beside it
  { x: -11, z: -35.5, h: 7.0, r: 4.2 }, // the col the summit road runs out through
  { x: -31, z: -15, h: 4.6, r: 6.5 }, // the western shoulder the hairpins climb
  { x: -7.5, z: -27.5, h: 7.0, r: 5.5 }, // the ridge the downhill run comes off
  { x: -3.5, z: -23, h: 5.4, r: 4.2 }, // and the spur it runs down
  { x: 2.5, z: -20.5, h: 4.8, r: 3.8 },
  { x: 7, z: -23.5, h: 3.3, r: 3.4 },
  { x: 2, z: -33.5, h: 2.4, r: 4 },
  { x: -33, z: -31, h: 5.4, r: 5 },
];
// Snowy Peaks: one big mountain over the two back-row tiles behind Lantern Ridge. A steep core
// with a long summit ridge and three peaks, and the snow road wrapped round its outside (cut into
// the mountain above the road, built out below it). Its east face, towards the rest of the board,
// has the chalet's ledge and the frozen waterfall. The range carries on east along the back edge
// as a long ridge (its tail) to a huge carved monster head, and a pirate smugglers' cave runs
// right through it, from a cave mouth at the mountain's north-east foot out of the head's mouth.
const MTN = { x: -25.1, z: -61.1, ax: 5.2, az: 15.5, rc: 4.5 }; // its core: a rounded rectangle
export const mtnD = (x, z) => {
  const qx = Math.abs(x - MTN.x) - (MTN.ax - MTN.rc), qz = Math.abs(z - MTN.z) - (MTN.az - MTN.rc);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - MTN.rc;
};
const MTN_PEAKS = [
  { x: -25, z: -64.5, h: 8, r: 4.5 }, // the summit
  { x: -24.5, z: -52, h: 3.5, r: 3.5 },
  { x: -25.5, z: -73, h: 4.5, r: 3.5 },
];
// the snow road round it: from the top of the col (Lantern Ridge's summit road) west along the
// south face, up the west side, east along the back and down round the north-east corner to the
// edge of the next tile, still high up ([x, z, height])
export const RING = [
  [-18.5, -39.4, 10.4], [-22.5, -41.6, 10.6], [-27.5, -42.3, 10.9], [-31.3, -44.4, 11.1], [-33.1, -48.6, 11.2],
  [-33.2, -55, 11.0], [-32.7, -61, 10.6], [-33.2, -67, 10.1], [-32.8, -73, 9.6], [-31.3, -77.9, 9.2],
  [-27.4, -79.9, 8.8], [-22.4, -80, 8.4], [-18.5, -78.7, 8.0], [-16.6, -75, 7.6], [-16.9, -71.2, 7.2], [-15.0, -68.4, 6.8], [-12, -67.5, 6.5],
];
{
  // an even grade down from the west side to where it leaves the mountain
  const k0 = 4, c = [0];
  for (let k = k0 + 1; k < RING.length; k++) c.push(c[c.length - 1] + Math.hypot(RING[k][0] - RING[k - 1][0], RING[k][1] - RING[k - 1][1]));
  const y0 = RING[k0][2], C = c[c.length - 1];
  for (let k = k0 + 1; k < RING.length; k++) RING[k][2] = y0 + (5.3 - y0) * (c[k - k0] / C);
}
// Past the mountain it carries on down the outside of the range, winding out across the grass and
// back, slowly turning from snow to jungle, to meet the cave road coming out of the monster head's
// mouth (at JOIN), and on together as one jungle road over a rope bridge to the next tile's edge
export const JOIN = { x: 7.6, z: -58.6, y: 0.72 };
const OUT = [
  [-9.8, -64.6], [-7.3, -62.6], [-5.9, -59.6], [-6.7, -56.4], [-7.9, -53.4], // (icy S-curves below the mountain's corner)
  [-7.6, -50.6], [-5.4, -47.4], [-1.8, -46.6], [1.2, -48.4], [2.4, -52.0], [3.4, -55.6], [5.2, -58.2], [JOIN.x, JOIN.z],
];
{
  // (an even grade down to the meeting point)
  const c = [0];
  let [px, pz] = RING[RING.length - 1];
  for (const [x, z] of OUT) { c.push(c[c.length - 1] + Math.hypot(x - px, z - pz)); px = x; pz = z; }
  const y0 = RING[RING.length - 1][2], C = c[c.length - 1];
  OUT.forEach((q, k) => q.push(y0 + (JOIN.y - y0) * (c[k + 1] / C)));
}
// From the meeting point the jungle road winds on through the jungle: a bump down the east side,
// over the rope bridge, a dip through the ferns, round a hairpin, through the old temple's archway,
// over the stream (a splash across the road), round another hairpin and over one more bump to the
// barrier at the tile's edge (Lava Island, later). Heights here give it its dips and bumps.
const JUNGLE = [
  [9.4, -57.6, 0.74], [9.5, -55.4, 1.08], [8.6, -53.6, 0.86], [7.4, -51.6, 0.8], [6.3, -49.6, 0.8], // down the east side and over the bridge
  [5.6, -47.2, 0.95], [4.2, -44.8, 0.42], [2.4, -42.8, 0.78], [1.1, -40.4, 0.72], // a dip, and round the first hairpin
  [2.9, -38.5, 0.7], [5.4, -39.4, 0.74], [7.6, -39.0, 0.6], // through the temple's archway, to the splash
  [9.0, -40.6, 0.5], [9.3, -42.9, 0.92], [9.81, -44.41, 0.72], [10.57, -44.99, 0.64], [11.6, -45.2, 0.62], // round the second hairpin and over a bump to the end
];
const OUT_ALL = [RING[RING.length - 1], ...OUT, ...JUNGLE];
// the ravine the rope bridge crosses: a little gorge with a stream at the bottom
export const RAVINE = { a: [6.9, -51.55], b: [9.0, -51.05], bed: -1.5, water: -1.12 };
// The jungle's stream: a waterfall off a mossy cliff in the tile's front corner falls into a pool,
// and the stream runs from it across the jungle road (a splash), past the temple into a lily pond
// and on down into the gorge over its edge
export const JWATER = {
  cliff: { x: 11.35, z: -36.95 }, pool: { x: 10.85, z: -37.85, r: 0.55 }, pond: { x: 6.95, z: -43.6, r: 0.55 },
  stream: [[10.85, -37.85], [10.3, -38.5], [9.4, -39.5], [8.4, -40.6], [7.3, -41.9], [7.0, -42.9], [6.95, -43.6], [7.2, -44.6], [7.5, -45.7], [8.3, -46.9], [9.3, -47.7], [9.95, -48.45]],
  w: 0.3,
};
const segDist = (x, z, ax, az, bx, bz) => {
  const ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
};
export function streamDist(x, z) {
  const S = JWATER.stream;
  let d = Infinity;
  for (let k = 0; k < S.length - 1; k++) d = Math.min(d, segDist(x, z, S[k][0], S[k][1], S[k + 1][0], S[k + 1][1]));
  return d;
}
export const ravineDist = (x, z) => {
  const [ax, az] = RAVINE.a, [bx, bz] = RAVINE.b, ex = bx - ax, ez = bz - az;
  const t = clamp01(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez));
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
};
// --- Lava Island (the two back-row tiles east of the jungle) -----------------------------------------
// A dark rocky island in a moat of glowing lava, ringed by a rocky shore along the tiles' edges (so
// they meet their neighbours level). The jungle road comes in over a little stone bridge, winds
// across the island's flat north end and spirals up round the volcano to a summit plaza on its
// shoulder; a second road (the desert road, for later) forks off at its foot and crosses the moat
// to the east edge, behind a barrier.
export const ISLAND = { x0: 12, x1: 36, z0: -84, z1: -36 };
export const inIsland = (x, z) => x > ISLAND.x0 && x < ISLAND.x1 && z < ISLAND.z1;
export const LAVA = { y: -0.42, bed: -1.15, plain: 0.62 };
export const VOLC = { x: 23.6, z: -66.6, ax: 8.2, az: 12.8, h: 11.6, crater: 0.24, dip: 1.5 };
const PLAIN = { x: 25.6, z: -47.4, ax: 9.0, az: 7.6 };
export const volcRho = (x, z) => Math.hypot((x - VOLC.x) / VOLC.ax, (z - VOLC.z) / VOLC.az);
const volcAt = (rho, th) => [VOLC.x + VOLC.ax * rho * Math.cos(th), VOLC.z + VOLC.az * rho * Math.sin(th)];
// the cone's height over the plain: straight sides up to the crater's rim, a bowl inside it
export const coneH = (rho) => {
  const c = VOLC.crater;
  if (rho >= 1) return 0;
  if (rho > c) return VOLC.h * (1 - rho);
  return VOLC.h * (1 - c) - VOLC.dip * (1 - (rho / c) ** 2);
};
// the lava rivers down its sides (angles round the cone), from the rim to the moat
export const LAVA_RIVERS = [30, -60, -165].map((a) => (a * Math.PI) / 180);
export function riverDist(x, z) {
  const dx = (x - VOLC.x) / VOLC.ax, dz = (z - VOLC.z) / VOLC.az, rho = Math.hypot(dx, dz), th = Math.atan2(dz, dx);
  if (rho < VOLC.crater + 0.02 || rho > 1.12) return 99;
  let d = 99;
  for (const a of LAVA_RIVERS) {
    const da = Math.atan2(Math.sin(th - a), Math.cos(th - a));
    // (in metres across the slope, roughly: the cone's radius there times the angle)
    const r = rho * Math.hypot(VOLC.ax * Math.sin(a), VOLC.az * Math.cos(a));
    d = Math.min(d, Math.abs(da) * r + 0.25 * Math.sin(rho * 14 + a)); // (wiggling a little)
  }
  return d;
}
// the spiral road: from the foot of the cone (front-east) clockwise right round it and up to the
// plaza on its front shoulder, overlooking the board
export const SPIRAL = { th0: (50 * Math.PI) / 180, sweep: (290 * Math.PI) / 180, rho0: 1.0, rho1: 0.55 };
// (it climbs evenly: the cone's radius shrinks in step with the distance driven, not the angle, and
// the road is level with the cone's slope across it, so the slope always rises on the inside)
const SPIRAL_N = 16;
const SPIRAL_PTS = (() => {
  const F = 400, fine = [];
  let L = 0, px = 0, pz = 0;
  for (let k = 0; k <= F; k++) {
    const u = k / F, th = SPIRAL.th0 - SPIRAL.sweep * u;
    // (first pass: the path at a radius that shrinks with the angle, to measure it)
    const [x, z] = volcAt(SPIRAL.rho0 + (SPIRAL.rho1 - SPIRAL.rho0) * u, th);
    if (k) L += Math.hypot(x - px, z - pz);
    fine.push({ th, L }); px = x; pz = z;
  }
  return Array.from({ length: SPIRAL_N + 1 }, (_, j) => {
    const want = (L * j) / SPIRAL_N, q = fine.find((f) => f.L >= want - 1e-6) || fine[F];
    const f = q.L / L, rho = SPIRAL.rho0 + (SPIRAL.rho1 - SPIRAL.rho0) * f;
    const [x, z] = volcAt(rho, q.th);
    return [x, z, LAVA.plain + coneH(rho)];
  });
})();
// the summit plaza: a flat round terrace just past the spiral's end
const plazaTh = SPIRAL.th0 - SPIRAL.sweep - (8 * Math.PI) / 180;
export const PLAZA = { x: volcAt(0.53, plazaTh)[0], z: volcAt(0.53, plazaTh)[1], r: 2.9, y: SPIRAL_PTS[SPIRAL_N][2] };
// from the jungle's edge: over the stone bridge, across the island's north end with a couple of bumps
// and bends (room to slide), to the foot of the spiral
const ISLAND_PTS = [
  [12.7, -45.32, 0.64], [14.3, -45.5, 0.68], [16.1, -45.75, 0.72], // the stone bridge over the moat
  [18.2, -46.7, 0.85], [20.3, -46.1, 1.02], [22.3, -46.6, 0.8], [24.0, -48.4, 0.92], [25.4, -50.8, 0.74], [26.9, -53.2, 0.7],
  ...SPIRAL_PTS.slice(1),
  [PLAZA.x, PLAZA.z, PLAZA.y], // and into the plaza, to its middle
];
// The back of Mountain Pass's mountain: a rocky foothill ridge all along it (where its rock meets the
// ground), from the hill at one end to the hill at the other, falling away on the far side down into
// Lava Island's plain. So the mountain and the volcano's island read as one range, instead of the
// mountain standing with its back in the lava. (In the tunnel's frame, like mountain.js: s along the
// tunnel from portal A, v away from the viewer; the mountain's rock meets the ground at v = 8.6.)
const MBACK = (() => { const ax = 19, az = -25.4, ex = 32 - ax, ez = -27.9 - az, len = Math.hypot(ex, ez); return { ax, az, dx: ex / len, dz: ez / len, len }; })();
export function backApron(x, z) {
  const ox = x - MBACK.ax, oz = z - MBACK.az;
  const s = ox * MBACK.dx + oz * MBACK.dz, v = ox * MBACK.dz - oz * MBACK.dx;
  if (v < 5.4 || v > 19 || s < -7 || s > MBACK.len + 7) return -9; // (nothing here: below everything)
  const ends = smooth(-6.5, -1.2, s) * smooth(MBACK.len + 6.5, MBACK.len + 1.2, s);
  if (ends <= 0) return -9;
  const crest = 9.0 + 0.45 * Math.sin(s * 0.8 + 0.6);
  const top = 2.35 + 0.55 * Math.sin(s * 0.72 + 1.1) + 0.3 * Math.sin(s * 1.9 + 0.3);
  const foot = crest + 5.0 + 1.4 * Math.sin(s * 0.55 + 2.0) + 0.5 * Math.sin(s * 1.7);
  let h;
  if (v < crest) h = top * smooth(crest - 3.4, crest, v);
  else if (v < foot) {
    // down the far side: craggy, in a couple of rough steps, to the plain's level at its foot
    const u = (v - crest) / (foot - crest);
    h = LAVA.plain + (top - LAVA.plain) * (1 - u) ** 1.3 + 0.28 * Math.sin(x * 1.7 + z * 0.9) * Math.cos(z * 1.3 - x * 0.5) * u * (1 - u) * 4;
  } else h = LAVA.plain - (LAVA.plain - LAVA.bed) * smooth(foot, foot + 1.3, v); // (and into the lava, where there is any)
  return h * ends + (LAVA.bed - 0.6) * (1 - ends); // (at its ends it sinks away below the ground)
}
// how much wider Lava Island's rocky shore is here: tongues of black rock reaching out into the lava
// in a wavy line, instead of a straight rim along the tiles' edges (none by the roads, where the
// moat and its bridges stay as they were)
const SHORE_ROADS = [[[12.7, -45.32], [16.1, -45.75]], [[30.8, -62.5], [36, -65.1]], [[37.9, -65.75], [28.6, -73.5]]];
function shoreWave(x, z) {
  // (it also comes in closer than it was in places, where the lava laps nearer the edge)
  const w = Math.max(-1.1, Math.min(1.7, 0.2 + 0.95 * Math.sin(x * 0.41 + z * 0.37) + 0.55 * Math.sin(z * 1.07 - x * 0.63 + 1.3) + 0.3 * Math.sin(x * 2.3 - z * 1.9)));
  let d = Infinity;
  for (const [[ax, az], [bx, bz]] of SHORE_ROADS) d = Math.min(d, segDist(x, z, ax, az, bx, bz));
  for (let k = 0; k < ISLAND_PTS.length - 1 && d > 2.8; k++) d = Math.min(d, segDist(x, z, ISLAND_PTS[k][0], ISLAND_PTS[k][1], ISLAND_PTS[k + 1][0], ISLAND_PTS[k + 1][1]));
  return w * smooth(2.8, 5.2, d);
}
// the island's ground (before the roads): lava moat, flat rock, the cone, the plaza's shelf
function islandHeight(x, z, outside) {
  const rv = volcRho(x, z), rp = Math.hypot((x - PLAIN.x) / PLAIN.ax, (z - PLAIN.z) / PLAIN.az);
  const land = Math.max(smooth(1.13, 0.96, rv), smooth(1.12, 0.95, rp));
  const rock = 0.12 * Math.sin(x * 1.7 + z * 0.6) * Math.cos(z * 1.3 - x * 0.4) + 0.08 * Math.sin(x * 3.1 - z * 2.3);
  let h = LAVA.bed + (LAVA.plain + rock * land - LAVA.bed) * land + coneH(rv);
  // the cone's craggy layers (but not on the crater's rim)
  if (rv < 1 && rv > VOLC.crater + 0.04) h += 0.22 * Math.sin(rv * 31) * smooth(1, 0.85, rv);
  // the lava rivers' channels
  const dr = riverDist(x, z);
  if (dr < 0.9) h -= 0.42 * smooth(0.9, 0.3, dr) * smooth(VOLC.crater, VOLC.crater + 0.06, rv);
  // the plaza's shelf: cut back into the cone behind it, built up in front
  const dp = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  if (dp < PLAZA.r + 1.8) h = h > PLAZA.y ? h + (PLAZA.y - h) * smooth(PLAZA.r + 0.55, PLAZA.r + 0.15, dp) : h + (PLAZA.y - h) * smooth(PLAZA.r + 1.8, PLAZA.r + 0.2, dp);
  // the rocky shore all round the tiles' edges, meeting the ground next door level
  const db = Math.min(x - ISLAND.x0, ISLAND.x1 - x, z - ISLAND.z0, ISLAND.z1 - z);
  const w = db < 8.5 ? shoreWave(x, z) : 0;
  const shore = Math.max(0.3, outside) + 0.25 * Math.sin(x * 0.9 + z * 1.1) + w * (0.06 + 0.07 * Math.sin(x * 2.1 + z * 1.6));
  const ts = smooth(2.3 + w, Math.max(0.3, 0.55 + w * 0.5), db);
  return Math.max(h * (1 - ts) + (db < 0.55 ? outside : shore) * ts, backApron(x, z));
}
// --- The Sky Fair (the east column: tiles 20 to 23) ---------------------------------------------
// The land stops at the column's west edge in a cliff of soil, and beyond it lies a soft sea of cloud
// far below, with floating islands standing up out of it (their rocky sides vanish down into the
// cloud). The raceway runs over the islands and bridges between them; the fair is on the biggest.
export const SKY = { x0: 84, x1: 108, z0: -84, z1: 12, cloud: -1.55 };
export const inSky = (x, z) => x > SKY.x0;
// the islands: an ellipse each (rotated by a), with a flat top at y and a ragged outline
// (they step up like stairs from the harbor: A, then B, then the fair at the top; then down again by C to
// the north island and the trestle. The trophy's island, highest of all, isn't one of these: it floats
// on its own over A, up the spire's road; see SKY_SPIRE below. The little drifting ones are in sky.js.)
export const SKY_ISLES = [
  // the five the road runs over (A to C are named in the road below), from the harbor to the desert
  { x: 91.8, z: 2.3, rx: 7.5, rz: 4.7, a: 0.78, y: 1.2 }, // A: the pier island, where the road comes in from the harbor
  { x: 99.4, z: -10.5, rx: 3.5, rz: 3.7, a: 0.2, y: 2.4 }, // B: between the rope bridge and the glass bridge
  { x: 97.2, z: -28.4, rx: 9.6, rz: 8.8, a: 0.1, y: 3.6 }, // the fair
  { x: 90.6, z: -40.6, rx: 2.9, rz: 2.8, a: 0.3, y: 3.0 }, // C: a little one between the fair and the north island
  { x: 96.4, z: -60.6, rx: 10.0, rz: 13.2, a: 0.04, y: 2.5 }, // the north island: the jump's landing, the banked loop, the trestle down to the desert
];
// how far inside an island a point is (below 1: on it), and the island
export function skyIsle(x, z) {
  let best = 9, isle = null;
  for (const k of SKY_ISLES) {
    const dx = x - k.x, dz = z - k.z, c = Math.cos(k.a), s = Math.sin(k.a);
    const u = (dx * c - dz * s) / k.rx, v = (dx * s + dz * c) / k.rz;
    const th = Math.atan2(v, u);
    const q = Math.hypot(u, v) * (1 + 0.07 * Math.sin(th * 5 + k.x) + 0.04 * Math.sin(th * 9 + k.z));
    if (q < best) { best = q; isle = k; }
  }
  return { q: best, isle };
}
// the cloud sea's soft billows
export const cloudTop = (x, z) => SKY.cloud + 0.22 * Math.sin(x * 0.7 + z * 0.3) * Math.cos(z * 0.6 - x * 0.2) + 0.12 * Math.sin(x * 1.5 - z * 1.1);
function skyHeight(x, z, edge) {
  const { q, isle } = skyIsle(x, z);
  let h = cloudTop(x, z);
  if (q < 1.12) {
    // a flat top with gentle lumps (rising a little at the rim), then rocky sides straight down
    const top = isle.y + 0.08 * Math.sin(x * 1.3 + z * 0.8) + 0.12 * smooth(0.7, 0.98, q);
    h = Math.max(h, q < 1 ? top : top - (top - SKY.cloud + 0.8) * smooth(1.0, 1.12, q));
  }
  // (the land's own edge: its ground drops away in a cliff just inside the column)
  const e = smooth(SKY.x0, SKY.x0 + 1.1, x);
  return edge * (1 - e) + h * e;
}

// --- The desert canyon (the back-right corner: tiles 13, 14, 18 and 19) ---------------------------
// Warm sand with soft dunes, big flat-topped mesas of red rock with stepped faces, and a deep
// crack (the canyon gap) running from near the back edge down to a mouth where its floor comes
// up to the sand: the rally road jumps it, and the bypass goes round its mouth.
export const CANYON = { x0: 36, x1: 84, z0: -84, z1: -36 };
export const inCanyon = (x, z) => x >= CANYON.x0 && x <= CANYON.x1 && z < CANYON.z1;
export const MESAS = [
  { x: 78.6, z: -80.4, rx: 7.6, rz: 4.4, a: 0.12, h: 6.8 }, // the wall in the back-right corner
  { x: 83.6, z: -64.5, rx: 3.6, rz: 8.2, a: 0.0, h: 5.4 }, // along the east edge (and on past it, so there's no gap)
  { x: 65.4, z: -56.6, rx: 4.5, rz: 4.1, a: 0.35, h: 5.6 }, // the butte in the middle of the loop
  { x: 40.0, z: -79.4, rx: 4.5, rz: 4.9, a: -0.2, h: 6.4 }, // west of the canyon gap
  { x: 57.4, z: -81.2, rx: 5.4, rz: 3.6, a: 0.12, h: 5.8 }, // east of the gap, at the back
  { x: 41.8, z: -45.2, rx: 3.3, rz: 2.7, a: 0.45, h: 2.9, gone: true }, // (a little one at the front: worn down into the dunes' ruins, see dunes.js)
  { x: 82.6, z: -43.0, rx: 3.0, rz: 3.4, a: 0.0, h: 3.6 },
];
export const CRACK = { x: 49, z0: -82.5, z1: -58.5, top: 3.0, deep: -2.2 };
export const crackX = (z) => CRACK.x + 0.7 * Math.sin((z + 67.2) * 0.3);
const crackW = (z) => CRACK.top * smooth(-83.2, -80.4, z);
// how far inside a mesa's footprint a point is (below 1: on top of it)
export function mesaQ(m, x, z) {
  const c = Math.cos(m.a), s = Math.sin(m.a), dx = x - m.x, dz = z - m.z;
  const u = (dx * c - dz * s) / m.rx, v = (dx * s + dz * c) / m.rz;
  const q = Math.pow(u ** 4 + v ** 4, 0.25);
  return q * (1 + 0.045 * Math.sin(Math.atan2(v, u) * 5 + m.x));
}
const sandBase = (x, z) => 0.72 + 0.16 * Math.sin(x * 0.31 + z * 0.17) + 0.12 * Math.sin(z * 0.43 - x * 0.21);
export function mesaHeight(x, z) {
  let top = 0;
  for (const m of MESAS) {
    if (m.gone) continue;
    const q = mesaQ(m, x, z);
    if (q > 1.45) continue;
    // a talus skirt, then stepped faces: ledges and tall flat cliffs, so the faces are big and calm
    const f = smooth(1.42, 0.98, q);
    const hgt = m.h * f + (q < 1 ? 0.12 * Math.sin(x * 0.9 + z * 0.7) : 0);
    const STEP = 1.45, t = hgt / STEP, k = Math.floor(t);
    top = Math.max(top, STEP * (k + smooth(0.5, 0.92, t - k)));
  }
  return top;
}
// --- The dunes: a second, compact road through the sand in the canyon's front-left corner -----------
// It leaves the rally road just past the start banner, goes over three dune crests (the first a
// proper hop off a sharp lip, with a long flat landing in the dip beyond), past an oasis in that dip,
// through a sand-filled archway in the ruins where the little front mesa was, and sweeps down the
// last crest to meet the bypass on its way to Lava Island. The crests are part of the ground here;
// dunes.js dresses them (ripples, palms, the ruins).
export const DUNE_PTS = [
  [61.42, -42.96], [60.5, -45.0], [59.0, -46.4], [57.2, -46.95], [55.2, -47.1], [51.5, -47.25], [48.2, -47.3], [45.2, -47.35],
  [42.9, -47.95], [41.95, -49.35], [41.6, -51.4], [41.6, -53.7], [41.6, -56.0], [41.45, -58.2], [41.335, -59.412],
];
// each crest: a ridge across the road at `at`, h high, rising over w1 (the windward side, the way you
// come from the canyon) and falling over w2; full height out to `full` either side of the road
// (left, right), then easing away over `fall`. The hop's lip is sharp (a slip face beyond it).
export const DUNES = {
  crests: [
    { at: [55.4, -47.1], h: 1.4, w1: 4.0, w2: 5.0, hop: true, L: [2.4, 3.6], R: [1.6, 3.0] },
    { at: [44.6, -47.4], h: 1.2, w1: 3.4, w2: 3.0, L: [2.0, 3.2], R: [2.0, 3.2] }, // (in the archway: the sand drifted through it)
    { at: [41.75, -50.6], h: 1.4, w1: 3.0, w2: 4.2, L: [1.2, 2.8], R: [2.0, 3.4] },
  ],
  pool: { x: 50.4, z: -43.3, r: 1.3 },
  mounds: [[41.2, -44.3, 0.45, 1.6]], // (the sand heaped round the sphinx's head)
};
{
  const curve = new THREE.CatmullRomCurve3(DUNE_PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const pts = curve.getSpacedPoints(600);
  for (const c of DUNES.crests) {
    let b = 0, bd = Infinity;
    pts.forEach((p, i) => { const d = (p.x - c.at[0]) ** 2 + (p.z - c.at[1]) ** 2; if (d < bd) { bd = d; b = i; } });
    const t = curve.getTangentAt(b / 600);
    const l = Math.hypot(t.x, t.z);
    Object.assign(c, { x: pts[b].x, z: pts[b].z, ux: t.x / l, uz: t.z / l, nx: -t.z / l, nz: t.x / l });
  }
}
// a crest's height at s along the road from its top (and t across), and its shape
export const duneProfile = (c, s) => {
  if (s < -c.w1 || s > c.w2) return 0;
  if (c.hop) return s < 0 ? Math.pow((s + c.w1) / c.w1, 1.25) : (1 - s / c.w2) ** 2;
  return 0.5 * (1 + Math.cos((Math.PI * s) / (s < 0 ? c.w1 : c.w2)));
};
const inDunes = (x, z) => x > 36.5 && x < 62.5 && z < -40.5 && z > -57;
export function duneHeight(x, z) {
  if (!inDunes(x, z)) return 0;
  let h = 0;
  for (const c of DUNES.crests) {
    const dx = x - c.x, dz = z - c.z, t = dx * c.nx + dz * c.nz;
    const [full, fall] = t > 0 ? c.L : c.R, at = Math.abs(t);
    if (at > full + fall) continue;
    const s = dx * c.ux + dz * c.uz - 0.035 * t * t; // (a crescent: its horns trail away downwind)
    h = Math.max(h, c.h * duneProfile(c, s) * smooth(full + fall, full, at));
  }
  for (const [mx, mz, mh, mr] of DUNES.mounds) h += mh * Math.exp(-((x - mx) ** 2 + (z - mz) ** 2) / (mr * mr));
  return h * smooth(36.2, 40.4, x); // (easing down to Lava Island's rocky border in the west)
}
// the oasis pool: a hollow in the sand (dunes.js puts its water in)
export function poolDip(x, z) {
  const P0 = DUNES.pool, d = Math.hypot(x - P0.x, z - P0.z);
  return d > P0.r + 1.4 ? 0 : 0.85 * smooth(P0.r + 1.4, P0.r - 0.6, d);
}
// --- The foothills east of Mountain Pass's mountain -------------------------------------------------
// The mountain no longer stops in a sheer end with flat grass beyond it: a chain of foothills and
// rocky spurs runs on from its east end, across the strip between the start straight and the back
// row. Towards Lava Island they're dark basalt and ash with glowing cracks, and one spur runs on
// north into the island's rocky border; towards the desert they warm into banded sandstone ridges and
// little stepped mesas like the canyon's. Rock, not
// road: the car drives round their feet (their skirts are gentle, their bodies solid).
// (crag: a rounded rocky lump; mesa: flat-topped, in steps)
export const FOOTHILLS = [
  { x: 32.0, z: -33.6, rx: 2.2, rz: 2.6, a: 0.19, h: 5.5, kind: 'crag' }, // against the mountain's end, where its rock hood slopes down into it
  { x: 34.4, z: -32.1, rx: 1.4, rz: 1.4, a: 0.19, h: 4.6, kind: 'crag' }, // (half burying the tunnel's rock arch)
  { x: 34.9, z: -35.4, rx: 2.3, rz: 2.0, a: 0.3, h: 3.5, kind: 'crag' },
  { x: 34.6, z: -39.2, rx: 1.7, rz: 2.4, a: 0.12, h: 2.6, kind: 'crag' }, // on north into the island's border
  { x: 38.4, z: -34.5, rx: 2.5, rz: 1.8, a: 0.15, h: 2.9, kind: 'crag' }, // where the basalt turns to sandstone
  { x: 43.0, z: -34.8, rx: 2.7, rz: 1.65, a: -0.05, h: 2.5, kind: 'mesa' },
  { x: 47.7, z: -35.0, rx: 2.3, rz: 1.55, a: 0.1, h: 1.9, kind: 'mesa' },
  { x: 51.6, z: -34.7, rx: 2.0, rz: 1.45, a: -0.1, h: 1.5, kind: 'mesa' },
  { x: 54.5, z: -35.5, rx: 1.35, rz: 1.15, a: 0, h: 1.05, kind: 'crag' },
];
const SPUR_BODY = 1.28, SPUR_SKIRT = 1.5, SPUR_SOLID = 1.36;
const nearSpurs = (x, z) => x > 28.5 && x < 57.5 && z < -29 && z > -43.5;
// how much higher the ground is here for the foothills, and how warm (0: basalt, 1: sandstone)
export function spurHeight(x, z) {
  if (!nearSpurs(x, z)) return 0;
  let top = 0;
  for (const m of FOOTHILLS) {
    const q = mesaQ(m, x, z);
    if (q > SPUR_SKIRT) continue;
    let hh = 0.32 * smooth(SPUR_SKIRT, SPUR_BODY, q); // (a gentle skirt of scree round its foot)
    if (q < SPUR_BODY) {
      if (m.kind === 'mesa') {
        const hgt = m.h * smooth(SPUR_BODY, 0.9, q), STEP = 0.95, t = hgt / STEP, k = Math.floor(t);
        hh = Math.max(hh, STEP * (k + smooth(0.45, 0.9, t - k)) + (q < 0.9 ? 0.06 * Math.sin(x * 1.1 + z * 0.8) : 0));
      } else {
        const u = q / SPUR_BODY;
        hh = Math.max(hh, m.h * (1 - u ** 1.7) + 0.22 * Math.sin(x * 1.9 + z * 1.3) * Math.cos(z * 1.7 - x * 0.8) * (1 - u));
      }
    }
    top = Math.max(top, hh);
  }
  return top;
}
export const spurWarm = (x, z) => clamp01(smooth(37.2, 42.4, x + 0.8 * Math.sin(z * 0.9 + x * 0.3)) - smooth(-37.2, -40, z) * smooth(38, 36, x));
export const spurIn = (x, z) => { let q = 9; if (nearSpurs(x, z)) for (const m of FOOTHILLS) q = Math.min(q, mesaQ(m, x, z)); return q; };
// drive mode: the foothills' rock is solid (not their skirts); and a car somehow inside one is only let out
export const spurBlocks = (x, z) => spurIn(x, z) < SPUR_SOLID;
export const spurHard = (x, z, ox, oz) => { const q = spurIn(x, z); return q < SPUR_SOLID && q <= spurIn(ox, oz); };
let noCrack = false; // (while the canyon's roads take their heights: they ride over the gap)
function canyonHeight(x, z, outside) {
  let h = sandBase(x, z) + mesaHeight(x, z) + duneHeight(x, z) - poolDip(x, z);
  // the canyon gap: sheer walls down to a sandy floor, which comes up to the sand at its mouth
  const w = crackW(z);
  if (w > 0 && z < CRACK.z1 + 0.5 && !noCrack) {
    const dx = Math.abs(x - crackX(z));
    if (dx < w + 0.1) {
      const fy = CRACK.deep + (sandBase(x, z) - CRACK.deep) * smooth(-66.5, -58.5, z);
      if (fy < h) h += (fy - h) * smooth(w, w - 0.45, dx);
    }
  }
  // meeting the tiles next door level: the raceway in front and Lava Island to the west
  // (the sand rises gently from the raceway's grass)
  const tb = Math.max(smooth(2.4, 0.2, x - CANYON.x0), smooth(6, 0.2, CANYON.z1 - z));
  return h + (outside - h) * tb;
}
const RING_D = RING.map(([x, z]) => mtnD(x, z));
// the nearest point on the snow road's line: how far, its height, and how far it is from the core
function ringNear(x, z, L = RING) {
  let best = Infinity, y = 0, d = 0, end = false;
  for (let k = 0; k < L.length - 1; k++) {
    const [ax, az, ay] = L[k], [bx, bz, by] = L[k + 1];
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
    const u = ((x - ax) * ex + (z - az) * ez) / l2, t = clamp01(u);
    const dd = Math.hypot(x - ax - ex * t, z - az - ez * t);
    if (dd < best) { best = dd; y = ay + (by - ay) * t; if (L === RING) d = RING_D[k] + (RING_D[k + 1] - RING_D[k]) * t; end = (k === 0 && u < 0) || (k === L.length - 2 && u > 1); }
  }
  return { dr: best, y, d, end }; // (end: past either end of it)
}
const gauss = (k, x, z) => k.h * Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (k.r * k.r));
// the range's tail: a long ridge east along the back edge, lower towards its end, and a buttress
// of rock behind the monster head (over the cave road on its way out)
const TAIL = { x0: -13, x1: -0.5, z: -76.5, r: 5.5 };
const TAIL_PEAKS = [{ x: -9, z: -78, h: 2.6, r: 3.6 }, { x: -3.5, z: -77.2, h: 1.8, r: 3.2 }];
export const HEAD = { x: 2.0, z: -65.4 }; // the middle of the monster head's mouth, at its front
function tailHeight(x, z) {
  const tx = Math.max(TAIL.x0, Math.min(TAIL.x1, x));
  const d = Math.hypot(x - tx, z - TAIL.z) - TAIL.r;
  let h = (d < 0 ? 10.5 - 1.0 * d : 10.5 - 2.4 * d) - 2.6 * smooth(-8, 3, x);
  for (const k of TAIL_PEAKS) h += gauss(k, x, z) * smooth(1, -2, d);
  return Math.max(h, 7.6 * Math.exp(-((x - HEAD.x) ** 2 + (z - HEAD.z + 4.2) ** 2) / 11));
}
// a shoulder of rock at the mountain's north-east foot, round the cave's way in
const SPURS = [{ x: -15.6, z: -44.9, h: 9.4, r: 4.3 }, { x: -18.4, z: -48.6, h: 8.8, r: 3.8 }];
function rangeHeight(x, z) {
  const d = mtnD(x, z);
  let h = d < 0 ? 13 + 1.6 * -d : 13 - 2.4 * d;
  for (const k of MTN_PEAKS) h += gauss(k, x, z) * smooth(1, -2, d);
  for (const k of SPURS) h = Math.max(h, gauss(k, x, z));
  const ht = x > -20 && z < -58 ? tailHeight(x, z) : 0;
  h = Math.max(h, ht);
  const n = ringNear(x, z);
  if (n.dr < 9) {
    const below = n.y - 0.3 - 1.8 * Math.max(0, n.dr - 2.3);
    if (!n.end && (d < n.d || ht > n.y)) {
      // above the road: cut away steeply (but not much higher than the mountain itself is there)
      // (where it crosses the tail's root, it runs through a cutting)
      const wall = Math.min(n.y + 0.9 + 2.3 * Math.min(2.2, Math.max(0, n.dr - 2.0)), Math.max(h + 1.5, n.y + 1.2));
      h = Math.max(h, below, h + (wall - h) * smooth(5.5, 3.5, n.dr));
    } else h = Math.max(h, below); // below it (and past its ends): built out under it
  }
  // the road on down the outside: built up under it, like a spur running down off the range
  // (but not into the gorge under the rope bridge)
  if (z > -70 && x > -14) { const o = ringNear(x, z, OUT_ALL); if (o.dr < 8) h = Math.max(h, o.y - 0.25 - 1.25 * Math.max(0, o.dr - 2.2) - 9 * smooth(2.7, 1.2, ravineDist(x, z))); }
  return h;
}
// level spots on the east face: the chalet's ledge and the pool at the foot of the frozen waterfall
export const SNOW_PADS = { ledge: { x: -18.0, z: -54, r: 3.0, y: 8.6 }, pool: { x: -15.4, z: -60.6, r: 1.5, y: 3.0 } };
export const ridgeMask = (x, z) => (1 - (1 - smooth(-12, -16, z)) * (1 - smooth(-12, -16, x))) * smooth(12, 7, x);
// rock layers: the slopes step up in shelves with short steep cliffs between them
const LAYER = 1.45;
function layered(h, size = LAYER) {
  const t = h / size, f = Math.floor(t), r = t - f, s = r < 0.55 ? 0 : (r - 0.55) / 0.45;
  return (f + s * s * (3 - 2 * s)) * size;
}
function ridgeHeight(x, z) {
  let h = 0;
  for (const k of RIDGE) h += k.h * Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (k.r * k.r));
  // the south face the hairpins zigzag up: a steady slope, so each leg is cut into the hill on
  // its uphill side and built out over it on the downhill side
  // (it stops climbing at the back row, and falls away slowly behind, into the snowy peaks)
  const face = (0.9 - 0.35 * Math.max(z, BACK_Z)) * smooth(0, -4, z) * smooth(-12, -17, x) * (1 - 0.72 * smooth(BACK_Z, -44, z));
  h = (h + face + Math.sqrt((h - face) ** 2 + 1)) / 2;
  // the snowy range behind, joined on to it
  const wm = smooth(-37, -42, z);
  if (z < -36.5 && x < 12) { const m = rangeHeight(x, z); h = Math.max(h, m); }
  // craggy lumps so it reads as a rocky mountain, not a smooth blob (gentler on the snowy
  // mountain, whose faces are bigger and calmer)
  h += Math.min(1, h / 2) * (1 - 0.7 * wm) * (0.5 * Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 0.8 - x * 0.3) + 0.28 * Math.sin(x * 1.9 - z * 1.3) + 0.14 * (1 - wm) * Math.sin(x * 3.1 + z * 2.3));
  // and layered ridges: shelves and cliffs, more of them higher up (on the snowy mountain, fewer
  // and taller ones, so its faces read as big calm slabs rather than lots of little steps)
  const lay = wm > 0 ? layered(h) + (layered(h, 3.4) - layered(h)) * wm : layered(h);
  h += (lay - h) * 0.55 * Math.min(1, h / 3);
  return h;
}

// The saddle that joins Lantern Ridge to the tunnel mountain, so the two read as one range: a
// rocky shoulder that climbs from the dip between them up the back of the tunnel mountain's west
// end (behind its portal and the road into it), and a gentler slope down Lantern Ridge's east
// cliff to the road's hairpin. Measured along the tunnel (s from portal A, v towards the back).
const SADDLE_A = { x: 19, z: -25.4 }, SADDLE_D = { x: 13 / Math.hypot(13, 2.5), z: -2.5 / Math.hypot(13, 2.5) };
export function saddleHeight(x, z) {
  if (x < 6 || x > 21.5 || z > -16 || z < -40) return 0;
  const dx = x - SADDLE_A.x, dz = z - SADDLE_A.z;
  const s = dx * SADDLE_D.x + dz * SADDLE_D.z, v = dx * SADDLE_D.z - dz * SADDLE_D.x;
  // the crest runs parallel to the tunnel, behind the road: high at both ends, a dip between
  const c = x < 13 ? 4.0 + 0.8 * smooth(13, 8, x) : 4.0 + 1.5 * smooth(13, 18, x);
  const zc = -28.75 - 0.192 * (x - 13);
  const off = z - zc; // (towards the front is positive)
  const wf = 6 - 3.6 * smooth(12.5, 14.5, x); // (narrower in front where the road comes round to the portal)
  let h = c * (off > 0 ? smooth(wf, wf * 0.25, off) : smooth(-6.5, -1.2, off)) * smooth(6.5, 9, x);
  // near the portal: clear of the road going in, and shaped like the tunnel mountain's end so it
  // runs straight on into it (and no further: past the end it's inside the mountain)
  h *= 1 - (1 - smooth(2.1, 3.1, v)) * smooth(-5.5, -3.5, s);
  const face = v < 4.8 ? 5.85 : v < 6.1 ? 5.85 - (v - 4.8) * 0.73 : v < 7.3 ? 4.9 - (v - 6.1) * 1.6 : Math.max(0, 3 - (v - 7.3) * 2.2);
  h += (Math.min(h, face - 0.25) - h) * smooth(-3, -0.4, s);
  h *= smooth(1.2, 0.2, s);
  // the slope down Lantern Ridge's east cliff, in front of the dip
  h = Math.max(h, 3.4 * smooth(13.8, 10.2, x) * smooth(-17.5, -20.5, z) * smooth(-31, -27, z));
  if (h <= 0.02) return 0;
  // craggy and layered, like the rest of the ridge
  h += Math.min(1, h / 2) * (0.35 * Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 0.8 - x * 0.3) + 0.2 * Math.sin(x * 1.9 - z * 1.3));
  return Math.max(0, h + (layered(h) - h) * 0.45 * Math.min(1, h / 3));
}

export function rawHeight(x, z, creek = true) {
  const h = rawHeight0(x, z, creek);
  return nearSpurs(x, z) ? h + spurHeight(x, z) : h;
}
function rawHeight0(x, z, creek) {
  let h = 0.16 * Math.sin(x * 0.55 + 1.3) * Math.cos(z * 0.47 - 0.4) + 0.1 * Math.sin(x * 1.3 + z * 0.9);
  for (const k of hills) {
    const d2 = (x - k.x) ** 2 + (z - k.z) ** 2;
    h += k.h * Math.exp(-d2 / (k.r * k.r));
  }
  if (x < 12 && z < 0) { const m = ridgeMask(x, z); if (m > 0) h += m * ridgeHeight(x, z); }
  { const sh = saddleHeight(x, z); if (sh > h) h = sh; }
  if (z < BACK_Z && x < -10 && x > -22) for (const k in SNOW_PADS) {
    const p = SNOW_PADS[k], d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 1.6) h += (p.y - h) * smooth(p.r + 1.6, p.r, d);
  }
  if (x > 5.5 && x < 12 && z < -36.2 && z > -49.5) {
    // (the stream's channel, the pool under the waterfall and the lily pond)
    const W = JWATER;
    const dp = Math.min(Math.hypot(x - W.pool.x, z - W.pool.z) - W.pool.r, Math.hypot(x - W.pond.x, z - W.pond.z) - W.pond.r);
    h -= Math.max(0.16 * smooth(W.w + 0.35, W.w - 0.05, streamDist(x, z)), 0.3 * smooth(0.35, -0.15, dp));
  }
  if (x > 2 && x < 12 && z < -46 && z > -58) {
    const tv = smooth(2.6, 1.0, ravineDist(x, z));
    h = h * (1 - tv) + RAVINE.bed * tv;
  }
  const dp = Math.hypot(x - pond.x, z - pond.z);
  const tp = smooth(pond.r + 1.2, pond.r - 0.6, dp);
  h = h * (1 - tp) + -0.9 * tp;
  // the cove: land slopes down to a beach, then the sea floor
  const ts = smooth(sea.r + 2.2, sea.r - 2.6, seaDist(x, z));
  h = h * (1 - ts) + -1.75 * ts;
  // rocky headland for the lighthouse, poking out into the water
  h += headland.h * Math.exp(-((x - headland.x) ** 2 + (z - headland.z) ** 2) / (headland.r * headland.r));
  if (x > SKY.x0) return skyHeight(x, z, x < SKY.x0 + 1.2 ? rawHeight(SKY.x0, z, creek) : SKY.cloud);
  { const ap = backApron(x, z); if (ap > h) h = ap; }
  if (inIsland(x, z)) return islandHeight(x, z, h);
  if (inCanyon(x, z)) return canyonHeight(x, z, h);
  if (creek && x > 60 && z > -6) {
    // the spring's pool and the creek: a shallow channel with soft banks
    const dc = Math.min(creekDist(x, z), Math.hypot(x - SPRING.x, z - SPRING.z) - SPRING.r + 0.7);
    const tc = smooth(1.9, 0.6, dc);
    h = h * (1 - tc) + creekBed * tc;
  }
  return h;
}

// --- Roads -------------------------------------------------------------
// (where the desert's dirt roads give way to Lava Island's stone ones: full dirt east of DIRT_X1, none west of DIRT_X0)
const DIRT_X0 = 34.8, DIRT_X1 = 39.2;
// Each road is a list of samples about 0.1 apart with height, tangent and left normal.
function makeRoad(points, { closed = false, width = ROAD_W, name, bump = null, creek = true } = {}) {
  // points are [x, z], or [x, z, y] for a road with its own height profile (the drift road)
  const own = points[0].length > 2;
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
  const n = Math.round(curve.getLength() / 0.104);
  const pts = (closed ? curve.getSpacedPoints(n).slice(0, -1) : curve.getSpacedPoints(n)).map((p) => ({ x: p.x, z: p.z, y: rawHeight(p.x, p.z, creek), bk: 0 }));
  if (own) {
    // heights from the control points, by how far along the road each one is
    const near = points.map(([x, z]) => { let b = 0, bd = Infinity; pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; });
    pts.forEach((p, i) => {
      let k = 0;
      while (k < near.length - 2 && near[k + 1] <= i) k++;
      const f = Math.min(1, Math.max(0, (i - near[k]) / Math.max(1, near[k + 1] - near[k])));
      p.y = points[k][2] + (points[k + 1][2] - points[k][2]) * f;
    });
  }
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
export const JUMP = { up0: 65.4, lip: 68.6, land: 71.2, down1: 75.8, h: 0.95, hl: 0.95, boost: 12, z: 8.6, y: 0, yaw: 0 }; // (the landing ramp is as high as the take-off: it's a jump both ways)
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
// Lantern Ridge. The bed's ramp now lands at the west edge of the board, and a short road runs
// from there along the foot of the mountain to where the meadow road begins. It ends exactly on
// the meadow road's height, so the two join without a bump.
export const link = makeRoad([[-36, 3.5], [-32, 3.9], [-27, 4.0], [-22, 3.7], [-17, 3.45], [-13.5, 3.48], [-12, 3.5]], { name: 'link' });
for (let k = 0; k < 40; k++) { const p = link[link.length - 1 - k]; p.y += (road[0].y - p.y) * smooth(40, 4, k); }
// The drift road (an original mountain pass, built for sliding): it branches off the link road,
// climbs the mountain's south face in three tight back-to-back hairpins, runs past the shrine,
// crosses the summit by the lookout and sweeps down the far side in long flowing curves to the
// board's back edge, where the backyard will join on. Its height is its own, not the ground's:
// the mountain is cut away above it (stone walls) and built up below it (guard rails).
export const DRIFT_PIN_R = 3.25;
const RISE = 1.5; // (the road climbs half as high again as it first did, with the taller mountain)
const DRIFT_PTS = [
  [-19.5, 3.0, 0.42], [-19.6, 0.6, 0.55], [-20.8, -1.7, 0.85], [-23.5, -2.6, 1.15], // off the link road and round to the west
  [-27, -2.6, 1.55], [-29.4, -2.6, 1.8], // first leg
  [-31.7, -3.55, 2.0], [-32.65, -5.85, 2.1], [-31.7, -8.15, 2.2], // hairpin 1 (west)
  [-29.4, -9.1, 2.35], [-25, -9.1, 2.95], [-20.6, -9.1, 3.45], // second leg
  [-18.3, -10.05, 3.6], [-17.35, -12.35, 3.7], [-18.3, -14.65, 3.8], // hairpin 2 (east)
  [-20.6, -15.6, 3.95], [-25, -15.6, 4.5], [-29.4, -15.6, 5.0], // third leg
  [-31.7, -16.55, 5.15], [-32.65, -18.85, 5.25], [-31.7, -21.15, 5.35], // hairpin 3 (west)
  [-29.4, -22.1, 5.5], [-25, -22.4, 5.85], [-20.5, -23.3, 6.2], // past the shrine
  [-16, -24.4, 6.45], [-12.5, -25, 6.55], [-9, -25, 6.55], // the summit, by the lookout (level across the summit road's mouth)
  [-5, -23.6, 6.0], [-1.6, -20.6, 5.2], [2.4, -18.6, 4.3], [6.2, -19.4, 3.6], // and down: a long right-hander
  [8.3, -22.6, 3.0], [7.6, -26.6, 2.4], [4.6, -29.4, 1.85], // ...round the end of the ridge
  [0.4, -30.2, 1.35], [-3.4, -31.6, 0.95], [-4.6, -34, 0.7], [-4.3, -36, 0.6], // a left kink and off the back edge
].map(([x, z, y]) => [x, z, y > 0.6 ? y + (y - 0.6) * (RISE - 1) * smooth(0.8, 2.6, y) : y]); // (gently at first, off the link road)
{
  // the run down from the summit: an even grade all the way to the back edge, easing in at the top
  const k0 = DRIFT_PTS.findIndex(([x, z]) => x === -9 && z === -25), K = DRIFT_PTS.length - 1;
  const c = [0];
  for (let k = k0 + 1; k <= K; k++) c.push(c[c.length - 1] + Math.hypot(DRIFT_PTS[k][0] - DRIFT_PTS[k - 1][0], DRIFT_PTS[k][1] - DRIFT_PTS[k - 1][1]));
  const y0 = DRIFT_PTS[k0][2], y1 = DRIFT_PTS[K][2], C = c[c.length - 1];
  for (let k = k0 + 1; k < K; k++) { const u = 1 - c[k - k0] / C; DRIFT_PTS[k][2] = y1 + (y0 - y1) * (0.75 * u + 0.25 * u * u * (3 - 2 * u)); }
}
export const drift = makeRoad(DRIFT_PTS, { width: 3.2, name: 'drift' });

{
  // it leaves the link road level with it, then climbs
  for (let i = 0; i < 60; i++) {
    const p = drift[i];
    let ly = link[0].y, bd = Infinity;
    for (const q of link) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; ly = q.y; } }
    p.y = ly + (p.y - ly) * smooth(6, 60, i);
  }
}
// which side of a mountain road the mountain rises (a cut, with a stone wall) and which side it
// falls away (a fill, with a guard rail), looking a little way out from each edge
function cutsAndFills(r) {
  const N = r.length;
  const up = [1, -1].map((s) => r.map((p) => rawHeight(p.x + p.nx * s * (p.hw + 1.5), p.z + p.nz * s * (p.hw + 1.5)) - p.y));
  r.forEach((p, i) => {
    const avg = (a) => { let t = 0; for (let j = -10; j <= 10; j++) t += a[Math.min(N - 1, Math.max(0, i + j))] / 21; return t; };
    p.upL = avg(up[0]); p.upR = avg(up[1]);
    p.cutL = p.upL > 0.25; p.cutR = p.upR > 0.25;
  });
}
{
  // wider through the hairpins, with room to slide; the mountain is cut close beside the road
  // (stone walls and guard rails stand right at its edges), except where it leaves the link road
  const N = drift.length, at = (i) => drift[Math.min(N - 1, Math.max(0, i))];
  const kap = drift.map((p, i) => { const a = at(i - 12), b = at(i + 12); const d = Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (24 * 0.104); });
  drift.forEach((p, i) => {
    let k = 0;
    for (let j = -10; j <= 10; j++) k += kap[Math.min(N - 1, Math.max(0, i + j))] / 21;
    p.kap = k;
    p.hw = drift.width / 2 + 0.55 * smooth(0.12, 0.26, k);
    p.pin = k > 0.2; // a hairpin
    p.f = smooth(40, 70, i); // 0 where it leaves the link road, 1 once it's on the mountain
  });
  cutsAndFills(drift);
}
// the drift road is fenced in from here on (before it, it's still on the link road)
export const DRIFT_FENCE = drift.findIndex((p) => link.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > link.width / 2 + p.hw + 0.4));
export const CAVE = { iE: 0, iH: 0 };
const nearIx = (r, x, z) => { let b = 0, bd = Infinity; r.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
// The summit road: at the top of the pass a short road turns off north, through a rocky col
// between the peaks, to the board's back edge. It's closed with a barrier for now; snowy peaks
// will carry on from there. It leaves the drift road with a flared mouth, level with it.
const SUMMIT_X = -10.6;
export const SNOW_ROAD = { iS: 0, iT: 0, iJ: 0, iJoin: 0, iL: 0 };
export const JRUN = { temple: 0, ford: [], low: [] }; // (see below; low: stretches of the snow road, by sample, under the jungle's green tunnels and the temple's arches, where the chase camera keeps down low)
const sy = drift[nearIx(drift, SUMMIT_X, -25)].y;
// Past the back edge it carries on as the snow road, round the outside of the snowy mountain
// (see RING), and on down the outside of the range (OUT), slowly turning into a jungle road, to
// the meeting point in front of the monster head and over the rope bridge to the next tile's
// edge, where it stops at a barrier for now (Lava Island will carry on).
const SUMMIT_PTS = [
  [SUMMIT_X, -25, sy], [-10.5, -27.6, sy + 0.05], [-11, -30.6, sy + 0.3], [-12.2, -33.6, sy + 0.6], [-14.6, -36.6, sy + 0.8], // up through the col
  ...RING, ...OUT, ...JUNGLE, ...ISLAND_PTS,
];
export const summit = makeRoad(SUMMIT_PTS, { width: 3.1, name: 'summit' });
{
  // a flared mouth where it leaves the drift road, and wider through the snow road's curves
  const N = summit.length, at = (i) => summit[Math.min(N - 1, Math.max(0, i))];
  const kap = summit.map((p, i) => { const a = at(i - 12), b = at(i + 12); const d = Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (24 * 0.104); });
  summit.forEach((p, i) => {
    let k = 0;
    for (let j = -10; j <= 10; j++) k += kap[Math.min(N - 1, Math.max(0, i + j))] / 21;
    p.kap = k;
    p.hw = summit.width / 2 + Math.max(1.3 * smooth(32, 14, i), 0.5 * smooth(0.08, 0.22, k));
    p.pin = k > 0.2; p.f = 1;
  });
  // in the snow (from the back edge to partway down the outside of the range: there it thaws over a
  // few metres into a jungle road), and the rope bridge over the ravine
  const iS = summit.findIndex((p) => p.z < BACK_Z - 0.4);
  const iT = nearIx(summit, -8.3, -55.0), THAW = 70;
  const iJoin = nearIx(summit, JOIN.x, JOIN.z);
  summit.forEach((p, i) => {
    p.snow = i >= iS && i < iT;
    p.joined = i > iJoin; // (past the meeting point, on the one jungle road)
    p.thaw = i >= iT ? Math.min(1, (i - iT) / THAW) : 0;
    p.jungle = i >= iT + THAW;
    // (the bridge: everywhere any part of the road's width is over the gorge)
    const rd = Math.min(ravineDist(p.x, p.z), ravineDist(p.x + p.nx * p.hw, p.z + p.nz * p.hw), ravineDist(p.x - p.nx * p.hw, p.z - p.nz * p.hw));
    // (past the meeting point the jungle road narrows, a winding track through the trees)
    if (i > iJoin) p.hw += (1.3 + 0.5 * smooth(0.08, 0.24, p.kap) - p.hw) * smooth(iJoin + 8, iJoin + 40, i);
    if (p.joined && rd < 2.65) { p.deck = 'rope'; p.dw = p.hw; }
  });
  SNOW_ROAD.iS = iS; SNOW_ROAD.iT = iT; SNOW_ROAD.iJ = iT + THAW;
  SNOW_ROAD.iJoin = iJoin;
  // the old temple the road runs through, on the front stretch, and the splash where the stream crosses
  let it = iJoin, bt = Infinity;
  summit.forEach((p, i) => { if (i > iJoin && p.z > -41) { const d = Math.abs(p.x - 5.0); if (d < bt) { bt = d; it = i; } } });
  JRUN.temple = it;
  JRUN.ford = summit.map((p, i) => (i > iJoin && streamDist(p.x, p.z) < p.hw + JWATER.w ? i : -1)).filter((i) => i >= 0);
  // on Lava Island: a wider road of pale stone, with room to slide through the bends
  const iL = summit.findIndex((p, i) => i > iJoin && p.x > ISLAND.x0);
  SNOW_ROAD.iL = iL;
  summit.forEach((p, i) => {
    if (i < iL - 12) return;
    p.hw += (1.62 + 0.45 * smooth(0.08, 0.22, p.kap) - p.hw) * smooth(iL - 12, iL + 6, i);
    if (i >= iL) p.lava = true;
  });
}
cutsAndFills(summit);
// The ski jump on the snow road's long straight down the west side: a little kicker of packed snow
// in the middle of the road (you can drive round it). Taken at speed it gives a short hop down the
// road, which is its landing; slowly it's only a step down off its lip (never more than the car can
// drive off). It isn't on the height map: drive mode adds it to the ground (kickAt)
export const KICK = (() => {
  const p = summit[nearIx(summit, -33.2, -53.0)];
  return { ox: p.x, oz: p.z, ux: p.tx, uz: p.tz, up0: -1.2, land: 4.6, down1: 5.6, h: 0.36, w: 1.0, boost: 0, y: p.y, yaw: Math.atan2(-p.tz, p.tx) };
})();
export function kickAt(x, z) {
  const K = KICK, dx = x - K.ox, dz = z - K.oz;
  const s = dx * K.ux + dz * K.uz;
  if (s < K.up0 || s > 0) return 0;
  const t = -dx * K.uz + dz * K.ux;
  return Math.abs(t) < K.w ? K.h * (s - K.up0) / -K.up0 : 0;
}
{
  // where it crosses the lava (the stone bridge in from the jungle), the ground drops away sharply
  // on both sides (the bridge's sides); and where a lava river runs down under it, a little bridge
  for (let i = SNOW_ROAD.iL; i < summit.length; i++) {
    const p = summit[i];
    const low = (s) => rawHeight(p.x + p.nx * s * (p.hw + 0.7), p.z + p.nz * s * (p.hw + 0.7)) < LAVA.y + 0.25;
    if (low(0) || (low(1) && low(-1))) { p.span = true; p.cutL = p.cutR = true; }
    if (riverDist(p.x, p.z) < p.hw + 0.5) p.river = true;
  }
}
// (a dip of a few samples isn't a bridge)
function dropShortSpans(r) {
  let k = 0;
  while (k < r.length) {
    if (!r[k].span) { k++; continue; }
    let e = k;
    while (e < r.length && r[e].span) e++;
    if (e - k < 10) for (let j = k; j < e; j++) { r[j].span = false; r[j].cutL = r[j].upL > 0.25; r[j].cutR = r[j].upR > 0.25; }
    k = e;
  }
}
dropShortSpans(summit);
// (the old desert road: it forked off the spiral's first bend and crossed the moat to the east edge.
// It's no longer built or driven, only measured: the volcano climb starts from its fork, and the
// canyon's rally road comes in at its height)
export const DESERT = { iF: 0 };
const DESERT_PTS = (() => {
  const s0 = summit.findIndex((p, i) => i > SNOW_ROAD.iL && p.z < -62.5); // (just round the first bend)
  const f = summit[s0];
  DESERT.iF = s0;
  return [[f.x, f.z, f.y], [f.x + 1.1, f.z - 0.62, f.y - 0.05], [33.3, -63.9, 1.1], [34.6, -64.5, 0.9], [35.5, -64.9, 0.8], [36.0, -65.1, 0.78]];
})();
export const desert = makeRoad(DESERT_PTS, { width: 3.1, name: 'desert' });
{
  desert.forEach((p, i) => { p.hw = 1.55; p.f = 1; p.kap = 0; p.pin = false; p.lava = true; });
  // (level with the spiral where it forks off it)
  const y0 = summit[DESERT.iF].y;
  for (let i = 0; i < 30; i++) desert[i].y += (y0 - desert[i].y) * smooth(30, 0, i);
}
cutsAndFills(desert);
for (const p of desert) {
  const low = (s) => rawHeight(p.x + p.nx * s * (p.hw + 0.7), p.z + p.nz * s * (p.hw + 0.7)) < LAVA.y + 0.25;
  if (low(0) || (low(1) && low(-1))) { p.span = true; p.cutL = p.cutR = true; }
}
dropShortSpans(desert);
// The canyon rally road: from the raceway's exit lane, round the butte, between the walls and over
// the canyon gap on a big jump, to the desert road on Lava Island. The bypass leaves it before the
// jump's ramp and goes round the gap's mouth (where anyone who falls in can drive out), and meets
// it again before the island.
// the jump, in its own frame: s along the road from the lip (the run-up is negative), t across it
export const CJUMP = { ox: 0, oz: -67.2, ux: -1, uz: 0, up0: -4.0, land: 0, down1: 0, h: 1.4, hl: 0.8, boost: 14, gapBoost: true, y: 0, yaw: Math.PI, hw: 2.3 };
CJUMP.ox = crackX(CJUMP.oz) + CRACK.top + 0.6;
CJUMP.land = 2 * CRACK.top + 1.2;
CJUMP.down1 = CJUMP.land - CJUMP.up0; // (the landing ramp is the take-off ramp's mirror image: it's a jump both ways)
CJUMP.hl = CJUMP.h;
const CANYON_PTS = [
  [59.8, -36], [59.9, -38.6], [60.6, -41.5], [62.6, -44.3], [66.3, -46.2], [70.8, -46.8], [74.4, -49], [76.2, -52.8], [76, -57],
  [74.8, -61], [73.0, -64.8], [69.8, -68.2], [66.0, -69.6], [62.6, -68.6], [60, -67.4], [57, -67.2], // round the butte
  [52, -67.2], [48, -67.2], [44, -67.2], [41.6, -67.1], [39.6, -66.5], [37.9, -65.75], // over the jump to the island, meeting the bypass
];
const BYPASS_PTS = [
  [66.4, -69.5], [64.0, -68.4], [61.8, -66.3], [59.4, -63.9], [56.6, -61.5], [53.4, -58.6], [50.4, -56.4], [47.2, -55.5], [43.9, -56.4],
  [41.6, -58.9], [40.6, -61.6], [39.4, -64.4], [37.9, -65.75],
];
noCrack = true;
export const canyon = makeRoad(CANYON_PTS, { width: 3.0, name: 'canyon' });
export const bypass = makeRoad(BYPASS_PTS, { width: 2.8, name: 'bypass' });
noCrack = false;
{
  const N = canyon.length, at = (i) => canyon[Math.min(N - 1, Math.max(0, i))];
  const kap = canyon.map((p, i) => { const a = at(i - 12), b = at(i + 12); const d = Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (24 * 0.104); });
  canyon.forEach((p, i) => {
    let k = 0;
    for (let j = -10; j <= 10; j++) k += kap[Math.min(N - 1, Math.max(0, i + j))] / 21;
    p.kap = k; p.pin = k > 0.2; p.dirt = true;
    p.hw = 1.5 + 0.45 * smooth(0.06, 0.18, k); // (wider through the bends, with room to slide)
  });
  // level with the exit lane where it starts and with the desert road where it ends
  const y0 = exitLane[exitLane.length - 1].y, y1 = desert[desert.length - 1].y;
  for (let i = 0; i < 30; i++) canyon[i].y += (y0 - canyon[i].y) * smooth(30, 0, i);
  for (let i = N - 30; i < N; i++) canyon[i].y += (y1 - canyon[i].y) * smooth(N - 30, N - 1, i);
  for (let i = 0; i < 16; i++) canyon[i].hw += (exitLane.width / 2 - canyon[i].hw) * smooth(16, 0, i);
  for (let i = N - 16; i < N; i++) canyon[i].hw += (desert[desert.length - 1].hw - canyon[i].hw) * smooth(N - 16, N - 1, i);
  // the jump: a ramp up to the lip, the gap over the canyon, and a long landing ramp, with a boost
  // strip up the ramp so the car always clears it (in the gap the samples follow the flight)
  const J = CJUMP, onJ = (p) => Math.abs(p.z - J.oz) < 1.5 && Math.abs(p.x - J.ox) < 18;
  const sOf = (p) => (p.x - J.ox) * J.ux + (p.z - J.oz) * J.uz;
  let lipY = 0, landY = 0, base0 = 0;
  canyon.forEach((p) => { if (onJ(p) && Math.abs(sOf(p) - J.up0) < 0.06) base0 = p.y; });
  canyon.forEach((p) => {
    if (!onJ(p)) return;
    const s = sOf(p);
    const w = smooth(J.up0 - 4, J.up0 - 1, s) * smooth(J.down1 + 3, J.down1 + 0.5, s); // (level through the jump)
    p.y += (base0 - p.y) * w;
    if (w > 0.5) { p.hw = 1.6; p.kap = 0; p.pin = false; }
    if (s >= J.up0 && s <= 0) { p.y += J.h * (s - J.up0) / -J.up0; p.deck = 'ramp'; p.dw = 1.75; lipY = p.y; }
    else if (s > 0 && s < J.land) p.gap = true;
    else if (s >= J.land && s <= J.down1) {
      p.y += J.hl * (J.down1 - s) / (J.down1 - J.land);
      p.deck = 'ramp';
      p.dw = 1.75 + 0.7 * smooth(J.land + 3, J.land + 0.8, s); // (the landing flares out a bit)
      if (!landY) landY = p.y;
    }
  });
  canyon.forEach((p) => {
    if (!p.gap) return;
    const f = sOf(p) / J.land;
    p.y = lipY + (landY - lipY) * f + 2.4 * f * (1 - f);
  });
  J.y = lipY;
  J.base = base0;
}
{
  bypass.forEach((p) => { p.hw = 1.4; p.kap = 0; p.pin = false; p.dirt = true; });
  // (level with the rally road where it leaves it and where it meets it again)
  const yA = canyon[nearIx(canyon, BYPASS_PTS[0][0], BYPASS_PTS[0][1])].y;
  const yB = canyon[nearIx(canyon, BYPASS_PTS[BYPASS_PTS.length - 1][0], BYPASS_PTS[BYPASS_PTS.length - 1][1])].y;
  const N = bypass.length;
  for (let i = 0; i < 30; i++) bypass[i].y += (yA - bypass[i].y) * smooth(30, 0, i);
  for (let i = N - 30; i < N; i++) bypass[i].y += (yB - bypass[i].y) * smooth(N - 30, N - 1, i);
}
// The volcano climb: where the bypass comes down to Lava Island it runs straight on, over a second
// little stone bridge, and sweeps into the spiral on its way up (so from the desert the volcano road
// carries straight on up). The canyon's rally road and the bypass both meet at its foot; it's the one
// road in from the desert (the old stub that forked off the spiral's first bend is gone).
export const DESERT_UP = { iM: 0 };
const DESERT_UP_PTS = (() => {
  const b = bypass[bypass.length - 1], c = canyon[canyon.length - 1], i = DESERT.iF + 110, e = summit[i];
  DESERT_UP.iM = i;
  // (a gentle curve: off in between the two desert roads' directions, so both run into it smoothly,
  // and into the spiral's)
  let tx = b.tx + c.tx, tz = b.tz + c.tz; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
  const H = 4, c1 = [b.x + tx * H, b.z + tz * H], c2 = [e.x - e.tx * H, e.z - e.tz * H];
  const bez = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * [b.x, b.z][k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * [e.x, e.z][k]); };
  return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const [x, z] = bez(t); return [x, z, b.y + (e.y - b.y) * t]; });
})();
export const desertUp = makeRoad(DESERT_UP_PTS, { width: 3.1, name: 'desertUp' });
{
  desertUp.forEach((p) => { p.hw = 1.55; p.f = 1; p.kap = 0; p.pin = false; p.lava = p.x < ISLAND.x1 + 0.4; });
  // (level with the bypass where it leaves it, and with the spiral where it runs in alongside it)
  const N = desertUp.length, y0 = bypass[bypass.length - 1].y;
  for (let i = 0; i < 30; i++) desertUp[i].y += (y0 - desertUp[i].y) * smooth(30, 0, i);
  for (const p of desertUp) {
    let bd = Infinity, y = p.y;
    for (let k = DESERT.iF; k < DESERT_UP.iM + 30; k++) { const q = summit[k], d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; y = q.y; } }
    p.y += (y - p.y) * smooth(3.4, 0.6, bd);
  }
  void N;
}
cutsAndFills(desertUp);
for (const p of desertUp) {
  const low = (s) => rawHeight(p.x + p.nx * s * (p.hw + 0.7), p.z + p.nz * s * (p.hw + 0.7)) < LAVA.y + 0.25;
  if (p.lava && (low(0) || (low(1) && low(-1)))) { p.span = true; p.cutL = p.cutR = true; }
}
dropShortSpans(desertUp);
// The dunes road (see DUNES above): sandy dirt like the rally road's, over the crests. Its ends are
// level with the rally road and the bypass where it meets them; over the first crest its height is the
// hop's own shape (smoothing the road's heights would round off the lip)
export const DHOP = { ox: 0, oz: 0, ux: -1, uz: 0, up0: 0, land: 1.2, down1: 9, h: 0, boost: 0, y: 0, yaw: 0, both: true };
export const dunes = makeRoad(DUNE_PTS, { width: 2.9, name: 'dunes' });
{
  const N = dunes.length, at = (i) => dunes[Math.min(N - 1, Math.max(0, i))];
  const kap = dunes.map((p, i) => { const a = at(i - 12), b = at(i + 12); const d = Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (24 * 0.104); });
  dunes.forEach((p, i) => {
    let k = 0;
    for (let j = -10; j <= 10; j++) k += kap[Math.min(N - 1, Math.max(0, i + j))] / 21;
    p.kap = k; p.pin = k > 0.2; p.dirt = true; p.dune = true;
    p.hw = 1.45 + 0.3 * smooth(0.06, 0.18, k); // (a little wider through the bends)
  });
  const [ax, az] = DUNE_PTS[0], [bx, bz] = DUNE_PTS[DUNE_PTS.length - 1];
  const y0 = canyon[nearIx(canyon, ax, az)].y, y1 = bypass[nearIx(bypass, bx, bz)].y;
  for (let i = 0; i < 30; i++) dunes[i].y += (y0 - dunes[i].y) * smooth(30, 0, i);
  for (let i = N - 30; i < N; i++) dunes[i].y += (y1 - dunes[i].y) * smooth(N - 30, N - 1, i);
  for (let i = 0; i < 14; i++) dunes[i].hw += (canyon[nearIx(canyon, ax, az)].hw - dunes[i].hw) * smooth(14, 0, i);
  // the hop: over the first crest the road is the crest's own shape, on a base eased from the road's
  // height before it to its height after it
  const c = DUNES.crests[0], sOf = (p) => (p.x - c.x) * c.ux + (p.z - c.z) * c.uz;
  const s0 = -c.w1 - 0.6, s1 = c.w2 + 0.6;
  const win = []; dunes.forEach((p, i) => { const s = sOf(p); if (s >= s0 && s <= s1 && Math.abs((p.x - c.x) * c.nx + (p.z - c.z) * c.nz) < 2) win.push(i); });
  const ia = win[0] - 1, ib = win[win.length - 1] + 1, ya = dunes[ia].y, yb = dunes[ib].y, sa = sOf(dunes[ia]), sb = sOf(dunes[ib]);
  let lipY = 0, best = Infinity;
  for (const i of win) {
    const p = dunes[i], s = sOf(p);
    p.y = ya + (yb - ya) * (s - sa) / (sb - sa) + c.h * duneProfile(c, s);
    p.kap = 0; p.pin = false; p.hw = 1.45;
    if (Math.abs(s) < best) { best = Math.abs(s); lipY = p.y; }
  }
  Object.assign(DHOP, { ox: c.x, oz: c.z, ux: c.ux, uz: c.uz, up0: -c.w1, h: c.h, y: lipY, yaw: Math.atan2(-c.uz, c.ux) });
}
// The cave road: the drift road's downhill run carries on round into a cave mouth at the snowy
// mountain's north-east foot (CAVE_IN), runs inside the whole range (the pirate smugglers' cave:
// see cave.js) and comes out through the monster head's mouth (HEAD), then meets the snow road at
// JOIN. Inside (between the two mouths) it isn't on the ground's height map at all: drive mode
// finds the cave's floor with caveNear().
export const CAVE_IN = { x: -11.8, z: -43.1 };
const CAVE_PTS = [
  [-4.3, -36, 0.6], [-4.7, -38.4, 0.68], [-6.4, -40.6, 0.76], [-9.2, -42.2, 0.84], [CAVE_IN.x, CAVE_IN.z, 0.9], // round into the cave mouth
  [-14.5, -44.6, 0.95], [-17.2, -47.4, 1.0], [-19.3, -51, 1.0], [-20.2, -55, 1.0], [-20.4, -59, 1.0], // torchlit tunnel, then the lagoon
  [-20.8, -62.5, 1.0], [-21.2, -66, 1.0], [-21.4, -69.4, 1.0], [-20.6, -73, 1.0], [-18, -76.4, 1.0], // plank bridge, treasure, the pirates' camp
  [-13.4, -77.9, 1.0], [-8.2, -78.4, 1.0], [-3.2, -77.8, 1.0], [0.6, -75.4, 0.95], [2.2, -71.6, 0.9], [2.1, -67.6, 0.85], // the waterfall cave, along the tail
  [HEAD.x, HEAD.z, 0.8], [2.5, -62.8, 0.76], [4.2, -60.2, 0.72], [6.2, -58.9, JOIN.y], [JOIN.x, JOIN.z, JOIN.y], // out of the head's mouth to the meeting point
];
export const cave = makeRoad(CAVE_PTS, { width: 3.3, name: 'cave' });
{
  cave.forEach((p) => { p.hw = cave.width / 2; p.f = 1; p.kap = 0; p.pin = false; });
  const iE = nearIx(cave, CAVE_IN.x, CAVE_IN.z), iH = nearIx(cave, HEAD.x, HEAD.z);
  cave.forEach((p, i) => { p.inside = i > iE && i < iH; p.out = i >= iH; });
  CAVE.iE = iE; CAVE.iH = iH;
  // (it starts level with the drift road's end)
  const y0 = drift[drift.length - 1].y;
  for (let i = 0; i < 30; i++) cave[i].y += (y0 - cave[i].y) * smooth(30, 0, i);
  // (and where it runs in beside the snow road at the meeting point, it comes up level with it)
  for (let i = iH; i < cave.length; i++) {
    const p = cave[i];
    let b = 1e9, y = p.y;
    for (let k = SNOW_ROAD.iJoin - 120; k < Math.min(summit.length, SNOW_ROAD.iJoin + 30); k++) {
      const q = summit[k], d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < b) { b = d; y = q.y; }
    }
    p.y += (y - p.y) * smooth(4.2, 1.2, b);
  }
}
cutsAndFills(cave);
// where it leaves the drift road: the drift road's samples beside its mouth, and its first
// sample clear of the drift road
export const SUMMIT_MOUTH = { a: drift.findIndex((p) => Math.abs(p.x - SUMMIT_X) < 3.0 && p.z < -23), b: drift.findLastIndex((p) => Math.abs(p.x - SUMMIT_X) < 3.0 && p.z < -23), i0: summit.findIndex((p) => p.z < -26.9), in: summit.findIndex((p) => p.z < -25 - drift.width / 2) };
// Flat spots cut into the mountain beside the drift road, level with it: the summit lookout's
// parking spot (on the valley side, for the view: the admire spot) and the temple garage's courtyard
function flatBeside(i, side, depth, half) {
  const p = drift[i];
  return { i, side, cx: p.x, cz: p.z, ux: p.tx, uz: p.tz, vx: p.nx * side, vz: p.nz * side, hl: half, d0: p.hw - 0.05, d1: p.hw + depth, y: p.y };
}
export const LOOKOUT = flatBeside(nearIx(drift, -13.2, -24.9), 1, 3.7, 3.3);
export const SHRINE = flatBeside(nearIx(drift, -25.6, -22.35), -1, 5.55, 3.1); // (carved deep into the cliff: the temple garage's courtyard, see garages.js)
const FLATS = [LOOKOUT, SHRINE];
export const flatLocal = (f, x, z) => ({ u: (x - f.cx) * f.ux + (z - f.cz) * f.uz, v: (x - f.cx) * f.vx + (z - f.cz) * f.vz });
export const inFlat = (f, x, z, m = 0) => { const { u, v } = flatLocal(f, x, z); return Math.abs(u) < f.hl - m && v > 0 && v < f.d1 - m; };
// --- The Sky Fair's roads -----------------------------------------------------------------------
// The sky road (two-way all along): where the raceway's jump straight turns north at its end, it
// carries straight on east, out along a harbor pier over the cloud to island A, over a rope bridge
// to B, a glass bridge to the fair (through its plaza), a glass bridge to C and a rope bridge to the
// north island, round its banked loop and down a rickety trestle to the desert canyon's rally road.
// The jump (one way): from the plaza straight north, up a boost ramp and over the gap past the
// airship to the north island, where it joins the loop.
// Over the cloud the road is a deck (a bridge: under it is only cloud); on the islands it lies on
// their flat tops, fenced in (the fair's plaza is open).
export const SKY_PLAZA = { x: 96.7, z: -27.6, r: 4.1 };
// The spire: a tall rock floating west of B, with a road spiralling up round it (1.75 turns, anticlockwise
// seen from above, starting on its north side heading west), off B along a rope bridge; from the top
// of the spiral a short bridge runs on north to the summit island, the highest of all, floating over A's
// south end, with the trophy on it. The spiral's turns lie over each other, so it isn't on the ground's
// height map or in the road lookups: drive mode finds it by the car's height (spireAt).
export const SKY_SUMMIT = { x: 94.4, z: -5.0, r: 3.1, rp: 2.7, y: 8.4 };
export const SKY_SECRET = { x: SKY_SUMMIT.x, z: SKY_SUMMIT.z, r: 1.9, y: SKY_SUMMIT.y }; // (the trophy, in the middle of the summit)
const isleY = (k) => SKY_ISLES[k].y + 0.06;
const ty0 = track[nearIx(track, 76.6, 8.5)].y;
const SKY_PTS = [
  [76.6, 8.45, ty0], [79.0, 8.28, ty0 + 0.05], [81.4, 8.1, ty0 + 0.2], [83.4, 7.9, ty0 + 0.4], // off the track's corner, onto the pier
  [85.1, 7.7, 0.9], [86.9, 7.3, isleY(0)], [89.3, 6.1, isleY(0)], [91.8, 4.2, isleY(0)], [94.3, 1.6, isleY(0)], [96.0, -1.1, isleY(0)], [96.9, -3.2, isleY(0)], // A
  [97.7, -5.3, 1.6], [98.5, -7.6, isleY(1)], [99.3, -10.2, isleY(1)], [99.6, -13.2, isleY(1)], // the rope bridge, B
  [99.5, -16.6, 2.4], [99.0, -20.2, isleY(2)], [98.3, -23.6, isleY(2)], [96.9, -27.2, isleY(2)], [94.6, -29.9, isleY(2)], [92.2, -32.4, isleY(2)], // the glass bridge, the fair
  [91.2, -35.4, 2.7], [90.7, -38.6, isleY(3)], [90.8, -41.4, isleY(3)], [91.2, -43.6, isleY(3)], // the glass bridge, C
  [91.6, -46.4, 2.5], [92.1, -49.6, isleY(4)], [93.4, -52.6, isleY(4)], [96.2, -55.0, isleY(4)], [99.8, -56.6, isleY(4)], // the rope bridge, the north island
  [102.0, -59.4, isleY(4)], [102.6, -63.8, isleY(4)], [101.0, -67.6, isleY(4)], [97.4, -69.6, isleY(4)], [93.4, -69.4, isleY(4)], [90.6, -67.0, isleY(4)], // the banked loop
  [89.6, -63.4, isleY(4)], [89.4, -60.0, isleY(4)], [88.4, -57.4, isleY(4)], // down its west side
  [86.6, -54.8, 2.0], [85.1, -52.2, 1.5], [83.5, -50.5, 1.05], // the trestle
  [81.0, -50.1, 0.8], [78.3, -50.4, 0.7], [75.7, -51.1, 0.6], // to the rally road
];
export const SJUMP = { ox: 97.5, oz: -38.6, ux: 0, uz: -1, up0: -4.0, land: 8, down1: 13, h: 1.4, hl: 0.8, boost: 14, gapBoost: true, y: 0, yaw: Math.PI / 2, hw: 2.3 };
const SKYJ_PTS = [[96.8, -28.4, isleY(2)], [97.3, -31.4, isleY(2)], [97.5, -34.6, isleY(2)], [97.5, -38.6, 3], [97.5, -42.6, 3], [97.5, -46.6, 3], [97.5, -51.6, isleY(4)], [98.3, -54.4, isleY(4)], [99.8, -56.6, isleY(4)]];
export const SKY_SPIRE = { x: SKY_SUMMIT.x - 3.6, z: -13.2, R: 3.6, hw: 1.3, th0: Math.PI / 2, laps: 1.75, y0: isleY(1), y1: SKY_SUMMIT.y };
// the spire's path: through a gap in B's fence, west over a rope bridge to the foot of the spiral
const SKYS_PTS = [[99.1, -9.6, isleY(1)], [97.9, -9.6, isleY(1)], [96.6, -9.6, isleY(1)], [95.0, -9.6, isleY(1)], [93.4, -9.6, isleY(1)], [92.0, -9.6, isleY(1)], [SKY_SPIRE.x, SKY_SPIRE.z + SKY_SPIRE.R, isleY(1)]];
// The geyser (one way): off the north island's loop, a spur north to a cloud pad, where a gust of wind
// throws the car up over the gap and back up onto the fair, beside the jump coming the other way
export const SGEY = { ox: 101.8, oz: -50.2, ux: 0, uz: 1, up0: -2.6, land: 13.0, down1: 17.4, h: 0, hl: 0, boost: 13, gapBoost: true, y: 0, yaw: -Math.PI / 2, hw: 2.4, vy: 12.4, one: true };
const SKYG_PTS = [[101.3, -58.6, isleY(4)], [101.8, -56.0, isleY(4)], [101.8, -53.2, isleY(4)], [101.8, -50.2, isleY(4)], [101.8, -46.0, isleY(4)], [101.8, -42.0, isleY(4)], [101.8, -38.0, isleY(2)], [101.8, -35.0, isleY(2)], [101.5, -32.6, isleY(2)], [100.6, -30.9, isleY(2)], [99.5, -30.1, isleY(2)]];
export const sky = makeRoad(SKY_PTS, { width: 3.1, name: 'sky' });
export const skyJump = makeRoad(SKYJ_PTS, { width: 3.1, name: 'skyJump' });
export const skySecret = makeRoad(SKYS_PTS, { width: 2.6, name: 'skySecret' });
export const skyGeyser = makeRoad(SKYG_PTS, { width: 3.1, name: 'skyGeyser' });
export const SKY_ROAD = { runs: [], loop: [0, 0] };
{
  // which bits are over the cloud (decks), and the island's own height on the rest
  const overAt = (p, d, q) => p.x > 83.6 && [0, 1, -1].some((s) => skyIsle(p.x + p.nx * s * d, p.z + p.nz * s * d).q > q);
  const over = (p) => overAt(p, p.hw, 0.95);
  const near = (p) => overAt(p, p.hw + 0.6, 0.97); // (a deck runs on a little where the car's corners would still reach past the rim)
  for (const r of [sky, skyJump, skySecret, skyGeyser]) {
    r.runs = [];
    r.forEach((p) => { p.hw = r.width / 2; p.kap = 0; p.pin = false; p.sky = true; });
    r.forEach((p) => { if (p.x > SKY.x0 + 0.05 && !over(p)) { const { isle } = skyIsle(p.x, p.z); p.y = isle.y + 0.06; } });
    // (the decks: runs over the cloud, their height eased from one end to the other)
    const deck = r.map(over);
    for (let j = 1; j < r.length; j++) if (deck[j - 1] && !deck[j] && near(r[j])) deck[j] = 'x';
    for (let j = r.length - 2; j >= 0; j--) if (deck[j + 1] && !deck[j] && near(r[j])) deck[j] = 'x';
    let k = 0;
    while (k < r.length) {
      if (!deck[k]) { k++; continue; }
      let e = k;
      while (e < r.length && deck[e]) e++;
      const a = r[Math.max(0, k - 1)], b = r[Math.min(r.length - 1, e)];
      for (let j = k; j < e; j++) { const f = (j - k + 1) / (e - k + 1); r[j].y = a.y + (b.y - a.y) * smooth(0, 1, f); r[j].deck = 'deck'; r[j].dw = r[j].hw + 0.5; r[j].df = f; } // (dw: a little wider than it looks, so its sides are the fence, not a drop that snags)
      r.runs.push([k, e]);
      k = e;
    }
  }
  // the decks along the sky road, in order: the pier, a rope bridge, a glass bridge, a glass bridge, a
  // rope bridge and the trestle (a rope bridge sags in the middle; a glass one arches a little)
  // (the secret path's is a little rope bridge)
  SKY_ROAD.runs = sky.runs;
  const kinds = ['pier', 'rope', 'glass', 'glass', 'rope', 'trestle'];
  for (const [r, [k, e], n] of [...sky.runs.map((u, n) => [sky, u, n]), ...skySecret.runs.map((u) => [skySecret, u, 1])]) {
    const kind = kinds[n] || 'pier';
    for (let j = k; j < e; j++) {
      const p = r[j];
      p.deck = kind;
      if (kind === 'rope') p.y -= 0.32 * Math.sin(Math.PI * p.df);
      if (kind === 'glass') p.y += 0.22 * Math.sin(Math.PI * p.df);
    }
  }
  // the banked loop round the north island: its outside edge rises (about 18 degrees at its steepest)
  const N = sky.length, at = (i) => sky[Math.min(N - 1, Math.max(0, i))];
  const i0 = nearIx(sky, 100.8, -57.6), i1 = nearIx(sky, 90.0, -65.4);
  SKY_ROAD.loop = [i0, i1];
  const TAN = Math.tan((18 * Math.PI) / 180);
  sky.forEach((p, i) => {
    if (i < i0 - 20 || i > i1 + 20) return;
    const a = at(i - 10), b = at(i + 10), left = Math.sign(a.tx * b.tz - a.tz * b.tx);
    const w = smooth(i0 - 20, i0 + 20, i) * smooth(i1 + 20, i1 - 20, i);
    p.bk = -left * TAN * w;
  });
  // the jump, as the canyon's: a ramp up to the lip, the gap, a long landing ramp, with a boost strip
  // up the ramp and over the gap (the samples in the gap follow the flight)
  const J = SJUMP, sOf = (p) => (p.x - J.ox) * J.ux + (p.z - J.oz) * J.uz;
  const base0 = isleY(2), base1 = isleY(4);
  let lipY = 0, landY = 0;
  skyJump.forEach((p) => {
    const s = sOf(p);
    if (s < J.up0 - 0.05 || s > J.down1 + 0.05) return;
    delete p.df;
    if (s <= 0) { p.y = base0 + J.h * (s - J.up0) / -J.up0; p.deck = 'ramp'; p.dw = 1.75; lipY = p.y; }
    else if (s < J.land) { p.gap = true; delete p.deck; }
    else {
      p.y = base1 + J.hl * (J.down1 - s) / (J.down1 - J.land);
      p.deck = 'ramp';
      p.dw = 1.75 + 0.7 * smooth(J.land + 3, J.land + 0.8, s); // (the landing flares out a bit)
      if (!landY) landY = p.y;
    }
  });
  skyJump.forEach((p) => { if (p.gap) { const f = sOf(p) / J.land; p.y = lipY + (landY - lipY) * f + 2.4 * f * (1 - f); } });
  J.y = lipY;
  J.base = base0;
  // (where a car that falls into the cloud is put back: on the run-up, before the ramp)
  { const p = skyJump[nearIx(skyJump, 97.4, -31.4)]; J.back = { x: p.x, z: p.z, y: p.y, yaw: Math.atan2(-p.tz, p.tx) }; }
  // the geyser: the pad, then the gap (its samples follow the flight, for the look of it), then the
  // landing on the fair, open for a few metres so the car can come down a little to either side
  {
    const G = SGEY, gOf = (p) => (p.x - G.ox) * G.ux + (p.z - G.oz) * G.uz;
    G.y = isleY(4);
    const sp = G.boost, landY = isleY(2);
    skyGeyser.forEach((p) => {
      const s = gOf(p);
      if (s > 0 && s < G.land) { p.gap = true; delete p.deck; delete p.df; const t = s / sp; p.y = G.y + G.vy * t - 9 * t * t; }
    });
    skyGeyser.runs = [];
    G.landY = landY;
    { const p = skyGeyser[nearIx(skyGeyser, 101.8, -54.4)]; G.back = { x: p.x, z: p.z, y: p.y, yaw: Math.atan2(-p.tz, p.tx) }; }
  }
  // (level with the raceway where it leaves it, and with the rally road where it meets it)
  const yc = canyon[nearIx(canyon, sky[N - 1].x, sky[N - 1].z)].y;
  for (let i = N - 40; i < N; i++) sky[i].y += (yc - sky[i].y) * smooth(N - 40, N - 1, i);
}
export const skyRoads = [sky, skyJump, skySecret, skyGeyser];

// --- The spire's road, found by height ------------------------------------------------------------
// (a point on the spiral at s, 0 at its foot to 1 at its top: the climb eases in and out at the ends)
const SP_SPAN = SKY_SPIRE.laps * Math.PI * 2, SP_EASE = 0.08;
export function spireY(s) {
  const a = SP_EASE, e = s < a ? (s * s) / (2 * a * (1 - a)) : s > 1 - a ? 1 - ((1 - s) * (1 - s)) / (2 * a * (1 - a)) : (s - a / 2) / (1 - a);
  return SKY_SPIRE.y0 + (SKY_SPIRE.y1 - SKY_SPIRE.y0) * e;
}
export function spirePoint(s) {
  const S = SKY_SPIRE, th = S.th0 + s * SP_SPAN, tx = -Math.sin(th), tz = Math.cos(th);
  return { x: S.x + Math.cos(th) * S.R, z: S.z + Math.sin(th) * S.R, y: spireY(s), tx, tz, nx: -tz, nz: tx, hw: S.hw, s, sky: true };
}
// the top of the spiral, where the bridge to the summit starts (heading north, +z)
export const SPIRE_TOP = spirePoint(1);
// what's under a car at (x, z) that's at height ref on the spire's road, the bridge or the summit (null
// if none): the road's height there, how far out from its middle the car is (d), whether that's past
// the rails (blocked), and the nearest point of it (p)
// (how far in from the spiral's edges the car's middle has to stay, so its body stays inside the rails
// and off the rock: the road is narrow, and round the bend the car's corners swing out)
const SP_KEEP = 0.25; // (drive.js also keeps the car's corners inside the rails)
export function spireAt(x, z, ref) {
  const S = SKY_SPIRE, U = SKY_SUMMIT, E = SPIRE_TOP;
  if (x < S.x - S.R - 4 || x > U.x + U.r + 2 || z < S.z - S.R - 4 || z > U.z + U.r + 2) return null;
  const band = 1.3;
  // the summit: a flat top, railed round its rim but for where the bridge comes in
  const ds = Math.hypot(x - U.x, z - U.z);
  if (ds < U.r && Math.abs(U.y - ref) < band + 0.4) {
    const inBridge = Math.abs(x - E.x) < S.hw - SP_KEEP && z < U.z;
    const blocked = (ds > U.rp && !inBridge) || ds < 0.5;
    return { kind: 'summit', y: U.y, d: ds, blocked, p: { x: U.x, z: U.z, y: U.y, tx: 0, tz: 1, nx: -1, nz: 0, hw: U.rp } };
  }
  // the bridge from the spiral's top to the summit
  const lon = z - E.z, lat = x - E.x;
  if (lon >= 0 && z < U.z && Math.abs(lat) < S.hw + 2.4 && Math.abs(E.y - ref) < band) {
    return { kind: 'bridge', y: E.y, d: Math.abs(lat), blocked: Math.abs(lat) > S.hw - SP_KEEP, p: { x: E.x, z, y: E.y, tx: 0, tz: 1, nx: -1, nz: 0, hw: S.hw } };
  }
  // the spiral: of the turns that pass over this spot, the one at the car's height
  const dx = x - S.x, dz = z - S.z, dist = Math.hypot(dx, dz);
  if (dist > S.R + S.hw + 2.4 || dist < S.R - S.hw - 2.4) return null;
  let base = Math.atan2(dz, dx) - S.th0;
  base -= Math.floor(base / (Math.PI * 2)) * Math.PI * 2;
  let best = null, bd = band;
  for (let k = 0; ; k++) {
    const s = (base + k * Math.PI * 2) / SP_SPAN;
    if (s > 1) break;
    const dy = Math.abs(spireY(s) - ref);
    if (dy < bd) { bd = dy; best = s; }
  }
  if (best === null) return null;
  const p = spirePoint(best), d = Math.abs(dist - S.R);
  return { kind: 'helix', y: p.y, d, blocked: d > S.hw - SP_KEEP, p };
}
export const roads = [road, track, exitLane, link, drift, summit, cave, canyon, bypass, desertUp, dunes];

// Road sample index at a fraction t (0..1) of the stretch of a road inside a tile
export function roadAt(tileIx, t, r = road) {
  const tile = TILES[tileIx];
  const idx = r.map((p, i) => (inTile(tile, p.x, p.z) ? i : -1)).filter((i) => i >= 0);
  return idx[Math.round(t * (idx.length - 1))];
}

// Distance from a point to the nearest road edge (as if every road were ROAD_W wide).
// Road samples go in a coarse grid so lookups only check nearby cells.
const CELL = 2;
const grid = new Map(), tgrid = new Map(), dgrid = new Map(), cgrid = new Map(), sgrid = new Map();
const key = (gx, gz) => gx * 100003 + gz;
const put = (g, r, i) => {
  const p = r[i], k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
  if (!g.has(k)) g.set(k, []);
  g.get(k).push([r, i]);
};
roads.forEach((r) => r.forEach((p, i) => {
  if (p.inside) { put(cgrid, r, i); return; } // (inside the cave: not on the ground's height map)
  put(grid, r, i);
  if (p.deck) put(dgrid, r, i);
  else if (!p.gap) put(tgrid, r, i); // the ground under a bridge, a ramp or the jump's gap is just ground
}));
// The Sky Fair's roads shape the ground and have their decks like the rest, but they aren't in the
// main lookup (which the other areas' scenery checks to keep off the roads), so nothing already
// there moves; anything in their way is cleared off afterwards (sky.js). nearestRoadAll finds them.
skyRoads.forEach((r) => r.forEach((p, i) => {
  put(sgrid, r, i);
  if (p.deck) put(dgrid, r, i);
  else if (!p.gap) put(tgrid, r, i);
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
        const d = Math.hypot(p.x - x, p.z - z) - (p.hw ? p.hw - ROAD_W / 2 : (r.width - ROAD_W) / 2);
        if (d < best) { best = d; bp = p; br = r; bi = i; }
      }
    }
  }
  if (best === Infinity) best = 99; // far from every road
  return { d: Math.max(0, best), i: bi, p: bp, road: br };
}

// the nearest of every road, the Sky Fair's too
export function nearestRoadAll(x, z) {
  const a = nearestRoad(x, z);
  if (x < 73) return a;
  const b = nearestRoad(x, z, sgrid);
  return b.d < a.d ? b : a;
}
export const nearestSkyRoad = (x, z) => nearestRoad(x, z, sgrid);

// The cave road inside the range, if a spot is in it: its nearest sample, how far from the road's
// middle, and whether it's on the floor (between the two mouths, not out past either one)
export function caveNear(x, z) {
  const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
  let best = Infinity, bp = null, bi = 0;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    const list = cgrid.get(key(gx + a, gz + b));
    if (list) for (const [, i] of list) { const p = cave[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bp = p; bi = i; } }
  }
  if (!bp) return null;
  const lon = (x - bp.x) * bp.tx + (z - bp.z) * bp.tz;
  if ((bi === CAVE.iE + 1 && lon < -0.02) || (bi === CAVE.iH - 1 && lon > 0.02)) return null; // (out past a mouth)
  return { p: bp, i: bi, d: Math.abs((x - bp.x) * bp.nx + (z - bp.z) * bp.nz), dd: Math.sqrt(best) };
}

// the road surface's height across a sample (the banked turn tilts it)
const surface = (p, hw, x, z) => p.y + (p.bk ? Math.max(-hw, Math.min(hw, (x - p.x) * p.nx + (z - p.z) * p.nz)) * p.bk : 0);

// Near the dunes road, where it runs close to the rally road or the bypass (or meets them), the ground
// eases between the two roads' heights instead of stepping where one road stops being the nearest
function duneGround(x, z, raw) {
  const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
  let bO = Infinity, pO = null, rO = null;
  const near = [];
  for (let a = -REACH; a <= REACH; a++) for (let b = -REACH; b <= REACH; b++) {
    const list = tgrid.get(key(gx + a, gz + b));
    if (list) for (const [r, i] of list) {
      const p = r[i], d = Math.hypot(p.x - x, p.z - z) - (p.hw ? p.hw - ROAD_W / 2 : (r.width - ROAD_W) / 2);
      if (r === dunes) { if (d < 6) near.push([i, d]); } else if (d < bO) { bO = d; pO = p; rO = r; }
    }
  }
  if (!near.length) return null;
  // (where the road passes by twice, say round a bend, the ground eases between the two stretches'
  // heights: the nearest sample of each stretch, weighted by how near it is)
  // (each stretch: a sample nearer than its neighbours along the road)
  const dOf = new Map(near);
  const runs = [];
  for (const [i, d] of near) {
    let min = true;
    for (let k = -14; k <= 14 && min; k++) { const e = dOf.get(i + k); if (k && e !== undefined && (e < d || (e === d && k < 0))) min = false; }
    if (min) runs.push({ i, d });
  }
  const bD = Math.min(...runs.map((r) => r.d));
  if (pO && bO < bD - 1.5) return null; // (the other road's ground, as it always was)
  const at = (p, d) => { const t = smooth(ROAD_W / 2 + 0.3, ROAD_W / 2 + 2.4, Math.max(0, d)); return p.y * (1 - t) + raw * t; };
  let hD = 0, wD = 0;
  for (const r of runs) { const w = Math.exp(-2.2 * (r.d - bD)); hD += at(dunes[r.i], r.d) * w; wD += w; }
  hD /= wD;
  if (!pO || bO > bD + 1.5 || rO.name === 'main') return hD;
  return at(pO, bO) + (hD - at(pO, bO)) * smooth(-1.5, 1.5, bO - bD);
}
export function heightAt(x, z) {
  const raw = rawHeight(x, z);
  if (x > 37 && x < 62.5 && z < -41 && z > -61.5) { const h = duneGround(x, z, raw); if (h !== null) return h; }
  let { d, p, road: r, i } = nearestRoad(x, z, tgrid);
  if (r === summit) {
    // (the summit road's flared mouth reaches a long way forward: its height comes from the
    // sample really alongside)
    let bd = Infinity;
    let at = 0;
    for (let k = Math.max(0, i - 30); k < Math.min(summit.length, i + 31); k++) { const q = summit[k], dd = (q.x - x) ** 2 + (q.z - z) ** 2; if (dd < bd) { bd = dd; p = q; at = k; } }
    // on the drift road itself it's the drift road's height, and just past its edge it eases
    // from that into the summit road's own
    const M = SUMMIT_MOUTH;
    if (at < M.in + 16) {
      let dp = drift[M.a], dd0 = Infinity;
      for (let k = M.a - 30; k < M.b + 30; k++) { const q = drift[k], dd = (q.x - x) ** 2 + (q.z - z) ** 2; if (dd < dd0) { dd0 = dd; dp = q; } }
      if (at < M.in) { p = dp; r = drift; } else p = { ...p, y: dp.y + (p.y - dp.y) * smooth(M.in, M.in + 16, at) };
    }
  }
  let t = smooth(ROAD_W / 2 + 0.3, ROAD_W / 2 + 2.4, d);
  if (p.sky && x > SKY.x0 + 0.05) t = Math.max(t, smooth(0.93, 0.99, skyIsle(x, z).q)); // (the ground stops at an island's rim: past it is cloud, under the bridges too)
  if (r === cave && ((i >= CAVE.iE - 1 && i <= CAVE.iE) || (i >= CAVE.iH && i <= CAVE.iH + 1))) {
    // the cave's mouths: a sheer face of rock right at each one, not a notch running on into it
    const lon = (x - p.x) * p.tx + (z - p.z) * p.tz;
    if (i <= CAVE.iE ? lon > 0.05 : lon < -0.05) return raw;
  }
  if (p.f) {
    // on the mountain, the ground is cut away sharply on the uphill side and falls away below
    const cut = (x - p.x) * p.nx + (z - p.z) * p.nz > 0 ? p.cutL : p.cutR;
    const tm = cut ? smooth(ROAD_W / 2 + 0.3, ROAD_W / 2 + 0.62, d) : smooth(ROAD_W / 2 + 0.35, ROAD_W / 2 + 2.0, d);
    t += (tm - t) * p.f;
  }
  if (r === summit && p.joined) {
    t = Math.max(t, smooth(2.5, 1.7, ravineDist(x, z))); // (the gorge goes on down under the rope bridge)
    if (z > -37.6) t = Math.max(t, smooth(-37.4, -36.25, z)); // (and the tile in front isn't touched)
  }
  let h = surface(p, p.hw ?? r.width / 2, x, z) * (1 - t) + raw * t;
  if (x > SKY.x0 - 0.6) { const dk = deckAt(x, z, 0.35); if (dk && dk.sky && h > dk.y - 0.12) h = dk.y - 0.12; } // (the island's rim never pokes up through a sky bridge)
  if (x < 0 && z < -15) for (const f of FLATS) {
    const { u, v } = flatLocal(f, x, z);
    if (v < -0.5 || v > f.d1 + 0.3 || Math.abs(u) > f.hl + 0.3) continue;
    const w = smooth(f.hl + 0.3, f.hl, Math.abs(u)) * smooth(f.d1 + 0.3, f.d1, v) * smooth(f.d0 - 0.2, f.d0 + 0.3, v); // (not on the road itself)
    h += (f.y - h) * w;
  }
  return h;
}

// Drive mode on Lantern Ridge: on the drift road the guard rails and walls keep the car on the
// road (it slides along them), the lookout is open, and the forest off the road is out of bounds
// (deep: only the mountain and forest away from the road, not the strip along its edges where the
// rails and walls stand; a car caught in that strip can always get back onto the road)
export function ridgeBlocks(x, z, deep = false) {
  // (the saddle over to the tunnel mountain is rock and forest, off the road like the ridge's)
  if (x > 6 && x < 21.5 && z < -16 && z > -40 && saddleHeight(x, z) > 0.9 && nearestRoad(x, z).d > ROAD_W / 2 - 0.12) return !deep; // (right up to the road's own edge, like the rails)
  if ((x > 12 && !inIsland(x, z)) || z > 6) return false;
  if (inFlat(LOOKOUT, x, z, 0.6) || inFlat(SHRINE, x, z, 0.6)) return false;
  // Lava Island's summit plaza is open (a low wall round it), and so is the stretch of road it
  // opens off (the road runs into it)
  if (inIsland(x, z) && Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r - 0.35) return false;
  const { d, road: r, i } = nearestRoad(x, z);
  if (d > ROAD_W / 2 - 0.12 && ravineDist(x, z) < 2.7 && !deckAt(x, z)) return !deep; // (the gorge, off the rope bridge)
  if (r === summit && i > r.length - 40 && d > ROAD_W / 2 - 0.12 && Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.2) return !deep; // (the plaza's wall)
  // (the canyon's roads too, where they reach in over Lava Island's edge: the island's fence is unbroken)
  if ((r === drift && i >= DRIFT_FENCE) || r === summit || r === cave || r === desertUp || ((r === canyon || r === bypass) && inIsland(x, z))) {
    // (d is the distance past the edge of a ROAD_W road, so the road's own edge is at ROAD_W / 2)
    if (d <= ROAD_W / 2 - 0.12) return false;
    if (d < ROAD_W / 2 + 1.3) return !deep;
  }
  if (r === drift && i < DRIFT_FENCE) return false;
  return ridgeMask(x, z) > 0.2 && rawHeight(x, z) > 1.0;
}

// Drive mode in the desert canyon: the mesas' rock is solid (their faces, not the sandy skirts
// round them); the sand, the canyon gap's floor and the roads are all open
export function canyonBlocks(x, z) {
  // (along Lava Island's edge a border of rocks: only the road goes through, onto the island)
  if (z < CANYON.z1 && x > CANYON.x0 - 3 && x < CANYON.x0 + 0.9) return nearestRoad(x, z).d > ROAD_W / 2 - 0.12;
  if (!inCanyon(x, z)) return false;
  for (const m of MESAS) if (!m.gone && mesaQ(m, x, z) < MESA_SOLID) return true; // (the faces, and the steep skirt below them)
  // a rockfall closes off the canyon gap's narrow far end (so a car down there never drives into a dead end)
  if (z < ROCKFALL_Z && Math.abs(x - crackX(z)) < crackW(z)) return true;
  return false;
}
const MESA_SOLID = 1.42;
export const ROCKFALL_Z = -72.8;
const mesaIn = (x, z) => MESAS.reduce((q, m) => (m.gone ? q : Math.min(q, mesaQ(m, x, z))), 9);
// never to be crossed, even by a car that's got stuck inside something (only back out): deeper into a
// mesa, or along Lava Island's border away from the road
export function canyonHard(x, z, ox, oz) {
  if (z < CANYON.z1 && x > CANYON.x0 - 3 && x < CANYON.x0 + 0.9) { const d = nearestRoad(x, z).d; return d > ROAD_W / 2 - 0.12 && d >= nearestRoad(ox, oz).d; }
  if (!inCanyon(x, z)) return false;
  const q = mesaIn(x, z);
  return q < MESA_SOLID && q <= mesaIn(ox, oz);
}

// How far into the strip along a mountain road's edge a point is (0 on the road, or off the
// mountain roads), so a car caught in it is only let out towards the road
export function ridgeEdge(x, z) {
  if ((x > 12 && !inIsland(x, z)) || z > 6 || inFlat(LOOKOUT, x, z, 0.6)) return 0;
  if (inIsland(x, z) && Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r - 0.35) return 0;
  const { d, road: r, i } = nearestRoad(x, z);
  if (!((r === drift && i >= DRIFT_FENCE) || r === summit || r === cave || r === desertUp || ((r === canyon || r === bypass) && inIsland(x, z)))) return 0;
  return Math.max(0, d - (ROAD_W / 2 - 0.12));
}

// Drive mode in the Sky Fair: over the islands the road is fenced in (the fair's plaza is open, and
// so is the air over the jump's gap); over the cloud the decks' sides are a drop the car can't drive
// off anyway
const inSkyJumpGap = (x, z) => { const s = (x - SJUMP.ox) * SJUMP.ux + (z - SJUMP.oz) * SJUMP.uz, t = -(x - SJUMP.ox) * SJUMP.uz + (z - SJUMP.oz) * SJUMP.ux; return s > -0.3 && s < SJUMP.land + 0.3 && Math.abs(t) < 2.6; };
// (and the geyser's: the air over its gap, and its landing on the fair, a little wider than the road)
export const inSkyGeyser = (x, z) => { const G = SGEY, s = (x - G.ox) * G.ux + (z - G.oz) * G.uz, t = -(x - G.ox) * G.uz + (z - G.oz) * G.ux; return s > -0.3 && s < G.down1 && Math.abs(t) < G.hw; };
export function skyEdge(x, z) {
  if (x < SKY.x0 + 0.05 || Math.hypot(x - SKY_PLAZA.x, z - SKY_PLAZA.z) < SKY_PLAZA.r || inSkyJumpGap(x, z) || inSkyGeyser(x, z)) return 0;
  return Math.max(0, nearestSkyRoad(x, z).d - (ROAD_W / 2 - 0.12));
}
export const skyBlocks = (x, z) => skyEdge(x, z) > 0;

// The raised bits of the track (the bridge and the jump's ramps): the deck under a point, if any
export function deckAt(x, z, more = 0) {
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
  if (Math.abs(lat) > (bp.dw || track.width / 2) + more || Math.abs(lon) > 0.12) return null;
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
    const ax = pos.getX(i + 1) - pos.getX(i), ay = pos.getY(i + 1) - pos.getY(i), az = pos.getZ(i + 1) - pos.getZ(i);
    const bx = pos.getX(i + 2) - pos.getX(i), by = pos.getY(i + 2) - pos.getY(i), bz = pos.getZ(i + 2) - pos.getZ(i);
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    colorFor(cx, cy, cz, c, i / 3, Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1));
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
const ridgeCols = {
  forest: new THREE.Color(P.forest), forestHigh: new THREE.Color(P.forestHigh), cliff: new THREE.Color(P.cliff),
  moss: new THREE.Color(P.moss), high: new THREE.Color(P.cliffHigh), snow: new THREE.Color(P.snow),
};
const snowCols = {
  lit: new THREE.Color(P.snowLit), shade: new THREE.Color(P.snowShade), packed: new THREE.Color(P.snowPacked),
  rock: P.snowRock.map((h) => new THREE.Color(h)), backRock: P.backRock.map((h) => new THREE.Color(h)),
};
// soft, wide patches (so colours change over metres, not from one little triangle to the next)
const patch = (x, z) => 0.5 + 0.28 * Math.sin(x * 0.42 + z * 0.31 + 1.7) + 0.22 * Math.sin(z * 0.53 - x * 0.27);
// (on the tail the snow only caps the ridge, and thins out to nothing towards its jungle end)
const tailW = (x, z) => smooth(-63, -69, z) * smooth(-17, -12, x);
export const snowLine = (x, z) => {
  const main = 7.2 + 4.5 * smooth(-19.5, -11, x) + 3.5 * smooth(-44, -38, z);
  return main + (8.9 + 3.6 * smooth(-10, 1, x) - main) * tailW(x, z) + (patch(x, z) - 0.5) * 1.6;
};
// how jungly the ground is: none on the snowy mountain, all of it round the meeting point
export const jungleness = (x, z) => {
  const zf = smooth(-38, -44, z), zf2 = smooth(-36.4, -38.6, z); // (in front: only east of the cave road)
  return smooth(-11.5, -3, x) * (zf + (x < 12 ? (zf2 - zf) * smooth(-3.2, -0.6, x) : 0)) * (1 - 0.55 * smooth(-61, -67, z));
};
const jungleCols = {
  low: new THREE.Color(P.jungleLow), high: new THREE.Color(P.jungleHigh), dark: new THREE.Color(P.jungleDark),
  dirt: new THREE.Color(P.dirt), mud: new THREE.Color(P.mud), moss: new THREE.Color(P.mossRock),
};
const islandCols = {
  basalt: P.basalt.map((h) => new THREE.Color(h)), light: new THREE.Color(P.basaltLight), ash: new THREE.Color(P.ash), ashLight: new THREE.Color(P.ashLight),
  cinder: new THREE.Color(P.cinder), crust: new THREE.Color(P.lavaCrust), moss: new THREE.Color('#7f9a52'), tmp: new THREE.Color(),
};
// Lava Island's ground: dark plum-grey basalt, warm cinder up the cone, pale ash near the top and
// along the roads' shoulders, a few cheerful patches of moss on the flat rock
function islandColor(x, y, z, c, f, ny) {
  const C = islandCols, h = hash(f), pt = patch(x * 1.3, z * 1.3);
  if (y < LAVA.y + 0.12) return c.copy(C.crust);
  const nr = nearestRoad(x, z, tgrid);
  if ((nr.road === summit || nr.road === desertUp) && nr.p.lava && nr.d < ROAD_W / 2 + 0.3 && ny > 0.75) return c.copy(C.ash).offsetHSL(0, 0, (h - 0.5) * 0.04);
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.2 && ny > 0.8) return c.copy(C.ashLight);
  if (riverDist(x, z) < 0.55) return c.copy(C.crust);
  const rv = volcRho(x, z);
  if (ny < 0.55) return c.copy(C.basalt[h < 0.4 ? 0 : h < 0.75 ? 1 : 2]).offsetHSL(0, 0, (pt - 0.5) * 0.05);
  if (rv < 1.0) {
    // up the cone: basalt, then warm cinder, then ash, and the crater's rim glowing red-brown
    const up = clamp01((1 - rv) / (1 - VOLC.crater));
    if (rv < VOLC.crater + 0.08) return c.copy(C.cinder).offsetHSL(0, 0.05, (h - 0.5) * 0.05);
    c.copy(C.basalt[1]).lerp(C.cinder, smooth(0.15, 0.5, up) * (pt > 0.45 ? 1 : 0.6)).lerp(C.ash, smooth(0.55, 0.9, up) * 0.85);
    return c.offsetHSL(0, 0, (h - 0.5) * 0.05);
  }
  if (pt > 0.7 && y > LAVA.plain - 0.2) return c.copy(C.moss).offsetHSL(0, 0, (h - 0.5) * 0.05);
  c.copy(pt < 0.35 ? C.light : C.basalt[h < 0.5 ? 1 : 0]).offsetHSL(0, 0, (h - 0.5) * 0.04);
  // up the foothills behind Mountain Pass's mountain: grass coming down off the mountain, thinning out
  // into moss and dry patches over the dark rock lower down
  if (z > -43 && backApron(x, z) > LAVA.plain) {
    const g = clamp01(smooth(0.95, 2.1, y + (pt - 0.5) * 1.1 + (hash(f + 6) - 0.5) * 0.5));
    if (g > 0.05) {
      const grass = C.tmp.copy(colors.low).lerp(colors.high, clamp01(y / 3.2)).offsetHSL(0, 0, (hash(f + 7) - 0.5) * 0.035);
      // (less of it towards the east end, where the foothills run on as dark basalt)
      const east = smooth(24, 31, x + (pt - 0.5) * 3);
      c.lerp(g > 0.6 && east < 0.5 ? grass : C.moss, (g > 0.6 ? 1 : g * 1.4) * (1 - east * 0.85));
    }
  }
  return c;
}
const canyonCols = {
  sand: new THREE.Color(P.sand), light: new THREE.Color(P.sandLight), dark: new THREE.Color(P.sandDark), deep: new THREE.Color(P.sandDeep),
  rock: P.canyonRock.map((h) => new THREE.Color(h)), top: new THREE.Color(P.canyonTop), shoulder: new THREE.Color(P.rallyShoulder), crest: new THREE.Color(P.duneCrest),
  scrub: new THREE.Color('#b9b25e'),
};
// The desert canyon's ground: warm sand with soft lighter and darker patches, the mesas' faces in
// bands of red and orange rock, their tops a sunny terracotta, the gap's floor a deeper sand, and the
// grass of the raceway fading into sand in front
function canyonColor(x, y, z, c, f, ny) {
  const C = canyonCols, h = hash(f), pt = patch(x * 0.9, z * 0.9);
  if (ny < 0.62) {
    // (strata: bands of colour by height, a little wavy)
    const band = Math.floor(y / 0.72 + 0.35 * Math.sin(x * 0.4 + z * 0.3) + 10);
    return c.copy(C.rock[[0, 1, 2, 1, 0, 3][band % 6]]).offsetHSL(0, 0, (h - 0.5) * 0.04);
  }
  if (y < 0.1) return c.copy(C.deep).offsetHSL(0, 0, (h - 0.5) * 0.04);
  if (mesaHeight(x, z) > 1.6) return c.copy(C.top).lerp(C.rock[1], pt > 0.62 ? 0.35 : 0).offsetHSL(0, 0, (h - 0.5) * 0.05);
  const nr = nearestRoad(x, z, tgrid);
  if ((nr.road === canyon || nr.road === bypass || nr.road === dunes) && nr.d < ROAD_W / 2 + 0.5 && ny > 0.75) return c.copy(C.shoulder).offsetHSL(0, 0, (h - 0.5) * 0.04);
  // the dunes: paler sand on their crests
  const dh = duneHeight(x, z);
  if (dh > 0.05) {
    c.copy(pt < 0.32 ? C.sand : C.light).lerp(C.crest, clamp01((dh - 0.25) / 1.1) * 0.8).offsetHSL(0, 0, (h - 0.5) * 0.03);
    return c;
  }
  c.copy(pt < 0.32 ? C.dark : pt > 0.7 ? C.light : C.sand).offsetHSL(0, 0, (h - 0.5) * 0.035);
  if (hash(f + 9) < 0.03 && y > 0.4) c.copy(C.scrub);
  // the raceway's grass fades out into the sand over a few metres, in a ragged line
  const g = smooth(-41.5, -36.3, z + (pt - 0.5) * 3 + (hash(f + 4) - 0.5) * 1.2);
  if (g > 0) {
    const grass = new THREE.Color().copy(colors.low).lerp(colors.high, clamp01(y / 3.2));
    c.lerp(grass, g);
  }
  return c;
}
// --- Lava Island's edges: its dark rock and ash spill a few metres over into the tiles round it, in a
// ragged line (the jungle scorched, the desert's sand turning to volcanic gravel, the mountain's back
// rocky), so the island doesn't stop at a straight line along the tiles' edges ----------------------
export function volcSpill(x, z) {
  if (x < 4 || x > 46 || z > -28 || inIsland(x, z)) return 0;
  const dx = x <= ISLAND.x0 ? ISLAND.x0 - x : x >= ISLAND.x1 ? x - ISLAND.x1 : 0, dz = z >= ISLAND.z1 ? z - ISLAND.z1 : 0;
  const n = Math.sin(x * 0.53 + z * 0.31) + 0.6 * Math.sin(z * 0.97 - x * 0.44 + 2) + 0.35 * Math.sin(x * 1.9 + z * 1.7);
  // (none over the mountain's back: there its slopes turn green above the lava instead, see islandColor)
  if (dz > 0 && x > ISLAND.x0 && x < ISLAND.x1) return 0;
  const reach = (dz > 0 ? 1.6 : x < ISLAND.x0 ? 3.7 : 5.6) + 1.3 * n;
  return clamp01(1 - Math.hypot(dx, dz) / Math.max(0.6, reach));
}
const spillCols = {
  char: P.basalt.map((h) => new THREE.Color(h)), ash: new THREE.Color('#7d6e6e'), ashLight: new THREE.Color('#988884'),
  dry: new THREE.Color('#8e8b4f'), gravel: new THREE.Color('#9a8273'), dusty: new THREE.Color('#d2ab7c'),
};
function scorch(x, y, z, c, f, ny, k) {
  // (not the jungle's stream, its pools and the waterfall's cliff, nor the roads' shoulders)
  if (x < ISLAND.x0 && z > -50 && (streamDist(x, z) < 1.0 || Math.hypot(x - JWATER.pool.x, z - JWATER.pool.z) < 1.7 || Math.hypot(x - JWATER.pond.x, z - JWATER.pond.z) < 1.4)) return c;
  if (nearestRoad(x, z, tgrid).d < ROAD_W / 2 + 0.45 && ny > 0.75) return c;
  const C = spillCols, desertSide = x >= ISLAND.x1 && z < ISLAND.z1;
  // (in soft patches, not face by face)
  const pt = patch(x * 1.5 + 3, z * 1.5), pt2 = patch(z * 2.1, x * 2.1 + 5);
  if (desertSide) {
    // (the desert's sand darkens smoothly into the volcanic gravel and then the black rock, in soft
    // wavy patches rather than face by face, so the edge doesn't come out stair-stepped)
    const kd = clamp01(k + (pt - 0.5) * 0.45 + (pt2 - 0.5) * 0.12);
    if (kd < 0.03) return c;
    if (ny < 0.6) return c.lerp(C.char[pt2 < 0.5 ? 1 : 2], smooth(0.03, 0.4, kd)).offsetHSL(0, 0, (hash(f + 25) - 0.5) * 0.02);
    c.lerp(C.dusty, smooth(0.03, 0.3, kd) * 0.85);
    c.lerp(C.gravel, smooth(0.22, 0.55, kd));
    c.lerp(C.char[pt2 < 0.45 ? 0 : 1], smooth(0.5, 0.9, kd));
    // (a few black cinders scattered through the gravel, not along its edge)
    if (kd > 0.4 && kd < 0.8 && hash(f + 24) < 0.035) c.lerp(C.char[1], 0.7);
    return c.offsetHSL(0, 0, (hash(f + 25) - 0.5) * 0.02);
  }
  const kk = clamp01(k + (hash(f + 21) - 0.5) * 0.12 + (pt - 0.5) * 0.5);
  if (kk < 0.04) return c;
  let t;
  if (ny < 0.6) t = C.char[pt2 < 0.5 ? 1 : 2];
  else if (kk > 0.68) t = C.char[pt2 < 0.45 ? 0 : 1];
  else if (kk > 0.42) t = pt2 > 0.6 ? C.ashLight : C.ash;
  else t = C.dry;
  c.lerp(t, kk > 0.42 ? 1 : smooth(0.04, 0.42, kk) * 0.9);
  return c.offsetHSL(0, 0, (hash(f + 25) - 0.5) * 0.03);
}
// The seams between areas: wherever two different areas' tiles meet (not the Sky Fair's cliff), the
// ground's colours are looked up a little to one side or the other, by a soft wobbly amount that dies
// away a few metres from the line, so one area's colours reach into the next in patches and tongues
// instead of stopping at a straight line (never on or right beside a road)
// (Lava Island's shores and the raceway's sandy edge into the desert are blended already)
const BLENDED = (a, b) => a === 'Lava Island' || b === 'Lava Island' || (a === 'Hilltop Raceway' && b === 'Desert Canyon') || (b === 'Hilltop Raceway' && a === 'Desert Canyon');
export const SEAMS = (() => {
  const out = [];
  for (const t of TILES) for (const [dx, dz] of [[1, 0], [0, -1]]) {
    const n = tileAt(t.cx + dx * SIZE, t.cz + dz * SIZE);
    if (!n || n.name === t.name || n.name === 'Sky Fair' || t.name === 'Sky Fair' || BLENDED(t.name, n.name)) continue;
    // (as a line from (x0, z0) to (x1, z1), with the way across it, and the areas either side)
    if (dx) out.push({ x0: t.cx + HALF, z0: t.cz - HALF, x1: t.cx + HALF, z1: t.cz + HALF, nx: 1, nz: 0, a: t.name, b: n.name });
    else out.push({ x0: t.cx - HALF, z0: t.cz - HALF, x1: t.cx + HALF, z1: t.cz - HALF, nx: 0, nz: 1, a: t.name, b: n.name });
  }
  return out;
})();
const SEAM_W = 4.4, SEAM_A = 2.3;
export function seamNear(x, z) {
  let best = Infinity;
  for (const m of SEAMS) {
    const cx = Math.max(Math.min(m.x0, m.x1), Math.min(Math.max(m.x0, m.x1), x)), cz = Math.max(Math.min(m.z0, m.z1), Math.min(Math.max(m.z0, m.z1), z));
    best = Math.min(best, Math.hypot(x - cx, z - cz));
  }
  return best;
}
const warpOut = [0, 0];
function seamWarp(x, z) {
  warpOut[0] = x; warpOut[1] = z;
  let any = false;
  for (const m of SEAMS) {
    const cx = Math.max(Math.min(m.x0, m.x1), Math.min(Math.max(m.x0, m.x1), x)), cz = Math.max(Math.min(m.z0, m.z1), Math.min(Math.max(m.z0, m.z1), z));
    const d = Math.hypot(x - cx, z - cz);
    if (d >= SEAM_W) continue;
    if (!any) {
      any = true;
      const nr = nearestRoadAll(x, z);
      var rf = smooth(ROAD_W / 2 + 0.6, ROAD_W / 2 + 2.4, nr.d);
      if (rf <= 0) return warpOut;
    }
    // (along the line: a wobble of a few lengths, plus soft patches)
    const s = m.nx ? z : x;
    const n = 0.4 * Math.sin(s * 0.8 + m.x0 * 0.13 + m.z0 * 0.17) + 0.3 * Math.sin(s * 2.1 + 2.1 + m.x0 * 0.3) + 0.6 * (patch(x * 2.4 + 3, z * 2.4 - 5) - 0.5) * 2;
    const k = SEAM_A * smooth(SEAM_W, 0.6, d) * rf * n;
    warpOut[0] += m.nx * k; warpOut[1] += m.nz * k;
  }
  return warpOut;
}
function groundColor(x, y, z, c, f = 0, ny = 1) {
  const [wx, wz] = seamWarp(x, z);
  groundColor0(wx, y, wz, c, f, ny);
  const k = volcSpill(x, z);
  if (k > 0) scorch(x, y, z, c, f, ny, k);
  if (nearSpurs(x, z)) { const sh = spurHeight(x, z); if (sh > 0.005) spurColor(x, y, z, c, f, ny, sh); }
  return c;
}
const spurCols = {
  basalt: P.basalt.map((h) => new THREE.Color(h)), light: new THREE.Color(P.basaltLight), ash: new THREE.Color(P.ash), ashLight: new THREE.Color(P.ashLight),
  rock: P.canyonRock.map((h) => new THREE.Color(h)), top: new THREE.Color(P.canyonTop), sand: new THREE.Color(P.sandDark),
  cliff: new THREE.Color(P.cliff), cliffHigh: new THREE.Color(P.cliffHigh),
  cool: new THREE.Color(), warm: new THREE.Color(),
};
// the foothills east of Mountain Pass's mountain: dark basalt with ash on top towards Lava Island,
// banded sandstone with sunny terracotta tops towards the desert, and in between a soft blend of
// the two; round their feet the scree fades out into the ground round them
function spurColor(x, y, z, c, f, ny, sh) {
  const C = spurCols, h = hash(f + 31), pt = patch(x * 1.4 + 7, z * 1.4), w = spurWarm(x, z);
  const steep = ny < 0.62;
  if (steep) {
    const band = Math.floor(y / 0.62 + 0.3 * Math.sin(x * 0.5 + z * 0.4) + 10);
    C.cool.copy(C.basalt[[0, 1, 2, 1][band % 4]]);
    C.warm.copy(C.rock[[0, 1, 2, 1, 0, 3][band % 6]]);
  } else {
    C.cool.copy(sh > 1.6 ? (pt > 0.5 ? C.ashLight : C.ash) : pt < 0.4 ? C.light : C.basalt[1]).lerp(C.ash, smooth(0.6, 2.2, sh) * 0.5);
    C.warm.copy(sh > 0.85 ? C.top : C.sand).lerp(C.rock[1], pt > 0.65 ? 0.3 : 0);
  }
  C.cool.lerp(C.warm, w);
  // (right against the mountain the basalt lightens into the mountain's own warm grey-tan rock, so
  // the one fades into the other instead of switching at a line)
  const mk = smooth(34.6, 31.2, x + (pt - 0.5) * 1.6) * smooth(-38.5, -35, z);
  if (mk > 0) C.cool.lerp(steep ? C.cliff : C.cliffHigh, mk * 0.8);
  // (the scree round its foot fades out into the ground; the rock itself is all rock)
  const k = steep ? smooth(0.03, 0.25, sh) : smooth(0.03, 0.34, sh) * 0.85 + 0.15 * smooth(0.3, 0.6, sh);
  return c.lerp(C.cool, k).offsetHSL(0, 0, (h - 0.5) * 0.03);
}
const skyCols = {
  cloud: new THREE.Color('#fbfaff'), lilac: new THREE.Color('#e9e4fa'), blush: new THREE.Color('#fbe6f0'), shade: new THREE.Color('#d9d6f0'),
  grass: new THREE.Color('#9fdc78'), grassLight: new THREE.Color('#bdeb8c'), mint: new THREE.Color('#8fd6a0'),
  rock: [new THREE.Color('#e3cfb6'), new THREE.Color('#d2b597'), new THREE.Color('#c59f86'), new THREE.Color('#ead9c4')],
  strata: P.strata.map((h) => new THREE.Color(h)),
};
// The Sky Fair's ground: the cloud sea white with soft lilac and blush patches (shadowy in its
// hollows), the islands' tops a fresh bright green, their sides bands of warm cream and peach rock;
// and where the land ends at the column's edge, its cliff shows layers of soil
function skyColor(x, y, z, c, f, ny) {
  const C = skyCols, h = hash(f), pt = patch(x * 0.8, z * 0.8);
  if (x < SKY.x0 + 1.3 && y > SKY.cloud + 0.5 && ny < 0.75) return c.copy(C.strata[Math.floor(y / 0.7 + 10) % C.strata.length]).offsetHSL(0, 0, (h - 0.5) * 0.04);
  const { q } = skyIsle(x, z);
  if (y < SKY.cloud + 0.45 && q > 1.0) {
    c.copy(pt < 0.3 ? C.lilac : pt > 0.72 ? C.blush : C.cloud);
    return y < cloudTop(x, z) - 0.12 ? c.lerp(C.shade, 0.5) : c.offsetHSL(0, 0, (h - 0.5) * 0.02);
  }
  if (ny < 0.6 || q > 1.0) return c.copy(C.rock[Math.floor(y / 0.55 + 20 + 0.4 * Math.sin(x * 0.5 + z * 0.4)) % 4]).offsetHSL(0, 0, (h - 0.5) * 0.04);
  if (nearestRoad(x, z, tgrid).d < ROAD_W / 2 + 0.5) return c.copy(colors.shoulder);
  return c.copy(pt < 0.3 ? C.mint : pt > 0.68 ? C.grassLight : C.grass).offsetHSL(0, 0, (h - 0.5) * 0.035);
}
function groundColor0(x, y, z, c, f = 0, ny = 1) {
  if (x > SKY.x0) return skyColor(x, y, z, c, f, ny);
  if (inIsland(x, z)) return islandColor(x, y, z, c, f, ny);
  if (inCanyon(x, z)) return canyonColor(x, y, z, c, f, ny);
  if (z < BACK_Z - 0.6 && x < 12) {
    // the road shoulders: packed snow up high, then earth
    const nr = nearestRoad(x, z, tgrid);
    if (nr.road === summit && nr.d < ROAD_W / 2 + 0.35 && ny > 0.75 && !nr.p.deck) return nr.p.snow || (nr.p.thaw < 0.5 && nr.d < ROAD_W / 2) ? c.copy(snowCols.packed) : c.copy(jungleCols.dirt).lerp(colors.shoulder, 0.35);
    if (nr.road === cave && nr.d < ROAD_W / 2 + 0.2 && ny > 0.8) return nr.p.out ? c.copy(jungleCols.dirt).lerp(colors.shoulder, 0.35) : c.copy(colors.shoulder);
  }
  const range = z < BACK_Z - 0.6 && (x < -12 || (x < 10 && y > 1.2 && (z < -61 || (x < -9 && z < -41))));
  if (range) {
    // the snowy range: snow on top, coming further down in its heart and thinning out towards
    // the green tiles round it; big calm faces of blue-grey rock where it's steep; and below the
    // snow, Lantern Ridge's forest green and mossy rock (turning jungle green towards the tail's end)
    const jt = 0.85 * smooth(-12, 3, x) * tailW(x, z);
    const pt = patch(x, z), ledge = Math.hypot(x - SNOW_PADS.ledge.x, z - SNOW_PADS.ledge.z) < SNOW_PADS.ledge.r + 1.2;
    const snow = ledge || y > snowLine(x, z);
    if (ny < 0.55) {
      if (snow && ny > 0.35 && pt > 0.62) return c.copy(snowCols.shade);
      if (snow || y > 9) return c.copy(snowCols.rock[pt < 0.4 ? 0 : pt < 0.65 ? 1 : 2]);
      return c.copy(pt < 0.18 + jt * 0.3 ? ridgeCols.moss : ridgeCols.cliff).offsetHSL(0, 0, (pt - 0.5) * 0.06);
    }
    if (snow) return c.copy(snowCols.lit).lerp(snowCols.shade, clamp01((1 - ny) * 2.4));
    if (y > snowLine(x, z) - 1.2 && pt > 0.55) return c.copy(snowCols.shade); // (a few patches just below it)
    return c.copy(ridgeCols.forest).lerp(ridgeCols.forestHigh, clamp01((y - 1) / 9)).lerp(jungleCols.low, jt).offsetHSL(0, 0, (pt - 0.5) * 0.05);
  }
  if (z < BACK_Z - 0.6 && x < 12) {
    const jf = jungleness(x, z);
    if (jf > 0.02) {
      // the jungle: lush deep greens with darker patches, earthy and mossy where it's steep (the
      // ravine's sides), mud at the bottom of the ravine
      const pt = patch(x * 1.6, z * 1.6);
      const g = new THREE.Color();
      if (y < RAVINE.bed + 0.35) g.copy(jungleCols.mud);
      else if (ny < 0.6) g.copy(pt < 0.45 ? jungleCols.moss : jungleCols.dirt).offsetHSL(0, 0, (hash(f) - 0.5) * 0.05);
      else g.copy(jungleCols.low).lerp(jungleCols.high, clamp01(y / 3.5)).lerp(jungleCols.dark, pt > 0.62 ? 0.55 : 0).offsetHSL(0, 0, (hash(f) - 0.5) * 0.035);
      if (jf > 0.98) return c.copy(g);
      c.copy(colors.low).lerp(colors.high, clamp01(y / 3.2));
      if (ny < 0.7) c.copy(snowCols.backRock[hash(f) < 0.5 ? 0 : 1]);
      return c.lerp(g, jf);
    }
  }
  if (z < BACK_Z - hash(f + 11) * 1.6) {
    // the rest of the back rows: for now plain grass and rock
    if (ny < 0.7) return c.copy(snowCols.backRock[hash(f) < 0.5 ? 0 : 1]).offsetHSL(0, 0, (hash(f + 3) - 0.5) * 0.05);
    c.copy(colors.low).lerp(colors.high, clamp01(y / 3.2));
    return c.offsetHSL(0, 0, (hash(f) - 0.5) * 0.035);
  }
  if (x < 12 && z < 0 && y > 0.45 && ridgeMask(x, z) > 0.5) {
    // Lantern Ridge: dark cedar-forest green, mossy rock where it's steep, bare rock up top
    const nr = nearestRoad(x, z, tgrid);
    if ((nr.road === drift || nr.road === summit) && nr.d < ROAD_W / 2 + 0.12 && ny > 0.8) return c.copy(colors.shoulder);
    // near the top a light dusting of snow: a few flecks on the ledges at first, more higher up,
    // and the top of the peak white (snowy peaks will carry on from here)
    const dust = smooth(9.5, 17.5, y);
    if (ny < 0.6) {
      if (hash(f + 5) < dust * 0.45) return c.copy(ridgeCols.snow).offsetHSL(0, 0, -0.03);
      return c.copy(hash(f) < 0.3 * (1 - dust) ? ridgeCols.moss : y > 9 ? ridgeCols.high : ridgeCols.cliff).offsetHSL(0, 0, (hash(f + 3) - 0.5) * 0.07);
    }
    if (hash(f + 7) < 0.1 + dust * 0.75 && y > 9.0) return c.copy(ridgeCols.snow).offsetHSL(0, 0, (hash(f + 2) - 0.5) * 0.03);
    if (y > 11.2) return c.copy(ridgeCols.high).offsetHSL(0, 0, (hash(f) - 0.5) * 0.05);
    return c.copy(ridgeCols.forest).lerp(ridgeCols.forestHigh, clamp01((y - 1) / 9)).offsetHSL(0, 0, (hash(f) - 0.5) * 0.04);
  }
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

// The range's tiles turn see-through while you drive through the cave inside it (main.js sets
// SEE.value from 0 to 1): the rock above the cave's floor fades to a ghost of itself, so you can
// look down into the cave, like the Mountain Pass tunnel's cutaway. The low ground round it stays.
// The ghost is dimmed too, so the cave below reads as dark (main.js turns the lights down in there),
// and the roads, walls and rails up there fade almost away, so they don't pile up into bright bands.
export const RANGE_TILES = [10, 11, 15, 16];
export const SEE = { value: 0 };
export const seeMats = [];
// (also the roads, walls and rails up on the range: anything high up behind the back row's edge)
export const onRange = (x, z) => z < BACK_Z - 1 && x < 12;
export function seeThrough(mesh, mask = null, order = -1) {
  const fade = (mask ? 0.96 : 0.88).toFixed(2);
  const pos = mesh.geometry.attributes.position, see = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) see[i] = smooth(1.9, 3.4, pos.getY(i)) * (!mask || mask(pos.getX(i), pos.getZ(i)) ? 1 : 0);
  if (mask && !see.some((v) => v > 0)) return; // (nothing of it up there)
  mesh.geometry.setAttribute('see', new THREE.BufferAttribute(see, 1));
  const m = mesh.material;
  m.transparent = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSee = SEE;
    sh.vertexShader = 'attribute float see;\nvarying float vSee;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSee = see;');
    sh.fragmentShader = 'uniform float uSee;\nvarying float vSee;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a *= 1.0 - uSee * vSee * ' + fade + ';\n  gl_FragColor.rgb *= 1.0 - uSee * vSee * 0.55;');
  };
  m.customProgramCacheKey = () => 'see-through' + fade;
  mesh.renderOrder = order; // (the ground drawn first of the see-through things, then what's on it)
  seeMats.push(m);
}

// The Sky Fair's islands float: the ground's steep sides from their rims down to the cloud are taken
// out of the mesh (sky.js hangs a rocky cone under each island instead, and lays cloud in the hole)
function floatIsles(geo) {
  const a = geo.attributes.position.array, out = [];
  for (let k = 0; k < a.length; k += 9) {
    const xs = [a[k], a[k + 3], a[k + 6]], ys = [a[k + 1], a[k + 4], a[k + 7]];
    if (Math.min(...xs) > SKY.x0 + 1.3 && Math.max(...ys) - Math.min(...ys) > 0.6) continue;
    for (let j = 0; j < 9; j++) out.push(a[k + j]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

// the mountain's cuts are sharp, so its tiles get a finer mesh
// (and the two tiles round the monster head and the jungle, so their rock is clean)
const segs = (tile) => (tile.name === 'Lantern Ridge' || tile.ix === 11 || tile.ix === 16 ? SEGMENTS * 2 : tile.name === 'Snowy Peaks' || tile.name === 'Desert Canyon' ? Math.round(SEGMENTS * 1.5) : SEGMENTS);
function buildTile(tile) {
  const group = new THREE.Group();
  const seg = segs(tile);
  let geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(tile.cx, 0, tile.cz);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo = geo.toNonIndexed();
  if (tile.name === 'Sky Fair') geo = floatIsles(geo);
  geo.computeVertexNormals();
  paintFaces(geo, groundColor);
  const ground = new THREE.Mesh(geo, flat(0xffffff, { vertexColors: true }));
  ground.receiveShadow = true;
  if (RANGE_TILES.includes(tile.ix)) seeThrough(ground);
  group.add(ground);
  if (tile.name === 'Sky Fair') {
    // (under the islands, where their walls were taken away: a floor of soft cloud, not the plinth)
    const under = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), flat('#e6e1f7'));
    under.rotation.x = -Math.PI / 2;
    under.position.set(tile.cx, SKY.cloud - 0.42, tile.cz);
    under.receiveShadow = true;
    group.add(under);
  }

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

// The board's sides: layers of soil all round, in each area's own colours (warm soil under the meadows,
// grey-blue rock under the snow, dark earth and red clay under the jungle, basalt with glowing seams
// under Lava Island, sandstone under the desert, cloud under the Sky Fair), fading into each other
// across a few metres with the layers interlocking, the way rock beds do
const SOILS = {
  meadow: { bands: ['#c07f50', '#ad6d46', '#cf915f', '#b7774b', '#9c613f', '#c88857'], base: '#8a5538' },
  ridge: { bands: [...P.strata, '#c48a58'], base: '#8a5538' },
  snow: { bands: ['#cdd8ff', '#e4eaff', '#b9c6f5', '#f4f6ff', '#c4d0fb', '#adbcef'], base: '#8d9bd6' }, // (bluer than it looks: the sides mostly see the green-lit ground)
  jungle: { bands: ['#7d4f34', '#5e3b29', '#a5553a', '#6d4a2f', '#8c5a3b', '#53352a'], base: '#45291f' },
  lava: { bands: ['#5a4e5f', '#463d4e', '#6a5d6f', '#4d4352', '#7c6e80', '#41394a'], base: '#332b39', seam: '#ff7a2a' },
  desert: { bands: ['#e07a45', '#efa064', '#c9573c', '#f3cd8e', '#de9058', '#b2472f'], base: '#9a4a32' },
  sky: { bands: ['#fbfaff', '#e9e4fa', '#fbfaff', '#fbe6f0', '#d9d6f0'], base: '#d9d6f0' },
};
const SOIL_KEYS = Object.keys(SOILS);
for (const k of SOIL_KEYS) { SOILS[k].bands = SOILS[k].bands.map((h) => new THREE.Color(h)); SOILS[k].base = new THREE.Color(SOILS[k].base); }
// what's above a spot on the board's edge (as weights over the areas)
function soilHere(x, z, w) {
  x = Math.min(WORLD.maxX - 0.01, Math.max(WORLD.minX + 0.01, x)); z = Math.min(WORLD.maxZ - 0.01, Math.max(WORLD.minZ + 0.01, z)); // (round the corners)
  const t = TILES.find((q) => inTile(q, x, z));
  const name = t ? t.name : 'Meadow Road';
  if (name === 'Snowy Peaks') w.snow += 1;
  else if (name === 'Back Country') { const j = Math.max(jungleness(x, z), smooth(-9, -1, x) * smooth(-70, -78, z)); w.jungle += j; w.snow += 1 - j; } // (snow under the tail's peak, jungle towards the head)
  else if (name === 'Lava Island') w.lava += 1;
  else if (name === 'Desert Canyon') w.desert += 1;
  else if (name === 'Sky Fair') { if (x > SKY.x0 + 0.6) w.sky += 1; else w.desert += z < -36 ? 1 : 0, w.meadow += z < -36 ? 0 : 1; }
  else { const r = smooth(0.2, 0.4, ridgeMask(x, z)) * smooth(0.5, 1.3, rawHeight(x, z)); w.ridge += r; w.meadow += 1 - r; }
}
// (averaged along the edge, so one area fades into the next over about eight metres)
const soilMemo = new Map();
function soilWeights(x, z, ux, uz) {
  const key = x.toFixed(3) + ',' + z.toFixed(3);
  if (soilMemo.has(key)) return soilMemo.get(key);
  const w = {}; for (const k of SOIL_KEYS) w[k] = 0;
  for (let k = -16; k <= 16; k++) soilHere(x + ux * k * 0.25, z + uz * k * 0.25, w);
  for (const k of SOIL_KEYS) w[k] /= 33;
  soilMemo.set(key, w);
  return w;
}
// the layers: their tops, from high up down to the base (each its own thickness)
const LAYERS = (() => {
  const out = []; let y = 16, j = 0;
  while (y > BASE_Y + 0.55) { out.push(y); y -= 0.34 + 0.34 * hash(j * 3.7 + 11); j++; }
  return out;
})();
const layerTop = (j, x, z) => Math.max(BASE_Y + 0.55, LAYERS[j] + 0.09 * Math.sin(x * 0.55 + z * 0.4 + j * 1.9) + 0.05 * Math.sin(x * 1.3 - z * 0.9 + j * 0.7));
// a layer's colour: each area's colour for it, mixed by how much of that area is above, but with each
// layer switching over at its own point (so the layers interlock rather than smudge)
function layerColor(j, w, out) {
  let sum = 0; out.setRGB(0, 0, 0);
  for (let b = 0; b < SOIL_KEYS.length; b++) {
    const k = SOIL_KEYS[b]; if (w[k] <= 0) continue;
    const ww = clamp01((w[k] - 0.5 + 0.6 * (hash(j * 13.1 + b * 7.3) - 0.5)) * 6 + 0.5) + 1e-4 * w[k];
    if (ww <= 0) continue;
    const bands = SOILS[k].bands, c = bands[j % bands.length];
    out.r += c.r * ww; out.g += c.g * ww; out.b += c.b * ww; sum += ww;
  }
  return out.multiplyScalar(1 / Math.max(1e-6, sum));
}

function buildSkirt(tile) {
  const verts = [], cols = [], gVerts = [], gCols = [];
  const cRoad = new THREE.Color(P.road), cTrack = new THREE.Color(P.track);
  const top = new THREE.Color(), lc = new THREE.Color(), base = new THREE.Color(), seamC = SOILS.lava.seam = new THREE.Color(SOILS.lava.seam);
  const x0 = tile.cx - HALF, x1 = tile.cx + HALF, z0 = tile.cz - HALF, z1 = tile.cz + HALF;
  // only the outside edges of the world get soil sides; shared edges are hidden inside the ground
  // (each with which way is along it, and which way is out)
  const edges = [];
  if (!tileAt(tile.cx, tile.cz + SIZE)) edges.push({ at: (t) => [x0 + t * SIZE, z1], u: [1, 0], n: [0, 1] });
  if (!tileAt(tile.cx, tile.cz - SIZE)) edges.push({ at: (t) => [x0 + t * SIZE, z0], u: [1, 0], n: [0, -1] });
  if (!tileAt(tile.cx - SIZE, tile.cz)) edges.push({ at: (t) => [x0, z0 + t * SIZE], u: [0, 1], n: [-1, 0] });
  if (!tileAt(tile.cx + SIZE, tile.cz)) edges.push({ at: (t) => [x1, z0 + t * SIZE], u: [0, 1], n: [1, 0] });
  const quad = (a, b, ya0, ya1, yb0, yb1, col, V = verts, C = cols, colB = col) => {
    V.push(a[0], ya0, a[1], b[0], yb0, b[1], b[0], yb1, b[1]);
    V.push(a[0], ya0, a[1], b[0], yb1, b[1], a[0], ya1, a[1]);
    for (const c of [col, colB, colB, col, colB, col]) C.push(c.r, c.g, c.b);
  };
  const lcB = new THREE.Color(), baseB = new THREE.Color();
  const baseOf = (w, out) => {
    out.setRGB(0, 0, 0); let sw = 0;
    for (const k of SOIL_KEYS) if (w[k] > 0) { out.r += SOILS[k].base.r * w[k]; out.g += SOILS[k].base.g * w[k]; out.b += SOILS[k].base.b * w[k]; sw += w[k]; }
    return out.multiplyScalar(1 / sw);
  };
  for (const edge of edges) {
    const seg = segs(tile);
    for (let s = 0; s < seg; s++) {
      const a = edge.at(s / seg), b = edge.at((s + 1) / seg);
      const ya = heightAt(a[0], a[1]), yb = heightAt(b[0], b[1]);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const nr = nearestRoad(mx, mz);
      if (nr.d < ROAD_W / 2) top.copy(nr.road.name === 'track' || nr.road.name === 'exit' ? cTrack : cRoad);
      else {
        groundColor(mx, (ya + yb) / 2, mz, top);
        if (top.equals(colors.low) || top.g > top.r) top.copy(colors.edge); // grass reads darker from the side
      }
      quad(a, b, ya, ya - 0.32, yb, yb - 0.32, top);
      let ta = ya - 0.32, tb = yb - 0.32;
      // (what's above each end, so the colours run smoothly along the edge)
      const wa = soilWeights(a[0], a[1], edge.u[0], edge.u[1]), wb = soilWeights(b[0], b[1], edge.u[0], edge.u[1]), w = wa;
      if (tile.name === 'Sky Fair' && mx > SKY.x0 + 1 && w.sky > 0.99) {
        // the Sky Fair's side: layers of cloud, all the way down (soft white, lilac and blue)
        const bands = [skyCols.cloud, skyCols.lilac, skyCols.cloud, skyCols.blush, skyCols.shade];
        let y0a = ta, y0b = tb;
        for (let k = 0; y0a > BASE_Y + 0.01 || y0b > BASE_Y + 0.01; k++) {
          const wob = 0.12 * Math.sin(mx * 0.9 + mz * 0.7 + k * 2.1);
          const na = Math.max(BASE_Y, Math.min(y0a, SKY.cloud - 0.15 - k * 0.42 + wob)), nb = Math.max(BASE_Y, Math.min(y0b, SKY.cloud - 0.15 - k * 0.42 + wob));
          quad(a, b, y0a, na, y0b, nb, bands[k % bands.length]);
          y0a = na; y0b = nb;
          if (k > 12) break;
        }
        continue;
      }
      // the layers, each down to the next one's top
      for (let j = 0; j < LAYERS.length; j++) {
        const na = Math.min(ta, j + 1 < LAYERS.length ? layerTop(j + 1, a[0], a[1]) : BASE_Y + 0.55);
        const nb = Math.min(tb, j + 1 < LAYERS.length ? layerTop(j + 1, b[0], b[1]) : BASE_Y + 0.55);
        if (ta > na + 0.001 || tb > nb + 0.001) {
          quad(a, b, ta, na, tb, nb, layerColor(j, wa, lc), verts, cols, layerColor(j, wb, lcB));
          // (under Lava Island, thin seams of glowing lava between some of the layers)
          if (w.lava > 0.35 && j % 3 === 1 && hash(j * 5.1 + Math.floor(mx * 0.25 + mz * 0.25)) < 0.75 * w.lava) {
            const o = 0.012, A = [a[0] + edge.n[0] * o, a[1] + edge.n[1] * o], B = [b[0] + edge.n[0] * o, b[1] + edge.n[1] * o];
            const th = 0.05 + 0.025 * Math.sin(mx * 2.1 + mz * 1.7 + j);
            if (na + th < ta && nb + th < tb) quad(A, B, na + th, na, nb + th, nb, seamC, gVerts, gCols);
          }
        }
        ta = na; tb = nb;
        if (ta <= BASE_Y + 0.551 && tb <= BASE_Y + 0.551) break;
      }
      // and the darker base
      quad(a, b, Math.min(ta, BASE_Y + 0.55), BASE_Y, Math.min(tb, BASE_Y + 0.55), BASE_Y, baseOf(wa, base), verts, cols, baseOf(wb, baseB));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, flat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  if (!gVerts.length) return mesh;
  const g = new THREE.Group(); g.add(mesh);
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(gVerts, 3));
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gCols, 3));
  g.add(new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  return g;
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

// a strip lit as if it were smooth and level (flat shading would stripe a pale road's gentle
// twists, one triangle lighter than the next)
export function smoothStrip(verts, color, extra = {}) {
  const m = stripMesh(verts, color, { flatShading: false, ...extra });
  const n = m.geometry.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, n.getY(i) < 0 ? -1 : 1, 0); // (facing the way its triangles do: they're seen from either side)
  return m;
}

// like band(), but the offsets are worked out per sample (the drift road changes width)
// (ground: the strip follows the ground's height instead of the road's own, like the summit road's mouth)
export function bandBy(r, fa, fb, lift0, from = 0, to = r.length - 1, ground = null, liftBy = null) {
  const v = [];
  const lift = lift0;
  if (ground) {
    for (let i = from; i < to; i++) {
      const p = r[i], q = r[i + 1], a0 = fa(p), b0 = fb(p), a1 = fa(q), b1 = fb(q);
      const pt = (o, w) => { const x = o.x + o.nx * w, z = o.z + o.nz * w; return [x, ground(x, z) + lift, z]; };
      // (in narrow pieces across, so it follows the ground's shape)
      const n = Math.max(1, Math.ceil(Math.max(b0 - a0, b1 - a1) / 0.35));
      for (let k = 0; k < n; k++) {
        const pa = a0 + ((b0 - a0) * k) / n, pb = a0 + ((b0 - a0) * (k + 1)) / n, qa = a1 + ((b1 - a1) * k) / n, qb = a1 + ((b1 - a1) * (k + 1)) / n;
        v.push(...pt(p, pb), ...pt(p, pa), ...pt(q, qa), ...pt(p, pb), ...pt(q, qa), ...pt(q, qb));
      }
    }
    return v;
  }
  for (let i = from; i < to; i++) {
    const p = r[i], q = r[i + 1], a0 = fa(p), b0 = fb(p), a1 = fa(q), b1 = fb(q);
    if (b0 - a0 < 0.005 && b1 - a1 < 0.005) continue; // (nothing there)
    const lift = lift0 + (liftBy ? liftBy(p) : 0);
    const pk = p.bk || 0, qk = q.bk || 0; // (tilted across, where it's banked)
    v.push(p.x + p.nx * b0, p.y + lift + b0 * pk, p.z + p.nz * b0, p.x + p.nx * a0, p.y + lift + a0 * pk, p.z + p.nz * a0, q.x + q.nx * a1, q.y + lift + a1 * qk, q.z + q.nz * a1);
    v.push(p.x + p.nx * b0, p.y + lift + b0 * pk, p.z + p.nz * b0, q.x + q.nx * a1, q.y + lift + a1 * qk, q.z + q.nz * a1, q.x + q.nx * b1, q.y + lift + b1 * qk, q.z + q.nz * b1);
  }
  return v;
}

// One road surface drifting over another, so they don't meet in a straight line: from sample a (none
// of it) to sample b (all of it; a > b runs the other way), ragged tongues growing in from both edges
// and loose patches in the middle (snow blowing on, sand drifting across, ash creeping in), or with
// centre: true one tongue down the middle thinning out (a fan spilling out of a mouth)
export function driftOver(r, a, b, lift, seed = 0, { centre = false, patches = true, edges = true, reach = 1 } = {}) {
  const v = [], lo = Math.min(a, b), hi = Math.max(a, b);
  const at = new Map(); for (let i = lo; i <= hi + 1 && i < r.length; i++) at.set(r[i], i);
  const f = (i) => clamp01((i - a) / (b - a));
  const wob = (i, s) => 0.38 * Math.sin(i * 0.17 + s * 2.1 + seed) + 0.2 * Math.sin(i * 0.47 + s * 4.3 + seed * 1.7) + 0.06 * Math.sin(i * 1.3 + s + seed * 3.1);
  const hw = (p) => p.hw || r.width / 2;
  if (centre) {
    const c = (p) => { const i = at.get(p) ?? lo; return clamp01(f(i) * 1.3 - 0.1 + 0.25 * wob(i, 0)); };
    v.push(...bandBy(r, (p) => -hw(p) * c(p), (p) => hw(p) * c(p), lift, lo, hi));
  } else if (edges) {
    for (const sd of [-1, 1]) {
      const w = (p) => { const i = at.get(p) ?? lo; return hw(p) * 1.05 * reach * clamp01(f(i) * 1.35 - 0.12 + 0.3 * wob(i, sd)); };
      if (sd < 0) v.push(...bandBy(r, (p) => -hw(p), (p) => -hw(p) + w(p), lift, lo, hi));
      else v.push(...bandBy(r, (p) => hw(p) - w(p), (p) => hw(p), lift, lo, hi));
    }
  }
  if (patches) {
    // (loose patches, more of them the further in)
    for (let i = lo + 2; i < hi - 8;) {
      const len = 6 + Math.floor(hash(i + seed) * 12), to = Math.min(hi - 2, i + len);
      if (hash(i * 1.3 + seed + 5) < 0.25 + 0.7 * f(i)) {
        const o = (hash(i + seed + 1) - 0.5) * hw(r[i]) * 1.1, w = 0.18 + hash(i + seed + 2) * 0.32;
        const wid = (p, k2) => { const k = at.get(p) ?? i, e = Math.min(k - i, to - k) / 4; return w * Math.min(1, Math.max(0.1, e)) * (0.75 + 0.25 * Math.sin(k * 0.5 + k2 + i)); };
        v.push(...bandBy(r, (p) => o - wid(p, 1), (p) => o + wid(p, 2), lift + 0.001, i, to));
      }
      i = to + 2 + Math.floor(hash(i + seed + 4) * 6);
    }
  }
  return v;
}

function buildRoad() {
  const group = new THREE.Group();
  // the link road and the drift road look like the meadow road; the drift road also gets white
  // edge lines, and its centre line runs right through the hairpins
  {
    group.add(stripMesh(band(link, -link.width / 2, link.width / 2, 0.038), P.road, { roughness: 0.85 }));
    const dashes = [];
    for (let i = 4; i < link.length - 14; i += 9) dashes.push(...band(link, -0.07, 0.07, 0.058, i, i + 4));
    group.add(stripMesh(dashes, P.roadLine));
    group.add(stripMesh(bandBy(drift, (p) => -p.hw, (p) => p.hw, 0.042), P.road, { roughness: 0.85 }));
    const lines = [];
    for (let i = 26; i < drift.length - 4; i += 9) lines.push(...band(drift, -0.07, 0.07, 0.062, i, i + 4));
    // (the edge lines start once it's clear of the link road)
    const e0 = drift.findIndex((p) => link.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > link.width / 2 + p.hw - 0.2));
    lines.push(...bandBy(drift, (p) => p.hw - 0.24, (p) => p.hw - 0.12, 0.062, e0));
    // (the right-hand line breaks for the summit road's mouth)
    lines.push(...bandBy(drift, (p) => -p.hw + 0.12, (p) => -p.hw + 0.24, 0.062, e0, SUMMIT_MOUTH.a));
    lines.push(...bandBy(drift, (p) => -p.hw + 0.12, (p) => -p.hw + 0.24, 0.062, SUMMIT_MOUTH.b));
    // the summit road, from just inside the drift road's edge
    const s0 = summit.findIndex((p) => p.z < -26.2);
    // (its mouth follows the ground, which eases from the drift road's height into its own)
    const g = (x, z) => heightAt(x, z), ends = summit.length - 1;
    // (then, in the snow, it's an icy road between snow banks)
    const iS = summit.findIndex((p) => p.snow);
    group.add(stripMesh(bandBy(summit, (p) => -p.hw, (p) => p.hw, 0.05, s0, iS, g), P.road, { roughness: 0.85 })); // (over the drift road's edge)
    // (and on a little way under the snow, which blows onto it in tongues from the edges)
    group.add(stripMesh(bandBy(summit, (p) => -p.hw, (p) => p.hw, 0.05, iS - 1, iS + 56), P.road, { roughness: 0.85 }));
    group.add(smoothStrip(driftOver(summit, iS - 52, iS + 52, 0.066, 3), P.snowPacked, { roughness: 0.95 }));
    for (let i = SUMMIT_MOUTH.i0 + 14; i < iS - 6; i += 9) lines.push(...band(summit, -0.07, 0.07, 0.062, i, i + 4));
    lines.push(...bandBy(summit, (p) => p.hw - 0.24, (p) => p.hw - 0.12, 0.062, SUMMIT_MOUTH.i0 + 12, iS, g), ...bandBy(summit, (p) => p.hw - 0.24, (p) => p.hw - 0.12, 0.062, iS - 1, iS + 30));
    lines.push(...bandBy(summit, (p) => -p.hw + 0.12, (p) => -p.hw + 0.24, 0.062, SUMMIT_MOUTH.i0 + 12, iS, g), ...bandBy(summit, (p) => -p.hw + 0.12, (p) => -p.hw + 0.24, 0.062, iS - 1, iS + 30));
    // in the snow it's a road of packed white snow (no lines), with patches of blue ice on it;
    // lower down the snow thaws away in patches into a jungle road of red-brown earth with ruts
    const { iT, iJ } = SNOW_ROAD;
    const thawW = (p) => { const k = summit.indexOf(p); return p.thaw <= 0 ? 1 : Math.max(0, 1 - p.thaw * 1.25 + 0.18 * Math.sin(k * 0.37)); };
    group.add(smoothStrip(bandBy(summit, (p) => -(p.hw + 0.05) * thawW(p), (p) => (p.hw + 0.05) * thawW(p), 0.055, iS + 48, iT + Math.round((iJ - iT) * 0.8)), P.snowPacked, { roughness: 0.95 }));
    const ice = [], gloss = [];
    for (let i = iS + 64; i < iT - 14;) {
      const len = 10 + Math.floor(hash(i) * 22), o = (hash(i + 1) - 0.5) * summit[i].hw * 0.9, w = 0.45 + hash(i + 2) * summit[i].hw * 0.55;
      const to = Math.min(iT - 6, i + len);
      // (rounded off at each end)
      // (irregular: wider and narrower along it, and not quite symmetric)
      const wid = (p, s) => { const k = summit.indexOf(p), e = Math.min(k - i, to - k) / 5; return w * Math.min(1, Math.max(0.12, e)) * (0.72 + 0.28 * Math.sin(k * 0.45 + s * 1.7 + i)); };
      ice.push(...bandBy(summit, (p) => o - wid(p, 1), (p) => o + wid(p, 2), 0.062, i, to));
      if (hash(i + 3) < 0.45) gloss.push(...bandBy(summit, (p) => o - wid(p, 3) * 0.5, (p) => o - wid(p, 3) * 0.5 + 0.07, 0.068, i + 4, to - 4));
      i = to + 6 + Math.floor(hash(i + 4) * 18);
    }
    group.add(smoothStrip(ice, P.ice, { roughness: 0.35 }));
    group.add(smoothStrip(gloss, P.iceLine, { roughness: 0.2 }));
    // the earth road (not over the rope bridge: that's planks, see jungle.js)
    const dirt = [], ruts = [];
    const spans = (r, from, to, fn) => { let k = from; while (k < to) { while (k < to && r[k].deck) k++; let e = k; while (e < to && !r[e].deck) e++; if (e - k > 1) fn(k, e); k = e + 1; } };
    spans(summit, iT - 2, SNOW_ROAD.iL, (k, e) => {
      dirt.push(...bandBy(summit, (p) => -p.hw, (p) => p.hw, 0.045, k, e));
      for (const sd of [-1, 1]) ruts.push(...bandBy(summit, (p) => sd * 0.62 - 0.14, (p) => sd * 0.62 + 0.14, 0.05, Math.max(k, iT + 20), e));
    });
    // the cave road: like the drift road up to the cave mouth, sandy inside, earth out of the head
    const { iE, iH } = CAVE;
    group.add(stripMesh(bandBy(cave, (p) => -p.hw, (p) => p.hw, 0.042, 0, iE + 2), P.road, { roughness: 0.85 }));
    for (let i = 6; i < iE - 4; i += 9) lines.push(...band(cave, -0.07, 0.07, 0.062, i, i + 4));
    lines.push(...bandBy(cave, (p) => p.hw - 0.24, (p) => p.hw - 0.12, 0.062, 0, iE));
    lines.push(...bandBy(cave, (p) => -p.hw + 0.12, (p) => -p.hw + 0.24, 0.062, 0, iE));
    group.add(stripMesh(bandBy(cave, (p) => -p.hw, (p) => p.hw, 0.04, iE + 1, iH), P.caveRoad, { roughness: 0.95 }));
    // (sand blown out over the last of the asphalt at the mouth, and spilling out of the head's mouth
    // in a fan over the earth, with a puddle or two)
    group.add(stripMesh([...driftOver(cave, iE - 46, iE + 3, 0.066, 17), ...driftOver(cave, iH + 46, iH - 2, 0.049, 19, { centre: true })], P.caveRoad, { roughness: 0.95 }));
    {
      const pud = [];
      for (const [k, o, w, len] of [[iH + 16, -0.75, 0.2, 11], [iH + 33, 0.7, 0.16, 9]]) {
        pud.push(...bandBy(cave, (p) => { const e = Math.min(cave.indexOf(p) - k, k + len - cave.indexOf(p)) / 4; return o - w * Math.min(1, Math.max(0.15, e)); }, (p) => { const e = Math.min(cave.indexOf(p) - k, k + len - cave.indexOf(p)) / 4; return o + w * 0.9 * Math.min(1, Math.max(0.15, e)); }, 0.052, k, k + len));
      }
      group.add(smoothStrip(pud, '#86ab9f', { roughness: 0.12 })); // (muddy water)
    }
    dirt.push(...bandBy(cave, (p) => -p.hw, (p) => p.hw, 0.043, iH - 1, cave.length - 1));
    for (const sd of [-1, 1]) ruts.push(...bandBy(cave, (p) => sd * 0.62 - 0.14, (p) => sd * 0.62 + 0.14, 0.048, iH, cave.length - 8));
    // on Lava Island: a road of pale warm stone with darker edges and glowing orange dashes, easy to
    // see against the dark rock, by day and by the lava's light at dusk
    {
      const iL = SNOW_ROAD.iL, isle = [], edge = [], dash = [];
      // (the desert roads a touch higher, so they lie over the spiral where they run into it)
      for (const [r, a, b, up] of [[summit, iL - 1, ends, 0], [desertUp, 0, desertUp.length - 1, 0.012]]) {
        // (the stone starts under the dirt a little way out in the desert; the lines once it's clear of it)
        const s0 = r === desertUp ? r.findIndex((p) => p.x < DIRT_X1) : a;
        const l0 = r === desertUp ? r.findIndex((p) => p.x < DIRT_X0 + 1.2) : a + 2;
        const l1 = b;
        isle.push(...bandBy(r, (p) => -p.hw, (p) => p.hw, 0.05 + up, s0, b));
        edge.push(...bandBy(r, (p) => p.hw - 0.22, (p) => p.hw - 0.04, 0.056 + up, l0, l1));
        edge.push(...bandBy(r, (p) => -p.hw + 0.04, (p) => -p.hw + 0.22, 0.056 + up, l0, l1));
        for (let i = l0 + (r === summit ? 50 : 4); i < l1 - 10; i += 10) dash.push(...band(r, -0.08, 0.08, 0.059 + up, i, i + 5)); // (on the summit road, once it's clear of the earth)
      }
      // where the desert's rally roads come in: the stone road runs on a little way under the dirt, and
      // the dirt thins out over it in ragged patches, so one turns into the other instead of meeting it in a line
      for (const r of [canyon, bypass]) { const k = r.findIndex((p) => p.x < DIRT_X1 && p.z < CANYON.z1); if (k >= 0) isle.push(...bandBy(r, (p) => -p.hw, (p) => p.hw, 0.05, k, r.length - 1)); }
      // (where the jungle road comes onto the island: the pale stones start as loose slabs in the earth,
      // the earth runs on over the stone in a thinning tongue, and grey ash creeps in along both edges)
      isle.push(...driftOver(summit, iL - 56, iL, 0.047, 11, { edges: false }));
      dirt.push(...driftOver(summit, iL + 46, iL - 2, 0.058, 7, { centre: true }));
      group.add(stripMesh([...driftOver(summit, iL - 70, iL, 0.061, 13, { reach: 0.32, patches: false }), ...driftOver(summit, iL + 70, iL, 0.061, 13, { reach: 0.32, patches: false })], P.ash, { roughness: 0.95 }));
      group.add(stripMesh(isle, P.lavaRoad, { roughness: 0.85 }));
      group.add(stripMesh(edge, P.lavaRoadEdge, { roughness: 0.9 }));
      group.add(stripMesh(dash, P.lavaRoadLine, { emissive: P.lavaRoadLine, emissiveIntensity: 0.35 }));
    }
    // the canyon's rally road and its bypass: dusty orange dirt with two darker ruts (none over the
    // jump's gap)
    {
      const dust = [], ruts2 = [];
      const runs = (r, fn) => { let k = 0; while (k < r.length) { while (k < r.length && r[k].gap) k++; let e = k; while (e < r.length && !r[e].gap) e++; if (e - k > 1) fn(k, e - 1); k = e; } };
      // (near Lava Island the dirt thins out in patches over the stone road, on up to the bridges)
      const fade = (r, p) => { const k = r.indexOf(p), f = smooth(DIRT_X0, DIRT_X1, p.x); return f >= 1 ? 1 : clamp01(f * 1.3 - 0.1 + 0.16 * Math.sin(k * 0.16) + 0.06 * Math.sin(k * 0.37 + 1)); };
      for (const [r, up] of [[canyon, 0], [bypass, 0.008]]) runs(r, (a, b) => {
        const over = (p) => (p.z < CANYON.z1 ? 0.02 * smooth(DIRT_X1 + 1.2, DIRT_X1, p.x) : 0); // (over the stone)
        dust.push(...bandBy(r, (p) => -p.hw * fade(r, p), (p) => p.hw * fade(r, p), 0.045 + up, a, b, null, over));
        for (const sd of [-1, 1]) ruts2.push(...bandBy(r, (p) => sd * 0.62 - 0.15 * smooth(0.45, 0.8, fade(r, p)), (p) => sd * 0.62 + 0.15 * smooth(0.45, 0.8, fade(r, p)), 0.05 + up, a, b, null, over));
      });
      {
        const r = desertUp, b = r.findLastIndex((p) => p.x > DIRT_X0);
        if (b > 0) dust.push(...bandBy(r, (p) => -p.hw * fade(r, p), (p) => p.hw * fade(r, p), 0.082, 0, b));
      }
      // (where the raceway's exit lane runs into the desert: sand blows across its last few metres,
      // and broken bits of its asphalt lie in the dirt a little way on)
      dust.push(...driftOver(exitLane, exitLane.length - 56, exitLane.length - 1, 0.07, 23));
      // the dunes road: a paler, sandier track with soft ruts; where it leaves the rally road and where
      // it meets the bypass its sand drifts out over their dirt in a ragged tongue, so neither one stops
      // in a line
      {
        const N = dunes.length;
        const a0 = dunes.findIndex((p) => Math.hypot(p.x - canyon[nearIx(canyon, p.x, p.z)].x, p.z - canyon[nearIx(canyon, p.x, p.z)].z) > canyon[nearIx(canyon, p.x, p.z)].hw);
        const b0 = dunes.findLastIndex((p) => Math.hypot(p.x - bypass[nearIx(bypass, p.x, p.z)].x, p.z - bypass[nearIx(bypass, p.x, p.z)].z) > bypass[nearIx(bypass, p.x, p.z)].hw);
        const sand = [...bandBy(dunes, (p) => -p.hw, (p) => p.hw, 0.044, a0, b0)];
        sand.push(...driftOver(dunes, 0, a0 + 26, 0.068, 41, { centre: true }), ...driftOver(dunes, N - 1, b0 - 26, 0.068, 43, { centre: true }));
        const rut = [];
        for (const sd of [-1, 1]) rut.push(...bandBy(dunes, (p) => sd * 0.6 - 0.13, (p) => sd * 0.6 + 0.13, 0.072, a0 + 18, b0 - 18));
        group.add(stripMesh(sand, P.duneTrack, { roughness: 0.95 }));
        group.add(stripMesh(rut, P.duneRut, { roughness: 0.95 }));
      }
      group.add(stripMesh(driftOver(canyon, 44, 0, 0.047, 29, { edges: false }), P.track, { roughness: 0.85 }));
      group.add(stripMesh(dust, P.rallyDirt, { roughness: 0.95 }));
      group.add(stripMesh(ruts2, P.rallyRut, { roughness: 0.95 }));
    }
    group.add(stripMesh(dirt, P.dirt, { roughness: 0.95 }));
    group.add(stripMesh(ruts, P.dirtDark, { roughness: 0.95 }));
    group.add(stripMesh(lines, P.roadLine));
    for (const m of [...group.children]) if (m.isMesh) seeThrough(m, onRange, -0.5);
  }
  for (const r of [road, track, exitLane]) {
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
