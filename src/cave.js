import * as THREE from 'three';
import { P } from './palette.js';
import { cave, CAVE, caveNear, heightAt } from './terrain.js';
import { mat, shadowy, makeContext } from './props.js';
import { mergeGroup } from './bake.js';
import { woodSign, canvasMat } from './ridge.js';

// The pirate smugglers' cave inside the snowy range. The cave road goes in at a rocky mouth at
// the snowy mountain's north-east foot, runs the whole length of the range and comes out of the
// open mouth of a huge carved monster head at the end of its tail. Inside: a torchlit tunnel, an
// underground lagoon with a pirate ship moored at a jetty (a skeleton captain on deck), a plank
// bridge over an inlet, a grotto of treasure, the smugglers' camp with hammocks, and a waterfall
// cave with glowing crystals. Cute and adventurous rather than scary.
//
// The cave is under the range's ground, closed in by rock walls and a rock ceiling, so it's hidden
// until you drive in: then the camera drops into the tunnel behind the car (createCaveView, run
// every frame from main.js).

const { iE, iH } = CAVE;
const at = (i) => cave[Math.min(cave.length - 1, Math.max(0, i))];
const yawOf = (p) => Math.atan2(p.tx, p.tz); // (a local +z pointing along the road)

// the caverns off the road (and the water in them)
const BLOBS = [
  { kind: 'lagoon', x: -26.4, z: -58.4, rx: 4.0, rz: 6.6, water: true },
  { kind: 'inlet', box: [-23.2, -17.6, -64.75, -62.85], water: true },
  { kind: 'pool', x: -17.2, z: -63.8, rx: 1.5, rz: 1.5, water: true },
  { kind: 'treasure', x: -24.7, z: -69.8, rx: 2.7, rz: 2.9 },
  { kind: 'camp', x: -22.9, z: -77.0, rx: 2.6, rz: 2.3 },
  { kind: 'falls', x: -8.0, z: -81.1, rx: 2.7, rz: 2.3 },
  { kind: 'fallsPool', x: -8.0, z: -81.8, rx: 1.4, rz: 1.0, water: true },
];
const inBlob = (b, x, z, m = 0) => (b.box ? x > b.box[0] - m && x < b.box[1] + m && z > b.box[2] - m && z < b.box[3] + m : ((x - b.x) / (b.rx + m)) ** 2 + ((z - b.z) / (b.rz + m)) ** 2 < 1);
const WATER_Y = 0.32, BED_Y = -0.55;
const smooth01 = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const wet = (x, z) => BLOBS.some((b) => b.water && inBlob(b, x, z));
// the cave's floor plan: the road with a strip either side, and the caverns
function inCave(x, z) {
  const c = caveNear(x, z);
  if (c && c.i > iE + 1 && c.i < iH - 1 && c.dd < c.p.hw + 1.15) return c;
  if (BLOBS.some((b) => inBlob(b, x, z))) return c || { p: { y: 1.0 } };
  return null;
}
const floorAt = (x, z, c) => (wet(x, z) ? BED_Y : (c ? c.p.y : 1.0) - 0.03);

// (no boulders just inside either mouth, where they'd stick out through the doorway)
const nearDoor = (x, z) => [[cave[iE], 1], [cave[iH], -1]].some(([m, s]) =>
  Math.abs((x - m.x) * m.nx + (z - m.z) * m.nz) < 4 && s * ((x - m.x) * m.tx + (z - m.z) * m.tz) < 1.4);

const inDoor = (x, z) => [[cave[iE], 1], [cave[iH], -1]].some(([m, s]) =>
  Math.abs((x - m.x) * m.nx + (z - m.z) * m.nz) < 2.6 && s * ((x - m.x) * m.tx + (z - m.z) * m.tz) < 0.6);

