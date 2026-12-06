import * as THREE from 'three';
import { mat, shadowy, rng } from './props.js';
import { DESK, canvasTexture, MARKER } from './desk.js';
import { heightAt } from './terrain.js';
import { LANDING } from './toytrack.js';
import { audio as sharedAudio, sfxOut } from './sound.js';

// The kid's bedroom floor around the desk: an open area to explore after the toy track lands,
// with no fixed road. Warm floorboards, a round woven rug with a sleeping cat on it, letter
// blocks, a picture-book ramp, crayon logs, a sock hill, a brick house and the bed in the corner.
// The track lands on the rug at the left of the room; soft hints lead right across it to the bed:
// a trail of dropped crayon stubs past the props, a paper sign taped to the block tunnel, a marble
// that rolls under the blanket now and then, and a warm glow pulsing under it.
// Everything is in desk coordinates (the group is added to the desk's group).

const FLOOR = -3 - DESK.top; // world y -3, level with the bottom of the diorama boards
export const ROOM = { x0: -30, x1: 49.5, z0: -13.2, z1: 38 }; // the right edge meets the meadow board
const CAR_R = 0.75;

const RUG = { x: -14, z: 25, r: 8.5 };
const CAT = { x: -10.2, z: 29.8, r: 3.5, yaw: 0.5 };
const BOOK = { x: -25.4, z: 2, hw: 2.4, half: 4.5, h: 1.8 };
// the sock lies flat in an L beside the trail: the leg runs along x from the cuff, then the foot turns towards the front
const SOCK = { w: 2.4, h: 1.2, path: [[3.6, 31.4], [8, 31.4], [11.2, 32], [12.8, 33.6], [13, 35]] };
const HOUSE = { x: -4, z: 34, yaw: -0.22, w: 6.4, d: 4.8 };
// The bed: headboard against the back wall, one long side (the way in, through the blanket) facing
// into the room, the other against the diorama board, where the ramp goes up onto Meadow Road.
const BED = { x0: 35.2, x1: 49.2, z0: -12.8, z1: 21.6, top: FLOOR + 9 };
const STORE = 5.5;
const BED_LEGS = [[BED.x0 + 0.9, BED.z0 + 1.2], [BED.x1 - 0.7, BED.z0 + 1.2], [BED.x0 + 0.9, BED.z1 - 0.9], [BED.x1 - 0.7, BED.z1 - 0.9], [BED.x0 + 0.9, 4.6], [BED.x1 - 0.7, 4.6]]; // storage boxes fill the head end underneath, so the passage is the part nearest the foot
const TRAY = { x0: 36.6, x1: 42.6, z0: 19.3, z1: 21.0 }; // a shallow tray of old toys along the foot
// the ramp out of the passage, up to the meadow road's first metre at world (-12, 3.5)
const RAMP = { x0: 43.4, x1: 50, z: 17.5, hw: 2.2, rise: heightAt(DESK.x + 50, DESK.z + 17.5) - (DESK.top + FLOOR) }; // lands on the board's west edge
const rampTop = (x, z) => (Math.abs(z - RAMP.z) < RAMP.hw && x > RAMP.x0 && x <= RAMP.x1 ? (RAMP.rise * (x - RAMP.x0)) / (RAMP.x1 - RAMP.x0) : 0);
const FLASH = { x: 37.6, z: 9.4, yaw: -0.72 };
const DINO = { x: 46.2, z: 9.6, yaw: 2.3 };
const LOST = { x: 41.4, z: 12.6 };
const WALL_TOP = 30; // (desk coordinates: the floor is at -14, so the ceiling's about two and a half metres up at the toy's scale)
const WIN = { x0: 28.4, x1: 34.2, y0: -8, y1: 6, z: -13.2 };
const TUNNEL = { x: 28.6, z: 22.8, dx: 0.775, dz: -0.632, gap: 2.9 };
const TOWER = { x: 41, z: 31 };
const GLOW = { x: 33.6, z: 15.4 }; // just outside the blanket, where the way in is
// where the landing ramp lets the car off, and the trail from there across the room and under the blanket
export const EXIT = { x: LANDING.x, z: LANDING.z, yaw: 0 };
const TRAIL = [[-14.6, 24.9], [-8, 25.6], [-1, 27.4], [6, 28.2], [13, 27.8], [19, 27], [24.5, 25.4], [28.6, 22.8], [31.6, 19.6], [33.8, 16.8], [36.6, 15.4], [39, 15.2]];
const CRAYONS = [
  [-26, 11, 0.3, '#e4503f'], [2.5, 22.9, 1.2, '#4f8fe0'], [-27.6, 25, -0.4, '#5fae5a'], [-17, 36.4, 0.1, '#ffc93c'],
  [18.5, 35.4, 0.5, '#8b70d9'], [20, -6, 0.2, '#ff9a2e'], [44, 27.6, 0.7, '#e4503f'], [29.5, 33.4, -0.2, '#4f8fe0'],
  [-24, -8, 0.4, '#5fae5a'],
];
const LOOSE_BLOCKS = [[-26.4, 31, 0.3], [16.8, 32.2, -0.5], [44.4, 34.4, 0.9]];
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
const SOCK_BOX = [Math.min(...SOCK.path.map((q) => q[0])) - SOCK.w * 2, Math.max(...SOCK.path.map((q) => q[0])) + SOCK.w * 2,
  Math.min(...SOCK.path.map((q) => q[1])) - SOCK.w * 2, Math.max(...SOCK.path.map((q) => q[1])) + SOCK.w * 2];
