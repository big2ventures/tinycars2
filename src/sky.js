import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SKY, SKY_ISLES, skyIsle, cloudTop, sky, skyJump, skySecret, skyRing, skyRoads, SKY_PLAZA, SKY_SECRET, SJUMP, ROAD_W, bandBy, stripMesh, smoothStrip, skyEdge, nearestSkyRoad, heightAt, driftOver } from './terrain.js';
import { P } from './palette.js';
import { mat, makeContext, glow, shadowy } from './props.js';
import { mergeGroup } from './bake.js';
import { breakable } from './breakables.js';

// The Sky Fair (tiles 20 to 23, the east column): a sea of cloud with floating islands standing up
// out of it. This file dresses it: billows of cloud round the islands' feet (so they seem to float),
// the sky road over the islands and its bridges (a harbor pier, rope bridges, glass bridges and a
// rickety trestle), its fences, the jump with the airship beside it, and the bouncy clouds under it.

const cloudM = mat('#ffffff', { roughness: 1, emissive: '#f3f1ff', emissiveIntensity: 0.35 });
const cloudShade = mat('#ece9fb', { roughness: 1, emissive: '#e4e0fa', emissiveIntensity: 0.25 });
const C = {
  road: '#8d87a8', line: '#fdfbff', dash: '#ffd36b', plaza: '#f4e6cf', plazaRing: '#e9b8c4', plazaStar: '#ffd36b',
  plank: '#c48a5a', plank2: '#ad7448', pierPost: '#f6f1ea', rope: '#d8b98a', ropeDark: '#8a6a45',
  glass: '#bfeaf5', frame: '#ffffff', railPink: '#f5a9c0', railMint: '#9fe0c8', post: '#fffaf4',
  trestle: '#9c6b43', ramp: '#ffd36b', rampStripe: '#ff7fa8', rampSide: '#f6f1ea',
};
const M = {};
for (const [k, v] of Object.entries(C)) M[k] = mat(v, { roughness: 0.85 });
const glassM = new THREE.MeshStandardMaterial({ color: C.glass, transparent: true, opacity: 0.45, roughness: 0.15, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
const arrowM = mat('#ffffff', { emissive: '#ffe9a8', emissiveIntensity: 0.6 });

// a heap of puffs, merged into one geometry
function puffs(rand, n, spread, size) {
  const gs = [];
  for (let k = 0; k < n; k++) {
    const r = size * (0.55 + rand() * 0.6);
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.scale(1, 0.62, 1);
    const a = rand() * 6.28, d = rand() * spread;
    g.translate(Math.cos(a) * d, rand() * 0.25 * size, Math.sin(a) * d);
    gs.push(g);
  }
  return mergeGeometries(gs, false);
}

// is a spot under one of the sky road's bridges (no cloud heaps poking up through them)
const underDeck = (x, z) => { const n = nearestSkyRoad(x, z); return n.p.deck && n.d < ROAD_W / 2 + 1.2; };

// billows on the cloud sea: thickest round the islands' feet, scattered over the open sea too
function billows(ctx) {
  const { rand } = ctx;
  const lit = [], shade = [];
  const add = (x, z, n, spread, size) => {
    const g = puffs(rand, n, spread, size);
    g.translate(x, cloudTop(x, z) + 0.05, z);
    (rand() < 0.7 ? lit : shade).push(g);
  };
  // round each island's foot
  for (const k of SKY_ISLES) {
    const per = Math.round(6 + (k.rx + k.rz) * 1.6);
    for (let j = 0; j < per; j++) {
      const th = (j / per) * Math.PI * 2 + rand() * 0.3, c = Math.cos(k.a), s = Math.sin(k.a);
      const u = Math.cos(th) * k.rx * 1.16, v = Math.sin(th) * k.rz * 1.16;
      const x = k.x + u * c + v * s, z = k.z - u * s + v * c;
      if (x < SKY.x0 + 1.6 || x > SKY.x1 - 0.8 || z > SKY.z1 - 0.8 || z < SKY.z0 + 0.8) continue;
      add(x, z, 3, 0.7, 0.75 + rand() * 0.35);
    }
  }
  // and over the open sea, and along the foot of the land's cliff
  for (let k = 0, n = 0; k < 900 && n < 70; k++) {
    const x = SKY.x0 + 1.6 + rand() * (SKY.x1 - SKY.x0 - 2.4), z = SKY.z0 + 0.8 + rand() * (SKY.z1 - SKY.z0 - 1.6);
    if (skyIsle(x, z).q < 1.2) continue;
    add(x, z, 2 + Math.floor(rand() * 3), 0.9, 0.6 + rand() * 0.5);
    n++;
  }
  for (let z = SKY.z0 + 1.5; z < SKY.z1 - 1; z += 2.2 + rand() * 1.2) if (skyIsle(SKY.x0 + 1.7, z).q > 1.15) add(SKY.x0 + 1.7, z, 3, 0.6, 0.8);
  const a = new THREE.Mesh(mergeGeometries(lit, false), cloudM), b = new THREE.Mesh(mergeGeometries(shade, false), cloudShade);
  for (const m of [a, b]) { m.receiveShadow = true; ctx.group.add(m); }
}

// --- the road -----------------------------------------------------------------------------------
// runs of samples where a test holds: [from, to] index pairs (to inclusive)
function runsOf(r, ok) {
  const out = [];
  let k = 0;
  while (k < r.length) {
    while (k < r.length && !ok(r[k], k)) k++;
    let e = k;
    while (e < r.length && ok(r[e], e)) e++;
    if (e - k > 1) out.push([k, e - 1]);
    k = e;
  }
  return out;
}
const inPlaza = (p, m = 0) => Math.hypot(p.x - SKY_PLAZA.x, p.z - SKY_PLAZA.z) < SKY_PLAZA.r + m;
// a vertical ribbon along a road at a side offset (sd * (hw + off)), from y0 to y1 above the road
function ribbon(r, sd, off, y0, y1, a, b, out) {
  for (let i = a; i < b; i++) {
    const p = r[i], q = r[i + 1];
    const w = (o) => sd * (o.hw + off), y = (o, h) => o.y + h + w(o) * (o.bk || 0);
    const px = p.x + p.nx * w(p), pz = p.z + p.nz * w(p), qx = q.x + q.nx * w(q), qz = q.z + q.nz * w(q);
    out.push(px, y(p, y0), pz, qx, y(q, y0), qz, qx, y(q, y1), qz, px, y(p, y0), pz, qx, y(q, y1), qz, px, y(p, y1), pz);
  }
}
// a box from a to b (a post, a leg, a brace), merged later
function beam(list, ax, ay, az, bx, by, bz, t) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
  const g = new THREE.BoxGeometry(t, L, t);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(dx, dy, dz), new THREE.Vector3(Math.abs(dy) > 0.99 * L ? 1 : 0, Math.abs(dy) > 0.99 * L ? 0 : 1, 0));
  g.rotateX(Math.PI / 2);
  g.applyMatrix4(m);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  list.push(g);
}
const meshOf = (list, m, cast = true) => { if (!list.length) return null; const o = new THREE.Mesh(mergeGeometries(list, false), m); o.castShadow = cast; o.receiveShadow = true; return o; };
const sidePt = (p, sd, w) => [p.x + p.nx * sd * w, p.y + sd * w * (p.bk || 0), p.z + p.nz * sd * w];

