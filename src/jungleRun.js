import * as THREE from 'three';
import { P } from './palette.js';
import { summit, SNOW_ROAD, JRUN, JWATER, RAVINE, ravineDist, heightAt, nearestRoad, streamDist, jungleness } from './terrain.js';
import { mat, shadowy } from './props.js';
import { mergeGroup } from './bake.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { breakable } from './breakables.js';

// The jungle run from the meeting point to Lava Island: the old temple the road drives
// through, the waterfall and the stream that splashes across the road, the arches of trees that
// make a green tunnel over it, the animals (parrots, a swinging monkey, butterflies, fireflies at
// dusk) and the warm light falling through the leaves.

const ruinM = P.ruin.map((c) => mat(c)), mossM = mat(P.mossRock), darkM = mat('#4a4a3e');
const leafM = [mat(P.jungleLow, { side: THREE.DoubleSide }), mat(P.jungleDark, { side: THREE.DoubleSide }), mat(P.jungleHigh, { side: THREE.DoubleSide })];
const palmM = P.palm.map((c) => mat(c, { side: THREE.DoubleSide }));
const vineM = mat(P.vine), trunkM = mat(P.palmTrunk), trunkDark = mat(P.dirtDark);
const idolGlow = new THREE.MeshStandardMaterial({ color: '#ffd35a', emissive: '#ffb02a', emissiveIntensity: 0.9, flatShading: true, roughness: 0.35, metalness: 0.2 });
const gemGlow = new THREE.MeshStandardMaterial({ color: '#7dffd8', emissive: '#3cffc4', emissiveIntensity: 1.4, flatShading: true, roughness: 0.3 });