const sockH = (x, z) => {
  if (x < SOCK_BOX[0] || x > SOCK_BOX[1] || z < SOCK_BOX[2] || z > SOCK_BOX[3]) return 0;
  const q = sockNear(x, z).d / SOCK.w;
  return q < 1 ? SOCK.h * (1 - q * q) ** 1.5 : 0;
};
const bookH = (x, z) =>
  Math.abs(x - BOOK.x) < BOOK.hw && Math.abs(z - BOOK.z) < BOOK.half ? 0.12 + BOOK.h * (1 - Math.abs(z - BOOK.z) / BOOK.half) : 0;
export function groundLocal(x, z) {
  return FLOOR + Math.max(rugH(x, z), sockH(x, z), bookH(x, z), rampTop(x, z));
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
  const z = WIN.z, t = 0.6, top = WALL_TOP;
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

// The other three walls and the ceiling close the room in, so the diorama can't be seen from the
// bedroom: you only get to it through the passage under the bed. They're one-sided, facing in, so
// from outside (looking into the room from above, or a camera that's swung out past a wall) they
// don't get in the way. The wall behind the bed has a little arched mousehole where the ramp goes
// through.
export const HOLE = { z: 17.5, hw: 2.9, rise: 4.3 }; // (the arch: its middle, half its width, and where its round top starts)
// (the walls that face away from the sun and the ceiling would only get the green from the ground light,
// so they mostly glow their own soft colour instead, which goes down with the light at dusk)
const shadeMats = [];
const shadeDay = [new THREE.Color('#ead3b8'), new THREE.Color('#f4e8d6')], shadeDusk = [new THREE.Color('#4b3d58'), new THREE.Color('#3b3150')];
function closeIn() {
  const g = new THREE.Group();
  const skirt = mat('#e8c9a4'), wood = mat('#d9a66b');
  const shaded = (c) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, emissive: '#ffffff' }); shadeMats.push(m); return m; };
  const paint = shaded('#a2968a'), ceil = shaded('#8c857e');
  const H = WALL_TOP - FLOOR, d = ROOM.z1 - ROOM.z0, w = ROOM.x1 - ROOM.x0;
  const plane = (pw, ph, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), m); o.receiveShadow = true; o.castShadow = false; g.add(o); return o; };
  const west = plane(d, H, paint);
  west.rotation.y = Math.PI / 2;
  west.position.set(ROOM.x0, FLOOR + H / 2, (ROOM.z0 + ROOM.z1) / 2);
  const front = plane(w, H, paint);
  front.rotation.y = Math.PI;
  front.position.set((ROOM.x0 + ROOM.x1) / 2, FLOOR + H / 2, ROOM.z1);
  const top = plane(w, d, ceil);
  top.rotation.x = Math.PI / 2;
  top.position.set((ROOM.x0 + ROOM.x1) / 2, WALL_TOP, (ROOM.z0 + ROOM.z1) / 2);
  // the east wall, behind the bed, with the mousehole in it (drawn in its own plane: across is z, up is y)
  const wallShape = new THREE.Shape();
  wallShape.moveTo(ROOM.z0, FLOOR); wallShape.lineTo(HOLE.z - HOLE.hw, FLOOR); wallShape.lineTo(HOLE.z - HOLE.hw, FLOOR + HOLE.rise);
  wallShape.absarc(HOLE.z, FLOOR + HOLE.rise, HOLE.hw, Math.PI, 0, true);
  wallShape.lineTo(HOLE.z + HOLE.hw, FLOOR); wallShape.lineTo(ROOM.z1, FLOOR); wallShape.lineTo(ROOM.z1, WALL_TOP); wallShape.lineTo(ROOM.z0, WALL_TOP); wallShape.lineTo(ROOM.z0, FLOOR);
  const east = new THREE.Mesh(new THREE.ShapeGeometry(wallShape, 16), paint);
  east.rotation.y = -Math.PI / 2; // (its across runs along +z, and it faces back into the room)
  east.position.x = ROOM.x1;
  east.receiveShadow = true;
  g.add(east);
  // a wooden frame round the mousehole, as deep as the wall is thick
  const ring = new THREE.Shape(), ow = HOLE.hw + 0.45;
  ring.moveTo(HOLE.z - ow, FLOOR); ring.lineTo(HOLE.z - ow, FLOOR + HOLE.rise);
  ring.absarc(HOLE.z, FLOOR + HOLE.rise, ow, Math.PI, 0, true);
  ring.lineTo(HOLE.z + ow, FLOOR); ring.lineTo(HOLE.z + HOLE.hw, FLOOR); ring.lineTo(HOLE.z + HOLE.hw, FLOOR + HOLE.rise);
  ring.absarc(HOLE.z, FLOOR + HOLE.rise, HOLE.hw, 0, Math.PI, false);
  ring.lineTo(HOLE.z - HOLE.hw, FLOOR); ring.lineTo(HOLE.z - ow, FLOOR);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.55, bevelEnabled: false, curveSegments: 14 }), wood);
  frame.rotation.y = -Math.PI / 2;
  frame.position.x = ROOM.x1 + 0.5;
  g.add(frame);
  // skirting boards along the side walls (the front one stays plain, nearest the camera)
  const sk = (ax, az, bx, bz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx - ax) + 0.4, 1.4, Math.abs(bz - az) + 0.4), skirt); o.position.set((ax + bx) / 2, FLOOR + 0.7, (az + bz) / 2); g.add(o); };
  sk(ROOM.x0 + 0.2, ROOM.z0, ROOM.x0 + 0.2, ROOM.z1);
  sk(ROOM.x1 - 0.2, ROOM.z0, ROOM.x1 - 0.2, HOLE.z - HOLE.hw - 0.5);
  sk(ROOM.x1 - 0.2, HOLE.z + HOLE.hw + 0.5, ROOM.x1 - 0.2, ROOM.z1);
  // the bedroom door, on the left wall
  const door = new THREE.Group();
  const dw = 15, dh = 31, dz = 19;
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); door.add(o); return o; };
  add(new THREE.BoxGeometry(0.5, dh + 1, dw + 2), mat('#fbf4e6'), ROOM.x0 + 0.25, FLOOR + (dh + 1) / 2, dz);
  add(new THREE.BoxGeometry(0.5, dh, dw), mat('#9fc7e8'), ROOM.x0 + 0.45, FLOOR + dh / 2, dz);
  [[dh * 0.72, 0.34], [dh * 0.3, 0.42]].forEach(([y, hh]) => add(new THREE.BoxGeometry(0.2, dh * hh * 0.7, dw * 0.7), mat('#b5d6f0'), ROOM.x0 + 0.75, FLOOR + y, dz));
  add(new THREE.SphereGeometry(0.75, 10, 8), mat('#ffd35a'), ROOM.x0 + 1.1, FLOOR + dh * 0.48, dz + dw / 2 - 2);
  door.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  g.add(door);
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
// the marble only rolls the last stretch, from the block tunnel to under the blanket
const marbleCurve = new THREE.CatmullRomCurve3(TRAIL.slice(-6).map(([x, z]) => new THREE.Vector3(x, FLOOR, z)), false, 'centripetal');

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
    else if (along > 4.4 && along < 6.6 && cx > 8.6 && cz < 32.4) c = '#8b70d9'; // the heel, on the outside of the bend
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
// The bed stands in the back right corner, its headboard against the wall and one long side
// against the diorama board. The blanket hangs to the floor down both long sides like a curtain.
// Through the side facing the room is the secret passage: dim and blue under the bed, lit by an
// old flashlight, and on the far side a ramp up through the blanket onto the board, right where
// the meadow road starts.
function makeCurtain({ len, base, out, hem, top, rep }) {
  const nu = 60, nv = 7, geo = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = geo.attributes.position;
  const uv = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) + 0.5, p.getY(i) + 0.5);
  const tex = curtainTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(rep, 1);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
  const st = { c: len / 2, b: 0, vb: 0 };
  const fold = (s, v) => 0.22 * Math.sin(s * 1.9) * (1 - v * 0.7) + 0.06 * Math.sin(s * 5.3);
  const shape = (t) => {
    for (let i = 0; i < p.count; i++) {
      const s = uv[i * 2] * len, v = uv[i * 2 + 1];
      const [bx, bz] = base(s), y0 = hem(s);
      const hang = (1 - v) ** 1.3;
      const w = Math.exp(-(((s - st.c) / 1.8) ** 2));
      const push = st.b * w * hang + 0.03 * Math.sin(t * 1.1 + s * 0.7) * hang;
      const part = Math.sign(s - st.c) * Math.abs(st.b) * 0.5 * w * hang; // the cloth parts round the car
      const ss = s + part;
      const [px, pz] = base(Math.max(0, Math.min(len, ss)));
      const n = fold(s, v) + push;
      p.setXYZ(i, px + out[0] * n, y0 + (top - y0) * v + Math.abs(st.b) * 0.4 * w * hang, pz + out[1] * n);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  shape(0);
  return {
    mesh,
    // lat: the car's position along the curtain, nrm: its distance in front (+) or behind (-)
    update(dt, t, lat, nrm) {
      let target = 0;
      if (lat > -1 && lat < len + 1 && Math.abs(nrm) < 2.0) {
        target = (2.0 - Math.abs(nrm)) * 0.9 * -Math.sign(nrm || 1);
        st.c += (Math.max(0, Math.min(len, lat)) - st.c) * Math.min(1, dt * 10);
      }
      st.vb += (40 * (target - st.b) - 4.5 * st.vb) * dt; // a springy sway once the car is through
      st.b += st.vb * dt;
      shape(t);
    },
  };
}
const curtainTex = canvasTexture(512, 512, (c, W, H) => drawBlanket(c, W, H, true));
curtainTex.wrapS = THREE.RepeatWrapping;

function bed() {
  const g = new THREE.Group(), top = new THREE.Group(); // top: everything that fades while you're underneath
  g.add(top);
  const wood = mat('#f3c98b'), paint = mat('#8fc1e3'), sheet = mat('#fbf3e4'), pillowM = mat('#fffaf2');
  const add = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const cx = (BED.x0 + BED.x1) / 2, cz = (BED.z0 + BED.z1) / 2, W = BED.x1 - BED.x0, D = BED.z1 - BED.z0;
  BED_LEGS.forEach(([x, z]) => add(g, new THREE.BoxGeometry(1.1, 5.2, 1.1), wood, x, FLOOR + 2.6, z));
  // frame and mattress (kept a little narrower than the bed, so the hanging blanket never cuts into them)
  add(top, new THREE.BoxGeometry(W - 1.0, 1.2, D - 0.4), wood, cx, FLOOR + 5.3, cz);
  add(top, new THREE.BoxGeometry(W - 1.4, 2.7, D - 0.8), sheet, cx, FLOOR + 7.25, cz - 0.1);
  // headboard against the wall, with a star on it, and a low footboard facing the room
  add(top, new THREE.BoxGeometry(W + 0.2, 15, 0.7), paint, cx, FLOOR + 7.5, BED.z0 + 0.35);
  const sh = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.8 : 1.8; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const star = add(top, new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), mat('#ffd35a'), cx, FLOOR + 12, BED.z0 + 0.7);
  star.rotation.z = 0.1;
  // the footboard faces the room: two round posts, a panel with an inset of slats and a sticker
  add(top, new THREE.BoxGeometry(W - 1.2, 9.4, 0.5), paint, cx, FLOOR + 4.9, BED.z1 - 0.3);
  [-1, 1].forEach((s) => {
    add(top, new THREE.CylinderGeometry(0.55, 0.6, 10.6, 8), paint, cx + s * (W / 2 - 0.45), FLOOR + 5.3, BED.z1 - 0.3);
    add(top, new THREE.SphereGeometry(0.7, 8, 6), mat('#ffd35a'), cx + s * (W / 2 - 0.45), FLOOR + 10.9, BED.z1 - 0.3);
  });
  const inset = mat('#cfe6f5');
  add(top, new THREE.BoxGeometry(W - 3.6, 5.2, 0.12), inset, cx, FLOOR + 5.6, BED.z1 - 0.02);
  add(top, new THREE.BoxGeometry(W - 1.2, 0.45, 0.7), wood, cx, FLOOR + 9.6, BED.z1 - 0.3); // top rail
  for (let k = -2; k <= 2; k++) add(top, new THREE.BoxGeometry(0.5, 4.6, 0.2), paint, cx + k * 2.1, FLOOR + 5.6, BED.z1 + 0.06);
  const stk = add(top, new THREE.ShapeGeometry(sh), mat('#ffb3c7'), cx + 3.2, FLOOR + 2.0, BED.z1 + 0.02);
  stk.scale.setScalar(0.45);
  stk.rotation.z = -0.25;
  const pillow = add(top, new THREE.SphereGeometry(1, 10, 6), pillowM, cx, BED.top + 0.2, BED.z0 + 2.8);
  pillow.scale.set(3.8, 0.75, 1.6);
  const bun = new THREE.Group();
  const pinkish = mat('#f7c6d4');
  bun.add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), pinkish));
  [-1, 1].forEach((s) => { const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 2, 6), pinkish); e.position.set(s * 0.35, 1.05, 0); e.rotation.z = -s * 0.2; bun.add(e); });
  bun.position.set(BED.x0 + 3, BED.top + 0.75, BED.z0 + 5);
  top.add(bun);
  const texTop = canvasTexture(512, 512, (c, w, h) => drawBlanket(c, w, h, false));
  texTop.wrapS = texTop.wrapT = THREE.RepeatWrapping;
  texTop.repeat.set(2, 4);
  add(top, new THREE.BoxGeometry(W + 0.5, 0.45, D - 5.0), new THREE.MeshStandardMaterial({ map: texTop, roughness: 1, flatShading: true }), cx, BED.top + 0.05, cz + 2.2);
  add(top, new THREE.BoxGeometry(W, 0.5, 1.2), sheet, cx, BED.top + 0.15, BED.z0 + 4.9); // the sheet folded back

  // the blanket hangs down both long sides: the room side is the way in (lifted a little where
  // the glow leaks out), the far side drapes over the ramp up onto the board
  const cy = BED.top + 0.25, len = D - 1.4, z0 = BED.z0 + 0.7;
  const hemIn = (s) => FLOOR + 0.55 + 0.8 * Math.exp(-(((z0 + s - GLOW.z) / 1.7) ** 2));
  const inside = makeCurtain({ len, base: (s) => [BED.x0 - 0.1, z0 + s], out: [-1, 0], hem: hemIn, top: cy, rep: 5 });
  const far = makeCurtain({ len, base: (s) => [BED.x1 + 0.05, z0 + s], out: [1, 0], hem: (s) => FLOOR + Math.max(0.55, rampTop(BED.x1 - 0.1, z0 + s) + 0.4), top: cy, rep: 5 });
  top.add(inside.mesh, far.mesh);
  shadowy(g);

  // under the bed: storage boxes at the head end, a tray of old toys along the foot,
  // a dim blue light, and a navy wash over the floor
  const store = new THREE.Group();
  [[38.6, -8.4, 6.2, 3.4, 7.4, '#d9b07a'], [45.2, -7.8, 5.6, 2.8, 8.2, '#e5c08e'], [41.6, 0.6, 9.8, 2.2, 6.6, '#9cc4e4']].forEach(([x, z, w, h, d, c], k) => {
    const b = add(store, new THREE.BoxGeometry(w, h, d), mat(c), x, FLOOR + h / 2, z);
    b.rotation.y = (k - 1) * 0.05;
    if (k < 2) add(store, new THREE.BoxGeometry(w + 0.1, 0.06, 0.9), mat('#c79a5f'), x, FLOOR + h + 0.03, z); // packing tape
  });
  g.add(shadowy(store));
  const bw = TRAY.x1 - TRAY.x0, bd = TRAY.z1 - TRAY.z0, bx = (TRAY.x0 + TRAY.x1) / 2, bz = (TRAY.z0 + TRAY.z1) / 2, tray = new THREE.Group();
  const trayM = mat('#7fc4b8');
  add(tray, new THREE.BoxGeometry(bw, 0.2, bd), trayM, bx, FLOOR + 0.1, bz);
  [[bw, 1.5, 0.2, 0, -bd / 2 + 0.1], [bw, 1.5, 0.2, 0, bd / 2 - 0.1], [0.2, 1.5, bd, -bw / 2 + 0.1, 0], [0.2, 1.5, bd, bw / 2 - 0.1, 0]].forEach(([w, h, d, dx, dz]) =>
    add(tray, new THREE.BoxGeometry(w, h, d), trayM, bx + dx, FLOOR + 0.75, bz + dz));
  const trayRand = rng(7);
  [[-1.8, 0.1], [0.4, -0.1]].forEach(([dx, dz], k) => {
    const b = letterBlock(trayRand, null, 1.4);
    b.position.set(bx + dx, FLOOR + 0.9, bz + dz);
    b.rotation.set(0.1 * k, k * 0.7, 0.15);
    tray.add(b);
  });
  add(tray, new THREE.SphereGeometry(0.75, 10, 8), mat('#e4503f'), bx + 2.1, FLOOR + 0.95, bz);
  g.add(shadowy(tray));
  const wash = noInk(new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: '#141c46', transparent: true, opacity: 0.5, depthWrite: false })));
  wash.rotation.x = -Math.PI / 2;
  wash.position.set(cx, FLOOR + 0.025, cz);
  wash.renderOrder = 1;
  const blue = new THREE.PointLight('#6f93ff', 5, 16, 1.4);
  blue.position.set(42, FLOOR + 2.6, 13.4);
  g.add(wash, blue);

  // the ramp out: a wooden plank propped on a stack of books, up to the board's edge
  const L = Math.hypot(RAMP.x1 - RAMP.x0, RAMP.rise), ang = Math.atan2(RAMP.rise, RAMP.x1 - RAMP.x0);
  const plank = add(g, new THREE.BoxGeometry(L, 0.3, RAMP.hw * 2), mat('#c99a66'), (RAMP.x0 + RAMP.x1) / 2 + 0.15 * Math.sin(ang), FLOOR + RAMP.rise / 2 - 0.15 * Math.cos(ang), RAMP.z);
  plank.rotation.z = ang;
  [-1, 1].forEach((s) => {
    const rail = add(g, new THREE.BoxGeometry(L, 0.35, 0.25), mat('#c9955c'), (RAMP.x0 + RAMP.x1) / 2, FLOOR + RAMP.rise / 2 + 0.1, RAMP.z + s * (RAMP.hw + 0.12));
    rail.rotation.z = ang;
  });
  ['#e4503f', '#4f8fe0', '#ffc93c'].forEach((c, k) => {
    const b = add(g, new THREE.BoxGeometry(2.0 - k * 0.15, 0.68, 3.6 - k * 0.2), mat(c), 48.2 + k * 0.05, FLOOR + 0.34 + k * 0.7, RAMP.z + (k - 1) * 0.15);
    b.rotation.y = (k - 1) * 0.08;
  });
  // the warm glow from the far side, where the sunny diorama is
  const warm = new THREE.PointLight('#ffb35c', 6, 9, 1.4);
  warm.position.set(48.6, FLOOR + 4.2, RAMP.z);
  const leak = noInk(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, RAMP.hw * 2 + 0.8), new THREE.MeshBasicMaterial({ color: '#ffd08a' })));
  leak.position.set(BED.x1 + 0.35, FLOOR + RAMP.rise + 0.2, RAMP.z);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial('rgba(255,200,120,1)', 'rgba(255,170,90,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 }));
  halo.scale.set(4.5, 3.2, 1);
  halo.position.set(BED.x1 - 0.6, FLOOR + RAMP.rise + 0.6, RAMP.z);
  g.add(warm, leak, halo);

  // the hint outside: a soft glow leaking out under the blanket on the room side
  const strip = noInk(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.6, 5.5), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })));
  strip.position.set(BED.x0 + 0.6, FLOOR + 0.8, GLOW.z);
  const pool = noInk(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 128, (c, Wd, Hd) => {
      const gr = c.createRadialGradient(Wd / 2, Hd, 4, Wd / 2, Hd, Wd / 2);
      gr.addColorStop(0, 'rgba(255,215,130,1)'); gr.addColorStop(0.5, 'rgba(255,195,110,0.35)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
      c.fillStyle = gr; c.fillRect(0, 0, Wd, Hd);
    }),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6,
  })));
  pool.rotation.x = -Math.PI / 2;
  pool.rotateZ(Math.PI / 2); // its bright edge towards the blanket (+x)
  pool.position.set(BED.x0 - 2.5, FLOOR + 0.04, GLOW.z);
  pool.renderOrder = 2;
  const light = new THREE.PointLight('#ffd08a', 5, 10, 1.6);
  light.position.set(BED.x0 - 0.6, FLOOR + 0.9, GLOW.z);
  g.add(strip, pool, light);

  // fading the top away while the car is underneath, so the camera can see in
  const fading = [];
  top.traverse((o) => { if (o.isMesh) fading.push(o); });
  fading.forEach((o) => (o.material.userData.fades = true)); // (main.js's warm-up builds their see-through shaders too)
  let cut = 0;
  const setCut = (k) => {
    fading.forEach((o) => {
      o.material.transparent = k > 0.01;
      o.material.opacity = 1 - k;
      o.material.depthWrite = k < 0.5;
      o.material.colorWrite = k < 0.99; // gone from view, but it still casts its shadow, so it stays dim underneath
      o.userData.noInk = k > 0.3;
    });
  };
  return {
    group: g, light, pool, strip, baseLight: 5, basePool: 0.6, warm, halo,
    update(dt, t, x, z, under) {
      inside.update(dt, t, z - z0, BED.x0 - 0.1 - x);
      far.update(dt, t, z - z0, x - BED.x1 - 0.05);
      const goal = under ? 1 : 0;
      if (Math.abs(goal - cut) > 0.001) { cut += Math.sign(goal - cut) * Math.min(Math.abs(goal - cut), dt * 3); setCut(cut); }
      const flick = 0.9 + 0.1 * Math.sin(t * 2.3) * Math.sin(t * 0.7);
      warm.intensity = 6 * flick;
      strip.visible = cut < 0.5; // the hint glow is for outside; from inside it would look like a lamp
    },
  };
}

