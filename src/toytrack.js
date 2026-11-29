import * as THREE from 'three';
import { mat, shadowy } from './props.js';
import { DESK, TRACK_START } from './desk.js';

// The bright orange plastic toy track from the desk to the floor. It is clamped to the desk's
// right edge where the paper road ends and drops down a long steep ramp straight at the bed
// (so you catch its glow across the room), swings round through a battery booster with two
// spinning foam wheels, sweeps back past the front of the desk through a big loop-the-loop,
// spirals down at the left of the room and lands on the rug next to the sleeping cat.
// While on it, the car rides on rails (drive.js), so the loop always works.
//
// Built in desk coordinates (x across, z towards the front, y = 0 on the desktop).

const FLOOR = -3 - DESK.top;
const TOP = 0.07; // track floor height on the desk
const BASE = -9.7; // height of the booster and the loop
const TZ = TRACK_START.z; // the track leaves the desk along this line, heading +x
const LOOP = { x: 16, r: 3.4, z: 16.2, shift: 2.9 }; // heading -x, drifting towards the room as it goes round
const SPIRAL = { x: -21, z: 21.5, r: 3.2, turns: 1.5, y0: -9.9, y1: FLOOR + 0.22 };
// the landing: off the bottom of the spiral, heading +x across the rug
export const LANDING = { x: SPIRAL.x + 5.6, z: SPIRAL.z + SPIRAL.r, y: FLOOR + 0.22 };
export const TRACK_W = 2.64; // inside width
const WALL = 0.45, THICK = 0.18;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const orange = mat('#ff7a1a', { roughness: 0.4 });
const orangeDark = mat('#e2600c', { roughness: 0.45 });
const white = mat('#fbf4e6', { roughness: 0.5 });

// --- The path --------------------------------------------------------------------------------
// Each generator adds points {p, tag, c} (c = the loop centre, so the track's "up" can turn inwards).
function buildPath() {
  const pts = [];
  const add = (p, tag, c = null) => pts.push({ p, tag, c });
  const line = (a, b, tag, n = 20) => { for (let k = 0; k <= n; k++) add(a.clone().lerp(b, k / n), tag); };
  const arc = (cx, cz, r, a0, a1, y0, y1, tag, n = 40) => {
    for (let k = 0; k <= n; k++) {
      const t = k / n, a = a0 + (a1 - a0) * t;
      add(V(cx + Math.cos(a) * r, y0 + (y1 - y0) * (t * t * (3 - 2 * t)), cz + Math.sin(a) * r), tag);
    }
  };
  // 1. on the desk, under the clamps, and out over the right edge
  const E = DESK.w / 2;
  line(V(TRACK_START.x, TOP, TZ), V(E, TOP, TZ), 'start');
  // 2. the long steep drop, straight at the bed across the room
  const drop = new THREE.CatmullRomCurve3([[0, TOP], [1.7, -0.35], [3.3, -2.6], [7.1, -7.4], [9.5, -9.35], [11.4, BASE]]
    .map(([dx, y]) => V(E + dx, y, TZ)), false, 'centripetal');
  drop.getPoints(80).forEach((p) => add(p, 'drop'));
  // 3. swing round to the right, through the booster, and right again to face back across the room
  const X1 = E + 11.4, R = 4;
  arc(X1, TZ + R, R, -Math.PI / 2, 0, BASE, BASE, 'bend');
  line(V(X1 + R, BASE, TZ + R), V(X1 + R, BASE, TZ + R + 5), 'boost', 30);
  arc(X1, TZ + R + 5, R, 0, Math.PI / 2, BASE, BASE, 'bend', 40);
  line(V(X1, BASE, LOOP.z), V(LOOP.x, BASE, LOOP.z), 'lead', 40);
  // 4. the loop-the-loop, shifting sideways a little so the track passes beside itself
  for (let k = 0; k <= 160; k++) {
    const f = (k / 160) * Math.PI * 2;
    const z = LOOP.z + (LOOP.shift * (f - Math.sin(f))) / (Math.PI * 2);
    add(V(LOOP.x - LOOP.r * Math.sin(f), BASE + LOOP.r * (1 - Math.cos(f)), z), 'loop', V(LOOP.x, BASE + LOOP.r, z));
  }
  const zl = LOOP.z + LOOP.shift;
  // 5. a long swoopy run past the front of the desk to the left of the room
  const sweep = new THREE.CatmullRomCurve3([
    [LOOP.x, BASE, zl], [10, BASE, zl + 0.3], [4, BASE + 0.2, zl + 1.4], [-2, BASE + 0.1, zl - 0.2], [-8, BASE, zl + 0.9],
    [-13.5, SPIRAL.y0 + 0.05, SPIRAL.z - SPIRAL.r + 0.2], [SPIRAL.x, SPIRAL.y0, SPIRAL.z - SPIRAL.r],
  ].map(([x, y, z]) => V(x, y, z)), false, 'centripetal');
  sweep.getPoints(160).forEach((p) => add(p, 'after'));
  // 6. spiral down (1.5 turns), coming out heading +x
  const turns = SPIRAL.turns * Math.PI * 2, ns = 200;
  for (let k = 0; k <= ns; k++) {
    const t = k / ns, a = -Math.PI / 2 - turns * t;
    add(V(SPIRAL.x + Math.cos(a) * SPIRAL.r, SPIRAL.y0 + (SPIRAL.y1 - SPIRAL.y0) * t, SPIRAL.z + Math.sin(a) * SPIRAL.r), 'spiral');
  }
  // 7. the landing ramp, flat on the rug beside the cat
  line(V(SPIRAL.x, SPIRAL.y1, LANDING.z), V(LANDING.x, LANDING.y, LANDING.z), 'land', 30);
  return pts;
}