// the sky road's first metres, off the harbor track: a strip whose colour runs from the track's grey
// into the sky road's lilac
const FADE_N = 62;
function fadeIn() {
  const from = new THREE.Color(P.track), to = new THREE.Color(C.road), c = new THREE.Color();
  const pos = [], col = [];
  for (let i = 0; i < FADE_N; i++) {
    const v = bandBy(sky, (p) => -p.hw, (p) => p.hw, 0.046, i, i + 1);
    const t0 = i / FADE_N, t1 = (i + 1) / FADE_N, ease = (t) => t * t * (3 - 2 * t);
    for (let k = 0; k < v.length; k += 3) {
      // (each vertex by which end of the piece it's at: the first three of each triangle pair's points
      // are p, p, q and q, ... as bandBy lays them; work it out from the distance instead)
      const d0 = Math.hypot(v[k] - sky[i].x, v[k + 2] - sky[i].z), d1 = Math.hypot(v[k] - sky[i + 1].x, v[k + 2] - sky[i + 1].z);
      c.copy(from).lerp(to, ease(d0 <= d1 ? t0 : t1));
      pos.push(v[k], v[k + 1], v[k + 2]); col.push(c.r, c.g, c.b);
    }
  }
  const m = smoothStrip(pos, '#ffffff', { roughness: 0.85, vertexColors: true });
  m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return m;
}

function roadSurface(ctx) {
  const asphalt = [], lines = [], dashes = [];
  for (const r of [sky, skyJump]) {
    // (on the ground: the islands and the bits on land; the plaza has its own paving)
    for (const [a, b] of runsOf(r, (p) => !p.deck && !p.gap && !inPlaza(p, -0.6))) {
      // (the sky road starts off the harbor track: its first few metres fade from the track's grey
      // into its own lilac, see fadeIn below)
      asphalt.push(...bandBy(r, (p) => -p.hw, (p) => p.hw, 0.046, r === sky && a === 0 ? Math.min(b, FADE_N) : a, b));
      const edge = (p) => !inPlaza(p, 0.3) && !(r === skyJump && r.indexOf(p) > r.length - 30);
      for (const [c, d] of runsOf(r, (p, i) => i >= a && i <= b && edge(p))) {
        lines.push(...bandBy(r, (p) => p.hw - 0.24, (p) => p.hw - 0.12, 0.062, c, d));
        lines.push(...bandBy(r, (p) => -p.hw + 0.12, (p) => -p.hw + 0.24, 0.062, c, d));
      }
      for (let i = a + 6; i < b - 6; i += 10) if (edge(r[i])) dashes.push(...bandBy(r, () => -0.08, () => 0.08, 0.064, i, i + 5));
    }
  }
  ctx.group.add(smoothStrip(asphalt, C.road, { roughness: 0.85 }), stripMesh(lines, C.line), stripMesh(dashes, C.dash, { emissive: C.dash, emissiveIntensity: 0.2 }));
  ctx.group.add(fadeIn());
  // (and where it comes down into the desert at the far end, sand drifts over its last few metres)
  ctx.group.add(stripMesh(driftOver(sky, sky.length - 62, sky.length - 1, 0.07, 31), P.rallyDirt, { roughness: 0.95 }));
  // the secret path: pale flagstones in the grass, easy to miss
  const stones = [];
  for (const r of [skySecret, skyRing]) for (const [a, b] of runsOf(r, (p) => !p.deck && (r === skyRing || Math.hypot(p.x - SKY_SECRET.x, p.z - SKY_SECRET.z) > SKY_SECRET.r + 1))) {
    for (let i = a; i < b - 2; i += 6) for (const o of [-0.55, 0.5]) { const w = 0.38 + 0.1 * Math.sin(i * 1.7 + o * 5); stones.push(...bandBy(r, () => o - w, () => o + w, 0.03, i, Math.min(b, i + 4))); }
  }
  ctx.group.add(stripMesh(stones, '#efe4cf'));
  // the plaza: a round of cream paving with a pink ring and a golden star in the middle
  const y = SKY_ISLES[2].y + 0.06 + 0.05;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(SKY_PLAZA.r + 0.2, 40), M.plaza);
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(SKY_PLAZA.x, y, SKY_PLAZA.z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(SKY_PLAZA.r - 0.55, SKY_PLAZA.r - 0.3, 40), M.plazaRing);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(SKY_PLAZA.x, y + 0.01, SKY_PLAZA.z);
  const star = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = k % 2 ? 0.45 : 1.05; star[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
  const st = new THREE.Mesh(new THREE.ShapeGeometry(star), M.plazaStar);
  st.rotation.x = -Math.PI / 2;
  st.position.set(SKY_PLAZA.x, y + 0.012, SKY_PLAZA.z);
  for (const o of [disc, ring, st]) { o.receiveShadow = true; ctx.group.add(o); }
}