function radial(c0, c1) {
  return canvasTexture(128, 128, (c, W, H) => {
    const gr = c.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, W / 2);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  });
}

// --- Things lost under the bed ------------------------------------------------------------------
function flashlight() {
  const g = new THREE.Group(), body = new THREE.Group();
  const red = mat('#d9473a'), black = mat('#2b2a33'), chrome = mat('#c9cbd6', { metalness: 0.5, roughness: 0.4 });
  const cyl = (r0, r1, h, m, x) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 10), m); c.rotation.z = -Math.PI / 2; c.position.x = x; body.add(c); return c; };
  cyl(0.45, 0.45, 2.4, red, 0);
  cyl(0.47, 0.47, 0.25, black, -0.5); cyl(0.47, 0.47, 0.25, black, -0.1);
  cyl(0.45, 0.72, 0.8, red, 1.6);
  cyl(0.74, 0.74, 0.18, chrome, 2.05);
  const lens = cyl(0.62, 0.62, 0.05, new THREE.MeshBasicMaterial({ color: '#fff6d0' }), 2.16);
  lens.userData.noInk = true;
  const sw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.3), black);
  sw.position.set(0.5, 0.46, 0);
  body.add(sw);
  body.rotation.x = 0.35; // lying on its side
  body.position.y = 0.72;
  g.add(shadowy(body));
  // a soft cone of light along the floor
  const coneGeo = new THREE.ConeGeometry(3.4, 11, 24, 1, true);
  coneGeo.translate(0, -5.5, 0);
  const cone = noInk(new THREE.Mesh(coneGeo, glowy('#fff1c8', 0.06)));
  cone.rotation.z = Math.PI / 2;
  cone.position.set(2.2, 0.72, 0);
  g.add(cone);
  const spot = new THREE.SpotLight('#fff0c8', 45, 22, 0.42, 0.55, 1.2);
  spot.position.set(2.2, 0.72, 0);
  spot.target.position.set(12, 0, 0);
  g.add(spot, spot.target);
  g.position.set(FLASH.x, FLOOR, FLASH.z);
  g.rotation.y = FLASH.yaw;
  return g;
}

