import * as THREE from 'three';
import { P } from './palette.js';
import { mat, shadowy, rng } from './props.js';

// The Desk: a kid's wooden desk at toy scale, standing in the bedroom off to the west of the
// diorama. It is not joined to any tile. The 3D printer at the back left faces the room; its
// paper road turns right, crosses the ruler bridge and runs straight onto the orange toy track
// clamped to the desk's right edge.
//
// Desk coordinates: x across the desk (-15..15), z from the back (-12) to the front (12),
// y = 0 on the desktop. The whole thing is moved into place in the world at the end.

export const DESK = { x: -86, z: -14, top: 11, w: 30, d: 24 };
const FLOOR = -3 - DESK.top; // floor height in desk coordinates (world y = -3, level with the bottom of the boards)
export const PAPER = { x0: -14, x1: 14.2, z0: -9.6, z1: 11.4, y: 0.05 };
const ROAD_HW = 1.4;
const LAPTOP = { x0: 4.6, x1: 12.6, z0: -10.6, z1: -5.6, h: 0.62 }; // closed, at the back right, out of the way
// the ruler bridge the road crosses on its way to the right edge (it runs along +x)
const BRIDGE = { up: [-5.5, -0.5], down: [5.5, 10.5], z: 3.2, h: 3.0 };
// the 3D printer at the back left, facing the room (+z), and the parking bay in front of it
export const PRINTER = { x: -10.5, z: -7.6, w: 4.4, d: 3.6, h: 4.4, yaw: -Math.PI / 2 }; // w is front to back
export const BAY = { x0: -11.9, x1: -9.1, z0: -5.0, z1: -2.6 };
const PRINTER_SPOT = { x0: -13.4, x1: -7.6, z0: -10.4, z1: -2.4 }; // printer, spool and bay: keep doodles off
// where the toy track starts at the desk's right edge
export const TRACK_START = { x: 12.3, z: BRIDGE.z };

// The road: out of the bay towards the room, a right turn, over the ruler bridge and
// straight on to the toy track at the desk's right edge
const curve = new THREE.CatmullRomCurve3([
  [-10.5, -3.4], [-10.5, -1.6], [-10.5, -0.6], [-9.7, 1.5], [-7.6, 2.95], [-5.5, BRIDGE.z],
  [-0.5, BRIDGE.z], [5.5, BRIDGE.z], [10.5, BRIDGE.z], [14.6, BRIDGE.z],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');

// height of the bridge along x: a card ramp up, the ruler deck, a card ramp down
function bridgeY(x) {
  const ramp = (v, a, b, h) => h * Math.min(1, Math.max(0, (v - a) / (b - a)));
  if (x < BRIDGE.up[0] || x > BRIDGE.down[1]) return 0;
  if (x < BRIDGE.up[1]) return ramp(x, BRIDGE.up[0], BRIDGE.up[1], BRIDGE.h);
  if (x > BRIDGE.down[0]) return ramp(x, BRIDGE.down[1], BRIDGE.down[0], BRIDGE.h);
  return BRIDGE.h;
}
// height of the road surface along it: flat on paper, up over the ruler bridge
function roadY(x, z) {
  return PAPER.y + (Math.abs(z - BRIDGE.z) < 0.4 ? bridgeY(x) : 0);
}

// samples about 0.1 apart, with tangent and left normal, like the roads in terrain.js
export const deskRoad = (() => {
  const n = Math.round(curve.getLength() / 0.1);
  const pts = curve.getSpacedPoints(n).map((p) => ({ x: p.x, z: p.z }));
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l;
    p.nx = -p.tz; p.nz = p.tx;
    p.y = roadY(p.x, p.z);
    p.onPaper = p.y === PAPER.y;
  });
  return pts;
})();

const distToRoad = (x, z) => Math.min(...deskRoad.map((p) => Math.hypot(p.x - x, p.z - z)));
const inPrinterSpot = (x, z, m = 0) =>
  x > PRINTER_SPOT.x0 - m && x < PRINTER_SPOT.x1 + m && z > PRINTER_SPOT.z0 - m && z < PRINTER_SPOT.z1 + m;

// --- Canvas drawings (the paper's marker doodles, the wood grain, the sticky-note words) ---------
export const MARKER = '"Permanent Marker", "Comic Sans MS", "Fredoka", cursive';

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); tex.needsUpdate = true; };
  redraw();
  // draw again once the marker font has loaded, so the words come out handwritten
  if (document.fonts?.load) document.fonts.load(`40px ${MARKER}`).then(redraw).catch(() => {});
  return tex;
}