// --- the bridges --------------------------------------------------------------------------------
function decks(ctx) {
  const light = [], dark = [], under = [], glassTop = [], frame = [], ropeV = [], sideV = [];
  const posts = [], wood = [], white = [], ropes = [], legs = [], glassRail = [];
  const CLOUD = SKY.cloud - 0.4;
  for (const [rd, [k0, k1]] of [sky, skySecret].flatMap((r) => r.runs.map((u) => [r, u]))) {
    // (a sample or two onto the ground at each end, so the deck meets the road)
    const a = Math.max(0, k0 - 2), b = Math.min(rd.length - 1, k1 + 1), kind = rd[k0].deck;
    if (kind === 'glass') {
      glassTop.push(...bandBy(rd, (p) => -p.hw, (p) => p.hw, 0.05, a, b));
      frame.push(...bandBy(rd, (p) => p.hw - 0.12, (p) => p.hw + 0.06, 0.07, a, b), ...bandBy(rd, (p) => -p.hw - 0.06, (p) => -p.hw + 0.12, 0.07, a, b));
    } else {
      // planks across: alternately light and dark, every three samples
      for (let i = a; i < b; i += 3) (Math.floor(i / 3) % 2 ? light : dark).push(...bandBy(rd, (p) => -p.hw - 0.08, (p) => p.hw + 0.08, 0.05, i, Math.min(b, i + 3)));
      // the deck's thickness, seen from the side and from below
      for (const sd of [1, -1]) ribbon(rd, sd, 0.08, kind === 'rope' ? -0.1 : -0.3, 0.05, a, b, sideV);
      under.push(...bandBy(rd, (p) => -p.hw - 0.08, (p) => p.hw + 0.08, kind === 'rope' ? -0.1 : -0.3, a, b));
    }
    // posts and rails along each side (where the deck isn't joined to the island's own fence)
    const step = kind === 'rope' ? 11 : kind === 'glass' ? 14 : 9;
    for (const sd of [1, -1]) {
      for (let i = a; i <= b; i += step) {
        const p = rd[i], [x, y, z] = sidePt(p, sd, p.hw + 0.02);
        if (kind === 'glass') beam(white, x, y + 0.05, z, x, y + 0.62, z, 0.07);
        else beam(kind === 'pier' ? white : wood, x, y - (kind === 'rope' ? 0.1 : 0.3), z, x, y + 0.62, z, kind === 'pier' ? 0.11 : 0.12);
      }
      if (kind === 'glass') {
        ribbon(rd, sd, 0.0, 0.07, 0.58, a, b, glassRail);
        ribbon(rd, sd, 0.0, 0.58, 0.64, a, b, frame);
      } else if (kind === 'rope') {
        // two ropes, sagging a little between the posts
        for (const h of [0.58, 0.32]) for (let i = a; i < b; i += step) {
          const j = Math.min(b, i + step);
          const pts = [];
          for (let s = 0; s <= 6; s++) { const f = s / 6, ii = Math.round(i + (j - i) * f), p = rd[ii], [x, y, z] = sidePt(p, sd, p.hw + 0.02); pts.push(new THREE.Vector3(x, y + h - 0.09 * Math.sin(Math.PI * f), z)); }
          ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.025, 4, false));
        }
      } else {
        ribbon(rd, sd, 0.02, 0.5, 0.6, a, b, kind === 'pier' ? ropeV : sideV); // (a top rail)
        if (kind === 'pier') ribbon(rd, sd, 0.02, 0.26, 0.32, a, b, ropeV);
      }
    }
    // what holds it up: the pier on white pilings, the trestle on criss-crossed wooden legs, down
    // into the cloud (the rope bridge hangs from its ends, the glass one just floats)
    if (kind === 'pier' || kind === 'trestle') {
      const every = kind === 'pier' ? 15 : 13;
      for (let i = k0 + 4; i < k1 - 2; i += every) {
        const p = rd[i];
        if (heightAt(p.x, p.z) > p.y - 0.8) continue; // (over the land, the ground holds it up)
        const L = sidePt(p, 1, p.hw - 0.15), R = sidePt(p, -1, p.hw - 0.15);
        const top = p.y - 0.3;
        if (kind === 'pier') { for (const [x, , z] of [L, R]) beam(legs, x, top, z, x, CLOUD, z, 0.2); }
        else {
          for (const [x, , z] of [L, R]) beam(legs, x, top, z, x + (x - p.x) * 0.25, CLOUD, z + (z - p.z) * 0.25, 0.14);
          // (cross braces, a little crooked: it's rickety)
          const mid = (top + CLOUD) / 2;
          beam(legs, L[0], top - 0.1, L[2], R[0], mid, R[2], 0.07);
          beam(legs, R[0], top - 0.1, R[2], L[0], mid + 0.15, L[2], 0.07);
          beam(legs, L[0], mid, L[2], R[0], mid - 0.05, R[2], 0.08);
        }
      }
    }
    // the rope bridge's cables under it, hanging from post to post at its ends
    if (kind === 'rope') for (const sd of [1, -1]) ribbon(rd, sd, -0.05, -0.18, -0.12, a, b, ropeV);
  }
  const add = (o) => o && ctx.group.add(o);
  add(stripMesh(light, C.plank));
  add(stripMesh(dark, C.plank2));
  add(stripMesh(under, C.plank2));
  add(stripMesh(sideV, C.trestle));
  add(stripMesh(ropeV, C.rope));
  add(stripMesh(frame, C.frame));
  add(meshOf(posts, M.post));
  add(meshOf(wood, M.trestle));
  add(meshOf(white, M.pierPost));
  add(meshOf(ropes, M.ropeDark));
  add(meshOf(legs, M.trestle));
  // the glass: see-through (so it stays out of the merge)
  const gl = stripMesh([...glassTop, ...glassRail], C.glass);
  gl.material = glassM;
  gl.receiveShadow = false;
  ctx.live.add(gl);
}

// --- fences along the road over the islands ----------------------------------------------------
// white posts and a candy rail, alternately pink and mint, wherever a car would be fenced in
function fences(ctx) {
  const posts = [], pink = [], mint = [];
  for (const r of skyRoads) {
    for (const sd of [1, -1]) {
      const fenced = (p) => {
        if (p.deck || p.gap || p.x < SKY.x0 + 0.05) return false;
        const [x, , z] = sidePt(p, sd, p.hw + 0.35);
        return skyEdge(x, z) > 0 && !inPlaza(p, 0.6);
      };
      for (const [a, b] of runsOf(r, fenced)) {
        for (let i = a; i <= b; i += 8) { const p = r[i], [x, y, z] = sidePt(p, sd, p.hw + 0.1); beam(posts, x, y - 0.05, z, x, y + 0.48, z, 0.09); }
        for (let i = a; i < b; i += 16) ribbon(r, sd, 0.1, 0.3, 0.42, i, Math.min(b, i + 16), Math.floor(i / 16) % 2 ? pink : mint);
      }
    }
  }
  // and round the plaza and the trophy island's top (open inside), where no road comes in
  for (const [P, y] of [[SKY_PLAZA, SKY_ISLES[2].y + 0.06]]) {
    const R = P.r + 0.15, n = Math.round(R * 7);
    const at = (k) => { const a = (k / n) * Math.PI * 2; return [P.x + Math.cos(a) * R, P.z + Math.sin(a) * R]; };
    const open = (k) => { const [x, z] = at(k); return nearestSkyRoad(x, z).d < ROAD_W / 2 + 0.2; };
    for (let k = 0; k < n; k++) {
      if (open(k) || open(k + 1)) continue;
      const [x0, z0] = at(k), [x1, z1] = at(k + 1);
      if (k % 2 === 0) beam(posts, x0, y - 0.05, z0, x0, y + 0.48, z0, 0.09);
      (Math.floor(k / 3) % 2 ? pink : mint).push(x0, y + 0.3, z0, x1, y + 0.3, z1, x1, y + 0.42, z1, x0, y + 0.3, z0, x1, y + 0.42, z1, x0, y + 0.42, z0);
    }
  }
  ctx.group.add(meshOf(posts, M.post), stripMesh(pink, C.railPink), stripMesh(mint, C.railMint));
}

