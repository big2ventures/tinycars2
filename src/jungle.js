import * as THREE from 'three';
import { P } from './palette.js';
import { ROAD_W, HEAD, JOIN, RAVINE, ravineDist, summit, SNOW_ROAD, heightAt, nearestRoad, snowLine, jungleness } from './terrain.js';
import { mat, shadowy, makeContext, rock } from './props.js';
import { cedar, pine, snowy, woodSign } from './ridge.js';
import { mergeGroup } from './bake.js';
import { buildJungleRun, inSight, firePoles } from './jungleRun.js';
import { streamDist } from './terrain.js';

// The jungle at the foot of the snowy range. The snow road comes down the outside of the range and
// slowly turns to jungle on the way, with fewer snowy pines and more palms, ferns and vines; the
// cave road comes out of the monster head's mouth, and from where the two meet, one jungle road runs
// on over a rope bridge across a little gorge to the edge of the next tile (Lava Island, later).
// Big leaves, palms, trees hung with vines and the mossy ruins of an old temple along the way.
// The trees on the range's tail are here too, merged into a group of their own.

const trunkM = mat(P.palmTrunk), trunkDark = mat(P.dirtDark);
const palmM = P.palm.map((c) => mat(c, { side: THREE.DoubleSide }));
const leafM = [mat(P.jungleLow, { side: THREE.DoubleSide }), mat(P.jungleDark, { side: THREE.DoubleSide }), mat(P.jungleHigh, { side: THREE.DoubleSide })];
const vineM = mat(P.vine), nutM = mat('#7a5232');
const ruinM = P.ruin.map((c) => mat(c)), mossM = mat(P.mossRock);

// one long leaf: a flat blade from the base out to a point, bending down along its length
function frondGeo(len, wid, droop, n = 5) {
  const pos = [];
  const pt = (t, side) => {
    const w = wid * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.35);
    return [side * w, -droop * t * t, len * t];
  };
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n;
    const a = pt(t0, 0), b = pt(t1, 0), l0 = pt(t0, -1), l1 = pt(t1, -1), r0 = pt(t0, 1), r1 = pt(t1, 1);
    // (a little fold down the middle)
    a[1] += 0.03; b[1] += 0.03;
    pos.push(...a, ...l0, ...l1, ...a, ...l1, ...b, ...a, ...b, ...r1, ...a, ...r1, ...r0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// --- a palm: a leaning, curving trunk of rings, a crown of drooping fronds and coconuts -----------
export function palm(rand, s) {
  const g = new THREE.Group();
  const H = (2.0 + rand() * 0.9) * s, lean = 0.25 + rand() * 0.3, seg = 6;
  let x = 0, y = 0;
  for (let k = 0; k < seg; k++) {
    const t = (k + 0.5) / seg, h = H / seg;
    const r = (0.13 - 0.04 * t) * s;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h * 1.06, 6), k % 2 ? trunkM : trunkDark);
    const a = lean * t * 1.4;
    c.position.set(x + Math.sin(a) * h / 2, y + Math.cos(a) * h / 2, 0);
    c.rotation.z = -a;
    g.add(c);
    x += Math.sin(a) * h; y += Math.cos(a) * h;
  }
  const n = 7 + Math.floor(rand() * 3);
  for (let k = 0; k < n; k++) {
    const f = new THREE.Mesh(frondGeo((1.1 + rand() * 0.4) * s, 0.24 * s, (0.6 + rand() * 0.3) * s), palmM[k % 3]);
    f.position.set(x, y, 0);
    f.rotation.set(-0.25 - rand() * 0.25, (k / n) * Math.PI * 2 + rand() * 0.3, 0, 'YXZ');
    g.add(f);
  }
  for (let k = 0; k < 3; k++) {
    const nut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08 * s, 0), nutM);
    const a = (k / 3) * Math.PI * 2;
    nut.position.set(x + Math.cos(a) * 0.1 * s, y - 0.1 * s, Math.sin(a) * 0.1 * s);
    g.add(nut);
  }
  return shadowy(g);
}

