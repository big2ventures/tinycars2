import * as THREE from 'three';
import { P } from './palette.js';
import {
  canyon, bypass, CJUMP, CRACK, crackX, ROCKFALL_Z, MESAS, mesaQ, mesaHeight, inCanyon, heightAt, nearestRoad, stripMesh, ROAD_W, volcSpill,
} from './terrain.js';
import { mat, shadowy, makeContext } from './props.js';
import { woodSign, canvasMat } from './ridge.js';
import { mergeGroup } from './bake.js';
import { breakable } from './breakables.js';
import { buildDunes, duneClear } from './dunes.js';

// The desert canyon: a rally stage from the raceway's exit, round the butte, under a rock arch and
// over the canyon gap on a big jump, to Lava Island. Cacti, tumbleweeds rolling across the sand, a
// sun-bleached skull, a little abandoned gas station with a glowing sign, rock spires and arches,
// and fire barrels along the road so it's never too dark to see at dusk.

const rockM = P.canyonRock.map((c) => mat(c)), topM = mat(P.canyonTop);
const cactusM = mat('#5fae5a'), cactusDark = mat('#4b9a4f'), cactusLight = mat('#7cc46a'), flowerM = mat('#ff7aa8'), flowerY = mat('#ffd34d');
const boneM = mat('#f7efe0'), boneShade = mat('#e6dccb');
const woodM = mat('#a8754d'), woodDark = mat(P.woodDark), metalM = mat('#8f8a86', { roughness: 0.6 }), rustM = mat('#b0603a');
const fireOuter = new THREE.MeshStandardMaterial({ color: '#ff9a3c', emissive: '#ff7a1a', emissiveIntensity: 2.0, flatShading: true });
const fireInner = new THREE.MeshStandardMaterial({ color: '#ffe27a', emissive: '#ffd24a', emissiveIntensity: 2.5, flatShading: true });
const signGlow = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff7a3c', emissiveIntensity: 0.6, flatShading: true });