function drawPaper(g, W, H) {
  const S = W / (PAPER.x1 - PAPER.x0);
  const u = (x) => (x - PAPER.x0) * S, v = (z) => (z - PAPER.z0) * S;
  const rand = rng(77);
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, W, H);
  // faint ruled lines, like a big sheet of school paper
  g.strokeStyle = 'rgba(120, 170, 220, 0.25)';
  g.lineWidth = 2;
  for (let y = S * 1.2; y < H; y += S * 1.2) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const scribble = (cx, cz, r, color, loops = 3) => {
    g.strokeStyle = color;
    g.lineWidth = S * 0.12;
    g.beginPath();
    const steps = 22 * loops;
    for (let k = 0; k <= steps; k++) {
      const a = (k / 22) * Math.PI * 2;
      const rr = r * (0.75 + rand() * 0.35);
      const x = u(cx + Math.cos(a) * rr + (k / steps - 0.5) * r * 0.3), y = v(cz + Math.sin(a) * rr * 0.9);
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  };
  const tree = (x, z) => {
    g.strokeStyle = '#8b5a3c';
    g.lineWidth = S * 0.16;
    g.beginPath(); g.moveTo(u(x), v(z + 0.3)); g.lineTo(u(x + 0.05), v(z + 1.6)); g.stroke();
    scribble(x, z - 0.2, 0.9, '#4f9e55');
    scribble(x + 0.1, z - 0.3, 0.55, '#78c264', 2);
  };

  // a blue scribbled river that runs under the ruler bridge
  g.strokeStyle = '#6fc3e8';
  g.lineWidth = S * 1.5;
  g.beginPath();
  for (let z = PAPER.z0 + 3; z < PAPER.z1 - 0.6; z += 0.25) {
    const x = 2.5 + Math.sin(z * 0.9) * 0.9;
    z === PAPER.z0 + 3 ? g.moveTo(u(x), v(z)) : g.lineTo(u(x), v(z));
  }
  g.stroke();
  g.strokeStyle = '#3f9fd0';
  g.lineWidth = S * 0.1;
  for (let k = 0; k < 6; k++) {
    const z = -5.2 + k * 2.6, x = 2.5 + Math.sin(z * 0.9) * 0.9;
    g.beginPath(); g.moveTo(u(x - 0.4), v(z)); g.quadraticCurveTo(u(x), v(z - 0.25), u(x + 0.4), v(z)); g.stroke();
  }

  // the road, drawn in pieces wherever it lies flat on the paper
  const pieces = [];
  let cur = null;
  deskRoad.forEach((p) => {
    if (p.onPaper) { (cur ||= []).push(p); } else if (cur) { pieces.push(cur); cur = null; }
  });
  if (cur) pieces.push(cur);
  const strokePiece = (piece, width, color, dash = []) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.beginPath();
    piece.forEach((p, i) => (i ? g.lineTo(u(p.x), v(p.z)) : g.moveTo(u(p.x), v(p.z))));
    g.stroke();
    g.setLineDash([]);
  };
  pieces.forEach((piece) => {
    strokePiece(piece, ROAD_HW * 2 * S + S * 0.3, '#24232c'); // inked edges
    strokePiece(piece, ROAD_HW * 2 * S - S * 0.05, '#55586a');
    // marker streaks, so it looks coloured in by hand
    for (let k = -3; k <= 3; k++) {
      const off = k * 0.36;
      g.strokeStyle = k % 2 ? 'rgba(70, 72, 90, 0.55)' : 'rgba(96, 99, 116, 0.5)';
      g.lineWidth = S * 0.34;
      g.beginPath();
      piece.forEach((p, i) => {
        const x = u(p.x + p.nx * off), y = v(p.z + p.nz * off);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.stroke();
    }
    strokePiece(piece, S * 0.2, '#fff4d6', [S * 0.7, S * 0.6]); // dashed centre line
  });

  // doodled arrows beside the road, pointing the way
  g.strokeStyle = '#e4503f';
  g.lineWidth = S * 0.16;
  for (let i = 30; i < deskRoad.length - 40; i += 52) {
    const p = deskRoad[i];
    if (!p.onPaper) continue;
    const side = (i / 52) % 2 < 1 ? 1 : -1;
    const cx = p.x + p.nx * side * (ROAD_HW + 1.3), cz = p.z + p.nz * side * (ROAD_HW + 1.3);
    if (inPrinterSpot(cx, cz, 0.5)) continue;
    const ax = cx - p.tx * 0.6, az = cz - p.tz * 0.6, bx = cx + p.tx * 0.6, bz = cz + p.tz * 0.6;
    g.beginPath();
    g.moveTo(u(ax), v(az)); g.lineTo(u(bx), v(bz));
    g.lineTo(u(bx - p.tx * 0.35 + p.nx * 0.3), v(bz - p.tz * 0.35 + p.nz * 0.3));
    g.moveTo(u(bx), v(bz));
    g.lineTo(u(bx - p.tx * 0.35 - p.nx * 0.3), v(bz - p.tz * 0.35 - p.nz * 0.3));
    g.stroke();
  }

  // scribbled trees wherever there's room
  [[-6, -6.2], [-2.6, -1.4], [6.2, 7.6], [-9.4, 7.4], [12.2, 9.6], [-12.4, 9.8], [-0.8, 8.4], [8.4, -2.2], [-5.8, -8.6], [12.8, -2.8], [-4, 10.2]]
    .forEach(([x, z]) => { if (distToRoad(x, z) > ROAD_HW + 1.3 && !inPrinterSpot(x, z, 1)) tree(x, z); });

  // a little smiling sun in the corner
  g.strokeStyle = '#f2a93b';
  g.lineWidth = S * 0.14;
  const sx = 9.6, sz = 8.4;
  g.beginPath(); g.arc(u(sx), v(sz), S * 0.75, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.beginPath(); g.moveTo(u(sx + Math.cos(a) * 1.0), v(sz + Math.sin(a) * 1.0)); g.lineTo(u(sx + Math.cos(a) * 1.4), v(sz + Math.sin(a) * 1.4)); g.stroke();
  }
  g.beginPath(); g.arc(u(sx), v(sz + 0.1), S * 0.35, 0.2, Math.PI - 0.2); g.stroke();

  // the parking bay in front of the printer, in blue marker
  g.strokeStyle = '#3f7fd0';
  g.lineWidth = S * 0.14;
  g.setLineDash([S * 0.35, S * 0.22]);
  g.strokeRect(u(BAY.x0), v(BAY.z0), (BAY.x1 - BAY.x0) * S, (BAY.z1 - BAY.z0) * S);
  g.setLineDash([]);
  g.fillStyle = 'rgba(63, 127, 208, 0.12)';
  g.fillRect(u(BAY.x0), v(BAY.z0), (BAY.x1 - BAY.x0) * S, (BAY.z1 - BAY.z0) * S);
  g.fillStyle = '#3f7fd0';
  g.font = `${Math.round(S * 0.9)}px ${MARKER}`;
  g.textAlign = 'center';
  g.fillText('P', u(BAY.x0 - 0.8), v(BAY.z0 + 0.9));

  // START, with a chequered line across the road
  const s0 = deskRoad[6];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 6; c++) {
      g.fillStyle = (r + c) % 2 ? '#24232c' : '#fffaf0';
      const lat = -ROAD_HW + (c + 0.5) * ((ROAD_HW * 2) / 6), lon = (r - 0.5) * 0.46;
      const x = s0.x + s0.nx * lat + s0.tx * lon, z = s0.z + s0.nz * lat + s0.tz * lon;
      g.fillRect(u(x) - S * 0.23, v(z) - S * 0.23, S * 0.46, S * 0.46);
    }
  }
  g.fillStyle = '#e4503f';
  g.font = `${Math.round(S * 1.1)}px ${MARKER}`;
  g.textAlign = 'center';
  g.fillText('START', u(-6.6), v(-2.0));
}

