import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SKY, SKY_ISLES, SKY_SPIRE, SKY_SUMMIT, SPIRE_TOP, SGEY, spirePoint, cloudTop, nearestSkyRoad, ROAD_W } from './terrain.js';
import { mat } from './props.js';

// The Sky Fair, floating (sky.js dresses the rest): a rocky cone hangs under every island, with roots
// dangling off it, crystals growing out of it and little waterfalls pouring off the rim into the cloud;
// the spire with its spiral road and the summit island; the geyser's cloud pad; small islands drifting
// and bobbing on their own, with their shadows sliding over the cloud; crystals and paper lanterns
// floating in the air (they glow at dusk: painted glows, no lights); two sky whales swimming slowly
// through the cloud sea and a flock of paper-kite birds. Everything stays inside the column.

const SOIL = '#a8774f', GRASS = '#9fdc78', ROOT = '#8a6a45', VINE = '#6fbf73';
const ROCK = ['#ead9c4', '#e3cfb6', '#d9bfa2', '#cdae92', '#c9a3a8', '#b9a3c9'].map((h) => new THREE.Color(h));
const CRYSTAL = ['#ffb3e0', '#9ff0e0', '#c9b3ff', '#a8d8ff'];
const crystalM = CRYSTAL.map((c) => mat(c, { roughness: 0.25, metalness: 0.1, emissive: c, emissiveIntensity: 0.3 }));
const crystalTintM = mat('#ffffff', { roughness: 0.25, metalness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.3 });
crystalTintM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\ntotalEmissiveRadiance *= vColor;\n#endif'); };
// (the whales keep a soft glow of their own, so at dusk they don't go dark out in the cloud)
const whaleM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, emissive: '#8c86c8', emissiveIntensity: 0.22 });
const rockM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
const grassM = mat(GRASS, { roughness: 0.95 });
const soilM = mat(SOIL, { roughness: 0.95 });
const rootM = mat(ROOT, { roughness: 0.9 });
const vineM = mat(VINE, { roughness: 0.9 });
const cloudPatchM = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, emissive: '#f3f1ff', emissiveIntensity: 0.2 });
const C = { road: '#8d87a8', line: '#fdfbff', dash: '#ffd36b', post: '#fffaf4', pink: '#f5a9c0', mint: '#9fe0c8', under: '#e9d6c4', plaza: '#f4e6cf', ring: '#e9b8c4', star: '#ffd36b' };
const M = {};
for (const [k, v] of Object.entries(C)) M[k] = mat(v, { roughness: 0.85 });
M.dash = mat(C.dash, { emissive: C.dash, emissiveIntensity: 0.2 });

// an island's outline: its ellipse, made ragged the same way as the ground's (terrain.js skyIsle)
const wob = (k, th) => 1 + 0.07 * Math.sin(th * 5 + k.x) + 0.04 * Math.sin(th * 9 + k.z);
function rimAt(k, th, f) {
  const r = f / wob(k, th), u = Math.cos(th) * r, v = Math.sin(th) * r, c = Math.cos(k.a), s = Math.sin(k.a);
  return [u * k.rx * c + v * k.rz * s, -u * k.rx * s + v * k.rz * c]; // (from the island's middle)
}
// a triangle, flat-coloured, into lists of positions and colours
function tri(pos, col, a, b, c, color) {
  pos.push(...a, ...b, ...c);
  for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
}
function colored(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// (a plain geometry without uv/normal differences, so it merges with the others)
const bare = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (!q.attributes.normal) q.computeVertexNormals(); return q; };

// Everything solid in a group in one vertex-coloured mesh, and the rest (crystals, water, lanterns)
// one mesh per material: few draws for a thing that moves as a whole. Its shadow is its own blob.
function flatten(g, ctx, solidM = rockM) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), solid = [], other = new Map(), drop = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material, q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const keepColor = m === rockM || m.vertexColors;
    for (const a of Object.keys(q.attributes)) if (a !== 'position' && !(a === 'color' && keepColor)) q.deleteAttribute(a);
    q.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    const plain = !(crystalM.includes(m) || m === waterM || m === ctx.lanternM || m.transparent || (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) * m.emissiveIntensity > 0.05));
    if (plain) {
      if (!q.attributes.color) { const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([m.color.r, m.color.g, m.color.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      solid.push(q);
    } else {
      // (the crystals all in the first crystal colour this island has: one draw)
      const key = crystalM.includes(m) ? [...other.keys()].find((k) => crystalM.includes(k)) || m : m;
      if (!other.has(key)) other.set(key, []);
      if (!key.vertexColors && q.attributes.color) q.deleteAttribute('color');
      other.get(key).push(q);
    }
    drop.push(o);
  });
  drop.forEach((o) => o.parent.remove(o));
  if (solid.length) { const geo = mergeGeometries(solid, false); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, solidM); o.receiveShadow = true; g.add(o); }
  for (const [m, list] of other) { const geo = mergeGeometries(list, false); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); if (m === waterM) o.renderOrder = 2; g.add(o); }
}

