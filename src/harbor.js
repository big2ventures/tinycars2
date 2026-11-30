import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glow } from './glow.js';
import { neon } from './neon.js';
import { track, exitLane, road, heightAt, sea, CREEK, SPRING, creekBed, JUMP, ROAD_W } from './terrain.js';
import { mat, shadowy, makeContext, settle, streetLamp } from './props.js';

// The Neon Harbor: Hilltop Raceway and Lighthouse Cove dressed up as a little harbor city with a
// street circuit running through it. The track, the race and the podium are the same as before;
// round them there's a marina on the bay, a block of pastel city with a skyline, a grand hotel the
// track runs straight through (under a chandelier), a canal with a footbridge where the creek was,
// and a tram that runs from the harbor across the track to the circuit (it only crosses when no
// car is coming, and it's never solid, so it can't trap anyone).

const HW = track.width / 2;
const D2R = Math.PI / 180;

// --- Where things go (the raceway and the cove keep their trees and rocks out of these) ------------
export const CITY = { x0: 37.4, x1: 55, z0: -17.4, z1: -6.6 };
export const TRAM = { z: -2.0, x0: 51.6, x1: 69 };
const HOTEL_NEAR = [56.2, -19.0];
const MARINA = { a0: -100, a1: 25 }; // the promenade round the bay's north-east shore (degrees)

const trackDist = (x, z) => {
  let b = Infinity;
  for (let i = 0; i < track.length; i += 2) b = Math.min(b, (track[i].x - x) ** 2 + (track[i].z - z) ** 2);
  return Math.sqrt(b);
};
const laneDist = (r, x, z) => {
  let b = Infinity;
  for (let i = 0; i < r.length; i += 2) b = Math.min(b, (r[i].x - x) ** 2 + (r[i].z - z) ** 2);
  return Math.sqrt(b);
};
const bayAngle = (x, z) => Math.atan2(z - sea.z, x - sea.x) / D2R;
const bayDist = (x, z) => Math.hypot(x - sea.x, z - sea.z);

export function harborZone(x, z) {
  if (x > CITY.x0 - 0.6 && x < CITY.x1 + 0.6 && z > CITY.z0 - 0.6 && z < CITY.z1 + 0.6) return true;
  if (Math.hypot(x - HOTEL_NEAR[0], z - HOTEL_NEAR[1]) < 6.2) return true;
  const a = bayAngle(x, z), d = bayDist(x, z);
  if (d < sea.r + 3.4 && a > MARINA.a0 - 4 && a < MARINA.a1 + 4) return true;
  if (Math.abs(z - TRAM.z) < 1.8 && x > TRAM.x0 - 2 && x < TRAM.x1 + 2) return true;
  if (z > -0.6 && z < 7 && x > 64.5 && x < 76) return true; // the canal's plaza in the southern infield
  if (z < -31.6 && x > 61) return true; // the highway strip north of the start straight
  return false;
}

// --- Little helpers ---------------------------------------------------------------------------------
const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};
// round colliders covering a rectangle (the car's collisions are all circles)
function solidRect(ctx, x, z, w, d, yaw = 0) {
  const r = Math.min(w, d) / 2, long = Math.max(w, d), alongX = w >= d;
  const n = Math.max(1, Math.ceil((long - 2 * r) / r) + 1);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let k = 0; k < n; k++) {
    const u = n === 1 ? 0 : -long / 2 + r + ((long - 2 * r) * k) / (n - 1);
    const lx = alongX ? u : 0, lz = alongX ? 0 : u;
    // (object yaw turns local +x to (cos, -sin) and local +z to (sin, cos))
    ctx.taken.push([x + lx * c + lz * s, z - lx * s + lz * c, r * 1.12]);
  }
}
// merges static geometry by material into a few meshes (for things that can't go through the
// world's static batching, like the hotel's fading upper floors)
function batcher() {
  const byMat = new Map();
  return {
    add(mesh, matrix = (mesh.updateMatrix(), mesh.matrix)) {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      g.applyMatrix4(matrix);
      if (!byMat.has(mesh.material)) byMat.set(mesh.material, []);
      byMat.get(mesh.material).push(g);
    },
    flush(parent) {
      for (const [m, list] of byMat) {
        const o = new THREE.Mesh(mergeGeometries(list, false), m);
        o.castShadow = o.receiveShadow = true;
        parent.add(o);
      }
    },
  };
}
// one mesh per material for a little model (its parts, relative to the model), so a moving model
// costs a draw call or two instead of one per part
function fuse(model) {
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  const bt = batcher(), parts = [];
  model.traverse((o) => { if (o.isMesh) parts.push(o); });
  for (const o of parts) { bt.add(o, m4.multiplyMatrices(inv, o.matrixWorld).clone()); o.parent.remove(o); }
  for (const c of [...model.children]) if (!c.isLight) model.remove(c);
  bt.flush(model);
  return model;
}
// a sign with lettering, lit like neon (its glow follows the day/dusk switch with the neon)
const signMats = [];
function signBoard(text, w, h, { bg = '#1b1636', fg = '#ff5fe0', edge = '#3ff0ff', font = 'bold 76px sans-serif' } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round((512 * h) / w);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = edge; g.lineWidth = 10; g.strokeRect(9, 9, c.width - 18, c.height - 18);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = fg; g.shadowBlur = 18;
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.5 });
  m.userData.neon = [0.5, 1.7];
  signMats.push(m);
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), [mat('#2a2440'), mat('#2a2440'), mat('#2a2440'), mat('#2a2440'), m, m]);
}

// --- City blocks ------------------------------------------------------------------------------------
const PASTEL = ['#f4c3a3', '#a9d7e6', '#f5e3a0', '#cdb8ea', '#a3dcbc', '#f3aab0', '#f7d1e2'];
const roofMat = mat('#6f6a80'), trimMat = mat('#fdf6ec'), darkMat = mat('#3c3a4a');
const wallMats = PASTEL.map((c) => mat(c));
// the city's windows: the same warm glow as the cottages', a little softer (there's a lot of them)
const cityWin = glow.window.clone();
cityWin.userData.live = true;

// a building: a block with bands of windows round it, a cap, and things on the roof
function building(ctx, { x, z, w, d, h, col, roof = 'ac', yaw = 0 }) {
  const g = new THREE.Group();
  const y0 = settle(x, z, Math.max(w, d) / 2) - 0.05;
  g.add(box(w, h, d, wallMats[col % wallMats.length], 0, h / 2));
  const floors = Math.max(1, Math.floor((h - 0.6) / 0.85));
  for (let f = 0; f < floors; f++) g.add(box(w + 0.04, 0.3, d + 0.04, cityWin, 0, 0.75 + f * 0.85));
  g.add(box(w + 0.14, 0.14, d + 0.14, trimMat, 0, h + 0.07));
  if (roof === 'ac') {
    g.add(box(0.5, 0.3, 0.4, roofMat, w * 0.2, h + 0.29, -d * 0.15), box(0.36, 0.24, 0.36, roofMat, -w * 0.22, h + 0.26, d * 0.2));
  } else if (roof === 'tank') {
    const legs = mat('#8a6a52');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(box(0.06, 0.5, 0.06, legs, a * 0.22, h + 0.39, b * 0.22));
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.55, 8), mat('#b0805c'));
    tank.position.set(0, h + 0.92, 0);
    const lid = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 8), mat('#7b5a44'));
    lid.position.set(0, h + 1.32, 0);
    g.add(tank, lid);
  } else if (roof === 'spire') {
    g.add(box(w * 0.6, 0.6, d * 0.6, wallMats[(col + 2) % wallMats.length], 0, h + 0.44));
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.6, 6), trimMat);
    spire.position.set(0, h + 1.54, 0);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), neon.red);
    tip.position.set(0, h + 2.4, 0);
    g.add(spire, tip);
  } else if (roof === 'garden') {
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26 + k * 0.05, 0), mat(['#6cc56a', '#4fae63', '#8bd06c'][k]));
      b.position.set((k - 1) * w * 0.28, h + 0.32, (k % 2 ? 1 : -1) * d * 0.18);
      g.add(b);
    }
  }
  // a neon stripe up one corner of the taller ones
  if (h > 5) g.add(box(0.08, h - 0.4, 0.08, [neon.pink, neon.cyan, neon.violet][col % 3], w / 2 + 0.03, h / 2, d / 2 + 0.03));
  ctx.place(shadowy(g), { x, z, y: y0, yaw });
  solidRect(ctx, x, z, w + 0.1, d + 0.1, yaw);
  return g;
}

