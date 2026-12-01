import * as THREE from 'three';
import { P } from './palette.js';
import {
  summit, desertUp, DESERT_UP, SNOW_ROAD, DESERT, PLAZA, VOLC, LAVA, LAVA_RIVERS, ISLAND, ROAD_W,
  volcRho, coneH, riverDist, heightAt, nearestRoad, volcSpill, streamDist, ravineDist, mesaHeight, inIsland,
} from './terrain.js';
import { mat, shadowy, makeContext, rock } from './props.js';
import { woodSign, canvasMat } from './ridge.js';
import { mergeGroup } from './bake.js';
import { breakable } from './breakables.js';

// Lava Island: the jungle road comes over a little stone bridge, under a gate, across the island's
// flat north end and spirals up round a big cute volcano to a summit plaza on its shoulder, with a
// podium, the photo spot and (in main.js) the Buy button and confetti. Lava all round in the moat,
// lava rivers down the cone (the road crosses them on little bridges), smoke puffs from the crater,
// and lava lanterns along the road so it's always easy to see, even at dusk. On the far side the
// desert road forks off over the moat to the east edge, where the desert canyon carries on.

const basaltM = P.basalt.map((c) => mat(c)), basaltLight = mat(P.basaltLight), ashM = mat(P.ash), ashLight = mat(P.ashLight);
const paveM = mat('#eadfcb', { roughness: 0.85 }), paveLine = mat('#ffffff', { roughness: 0.7 });

// smoke and steam fade out when the camera comes close, so a puff never blocks the view of the car
const _cam = new THREE.Vector3();
function fadeNearCamera(m) {
  m.userData.a = 0;
  m.onBeforeRender = (renderer, scene, camera) => {
    const d = _cam.setFromMatrixPosition(camera.matrixWorld).distanceTo(m.position);
    const k = Math.min(1, Math.max(0, (d - 5) / 6));
    m.material.opacity = m.userData.a * k * k;
  };
}

// --- Lava: a flowing, glowing texture (it isn't lit: it glows by itself, day and night) ---------------
function lavaTexture(size = 128, seed = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  c.fillStyle = P.lava;
  c.fillRect(0, 0, size, size);
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // hot bright blobs (drawn wrapped round the edges, so it tiles)
  for (let k = 0; k < 26; k++) {
    const x = r() * size, y = r() * size, rad = 6 + r() * 18;
    for (const [ox, oy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      g.addColorStop(0, k % 3 ? P.lavaHot : '#fff1a8');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      c.fillStyle = g;
      c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
  // dark crust cracks
  c.strokeStyle = '#b23a1c';
  c.lineWidth = 2;
  for (let k = 0; k < 9; k++) {
    let x = r() * size, y = r() * size;
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; c.lineTo(x, y); }
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const glowM = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, flatShading: true, roughness: 0.5 });
const emberM = glowM(P.lava, 1.8), hotM = glowM(P.lavaHot, 2.0);

// a ribbon along a line of points, `w` wide, its texture running along it
function ribbon(pts, w, material, vScale = 0.5) {
  const pos = [], uv = [], idx = [];
  let v = 0;
  pts.forEach((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    const nx = -tz / l, nz = tx / l, hw = (typeof w === 'function' ? w(k) : w) / 2;
    if (k) v += Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z) * vScale;
    pos.push(p.x + nx * hw, p.y, p.z + nz * hw, p.x - nx * hw, p.y, p.z - nz * hw);
    uv.push(0, v, 1, v);
    if (k) { const o = (k - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}
const volcAt = (rho, th) => [VOLC.x + VOLC.ax * rho * Math.cos(th), VOLC.z + VOLC.az * rho * Math.sin(th)];

function lavaSeaAndRivers(ctx) {
  const seaTex = lavaTexture(128, 7);
  seaTex.repeat.set(5, 10);
  const seaM = new THREE.MeshBasicMaterial({ map: seaTex });
  const W = ISLAND.x1 - ISLAND.x0 - 0.5, D = ISLAND.z1 - ISLAND.z0 - 0.5;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(W, D), seaM);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set((ISLAND.x0 + ISLAND.x1) / 2, LAVA.y, (ISLAND.z0 + ISLAND.z1) / 2);
  sea.name = 'lava-sea';
  sea.receiveShadow = false;
  ctx.group.add(sea);
  // the rivers down the cone: from the crater's rim, along their channels, down into the moat (under
  // the road where they cross it: the little bridges are built below)
  const flowTex = lavaTexture(64, 3);
  flowTex.repeat.set(1, 1);
  const flowM = new THREE.MeshBasicMaterial({ map: flowTex, side: THREE.DoubleSide });
  for (const a of LAVA_RIVERS) {
    const pts = [];
    for (let rho = VOLC.crater + 0.015; rho < 1.2; rho += 0.012) {
      const [x, z] = volcAt(rho, a);
      const nr = nearestRoad(x, z);
      let y = heightAt(x, z) + 0.1;
      if (nr.p.lava && nr.d < ROAD_W / 2 + 0.75) y = Math.min(y, nr.p.y - 0.35); // (under the road)
      pts.push({ x, y: Math.max(y, LAVA.y + 0.02), z });
    }
    const m = ribbon(pts, (k) => 0.7 + 0.35 * (k / pts.length), flowM, 0.35);
    m.name = 'lava-river';
    ctx.group.add(m);
  }
  // the crater's lava pool, and a few bubbles in it and the moat
  const cy = LAVA.plain + coneH(0) + 0.28;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ map: flowTex }));
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(VOLC.ax * VOLC.crater * 0.82, VOLC.az * VOLC.crater * 0.82, 1);
  pool.position.set(VOLC.x, cy, VOLC.z);
  pool.name = 'lava-pool';
  ctx.group.add(pool);
  const bubbles = [];
  const spots = [[VOLC.x + 0.4, cy, VOLC.z - 0.5], [VOLC.x - 0.6, cy, VOLC.z + 0.8], [15.0, LAVA.y, -52], [14.6, LAVA.y, -64], [33.6, LAVA.y, -72], [22, LAVA.y, -81.6], [33.2, LAVA.y, -42.6], [14.4, LAVA.y, -41.6]];
  spots.forEach(([x, y, z], k) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), hotM);
    b.position.set(x, y, z);
    b.name = 'lava-bubble';
    ctx.group.add(b);
    bubbles.push({ b, k });
  });
  ctx.ticks.push((t) => {
    seaTex.offset.set(t * 0.012, t * 0.02);
    flowTex.offset.set(0, -t * 0.25);
    bubbles.forEach(({ b, k }) => { const u = (t * 0.45 + k * 0.37) % 1; b.scale.setScalar(u < 0.8 ? 0.3 + u : 0.01); });
  });
  return { seaM, flowM };
}