function dinosaur() {
  const g = new THREE.Group();
  const green = mat('#5fae5a'), belly = mat('#c4e39a'), spike = mat('#ffc93c'), ink = mat('#2b2a33');
  const part = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
  const body = part(new THREE.SphereGeometry(1, 10, 8), green, 0, 1.9, 0, 1.5, 1.15, 0.95);
  body.rotation.z = 0.35;
  part(new THREE.SphereGeometry(0.8, 8, 6), belly, 0.55, 1.6, 0, 1.1, 0.95, 0.75);
  const neck = part(new THREE.CylinderGeometry(0.5, 0.65, 1.0, 8), green, 1.1, 2.9, 0);
  neck.rotation.z = -0.4;
  const head = part(new THREE.BoxGeometry(1.6, 0.9, 0.95), green, 1.7, 3.5, 0);
  head.rotation.z = -0.1;
  const jaw = part(new THREE.BoxGeometry(1.2, 0.3, 0.8), belly, 1.85, 3.0, 0);
  jaw.rotation.z = 0.15;
  [-1, 1].forEach((s) => {
    part(new THREE.SphereGeometry(0.12, 6, 4), ink, 2.0, 3.75, s * 0.45);
    part(new THREE.CylinderGeometry(0.3, 0.38, 1.3, 7), green, -0.2, 0.65, s * 0.55);
    part(new THREE.BoxGeometry(0.75, 0.25, 0.5), green, 0.05, 0.12, s * 0.55);
    const arm = part(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 5), green, 1.2, 2.0, s * 0.5);
    arm.rotation.z = 1.0;
  });
  const tail = part(new THREE.ConeGeometry(0.62, 2.8, 8), green, -1.9, 1.35, 0);
  tail.rotation.z = Math.PI / 2 + 0.35;
  [[-0.9, 2.8], [-0.1, 3.0], [-1.7, 2.1]].forEach(([x, y], k) => {
    const sp = part(new THREE.ConeGeometry(0.28, 0.6, 4), spike, x, y, 0);
    sp.rotation.z = 0.3 - k * 0.1;
  });
  g.position.set(DINO.x, FLOOR, DINO.z);
  g.rotation.y = DINO.yaw;
  return shadowy(g);
}