function drawWood(g, W, H) {
  const rand = rng(31);
  g.fillStyle = '#ecc993';
  g.fillRect(0, 0, W, H);
  const planks = 6, ph = H / planks;
  for (let k = 0; k < planks; k++) {
    g.fillStyle = k % 2 ? 'rgba(214, 165, 104, 0.35)' : 'rgba(255, 236, 196, 0.25)';
    g.fillRect(0, k * ph, W, ph);
    // grain stripes running along the plank
    for (let s = 0; s < 7; s++) {
      g.strokeStyle = `rgba(176, 118, 64, ${0.18 + rand() * 0.22})`;
      g.lineWidth = 2 + rand() * 4;
      const y0 = k * ph + rand() * ph, amp = 3 + rand() * 9, f = 0.004 + rand() * 0.006, ph0 = rand() * 6;
      g.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = y0 + Math.sin(x * f + ph0) * amp;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(120, 76, 40, 0.45)';
    g.fillRect(0, (k + 1) * ph - 2, W, 3); // seam between planks
  }
}

const noteTexture = (text, color) => canvasTexture(256, 256, (g, W, H) => {
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0, 0, 0, 0.06)';
  g.fillRect(0, 0, W, 34); // the sticky strip
  g.fillStyle = '#24232c';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const arrow = text.endsWith('→');
  const word = arrow ? text.slice(0, -1).trim() : text;
  g.font = `${word.length > 4 ? 66 : 76}px ${MARKER}`;
  g.save();
  g.translate(W / 2, H / 2 + (arrow ? -18 : 10));
  g.rotate(-0.06);
  g.fillText(word, 0, 0);
  if (arrow) {
    // a hand-drawn arrow underneath (the marker font has no arrow)
    g.strokeStyle = '#24232c';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(-70, 62); g.lineTo(66, 58);
    g.moveTo(34, 32); g.lineTo(70, 58); g.lineTo(36, 86);
    g.stroke();
  }
  g.restore();
});