function cityFloor(ctx) {
  // paving that follows the ground over the whole block (streets and squares between buildings)
  const pos = [];
  const S = 0.5;
  const inside = (x, z) => x >= CITY.x0 && x <= CITY.x1 && z >= CITY.z0 && z <= CITY.z1 && trackDist(x, z) > HW + 0.75 && heightAt(x, z) > sea.level + 0.3;
  for (let x = CITY.x0; x < CITY.x1 - 1e-6; x += S) {
    for (let z = CITY.z0; z < CITY.z1 - 1e-6; z += S) {
      if (!inside(x + S / 2, z + S / 2)) continue;
      const q = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]].map(([a, b]) => [a, heightAt(a, b) + 0.035, b]);
      pos.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat('#cfc6ba', { flatShading: false }));
  m.receiveShadow = true;
  ctx.group.add(m);
  // painted street lines down the middle of the streets
  const lines = mat('#f6f0e6');
  for (const [x0, z0, x1, z1] of [[41.5, -16.8, 41.5, -7.2], [47.5, -16.8, 47.5, -7.2], [38.2, -11.9, 54, -11.9]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.9);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.25) / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f;
      if (!inside(x, z)) continue;
      const dash = box(x0 === x1 ? 0.1 : 0.42, 0.02, x0 === x1 ? 0.42 : 0.1, lines, x, heightAt(x, z) + 0.05, z);
      dash.receiveShadow = true;
      ctx.group.add(dash);
    }
  }
}

function city(ctx) {
  cityFloor(ctx);
  const list = [
    // the back row: the skyline (tall and slim, so they don't hide the track)
    { x: 39.1, z: -15.0, w: 2.6, d: 2.8, h: 9.6, col: 1, roof: 'spire' },
    { x: 43.4, z: -15.3, w: 2.2, d: 2.4, h: 7.0, col: 3, roof: 'tank' },
    { x: 45.9, z: -15.0, w: 2.0, d: 2.6, h: 8.4, col: 0, roof: 'ac' },
    { x: 50.2, z: -14.6, w: 2.8, d: 2.6, h: 5.6, col: 4, roof: 'garden' },
    // the front row, by the water: shops and flats
    { x: 39.3, z: -9.2, w: 2.6, d: 2.6, h: 3.6, col: 5, roof: 'garden' },
    { x: 43.2, z: -9.0, w: 1.7, d: 2.4, h: 2.7, col: 2, roof: 'ac' },
    { x: 45.5, z: -9.1, w: 1.8, d: 2.5, h: 3.9, col: 6, roof: 'tank' },
    { x: 50.1, z: -9.4, w: 3.0, d: 2.8, h: 4.4, col: 3, roof: 'ac' },
  ];
  for (const b of list) {
    if (trackDist(b.x, b.z) < HW + 1.2 + Math.hypot(b.w, b.d) / 2) continue; // (never over the run-off)
    building(ctx, b);
  }
  // street lamps on the corners
  for (const [x, z, yaw] of [[41.5 + 0.9, -12.9, 0], [47.5 - 0.9, -10.9, Math.PI], [53.2, -11.0, -Math.PI / 2]]) {
    if (trackDist(x, z) < HW + 1.4) continue;
    const l = streetLamp();
    ctx.lights.push(ctx.place(l, { x, z, y: heightAt(x, z) - 0.03, yaw }, 0.3).userData.light);
  }
}

// --- The Grand Hotel: the track runs straight through its ground floor --------------------------------
function hotel(ctx) {
  let bi = 0, bd = Infinity;
  track.forEach((p, i) => { const d = (p.x - HOTEL_NEAR[0]) ** 2 + (p.z - HOTEL_NEAR[1]) ** 2; if (d < bd) { bd = d; bi = i; } });
  const p = track[bi];
  const yaw = Math.atan2(-p.tz, p.tx);
  const L = 5.2, IN = HW + 0.8, OUT = 4.1, CEIL = 2.75, TOP = 7.4;
  const g = new THREE.Group();
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = yaw;
  ctx.group.add(g);
  // where its walls stand on the ground (the hill rises and falls a little round it)
  const lowest = Math.min(...[[-L / 2, -OUT], [L / 2, -OUT], [-L / 2, OUT], [L / 2, OUT], [0, 0]].map(([a, b]) => {
    const x = p.x + a * p.tx - b * p.tz, z = p.z + a * p.tz + b * p.tx;
    return heightAt(x, z);
  })) - p.y - 0.15;
  const cream = mat('#f6e7cc'), pink = mat('#f4bfd6'), gold = mat('#e7c35f', { roughness: 0.35, metalness: 0.3 }), red = mat('#b9374d');

  // the ground floor: two wings either side of the road, with arched windows and gold pilasters
  for (const s of [1, -1]) {
    const zc = s * (IN + OUT) / 2, wd = OUT - IN, hh = CEIL - lowest;
    const wing = box(L, hh, wd, cream, 0, lowest + hh / 2, zc);
    g.add(wing);
    for (let k = 0; k < 4; k++) {
      const x = -L / 2 + 0.65 + k * ((L - 1.3) / 3);
      g.add(box(0.7, 1.1, 0.04, glow.window, x, 1.1, s * (IN - 0.02))); // windows onto the road
      g.add(box(0.7, 1.1, 0.04, glow.window, x, 1.1, s * (OUT + 0.02))); // and out
      g.add(box(0.12, CEIL - 0.1, 0.08, gold, x + 0.55, CEIL / 2, s * (IN - 0.03)));
    }
    // a red carpet strip along the foot of the inside walls
    g.add(box(L, 0.04, 0.28, red, 0, 0.07, s * (IN - 0.16)));
  }
  // the chandelier, hanging over the middle of the road
  {
    const ch = new THREE.Group();
    ch.add(box(0.05, 0.4, 0.05, gold, 0, CEIL - 0.2, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 5, 12), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = CEIL - 0.45;
    const ring2 = ring.clone();
    ring2.scale.setScalar(0.55);
    ring2.position.y = CEIL - 0.3;
    ch.add(ring, ring2);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2, r = k % 2 ? 0.46 : 0.25;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), glow.lamp);
      c.position.set(Math.cos(a) * r, CEIL - (k % 2 ? 0.58 : 0.42), Math.sin(a) * r);
      c.scale.y = 1.6;
      ch.add(c);
    }
    const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glow.lamp);
    drop.position.y = CEIL - 0.72;
    drop.scale.y = 1.7;
    ch.add(drop);
    g.add(ch);
    const light = new THREE.PointLight('#ffd08a', 0, 7, 1.5);
    light.position.set(0, CEIL - 0.7, 0);
    g.add(light);
    ctx.lights.push(light);
  }
  // the floors above, which fade away while you drive through so you can still see the car
  const fadeMats = [];
  const fm = (color, extra) => { const m = mat(color, { transparent: true, ...extra }); m.userData.live = true; fadeMats.push(m); return m; };
  const fCream = fm('#f6e7cc'), fPink = fm('#f4bfd6'), fGold = fm('#e7c35f', { roughness: 0.35, metalness: 0.3 }), fWin = glow.window.clone();
  fWin.transparent = true; fWin.userData.live = true; fadeMats.push(fWin);
  const up = new THREE.Group();
  g.add(up);
  const bt = batcher();
  const W = OUT * 2;
  const add = (o) => { up.add(o); bt.add(o); up.remove(o); };
  add(box(L + 0.2, 0.22, W + 0.2, fCream, 0, CEIL + 0.11, 0)); // the tunnel's ceiling
  add(box(L - 0.2, 0.02, IN * 2 - 0.1, fGold, 0, CEIL - 0.01, 0)); // gold underneath
  add(box(L - 0.3, TOP - CEIL - 0.22, W - 0.4, fPink, 0, (TOP + CEIL + 0.22) / 2, 0));
  for (let f = 0; f < 4; f++) {
    const y = CEIL + 0.85 + f * 1.05;
    add(box(L - 0.26, 0.42, W - 0.36, fWin, 0, y, 0));
    add(box(L - 0.1, 0.07, W - 0.2, fCream, 0, y - 0.42, 0)); // a ledge under each floor
  }
  add(box(L + 0.1, 0.24, W + 0.1, fCream, 0, TOP + 0.12, 0)); // the cornice
  add(box(0.5, 0.9, 0.5, fGold, 0, TOP + 0.69, W / 2 - 1.2)); // a little gold cupola, back
  bt.flush(up);
  // the portals: a pink neon arch round both ends of the tunnel, and the HOTEL sign on the roof
  for (const s of [1, -1]) {
    const x = s * (L / 2 + 0.06);
    g.add(box(0.08, CEIL - 0.1, 0.08, neon.pink, x, CEIL / 2, IN - 0.06), box(0.08, CEIL - 0.1, 0.08, neon.pink, x, CEIL / 2, -IN + 0.06));
    g.add(box(0.08, 0.08, IN * 2 - 0.1, neon.pink, x, CEIL - 0.08, 0));
  }
  const sign = signBoard('GRAND HOTEL', 4.6, 0.9, { fg: '#ffd84a', edge: '#ff5fe0', font: 'bold 82px serif' });
  sign.position.set(0, TOP + 0.75, -OUT + 0.9);
  sign.material.forEach((m) => { m.transparent = true; m.userData.live = true; if (!fadeMats.includes(m)) fadeMats.push(m); });
  up.add(sign);
  shadowy(g);

  // solid walls (the car slides along them like any wall), the road between them clear
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const world = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
  for (let lx = -L / 2 + 0.3; lx <= L / 2 - 0.29; lx += 0.5) {
    for (const sd of [1, -1]) {
      ctx.taken.push([...world(lx, sd * (IN + 0.42)), 0.5]);
      ctx.taken.push([...world(lx, sd * (OUT - 0.55)), 0.62]);
    }
  }
  // on the roof, facing the cars coming up the road: a neon outline of a car, in your car's colour
  const carNeon = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.2, flatShading: true, transparent: true });
  carNeon.userData.live = true;
  fadeMats.push(carNeon);
  {
    const outline = [[-1.7, 0.32], [-1.72, 0.78], [-0.75, 0.9], [-0.35, 1.42], [0.75, 1.42], [1.15, 0.9], [1.78, 0.8], [1.8, 0.32]];
    const sg = new THREE.Group();
    const tubeTo = (a, b) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = box(0.08, 0.08, len + 0.06, carNeon, 0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2);
      t.rotation.x = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      sg.add(t);
    };
    for (let k = 0; k < outline.length - 1; k++) tubeTo(outline[k], outline[k + 1]);
    // the bottom edge, with gaps for the wheels, and the wheels
    tubeTo([-1.7, 0.32], [-1.45, 0.32]); tubeTo([-0.45, 0.32], [0.55, 0.32]); tubeTo([1.55, 0.32], [1.8, 0.32]);
    for (const wz of [-0.95, 1.05]) {
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push([wz + Math.cos((k / 8) * Math.PI * 2) * 0.42, 0.32 + Math.sin((k / 8) * Math.PI * 2) * 0.42]);
      for (let k = 0; k < 8; k++) tubeTo(pts[k], pts[k + 1]);
    }
    tubeTo([-0.25, 0.9], [0.1, 1.3]); // a window line
    tubeTo([0.1, 0.9], [0.1, 1.42]);
    sg.position.set(-L / 2 + 0.55, TOP + 0.3, 0.6);
    sg.scale.setScalar(0.95);
    up.add(sg);
    // its little stand
    up.add(box(0.1, 0.5, 0.1, fGold, -L / 2 + 0.55, TOP + 0.3, -0.9), box(0.1, 0.5, 0.1, fGold, -L / 2 + 0.55, TOP + 0.3, 2.1));
  }
  const hotelCtl = { g, yaw, p, L, OUT, fadeMats, fade: 1, fWin, carNeon };
  return hotelCtl;
}

