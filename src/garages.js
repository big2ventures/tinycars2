import * as THREE from 'three';
import { heightAt, SHRINE } from './terrain.js';
import { glow } from './glow.js';
import { neon } from './neon.js';
import { BASIC, SPECIAL, SLOTS } from './carStyle.js';

// Garages: five little workshops round the board, each in its area's style, with a door you drive
// up to. The car rolls in, the door shuts, and inside it stands on a turntable: fit the parts and
// paints you've found in the hidden capsule boxes (the ones still to find are dark silhouettes),
// then it rolls back out restyled.
//   the meadow's red barn, the harbor's neon pit garage, the desert motel's garage and gas pump,
//   a Japanese temple garage carved into Lantern Ridge's cliff, and a candy-striped tent at the Sky Fair

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, metalness: 0, ...extra });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
function signTex(text, w, h, { bg = '#fff6ea', fg = '#2b2a33', edge = '#2b2a33', font = '600 92px Fredoka, sans-serif', glowing = false } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(256 * w / h); c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, c.width - 16, c.height - 16, 40); g.fill();
  g.lineWidth = 14; g.strokeStyle = edge; g.stroke();
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (glowing) { g.shadowColor = fg; g.shadowBlur = 24; }
  g.fillStyle = fg; g.fillText(text, c.width / 2, c.height / 2 + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function sign(text, w, h, opts = {}) {
  const tex = signTex(text, w, h, opts);
  const m = opts.glowing
    ? new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.6 })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), [mat(opts.edge ?? '#2b2a33'), mat(opts.edge ?? '#2b2a33'), mat(opts.edge ?? '#2b2a33'), mat(opts.edge ?? '#2b2a33'), m, mat(opts.edge ?? '#2b2a33')]);
}

// --- where they stand: centre, the way the door faces (out), and the size --------------------------------
// (the temple garage stands at the back of its courtyard, carved into Lantern Ridge's cliff beside the drift road)
const S = SHRINE, TEMPLE = { w: 3.6, d: 3.2 };
const onShrine = (u, v) => ({ x: S.cx + S.ux * u * S.side + S.vx * v, z: S.cz + S.uz * u * S.side + S.vz * v });
export const GARAGES = [
  { id: 'barn', name: 'Red Barn Workshop', area: 'Meadow Road', x: 16.0, z: 5.3, ox: 0, oz: -1, w: 3.2, d: 3.0 },
  { id: 'pit', name: 'Neon Pit Garage', area: 'Neon Harbor', x: 69.6, z: -19.6, ox: -1, oz: 0, w: 3.2, d: 3.0 },
  { id: 'motel', name: 'Motel & Garage', area: 'Desert Canyon', x: 72.6, z: -35.6, ox: 0, oz: 1, w: 3.0, d: 2.6 },
  { id: 'shrine', name: 'Lantern Ridge Temple Garage', area: 'Lantern Ridge', ...onShrine(0, S.d1 - 0.3 - TEMPLE.d / 2), ox: -S.vx, oz: -S.vz, w: TEMPLE.w, d: TEMPLE.d, h: 2.0, dw: 2.0, y: S.y },
  { id: 'tent', name: 'Candy Tent Garage', area: 'Sky Fair', x: 92.5, z: -23.2, ox: 0, oz: 0, w: 3.0, d: 3.0, round: true },
];
{
  // (the Sky Fair's tent faces the middle of the plaza)
  const t = GARAGES[4], dx = 96.7 - t.x, dz = -27.6 - t.z, l = Math.hypot(dx, dz);
  t.ox = dx / l; t.oz = dz / l;
}
for (const g of GARAGES) {
  g.yaw = Math.atan2(g.ox, g.oz); // (the model's front, +z, faces out)
  g.mat = { x: g.x + g.ox * (g.d / 2 + 0.95), z: g.z + g.oz * (g.d / 2 + 0.95) }; // (where you pull up)
}
// is (x, z) on a garage's footprint (or the strip in front of its door)?
const local = (g, x, z) => { const dx = x - g.x, dz = z - g.z, rx = g.oz, rz = -g.ox; return { a: dx * rx + dz * rz, b: dx * g.ox + dz * g.oz }; };
export const onGarage = (x, z, m = 0.6) => GARAGES.some((g) => { const { a, b } = local(g, x, z); return Math.abs(a) < g.w / 2 + m && b > -g.d / 2 - m && b < g.d / 2 + 0.4; });

// clear the little things (trees, bushes, rocks, fences) off where the garages go
export function clearGarages(ctxs) {
  const box3 = new THREE.Box3(), size = new THREE.Vector3();
  for (const c of ctxs) {
    for (const o of [...c.group.children]) {
      if (o.isLight || !onGarage(o.position.x, o.position.z, 0.9)) continue;
      box3.setFromObject(o).getSize(size);
      if (Math.max(size.x, size.z) > 3.5) continue;
      c.group.remove(o);
    }
    const kept = (l) => { for (let p = l; p; p = p.parent) if (p === c.group) return true; return false; };
    if (c.lights) c.lights = c.lights.filter(kept);
    for (let k = c.taken.length - 1; k >= 0; k--) { const [x, z, r] = c.taken[k]; if (onGarage(x, z, 0.5 + Math.min(r, 0.8))) c.taken.splice(k, 1); }
  }
}

// --- the doors: 0 open, 1 shut ------------------------------------------------------------------------------------
function rollDoor(w, h, m, slatM) {
  const g = new THREE.Group();
  const panel = new THREE.Group();
  panel.add(box(w, h, 0.06, m, 0, -h / 2, 0));
  for (let k = 1; k < 6; k++) panel.add(box(w, 0.03, 0.07, slatM, 0, -h * k / 6, 0));
  panel.position.y = h;
  g.add(panel);
  g.userData.set = (k) => { panel.scale.y = Math.max(0.04, k); panel.visible = k > 0.02; };
  return g;
}
function slideDoor(w, h, frameM, paperM) {
  const g = new THREE.Group();
  const leaves = [-1, 1].map((s) => {
    const l = new THREE.Group();
    l.add(box(w / 2, h, 0.05, paperM, 0, h / 2, 0));
    for (const y of [0.03, h / 3, (2 * h) / 3, h - 0.03]) l.add(box(w / 2, 0.04, 0.07, frameM, 0, y, 0));
    for (const x of [-w / 4 + 0.02, 0, w / 4 - 0.02]) l.add(box(0.04, h, 0.07, frameM, x, h / 2, 0));
    l.userData.s = s;
    g.add(l);
    return l;
  });
  g.userData.set = (k) => leaves.forEach((l) => { l.position.x = l.userData.s * (w / 4 + (1 - k) * (w / 2 - 0.05)); l.position.z = -0.08 * (1 - k); });
  return g;
}
function flapDoor(w, h, m) {
  const g = new THREE.Group();
  const flap = box(w, h, 0.04, m, 0, -h / 2, 0);
  const p = new THREE.Group(); p.add(flap); p.position.y = h; g.add(p);
  g.userData.set = (k) => { p.scale.y = Math.max(0.03, k); p.visible = k > 0.02; };
  return g;
}