// --- under an island -----------------------------------------------------------------------------
// The rock: a lip of soil at the rim, then a cone of banded rock narrowing down to a point (depth D
// below the top), with a few smaller spikes hanging off it. In the island's own frame (its middle at
// 0, its top at y 0). Adds to the lists in out: rock (coloured), roots, vines, crystals (by colour).
function underside(k, D, rand, out, { cap = 'grass' } = {}) {
  const N = 44, rings = [[1.045, 0.05, 0.02], [1.035, -0.38, 0.03]];
  const J = 6;
  const shape = (t) => Math.pow(1 - t, 1.25);
  for (let j = 1; j <= J; j++) { const t = j / J; rings.push([1.035 * shape(t), -0.38 - D * Math.pow(t, 0.85), 0.14]); }
  const noise = rings.map(() => Array.from({ length: N }, () => rand()));
  const pt = (j, i) => {
    const [f, y, n] = rings[j], th = (i / N) * Math.PI * 2;
    const [x, z] = rimAt(k, th, f * (1 + (noise[j][i % N] - 0.5) * n));
    return [x, y + (j > 1 && j < rings.length - 1 ? (noise[j][(i + 7) % N] - 0.5) * 0.25 : 0), z];
  };
  const pos = [], col = [], soil = new THREE.Color(SOIL), c = new THREE.Color();
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = pt(j, i), b = pt(j, i + 1), cc = pt(j + 1, i), d = pt(j + 1, i + 1);
    if (j === 0) c.copy(soil).offsetHSL(0, 0, (rand() - 0.5) * 0.05);
    else c.copy(ROCK[Math.min(ROCK.length - 1, Math.floor(((-a[1] - 0.38) / Math.max(1, D)) * ROCK.length + rand() * 0.8))]).offsetHSL(0, 0, (rand() - 0.5) * 0.05);
    if (j === rings.length - 2) { tri(pos, col, a, d, b, c); tri(pos, col, a, cc, d, c); }
    else { tri(pos, col, a, cc, b, c); tri(pos, col, b, cc, d, c); }
  }
  // (the tip)
  const tip = [0, -0.38 - D - 0.5, 0], last = rings.length - 1;
  for (let i = 0; i < N; i++) tri(pos, col, pt(last, i), tip, pt(last, i + 1), ROCK[ROCK.length - 1]);
  // the top, closed over (on a ground island it's under the ground, and only shows in a crack at the rim)
  if (cap) {
    const capC = new THREE.Color(cap === 'grass' ? GRASS : cap);
    for (let i = 0; i < N; i++) tri(pos, col, [0, cap === 'grass' ? -0.12 : 0, 0], [...pt(0, i + 1)].map((v, q) => (q === 1 ? (cap === 'grass' ? -0.12 : 0) : v)), [...pt(0, i)].map((v, q) => (q === 1 ? (cap === 'grass' ? -0.12 : 0) : v)), capC);
  }
  out.rock.push(colored(pos, col));
  // where the cone's surface is at a fraction f of the way out (for hanging things off it)
  const under = (f) => { const t = Math.min(1, Math.max(0, 1 - Math.pow(Math.min(1, f / 1.035), 1 / 1.25))); return -0.38 - D * Math.pow(t, 0.85); };
  // smaller spikes hanging off the cone
  const spikes = Math.round(2 + Math.min(4, (k.rx + k.rz) * 0.3));
  for (let s = 0; s < spikes; s++) {
    const th = rand() * Math.PI * 2, f = 0.25 + rand() * 0.45, [x, z] = rimAt(k, th, f), y = under(f) + 0.15;
    const h = 0.6 + rand() * Math.min(1.6, D * 0.5), r = 0.25 + rand() * 0.35;
    const g = new THREE.ConeGeometry(r, h, 5);
    g.rotateX(Math.PI);
    g.translate(x, y - h / 2, z);
    const q = bare(g), cc = ROCK[3 + Math.floor(rand() * 3)], arr = [];
    for (let v = 0; v < q.attributes.position.count; v++) arr.push(cc.r, cc.g, cc.b);
    q.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    out.rock.push(q);
  }
  // roots dangling off the rim and the cone's shoulders (some of them green vines)
  const roots = Math.round(5 + (k.rx + k.rz) * 0.9);
  for (let s = 0; s < roots; s++) {
    const th = rand() * Math.PI * 2, f = 0.82 + rand() * 0.2, [x, z] = rimAt(k, th, f), y0 = f > 0.98 ? -0.3 : under(f) + 0.05;
    const L = 0.5 + rand() * 1.1, sw = (rand() - 0.5) * 0.5;
    const pts = [new THREE.Vector3(x, y0, z), new THREE.Vector3(x * 1.03 + sw * 0.3, y0 - L * 0.4, z * 1.03), new THREE.Vector3(x * 1.05 + sw, y0 - L * 0.75, z * 1.05 + sw * 0.4), new THREE.Vector3(x * 1.06 + sw * 0.8, y0 - L, z * 1.06 + sw)];
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 5, 0.025 + rand() * 0.025, 3, false);
    (rand() < 0.3 ? out.vines : out.roots).push(bare(g));
  }
  // crystals growing out of the cone, pointing down and out
  const n = Math.round(2 + Math.min(4, (k.rx + k.rz) * 0.25));
  for (let s = 0; s < n; s++) {
    const th = rand() * Math.PI * 2, f = 0.35 + rand() * 0.5, [x, z] = rimAt(k, th, f), y = under(f);
    const g = new THREE.OctahedronGeometry(0.18 + rand() * 0.16, 0);
    g.scale(1, 2.4, 1);
    const out1 = new THREE.Vector3(x, 0, z).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(out1.x * 0.8, -1, out1.z * 0.8).normalize());
    g.applyQuaternion(q);
    g.translate(x * 1.02, y - 0.25, z * 1.02);
    out.crystals[Math.floor(rand() * CRYSTAL.length)].push(bare(g));
  }
}

// a waterfall off a rim: over the edge, straight down past the rock, fading out into the cloud
const waterM = new THREE.MeshStandardMaterial({ color: '#bfe9ff', emissive: '#9fdcff', emissiveIntensity: 0.25, transparent: true, opacity: 0.85, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false, vertexColors: true });
function waterfall(k, th, top, bot, width, out) {
  const [x0, z0] = rimAt(k, th, 0.93), [x1, z1] = rimAt(k, th, 1.1);
  const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, wx = -uz * width / 2, wz = ux * width / 2;
  const pos = [], col = [];
  const quad = (a, b, c, d, aa, ab) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); col.push(1, 1, 1, aa, 1, 1, 1, aa, 1, 1, 1, ab, 1, 1, 1, aa, 1, 1, 1, ab, 1, 1, 1, ab); };
  // (the stream across the top, then the fall)
  const ex = x1 + ux * 0.1, ez = z1 + uz * 0.1;
  quad([x0 - wx, top + 0.03, z0 - wz], [x0 + wx, top + 0.03, z0 + wz], [ex + wx, top - 0.02, ez + wz], [ex - wx, top - 0.02, ez - wz], 0.85, 0.85);
  const S = 8;
  for (let s = 0; s < S; s++) {
    const ya = top - 0.02 - ((top - bot) * s) / S, yb = top - 0.02 - ((top - bot) * (s + 1)) / S, sp = 1 + s * 0.08, sp2 = 1 + (s + 1) * 0.08;
    const fa = s < S * 0.45 ? 0.85 : 0.85 * (1 - (s - S * 0.45) / (S * 0.55)), fb = s + 1 < S * 0.45 ? 0.85 : 0.85 * Math.max(0, 1 - (s + 1 - S * 0.45) / (S * 0.55));
    // (each quad: a, b at the top, c, d at the bottom)
    pos.push(ex - wx * sp, ya, ez - wz * sp, ex + wx * sp, ya, ez + wz * sp, ex + wx * sp2, yb, ez + wz * sp2, ex - wx * sp, ya, ez - wz * sp, ex + wx * sp2, yb, ez + wz * sp2, ex - wx * sp2, yb, ez - wz * sp2);
    col.push(1, 1, 1, fa, 1, 1, 1, fa, 1, 1, 1, fb, 1, 1, 1, fa, 1, 1, 1, fb, 1, 1, 1, fb);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  out.water.push(g);
  return [ex, ez];
}