// --- the floor, its rocky walls and the water ------------------------------------------------
function floorAndWalls(ctx) {
  const S = 0.35, X0 = -24.6, X1 = 4.6, Z0 = -84, Z1 = -41.4;
  const nx = Math.round((X1 - X0) / S), nz = Math.round((Z1 - Z0) / S);
  const cell = new Array(nx * nz).fill(null);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = X0 + (i + 0.5) * S, z = Z0 + (k + 0.5) * S;
    const c = inCave(x, z);
    if (c) cell[i + k * nx] = { y: floorAt(x, z, c), x, z };
  }
  const get = (i, k) => (i < 0 || k < 0 || i >= nx || k >= nz ? null : cell[i + k * nx]);
  const pos = [], col = [];
  const cFloor = new THREE.Color(P.caveFloor), cBank = new THREE.Color(P.caveRock[1]), cBed = new THREE.Color(P.lagoon).lerp(new THREE.Color('#2c6f80'), 0.5), tmp = new THREE.Color();
  const quad = (a, b, c, d, color) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let j = 0; j < 6; j++) col.push(color.r, color.g, color.b); };
  const edges = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const q = get(i, k);
    if (!q) continue;
    const x0 = q.x - S / 2, x1 = q.x + S / 2, z0 = q.z - S / 2, z1 = q.z + S / 2;
    tmp.copy(q.y < 0 ? cBed : cFloor).offsetHSL(0, 0, (Math.sin(q.x * 3.1 + q.z * 1.7) * 0.5) * 0.035);
    quad([x0, q.y, z1], [x1, q.y, z1], [x1, q.y, z0], [x0, q.y, z0], tmp);
    // a bank down into the water, where the floor steps down
    for (const [di, dk, a, b] of [[1, 0, [x1, z0], [x1, z1]], [-1, 0, [x0, z1], [x0, z0]], [0, 1, [x1, z1], [x0, z1]], [0, -1, [x0, z0], [x1, z0]]]) {
      const n = get(i + di, k + dk);
      if (!n) { edges.push([q, di, dk]); continue; }
      if (n.y < q.y - 0.2) quad([a[0], q.y, a[1]], [b[0], q.y, b[1]], [b[0], n.y, b[1]], [a[0], n.y, a[1]], cBank);
    }
  }
  // the rock ceiling over it all, and walls of rock round its edges up to the ceiling, so from the
  // tunnel camera it's a cave all round (a low vault over the road, higher over the caverns, and
  // always inside the mountain: from outside you never see it)
  const blobLift = (x, z) => Math.max(0, ...BLOBS.filter((b) => !b.box).map((b) => 1 - smooth01((((x - b.x) / (b.rx + 1.2)) ** 2 + ((z - b.z) / (b.rz + 1.2)) ** 2 - 0.35) / 0.65)));
  const corners = new Map();
  const ceilAt = (x, z) => {
    const k = Math.round(x / S * 2) + ',' + Math.round(z / S * 2);
    if (corners.has(k)) return corners.get(k);
    const c = caveNear(x, z), road = c ? c.p.y : 1.0;
    const want = road + 3.0 + 1.6 * blobLift(x, z) + 0.3 * Math.sin(x * 1.7 + z * 0.9) * Math.cos(z * 1.3 - x * 0.4);
    const y = Math.max(road + 2.3, Math.min(heightAt(x, z) - 0.35, want));
    corners.set(k, y);
    return y;
  };
  const cpos = [], ccol = [];
  const cquad = (a, b, c, d, color) => { cpos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let j = 0; j < 6; j++) ccol.push(color.r, color.g, color.b); };
  const cRoof = [new THREE.Color(P.caveRock[0]), new THREE.Color(P.caveRock[1]), new THREE.Color(P.caveRock[2])].map((c) => c.multiplyScalar(0.72));
  const cWall = cRoof.map((c) => c.clone().multiplyScalar(0.9));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const q = get(i, k);
    if (!q) continue;
    const x0 = q.x - S / 2, x1 = q.x + S / 2, z0 = q.z - S / 2, z1 = q.z + S / 2;
    cquad([x0, ceilAt(x0, z0), z0], [x1, ceilAt(x1, z0), z0], [x1, ceilAt(x1, z1), z1], [x0, ceilAt(x0, z1), z1], cRoof[(i * 7 + k * 3) % 3]);
  }
  for (const [q, di, dk] of edges) {
    if (inDoor(q.x + di * S / 2, q.z + dk * S / 2)) continue; // (open where the doorways are)
    const x0 = q.x - S / 2, x1 = q.x + S / 2, z0 = q.z - S / 2, z1 = q.z + S / 2;
    const [a, b] = di === 1 ? [[x1, z0], [x1, z1]] : di === -1 ? [[x0, z1], [x0, z0]] : dk === 1 ? [[x1, z1], [x0, z1]] : [[x0, z0], [x1, z0]];
    const lo = q.y - 0.05;
    cquad([a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], ceilAt(b[0], b[1]), b[1]], [a[0], ceilAt(a[0], a[1]), a[1]], cWall[Math.floor(Math.abs(Math.sin(q.x * 3.7 + q.z * 5.3)) * 3)]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos.concat(cpos), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col.concat(ccol), 3));
  g.computeVertexNormals();
  const floor = new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  floor.receiveShadow = true;
  floor.castShadow = true; // (the ceiling keeps the sun out: it's dark in there, lit by its torches)
  ctx.group.add(floor);
  ctx.ceilAt = ceilAt;

  // boulders all round the edge, as high as there's room for under the ground above
  const rocks = P.caveRock.map((c) => mat(c));
  const placed = [];
  const { rand } = ctx;
  for (const [q, di, dk] of edges) {
    const x = q.x + di * 0.35, z = q.z + dk * 0.35;
    if (placed.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 0.62)) continue;
    placed.push([x, z]);
    const r = 0.55 + rand() * 0.35, room = ceilAt(x, z) - 0.15 - q.y; // (up to the ceiling)
    if (room < 0.5 || nearDoor(x, z)) continue;
    const top = Math.min(room, 1.6 + rand() * 1.1);
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rocks[Math.floor(rand() * rocks.length)]);
    b.scale.set(1, top / (2 * r) + 0.15, 1);
    b.position.set(x + di * 0.15, Math.max(q.y, 0.2) - 0.1 + (top / 2), z + dk * 0.15);
    b.rotation.set(rand(), rand() * 6, rand());
    b.receiveShadow = true;
    ctx.group.add(b);
  }

  // the water: the lagoon, the inlet under the road and its pool, and the pool under the falls
  const water = mat(P.lagoon, { roughness: 0.2, emissive: P.lagoon, emissiveIntensity: 0.12 });
  for (const b of BLOBS.filter((q) => q.water)) {
    let m;
    if (b.box) {
      m = new THREE.Mesh(new THREE.PlaneGeometry(b.box[1] - b.box[0], b.box[3] - b.box[2]), water);
      m.position.set((b.box[0] + b.box[1]) / 2, WATER_Y, (b.box[2] + b.box[3]) / 2);
    } else {
      m = new THREE.Mesh(new THREE.CircleGeometry(1, 18), water);
      m.scale.set(b.rx, b.rz, 1);
      m.position.set(b.x, WATER_Y + (b.kind === 'fallsPool' ? 0.02 : 0), b.z);
    }
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    ctx.group.add(m);
  }
}

