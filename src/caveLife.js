import * as THREE from 'three';
import { P } from './palette.js';
import { cave, CAVE, heightAt } from './terrain.js';
import { mat, shadowy } from './props.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The pirate cave's life: treasure chests by the road that spring open as you drive past (coins
// fly out, and the cave keeps count), bats flitting round the caverns, glowing mushrooms along the
// walls, a skeleton lookout waving from the crow's nest, a parrot on the captain's shoulder, a ship's
// cannon that goes off (just a puff of smoke) as you pass, an octopus waving from the lagoon, crabs
// scuttling on the shore and sparkles over the treasure.
// Everything here that moves is named, so the static batching leaves it alone.

const at = (i) => cave[Math.min(cave.length - 1, Math.max(0, i))];
const named = (o, name) => { o.traverse((c) => { c.name = name; }); return o; };
const bob = (k) => Math.sin(k) * 0.5 + 0.5;
// merge a group's direct mesh children that share a material into one mesh each (fewer draw calls);
// `keep` are the moving parts, left as they are
function fuse(g, keep = []) {
  const by = new Map();
  for (const c of [...g.children]) if (c.isMesh && !keep.includes(c)) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
  for (const [m, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map((c) => { c.updateMatrix(); const q = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()); for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); return q.applyMatrix4(c.matrix); });
    const one = new THREE.Mesh(mergeGeometries(geos, false), m);
    one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow;
    list.forEach((c) => g.remove(c));
    g.add(one);
  }
  return g;
}

const goldM = mat(P.gold, { metalness: 0.5, roughness: 0.35, emissive: '#a87400', emissiveIntensity: 0.5 });
const boneM = mat(P.bone, { roughness: 0.7 });

// --- chests that open as you pass ------------------------------------------------------------------
function popChest() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.46, 0.54), mat('#9a5d36'));
  box.position.y = 0.23;
  g.add(box);
  for (const x of [-0.27, 0.27]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.56), goldM); band.position.set(x, 0.23, 0); g.add(band); }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.04), goldM);
  lock.position.set(0, 0.36, 0.29);
  g.add(lock);
  const coins = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.44), goldM);
  coins.position.y = 0.44;
  g.add(coins);
  // the lid hinges at the back
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.46, -0.27);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.8, 8, 1, false, 0, Math.PI), mat('#8a5230'));
  lid.rotation.set(0, 0, Math.PI / 2);
  lid.scale.set(1, 1, 0.55);
  lid.position.set(0, 0, 0.27);
  hinge.add(lid);
  const lidBand = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.08), goldM);
  lidBand.position.set(0, 0.15, 0.5);
  hinge.add(lidBand);
  shadowy(g);
  fuse(g);
  fuse(hinge);
  g.add(hinge);
  shadowy(g);
  return { g, hinge, coins };
}

function chests(ctx, life, torchSpots) {
  const { iE, iH } = CAVE;
  const coinGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.025, 8);
  const list = [];
  for (const f of [0.2, 0.47, 0.74]) {
    // a spot by the road with rock overhead (so it's in the cave), clear of the torches and the water
    let best = null;
    for (let d = 0; d < 80 && !best; d += 4) for (const s of [1, -1]) for (const dir of [1, -1]) {
      if (best) break;
      const i = Math.round(iE + (iH - iE) * f) + dir * d, p = at(i), off = p.hw + 0.55;
      const x = p.x + p.nx * s * off, z = p.z + p.nz * s * off;
      if (heightAt(x, z) - p.y < 2.4 || torchSpots.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.6)) continue;
      if (life.wet(x, z)) continue;
      best = { i, p, s, x, z };
    }
    if (!best) continue;
    const { p, s, x, z } = best;
    const c = popChest();
    c.g.position.set(x, p.y - 0.03, z);
    c.g.rotation.y = Math.atan2(-p.nx * s, -p.nz * s); // (its front to the road)
    named(c.g, 'cave-chest');
    ctx.group.add(c.g);
    const coins = [];
    for (let k = 0; k < 14; k++) {
      const m = new THREE.Mesh(coinGeo, goldM);
      m.name = 'cave-coin';
      m.visible = false;
      ctx.group.add(m);
      coins.push({ m, v: new THREE.Vector3(), spin: new THREE.Vector3() });
    }
    list.push({ ...c, x, z, y: p.y, open: 0, t: -1, coins });
    torchSpots.push([x, z]);
  }
  let found = 0;
  return {
    list,
    tick(dt, car, driving) {
      for (const c of list) {
        if (c.t < 0 && driving && Math.hypot(car.x - c.x, car.z - c.z) < 2.9) {
          c.t = 0;
          found++;
          life.onFind?.(found, list.length);
          const rnd = (k) => Math.sin(k * 12.9898 + c.x * 78.233) * 0.5 + 0.5;
          c.coins.forEach((q, k) => {
            q.m.visible = true;
            q.m.position.set(c.x, c.y + 0.5, c.z);
            const a = rnd(k) * 6.28, h = 0.9 + rnd(k + 7) * 1.3;
            q.v.set(Math.cos(a) * h, 3.6 + rnd(k + 3) * 2.2, Math.sin(a) * h);
            q.spin.set(rnd(k + 1) * 14, rnd(k + 2) * 10, 0);
            q.m.scale.setScalar(1);
          });
        }
        if (c.t < 0) continue;
        c.t += dt;
        c.open = Math.min(1, c.open + dt * 4);
        const e = 1 - (1 - c.open) ** 3;
        c.hinge.rotation.x = -1.9 * e + Math.sin(c.t * 18) * 0.08 * Math.max(0, 1 - c.t * 2); // (it bounces open)
        for (const q of c.coins) {
          if (!q.m.visible) continue;
          q.v.y -= 14 * dt;
          q.m.position.addScaledVector(q.v, dt);
          q.m.rotation.x += q.spin.x * dt; q.m.rotation.y += q.spin.y * dt;
          const floor = c.y + 0.02;
          if (q.m.position.y < floor) { q.m.position.y = floor; q.v.set(q.v.x * 0.3, Math.abs(q.v.y) * 0.25, q.v.z * 0.3); q.spin.multiplyScalar(0.4); }
          if (c.t > 2.2) q.m.scale.setScalar(Math.max(0.001, 1 - (c.t - 2.2) * 1.5));
          if (c.t > 2.9) q.m.visible = false;
        }
      }
    },
  };
}