// --- The crater's smoke: soft puffs that rise, swell and fade --------------------------------------
function smoke(ctx) {
  const puffs = [];
  const top = LAVA.plain + coneH(VOLC.crater) + 0.2;
  for (let k = 0; k < 8; k++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: '#efe6ea', flatShading: true, transparent: true, opacity: 0.8, depthWrite: false }));
    m.name = 'smoke';
    fadeNearCamera(m);
    ctx.group.add(m);
    puffs.push(m);
  }
  ctx.ticks.push((t) => puffs.forEach((m, k) => {
    const u = (t / 9 + k / puffs.length) % 1;
    // (drifting off away from the plaza, so they don't hang over the photo spot)
    m.position.set(VOLC.x + Math.sin(t * 0.3 + k) * 0.4 + u * 1.2, top + u * 4.6, VOLC.z + Math.cos(t * 0.25 + k * 2) * 0.4 - u * 1.4);
    m.scale.setScalar(0.5 + u * 1.3);
    m.rotation.set(t * 0.2 + k, t * 0.15, 0);
    m.userData.a = 0.7 * Math.min(1, u * 8) * (1 - u);
  }));
  // the crater's glow lights the island at dusk (and the lava's own lights round the moat)
  // (this one isn't in the lamp pool: it's always on at dusk, so the whole cone glows warm)
  const light = new THREE.PointLight('#ff7a2a', 0, 32, 1);
  light.position.set(VOLC.x, top + 3.2, VOLC.z);
  light.visible = false;
  ctx.group.add(light);
  ctx.craterLight = light;
  for (const [x, z, d] of [[14.8, -50, 9], [14.2, -61, 9], [14.8, -73, 9], [23.5, -81.6, 9], [33.6, -76, 9], [33.8, -58, 9], [33, -42.4, 9], [15.5, -41.2, 9]]) {
    const l = new THREE.PointLight('#ff8a3a', 0, d, 1.4);
    l.position.set(x, LAVA.y + 0.9, z);
    ctx.group.add(l);
    ctx.lights.push(l);
  }
}