const along = (r, i) => r[Math.max(0, Math.min(r.length - 1, i))];
const yawOf = (p) => Math.atan2(-p.tz, p.tx);
const nearIx = (r, x, z) => { let b = 0, bd = Infinity; r.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
const roadsD = (x, z) => nearestRoad(x, z).d; // (how far past a road's edge, as if it were ROAD_W wide)
const onSand = (x, z, m = 0) => inCanyon(x, z) && x > 37 + m && x < 83.4 - m && z > -83.4 + m && z < -38 - m && mesaHeight(x, z) < 0.3 && Math.abs(x - crackX(z)) > CRACK.top + 0.8;

// --- The jump: the ramp up to the lip and the landing ramp, built like the raceway's ---------------
function ribbon(top, bottom) {
  const v = [];
  for (let k = 0; k < top.length - 1; k++) {
    const a = top[k], b = top[k + 1], c = bottom[k + 1], d = bottom[k];
    v.push(...a, ...d, ...c, ...a, ...c, ...b);
  }
  return v;
}
const edgePt = (p, lat, dy = 0) => [p.x + p.nx * lat, p.y + dy, p.z + p.nz * lat];
const arrowShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0.5, 0); s.lineTo(0, 0.42); s.lineTo(0, 0.18); s.lineTo(-0.5, 0.18); s.lineTo(-0.5, -0.18); s.lineTo(0, -0.18); s.lineTo(0, -0.42); s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
})();
function jumpRamps(ctx) {
  const J = CJUMP, ramps = [[], []];
  canyon.forEach((p, i) => { if (p.deck === 'ramp') ramps[(p.x - J.ox) * J.ux + (p.z - J.oz) * J.uz < 0.01 ? 0 : 1].push(i); });
  const sides = [], stripes = [[], []], faces = [];
  for (const list of ramps) {
    // sides of planks down to the ground
    for (const sgn of [1, -1]) {
      const top = list.map((i) => edgePt(canyon[i], sgn * (canyon[i].dw + 0.02), 0.05));
      const bot = list.map((i) => { const e = edgePt(canyon[i], sgn * (canyon[i].dw + 0.02)); return [e[0], heightAt(e[0], e[2]) - 0.25, e[2]]; });
      sides.push(...ribbon(top, bot));
    }
    // the end over the gap: a striped face, and the timber below it down into the canyon
    const p = canyon[list === ramps[0] ? list[list.length - 1] : list[0]], w = p.dw + 0.02;
    faces.push(...ribbon([edgePt(p, w, -0.12), edgePt(p, -w, -0.12)], [edgePt(p, w, -1.8), edgePt(p, -w, -1.8)]));
    for (let k = 0; k < 6; k++) {
      const a = -w + (k * 2 * w) / 6, b = a + (2 * w) / 6;
      stripes[k % 2].push(...ribbon([edgePt(p, a, 0.06), edgePt(p, b, 0.06)], [edgePt(p, a, -0.12), edgePt(p, b, -0.12)]));
    }
  }
  ctx.group.add(stripMesh(sides, '#c98a4e'), stripMesh(faces, P.woodDark), stripMesh(stripes[0], P.curbRed), stripMesh(stripes[1], P.curbWhite));
  // timber trestles under the lip and the landing's edge
  for (const list of ramps) {
    const p = canyon[list === ramps[0] ? list[list.length - 1] : list[0]];
    for (const sgn of [-1, 0, 1]) {
      const [x, , z] = edgePt(p, sgn * (p.dw - 0.25));
      const g0 = heightAt(x, z) - 0.2, h = p.y - g0;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), woodM);
      post.position.set(x - p.tx * 0.12 * (list === ramps[0] ? 1 : -1), g0 + h / 2, z - p.tz * 0.12 * (list === ramps[0] ? 1 : -1));
      ctx.group.add(shadowy(post));
    }
  }
  // yellow chevrons on the boost strips up both ramps (it's a jump both ways)
  for (const back of [false, true]) for (const s0 of [J.up0 - 1.3, J.up0 + 0.3, J.up0 + 1.9]) {
    const s = back ? J.land - s0 : s0;
    const i = nearIx(canyon, J.ox + J.ux * s, J.oz + J.uz * s), p = canyon[i];
    const m = new THREE.Mesh(arrowShape, mat('#ffd35a', { side: THREE.DoubleSide }));
    m.position.set(p.x, p.y + 0.07, p.z);
    m.rotation.y = yawOf(p) + (back ? Math.PI : 0);
    m.scale.setScalar(1.1);
    ctx.group.add(m);
  }
  // pennant flags each side of both lips, so you can see them coming
  for (const lip of [canyon[ramps[0][ramps[0].length - 1]], canyon[ramps[1][0]]]) for (const sgn of [1, -1]) {
    const [x, , z] = edgePt(lip, sgn * (lip.dw + 0.35));
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 5), metalM);
    pole.position.y = 0.95;
    const flag = new THREE.Mesh(new THREE.BufferGeometry(), mat(sgn > 0 ? P.curbRed : '#ffd35a', { side: THREE.DoubleSide }));
    flag.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.85, 0, 0, 1.4, 0, 0.6, 1.62, 0], 3));
    flag.geometry.computeVertexNormals();
    g.add(pole, flag);
    g.position.set(x, heightAt(x, z) - 0.05, z);
    g.rotation.y = yawOf(lip) + Math.PI;
    ctx.group.add(shadowy(g));
  }
  // a JUMP! sign before the ramp, and a BYPASS one where the bypass turns off
  const sign = (lines, i, side, out = 1.2) => {
    const p = canyon[i], s = woodSign(lines);
    s.scale.setScalar(0.7);
    const x = p.x + p.nx * side * (p.hw + out), z = p.z + p.nz * side * (p.hw + out);
    s.position.set(x, heightAt(x, z) - 0.05, z);
    s.rotation.y = yawOf(p) + Math.PI / 2 + side * 0.35; // (turned to face the cars coming)
    ctx.group.add(s);
    ctx.taken.push([x, z, 0.5]);
  };
  const iRamp = nearIx(canyon, J.ox + J.ux * J.up0, J.oz + J.uz * J.up0);
  sign(['JUMP!', 'full speed  →'], iRamp - 34, 1, 1.0);
  sign(['BYPASS', 'take it easy  →'], nearIx(canyon, 69.6, -68.3), -1, 1.3);
}