// --- The marina: a boardwalk round the bay, pontoons and boats ----------------------------------------
const boatMats = { hull: mat('#fbfaf6', { roughness: 0.5 }), stripe: mat('#2f7fd6'), wood: mat('#b98a5e'), deck: mat('#d9b48a'), dark: mat('#3a3f55'), sail: mat('#fffaf0', { side: THREE.DoubleSide }) };
function yacht(scale = 1, stripe = boatMats.stripe) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 2.2, 6, 1), boatMats.hull);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.75);
  hull.position.y = 0.2;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 6), boatMats.hull);
  bow.rotation.z = -Math.PI / 2;
  bow.scale.set(1, 1, 0.75);
  bow.position.set(1.45, 0.2, 0);
  g.add(hull, bow, box(2.3, 0.06, 0.66, stripe, 0.1, 0.33, 0));
  g.add(box(1.9, 0.05, 0.56, boatMats.deck, 0, 0.43, 0));
  g.add(box(0.9, 0.34, 0.5, boatMats.hull, -0.2, 0.62, 0), box(0.92, 0.16, 0.52, boatMats.dark, -0.2, 0.68, 0));
  g.add(box(0.55, 0.22, 0.44, boatMats.hull, -0.35, 0.9, 0));
  g.scale.setScalar(scale);
  return shadowy(g);
}
function sailboat(color) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 1.6, 6), boatMats.hull);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.8);
  hull.position.y = 0.15;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 6), boatMats.hull);
  bow.rotation.z = -Math.PI / 2;
  bow.scale.set(1, 1, 0.8);
  bow.position.set(1.05, 0.15, 0);
  g.add(hull, bow, box(1.5, 0.04, 0.46, boatMats.deck, 0, 0.33, 0));
  g.add(box(0.05, 2.0, 0.05, boatMats.wood, 0.1, 1.3, 0));
  const sail = new THREE.Mesh(new THREE.BufferGeometry(), mat(color, { side: THREE.DoubleSide }));
  sail.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0.06, 0.45, 0, 0.06, 2.2, 0, -0.75, 0.45, 0], 3));
  sail.geometry.computeVertexNormals();
  g.add(sail);
  return shadowy(g);
}