// --- the jump -----------------------------------------------------------------------------------
// a striped boost ramp up to the lip, the gap, and the landing ramp, both on legs into the cloud
function jump(ctx) {
  const J = SJUMP, top = [], stripes = [], sides = [], legs = [], arrows = [];
  for (const [a, b] of runsOf(skyJump, (p) => p.deck === 'ramp')) {
    for (let i = a; i < b; i += 4) (Math.floor(i / 4) % 2 ? stripes : top).push(...bandBy(skyJump, (p) => -p.dw, (p) => p.dw, 0.05, i, Math.min(b, i + 4)));
    // sides: down to the island, or a skirt over the cloud
    for (let i = a; i < b; i++) {
      const p = skyJump[i], q = skyJump[i + 1];
      for (const sd of [1, -1]) {
        const g = (o) => { const x = o.x + o.nx * sd * o.dw, z = o.z + o.nz * sd * o.dw; return [x, Math.max(Math.min(heightAt(x, z), o.y - 0.2), o.y - 0.9), z]; };
        const [px, py0, pz] = g(p), [qx, qy0, qz] = g(q);
        sides.push(px, py0, pz, qx, qy0, qz, qx, q.y + 0.05, qz, px, py0, pz, qx, q.y + 0.05, qz, px, p.y + 0.05, pz);
      }
    }
    for (let i = a + 6; i < b; i += 14) {
      const p = skyJump[i];
      if (heightAt(p.x, p.z) > p.y - 0.95) continue;
      for (const sd of [1, -1]) { const [x, , z] = sidePt(p, sd, p.dw - 0.2); beam(legs, x, p.y - 0.4, z, x, SKY.cloud - 0.4, z, 0.16); }
    }
  }
  // glowing chevrons up the boost ramp
  for (let s = J.up0 + 0.5; s < -0.3; s += 1.1) {
    const z = J.oz - s, y = J.base + J.h * (s - J.up0) / -J.up0 + 0.07;
    const sh = new THREE.Shape([new THREE.Vector2(-0.7, 0), new THREE.Vector2(0, 0.55), new THREE.Vector2(0.7, 0), new THREE.Vector2(0.7, 0.25), new THREE.Vector2(0, 0.8), new THREE.Vector2(-0.7, 0.25)]);
    const g = new THREE.ShapeGeometry(sh);
    g.rotateX(-Math.PI / 2); // (laid flat, pointing up the ramp, and tilted with it)
    g.rotateX(Math.atan2(J.h, -J.up0));
    g.translate(J.ox, y, z);
    arrows.push(g);
  }
  ctx.group.add(stripMesh(top, C.ramp), stripMesh(stripes, C.rampStripe), stripMesh(sides, C.rampSide), meshOf(legs, M.trestle));
  const ar = meshOf(arrows, arrowM, false);
  ctx.boostArrows = ar;
  ctx.live.add(ar);
  // pennants either side of the lip
  for (const sd of [1, -1]) {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 5), M.post);
    stick.position.y = 0.75;
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 3), sd > 0 ? M.rampStripe : M.railMint);
    flag.rotation.z = -Math.PI / 2;
    flag.position.set(0.3, 1.3, 0);
    g.add(stick, flag);
    ctx.place(shadowy(g), { x: J.ox + sd * 2.05, z: J.oz + 0.3, y: J.y - 0.1, yaw: Math.PI / 2 });
  }
}

// --- the airship, floating beside the jump --------------------------------------------------------
function airship(ctx) {
  const g = new THREE.Group();
  const env = mat('#fff4ea', { roughness: 0.7 }), band = mat('#ff9fbd', { roughness: 0.7 }), finM = mat('#8fd8c6'), gond = mat('#c48a5a'), win = glow.window;
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), env);
  body.scale.set(1.25, 1.25, 3.2);
  g.add(body);
  for (const z of [-1.6, 0, 1.6]) {
    const r = Math.sqrt(1 - (z / 3.2) ** 2) * 1.26;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.32, 16, 1, true), band);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = z;
    g.add(ring);
  }
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.9), finM);
    fin.position.set(0, 0, 2.75);
    fin.rotation.z = (k * Math.PI) / 2;
    fin.geometry.translate(0, 0.75, 0);
    g.add(fin);
  }
  const car = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 1.5), gond);
  car.position.set(0, -1.45, 0.1);
  g.add(car);
  for (const sd of [1, -1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.9), win);
    w.position.set(sd * 0.36, -1.42, 0.1);
    g.add(w);
    for (const z of [-0.5, 0.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), M.ropeDark); c.position.set(sd * 0.3, -1.0, z); c.rotation.z = sd * 0.25; g.add(c); }
  }
  shadowy(g);
  mergeGroup(g, 'airship'); // (one mesh per colour: it moves, so it isn't baked with the rest)
  const prop = new THREE.Group();
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.04), M.post); b.rotation.z = (k * Math.PI * 2) / 3; b.geometry.translate(0, 0.35, 0); prop.add(b); }
  prop.position.set(0, -1.45, 0.95);
  g.add(prop);
  mergeGroup(prop, 'airship-prop');
  const home = new THREE.Vector3(SJUMP.ox + 5.6, SJUMP.y + 3.4, SJUMP.oz - 4.2);
  g.position.copy(home);
  ctx.live.add(g);
  ctx.ticks.push((t) => {
    g.position.y = home.y + Math.sin(t * 0.7) * 0.25;
    g.position.x = home.x + Math.sin(t * 0.23) * 0.4;
    g.rotation.y = Math.sin(t * 0.19) * 0.12;
    g.rotation.z = Math.sin(t * 0.5) * 0.03;
    prop.rotation.z = t * 9;
  });
}

// --- the bouncy clouds under the jump: they catch a car that misses ----------------------------------
function bouncy(ctx) {
  const pink = mat('#ffe3ee', { roughness: 1, emissive: '#ffd6e6', emissiveIntensity: 0.3 });
  const pads = [];
  for (const [s, t, r] of [[1.6, -1.2, 1.5], [4.2, 0.9, 1.7], [6.6, -0.6, 1.4], [3.0, 3.2, 1.2], [3.6, -3.4, 1.2]]) {
    const x = SJUMP.ox - t, z = SJUMP.oz - s;
    const m = new THREE.Mesh(puffs(ctx.rand, 5, r * 0.7, r * 0.8), pink);
    m.position.set(x, cloudTop(x, z) + 0.25, z);
    m.receiveShadow = true;
    ctx.live.add(m);
    pads.push({ m, x, z, t0: -99, hit: false });
  }
  ctx.bounce = (x, z) => { for (const p of pads) if (Math.hypot(p.x - x, p.z - z) < 4) p.hit = true; };
  ctx.ticks.push((t) => {
    for (const p of pads) {
      if (p.hit) { p.t0 = t; p.hit = false; }
      const w = t - p.t0 < 3 ? Math.sin((t - p.t0) * 14) * Math.exp(-(t - p.t0) * 3) * 0.35 : 0;
      p.m.scale.set(1 + w * 0.6, 1 - w + Math.sin(t * 1.3 + p.x) * 0.03, 1 + w * 0.6);
    }
  });
}