// --- Rock arches: one over the road, one standing in the sand at the front -------------------------
function arch(ctx, x, z, yaw, span, h, thick = 0.9) {
  const g = new THREE.Group();
  const R = span / 2, legH = Math.max(0.4, h - R * 0.95 - thick * 0.5);
  // the span: a chunky half-ring of rock (few sides, so it's faceted), in two bands of colour
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, thick * 0.62, 5, 11, Math.PI), rockM[1]);
  ring.scale.set(1, 0.95, 1.25);
  ring.position.y = legH;
  const band = new THREE.Mesh(new THREE.TorusGeometry(R, thick * 0.66, 5, 11, Math.PI), rockM[0]);
  band.scale.set(1, 0.95, 1.1);
  band.position.y = legH - 0.18;
  const cap = new THREE.Mesh(new THREE.TorusGeometry(R, thick * 0.5, 4, 7, Math.PI * 0.5), topM);
  cap.rotation.z = Math.PI * 0.25;
  cap.scale.set(1, 1.0, 1.2);
  cap.position.y = legH + 0.16;
  g.add(ring, band, cap);
  // the legs: thick, tapering columns of rock down into the sand, with a few boulders at their feet
  for (const sgn of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.66, thick * 0.95, legH + 0.5, 6), rockM[sgn > 0 ? 3 : 0]);
    leg.position.set(sgn * R, (legH + 0.5) / 2 - 0.4, 0);
    leg.scale.z = 1.25;
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.DodecahedronGeometry(thick * 0.55, 0), rockM[2]);
    foot.position.set(sgn * (R + thick * 0.85), 0.05, thick * 0.3);
    foot.scale.y = 0.7;
    g.add(foot);
  }
  const y = Math.min(heightAt(x - Math.cos(yaw) * R, z + Math.sin(yaw) * R), heightAt(x + Math.cos(yaw) * R, z - Math.sin(yaw) * R));
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  ctx.group.add(shadowy(g));
  for (const sgn of [-1, 1]) ctx.taken.push([x + Math.cos(yaw) * sgn * R, z - Math.sin(yaw) * sgn * R, thick * 1.05]);
}
// a rock spire: boulders stacked up, a bigger one balanced on top
export function hoodoo(ctx, x, z, h, rand) {
  const g = new THREE.Group();
  let y = 0;
  const n = Math.max(2, Math.round(h / 0.7));
  const volc = volcSpill(x, z) > 0.3; // (dark lava rock, where Lava Island's gravel has spilled over)
  for (let k = 0; k < n; k++) {
    const r = 0.55 - k * 0.04 + rand() * 0.08, ri = (k + Math.floor(rand() * 3)) % 4;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), volc ? volcRockM[ri % 3] : rockM[ri]);
    b.position.set((rand() - 0.5) * 0.12, y + r * 0.7, (rand() - 0.5) * 0.12);
    b.scale.set(1, 0.8, 1);
    b.rotation.y = rand() * 6;
    g.add(b);
    y += r * 1.25;
  }
  const capR = 0.62;
  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(capR, 0), topM);
  cap.position.y = y + capR * 0.4;
  cap.scale.set(1.2, 0.6, 1.1);
  g.add(cap);
  g.position.set(x, heightAt(x, z) - 0.15, z);
  ctx.group.add(shadowy(g));
  ctx.taken.push([x, z, 0.6]);
}