// --- bats flitting round the caverns ----------------------------------------------------------------
function bats(ctx, spots) {
  const body = mat('#4a3a5c'), wingM = mat('#5d4a73', { side: THREE.DoubleSide }), eyeM = mat('#ffe27a', { emissive: '#ffd24a', emissiveIntensity: 1.6 });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0.42, 0.05, 0.02, 0.3, 0, -0.12, 0, 0, 0.08, 0.3, 0, -0.12, 0, 0, -0.08], 3));
  wingGeo.computeVertexNormals();
  const list = spots.map(([x, z, y, r], k) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), body);
    b.scale.set(1, 0.9, 1.3);
    g.add(b);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 3), body);
      ear.position.set(s * 0.05, 0.1, 0.04);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.02), eyeM);
      eye.position.set(s * 0.035, 0.03, 0.12);
      g.add(ear, eye);
    }
    const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(wingGeo, wingM); w.scale.x = s; g.add(w); return w; });
    fuse(g, wings);
    named(g, 'cave-bat');
    ctx.group.add(g);
    return { g, wings, x, z, y, r, ph: k * 1.9, sp: 1.1 + (k % 3) * 0.25 };
  });
  ctx.ticks.push((t) => list.forEach((b) => {
    const a = t * b.sp + b.ph;
    const x = b.x + Math.cos(a) * b.r, z = b.z + Math.sin(a * 1.3) * b.r * 0.7;
    b.g.position.set(x, b.y + Math.sin(t * 2.3 + b.ph) * 0.25, z);
    b.g.rotation.y = Math.atan2(-Math.sin(a) * b.r, Math.cos(a * 1.3) * b.r * 0.91) + Math.PI / 2;
    const f = Math.sin(t * 22 + b.ph) * 0.75;
    b.wings[0].rotation.z = f; b.wings[1].rotation.z = -f;
  }));
}

// --- glowing mushrooms along the walls --------------------------------------------------------------
function mushrooms(ctx, torchSpots) {
  const { iE, iH } = CAVE;
  const { rand } = ctx;
  const caps = ['#5ff0ff', '#c58aff', '#ff7ad1'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.3, flatShading: true, roughness: 0.5 }));
  const stemM = mat('#e9f2ff', { emissive: '#9fb8ff', emissiveIntensity: 0.35 });
  let side = 1;
  for (let i = iE + 30; i < iH - 20; i += 34) {
    const p = at(i);
    side = -side;
    const off = p.hw + 0.8, x = p.x + p.nx * side * off, z = p.z + p.nz * side * off;
    if (heightAt(x, z) - p.y < 2.4 || torchSpots.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.3)) continue;
    const capM = caps[Math.floor(rand() * 3)];
    const n = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const h = 0.12 + rand() * 0.3, r = 0.08 + rand() * 0.12;
      const mx = x + (rand() - 0.5) * 0.6, mz = z + (rand() - 0.5) * 0.6;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.45, h, 5), stemM);
      stem.position.set(mx, p.y + h / 2 - 0.03, mz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), capM);
      cap.position.set(mx, p.y + h - 0.04, mz);
      ctx.group.add(stem, cap);
    }
  }
  // (they breathe: the glow swells and fades slowly, each colour in its own time)
  ctx.ticks.push((t) => caps.forEach((m, k) => (m.emissiveIntensity = 1.0 + 0.6 * bob(t * 1.4 + k * 2.1))));
}