// --- the five buildings (built facing +z, the door at the front) ---------------------------------------------------
function barn(G) {
  const g = new THREE.Group();
  const red = mat('#d6493c'), white = mat('#fbf4e8'), roofM = mat('#7a3328'), dark = mat('#2b1f24');
  const W = G.w, D = G.d, H = 1.75;
  // walls round a dark inside, the doorway open at the front
  g.add(box(W, H, 0.12, red, 0, H / 2, -D / 2 + 0.06));
  for (const s of [-1, 1]) g.add(box(0.12, H, D, red, s * (W / 2 - 0.06), H / 2, 0));
  for (const s of [-1, 1]) g.add(box((W - 1.6) / 2, H, 0.12, red, s * (W / 4 + 0.4), H / 2, D / 2 - 0.06));
  g.add(box(1.6, H - 1.45, 0.12, red, 0, 1.45 + (H - 1.45) / 2, D / 2 - 0.06));
  g.add(box(W - 0.3, 0.02, D - 0.3, dark, 0, 0.02, 0)); // (the floor inside)
  // white trim: corners, the door's frame, a cross on each side panel
  for (const s of [-1, 1]) g.add(box(0.14, H + 0.02, 0.14, white, s * (W / 2 - 0.05), H / 2, D / 2 - 0.05), box(0.08, 1.45, 0.16, white, s * 0.8, 0.72, D / 2 - 0.04));
  g.add(box(1.68, 0.08, 0.16, white, 0, 1.47, D / 2 - 0.04));
  for (const s of [-1, 1]) {
    const x = box(0.06, 1.5, 0.05, white, s * (W / 4 + 0.4), 0.8, D / 2 + 0.01); x.rotation.z = 0.62; g.add(x);
    const y = box(0.06, 1.5, 0.05, white, s * (W / 4 + 0.4), 0.8, D / 2 + 0.01); y.rotation.z = -0.62; g.add(y);
  }
  // a gambrel roof (two slopes each side), and a hay loft door in the gable
  const prof = [[-W / 2 - 0.2, 0], [-W / 2 + 0.25, 0.62], [0, 1.05], [W / 2 - 0.25, 0.62], [W / 2 + 0.2, 0]];
  for (let k = 0; k < 4; k++) {
    const [x0, y0] = prof[k], [x1, y1] = prof[k + 1], len = Math.hypot(x1 - x0, y1 - y0);
    const r = box(len, 0.1, D + 0.4, roofM, (x0 + x1) / 2, H + (y0 + y1) / 2, 0);
    r.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    g.add(r);
  }
  const gable = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x * 0.92, y * 0.95)));
  for (const s of [-1, 1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), red); gm.position.set(0, H, s * (D / 2 - 0.02)); if (s < 0) gm.rotation.y = Math.PI; g.add(gm); }
  g.add(box(0.5, 0.42, 0.05, white, 0, H + 0.42, D / 2 + 0.01), box(0.38, 0.3, 0.06, dark, 0, H + 0.42, D / 2 + 0.02));
  // a weather vane with a little car on it, a sign, hay bales and a toolbox by the door
  g.add(box(0.04, 0.55, 0.04, dark, 0, H + 1.3, 0));
  const vane = new THREE.Group(); vane.add(box(0.34, 0.1, 0.12, mat('#f29a3a'), 0, 0, 0), box(0.16, 0.07, 0.11, dark, -0.03, 0.08, 0)); vane.position.set(0, H + 1.6, 0); g.add(vane);
  const s = sign('WORKSHOP', 1.5, 0.36, { bg: '#fbf4e8', fg: '#b8322a', edge: '#7a3328' }); s.position.set(0, H + 0.02, D / 2 + 0.04); g.add(s);
  const hay = mat('#f2c96a'), hayDark = mat('#d9a845');
  for (const [x, z, r] of [[W / 2 + 0.45, D / 2 - 0.4, 0.1], [W / 2 + 0.5, D / 2 - 1.1, -0.2], [W / 2 + 0.48, D / 2 - 0.75, 0]]) {
    const b = box(0.62, 0.38, 0.42, hay, x, z === D / 2 - 0.75 ? 0.57 : 0.19, z); b.rotation.y = r; g.add(b);
    g.add(box(0.64, 0.05, 0.43, hayDark, x, b.position.y + 0.05, z));
  }
  g.add(box(0.42, 0.24, 0.24, mat('#e45a4c'), -W / 2 - 0.35, 0.12, D / 2 - 0.3), box(0.3, 0.05, 0.05, dark, -W / 2 - 0.35, 0.27, D / 2 - 0.3));
  const door = rollDoor(1.6, 1.45, mat('#c13e33'), white);
  door.position.set(0, 0, D / 2 - 0.02);
  g.add(door);
  return { g, door };
}
function pit(G) {
  const g = new THREE.Group();
  const body = mat('#262a48'), dark = mat('#14162a'), trim = mat('#3a3f66');
  const W = G.w, D = G.d, H = 1.8;
  g.add(box(W, H, 0.12, body, 0, H / 2, -D / 2 + 0.06));
  for (const s of [-1, 1]) g.add(box(0.12, H, D, body, s * (W / 2 - 0.06), H / 2, 0));
  for (const s of [-1, 1]) g.add(box((W - 1.6) / 2, H, 0.12, body, s * (W / 4 + 0.4), H / 2, D / 2 - 0.06));
  g.add(box(1.6, H - 1.45, 0.12, body, 0, 1.45 + (H - 1.45) / 2, D / 2 - 0.06));
  g.add(box(W - 0.3, 0.02, D - 0.3, dark, 0, 0.02, 0));
  // a flat roof with a racing-stripe edge, neon outlines, a chequered band
  g.add(box(W + 0.2, 0.14, D + 0.2, trim, 0, H + 0.07, 0));
  g.add(box(W + 0.22, 0.04, 0.04, neon.pink, 0, H + 0.16, D / 2 + 0.11), box(W + 0.22, 0.04, 0.04, neon.cyan, 0, H - 0.02, D / 2 + 0.11));
  for (const s of [-1, 1]) g.add(box(0.04, H, 0.04, neon.cyan, s * (W / 2 + 0.01), H / 2, D / 2 + 0.01));
  for (const s of [-1, 1]) g.add(box(0.04, 1.45, 0.04, neon.pink, s * 0.82, 0.72, D / 2 + 0.02));
  for (let k = 0; k < 14; k++) g.add(box((W - 0.1) / 14, 0.1, 0.03, k % 2 ? mat('#f6f1ea') : dark, -W / 2 + 0.05 + (k + 0.5) * (W - 0.1) / 14, H - 0.12, D / 2 + 0.005));
  // the neon tool signs either side of the door: a spanner and a wrench
  const spanner = (m) => { const t = new THREE.Group(); t.add(box(0.07, 0.6, 0.04, m)); const h1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 4, 10, Math.PI * 1.4), m); h1.position.y = 0.36; h1.rotation.z = -Math.PI * 0.2; t.add(h1); const h2 = h1.clone(); h2.position.y = -0.36; h2.rotation.z = Math.PI * 0.8; t.add(h2); return t; };
  const sp = spanner(neon.yellow); sp.position.set(-W / 4 - 0.4, 1.0, D / 2 + 0.03); sp.rotation.z = 0.6; g.add(sp);
  const wr = spanner(neon.lime); wr.position.set(W / 4 + 0.4, 1.0, D / 2 + 0.03); wr.rotation.z = -0.6; g.add(wr);
  const s = sign('PIT', 0.9, 0.42, { bg: '#1b1636', fg: '#ff4fd8', edge: '#3ff0ff', font: 'bold 150px sans-serif', glowing: true }); s.position.set(0, H + 0.42, D / 2 - 0.2); g.add(s);
  g.add(box(0.05, 0.32, 0.05, trim, -0.3, H + 0.2, D / 2 - 0.2), box(0.05, 0.32, 0.05, trim, 0.3, H + 0.2, D / 2 - 0.2));
  // tyre stacks and a tool cart by the door
  const tyreM = mat('#22232b');
  for (const [x, n] of [[-W / 2 - 0.35, 3], [W / 2 + 0.35, 2]]) for (let k = 0; k < n; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10), tyreM); t.position.set(x, 0.08 + k * 0.17, D / 2 - 0.35); g.add(t); }
  g.add(box(0.36, 0.42, 0.26, mat('#e8453c'), W / 2 + 0.35, 0.21, D / 2 - 1.0), box(0.38, 0.04, 0.28, mat('#c9ced9'), W / 2 + 0.35, 0.44, D / 2 - 1.0));
  const door = rollDoor(1.6, 1.45, mat('#3a3f66'), neon.violet);
  door.position.set(0, 0, D / 2 - 0.02);
  g.add(door);
  return { g, door };
}
function motel(G) {
  const g = new THREE.Group();
  const wall = mat('#f5e3a0'), roofM = mat('#e86a5c'), dark = mat('#2b2420'), white = mat('#fdf6ec');
  const W = G.w, D = G.d, H = 1.35;
  g.add(box(W, H, 0.12, wall, 0, H / 2, -D / 2 + 0.06));
  for (const s of [-1, 1]) g.add(box(0.12, H, D, wall, s * (W / 2 - 0.06), H / 2, 0));
  for (const s of [-1, 1]) g.add(box((W - 1.6) / 2, H, 0.12, wall, s * (W / 4 + 0.4), H / 2, D / 2 - 0.06));
  g.add(box(W - 0.3, 0.02, D - 0.3, dark, 0, 0.02, 0));
  // the motel's coral roof, a deeper overhang out front on white posts
  g.add(box(W + 0.2, 0.1, D + 0.9, roofM, 0, H + 0.05, 0.35));
  for (const s of [-1, 1]) g.add(box(0.06, H, 0.06, white, s * (W / 2 + 0.02), H / 2, D / 2 + 0.75));
  g.add(box(W + 0.24, 0.07, 0.07, white, 0, H + 0.08, D / 2 + 0.81), box(W + 0.24, 0.05, 0.05, neon.cyan, 0, H - 0.01, D / 2 + 0.81));
  for (const s of [-1, 1]) g.add(box(0.05, 0.36, 0.6, glow.window, s * (W / 2 + 0.005), 0.78, -0.3), box(0.06, 0.06, 0.7, white, s * (W / 2 + 0.01), 0.99, -0.3));
  // a tall sign: GARAGE in the motel's neon colours, and GAS under it
  g.add(box(0.07, 2.4, 0.07, white, -W / 2 - 0.35, 1.2, D / 2 + 0.4));
  const s = sign('GARAGE', 1.25, 0.42, { bg: '#1b1636', fg: '#3ff0ff', edge: '#ff5fe0', font: 'bold 130px sans-serif', glowing: true }); s.position.set(-W / 2 - 0.35, 2.45, D / 2 + 0.4); s.rotation.y = Math.PI / 2; g.add(s);
  const gas = sign('GAS', 0.7, 0.26, { bg: '#1b1636', fg: '#ffd84a', edge: '#ffd84a', font: 'bold 150px sans-serif', glowing: true }); gas.position.set(-W / 2 - 0.35, 2.05, D / 2 + 0.4); gas.rotation.y = Math.PI / 2; g.add(gas);
  // the gas pump on a little island (round the side, clear of the door)
  const pump = new THREE.Group();
  pump.add(box(0.9, 0.08, 0.5, mat('#d8cfc0'), 0, 0.04, 0));
  pump.add(box(0.34, 0.8, 0.26, mat('#e8453c'), 0, 0.48, 0), box(0.28, 0.2, 0.05, glow.window, 0, 0.66, 0.135));
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glow.lantern); globe.position.set(0, 0.98, 0); pump.add(globe);
  pump.add(box(0.05, 0.32, 0.05, dark, 0.2, 0.4, 0.1), box(0.08, 0.05, 0.12, dark, 0.23, 0.58, 0.14));
  pump.position.set(W / 2 + 0.95, 0, D / 2 + 0.6);
  g.add(pump);
  // oil cans and a little wooden crate
  for (const [x, c] of [[-W / 2 - 0.15, '#3f9bff'], [-W / 2 - 0.05, '#ffd84a']]) { const can = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 8), mat(c)); can.position.set(x + 0.4, 0.1, -D / 2 - 0.15); g.add(can); }
  g.add(box(0.36, 0.3, 0.3, mat('#b07a4a'), W / 2 - 0.3, 0.15, -D / 2 - 0.25));
  const door = rollDoor(1.6, 1.2, mat('#42c2b4'), white);
  door.position.set(0, 0, D / 2 - 0.02);
  g.add(door);
  g.add(box(1.6, H - 1.2, 0.12, wall, 0, 1.2 + (H - 1.2) / 2, D / 2 - 0.06));
  return { g, door, pump: { x: W / 2 + 0.95, z: D / 2 + 0.6 } };
}
function shrineGarage(G) {
  // a little temple: white plaster walls in a dark timber frame on a stone plinth, a red gate framing
  // the wide doorway, two tiers of sweeping roof with a golden finial, lanterns and a noren curtain
  const g = new THREE.Group();
  const wood = mat('#5a3a28'), plaster = mat('#f4ecdc'), roofM = mat('#3b3f55'), dark = mat('#221a18'), red = mat('#c8433a'), stone = mat('#a9a49a'), gold = mat('#e8b84a', { metalness: 0.3, roughness: 0.45 });
  const W = G.w, D = G.d, H = G.h ?? 1.6, DW = G.dw ?? 1.6, DH = Math.min(H - 0.2, 1.7);
  // the stone plinth (round the walls; the doorway's floor is level with the courtyard)
  for (const s of [-1, 1]) g.add(box((W - DW) / 2 + 0.2, 0.14, D + 0.3, stone, s * (DW / 2 + (W - DW) / 4 + 0.1), 0.07, 0));
  g.add(box(DW, 0.14, D / 2, stone, 0, 0.07, -D / 4));
  g.add(box(W, H, 0.1, plaster, 0, H / 2, -D / 2 + 0.05));
  for (const s of [-1, 1]) g.add(box(0.1, H, D, plaster, s * (W / 2 - 0.05), H / 2, 0));
  for (const s of [-1, 1]) g.add(box((W - DW) / 2, H, 0.1, plaster, s * (DW / 2 + (W - DW) / 4), H / 2, D / 2 - 0.05));
  g.add(box(DW, H - DH, 0.1, plaster, 0, DH + (H - DH) / 2, D / 2 - 0.05));
  g.add(box(W - 0.3, 0.02, D - 0.3, dark, 0, 0.02, 0));
  // dark wooden posts and beams over the white walls
  for (const s of [-1, 1]) for (const z of [-1, 0, 1]) g.add(box(0.15, H + 0.1, 0.15, wood, s * (W / 2), (H + 0.1) / 2, z * (D / 2)));
  for (const s of [-1, 1]) g.add(box(0.12, H, 0.14, wood, s * (W / 4 + DW / 4), H / 2, D / 2 + 0.01));
  g.add(box(W + 0.14, 0.14, 0.16, wood, 0, H, D / 2), box(W + 0.14, 0.14, 0.16, wood, 0, H, -D / 2), box(W + 0.14, 0.08, 0.15, wood, 0, 0.62, D / 2 + 0.005));
  for (const s of [-1, 1]) g.add(box(0.16, 0.14, D + 0.14, wood, s * W / 2, H, 0));
  // the curved roof: a gentle hip, sweeping up at the eaves, with a ridge
  const roofOf = (W, D, over = 0.5, rise = 0.85) => {
    const roof = new THREE.Group();
    const span = W / 2 + over, N = 6;
    for (const s of [-1, 1]) for (let k = 0; k < N; k++) {
      const u0 = k / N, u1 = (k + 1) / N;
      const f = (u) => [s * span * (1 - u), rise * Math.pow(u, 1.7) + 0.18 * Math.pow(1 - u, 7)]; // (sweeping down from the ridge, flattening out, the tips turned up)
      const [x0, y0] = f(u0), [x1, y1] = f(u1), len = Math.hypot(x1 - x0, y1 - y0);
      const t = box(len + 0.02, 0.1, D + over * 1.7, roofM, (x0 + x1) / 2, (y0 + y1) / 2, 0);
      t.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      roof.add(t);
    }
    roof.add(box(0.24, 0.18, D + over * 1.9, wood, 0, rise + 0.05, 0));
    for (const s of [-1, 1]) { const tip = box(0.14, 0.24, 0.14, roofM, 0, rise + 0.12, s * (D / 2 + over * 0.95)); tip.rotation.x = s * 0.4; roof.add(tip); }
    // the gable ends: dark wood triangles
    for (const s of [-1, 1]) { const sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, rise - 0.05)]); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), wood); m.position.set(0, 0, s * (D / 2 + 0.01)); if (s < 0) m.rotation.y = Math.PI; roof.add(m); }
    return roof;
  };
  const roof = roofOf(W, D);
  roof.position.y = H + 0.06;
  g.add(roof);
  // the upper tier: a small white storey with its own roof, and a golden finial on top
  const W2 = W * 0.5, D2 = D * 0.55, H2 = 0.55, y2 = H + 0.06 + 0.5;
  g.add(box(W2, H2, D2, plaster, 0, y2 + H2 / 2, 0));
  for (const s of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.1, H2, 0.1, wood, s * W2 / 2, y2 + H2 / 2, z * D2 / 2));
  const roof2 = roofOf(W2, D2, 0.4, 0.6);
  roof2.position.y = y2 + H2;
  g.add(roof2);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6), gold);
  fin.position.y = y2 + H2 + 0.6 + 0.25;
  g.add(fin);
  for (let k = 0; k < 3; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 5, 10), gold); ring.rotation.x = Math.PI / 2; ring.position.y = y2 + H2 + 0.68 + k * 0.1; g.add(ring); }
  // the red gate round the doorway
  const gx = DW / 2 + 0.22, gz = D / 2 + 0.3, gh = DH + 0.45;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, gh, 8), red);
    post.position.set(s * gx, gh / 2, gz);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8), dark);
    foot.position.set(s * gx, 0.06, gz);
    g.add(post, foot);
  }
  g.add(box(2 * gx + 0.2, 0.1, 0.1, red, 0, gh - 0.28, gz));
  g.add(box(2 * gx + 0.6, 0.13, 0.22, red, 0, gh, gz), box(2 * gx + 0.8, 0.08, 0.28, dark, 0, gh + 0.1, gz));
  for (const s of [-1, 1]) { const tip = box(0.34, 0.08, 0.28, dark, s * (gx + 0.5), gh + 0.14, gz); tip.rotation.z = s * 0.3; g.add(tip); }
  // the noren curtain over the doorway: indigo, split in three, with a white wheel on it
  const norenTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#2f4a8a'; x.fillRect(0, 0, 256, 128);
    x.strokeStyle = '#f4ecdc'; x.lineWidth = 9; x.beginPath(); x.arc(128, 60, 32, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(128, 60, 9, 0, Math.PI * 2); x.fillStyle = '#f4ecdc'; x.fill();
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 9, 60 + Math.sin(a) * 9); x.lineTo(128 + Math.cos(a) * 32, 60 + Math.sin(a) * 32); x.stroke(); }
    x.fillStyle = '#e8eef9'; x.fillRect(0, 118, 256, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const pw = DW / 3;
  for (let k = 0; k < 3; k++) {
    const geo = new THREE.PlaneGeometry(pw * 0.96, 0.46);
    const uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (k + uv.getX(j)) / 3);
    const p = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: norenTex, side: THREE.DoubleSide, roughness: 0.9 }));
    p.position.set(-pw + k * pw, DH - 0.25, D / 2 + 0.1);
    g.add(p);
  }
  g.add(box(DW + 0.1, 0.04, 0.04, wood, 0, DH - 0.01, D / 2 + 0.1));
  // paper lanterns hanging from the eaves either side, and the sign
  for (const s of [-1, 1]) {
    const lx = s * (W / 2 - 0.35), lz = D / 2 + 0.38;
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 10), glow.lantern);
    lan.position.set(lx, H - 0.45, lz);
    g.add(lan, box(0.22, 0.04, 0.22, dark, lx, H - 0.22, lz), box(0.22, 0.04, 0.22, dark, lx, H - 0.68, lz), box(0.02, 0.24, 0.02, dark, lx, H - 0.08, lz));
  }
  const sg = sign('ガレージ', 1.1, 0.34, { bg: '#f4ecdc', fg: '#c8433a', edge: '#5a3a28', font: '600 120px sans-serif' }); sg.position.set(0, H - (H - DH) / 2 + 0.02, D / 2 + 0.08); g.add(sg);
  // a bonsai on a red mat beside the door
  g.add(box(0.5, 0.06, 0.4, red, W / 2 + 0.45, 0.03, D / 2 - 0.4));
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.12, 8), mat('#7a5a48')); pot.position.set(W / 2 + 0.45, 0.12, D / 2 - 0.4); g.add(pot);
  const tree = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), mat('#4f9a4a')); tree.scale.set(1.3, 0.7, 1); tree.position.set(W / 2 + 0.45, 0.38, D / 2 - 0.4); g.add(tree);
  const door = slideDoor(DW, DH - 0.03, wood, mat('#fbf6ea', { roughness: 0.95 }));
  door.position.set(0, 0, D / 2 - 0.12);
  g.add(door);
  return { g, door, lights: [] };
}
function tent(G) {
  const g = new THREE.Group();
  const R = G.w / 2, H = 1.5;
  // candy stripes: a round wall and a cone roof, red and white
  const stripes = (geo, n, a = '#e8453c', b = '#fff6ea') => {
    const nonIdx = geo.toNonIndexed(), pos = nonIdx.attributes.position, col = [];
    const ca = new THREE.Color(a), cb = new THREE.Color(b);
    for (let k = 0; k < pos.count; k += 3) {
      const x = (pos.getX(k) + pos.getX(k + 1) + pos.getX(k + 2)) / 3, z = (pos.getZ(k) + pos.getZ(k + 1) + pos.getZ(k + 2)) / 3;
      const c = Math.floor(((Math.atan2(z, x) / (Math.PI * 2)) + 1) * n) % 2 ? ca : cb;
      for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
    }
    nonIdx.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    nonIdx.computeVertexNormals();
    return nonIdx;
  };
  const vc = mat('#ffffff', { vertexColors: true, side: THREE.DoubleSide });
  // the wall, open where the door is (a gap of about 100 degrees at the front)
  const gap = 0.95;
  const wall = new THREE.Mesh(stripes(new THREE.CylinderGeometry(R, R, H, 24, 1, true, gap / 2, Math.PI * 2 - gap), 12), vc);
  wall.position.y = H / 2;
  g.add(wall);
  const cone = new THREE.Mesh(stripes(new THREE.ConeGeometry(R + 0.25, 1.4, 24, 1, true), 12), vc);
  cone.position.y = H + 0.7;
  g.add(cone);
  // a scalloped valance round the edge, a pole with a star and pennant on top
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(k % 2 ? '#ffd36b' : '#8fd8c6'));
    s.rotation.x = Math.PI; s.position.set(Math.cos(a) * (R + 0.2), H + 0.02, Math.sin(a) * (R + 0.2)); g.add(s);
  }
  g.add(box(0.05, 0.6, 0.05, mat('#fff6ea'), 0, H + 1.65, 0));
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mat('#ffd36b', { emissive: '#ffb84a', emissiveIntensity: 0.6 })); star.position.set(0, H + 2.0, 0); g.add(star);
  const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.45, -0.1, 0), new THREE.Vector3(0, -0.22, 0)]), mat('#ff8fb1', { side: THREE.DoubleSide }));
  flag.geometry.computeVertexNormals(); flag.position.set(0.03, H + 1.92, 0); g.add(flag);
  g.add(box(R * 1.6, 0.02, R * 1.6, mat('#3a2f45'), 0, 0.02, 0));
  // the sign over the door
  const s = sign('GARAGE ★', 1.3, 0.34, { bg: '#fff6ea', fg: '#e2637f', edge: '#8fd8c6' }); s.position.set(0, H + 0.12, R + 0.05); g.add(s);
  // bunting posts either side of the door
  for (const sd of [-1, 1]) { const p = box(0.07, 1.6, 0.07, mat('#fff6ea'), sd * 0.85, 0.8, R + 0.12); g.add(p); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat('#ff8fb1')); ball.position.set(sd * 0.85, 1.65, R + 0.12); g.add(ball); }
  const door = flapDoor(1.5, 1.4, mat('#ffd36b', { side: THREE.DoubleSide }));
  door.position.set(0, 0, R * Math.cos(gap / 2) + 0.02);
  g.add(door);
  return { g, door };
}
const BUILD = { barn, pit, motel, shrine: shrineGarage, tent };