const at = (i) => summit[Math.max(0, Math.min(summit.length - 1, i))];
// a spot beside the road: `along` metres on from sample i, `across` metres from its middle (+: left)
function road(i, along = 0, across = 0) {
  const p = at(i + Math.round(along / 0.104));
  return { x: p.x + p.nx * across, z: p.z + p.nz * across, y: p.y, p, yaw: Math.atan2(-p.tz, p.tx) + Math.PI / 2 };
}
const box = (g, m, w, h, d, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); return b; };
function vineStrand(g, x, y, z, len, rand) {
  const v = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, len, 3), vineM);
  v.position.set(x, y - len / 2, z);
  g.add(v);
  for (let j = 0; j < Math.floor(len / 0.2); j++) {
    const lf = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), leafM[j % 3]);
    lf.scale.set(1.3, 0.45, 0.8);
    lf.position.set(x + (j % 2 ? 0.05 : -0.05), y - 0.1 - j * 0.2, z);
    lf.rotation.y = rand() * 3;
    g.add(lf);
  }
}
// one long leaf, a flat blade bending down along its length (as on the palms)
function frond(len, wid, droop, n = 5) {
  const pos = [];
  const pt = (t, side) => [side * wid * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.35), -droop * t * t, len * t];
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n;
    const a = pt(t0, 0), b = pt(t1, 0), l0 = pt(t0, -1), l1 = pt(t1, -1), r0 = pt(t0, 1), r1 = pt(t1, 1);
    a[1] += 0.03; b[1] += 0.03;
    pos.push(...a, ...l0, ...l1, ...a, ...l1, ...b, ...a, ...b, ...r1, ...a, ...r1, ...r0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// --- The old temple: the road runs through it, under three stone arches --------------------------
function pillarAt(g, x, z, y0, h, w, rand, broken = false) {
  const base = box(g, ruinM[1], w + 0.18, 0.24, w + 0.18, x, y0 + 0.02, z);
  base.position.y = y0 + 0.08;
  const n = Math.max(1, Math.round(h / 0.45));
  let y = y0 + 0.2;
  for (let k = 0; k < n; k++) {
    const hh = broken && k === n - 1 ? 0.26 : h / n;
    const b = box(g, ruinM[k % 3], w, hh, w, x + (rand() - 0.5) * 0.03, y + hh / 2, z + (rand() - 0.5) * 0.03, (rand() - 0.5) * 0.1);
    if (broken && k === n - 1) b.rotation.z = 0.15;
    y += hh;
  }
  if (!broken) { box(g, ruinM[2], w + 0.14, 0.16, w + 0.14, x, y + 0.08, z); y += 0.16; }
  box(g, mossM, (broken ? w : w + 0.14) * 1.04, 0.06, (broken ? w : w + 0.14) * 1.04, x, y + 0.03, z);
  return y;
}
// the idol on top of the main arch: a squat stone face with a gold crown and glowing gem eyes
function idolHead(rand) {
  const g = new THREE.Group();
  box(g, ruinM[1], 0.95, 0.22, 0.85, 0, 0.11, 0);
  box(g, ruinM[0], 0.78, 0.82, 0.66, 0, 0.63, 0);
  box(g, ruinM[2], 0.86, 0.13, 0.72, 0, 0.88, 0);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), gemGlow);
    eye.position.set(s * 0.19, 0.72, 0.34);
    eye.scale.set(1.2, 0.8, 0.6);
    g.add(eye);
    box(g, ruinM[2], 0.16, 0.42, 0.18, s * 0.47, 0.58, 0.05); // (ears)
  }
  box(g, darkM, 0.44, 0.08, 0.06, 0, 0.45, 0.34);
  box(g, ruinM[1], 0.13, 0.16, 0.1, 0, 0.6, 0.37);
  // the crown: a gold band with points, and a big gem
  box(g, idolGlow, 0.8, 0.12, 0.7, 0, 1.0, 0);
  for (let k = 0; k < 5; k++) {
    const pt = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), idolGlow);
    pt.position.set(-0.3 + k * 0.15, 1.15, 0.3);
    g.add(pt);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gemGlow);
  gem.position.set(0, 1.05, 0.37);
  g.add(gem);
  const f = new THREE.Group();
  for (let k = 0; k < 6; k++) {
    const l = new THREE.Mesh(frond(0.45, 0.1, 0.18, 4), leafM[k % 3]);
    l.rotation.set(-0.6, (k / 6) * Math.PI * 2, 0, 'YXZ');
    f.add(l);
  }
  f.position.set(0.32, 0.95, -0.2);
  g.add(f);
  void rand;
  return g;
}
function temple(ctx) {
  const { rand } = ctx;
  const i = JRUN.temple, c = road(i);
  const g = new THREE.Group(); // (built in the road's frame: x across it, z along it)
  const hw = c.p.hw;
  const yAt = (u, v) => { const s = road(i, u, -v); return heightAt(s.x, s.z) - c.y; };
  const wallV = hw + 0.38;
  // the three arches: a gateway in, the big main arch with the idol on top, and a gateway out
  // (tall enough for the chase camera to pass under them)
  const arches = [[-1.75, 3.3, 0.5], [0, 3.6, 0.72], [1.75, 3.3, 0.5]];
  for (const [u, h, w] of arches) {
    for (const s of [-1, 1]) pillarAt(g, s * wallV, u, Math.min(0, yAt(u, s * wallV)) - 0.15, h - 0.25, w, rand);
    const span = wallV * 2 + w + 0.2, deep = w + 0.25;
    box(g, ruinM[0], span, 0.42, deep, 0, h + 0.21, u);
    box(g, ruinM[2], span - 0.5, 0.2, deep - 0.08, 0, h + 0.52, u);
    box(g, mossM, span - 0.6, 0.06, deep - 0.1, 0, h + 0.65, u);
    // a carved band on its face, and vines hanging off it
    for (const f of [-1, 1]) for (let k = -2; k <= 2; k++) box(g, ruinM[1], 0.22, 0.14, 0.04, k * 0.55, h + 0.21, u + f * (deep / 2 + 0.01));
    for (let k = 0; k < 6; k++) {
      const x = -span / 2 + 0.3 + (k / 5) * (span - 0.6);
      const len = Math.abs(x) < hw - 0.3 ? 0.25 + rand() * 0.3 : 0.6 + rand() * 0.9; // (only short ones over the road)
      vineStrand(g, x, h + 0.02, u + (k % 2 ? 1 : -1) * deep * 0.5, len, rand);
    }
  }
  // on top of the main arch: a stepped tower, mossy on each step, with the glowing idol on top
  const tiers = [[wallV * 2 + 0.6, 1.5], [wallV * 2 - 0.3, 1.2], [1.9, 1.0]];
  let ty = 3.6 + 0.67;
  tiers.forEach(([w, d], k) => {
    box(g, ruinM[k % 3], w, 0.34, d, 0, ty + 0.17, 0);
    box(g, mossM, w * 1.01, 0.05, d * 1.01, 0, ty + 0.36, 0);
    // little stone finials at its corners
    if (k < 2) for (const s of [-1, 1]) for (const f of [-1, 1]) box(g, ruinM[2], 0.18, 0.22, 0.18, s * (w / 2 - 0.12), ty + 0.47, f * (d / 2 - 0.12));
    ty += 0.36;
  });
  const idol = idolHead(rand);
  idol.position.set(0, ty, 0);
  idol.rotation.y = Math.PI; // (it looks back along the road, at whoever's coming)
  g.add(idol);
  // walls along both sides between the arches (broken in places), with the temple's stepped
  // terraces rising behind them on the inside of the bend
  for (const s of [-1, 1]) {
    for (let u = -1.45; u <= 1.46; u += 0.5) {
      if (Math.abs(u) < 0.5) continue;
      const hh = 0.7 + ((Math.abs(u * 7) % 3) * 0.18);
      const y0 = Math.min(0, yAt(u, s * wallV)) - 0.2;
      box(g, ruinM[Math.floor(rand() * 3)], 0.42, hh + 0.2, 0.5, s * wallV, y0 + (hh + 0.2) / 2, u, (rand() - 0.5) * 0.08);
      if (rand() < 0.6) box(g, mossM, 0.46, 0.06, 0.52, s * wallV, y0 + hh + 0.23, u);
    }
  }
  // the inside of the bend (the right side): terraces, steps up them, and a lion-ish guardian
  const v0 = hw + 0.62;
  for (let k = 0; k < 3; k++) {
    const d = 1.0 - k * 0.3, len = 4.2 - k * 1.1, y0 = Math.min(0, yAt(0, -(v0 + 0.5))) - 0.2;
    box(g, ruinM[k % 3], d, 0.45 + k * 0.42, len, -(v0 + d / 2 - 0.02), y0 + (0.45 + k * 0.42) / 2, 0);
    box(g, mossM, d * 1.02, 0.06, len * 1.01, -(v0 + d / 2 - 0.02), y0 + 0.45 + k * 0.42 + 0.03, 0);
  }
  // and on the outside, a terrace too where there's room
  {
    const d = 0.55, y0 = Math.min(0, yAt(0, v0 + 0.3)) - 0.2;
    box(g, ruinM[2], d, 0.65, 3.6, v0 + d / 2 - 0.05, y0 + 0.32, 0);
    box(g, mossM, d * 1.04, 0.06, 3.6, v0 + d / 2 - 0.05, y0 + 0.66, 0);
  }
  shadowy(g);
  g.position.set(c.x, c.y, c.z);
  g.rotation.y = c.yaw;
  ctx.group.add(g);
  ctx.taken.push([c.x, c.z, 3.0]);
  // the idol's glow lights up the arch at dusk
  const light = new THREE.PointLight('#ffc45a', 0, 6, 1.6);
  light.position.set(0, ty + 0.8, 0.9);
  g.add(light);
  ctx.lights.push(light);
  ctx.ticks.push((t) => { idolGlow.emissiveIntensity = 0.75 + 0.25 * Math.sin(t * 2.1); gemGlow.emissiveIntensity = 1.2 + 0.4 * Math.sin(t * 2.7 + 1); });
  return { center: c, top: new THREE.Vector3(c.x, c.y + ty + 0.6, c.z) };
}
// fallen pillars: drums lying in a row where a column toppled over, and a broken stump
function fallenPillar(ctx, x, z, yaw, n = 3) {
  const { rand } = ctx;
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 7), ruinM[k % 3]);
    b.rotation.set(0, 0, Math.PI / 2 + (rand() - 0.5) * 0.15);
    b.position.set(k * 0.46 + (rand() - 0.5) * 0.08, 0.2, (rand() - 0.5) * 0.12);
    b.rotation.y = (rand() - 0.5) * 0.3;
    g.add(b);
    if (rand() < 0.6) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), mossM); m.position.set(b.position.x, 0.42, b.position.z); g.add(m); }
  }
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.5, 7), ruinM[1]);
  stump.position.set(-0.55, 0.25, 0);
  g.add(stump);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.55), ruinM[2]);
  cap.position.set(n * 0.46 + 0.15, 0.1, 0.25);
  cap.rotation.set(0.1, 0.5, 0.2);
  g.add(cap);
  g.position.set(x, heightAt(x, z) - 0.04, z);
  g.rotation.y = yaw;
  ctx.group.add(shadowy(g));
  ctx.taken.push([x, z, 0.8]);
}