// --- on the ship: a lookout waving from the crow's nest, a parrot on the captain's shoulder ---------
function skeletonLookout() {
  const g = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), boneM);
  skull.position.y = 0.42;
  const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 7), mat('#3f7fd9'));
  scarf.position.y = 0.2;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.06, 8), mat(P.pirateRed));
  band.position.y = 0.5;
  g.add(skull, scarf, band);
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), mat('#2a2530')); eye.position.set(s * 0.055, 0.44, 0.13); g.add(eye); }
  const arm = new THREE.Group();
  arm.position.set(0.14, 0.28, 0);
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 5), boneM);
  bone.position.y = 0.18;
  const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), boneM);
  hand.position.y = 0.37;
  arm.add(bone, hand);
  g.add(arm);
  named(arm, 'lookout-arm');
  return { g, arm };
}
function parrot() {
  const g = new THREE.Group();
  const red = mat('#ff4a3d'), blue = mat('#3d8bff'), yellow = mat('#ffd34d'), beak = mat('#f4d9a0');
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), red);
  body.scale.set(0.9, 1.25, 0.9);
  body.position.y = 0.1;
  const head = new THREE.Group();
  head.position.y = 0.22;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), red);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 4), beak);
  bk.rotation.x = Math.PI / 2 + 0.4;
  bk.position.set(0, -0.01, 0.07);
  head.add(hd, bk);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 4), blue);
  tail.position.set(0, -0.02, -0.08);
  tail.rotation.x = -2.4;
  const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.1), s < 0 ? blue : yellow); w.position.set(s * 0.075, 0.1, -0.01); g.add(w); return w; });
  g.add(body, head, tail);
  fuse(head);
  fuse(g, wings);
  named(g, 'ship-parrot');
  return { g, head, wings };
}

// --- the ship's cannon: a puff of smoke (and a splash out in the lagoon) as you drive by -------------
function cannonPuffs(ctx) {
  const puffM = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff3e0', emissiveIntensity: 0.35, transparent: true, opacity: 0, flatShading: true, roughness: 1, depthWrite: false });
  const flashM = new THREE.MeshStandardMaterial({ color: '#ffd36a', emissive: '#ffb347', emissiveIntensity: 3, transparent: true, opacity: 0, flatShading: true, depthWrite: false });
  const puffs = Array.from({ length: 7 }, (_, k) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 + (k % 3) * 0.035, 0), puffM); m.name = 'cannon-puff'; m.visible = false; ctx.group.add(m); return m; });
  const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), flashM);
  flash.name = 'cannon-flash';
  flash.visible = false;
  ctx.group.add(flash);
  const splashM = new THREE.MeshStandardMaterial({ color: '#d9fbff', transparent: true, opacity: 0, flatShading: true, depthWrite: false });
  const splash = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.35, 0.9, 7, 1, true), splashM);
  splash.name = 'cannon-splash';
  splash.visible = false;
  ctx.group.add(splash);
  return { puffs, flash, splash, puffM, flashM, splashM };
}

// --- an octopus in the lagoon, waving two tentacles --------------------------------------------------
function octopus(ctx, x, z, y) {
  const purple = mat('#b05ad9'), pink = mat('#ff9ad5');
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), purple);
  head.scale.set(1, 1.3, 1);
  g.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), mat('#ffffff'));
    eye.position.set(s * 0.16, 0.22, 0.33);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 3), mat('#2a2530'));
    pupil.position.set(s * 0.16, 0.22, 0.41);
    g.add(eye, pupil);
  }
  const arms = [-1, 1].map((s) => {
    let parent = g;
    const segs = [];
    for (let k = 0; k < 6; k++) {
      const seg = new THREE.Group();
      if (k === 0) seg.position.set(s * 0.45, 0.02, 0.1); else seg.position.y = 0.17;
      const r = 0.1 - k * 0.013;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 0.18, 6), purple);
      m.position.y = 0.09;
      const sucker = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 5, 3), pink);
      sucker.position.set(0, 0.09, r * 0.8);
      seg.add(m, sucker);
      parent.add(seg);
      segs.push(seg);
      parent = seg;
    }
    return { s, segs };
  });
  fuse(g);
  named(g, 'cave-octopus');
  ctx.group.add(g);
  ctx.ticks.push((t) => {
    g.position.y = y + Math.sin(t * 1.2) * 0.05;
    for (const a of arms) a.segs.forEach((seg, k) => {
      seg.rotation.z = a.s * (k === 0 ? -0.5 : 0) + a.s * Math.sin(t * 2.6 + k * 0.7 + (a.s > 0 ? 1.5 : 0)) * (0.18 + k * 0.05);
      seg.rotation.x = Math.sin(t * 1.7 + k * 0.5) * 0.12;
    });
  });
}