// --- a fern: a low rosette of fronds ----------------------------------------------------------------
export function fern(rand, s) {
  const g = new THREE.Group();
  const n = 6 + Math.floor(rand() * 3), m = leafM[Math.floor(rand() * 3)];
  for (let k = 0; k < n; k++) {
    const f = new THREE.Mesh(frondGeo((0.55 + rand() * 0.2) * s, 0.13 * s, 0.25 * s, 4), m);
    f.position.y = 0.05;
    f.rotation.set(-0.7 - rand() * 0.3, (k / n) * Math.PI * 2 + rand() * 0.4, 0, 'YXZ');
    g.add(f);
  }
  return shadowy(g);
}

// --- a big-leaf plant: a few huge round leaves on stalks ------------------------------------------
function bigLeafGeo(len, wid) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(wid, len * 0.15, wid * 1.05, len * 0.75, 0, len);
  shape.bezierCurveTo(-wid * 1.05, len * 0.75, -wid, len * 0.15, 0, 0);
  const g = new THREE.ShapeGeometry(shape, 4);
  g.rotateX(-Math.PI / 2);
  // cup it a little: the middle lower than the edges, the tip drooping
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), z = p.getZ(k), t = -z / len;
    p.setY(k, Math.abs(x) * 0.25 - t * t * len * 0.35);
  }
  g.computeVertexNormals();
  return g;
}
export function bigLeaf(rand, s) {
  const g = new THREE.Group();
  const n = 3 + Math.floor(rand() * 3), m = leafM[Math.floor(rand() * 3)];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rand() * 0.5, h = (0.35 + rand() * 0.45) * s;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.035 * s, h, 4), vineM);
    const tx = Math.sin(a) * 0.12 * s, tz = Math.cos(a) * 0.12 * s;
    stalk.position.set(tx / 2, h / 2, tz / 2);
    stalk.rotation.set(Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25);
    const leaf = new THREE.Mesh(bigLeafGeo((0.65 + rand() * 0.3) * s, (0.32 + rand() * 0.1) * s), m);
    leaf.position.set(tx, h, tz);
    leaf.rotation.set(0, a + Math.PI, 0);
    leaf.rotateX(-0.25);
    g.add(stalk, leaf);
  }
  return shadowy(g);
}

// --- a jungle tree: a thick trunk, broad flat crowns, and vines hanging off them -------------------
function hangingVine(g, x, y, z, len, rand) {
  const v = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, len, 3), vineM);
  v.position.set(x, y - len / 2, z);
  g.add(v);
  for (let j = 0; j < Math.floor(len / 0.22); j++) {
    const lf = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), leafM[j % 3]);
    lf.scale.set(1.3, 0.45, 0.8);
    lf.position.set(x + (j % 2 ? 0.05 : -0.05), y - 0.12 - j * 0.22, z);
    lf.rotation.y = rand() * 3;
    g.add(lf);
  }
}
export function jungleTree(rand, s) {
  const g = new THREE.Group();
  const H = (1.9 + rand() * 0.6) * s;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * s, 0.24 * s, H, 6), trunkDark);
  trunk.position.y = H / 2;
  g.add(trunk);
  // buttress roots
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + rand();
    const root = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.4 * s, 0.4 * s), trunkDark);
    root.position.set(Math.sin(a) * 0.2 * s, 0.15 * s, Math.cos(a) * 0.2 * s);
    root.rotation.y = a;
    g.add(root);
  }
  const crowns = [[0, H + 0.1 * s, 0, 1.0], [0.55 * s, H - 0.25 * s, 0.2 * s, 0.7], [-0.45 * s, H - 0.15 * s, -0.35 * s, 0.75]];
  crowns.forEach(([x, y, z, r], k) => {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 * s * r, 0), leafM[(k + Math.floor(rand() * 3)) % 3]);
    c.position.set(x, y, z);
    c.scale.set(1.25, 0.55, 1.15);
    c.rotation.y = rand() * 3;
    g.add(c);
  });
  const nv = 3 + Math.floor(rand() * 3);
  for (let k = 0; k < nv; k++) {
    const a = rand() * Math.PI * 2, d = (0.5 + rand() * 0.45) * s;
    hangingVine(g, Math.cos(a) * d, H - 0.25 * s, Math.sin(a) * d, (0.6 + rand() * 0.8) * s, rand);
  }
  return shadowy(g);
}