// --- Water: the waterfall, its pool, the stream and the lily pond ---------------------------------
function flowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 64, 128);
  for (let k = 0; k < 26; k++) {
    c.fillStyle = `rgba(170, 225, 240, ${0.35 + ((k * 37) % 10) / 25})`;
    const x = (k * 23) % 64, y = (k * 41) % 128, w = 3 + (k % 4) * 2, h = 14 + (k % 5) * 6;
    c.fillRect(x, y, w, h);
    c.fillRect(x - 64, y, w, h);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a ribbon of water along points [x, y, z] (each with its own half-width)
function ribbon(pts, widths, material, vScale = 1) {
  const pos = [], uv = [], idx = [];
  let v = 0;
  pts.forEach((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    let tx = b[0] - a[0], tz = b[2] - a[2];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    if (k > 0) v += Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1], p[2] - pts[k - 1][2]) * vScale;
    const w = widths[k];
    pos.push(p[0] - tz * w, p[1], p[2] + tx * w, p[0] + tz * w, p[1], p[2] - tx * w);
    uv.push(0, v, 1, v);
    if (k > 0) { const o = (k - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
function water(ctx) {
  const { rand } = ctx;
  const W = JWATER;
  const tex = flowTexture(), fallTex = flowTexture();
  const streamM = new THREE.MeshStandardMaterial({ color: P.water, map: tex, flatShading: true, roughness: 0.2, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const fallM = new THREE.MeshStandardMaterial({ color: '#bff1f4', map: fallTex, flatShading: true, roughness: 0.2, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, emissive: '#3a7f88', emissiveIntensity: 0.25 });
  // the stream: along the ground in its channel, on top of the road where it splashes across it
  const curve = new THREE.CatmullRomCurve3(W.stream.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const n = Math.round(curve.getLength() / 0.12);
  const pts = [], wid = [];
  curve.getSpacedPoints(n).forEach((q, k) => {
    const nr = nearestRoad(q.x, q.z);
    const onRoad = nr.road === summit && nr.d < 1.45;
    // (just over the ground: the highest of it round about, since the ground's mesh is coarser than this)
    let y = heightAt(q.x, q.z);
    if (!onRoad) for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) y = Math.max(y, heightAt(q.x + a, q.z + b) - 0.04);
    y += onRoad ? 0.09 : 0.06;
    pts.push([q.x, y, q.z]);
    wid.push(W.w * (onRoad ? 1.25 : 1) * (0.9 + 0.12 * Math.sin(k * 0.7)) * Math.min(1, 0.6 + k * 0.08));
  });
  const stream = ribbon(pts, wid, streamM, 0.8);
  stream.name = 'jungle-stream';
  ctx.group.add(stream);
  // where it reaches the gorge it spills over the edge, down to the stream at the bottom
  const lip = pts[pts.length - 1];
  const dx = 10.1 - lip[0], dz = -49.7 - lip[2];
  const cas = [], cw = [];
  for (let k = 0; k <= 10; k++) {
    const f = k / 10, x = lip[0] + dx * f, z = lip[2] + dz * f;
    cas.push([x, Math.max(heightAt(x, z) + 0.07, RAVINE.water + 0.02), z]);
    cw.push(W.w * (1 + f * 0.4));
  }
  const cascade = ribbon(cas, cw, fallM, 0.8);
  cascade.name = 'jungle-cascade';
  ctx.group.add(cascade);
  // the pool under the waterfall and the lily pond: still water in round hollows
  const still = new THREE.MeshStandardMaterial({ color: P.water, flatShading: true, roughness: 0.15, transparent: true, opacity: 0.88, depthWrite: false });
  const pools = [];
  for (const q of [W.pool, W.pond]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(q.r + 0.12, 12), still);
    disc.rotation.x = -Math.PI / 2;
    const y = heightAt(q.x + q.r + 0.35, q.z) - 0.06;
    disc.position.set(q.x, y, q.z);
    disc.name = 'jungle-pool';
    ctx.group.add(disc);
    pools.push({ disc, y });
    ctx.taken.push([q.x, q.z, q.r + 0.25]);
    // stones round the edge
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + rand() * 0.3, d = q.r + 0.18;
      const x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
      if (streamDist(x, z) < W.w + 0.08) continue;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + rand() * 0.08, 0), k % 3 ? mossM : ruinM[1]);
      s.scale.y = 0.6;
      s.position.set(x, heightAt(x, z) + 0.02, z);
      ctx.group.add(shadowy(s));
    }
  }
  // lily pads and a pink lotus on the pond
  {
    const q = W.pond, y = pools[1].y + 0.015;
    const pad = mat('#5cc05a'), lotus = mat('#ff9cc8'), lotusMid = mat('#ffe27a');
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + 0.4, d = 0.15 + (k % 3) * 0.13;
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.13 + (k % 2) * 0.04, 0.13 + (k % 2) * 0.04, 0.02, 9, 1, false, 0.4, Math.PI * 1.8), pad);
      lp.position.set(q.x + Math.cos(a) * d, y, q.z + Math.sin(a) * d);
      lp.rotation.y = a * 2;
      ctx.group.add(lp);
    }
    const fl = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const pt = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lotus);
      pt.scale.set(0.7, 1.4, 0.5);
      const a = (k / 6) * Math.PI * 2;
      pt.position.set(Math.cos(a) * 0.05, 0.05, Math.sin(a) * 0.05);
      pt.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      fl.add(pt);
    }
    const mid = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), lotusMid);
    mid.position.y = 0.06;
    fl.add(mid);
    fl.position.set(q.x + 0.1, y, q.z - 0.12);
    ctx.group.add(fl);
  }
  // the cliff in the corner: a heap of big mossy boulders, the water pouring off a notch near the top
  const C = W.cliff, cliff = new THREE.Group();
  const rockM = [mat('#8f9a7a'), mat('#7c8a6c'), mat(P.mossRock)];
  const lumps = [[0.05, 0.75, 0.15, 0.95, 1.5], [-0.55, 0.55, 0.3, 0.7, 1.4], [0.45, 0.5, -0.55, 0.62, 1.3], [-0.15, 1.75, 0.05, 0.62, 1.1], [0.35, 2.15, 0.2, 0.45, 1.0], [-0.6, 1.4, -0.2, 0.42, 1.2]];
  for (const [x, y, z, r, sy] of lumps) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockM[Math.floor(rand() * 3)]);
    b.scale.set(1, sy, 0.85);
    b.position.set(x, y, z);
    b.rotation.y = rand() * 3;
    cliff.add(b);
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.75, 0), mossM);
    m.scale.set(1.1, 0.3, 0.95);
    m.position.set(x, y + r * sy * 0.82, z);
    cliff.add(m);
  }
  const top = new THREE.Group();
  for (let k = 0; k < 7; k++) {
    const l = new THREE.Mesh(frond(0.6, 0.13, 0.3, 4), leafM[k % 3]);
    l.rotation.set(-0.55, (k / 7) * Math.PI * 2, 0, 'YXZ');
    top.add(l);
  }
  top.position.set(0.3, 2.55, 0.15);
  cliff.add(top);
  const cy = heightAt(C.x, C.z) - 0.25;
  cliff.position.set(C.x, cy, C.z);
  ctx.group.add(shadowy(cliff));
  ctx.taken.push([C.x, C.z, 1.1]);
  // the falling water: a sheet curving out over the lip and down into the pool
  {
    const lipX = C.x - 0.42, lipZ = C.z - 0.5, lipY = cy + 2.05;
    const px = W.pool.x - lipX, pz = W.pool.z - lipZ, poolY = pools[0].y;
    const fp = [], fw = [];
    for (let k = 0; k <= 14; k++) {
      const f = k / 14, out = Math.sin(Math.min(1, f * 1.6) * Math.PI / 2);
      fp.push([lipX + px * 0.75 * out, lipY + (poolY + 0.02 - lipY) * f * f * 0.65 + (poolY + 0.02 - lipY) * f * 0.35, lipZ + pz * 0.75 * out]);
      fw.push(0.2 + f * 0.12);
    }
    const fall = ribbon(fp, fw, fallM, 0.9);
    fall.name = 'jungle-waterfall';
    ctx.group.add(fall);
    // foam where it lands, bobbing
    const foamM = mat('#ffffff', { roughness: 0.6 });
    const foam = new THREE.Group();
    for (let k = 0; k < 7; k++) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + (k % 3) * 0.03, 0), foamM);
      const a = (k / 7) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.16, (k % 2) * 0.03, Math.sin(a) * 0.16);
      foam.add(f);
    }
    mergeGroup(foam, 'foam');
    const end = fp[fp.length - 1];
    foam.position.set(end[0], poolY + 0.02, end[2]);
    ctx.group.add(foam);
    const foam2 = foam.clone();
    foam2.position.set(cas[cas.length - 1][0], RAVINE.water + 0.03, cas[cas.length - 1][2]);
    foam2.scale.setScalar(0.8);
    ctx.group.add(foam2);
    ctx.ticks.push((t) => {
      tex.offset.y = -t * 0.55;
      fallTex.offset.y = -t * 1.6;
      foam.scale.set(1 + 0.18 * Math.sin(t * 5), 0.8 + 0.35 * Math.sin(t * 7.3), 1 + 0.18 * Math.cos(t * 4.4));
      foam2.scale.set(0.8 + 0.15 * Math.sin(t * 5.5 + 1), 0.65 + 0.3 * Math.sin(t * 6.8), 0.8 + 0.15 * Math.cos(t * 4.1));
    });
  }
  // (for the splashes: is a point in the water?)
  return { wetAt: (x, z) => x > 6 && x < 11.5 && z > -48.5 && z < -37.4 && streamDist(x, z) < W.w + 0.1 };
}

