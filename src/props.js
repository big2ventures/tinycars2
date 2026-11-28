import * as THREE from 'three';
import { P } from './palette.js';
import { HALF, ROAD_W, pond, road, nearestRoad, heightAt, beside } from './terrain.js';

const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0, ...extra });

// Shared glowing materials, driven by the day/dusk switch in main.js
export const glow = {
  lamp: mat(P.lampGlow, { emissive: P.lampGlow, emissiveIntensity: 0 }),
  window: mat(P.window, { emissive: P.windowGlow, emissiveIntensity: 0, roughness: 0.4 }),
};

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(11);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const shadowy = (obj) => {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return obj;
};

// --- Trees ----------------------------------------------------------------
const trunkMat = mat(P.trunk);
const leafMats = P.leaf.map((c) => mat(c));
const blossomMat = mat(P.blossom);

function roundTree(s, leaf) {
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

function pineTree(s, leaf) {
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

// --- Buildings ------------------------------------------------------------
function cottage({ roof, wall = P.wall, w = 2.2, d = 1.8, h = 1.4 }) {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
  walls.position.y = h / 2;
  g.add(walls);

  // gable roof: an extruded triangle, overhanging a little
  const rh = 0.95;
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.22, 0), new THREE.Vector2(w / 2 + 0.22, 0), new THREE.Vector2(0, rh)]);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 0.3, bevelEnabled: false });
  rg.translate(0, 0, -(d + 0.3) / 2);
  const roofMesh = new THREE.Mesh(rg, mat(roof, { roughness: 0.7 }));
  roofMesh.position.y = h;
  g.add(roofMesh);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.6, 0.26), mat(P.wallAlt));
  chimney.position.set(w * 0.25, h + 0.65, -d * 0.15);
  g.add(chimney);

  // front (+z): door and two windows; back gets one window
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.06), mat(P.woodDark));
  door.position.set(-w * 0.18, 0.36, d / 2 + 0.02);
  g.add(door);
  [[w * 0.24, 0.82, d / 2 + 0.02], [-w * 0.2, 0.86, -d / 2 - 0.02]].forEach(([x, y, z]) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.06), glow.window);
    win.position.set(x, y, z);
    g.add(win);
  });
  [w / 2 + 0.02, -w / 2 - 0.02].forEach((x) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.38), glow.window);
    win.position.set(x, 0.85, 0);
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
  // awning stripes, tilted towards the road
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
  // a few oranges and cups on the counter, plus crates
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

