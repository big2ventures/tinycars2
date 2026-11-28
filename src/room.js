import * as THREE from 'three';
import { mat, shadowy, rng } from './props.js';
import { DESK, canvasTexture, MARKER } from './desk.js';

// The kid's bedroom floor around the desk: an open area to explore after the toy track lands,
// with no fixed road. Warm floorboards, a round woven rug with a sleeping cat on it, letter
// blocks, a picture-book ramp, crayon logs, a sock hill, a brick house and the bed in the corner.
// Soft hints lead to the bed: a trail of dropped crayon stubs, a marble that rolls under the
// blanket now and then, a warm glow under it, and a paper sign taped to the block tunnel.
// Everything is in desk coordinates (the group is added to the desk's group).

const FLOOR = -3 - DESK.top; // world y -3, level with the bottom of the diorama boards
export const ROOM = { x0: -30, x1: 46, z0: -13.2, z1: 38 };
const CAR_R = 0.75;

const RUG = { x: -14, z: 25, r: 8.5 };
const CAT = { x: -12.6, z: 24.2, r: 3.5, yaw: 0.5 };
const BOOK = { x: -25.4, z: 2, hw: 2.4, half: 4.5, h: 1.8 };
// the sock lies flat in an L: the leg runs along z from the cuff, then the foot turns right to the toe
const SOCK = { w: 2.4, h: 1.2, path: [[24.4, -7.4], [24.4, -2.5], [24.9, 0.9], [26.8, 2.5], [29.6, 2.7]] };
const HOUSE = { x: -4, z: 34, yaw: -0.22, w: 6.4, d: 4.8 };
const BED = { x0: 35, x1: 46, z1: 9, curtain: 9.6, side: 34.6 };
const WIN = { x0: 28.4, x1: 34.2, y0: -8, y1: 6, z: -13.2 };
const TUNNEL = { x: 32, z: 18, dx: 0.68, dz: -0.733, gap: 2.9 };
const TOWER = { x: 41, z: 31 };
const GLOW = { x: 40.5, z: 10.4 };
// where the landing ramp lets the car off, and the trail from there to the bed
export const EXIT = { x: 26.6, z: 23.2, yaw: -Math.PI / 4 };
const TRAIL = [[25.3, 21.9], [27.6, 22.7], [29.6, 20.9], [32, 18], [34.6, 15], [37, 12.4], [39.6, 10.9], [40.6, 8.4]];
const CRAYONS = [
  [-21, 14.4, 0.3, '#e4503f'], [-6.5, 16.5, 1.2, '#4f8fe0'], [-26, 30, -0.4, '#5fae5a'], [-17, 36.4, 0.1, '#ffc93c'],
  [8, 36.2, 0.5, '#8b70d9'], [24.2, 8.4, -0.9, '#ff9a2e'], [40.2, 23, 0.7, '#e4503f'], [29.5, 32.4, -0.2, '#4f8fe0'],
  [-8, -6, 0.4, '#5fae5a'],
];
const LOOSE_BLOCKS = [[-24.6, 19.6, 0.3], [12.2, 21.6, -0.5], [37.6, 35.2, 0.9]];
const BOX_COLORS = ['#e4503f', '#4f8fe0', '#5fae5a', '#ffc93c', '#8b70d9', '#ff9a2e'];

// --- Heights you can drive over: the rug's bumps, the sock and the book ----------------------
const rugH = (x, z) => {
  const d = Math.hypot(x - RUG.x, z - RUG.z);
  if (d >= RUG.r) return 0;
  const edge = Math.min(1, (RUG.r - d) / 0.35);
  return edge * (0.15 + 0.06 * Math.sin(1.9 * x) * Math.sin(1.6 * z) + 0.04 * Math.sin(2.7 * (x + z)));
};
const sockPts = new THREE.CatmullRomCurve3(SOCK.path.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(40);
const sockLen = sockPts.reduce((a, p, i) => (i ? a + p.distanceTo(sockPts[i - 1]) : 0), 0);
// distance from the sock's centre line, and how far along it (for the stripes)
function sockNear(x, z) {
  let best = Infinity, along = 0, acc = 0;
  for (let i = 1; i < sockPts.length; i++) {
    const a = sockPts[i - 1], b = sockPts[i], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) { best = d; along = acc + t * L; }
    acc += L;
  }
  return { d: best, along };
}
const sockH = (x, z) => {
  if (x < 21.8 || x > 32.4 || z < -10 || z > 5.4) return 0;
  const q = sockNear(x, z).d / SOCK.w;
  return q < 1 ? SOCK.h * (1 - q * q) ** 1.5 : 0;
};
const bookH = (x, z) =>
  Math.abs(x - BOOK.x) < BOOK.hw && Math.abs(z - BOOK.z) < BOOK.half ? 0.12 + BOOK.h * (1 - Math.abs(z - BOOK.z) / BOOK.half) : 0;
export function groundLocal(x, z) {
  return FLOOR + Math.max(rugH(x, z), sockH(x, z), bookH(x, z));
}

// --- Small helpers ----------------------------------------------------------------------------
const toLocal = (x, z, cx, cz, yaw) => {
  const dx = x - cx, dz = z - cz, c = Math.cos(yaw), s = Math.sin(yaw);
  return [dx * c - dz * s, dx * s + dz * c];
};
const inBox = (x, z, cx, cz, yaw, hw, hd, m) => {
  const [lx, lz] = toLocal(x, z, cx, cz, yaw);
  return Math.abs(lx) < hw + m && Math.abs(lz) < hd + m;
};
const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
const lighter = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString();
const glowy = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const noInk = (o) => { o.userData.noInk = true; o.castShadow = false; o.receiveShadow = false; return o; };

