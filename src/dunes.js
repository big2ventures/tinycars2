import * as THREE from 'three';
import { P } from './palette.js';
import { DUNES, dunes, duneProfile, heightAt, nearestRoad, ROAD_W } from './terrain.js';
import { mat, shadowy, rng } from './props.js';
import { palm } from './jungle.js';
import { breakable } from './breakables.js';

// The dunes road's scenery (the road and its crests are in terrain.js): wind ripples on the crests,
// the oasis in the dip after the hop (a turquoise pool, palms, reeds, two camels and a little striped
// market tent with crates and lanterns), and the ruins where the little front mesa was: a sand-filled
// archway the road runs through, half-buried pillars, broken walls, a sphinx's head poking out of the
// sand, a toppled statue, pots, a lizard on a wall and a scarab trundling about. The pillars, walls,
// the arch, the sphinx and the statue are solid; the pots, crates and palms get knocked over and
// come back. Built into the desert canyon's context (desert.js).

const stoneM = mat('#ecc993'), stoneShade = mat('#d9ae76'), stoneDark = mat('#c5955f'), stoneTop = mat('#f6dcae');
const blueM = mat('#4f8fc8'), goldM = mat('#f2c14e'), eyeM = mat('#3a2a22'), whiteM = mat('#fffaf0');
const potM = [mat('#d9774a'), mat('#c8643c'), mat('#e2925a')], potDark = mat('#8c4a2c');
const crateM = mat('#c79058'), crateDark = mat('#9e6a3c');
const camelM = mat('#d9a86a'), camelDark = mat('#b98650'), camelHump = mat('#e2b679');
const reedM = [mat('#6fae4f'), mat('#86c25a'), mat('#5d9a45')], cattailM = mat('#8a5a34');
const tentRed = mat('#e8574a'), tentWhite = mat('#fff4e2'), tentPole = mat('#a8754d');
const lampGlow = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffa648', emissiveIntensity: 0.4, flatShading: true });
const glowDisc = new THREE.MeshBasicMaterial({ color: '#ffb664', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
const waterM = new THREE.MeshStandardMaterial({ color: '#3fd6cf', emissive: '#1aa6b0', emissiveIntensity: 0.12, roughness: 0.2, transparent: true, opacity: 0.88, flatShading: true });

// places kept clear of the desert's own cacti, rocks and spires (desert.js asks): round the oasis,
// the tent, the ruins, and the hop's landing
const ZONES = [[50.2, -43.4, 3.6], [49.0, -50.9, 2.0], [42.4, -44.6, 3.9], [45.5, -51.2, 2.0], [39.2, -47.6, 1.6], [44.6, -47.4, 3.2]];
export const duneClear = (x, z) => ZONES.some(([zx, zz, r]) => Math.hypot(x - zx, z - zz) < r) || (x > 46.5 && x < 57 && Math.abs(z + 47.25) < 3.0);

const roadD = (x, z) => nearestRoad(x, z).d - (ROAD_W / 2); // (how far past the road's edge, roughly)

// --- Wind ripples: thin wavy lines across each crest, parallel to its top --------------------------
function ripples(ctx) {
  const v = [], W = 0.035;
  for (const c of DUNES.crests) {
    const tL = c.L[0] + c.L[1], tR = c.R[0] + c.R[1];
    for (let s = -c.w1 + 0.5, k = 0; s < c.w2 - 0.3; s += 0.42, k++) {
      if (Math.abs(s) < 0.25) continue; // (not on the sharp top itself)
      let prev = null;
      for (let t = -tR + 0.3; t <= tL - 0.3; t += 0.22) {
        const fall = t > 0 ? smoothF(c.L[0] + c.L[1], c.L[0], t) : smoothF(c.R[0] + c.R[1], c.R[0], -t);
        const hgt = c.h * duneProfile(c, s) * fall;
        const ss = s + 0.035 * t * t + 0.09 * Math.sin(t * 1.6 + k * 1.3) + 0.04 * Math.sin(t * 4.1 + k);
        const x = c.x + c.ux * ss + c.nx * t, z = c.z + c.uz * ss + c.nz * t;
        const ok = hgt > 0.12 && roadD(x, z) > 0.15;
        if (!ok) { prev = null; continue; }
        const y = heightAt(x, z) + 0.022;
        const cur = [x, y, z];
        if (prev) {
          const ax = c.ux * W, az = c.uz * W;
          v.push(prev[0] - ax, prev[1], prev[2] - az, prev[0] + ax, prev[1], prev[2] + az, cur[0] + ax, cur[1], cur[2] + az);
          v.push(prev[0] - ax, prev[1], prev[2] - az, cur[0] + ax, cur[1], cur[2] + az, cur[0] - ax, cur[1], cur[2] - az);
        }
        prev = cur;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: P.duneRipple, roughness: 1, side: THREE.DoubleSide, flatShading: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  m.receiveShadow = true;
  ctx.group.add(m);
}
const smoothF = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// --- The oasis ------------------------------------------------------------------------------------
function reeds(rand) {
  const g = new THREE.Group();
  const n = 5 + Math.floor(rand() * 4);
  for (let k = 0; k < n; k++) {
    const h = 0.45 + rand() * 0.4, a = rand() * 6.28, d = rand() * 0.18;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.035, h, 4), reedM[k % 3]);
    b.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d);
    b.rotation.set((rand() - 0.5) * 0.35, 0, (rand() - 0.5) * 0.35);
    g.add(b);
    if (k % 3 === 0) {
      const ct = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 5), cattailM);
      ct.position.set(b.position.x, h + 0.02, b.position.z);
      g.add(ct);
    }
  }
  return g;
}
function camel(lying) {
  const g = new THREE.Group(), body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.42), camelM);
  torso.position.y = lying ? 0.28 : 0.86;
  const hump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), camelHump);
  hump.scale.set(1.25, 0.9, 1);
  hump.position.set(-0.05, torso.position.y + 0.26, 0);
  body.add(torso, hump);
  // the neck and head (the head nods as it chews)
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.18), camelM);
  neck.position.set(0.52, torso.position.y + 0.25, 0);
  neck.rotation.z = -0.35;
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.2), camelM);
  skull.position.x = 0.08;
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), camelDark);
  snout.position.set(0.26, -0.03, 0);
  const ear1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.05), camelDark);
  ear1.position.set(-0.04, 0.13, 0.07);
  const ear2 = ear1.clone(); ear2.position.z = -0.07;
  for (const sz of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), eyeM);
    e.position.set(0.12, 0.05, sz * 0.1);
    head.add(e);
  }
  head.add(skull, snout, ear1, ear2);
  head.position.set(0.68, torso.position.y + 0.55, 0);
  body.add(neck, head);
  if (!lying) {
    for (const [lx, lz] of [[0.34, 0.14], [0.34, -0.14], [-0.34, 0.14], [-0.34, -0.14]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.11), camelDark);
      leg.position.set(lx, 0.34, lz);
      g.add(leg);
    }
  } else {
    for (const sz of [-1, 1]) {
      const fold = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), camelDark);
      fold.position.set(0.1, 0.06, sz * 0.2);
      g.add(fold);
    }
  }
  // a little striped blanket on its back
  const rug = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.48), tentRed);
  rug.position.set(-0.32, torso.position.y + 0.22, 0);
  rug.rotation.z = 0.25;
  const rugStripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.49), goldM);
  rugStripe.position.copy(rug.position);
  rugStripe.rotation.z = 0.25;
  body.add(rug, rugStripe);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), camelDark);
  tail.position.set(-0.5, torso.position.y - 0.05, 0);
  tail.rotation.z = 0.3;
  body.add(tail);
  g.add(body);
  g.userData.head = head;
  return shadowy(g);
}
function tent() {
  const g = new THREE.Group();
  // a little striped market tent: a peaked roof in red and cream stripes, open at the front, on poles
  const W = 1.5, D = 1.2, H = 1.25;
  for (const [px, pz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, H, 5), tentPole);
    pole.position.set(px, H / 2, pz);
    g.add(pole);
  }
  const n = 6;
  for (let k = 0; k < n; k++) {
    const x0 = -W / 2 + (W / n) * k, w = W / n;
    for (const sd of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.005, 0.04, D * 0.62), k % 2 ? tentWhite : tentRed);
      panel.position.set(x0 + w / 2, H + 0.18, sd * D * 0.27);
      panel.rotation.x = sd * 0.55;
      g.add(panel);
    }
  }
  // the scalloped valance along the front, and the back wall
  for (let k = 0; k < 7; k++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 4), k % 2 ? tentWhite : tentRed);
    f.position.set(-W / 2 + 0.11 + k * ((W - 0.22) / 6), H - 0.04, D / 2 + 0.02);
    f.rotation.x = Math.PI;
    g.add(f);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.9, 0.04), tentWhite);
  back.position.set(0, H * 0.45, -D / 2);
  g.add(back);
  // the counter with fruit and jugs, and a flag on top
  const counter = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.45, 0.32), crateM);
  counter.position.set(0, 0.23, D / 2 - 0.2);
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.05, 0.36), crateDark);
  top.position.set(0, 0.47, D / 2 - 0.2);
  g.add(counter, top);
  const fruit = [mat('#ff9a3c'), mat('#ffd34d'), mat('#e8463a'), mat('#7cc46a')];
  for (let k = 0; k < 9; k++) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), fruit[k % 4]);
    f.position.set(-0.55 + k * 0.135, 0.55, D / 2 - 0.2 + ((k % 2) - 0.5) * 0.12);
    g.add(f);
  }
  const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 6), potM[0]);
  jug.position.set(0.55, 0.6, D / 2 - 0.28);
  g.add(jug);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), tentPole);
  mast.position.set(0, H + 0.62, 0);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.015), goldM);
  flag.position.set(0.17, H + 0.78, 0);
  g.add(mast, flag);
  g.userData.flag = flag;
  // a string of lanterns along the front
  const lamps = [];
  for (let k = 0; k < 4; k++) {
    const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), lampGlow);
    l.scale.y = 1.3;
    l.position.set(-W / 2 + 0.2 + k * ((W - 0.4) / 3), H - 0.22 - Math.sin((k / 3) * Math.PI) * 0.06, D / 2 + 0.05);
    g.add(l);
    lamps.push(l);
  }
  return shadowy(g);
}
function crate(rand) {
  const g = new THREE.Group();
  const s = 0.34 + rand() * 0.1;
  const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateM);
  b.position.y = s / 2;
  const band1 = new THREE.Mesh(new THREE.BoxGeometry(s + 0.01, 0.05, s + 0.01), crateDark);
  band1.position.y = s * 0.25;
  const band2 = band1.clone(); band2.position.y = s * 0.75;
  g.add(b, band1, band2);
  if (rand() < 0.6) {
    const fr = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat(rand() < 0.5 ? '#ff9a3c' : '#ffd34d'));
    fr.position.set(0.04, s + 0.05, -0.03);
    g.add(fr);
  }
  return shadowy(g);
}
// a lantern on a post (glowing at dusk), with a soft glow on the sand under it
function lanternPost(ctx, x, z) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.15, 5), tentPole);
  post.position.y = 0.57;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.04), tentPole);
  arm.position.set(0.12, 1.12, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 6), goldM);
  cap.position.set(0.24, 1.05, 0);
  const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lampGlow);
  l.scale.y = 1.35;
  l.position.set(0.24, 0.92, 0);
  g.add(post, arm, cap, l);
  const y = heightAt(x, z) - 0.04;
  g.position.set(x, y, z);
  ctx.group.add(shadowy(g));
  glowAt(ctx, x, z, 1.3);
  return g;
}
const discs = [];
function glowAt(ctx, x, z, r) {
  const d = new THREE.Mesh(new THREE.CircleGeometry(r, 14), glowDisc);
  d.rotation.x = -Math.PI / 2;
  d.position.set(x, heightAt(x, z) + 0.05, z);
  d.renderOrder = 2;
  d.userData.noInk = true;
  d.userData.live = true; // (kept out of the static merge: its glow changes with the time of day)
  ctx.group.add(d);
  discs.push(d);
}