// --- the studio: inside, the car on a turntable ---------------------------------------------------------------------
const THEMES = {
  barn: { bg: '#f7dcb4', floor: '#a8703f', wall: '#d6493c', accent: '#fbf4e8', title: '#b8322a' },
  pit: { bg: '#1c1f3a', floor: '#2d3152', wall: '#262a48', accent: '#ff4fd8', title: '#ff4fd8', neon: true },
  motel: { bg: '#ffe1b0', floor: '#c9b48a', wall: '#f5e3a0', accent: '#42c2b4', title: '#e86a5c' },
  shrine: { bg: '#f4ecdc', floor: '#8a6142', wall: '#f4ecdc', accent: '#c8433a', title: '#c8433a' },
  tent: { bg: '#ffe6ef', floor: '#ffd36b', wall: '#e8453c', accent: '#8fd8c6', title: '#e2637f' },
};
function makeStudio() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight('#fff6ea', '#806a5a', 1.6));
  const key = new THREE.DirectionalLight('#ffe9cc', 2.2); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#cfe0ff', 1.0); rim.position.set(-5, 3, -4); scene.add(rim);
  const floorM = mat('#ffffff'), wallM = mat('#ffffff', { side: THREE.BackSide }), accentM = mat('#ffffff');
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.1, 40), floorM); floor.position.y = -0.05; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 8, 40, 1, true), wallM); wall.position.y = 3.95; scene.add(wall);
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.16, 32), mat('#f6f1ea')); top.position.y = 0.08;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.05, 6, 40), accentM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15;
  table.add(top, ring);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, d = box(0.25, 0.02, 0.06, accentM, Math.cos(a) * 1.5, 0.165, Math.sin(a) * 1.5); d.rotation.y = -a; table.add(d); }
  scene.add(table);
  const seat = new THREE.Group(); seat.position.y = 0.16; table.add(seat);
  // a soft shadow under the car
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.9), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; seat.add(shadow);
  // a pegboard of tools on the back wall, and a toolbox and a tyre stack
  const peg = new THREE.Group();
  peg.add(box(4.2, 1.8, 0.08, mat('#e6d2b0')));
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) peg.add(box(0.05, 0.05, 0.02, mat('#b89a70'), -1.9 + i * 0.475, -0.7 + j * 0.47, 0.05));
  const toolM = mat('#9aa3b5', { metalness: 0.3, roughness: 0.4 });
  for (const [x, r, l] of [[-1.5, 0.3, 0.9], [-0.9, -0.2, 0.7], [0.7, 0.15, 0.8], [1.4, -0.35, 1.0]]) { const t = box(0.09, l, 0.05, toolM, x, 0, 0.08); t.rotation.z = r; peg.add(t); }
  peg.add(box(0.6, 0.18, 0.06, mat('#e8453c'), 0, 0.55, 0.08));
  peg.position.set(0, 2.1, -4.4);
  scene.add(peg);
  const toolbox = new THREE.Group(); toolbox.add(box(0.9, 0.6, 0.5, mat('#e8453c')), box(0.92, 0.05, 0.52, mat('#2b2a33'), 0, 0.1, 0), box(0.92, 0.05, 0.52, mat('#2b2a33'), 0, -0.1, 0)); toolbox.position.set(2.9, 0.3, -2.4); toolbox.rotation.y = -0.5; scene.add(toolbox);
  for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 12), mat('#2b2a33')); t.position.set(-3.0, 0.13 + k * 0.27, -2.2); scene.add(t); }
  // the cute bit: a spanner and a screwdriver whizzing round the car, and sparkles
  const whiz = new THREE.Group();
  const spanner = new THREE.Group(); spanner.add(box(0.08, 0.55, 0.05, toolM)); const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 4, 10, Math.PI * 1.4), toolM); jaw.position.y = 0.33; spanner.add(jaw);
  const driver = new THREE.Group(); driver.add(box(0.12, 0.26, 0.12, mat('#ffd35a'), 0, -0.12, 0), box(0.04, 0.32, 0.04, toolM, 0, 0.17, 0));
  whiz.add(spanner, driver);
  const sparkM = new THREE.MeshBasicMaterial({ color: '#fff3b0' });
  const sparks = Array.from({ length: 14 }, () => { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), sparkM); whiz.add(s); return s; });
  scene.add(whiz);
  return {
    scene, cam, seat, table, whiz,
    theme(t) {
      scene.background = new THREE.Color(t.bg);
      floorM.color.set(t.floor); wallM.color.set(t.bg).lerp(new THREE.Color(t.wall), 0.25); accentM.color.set(t.accent);
      accentM.emissive.set(t.neon ? t.accent : '#000000'); accentM.emissiveIntensity = t.neon ? 0.8 : 1;
    },
    tick(dt, t, k) {
      // k: 0..1 through the whizzing; after it the tools hang about
      whiz.visible = k < 1;
      const a = t * 9;
      spanner.position.set(Math.cos(a) * 1.7, 0.9 + Math.sin(t * 13) * 0.2, Math.sin(a) * 1.7); spanner.rotation.set(t * 11, t * 7, 0);
      driver.position.set(Math.cos(a + Math.PI) * 1.7, 0.9 + Math.cos(t * 11) * 0.2, Math.sin(a + Math.PI) * 1.7); driver.rotation.set(0, t * 9, t * 12);
      sparks.forEach((s, j) => { const b = j * 2.4 + t * 5; s.position.set(Math.cos(b) * (1.1 + (j % 3) * 0.3), 0.3 + ((j * 0.37 + t * 1.6) % 1.6), Math.sin(b) * (1.1 + (j % 3) * 0.3)); s.scale.setScalar(0.6 + 0.6 * Math.abs(Math.sin(t * 8 + j))); });
      whiz.scale.setScalar(k < 0.85 ? 1 : Math.max(0.01, (1 - k) / 0.15));
    },
  };
}