// --- A green tunnel: trees leaning in over the road from both sides, hung with vines ---------------
function archTree(rand, lean, h) {
  // a trunk that curves up and in over the road (x: towards the road), and a broad crown
  const g = new THREE.Group();
  const seg = 6;
  let x = 0, y = 0;
  for (let k = 0; k < seg; k++) {
    const t = (k + 0.5) / seg, sh = h / seg;
    const a = lean * t * t * 1.6;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11 - 0.04 * t, 0.15 - 0.04 * t, sh * 1.08, 6), k % 2 ? trunkDark : trunkM);
    c.position.set(x + Math.sin(a) * sh / 2, y + Math.cos(a) * sh / 2, 0);
    c.rotation.z = -a;
    g.add(c);
    x += Math.sin(a) * sh; y += Math.cos(a) * sh;
  }
  const crown = [[0, 0.1, 0, 0.8], [-0.55, -0.05, 0.35, 0.6], [0.45, -0.1, -0.4, 0.62], [0.1, 0.05, 0.6, 0.55]];
  crown.forEach(([cx, cy, cz, r], k) => {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leafM[(k + 1) % 3]);
    c.scale.set(1.3, 0.42, 1.15);
    c.position.set(x + cx, y + cy, cz);
    c.rotation.y = rand() * 3;
    g.add(c);
  });
  for (let k = 0; k < 8; k++) {
    const f = new THREE.Mesh(frond(0.85, 0.17, 0.45, 4), palmM[k % 3]);
    f.position.set(x, y + 0.05, 0);
    f.rotation.set(-0.15, (k / 8) * Math.PI * 2, 0, 'YXZ');
    g.add(f);
  }
  return { g, tip: [x, y] };
}
function greenTunnel(ctx, i0, len, gap = 1.25) {
  const { rand } = ctx;
  JRUN.low.push([i0 - 80, i0 + Math.round(len / 0.104) + 90]); // (the chase camera rides under it)
  // one arch tree at `along` metres from i0 on `side`: false if there's no room for it there
  const tree = (along, side) => {
    const s = road(i0, along, 0);
    let off = s.p.hw + 0.95 + rand() * 0.25;
    // (along the east side the road runs close to the tile's edge: tuck those trees in a little)
    const ex = s.p.nx * side;
    if (ex > 0.2 && s.x + ex * off > 11.75) off = Math.max(s.p.hw + 0.75, (11.75 - s.x) / ex);
    const x = s.x + s.p.nx * off * side, z = s.z + s.p.nz * off * side;
    if (x > 11.85 || !ctx.free(x, z, 0.3) || nearestRoad(x, z).d < 1.2 + 0.65 || streamDist(x, z) < 0.6 || ravineDist(x, z) < 2.6) return false;
    const h = 4.1 + rand() * 0.4; // (its crown high enough for the chase camera to pass under)
    const { g, tip } = archTree(rand, 0.5 + rand() * 0.15, h);
    // (it leans in over the road: its local x points at the road's middle)
    g.position.set(x, heightAt(x, z) - 0.06, z);
    g.rotation.y = Math.atan2(s.p.nz * side, -s.p.nx * side) + (rand() - 0.5) * 0.3;
    // vines hanging down off the crown, over the road's edge (high enough to drive under)
    for (let k = 0; k < 4; k++) vineStrand(g, tip[0] * (0.55 + k * 0.15), tip[1] - 0.1, (rand() - 0.5) * 0.9, 0.4 + rand() * 0.4, rand);
    // (not where the chase camera would go through its crown: it rides under the crowns, so
    // only the crown and its fronds count)
    if (inSight(g.children.slice(6, 18), -0.1)) return false;
    ctx.group.add(shadowy(g));
    ctx.taken.push([x, z, 0.45]);
    breakable(ctx, g, 'palm');
    return true;
  };
  // trees from both sides where there's room; where the road's other bends crowd one side, the
  // free side gets two
  for (let u = 0; u <= len; u += gap) {
    for (const side of [1, -1]) {
      const at = u + (side > 0 ? 0 : gap / 2);
      if (!tree(at, side)) tree(at + gap / 4, -side);
    }
  }
}