// a soft puff heap (cloud), merged
function puffs(rand, n, spread, size) {
  const gs = [];
  for (let k = 0; k < n; k++) {
    const r = size * (0.55 + rand() * 0.6), g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1, 0.62, 1);
    const a = rand() * 6.28, d = rand() * spread;
    g.translate(Math.cos(a) * d, rand() * 0.25 * size, Math.sin(a) * d);
    gs.push(bare(g));
  }
  return mergeGeometries(gs, false);
}
const cloudM = mat('#ffffff', { roughness: 1, emissive: '#f3f1ff', emissiveIntensity: 0.35 });

// all the pieces of one island's underside, in one set of meshes (moved to x, y, z)
function newOut() { return { rock: [], roots: [], vines: [], crystals: CRYSTAL.map(() => []), water: [] }; }
function meshesOf(out, into, { cast = true } = {}) {
  const add = (list, m, sh = cast) => { if (!list.length) return null; const o = new THREE.Mesh(mergeGeometries(list, false), m); o.castShadow = sh; o.receiveShadow = true; into.add(o); return o; };
  add(out.rock, rockM);
  add(out.roots, rootM, false);
  add(out.vines, vineM, false);
  out.crystals.forEach((l, i) => add(l, crystalM[i], false));
  if (out.water.length) { const w = new THREE.Mesh(mergeGeometries(out.water, false), waterM); w.renderOrder = 2; into.add(w); }
}
const shift = (out, x, y, z) => { for (const key of ['rock', 'roots', 'vines', 'water']) out[key].forEach((g) => g.translate(x, y, z)); out.crystals.forEach((l) => l.forEach((g) => g.translate(x, y, z))); };

// the cloud laid in the hole under a ground island (its ground's sides were taken out: terrain.js)
function cloudPatch(k) {
  const N = 48, F = [0, 0.4, 0.75, 1.0, 1.15, 1.3], pos = [], col = [];
  const white = new THREE.Color('#fbfaff'), lilac = new THREE.Color('#e9e4fa'), blush = new THREE.Color('#fbe6f0');
  const at = (j, i) => { const [x, z] = rimAt(k, (i / N) * Math.PI * 2, F[j]); const X = Math.min(SKY.x1 - 0.15, Math.max(SKY.x0 + 0.2, k.x + x)), Z = Math.min(SKY.z1 - 0.15, Math.max(SKY.z0 + 0.15, k.z + z)); return [X, cloudTop(X, Z) - 0.04, Z]; }; // (kept inside the board)
  const c = new THREE.Color();
  for (let j = 0; j < F.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = at(j, i), b = at(j, i + 1), cc = at(j + 1, i), d = at(j + 1, i + 1);
    const n = Math.sin(a[0] * 0.8 + a[2] * 0.5) + Math.sin(a[0] * 0.3 - a[2] * 0.9);
    c.copy(n < -0.7 ? lilac : n > 0.9 ? blush : white);
    tri(pos, col, a, cc, b, c); tri(pos, col, b, cc, d, c);
  }
  const m = new THREE.Mesh(colored(pos, col), cloudPatchM);
  m.receiveShadow = true;
  return m;
}

// --- the islands the road runs over --------------------------------------------------------------
function groundIsles(ctx) {
  const falls = { 0: [2.3, 4.4], 1: [3.6], 2: [0.3, 4.0], 3: [1.0], 4: [2.6, 5.4] }; // (where the waterfalls are, by angle)
  SKY_ISLES.forEach((k, n) => {
    const out = newOut(), D = Math.max(1.4, k.y - SKY.cloud - 1.2);
    underside(k, D, ctx.rand, out);
    shift(out, k.x, k.y, k.z);
    for (const th of falls[n] || []) {
      const [x, z] = rimAt(k, th, 1.0);
      if (nearestSkyRoad(k.x + x, k.z + z).d < ROAD_W / 2 + 0.8) continue; // (not where a bridge leaves the rim)
      const [ex, ez] = waterfall({ ...k, x: 0, z: 0 }, th, k.y, SKY.cloud + 0.1, 0.55 + ctx.rand() * 0.25, out);
      const sp = new THREE.Mesh(puffs(ctx.rand, 4, 0.5, 0.45), cloudM);
      sp.position.set(k.x + ex, cloudTop(k.x + ex, k.z + ez) + 0.1, k.z + ez);
      ctx.group.add(sp); // (still: baked in with the rest)
      out.water[out.water.length - 1].translate(k.x, 0, k.z);
    }
    meshesOf(out, ctx.group);
    ctx.group.add(cloudPatch(k));
  });
}