// --- little pictures for the fitting screen's cards ---------------------------------------------------------------
const ICON = {
  'spoiler:none': '<path d="M8 40h48" stroke="#2b2a33" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>',
  'spoiler:gold': '<rect x="8" y="16" width="48" height="10" rx="4" fill="#f0be3c" stroke="#2b2a33" stroke-width="3"/><path d="M20 26v18M44 26v18" stroke="#2b2a33" stroke-width="5"/>',
  'spoiler:wing': '<rect x="5" y="10" width="54" height="10" rx="3" fill="#2f3140" stroke="#2b2a33" stroke-width="3"/><rect x="3" y="6" width="7" height="18" fill="#e8504a"/><rect x="54" y="6" width="7" height="18" fill="#e8504a"/><path d="M20 20v26M44 20v26" stroke="#9aa3b5" stroke-width="5"/>',
  'rims:cream': '<circle cx="32" cy="32" r="24" fill="#2b2a33"/><circle cx="32" cy="32" r="10" fill="#f4ead6"/>',
  'rims:star': '<circle cx="32" cy="32" r="24" fill="#2b2a33"/><path d="M32 16l4.7 10 11 1.2-8.2 7.4 2.3 10.8L32 40l-9.8 5.4 2.3-10.8-8.2-7.4 11-1.2z" fill="#ffcf4a"/>',
  'rims:neon': '<circle cx="32" cy="32" r="24" fill="#2b2a33"/><circle cx="32" cy="32" r="15" fill="none" stroke="#3ff0ff" stroke-width="5"/><circle cx="32" cy="32" r="7" fill="#bffaff"/>',
  'roof:bag': '<rect x="14" y="22" width="36" height="24" rx="5" fill="#3fb5a6" stroke="#2b2a33" stroke-width="3"/><path d="M26 22v-6h12v6" fill="none" stroke="#2b2a33" stroke-width="3"/>',
  'roof:bare': '<path d="M8 44h48" stroke="#2b2a33" stroke-width="6" stroke-linecap="round"/>',
  'roof:surf': '<ellipse cx="32" cy="32" rx="27" ry="9" fill="#ffd35a" stroke="#2b2a33" stroke-width="3"/><path d="M8 32h48" stroke="#ff6f91" stroke-width="4"/>',
  'exhaust:none': '<path d="M8 40h48" stroke="#2b2a33" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>',
  'exhaust:twin': '<rect x="10" y="18" width="36" height="10" rx="5" fill="#e4e8f0" stroke="#2b2a33" stroke-width="3"/><rect x="10" y="36" width="36" height="10" rx="5" fill="#e4e8f0" stroke="#2b2a33" stroke-width="3"/><circle cx="48" cy="23" r="4" fill="#2b2a33"/><circle cx="48" cy="41" r="4" fill="#2b2a33"/>',
};
const svg = (key, locked) => `<svg viewBox="0 0 64 64" aria-hidden="true"${locked ? ' class="sil"' : ''}>${ICON[key]}</svg>`;