// --- torches -------------------------------------------------------------------------------------
const torchFlame = new THREE.MeshStandardMaterial({ color: P.torch, emissive: P.torch, emissiveIntensity: 2.2, flatShading: true, roughness: 0.5 });
const woodDark = mat(P.chaletDark), wood = mat(P.chaletWood), plankM = mat(P.plank);
function torch(h = 1.35) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 5), woodDark);
  pole.position.y = h / 2;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.07, 0.16, 6), mat('#4a4048'));
  cup.position.y = h + 0.05;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 5), torchFlame);
  flame.position.y = h + 0.3;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), mat('#fff2b0', { emissive: '#fff2b0', emissiveIntensity: 2 }));
  core.position.y = h + 0.2;
  g.add(pole, cup, flame, core);
  return shadowy(g);
}
function torches(ctx) {
  let side = 1;
  for (let i = iE + 18; i < iH - 14; i += 52) {
    const p = at(i);
    const x = p.x + p.nx * side * (p.hw + 0.75), z = p.z + p.nz * side * (p.hw + 0.75);
    side = -side;
    if (BLOBS.some((b) => inBlob(b, x, z, 0.6))) continue;
    if (heightAt(x, z) - p.y < 2.4) continue;
    ctx.place(torch(), { x, z, y: p.y - 0.05 });
  }
}

// --- barrels and crates ------------------------------------------------------------------------
function barrel(rand) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.62, 8), mat(rand() < 0.5 ? P.chaletWood : '#9a5d36'));
  b.position.y = 0.31;
  g.add(b);
  for (const y of [0.12, 0.5]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.05, 8), mat('#4a4048')); band.position.y = y; g.add(band); }
  return shadowy(g);
}
function crate(s = 0.55) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), plankM);
  c.position.y = s / 2;
  g.add(c);
  for (const r of [-1, 1]) { const brace = new THREE.Mesh(new THREE.BoxGeometry(s * 1.3, 0.06, 0.04), woodDark); brace.position.set(0, s / 2, s / 2 + 0.01); brace.rotation.z = r * 0.78; g.add(brace); }
  return shadowy(g);
}
function stash(ctx, x, z, y, n) {
  const { rand } = ctx;
  for (let k = 0; k < n; k++) {
    const a = rand() * 6.28, r = rand() * 0.8;
    const o = rand() < 0.55 ? barrel(rand) : crate(0.45 + rand() * 0.2);
    ctx.place(o, { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y, yaw: rand() * 6 });
  }
}