// a disc-shaped grid (for the rug and the sock), lifted by a height function
function polarMesh(cx, cz, rx, rz, nr, ns, height, material, uv = null) {
  const pos = [], uvs = [], idx = [];
  const put = (x, z) => { pos.push(x, height(x, z), z); if (uv) uvs.push(...uv(x, z)); };
  put(cx, cz);
  for (let i = 1; i <= nr; i++) {
    const r = i / nr;
    for (let j = 0; j < ns; j++) {
      const a = (j / ns) * Math.PI * 2;
      put(cx + Math.cos(a) * rx * r, cz + Math.sin(a) * rz * r);
    }
  }
  const at = (i, j) => (i === 0 ? 0 : 1 + (i - 1) * ns + (j % ns));
  for (let j = 0; j < ns; j++) idx.push(0, at(1, j + 1), at(1, j));
  for (let i = 1; i < nr; i++) {
    for (let j = 0; j < ns; j++) idx.push(at(i, j), at(i + 1, j + 1), at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1));
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

// --- The floor ------------------------------------------------------------------------------
function drawBoards(g, W, H) {
  const S = W / (ROOM.x1 - ROOM.x0);
  const rand = rng(301);
  const shades = ['#dba46a', '#d39a5e', '#e3b078', '#cc9156', '#d8a065', '#e0a96f', '#d49b60'];
  const BW = 2.2, rows = Math.ceil((ROOM.z1 - ROOM.z0) / BW);
  for (let r = 0; r < rows; r++) {
    const y0 = r * BW * S, h = BW * S;
    let x = -rand() * 10;
    while (x < ROOM.x1 - ROOM.x0) {
      const len = 7 + rand() * 9;
      const a = Math.max(0, x * S), b = Math.min(W, (x + len) * S);
      g.fillStyle = shades[Math.floor(rand() * shades.length)];
      g.fillRect(a, y0, b - a, h);
      // wavy grain lines
      g.strokeStyle = 'rgba(120,70,30,0.14)';
      g.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const gy = y0 + h * (0.15 + rand() * 0.7), ph = rand() * 6;
        g.beginPath();
        g.moveTo(a, gy);
        for (let xx = a; xx <= b; xx += 24) g.lineTo(xx, gy + Math.sin(xx * 0.012 + ph) * 3);
        g.stroke();
      }
      if (rand() < 0.3) {
        const kx = a + (b - a) * (0.2 + rand() * 0.6), ky = y0 + h * (0.3 + rand() * 0.4);
        g.strokeStyle = 'rgba(110,62,28,0.35)';
        g.lineWidth = 3;
        g.beginPath(); g.ellipse(kx, ky, 12, 6, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(kx, ky, 22, 11, 0, 0, Math.PI * 2); g.stroke();
      }
      // the seam at the end of the board, and two nail heads
      g.fillStyle = '#8f5f35';
      g.fillRect(b - 2, y0, 4, h);
      g.fillStyle = 'rgba(80,50,30,0.55)';
      [0.28, 0.72].forEach((f) => { g.beginPath(); g.arc(b - 12, y0 + h * f, 3, 0, Math.PI * 2); g.fill(); });
      x += len;
    }
    g.fillStyle = '#8f5f35';
    g.fillRect(0, y0 + h - 2, W, 4);
  }
}

function floorboards() {
  const g = new THREE.Group();
  const w = ROOM.x1 - ROOM.x0, d = ROOM.z1 - ROOM.z0;
  const cx = (ROOM.x0 + ROOM.x1) / 2, cz = (ROOM.z0 + ROOM.z1) / 2;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), mat('#b77a45'));
  slab.position.set(cx, FLOOR - 0.72, cz);
  slab.receiveShadow = true;
  const S = 32;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: canvasTexture(w * S, Math.round(d * S), drawBoards), roughness: 0.75 }));
  top.rotation.x = -Math.PI / 2;
  top.position.set(cx, FLOOR, cz);
  top.receiveShadow = true;
  g.add(slab, top);
  return g;
}

// the back wall carries on past the desk, with a second window between the desk and the bed
const sunMats = { beam: glowy('#fff1c4', 0.1), patch: glowy('#ffe7a8', 0.2), dust: glowy('#fff8e0', 0.85) };
const glassMat = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#d9f1ff', emissiveIntensity: 0.6, flatShading: true });
function wall() {
  const g = new THREE.Group();
  const paint = mat('#f6e1c4'), skirt = mat('#e8c9a4'), frame = mat('#fbf4e6');
  const z = WIN.z, t = 0.6, top = 18;
  const box = (ax, bx, ay, by, m = paint, depth = t, dz = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, depth), m);
    b.position.set((ax + bx) / 2, (ay + by) / 2, z + dz);
    g.add(b);
    return b;
  };
  box(ROOM.x0, -27, FLOOR, top);
  box(27, WIN.x0, FLOOR, top); box(WIN.x1, ROOM.x1, FLOOR, top);
  box(WIN.x0, WIN.x1, FLOOR, WIN.y0); box(WIN.x0, WIN.x1, WIN.y1, top);
  box(ROOM.x0, -27, FLOOR, FLOOR + 1.4, skirt, t + 0.3, 0.15);
  box(27, ROOM.x1, FLOOR, FLOOR + 1.4, skirt, t + 0.3, 0.15);
  // frame, cross bars and glass
  box(WIN.x0 - 0.5, WIN.x1 + 0.5, WIN.y0 - 0.6, WIN.y0, frame, 1.4, 0.4);
  box(WIN.x0 - 0.5, WIN.x0, WIN.y0, WIN.y1, frame, 0.9, 0.1); box(WIN.x1, WIN.x1 + 0.5, WIN.y0, WIN.y1, frame, 0.9, 0.1);
  box(WIN.x0 - 0.5, WIN.x1 + 0.5, WIN.y1, WIN.y1 + 0.5, frame, 0.9, 0.1);
  const mx = (WIN.x0 + WIN.x1) / 2, my = (WIN.y0 + WIN.y1) / 2;
  box(mx - 0.2, mx + 0.2, WIN.y0, WIN.y1, frame, 0.5, 0.05); box(WIN.x0, WIN.x1, my - 0.2, my + 0.2, frame, 0.5, 0.05);
  const glass = box(WIN.x0, WIN.x1, WIN.y0, WIN.y1, glassMat, 0.1, -0.2);
  // a little cactus on the sill
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.9, 8), mat('#e4734f'));
  pot.position.set(WIN.x0 + 1.2, WIN.y0 + 0.45, z + 0.55);
  const cactus = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.8, 3, 8), mat('#5fae5a'));
  cactus.position.set(WIN.x0 + 1.2, WIN.y0 + 1.4, z + 0.55);
  g.add(pot, cactus);
  // a crayon drawing of a car, taped up above the bed
  const art = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4), new THREE.MeshStandardMaterial({ map: canvasTexture(512, 380, drawPicture), roughness: 1 }));
  art.position.set(40.6, 3.4, z + 0.33);
  art.rotation.z = 0.04;
  g.add(art);
  shadowy(g);
  glass.receiveShadow = false;
  return g;
}