// --- The chase camera's view ---------------------------------------------------------------------------
// The chase camera trails 7 m behind the car and 2.9 m up. All along the jungle road, tall plants
// and crowns in its line of sight to the car are left out (heading lags a little in the bends, so
// a few headings are tried). `objs` are the parts that would get in the way; `pad` is the margin.
let sight = null;
const sightBox = new THREE.Box3(), partBox = new THREE.Box3();
export function inSight(objs, pad = 0.25) {
  if (!sight) {
    sight = [];
    for (let i = SNOW_ROAD.iT + 40; i < SNOW_ROAD.iL; i += 2) {
      const p = summit[i];
      for (const lag of [0, 10, 20]) {
        const q = summit[Math.max(0, i - lag)];
        sight.push([p.x, p.y + 0.45, p.z, p.x - q.tx * 7, p.y + 2.9, p.z - q.tz * 7]);
      }
    }
  }
  sightBox.makeEmpty();
  for (const o of [].concat(objs)) {
    o.updateWorldMatrix(true, true);
    sightBox.union(partBox.setFromObject(o));
  }
  const b = sightBox;
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  const r = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 0.35;
  for (const [px, py, pz, qx, qy, qz] of sight) {
    if (Math.abs(cx - px) > 8 + r || Math.abs(cz - pz) > 8 + r) continue;
    const dx = qx - px, dz = qz - pz;
    const u = Math.max(0, Math.min(1, ((cx - px) * dx + (cz - pz) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(px + dx * u - cx, pz + dz * u - cz) > r) continue;
    const y = py + (qy - py) * u;
    if (y < b.max.y + pad && y > b.min.y - pad) return true;
  }
  return false;
}

// --- Flowers: bright clumps along the road ------------------------------------------------------------
const flowerCols = ['#ff5a8a', '#ff8a3d', '#ffd23d', '#e15bff', '#ff4d5e', '#ffffff'];
const flowerM = flowerCols.map((c) => mat(c, { roughness: 0.6 }));
const flowerMid = mat('#ffe27a');
export function flowerClump(rand, s = 1) {
  const g = new THREE.Group();
  const m = flowerM[Math.floor(rand() * flowerM.length)];
  const n = 3 + Math.floor(rand() * 4);
  for (let k = 0; k < n; k++) {
    const a = rand() * Math.PI * 2, d = rand() * 0.22 * s, h = (0.22 + rand() * 0.28) * s;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, h, 3), vineM);
    stem.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d);
    g.add(stem);
    const head = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const pt = new THREE.Mesh(new THREE.OctahedronGeometry(0.045 * s, 0), m);
      const b = (j / 5) * Math.PI * 2;
      pt.position.set(Math.cos(b) * 0.045 * s, 0, Math.sin(b) * 0.045 * s);
      pt.scale.set(1.2, 0.4, 1.2);
      head.add(pt);
    }
    const mid = new THREE.Mesh(new THREE.IcosahedronGeometry(0.025 * s, 0), flowerMid);
    head.add(mid);
    head.position.set(Math.cos(a) * d, h, Math.sin(a) * d);
    head.rotation.set((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
    g.add(head);
  }
  // a few leaves at its foot
  for (let k = 0; k < 3; k++) {
    const l = new THREE.Mesh(frond(0.25 * s, 0.06 * s, 0.08, 3), leafM[k % 3]);
    l.rotation.set(-0.8, k * 2.1 + rand(), 0, 'YXZ');
    g.add(l);
  }
  return shadowy(g);
}
// a heliconia: big paddle leaves and a spike of bright red and yellow bracts
export function heliconia(rand, s = 1) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const l = new THREE.Mesh(frond(0.7 * s, 0.14 * s, 0.25 * s, 4), leafM[k % 3]);
    l.rotation.set(-1.0 + rand() * 0.3, k * 1.6 + rand(), 0, 'YXZ');
    l.position.y = 0.05;
    g.add(l);
  }
  const red = mat('#ff4a3a'), yel = mat('#ffd23d');
  for (let k = 0; k < 6; k++) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, 0.16 * s, 4), k % 2 ? red : yel);
    b.position.set((k % 2 ? 0.05 : -0.05) * s, (0.35 + k * 0.09) * s, 0);
    b.rotation.z = (k % 2 ? -1 : 1) * 1.1;
    g.add(b);
  }
  return shadowy(g);
}

