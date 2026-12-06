import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from './palette.js';
import { glow } from './glow.js';
import { TILES, HALF, ROAD_W, pond, nearestRoad, heightAt, beside, roadAt, road } from './terrain.js';
import { breakable } from './breakables.js';

export { glow };

export const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0, ...extra });

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const shadowy = (obj) => {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return obj;
};

// --- Placement helpers, shared by every tile ---------------------------------
// ctx collects everything a tile adds: meshes, lamp lights, footprints and per-frame animations.
export function makeContext(seed) {
  const ctx = { group: new THREE.Group(), lights: [], taken: [], ticks: [], rand: rng(seed) };
  ctx.pick = (arr) => arr[Math.floor(ctx.rand() * arr.length)];
  ctx.place = (obj, { x, z, y, yaw = 0 }, radius = 0) => {
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    ctx.group.add(obj);
    if (radius) ctx.taken.push([x, z, radius]);
    return obj;
  };
  ctx.free = (x, z, r) => !ctx.taken.some(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) < tr + r);
  return ctx;
}

// sink buildings a little so they never float on a slope
export const settle = (x, z, r) =>
  Math.min(heightAt(x - r, z - r), heightAt(x + r, z - r), heightAt(x - r, z + r), heightAt(x + r, z + r), heightAt(x, z)) - 0.05;

// push a spot away from the road until its whole footprint is clear of every part of the road
export const clearOfRoad = (i, side, off, r, rd = road) => {
  let at = beside(i, side, off, rd);
  for (let k = 0; k < 20 && nearestRoad(at.x, at.z).d < ROAD_W / 2 + r + 0.4; k++) at = beside(i, side, (off += 0.3), rd);
  return at;
};

// --- Trees ----------------------------------------------------------------
const trunkMat = mat(P.trunk);
export const leafMats = P.leaf.map((c) => mat(c));
const blossomMat = mat(P.blossom);

function roundTree(rand, s, leaf) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.15 * s, 0.8 * s, 6), trunkMat);
  trunk.position.y = 0.4 * s;
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72 * s, 0), leaf);
  crown.position.y = 1.2 * s;
  crown.scale.set(1, 0.88 + rand() * 0.25, 1);
  crown.rotation.set(rand(), rand() * 3, rand());
  g.add(trunk, crown);
  if (rand() < 0.5) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 * s, 0), leaf);
    puff.position.set(0.45 * s, 1.0 * s, 0.2 * s);
    g.add(puff);
  }
  return g;
}

export function pineTree(rand, s, leaf) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 0.6 * s, 5), trunkMat);
  trunk.position.y = 0.3 * s;
  g.add(trunk);
  [[0.75, 0.95, 0.75], [0.56, 0.8, 1.3], [0.36, 0.62, 1.78]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 6), leaf);
    c.position.y = y * s;
    c.rotation.y = rand();
    g.add(c);
  });
  return g;
}

// Scatter trees inside a tile, skipping the road, footprints, the board edge and anything `ok` rejects
export function scatterTrees(ctx, tile, count, { ok = () => true, pineOdds = 0.3, blossomOdds = 0.12 } = {}) {
  const { rand } = ctx;
  let planted = 0, tries = 0;
  while (planted < count && tries < 3000) {
    tries++;
    const x = tile.cx + (rand() * 2 - 1) * (HALF - 0.8);
    const z = tile.cz + (rand() * 2 - 1) * (HALF - 0.8);
    if (nearestRoad(x, z).d < ROAD_W / 2 + 1.1 || !ctx.free(x, z, 0.6)) continue;
    const y = heightAt(x, z);
    if (!ok(x, z, y)) continue;
    const s = 0.75 + rand() * 0.55;
    const tree = rand() < (y > 1.6 ? 0.6 : pineOdds)
      ? pineTree(rand, s, ctx.pick(leafMats))
      : roundTree(rand, s, rand() < blossomOdds ? blossomMat : ctx.pick(leafMats));
    shadowy(tree);
    ctx.place(tree, { x, z, y: y - 0.05, yaw: rand() * Math.PI * 2 }, 0.55);
    breakable(ctx, tree, 'tree');
    planted++;
  }
}

const rockMat = mat(P.rock);
export function rock(ctx, x, z, r, material = rockMat) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), material);
  m.scale.y = 0.65;
  m.rotation.set(ctx.rand(), ctx.rand() * 3, ctx.rand());
  shadowy(m);
  return ctx.place(m, { x, z, y: heightAt(x, z) + r * 0.2 });
}