// --- the pirate ship, with a skeleton captain at the wheel ----------------------------------------
function flagMat() {
  return canvasMat(128, 96, (c, w, h) => {
    c.fillStyle = '#262330'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f3ead6';
    c.beginPath(); c.arc(64, 40, 18, 0, Math.PI * 2); c.fill(); // skull
    c.fillRect(54, 52, 20, 12);
    c.fillStyle = '#262330';
    c.beginPath(); c.arc(57, 40, 5, 0, Math.PI * 2); c.arc(71, 40, 5, 0, Math.PI * 2); c.fill();
    c.fillRect(62, 47, 4, 5);
    c.strokeStyle = '#f3ead6'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(34, 62); c.lineTo(94, 86); c.moveTo(94, 62); c.lineTo(34, 86); c.stroke();
  });
}
function skeleton() {
  const g = new THREE.Group();
  const bone = mat(P.bone, { roughness: 0.7 }), dark = mat('#2a2530');
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), bone);
  skull.position.y = 1.18;
  skull.scale.set(1, 0.95, 0.95);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.16), bone);
  jaw.position.set(0, 1.0, 0.04);
  g.add(skull, jaw);
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.05), dark); eye.position.set(s * 0.075, 1.2, 0.18); g.add(eye); }
  // a big red coat with gold buttons (so he's more pirate than spooky)
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.62, 7), mat(P.pirateRed));
  coat.position.y = 0.7;
  g.add(coat);
  for (const y of [0.8, 0.66, 0.52]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.03), mat(P.gold, { metalness: 0.4, roughness: 0.4 })); b.position.set(0, y, 0.24 - (0.8 - y) * 0.15); g.add(b); }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 5), bone);
    leg.position.set(s * 0.09, 0.21, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 5), bone);
    arm.position.set(s * 0.22, 0.78, 0.12);
    arm.rotation.x = -0.9;
    g.add(leg, arm);
  }
  // a tricorn hat with a feather
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.07, 3), mat('#262330'));
  hat.position.y = 1.36;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 7), mat('#262330'));
  crown.position.y = 1.45;
  const feather = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.32, 4), mat('#ffd35a'));
  feather.position.set(0.12, 1.55, -0.05);
  feather.rotation.z = -0.6;
  g.add(hat, crown, feather);
  return shadowy(g);
}
function ship(ctx) {
  const g = new THREE.Group();
  const hull = mat(P.hull), hullDark = mat(P.hullDark), sail = mat(P.sail, { side: THREE.DoubleSide }), trim = mat(P.gold, { metalness: 0.3, roughness: 0.5 });
  const L = 5.2, B = 1.9;
  // the hull: a long box, a pointed bow and a raised stern castle
  const body = new THREE.Mesh(new THREE.BoxGeometry(B, 0.95, L), hull);
  body.position.y = 0.3;
  g.add(body);
  const bowShape = new THREE.Shape([new THREE.Vector2(-B / 2, 0), new THREE.Vector2(B / 2, 0), new THREE.Vector2(0, 1.5)]);
  const bow = new THREE.Mesh(new THREE.ExtrudeGeometry(bowShape, { depth: 0.95, bevelEnabled: false }), hull);
  bow.rotation.x = -Math.PI / 2;
  bow.position.set(0, -0.175, L / 2);
  g.add(bow);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(B + 0.04, 0.12, L), hullDark);
  stripe.position.y = 0.42;
  g.add(stripe);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(B - 0.2, 0.05, L + 0.6), mat(P.plank));
  deck.position.set(0, 0.79, 0.2);
  g.add(deck);
  const castle = new THREE.Mesh(new THREE.BoxGeometry(B, 0.6, 1.3), hull);
  castle.position.set(0, 1.07, -L / 2 + 0.65);
  g.add(castle);
  const castleTop = new THREE.Mesh(new THREE.BoxGeometry(B + 0.1, 0.06, 1.4), mat(P.plank));
  castleTop.position.set(0, 1.4, -L / 2 + 0.65);
  g.add(castleTop);
  // warm stern windows
  for (const x of [-0.5, 0, 0.5]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.04), mat('#ffd08a', { emissive: '#ffb04a', emissiveIntensity: 1.2 })); w.position.set(x, 1.05, -L / 2 - 0.01); g.add(w); }
  // portholes and little cannons along the sides
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z = -0.9 + k * 1.1;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.4, 6), mat('#2f2c36'));
    c.rotation.z = Math.PI / 2;
    c.position.set(s * (B / 2 + 0.12), 0.45, z);
    g.add(c);
  }
  // rails round the deck, gold trim along the top
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, L - 1.2), trim);
    rail.position.set(s * (B / 2 - 0.05), 0.9, 0.5);
    g.add(rail);
  }
  // two masts with patched sails, a crow's nest and the Jolly Roger
  for (const [z, h, w] of [[0.9, 3.4, 1.7], [-0.6, 2.8, 1.4]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, h, 6), hullDark);
    mast.position.set(0, 0.8 + h / 2, z);
    g.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, w + 0.3, 5), hullDark);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, 0.8 + h - 0.25, z);
    g.add(yard);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 0.42, 2, 2), sail);
    const pp = s.geometry.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, 0.12 * (1 - (pp.getX(i) / (w / 2)) ** 2)); // (billowing a little)
    s.geometry.computeVertexNormals();
    s.position.set(0, 0.8 + h - 0.3 - h * 0.21, z + 0.06);
    g.add(s);
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.26), mat('#e0d2b0', { side: THREE.DoubleSide }));
    patch.position.set(0.3, 0.8 + h * 0.62, z + 0.19);
    g.add(patch);
  }
  const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.2, 7), hullDark);
  nest.position.set(0, 0.8 + 3.0, 0.9);
  g.add(nest);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), flagMat());
  flag.material.side = THREE.DoubleSide;
  flag.position.set(0, 0.8 + 3.4 + 0.16, 0.9 - 0.33);
  flag.rotation.y = Math.PI / 2;
  g.add(flag);
  // the wheel and the captain, with a lantern
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 4, 10), hullDark);
  wheel.position.set(0, 1.72, -L / 2 + 1.05);
  g.add(wheel);
  for (let k = 0; k < 4; k++) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.03), hullDark); spoke.position.copy(wheel.position); spoke.rotation.z = (k * Math.PI) / 4; g.add(spoke); }
  const cap = skeleton();
  cap.position.set(0, 1.43, -L / 2 + 0.55);
  g.add(cap);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), torchFlame);
  lantern.position.set(0.55, 2.0, -L / 2 + 0.9);
  g.add(lantern);
  const light = new THREE.PointLight(P.torch, 0, 6, 1.6);
  light.position.copy(lantern.position);
  g.add(light);
  ctx.lights.push(light);
  // a skull on the bowsprit, for luck
  const sprit = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.4, 5), hullDark);
  sprit.rotation.x = Math.PI / 2 - 0.35;
  sprit.position.set(0, 0.95, L / 2 + 1.6);
  g.add(sprit);
  return shadowy(g);
}

// --- treasure ----------------------------------------------------------------------------------------
const goldM = mat(P.gold, { metalness: 0.5, roughness: 0.35, emissive: '#7a5200', emissiveIntensity: 0.35 });
function chest(open = true) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.6), mat('#9a5d36'));
  box.position.y = 0.25;
  g.add(box);
  for (const x of [-0.3, 0.3]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.62), goldM); band.position.set(x, 0.25, 0); g.add(band); }
  const coins = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.5), goldM);
  coins.position.y = 0.48;
  g.add(coins);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.6), mat('#8a5230'));
  if (open) { lid.position.set(0, 0.75, -0.34); lid.rotation.x = -1.2; } else lid.position.y = 0.56;
  g.add(lid);
  return shadowy(g);
}
function treasure(ctx, b) {
  const { rand } = ctx;
  const y = 1.0;
  ctx.place(chest(), { x: b.x - 0.4, z: b.z - 0.9, y, yaw: 1.3 });
  ctx.place(chest(), { x: b.x - 1.2, z: b.z + 0.8, y, yaw: 1.9 });
  ctx.place(chest(false), { x: b.x + 0.5, z: b.z + 1.6, y, yaw: 0.9 });
  // heaps of gold coins and gems
  for (let k = 0; k < 7; k++) {
    const a = rand() * 6.28, r = 0.6 + rand() * 1.4;
    const x = b.x + Math.cos(a) * r - 0.4, z = b.z + Math.sin(a) * r;
    const heap = new THREE.Mesh(new THREE.ConeGeometry(0.28 + rand() * 0.25, 0.25 + rand() * 0.2, 7), goldM);
    heap.position.set(x, y + 0.1, z);
    ctx.group.add(heap);
    for (let j = 0; j < 3; j++) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 + rand() * 0.05, 0), mat(P.gem[Math.floor(rand() * P.gem.length)], { emissive: P.gem[j % P.gem.length], emissiveIntensity: 0.4, roughness: 0.3 }));
      gem.position.set(x + (rand() - 0.5) * 0.5, y + 0.22 + rand() * 0.1, z + (rand() - 0.5) * 0.5);
      gem.rotation.set(rand(), rand(), rand());
      ctx.group.add(gem);
    }
  }
  // a crown and a goblet on the biggest chest, and a skull keeping watch
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.14, 6, 1, true), goldM);
  crown.position.set(b.x - 0.4, y + 0.62, b.z - 0.9);
  ctx.group.add(crown);
  const goblet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.03, 0.24, 6), goldM);
  goblet.position.set(b.x - 1.0, y + 0.62, b.z + 0.7);
  ctx.group.add(goblet);
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), mat(P.bone));
  skull.position.set(b.x + 0.4, y + 0.15, b.z - 1.6);
  ctx.group.add(skull);
  const light = new THREE.PointLight('#ffd36a', 0, 5, 1.6);
  light.position.set(b.x - 0.4, y + 1.2, b.z);
  ctx.group.add(light);
  ctx.lights.push(light);
}