// --- Animals ---------------------------------------------------------------------------------------
const parrotSets = [['#ff3b3b', '#ffd23d', '#3b8bff'], ['#3bb8ff', '#ffd23d', '#2f6bd8'], ['#7ed957', '#ff5a3b', '#ffd23d'], ['#ffd23d', '#3bb8ff', '#ff6a3b']];
function parrot(cols) {
  const [body, wing, tail] = cols.map((c) => mat(c, { roughness: 0.6 }));
  const g = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), body);
  torso.scale.set(0.85, 1.35, 0.8);
  torso.position.y = 0.12;
  const head = new THREE.Group();
  const hd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), body);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), mat('#3a3030'));
  beak.rotation.x = Math.PI / 2 + 0.5;
  beak.position.set(0, -0.02, 0.07);
  const eye = mat('#ffffff'), pup = mat('#1a1a1a');
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022, 0), eye);
    e.position.set(s * 0.05, 0.02, 0.035);
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.012, 0), pup);
    p.position.set(s * 0.06, 0.02, 0.045);
    head.add(e, p);
  }
  head.add(hd, beak);
  head.position.set(0, 0.27, 0.02);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const wm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.17, 0.11), wing);
    wm.position.set(0, -0.07, -0.01);
    w.add(wm);
    w.position.set(s * 0.075, 0.2, 0);
    w.userData.s = s;
    wings.push(w);
    g.add(w);
  }
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.025), tail);
  tl.position.set(0, -0.04, -0.07);
  tl.rotation.x = -0.35;
  const bodyG = new THREE.Group();
  bodyG.add(torso, tl);
  g.add(bodyG, head);
  shadowy(g);
  mergeGroup(bodyG, 'parrot');
  mergeGroup(head, 'parrot-head');
  return { g, head, wings };
}
function monkey() {
  const fur = mat('#8a5a3a', { roughness: 0.8 }), face = mat('#f0c9a0', { roughness: 0.7 }), dark = mat('#2a1d16');
  const g = new THREE.Group(); // (hangs from its hands at the origin)
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), fur);
  body.scale.set(0.85, 1.15, 0.75);
  body.position.y = -0.42;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), fur);
  head.position.set(0, -0.2, 0.02);
  const mask = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), face);
  mask.scale.set(1.1, 0.85, 0.6);
  mask.position.set(0, -0.22, 0.075);
  g.add(body, head, mask);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), face);
    ear.position.set(s * 0.11, -0.18, 0);
    const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), dark);
    e.position.set(s * 0.035, -0.2, 0.115);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.34, 4), fur);
    arm.position.set(s * 0.05, -0.08, 0);
    arm.rotation.z = s * 0.25;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.22, 4), fur);
    leg.position.set(s * 0.08, -0.6, 0.03);
    leg.rotation.set(-0.5, 0, s * 0.3);
    g.add(ear, e, arm, leg);
  }
  const smile = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.01), dark);
  smile.position.set(0, -0.26, 0.12);
  g.add(smile);
  // a curly tail
  for (let k = 0; k < 6; k++) {
    const a = k * 0.7;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.1, 4), fur);
    t.position.set(0, -0.5 - Math.sin(a) * 0.1 + k * 0.02, -0.12 - Math.cos(a) * 0.08 - k * 0.02);
    t.rotation.x = a;
    g.add(t);
  }
  return shadowy(g);
}
function butterfly(rand) {
  const c = ['#ff7ad9', '#ffd23d', '#5ad1ff', '#ff8a3d', '#b98cff', '#ffffff'][Math.floor(rand() * 6)];
  const wm = new THREE.MeshStandardMaterial({ color: c, flatShading: true, side: THREE.DoubleSide, roughness: 0.6 });
  const g = new THREE.Group();
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.09, 0.07);
    shape.lineTo(0.11, -0.01);
    shape.lineTo(0.07, -0.08);
    shape.lineTo(0, -0.02);
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, wm);
    m.scale.x = s;
    w.add(m);
    wings.push(w);
    g.add(w);
  }
  return { g, wings };
}

// --- Fireflies at dusk, and warm light falling through the leaves in the day --------------------------
function fireflies(ctx, spots) {
  const { rand } = ctx;
  const N = spots.length;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const c = cv.getContext('2d');
  const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.35, 'rgba(255,240,120,0.8)'); gr.addColorStop(1, 'rgba(255,220,80,0)');
  c.fillStyle = gr;
  c.fillRect(0, 0, 32, 32);
  const m = new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const pts = new THREE.Points(geo, m);
  pts.name = 'fireflies';
  pts.frustumCulled = false;
  pts.visible = false;
  const seeds = spots.map(([x, z]) => ({ x, z, y: heightAt(x, z) + 0.35 + rand() * 1.2, a: rand() * 6.28, b: rand() * 6.28, s: 0.4 + rand() * 0.5 }));
  ctx.group.add(pts);
  let dusk = 0;
  ctx.ticks.push((t) => {
    if (!pts.visible) return;
    seeds.forEach((q, k) => {
      pos[k * 3] = q.x + Math.sin(t * q.s * 0.7 + q.a) * 0.6;
      pos[k * 3 + 1] = q.y + Math.sin(t * q.s * 1.3 + q.b) * 0.25;
      pos[k * 3 + 2] = q.z + Math.cos(t * q.s * 0.6 + q.b) * 0.6;
      const on = Math.max(0, Math.sin(t * (1.2 + q.s) + q.a * 3)) ** 2;
      col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = 0.15 + 0.85 * on;
    });
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  });
  return (t) => { dusk = t; m.opacity = Math.max(0, (dusk - 0.3) / 0.7); pts.visible = m.opacity > 0.01; };
}
function sunShafts(ctx, spots) {
  const cv = document.createElement('canvas');
  cv.width = 32; cv.height = 128;
  const c = cv.getContext('2d');
  const gx = c.createLinearGradient(0, 0, 32, 0);
  gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gx;
  c.fillRect(0, 0, 32, 128);
  c.globalCompositeOperation = 'destination-in';
  const gy = c.createLinearGradient(0, 0, 0, 128);
  gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.25, 'rgba(0,0,0,0.8)'); gy.addColorStop(0.8, 'rgba(0,0,0,0.5)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gy;
  c.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(cv);
  const m = new THREE.MeshBasicMaterial({ color: '#ffe0a0', map: tex, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const sun = new THREE.Vector3(26, 36, 17).normalize(); // (the day's sun: shafts slant down away from it)
  const shafts = [];
  for (const [x, z, w] of spots) {
    const a = new THREE.PlaneGeometry(w, 4.2), b = new THREE.PlaneGeometry(w, 4.2).rotateY(Math.PI / 2);
    const g = new THREE.Mesh(mergeGeometries([a, b]), m);
    const y = heightAt(x, z);
    // the shaft's middle, up along the sun's direction from the ground spot
    g.position.set(x + sun.x * 2.0, y + sun.y * 2.0, z + sun.z * 2.0);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sun);
    g.name = 'sun-shaft';
    g.renderOrder = 3;
    ctx.group.add(g);
    shafts.push(g);
  }
  ctx.ticks.push((t) => shafts.forEach((g, k) => (g.scale.x = g.scale.z = 0.85 + 0.15 * Math.sin(t * 0.7 + k * 1.7))));
  return (t) => { m.opacity = 0.11 * Math.max(0, 1 - t * 1.6); shafts.forEach((g) => (g.visible = m.opacity > 0.005)); };
}

// --- Fire poles: bamboo torches along the road, so the jungle glows at dusk ----------------------------
// Placed last (after every plant), so nothing else in the jungle moves. The flames share one
// material, so they bake into the static batch and flicker together; each pole's light joins the
// lamp pool (it lights up at dusk with the street lamps).
const bambooM = mat('#c9a24a'), bambooDark = mat('#8a6a2c'), bowlM = mat('#5a4636'), stoneM = mat('#8d8b7e');
const fireOuter = new THREE.MeshStandardMaterial({ color: '#ff7a2e', emissive: '#ff7a2e', emissiveIntensity: 2.2, flatShading: true, roughness: 0.5 });
const fireInner = new THREE.MeshStandardMaterial({ color: '#ffd45a', emissive: '#ffd45a', emissiveIntensity: 2.6, flatShading: true, roughness: 0.5 });
function firePole(rand) {
  const g = new THREE.Group();
  const h = 1.45 + rand() * 0.2, seg = 3;
  for (let k = 0; k < seg; k++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, h / seg - 0.03, 6), bambooM);
    c.position.y = (k + 0.5) * (h / seg);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 6), bambooDark);
    ring.position.y = (k + 1) * (h / seg) - 0.015;
    g.add(c, ring);
  }
  // a woven bowl on top, with the fire in it
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.08, 0.2, 7), bowlM);
  bowl.position.y = h + 0.08;
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 6), fireOuter);
  outer.position.y = h + 0.38;
  outer.rotation.y = rand() * 3;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), fireInner);
  inner.position.y = h + 0.32;
  g.add(bowl, outer, inner);
  // a few stones round its foot
  for (let k = 0; k < 3; k++) {
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07 + rand() * 0.04, 0), stoneM);
    const a = (k / 3) * Math.PI * 2 + rand();
    st.position.set(Math.cos(a) * 0.13, 0.03, Math.sin(a) * 0.13);
    g.add(st);
  }
  return { g, top: h + 0.4 };
}
export function firePoles(ctx) {
  const { rand } = ctx;
  let side = 1, last = -1e9, n = 0;
  for (let i = SNOW_ROAD.iT + 40; i < SNOW_ROAD.iL - 4; i += 2) {
    const p = summit[i];
    if (i - last < 28 || p.deck || Math.abs(i - JRUN.temple) < 22 || jungleness(p.x, p.z) < 0.35) continue;
    // just outside the rail, on this side; a little along or further out if a plant's in the way
    let spot = null;
    for (const [along, out] of [[0, 0.7], [0, 0.95], [0.25, 0.7], [-0.25, 0.7], [0.5, 0.85]]) {
      const q = summit[Math.min(summit.length - 1, i + Math.round(along / 0.104))];
      const x = q.x + q.nx * side * (q.hw + out), z = q.z + q.nz * side * (q.hw + out);
      if (x > 11.85 || nearestRoad(x, z).d < 1.2 + 0.55 || streamDist(x, z) < 0.5 || ravineDist(x, z) < 2.5 || !ctx.free(x, z, 0.12)) continue;
      spot = [x, z];
      break;
    }
    if (!spot) { side = -side; continue; }
    const [x, z] = spot;
    const { g, top } = firePole(rand);
    g.position.set(x, heightAt(x, z) - 0.04, z);
    ctx.group.add(shadowy(g));
    ctx.taken.push([x, z, 0.2]);
    const light = new THREE.PointLight('#ffa04a', 0, 7, 1.5);
    light.position.set(x, heightAt(x, z) + top + 0.2, z);
    ctx.group.add(light);
    ctx.lights.push(light);
    last = i;
    side = -side;
    n++;
  }
  // the flames flicker
  ctx.ticks.push((t) => {
    fireOuter.emissiveIntensity = 2.0 + 0.35 * Math.sin(t * 11) + 0.2 * Math.sin(t * 17.3 + 1);
    fireInner.emissiveIntensity = 2.5 + 0.4 * Math.sin(t * 13.7 + 2);
  });
  return n;
}