// --- Bridges: the stone bridge in from the jungle and over the moat to the desert road, and the
// little ones over the lava rivers ----------------------------------------------------------------
function spanRuns(r) {
  const runs = [];
  for (let k = 0; k < r.length; k++) {
    if (!r[k].span) continue;
    let e = k;
    while (e < r.length && r[e].span) e++;
    runs.push([k, e - 1]);
    k = e;
  }
  return runs;
}
// (is this spot by the side of road r on, or right beside, a different road?)
function onOther(r, x, z) {
  for (const o of [summit, desertUp]) {
    if (o === r) continue;
    for (const q of o) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.hw + 1.0) ** 2) return true;
  }
  return false;
}
function stoneBridge(ctx, r, k0, k1) {
  const g = new THREE.Group();
  const a = Math.max(0, k0 - 8), b = Math.min(r.length - 1, k1 + 8);
  for (const side of [1, -1]) {
    for (let i = a; i < b; i += 3) {
      const p = r[i], q = r[Math.min(b, i + 3)];
      const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, my = (p.y + q.y) / 2, len = Math.hypot(q.x - p.x, q.z - p.z) + 0.03;
      const yaw = Math.atan2(-(q.z - p.z), q.x - p.x);
      const o = p.hw + 0.3;
      const x = mx + p.nx * side * o, z = mz + p.nz * side * o;
      if (onOther(r, x, z)) continue; // (where the two island roads meet, the parapet stops short of the other road)
      // the side: a wall of stone from the lava up to the parapet's top
      const over = i >= k0 - 2 && i <= k1 + 2;
      const bottom = over ? LAVA.y - 0.3 : Math.min(my - 0.4, heightAt(x, z) - 0.2);
      const h = my + 0.46 - bottom;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.36), (i / 3) % 2 < 1 ? basaltLight : basaltM[1]);
      wall.position.set(x, bottom + h / 2, z);
      wall.rotation.y = yaw;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.46), ashLight);
      cap.position.set(x, my + 0.5, z);
      cap.rotation.y = yaw;
      g.add(wall, cap);
    }
    // an arch on its side over the lava, and a glowing lantern at each end
    const mid = r[Math.round((k0 + k1) / 2)], spanLen = (k1 - k0) * 0.104;
    const R = Math.max(0.7, Math.min(1.3, spanLen * 0.38));
    const arch = new THREE.Mesh(new THREE.TorusGeometry(R, 0.13, 4, 10, Math.PI), ashLight);
    arch.position.set(mid.x + mid.nx * side * (mid.hw + 0.5), LAVA.y - 0.05, mid.z + mid.nz * side * (mid.hw + 0.5));
    arch.rotation.y = Math.atan2(-mid.tz, mid.tx);
    g.add(arch);
    for (const e of [r[Math.max(0, k0 - 8)], r[Math.min(r.length - 1, k1 + 8)]]) {
      const x = e.x + e.nx * side * (e.hw + 0.32), z = e.z + e.nz * side * (e.hw + 0.32);
      if (!onOther(r, x, z)) lantern(ctx, x, e.y + 0.52, z, 0.8);
    }
  }
  ctx.group.add(shadowy(g));
}
// over a lava river, where it runs down under the road: an arch on the downhill side over where
// it comes out, and posts each side
function riverBridges(ctx) {
  const iL = SNOW_ROAD.iL;
  for (let i = iL + 2; i < summit.length - 2; i++) {
    const p = summit[i];
    if (!p.river) continue;
    const d = riverDist(p.x, p.z);
    if (!(d < riverDist(summit[i - 2].x, summit[i - 2].z) && d <= riverDist(summit[i + 2].x, summit[i + 2].z) && d < 0.4)) continue;
    const g = new THREE.Group();
    for (const side of [1, -1]) {
      const cut = side > 0 ? p.cutL : p.cutR;
      const o = p.hw + 0.4;
      if (!cut) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 4, 8, Math.PI), ashLight);
        arch.position.set(p.x + p.nx * side * o, p.y - 0.75, p.z + p.nz * side * o);
        arch.rotation.y = Math.atan2(-p.tz, p.tx);
        g.add(arch);
      }
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.75, 0.34), basaltLight);
        const x = p.x + p.tx * s * 0.75 + p.nx * side * (p.hw + 0.38), z = p.z + p.tz * s * 0.75 + p.nz * side * (p.hw + 0.38);
        post.position.set(x, p.y + 0.3, z);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.42), ashLight);
        cap.position.set(x, p.y + 0.72, z);
        g.add(post, cap);
      }
    }
    ctx.group.add(shadowy(g));
    i += 20;
  }
}

// --- Lava lanterns: a basalt post with a glowing lava stone on top ---------------------------------
let lanternCount = 0;
function lantern(ctx, x, y, z, s = 1) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.7 * s, 0.24 * s), basaltM[2]);
  post.position.y = 0.35 * s;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.14 * s, 0.14 * s, 6), basaltLight);
  cup.position.y = 0.76 * s;
  const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.17 * s, 0), emberM);
  stone.position.y = 0.95 * s;
  stone.rotation.y = lanternCount;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09 * s, 0), hotM);
  core.position.y = 0.97 * s;
  g.add(post, cup, stone, core);
  g.position.set(x, y, z);
  ctx.group.add(shadowy(g));
  if (lanternCount++ % 2 === 0) {
    const l = new THREE.PointLight('#ffa04a', 0, 7, 1.5);
    l.position.set(x, y + 1.15 * s, z);
    ctx.group.add(l);
    ctx.lights.push(l);
  }
}
function roadLanterns(ctx) {
  const iL = SNOW_ROAD.iL;
  let side = 1, last = -1e9;
  for (let i = iL + 40; i < summit.length - 70; i++) {
    const p = summit[i];
    if (i - last < 64 || p.span || p.river || Math.abs(i - DESERT_UP.iM) < 70) continue;
    // on the low wall on the side where the ground falls away (or the other side if both are cut)
    let sd = side;
    if (sd > 0 ? p.cutL : p.cutR) sd = -sd;
    if (sd > 0 ? p.cutL : p.cutR) continue;
    lantern(ctx, p.x + p.nx * sd * (p.hw + 0.39), p.y + 0.44, p.z + p.nz * sd * (p.hw + 0.39), 0.85);
    last = i;
    side = -side;
  }
}