// --- mossy ruins of an old temple ---------------------------------------------------------------------
function mossCap(g, x, y, z, w, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.07, d * 1.04), mossM);
  m.position.set(x, y + 0.03, z);
  g.add(m);
}
function pillar(rand, h, broken = false) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.7), ruinM[1]);
  base.position.y = 0.11;
  g.add(base);
  let y = 0.22;
  const n = Math.max(1, Math.round(h / 0.42));
  for (let k = 0; k < n; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), ruinM[k % 3]);
    b.position.set((rand() - 0.5) * 0.04, y + 0.2, (rand() - 0.5) * 0.04);
    b.rotation.y = (rand() - 0.5) * 0.12;
    if (broken && k === n - 1) { b.scale.y = 0.6; b.position.y = y + 0.12; b.rotation.z = 0.12; }
    g.add(b);
    y += broken && k === n - 1 ? 0.24 : 0.4;
  }
  if (!broken) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.72), ruinM[2]);
    cap.position.y = y + 0.09;
    g.add(cap);
    y += 0.18;
  }
  mossCap(g, 0, y, 0, broken ? 0.45 : 0.72, broken ? 0.45 : 0.72);
  // moss creeping up one side, and a vine
  const creep = new THREE.Mesh(new THREE.BoxGeometry(0.52, y * 0.45, 0.05), mossM);
  creep.position.set(0, y * 0.22 + 0.2, 0.26);
  g.add(creep);
  hangingVine(g, 0.27, y, -0.1, y * 0.6, rand);
  return shadowy(g);
}
function brokenArch(rand) {
  const g = new THREE.Group();
  const l = pillar(rand, 1.7), r = pillar(rand, 1.0, true);
  l.position.x = -1.1; r.position.x = 1.1;
  g.add(l, r);
  // the lintel, still on the tall pillar, its other end fallen on the ground
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 0.55), ruinM[0]);
  top.position.set(-0.55, 2.06, 0);
  top.rotation.z = -0.05;
  g.add(top);
  mossCap(g, -0.55, 2.2, 0, 1.5, 0.55);
  const fallen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 0.55), ruinM[2]);
  fallen.position.set(1.5, 0.15, 0.7);
  fallen.rotation.set(0, 0.5, 0.08);
  g.add(fallen);
  mossCap(g, 1.5, 0.3, 0.7, 0.9, 0.4);
  return shadowy(g);
}
// a little stone idol: a squat face with round eyes and a big grin, under a leafy crown
function idol(rand) {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), ruinM[1]);
  plinth.position.y = 0.15;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.65), ruinM[0]);
  head.position.y = 0.72;
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.7), ruinM[2]);
  brow.position.y = 0.95;
  g.add(plinth, head, brow);
  const dark = mat('#4a4a3e');
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), ruinM[2]);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(s * 0.18, 0.82, 0.33);
    const pup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 6), dark);
    pup.rotation.x = Math.PI / 2;
    pup.position.set(s * 0.18, 0.82, 0.35);
    g.add(eye, pup);
  }
  const grin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.06), dark);
  grin.position.set(0, 0.52, 0.33);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.1), ruinM[1]);
  nose.position.set(0, 0.68, 0.36);
  g.add(grin, nose);
  mossCap(g, 0, 1.0, 0, 0.8, 0.7);
  const f = fern(rand, 0.7);
  f.position.y = 1.02;
  g.add(f);
  return shadowy(g);
}
function rubble(ctx, x, z, n) {
  const { rand } = ctx;
  for (let k = 0; k < n; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.35 + rand() * 0.3, 0.25 + rand() * 0.15, 0.3 + rand() * 0.25), ruinM[k % 3]);
    const bx = x + (rand() - 0.5) * 1.6, bz = z + (rand() - 0.5) * 1.6;
    b.position.set(bx, heightAt(bx, bz) + 0.08, bz);
    b.rotation.set((rand() - 0.5) * 0.4, rand() * 3, (rand() - 0.5) * 0.4);
    ctx.group.add(shadowy(b));
  }
}