function drawPicture(g, W, H) {
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // sun
  g.strokeStyle = '#ffb000'; g.fillStyle = '#ffd35a'; g.lineWidth = 8;
  g.beginPath(); g.arc(420, 80, 42, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    g.beginPath(); g.moveTo(420 + Math.cos(a) * 54, 80 + Math.sin(a) * 54); g.lineTo(420 + Math.cos(a) * 76, 80 + Math.sin(a) * 76); g.stroke();
  }
  // grass and the road
  g.strokeStyle = '#5fae5a'; g.lineWidth = 10;
  g.beginPath(); for (let x = 10; x < W; x += 22) { g.moveTo(x, 330); g.lineTo(x + 8, 300); } g.stroke();
  // the orange car
  g.fillStyle = '#ff8a2e'; g.strokeStyle = '#2b2a33'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(90, 270); g.lineTo(110, 210); g.lineTo(170, 170); g.lineTo(290, 170); g.lineTo(340, 215); g.lineTo(400, 225); g.lineTo(410, 270); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#bfe6ff';
  g.beginPath(); g.moveTo(180, 190); g.lineTo(230, 190); g.lineTo(230, 215); g.lineTo(150, 215); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(250, 190); g.lineTo(290, 190); g.lineTo(320, 215); g.lineTo(250, 215); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#2b2a33';
  [150, 350].forEach((x) => { g.beginPath(); g.arc(x, 275, 32, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = '#c9cbd6';
  [150, 350].forEach((x) => { g.beginPath(); g.arc(x, 275, 12, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = '#e4503f'; g.font = `44px ${MARKER}`; g.fillText('MY CAR', 40, 70);
  // tape
  g.fillStyle = 'rgba(255,240,170,0.8)';
  g.fillRect(0, 0, 70, 26); g.fillRect(W - 70, H - 26, 70, 26);
}

// sunbeams through the window's four panes, each landing as a warm patch on the floor
const SUN_DIR = new THREE.Vector3(-0.3, -1, 1);
function sunbeams() {
  const g = new THREE.Group();
  const mx = (WIN.x0 + WIN.x1) / 2, my = (WIN.y0 + WIN.y1) / 2, z = WIN.z + 0.35;
  const panes = [];
  [[WIN.x0 + 0.1, mx - 0.25], [mx + 0.25, WIN.x1 - 0.1]].forEach(([x0, x1]) =>
    [[WIN.y0 + 0.1, my - 0.25], [my + 0.25, WIN.y1 - 0.1]].forEach(([y0, y1]) => panes.push({ x0, x1, y0, y1 })));
  const yF = FLOOR + 0.04;
  const hit = ([x, y]) => { const k = y - yF; return [x + SUN_DIR.x * k, yF, z + SUN_DIR.z * k]; };
  const beamV = [], patchV = [];
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  panes.forEach((p) => {
    const wc = [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1]];
    const w3 = wc.map(([x, y]) => [x, y, z]);
    const f3 = wc.map(hit);
    for (let k = 0; k < 4; k++) quad(beamV, w3[k], w3[(k + 1) % 4], f3[(k + 1) % 4], f3[k]);
    quad(patchV, f3[0], f3[3], f3[2], f3[1]);
  });
  const mesh = (v, m) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return noInk(new THREE.Mesh(geo, m));
  };
  const patches = mesh(patchV, sunMats.patch);
  patches.position.y = 0.03;
  patches.renderOrder = 2;
  g.add(mesh(beamV, sunMats.beam), patches);

  // floating dust: tiny specks drifting slowly inside the beams
  const N = 150, rand = rng(55);
  const dust = noInk(new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075), sunMats.dust, N));
  dust.frustumCulled = false;
  const motes = [];
  for (let i = 0; i < N; i++) {
    const p = panes[Math.floor(rand() * 4)];
    const x = p.x0 + rand() * (p.x1 - p.x0), y = p.y0 + rand() * (p.y1 - p.y0);
    const k = 0.6 + rand() * (y - yF - 1.2);
    motes.push({ x: x + SUN_DIR.x * k, y: y - k, z: z + SUN_DIR.z * k, ph: rand() * 6.28, sp: 0.5 + rand(), s: 0.6 + rand() * 0.8 });
  }
  g.add(dust);
  const o = new THREE.Object3D();
  const tick = (t) => {
    motes.forEach((m, i) => {
      o.position.set(m.x + Math.sin(t * 0.23 * m.sp + m.ph) * 0.6, m.y + Math.sin(t * 0.17 * m.sp + m.ph * 2) * 0.5, m.z + Math.cos(t * 0.19 * m.sp + m.ph) * 0.6);
      o.rotation.set(t * m.sp, t * 0.7, 0);
      o.scale.setScalar(m.s * (0.7 + 0.3 * Math.sin(t * 2.1 * m.sp + m.ph)));
      o.updateMatrix();
      dust.setMatrixAt(i, o.matrix);
    });
    dust.instanceMatrix.needsUpdate = true;
  };
  tick(0);
  return { group: g, tick };
}

// --- The rug, with braided rings -------------------------------------------------------------
function drawRug(g, W, H) {
  const c = W / 2, S = W / (RUG.r * 2);
  const rings = ['#e98f6f', '#f6d6a8', '#c96f5a', '#8fb9a8', '#f2c14e', '#f7e9d3', '#a7c4e5', '#e98f6f'];
  const band = 0.62 * S;
  const n = Math.ceil(c / band);
  for (let k = 0; k < n; k++) {
    const r1 = c - k * band, r0 = Math.max(0, r1 - band);
    g.fillStyle = rings[k % rings.length];
    g.beginPath(); g.arc(c, c, r1, 0, Math.PI * 2); g.arc(c, c, r0, 0, Math.PI * 2, true); g.fill();
    // the braid: little slanted stitches, alternating direction ring by ring
    const rm = (r0 + r1) / 2, steps = Math.max(8, Math.floor((Math.PI * 2 * rm) / 14));
    g.strokeStyle = 'rgba(90,50,40,0.22)';
    g.lineWidth = 3;
    for (let j = 0; j < steps; j++) {
      const a = (j / steps) * Math.PI * 2, da = (k % 2 ? 1 : -1) * 0.5 * (band / Math.max(rm, 1));
      g.beginPath();
      g.moveTo(c + Math.cos(a - da) * (r0 + 3), c + Math.sin(a - da) * (r0 + 3));
      g.lineTo(c + Math.cos(a + da) * (r1 - 3), c + Math.sin(a + da) * (r1 - 3));
      g.stroke();
    }
  }
}
function rug() {
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(1024, 1024, drawRug), roughness: 1, flatShading: true });
  const uv = (x, z) => [(x - RUG.x) / (RUG.r * 2) + 0.5, 0.5 - (z - RUG.z) / (RUG.r * 2)];
  const mesh = polarMesh(RUG.x, RUG.z, RUG.r, RUG.r, 26, 72, (x, z) => FLOOR + 0.005 + rugH(x, z), m, uv);
  mesh.receiveShadow = true;
  return mesh;
}