// --- The gate in from the bridge: two basalt pillars and a sign across the road -------------------
function gate(ctx) {
  const i = summit.findIndex((p, k) => k > SNOW_ROAD.iL && p.x > 17.4);
  const p = summit[i];
  const g = new THREE.Group();
  const yaw = Math.atan2(-p.tz, p.tx);
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = yaw; // (local x along the road, local z across it)
  const w = p.hw + 0.55;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.62 - k * 0.04, 0.78, 0.62 - k * 0.04), k % 2 ? basaltM[0] : basaltM[1]);
      b.position.set(0, -0.2 + k * 0.78 + 0.39, s * w);
      b.rotation.y = (k % 2) * 0.2;
      g.add(b);
    }
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.2, 0.22, 7), basaltLight);
    bowl.position.set(0, 3.82, s * w);
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 6), emberM);
    fire.position.set(0, 4.18, s * w);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 5), hotM);
    core.position.set(0, 4.08, s * w);
    g.add(bowl, fire, core);
    const l = new THREE.PointLight('#ffa04a', 0, 8, 1.4);
    l.position.set(p.x - p.nx * 0 + p.nx * s * w, p.y + 4.4, p.z + p.nz * s * w);
    ctx.group.add(l);
    ctx.lights.push(l);
  }
  // the sign board across the top (high enough for the chase camera to pass under)
  const face = canvasMat(512, 128, (c, W, H) => {
    c.fillStyle = '#3d3341'; c.fillRect(0, 0, W, H);
    c.strokeStyle = P.lavaHot; c.lineWidth = 8; c.strokeRect(10, 10, W - 20, H - 20);
    c.fillStyle = '#ffd36a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 64px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
    c.fillText('LAVA ISLAND', W / 2, H / 2 + 4);
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, w * 2 + 0.5), basaltM[2]);
  board.position.set(0, 3.55, 0);
  g.add(board);
  for (const s of [-1, 1]) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 0.3, 0.7), face);
    pic.position.set(s * 0.085, 3.55, 0);
    pic.rotation.y = s * Math.PI / 2;
    g.add(pic);
  }
  ctx.group.add(shadowy(g));
}