function marina(ctx) {
  const deckMat = mat('#c99b6b'), edgeMat = mat('#8f6a4c'), posts = mat('#6d5040');
  const Y = (x, z) => Math.max(heightAt(x, z), sea.level + 0.3) + 0.06;
  // the boardwalk: planks in a ring round the north-east shore, level over the water
  const pos = [], R0 = sea.r - 0.55, R1 = sea.r + 1.5;
  const da = 3;
  for (let a = MARINA.a0; a < MARINA.a1; a += da) {
    const at = (deg, r) => { const x = sea.x + Math.cos(deg * D2R) * r, z = sea.z + Math.sin(deg * D2R) * r; return [x, Y(x, z), z]; };
    const segs = 3;
    for (let k = 0; k < segs; k++) {
      const r0 = R0 + ((R1 - R0) * k) / segs, r1 = R0 + ((R1 - R0) * (k + 1)) / segs;
      const q = [at(a, r0), at(a + da, r0), at(a + da, r1), at(a, r1)];
      if (q.some(([x, , z]) => trackDist(x, z) < HW + 0.8 || z > 11.9)) continue;
      pos.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]);
    }
    // the edge facing the water, and a post now and then
    const e0 = at(a, R0), e1 = at(a + da, R0);
    if (e0[2] < 11.9) {
      const mid = [(e0[0] + e1[0]) / 2, e0[1] - 0.25, (e0[2] + e1[2]) / 2];
      const len = Math.hypot(e1[0] - e0[0], e1[2] - e0[2]);
      const edge = box(len + 0.05, 0.5, 0.1, edgeMat, mid[0], mid[1], mid[2]);
      edge.rotation.y = -Math.atan2(e1[2] - e0[2], e1[0] - e0[0]);
      ctx.group.add(edge);
      if ((a - MARINA.a0) % 9 === 0) ctx.group.add(box(0.14, 0.9, 0.14, posts, e0[0], e0[1] - 0.25, e0[2]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const walk = new THREE.Mesh(g, mat('#c99b6b', { side: THREE.DoubleSide }));
  walk.receiveShadow = true;
  ctx.group.add(walk);

  // pontoons out into the bay, with boats moored alongside (they bob on the water)
  const fleet = [];
  [[-62, 'yacht', '#2f7fd6'], [-34, 'sail', '#ff7aa8'], [-8, 'yacht', '#e0475c'], [14, 'sail', '#3fc6e6']].forEach(([deg, kind, col], k) => {
    const a = deg * D2R, ux = Math.cos(a), uz = Math.sin(a);
    const len = 4.2, r1 = R0 + 0.1, r0 = r1 - len;
    const cx = sea.x + ux * (r0 + r1) / 2, cz = sea.z + uz * (r0 + r1) / 2;
    const deck = box(len, 0.1, 0.7, deckMat, cx, sea.level + 0.36, cz);
    deck.rotation.y = -a;
    deck.receiveShadow = deck.castShadow = true;
    ctx.group.add(deck);
    for (let f = 0.15; f < 1; f += 0.35) for (const sd of [1, -1]) {
      const r = r0 + len * f, x = sea.x + ux * r - uz * 0.33 * sd, z = sea.z + uz * r + ux * 0.33 * sd;
      ctx.group.add(box(0.1, 0.6, 0.1, posts, x, sea.level + 0.18, z));
    }
    const side = k % 2 ? 1 : -1, r = r0 + len * 0.45;
    const bx = sea.x + ux * r - uz * 0.95 * side, bz = sea.z + uz * r + ux * 0.95 * side;
    const b = fuse(kind === 'yacht' ? yacht(0.85, mat(col)) : sailboat(col));
    b.position.set(bx, sea.level - 0.05, bz);
    b.rotation.y = -a + Math.PI;
    b.name = 'marina-boat-' + k;
    b.traverse((o) => { if (o.isMesh) o.name = 'marina-boat-part'; });
    ctx.group.add(b);
    fleet.push({ b, y: b.position.y, ph: k * 1.3, yaw: b.rotation.y });
  });
  ctx.ticks.push((t) => fleet.forEach((f) => {
    f.b.position.y = f.y + Math.sin(t * 1.3 + f.ph) * 0.035;
    f.b.rotation.z = Math.sin(t * 1.05 + f.ph) * 0.035;
  }));

  // lamps along the boardwalk with a ring of neon under each lantern
  for (const deg of [-88, -52, -18, 12]) {
    const r = sea.r + 1.05, x = sea.x + Math.cos(deg * D2R) * r, z = sea.z + Math.sin(deg * D2R) * r;
    if (trackDist(x, z) < HW + 1.2 || z > 11.4) continue;
    const l = streetLamp();
    l.add(box(0.26, 0.04, 0.26, neon.cyan, 0, 1.76, 0.45));
    ctx.lights.push(ctx.place(l, { x, z, y: Y(x, z) - 0.04, yaw: Math.atan2(sea.x - x, sea.z - z) }, 0.3).userData.light);
  }
}

// --- The canal: stone banks along the creek and a footbridge over it -------------------------------------
function canal(ctx) {
  const stone = mat('#cfc3b0'), cap = mat('#e9e0cf');
  const pts = [];
  for (let k = 0; k < CREEK.length - 1; k++) {
    const [ax, az] = CREEK[k], [bx, bz] = CREEK[k + 1];
    for (let f = 0; f < 1; f += 0.25) pts.push([ax + (bx - ax) * f, az + (bz - az) * f]);
  }
  pts.push([CREEK[CREEK.length - 1][0], 11.9]);
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (Math.hypot(mx - SPRING.x, mz - SPRING.z) < SPRING.r + 0.8) continue;
    if (trackDist(mx, mz) < HW + 1.0) continue;
    const len = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / len, tz = (bz - az) / len;
    for (const s of [1, -1]) {
      const x = mx - tz * 0.9 * s, z = mz + tx * 0.9 * s, gy = heightAt(x, z);
      const wall = box(0.26, gy - creekBed + 0.12, len + 0.04, stone, x, (gy + creekBed) / 2 + 0.06, z);
      wall.rotation.y = Math.atan2(tx, tz);
      const top = box(0.34, 0.08, len + 0.06, cap, x, gy + 0.14, z);
      top.rotation.y = wall.rotation.y;
      ctx.group.add(wall, top);
    }
  }
  // a little arched footbridge over the canal in the infield
  {
    const z = 4.3;
    let x = CREEK[1][0];
    for (let k = 0; k < CREEK.length - 1; k++) {
      const [ax, az] = CREEK[k], [bx, bz] = CREEK[k + 1];
      if (z >= az && z <= bz) x = ax + ((bx - ax) * (z - az)) / (bz - az);
    }
    const b = new THREE.Group();
    const wood = mat('#c48a5a'), rail = mat('#fdf6ec');
    const gy = heightAt(x - 1.3, z);
    const arch = (u) => 0.32 * (1 - u * u);
    for (let k = -4; k <= 4; k++) {
      const u = k / 4, y = arch(u);
      const plank = box(0.32, 0.07, 0.8, wood, u * 1.25, y + 0.06, 0);
      plank.rotation.z = Math.atan(-0.512 * u);
      b.add(plank);
      if (k % 2 === 0) for (const s of [1, -1]) b.add(box(0.06, 0.5, 0.06, rail, u * 1.25, y + 0.3, s * 0.38));
      if (k < 4) for (const s of [1, -1]) {
        // the handrail, a pink neon tube
        const u2 = (k + 1) / 4, y2 = arch(u2), len = Math.hypot(0.3125, y2 - y);
        const h = box(len + 0.02, 0.05, 0.05, neon.pink, (u + u2) * 0.625, (y + y2) / 2 + 0.56, s * 0.38);
        h.rotation.z = Math.atan2(y2 - y, 0.3125);
        b.add(h);
      }
    }
    ctx.place(shadowy(b), { x, z, y: gy - 0.02, yaw: 0 });
  }
}

// --- Tram line (its rails, platforms and crossing; the tram itself moves) ---------------------------------
function tramLine(ctx) {
  const steel = mat('#8e93a3', { roughness: 0.4, metalness: 0.4 }), tie = mat('#7a5c48');
  const crossing = [], xs = [], ys = [];
  for (let x = TRAM.x0; x < TRAM.x1; x += 0.5) {
    const onTrack = trackDist(x + 0.25, TRAM.z) < HW + 0.45;
    let y;
    if (onTrack) {
      // (inlaid flush in the asphalt: the track's own height there)
      let best = Infinity; y = 0;
      for (const p of track) { const d = (p.x - x - 0.25) ** 2 + (p.z - TRAM.z) ** 2; if (d < best) { best = d; y = p.y; } }
      y += 0.063;
      crossing.push(x + 0.25);
    } else {
      y = heightAt(x + 0.25, TRAM.z) + 0.05;
      ctx.group.add(box(0.16, 0.05, 1.3, tie, x + 0.25, y - 0.02, TRAM.z));
    }
    xs.push(x + 0.25); ys.push(onTrack ? y - 0.05 : y + 0.06);
    for (const s of [1, -1]) {
      const r = box(0.52, onTrack ? 0.015 : 0.06, 0.07, steel, x + 0.25, y + (onTrack ? 0 : 0.03), TRAM.z + s * 0.42);
      r.receiveShadow = true;
      ctx.group.add(r);
    }
  }
  // platforms at both ends, with a little shelter
  const plat = mat('#d9d2c6'), roofM = mat('#3fbfae');
  for (const [x, nm] of [[TRAM.x0 + 1.6, 'HARBOR'], [TRAM.x1 - 1.6, 'CIRCUIT']]) {
    const z = TRAM.z - 1.05, y = heightAt(x, z);
    const g = new THREE.Group();
    g.add(box(2.8, 0.26, 0.7, plat, 0, 0.13, 0));
    for (const s of [1, -1]) g.add(box(0.07, 1.2, 0.07, trimMat, s * 0.9, 0.86, -0.2));
    g.add(box(2.2, 0.08, 0.7, roofM, 0, 1.5, -0.08));
    g.add(box(1.4, 0.06, 0.24, neon.cyan, 0, 1.45, 0.24));
    const sgn = signBoard(nm, 1.1, 0.3, { fg: '#3ff0ff', edge: '#3ff0ff', font: 'bold 120px sans-serif' });
    sgn.position.set(0, 1.25, -0.3);
    sgn.rotation.y = Math.PI;
    g.add(sgn);
    ctx.place(shadowy(g), { x, z, y: y - 0.04 }, 0);
    solidRect(ctx, x, z - 0.05, 2.8, 0.6);
  }
  // crossing signs and lights either side of the track
  const lamps = [];
  if (crossing.length) {
    const x0 = Math.min(...crossing) - 0.9, x1 = Math.max(...crossing) + 0.9;
    for (const x of [x0, x1]) {
      for (const s of [1, -1]) {
        const z = TRAM.z + s * 1.05;
        if (trackDist(x, z) < HW + 0.6) continue;
        const g = new THREE.Group();
        g.add(box(0.07, 1.4, 0.07, trimMat, 0, 0.7, 0));
        const xa = box(0.06, 0.08, 0.62, mat('#f6f0e6'), 0, 1.3, 0), xb = xa.clone();
        xa.rotation.x = 0.7; xb.rotation.x = -0.7;
        g.add(xa, xb);
        for (const k of [-1, 1]) {
          const m = new THREE.MeshStandardMaterial({ color: '#3a2a2e', emissive: '#ff2a2a', emissiveIntensity: 0, flatShading: true });
          m.userData.live = true;
          const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), m);
          l.rotation.z = Math.PI / 2;
          l.position.set(x < 60 ? -0.06 : 0.06, 0.98, k * 0.12);
          g.add(l);
          lamps.push({ m, k });
        }
        ctx.place(shadowy(g), { x, z, y: heightAt(x, z) - 0.03 }, 0.25);
      }
    }
  }
  return { crossing, lamps, xs, ys };
}


// --- Race atmosphere: the pit wall, the crowd, the big screen and light trails ----------------------------
const nearestTrack = (x, z) => {
  let b = Infinity, bi = 0;
  track.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; bi = i; } });
  return bi;
};
function pitWall(ctx) {
  const concrete = mat('#e9e4da'), stripe = mat('#e8453c');
  for (let x = 55.8; x < 61.2; x += 0.6) {
    const i = nearestTrack(x + 0.3, -29), p = track[i];
    const off = HW + 0.75, cx = p.x + p.nx * off, cz = p.z + p.nz * off;
    // (the infield side: away from the grandstands)
    const sgn = p.nz * 1 > 0 ? 1 : -1;
    const wx = p.x + p.nx * off * sgn, wz = p.z + p.nz * off * sgn;
    const yaw = Math.atan2(-p.tz, p.tx);
    const w = box(0.62, 0.42, 0.16, concrete, wx, heightAt(wx, wz) + 0.18, wz);
    w.rotation.y = yaw;
    const t = box(0.62, 0.05, 0.18, neon.cyan, wx, heightAt(wx, wz) + 0.42, wz);
    t.rotation.y = yaw;
    const r = box(0.62, 0.08, 0.17, stripe, wx, heightAt(wx, wz) + 0.1, wz);
    r.rotation.y = yaw;
    ctx.group.add(shadowy(w), t, r);
    ctx.taken.push([p.x + p.nx * (off + 0.15) * sgn, p.z + p.nz * (off + 0.15) * sgn, 0.3]);
    void cx; void cz;
  }
  // a PIT sign over the middle of the wall
  const i = nearestTrack(58.4, -29), p = track[i], sgn = p.nz > 0 ? 1 : -1;
  const x = p.x + p.nx * (HW + 0.75) * sgn, z = p.z + p.nz * (HW + 0.75) * sgn;
  const g = new THREE.Group();
  g.add(box(0.07, 1.3, 0.07, trimMat, -0.7, 0.65, 0), box(0.07, 1.3, 0.07, trimMat, 0.7, 0.65, 0));
  const sign = signBoard('PIT LANE', 1.7, 0.42, { fg: '#3ff0ff', edge: '#ff5fe0', font: 'bold 110px sans-serif' });
  sign.position.y = 1.4;
  g.add(sign);
  ctx.place(shadowy(g), { x, z, y: heightAt(x, z) - 0.03, yaw: Math.atan2(-p.tz, p.tx) + Math.PI });
}