// Resample evenly (about 0.1 apart) and work out a frame for each sample:
// T along the track, U the track's "up" (towards the centre inside the loop), B sideways.
function frames(raw) {
  const out = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) {
      const d = raw[i].p.distanceTo(raw[i - 1].p);
      if (d < 1e-4) continue;
      acc += d;
    }
    out.push({ ...raw[i], s: acc });
  }
  const total = acc, n = Math.round(total / 0.1);
  const samples = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * total;
    while (j < out.length - 2 && out[j + 1].s < s) j++;
    const a = out[j], b = out[j + 1], f = (s - a.s) / (b.s - a.s || 1);
    samples.push({ s, p: a.p.clone().lerp(b.p, f), tag: f < 0.5 ? a.tag : b.tag, c: a.c && b.c ? a.c.clone().lerp(b.c, f) : null });
  }
  const up = V(0, 1, 0);
  samples.forEach((q, i) => {
    const a = samples[Math.max(0, i - 1)].p, b = samples[Math.min(samples.length - 1, i + 1)].p;
    q.T = b.clone().sub(a).normalize();
    const want = q.c ? q.c.clone().sub(q.p) : up.clone();
    q.U = want.sub(q.T.clone().multiplyScalar(want.dot(q.T))).normalize();
    q.B = q.T.clone().cross(q.U).normalize(); // points to the car's left
  });
  return { samples, length: total };
}

// --- Meshes ----------------------------------------------------------------------------------
// U-channel cross-section (sideways, up)
const PROFILE = [
  [-TRACK_W / 2, 0], [TRACK_W / 2, 0], [TRACK_W / 2, WALL], [TRACK_W / 2 + 0.16, WALL],
  [TRACK_W / 2 + 0.16, -THICK], [-TRACK_W / 2 - 0.16, -THICK], [-TRACK_W / 2 - 0.16, WALL], [-TRACK_W / 2, WALL],
];

function extrude(samples, i0, i1, scale = 1, material = orange) {
  const v = [];
  const at = (q, [b, u]) => q.p.clone().addScaledVector(q.B, b * scale).addScaledVector(q.U, u * scale - (scale - 1) * 0.1);
  for (let i = i0; i < i1; i++) {
    const q0 = samples[i], q1 = samples[i + 1];
    for (let k = 0; k < PROFILE.length; k++) {
      const a = PROFILE[k], b = PROFILE[(k + 1) % PROFILE.length];
      const p0 = at(q0, a), p1 = at(q0, b), p2 = at(q1, b), p3 = at(q1, a);
      v.push(...p0.toArray(), ...p2.toArray(), ...p1.toArray(), ...p0.toArray(), ...p3.toArray(), ...p2.toArray());
    }
  }
  // end caps
  [[i0, false], [i1, true]].forEach(([i, flip]) => {
    const q = samples[i];
    const c = at(q, [0, WALL / 2]);
    for (let k = 0; k < PROFILE.length; k++) {
      const a = at(q, PROFILE[k]), b = at(q, PROFILE[(k + 1) % PROFILE.length]);
      v.push(...c.toArray(), ...(flip ? b : a).toArray(), ...(flip ? a : b).toArray());
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.receiveShadow = true;
  m.material.side = THREE.DoubleSide;
  return m;
}

// lay the track as separate snap-together pieces, with a chunky collar and tabs at each joint
function trackPieces(group, samples) {
  const PIECE = 40; // samples, about 4 units
  for (let i = 0; i < samples.length - 1; i += PIECE) {
    const j = Math.min(samples.length - 1, i + PIECE);
    group.add(extrude(samples, i + (i ? 1 : 0), j));
    if (j < samples.length - 1) {
      group.add(extrude(samples, j - 2, j + 2, 1.1, orangeDark)); // the joint collar
      const q = samples[j];
      [1, -1].forEach((side) => {
        const tab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.16), white);
        tab.position.copy(q.p).addScaledVector(q.B, side * (TRACK_W / 2 + 0.3)).addScaledVector(q.U, 0.12);
        tab.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(q.T, q.U, q.B));
        tab.castShadow = true;
        group.add(tab);
      });
    }
  }
}