// --- the spire, its spiral road and the summit island ----------------------------------------------
function spire(ctx) {
  const S = SKY_SPIRE, U = SKY_SUMMIT, rand = ctx.rand;
  // the column: banded rock, round and craggy, floating on a point over the cloud
  {
    const N = 22, top = S.y1 + 1.5, base = S.y0 - 0.6, ys = [];
    for (let y = top; y > base; y -= 0.55) ys.push(y);
    ys.push(base);
    const taper = [0.6, 0.0];
    const rings = ys.map((y) => [y, 2.12]);
    rings.push([base - 1.0, 1.6], [base - 2.0, 0.9], [-0.7, taper[1] + 0.25]);
    const nz = rings.map(() => Array.from({ length: N }, () => rand()));
    const pt = (j, i) => { const [y, r] = rings[j], th = (i / N) * Math.PI * 2, rr = r * (1 + (nz[j][i % N] - 0.5) * (j === 0 ? 0.02 : 0.1)); return [S.x + Math.cos(th) * rr, y, S.z + Math.sin(th) * rr]; };
    const pos = [], col = [], c = new THREE.Color();
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
      const a = pt(j, i), b = pt(j, i + 1), cc = pt(j + 1, i), d = pt(j + 1, i + 1);
      c.copy(ROCK[Math.floor(a[1] / 0.55 + 40 + 0.4 * Math.sin(i)) % ROCK.length]).offsetHSL(0, 0, (rand() - 0.5) * 0.05);
      tri(pos, col, a, cc, b, c); tri(pos, col, b, cc, d, c);
    }
    const last = rings.length - 1, tip = [S.x, -1.1, S.z];
    for (let i = 0; i < N; i++) tri(pos, col, pt(last, i), tip, pt(last, i + 1), ROCK[5]);
    // (its top: grass, with a lantern post on it)
    const g0 = new THREE.Color(GRASS);
    for (let i = 0; i < N; i++) tri(pos, col, [S.x, top + 0.15, S.z], pt(0, i + 1), pt(0, i), g0);
    const m = new THREE.Mesh(colored(pos, col), rockM);
    m.castShadow = m.receiveShadow = true;
    ctx.group.add(m);
    ctx.spireTop = top;
    // (and on its grassy crown: a ring of big crystals, two cotton-candy trees and a lantern)
    const crown = new THREE.Group();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.3, r = 1.45 + (k % 2) * 0.25, s = 0.26 + (k % 3) * 0.08;
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), crystalM[k % crystalM.length]);
      cr.scale.y = 2.6;
      cr.position.set(S.x + Math.cos(a) * r, top + s * 1.6, S.z + Math.sin(a) * r);
      cr.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      crown.add(cr);
    }
    for (const [dx, dz, m] of [[-0.5, 0.3, CANDY[0]], [0.55, -0.35, CANDY[1 % CANDY.length]]]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.8, 5), rootM); stick.position.set(S.x + dx, top + 0.4, S.z + dz);
      crown.add(stick);
      for (let p = 0; p < 3; p++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46 - p * 0.1, 1), m); s.position.set(S.x + dx, top + 0.95 + p * 0.3, S.z + dz); crown.add(s); }
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.2, 5), rootM); post.position.set(S.x + 0.2, top + 0.6, S.z + 0.6);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), ctx.lanternM); lamp.position.set(S.x + 0.2, top + 1.32, S.z + 0.6); lamp.scale.y = 1.2;
    crown.add(post, lamp);
    crown.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const at = new THREE.Object3D(); at.position.copy(lamp.position);
    flatten(crown, ctx);
    crown.add(at);
    ctx.live.add(crown); // (the crystals and lantern glow at dusk: kept out of the bake so their materials stay their own)
    ctx.glowSpots.push({ obj: at, color: '#ffb27a', size: 2.4 });
  }
  // the spiral road: a ledge round the column, railed on its outside, on brackets into the rock
  {
    const n = 240, asphalt = [], lines = [], dashes = [], under = [], side = [], rail = [[], []], posts = [], brackets = [];
    const P = Array.from({ length: n + 1 }, (_, i) => spirePoint(i / n));
    // a strip from offset a to b across the road (n points inwards), at height h above it
    const band = (list, a, b, h, i0, i1) => {
      for (let i = i0; i < i1; i++) {
        const p = P[i], q = P[i + 1];
        const pa = [p.x + p.nx * a, p.y + h, p.z + p.nz * a], pb = [p.x + p.nx * b, p.y + h, p.z + p.nz * b];
        const qa = [q.x + q.nx * a, q.y + h, q.z + q.nz * a], qb = [q.x + q.nx * b, q.y + h, q.z + q.nz * b];
        list.push(...pa, ...qa, ...qb, ...pa, ...qb, ...pb);
      }
    };
    const wall = (list, off, h0, h1, i0, i1) => {
      for (let i = i0; i < i1; i++) {
        const p = P[i], q = P[i + 1];
        const a0 = [p.x + p.nx * off, p.y + h0, p.z + p.nz * off], a1 = [p.x + p.nx * off, p.y + h1, p.z + p.nz * off];
        const b0 = [q.x + q.nx * off, q.y + h0, q.z + q.nz * off], b1 = [q.x + q.nx * off, q.y + h1, q.z + q.nz * off];
        list.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
      }
    };
    const hw = S.hw;
    band(asphalt, hw, -hw, 0.046, 0, n);
    band(lines, -hw + 0.12, -hw + 0.24, 0.062, 0, n);
    band(lines, hw - 0.24, hw - 0.12, 0.062, 0, n);
    for (let i = 3; i < n - 3; i += 6) band(dashes, -0.08, 0.08, 0.064, i, i + 3);
    band(under, -hw - 0.1, hw + 0.05, -0.3, 0, n);
    wall(side, -hw - 0.1, -0.3, 0.05, 0, n);
    // the rail: white posts and a candy rail, pink and mint by turns
    for (let i = 0; i < n; i += 20) wall(rail[Math.floor(i / 20) % 2], -hw - 0.05, 0.3, 0.42, i, Math.min(n, i + 20));
    const box = (list, a, b, t) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
      const g = new THREE.BoxGeometry(t, L, t);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / L, dy / L, dz / L)));
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      list.push(bare(g));
    };
    for (let i = 0; i <= n; i += 5) { const p = P[i], x = p.x - p.nx * (hw + 0.05), z = p.z - p.nz * (hw + 0.05); box(posts, [x, p.y - 0.05, z], [x, p.y + 0.48, z], 0.09); }
    for (let i = 4; i < n; i += 9) {
      const p = P[i], ox = p.x - p.nx * (hw - 0.1), oz = p.z - p.nz * (hw - 0.1), ix = S.x + (p.x - S.x) * 0.6, iz = S.z + (p.z - S.z) * 0.6;
      box(brackets, [ox, p.y - 0.28, oz], [ix, p.y - 1.1, iz], 0.12);
    }
    // the bridge on to the summit: level, planked, railed both sides
    const E = SPIRE_TOP, z0 = E.z, z1 = U.z - U.rp + 0.2, plank = [[], []];
    for (let z = z0, k = 0; z < z1; z += 0.45, k++) {
      const zz = Math.min(z1, z + 0.45);
      plank[k % 2].push(E.x - hw - 0.08, E.y + 0.046, z, E.x - hw - 0.08, E.y + 0.046, zz, E.x + hw + 0.08, E.y + 0.046, zz, E.x - hw - 0.08, E.y + 0.046, z, E.x + hw + 0.08, E.y + 0.046, zz, E.x + hw + 0.08, E.y + 0.046, z);
    }
    for (const sd of [-1, 1]) {
      const x = E.x + sd * (hw + 0.05);
      for (let z = z0; z <= z1 + 0.01; z += 1.1) box(posts, [x, E.y - 0.05, z], [x, E.y + 0.48, z], 0.09);
      rail[sd > 0 ? 0 : 1].push(x, E.y + 0.3, z0, x, E.y + 0.3, z1, x, E.y + 0.42, z1, x, E.y + 0.3, z0, x, E.y + 0.42, z1, x, E.y + 0.42, z0);
      side.push(x, E.y - 0.3, z0, x, E.y - 0.3, z1, x, E.y + 0.05, z1, x, E.y - 0.3, z0, x, E.y + 0.05, z1, x, E.y + 0.05, z0);
    }
    under.push(E.x - hw, E.y - 0.3, z0, E.x + hw, E.y - 0.3, z1, E.x - hw, E.y - 0.3, z1, E.x - hw, E.y - 0.3, z0, E.x + hw, E.y - 0.3, z0, E.x + hw, E.y - 0.3, z1);
    const strip = (list, m) => { if (!list.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = m !== M.line && m !== M.dash; ctx.group.add(o); };
    const dsM = new THREE.MeshStandardMaterial({ color: C.under, roughness: 0.85, side: THREE.DoubleSide });
    strip(asphalt, M.road); strip(lines, M.line); strip(dashes, M.dash); strip(under, dsM); strip(side, dsM);
    strip(rail[0], new THREE.MeshStandardMaterial({ color: C.pink, roughness: 0.85, side: THREE.DoubleSide }));
    strip(rail[1], new THREE.MeshStandardMaterial({ color: C.mint, roughness: 0.85, side: THREE.DoubleSide }));
    strip(plank[0], mat('#c48a5a', { roughness: 0.85 })); strip(plank[1], mat('#ad7448', { roughness: 0.85 }));
    for (const [list, m] of [[posts, M.post], [brackets, mat('#c9a37a', { roughness: 0.85 })]]) { const o = new THREE.Mesh(mergeGeometries(list, false), m); o.castShadow = o.receiveShadow = true; ctx.group.add(o); }
  }
  // the summit island: a paved top with the trophy in the middle, railed round, floating high
  {
    const k = { x: 0, z: 0, rx: U.r, rz: U.r, a: 0 }, out = newOut();
    underside({ ...k, x: U.x, z: U.z }, 3.0, rand, out, { cap: GRASS });
    out.rock.forEach((g) => g.translate(0, 0, 0)); // (built round its own middle: see below)
    shift(out, U.x, U.y - 0.02, U.z);
    const [ex, ez] = waterfall({ ...k }, 2.4, U.y, SKY.cloud + 0.1, 0.5, out);
    out.water[out.water.length - 1].translate(U.x, 0, U.z);
    const sp = new THREE.Mesh(puffs(rand, 4, 0.5, 0.45), cloudM);
    sp.position.set(U.x + ex, cloudTop(U.x + ex, U.z + ez) + 0.1, U.z + ez);
    ctx.group.add(sp);
    meshesOf(out, ctx.group);
    const y = U.y + 0.035;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(U.rp + 0.15, 40), M.plaza);
    disc.rotation.x = -Math.PI / 2; disc.position.set(U.x, y, U.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(U.rp - 0.5, U.rp - 0.28, 40), M.ring);
    ring.rotation.x = -Math.PI / 2; ring.position.set(U.x, y + 0.01, U.z);
    for (const o of [disc, ring]) { o.receiveShadow = true; ctx.group.add(o); }
    // the rail round its rim (open where the bridge comes in, on its south side)
    const R = U.rp + 0.12, n = 40, pink = [], mint = [], posts = [];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const mid = (a0 + a1) / 2, x = U.x + Math.cos(mid) * R, z = U.z + Math.sin(mid) * R;
      if (z < U.z && Math.abs(x - SPIRE_TOP.x) < S.hw + 0.15) continue;
      const p0 = [U.x + Math.cos(a0) * R, U.z + Math.sin(a0) * R], p1 = [U.x + Math.cos(a1) * R, U.z + Math.sin(a1) * R];
      (Math.floor(i / 3) % 2 ? pink : mint).push(p0[0], y + 0.27, p0[1], p1[0], y + 0.27, p1[1], p1[0], y + 0.39, p1[1], p0[0], y + 0.27, p0[1], p1[0], y + 0.39, p1[1], p0[0], y + 0.39, p0[1]);
      if (i % 2 === 0) { const g = new THREE.BoxGeometry(0.09, 0.5, 0.09); g.translate(p0[0], y + 0.2, p0[1]); posts.push(bare(g)); }
    }
    const strip = (list, color) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide })); o.castShadow = true; ctx.group.add(o); };
    strip(pink, C.pink); strip(mint, C.mint);
    const pm = new THREE.Mesh(mergeGeometries(posts, false), M.post); pm.castShadow = true; ctx.group.add(pm);
  }
}