// --- Cacti -----------------------------------------------------------------------------------------
export function saguaro(rand) {
  const g = new THREE.Group();
  const h = 1.3 + rand() * 1.1, r = 0.17 + rand() * 0.04;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 7), cactusM);
  trunk.position.y = h / 2;
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), cactusM);
  top.position.y = h;
  g.add(trunk, top);
  const arms = 1 + Math.floor(rand() * 2.2);
  for (let k = 0; k < arms; k++) {
    const side = k % 2 ? -1 : 1, ay = h * (0.35 + rand() * 0.25), out = 0.32 + rand() * 0.12, up = 0.35 + rand() * 0.4, ar = r * 0.72;
    const a = new THREE.Group();
    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(ar, ar, out, 6), cactusDark);
    elbow.rotation.z = Math.PI / 2;
    elbow.position.set(out / 2, 0, 0);
    const rise = new THREE.Mesh(new THREE.CylinderGeometry(ar, ar, up, 6), cactusM);
    rise.position.set(out, up / 2, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(ar, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2), cactusM);
    cap.position.set(out, up, 0);
    a.add(elbow, rise, cap);
    a.position.y = ay;
    a.rotation.y = side > 0 ? rand() * 0.6 : Math.PI + rand() * 0.6;
    g.add(a);
  }
  if (rand() < 0.5) {
    const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), rand() < 0.5 ? flowerM : flowerY);
    f.position.y = h + r * 0.8;
    g.add(f);
  }
  return g;
}
export function barrelCactus(rand) {
  const g = new THREE.Group();
  const r = 0.2 + rand() * 0.12;
  const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 5), rand() < 0.5 ? cactusLight : cactusM);
  b.scale.y = 0.8;
  b.position.y = r * 0.6;
  g.add(b);
  for (let k = 0; k < 3; k++) {
    const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), k % 2 ? flowerY : flowerM);
    const a = k * 2.1;
    f.position.set(Math.cos(a) * r * 0.35, r * 1.35, Math.sin(a) * r * 0.35);
    g.add(f);
  }
  return g;
}
function pricklyPear(rand) {
  const g = new THREE.Group();
  const pad = (x, y, z, s, rz, ry) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.2 * s, 0.07, 8), rand() < 0.5 ? cactusM : cactusLight);
    m.rotation.set(Math.PI / 2, ry, rz);
    m.scale.set(1, 1, 1.3);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  pad(0, 0.22, 0, 1.1, 0, 0);
  pad(0.18, 0.5, 0.02, 0.9, -0.5, 0.3);
  pad(-0.17, 0.45, -0.03, 0.85, 0.6, -0.2);
  if (rand() < 0.7) { const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), flowerM); f.position.set(0.28, 0.72, 0); g.add(f); }
  return g;
}
function cacti(ctx) {
  const { rand } = ctx;
  let n = 0;
  for (let k = 0; k < 900 && n < 64; k++) {
    const x = 37 + rand() * 46.4, z = -83.4 + rand() * 45;
    if (!onSand(x, z, 0.3) || roadsD(x, z) < 1.9 || !ctx.free(x, z, 0.5) || duneClear(x, z)) continue;
    const kind = rand();
    const c = kind < 0.45 ? saguaro(rand) : kind < 0.75 ? barrelCactus(rand) : pricklyPear(rand);
    c.position.set(x, heightAt(x, z) - 0.04, z);
    c.rotation.y = rand() * 6.28;
    ctx.group.add(shadowy(c));
    ctx.taken.push([x, z, kind < 0.45 ? 0.35 : 0.3]);
    breakable(ctx, c, kind < 0.45 ? 'cactus' : 'bush');
    n++;
  }
  // and a few up on the mesas
  for (let k = 0, m = 0; k < 300 && m < 8; k++) {
    const M = MESAS[Math.floor(rand() * MESAS.length)];
    const x = M.x + (rand() - 0.5) * M.rx, z = M.z + (rand() - 0.5) * M.rz;
    if (M.gone || mesaQ(M, x, z) > 0.75 || x > 83.2 || z < -83.2) continue;
    const c = rand() < 0.6 ? saguaro(rand) : barrelCactus(rand);
    c.position.set(x, heightAt(x, z) - 0.04, z);
    ctx.group.add(shadowy(c));
    m++;
  }
}