const flowerMats = P.flower.map((c) => mat(c, { roughness: 0.6 }));
const petal = new THREE.IcosahedronGeometry(0.075, 0);
export function scatterFlowers(ctx, tile, clusters, ok = () => true) {
  const { rand } = ctx;
  for (let k = 0; k < clusters; k++) {
    const cx = tile.cx + (rand() * 2 - 1) * (HALF - 1), cz = tile.cz + (rand() * 2 - 1) * (HALF - 1);
    if (nearestRoad(cx, cz).d < ROAD_W / 2 + 0.7 || !ok(cx, cz, heightAt(cx, cz))) continue;
    const m = ctx.pick(flowerMats);
    for (let f = 0; f < 5; f++) {
      const x = cx + (rand() - 0.5) * 0.7, z = cz + (rand() - 0.5) * 0.7;
      const fl = new THREE.Mesh(petal, m);
      fl.position.set(x, heightAt(x, z) + 0.08, z);
      fl.userData.noInk = true; // too small for outlines
      ctx.group.add(fl);
    }
  }
}

// --- Buildings and street furniture --------------------------------------------
export function cottage({ roof, wall = P.wall, w = 2.2, d = 1.8, h = 1.4, chimney = true, roofH = 0.95 }) {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
  walls.position.y = h / 2;
  g.add(walls);

  // gable roof: an extruded triangle, overhanging a little
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.22, 0), new THREE.Vector2(w / 2 + 0.22, 0), new THREE.Vector2(0, roofH)]);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 0.3, bevelEnabled: false });
  rg.translate(0, 0, -(d + 0.3) / 2);
  const roofMesh = new THREE.Mesh(rg, mat(roof, { roughness: 0.7 }));
  roofMesh.position.y = h;
  g.add(roofMesh);

  if (chimney) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.6, 0.26), mat(P.wallAlt));
    c.position.set(w * 0.25, h + 0.65, -d * 0.15);
    g.add(c);
  }

  // front (+z): door and a window; back and sides get windows too
  const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.42, w * 0.3), Math.min(0.72, h * 0.55), 0.06), mat(P.woodDark));
  door.position.set(-w * 0.18, Math.min(0.36, h * 0.275), d / 2 + 0.02);
  g.add(door);
  const ws = Math.min(0.42, w * 0.25);
  [[w * 0.24, h * 0.6, d / 2 + 0.02], [-w * 0.2, h * 0.6, -d / 2 - 0.02]].forEach(([x, y, z]) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(ws, ws * 0.9, 0.06), glow.window);
    win.position.set(x, y, z);
    g.add(win);
  });
  [w / 2 + 0.02, -w / 2 - 0.02].forEach((x) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, ws * 0.85, ws * 0.9), glow.window);
    win.position.set(x, h * 0.6, 0);
    g.add(win);
  });
  return shadowy(g);
}

// Roadside juice stand (ref 14): striped awning and a giant orange on top
function juiceStand() {
  const g = new THREE.Group();
  const wood = mat(P.standWood), dark = mat(P.woodDark);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.8), wood);
  counter.position.y = 0.425;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.95), dark);
  top.position.y = 0.89;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 0.1), wood);
  back.position.set(0, 1.4, -0.38);
  g.add(counter, top, back);
  [-0.8, 0.8].forEach((x) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.08), dark);
    post.position.set(x, 1.55, 0.36);
    g.add(post);
  });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.05, 1.15), mat(i % 2 ? P.stripeB : P.stripeA));
    s.position.set(-0.83 + i * 0.333, 2.2, 0.05);
    s.rotation.x = 0.28;
    g.add(s);
  }
  const orange = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(P.orange, { roughness: 0.6 }));
  orange.position.set(0, 2.72, -0.15);
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), mat(P.leaf[1]));
  leaf.position.set(0.12, 3.15, -0.15);
  leaf.rotation.z = -0.6;
  g.add(orange, leaf);
  [[-0.5, 0.2], [-0.32, 0.05], [0.45, 0.12]].forEach(([x, z]) => {
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat(P.orange));
    o.position.set(x, 1.02, z);
    g.add(o);
  });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.2, 6), mat(P.stripeB));
  cup.position.set(0.15, 1.03, 0.15);
  g.add(cup);
  [[1.15, 0.2, 0], [1.1, 0.55, 0.05]].forEach(([x, y, r]) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), wood);
    crate.position.set(x, y, 0.15);
    crate.rotation.y = r + 0.2;
    g.add(crate);
  });
  const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), glow.lamp);
  lamp.position.set(0, 1.92, 0.25);
  g.add(lamp);
  return shadowy(g);
}

export function streetLamp() {
  const g = new THREE.Group();
  const m = mat(P.lampPost, { roughness: 0.6 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 2.0, 6), m);
  post.position.y = 1.0;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), m);
  arm.position.set(0, 1.98, 0.22);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), m);
  cap.position.set(0, 2.0, 0.45);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), glow.lamp);
  bulb.position.set(0, 1.86, 0.45);
  g.add(post, arm, cap, bulb);
  shadowy(g);
  const light = new THREE.PointLight(P.lampGlow, 0, 7, 1.6);
  light.position.set(0, 1.7, 0.45);
  g.add(light);
  g.userData.light = light;
  return g;
}