// --- the geyser's cloud pad, its updraft, and its landing spot on the fair --------------------------
function geyser(ctx) {
  const G = SGEY, rand = ctx.rand;
  const pad = { x: G.ox + G.ux * -1.3, z: G.oz + G.uz * -1.3, y: G.y + 0.05 };
  // a ring of puffy cloud round a pale vent with arrows on it
  const ringM = mat('#ffe3ee', { roughness: 1, emissive: '#ffd6e6', emissiveIntensity: 0.35 });
  const gs = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2, g = puffs(rand, 2, 0.15, 0.32);
    g.translate(Math.cos(a) * 1.55, 0.0, Math.sin(a) * 1.55);
    // (not across the road, where the car comes in and goes out)
    if (Math.abs(Math.sin(a)) > 0.75) continue;
    gs.push(g);
  }
  const ringMesh = new THREE.Mesh(mergeGeometries(gs, false), ringM);
  ringMesh.position.set(pad.x, pad.y, pad.z);
  ringMesh.receiveShadow = true;
  ctx.live.add(ringMesh);
  const vent = new THREE.Mesh(new THREE.CircleGeometry(1.35, 32), mat('#d6f1ff', { roughness: 0.6, emissive: '#bfe9ff', emissiveIntensity: 0.35 }));
  vent.rotation.x = -Math.PI / 2;
  vent.position.set(pad.x, pad.y + 0.01, pad.z);
  ctx.group.add(vent);
  const arrowM = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.5 });
  const shapeA = new THREE.Shape();
  shapeA.moveTo(-0.45, -0.2); shapeA.lineTo(0, 0.3); shapeA.lineTo(0.45, -0.2); shapeA.lineTo(0.25, -0.2); shapeA.lineTo(0, 0.08); shapeA.lineTo(-0.25, -0.2);
  for (let k = 0; k < 3; k++) {
    const a = new THREE.Mesh(new THREE.ShapeGeometry(shapeA), arrowM);
    a.rotation.x = -Math.PI / 2;
    a.rotation.z = Math.atan2(G.ux, G.uz) + Math.PI; // (pointing the way it throws you)
    a.position.set(pad.x + G.ux * (k - 1) * 0.65, pad.y + 0.02, pad.z + G.uz * (k - 1) * 0.65);
    ctx.group.add(a);
  }
  // the updraft: rings of air rising off the vent, and a column of tiny sparkles
  const airM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  const rings = [];
  for (let k = 0; k < 4; k++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 4, 28), airM.clone());
    r.rotation.x = Math.PI / 2;
    ctx.live.add(r);
    rings.push(r);
  }
  // a big soft puff when it throws a car (sky.js's life calls ctx.gust)
  const burst = new THREE.Mesh(puffs(rand, 7, 0.9, 0.7), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f3f1ff', emissiveIntensity: 0.4, transparent: true, opacity: 0, depthWrite: false }));
  burst.position.set(pad.x, pad.y + 0.3, pad.z);
  ctx.live.add(burst);
  let gustT = -99;
  ctx.gust = (t) => { gustT = t; };
  ctx.ticks.push((t) => {
    rings.forEach((r, k) => {
      const f = ((t * 0.55 + k / rings.length) % 1);
      r.position.set(pad.x + Math.sin(t * 2 + k) * 0.08, pad.y + 0.2 + f * 3.4, pad.z);
      r.scale.setScalar(0.65 + f * 0.6);
      r.material.opacity = 0.42 * Math.sin(f * Math.PI);
    });
    const g = t - gustT;
    if (g >= 0 && g < 1.4) { burst.visible = true; burst.scale.setScalar(0.6 + g * 1.6); burst.material.opacity = 0.85 * (1 - g / 1.4); }
    else burst.visible = false;
    ringMesh.scale.set(1 + Math.sin(t * 2.2) * 0.04, 1 + Math.sin(t * 3.1) * 0.08, 1 + Math.sin(t * 2.2) * 0.04);
  });
  // the landing spot on the fair: a target of soft rings
  const lx = G.ox + G.uz * 0 + G.ux * 16.2, lz = G.oz + G.uz * 16.2, ly = G.landY + 0.06 + 0.04;
  const cols = [C.pink, '#fffaf4', C.mint, '#fffaf4'];
  cols.forEach((c, k) => {
    const r1 = 1.6 - k * 0.38, r0 = Math.max(0.01, r1 - 0.38);
    const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32), mat(c, { roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.set(lx, ly + k * 0.002, lz); m.receiveShadow = true;
    ctx.group.add(m);
  });
  ctx.geyserPad = pad;
}

// --- the little islands that drift and bob on their own -------------------------------------------
const FLOATS = [
  { x: 104.4, z: 5.0, r: 1.9, y: 5.2, a: 0.3, tree: 2, fall: 1.2 },
  { x: 105.3, z: -19.6, r: 1.5, y: 6.4, a: -0.4, tree: 1, crystal: true },
  { x: 87.6, z: -49.6, r: 1.3, y: 5.6, a: 0.8, lantern: true },
  { x: 104.7, z: -79.4, r: 1.8, y: 5.0, a: 0.1, tree: 2, fall: 3.6 },
  { x: 88.4, z: -79.6, r: 1.5, y: 6.3, a: -0.9, crystal: true, tree: 1 },
];
const CANDY = ['#ffc4dc', '#c9f0e2', '#e5d4ff', '#fff0b8'].map((c) => mat(c, { roughness: 0.95 }));
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
function drifters(ctx) {
  const rand = ctx.rand, shM = new THREE.MeshBasicMaterial({ color: '#8f86b8', map: shadowTex, transparent: true, opacity: 0.32, depthWrite: false });
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shM, FLOATS.length), shO = new THREE.Object3D();
  shadows.renderOrder = 1;
  shadows.frustumCulled = false;
  ctx.live.add(shadows);
  for (const f of FLOATS) {
    const k = { x: 0, z: 0, rx: f.r * 1.08, rz: f.r * 0.94, a: f.a }, out = newOut();
    underside(k, 1.1 + f.r * 0.55, rand, out, { cap: GRASS });
    if (f.fall !== undefined) waterfall(k, f.fall, 0, -1.6 - f.r, 0.32, out);
    const g = new THREE.Group();
    meshesOf(out, g);
    // on top: a cotton-candy tree or two, a little lantern, a cluster of crystals
    for (let t = 0; t < (f.tree || 0); t++) {
      const [x, z] = rimAt(k, rand() * 6.28, 0.45 * rand());
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 5), rootM); stick.position.set(x, 0.35, z);
      const m = CANDY[Math.floor(rand() * CANDY.length)];
      g.add(stick);
      for (let p = 0; p < 3; p++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 - p * 0.08, 1), m); s.position.set(x + (rand() - 0.5) * 0.3, 0.8 + p * 0.26, z + (rand() - 0.5) * 0.3); s.castShadow = true; g.add(s); }
    }
    if (f.lantern) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 5), rootM); post.position.set(0.2, 0.5, 0);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), ctx.lanternM); lamp.position.set(0.2, 1.1, 0); lamp.scale.y = 1.2;
      g.add(post, lamp);
      const at = new THREE.Object3D(); at.position.copy(lamp.position); g.userData.glowAt = at;
      ctx.glowSpots.push({ obj: at, color: '#ffb27a', size: 2.2 });
    }
    if (f.crystal) for (let c = 0; c < 3; c++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + c * 0.04, 0), crystalM[c]); m.scale.y = 2.3; m.position.set((c - 1) * 0.28, 0.35 + c * 0.05, (rand() - 0.5) * 0.3); m.rotation.z = (c - 1) * 0.3; g.add(m); }
    flatten(g, ctx); // (all of it in a couple of meshes: the island moves as a whole)
    if (g.userData.glowAt) g.add(g.userData.glowAt);
    g.position.set(f.x, f.y, f.z);
    ctx.live.add(g);
    // its shadow on the cloud below (all five in one draw)
    const si = FLOATS.indexOf(f);
    const ph = rand() * 6.28;
    ctx.ticks.push((t) => {
      const x = f.x + Math.sin(t * 0.21 + ph) * 0.35, z = f.z + Math.cos(t * 0.17 + ph) * 0.3, y = f.y + Math.sin(t * 0.6 + ph) * 0.25;
      g.position.set(x, y, z);
      g.rotation.y = Math.sin(t * 0.13 + ph) * 0.15;
      g.rotation.z = Math.sin(t * 0.5 + ph) * 0.02;
      const hs = f.r * 1.75, sx = Math.min(SKY.x1 - hs, x + 0.4), sz = Math.max(SKY.z0 + hs, Math.min(SKY.z1 - hs, z + 0.3));
      shO.position.set(sx, cloudTop(sx, sz) + 0.06, sz); // (a little off to the side, from the sun; never off the board)
      shO.scale.setScalar(f.r * 3.2 * (1 + Math.sin(t * 0.6 + ph) * 0.05));
      shO.updateMatrix();
      shadows.setMatrixAt(si, shO.matrix);
      shadows.instanceMatrix.needsUpdate = true;
    });
  }
}