// --- the smugglers' camp ----------------------------------------------------------------------------
function hammock(color) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 5), woodDark); post.position.set(s * 1.0, 0.7, 0); g.add(post); }
  const cloth = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(color, { side: THREE.DoubleSide }));
  cloth.scale.set(0.95, 0.42, 0.36);
  cloth.position.y = 1.05;
  g.add(cloth);
  for (const s of [-1, 1]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 4), mat(P.sail)); rope.position.set(s * 0.96, 1.15, 0); rope.rotation.z = s * 1.2; g.add(rope); }
  return shadowy(g);
}
function camp(ctx, b) {
  const y = 1.0;
  ctx.place(hammock('#e4574c'), { x: b.x - 0.8, z: b.z - 1.0, y, yaw: 0.4 });
  ctx.place(hammock('#3fb5a6'), { x: b.x + 1.0, z: b.z - 1.2, y, yaw: -0.3 });
  // the campfire
  const fire = new THREE.Group();
  for (let k = 0; k < 4; k++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 5), wood); log.rotation.set(Math.PI / 2, 0, (k * Math.PI) / 4); log.position.y = 0.06; fire.add(log); }
  const stones = mat(P.caveRock[2]);
  for (let k = 0; k < 7; k++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), stones); st.position.set(Math.cos(k * 0.9) * 0.4, 0.05, Math.sin(k * 0.9) * 0.4); fire.add(st); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 6), torchFlame);
  flame.position.y = 0.3;
  fire.add(flame);
  const light = new THREE.PointLight(P.torch, 0, 6, 1.6);
  light.position.y = 0.7;
  fire.add(light);
  ctx.lights.push(light);
  ctx.place(fire, { x: b.x + 0.1, z: b.z + 0.5, y });
  // a table with a treasure map, barrels and crates
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.6), plankM);
  top.position.y = 0.55;
  table.add(top);
  for (const [x, z] of [[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), woodDark); leg.position.set(x, 0.27, z); table.add(leg); }
  const map = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), canvasMat(64, 48, (c, w, h) => {
    c.fillStyle = '#efdcae'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a0784a'; c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(8, 38); c.quadraticCurveTo(30, 6, 48, 24); c.stroke();
    c.setLineDash([]); c.strokeStyle = '#d94a3d'; c.lineWidth = 3; c.beginPath(); c.moveTo(44, 18); c.lineTo(54, 28); c.moveTo(54, 18); c.lineTo(44, 28); c.stroke();
  }));
  map.rotation.x = -Math.PI / 2;
  map.position.y = 0.6;
  table.add(map);
  ctx.place(shadowy(table), { x: b.x + 1.6, z: b.z + 0.6, y, yaw: 0.3 });
  stash(ctx, b.x - 1.7, b.z + 0.4, y, 4);
}

// --- the waterfall cave: water pouring down the back wall into a pool, glowing crystals --------------
function falls(ctx, b) {
  const y = 1.0, top = Math.min(heightAt(b.x, b.z - 1.9) - 0.4, y + 3.2);
  const fallMat = mat('#bfeefa', { transparent: true, opacity: 0.85, roughness: 0.2, emissive: '#7fd6ea', emissiveIntensity: 0.25 });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.1, top - WATER_Y, 0.25), fallMat);
  sheet.position.set(b.x, (top + WATER_Y) / 2, b.z - 1.35);
  ctx.group.add(sheet);
  // white streaks running down it, and foam at the bottom
  const streak = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.3 });
  const streaks = [];
  for (let k = 0; k < 6; k++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.05), streak);
    s.userData = { x: b.x - 0.4 + (k % 3) * 0.4, ph: k / 6 };
    s.position.set(s.userData.x, top, b.z - 1.2);
    ctx.group.add(s);
    streaks.push(s);
  }
  ctx.ticks.push((t) => streaks.forEach((s) => { const f = (t * 0.6 + s.userData.ph) % 1; s.position.y = top - 0.25 - f * (top - WATER_Y - 0.5); }));
  for (let k = 0; k < 6; k++) {
    const foam = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 + (k % 3) * 0.05, 0), mat('#ffffff'));
    foam.position.set(b.x - 0.5 + k * 0.2, WATER_Y + 0.06, b.z - 1.0 + Math.sin(k) * 0.15);
    ctx.group.add(foam);
  }
  // crystals glowing on the rocks round it
  const crys = new THREE.MeshStandardMaterial({ color: P.crystal, emissive: P.crystal, emissiveIntensity: 1.1, flatShading: true, roughness: 0.25 });
  const crys2 = new THREE.MeshStandardMaterial({ color: '#c9a6ff', emissive: '#b48aff', emissiveIntensity: 1.0, flatShading: true, roughness: 0.25 });
  for (const [dx, dz, s, m] of [[-2.0, -0.6, 1, crys], [-1.7, 0.4, 0.7, crys2], [2.0, -0.4, 0.9, crys2], [1.8, 0.6, 0.6, crys], [-1.2, -1.6, 0.8, crys], [1.3, -1.7, 0.7, crys2]]) {
    for (let j = 0; j < 3; j++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 * s, 0), m);
      c.scale.set(0.6, 2.2, 0.6);
      c.position.set(b.x + dx + (j - 1) * 0.15, y + 0.3 * s, b.z + dz + (j % 2) * 0.12);
      c.rotation.set((j - 1) * 0.35, j, (j - 1) * 0.3);
      ctx.group.add(c);
    }
  }
  const light = new THREE.PointLight(P.crystal, 0, 6, 1.6);
  light.position.set(b.x, y + 1.4, b.z);
  ctx.group.add(light);
  ctx.lights.push(light);
}