function streetLamp() {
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

// --- Assembly -------------------------------------------------------------
export function buildProps() {
  const group = new THREE.Group();
  const lights = [];
  const taken = []; // [x, z, radius] footprints so trees don't grow through houses

  const place = (obj, { x, z, y, yaw = 0 }, radius = 0) => {
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    group.add(obj);
    if (radius) taken.push([x, z, radius]);
    return obj;
  };
  // sink buildings a little so they never float on a slope
  const settle = (x, z, r) =>
    Math.min(heightAt(x - r, z - r), heightAt(x + r, z - r), heightAt(x - r, z + r), heightAt(x + r, z + r), heightAt(x, z)) - 0.05;

  // push a spot away from the road until its whole footprint is clear of every part of the road
  const clearOfRoad = (i, side, off, r) => {
    let at = beside(i, side, off);
    for (let k = 0; k < 20 && nearestRoad(at.x, at.z).d < ROAD_W / 2 + r + 0.4; k++) at = beside(i, side, (off += 0.3));
    return at;
  };

  // Cottages with candy roofs (ref 6)
  [
    { i: 70, side: 1, off: 3.6, roof: P.roof[0] },
    { i: 112, side: 1, off: 3.4, roof: P.roof[1], wall: P.wallAlt, w: 1.9, d: 1.7 },
    { i: 128, side: -1, off: 3.7, roof: P.roof[2], w: 2.0, h: 1.25 },
    { i: 30, side: -1, off: 3.8, roof: P.roof[1], w: 1.8, d: 1.6, h: 1.2 },
  ].forEach((c) => {
    const at = clearOfRoad(c.i, c.side, c.off, 1.6);
    at.y = settle(at.x, at.z, 1.1);
    place(cottage(c), at, 1.9);
  });

  // Juice stand beside the road, near the far end of the curve
  {
    const at = clearOfRoad(176, -1, 2.6, 0.9);
    at.y = settle(at.x, at.z, 0.9);
    place(juiceStand(), at, 2.8);
  }

  // Street lamps, alternating sides of the road
  [22, 64, 104, 150, 214, 246].forEach((i, k) => {
    const side = k % 2 ? 1 : -1;
    const at = beside(i, side, ROAD_W / 2 + 0.5);
    at.yaw += Math.PI; // arm reaches over the road
    const lamp = place(streetLamp(), at, 0.4);
    lights.push(lamp.userData.light);
  });

  // Trees: scattered, avoiding the road, the pond, buildings and the board edge
  let planted = 0, tries = 0;
  while (planted < 58 && tries < 2000) {
    tries++;
    const x = (rand() * 2 - 1) * (HALF - 0.8);
    const z = (rand() * 2 - 1) * (HALF - 0.8);
    if (nearestRoad(x, z).d < ROAD_W / 2 + 1.1) continue;
    if (Math.hypot(x - pond.x, z - pond.z) < pond.r + 1.1) continue;
    if (taken.some(([tx, tz, r]) => Math.hypot(x - tx, z - tz) < r + 0.6)) continue;
    const y = heightAt(x, z);
    const s = 0.75 + rand() * 0.55;
    const blossom = rand() < 0.12;
    const tree = rand() < (y > 1.6 ? 0.6 : 0.3) ? pineTree(s, pick(leafMats)) : roundTree(s, blossom ? blossomMat : pick(leafMats));
    tree.rotation.y = rand() * Math.PI * 2;
    shadowy(tree);
    place(tree, { x, z, y: y - 0.05, yaw: tree.rotation.y }, 0.55);
    planted++;
  }

  // Rocks, some around the pond
  const rockMat = mat(P.rock);
  for (let k = 0; k < 16; k++) {
    let x, z;
    if (k < 6) {
      const a = (k / 6) * Math.PI * 2 + rand() * 0.4;
      x = pond.x + Math.cos(a) * (pond.r + 0.5);
      z = pond.z + Math.sin(a) * (pond.r + 0.5);
    } else {
      x = (rand() * 2 - 1) * (HALF - 0.6);
      z = (rand() * 2 - 1) * (HALF - 0.6);
      if (nearestRoad(x, z).d < ROAD_W / 2 + 0.6) continue;
    }
    const r = 0.18 + rand() * 0.32;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.scale.y = 0.65;
    rock.rotation.set(rand(), rand() * 3, rand());
    shadowy(rock);
    place(rock, { x, z, y: heightAt(x, z) + r * 0.2 });
  }

  // Little flower clusters
  const flowerMats = P.flower.map((c) => mat(c, { roughness: 0.6 }));
  const petal = new THREE.IcosahedronGeometry(0.075, 0);
  for (let k = 0; k < 26; k++) {
    const cx = (rand() * 2 - 1) * (HALF - 1), cz = (rand() * 2 - 1) * (HALF - 1);
    if (nearestRoad(cx, cz).d < ROAD_W / 2 + 0.7 || Math.hypot(cx - pond.x, cz - pond.z) < pond.r + 0.6) continue;
    const m = pick(flowerMats);
    for (let f = 0; f < 5; f++) {
      const x = cx + (rand() - 0.5) * 0.7, z = cz + (rand() - 0.5) * 0.7;
      const fl = new THREE.Mesh(petal, m);
      fl.position.set(x, heightAt(x, z) + 0.08, z);
      fl.userData.noInk = true;
      group.add(fl);
    }
  }

  return { group, lights };
}

// Puffy floating clouds that drift and cast soft moving shadows
export function buildClouds() {
  const group = new THREE.Group();
  const m = mat(P.cloud, { roughness: 1, emissive: P.cloud, emissiveIntensity: 0.35 });
  const spots = [[-8, 11, -4], [5, 12, 6], [10, 10.5, -7], [-4, 12.5, 9]];
  spots.forEach(([x, y, z], idx) => {
    const c = new THREE.Group();
    const n = 3 + (idx % 2);
    for (let k = 0; k < n; k++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + rand() * 0.5, 0), m);
      puff.position.set(k * 0.85 - n * 0.4, rand() * 0.3, (rand() - 0.5) * 0.6);
      puff.scale.y = 0.75;
      puff.castShadow = true;
      c.add(puff);
    }
    c.position.set(x, y, z);
    c.userData.base = c.position.clone();
    c.userData.phase = idx * 1.7;
    group.add(c);
  });
  return group;
}