// fans in the grandstands: one instanced mesh, bobbing up when the cars come by
function crowd(ctx) {
  const spots = [];
  [45, 51.8].forEach((sx) => {
    const i = nearestTrack(sx, -28.4), z0 = track[i].z - (HW + 3.3), y0 = settle(sx, z0, 1.4);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) {
      if ((k * 7 + r * 3 + Math.floor(sx)) % 5 === 0) continue; // a few empty seats
      spots.push([sx - 1.8 + k * 0.51, y0 + 0.62 + r * 0.4, z0 - r * 0.7 - 0.1, (k + r * 3) % 6]);
    }
  });
  const geo = mergeGeometries([
    new THREE.BoxGeometry(0.24, 0.26, 0.16).toNonIndexed().translate(0, 0.13, 0),
    new THREE.IcosahedronGeometry(0.11, 0).translate(0, 0.36, 0),
  ], false);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 }), spots.length);
  const shirts = ['#ff5f7e', '#3fc6e6', '#ffd84a', '#8dff6a', '#b48cff', '#ff9f43'].map((c) => new THREE.Color(c));
  const m4 = new THREE.Matrix4();
  spots.forEach(([x, y, z, c], k) => { m4.makeTranslation(x, y, z); mesh.setMatrixAt(k, m4); mesh.setColorAt(k, shirts[c]); });
  mesh.name = 'crowd';
  mesh.userData.live = true;
  ctx.group.add(mesh);
  return { mesh, spots, cheer: 0 };
}
function tickCrowd(cr, dt, t, cars) {
  // they jump up when a car is close to the stands
  let near = 0;
  for (const c of cars) if (c && Math.abs(c.z + 29) < 4 && c.x > 41 && c.x < 56) near = 1;
  cr.cheer += (near - cr.cheer) * Math.min(1, dt * 3);
  if (cr.cheer < 0.01 && cr.still) return;
  cr.still = cr.cheer < 0.01;
  const m4 = new THREE.Matrix4();
  cr.spots.forEach(([x, y, z], k) => {
    const hop = Math.max(0, Math.sin(t * 9 + k * 1.7)) * 0.12 * cr.cheer;
    m4.makeTranslation(x, y + hop, z);
    cr.mesh.setMatrixAt(k, m4);
  });
  cr.mesh.instanceMatrix.needsUpdate = true;
}

// the big screen in the infield: a live map of the circuit with every car on it
function bigScreen(ctx) {
  const x = 64.6, z = -21.8, y = settle(x, z, 1.2);
  const yaw = Math.atan2(48 - x, -33 - z); // facing the start straight and the stands
  const c = document.createElement('canvas');
  c.width = 256; c.height = 144;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({ map: tex });
  face.userData.live = true;
  const g = new THREE.Group();
  const frame = mat('#2a2440');
  g.add(box(0.16, 2.6, 0.16, frame, -1.5, 1.3, -0.1), box(0.16, 2.6, 0.16, frame, 1.5, 1.3, -0.1));
  g.add(box(4.3, 2.5, 0.2, frame, 0, 3.4, -0.12));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.25), face);
  screen.position.set(0, 3.4, 0.0);
  screen.name = 'big-screen';
  g.add(screen);
  g.add(box(4.36, 0.06, 0.06, neon.pink, 0, 4.67, 0), box(4.36, 0.06, 0.06, neon.pink, 0, 2.13, 0));
  g.add(box(0.06, 2.6, 0.06, neon.cyan, -2.17, 3.4, 0), box(0.06, 2.6, 0.06, neon.cyan, 2.17, 3.4, 0));
  ctx.place(shadowy(g), { x, z, y, yaw }, 0);
  solidRect(ctx, x, z, 3.4, 0.5, yaw);
  // the circuit's outline, worked out once
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of track) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const sc = Math.min(150 / (x1 - x0), 96 / (z1 - z0));
  const map = (px, pz) => [100 + (px - (x0 + x1) / 2) * sc + 28, 82 + (pz - (z0 + z1) / 2) * sc];
  return { g: c.getContext('2d'), tex, map, t: 0 };
}
function drawScreen(sc, dt, cars, race) {
  sc.t -= dt;
  if (sc.t > 0) return;
  sc.t = 0.25;
  const g = sc.g;
  g.fillStyle = '#120f2a'; g.fillRect(0, 0, 256, 144);
  g.fillStyle = '#ff5fe0'; g.font = 'bold 15px sans-serif'; g.textAlign = 'left';
  g.fillText('NEON HARBOR GP', 8, 18);
  g.fillStyle = (Date.now() / 500) % 2 < 1 ? '#ff3b3b' : '#601818';
  g.beginPath(); g.arc(214, 13, 5, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 12px sans-serif'; g.fillText('LIVE', 222, 18);
  g.strokeStyle = '#3ff0ff'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath();
  track.forEach((p, i) => { if (i % 6) return; const [a, b] = sc.map(p.x, p.z); i ? g.lineTo(a, b) : g.moveTo(a, b); });
  g.closePath(); g.stroke();
  for (const c of cars) {
    if (!c) continue;
    const [a, b] = sc.map(c.x, c.z);
    g.fillStyle = c.col; g.beginPath(); g.arc(a, b, c.me ? 6 : 4.5, 0, 7); g.fill();
    if (c.me) { g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke(); }
  }
  const st = race?.state;
  g.fillStyle = '#ffd84a'; g.font = 'bold 12px sans-serif';
  g.fillText(st === 'racing' ? 'RACE ON' : st === 'podium' ? 'FINISH!' : st === 'count' ? 'GET READY' : 'FREE DRIVE', 8, 136);
  sc.tex.needsUpdate = true;
}

// light trails behind the cars at dusk: a ribbon of where the tail lights have been
function lightTrail(ctx, color) {
  const N = 28, pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx = [];
  for (let k = 0; k < N - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  geo.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false;
  mesh.name = 'light-trail';
  mesh.visible = false;
  ctx.group.add(mesh);
  const c = new THREE.Color(color);
  return { mesh, pos, col, c, pts: [], N, acc: 0 };
}
const trailV = new THREE.Vector3();
function tickTrail(tr, dt, obj, dusk) {
  if (dusk < 0.3 || !obj) { tr.mesh.visible = false; tr.pts.length = 0; return; }
  // the point between the tail lights (the back of the car, low down)
  trailV.set(-1.12, 0.36, 0).applyMatrix4(obj.matrixWorld);
  tr.acc += dt;
  const last = tr.pts[0];
  if (!last || tr.acc > 0.03) {
    tr.acc = 0;
    if (!last || (last.x - trailV.x) ** 2 + (last.z - trailV.z) ** 2 > 0.0025) tr.pts.unshift(trailV.clone());
    else tr.pts.unshift(last.clone());
    if (tr.pts.length > tr.N) tr.pts.length = tr.N;
  }
  if (tr.pts.length < 2) { tr.mesh.visible = false; return; }
  tr.mesh.visible = true;
  const n = tr.pts.length, a = (dusk - 0.3) / 0.7;
  for (let k = 0; k < tr.N; k++) {
    const q = tr.pts[Math.min(k, n - 1)], f = k < n ? (1 - k / (n - 1)) : 0, h = 0.07 * (0.4 + 0.6 * f);
    tr.pos.set([q.x, q.y - h, q.z, q.x, q.y + h, q.z], k * 6);
    const s = f * f * a;
    tr.col.set([tr.c.r * s, tr.c.g * s, tr.c.b * s, tr.c.r * s, tr.c.g * s, tr.c.b * s], k * 6);
  }
  tr.mesh.geometry.attributes.position.needsUpdate = true;
  tr.mesh.geometry.attributes.color.needsUpdate = true;
}


// --- Moments: the yacht under the jump and its paparazzi, the tram, fireworks over the bay ------------------
function jumpYacht(ctx) {
  // the creek's middle under the jump's gap
  let x = CREEK[0][0];
  for (let k = 0; k < CREEK.length - 1; k++) {
    const [ax, az] = CREEK[k], [bx, bz] = CREEK[k + 1];
    if (JUMP.z >= az && JUMP.z <= bz) x = ax + ((bx - ax) * (JUMP.z - az)) / (bz - az);
  }
  const y = fuse(yacht(0.68, mat('#ff4fd8')));
  y.position.set(x, creekBed + 0.25, JUMP.z);
  y.rotation.y = Math.PI / 2;
  y.name = 'jump-yacht';
  y.traverse((o) => { if (o.isMesh) o.name = 'jump-yacht-part'; });
  ctx.group.add(y);
  ctx.ticks.push((t) => { y.position.y = creekBed + 0.25 + Math.sin(t * 1.6) * 0.025; y.rotation.x = Math.sin(t * 1.2) * 0.03; });
  // the photographers on the bank, waiting for someone to fly over it
  const coat = [mat('#2f2f3d'), mat('#5a3d6b'), mat('#2d4a5e'), mat('#6b3d3d')], skin = mat('#f2c9a5'), cam = mat('#1d1d24');
  const crew = [];
  [[66.2, 5.0], [67.5, 4.6], [72.7, 4.7], [73.9, 5.1]].forEach(([px, pz], k) => {
    const g = new THREE.Group();
    g.add(box(0.2, 0.36, 0.14, mat('#3a3a48'), 0, 0.18, 0));
    g.add(box(0.28, 0.4, 0.2, coat[k], 0, 0.56, 0));
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), skin);
    head.position.y = 0.88;
    g.add(head, box(0.18, 0.14, 0.12, cam, 0, 0.84, 0.18), box(0.08, 0.08, 0.1, cam, 0, 0.84, 0.28));
    fuse(g);
    const fm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), fm);
    flash.position.set(0, 0.95, 0.24);
    flash.name = 'paparazzi-flash';
    flash.visible = false;
    g.add(flash);
    g.name = 'paparazzi-' + k;
    g.traverse((o) => { if (o.isMesh && !o.name) o.name = 'paparazzi-part'; });
    const gy = heightAt(px, pz);
    ctx.place(shadowy(g), { x: px, z: pz, y: gy - 0.02, yaw: Math.atan2(x - px, JUMP.z - pz) }, 0.3);
    flash.castShadow = false;
    crew.push({ g, flash, fm, x: px, z: pz, t: 9, next: [] });
  });
  return { yacht: y, crew, x };
}
function tickPaparazzi(pz, dt, cars) {
  let fly = false, target = null;
  for (const c of cars) {
    if (!c) continue;
    const over = c.x > JUMP.lip - 0.6 && c.x < JUMP.land + 0.6 && Math.abs(c.z - JUMP.z) < 2.6;
    if (over) fly = true;
    if (!target && Math.hypot(c.x - pz.x, c.z - JUMP.z) < 9) target = c;
  }
  pz.crew.forEach((m, k) => {
    // turn to follow the car coming at them
    if (target) {
      const want = Math.atan2(target.x - m.x, target.z - m.z);
      let d = want - m.g.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      m.g.rotation.y += d * Math.min(1, dt * 6);
    }
    if (fly && m.t > 0.9) { m.t = 0; m.next = [0.05 + k * 0.11, 0.42 + ((k * 0.17) % 0.3)]; }
    m.t += dt;
    let on = 0;
    for (const at of m.next) if (m.t > at && m.t < at + 0.09) on = 1 - (m.t - at) / 0.09;
    m.fm.opacity = on;
    m.flash.visible = on > 0.01;
    m.flash.scale.setScalar(0.6 + on);
  });
}