// --- crabs scuttling sideways on the shore -----------------------------------------------------------
function crabs(ctx, spots) {
  const shell = mat('#ff6a4a'), claw = mat('#ff8a5c'), eyeM = mat('#2a2530');
  const list = spots.map(([x, z, y, yaw, run], k) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), shell);
    b.scale.set(1.3, 0.8, 1);
    b.position.y = 0.06;
    g.add(b);
    const claws = [-1, 1].map((s) => { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), claw); c.scale.set(1, 0.7, 1.2); c.position.set(s * 0.18, 0.1, 0.1); g.add(c); return c; });
    for (const s of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 4), shell);
      stalk.position.set(s * 0.04, 0.16, 0.06);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 3), eyeM);
      eye.position.set(s * 0.04, 0.21, 0.06);
      g.add(stalk, eye);
      for (let j = 0; j < 3; j++) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), claw); leg.position.set(s * 0.17, 0.03, -0.05 + j * 0.06); leg.rotation.z = s * -0.5; g.add(leg); }
    }
    fuse(g, claws);
    named(g, 'cave-crab');
    g.rotation.y = yaw;
    ctx.group.add(g);
    return { g, claws, x, z, y, yaw, run, ph: k * 2.3 };
  });
  ctx.ticks.push((t) => list.forEach((c) => {
    // scuttle one way, stop, snap the claws, scuttle back
    const u = (t * 0.35 + c.ph) % 2, go = u < 0.7 ? u / 0.7 : u < 1 ? 1 : u < 1.7 ? 1 - (u - 1) / 0.7 : 0;
    const e = go * go * (3 - 2 * go), s = (e - 0.5) * c.run;
    c.g.position.set(c.x + Math.cos(c.yaw) * s, c.y + Math.abs(Math.sin(t * 24)) * 0.015 * (u % 1 < 0.7 ? 1 : 0), c.z - Math.sin(c.yaw) * s);
    const snap = Math.max(0, Math.sin(t * 9 + c.ph)) * (u % 1 >= 0.7 ? 1 : 0.2);
    c.claws.forEach((cl, k) => (cl.rotation.y = (k ? 1 : -1) * snap * 0.6));
  }));
}

// --- sparkles twinkling over the treasure ------------------------------------------------------------
function sparkles(ctx, b, y) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffe58a', emissiveIntensity: 2.6, flatShading: true });
  const list = [];
  for (let k = 0; k < 9; k++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), m);
    s.scale.set(0.5, 1.6, 0.5);
    s.name = 'treasure-sparkle';
    const a = k * 2.4, r = 0.5 + (k % 4) * 0.4;
    s.position.set(b.x - 0.4 + Math.cos(a) * r, y + 0.4 + (k % 3) * 0.25, b.z + Math.sin(a) * r);
    ctx.group.add(s);
    list.push({ s, ph: k * 1.37 });
  }
  ctx.ticks.push((t) => list.forEach(({ s, ph }) => {
    const k = Math.max(0, Math.sin(t * 2.2 + ph)) ** 6;
    s.scale.set(0.5 * k + 0.001, 1.6 * k + 0.001, 0.5 * k + 0.001);
    s.rotation.y = t * 2 + ph;
  }));
}