// --- the rope bridge over the gorge: planks on two ropes, rope rails and tall posts at each end -------
function ropeBridge(ctx) {
  const idx = [];
  summit.forEach((p, i) => { if (p.deck === 'rope') idx.push(i); });
  if (!idx.length) return;
  const i0 = idx[0], i1 = idx[idx.length - 1];
  const g = new THREE.Group();
  const plankM = [mat(P.plank), mat(P.chaletWood), mat('#c48a58')];
  const rope = mat('#d9c08a'), post = mat(P.chaletDark);
  // planks: one every couple of samples, a little uneven, sagging gently in the middle
  const L = i1 - i0;
  const sag = (i) => -0.12 * Math.sin(Math.PI * (i - i0) / L);
  const deck = new THREE.Group();
  for (let i = i0; i <= i1; i += 2) {
    const p = summit[i];
    const pl = new THREE.Mesh(new THREE.BoxGeometry(p.hw * 2 + 0.25, 0.08, 0.17), plankM[(i >> 1) % 3]);
    pl.position.set(p.x, p.y - 0.05 + sag(i) * 0.3, p.z);
    pl.rotation.set(0, Math.atan2(p.nx, p.nz) - Math.PI / 2, (((i * 7) % 5) - 2) * 0.012, 'YXZ');
    deck.add(pl);
  }
  // the two ropes under the planks, the rope rails, and the hangers between them
  const ropeLine = (pts, r = 0.03) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = new THREE.Vector3(...pts[k]), b = new THREE.Vector3(...pts[k + 1]);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 4), rope);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      g.add(m);
    }
  };
  const rails = new THREE.Group();
  for (const side of [-1, 1]) {
    const under = [], rail = [];
    for (let i = i0 - 3; i <= i1 + 3; i += 3) {
      const p = summit[Math.min(i1 + 3, i)], w = p.hw + 0.12;
      const s = i >= i0 && i <= i1 ? sag(i) : 0;
      under.push([p.x + p.nx * w * side, p.y - 0.1 + s * 0.3, p.z + p.nz * w * side]);
      rail.push([p.x + p.nx * (w + 0.05) * side, p.y + 0.62 + s * 1.4, p.z + p.nz * (w + 0.05) * side]);
    }
    ropeLine(under);
    ropeLine(rail, 0.035);
    for (let k = 1; k < rail.length - 1; k++) ropeLine([under[k], rail[k]], 0.015);
    // tall posts at each end, with rope lashing
    for (const i of [i0 - 4, i1 + 4]) {
      const p = summit[i], w = p.hw + 0.22;
      const x = p.x + p.nx * w * side, z = p.z + p.nz * w * side, y = heightAt(x, z);
      const ps = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, p.y - y + 1.25, 6), post);
      ps.position.set(x, (p.y + 1.25 + y) / 2 - 0.1, z);
      const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 6), rope);
      lash.position.set(x, p.y + 0.62, z);
      const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), post);
      knob.position.set(x, p.y + 1.2, z);
      g.add(ps, lash, knob);
      ctx.taken.push([x, z, 0.4]);
    }
  }
  // the rope rails sway a little (only the rails: the deck you drive on stays put)
  const rg = new THREE.Group();
  for (let k = g.children.length - 1; k >= 0; k--) {
    const m = g.children[k];
    if (m.geometry.type === 'CylinderGeometry' && m.geometry.parameters.radiusTop < 0.04 && m.position.y > summit[i0].y + 0.1) { g.remove(m); rg.add(m); }
  }
  rails.add(rg);
  g.add(rails);
  const mid = summit[(i0 + i1) >> 1];
  rails.position.set(mid.x, mid.y + 0.6, mid.z);
  rg.position.set(-mid.x, -mid.y - 0.6, -mid.z);
  mergeGroup(rg, 'rope-rails'); // (they sway, so they're kept out of the static batch)
  const axis = new THREE.Vector3(mid.tx, 0, mid.tz).normalize();
  // the planks swing a touch too (only a touch: you drive on them), and a car on them sets it rocking
  const dk = new THREE.Group();
  dk.add(deck);
  dk.position.set(mid.x, mid.y + 0.6, mid.z);
  deck.position.set(-mid.x, -mid.y - 0.6, -mid.z);
  mergeGroup(deck, 'rope-deck');
  g.add(dk);
  let rock = 0, last = 0;
  ctx.onBridge = (on, speed) => { if (on) rock = Math.min(1, rock + Math.abs(speed) * 0.02); };
  ctx.ticks.push((t) => {
    const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
    rock = Math.max(0, rock - dt * 0.35);
    const a = Math.sin(t * 1.4) * (0.075 + 0.06 * rock) + Math.sin(t * 2.3 + 1) * 0.02;
    rails.quaternion.setFromAxisAngle(axis, a);
    dk.quaternion.setFromAxisAngle(axis, a * 0.16);
  });
  ctx.group.add(shadowy(g));
}