// --- signs ------------------------------------------------------------------------------------------
export function signTex(lines, w, h, { bg = '#fff6ea', fg = '#e2637f', edge = '#8fd8c6' } = {}) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  const e = Math.max(10, c.height * 0.07);
  g.strokeStyle = edge; g.lineWidth = e; g.strokeRect(e / 2 + 4, e / 2 + 4, c.width - e - 8, c.height - e - 8);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const two = lines.length > 1;
  lines.forEach((t, k) => {
    g.font = `600 ${Math.round(c.height * (k ? 0.24 : two ? 0.42 : 0.56))}px Fredoka, "Trebuchet MS", sans-serif`;
    g.fillText(t, c.width / 2, c.height * (!two ? 0.54 : k ? 0.75 : 0.38), c.width * 0.9);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function signBoard(lines, w, h, opts) {
  const face = new THREE.MeshStandardMaterial({ map: signTex(lines, w, h, opts), roughness: 0.6 });
  const back = M.post;
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), [back, back, back, back, face, face]);
}
// a point on a road: beside sample i, sd * off from its middle, facing along it
const along = (r, i, sd = 0, off = 0) => { const p = r[i]; return { x: p.x + p.nx * sd * off, z: p.z + p.nz * sd * off, y: p.y, yaw: Math.atan2(-p.tz, p.tx) }; };
const nearIx = (r, x, z) => { let b = 0, bd = Infinity; r.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };

// an arch over the road (two posts and a sign across), facing along it
function archOver(ctx, r, i, lines, { postM = M.pierPost, opts, bulbs = true, h = 2.5 } = {}) {
  const at = along(r, i), p = r[i], half = p.hw + 0.35;
  const g = new THREE.Group();
  for (const sd of [1, -1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), postM);
    post.position.set(0, h / 2, sd * half);
    g.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), M.railPink);
    cap.position.set(0, h + 0.1, sd * half);
    g.add(cap);
  }
  const sign = signBoard(lines, half * 2 + 0.3, 1.0, opts);
  sign.rotation.y = Math.PI / 2;
  sign.position.set(0, h - 0.2, 0);
  g.add(sign);
  if (bulbs) for (let k = 0; k <= 8; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), glow.lamp);
    b.position.set(0.07, h + 0.22, -half + (2 * half * k) / 8);
    g.add(b);
    const b2 = b.clone(); b2.position.x = -0.07; g.add(b2);
  }
  // (the sign faces both ways: it's a box)
  ctx.place(shadowy(g), { x: at.x, z: at.z, y: p.y - 0.02, yaw: at.yaw });
  return g;
}

// --- the entries --------------------------------------------------------------------------------------
function entries(ctx) {
  // the harbor's end: an arch onto the pier, lamp posts with round lanterns along it, and life rings
  const [k0, k1] = sky.runs[0];
  archOver(ctx, sky, k0 - 6, ['SKY FAIR', 'over the clouds →'], { opts: { fg: '#e2637f', edge: '#9fd7f0' } });
  for (let i = k0 + 8; i < k1; i += 16) for (const sd of [1, -1]) {
    if ((i / 16 + (sd > 0 ? 0 : 1)) % 2 < 1) continue;
    const at = along(sky, i, sd, sky[i].hw + 0.05);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), M.pierPost);
    pole.position.y = 0.75;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow.lamp);
    bulb.position.y = 1.6;
    g.add(pole, bulb);
    ctx.place(shadowy(g), { x: at.x, z: at.z, y: at.y, yaw: at.yaw });
  }
  {
    const i = Math.round((k0 + k1) / 2), at = along(sky, i, 1, sky[i].hw + 0.06);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 14), M.rampStripe);
    ring.position.set(at.x, at.y + 0.42, at.z);
    ring.rotation.y = at.yaw;
    ctx.group.add(ring);
  }
  // the desert's end: a signpost where the trestle road leaves the rally road, and bunches of
  // balloons tied along the trestle (holding it up, more or less)
  {
    const i = sky.length - 34, at = along(sky, i, -1, sky[i].hw + 0.9);
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), M.trestle);
    post.position.y = 0.8;
    const sign = signBoard(['SKY FAIR', 'up the trestle'], 1.6, 0.8, { bg: '#fff1dc', fg: '#c0573e', edge: '#e9a15a' });
    sign.position.y = 1.5;
    g.add(post, sign);
    ctx.place(shadowy(g), { x: at.x, z: at.z, y: heightAt(at.x, at.z) - 0.04, yaw: at.yaw + Math.PI / 2 }, 0.3);
  }
  const [t0, t1] = sky.runs[5];
  for (let i = t0 + 8, n = 0; i < t1; i += 18, n++) balloonBunch(ctx, along(sky, i, n % 2 ? 1 : -1, sky[i].hw + 0.05), 0.62);
}

// party balloons: a bunch on strings
const BALLOON = ['#ff8fb1', '#ffd36b', '#8fd8c6', '#a9c8ff', '#d7b2ff', '#ffb38a'].map((c) => mat(c, { roughness: 0.35 }));
const balloonGeo = new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.2, 1);
function balloonBunch(ctx, at, y0 = 0, n = 4) {
  const g = new THREE.Group();
  g.position.set(at.x, at.y + y0, at.z);
  const tops = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + ctx.rand(), r = 0.18 + ctx.rand() * 0.12, h = 1.1 + ctx.rand() * 0.5;
    const b = new THREE.Mesh(balloonGeo, BALLOON[Math.floor(ctx.rand() * BALLOON.length)]);
    b.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, h, 3), M.post);
    str.position.set(Math.cos(a) * r * 0.5, h / 2, Math.sin(a) * r * 0.5);
    str.rotation.set(Math.sin(a) * r * 0.5, 0, -Math.cos(a) * r * 0.5);
    g.add(b, str);
    tops.push(b);
  }
  g.rotation.set((ctx.rand() - 0.5) * 0.12, 0, (ctx.rand() - 0.5) * 0.12);
  ctx.group.add(g); // (baked in with the rest)
  return g;
}

// --- the fair ---------------------------------------------------------------------------------------
const fairY = SKY_ISLES[2].y + 0.06;
const WHEEL = { x: 95.4, z: -63.4 };
function carousel(ctx, x, z) {
  const g = new THREE.Group(), spin = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.8, 0.25, 16), M.plaza);
  base.position.y = 0.12;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.12, 16), M.railPink);
  deck.position.y = 0.3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 10), M.post);
  pole.position.y = 1.4;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 0.9, 16), M.railMint);
  roof.position.y = 2.75;
  const stripes = new THREE.Mesh(new THREE.ConeGeometry(1.97, 0.9, 16, 1, true, 0, Math.PI / 8), M.post);
  stripes.position.y = 2.76;
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 4), M.rampStripe);
  flag.position.y = 3.4;
  spin.add(deck, pole, roof, stripes, flag);
  for (let k = 2; k < 16; k += 2) { const s2 = stripes.clone(); s2.rotation.y = (k * Math.PI) / 8; spin.add(s2); }
  // the ponies, going up and down on their poles
  const ponies = [];
  const ponyM = [M.post, mat('#ffd6e6'), mat('#d9f1ff'), mat('#fff0b8')];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, px = Math.cos(a) * 1.15, pz = Math.sin(a) * 1.15;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 4), M.plazaStar);
    rod.position.set(px, 1.35, pz);
    const pony = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.26, 0.18), ponyM[k % 4]);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.16), ponyM[k % 4]);
    head.position.set(0.3, 0.18, 0);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.17), M.rampStripe);
    mane.position.set(0.2, 0.22, 0);
    for (const [lx, lz] of [[0.2, 0.06], [0.2, -0.06], [-0.2, 0.06], [-0.2, -0.06]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), ponyM[k % 4]); l.position.set(lx, -0.2, lz); l.rotation.z = lx > 0 ? -0.4 : 0.4; pony.add(l); }
    pony.add(body, head, mane);
    pony.position.set(px, 1.0, pz);
    pony.rotation.y = -a - Math.PI / 2;
    spin.add(rod);
    ponies.push(pony);
  }
  g.add(base, spin);
  shadowy(g);
  mergeGroup(spin, 'carousel');
  mergeGroup(g, 'carousel-base');
  ponies.forEach((p) => { shadowy(p); mergeGroup(p, 'pony'); spin.add(p); });
  g.position.set(x, fairY - 0.05, z);
  ctx.live.add(g);
  ctx.taken.push([x, z, 1.7]);
  ctx.ticks.push((t) => { spin.rotation.y = t * 0.6; ponies.forEach((p, k) => (p.position.y = 1.0 + Math.sin(t * 2.4 + k * 1.3) * 0.18)); });
}