// --- the garages ---------------------------------------------------------------------------------------------------------
export function buildGarages() {
  const group = new THREE.Group(), taken = [], doors = [];
  for (const G of GARAGES) {
    const made = BUILD[G.id](G);
    const y = G.y ?? Math.min(...[[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => heightAt(G.x + a * G.w / 2, G.z + b * G.d / 2))) - 0.03;
    made.g.position.set(G.x, y, G.z);
    made.g.rotation.y = G.yaw;
    shadowy(made.g);
    group.add(made.g);
    G.y = y;
    G.door = made.door;
    G.root = made.g;
    made.door.userData.set(0);
    doors.push(made.door);
    // what the car bumps into: the whole building (the door is a cue to pull up, the car rolls in by itself)
    const rx = G.oz, rz = -G.ox;
    for (let a = -G.w / 2 + 0.35; a <= G.w / 2 - 0.34; a += 0.55) for (let b = -G.d / 2 + 0.35; b <= G.d / 2 - 0.34; b += 0.55) taken.push([G.x + rx * a + G.ox * b, G.z + rz * a + G.oz * b, 0.42]);
    if (made.pump) { const p = made.pump; taken.push([G.x + rx * p.x + G.ox * p.z, G.z + rz * p.x + G.oz * p.z, 0.45]); }
    // (the hay, the tyres and the boxes round them)
    if (G.id === 'barn') taken.push([G.x + rx * (G.w / 2 + 0.47) + G.ox * (G.d / 2 - 0.75), G.z + rz * (G.w / 2 + 0.47) + G.oz * (G.d / 2 - 0.75), 0.55]);
    if (G.id === 'pit') for (const s of [-1, 1]) taken.push([G.x + rx * s * (G.w / 2 + 0.35) + G.ox * (G.d / 2 - 0.5), G.z + rz * s * (G.w / 2 + 0.35) + G.oz * (G.d / 2 - 0.5), 0.35]);
    if (G.id === 'motel') taken.push([G.x + rx * (-G.w / 2 - 0.35) + G.ox * (G.d / 2 + 0.4), G.z + rz * (-G.w / 2 - 0.35) + G.oz * (G.d / 2 + 0.4), 0.2]);
  }
  return { group, taken, doors, lights: [], ticks: [] };
}

// the visit: rolling in, the door, the fitting screen, rolling out
export function createGarageVisits({ car, camera, controls, drive, board, renderer, style, showToast, fx, app }) {
  const studio = makeStudio();
  const ui = document.getElementById('fitting');
  const S = { phase: null, g: null, t: 0, from: null, camFrom: null, armed: new Set(GARAGES.map((g) => g.id)), choice: null, before: null, spin: 0, whiz: 0, drag: null };
  const cine = new THREE.Vector3(), look = new THREE.Vector3();

  function pose(x, z, yaw) {
    const gr = board.ground, c = Math.cos(yaw), s = -Math.sin(yaw);
    const yf = gr(x + c * 0.7, z + s * 0.7), yb = gr(x - c * 0.7, z - s * 0.7);
    car.position.set(x, gr(x, z) + 0.04, z);
    car.rotation.set(0, yaw, Math.atan2(yf - yb, 1.4) * 0.5);
  }
  const inside = (g) => ({ x: g.x - g.ox * 0.1, z: g.z - g.oz * 0.1 });
  const yawIn = (g) => Math.atan2(g.oz, -g.ox); // (heading in through the door)

  function start(g) {
    S.g = g; S.phase = 'in'; S.t = 0;
    drive.setOn(true, { world: board, keepCamera: true });
    controls.enabled = false;
    S.from = { x: car.position.x, z: car.position.z, yaw: car.rotation.y };
    S.camFrom = { p: camera.position.clone(), l: controls.target.clone() };
    // a camera off to one side in front of the door, looking in
    const rx = g.oz, rz = -g.ox;
    cine.set(g.x + g.ox * (g.d / 2 + 5.2) + rx * 2.4, g.y + 2.7, g.z + g.oz * (g.d / 2 + 5.2) + rz * 2.4);
    look.set(g.x + g.ox * (g.d / 2), g.y + 0.9, g.z + g.oz * (g.d / 2));
    document.body.classList.add('in-garage');
  }
  // the fitting screen
  function openStudio() {
    S.phase = 'studio'; S.t = 0; S.whiz = 0; S.shown = false;
    studio.theme(THEMES[S.g.id]);
    S.home = { parent: car.parent, p: car.position.clone(), r: car.rotation.clone() };
    studio.seat.add(car);
    car.position.set(0, 0, 0);
    car.rotation.set(0, 0, 0);
    car.wheels.forEach((w) => (w.rotation.y = 0));
    studio.table.rotation.y = -2.2;
    S.before = style.style;
    S.choice = style.style;
    buildUI();
    ui.hidden = true; // (after the whizzing)
  }
  function closeStudio(fit) {
    if (fit) {
      style.keep(S.choice);
      showToast('🔧 Fitted! Looking good.', 2200);
    } else style.apply(S.before);
    ui.hidden = true;
    S.home.parent.add(car);
    car.position.copy(S.home.p);
    car.rotation.copy(S.home.r);
    // facing out now (the turntable turned it round), and the door opens
    const g = S.g, p = inside(g);
    pose(p.x, p.z, Math.atan2(-g.oz, g.ox));
    S.phase = 'open'; S.t = 0;
    camera.position.copy(cine); camera.lookAt(look);
  }
  function finish() {
    S.phase = null;
    document.body.classList.remove('in-garage');
    S.armed.delete(S.g.id); // (till you've driven off a little way)
    controls.target.set(car.position.x, car.position.y + 0.6, car.position.z);
    drive.setOn(true, { world: board, keepCamera: true });
  }

  function cardHTML(slot, opt, cur) {
    const key = slot + ':' + opt.id, ok = style.unlocked(slot, opt.id), on = cur === opt.id;
    return `<button type="button" class="fit-card${on ? ' on' : ''}${ok ? '' : ' locked'}" data-slot="${slot}" data-id="${opt.id}" ${ok ? '' : 'aria-disabled="true"'} title="${ok ? opt.name : 'Still hidden somewhere on the board'}">${svg(key, !ok)}<span>${ok ? opt.name : '???'}</span>${ok ? '' : '<i class="q">?</i>'}</button>`;
  }
  function buildUI() {
    const g = S.g, cur = S.choice;
    const paints = [...BASIC.map((p) => ({ ...p, basic: true })), ...SPECIAL];
    ui.innerHTML = `
      <div class="fit-head"><b style="color:${THEMES[g.id].title}">${g.name}</b><span>Parts found ${style.count}/${style.total}</span></div>
      <div class="fit-sec"><h3>Paint</h3><div class="fit-swatches">${paints.map((p) => {
        const ok = p.basic || style.has('paint:' + p.id), on = cur.paint === p.id;
        return `<button type="button" class="sw${on ? ' on' : ''}${ok ? '' : ' locked'}" data-slot="paint" data-id="${p.id}" style="background:${ok ? p.swatch || p.color : '#3a3a48'}" title="${ok ? p.name : 'A special paint, still hidden'}" ${ok ? '' : 'aria-disabled="true"'}>${ok ? '' : '?'}</button>`;
      }).join('')}</div><div class="fit-paint-name">${[...BASIC, ...SPECIAL].find((p) => p.id === cur.paint).name}</div></div>
      ${SLOTS.map((sl) => `<div class="fit-sec"><h3>${sl.name}</h3><div class="fit-cards">${sl.opts.map((o) => cardHTML(sl.id, o, cur[sl.id])).join('')}</div></div>`).join('')}
      <div class="fit-btns"><button type="button" class="fit-cancel">Cancel</button><button type="button" class="fit-go">Fit it! 🔧</button></div>`;
    ui.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled')) { showToast('🔍 Still hidden: find it in a glowing capsule box', 2200); return; }
      S.choice = { ...S.choice, [b.dataset.slot]: b.dataset.id };
      style.apply(S.choice);
      buildUI();
      ui.hidden = false;
    }));
    ui.querySelector('.fit-go').addEventListener('click', () => closeStudio(true));
    ui.querySelector('.fit-cancel').addEventListener('click', () => closeStudio(false));
  }
  // drag to turn the turntable
  app.addEventListener('pointerdown', (e) => { if (S.phase !== 'studio') return; e.stopPropagation(); S.drag = e.clientX; }, true);
  window.addEventListener('pointermove', (e) => { if (S.drag == null || S.phase !== 'studio') return; S.spin += (e.clientX - S.drag) * 0.01; S.drag = e.clientX; });
  window.addEventListener('pointerup', () => (S.drag = null));
  window.addEventListener('keydown', (e) => {
    if (!S.phase) return;
    const k = e.key.toLowerCase();
    if (S.phase === 'studio' && !ui.hidden && (k === 'escape')) closeStudio(false);
    if (S.phase === 'studio' && !ui.hidden && k === 'enter' && !e.repeat && document.activeElement?.closest?.('#fitting') == null) closeStudio(true);
    if (['enter', 'escape', 'r', 'c', 'v', 'w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { e.stopImmediatePropagation(); if (k !== 'enter' || S.phase !== 'studio') e.preventDefault(); }
  }, true);

  const ease = (k) => k * k * (3 - 2 * k);
  function tick(dt, t) {
    if (!S.phase) {
      // pulling up at a door (and the door re-arms once you've driven away from it)
      if (!drive.on || drive.world !== board || drive.onTrack) return false;
      for (const g of GARAGES) {
        const d = Math.hypot(car.position.x - g.mat.x, car.position.z - g.mat.z);
        if (d > 3.2) S.armed.add(g.id);
        if (d < 1.15 && S.armed.has(g.id) && Math.abs(drive.speed) < 8) { start(g); break; }
      }
      if (!S.phase) return false;
    }
    const g = S.g;
    S.t += dt;
    if (S.phase === 'in') {
      // round to the door, then in through it
      const k = Math.min(1, S.t / 1.6), e = ease(k), m = g.mat, p = inside(g);
      const ax = S.from.x + (m.x - S.from.x) * Math.min(1, e * 1.8), az = S.from.z + (m.z - S.from.z) * Math.min(1, e * 1.8);
      const w = Math.max(0, (e - 0.45) / 0.55);
      let dy = yawIn(g) - S.from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      pose(ax + (p.x - m.x) * w, az + (p.z - m.z) * w, S.from.yaw + dy * Math.min(1, e * 1.6));
      car.wheels.forEach((wh) => (wh.rotation.z -= dt * 7));
      const c = ease(Math.min(1, S.t / 0.9));
      camera.position.lerpVectors(S.camFrom.p, cine, c);
      controls.target.lerpVectors(S.camFrom.l, look, c);
      camera.lookAt(controls.target);
      if (k >= 1) { S.phase = 'close'; S.t = 0; }
    } else if (S.phase === 'close') {
      g.door.userData.set(ease(Math.min(1, S.t / 0.6)));
      camera.position.copy(cine); camera.lookAt(look);
      if (S.t > 0.6 && S.t - dt <= 0.6) fx?.burst?.(g.x + g.ox * (g.d / 2 + 0.3), g.y + 0.3, g.z + g.oz * (g.d / 2 + 0.3), 8);
      if (S.t > 0.95) openStudio();
    } else if (S.phase === 'studio') {
      S.whiz = Math.min(1, S.whiz + dt / 1.3);
      studio.tick(dt, t, S.whiz);
      if (S.whiz >= 1 && ui.hidden && S.choice && !S.shown) { ui.hidden = false; S.shown = true; }
      if (S.drag == null) S.spin += dt * 0.45;
      studio.table.rotation.y = -2.2 + S.spin;
      // the bounce when the tools are done, and a pleased little hop when something's fitted
      car.position.y = Math.max(0, Math.sin(S.whiz * Math.PI * 3)) * 0.06 * (1 - S.whiz);
      const aspect = app.clientWidth / app.clientHeight, narrow = aspect < 1;
      studio.cam.aspect = aspect;
      studio.cam.fov = narrow ? 50 : 30;
      studio.cam.updateProjectionMatrix();
      // (the car sits left of the panel on a wide screen, above it on a narrow one)
      const off = narrow ? 0 : 1.05;
      studio.cam.position.set(off + 0.2, narrow ? 3.4 : 2.0, narrow ? 7.4 : 6.6);
      studio.cam.lookAt(off, narrow ? -0.35 : 0.55, 0);
      return true;
    } else if (S.phase === 'open') {
      S.shown = false;
      g.door.userData.set(1 - ease(Math.min(1, S.t / 0.6)));
      if (S.t > 0.6) { S.phase = 'out'; S.t = 0; fx?.confettiBurst?.(g.x + g.ox * (g.d / 2 + 0.6), g.y + 1.8, g.z + g.oz * (g.d / 2 + 0.6), 70); }
    } else if (S.phase === 'out') {
      const k = Math.min(1, S.t / 1.0), e = ease(k), p = inside(g);
      const to = { x: g.mat.x + g.ox * 0.4, z: g.mat.z + g.oz * 0.4 };
      pose(p.x + (to.x - p.x) * e, p.z + (to.z - p.z) * e, Math.atan2(-g.oz, g.ox));
      car.wheels.forEach((wh) => (wh.rotation.z -= dt * 6 * (1 - e)));
      if (k >= 1) finish();
    }
    return true;
  }
  return {
    tick,
    get busy() { return !!S.phase; },
    get studio() { return S.phase === 'studio'; },
    render() { renderer.setRenderTarget(null); renderer.render(studio.scene, studio.cam); },
    // (the fitting screen's shaders, built ahead of time: main.js's warm-up)
    warm() { const par = car.parent; studio.seat.add(car); renderer.setRenderTarget(null); renderer.compile(studio.scene, studio.cam); if (par) par.add(car); },
    nearest(x, z) { let best = null, bd = Infinity; for (const g of GARAGES) { const d = Math.hypot(x - g.mat.x, z - g.mat.z); if (d < bd) { bd = d; best = g; } } return { g: best, d: bd }; },
    visit: (id) => { const g = GARAGES.find((q) => q.id === id); if (g) start(g); },
    get state() { return S; },
  };
}