// --- Letter blocks ---------------------------------------------------------------------------
const letterCache = new Map();
function letterMat(ch, color) {
  const key = ch + color;
  if (!letterCache.has(key)) {
    letterCache.set(key, new THREE.MeshStandardMaterial({
      roughness: 0.85,
      map: canvasTexture(128, 128, (g, W, H) => {
        g.fillStyle = '#f2d2a0'; g.fillRect(0, 0, W, H);
        g.fillStyle = color;
        g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 14); g.fill();
        g.fillStyle = '#fffaf0';
        g.font = '700 76px Fredoka, "Arial Rounded MT Bold", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(ch, W / 2, H / 2 + 5);
      }),
    }));
  }
  return letterCache.get(key);
}
function letterBlock(rand, letters = null, s = 2.6) {
  const abc = 'ABCDEFGHIKLMNOPRSTUVWXYZ';
  const pick = (k) => letterMat(letters?.[k] ?? abc[Math.floor(rand() * abc.length)], BOX_COLORS[Math.floor(rand() * BOX_COLORS.length)]);
  return shadowy(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), [pick(0), pick(1), pick(2), pick(3), pick(4), pick(5)]));
}

// two block columns with a long plank across: a tunnel to drive through, with the sign on it
const TUNNEL_YAW = Math.atan2(-TUNNEL.dx, -TUNNEL.dz); // local +z faces the car coming from the landing
function tunnel(rand) {
  const g = new THREE.Group();
  [-1, 1].forEach((side) => {
    for (let k = 0; k < 2; k++) {
      const b = letterBlock(rand, side < 0 && k === 0 ? ['T', 'O', 'Y', 'S', 'A', 'B'] : null);
      b.position.set(side * TUNNEL.gap, 1.3 + k * 2.6, 0);
      b.rotation.y = (rand() - 0.5) * 0.08;
      g.add(b);
    }
  });
  const plank = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.0, 2.6), mat('#e8c08a'));
  plank.position.y = 5.7;
  const top = letterBlock(rand);
  top.position.set(0.3, 7.5, 0);
  top.rotation.y = 0.2;
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.4, 3), mat('#e4503f'));
  roof.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  roof.position.set(-2.6, 6.95, 0);
  g.add(shadowy(plank), top, shadowy(roof));
  // the paper sign, taped to the left column where the car comes in
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.25), new THREE.MeshStandardMaterial({ map: canvasTexture(512, 280, drawSign), roughness: 1, side: THREE.DoubleSide }));
  sign.position.set(-TUNNEL.gap, 1.55, 1.33);
  sign.rotation.z = -0.06;
  g.add(sign);
  g.position.set(TUNNEL.x, FLOOR, TUNNEL.z);
  g.rotation.y = TUNNEL_YAW;
  return g;
}
function drawSign(g, W, H) {
  g.fillStyle = '#fffaf0';
  g.fillRect(8, 22, W - 16, H - 40);
  g.fillStyle = 'rgba(255,236,160,0.85)';
  g.save(); g.translate(40, 30); g.rotate(-0.5); g.fillRect(-40, -14, 90, 28); g.restore();
  g.save(); g.translate(W - 40, 30); g.rotate(0.5); g.fillRect(-50, -14, 90, 28); g.restore();
  g.fillStyle = '#4f5bd5';
  g.font = `64px ${MARKER}`;
  g.fillText('secret', 52, 118);
  g.fillText('passage', 52, 196);
  // the arrow, drawn by hand (the marker font has no arrow)
  g.strokeStyle = '#e4503f'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(322, 108); g.quadraticCurveTo(390, 100, 458, 110); g.stroke();
  g.beginPath(); g.moveTo(430, 82); g.lineTo(462, 110); g.lineTo(428, 136); g.stroke();
}

function tower(rand) {
  const g = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const b = letterBlock(rand);
    b.position.set((rand() - 0.5) * 0.35, 1.3 + k * 2.6, (rand() - 0.5) * 0.35);
    b.rotation.y = (rand() - 0.5) * 0.6;
    g.add(b);
  }
  g.position.set(TOWER.x, FLOOR, TOWER.z);
  return g;
}

// --- A picture book propped open, face down, as a ramp ---------------------------------------
function drawCover(g, W, H) {
  g.fillStyle = '#4f8fe0'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffd35a';
  g.beginPath(); g.arc(W * 0.72, H * 0.3, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5fae5a'; g.fillRect(0, H * 0.72, W, H * 0.28);
  g.fillStyle = '#ff8a2e'; g.beginPath(); g.roundRect(W * 0.2, H * 0.55, 140, 60, 18); g.fill();
  g.fillStyle = '#2b2a33';
  [W * 0.2 + 30, W * 0.2 + 110].forEach((x) => { g.beginPath(); g.arc(x, H * 0.55 + 62, 18, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = '#fffaf0'; g.font = `56px ${MARKER}`; g.fillText('Vroom!', 30, 80);
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10);
}
function book() {
  const g = new THREE.Group();
  const len = Math.hypot(BOOK.half, BOOK.h), ang = Math.atan2(BOOK.h, BOOK.half);
  const cover = new THREE.MeshStandardMaterial({ map: canvasTexture(256, 256, drawCover), roughness: 0.8 });
  const edge = mat('#3a6fc0'), pages = mat('#fbf6e8');
  [-1, 1].forEach((side) => {
    const half = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(BOOK.hw * 2, 0.12, len), [edge, edge, cover, edge, edge, edge]);
    c.position.set(0, 0.06, side * len / 2);
    // the page block under each cover, as a thin wedge seen from the sides
    const p = new THREE.Mesh(new THREE.BoxGeometry(BOOK.hw * 2 - 0.3, 0.32, len - 0.4), pages);
    p.position.set(0, -0.12, side * (len / 2 - 0.05));
    half.add(c, p);
    half.rotation.x = side * ang;
    half.position.y = BOOK.h;
    g.add(half);
  });
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, BOOK.hw * 2, 8), edge);
  spine.rotation.z = Math.PI / 2;
  spine.position.y = BOOK.h + 0.04;
  g.add(spine);
  g.position.set(BOOK.x, FLOOR, BOOK.z);
  return shadowy(g);
}

// --- Crayons as logs, and the trail of little stubs to the bed --------------------------------
function crayon(color, len, r) {
  const g = new THREE.Group();
  const wax = mat(color), wrap = mat(lighter(color, 0.3)), band = mat(new THREE.Color(color).multiplyScalar(0.6).getStyle());
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), wax);
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, len * 0.62, 8), wrap);
  paper.position.y = -len * 0.08;
  [-0.36, 0.2].forEach((f) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.08, len * 0.05, 8), band);
    b.position.y = len * f;
    g.add(b);
  });
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r, r * 1.6, 8), wax);
  tip.position.y = len / 2 + r * 0.8;
  g.add(body, paper, tip);
  g.rotation.z = -Math.PI / 2; // lying down, tip towards +x
  const outer = new THREE.Group();
  outer.add(g);
  return shadowy(outer);
}
const crayonSegs = CRAYONS.map(([x, z, yaw]) => {
  const c = Math.cos(yaw), s = -Math.sin(yaw), L = 4.5 / 2;
  return [x - c * L, z - s * L, x + c * (L + 0.8), z + s * (L + 0.8)];
});
const trailCurve = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, FLOOR, z)), false, 'centripetal');