// --- The summit plaza: paving, a low wall round it, a podium, and the photo spot -------------------
function plaza(ctx) {
  const { x, z, y, r } = PLAZA;
  const g = new THREE.Group();
  const pave = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.14, 28), paveM);
  pave.position.set(x, y - 0.03, z);
  pave.receiveShadow = true;
  g.add(pave);
  // where the road comes in, and where the podium stands (opposite it)
  const e = summit[summit.findLastIndex((p) => Math.hypot(p.x - x, p.z - z) > r)];
  const inA = Math.atan2(e.z - z, e.x - x), podA = inA + Math.PI;
  const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  // the low wall (open where the road comes in and behind the podium)
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    if (angDiff(a, inA) < 0.62 || angDiff(a, podA) < 0.45) continue;
    const wx = x + Math.cos(a) * (r + 0.22), wz = z + Math.sin(a) * (r + 0.22);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, (2 * Math.PI * (r + 0.22)) / 36 + 0.02), basaltM[k % 3]);
    b.position.set(wx, y + 0.2, wz);
    b.rotation.y = -a;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, (2 * Math.PI * (r + 0.22)) / 36 + 0.04), ashLight);
    cap.position.set(wx, y + 0.49, wz);
    cap.rotation.y = -a;
    g.add(b, cap);
    if (k % 9 === 4) lantern(ctx, wx, y + 0.53, wz, 0.8);
  }
  // the photo spot: a painted frame on the paving, in the middle
  const fa = inA + Math.PI; // (it faces the way you drive in)
  const fx = Math.cos(fa), fz = Math.sin(fa);
  const lines = new THREE.Group();
  const L = 2.3, Wd = 1.5;
  for (const [u, v, lu, lv] of [[0, Wd / 2, L, 0.09], [0, -Wd / 2, L, 0.09], [L / 2, 0, 0.09, Wd], [-L / 2, 0, 0.09, Wd]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(lu, 0.02, lv), paveLine);
    m.position.set(u, 0, v);
    lines.add(m);
  }
  // little corner marks, like a camera's viewfinder
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.12), mat(P.lavaRoadLine));
    m.position.set(su * (L / 2 + 0.25), 0.002, sv * (Wd / 2 + 0.25));
    lines.add(m);
  }
  lines.position.set(x, y + 0.05, z);
  lines.rotation.y = Math.atan2(-fz, fx);
  g.add(lines);
  // the podium: 1st in the middle, 2nd and 3rd either side, gold, silver and bronze tops
  const pod = new THREE.Group();
  for (const [u, h, top, num] of [[0, 0.95, '#ffd45a', '1'], [-1.0, 0.65, '#dfe6ee', '2'], [1.0, 0.45, '#e0a066', '3']]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, h + 0.4, 0.95), mat('#f6efe2'));
    block.position.set(u, (h - 0.4) / 2, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.0), mat(top, { roughness: 0.4, metalness: 0.2 }));
    lid.position.set(u, h + 0.04, 0);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), canvasMat(64, 64, (c, W, H) => {
      c.fillStyle = '#f6efe2'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#c0453a'; c.font = 'bold 50px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(num, W / 2, H / 2 + 3);
    }));
    label.position.set(u, h * 0.5, 0.48);
    pod.add(block, lid, label);
  }
  // a little flag on a pole behind it
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), mat('#e8e2d6'));
  pole.position.set(0, 1.1 + 0.95, -0.45);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), canvasMat(64, 40, (c, W, H) => {
    c.fillStyle = P.lava; c.fillRect(0, 0, W, H);
    c.fillStyle = '#3d3341'; c.beginPath(); c.moveTo(14, 34); c.lineTo(32, 8); c.lineTo(50, 34); c.fill();
    c.fillStyle = P.lavaHot; c.beginPath(); c.moveTo(27, 15); c.lineTo(32, 8); c.lineTo(37, 15); c.fill();
  }));
  flag.material.side = THREE.DoubleSide;
  flag.position.set(0.42, 2.85, -0.45);
  flag.name = 'summit-flag';
  pod.add(pole);
  ctx.group.add(flag);
  const pr = r + 0.75;
  pod.position.set(x + Math.cos(podA) * pr, y, z + Math.sin(podA) * pr);
  pod.rotation.y = Math.atan2(Math.cos(podA), Math.sin(podA)) + Math.PI; // (facing the plaza)
  pod.updateMatrixWorld(true);
  flag.position.applyMatrix4(pod.matrixWorld);
  flag.rotation.y = pod.rotation.y;
  ctx.ticks.push((t) => { flag.rotation.y = pod.rotation.y + Math.sin(t * 2.2) * 0.25; });
  g.add(pod);
  // a little camera on a tripod on the wall, pointed at the photo spot
  const cam = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 4), mat('#3a3440'));
    const a = (k / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.12, 0.35, Math.sin(a) * 0.12);
    leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    cam.add(leg);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.22), mat('#2f2a35'));
  body.position.y = 0.8;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.16, 8), mat('#55505e'));
  lens.rotation.z = Math.PI / 2;
  lens.position.set(0.24, 0.8, 0);
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.14), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.3 }));
  flash.position.set(0.02, 0.95, 0);
  cam.add(body, lens, flash);
  const camA = inA + 1.75; // (on the wall, round to one side of the way in)
  cam.position.set(x + Math.cos(camA) * (r + 0.22), y + 0.53, z + Math.sin(camA) * (r + 0.22));
  cam.rotation.y = Math.atan2(-(z - cam.position.z), x - cam.position.x);
  g.add(cam);
  ctx.group.add(shadowy(g));
  // a sign by the way in
  const sign = woodSign(['SUMMIT', 'photo spot  ·  park here']);
  sign.scale.setScalar(0.62);
  const sa = inA - 0.95;
  sign.position.set(x + Math.cos(sa) * (r + 0.6), y - 0.05, z + Math.sin(sa) * (r + 0.6));
  sign.rotation.y = Math.atan2(x - sign.position.x, z - sign.position.z);
  ctx.group.add(sign);
  return { inA, spot: { x, z, yaw: fa } };
}

// --- Where the volcano road comes in from the desert: a sign pointing on out to the canyon ----------
function desertSign(ctx) {
  const k = desertUp.findIndex((p) => p.x < ISLAND.x1 + 1.2), e = desertUp[Math.max(0, k)];
  const s = woodSign(['DESERT CANYON', 'rally stage  →']);
  s.scale.setScalar(0.8);
  // (on whichever side is clear of the other roads)
  const at = (sd) => [e.x + e.nx * sd * (e.hw + 0.9), e.z + e.nz * sd * (e.hw + 0.9)];
  const clear = (sd) => { const [x, z] = at(sd); return nearestRoad(x, z).d; };
  const sd = clear(1) > clear(-1) ? 1 : -1;
  const [x, z] = at(sd);
  s.position.set(x, heightAt(x, z) - 0.05, z);
  s.rotation.y = Math.atan2(-e.tx, -e.tz) - 0.4;
  ctx.group.add(s);
  // a little cactus on top, so you know what's coming
  const cm = mat('#5fae5a');
  const c = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.5, 6), cm);
  trunk.position.y = 0.25;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 6), cm);
  arm.position.set(0.13, 0.28, 0);
  const armUp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 6), cm);
  armUp.position.set(0.22, 0.36, 0);
  arm.rotation.z = Math.PI / 2;
  c.add(trunk, arm, armUp);
  c.position.set(0.6, 1.82, 0);
  s.add(shadowy(c));
}