// --- the stream at the bottom of the gorge ---------------------------------------------------------
function stream(ctx) {
  const [ax, az] = RAVINE.a, [bx, bz] = RAVINE.b;
  const len = Math.hypot(bx - ax, bz - az), r = 1.35;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  shape.absarc(len, 0, r, -Math.PI / 2, Math.PI / 2, false);
  const geo = new THREE.ShapeGeometry(shape, 8);
  geo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: P.water ?? '#5cc6e0', flatShading: true, roughness: 0.25, transparent: true, opacity: 0.85 }));
  water.position.set(ax, RAVINE.water, az);
  water.rotation.y = -Math.atan2(bz - az, bx - ax);
  water.receiveShadow = true;
  ctx.group.add(water);
  ctx.ticks.push((t) => { water.position.y = RAVINE.water + Math.sin(t * 1.7) * 0.015; });
  // stones in the stream, reeds on its banks
  const { rand } = ctx;
  const stone = mat(P.mossRock);
  for (let k = 0; k < 9; k++) {
    const t = rand(), a = rand() * 6.28, d = rand() * 1.5;
    const x = ax + (bx - ax) * t + Math.cos(a) * d, z = az + (bz - az) * t + Math.sin(a) * d;
    if (ravineDist(x, z) > 1.6) continue;
    rock(ctx, x, z, 0.14 + rand() * 0.16, stone);
  }
}

// --- the Lava Island sign by the barrier at the end of the road -------------------------------------
function lavaSign(ctx) {
  const e = summit[summit.length - 1];
  const s = woodSign(['LAVA ISLAND', 'coming soon!']);
  const x = e.x - e.tx * 0.2 - e.nx * 2.6, z = e.z - e.tz * 0.2 - e.nz * 2.6;
  s.position.set(x, heightAt(x, z) - 0.05, z);
  s.rotation.y = Math.atan2(-e.tx, -e.tz) + 0.35;
  ctx.group.add(s);
  ctx.taken.push([x, z, 1.2]);
  // a tiny smoking volcano on a post beside it, so you know what's coming
  const v = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.42, 0.45, 7), mat('#6b5a5a'));
  cone.position.y = 0.22;
  const lava = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.05, 7), new THREE.MeshStandardMaterial({ color: '#ff7a2a', emissive: '#ff5a1a', emissiveIntensity: 1.2, flatShading: true }));
  lava.position.y = 0.45;
  const drip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.06), lava.material);
  drip.position.set(0.12, 0.33, 0.18);
  drip.rotation.z = -0.4;
  v.add(cone, lava, drip);
  v.position.set(0.95, 1.85, 0);
  s.add(shadowy(v));
}

const near = (x, z, list) => list.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r);