function oasis(ctx, rand) {
  const W = DUNES.pool;
  // the water: just below the pool's rim, a turquoise disc that glints
  const rim = heightAt(W.x, W.z) + 0.3; // (a little way up the hollow's sides)
  const water = new THREE.Mesh(new THREE.CircleGeometry(W.r + 0.45, 16), waterM);
  water.rotation.x = -Math.PI / 2;
  water.position.set(W.x, rim - 0.1, W.z);
  water.receiveShadow = true;
  water.name = 'water';
  water.userData.live = true;
  ctx.group.add(water);
  const ring = new THREE.Mesh(new THREE.RingGeometry(W.r * 0.45, W.r * 0.52, 18), new THREE.MeshBasicMaterial({ color: '#c8fbf4', transparent: true, opacity: 0.5, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(W.x, rim - 0.085, W.z);
  ring.userData.live = true;
  ctx.group.add(ring);
  ctx.ticks.push((t) => {
    const u = (t * 0.35) % 1;
    ring.scale.setScalar(0.6 + u * 1.9);
    ring.material.opacity = 0.5 * (1 - u);
    waterM.emissiveIntensity = 0.12 + 0.05 * Math.sin(t * 1.7);
  });
  // reeds round the water's edge (more on the side away from the road)
  for (let k = 0; k < 9; k++) {
    const a = 0.4 + (k / 9) * Math.PI * 1.7 + rand() * 0.25, d = W.r + 0.05 + rand() * 0.25;
    const x = W.x + Math.cos(a) * d, z = W.z - Math.sin(a) * d;
    const rd = reeds(rand);
    rd.position.set(x, heightAt(x, z) - 0.05, z);
    ctx.group.add(rd);
  }
  // palms leaning over the water (they get knocked over and come back)
  for (const [x, z, s] of [[48.6, -42.3, 0.78], [52.2, -42.3, 0.9], [52.5, -44.45, 0.62], [47.5, -44.1, 0.66], [50.2, -41.5, 0.7]]) {
    const pm = palm(rand, s);
    pm.rotation.y = Math.atan2(-(W.z - z), W.x - x) + (rand() - 0.5) * 0.5; // (leaning towards the pool)
    pm.position.set(x, heightAt(x, z) - 0.05, z);
    ctx.group.add(pm);
    ctx.taken.push([x, z, 0.28]);
    breakable(ctx, pm, 'palm');
  }
  // two camels: one lying by the pool chewing, one standing in the shade of the palms
  const chew = [];
  for (const [x, z, yaw, lying] of [[46.8, -43.0, -0.2, true], [53.4, -43.0, 2.7, false]]) {
    const cm = camel(lying);
    cm.position.set(x, heightAt(x, z) - 0.03, z);
    cm.rotation.y = yaw;
    ctx.group.add(cm);
    ctx.taken.push([x, z, lying ? 0.5 : 0.55]);
    chew.push(cm.userData.head);
    cm.userData.head.userData.live = true;
  }
  ctx.ticks.push((t) => chew.forEach((h, k) => { h.rotation.z = -0.15 + 0.12 * Math.sin(t * (1.3 + k * 0.4) + k); h.rotation.y = 0.15 * Math.sin(t * 0.5 + k * 2); }));
  // the market tent, facing the road, with crates of fruit beside it and lanterns along the road
  {
    const x = 49.0, z = -50.9;
    const tn = tent();
    tn.position.set(x, heightAt(x, z) - 0.04, z);
    tn.rotation.y = 0.05; // (its open front faces north, onto the road)
    ctx.group.add(tn);
    ctx.taken.push([x, z, 0.85]);
    tn.userData.flag.userData.live = true;
    ctx.ticks.push((t) => { tn.userData.flag.rotation.y = 0.25 * Math.sin(t * 3.1); });
    glowAt(ctx, x, z + 0.8, 1.6);
    const light = new THREE.PointLight('#ffb070', 0, 6, 1.5);
    light.position.set(x, heightAt(x, z) + 1.3, z + 0.9);
    ctx.group.add(light);
    ctx.lights.push(light);
  }
  for (const [x, z] of [[47.55, -50.25], [50.55, -50.35], [50.85, -51.0]]) {
    const c = crate(rand);
    c.position.set(x, heightAt(x, z) - 0.02, z);
    c.rotation.y = rand() * 1.5;
    ctx.group.add(c);
    ctx.taken.push([x, z, 0.25]);
    breakable(ctx, c, 'stack');
  }
  for (const [x, z] of [[53.95, -44.5], [46.3, -50.0], [56.4, -49.4]]) lanternPost(ctx, x, z);
}

// --- The ruins ------------------------------------------------------------------------------------
// a column: a drum shaft in sections with a capital, buried to `sink` in the sand
function pillar(h, broken, rand) {
  const g = new THREE.Group();
  const r = 0.3, n = Math.max(1, Math.round(h / 0.5));
  for (let k = 0; k < n; k++) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r, h / n - 0.02, 8), k % 2 ? stoneM : stoneShade);
    d.position.set((rand() - 0.5) * 0.03, (h / n) * (k + 0.5), (rand() - 0.5) * 0.03);
    d.rotation.y = rand();
    g.add(d);
  }
  if (!broken) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.18, 0.78), stoneTop);
    cap.position.y = h + 0.09;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 0.95, 0.14, 8), stoneShade);
    ring.position.y = h - 0.04;
    g.add(cap, ring);
  } else {
    const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneShade);
    chip.position.set(0.1, h + 0.06, -0.05);
    chip.scale.y = 0.5;
    g.add(chip);
  }
  return g;
}
// a stretch of broken wall: blocks in courses, the top stepped down where it's crumbled
function wall(rand, len, h) {
  const g = new THREE.Group();
  const bw = 0.5, bh = 0.26, cols = Math.round(len / bw);
  for (let i = 0; i < cols; i++) {
    const top = h * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + 0.6))) * (i === 0 || i === cols - 1 ? 0.6 : 1);
    const rows = Math.max(1, Math.round(top / bh));
    for (let j = 0; j < rows; j++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.03, bh - 0.025, 0.42), (i + j) % 3 === 0 ? stoneShade : (i + j) % 3 === 1 ? stoneM : stoneTop);
      b.position.set(-len / 2 + bw * (i + 0.5) + ((j % 2) - 0.5) * 0.06, bh * (j + 0.5), (rand() - 0.5) * 0.03);
      b.rotation.y = (rand() - 0.5) * 0.06;
      g.add(b);
    }
  }
  // a fallen block or two at its foot
  for (let k = 0; k < 2; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.36), stoneShade);
    b.position.set((rand() - 0.5) * len, 0.1, 0.45 + rand() * 0.2);
    b.rotation.set(0.1, rand() * 2, 0.15);
    g.add(b);
  }
  return g;
}
// the archway over the road: two square piers and a lintel with a carved frieze, a corner broken off
function archway(span, h) {
  const g = new THREE.Group();
  for (const sd of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.7, h, 0.75), sd < 0 ? stoneM : stoneShade);
    pier.position.set(sd * span / 2, h / 2, 0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.3, 0.9), stoneDark);
    base.position.set(sd * span / 2, 0.1, 0);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.92), stoneTop);
    capital.position.set(sd * span / 2, h - 0.08, 0);
    g.add(pier, base, capital);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(span + 0.9, 0.5, 0.8), stoneM);
  lintel.position.set(0.12, h + 0.25, 0);
  g.add(lintel);
  // (a corner of it broken off, lying in the sand)
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.82), stoneShade);
  gap.position.set(-span / 2 - 0.25, h + 0.32, 0);
  gap.rotation.z = 0.5;
  gap.scale.set(0.6, 0.6, 1);
  g.add(gap);
  // the frieze: a band of blue and gold along both faces, with a sun disc in the middle
  for (const f of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.1, 0.02), blueM);
    band.position.set(0.12, h + 0.33, f * 0.41);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.05, 0.02), goldM);
    band2.position.set(0.12, h + 0.18, f * 0.41);
    const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 10), goldM);
    sun.rotation.x = Math.PI / 2;
    sun.position.set(0.12, h + 0.26, f * 0.415);
    for (const wsd of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.02), goldM);
      wing.position.set(0.12 + wsd * 0.36, h + 0.28, f * 0.415);
      wing.rotation.z = wsd * -0.12;
      g.add(wing);
    }
    g.add(band, band2, sun);
  }
  return g;
}
// the sphinx's head, looking out over the road with a calm little smile: striped headdress, big eyes
function sphinx() {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.85), stoneM);
  face.position.y = 0.6;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.0, 0.95), blueM);
  cloth.position.set(0, 0.72, -0.12);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 1.0), blueM);
  top.position.set(0, 1.25, -0.08);
  g.add(cloth, top, face);
  // gold stripes down the headdress's sides
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.9, 0.1), goldM);
    st.position.set(sd * 0.63, 0.7, 0.18 - k * 0.3);
    g.add(st);
  }
  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.06), goldM);
  brow.position.set(0, 1.12, 0.42);
  g.add(brow);
  const cobra = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), goldM);
  cobra.position.set(0, 1.28, 0.43);
  g.add(cobra);
  for (const sd of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.03), whiteM);
    eye.position.set(sd * 0.22, 0.82, 0.435);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.03), eyeM);
    pupil.position.set(sd * 0.22 + 0.02, 0.81, 0.45);
    const liner = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.03), eyeM);
    liner.position.set(sd * 0.24, 0.9, 0.445);
    g.add(eye, pupil, liner);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.12), stoneShade);
  nose.position.set(0, 0.62, 0.47);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 3, 8, Math.PI), eyeM);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.42, 0.435);
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.12), blueM);
  beard.position.set(0, 0.1, 0.36);
  g.add(nose, smile, beard);
  return g;
}
// a toppled statue: a little standing figure lying on its back in the sand, its base beside it
function toppledStatue() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.42), stoneM);
  body.position.set(0, 0.16, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.34), stoneM);
  head.position.set(0.76, 0.2, 0);
  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.3), blueM);
  hat.position.set(0.97, 0.21, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), stoneShade);
  arm.position.set(0.1, 0.36, 0.14);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), stoneDark);
  base.position.set(-1.05, 0.12, 0.2);
  base.rotation.set(0.12, 0.3, 0.08);
  const feet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.42), stoneShade);
  feet.position.set(-0.68, 0.2, 0);
  g.add(body, head, hat, arm, base, feet);
  g.rotation.z = 0.04;
  return g;
}
function pot(rand) {
  const g = new THREE.Group(), m = potM[Math.floor(rand() * 3)];
  const s = 0.75 + rand() * 0.45;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 7, 5), m);
  belly.scale.y = 0.9;
  belly.position.y = 0.18 * s;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.11 * s, 0.14 * s, 7), m);
  neck.position.y = 0.38 * s;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.085 * s, 0.022 * s, 3, 8), potDark);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.45 * s;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.205 * s, 0.205 * s, 0.04 * s, 7), potDark);
  stripe.position.y = 0.22 * s;
  g.add(belly, neck, lip, stripe);
  return shadowy(g);
}
function lizard() {
  const g = new THREE.Group(), m = mat('#7cc46a'), d = mat('#5fae5a');
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.09), m);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.08), m);
  head.position.x = 0.17;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 4), d);
  tail.rotation.z = Math.PI / 2;
  tail.position.x = -0.26;
  for (const [lx, lz] of [[0.08, 0.07], [0.08, -0.07], [-0.08, 0.07], [-0.08, -0.07]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.07), d);
    leg.position.set(lx, -0.02, lz);
    g.add(leg);
  }
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 3), eyeM); e.position.set(0.2, 0.03, sd * 0.035); g.add(e); }
  g.add(body, head, tail);
  g.userData.tail = tail;
  return g;
}
function scarab() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), mat('#2f7fa0', { roughness: 0.35, metalness: 0.3 }));
  shell.scale.set(1.25, 0.6, 1);
  shell.position.y = 0.035;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.05), eyeM);
  head.position.set(0.075, 0.03, 0);
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), mat('#c59b5f'));
  ball.position.set(0.15, 0.06, 0);
  g.add(shell, head, ball);
  g.userData.ball = ball;
  return g;
}