// --- Desk furniture ------------------------------------------------------------------------
const wood = mat('#e2b67c'), woodDark = mat('#c9955c');

function desk() {
  const g = new THREE.Group();
  // desktop slab, with the grain drawing on top
  const slab = new THREE.Mesh(new THREE.BoxGeometry(DESK.w, 1.0, DESK.d), wood);
  slab.position.y = -0.5;
  g.add(slab);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(DESK.w, DESK.d), new THREE.MeshStandardMaterial({ map: canvasTexture(2048, 1228, drawWood), roughness: 0.8 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.005;
  g.add(top);
  // chunky legs and a front apron with a drawer
  const legH = -1 - FLOOR;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, legH, 1.6), woodDark);
    leg.position.set(sx * (DESK.w / 2 - 1.4), FLOOR + legH / 2, sz * (DESK.d / 2 - 1.4));
    g.add(leg);
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(DESK.w - 2.4, 2.0, DESK.d - 2.4), wood);
  apron.position.y = -2;
  g.add(apron);
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(10, 1.5, 0.3), mat('#f0cf9c'));
  drawer.position.set(-6, -2, DESK.d / 2 - 1.1);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), mat(P.roof[0]));
  knob.position.set(-6, -2, DESK.d / 2 - 0.75);
  g.add(drawer, knob);
  // a footbar between the back legs
  const bar = new THREE.Mesh(new THREE.BoxGeometry(DESK.w - 3, 0.9, 0.9), woodDark);
  bar.position.set(0, FLOOR + 3, -(DESK.d / 2 - 1.4));
  g.add(bar);
  return shadowy(g);
}