// --- The sock hill ---------------------------------------------------------------------------
function sock() {
  // a ribbon along the centre line, rounded off at both ends, lifted by the same height as the ground
  const nu = 70, nv = 14, pos = [], idx = [];
  const ext = sockLen + SOCK.w * 2;
  const pt = new THREE.Vector3(), tan = new THREE.Vector3();
  const curve = new THREE.CatmullRomCurve3(sockPts);
  for (let i = 0; i <= nu; i++) {
    const s = -SOCK.w + (i / nu) * ext;
    const u = Math.max(0, Math.min(1, s / sockLen));
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tan);
    const over = s < 0 ? s : s > sockLen ? s - sockLen : 0;
    const half = SOCK.w * Math.sqrt(Math.max(0, 1 - (over / SOCK.w) ** 2)) * 0.999;
    for (let j = 0; j <= nv; j++) {
      const f = (j / nv) * 2 - 1;
      const x = pt.x + tan.x * over - tan.z * f * half, z = pt.z + tan.z * over + tan.x * f * half;
      pos.push(x, FLOOR + sockH(x, z) + 0.02, z);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo = geo.toNonIndexed();
  const p = geo.attributes.position, cols = [], color = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const row = Math.floor(i / 3 / 2 / nv); // stripes follow the ribbon's rows, so they stay crisp round the bend
    const along = -SOCK.w + ((row + 0.5) / nu) * ext;
    let c;
    if (along < -SOCK.w * 0.55) c = '#c9c2b4'; // the opening of the cuff
    else if (along < 1.2) c = Math.floor((along + 3) / 0.3) % 2 ? '#fffaf0' : '#e9dfcc'; // ribbed cuff
    else if (along > sockLen - 0.6) c = '#8b70d9'; // the toe
    else if (along > 4.4 && along < 6.6 && cx < 25.4 && cz > -2) c = '#8b70d9'; // the heel
    else c = ['#e4503f', '#fffaf0', '#4f8fe0', '#fffaf0'][Math.floor((along - 1.2) / 0.85) % 4];
    color.set(c);
    for (let k = 0; k < 3; k++) cols.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide }));
  return shadowy(mesh);
}

// --- A building-brick house ------------------------------------------------------------------
function brickHouse() {
  const g = new THREE.Group();
  const { w: W, d: D } = HOUSE, BH = 0.96, L = 1.6, T = 0.8, courses = 4;
  const red = mat('#e4503f'), white = mat('#fbf6ee'), yellow = mat('#ffc93c'), blue = mat('#4f8fe0');
  const studGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 10);
  const studs = []; // [x, y, z, material]
  const holes = [
    { face: 'front', a: -0.8, b: 0.8, c0: 0, c1: 2 }, // door
    { face: 'front', a: 1.6, b: 2.8, c0: 1, c1: 2 }, { face: 'front', a: -2.8, b: -1.6, c0: 1, c1: 2 },
    { face: 'side', a: -0.8, b: 0.8, c0: 1, c1: 2 },
  ];
  const isHole = (face, c, a0, a1) => holes.some((h) => h.face === face && c >= h.c0 && c <= h.c1 && a1 > h.a + 0.01 && a0 < h.b - 0.01);
  const brick = (len, depth, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(len - 0.04, BH - 0.04, depth - 0.04), m);
    b.position.set(x, y, z);
    g.add(b);
  };
  for (let c = 0; c < courses; c++) {
    const y = BH * (c + 0.5), off = (c % 2) * L / 2;
    const m = c === courses - 1 ? white : red;
    // front and back walls run along x
    [1, -1].forEach((sz) => {
      for (let a = -W / 2 - off; a < W / 2; a += L) {
        const a0 = Math.max(-W / 2, a), a1 = Math.min(W / 2, a + L);
        if (a1 - a0 < 0.2 || (sz > 0 && isHole('front', c, a0, a1))) continue;
        brick(a1 - a0, T, (a0 + a1) / 2, y, sz * (D / 2 - T / 2), m);
      }
    });
    // the side walls run along z between them
    [1, -1].forEach((sx) => {
      const lim = D / 2 - T;
      for (let a = -lim - off; a < lim; a += L) {
        const a0 = Math.max(-lim, a), a1 = Math.min(lim, a + L);
        if (a1 - a0 < 0.2 || isHole('side', c, a0, a1)) continue;
        brick(T, a1 - a0, sx * (W / 2 - T / 2), y, (a0 + a1) / 2, m);
      }
    });
  }
  // door and windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, BH * 3 - 0.1, 0.3), blue);
  door.position.set(0, (BH * 3) / 2, D / 2 - 0.45);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), yellow);
  knob.position.set(0.45, BH * 1.5, D / 2 - 0.26);
  g.add(door, knob);
  const glass = mat('#bfe6ff', { emissive: '#d9f1ff', emissiveIntensity: 0.3 });
  [[2.2, D / 2 - 0.4, 0], [-2.2, D / 2 - 0.4, 0], [W / 2 - 0.4, 0, Math.PI / 2], [-W / 2 + 0.4, 0, Math.PI / 2]].forEach(([x, z, r]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, BH * 2 - 0.1, 0.12), glass);
    p.position.set(x, BH * 2, z);
    p.rotation.y = r;
    g.add(p);
  });
  // stepped roof of yellow plates, studs on every ledge
  const y0 = BH * courses;
  for (let k = 0; k < 4; k++) {
    const d = D + 0.6 - k * 1.3;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.6, d), yellow);
    plate.position.set(0, y0 + 0.3 + k * 0.6, 0);
    g.add(plate);
    const sy = y0 + 0.6 + k * 0.6 + 0.1;
    for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.8) {
      if (k < 3) [1, -1].forEach((s) => studs.push([x, sy, s * (d / 2 - 0.33)]));
      else for (let z = -d / 2 + 0.35; z < d / 2; z += 0.8) studs.push([x, sy, z]);
    }
  }
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), red);
  chimney.position.set(-1.8, y0 + 2.2, -0.6);
  g.add(chimney);
  studs.push([-1.8, y0 + 3.1, -0.6]);
  const inst = new THREE.InstancedMesh(studGeo, yellow, studs.length);
  const o = new THREE.Object3D();
  studs.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
  g.add(inst);
  g.position.set(HOUSE.x, FLOOR, HOUSE.z);
  g.rotation.y = HOUSE.yaw;
  return shadowy(g);
}