function tram(ctx, line) {
  const g = new THREE.Group();
  const cream = mat('#fbf3e2'), teal = mat('#2fb8a8'), dark = mat('#3a3f55');
  g.add(box(2.6, 0.62, 0.98, cream, 0, 0.5, 0));
  g.add(box(2.62, 0.14, 1.0, teal, 0, 0.3, 0));
  g.add(box(2.5, 0.32, 1.0, glow.window, 0, 0.98, 0));
  for (let k = 0; k < 5; k++) g.add(box(0.06, 0.34, 1.03, teal, -1.0 + k * 0.5, 0.98, 0)); // window frames
  g.add(box(2.66, 0.16, 1.02, teal, 0, 1.22, 0));
  for (const s of [1, -1]) g.add(box(0.1, 0.5, 0.86, dark, s * 1.32, 0.75, 0));
  g.add(box(0.7, 0.05, 0.05, dark, 0, 1.55, 0), box(0.05, 0.3, 0.05, dark, -0.2, 1.42, 0), box(0.05, 0.3, 0.05, dark, 0.2, 1.42, 0));
  g.add(box(2.4, 0.05, 0.06, neon.cyan, 0, 1.31, 0.5), box(2.4, 0.05, 0.06, neon.cyan, 0, 1.31, -0.5));
  for (const s of [1, -1]) g.add(box(0.06, 0.12, 0.2, glow.head, s * 1.33, 0.45, 0.3), box(0.06, 0.12, 0.2, glow.head, s * 1.33, 0.45, -0.3));
  fuse(g);
  g.name = 'tram';
  g.traverse((o) => { if (o.isMesh) o.name = 'tram-part'; });
  shadowy(g);
  ctx.group.add(g);
  const xs = line.xs, ys = line.ys;
  const railY = (x) => {
    const f = Math.min(xs.length - 1.001, Math.max(0, (x - xs[0]) / (xs[1] - xs[0])));
    const i = Math.floor(f);
    return ys[i] + (ys[i + 1] - ys[i]) * (f - i);
  };
  const stops = [TRAM.x0 + 1.6, TRAM.x1 - 1.6];
  const cx0 = Math.min(...line.crossing), cx1 = Math.max(...line.crossing);
  const st = { x: stops[0], v: 0, dir: 1, wait: 3, holding: false, g, railY, stops, cx0, cx1, cmid: (cx0 + cx1) / 2, lamps: line.lamps, blink: 0 };
  return st;
}
function tickTram(st, dt, cars) {
  const goal = st.stops[st.dir > 0 ? 1 : 0];
  if (st.wait > 0) {
    st.wait -= dt;
    if (st.wait <= 0 && Math.abs(st.x - goal) < 0.05) { st.dir = -st.dir; }
  } else {
    const ahead = st.x + st.dir * (1.5 + st.v * 0.5);
    const entering = ahead > st.cx0 - 1.4 && ahead < st.cx1 + 1.4 && !(st.x > st.cx0 - 1.4 && st.x < st.cx1 + 1.4);
    let clear = true;
    if (entering) for (const c of cars) if (c && Math.hypot(c.x - st.cmid, c.z - TRAM.z) < 13) clear = false;
    st.holding = entering && !clear;
    const dist = Math.abs(goal - st.x);
    const vmax = st.holding ? 0 : Math.min(3.2, Math.sqrt(2 * 1.6 * dist) + 0.05);
    st.v += Math.max(-3 * dt, Math.min(1.6 * dt, vmax - st.v));
    st.x += st.dir * st.v * dt;
    if ((goal - st.x) * st.dir <= 0) { st.x = goal; st.v = 0; st.wait = 5; }
  }
  st.g.position.set(st.x, st.railY(st.x) + 0.06, TRAM.z);
  // the crossing's lights flash while the tram is on it or waiting to cross
  const near = st.x > st.cx0 - 3.2 && st.x < st.cx1 + 3.2;
  st.blink += dt;
  for (const l of st.lamps) l.m.emissiveIntensity = near ? (((st.blink * 2.4) | 0) % 2 === (l.k > 0 ? 1 : 0) ? 2.4 : 0) : 0;
}