// the back wall with a window; the sunbeam through it is faked with a glowing wedge
const beamMat = new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const patchMat = new THREE.MeshBasicMaterial({ color: '#ffe7a8', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const glassMat = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#d9f1ff', emissiveIntensity: 0.6, flatShading: true });
const WIN = { x0: -6, x1: 6, y0: 4, y1: 14, z: -DESK.d / 2 - 1.2 };

function backWall() {
  const g = new THREE.Group();
  const wall = mat('#f6e1c4');
  const x0 = -27, x1 = 27, y0 = FLOOR, y1 = 18, t = 0.6, z = WIN.z;
  const box = (ax, bx, ay, by, m = wall, depth = t, dz = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, depth), m);
    b.position.set((ax + bx) / 2, (ay + by) / 2, z + dz);
    g.add(b);
    return b;
  };
  box(x0, WIN.x0, y0, y1); box(WIN.x1, x1, y0, y1);
  box(WIN.x0, WIN.x1, y0, WIN.y0); box(WIN.x0, WIN.x1, WIN.y1, y1);
  box(x0, x1, y0, y0 + 1.4, mat('#e8c9a4'), t + 0.3, 0.15); // skirting board
  // window frame, cross bars and the bright sky behind
  const frame = mat('#fbf4e6');
  box(WIN.x0 - 0.5, WIN.x1 + 0.5, WIN.y0 - 0.6, WIN.y0, frame, 1.4, 0.4); // sill
  box(WIN.x0 - 0.5, WIN.x0, WIN.y0, WIN.y1, frame, 0.9, 0.1); box(WIN.x1, WIN.x1 + 0.5, WIN.y0, WIN.y1, frame, 0.9, 0.1);
  box(WIN.x0 - 0.5, WIN.x1 + 0.5, WIN.y1, WIN.y1 + 0.5, frame, 0.9, 0.1);
  box(-0.2, 0.2, WIN.y0, WIN.y1, frame, 0.5, 0.05); box(WIN.x0, WIN.x1, (WIN.y0 + WIN.y1) / 2 - 0.2, (WIN.y0 + WIN.y1) / 2 + 0.2, frame, 0.5, 0.05);
  const glass = box(WIN.x0, WIN.x1, WIN.y0, WIN.y1, glassMat, 0.1, -0.2);
  glass.castShadow = false;
  // candy-striped curtains
  [WIN.x0 - 1.6, WIN.x1 + 1.6].forEach((x) => {
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, WIN.y1 - WIN.y0 + 2.2, 0.5), mat(k % 2 ? P.hutRoof : '#ffb3c7'));
      c.position.set(x + (k - 1) * 0.85, (WIN.y0 + WIN.y1) / 2 + 0.6, z + 0.6 + (k % 2) * 0.15);
      g.add(c);
    }
  });
  shadowy(g);
  glass.receiveShadow = false;

  // the sunbeam: parallel rays from the window, slanting down onto the desktop
  const dir = new THREE.Vector3(0.32, -1, 1.15);
  const hit = (x, y) => { const k = (y - 0.06) / -dir.y; return [x + dir.x * k, 0.06, z + dir.z * k]; };
  const wc = [[WIN.x0, WIN.y0], [WIN.x1, WIN.y0], [WIN.x1, WIN.y1], [WIN.x0, WIN.y1]].map(([x, y]) => [x, y, z + 0.3]);
  const fc = wc.map(([x, y]) => hit(x, y));
  const v = [];
  const quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k < 4; k++) quad(wc[k], wc[(k + 1) % 4], fc[(k + 1) % 4], fc[k]);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.userData.noInk = true;
  g.add(beam);
  // the warm patch of light where it lands
  const pv = [];
  pv.push(...fc[0], ...fc[2], ...fc[1], ...fc[0], ...fc[3], ...fc[2]);
  const patchGeo = new THREE.BufferGeometry();
  patchGeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
  const patch = new THREE.Mesh(patchGeo, patchMat);
  patch.position.y = 0.04;
  patch.userData.noInk = true;
  patch.renderOrder = 2;
  g.add(patch);
  return g;
}

// --- Things on the desk ----------------------------------------------------------------------
function paper() {
  const g = new THREE.Group();
  const w = PAPER.x1 - PAPER.x0, d = PAPER.z1 - PAPER.z0;
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), mat('#f8f1e2'));
  sheet.position.set((PAPER.x0 + PAPER.x1) / 2, 0.02, (PAPER.z0 + PAPER.z1) / 2);
  sheet.receiveShadow = true;
  const S = 56;
  const art = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: canvasTexture(Math.round(w * S), Math.round(d * S), drawPaper), roughness: 0.95 }));
  art.rotation.x = -Math.PI / 2;
  art.position.set(sheet.position.x, PAPER.y, sheet.position.z);
  art.receiveShadow = true;
  g.add(sheet, art);
  return g;
}

const PENCILS = ['#ffc93c', '#e4503f', '#4f8fe0', '#5fae5a', '#8b70d9', '#ff9a2e'];
function pencil(len, color) {
  const g = new THREE.Group();
  const r = 0.2;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - 0.9, 6), mat(color, { roughness: 0.6 }));
  body.rotation.z = Math.PI / 2;
  body.position.x = -0.15;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r, 0.6, 6), mat('#f1d3a4'));
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = (len - 0.9) / 2 - 0.15 + 0.3;
  const lead = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, 0.2, 6), mat('#3a3f4a'));
  lead.rotation.z = -Math.PI / 2;
  lead.position.x = tip.position.x + 0.24;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.22, 6), mat('#c9cbd6', { roughness: 0.4, metalness: 0.3 }));
  band.rotation.z = Math.PI / 2;
  band.position.x = -(len - 0.9) / 2 - 0.15 - 0.11;
  const rub = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.26, 6), mat('#f7a1b5'));
  rub.rotation.z = Math.PI / 2;
  rub.position.x = band.position.x - 0.24;
  g.add(body, tip, lead, band, rub);
  g.traverse((o) => o.isMesh && (o.rotation.x = Math.PI / 6)); // lie on a flat side
  return shadowy(g);
}