// --- The sleeping cat ------------------------------------------------------------------------
function cat() {
  const g = new THREE.Group();
  const fur = mat('#f0a35e'), cream = mat('#fbe3c4'), stripe = mat('#d47f3c'), pink = mat('#f59bb0'), ink = mat('#2b2a33');
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), fur);
  body.scale.set(2.5, 1.35, 2.0);
  body.position.y = 1.15;
  // tabby stripes over the back
  [-0.45, -0.1, 0.25].forEach((x) => {
    const r = Math.sqrt(1 - x * x) * 1.01;
    const s = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 3, 12, Math.PI * 0.7), stripe);
    s.rotation.set(0, Math.PI / 2, Math.PI * 0.15);
    s.position.set(x, 0, 0);
    body.add(s);
  });
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), fur);
  skull.scale.set(1.0, 0.82, 1.05);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), cream);
  muzzle.scale.set(0.8, 0.7, 1.2);
  muzzle.position.set(0.82, -0.25, 0);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), pink);
  nose.position.set(1.15, -0.1, 0);
  const ears = [-1, 1].map((s) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 3), fur);
    ear.position.set(-0.05, 0.92, s * 0.5);
    ear.rotation.set(s * 0.3, Math.PI / 6, -0.1);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 3), pink);
    inner.position.set(0.16, -0.1, 0);
    ear.add(inner);
    return ear;
  });
  // closed sleepy eyes: little downward arcs
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 4, 8, Math.PI), ink);
    eye.position.set(0.9, 0.15, s * 0.36);
    eye.rotation.set(0, Math.PI / 2 - s * 0.25, Math.PI);
    head.add(eye);
  });
  head.add(skull, muzzle, nose, ...ears);
  head.position.set(2.05, 0.95, 1.0);
  head.rotation.set(0.25, -0.35, -0.2);
  const paws = [0.55, 1.35].map((z) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), cream);
    p.scale.set(1.4, 0.7, 1);
    p.position.set(2.7, 0.25, z);
    return p;
  });
  g.add(body, head, ...paws);
  // the tail curls round the front, one bead at a time so its tip can twitch
  const tail = [];
  for (let i = 0; i < 10; i++) {
    const r = 0.42 - i * 0.017;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 5), i > 7 ? stripe : fur);
    tail.push(b);
    g.add(b);
  }
  const zMat = new THREE.SpriteMaterial({ map: canvasTexture(64, 64, (c, W, H) => { c.fillStyle = '#5b5fd6'; c.font = `52px ${MARKER}`; c.textAlign = 'center'; c.fillText('z', W / 2, H * 0.78); }), transparent: true, depthWrite: false });
  const zs = [0, 1, 2].map(() => { const s = new THREE.Sprite(zMat.clone()); s.userData.noInk = true; g.add(s); return s; });
  g.position.set(CAT.x, groundLocal(CAT.x, CAT.z), CAT.z);
  g.rotation.y = CAT.yaw;
  shadowy(g);

  let twitch = 0, cool = 0;
  const pose = (t) => {
    body.scale.y = 1.35 * (1 + 0.035 * Math.sin(t * 1.7));
    head.position.y = 0.95 + 0.03 * Math.sin(t * 1.7 - 0.4);
    const amp = twitch;
    tail.forEach((b, i) => {
      const f = i / (tail.length - 1);
      const tipness = Math.max(0, (f - 0.45) / 0.55) ** 2;
      const a = Math.PI * 1.02 + f * Math.PI * 0.95 + amp * tipness * 0.5 * Math.sin(t * 17 - i * 0.9);
      b.position.set(Math.cos(a) * 2.95, 0.34 + amp * tipness * (0.9 + 0.4 * Math.sin(t * 13 - i)), Math.sin(a) * 2.45 - 0.1);
    });
    ears[1].rotation.x = 0.3 + amp * 0.5 * Math.max(0, Math.sin(t * 26));
    zs.forEach((s, k) => {
      const p = (t * 0.33 + k / 3) % 1;
      s.position.set(2.2 + p * 0.8, 1.9 + p * 2.6, 1.0 - p * 0.5 + Math.sin(p * 9) * 0.2);
      s.scale.setScalar(0.45 + p * 0.5);
      s.material.opacity = Math.sin(p * Math.PI) * (1 - Math.min(1, twitch * 1.5));
    });
  };
  pose(0);
  return {
    group: g,
    // poke: something woke it up a little (a honk or a car driving close)
    poke() { if (cool <= 0) { twitch = 1.4; cool = 3; } },
    tick(dt, t) {
      cool -= dt;
      twitch = Math.max(0, twitch - dt * 1.1);
      pose(t);
    },
  };
}