// --- Scenery: basalt columns, boulders, glowing cracks, steam vents, fire lilies --------------------
export function basaltColumns(rand, n) {
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const h = 0.5 + rand() * 1.3, r = 0.22 + rand() * 0.08;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), basaltM[k % 3]);
    const a = rand() * 6.28, d = k ? 0.3 + rand() * 0.35 : 0;
    c.position.set(Math.cos(a) * d, h / 2 - 0.1, Math.sin(a) * d);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.05, 6), ashM);
    top.position.set(c.position.x, h - 0.1 + 0.02, c.position.z);
    g.add(c, top);
  }
  return shadowy(g);
}
const lilyM = [mat('#ff5a4e', { roughness: 0.6 }), mat('#ff9a3c', { roughness: 0.6 }), mat('#ffd35a', { roughness: 0.6 })], stemM = mat('#5c8a3e');
function fireLily(rand) {
  const g = new THREE.Group();
  const n = 2 + Math.floor(rand() * 3), m = lilyM[Math.floor(rand() * 3)];
  for (let k = 0; k < n; k++) {
    const h = 0.25 + rand() * 0.25, a = rand() * 6.28, d = rand() * 0.15;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, h, 3), stemM);
    stem.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d);
    const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 5), m);
    bloom.position.set(Math.cos(a) * d, h + 0.04, Math.sin(a) * d);
    bloom.rotation.x = Math.PI;
    g.add(stem, bloom);
  }
  return g;
}
function scenery(ctx) {
  const { rand } = ctx;
  const clearOfRoad = (x, z, m) => nearestRoad(x, z).d > ROAD_W / 2 + m;
  const onLand = (x, z) => heightAt(x, z) > LAVA.y + 0.35;
  const within = (x, z, m) => x > ISLAND.x0 + m && x < ISLAND.x1 - m && z > ISLAND.z0 + m && z < ISLAND.z1 - m;
  const inPlaza = (x, z, m) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + m;
  const boulderM = [basaltM[0], basaltM[2], basaltLight];
  // basalt column clusters on the flat rock and the shore
  for (let k = 0, n = 0; k < 400 && n < 14; k++) {
    const x = ISLAND.x0 + 1 + rand() * 22, z = ISLAND.z0 + 1 + rand() * 46;
    if (!within(x, z, 0.8) || !onLand(x, z) || !clearOfRoad(x, z, 1.4) || inPlaza(x, z, 1.5) || riverDist(x, z) < 0.9 || volcRho(x, z) < 0.75 || !ctx.free(x, z, 0.8)) continue;
    const c = basaltColumns(rand, 3 + Math.floor(rand() * 4));
    c.position.set(x, heightAt(x, z) - 0.05, z);
    c.rotation.y = rand() * 6;
    ctx.group.add(c);
    ctx.taken.push([x, z, 0.8]);
    n++;
  }
  // boulders all over, on the cone's slopes too
  for (let k = 0, n = 0; k < 900 && n < 46; k++) {
    const x = ISLAND.x0 + 0.6 + rand() * 22.8, z = ISLAND.z0 + 0.6 + rand() * 46.8;
    if (!onLand(x, z) || !clearOfRoad(x, z, 0.9) || inPlaza(x, z, 1.2) || riverDist(x, z) < 0.7 || volcRho(x, z) < VOLC.crater + 0.06 || !ctx.free(x, z, 0.4)) continue;
    rock(ctx, x, z, 0.18 + rand() * 0.32, boulderM[n % 3]);
    ctx.taken.push([x, z, 0.4]);
    n++;
  }
  // glowing cracks in the flat rock
  const cracks = new THREE.Group();
  for (let k = 0, n = 0; k < 400 && n < 16; k++) {
    const x = ISLAND.x0 + 2 + rand() * 20, z = ISLAND.z0 + 2 + rand() * 44;
    if (!onLand(x, z) || volcRho(x, z) < 0.9 || !clearOfRoad(x, z, 0.9) || inPlaza(x, z, 1) || !ctx.free(x, z, 0.5)) continue;
    let a = rand() * 6.28, px = x, pz = z;
    for (let j = 0; j < 4; j++) {
      const len = 0.3 + rand() * 0.4, qx = px + Math.cos(a) * len, qz = pz + Math.sin(a) * len;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.07), emberM);
      seg.position.set((px + qx) / 2, Math.max(heightAt(px, pz), heightAt(qx, qz)) + 0.01, (pz + qz) / 2);
      seg.rotation.y = -a;
      cracks.add(seg);
      px = qx; pz = qz; a += (rand() - 0.5) * 1.4;
    }
    n++;
  }
  ctx.group.add(cracks);
  // fire lilies: bright little clumps on the flat rock and along the shore
  for (let k = 0, n = 0; k < 600 && n < 34; k++) {
    const x = ISLAND.x0 + 0.8 + rand() * 22.4, z = ISLAND.z0 + 0.8 + rand() * 46.4;
    if (!onLand(x, z) || volcRho(x, z) < 0.85 || !clearOfRoad(x, z, 0.75) || inPlaza(x, z, 1) || !ctx.free(x, z, 0.25)) continue;
    const f = fireLily(rand);
    f.position.set(x, heightAt(x, z) - 0.02, z);
    ctx.group.add(f);
    n++;
  }
  // steam vents: little puffs from cracks in the cone's lower slopes
  const vents = [];
  for (let k = 0, n = 0; k < 300 && n < 4; k++) {
    const a = rand() * 6.28, rho = 0.82 + rand() * 0.14;
    const x = VOLC.x + VOLC.ax * rho * Math.cos(a), z = VOLC.z + VOLC.az * rho * Math.sin(a);
    if (!clearOfRoad(x, z, 1.2) || riverDist(x, z) < 1) continue;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 6), emberM);
    ring.position.set(x, heightAt(x, z) + 0.02, z);
    ctx.group.add(ring);
    for (let j = 0; j < 2; j++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: '#f4eef0', flatShading: true, transparent: true, opacity: 0.6, depthWrite: false }));
      m.name = 'steam';
      fadeNearCamera(m);
      ctx.group.add(m);
      vents.push({ m, x, y: heightAt(x, z), z, k: n * 0.31 + j * 0.5 });
    }
    n++;
  }
  ctx.ticks.push((t) => vents.forEach((v) => {
    const u = (t * 0.32 + v.k) % 1;
    v.m.position.set(v.x + u * 0.3, v.y + 0.2 + u * 1.6, v.z);
    v.m.scale.setScalar(0.5 + u * 1.4);
    v.m.userData.a = 0.6 * Math.min(1, u * 6) * (1 - u);
  }));
}