// pencils laid end to end along both sides of the road where it is on the paper
const pencilSegs = []; // in desk coordinates, for bumping into
function guardRails(group, rand) {
  const LEN = 3.3, off = ROAD_HW + 0.42;
  [1, -1].forEach((side) => {
    let a = null;
    deskRoad.forEach((p, i) => {
      const x = p.x + p.nx * side * off, z = p.z + p.nz * side * off;
      const ok = p.onPaper && i > 3 && i < deskRoad.length - 8 && deskRoad[Math.min(deskRoad.length - 1, i + 6)].onPaper && deskRoad[Math.max(0, i - 6)].onPaper;
      if (!ok) { a = null; return; }
      if (!a) { a = [x, z]; return; }
      const d = Math.hypot(x - a[0], z - a[1]);
      if (d >= LEN + 0.05) {
        const pc = pencil(LEN, PENCILS[Math.floor(rand() * PENCILS.length)]);
        pc.position.set((a[0] + x) / 2, PAPER.y + 0.17, (a[1] + z) / 2);
        pc.rotation.y = Math.atan2(-(z - a[1]), x - a[0]) + (rand() < 0.5 ? Math.PI : 0);
        group.add(pc);
        pencilSegs.push([a[0], a[1], x, z]);
        a = [x, z];
      }
    });
  });
}

function laptop() {
  const g = new THREE.Group();
  const w = LAPTOP.x1 - LAPTOP.x0, d = LAPTOP.z1 - LAPTOP.z0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.34, d), mat('#a9aebb', { roughness: 0.5 }));
  base.position.y = 0.17;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.26, d - 0.1), mat('#cfd3dc', { roughness: 0.45 }));
  lid.position.y = 0.34 + 0.13;
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.2, 0.2), mat('#7d8291'));
  hinge.position.set(0, 0.3, -d / 2 - 0.02);
  g.add(base, lid, hinge);
  // a strip of masking tape across the lid, doodled on
  const tape = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.02, 1.2), mat('#f1e2bb'));
  tape.position.set(0, LAPTOP.h - 0.01, 0.6);
  g.add(tape);
  // a round sticker on the corner
  const sticker = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 10), mat('#ffd35a'));
  sticker.position.set(w / 2 - 1.3, LAPTOP.h, d / 2 - 0.9);
  sticker.userData.noInk = true;
  g.add(sticker);
  g.position.set((LAPTOP.x0 + LAPTOP.x1) / 2, PAPER.y, (LAPTOP.z0 + LAPTOP.z1) / 2);
  return shadowy(g);
}

// a folded-card ramp from x0 (low) to x1 (high), at height h
function ramp(x0, x1, h, z, color = '#c99a66') {
  const L = Math.abs(x1 - x0);
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L, h), new THREE.Vector2(L - 0.3, h)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: ROAD_HW * 2 + 0.3, bevelEnabled: false });
  geo.translate(0, 0, -(ROAD_HW * 2 + 0.3) / 2);
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x0, PAPER.y, z);
  if (x1 < x0) m.rotation.y = Math.PI;
  return shadowy(m);
}

function mug(color, rand) {
  const g = new THREE.Group();
  const h = BRIDGE.h - 0.02;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.25, h, 12, 1, true), mat(color, { side: THREE.DoubleSide }));
  body.position.y = h / 2;
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 12), mat(color));
  bottom.position.y = 0.05;
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.05, 12), mat('#7a4b33', { roughness: 0.3 }));
  coffee.position.y = h - 0.5;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.2, 6, 10, Math.PI * 1.2), mat(color));
  handle.rotation.z = -Math.PI * 0.6;
  handle.position.set(0, h * 0.55, 1.45);
  handle.rotation.y = Math.PI / 2;
  g.add(body, bottom, coffee, handle);
  // polka dots
  for (let k = 0; k < 7; k++) {
    const a = rand() * Math.PI * 2, y = 0.5 + rand() * (h - 1);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.18, 8), mat('#fff6ea', { side: THREE.DoubleSide }));
    dot.position.set(Math.sin(a) * 1.33, y, Math.cos(a) * 1.33);
    dot.lookAt(Math.sin(a) * 3, y, Math.cos(a) * 3);
    dot.userData.noInk = true;
    g.add(dot);
  }
  return shadowy(g);
}

function ruler(len) {
  const g = new THREE.Group();
  const w = ROAD_HW * 2 + 0.2;
  const body = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, w), mat('#f4d478', { roughness: 0.6 }));
  body.position.y = 0.1;
  g.add(body);
  const tick = mat('#3a3f4a');
  for (let k = 0; k <= len * 2; k++) {
    const long = k % 2 === 0;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, long ? 0.6 : 0.32), tick);
    t.position.set(-len / 2 + k * 0.5, 0.205, w / 2 - (long ? 0.3 : 0.16));
    t.userData.noInk = true;
    g.add(t);
  }
  return shadowy(g);
}