// --- crystals and paper lanterns floating in the air ------------------------------------------------
function floaters(ctx) {
  const rand = ctx.rand, spots = [];
  // (in the air round the islands, clear of the roads and of the spire)
  const ok = (x, z) => x > SKY.x0 + 1.6 && x < SKY.x1 - 1.2 && z > SKY.z0 + 1.2 && z < SKY.z1 - 1.2 && nearestSkyRoad(x, z).d > 2.4 && Math.hypot(x - SKY_SPIRE.x, z - SKY_SPIRE.z) > SKY_SPIRE.R + 2.6 && Math.hypot(x - SKY_SUMMIT.x, z - SKY_SUMMIT.z) > SKY_SUMMIT.r + 1.2;
  for (let k = 0, n = 0; k < 400 && n < 44; k++) {
    const x = SKY.x0 + 2 + rand() * (SKY.x1 - SKY.x0 - 3.5), z = SKY.z0 + 2 + rand() * (SKY.z1 - SKY.z0 - 4);
    if (!ok(x, z) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
    spots.push({ x, z, y: 4.2 + rand() * 3.2, ph: rand() * 6.28, kind: n % 2 ? 'crystal' : 'lantern' });
    n++;
  }
  const dummy = new THREE.Object3D();
  // the crystals: long shards, in four pastel colours, turning slowly
  const cr = spots.filter((s) => s.kind === 'crystal');
  const crGeo = new THREE.OctahedronGeometry(0.22, 0); crGeo.scale(1, 2.6, 1);
  // (all of them in one draw: each one's colour, and its glow at dusk, from its instance colour)
  const crMesh = new THREE.InstancedMesh(crGeo, crystalTintM, Math.max(1, cr.length));
  cr.forEach((s, j) => crMesh.setColorAt(j, new THREE.Color(CRYSTAL[j % CRYSTAL.length])));
  ctx.live.add(crMesh);
  // the lanterns: paper, warm, each on its own bob
  const ln = spots.filter((s) => s.kind === 'lantern');
  const lnGeo = mergeGeometries([bare(new THREE.CylinderGeometry(0.2, 0.17, 0.42, 8)), bare(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8).translate(0, 0.24, 0)), bare(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8).translate(0, -0.24, 0))], false);
  const lnMesh = new THREE.InstancedMesh(lnGeo, ctx.lanternIM, ln.length); // (its own copy: a shader shared by single and instanced meshes is rebuilt back and forth every frame)
  ctx.live.add(lnMesh);
  ln.forEach((s) => ctx.glowSpots.push({ at: s, color: '#ffb27a', size: 2.6 }));
  cr.forEach((s, j) => ctx.glowSpots.push({ at: s, color: CRYSTAL[j % CRYSTAL.length], size: 1.8 }));
  ctx.ticks.push((t) => {
    cr.forEach((s, j) => {
      s.cy = s.y + Math.sin(t * 0.8 + s.ph) * 0.25;
      dummy.position.set(s.x, s.cy, s.z); dummy.rotation.set(0.25 * Math.sin(s.ph), t * 0.6 + s.ph, 0.2); dummy.updateMatrix();
      crMesh.setMatrixAt(j, dummy.matrix);
    });
    crMesh.instanceMatrix.needsUpdate = true;
    ln.forEach((s, j) => {
      s.cy = s.y + Math.sin(t * 0.5 + s.ph) * 0.3;
      dummy.position.set(s.x + Math.sin(t * 0.3 + s.ph) * 0.2, s.cy, s.z); dummy.rotation.set(0, t * 0.2 + s.ph, Math.sin(t * 0.7 + s.ph) * 0.06); dummy.updateMatrix();
      lnMesh.setMatrixAt(j, dummy.matrix);
    });
    lnMesh.instanceMatrix.needsUpdate = true;
  });
}