// --- Over the edges: the volcano's ash and rock spilling into the jungle and the desert beside the
// island (charred trees and ash where the jungle gives out, black cinders and boulders in the sand,
// glowing cracks and a few steam vents), so the island fades into its neighbours ----------------------
const charM = mat('#3b3340'), charLight = mat('#564b55');
export function charredTree(rand, s) {
  const g = new THREE.Group();
  const h = (1.2 + rand() * 0.9) * s;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.13 * s, h, 5), rand() < 0.5 ? charM : charLight);
  trunk.position.y = h / 2;
  g.add(trunk);
  for (let k = 0, n = 2 + Math.floor(rand() * 2); k < n; k++) {
    const l = (0.32 + rand() * 0.3) * s, y = h * (0.45 + rand() * 0.4), a = rand() * 6.28, t = 0.7 + rand() * 0.4;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * s, 0.045 * s, l, 4), charM);
    b.position.set(Math.cos(a) * l * 0.38, y + l * 0.36, Math.sin(a) * l * 0.38);
    b.rotation.set(Math.sin(a) * t, 0, -Math.cos(a) * t);
    g.add(b);
  }
  // (the broken top still glows a little)
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055 * s, 0.1 * s, 5), emberM);
  tip.position.y = h + 0.02;
  g.add(tip);
  g.rotation.z = (rand() - 0.5) * 0.18;
  return shadowy(g);
}
export function crackAt(cracks, rand, x, z) {
  let a = rand() * 6.28, px = x, pz = z;
  for (let j = 0; j < 4; j++) {
    const len = 0.3 + rand() * 0.4, qx = px + Math.cos(a) * len, qz = pz + Math.sin(a) * len;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.07), emberM);
    seg.position.set((px + qx) / 2, Math.max(heightAt(px, pz), heightAt(qx, qz)) + 0.01, (pz + qz) / 2);
    seg.rotation.y = -a;
    cracks.add(seg);
    px = qx; pz = qz; a += (rand() - 0.5) * 1.4;
  }
}
function ventAt(ctx, vents, x, z, k) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 6), emberM);
  ring.position.set(x, heightAt(x, z) + 0.02, z);
  ctx.group.add(ring);
  for (let j = 0; j < 2; j++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: '#f4eef0', flatShading: true, transparent: true, opacity: 0.6, depthWrite: false }));
    m.name = 'steam';
    fadeNearCamera(m);
    ctx.group.add(m);
    vents.push({ m, x, y: heightAt(x, z), z, k: k * 0.31 + j * 0.5 });
  }
}
function overTheEdges(ctx) {
  const { rand } = ctx;
  const cracks = new THREE.Group(), vents = [];
  const boulderM = [basaltM[0], basaltM[2], basaltLight];
  for (const side of ['jungle', 'desert']) {
    const J = side === 'jungle';
    const pick = (k0) => {
      for (let k = 0; k < 400; k++) {
        const x = J ? ISLAND.x0 - 0.3 - rand() * 6 : ISLAND.x1 + 0.4 + rand() * 7.5, z = ISLAND.z0 + 1 + rand() * (ISLAND.z1 - ISLAND.z0 - 2);
        const v = volcSpill(x, z);
        if (v < k0 || inIsland(x, z) || nearestRoad(x, z).d < ROAD_W / 2 + 1.1 || !ctx.free(x, z, 0.5)) continue;
        if (J && (streamDist(x, z) < 1.2 || ravineDist(x, z) < 3.0)) continue;
        // (in the desert, where you can drive off the road: clear of the island's rocky border and of
        // each other, so nothing makes a pocket a car could get stuck in)
        if (!J && (x < ISLAND.x1 + 2.9 || !ctx.free(x, z, 1.9) || [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]].some(([a, c]) => mesaHeight(x + a, z + c) > 0.05))) continue;
        const y = heightAt(x, z), slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
        if (slope > 0.8) continue;
        return [x, z];
      }
      return null;
    };
    // charred trees where the jungle gives out (and a couple of dead ones out in the sand)
    for (let n = 0; n < (J ? 11 : 3); n++) {
      const at = pick(J ? 0.4 : 0.35);
      if (!at) continue;
      const t = charredTree(rand, 0.8 + rand() * 0.45);
      t.position.set(at[0], heightAt(at[0], at[1]) - 0.05, at[1]);
      t.rotation.y = rand() * 6.28;
      ctx.group.add(t);
      ctx.taken.push([at[0], at[1], 0.35]);
      breakable(ctx, t, 'tree');
    }
    // black boulders and heaps of ash
    for (let n = 0; n < (J ? 8 : 12); n++) {
      const at = pick(0.3);
      if (!at) continue;
      if (rand() < (J ? 0.5 : 0.3)) {
        const heap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 + rand() * 0.3, 0), rand() < 0.5 ? ashM : ashLight);
        heap.scale.y = 0.38;
        heap.position.set(at[0], heightAt(at[0], at[1]) - 0.04, at[1]);
        heap.rotation.y = rand() * 6;
        ctx.group.add(shadowy(heap));
      } else {
        const r = 0.24 + rand() * 0.3;
        rock(ctx, at[0], at[1], r, boulderM[n % 3]);
        ctx.taken.push([at[0], at[1], r + 0.1]);
      }
    }
    // glowing cracks, and a couple of steam vents
    for (let n = 0; n < 7; n++) { const at = pick(0.55); if (at) crackAt(cracks, rand, at[0], at[1]); }
    for (let n = 0; n < 2; n++) { const at = pick(0.5); if (at) ventAt(ctx, vents, at[0], at[1], n + (J ? 0 : 2)); }
  }
  ctx.group.add(cracks);
  ctx.ticks.push((t) => vents.forEach((v) => {
    const u = (t * 0.32 + v.k) % 1;
    v.m.position.set(v.x + u * 0.3, v.y + 0.2 + u * 1.6, v.z);
    v.m.scale.setScalar(0.5 + u * 1.4);
    v.m.userData.a = 0.6 * Math.min(1, u * 6) * (1 - u);
  }));
}

