import * as THREE from 'three';
import { P } from './palette.js';
import { roads, skyRoads, heightAt, nearestRoadAll, JOIN, CAVE_IN } from './terrain.js';
import { mat, shadowy, makeContext } from './props.js';
import { breakable } from './breakables.js';

// Fingerposts at the main junctions: one post with an arrow board for each way you can go, each
// pointing down the road that leads there. They share one shape, dressed to suit where they stand:
// plain wood in the meadow, snow-capped by the peaks, dark planks and a skull by the pirate cave,
// bamboo in the jungle, basalt with glowing letters on Lava Island, sun-bleached planks in the
// desert, neon at the harbor and candy stripes and a balloon for the Sky Fair. They stand off the
// road and topple over if you hit one (and spring back up later), so none of them can trap the car.

const STYLES = {
  wood: { board: '#b8814f', edge: '#8a5a36', text: '#fff4df', post: P.trunk },
  snow: { board: '#a8744a', edge: '#7a4f33', text: '#fff8ee', post: P.trunk, snow: true },
  pirate: { board: '#4e3326', edge: '#2e1e17', text: '#f2c14e', post: '#3a2a22', skull: true },
  jungle: { board: '#c08a4e', edge: '#7d5530', text: '#fff6e0', post: '#a7b04a', bamboo: true },
  lava: { board: '#463d4b', edge: '#2f2934', text: '#ff9a3c', post: '#5a4e5f', glow: '#ff6a2a' },
  desert: { board: '#e3b981', edge: '#b9875a', text: '#6b3b22', post: '#9c7350' },
  neon: { board: '#262038', edge: '#ff4fa3', text: '#5ff2ff', post: '#3a3450', glow: '#ff4fa3', lit: true },
  sky: { board: '#c9b8f2', edge: '#f7a8cf', text: '#ffffff', post: '#ffffff', candy: true },
};

const FONT = 'bold 34px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
const faceCache = new Map();
function faceMat(text, st) {
  const key = text + '|' + st.board + st.text;
  if (faceCache.has(key)) return faceCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 320; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = st.board; c.fillRect(0, 0, 320, 64);
  c.fillStyle = st.text; c.textAlign = 'center'; c.textBaseline = 'middle';
  let size = 34;
  c.font = FONT;
  while (c.measureText(text).width > 270 && size > 18) { size -= 2; c.font = FONT.replace('34px', size + 'px'); }
  c.fillText(text, 150, 34);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = st.lit ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: st.glow ? new THREE.Color('#ffffff') : 0x000000, emissiveMap: st.glow ? tex : null, emissiveIntensity: st.glow ? 0.35 : 0 });
  faceCache.set(key, m);
  return m;
}

// an arrow board, pointing along its local +x: a plank with a pointed end
const ARROW = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.72, -0.16); s.lineTo(0.55, -0.16); s.lineTo(0.8, 0); s.lineTo(0.55, 0.16); s.lineTo(-0.72, 0.16); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false });
  g.translate(0.8, 0, -0.035); // (its blunt end just off the post, so the post never hides a letter)
  return g;
})();
const FACE = new THREE.PlaneGeometry(1.22, 0.27);