function ferrisWheel(ctx, x, z, y) {
  const g = new THREE.Group(), wheel = new THREE.Group();
  const R = 2.7, H = R + 0.9;
  for (const sd of [1, -1]) {
    for (const lean of [0.55, -0.55]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, H + 0.3, 0.14), M.post); leg.position.set(lean, H / 2, sd * 0.45); leg.rotation.z = -lean * 0.55; g.add(leg); }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 6, 36), sd > 0 ? M.railPink : M.railPink);
    rim.position.z = sd * 0.32;
    wheel.add(rim);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 10), M.plazaStar);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  for (let k = 0; k < 12; k++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, R, 0.05), M.post);
    sp.geometry.translate(0, R / 2, 0);
    sp.rotation.z = (k / 12) * Math.PI * 2;
    wheel.add(sp);
  }
  const lights = [];
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), glow.lamp); b.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.4); wheel.add(b); lights.push(b); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 1.4), M.plaza);
  base.position.y = 0.1;
  g.add(base);
  shadowy(g);
  mergeGroup(g, 'wheel-stand');
  shadowy(wheel);
  mergeGroup(wheel, 'wheel');
  // the cars (one mesh each: a tub with a canopy, hanging from the rim)
  const cars = [];
  const carGeo = (() => {
    const tub = new THREE.CylinderGeometry(0.32, 0.26, 0.32, 8).translate(0, -0.42, 0).toNonIndexed();
    const hood = new THREE.SphereGeometry(0.34, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.1, 0).toNonIndexed();
    const hang = new THREE.CylinderGeometry(0.02, 0.02, 0.3, 3).translate(0, -0.05, 0).toNonIndexed();
    for (const q of [tub, hood, hang]) { q.deleteAttribute('uv'); }
    return mergeGeometries([tub, hood, hang], false);
  })();
  for (let k = 0; k < 8; k++) {
    const c = new THREE.Mesh(carGeo, BALLOON[k % BALLOON.length]);
    c.castShadow = true;
    wheel.add(c);
    cars.push([c, (k / 8) * Math.PI * 2]);
  }
  wheel.position.y = H;
  g.add(wheel);
  g.position.set(x, y, z);
  g.rotation.y = 0.5;
  ctx.live.add(g);
  ctx.taken.push([x, z, 1.4]);
  ctx.ticks.push((t) => {
    const a = t * 0.22;
    wheel.rotation.z = a;
    for (const [c, a0] of cars) { c.position.set(Math.cos(a0) * R, Math.sin(a0) * R, 0); c.rotation.z = -a; }
  });
}

function clockTower(ctx, x, z) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 1.1), mat('#fbe3c8'));
  shaft.position.y = 1.7;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 1.22), M.railMint);
  band.position.y = 3.0;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.1, 1.25), mat('#fff6ea'));
  top.position.y = 3.95;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.4, 4), M.rampStripe);
  roof.position.y = 5.2;
  roof.rotation.y = Math.PI / 4;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), M.plazaStar);
  ball.position.y = 6.0;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 1.14), M.plank2);
  door.position.y = 0.38;
  g.add(shaft, band, top, roof, ball, door);
  const hands = [];
  for (let k = 0; k < 4; k++) {
    if (k === 2 || k === 3) continue; // (the faces towards the board's front and its right: the ones you see)
    const face = new THREE.Group();
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), glow.window);
    dial.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 4, 16), M.plazaStar);
    const hr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.02), M.ropeDark); hr.geometry.translate(0, 0.11, 0); hr.position.z = 0.04;
    const mn = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.02), M.ropeDark); mn.geometry.translate(0, 0.17, 0); mn.position.z = 0.05;
    face.add(dial, rim, hr, mn);
    face.position.y = 3.95;
    const a = (k * Math.PI) / 2;
    face.position.x = Math.sin(a) * 0.64; face.position.z = Math.cos(a) * 0.64;
    face.rotation.y = a;
    g.add(face);
    hands.push([hr, mn]);
  }
  shadowy(g);
  g.position.set(x, fairY - 0.05, z);
  const handsOnly = hands.flat();
  handsOnly.forEach((h) => (h.userData.live = true)); // (the hands turn; the rest is baked in)
  ctx.group.add(g);
  ctx.taken.push([x, z, 0.9]);
  ctx.ticks.push((t) => hands.forEach(([hr, mn]) => { mn.rotation.z = -t * 0.5; hr.rotation.z = -t * 0.5 / 12 - 1; }));
}

// a round pavilion with a striped dome, or a bandstand (open, on posts, with a little band)
function pavilion(ctx, x, z, { open = false, wall = '#d9f1ff', dome = M.railPink, r = 1.15 } = {}) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.15, r + 0.2, 0.3, 12), M.plaza);
  floor.position.y = 0.15;
  g.add(floor);
  if (open) {
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), M.post); p.position.set(Math.cos(a) * r, 1.0, Math.sin(a) * r); g.add(p); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 4, 16), M.post);
    rail.rotation.x = Math.PI / 2; rail.position.y = 0.6;
    g.add(rail);
    // the band: three little players in bright coats
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.4, p = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.4, 8), BALLOON[k]); b.position.y = 0.5; const h = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat('#ffd9b8')); h.position.y = 0.8; const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8), M.ropeDark); hat.position.y = 0.92; p.add(b, h, hat); p.position.set(Math.cos(a) * 0.45, 0.2, Math.sin(a) * 0.45); g.add(p); }
  } else {
    const walls = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.3, 12), mat(wall));
    walls.position.y = 0.95;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), M.plank2);
    door.position.set(r - 0.05, 0.7, 0);
    const win = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.01, r + 0.01, 0.22, 12, 1, true), glow.window);
    win.position.y = 1.2;
    g.add(walls, door, win);
  }
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.25, r + 0.25, 0.12, 12), M.post);
  eave.position.y = 1.72;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r + 0.18, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), dome);
  cap.position.y = 1.76;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6), M.plazaStar);
  tip.position.y = 1.76 + r + 0.35;
  g.add(eave, cap, tip);
  ctx.place(shadowy(g), { x, z, y: fairY - 0.05, yaw: Math.atan2(-(SKY_PLAZA.z - z), SKY_PLAZA.x - x) }, r + 0.3);
}