// --- Living details: cafés, a hot dog stand, a cat, and a secret ---------------------------------------
const bwY = (x, z) => Math.max(heightAt(x, z), sea.level + 0.3) + 0.06; // (the boardwalk's height)
function umbrellaTable(colors) {
  const g = new THREE.Group();
  const white = mat('#fdf6ec');
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 8), white);
  top.position.y = 0.42;
  g.add(top, box(0.05, 0.42, 0.05, white, 0, 0.21, 0));
  for (const a of [0.3, 0.3 + Math.PI]) g.add(box(0.2, 0.24, 0.2, mat(colors[1]), Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45));
  g.add(box(0.04, 1.3, 0.04, white, 0, 0.9, 0));
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.3, 8), mat(colors[0]));
  shade.position.y = 1.55;
  g.add(shade);
  return shadowy(g);
}
function cafes(ctx) {
  // the shop on the corner by the water is a café, with a striped awning and tables out front
  const awn = new THREE.Group();
  for (let k = 0; k < 6; k++) {
    const st = box(0.3, 0.05, 0.7, mat(k % 2 ? '#fdf6ec' : '#ff6f91'), -0.75 + k * 0.3, 1.25, 0.35);
    st.rotation.x = 0.35;
    awn.add(st);
  }
  const sign = signBoard('CAFÉ', 1.2, 0.36, { fg: '#ff6f91', edge: '#ffd84a', font: 'bold 120px serif' });
  sign.position.set(0, 1.62, 0.02);
  awn.add(sign);
  ctx.place(shadowy(awn), { x: 43.2, z: -9.0 + 1.22, y: settle(43.2, -7.8, 0.6) });
  const sets = [[-80, ['#ff6f91', '#ffd84a']], [-73, ['#3fc6e6', '#ff9f43']], [-66, ['#8dff6a', '#b48cff']], [-87, ['#ffd84a', '#ff6f91']]];
  for (const [deg, cols] of sets) {
    const r = sea.r + 0.95, x = sea.x + Math.cos(deg * D2R) * r, z = sea.z + Math.sin(deg * D2R) * r;
    ctx.place(umbrellaTable(cols), { x, z, y: bwY(x, z) - 0.02, yaw: deg }, 0.5);
  }
}
function hotDogStand(ctx) {
  const x = 54.6, z = -4.7;
  if (trackDist(x, z) < HW + 1.6) return;
  const g = new THREE.Group();
  const red = mat('#e8453c'), white = mat('#fdf6ec'), bun = mat('#f0b35c'), dog = mat('#c0503a');
  g.add(box(1.3, 0.7, 0.7, red, 0, 0.5, 0), box(1.36, 0.08, 0.76, white, 0, 0.88, 0));
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 8), mat('#3a3f55'));
    w.rotation.x = Math.PI / 2;
    w.position.set(s * 0.4, 0.17, 0.38);
    g.add(w);
  }
  g.add(box(0.04, 1.0, 0.04, white, 0.55, 1.35, -0.28), box(0.04, 1.0, 0.04, white, -0.55, 1.35, -0.28));
  g.add(box(1.5, 0.06, 0.9, mat('#ffd84a'), 0, 1.86, -0.05));
  // the giant hot dog on top
  const b1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.9, 2, 6), bun);
  b1.rotation.z = Math.PI / 2;
  b1.position.set(0, 2.06, -0.05);
  b1.scale.set(1, 1, 1.25);
  const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.1, 2, 6), dog);
  d.rotation.z = Math.PI / 2;
  d.position.set(0, 2.2, -0.05);
  const mustard = box(0.9, 0.03, 0.05, mat('#ffe14d'), 0, 2.32, -0.05);
  g.add(b1, d, mustard);
  // the cook
  g.add(box(0.26, 0.5, 0.2, white, 0, 0.75, -0.6));
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), mat('#f2c9a5'));
  head.position.set(0, 1.12, -0.6);
  g.add(head, box(0.2, 0.18, 0.2, white, 0, 1.3, -0.6));
  ctx.place(shadowy(g), { x, z, y: heightAt(x, z) - 0.03, yaw: Math.atan2(TRAM.x0 + 1.6 - x, TRAM.z - 1.05 - z) }, 0.8);
}
function cat(ctx) {
  // a little cat on a bollard at the end of the boardwalk, watching the cars (and its tail swishing)
  const deg = -47, r = sea.r - 0.25, x = sea.x + Math.cos(deg * D2R) * r, z = sea.z + Math.sin(deg * D2R) * r;
  const y = bwY(x, z);
  ctx.group.add(shadowy(box(0.3, 0.32, 0.3, mat('#6d5040'), x, y + 0.16, z)));
  const g = new THREE.Group();
  const fur = mat('#f0a35c'), dark = mat('#2a2430');
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), fur);
  body.scale.set(0.9, 1.1, 1.2);
  body.position.y = 0.13;
  const head = new THREE.Group();
  const hd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.095, 0), fur);
  head.add(hd);
  for (const s of [1, -1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), fur);
    ear.position.set(s * 0.05, 0.08, 0);
    head.add(ear, box(0.02, 0.02, 0.01, dark, s * 0.035, 0.015, 0.09));
  }
  head.position.set(0, 0.29, 0.04);
  head.name = 'cat-head';
  hd.name = 'cat-head-part';
  head.children.forEach((o) => (o.name = 'cat-head-part'));
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.22).translate(0, 0, -0.11), fur);
  tail.position.set(0, 0.06, -0.12);
  tail.name = 'cat-tail';
  g.add(body, head, tail);
  ctx.place(shadowy(g), { x, z, y: y + 0.32, yaw: deg * D2R + Math.PI / 2 });
  return { g, head, tail, x, z };
}
function tickCat(c, t, car) {
  c.tail.rotation.y = Math.sin(t * 2.2) * 0.6;
  c.tail.rotation.x = 0.5 + Math.sin(t * 1.3) * 0.2;
  if (car && Math.hypot(car.x - c.x, car.z - c.z) < 10) {
    const want = Math.atan2(car.x - c.x, car.z - c.z) - c.g.rotation.y;
    c.head.rotation.y += (Math.atan2(Math.sin(want), Math.cos(want)) * 0.8 - c.head.rotation.y) * 0.1;
  } else c.head.rotation.y = Math.sin(t * 0.4) * 0.5;
}
// the secret: a Tiny Cars billboard hidden behind the city's back row, with a trophy to find
function secretBillboard(ctx) {
  const x = 38.4, z = -17.9, y = settle(x, z, 1.2);
  const g = new THREE.Group();
  const post = mat('#4a4458');
  g.add(box(0.14, 2.2, 0.14, post, -1.2, 1.1, 0), box(0.14, 2.2, 0.14, post, 1.2, 1.1, 0));
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const k = c.getContext('2d');
  const grd = k.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#ff7ac8'); grd.addColorStop(1, '#ffb35c');
  k.fillStyle = grd; k.fillRect(0, 0, 512, 256);
  k.fillStyle = '#ffffff'; k.font = 'bold 96px sans-serif'; k.textAlign = 'center';
  k.fillText('TINY CARS', 256, 112);
  k.font = 'bold 34px sans-serif'; k.fillText('you found the secret!', 256, 170);
  // a little car doodle
  k.fillStyle = '#2a2440'; k.fillRect(196, 196, 120, 26); k.fillRect(222, 178, 64, 22);
  k.beginPath(); k.arc(222, 224, 12, 0, 7); k.arc(292, 224, 12, 0, 7); k.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 });
  face.userData.neon = [0.35, 1.3];
  signMats.push(face);
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.5, 0.1), [post, post, post, post, face, post]);
  board.position.y = 2.6;
  g.add(board, box(3.1, 0.06, 0.06, neon.yellow, 0, 3.38, 0.05));
  // its trophy on a little plinth
  const gold = mat('#ffcc3a', { roughness: 0.3, metalness: 0.4 });
  const plinth = box(0.5, 0.4, 0.5, mat('#fdf6ec'), 0, 0.2, 1.1);
  const cup = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.1, 0.3, 8), gold);
  bowl.position.y = 0.25;
  const stem = box(0.06, 0.16, 0.06, gold, 0, 0.05, 0);
  for (const s of [1, -1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 4, 8), gold);
    handle.position.set(s * 0.24, 0.28, 0);
    cup.add(handle);
  }
  cup.add(bowl, stem);
  cup.position.set(0, 0.45, 1.1);
  cup.name = 'secret-trophy';
  cup.traverse((o) => { if (o.isMesh) o.name = 'secret-trophy-part'; });
  g.add(plinth, cup);
  // facing away from the harbor (you have to drive round the back of the city to see it)
  ctx.place(shadowy(g), { x, z, y, yaw: Math.PI }, 1.4);
  return { cup, x: x, z: z - 1.1, found: false, spin: 0 };
}