function post(st, boards, rand) {
  const g = new THREE.Group();
  const postM = mat(st.post), boardM = mat(st.board), edgeM = st.lit || st.glow ? new THREE.MeshStandardMaterial({ color: st.edge, emissive: st.edge, emissiveIntensity: st.lit ? 1.6 : 0.9 }) : mat(st.edge);
  const H = 1.95;
  if (st.bamboo) {
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, H / 4 - 0.03, 6), mat(k % 2 ? '#9fa645' : '#b3ba55'));
      seg.position.y = (k + 0.5) * (H / 4);
      g.add(seg);
    }
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), mat('#4fae4a'));
    leaf.position.set(0.05, H + 0.15, 0); leaf.rotation.z = -0.5;
    g.add(leaf);
  } else if (st.candy) {
    for (let k = 0; k < 6; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, H / 6, 8), mat(k % 2 ? '#ff8fbd' : '#ffffff'));
      seg.position.y = (k + 0.5) * (H / 6);
      g.add(seg);
    }
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat('#ffd35a', { roughness: 0.4 }));
    balloon.position.set(0.12, H + 0.55, 0);
    balloon.scale.y = 1.15;
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 3), mat('#ffffff'));
    string.position.set(0.07, H + 0.22, 0); string.rotation.z = -0.2;
    g.add(balloon, string);
  } else {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.13, H, 0.13), postM);
    p.position.y = H / 2;
    g.add(p);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 4), st.snow ? mat('#ffffff') : postM);
    cap.position.y = H + 0.08; cap.rotation.y = Math.PI / 4;
    g.add(cap);
  }
  if (st.skull) {
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), mat('#f3ecd8'));
    skull.position.set(0, H + 0.24, 0); skull.scale.set(1, 0.9, 0.9);
    const eyeM = mat('#2a1d18');
    for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.02), eyeM); eye.position.set(s * 0.045, H + 0.26, 0.115); g.add(eye); }
    g.add(skull);
  }
  if (st.lit || st.glow) {
    // (a glowing strip up the post)
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, H * 0.8, 0.03), edgeM);
    strip.position.set(0, H * 0.45, 0.075);
    g.add(strip);
  }
  boards.forEach(({ text, yaw }, k) => {
    const b = new THREE.Group();
    const plank = new THREE.Mesh(ARROW, boardM);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.035, 0.075), edgeM);
    trim.position.set(0.71, -0.165, 0);
    const front = new THREE.Mesh(FACE, faceMat(text, st));
    front.position.set(0.715, 0, 0.037);
    const backF = new THREE.Mesh(FACE, faceMat(text, st));
    backF.position.set(0.715, 0, -0.037);
    backF.rotation.y = Math.PI;
    b.add(plank, trim, front, backF);
    if (st.snow) {
      const snow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.11), mat('#ffffff'));
      snow.position.set(0.7, 0.18, 0);
      b.add(snow);
    }
    b.position.y = H - 0.18 - k * 0.4;
    b.rotation.y = yaw;
    b.rotation.z = (rand() - 0.5) * 0.06;
    g.add(b);
  });
  return shadowy(g);
}