// --- The bed, with the blanket hanging down to the floor like a curtain -----------------------
function drawBlanket(g, W, H, hem) {
  g.fillStyle = '#5a7fd6'; g.fillRect(0, 0, W, H);
  const rand = rng(12);
  const star = (x, y, r) => {
    g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  };
  for (let k = 0; k < 26; k++) {
    g.fillStyle = k % 3 ? '#ffd35a' : '#fffaf0';
    star(rand() * W, rand() * (H - (hem ? 70 : 0)), 12 + rand() * 14);
  }
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (let k = 0; k < 60; k++) { g.beginPath(); g.arc(rand() * W, rand() * H, 3, 0, Math.PI * 2); g.fill(); }
  if (hem) {
    g.fillStyle = '#ffd35a'; g.fillRect(0, H - 46, W, 46);
    g.fillStyle = '#ff9a2e';
    for (let x = 0; x < W; x += 32) { g.beginPath(); g.arc(x + 16, H - 46, 14, 0, Math.PI); g.fill(); }
  }
}
function bed() {
  const g = new THREE.Group();
  const wood = mat('#f3c98b'), paint = mat('#8fc1e3'), sheet = mat('#fbf3e4'), pillowM = mat('#fffaf2');
  const top = FLOOR + 8;
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  [[BED.x0 + 0.6, -12.2], [BED.x1 - 0.6, -12.2], [BED.x0 + 0.6, BED.z1 - 0.6], [BED.x1 - 0.6, BED.z1 - 0.6]].forEach(([x, z]) =>
    add(new THREE.BoxGeometry(1.1, 4.4, 1.1), wood, x, FLOOR + 2.2, z));
  add(new THREE.BoxGeometry(BED.x1 - BED.x0, 1.2, BED.z1 + 12.3), wood, (BED.x0 + BED.x1) / 2, FLOOR + 4.2, (BED.z1 - 12.3) / 2);
  add(new THREE.BoxGeometry(BED.x1 - BED.x0 - 0.4, 2.6, BED.z1 + 12), sheet, (BED.x0 + BED.x1) / 2, FLOOR + 6.1, (BED.z1 - 12.3) / 2);
  // headboard with a star on it
  add(new THREE.BoxGeometry(BED.x1 - BED.x0 + 0.4, 13, 0.7), paint, (BED.x0 + BED.x1) / 2, FLOOR + 6.5, -12.5);
  const sh = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.75 : 1.7; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starM = add(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), mat('#ffd35a'), (BED.x0 + BED.x1) / 2, FLOOR + 10.6, -12.15);
  starM.rotation.z = 0.1;
  const pillow = add(new THREE.SphereGeometry(1, 10, 6), pillowM, (BED.x0 + BED.x1) / 2, top + 0.2, -10.2);
  pillow.scale.set(3.8, 0.75, 1.6);
  // a small plush bunny peeking over the blanket
  const bun = new THREE.Group();
  const pinkish = mat('#f7c6d4');
  const bh = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), pinkish);
  const be = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 2, 6), pinkish); e.position.set(s * 0.35, 1.05, 0); e.rotation.z = s * -0.2; return e; });
  bun.add(bh, ...be);
  bun.position.set(BED.x0 + 2.6, top + 0.75, -8.6);
  g.add(bun);

  // the blanket over the top
  const texTop = canvasTexture(512, 512, (c, W, H) => drawBlanket(c, W, H, false));
  texTop.wrapS = texTop.wrapT = THREE.RepeatWrapping;
  texTop.repeat.set(2, 3);
  const blanketTop = new THREE.MeshStandardMaterial({ map: texTop, roughness: 1, flatShading: true });
  add(new THREE.BoxGeometry(BED.x1 - BED.side + 0.2, 0.45, BED.curtain + 8.2), blanketTop, (BED.side + BED.x1) / 2, top + 0.05, (BED.curtain - 8.2) / 2);
  add(new THREE.BoxGeometry(BED.x1 - BED.side - 0.4, 0.5, 1.2), sheet, (BED.side + BED.x1) / 2, top + 0.15, -8.4); // the sheet folded back

  // curtains: wavy sheets from the mattress top down to just above the floor
  const texHem = canvasTexture(512, 512, (c, W, H) => drawBlanket(c, W, H, true));
  texHem.wrapS = THREE.RepeatWrapping;
  const hemMat = (rep) => { const t = texHem.clone(); t.needsUpdate = true; t.repeat.set(rep, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 1, flatShading: true, side: THREE.DoubleSide }); };
  const hemY = (x) => FLOOR + 0.55 + 0.8 * Math.exp(-(((x - GLOW.x) / 1.7) ** 2)); // lifted a little where the glow leaks out
  const drape = (len, rep, place) => {
    const nu = 56, nv = 6, geo = new THREE.PlaneGeometry(1, 1, nu, nv);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
      const [x, y, z] = place(u * len, v);
      p.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, hemMat(rep));
  };
  const fold = (s, v) => 0.22 * Math.sin(s * 1.9) * (1 - v * 0.7) + 0.06 * Math.sin(s * 5.3);
  const front = drape(BED.x1 - BED.side, 2, (s, v) => {
    const x = BED.side + s, y0 = hemY(x);
    return [x, y0 + (top + 0.25 - y0) * v, BED.curtain + fold(s, v)];
  });
  const side = drape(BED.curtain + 13, 3, (s, v) => {
    const z = BED.curtain - s, y0 = FLOOR + 0.55;
    return [BED.side - fold(s + 1.3, v), y0 + (top + 0.25 - y0) * v, z];
  });
  g.add(front, side);
  shadowy(g);

  // the soft glow under the blanket: a warm strip behind the hem, light spilling onto the floor
  const strip = noInk(new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.6, 0.2), new THREE.MeshBasicMaterial({ color: '#ffd27a' })));
  strip.position.set(GLOW.x, FLOOR + 0.8, BED.curtain - 0.7);
  const pool = noInk(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 128, (c, W, H) => {
      const gr = c.createRadialGradient(W / 2, 0, 4, W / 2, 0, W / 2);
      gr.addColorStop(0, 'rgba(255,210,120,1)'); gr.addColorStop(0.5, 'rgba(255,190,100,0.35)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
      c.fillStyle = gr; c.fillRect(0, 0, W, H);
    }),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6,
  })));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(GLOW.x, FLOOR + 0.04, BED.curtain + 2.5);
  pool.renderOrder = 2;
  const light = new THREE.PointLight('#ffc56b', 6, 11, 1.6);
  light.position.set(GLOW.x, FLOOR + 0.9, BED.curtain + 0.5);
  g.add(strip, pool, light);
  return { group: g, light, pool, strip, baseLight: 6, basePool: 0.6 };
}

// --- The marble that rolls along the trail and under the blanket now and then -----------------
function marble() {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshStandardMaterial({ color: '#8fdcff', emissive: '#3aa0e0', emissiveIntensity: 0.25, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.8 }));
  const core = new THREE.Mesh(new THREE.TorusKnotGeometry(0.16, 0.05, 24, 4, 2, 3), mat('#ff8a2e'));
  ball.add(core);
  g.add(ball);
  ball.castShadow = true;
  const PERIOD = 11, ROLL = 6.5;
  const p = new THREE.Vector3(), q = new THREE.Vector3(), axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  let last = null;
  return {
    group: g,
    tick(t) {
      const ph = (t + 3) % PERIOD;
      if (ph > ROLL) { g.visible = false; last = null; return; }
      g.visible = true;
      const u = 1 - (1 - ph / ROLL) ** 1.5;
      trailCurve.getPointAt(Math.min(1, u), p);
      g.position.set(p.x, FLOOR + 0.42, p.z);
      if (last) {
        q.copy(p).sub(last);
        const d = q.length();
        if (d > 1e-5) {
          axis.set(q.z, 0, -q.x).normalize();
          ball.quaternion.premultiply(turn.setFromAxisAngle(axis, d / 0.42));
        }
      }
      last = (last || new THREE.Vector3()).copy(p);
    },
  };
}