// --- the plank bridge over the inlet, and the jetty out to the ship -----------------------------------
function plankBridge(ctx) {
  const ropeM = mat('#d8c49a');
  const over = [];
  for (let i = iE + 2; i < iH - 2; i++) { const p = cave[i]; if (wet(p.x, p.z) || wet(p.x + p.nx * 1.4, p.z + p.nz * 1.4) || wet(p.x - p.nx * 1.4, p.z - p.nz * 1.4)) over.push(i); }
  if (!over.length) return;
  const a = over[0] - 4, b = over[over.length - 1] + 4;
  for (let i = a; i <= b; i += 3) {
    const p = cave[i];
    const pl = new THREE.Mesh(new THREE.BoxGeometry(p.hw * 2 + 0.3, 0.07, 0.27), (i / 3) % 2 ? plankM : wood);
    pl.position.set(p.x, p.y + 0.06, p.z);
    pl.rotation.y = Math.atan2(p.nx, p.nz) - Math.PI / 2; // (lying across the road)
    pl.receiveShadow = true;
    ctx.group.add(pl);
  }
  // posts and ropes along both sides
  for (const s of [-1, 1]) {
    for (const i of [a, Math.round((a + b) / 2), b]) {
      const p = cave[i];
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 5), woodDark);
      post.position.set(p.x + p.nx * s * (p.hw + 0.25), p.y + 0.3, p.z + p.nz * s * (p.hw + 0.25));
      ctx.group.add(post);
    }
    const pa = cave[a], pb = cave[b];
    const ax = pa.x + pa.nx * s * (pa.hw + 0.25), az = pa.z + pa.nz * s * (pa.hw + 0.25), bx = pb.x + pb.nx * s * (pb.hw + 0.25), bz = pb.z + pb.nz * s * (pb.hw + 0.25);
    const len = Math.hypot(bx - ax, bz - az);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 4), ropeM);
    rope.rotation.set(Math.PI / 2, 0, 0);
    const holder = new THREE.Group();
    holder.add(rope);
    holder.position.set((ax + bx) / 2, pa.y + 0.72, (az + bz) / 2);
    holder.rotation.y = Math.atan2(bx - ax, bz - az);
    ctx.group.add(holder);
  }
  // pilings standing in the water under it
  for (let i = a + 6; i < b - 4; i += 12) for (const s of [-1, 1]) {
    const p = cave[i];
    const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 5), woodDark);
    pile.position.set(p.x + p.nx * s * p.hw, p.y - 0.7, p.z + p.nz * s * p.hw);
    ctx.group.add(pile);
  }
}
function jetty(ctx, from, to) {
  const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  const g = new THREE.Group();
  const n = Math.round(len / 0.3);
  for (let k = 0; k < n; k++) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.26), k % 2 ? plankM : wood);
    pl.position.set(0, 0, (k + 0.5) * (len / n));
    g.add(pl);
  }
  for (let k = 0; k <= 2; k++) for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.3, 5), woodDark);
    post.position.set(s * 0.5, -0.45, (k / 2) * len);
    g.add(post);
  }
  g.position.set(from[0], 0.62, from[1]);
  g.rotation.y = yaw;
  ctx.group.add(shadowy(g));
}