// stands from the floor up to the track wherever it is up in the air
function stands(group, samples, footprints) {
  const post = mat('#fbf4e6'), foot = mat('#ff7a1a');
  const put = (q, h) => {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, h, 8), post);
    p.position.y = h / 2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.22, 10), foot);
    base.position.y = 0.11;
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, TRACK_W + 0.5), foot);
    cradle.position.y = h;
    cradle.rotation.y = Math.atan2(-q.T.z, q.T.x);
    g.add(p, base, cradle);
    g.position.set(q.p.x, FLOOR, q.p.z);
    group.add(shadowy(g));
    footprints.push([q.p.x, q.p.z, 0.8]);
  };
  let last = -99;
  samples.forEach((q) => {
    if (q.tag === 'loop' || q.tag === 'spiral' || q.tag === 'start' || q.tag === 'land') return;
    const h = q.p.y - THICK - FLOOR;
    if (h < 1.2 || q.s - last < 4.2) return;
    if (q.tag === 'drop' && q.p.y > -1.5) return; // the clamp holds the top
    put(q, h);
    last = q.s;
  });
  // the loop sits on two stands, one each side of its bottom
  samples.filter((q) => q.tag === 'loop').filter((q, i, a) => i === 3 || i === a.length - 4).forEach((q) => put(q, q.p.y - THICK - FLOOR));
  // the spiral winds round a tall centre post, with arms out to the track
  const height = SPIRAL.y0 - FLOOR;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, height + 0.5, 10), post);
  col.position.set(SPIRAL.x, FLOOR + (height + 0.5) / 2, SPIRAL.z);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), foot);
  cap.position.set(SPIRAL.x, SPIRAL.y0 + 0.6, SPIRAL.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.3, 12), foot);
  base.position.set(SPIRAL.x, FLOOR + 0.15, SPIRAL.z);
  group.add(shadowy(col), shadowy(cap), shadowy(base));
  footprints.push([SPIRAL.x, SPIRAL.z, 1.3]);
  samples.filter((q) => q.tag === 'spiral').forEach((q, i) => {
    if (i % 45 !== 20) return;
    const out = V(q.p.x - SPIRAL.x, 0, q.p.z - SPIRAL.z);
    const len = out.length() - TRACK_W / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.3), post);
    arm.position.set(SPIRAL.x + (out.x / out.length()) * len / 2, q.p.y - THICK - 0.1, SPIRAL.z + (out.z / out.length()) * len / 2);
    arm.rotation.y = Math.atan2(-out.z, out.x);
    group.add(shadowy(arm));
  });
}

// a chunky toy clamp gripping the desk's right edge, pressing on the track's side ears
// (built against an edge along +z, then turned to face +x)
function clamp(z) {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  outer.add(g);
  const body = mat('#8b70d9', { roughness: 0.5 }), metal = mat('#c9cbd6', { roughness: 0.35, metalness: 0.4 }), red = mat('#e45a4c');
  const edge = DESK.w / 2;
  const box = (sx, sy, sz, m, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(px, py, pz); g.add(b); return b; };
  box(0.7, 2.6, 0.5, body, 0, -0.35, edge + 0.3); // the spine of the C, in front of the edge
  box(0.7, 0.45, 2.0, body, 0, 0.75, edge - 0.6); // top jaw, over the desk
  box(0.7, 0.45, 2.0, body, 0, -1.45, edge - 0.6); // bottom jaw, under the desk
  box(0.9, 0.16, 1.0, metal, 0, 0.45, edge - 1.0); // pad pressing on the track's ear
  // screw with a T handle under the bottom jaw
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), metal);
  screw.position.set(0, -1.85, edge - 1.0);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 8), red);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, -2.6, edge - 1.0);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 10), metal);
  pad.position.set(0, -1.12, edge - 1.0);
  g.add(screw, handle, pad);
  outer.rotation.y = Math.PI / 2; // local +z (out from the edge) now points +x
  outer.position.z = z;
  return shadowy(outer);
}