function lostMarble() {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshStandardMaterial({ color: '#7fe0c8', emissive: '#2aa58a', emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.85 }));
  const core = new THREE.Mesh(new THREE.TorusKnotGeometry(0.2, 0.06, 24, 4, 2, 3), mat('#e4503f'));
  ball.add(core);
  ball.position.set(LOST.x, FLOOR + 0.55, LOST.z);
  ball.castShadow = true;
  return ball;
}

// dust bunnies: fluffy grey balls that tumble slowly along under the bed, like tumbleweeds
function dustBunnies(rand) {
  const g = new THREE.Group();
  const m = mat('#8d93a6', { roughness: 1 });
  const bunnies = [8.6, 10.6, 12.6, 14.6, 16.2, 18.2].map((lane, k) => {
    const geo = new THREE.IcosahedronGeometry(0.5 + rand() * 0.25, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 0.93 + rand() * 0.14; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    mesh.userData.softInk = true;
    mesh.castShadow = true;
    g.add(mesh);
    return { mesh, lane, x: BED.x0 + 1.5 + rand() * (BED.x1 - BED.x0 - 3), sp: 0.35 + rand() * 0.3, kick: 0, kz: 0, ph: rand() * 6, r: 0.6 };
  });
  return {
    group: g,
    tick(dt, t, cx, cz, carSpeed) {
      bunnies.forEach((b) => {
        const z = b.lane + Math.sin(t * 0.4 + b.ph) * 0.6 + b.kz;
        const d = Math.hypot(cx - b.x, cz - z);
        if (d < 1.8 && Math.abs(carSpeed) > 0.5) { b.kick = Math.max(b.kick, Math.abs(carSpeed) * 0.5); b.kz += (z - cz) * dt * 3; }
        b.kick = Math.max(0, b.kick - dt * 2.5);
        b.kz *= 1 - dt * 0.3;
        const step = (b.sp + b.kick) * dt;
        b.x += step;
        if (b.x > BED.x1 - 1) b.x = BED.x0 + 1.4; // off past the end, and a new one drifts in
        const grow = Math.min(1, (b.x - BED.x0 - 1.4) / 1.2, (BED.x1 - 1 - b.x) / 1.2);
        b.mesh.scale.setScalar(Math.max(0.01, grow));
        b.mesh.position.set(b.x, groundLocal(b.x, z) + b.r * grow + Math.abs(Math.sin(t * 1.6 + b.ph)) * 0.18, z);
        b.mesh.rotation.z -= step / b.r;
        b.mesh.rotation.y = Math.sin(t * 0.3 + b.ph) * 0.4;
      });
    },
  };
}

// --- The marble that rolls along the trail and under the blanket now and then -----------------
function marble() {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshStandardMaterial({ color: '#8fdcff', emissive: '#3aa0e0', emissiveIntensity: 0.25, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.8 }));
  const core = new THREE.Mesh(new THREE.TorusKnotGeometry(0.16, 0.05, 24, 4, 2, 3), mat('#ff8a2e'));
  ball.add(core);
  g.add(ball);
  ball.castShadow = true;
  const PERIOD = 8, ROLL = 4.2;
  const p = new THREE.Vector3(), q = new THREE.Vector3(), axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  let last = null;
  return {
    group: g,
    tick(t) {
      const ph = (t + 3) % PERIOD;
      if (ph > ROLL) { g.visible = false; last = null; return; }
      g.visible = true;
      const u = 1 - (1 - ph / ROLL) ** 1.5;
      marbleCurve.getPointAt(Math.min(1, u), p);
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

// --- Driving on the floor (and out onto the board through the passage) ----------------------------
const underBed = (x, z) => x > BED.x0 + 0.7 && x < BED.x1 && z > STORE && z < BED.z1;
export function roomWorld(track, board) {
  const L = (x, z) => [x - DESK.x, z - DESK.z];
  const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * (DESK.w / 2 - 1.4), b * (DESK.d / 2 - 1.4)]);
  const marks = track.localFootprints;
  // low bits of the track (the bottom of the spiral) are in the way too; the landing ramp is flat
  const low = track.samples
    .filter((q, i) => i % 4 === 0 && q.tag !== 'land' && q.p.y - DESK.top < FLOOR + 2.4)
    .map((q) => [q.p.x - DESK.x, q.p.z - DESK.z]);
  const m = CAR_R * 0.7;
  const onRamp = (x, z) => Math.abs(z - RAMP.z) < RAMP.hw && x > RAMP.x0;
  // Once the car is down the ramp and properly on the board, drive mode hands it over to the
  // board's own world (the one with its caves, ice, sand, roads and everything that looks for the
  // car on the board); driving back up the ramp hands it back to the room
  board.handoff = (wx, wz) => { const [x, z] = L(wx, wz); return x < RAMP.x1 + 2 && Math.abs(z - RAMP.z) < RAMP.hw + 0.5 ? world : null; };
  const world = {
    handoff: (wx) => (wx - DESK.x > RAMP.x1 + 2.6 ? board : null),
    ground(wx, wz) {
      const [x, z] = L(wx, wz);
      return x >= RAMP.x1 ? board.ground(wx, wz) : DESK.top + groundLocal(x, z);
    },
    setRef: (y) => board.setRef(y),
    boost(wx, wz, yaw) { return wx - DESK.x > RAMP.x1 + 2 ? board.boost(wx, wz, yaw) : 0; },
    air: (wx, wz) => board.air(wx, wz),
    launch: (fromX, fromZ, wx, wz) => board.launch(fromX, fromZ, wx, wz),
    airYaw: (wx, wz) => board.airYaw(wx, wz),
    blocked(wx, wz) {
      const [x, z] = L(wx, wz);
      // past the ramp: the diorama board's own rules (but let the car up over its very edge)
      if (x > ROOM.x1 - 0.1) return onRamp(x, z) && x < RAMP.x1 + 1.4 ? false : board.blocked(wx, wz);
      // invisible walls round the room
      if (x < ROOM.x0 + 1 || z < ROOM.z0 + 0.8 || z > ROOM.z1 - 1) return true;
      if (x > ROOM.x1 - 1 && !onRamp(x, z)) return true;
      for (const [lx, lz] of legs) if (Math.abs(x - lx) < 0.8 + m && Math.abs(z - lz) < 0.8 + m) return true;
      for (const [fx, fz, r] of marks) if (Math.hypot(x - fx, z - fz) < r * 0.8 + m) return true;
      for (const [lx, lz] of low) if (Math.hypot(x - lx, z - lz) < 1.5 + m) return true;
      for (const [ax, az, bx, bz] of crayonSegs) if (segDist(x, z, ax, az, bx, bz) < 0.5 + m) return true;
      if (Math.hypot(x - CAT.x, z - CAT.z) < CAT.r) return true;
      if (inBox(x, z, HOUSE.x, HOUSE.z, HOUSE.yaw, HOUSE.w / 2 + 0.3, HOUSE.d / 2 + 0.3, m)) return true;
      for (const s of [-1, 1]) if (inBox(x, z, TUNNEL.x + s * TUNNEL.gap * -TUNNEL.dz, TUNNEL.z + s * TUNNEL.gap * TUNNEL.dx, TUNNEL_YAW, 1.3, 1.3, m)) return true;
      if (Math.hypot(x - TOWER.x, z - TOWER.z) < 1.9 + m) return true;
      for (const [bx, bz, yaw] of LOOSE_BLOCKS) if (inBox(x, z, bx, bz, yaw, 1.3, 1.3, m)) return true;
      // the bed: in through the blanket on the room side; the storage boxes, the footboard, the toy
      // tray and the legs are solid, and so is everything lying about underneath
      if (x > BED.x0 - m && z > BED.z0 - 0.4 && z < BED.z1 + m) {
        if (z < STORE + m || z > BED.z1 - 0.6 - m) return true;
        if (x > TRAY.x0 - m && x < TRAY.x1 + m && z > TRAY.z0 - m) return true;
        for (const [lx, lz] of BED_LEGS) if (Math.abs(x - lx) < 0.55 + m && Math.abs(z - lz) < 0.55 + m) return true;
        if (inBox(x, z, FLASH.x + 0.8 * Math.cos(FLASH.yaw), FLASH.z - 0.8 * Math.sin(FLASH.yaw), FLASH.yaw, 1.5, 0.75, m)) return true;
        if (Math.hypot(x - DINO.x, z - DINO.z) < 1.5 + m) return true;
        if (Math.hypot(x - LOST.x, z - LOST.z) < 0.55 + m) return true;
      }
      return false;
    },
    offRoad(wx, wz) { return wx - DESK.x >= RAMP.x1 ? board.offRoad(wx, wz) : false; },
    air(wx, wz) { return wx - DESK.x > RAMP.x1 + 2 && board.air(wx, wz); }, // out on the board only, never off the plank ramp
    nearest(wx, wz) { return wx - DESK.x >= RAMP.x1 ? board.nearest(wx, wz) : { x: EXIT.x + DESK.x, z: EXIT.z + DESK.z, yaw: EXIT.yaw }; },
  };  return world;
}

export function buildRoom(track, { onHint = () => {}, board }) {
  const group = new THREE.Group();
  const rand = rng(404);
  const sun = sunbeams();
  group.add(floorboards(), wall(), closeIn(), sun.group, rug(), tunnel(rand), tower(rand), book(), sock(), brickHouse());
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
  const bunnies = dustBunnies(rand);
  group.add(kitty.group, sleepy.group, ball.group, bunnies.group, flashlight(), dinosaur(), lostMarble());

  const world = roomWorld(track, board);
  let honkAt = -1, honkPos = null, hinted = false, outside = true, last = null, speed = 0;
  const beep = () => {
    const audio = sharedAudio(), dest = sfxOut();
    if (!audio || !dest) return;
    try {
      const t0 = audio.currentTime;
      [0, 0.17].forEach((dt, k) => {
        const o = audio.createOscillator(), gn = audio.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(k ? 520 : 620, t0 + dt);
        gn.gain.setValueAtTime(0.0001, t0 + dt);
        gn.gain.exponentialRampToValueAtTime(0.08, t0 + dt + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.14);
        o.connect(gn).connect(dest);
        o.start(t0 + dt);
        o.stop(t0 + dt + 0.16);
      });
    } catch (e) { /* no sound, no problem */ }
  };
  let clock = 0, dim = 0;
  return {
    group,
    world,
    // 0..1: how far under the bed the car is, so the whole scene can dim round it
    get dim() { return dim; },
    // where the glow under the blanket is (world), for the camera to look past the car at
    glance: new THREE.Vector3(GLOW.x + DESK.x, DESK.top + FLOOR + 1, GLOW.z + DESK.z),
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
      if (last) speed = Math.hypot(lx - last[0], lz - last[1]) / Math.max(dt, 1e-3);
      last = [lx, lz];
      // the curtains only feel a car that's down on the floor
      const low = driving && car.position.y < DESK.top + FLOOR + 4;
      const under = low && underBed(lx, lz) && lx < BED.x1 - 0.6;
      sleepy.update(dt, t, low ? lx : -99, low ? lz : -99, under);
      dim += Math.sign((under ? 1 : 0) - dim) * Math.min(Math.abs((under ? 1 : 0) - dim), dt * 1.8);
      bunnies.tick(dt, t, lx, lz, low ? speed : 0);
      if (driving) {
        // out the far end of the passage, onto Meadow Road
        if (lx > RAMP.x1 + 0.5 && outside) { outside = false; onHint('You found the secret passage!'); }
        else if (lx < ROOM.x1 - 2) outside = true;
        if (Math.hypot(lx - CAT.x, lz - CAT.z) < 7.5) kitty.poke();
        if (low && Math.hypot(lx - GLOW.x, lz - GLOW.z) < 7) { if (!hinted) { hinted = true; onHint('Something is glowing under the bed…'); } }
        else if (Math.hypot(lx - GLOW.x, lz - GLOW.z) > 14) hinted = false;
      }
      if (honkPos && t - honkAt < 0.5 && Math.hypot(honkPos.x - DESK.x - CAT.x, honkPos.z - DESK.z - CAT.z) < 24) { kitty.poke(); honkPos = null; }
      kitty.tick(dt, t);
      // the glow under the blanket breathes slowly, and more strongly once you're close
      const near = Math.max(0, 1 - Math.hypot(lx - GLOW.x, lz - GLOW.z) / 16);
      const pulse = 0.8 + (0.2 + 0.25 * near) * Math.sin(t * 2.0);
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
      shadeMats.forEach((m, i) => m.emissive.lerpColors(shadeDay[i], shadeDusk[i], t));
    },
  };
}