// --- Tumbleweeds: loose balls of twigs rolling across the sand on the breeze ------------------------
function tumbleweeds(ctx) {
  const { rand } = ctx;
  const twig = mat('#c59b5f'), twigDark = mat('#a87d48');
  const weeds = [];
  const lanes = [[38, -50, 82, -40], [40, -60, 70, -52], [52, -74, 72, -73], [62, -62, 82, -50], [38, -72, 44, -82]];
  lanes.forEach(([x0, z0, x1, z1], k) => {
    const g = new THREE.Group();
    g.name = 'tumbleweed';
    for (let j = 0; j < 3; j++) {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 - j * 0.04, 0), j % 2 ? twigDark : twig);
      s.material = s.material.clone();
      s.material.wireframe = j < 2;
      if (j < 2) s.material.flatShading = false; // (flat shading needs faces: on bare lines its normals come out NaN, which blacks out the dusk glow)
      s.rotation.set(j, j * 1.7, j * 0.5);
      s.name = 'tumbleweed';
      g.add(s);
    }
    ctx.group.add(g);
    weeds.push({ g, x0, z0, x1, z1, k, speed: 0.06 + rand() * 0.04, ph: rand() });
  });
  ctx.ticks.push((t) => weeds.forEach((w) => {
    const u = (t * w.speed + w.ph) % 1;
    const x = w.x0 + (w.x1 - w.x0) * u, z = w.z0 + (w.z1 - w.z0) * u + Math.sin(t * 0.7 + w.k) * 0.6;
    const hop = Math.abs(Math.sin(t * 3.1 + w.k)) * 0.25;
    w.g.position.set(x, heightAt(x, z) + 0.28 + hop, z);
    w.g.rotation.set(t * 2.2, Math.atan2(-(w.z1 - w.z0), w.x1 - w.x0), t * 1.3);
    w.g.scale.setScalar(Math.min(1, u * 12, (1 - u) * 12) + 0.001);
  }));
}

// --- A sun-bleached cow skull on a rock, by the road before the jump -------------------------------
function skull(ctx, x, z, yaw) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.5), boneM);
  head.position.set(0, 0.32, 0);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.26), boneShade);
  snout.position.set(0, 0.27, 0.34);
  const eyeM = mat('#5a3a2c');
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.03), eyeM);
    eye.position.set(s * 0.09, 0.37, 0.25);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 5), boneM);
    horn.rotation.z = s * -1.25;
    horn.position.set(s * 0.38, 0.47, -0.08);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 5), boneShade);
    tip.position.set(s * 0.6, 0.63, -0.08);
    tip.rotation.z = s * -0.3;
    g.add(eye, horn, tip);
  });
  g.add(head, snout);
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockM[2]);
  stone.scale.set(1.3, 0.55, 1.1);
  stone.position.y = 0.05;
  g.add(stone);
  g.position.set(x, heightAt(x, z) - 0.05, z);
  g.rotation.y = yaw;
  ctx.group.add(shadowy(g));
  ctx.taken.push([x, z, 0.5]);
}