// --- Driving on the floor ----------------------------------------------------------------------
export function roomWorld(track) {
  const L = (x, z) => [x - DESK.x, z - DESK.z];
  const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * (DESK.w / 2 - 1.4), b * (DESK.d / 2 - 1.4)]);
  const marks = track.localFootprints;
  // low bits of the track (the bottom of the spiral) are in the way too; the landing ramp is flat
  const low = track.samples
    .filter((q, i) => i % 4 === 0 && q.tag !== 'land' && q.p.y - DESK.top < FLOOR + 2.4)
    .map((q) => [q.p.x - DESK.x, q.p.z - DESK.z]);
  const m = CAR_R * 0.7;
  return {
    ground: (wx, wz) => DESK.top + groundLocal(...L(wx, wz)),
    blocked(wx, wz) {
      const [x, z] = L(wx, wz);
      // invisible walls round the room
      if (x < ROOM.x0 + 1 || x > ROOM.x1 - 1 || z < ROOM.z0 + 0.8 || z > ROOM.z1 - 1) return true;
      for (const [lx, lz] of legs) if (Math.abs(x - lx) < 0.8 + m && Math.abs(z - lz) < 0.8 + m) return true;
      if (x > 10.6 - m && x < 17.4 + m && z > -9 - m && z < 11 + m) return true; // drawer pedestal
      for (const [fx, fz, r] of marks) if (Math.hypot(x - fx, z - fz) < r * 0.8 + m) return true;
      for (const [lx, lz] of low) if (Math.hypot(x - lx, z - lz) < 1.5 + m) return true;
      for (const [ax, az, bx, bz] of crayonSegs) if (segDist(x, z, ax, az, bx, bz) < 0.5 + m) return true;
      if (Math.hypot(x - CAT.x, z - CAT.z) < CAT.r) return true;
      if (inBox(x, z, HOUSE.x, HOUSE.z, HOUSE.yaw, HOUSE.w / 2 + 0.3, HOUSE.d / 2 + 0.3, m)) return true;
      for (const s of [-1, 1]) if (inBox(x, z, TUNNEL.x + s * TUNNEL.gap * -TUNNEL.dz, TUNNEL.z + s * TUNNEL.gap * TUNNEL.dx, TUNNEL_YAW, 1.3, 1.3, m)) return true;
      if (Math.hypot(x - TOWER.x, z - TOWER.z) < 1.9 + m) return true;
      for (const [bx, bz, yaw] of LOOSE_BLOCKS) if (inBox(x, z, bx, bz, yaw, 1.3, 1.3, m)) return true;
      if (x > BED.side - 0.4 - m && z < BED.curtain + 0.4 + m) return true; // the bed (the way under it comes later)
      return false;
    },
    offRoad: () => false,
    nearest: () => ({ x: EXIT.x + DESK.x, z: EXIT.z + DESK.z, yaw: EXIT.yaw }),
  };
}

export function buildRoom(track, { onHint = () => {} } = {}) {
  const group = new THREE.Group();
  const rand = rng(404);
  const sun = sunbeams();
  group.add(floorboards(), wall(), sun.group, rug(), tunnel(rand), tower(rand), book(), sock(), brickHouse());
  LOOSE_BLOCKS.forEach(([x, z, yaw], k) => {
    const b = letterBlock(rand);
    b.position.set(x, FLOOR + 1.3, z);
    b.rotation.y = yaw;
    if (k === 1) { b.rotation.z = 0.3; b.position.y += 0.35; } // tipped against... nothing, just lopsided
    group.add(b);
  });
  CRAYONS.forEach(([x, z, yaw, color]) => {
    const c = crayon(color, 4.5, 0.5);
    c.position.set(x, FLOOR + 0.5, z);
    c.rotation.y = yaw;
    group.add(c);
  });
  // the trail of dropped crayon stubs, from the landing ramp to the bed
  const stubColors = ['#e4503f', '#ffc93c', '#4f8fe0', '#5fae5a', '#8b70d9', '#ff9a2e'];
  const n = Math.floor(trailCurve.getLength() / 1.7);
  for (let k = 1; k < n; k++) {
    const p = trailCurve.getPointAt(k / n);
    const side = (k % 2 ? 1 : -1) * (0.5 + rand() * 0.5);
    const t = trailCurve.getTangentAt(k / n);
    const c = crayon(stubColors[k % stubColors.length], 0.7 + rand() * 0.4, 0.17);
    c.position.set(p.x - t.z * side, FLOOR + 0.17, p.z + t.x * side);
    c.rotation.y = rand() * Math.PI * 2;
    group.add(c);
  }
  const kitty = cat();
  const sleepy = bed();
  const ball = marble();
  group.add(kitty.group, sleepy.group, ball.group);

  const world = roomWorld(track);
  let honkAt = -1, honkPos = null, hinted = false;
  let audio = null;
  const beep = () => {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime;
      [0, 0.17].forEach((dt, k) => {
        const o = audio.createOscillator(), gn = audio.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(k ? 520 : 620, t0 + dt);
        gn.gain.setValueAtTime(0.0001, t0 + dt);
        gn.gain.exponentialRampToValueAtTime(0.08, t0 + dt + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.14);
        o.connect(gn).connect(audio.destination);
        o.start(t0 + dt);
        o.stop(t0 + dt + 0.16);
      });
    } catch (e) { /* no sound, no problem */ }
  };
  let clock = 0;
  return {
    group,
    world,
    // meep meep: the cat's tail twitches if you honk anywhere near it
    honk(carPos) {
      beep();
      honkAt = clock;
      honkPos = carPos.clone();
    },
    tick(dt, t, { car, driving }) {
      clock = t;
      sun.tick(t);
      ball.tick(t);
      const lx = car.position.x - DESK.x, lz = car.position.z - DESK.z;
      if (driving) {
        if (Math.hypot(lx - CAT.x, lz - CAT.z) < 7.5) kitty.poke();
        if (Math.hypot(lx - GLOW.x, lz - GLOW.z) < 7) { if (!hinted) { hinted = true; onHint('Something is glowing under the bed…'); } }
        else if (Math.hypot(lx - GLOW.x, lz - GLOW.z) > 14) hinted = false;
      }
      if (honkPos && t - honkAt < 0.5 && Math.hypot(honkPos.x - DESK.x - CAT.x, honkPos.z - DESK.z - CAT.z) < 24) { kitty.poke(); honkPos = null; }
      kitty.tick(dt, t);
      const pulse = 0.85 + 0.15 * Math.sin(t * 1.3);
      sleepy.light.intensity = sleepy.baseLight * pulse;
      sleepy.pool.material.opacity = sleepy.basePool * pulse;
    },
    setTime(t) {
      sunMats.beam.opacity = 0.1 * (1 - t) + 0.02 * t;
      sunMats.patch.opacity = 0.2 * (1 - t) + 0.03 * t;
      sunMats.dust.opacity = 0.85 * (1 - t) + 0.15 * t;
      glassMat.emissive.set(t > 0.5 ? '#f3a07e' : '#d9f1ff');
      glassMat.emissiveIntensity = 0.6 * (1 - t) + 0.9 * t;
      sleepy.baseLight = 6 + 8 * t;
      sleepy.basePool = 0.6 + 0.35 * t;
    },
  };
}