// Street lamps at fractions of a tile's road, alternating sides
export function lampsAlong(ctx, tileIx, ts, rd = road) {
  ts.forEach((t, k) => {
    const at = beside(roadAt(tileIx, t, rd), k % 2 ? 1 : -1, rd.width / 2 + 0.5, rd);
    at.yaw += Math.PI; // arm reaches over the road
    const lamp = ctx.place(streetLamp(), at, 0.4);
    ctx.lights.push(lamp.userData.light);
  });
}

// --- Tile 1: Meadow Road ---------------------------------------------------------
export function buildMeadow() {
  const tile = TILES[0];
  const ctx = makeContext(11);

  // Cottages with candy roofs (ref 6)
  [
    { t: 0.269, side: 1, off: 3.6, roof: P.roof[0] },
    { t: 0.431, side: 1, off: 3.4, roof: P.roof[1], wall: P.wallAlt, w: 1.9, d: 1.7 },
    { t: 0.492, side: -1, off: 3.7, roof: P.roof[2], w: 2.0, h: 1.25 },
    { t: 0.115, side: -1, off: 3.8, roof: P.roof[1], w: 1.8, d: 1.6, h: 1.2 },
  ].forEach((c) => {
    const at = clearOfRoad(roadAt(0, c.t), c.side, c.off, 1.6);
    at.y = settle(at.x, at.z, 1.1);
    ctx.place(cottage(c), at, 1.9);
  });

  // Juice stand beside the road (ref 14)
  {
    const at = clearOfRoad(roadAt(0, 0.677), -1, 2.6, 0.9);
    at.y = settle(at.x, at.z, 0.9);
    ctx.place(juiceStand(), at, 2.8);
    ctx.taken[ctx.taken.length - 1][4] = 1.15; // (its room round it keeps the trees back; the car only bumps the stand itself)
  }

  lampsAlong(ctx, 0, [0.085, 0.246, 0.4, 0.577, 0.823, 0.946]);

  const awayFromPond = (x, z, r) => Math.hypot(x - pond.x, z - pond.z) > pond.r + r;
  scatterTrees(ctx, tile, 58, { ok: (x, z) => awayFromPond(x, z, 1.1) });

  // Rocks, some around the pond
  for (let k = 0; k < 16; k++) {
    let x, z;
    if (k < 6) {
      const a = (k / 6) * Math.PI * 2 + ctx.rand() * 0.4;
      x = pond.x + Math.cos(a) * (pond.r + 0.5);
      z = pond.z + Math.sin(a) * (pond.r + 0.5);
    } else {
      x = tile.cx + (ctx.rand() * 2 - 1) * (HALF - 0.6);
      z = tile.cz + (ctx.rand() * 2 - 1) * (HALF - 0.6);
      if (nearestRoad(x, z).d < ROAD_W / 2 + 0.6) continue;
    }
    rock(ctx, x, z, 0.18 + ctx.rand() * 0.32);
  }

  scatterFlowers(ctx, tile, 26, (x, z) => awayFromPond(x, z, 0.6));
  return ctx;
}

// Puffy floating clouds over the whole world that drift and cast soft moving shadows
export function buildClouds() {
  const rand = rng(5);
  const group = new THREE.Group();
  const m = mat(P.cloud, { roughness: 1, emissive: P.cloud, emissiveIntensity: 0.35 });
  // one or two clouds over each tile, at different heights
  const spots = TILES.flatMap((t, i) => [
    [t.cx - 6 + i * 3, 11 + (i % 2), t.cz - 4],
    [t.cx + 5, 12.2 - (i % 2), t.cz + 6 - i * 2],
  ]);
  // (over Lava Island they float higher, above the volcano's smoke, so they're never in the way up there)
  for (const s of spots) if (s[0] > 10 && s[0] < 38 && s[2] > -86 && s[2] < -34) s[1] += 9;
  // (and over the Sky Fair, above the spire's trophy island and the kite birds)
  for (const s of spots) if (s[0] > 82) s[1] += 5;
  spots.forEach(([x, y, z], idx) => {
    const c = new THREE.Group();
    const n = 3 + (idx % 2);
    // (its puffs merged into one mesh: one draw instead of three or four, in the shadows too)
    const puffs = [];
    for (let k = 0; k < n; k++) {
      const g = new THREE.IcosahedronGeometry(0.7 + rand() * 0.5, 0);
      g.scale(1, 0.75, 1);
      g.translate(k * 0.85 - n * 0.4, rand() * 0.3, (rand() - 0.5) * 0.6);
      puffs.push(g);
    }
    const cloud = new THREE.Mesh(mergeGeometries(puffs, false), m);
    cloud.castShadow = true;
    c.add(cloud);
    c.position.set(x, y, z);
    c.userData.base = c.position.clone();
    c.userData.phase = idx * 1.7;
    group.add(c);
  });
  return group;
}