// the painted glows: one soft dot per lantern and crystal, all in one draw, brighter at dusk
function glows(ctx) {
  const n = ctx.glowSpots.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  ctx.glowSpots.forEach((g, i) => { c.set(g.color); col.set([c.r, c.g, c.b], i * 3); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: 2.4, map: shadowTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, m);
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  ctx.live.add(pts);
  const v = new THREE.Vector3();
  ctx.ticks.push(() => {
    ctx.glowSpots.forEach((g, i) => {
      if (g.obj) g.obj.getWorldPosition(v); else v.set(g.at.x, g.at.cy ?? g.at.y, g.at.z);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    });
    geo.attributes.position.needsUpdate = true;
  });
  ctx.glowPoints = m;
}

// --- sky whales and paper-kite birds ----------------------------------------------------------------
function whale(color, belly) {
  const g = new THREE.Group(), body = mat(color, { roughness: 0.8 }), wb = mat(belly, { roughness: 0.85 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), body); b.scale.set(1.7, 0.72, 0.8);
  const be = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), wb); be.scale.set(1.62, 0.7, 0.74); be.position.y = -0.03;
  const tail = new THREE.Group();
  const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.3, 8), body); stalk.rotation.z = Math.PI / 2; stalk.position.x = -0.55;
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 1.5), body); fl.position.x = -1.2;
  tail.add(stalk, fl); tail.position.x = -1.45;
  for (const sd of [1, -1]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.6), body); fin.position.set(0.35, -0.35, sd * 0.75); fin.rotation.set(sd * 0.5, 0, -0.3); g.add(fin); }
  for (const sd of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat('#3b3350')); e.position.set(1.3, 0.12, sd * 0.46); g.add(e); }
  g.add(b, be);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  flatten(g, {}, whaleM); // (the body in one mesh; the tail swishes on its own)
  tail.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  flatten(tail, {}, whaleM);
  g.add(tail);
  g.userData.tail = tail;
  return g;
}
function creatures(ctx) {
  // two big sky whales, out in the sea of cloud round the board (below and off its east edge, so
  // nothing hangs over the board): slow loops, rising out of the billows and sinking back in
  const SEA = -8.5;
  const paths = [
    { cx: 129, cz: -34, rx: 5, rz: 26, w: 0.035, ph: 0, c: '#a9c8ff', b: '#f3f6ff', s: 4.2 },
    { cx: 121, cz: -62, rx: 3.5, rz: 11, w: -0.05, ph: 2.1, c: '#c9b3ff', b: '#fff3fb', s: 2.8 },
  ];
  for (const P of paths) {
    const g = whale(P.c, P.b);
    g.scale.setScalar(P.s);
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // (far below the board: no shadow to draw)
    ctx.live.add(g);
    ctx.ticks.push((t) => {
      const a = t * P.w + P.ph, x = P.cx + Math.cos(a) * P.rx, z = P.cz + Math.sin(a) * P.rz;
      const dx = -Math.sin(a) * P.rx * Math.sign(P.w), dz = Math.cos(a) * P.rz * Math.sign(P.w);
      const rise = Math.sin(a * 4), y = SEA + 0.2 * P.s + rise * 0.35 * P.s;
      g.position.set(x, y, z);
      g.rotation.set(0, Math.atan2(-dz, dx), Math.cos(a * 4) * 0.14);
      g.userData.tail.rotation.z = Math.sin(t * 1.1 + P.ph) * 0.25;
    });
  }
  // paper-kite birds: a diamond of paper with flapping wings and a ribbon tail, circling high up
  const birds = [
    { cx: SKY_SPIRE.x + 1.2, cz: SKY_SPIRE.z - 1.0, r: 6.2, y: 14.2, w: 0.3, ph: 0 }, // (high over the spire: clear of the camera)
    { cx: SKY_SPIRE.x + 1.2, cz: SKY_SPIRE.z - 1.0, r: 6.2, y: 13.8, w: 0.3, ph: 0.5 },
    { cx: 97.0, cz: -28.0, r: 6.8, y: 9.4, w: -0.24, ph: 1.0 },
    { cx: 97.0, cz: -28.0, r: 6.8, y: 9.7, w: -0.24, ph: 1.45 },
    { cx: 97.0, cz: -28.0, r: 6.8, y: 9.2, w: -0.24, ph: 1.9 },
    { cx: 96.0, cz: -61.0, r: 7.2, y: 8.6, w: 0.2, ph: 3.0 },
    { cx: 96.0, cz: -61.0, r: 7.2, y: 8.9, w: 0.2, ph: 3.5 },
  ];
  const bodyG = new THREE.BufferGeometry();
  bodyG.setAttribute('position', new THREE.Float32BufferAttribute([0.35, 0, 0, 0, 0, 0.12, -0.25, 0, 0, 0.35, 0, 0, -0.25, 0, 0, 0, 0, -0.12, -0.25, 0, 0, -0.7, -0.05, 0.05, -0.7, -0.05, -0.05], 3));
  bodyG.computeVertexNormals();
  const wingG = new THREE.BufferGeometry();
  wingG.setAttribute('position', new THREE.Float32BufferAttribute([0.15, 0, 0, -0.15, 0, 0, 0.0, 0, 0.55], 3));
  wingG.computeVertexNormals();
  const paperM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
  const n = birds.length, bodies = new THREE.InstancedMesh(bodyG, paperM, n), wingL = new THREE.InstancedMesh(wingG, paperM, n), wingR = new THREE.InstancedMesh(wingG, paperM, n);
  const tints = ['#ffb3c9', '#ffe08a', '#9ff0d0', '#a8d8ff', '#e2c2ff', '#ffc9a8', '#c9f0ff'];
  birds.forEach((b, i) => { const c = new THREE.Color(tints[i % tints.length]); for (const m of [bodies, wingL, wingR]) m.setColorAt(i, c); });
  for (const m of [bodies, wingL, wingR]) { m.frustumCulled = false; ctx.live.add(m); }
  const o = new THREE.Object3D(), w = new THREE.Object3D();
  ctx.ticks.push((t) => {
    birds.forEach((b, i) => {
      const a = t * b.w + b.ph, x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r, s = Math.sign(b.w);
      o.position.set(x, b.y + Math.sin(t * 1.3 + i) * 0.3, z);
      o.rotation.set(0, Math.atan2(Math.cos(a) * s, -Math.sin(a) * s) - Math.PI / 2, 0);
      o.rotateX(0.25 * s);
      o.scale.setScalar(1.3);
      o.updateMatrix();
      bodies.setMatrixAt(i, o.matrix);
      const flap = Math.sin(t * 7 + i * 1.3) * 0.55;
      for (const [m, sd] of [[wingL, 1], [wingR, -1]]) {
        w.position.set(0, 0, 0); w.rotation.set(sd * flap, 0, 0); w.scale.set(1, 1, sd); w.updateMatrix();
        m.setMatrixAt(i, o.matrix.clone().multiply(w.matrix));
      }
    });
    for (const m of [bodies, wingL, wingR]) m.instanceMatrix.needsUpdate = true;
  });
}