// --- the two mouths -------------------------------------------------------------------------------
const mouthMat = new THREE.MeshBasicMaterial({ color: '#1d1826' });
// the way in: a rocky arch with a smugglers' timber frame, torches, a sign and a pirate flag
function caveMouth(ctx) {
  const p = cave[iE], g = new THREE.Group();
  const rocks = P.caveRock.map((c) => mat(c));
  const W = 2.2;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 - k * 0.08, 0), rocks[(k + (s > 0 ? 1 : 0)) % 3]);
      r.position.set(s * (W + 0.55), 0.6 + k * 1.05, -0.3);
      r.rotation.set(k, s + k, 0.3);
      g.add(r);
    }
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), woodDark);
    post.position.set(s * (W - 0.05), 1.5, 0.05);
    g.add(post);
    const t = torch(1.2);
    t.position.set(s * (W + 0.75), 0, 0.75);
    g.add(t);
  }
  for (let k = -2; k <= 2; k++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), rocks[(k + 3) % 3]);
    r.position.set(k * 1.05, 3.55 + Math.abs(k) * -0.12, -0.4);
    r.rotation.set(k, k * 2, 0.4);
    g.add(r);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.4, 0.3, 0.3), woodDark);
  beam.position.set(0, 3.0, 0.05);
  g.add(beam);
  // (the doorway's dark: a little in front of the rock face, so the face's edge never shows in it)
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.5, 2.88), mouthMat);
  mouth.position.set(0, 1.44, 0.22);
  g.add(mouth);
  // the flag on a pole, and the sign
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 5), woodDark);
  pole.position.set(W + 1.6, 1.3, 1.0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), flagMat());
  flag.material.side = THREE.DoubleSide;
  flag.position.set(W + 1.6 + 0.42, 2.25, 1.0);
  g.add(pole, flag);
  const sign = woodSign(['SMUGGLERS', 'cave  ahoy!']);
  sign.scale.setScalar(0.75);
  sign.position.set(-W - 1.7, 0, 1.0);
  sign.rotation.y = 0.35;
  g.add(sign);
  shadowy(g);
  mouth.castShadow = false;
  // (facing out along the road, towards the drift road)
  g.position.set(p.x, p.y - 0.05, p.z);
  g.rotation.y = yawOf(p) + Math.PI;
  ctx.group.add(g);
  (ctx.solids ||= []).push(g);
  return mouth;
}

// the way out: a huge carved stone monster head with glowing eyes; the road runs out of its mouth
function monsterHead(ctx) {
  const p = cave[iH], g = new THREE.Group();
  const stone = mat(P.headStone), dark = mat(P.headStoneDark), moss = mat(P.mossRock), vine = mat(P.vine);
  const eye = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: P.eyeGlow, emissiveIntensity: 2.4, flatShading: true, roughness: 0.4 });
  const box = (w, h, d, x, y, z, m = stone) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const MW = 2.15, MH = 3.0; // the mouth: half its width, and its height
  // cheeks and jowls either side of the mouth
  for (const s of [-1, 1]) {
    box(2.3, 4.0, 5.3, s * (MW + 1.15), 2.0, -1.95);
    const jowl = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), stone);
    jowl.scale.set(1, 1.1, 0.8);
    jowl.position.set(s * (MW + 1.2), 1.2, 0.45);
    g.add(jowl);
    // a tusk curling up from the jaw, and an ear
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.3, 6), mat(P.bone));
    tusk.position.set(s * (MW + 0.3), 0.65, 0.85);
    tusk.rotation.z = -s * 0.2;
    g.add(tusk);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.8, 4), stone);
    ear.position.set(s * 4.9, 5.6, -2.0);
    ear.rotation.z = -s * 1.1;
    g.add(ear);
  }
  // the top of the head, the brow and a pair of horns
  box(8.8, 4.0, 5.2, 0, MH + 2.0, -2.2);
  const dome = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 0), stone);
  dome.scale.set(1.05, 0.55, 0.72);
  dome.position.set(0, MH + 4.0, -2.4);
  g.add(dome);
  box(7.8, 0.85, 1.1, 0, MH + 2.95, 0.65, dark);
  for (const s of [-1, 1]) {
    const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 6), mat(P.bone));
    h1.position.set(s * 3.0, MH + 5.4, -1.6);
    h1.rotation.z = -s * 0.45;
    g.add(h1);
    // deep eye sockets with glowing eyes
    box(1.5, 1.0, 0.3, s * 1.75, MH + 2.05, 0.42, mat('#2a2530'));
    const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), eye);
    e.scale.set(1.25, 0.85, 0.6);
    e.position.set(s * 1.75, MH + 2.05, 0.62);
    g.add(e);
    const light = new THREE.PointLight(P.eyeGlow, 0, 7, 1.6);
    light.position.set(s * 1.75, MH + 2.0, 1.4);
    g.add(light);
    ctx.lights.push(light);
  }
  // a broad nose, the upper lip, and fangs hanging over the mouth
  box(1.3, 0.9, 0.9, 0, MH + 0.95, 0.65);
  for (const s of [-1, 1]) box(0.3, 0.22, 0.1, s * 0.32, MH + 0.62, 1.12, mat('#2a2530'));
  box(MW * 2 + 0.6, 0.5, 0.9, 0, MH + 0.25, 0.5);
  for (const x of [-1.55, -0.6, 0.6, 1.55]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 5), mat(P.bone));
    f.rotation.x = Math.PI;
    f.position.set(x, MH - 0.3, 0.7);
    g.add(f);
  }
  // the dark of its throat
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(MW * 2, MH), mouthMat);
  mouth.position.set(0, MH / 2, 0.02);
  g.add(mouth);
  // moss on its brow and head, and vines hanging off them
  for (let k = 0; k < 9; k++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (k % 3) * 0.15, 0), moss);
    m.scale.set(1.4, 0.35, 1);
    m.position.set(-3.6 + k * 0.9, MH + 3.45 + (k % 2) * 0.2, 0.6 - (k % 3) * 0.6);
    g.add(m);
  }
  for (let k = 0; k < 14; k++) {
    const x = -4.2 + k * 0.65;
    if (Math.abs(x) < MW + 0.3) { if (k % 2) continue; } // (only short ones over the mouth)
    const len = Math.abs(x) < MW + 0.3 ? 0.5 : 1.0 + ((k * 7) % 5) * 0.45;
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, len, 0.07), vine);
    v.position.set(x, MH + 2.6 - len / 2, 1.18);
    g.add(v);
    for (let j = 0; j < Math.floor(len / 0.4); j++) {
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat(P.palm[j % 3]));
      leaf.scale.set(1.2, 0.5, 0.8);
      leaf.position.set(x + (j % 2 ? 0.08 : -0.08), MH + 2.5 - j * 0.4, 1.2);
      g.add(leaf);
    }
  }
  shadowy(g);
  mouth.castShadow = false;
  g.position.set(p.x, p.y - 0.05, p.z);
  g.rotation.y = yawOf(p); // (its face looks out along the road)
  ctx.group.add(g);
  (ctx.solids ||= []).push(g);
  return mouth;
}