// the battery booster: two spinning foam wheels either side of the track
function booster(samples) {
  const g = new THREE.Group();
  const qs = samples.filter((q) => q.tag === 'boost');
  const q = qs[Math.floor(qs.length * 0.55)];
  const foam = mat('#c6ee5a', { roughness: 1 }), dark = mat('#3a3f4a'), blue = mat('#4f8fe0'), gold = mat('#f2c14e', { metalness: 0.3, roughness: 0.4 });
  const wheels = [];
  [1, -1].forEach((side) => {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.7, 12), foam);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.75, 8), dark);
    // grooves so you can see it spin
    for (let k = 0; k < 6; k++) {
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.3), mat('#9ccf3a'));
      const a = (k / 6) * Math.PI * 2;
      groove.position.set(Math.cos(a) * 0.86, 0, Math.sin(a) * 0.86);
      groove.rotation.y = -a;
      w.add(groove);
    }
    w.add(tyre, hub);
    w.position.copy(q.p).addScaledVector(q.B, side * (TRACK_W / 2 + 0.75)).addScaledVector(q.U, 0.42);
    g.add(w);
    wheels.push(w);
  });
  // housing arching over the track, with a battery pack on top
  const housing = new THREE.Group();
  const span = TRACK_W + 3.6;
  [span / 2, -span / 2].forEach((z) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.35), mat('#ffd35a'));
    side.position.set(0, 0.6, z);
    housing.add(side);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, span + 0.35), mat('#ffd35a')); // a narrow bridge, so you can see the wheels spin
  roof.position.y = 1.85;
  housing.add(roof);
  [-0.2, 0.42].forEach((x, n) => {
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 10), blue);
    cell.rotation.x = Math.PI / 2;
    cell.position.set(x, 2.35, 0);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.15, 8), gold);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(x, 2.35, 0.92);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.5, 10), gold);
    band.rotation.x = Math.PI / 2;
    band.position.set(x, 2.35, 0.55);
    housing.add(cell, tip, band);
  });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.08), new THREE.MeshStandardMaterial({ color: '#7dff9a', emissive: '#4dff7a', emissiveIntensity: 1.5 }));
  led.position.set(0.7, 1.85, span / 2 + 0.2);
  led.userData.noInk = true;
  housing.add(led);
  housing.position.copy(q.p);
  housing.rotation.y = Math.atan2(-q.T.z, q.T.x);
  g.add(housing);
  shadowy(g);
  return { group: g, wheels };
}

// under the desk: a toy bin full of odds and ends, and a backpack dropped on the floor beside it
function underDesk(footprints) {
  const g = new THREE.Group();
  // the toy bin, an open plastic tub
  const bin = new THREE.Group();
  const tub = mat('#4f8fe0', { roughness: 0.5 }), rim = mat('#3a74c4');
  const W = 5.2, D = 3.6, H = 2.6;
  const box = (sx, sy, sz, m, x, y, z, parent = bin) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); parent.add(b); return b; };
  box(W, 0.2, D, tub, 0, 0.1, 0);
  box(W, H, 0.2, tub, 0, H / 2, D / 2 - 0.1); box(W, H, 0.2, tub, 0, H / 2, -D / 2 + 0.1);
  box(0.2, H, D, tub, W / 2 - 0.1, H / 2, 0); box(0.2, H, D, tub, -W / 2 + 0.1, H / 2, 0);
  box(W + 0.3, 0.22, 0.4, rim, 0, H, D / 2); box(W + 0.3, 0.22, 0.4, rim, 0, H, -D / 2);
  box(0.4, 0.22, D, rim, W / 2, H, 0); box(0.4, 0.22, D, rim, -W / 2, H, 0);
  // toys poking out of the top
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), mat('#ffd35a'));
  ball.position.set(-1.4, H - 0.1, 0.3);
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat('#e4503f'));
  block.position.set(0.6, H - 0.2, -0.4);
  block.rotation.set(0.3, 0.6, 0.2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.2, 6, 12), mat('#5fae5a'));
  ring.position.set(1.7, H + 0.1, 0.6);
  ring.rotation.set(1.1, 0, 0.4);
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), mat('#8b70d9'));
  wand.position.set(-0.3, H + 0.6, 0.9);
  wand.rotation.set(0.5, 0, -0.6);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mat('#ffd35a'));
  star.position.set(-1.2, H + 1.9, 1.6);
  bin.add(ball, block, ring, wand, star);
  bin.position.set(-5.4, FLOOR, -2.4);
  bin.rotation.y = 0.12;
  g.add(bin);
  footprints.push([-5.4, -2.4, 3.2]);

  // the backpack, dropped on its back with a strap trailing out across the floor
  const pack = new THREE.Group();
  const blue = mat('#3fb5a6'), strapM = mat('#2b6f8a'), yellow = mat('#ffd35a');
  box(3.2, 1.6, 3.6, blue, 0, 0.8, 0, pack);
  box(2.4, 0.5, 1.5, mat('#5fd0c0'), 0, 1.75, 0.6, pack); // front pocket
  box(3.3, 0.7, 1.1, mat('#34a596'), 0, 1.05, -1.6, pack); // the flap
  box(0.3, 0.2, 0.12, yellow, 0.9, 2.02, 1.36, pack); // zip pull
  const strap = new THREE.Group();
  [[0, 0], [0.9, 0.25], [1.8, 0.1], [2.7, -0.3], [3.5, -0.1]].forEach(([x, z], k) => {
    const link = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.5), strapM);
    link.position.set(x, 0.06, z);
    link.rotation.y = k * 0.25 - 0.3;
    strap.add(link);
  });
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.62), yellow);
  buckle.position.set(4.1, 0.09, -0.1);
  strap.add(buckle);
  strap.position.set(1.6, 0, 1.0);
  pack.add(strap);
  pack.position.set(5.6, FLOOR, 3.4);
  pack.rotation.y = -0.5;
  g.add(pack);
  footprints.push([5.6, 3.4, 2.4]);
  shadowy(g);
  return { group: g };
}