function eraser(rand) {
  const g = new THREE.Group();
  const kinds = [['#f7a1b5', null], ['#fff6ea', '#4f8fe0'], ['#9fe0c8', null], ['#fff6ea', '#e4503f'], ['#ffd35a', null]];
  const [c, sleeve] = kinds[Math.floor(rand() * kinds.length)];
  const s = 0.8 + rand() * 0.5;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6 * s, 0.5 * s, 0.9 * s), mat(c, { roughness: 0.95 }));
  g.add(body);
  if (sleeve) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.53 * s, 0.93 * s), mat(sleeve));
    sl.position.x = 0.25 * s;
    g.add(sl);
  }
  return shadowy(g);
}

function stickyNote(text, color) {
  const g = new THREE.Group();
  const face = new THREE.MeshStandardMaterial({ map: noteTexture(text, color), roughness: 0.9 });
  const plain = mat(color);
  const note = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 0.05), [plain, plain, plain, plain, face, plain]);
  note.position.y = 1.85;
  note.rotation.x = -0.08;
  // stuck to a chunky eraser so it stands up
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.8), mat('#f7a1b5', { roughness: 0.95 }));
  foot.position.y = 0.25;
  g.add(note, foot);
  return shadowy(g);
}

// --- Driving on the desk --------------------------------------------------------------------
const L = (x, z) => [x - DESK.x, z - DESK.z];
const segDist = (px, pz, [ax, az, bx, bz]) => {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
const between = (v, a, b) => v > Math.min(a, b) && v < Math.max(a, b);
function groundLocal(x, z) {
  const band = ROAD_HW + 0.12;
  if (Math.abs(z - BRIDGE.z) < band && between(x, BRIDGE.up[0], BRIDGE.down[1])) return PAPER.y + bridgeY(x);
  if (between(x, PAPER.x0, PAPER.x1) && between(z, PAPER.z0, PAPER.z1)) return PAPER.y;
  return 0;
}
const CAR_R = 0.75;
const ERASERS = { x: -1.6, z: -6.2 }, CRAYON = { x: 9.4, z: 9.6 };
const SIGNS = [[-13.1, 4.8], [11.6, 0.4]]; // TURN (by the corner) and SLOW (before the edge)
export const deskWorld = {
  ground: (x, z) => DESK.top + groundLocal(...L(x, z)),
  blocked(wx, wz) {
    const [x, z] = L(wx, wz);
    if (Math.abs(x) > DESK.w / 2 - 0.9 || Math.abs(z) > DESK.d / 2 - 0.9) return true; // the desk edge
    if (Math.abs(x - PRINTER.x) < PRINTER.d / 2 + 1.1 && Math.abs(z - PRINTER.z) < PRINTER.w / 2 + 0.6) return true;
    if (between(x, LAPTOP.x0 - 0.6, LAPTOP.x1 + 0.6) && between(z, LAPTOP.z0 - 0.6, LAPTOP.z1 + 0.6)) return true;
    if (Math.hypot(x - ERASERS.x, z - ERASERS.z) < 2.0 + CAR_R * 0.6) return true; // eraser pile
    for (const [sx, sz] of SIGNS) if (Math.hypot(x - sx, z - sz) < 1.0 + CAR_R * 0.6) return true; // sticky-note signs
    if (Math.hypot(x - CRAYON.x, z - CRAYON.z) < 1.2 + CAR_R * 0.5) return true; // crayon
    // pencils only matter down on the paper, not up on the bridge
    if (groundLocal(x, z) < PAPER.y + 0.1) for (const sg of pencilSegs) if (segDist(x, z, sg) < 0.22 + CAR_R * 0.62) return true;
    return false;
  },
  offRoad(wx, wz) {
    const [x, z] = L(wx, wz);
    if (groundLocal(x, z) > PAPER.y + 0.1) return false;
    let m = Infinity;
    for (let i = 0; i < deskRoad.length; i += 3) m = Math.min(m, Math.hypot(deskRoad[i].x - x, deskRoad[i].z - z));
    return m > ROAD_HW + 0.2;
  },
  nearest(wx, wz) {
    const [x, z] = L(wx, wz);
    let best = deskRoad[0], m = Infinity;
    for (const p of deskRoad) { const d = Math.hypot(p.x - x, p.z - z); if (d < m) { m = d; best = p; } }
    return { x: best.x + DESK.x, z: best.z + DESK.z, yaw: Math.atan2(-best.tz, best.tx) };
  },
  // (just out of the printer, the chase camera would be inside it: drive mode rides in Follow till
  // the car's clear of the bay, then goes back to your camera)
  followHere(wx, wz) {
    const [x, z] = L(wx, wz);
    return x > BAY.x0 - 1.5 && x < BAY.x1 + 1.5 && z > BAY.z0 - 1 && z < BAY.z1 + 2.5;
  },
  inBay(wx, wz) {
    const [x, z] = L(wx, wz);
    return x > BAY.x0 && x < BAY.x1 && z > BAY.z0 && z < BAY.z1;
  },
};

export function buildDesk() {
  const ctx = { group: new THREE.Group(), lights: [], taken: [], ticks: [] };
  const rand = rng(91);
  const root = ctx.group;
  root.add(desk(), backWall(), paper(), laptop()); // the floor around it is the bedroom (room.js)

  // ruler bridge over the doodled river, resting on two coffee mugs, with card ramps up and down
  const d0 = BRIDGE.up[1], d1 = BRIDGE.down[0], deckLen = d1 - d0 + 1.2;
  const m1 = mug('#e45a4c', rand), m2 = mug('#3fb5a6', rand);
  m1.position.set(d0 + 1.3, PAPER.y, BRIDGE.z);
  m2.position.set(d1 - 1.3, PAPER.y, BRIDGE.z);
  m2.rotation.y = Math.PI;
  const r = ruler(deckLen);
  r.position.set((d0 + d1) / 2, PAPER.y + BRIDGE.h - 0.2, BRIDGE.z);
  root.add(m1, m2, r);
  root.add(ramp(BRIDGE.up[0], BRIDGE.up[1], BRIDGE.h - 0.02, BRIDGE.z, '#d8ab74'), ramp(BRIDGE.down[1], BRIDGE.down[0], BRIDGE.h - 0.02, BRIDGE.z, '#d8ab74'));

  guardRails(root, rand);

  // a pile of erasers as boulders, behind the road
  const pile = [[0, 0, 0], [1.3, 0, 0.5], [0.4, 0, 1.2], [-0.9, 0, 0.7], [0.6, 0.5, 0.5], [-0.2, 0.5, 0.2], [0.2, 0.95, 0.7], [1.6, 0, -0.8]];
  pile.forEach(([dx, dy, dz]) => {
    const e = eraser(rand);
    e.position.set(ERASERS.x + dx, PAPER.y + 0.25 + dy * 0.9, ERASERS.z + dz);
    e.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI, (rand() - 0.5) * 0.3);
    root.add(e);
  });

  // sticky notes standing up as road signs
  // (both face the room, so the arrow points the way the road goes as you look at the desk)
  const turn = stickyNote('TURN →', '#ffe066');
  turn.position.set(SIGNS[0][0], PAPER.y, SIGNS[0][1]);
  turn.rotation.y = 0.25;
  const slow = stickyNote('SLOW!!', '#ffb3c7');
  slow.position.set(SIGNS[1][0], PAPER.y, SIGNS[1][1]);
  slow.rotation.y = -0.2;
  root.add(turn, slow);

  // a couple of loose crayons and a paper clip for clutter, away from the road and the printer spot
  const crayon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 8), mat('#8b70d9'));
  crayon.rotation.set(0, 0.4, Math.PI / 2);
  crayon.position.set(CRAYON.x, PAPER.y + 0.22, CRAYON.z);
  root.add(shadowy(crayon));

  root.position.set(DESK.x, DESK.top, DESK.z);

  // footprints in world coordinates, so a future drive mode up here can bump into things
  const w = (x, z, rr) => ctx.taken.push([DESK.x + x, DESK.z + z, rr]);
  w(ERASERS.x, ERASERS.z, 2.0); SIGNS.forEach(([x, z]) => w(x, z, 1.2));

  ctx.road = deskRoad;
  ctx.world = deskWorld;
  // day/dusk: the sunbeam fades as the sun goes down
  ctx.setTime = (t) => {
    beamMat.opacity = 0.16 * (1 - t) + 0.03 * t;
    patchMat.opacity = 0.22 * (1 - t) + 0.04 * t;
    glassMat.emissive.set(t > 0.5 ? '#f3a07e' : '#d9f1ff');
    glassMat.emissiveIntensity = 0.6 * (1 - t) + 0.9 * t;
  };
  return ctx;
}