export function buildJungle() {
  const ctx = makeContext(613);
  const { rand } = ctx;
  // (the range's tail and its foot: merged into meshes of their own)
  const tail = new THREE.Group();
  ctx.group.add(tail);
  const onRange = (x, z) => z < -60 || x < -12;
  const keepOut = [[HEAD.x, HEAD.z - 1.5, 5.6], [JOIN.x, JOIN.z, 2.6]];

  ropeBridge(ctx);
  stream(ctx);
  lavaSign(ctx);
  const run = buildJungleRun(ctx);
  ctx.wetAt = run.wetAt;
  ctx.setTime = run.setTime;

  // the ruins: a broken arch and an idol by the road through the grass, pillars round the gorge
  const ruinSpots = [];
  const ruin = (obj, x, z, yaw, r) => {
    obj.position.set(x, heightAt(x, z) - 0.05, z);
    obj.rotation.y = yaw;
    ctx.group.add(obj);
    ctx.taken.push([x, z, r]);
    ruinSpots.push([x, z]);
  };
  const clear = (x, z, r) => nearestRoad(x, z).d > ROAD_W / 2 + r && ravineDist(x, z) > 2.8 + r && streamDist(x, z) > 0.5 + r && ctx.free(x, z, r) && !near(x, z, keepOut);
  const tryPlace = (cands, r, make) => {
    for (const [x, z, yaw] of cands) if (clear(x, z, r)) { ruin(make(), x, z, yaw, r); return true; }
    return false;
  };
  tryPlace([[3.2, -42.4, 0.3], [4.6, -41.0, 0.2], [2.4, -40.0, 0.4], [5.4, -43.6, 0.1]], 1.7, () => brokenArch(rand));
  tryPlace([[-3.6, -52.6, 0.8], [-3.0, -54.0, 0.6], [-4.6, -51.0, 0.9]], 0.7, () => idol(rand));
  tryPlace([[10.8, -53.2, -0.8], [11.0, -55.0, -0.8], [10.6, -50.0, -1.0]], 0.7, () => idol(rand));
  for (const [x, z] of [[4.3, -49.8], [3.9, -53.4], [10.9, -49.0], [5.2, -55.0], [11.1, -57.6], [0.0, -44.0], [-2.4, -43.3]]) {
    if (!clear(x, z, 0.45)) continue;
    ruin(pillar(rand, 0.8 + rand() * 1.4, rand() < 0.55), x, z, rand() * 3, 0.5);
  }
  for (const [x, z] of ruinSpots.slice(0, 4)) rubble(ctx, x + 1.2, z + 0.9, 3);

  // (tall plants in the chase camera's line of sight to the car are left out: see inSight)
  // plants: thick round the jungle road and the meeting point, thinning out up the range, where
  // they give way to cedars and snowy pines (and on the tail, from snowy pines to palms by its end)
  const plants = [
    [palm, 0.8, 0.5], [jungleTree, 0.85, 0.75], [bigLeaf, 1.0, 0.4], [fern, 1.0, 0.35],
  ];
  let planted = 0;
  for (let tries = 0; tries < 9000 && planted < 330; tries++) {
    const x = -12 + rand() * 23.6, z = -83.6 + rand() * 47.3;
    const jf = jungleness(x, z);
    if (jf < 0.05) continue;
    const y = heightAt(x, z);
    const nr = nearestRoad(x, z);
    if (nr.d < ROAD_W / 2 + 0.75 || ravineDist(x, z) < 2.7 || near(x, z, keepOut) || streamDist(x, z) < 0.55) continue;
    const slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
    if (slope > 1.1 || y > 15) continue;
    const line = snowLine(x, z);
    const snowP = Math.max(0, Math.min(1, (y - line + 3) / 4)); // (how far up into the snow)
    let obj;
    if (rand() > jf * 1.2 || snowP > 0.6) {
      // the range's own trees: snowy pines up high, cedars lower
      if (rand() > 0.55 && snowP < 0.2) continue; // (fewer of them where the jungle takes over)
      const s = 0.75 + rand() * 0.5;
      obj = snowP > 0.3 || rand() < 0.4 ? pine(rand, s) : cedar(rand, s);
      if (snowP > 0.15) snowy(obj, Math.min(1, snowP * 1.3));
      if (!ctx.free(x, z, 0.5)) continue;
      obj.position.set(x, y - 0.08, z);
      ctx.taken.push([x, z, 0.5]);
    } else {
      const [make, s0, r] = plants[Math.floor(rand() * plants.length)];
      if (!ctx.free(x, z, r)) continue;
      if (make !== fern && make !== bigLeaf && nr.d < ROAD_W / 2 + 1.1) continue;
      obj = make(rand, s0 * (0.8 + rand() * 0.45));
      obj.position.set(x, y - 0.06, z);
      ctx.taken.push([x, z, r]);
    }
    obj.rotation.y = rand() * 6.28;
    planted++;
    if (inSight(obj)) { ctx.taken.pop(); continue; }
    (onRange(x, z) ? tail : ctx.group).add(obj);
  }
  // and a thicket on the low ground the jungle road winds through: tall palms, jungle trees, giant
  // leaves, ferns and flowers, as thick as it'll go between the road's bends
  const thick = [[palm, 1.1, 0.5], [palm, 1.25, 0.5], [jungleTree, 1.0, 0.75], [bigLeaf, 1.45, 0.45], [bigLeaf, 1.1, 0.4], [fern, 1.15, 0.35], [fern, 0.9, 0.3]];
  for (let tries = 0, n = 0; tries < 12000 && n < 300; tries++) {
    const x = -5 + rand() * 16.85, z = -66 + rand() * 29.5;
    if (jungleness(x, z) < 0.5) continue;
    const y = heightAt(x, z);
    if (y > 2.6 || onRange(x, z)) continue;
    const nr = nearestRoad(x, z);
    const [make, s0, r] = thick[Math.floor(rand() * thick.length)];
    const big = make === palm || make === jungleTree;
    if (nr.d < ROAD_W / 2 + (big ? 1.15 : 0.7) || ravineDist(x, z) < 2.7 || near(x, z, keepOut) || streamDist(x, z) < 0.5 + r * 0.5 || !ctx.free(x, z, r * 0.8)) continue;
    const slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
    if (slope > 0.9) continue;
    const obj = make(rand, s0 * (0.8 + rand() * 0.45));
    obj.position.set(x, y - 0.06, z);
    obj.rotation.y = rand() * 6.28;
    n++;
    if (inSight(obj)) continue;
    ctx.group.add(obj);
    ctx.taken.push([x, z, r * 0.8]);
  }
  // undergrowth right along the jungle road's edges: ferns and big leaves
  for (let i = SNOW_ROAD.iT + 40; i < summit.length - 6; i += 4) {
    const p = summit[i];
    if (p.deck || jungleness(p.x, p.z) < 0.35) continue;
    for (const side of [-1, 1]) {
      if (rand() < 0.4) continue;
      const off = p.hw + 0.85 + rand() * 0.9;
      const x = p.x + p.nx * off * side, z = p.z + p.nz * off * side;
      if (nearestRoad(x, z).d < ROAD_W / 2 + 0.55 || ravineDist(x, z) < 2.6 || streamDist(x, z) < 0.55 || !ctx.free(x, z, 0.3) || near(x, z, keepOut)) continue;
      const obj = (rand() < 0.5 ? fern : bigLeaf)(rand, 0.6 + rand() * 0.35);
      obj.position.set(x, heightAt(x, z) - 0.05, z);
      obj.rotation.y = rand() * 6.28;
      if (inSight(obj)) continue;
      (onRange(x, z) ? tail : ctx.group).add(obj);
      ctx.taken.push([x, z, 0.3]);
    }
  }
  // snowy pines and boulders along the tail's crest, so it reads as part of the range
  const snowRock = mat(P.snowRock[0]);
  for (let k = 0, n = 0; k < 2500 && n < 46; k++) {
    const x = -12 + rand() * 15, z = -83.4 + rand() * 13;
    const y = heightAt(x, z);
    if (y < 4 || y > 14 || nearestRoad(x, z).d < ROAD_W / 2 + 1 || near(x, z, keepOut) || !ctx.free(x, z, 0.5)) continue;
    const slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
    if (slope > 1.0) continue;
    const line = snowLine(x, z), s = 0.7 + rand() * 0.5;
    const tree = y > line - 1.5 ? pine(rand, s) : cedar(rand, s);
    if (y > line - 2.5) snowy(tree, Math.min(1, Math.max(0.3, (y - line + 2.5) / 3)));
    tree.position.set(x, y - 0.08, z);
    tree.rotation.y = rand() * 6.28;
    tail.add(tree);
    ctx.taken.push([x, z, 0.5]);
    n++;
    if (rand() < 0.25) {
      const rx = x + 0.8, rz = z + 0.5;
      const before = ctx.group.children.length;
      rock(ctx, rx, rz, 0.25 + rand() * 0.3, snowRock);
      for (const o of ctx.group.children.slice(before)) tail.add(o);
    }
  }
  mergeGroup(tail, 'range-tail');
  // (what's kept clear for planting isn't all solid: nothing here may stick out into the road,
  // so a car can always drive the whole width of it)
  // fire poles along the jungle road, so it glows at dusk (last, so nothing else moves)
  firePoles(ctx);
  ctx.taken = ctx.taken.filter(([x, z, r]) => nearestRoad(x, z).d > 1.08 + r * 0.8 + 0.525);
  return ctx;
}