export function buildLavaIsland() {
  const ctx = makeContext(907);
  const sea = lavaSeaAndRivers(ctx);
  smoke(ctx);
  for (const r of [summit, desertUp]) for (const [a, b] of spanRuns(r)) if (r !== summit || a >= SNOW_ROAD.iL - 2) stoneBridge(ctx, r, a, b);
  riverBridges(ctx);
  gate(ctx);
  const P0 = plaza(ctx);
  desertSign(ctx);
  roadLanterns(ctx);
  scenery(ctx);
  overTheEdges(ctx);
  mergeGroup(ctx.group, 'lava-island');
  // (nothing solid right beside the roads: the road's own walls keep the car on it)
  ctx.taken = ctx.taken.filter(([x, z, r]) => nearestRoad(x, z).d > 1.08 + r * 0.8 + 0.525);
  // the lava glows brighter at dusk
  ctx.setTime = (t) => {
    const k = 1 + 0.35 * t;
    sea.seaM.color.setScalar(k);
    sea.flowM.color.setScalar(k);
    emberM.emissiveIntensity = 1.8 + 1.0 * t;
    hotM.emissiveIntensity = 2.0 + 1.0 * t;
    ctx.craterLight.intensity = 16 * t;
    ctx.craterLight.visible = t > 0.002; // (with the lamps: see main.js's litMode)
  };
  ctx.plaza = P0;
  return ctx;
}