function ruins(ctx, rand) {
  // the archway the road runs through, over the second crest (its sand drifted in under it)
  {
    const c = DUNES.crests[1], span = 5.2, yaw = Math.atan2(-c.uz, c.ux) + Math.PI / 2;
    const feet = [-1, 1].map((sd) => [c.x + c.nx * sd * span / 2, c.z + c.nz * sd * span / 2]);
    const y = Math.min(...feet.map(([x, z]) => heightAt(x, z))) - 0.45; // (half buried)
    const a = archway(span, 2.95);
    a.position.set(c.x, y, c.z);
    a.rotation.y = yaw;
    ctx.group.add(shadowy(a));
    for (const [x, z] of feet) ctx.taken.push([x, z, 0.5]);
  }
  // half-buried pillars round about, some still with their capitals
  for (const [x, z, h, broken] of [[46.05, -43.75, 1.6, false], [43.9, -43.0, 1.1, true], [38.35, -47.9, 1.3, false], [45.4, -41.9, 0.7, true], [40.0, -42.9, 0.9, true]]) {
    const pl = pillar(h, broken, rand);
    pl.position.set(x, heightAt(x, z) - 0.3, z);
    ctx.group.add(shadowy(pl));
    ctx.taken.push([x, z, 0.38]);
  }
  // broken walls
  for (const [x, z, yaw, len, h] of [[44.6, -44.0, 0.05, 2.0, 0.9], [39.0, -45.45, 1.25, 1.6, 0.75]]) {
    const wl = wall(rand, len, h);
    wl.position.set(x, heightAt(x, z) - 0.12, z);
    wl.rotation.y = yaw;
    ctx.group.add(shadowy(wl));
    // (solid along its length)
    const ux = Math.cos(yaw), uz = -Math.sin(yaw);
    for (let s = -len / 2 + 0.3; s <= len / 2 - 0.3 + 1e-6; s += 0.45) ctx.taken.push([x + ux * s, z + uz * s, 0.3]);
  }
  // the sphinx's head, in its heap of sand, looking out at the road
  {
    const [x, z] = DUNES.mounds[0];
    const s = sphinx();
    s.position.set(x, heightAt(x, z) - 0.35, z);
    s.rotation.y = Math.atan2(44.0 - x, -47.6 - z); // (its face, +z, towards the archway)
    s.scale.setScalar(1.05);
    ctx.group.add(shadowy(s));
    ctx.taken.push([x, z, 0.85]);
  }
  // the toppled statue on the inside of the bend
  {
    const x = 45.7, z = -51.35;
    const st = toppledStatue();
    st.position.set(x, heightAt(x, z) - 0.12, z);
    st.rotation.y = 0.6;
    ctx.group.add(shadowy(st));
    const ux = Math.cos(0.6), uz = -Math.sin(0.6);
    for (const s of [-0.95, -0.3, 0.35, 0.85]) ctx.taken.push([x + ux * s, z + uz * s, 0.32]);
  }
  // pots scattered about (they get knocked over and come back)
  for (const [x, z] of [[46.9, -44.6], [42.7, -45.6], [43.4, -45.25], [45.9, -50.0], [43.5, -51.4], [40.3, -46.6], [39.0, -50.4]]) {
    if (roadD(x, z) < 0.55) continue;
    const p = pot(rand);
    p.position.set(x, heightAt(x, z) - 0.04, z);
    p.rotation.y = rand() * 6;
    ctx.group.add(p);
    ctx.taken.push([x, z, 0.22]);
    breakable(ctx, p, 'stack');
  }
  // a lizard sunning itself on the wall, flicking its tail, and a scarab rolling its ball of sand
  {
    const lz = lizard(), x = 44.75, z = -44.0;
    lz.position.set(x, heightAt(x, z) - 0.12 + 0.9 * 0.96 + 0.02, z - 0.02);
    lz.rotation.y = 0.3;
    lz.userData.live = true;
    ctx.group.add(lz);
    const sc = scarab();
    sc.userData.live = true;
    ctx.group.add(sc);
    const C = [42.3, -46.0];
    ctx.ticks.push((t) => {
      lz.userData.tail.rotation.y = 0.5 * Math.sin(t * 2.3) * (Math.sin(t * 0.4) > 0.3 ? 1 : 0.1);
      lz.rotation.y = 0.3 + 0.2 * Math.sin(t * 0.21);
      const a = t * 0.35, x2 = C[0] + Math.cos(a) * 0.55, z2 = C[1] + Math.sin(a) * 0.3;
      sc.position.set(x2, heightAt(x2, z2), z2);
      sc.rotation.y = -a - Math.PI / 2 + Math.PI;
      sc.userData.ball.rotation.z = -t * 3;
    });
  }
}

export function buildDunes(ctx) {
  const rand = rng(4242);
  ripples(ctx);
  oasis(ctx, rand);
  ruins(ctx, rand);
  void dunes;
  return {
    // the lanterns glow at dusk, and their light pools on the sand
    setTime(t) {
      lampGlow.emissiveIntensity = 0.4 + 2.2 * t;
      glowDisc.opacity = 0.32 * t;
      for (const d of discs) d.visible = t > 0.02;
    },
  };
}