// cotton-candy trees: a stick and two or three puffs in a pastel colour
const CANDY = ['#ffc4dc', '#c9f0e2', '#e5d4ff', '#fff0b8'].map((c) => mat(c, { roughness: 0.95 }));
function candyTree(ctx, x, z, y, s = 1) {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.9 * s, 5), M.plank2);
  stick.position.y = 0.45 * s;
  g.add(stick);
  const m = CANDY[Math.floor(ctx.rand() * CANDY.length)];
  for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry((0.5 - k * 0.1) * s, 1), m); p.position.set((ctx.rand() - 0.5) * 0.4 * s, (1.0 + k * 0.32) * s, (ctx.rand() - 0.5) * 0.4 * s); g.add(p); }
  ctx.place(shadowy(g), { x, z, y: y - 0.04, yaw: ctx.rand() * 6 }, 0.45 * s);
  breakable(ctx, g, 'tree');
}
function scatterIsles(ctx) {
  const roads = (x, z) => nearestSkyRoad(x, z).d - ROAD_W / 2;
  for (const k of SKY_ISLES) {
    const n = Math.round(k.rx * k.rz * 0.32);
    for (let j = 0, got = 0; j < n * 8 && got < n; j++) {
      const x = k.x + (ctx.rand() * 2 - 1) * k.rx, z = k.z + (ctx.rand() * 2 - 1) * k.rz;
      const { q, isle } = skyIsle(x, z);
      if (isle !== k || q > 0.8 || roads(x, z) < 1.4 || !ctx.free(x, z, 0.7) || Math.hypot(x - SKY_PLAZA.x, z - SKY_PLAZA.z) < SKY_PLAZA.r + 1 || Math.hypot(x - SKY_SECRET.x, z - SKY_SECRET.z) < SKY_SECRET.r + 0.6 || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 3.4) continue;
      if (x < SKY.x0 + 1 || x > SKY.x1 - 0.6) continue;
      candyTree(ctx, x, z, heightAt(x, z), 0.8 + ctx.rand() * 0.5);
      got++;
    }
  }
}

// a waterfall off an island's rim, down into the cloud (a ribbon of water, with spray at its foot)
function waterfall(ctx, isle, th) {
  const c = Math.cos(isle.a), s = Math.sin(isle.a);
  // (out along the angle until the rim)
  let f = 0.6;
  const pt = (f) => { const u = Math.cos(th) * isle.rx * f, v = Math.sin(th) * isle.rz * f; return [isle.x + u * c + v * s, isle.z - u * s + v * c]; };
  while (f < 1.3 && skyIsle(...pt(f)).q < 0.98) f += 0.02;
  const [x, z] = pt(f - 0.04), [ox, oz] = pt(f + 0.12);
  const dx = ox - x, dz = oz - z, L = Math.hypot(dx, dz);
  const top = isle.y + 0.02, bot = SKY.cloud - 0.2;
  const g = new THREE.Group();
  const waterM = new THREE.MeshStandardMaterial({ color: '#bfe9ff', emissive: '#9fdcff', emissiveIntensity: 0.2, transparent: true, opacity: 0.8, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.7, top - bot, 1, 6), waterM);
  fall.position.set(0, (top + bot) / 2, 0.25);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), waterM);
  lip.position.set(0, top + 0.01, 0);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), waterM);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, top + 0.03, -0.45);
  g.add(fall, lip, pool);
  {
    // (the water in one mesh)
    const parts = [fall, lip, pool].map((m) => { m.updateMatrix(); const q = m.geometry.toNonIndexed(); q.deleteAttribute('uv'); return q.applyMatrix4(m.matrix); });
    g.remove(fall, lip, pool);
    g.add(new THREE.Mesh(mergeGeometries(parts, false), waterM));
  }
  const spray = new THREE.Mesh(puffs(ctx.rand, 4, 0.5, 0.45), cloudM);
  spray.position.set(0, cloudTop(ox, oz) + 0.1, 0.35);
  g.add(spray);
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(dx / L, dz / L);
  ctx.live.add(g);
  ctx.ticks.push((t) => { waterM.opacity = 0.74 + Math.sin(t * 5) * 0.06; spray.scale.setScalar(1 + Math.sin(t * 3) * 0.06); });
}

// a hot-air balloon, tethered, rising and sinking slowly (the balloon lift)
function hotAirBalloon(ctx, x, z, y0, range, colors) {
  const g = new THREE.Group();
  const env = new THREE.Group();
  for (let k = 0; k < 8; k++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(1.0, 6, 10, (k / 8) * Math.PI * 2, Math.PI / 4), mat(colors[k % colors.length], { roughness: 0.7 }));
    seg.scale.set(1, 1.15, 1);
    env.add(seg);
  }
  env.position.y = 2.2;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 0.5, 8), mat(colors[0]));
  neck.position.y = 1.0;
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.38, 8), M.plank);
  basket.position.y = 0.0;
  g.add(env, neck, basket);
  for (const [a, b] of [[0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 3), M.ropeDark); r.position.set(a, 0.55, b); g.add(r); }
  shadowy(g);
  mergeGroup(g, 'balloon');
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), glow.lantern);
  flame.position.y = 0.75;
  g.add(flame);
  g.position.set(x, y0, z);
  ctx.live.add(g);
  // (its tether, down to a peg on the island)
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 3), M.ropeDark);
  ctx.live.add(tether);
  const peg = new THREE.Vector3(x - 0.6, heightAt(x - 0.6, z + 0.4), z + 0.4);
  const ph = ctx.rand() * 6;
  ctx.ticks.push((t) => {
    g.position.y = y0 + range * (0.5 + 0.5 * Math.sin(t * 0.35 + ph));
    g.rotation.y = t * 0.1;
    const top = new THREE.Vector3(x, g.position.y - 0.2, z), mid = top.clone().add(peg).multiplyScalar(0.5);
    tether.position.copy(mid);
    tether.scale.y = top.distanceTo(peg);
    tether.lookAt(top); tether.rotateX(Math.PI / 2);
    flame.scale.setScalar(0.8 + 0.3 * Math.abs(Math.sin(t * 7 + ph)));
  });
}