// --- The little abandoned gas station by the start, with its glowing sign ---------------------------
const gasSignMat = canvasMat(256, 128, (c, w, h) => {
  c.fillStyle = '#2f8f8a'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#fff1c9'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
  c.fillStyle = '#fff1c9'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 64px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  c.fillText('GAS', w / 2, 56);
  c.font = 'bold 26px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  c.fillText('★ CACTUS JACK ★', w / 2, 102);
});
gasSignMat.emissive = new THREE.Color('#ffffff');
gasSignMat.emissiveMap = gasSignMat.map;
gasSignMat.emissiveIntensity = 0.25;
function gasStation(ctx, x, z, yaw) {
  const g = new THREE.Group();
  const wallM = mat('#f2e2c4'), roofM = mat('#e0634a'), trimM = mat('#2f8f8a'), boardM = mat('#9b6b46'), glassM = mat('#6fb3c9', { roughness: 0.3 });
  // the shop, its door and windows (one boarded up)
  const shop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.9), wallM);
  shop.position.set(0, 0.75, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 2.2), roofM);
  roof.position.set(0, 1.6, 0);
  roof.rotation.z = 0.04;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.16, 1.92), trimM);
  stripe.position.set(0, 1.3, 0);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.05), trimM);
  door.position.set(0.55, 0.48, 0.96);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.05), glassM);
  win.position.set(-0.55, 0.85, 0.96);
  const crack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.02), mat('#e8f6fb'));
  crack.position.set(-0.55, 0.88, 0.99);
  crack.rotation.z = 0.6;
  const board1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.04), boardM);
  board1.position.set(-0.55, 0.92, 1.0);
  board1.rotation.z = -0.2;
  g.add(shop, roof, stripe, door, win, crack, board1);
  // the canopy over the pump, on two posts
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.6), roofM);
  canopy.position.set(0, 2.05, 2.3);
  canopy.rotation.x = -0.05;
  const canTrim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.1, 1.64), trimM);
  canTrim.position.set(0, 1.93, 2.3);
  g.add(canopy, canTrim);
  [-0.9, 0.9].forEach((px) => { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.95, 0.12), wallM); post.position.set(px, 0.97, 2.85); g.add(post); });
  // the old pump (with its hose), on a little island
  const isl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.5), mat('#cbbba0'));
  isl.position.set(0, 0.06, 2.3);
  const pump = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 0.3), mat('#e0634a'));
  pump.position.set(0, 0.57, 2.3);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.02), mat('#fff1c9'));
  face.position.set(0, 0.78, 2.46);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), signGlow);
  globe.position.set(0, 1.12, 2.3);
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 4, 10, Math.PI), mat('#3a3a3a'));
  hose.position.set(0.24, 0.5, 2.3);
  hose.rotation.y = Math.PI / 2;
  g.add(isl, pump, face, globe, hose);
  // junk round the back: a rusty drum, a tyre, a bench
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 8), rustM);
  drum.position.set(-1.6, 0.3, -0.5);
  const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.6, 8), mat('#5d8fa8'));
  drum2.position.set(-1.62, 0.22, 0.1);
  drum2.rotation.z = Math.PI / 2;
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 5, 10), mat('#3a3a3a'));
  tyre.position.set(1.65, 0.09, 0.6);
  tyre.rotation.x = Math.PI / 2;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.3), woodM);
  bench.position.set(-0.3, 0.38, 1.2);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.34, 0.24), woodDark);
  legs.position.set(-0.3, 0.17, 1.2);
  g.add(drum, drum2, tyre, bench, legs);
  // the tall sign on its pole, a little crooked, glowing at dusk
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.4, 6), metalM);
  pole.position.set(1.9, 1.7, 2.9);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.78, 0.14), trimM);
  box.position.set(1.9, 3.5, 2.9);
  box.rotation.z = -0.06;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.7), gasSignMat);
  pic.position.set(1.9, 3.5, 2.98);
  pic.rotation.z = -0.06;
  const pic2 = pic.clone();
  pic2.position.z = 2.82;
  pic2.rotation.y = Math.PI;
  pic2.rotation.z = 0.06;
  const bulbs = new THREE.Group();
  for (let k = 0; k < 8; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 4), signGlow);
    const a = (k / 8) * Math.PI * 2;
    b.position.set(1.9 + Math.cos(a) * 0.82, 3.5 + Math.sin(a) * 0.46, 2.9);
    bulbs.add(b);
  }
  g.add(pole, box, pic, pic2, bulbs);
  g.position.set(x, heightAt(x, z) - 0.04, z);
  g.rotation.y = yaw;
  ctx.group.add(shadowy(g));
  ctx.taken.push([x, z, 1.7]);
  // its sign lights the forecourt at dusk
  const light = new THREE.PointLight('#ffb070', 0, 7, 1.4);
  const lp = new THREE.Vector3(1.9, 3.1, 3.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  light.position.set(x + lp.x, heightAt(x, z) + lp.y, z + lp.z);
  ctx.group.add(light);
  ctx.lights.push(light);
  const signPos = new THREE.Vector3(1.9, 0, 2.9).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  ctx.taken.push([x + signPos.x, z + signPos.z, 0.25]);
}