const R = (n) => roads.find((r) => r.name === n) || skyRoads.find((r) => r.name === n);
const nearIdx = (r, x, z) => { let b = 0, bd = Infinity; r.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
// a point ds metres along road `n` from the sample nearest (x, z) (backwards if ds < 0)
function along(n, x, z, ds) {
  const r = R(n), i = nearIdx(r, x, z), j = Math.max(0, Math.min(r.length - 1, i + Math.round(ds / 0.104)));
  return r[j];
}

// where they stand: beside road `at` near (x, z) (on the side further from any other road), and the
// boards: [label, road it points along, from near (x, z), how far along]
const SIGNS = [
  { at: ['link', -19.6, 3.2], style: 'wood', boards: [['LANTERN RIDGE', 'drift', -19.5, 3, 8], ['NEON HARBOR', 'link', -19.6, 3.2, 9]] },
  { at: ['drift', -10.4, -25.2], style: 'snow', boards: [['SNOWY PEAKS', 'summit', -10.6, -25, 9], ['PIRATE CAVE', 'drift', -10.4, -25.2, 9]] },
  { at: ['cave', -8.6, -41.8], style: 'pirate', boards: [['PIRATE CAVE', 'cave', CAVE_IN.x, CAVE_IN.z, 3], ['LANTERN RIDGE', 'cave', -8.6, -41.8, -9]] },
  { at: ['summit', JOIN.x, JOIN.z, 3], style: 'jungle', boards: [['LAVA ISLAND', 'summit', JOIN.x, JOIN.z, 9], ['SNOWY PEAKS', 'summit', JOIN.x, JOIN.z, -6], ['PIRATE CAVE', 'cave', JOIN.x, JOIN.z, -6]] },
  { at: ['summit', 10.6, -45.3, 9], style: 'lava', boards: [['VOLCANO TOP', 'summit', 10.6, -45.3, 16], ['JUNGLE', 'summit', 10.6, -45.3, 2]] },
  { at: ['canyon', 40.2, -66.8], style: 'desert', boards: [['VOLCANO', 'desertUp', 37.9, -65.75, 7], ['NEON HARBOR', 'canyon', 40.2, -66.8, -10]] },
  { at: ['canyon', 65.6, -69.4], style: 'desert', boards: [['BIG JUMP', 'canyon', 65.6, -69.4, -8], ['BYPASS', 'bypass', 66.4, -69.5, 8]] },
  { at: ['dunes', 61.42, -42.96, 3.2], style: 'desert', boards: [['OASIS', 'dunes', 61.42, -42.96, 10], ['CANYON RALLY', 'canyon', 61.42, -42.96, 8]] },
  { at: ['dunes', 41.335, -59.412, -5], style: 'desert', boards: [['OASIS', 'dunes', 41.335, -59.412, -14], ['VOLCANO', 'bypass', 41.335, -59.412, 6]] },
  { at: ['canyon', 60.0, -38.8], style: 'desert', boards: [['DESERT CANYON', 'canyon', 60.0, -38.8, 9], ['GRAND PRIX', 'canyon', 60.0, -38.8, -6]] },
  { at: ['canyon', 76.1, -55.0], style: 'sky', boards: [['SKY FAIR', 'sky', 75.7, -51.1, -6], ['LAVA ISLAND', 'canyon', 76.1, -55.0, 9]] },
  { at: ['exit', 55.2, -29.7], style: 'neon', boards: [['DESERT CANYON', 'exit', 55.2, -29.7, 6], ['GRAND PRIX', 'track', 55.2, -28.8, 9]] },
  { at: ['sky', 76.6, 8.4, 6], style: 'sky', boards: [['SKY FAIR', 'sky', 76.6, 8.4, 14], ['NEON HARBOR', 'sky', 76.6, 8.4, -2]] },
  { at: ['main', 16.6, -24.6], style: 'wood', boards: [['MOUNTAIN PASS', 'main', 16.6, -24.6, 6], ['LIGHTHOUSE COVE', 'main', 16.6, -24.6, -10]] },
  { at: ['main', 41.6, -27.6], style: 'neon', boards: [['GRAND PRIX', 'track', 44.5, -28.2, 9], ['MOUNTAIN PASS', 'main', 41.6, -27.6, -8]] },
];

// (slid a little along the road, up to 3 m, to the spot most clear of the trees and things already there)
const CLEAR = 1.5;
function roomAt(x, z, others) {
  let m = Infinity;
  for (const c of others) for (const t of c.taken) { const d = Math.hypot(t[0] - x, t[1] - z) - t[2]; if (d < m) m = d; }
  return m;
}

// (and the small trees and bits right where it stands go, so nothing hides it)
const box = new THREE.Box3(), size = new THREE.Vector3();
function clearAround(others, x, z, R = 1.5) {
  for (const c of others) {
    for (const o of [...c.group.children]) {
      if (o.isLight || Math.hypot(o.position.x - x, o.position.z - z) > R) continue;
      box.setFromObject(o).getSize(size);
      if (Math.max(size.x, size.z) > 3.5) continue;
      c.group.remove(o);
    }
    const kept = (l) => { for (let p = l; p; p = p.parent) if (p === c.group) return true; return false; };
    if (c.lights) c.lights = c.lights.filter(kept);
    for (let k = c.taken.length - 1; k >= 0; k--) {
      const t = c.taken[k];
      if (t[2] < 1.2 && Math.hypot(t[0] - x, t[1] - z) < R) c.taken.splice(k, 1);
    }
  }
}

export function buildSignposts(others = []) {
  const ctx = makeContext(5150);
  const { rand } = ctx;
  ctx.spots = [];
  for (const sg of SIGNS) {
    const [rn, ax, az, ds = 0] = sg.at;
    const p0 = along(rn, ax, az, ds);
    const off = (p, s) => { const hw = p.hw || R(rn).width / 2; return [p.x + p.nx * s * (hw + 1.05), p.z + p.nz * s * (hw + 1.05)]; };
    // (on the side further from the other roads)
    const clear = (s) => { const [x, z] = off(p0, s); return nearestRoadAll(x, z).d; };
    const side = clear(1) >= clear(-1) ? 1 : -1;
    let best = null;
    for (const d of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3]) {
      const p = along(rn, p0.x, p0.z, d), [x, z] = off(p, side);
      if (nearestRoadAll(x, z).d < (p.hw || R(rn).width / 2) + 0.9) continue;
      const room = roomAt(x, z, others);
      if (!best || room > best.room + 0.05) best = { x, z, room };
      if (room >= CLEAR) break;
    }
    const { x, z } = best || (([x, z]) => ({ x, z }))(off(p0, side));
    clearAround(others, x, z);
    const boards = sg.boards.map(([text, n, bx, bz, d]) => {
      const q = along(n, bx, bz, d);
      return { text, yaw: Math.atan2(-(q.z - z), q.x - x) };
    });
    const g = post(STYLES[sg.style], boards, rand);
    g.position.set(x, heightAt(x, z) - 0.04, z);
    ctx.group.add(g);
    ctx.taken.push([x, z, 0.3]);
    breakable(ctx, g, 'pole');
    ctx.spots.push([x, z, sg.boards[0][0]]);
  }
  return ctx;
}