// B: the caverns by kind; ship: the pirate ship's group (before it's merged); cap: where the captain stands
export function buildCaveLife(ctx, { B, ship, shipL, wet, WATER_Y, torchSpots }) {
  const life = { wet, onFind: null };
  // on the ship (added before it's merged; only the named moving parts stay separate)
  const look = skeletonLookout();
  look.g.position.set(0, 0.8 + 3.02, 0.9);
  look.g.rotation.y = -Math.PI / 2 + 0.3; // (looking out towards the road)
  ship.add(look.g);
  const par = parrot();
  par.g.position.set(0.2, 1.43 + 0.95, -shipL / 2 + 0.55);
  ship.add(par.g);
  const can = cannonPuffs(ctx);
  // the middle cannon on the ship's open-water side (local +x: the ship's turned round, so that's
  // away from the road, where you can see the smoke over the water)
  const muzzle = new THREE.Vector3(1.9 / 2 + 0.38, 0.45, 0.2);
  ctx.ticks.push((t) => {
    const w = Math.sin(t * 7) * 0.9 + 0.4 * Math.sin(t * 3.1);
    look.arm.rotation.z = 2.4 + w * 0.45;
    par.head.rotation.y = Math.sin(t * 1.3) * 0.7;
    par.head.rotation.x = Math.max(0, Math.sin(t * 2.7)) * 0.4;
    const flap = Math.max(0, Math.sin(t * 0.8)) > 0.95 ? Math.sin(t * 30) * 0.6 : 0;
    par.wings[0].rotation.z = flap; par.wings[1].rotation.z = -flap;
  });

  life.chests = chests(ctx, life, torchSpots);
  bats(ctx, [
    [B.lagoon.x, B.lagoon.z, 2.6, 2.2], [B.lagoon.x + 0.5, B.lagoon.z - 2.5, 2.9, 1.4],
    [B.treasure.x, B.treasure.z, 2.4, 1.6], [B.camp.x, B.camp.z, 2.5, 1.5],
    [B.falls.x, B.falls.z, 2.6, 1.6], [B.falls.x - 0.6, B.falls.z + 0.4, 2.2, 1.1],
  ]);
  mushrooms(ctx, torchSpots);
  octopus(ctx, B.lagoon.x - 1.2, B.lagoon.z + 4.7, WATER_Y - 0.15);
  crabs(ctx, [
    [B.treasure.x + 0.6, B.treasure.z - 1.6, 0.98, 0.4, 1.4],
    [B.camp.x + 1.0, B.camp.z + 1.0, 0.98, 2.0, 1.2],
    [B.lagoon.x + 3.1, B.lagoon.z - 4.6, 0.98, 1.2, 1.0],
  ]);
  sparkles(ctx, B.treasure, 1.0);

  // the cannon: while you're near the ship it fires every few seconds (smoke, a flash, and a splash
  // out in the lagoon, well clear of the road)
  let fired = -9, near = false;
  const mw = new THREE.Vector3(), out = new THREE.Vector3();
  life.tick = (dt, car, driving, t) => {
    life.chests.tick(dt, car, driving);
    ship.updateMatrixWorld();
    mw.copy(muzzle).applyMatrix4(ship.matrixWorld);
    near = driving && Math.hypot(car.x - ship.position.x, car.z - ship.position.z) < 10;
    if (near && t - fired > 4.5) fired = t;
    const k = t - fired;
    const on = k >= 0 && k < 2.2;
    can.puffs.forEach((p, j) => {
      p.visible = on;
      if (!on) return;
      out.set(1, 0, 0).transformDirection(ship.matrixWorld);
      // (a little cloud of puffs, blown out of the muzzle, spreading and drifting up)
      const s = Math.min(1, k * 5) * (1 + k * 1.1), a = j * 2.4, sp = 0.12 + (j % 3) * 0.08;
      p.position.copy(mw).addScaledVector(out, 0.15 + (0.35 + (j % 4) * 0.12) * Math.min(1, k * 3) + k * 0.12);
      p.position.y += Math.sin(a) * sp * (1 + k) + k * 0.4;
      p.position.x += Math.cos(a) * sp * (1 + k) * Math.abs(out.z);
      p.position.z += Math.cos(a) * sp * (1 + k) * Math.abs(out.x);
      p.scale.setScalar(s);
    });
    can.puffM.opacity = on ? Math.max(0, 0.9 - k * 0.42) : 0;
    can.flash.visible = k >= 0 && k < 0.18;
    if (can.flash.visible) { can.flash.position.copy(mw).addScaledVector(out, 0.2); can.flash.scale.setScalar(1 + k * 6); can.flashM.opacity = 1 - k / 0.18; }
    // the splash: out in the lagoon, beyond the ship
    const sk = k - 0.5;
    can.splash.visible = sk >= 0 && sk < 0.9;
    if (can.splash.visible) {
      can.splash.position.set(B.lagoon.x - 3.0, WATER_Y + 0.3 * Math.sin(Math.min(1, sk / 0.9) * Math.PI), B.lagoon.z - 2.0);
      can.splash.scale.set(1 + sk * 1.2, 0.4 + Math.sin(Math.min(1, sk / 0.6) * Math.PI) * 1.1, 1 + sk * 1.2);
      can.splashM.opacity = Math.max(0, 0.9 - sk);
    }
  };
  return life;
}