// --- Fire barrels along the road, so it's easy to see at dusk ---------------------------------------
function fireBarrel(rand) {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.62, 8), rand() < 0.5 ? rustM : mat('#c9573c'));
  drum.position.y = 0.31;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.03, 4, 10), metalM);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.62;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.05, 8), metalM);
  band.position.y = 0.3;
  g.add(drum, rim, band);
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 6), fireOuter);
  outer.position.y = 0.85;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 5), fireInner);
  inner.position.y = 0.8;
  g.add(outer, inner);
  return g;
}
function fireBarrels(ctx) {
  const { rand } = ctx;
  const spots = [];
  const lay = (r, from, to, every) => {
    let side = 1;
    for (let i = from; i < to; i += every) {
      const p = r[i];
      if (p.deck || p.gap || along(r, i + 20).deck || along(r, i - 20).deck || along(r, i + 20).gap) continue;
      // (on the outside of a bend, where you'd look)
      const k = (() => { const a = along(r, i - 15), b = along(r, i + 15); return Math.sign(a.tx * b.tz - a.tz * b.tx); })();
      const s = Math.abs(p.kap || 0) > 0.07 ? -k || side : side;
      const x = p.x + p.nx * s * (p.hw + 0.9), z = p.z + p.nz * s * (p.hw + 0.9);
      if (roadsD(x, z) < 0.45 || !ctx.free(x, z, 0.4) || mesaHeight(x, z) > 0.4) { side = -side; continue; }
      spots.push([x, z]);
      ctx.taken.push([x, z, 0.3]);
      side = -side;
    }
  };
  lay(canyon, 40, canyon.length - 30, 80);
  lay(bypass, 40, bypass.length - 40, 85);
  for (const [x, z] of spots) {
    const b = fireBarrel(rand);
    b.position.set(x, heightAt(x, z) - 0.03, z);
    ctx.group.add(shadowy(b));
    const light = new THREE.PointLight('#ffa04a', 0, 7.5, 1.4);
    light.position.set(x, heightAt(x, z) + 1.25, z);
    ctx.group.add(light);
    ctx.lights.push(light);
  }
  ctx.ticks.push((t) => {
    fireOuter.emissiveIntensity = 2.0 + 0.35 * Math.sin(t * 11) + 0.2 * Math.sin(t * 17.3 + 1);
    fireInner.emissiveIntensity = 2.5 + 0.4 * Math.sin(t * 13.7 + 2);
  });
  return spots.length;
}

// --- The rally start: a banner over the road where it leaves the raceway's exit lane ----------------
const bannerMat = canvasMat(512, 96, (c, w, h) => {
  const sq = 16;
  for (let y = 0; y < h; y += sq) for (let x = 0; x < w; x += sq) { c.fillStyle = (x / sq + y / sq) % 2 ? '#2b2a33' : '#fff8ee'; if (y < sq || y >= h - sq) c.fillRect(x, y, sq, sq); }
  c.fillStyle = '#e0634a'; c.fillRect(0, sq, w, h - sq * 2);
  c.fillStyle = '#fff1c9'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 44px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  c.fillText('CANYON RALLY', w / 2, h / 2 + 2);
});
function startBanner(ctx) {
  const i = nearIx(canyon, 60.3, -40.2), p = canyon[i];
  const g = new THREE.Group();
  const w = p.hw + 0.8;
  [-1, 1].forEach((s) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.16), woodM);
    post.position.set(s * w, 1.8, 0);
    g.add(post);
    ctx.taken.push([p.x + p.nx * s * w, p.z + p.nz * s * w, 0.25]);
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.3, 0.6, 0.08), woodDark);
  board.position.set(0, 3.3, 0);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 0.2, 0.5), bannerMat);
  pic.position.set(0, 3.3, 0.045);
  const pic2 = pic.clone();
  pic2.position.z = -0.045;
  pic2.rotation.y = Math.PI;
  g.add(board, pic, pic2);
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = yawOf(p) + Math.PI / 2;
  ctx.group.add(shadowy(g));
}

// --- Rocks scattered at the mesas' feet and on the sand ---------------------------------------------
function boulders(ctx) {
  const { rand } = ctx;
  for (let k = 0, n = 0; k < 600 && n < 46; k++) {
    const M = MESAS[Math.floor(rand() * MESAS.length)];
    const a = rand() * 6.28, q = 1.15 + rand() * 0.35;
    const x = M.x + Math.cos(a) * M.rx * q, z = M.z + Math.sin(a) * M.rz * q;
    if (M.gone || duneClear(x, z) || !inCanyon(x, z) || x > 83.4 || z < -83.4 || x < 37 || z > -38.5 || roadsD(x, z) < 1.4 || Math.abs(x - crackX(z)) < CRACK.top + 0.6 || !ctx.free(x, z, 0.4)) continue;
    const r = 0.22 + rand() * 0.45, ri = Math.floor(rand() * 4);
    // (dark volcanic rock near Lava Island, where its gravel has spilled over into the sand)
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), volcSpill(x, z) > 0.3 ? volcRockM[ri % 3] : rockM[ri]);
    b.position.set(x, heightAt(x, z) + r * 0.25, z);
    b.scale.set(1, 0.7 + rand() * 0.3, 1);
    b.rotation.set(rand(), rand() * 6, rand());
    ctx.group.add(shadowy(b));
    if (r > 0.4) ctx.taken.push([x, z, r]);
    n++;
  }
}