export function buildCave() {
  const ctx = makeContext(733);
  floorAndWalls(ctx);
  torches(ctx);
  plankBridge(ctx);
  const B = Object.fromEntries(BLOBS.map((b) => [b.kind, b]));
  // the ship at its jetty in the lagoon, with barrels waiting to be loaded
  const sh = ship(ctx);
  sh.position.set(B.lagoon.x - 0.6, WATER_Y - 0.35, B.lagoon.z - 0.2);
  sh.rotation.y = Math.PI + 0.12;
  ctx.group.add(sh);
  mergeGroup(sh, 'pirate-ship'); // (it bobs, so it's kept out of the static batch: one mesh per colour)
  ctx.ticks.push((t) => { sh.rotation.z = Math.sin(t * 0.9) * 0.025; sh.position.y = WATER_Y - 0.35 + Math.sin(t * 1.3) * 0.03; });
  jetty(ctx, [-21.9, -56.4], [-25.0, -56.1]);
  stash(ctx, -22.6, -53.6, 0.97, 5);
  treasure(ctx, B.treasure);
  camp(ctx, B.camp);
  falls(ctx, B.falls);
  stash(ctx, -15.5, -79.4, 0.97, 3);
  stash(ctx, -3.6, -80.0, 0.97, 3);
  ctx.mouths = [caveMouth(ctx), monsterHead(ctx)];
  // (each mouth's dark doorway stays a mesh of its own, so it can be hidden; the rest of the arch
  // and the head are merged, and kept out of the static batch so they can be hidden too)
  ctx.mouths.forEach((m, k) => { m.name = 'cave-mouth-' + k; m.visible = false; }); // (the doorways are open now: see terrain.js)
  ctx.solids.forEach((g, k) => mergeGroup(g, 'cave-solid-' + k));
  return ctx;
}

// In the cave the camera drops in low behind the car and follows it along the tunnel under the rock
// ceiling (drive mode's 'tunnel' camera, rigged here), then hands back to whichever camera you had
// once you're out. The cave's lit only by its torches and lanterns and the car's headlights
// (main.js dims the rest by `dark`). The arch and the monster head hide while the camera's inside
// them, and the mouths' dark doorways while the tunnel camera's on.
export function createCaveView({ car, drive, camera, mouths = [], solids = [], ceilAt }) {
  const boxes = solids.map((g) => { g.updateMatrixWorld(true); return { g, box: new THREE.Box3().setFromObject(g).expandByScalar(0.4) }; });
  // (along the road at each mouth: + is into the cave at the way in, + is out at the head)
  const m0 = cave[iE], m1 = cave[iH];
  const lon = (m, x, z) => (x - m.x) * m.tx + (z - m.z) * m.tz;
  const lat = (m, x, z) => Math.abs((x - m.x) * m.nx + (z - m.z) * m.nz);
  const inTunnel = (x, z) => !!drive.world.inCave?.(x, z) ||
    (lat(m0, x, z) < 4.5 && lon(m0, x, z) > -3.5 && lon(m0, x, z) < 1) || (lat(m1, x, z) < 4.5 && lon(m1, x, z) > -1 && lon(m1, x, z) < 5.5);
  let dark = 0, ci = iE, dir = 1;
  const clampI = (i) => Math.max(0, Math.min(cave.length - 1, i));
  drive.tunnelRig = (want, look) => {
    const { x, z, y } = car.position;
    // (which sample of the cave road the car's at: searched near the last one)
    let best = Infinity, bi = ci;
    const scan = (a, b) => { for (let k = a; k < b; k++) { const q = cave[k], d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < best) { best = d; bi = k; } } };
    scan(Math.max(0, ci - 60), Math.min(cave.length, ci + 60));
    if (best > 16) scan(0, cave.length);
    ci = bi;
    const p = cave[ci];
    // behind the car is back along the road the way it's facing
    const fx = Math.cos(car.rotation.y), fz = -Math.sin(car.rotation.y), along = fx * p.tx + fz * p.tz;
    if (along > 0.35) dir = 1; else if (along < -0.35) dir = -1;
    const back = cave[clampI(ci - dir * 44)], ahead = cave[clampI(ci + dir * 22)];
    want.set(back.x + (x - p.x) * 0.6, 0, back.z + (z - p.z) * 0.6);
    want.y = Math.min(Math.max(y, back.y) + 1.75, ceilAt(want.x, want.z) - 0.45);
    look.set((x + ahead.x) / 2, y + 0.55, (z + ahead.z) / 2);
  };
  return {
    tick(dt) {
      const { x, z } = car.position, c = camera.position;
      const inside = drive.on && !drive.onTrack && inTunnel(x, z);
      if (inside && drive.cam !== 'tunnel') drive.pushCam('tunnel');
      else if (!inside && drive.cam === 'tunnel') drive.popCam();
      const tunnel = drive.cam === 'tunnel';
      void mouths;
      for (const b of boxes) b.g.visible = !(drive.on && b.box.containsPoint(c));
      dark = tunnel ? Math.min(1, dark + dt * 2.2) : Math.max(0, dark - dt * 2.2);
    },
    get see() { return dark; },
  };
}