// --- All of it -------------------------------------------------------------------------------------------
export function buildJungleRun(ctx) {
  const { rand } = ctx;
  const T = temple(ctx);
  JRUN.low.push([JRUN.temple - 110, JRUN.temple + 120]); // (and under the temple's arches)
  const W = water(ctx);
  // fallen pillars round the temple and along the road
  fallenPillar(ctx, 6.75, -45.6, 0.9, 3);
  fallenPillar(ctx, -0.9, -41.2, 1.7, 2);
  fallenPillar(ctx, 9.5, -46.4, 2.6, 2);
  // green tunnels: down the east side after the meeting point, and on the last run south, after
  // the temple and the ford
  const iJ = summit.findIndex((p) => p.joined);
  greenTunnel(ctx, iJ + 26, 4.0);
  const iDip = summit.reduce((b, p, i) => (i > iJ + 100 && Math.hypot(p.x - 4.6, p.z + 45.6) < Math.hypot(summit[b].x - 4.6, summit[b].z + 45.6) ? i : b), iJ + 100);
  const iSouth = summit.reduce((b, p, i) => (i > JRUN.temple && Math.hypot(p.x - 9.2, p.z + 41.0) < Math.hypot(summit[b].x - 9.2, summit[b].z + 41.0) ? i : b), JRUN.temple);
  greenTunnel(ctx, iSouth, 2.6);
  // flowers and heliconias along the road's edges
  for (let i = iJ + 6; i < SNOW_ROAD.iL - 10; i += 4) {
    const p = summit[i];
    if (p.deck) continue;
    for (const side of [-1, 1]) {
      if (rand() < 0.45) continue;
      const off = p.hw + 0.55 + rand() * 0.7;
      const x = p.x + p.nx * off * side, z = p.z + p.nz * off * side;
      if (nearestRoad(x, z).d < 1.2 + 0.42 || !ctx.free(x, z, 0.18) || streamDist(x, z) < 0.5 || x > 11.85 || z > -36.4) continue;
      const o = rand() < 0.7 ? flowerClump(rand, 0.9 + rand() * 0.5) : heliconia(rand, 0.8 + rand() * 0.5);
      o.position.set(x, heightAt(x, z) - 0.03, z);
      o.rotation.y = rand() * 6.28;
      ctx.group.add(o);
      ctx.taken.push([x, z, 0.18]);
      breakable(ctx, o, 'bush');
    }
  }
  // parrots: on the temple's arches, the cliff, a branch over the road, and one flying round
  const birds = [];
  const perch = (x, y, z, yaw, cols) => {
    const b = parrot(cols);
    b.g.position.set(x, y, z);
    b.g.rotation.y = yaw;
    ctx.group.add(b.g);
    birds.push({ ...b, ph: rand() * 10, yaw });
    return b;
  };
  {
    const c = T.center, p = c.p;
    const atArch = (u, v) => road(JRUN.temple, u, v);
    const a1 = atArch(-1.75, p.hw + 0.38), a2 = atArch(1.75, -(p.hw + 0.38)), a3 = atArch(0, -0.9);
    perch(a1.x, c.y + 3.3 + 0.67, a1.z, c.yaw + 2.2, parrotSets[0]);
    perch(a2.x, c.y + 3.3 + 0.67, a2.z, c.yaw - 0.8, parrotSets[1]);
    perch(a3.x, c.y + 3.6 + 0.67 + 0.72, a3.z, c.yaw + 1.2, parrotSets[3]);
    const C = JWATER.cliff;
    perch(C.x + 0.3, heightAt(C.x, C.z) - 0.25 + 2.62, C.z + 0.25, -2.4, parrotSets[2]);
  }
  const flyer = parrot(parrotSets[0]);
  ctx.group.add(flyer.g);
  // the monkey swinging on a vine off a branch beside the road, past the bridge
  const swing = new THREE.Group();
  {
    const s = road(iDip + 30, 0, 0), side = -1;
    const off = s.p.hw + 0.5;
    const bx = s.x + s.p.nx * off * side, bz = s.z + s.p.nz * off * side, by = heightAt(bx, bz) + 2.55;
    // the branch it hangs from, off a tall tree a little further out
    const tx = s.x + s.p.nx * (off + 1.3) * side, tz = s.z + s.p.nz * (off + 1.3) * side, ty = heightAt(tx, tz);
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, by - ty + 0.4, 6), trunkDark);
    trunk.position.set(tx, (by + ty + 0.4) / 2, tz);
    const len = Math.hypot(bx - tx, bz - tz) + 0.3;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, len, 5), trunkDark);
    branch.position.set((bx + tx) / 2, by + 0.05, (bz + tz) / 2);
    branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(bx - tx, 0, bz - tz).normalize());
    tree.add(trunk, branch);
    for (let k = 0; k < 3; k++) {
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75 - k * 0.12, 0), leafM[k % 3]);
      cr.scale.set(1.3, 0.5, 1.2);
      cr.position.set(tx + (k - 1) * 0.35, by + 0.45 + k * 0.12, tz + (k % 2 ? 0.3 : -0.25));
      tree.add(cr);
    }
    ctx.group.add(shadowy(tree));
    ctx.taken.push([tx, tz, 0.5]);
    breakable(ctx, tree, 'palm');
    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 3), vineM);
    vine.position.y = -0.42;
    const mk = monkey();
    mk.position.y = -0.82;
    mk.rotation.y = Math.PI / 2 * side; // (facing the road)
    const pivot = new THREE.Group();
    pivot.add(vine, mk);
    shadowy(pivot);
    mergeGroup(pivot, 'monkey');
    swing.add(pivot);
    swing.position.set(bx, by, bz);
    swing.rotation.y = Math.atan2(s.p.tx, s.p.tz); // (local z along the road: it swings along it)
    swing.userData.pivot = pivot;
    ctx.group.add(swing);
  }
  // butterflies round the flowers, near the road
  const flies = [];
  for (let k = 0; k < 11; k++) {
    const i = iJ + 20 + Math.floor(rand() * (SNOW_ROAD.iL - iJ - 40)), p = summit[i];
    if (p.deck) continue;
    const side = rand() < 0.5 ? -1 : 1, off = p.hw + 0.6 + rand() * 0.9;
    const x = p.x + p.nx * off * side, z = p.z + p.nz * off * side;
    const b = butterfly(rand);
    b.g.name = 'butterfly';
    ctx.group.add(b.g);
    flies.push({ ...b, x, z, y: heightAt(x, z) + 0.45 + rand() * 0.5, a: rand() * 6.28, s: 0.6 + rand() * 0.6 });
  }
  ctx.ticks.push((t) => {
    birds.forEach((b) => {
      const f = (t + b.ph) % 7;
      b.head.rotation.y = Math.sin(t * 0.9 + b.ph) * 0.6;
      b.head.rotation.x = Math.max(0, Math.sin(t * 3 + b.ph)) * 0.25 * (f < 3 ? 1 : 0);
      const flap = f > 5.6 ? Math.sin((f - 5.6) * 22) * 0.9 : 0;
      b.wings.forEach((w) => (w.rotation.z = w.userData.s * (0.1 + Math.abs(flap))));
    });
    // the flying parrot: a loop round the temple and out over the jungle, bobbing as it flaps
    {
      const c = T.top, a = t * 0.45;
      const x = c.x + Math.cos(a) * 3.4, z = c.z - 2.4 + Math.sin(a) * 2.6, y = c.y + 0.6 + Math.sin(t * 2.2) * 0.25;
      flyer.g.position.set(x, y, z);
      flyer.g.rotation.set(0.9, Math.atan2(-Math.sin(a) * 3.4, Math.cos(a) * 2.6), Math.sin(t * 1.1) * 0.2, 'YXZ');
      const fl = Math.sin(t * 16) * 1.0;
      flyer.wings.forEach((w) => (w.rotation.z = w.userData.s * (0.9 + fl)));
    }
    // the monkey swings back and forth along the road
    swing.userData.pivot.rotation.x = Math.sin(t * 1.7) * 0.6;
    flies.forEach((f) => {
      const tt = t * f.s + f.a;
      f.g.position.set(f.x + Math.sin(tt * 0.8) * 0.55, f.y + Math.sin(tt * 2.3) * 0.18, f.z + Math.sin(tt * 0.55 + 1) * 0.55);
      f.g.rotation.y = tt * 0.8;
      const w = Math.sin(t * 24 + f.a) * 1.1;
      f.wings[0].rotation.z = -w; f.wings[1].rotation.z = w;
    });
  });
  // fireflies over the jungle near the road, and shafts of sunlight through gaps in the canopy
  const spots = [];
  for (let k = 0; k < 400 && spots.length < 70; k++) {
    const x = -2 + rand() * 13.6, z = -62 + rand() * 25.4;
    if (jungleness(x, z) < 0.6 || heightAt(x, z) > 3) continue;
    spots.push([x, z]);
  }
  const ffTime = fireflies(ctx, spots);
  const shaftTime = sunShafts(ctx, [[8.9, -56.4, 0.6], [5.8, -46.0, 0.7], [4.2, -40.6, 0.55], [7.1, -43.9, 0.5], [9.6, -42.9, 0.5], [2.6, -44.6, 0.6]]);
  return { wetAt: W.wetAt, setTime: (t) => { ffTime(t); shaftTime(t); } };
}