// a rockfall filling the canyon gap's far end, from its floor up to near the rim
function rockfall(ctx) {
  const { rand } = ctx;
  for (let row = 0; row < 5; row++) {
    const z = ROCKFALL_Z - 1.5 - row * 0.95, cx = crackX(z), w = CRACK.top - 0.2;
    const y0 = CRACK.deep + row * 0.55;
    for (let x = cx - w; x <= cx + w + 0.01; x += 1.15 + rand() * 0.3) {
      const r = 0.7 + rand() * 0.4;
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockM[Math.floor(rand() * 4)]);
      b.position.set(x + (rand() - 0.5) * 0.3, y0 + r * 0.55 + (rand() - 0.5) * 0.2, z + (rand() - 0.5) * 0.3);
      b.scale.set(1.1, 0.8 + rand() * 0.2, 1);
      b.rotation.set(rand(), rand() * 6, rand());
      ctx.group.add(shadowy(b));
    }
  }
}

// a border of red rocks along Lava Island's edge (only the road runs through it)
// (dark volcanic rock mostly, the island's own, in a wavy line, with the odd red one from the desert)
const volcRockM = P.basalt.map((c) => mat(c));
function islandBorder(ctx) {
  const { rand } = ctx;
  for (let z = -37.6; z > -83.6; z -= 0.9 + rand() * 0.4) {
    const x = 36.5 + 0.28 * Math.sin(z * 0.61) + (rand() - 0.5) * 0.24;
    if (roadsD(x, z) < 1.2 || mesaHeight(x, z) > 0.6) continue;
    const r = 0.32 + rand() * 0.3;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rand() < 0.8 ? volcRockM[Math.floor(rand() * 3)] : rockM[Math.floor(rand() * 4)]);
    b.position.set(x, heightAt(x, z) + r * 0.2, z);
    b.scale.set(1, 0.75 + rand() * 0.25, 1.15);
    b.rotation.set(rand(), rand() * 6, rand());
    ctx.group.add(shadowy(b));
  }
}

export function buildDesert() {
  const ctx = makeContext(1301);
  jumpRamps(ctx);
  startBanner(ctx);
  // the arch the road runs under, between the butte and the east wall, and one standing at the front
  {
    const i = nearIx(canyon, 76.1, -56.4), p = canyon[i];
    arch(ctx, p.x, p.z, yawOf(p) + Math.PI / 2, 2 * p.hw + 2.6, 4.8, 0.95);
  }
  // (the rock arch that stood at the front is now the dunes' ruins: see dunes.js)
  gasStation(ctx, 55.0, -41.6, Math.PI / 2 + 0.05);
  skull(ctx, 54.8, -64.4, 2.4);
  {
    const { rand } = ctx;
    for (const [x, z, h] of [[50.8, -49.6, 2.6], [52.4, -51.2, 1.8], [70.2, -40.8, 2.2], [44.6, -53.2, 2.0], [71.6, -75.2, 2.4], [62.6, -77.4, 1.9], [38.8, -58.6, 1.6]]) {
      if (roadsD(x, z) > 1.6 && !duneClear(x, z)) hoodoo(ctx, x, z, h, rand);
    }
  }
  const dunes = buildDunes(ctx); // (the dunes road's oasis and ruins)
  fireBarrels(ctx);
  islandBorder(ctx);
  boulders(ctx);
  cacti(ctx);
  tumbleweeds(ctx);
  rockfall(ctx);
  mergeGroup(ctx.group, 'desert-canyon');
  // the gas station's sign glows a little by day, warmly at dusk
  ctx.setTime = (t) => {
    dunes.setTime(t);
    gasSignMat.emissiveIntensity = 0.25 + 1.1 * t;
    signGlow.emissiveIntensity = 0.6 + 1.8 * t;
  };
  return ctx;
}