// the hidden trophy: on its island, off the secret path. Driving up to it sets off confetti.
function trophy(ctx) {
  const g = new THREE.Group();
  const gold = mat('#ffd36b', { metalness: 0.6, roughness: 0.3, emissive: '#ffb84a', emissiveIntensity: 0.15 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.45, 10), M.post);
  plinth.position.y = 0.22;
  const cup = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.12, 0.42, 12), gold);
  bowl.position.y = 0.32;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.2, 8), gold);
  stem.position.y = 0.05;
  for (const sd of [1, -1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 5, 10, Math.PI), gold); h.position.set(sd * 0.3, 0.36, 0); h.rotation.z = sd > 0 ? -Math.PI / 2 : Math.PI / 2; cup.add(h); }
  cup.add(bowl, stem);
  cup.position.y = 0.55;
  g.add(plinth, cup);
  const y = heightAt(SKY_SECRET.x, SKY_SECRET.z);
  g.position.set(SKY_SECRET.x, y - 0.03, SKY_SECRET.z);
  shadowy(g);
  ctx.live.add(g);
  // (a little sparkle over it)
  const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), glow.lamp);
  ctx.live.add(spark);
  ctx.secret = { cup, found: false, spin: 0, y };
  ctx.ticks.push((t) => { spark.position.set(SKY_SECRET.x + Math.cos(t * 2) * 0.45, y + 1.4 + Math.sin(t * 3) * 0.15, SKY_SECRET.z + Math.sin(t * 2) * 0.45); spark.rotation.y = t * 3; });
}

function fair(ctx) {
  // the finish arch where the road comes into the fair, the rides and buildings round the plaza
  archOver(ctx, sky, nearIx(sky, 98.7, -21.9), ['★ SKY FAIR ★', 'welcome, racers!'], { opts: { fg: '#e2637f', edge: '#ffd36b' }, h: 2.7 });
  carousel(ctx, 90.6, -26.4);
  pavilion(ctx, 103.4, -29.0, { open: true, dome: M.railMint, r: 1.2 }); // the bandstand
  clockTower(ctx, 102.7, -34.4);
  pavilion(ctx, 103.7, -24.4, { wall: '#d9f1ff', dome: M.railPink, r: 1.0 });
  // (the little pavilion south-west of the plaza made way for the candy tent garage: see garages.js)
  ferrisWheel(ctx, WHEEL.x, WHEEL.z, SKY_ISLES[4].y + 0.04);
  // balloons round the plaza (not on its ways in and out)
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.2, x = SKY_PLAZA.x + Math.cos(a) * (SKY_PLAZA.r + 0.45), z = SKY_PLAZA.z + Math.sin(a) * (SKY_PLAZA.r + 0.45);
    if (nearestSkyRoad(x, z).d < ROAD_W / 2 + 0.5) continue;
    balloonBunch(ctx, { x, z, y: heightAt(x, z) }, 0, 3); // (outside the plaza's fence: nothing to bump into)
  }
  // waterfalls off a few islands, and the balloon lift by the trestle
  waterfall(ctx, SKY_ISLES[4], 2.6);
  waterfall(ctx, SKY_ISLES[0], 2.3);
  waterfall(ctx, SKY_ISLES[2], 0.3);
  waterfall(ctx, SKY_ISLES[6], 1.2);
  hotAirBalloon(ctx, 86.2, -60.4, 4.5, 2.2, ['#ff8fb1', '#fff6ea', '#ffd36b', '#fff6ea']);
  hotAirBalloon(ctx, 104.2, -14.0, 7.5, 1.4, ['#8fd8c6', '#fff6ea', '#a9c8ff', '#fff6ea']);
  trophy(ctx);
  scatterIsles(ctx);
}

// What the fair does when you visit: confetti and a hello under the finish arch, fireworks over the
// fair at dusk, and the hidden trophy
function attachFair(ctx) {
  const arch = nearIx(sky, 98.7, -21.9);
  let world = null, fireT = 2, welcomed = false;
  ctx.attach = (w) => (world = w);
  ctx.life = {
    tick(dt, carPos, t, dusk) {
      if (!world) return;
      const on = world.drive.on;
      if (on && !welcomed && Math.hypot(carPos.x - sky[arch].x, carPos.z - sky[arch].z) < 1.6) {
        welcomed = true;
        world.showToast('🎡 Welcome to the Sky Fair!', 2600);
        world.fx.confettiBurst(sky[arch].x, carPos.y + 2.6, sky[arch].z, 90);
      }
      if (on && Math.hypot(carPos.x - sky[arch].x, carPos.z - sky[arch].z) > 30) welcomed = false;
      const sec = ctx.secret;
      if (on && !sec.found && Math.hypot(carPos.x - SKY_SECRET.x, carPos.z - SKY_SECRET.z) < 3.0) {
        sec.found = true;
        world.showToast('🏆 Secret found: the hidden trophy island!', 3200);
        world.fx.confettiBurst(SKY_SECRET.x, sec.y + 2.0, SKY_SECRET.z, 140);
      }
      if (sec.found && sec.spin < 6.28 * 3) { sec.spin += dt * 6; sec.cup.rotation.y = sec.spin; sec.cup.position.y = 0.55 + Math.sin(Math.min(sec.spin, 6.28 * 3) / 6) * 0.25; }
      if (dusk > 0.6) {
        fireT -= dt;
        if (fireT < 0) {
          fireT = 3.5 + Math.random() * 4;
          const x = 94 + Math.random() * 7, z = -32 + Math.random() * 8;
          world.fx.firework(x, fairY + 1, z, 0);
          if (Math.random() < 0.5) world.fx.firework(x + 1.5, fairY + 1, z - 1.2, 0.35);
        }
      }
    },
  };
}

// anything already standing in the sky road's way (a tree by the harbor's corner, a cactus in the
// desert's gap) is taken away, with its footprint
export function clearSkyWay(ctxs) {
  const box = new THREE.Box3(), size = new THREE.Vector3();
  for (const c of ctxs) {
    for (const o of [...c.group.children]) {
      if (o.position.x < 74) continue;
      const n = nearestSkyRoad(o.position.x, o.position.z);
      if (n.d > ROAD_W / 2 + 0.7) continue;
      box.setFromObject(o).getSize(size);
      if (Math.max(size.x, size.z) > 3) continue;
      c.group.remove(o);
    }
    for (let k = c.taken.length - 1; k >= 0; k--) {
      const [x, z, r] = c.taken[k];
      if (x > 74 && nearestSkyRoad(x, z).d < ROAD_W / 2 + 0.2 + r) c.taken.splice(k, 1);
    }
  }
}

export function buildSky() {
  const ctx = makeContext(2207);
  ctx.live = new THREE.Group(); // (things that move, or are see-through: kept out of the merge)
  billows(ctx);
  roadSurface(ctx);
  decks(ctx);
  fences(ctx);
  jump(ctx);
  airship(ctx);
  bouncy(ctx);
  entries(ctx);
  fair(ctx);
  attachFair(ctx);
  mergeGroup(ctx.group, 'sky-fair');
  ctx.group.add(ctx.live);
  ctx.setTime = (t) => { if (ctx.boostArrows) ctx.boostArrows.material.emissiveIntensity = 0.6 + 1.4 * t; };
  return ctx;
}