export function buildFloating(ctx) {
  const n0 = ctx.ticks.length;
  ctx.glowSpots = [];
  ctx.lanternM = new THREE.MeshStandardMaterial({ color: '#ffd2a8', emissive: '#ff9a4a', emissiveIntensity: 0.25, roughness: 0.7 });
  ctx.lanternIM = ctx.lanternM.clone();
  groundIsles(ctx);
  spire(ctx);
  geyser(ctx);
  drifters(ctx);
  floaters(ctx);
  glows(ctx);
  creatures(ctx);
  // (all of this only moves while the camera can see the Sky Fair: main.js sets ctx.awake. Everything
  // here moves by the clock, not by steps, so it's just where it should be when it comes into view)
  const own = ctx.ticks.splice(n0);
  ctx.ticks.push((t) => { if (ctx.awake !== false) for (const f of own) f(t); });
  // (at dusk the crystals and lanterns glow, and their glows show)
  return (dusk) => {
    crystalM.forEach((m) => (m.emissiveIntensity = 0.3 + 0.9 * dusk));
    crystalTintM.emissiveIntensity = 0.3 + 0.9 * dusk;
    ctx.lanternM.emissiveIntensity = ctx.lanternIM.emissiveIntensity = 0.25 + 1.4 * dusk;
    ctx.glowPoints.opacity = 0.12 + 0.7 * dusk;
  };
}