export function buildToyTrack() {
  const group = new THREE.Group();
  const footprints = []; // desk coordinates
  const { samples, length } = frames(buildPath());
  trackPieces(group, samples);
  stands(group, samples, footprints);
  // side ears on the first piece for the clamps to press on
  [1, -1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.0), orange);
    ear.position.set(DESK.w / 2 - 1.0, TOP + 0.3, TZ + side * (TRACK_W / 2 + 0.6));
    group.add(shadowy(ear));
    group.add(clamp(TZ + side * (TRACK_W / 2 + 0.65)));
  });
  const boost = booster(samples);
  group.add(boost.group);
  group.add(underDesk(footprints).group);

  // in world coordinates for driving
  const W = (p) => V(p.x + DESK.x, p.y + DESK.top, p.z + DESK.z);
  const world = samples.map((q) => ({ s: q.s, p: W(q.p), T: q.T, U: q.U, B: q.B, tag: q.tag }));
  const range = (tag) => {
    const qs = world.filter((q) => q.tag === tag);
    return [qs[0].s, qs[qs.length - 1].s];
  };
  let spin = 0, kick = 0;
  return {
    group,
    samples: world,
    length,
    footprints: footprints.map(([x, z, r]) => [x + DESK.x, z + DESK.z, r]),
    localFootprints: footprints,
    boost: range('boost'),
    loop: range('loop'),
    drop: range('drop'),
    spiral: range('spiral'),
    // frame at distance s along the track
    at(s) {
      const f = Math.max(0, Math.min(world.length - 1, (s / length) * (world.length - 1)));
      const i = Math.floor(f), j = Math.min(world.length - 1, i + 1), t = f - i;
      const a = world[i], b = world[j];
      return {
        p: a.p.clone().lerp(b.p, t), T: a.T.clone().lerp(b.T, t).normalize(),
        U: a.U.clone().lerp(b.U, t).normalize(), B: a.B.clone().lerp(b.B, t).normalize(), tag: a.tag,
      };
    },
    // does the car drive onto the track here? (from the end of the paper road, heading +x)
    entry(x, z, yaw) {
      const lx = x - DESK.x, lz = z - DESK.z;
      if (Math.abs(lz - TZ) > 1.5 || lx < TRACK_START.x - 0.3 || lx > TRACK_START.x + 1.0) return null;
      if (Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw))) > 1.1) return null;
      return { s: Math.max(0, lx - TRACK_START.x), lateral: -(lz - TZ) }; // B, the car's left, is -z here
    },
    // the booster's wheels spin, faster for a moment after a car goes through
    tick(dt, boosted) {
      if (boosted) kick = 1;
      kick = Math.max(0, kick - dt * 0.6);
      spin += dt * (6 + kick * 30);
      boost.wheels.forEach((w, k) => (w.rotation.y = (k ? -1 : 1) * spin));
    },
  };
}