// --- Blending: a welcome sign from the meadow, and the highway out to the desert ------------------------
function welcome(ctx) {
  const x = 13.6, z = -3.2;
  const g = new THREE.Group();
  const post = mat('#fdf6ec');
  g.add(box(0.12, 1.6, 0.12, post, -1.1, 0.8, 0), box(0.12, 1.6, 0.12, post, 1.1, 0.8, 0));
  const s1 = signBoard('NEON HARBOR', 2.6, 0.6, { fg: '#ff5fe0', edge: '#3ff0ff', font: 'bold 84px sans-serif' });
  s1.position.y = 1.75;
  const s2 = signBoard('welcome!', 1.4, 0.32, { bg: '#fdf6ec', fg: '#ff6f91', edge: '#ffd84a', font: 'bold 120px serif' });
  s2.position.y = 1.22;
  g.add(s1, s2);
  // flower boxes at its feet
  for (const s of [1, -1]) {
    g.add(box(0.7, 0.24, 0.32, mat('#c48a5a'), s * 0.75, 0.12, 0.3));
    for (let k = 0; k < 3; k++) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), mat(['#ff6f91', '#ffd84a', '#b48cff'][k]));
      f.position.set(s * 0.75 + (k - 1) * 0.22, 0.3, 0.3);
      g.add(f);
    }
  }
  ctx.place(shadowy(g), { x, z, y: heightAt(x, z) - 0.04, yaw: Math.atan2(-1, 0.35) }, 0.9);
}
function roadside(ctx) {
  // the diner
  {
    const x = 63.3, z = -34.3, y = settle(x, z, 1.4);
    if (trackDist(x, z) > HW + 2.2 && laneDist(exitLane, x, z) > exitLane.width / 2 + 1.5) {
      const g = new THREE.Group();
      const chrome = mat('#dfe6ee', { roughness: 0.3, metalness: 0.5 }), teal = mat('#42c2b4'), red = mat('#e8453c');
      g.add(box(2.6, 1.0, 1.5, chrome, 0, 0.5, 0));
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 2.64, 10), teal);
      roof.rotation.z = Math.PI / 2;
      roof.scale.set(0.4, 1, 1);
      roof.position.y = 1.0;
      g.add(roof, box(2.64, 0.12, 1.54, red, 0, 0.3, 0), box(2.3, 0.36, 1.54, glow.window, 0, 0.7, 0));
      g.add(box(0.5, 0.8, 0.06, mat('#3a3f55'), 0.6, 0.4, 0.76));
      g.add(box(0.07, 2.4, 0.07, chrome, -1.6, 1.2, 0.6));
      const sign = signBoard('DINER', 1.3, 0.5, { fg: '#ff3b5c', edge: '#3ff0ff', font: 'bold 150px sans-serif' });
      sign.position.set(-1.6, 2.5, 0.6);
      g.add(sign, box(2.66, 0.05, 0.05, neon.pink, 0, 1.02, 0.78));
      ctx.place(shadowy(g), { x, z, y, yaw: 0 });
      solidRect(ctx, x, z, 2.6, 1.5);
    }
  }
  // the motel: a row of rooms, a sign with an arrow and VACANCY
  {
    const x = 67.4, z = -35.0, y = settle(x, z, 1.6);
    if (trackDist(x, z) > HW + 2.0) {
      const g = new THREE.Group();
      const wall = mat('#f5e3a0'), roofM = mat('#e86a5c'), doorM = [mat('#42c2b4'), mat('#ff6f91'), mat('#b48cff'), mat('#ffd84a')];
      g.add(box(3.4, 0.95, 1.0, wall, 0, 0.47, 0), box(3.6, 0.1, 1.3, roofM, 0, 1.0, 0.12));
      for (let k = 0; k < 4; k++) {
        g.add(box(0.36, 0.62, 0.05, doorM[k], -1.2 + k * 0.8, 0.31, 0.51), box(0.3, 0.22, 0.05, glow.window, -0.85 + k * 0.8, 0.6, 0.51));
      }
      for (let k = 0; k < 5; k++) g.add(box(0.06, 0.9, 0.06, mat('#fdf6ec'), -1.7 + k * 0.85, 0.45, 0.72));
      g.add(box(0.07, 2.2, 0.07, mat('#fdf6ec'), 1.95, 1.1, 0.4));
      const sign = signBoard('MOTEL', 1.2, 0.5, { fg: '#3ff0ff', edge: '#ff5fe0', font: 'bold 140px sans-serif' });
      sign.position.set(1.95, 2.3, 0.4);
      const vac = signBoard('VACANCY', 0.9, 0.22, { fg: '#8dff6a', edge: '#8dff6a', font: 'bold 110px sans-serif' });
      vac.position.set(1.95, 1.9, 0.4);
      g.add(sign, vac);
      ctx.place(shadowy(g), { x, z, y, yaw: 0 });
      solidRect(ctx, x, z, 3.4, 1.0);
    }
  }
  // a big green road sign over the highway: the desert's that way
  {
    const p = exitLane[Math.floor(exitLane.length * 0.72)];
    const g = new THREE.Group();
    const post = mat('#9aa0ad');
    const span = exitLane.width / 2 + 0.6;
    g.add(box(0.1, 2.6, 0.1, post, 0, 1.3, span), box(0.1, 2.6, 0.1, post, 0, 1.3, -span), box(0.1, 0.1, span * 2, post, 0, 2.55, 0));
    const sign = signBoard('DESERT ↑', 1.9, 0.6, { bg: '#1f7a4a', fg: '#ffffff', edge: '#ffffff', font: 'bold 120px sans-serif' });
    sign.rotation.y = Math.PI / 2;
    sign.position.set(0, 2.25, 0);
    g.add(sign);
    const yaw = Math.atan2(-p.tz, p.tx);
    ctx.place(shadowy(g), { x: p.x, z: p.z, y: heightAt(p.x, p.z) - 0.03, yaw });
    const c = Math.cos(yaw), s2 = Math.sin(yaw);
    for (const sd of [1, -1]) ctx.taken.push([p.x + sd * span * s2, p.z + sd * span * c, 0.25]);
  }
}

export function buildHarbor() {
  const ctx = makeContext(91);
  city(ctx);
  ctx.hotel = hotel(ctx);
  marina(ctx);
  canal(ctx);
  ctx.tram = tramLine(ctx);
  pitWall(ctx);
  ctx.crowd = crowd(ctx);
  ctx.screen = bigScreen(ctx);
  ctx.trails = [lightTrail(ctx, '#ff3b5c'), lightTrail(ctx, '#3f9bff'), lightTrail(ctx, '#c07bff')];
  ctx.jump = jumpYacht(ctx);
  ctx.tramCar = tram(ctx, ctx.tram);
  cafes(ctx);
  hotDogStand(ctx);
  ctx.cat = cat(ctx);
  ctx.secret = secretBillboard(ctx);
  welcome(ctx);
  roadside(ctx);
  let fireT = 3;
  let dusk = 0, world = null;
  // what the harbor needs from the rest of the world (set once it's all built)
  ctx.attach = (w) => { world = w; };
  ctx.setTime = (t) => {
    dusk = t;
    ctx.hotel.carNeon.emissiveIntensity = 0.9 + 1.4 * t;
    ctx.hotel.fWin.emissiveIntensity = glow.window.emissiveIntensity * 0.5;
    cityWin.emissiveIntensity = glow.window.emissiveIntensity * 0.45;
    for (const m of signMats) { const [a, b] = m.userData.neon; m.emissiveIntensity = a + (b - a) * t; }
  };
  // the hotel's upper floors fade while a car is under them (or about to be)
  const v = new THREE.Vector3();
  ctx.life = {
    tick(dt, carPos, t) {
      if (world) {
        const racers = world.racers.map((r) => r.mesh);
        const cars = [{ x: carPos.x, z: carPos.z, col: '#' + world.car.userData.paint.getHexString(), me: true }, ...racers.map((m, k) => ({ x: m.position.x, z: m.position.z, col: k ? '#b48cff' : '#3f9bff' }))];
        tickCrowd(ctx.crowd, dt, t, cars);
        drawScreen(ctx.screen, dt, cars, world.race);
        tickTrail(ctx.trails[0], dt, world.drive.on ? world.car : null, dusk);
        racers.forEach((m, k) => tickTrail(ctx.trails[k + 1], dt, m, dusk));
        tickPaparazzi(ctx.jump, dt, cars);
        tickTram(ctx.tramCar, dt, cars);
        tickCat(ctx.cat, t, world.drive.on ? cars[0] : null);
        const sec = ctx.secret;
        if (world.drive.on && !sec.found && Math.hypot(carPos.x - sec.x, carPos.z - sec.z) < 2.8) {
          sec.found = true;
          world.showToast('🏆 Secret found: the Tiny Cars billboard!', 3200);
          world.fx.confettiBurst(sec.x, carPos.y + 2.2, sec.z, 140);
        }
        if (sec.found && sec.spin < 6.28 * 3) { sec.spin += dt * 6; sec.cup.rotation.y = sec.spin; sec.cup.position.y = 0.45 + Math.sin(Math.min(sec.spin, 6.28 * 3) / 6) * 0.25; }
        // the neon car on the hotel's roof is the colour of your car
        ctx.hotel.carNeon.color.copy(world.car.userData.paint);
        ctx.hotel.carNeon.emissive.copy(world.car.userData.paint);
        // fireworks over the bay at dusk, every few seconds
        if (dusk > 0.6) {
          fireT -= dt;
          if (fireT < 0) {
            fireT = 4 + Math.random() * 5;
            const a = (-60 + Math.random() * 70) * D2R, r = 4 + Math.random() * 5;
            world.fx.firework(sea.x + Math.cos(a) * r, sea.level, sea.z + Math.sin(a) * r, 0);
            if (Math.random() < 0.4) world.fx.firework(sea.x + Math.cos(a) * r + 2, sea.level, sea.z + Math.sin(a) * r - 1.5, 0.4);
          }
        }
      }
      const h = ctx.hotel;
      v.set(carPos.x - h.p.x, 0, carPos.z - h.p.z);
      const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
      const lx = v.x * c - v.z * s, lz = v.x * s + v.z * c;
      const near = Math.abs(lx) < h.L / 2 + 2.6 && Math.abs(lz) < h.OUT + 0.4 && carPos.y < h.p.y + 2;
      const goal = near ? 0.16 : 1;
      if (Math.abs(goal - h.fade) < 0.002) return;
      h.fade += Math.sign(goal - h.fade) * Math.min(Math.abs(goal - h.fade), dt * 2.8);
      for (const m of h.fadeMats) { m.opacity = h.fade; m.depthWrite = h.fade > 0.97; }
    },
  };
  return ctx;
}
