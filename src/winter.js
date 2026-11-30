import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from './palette.js';
import { ROAD_W, summit, SNOW_ROAD, KICK, kickAt, heightAt, nearestRoad, snowLine } from './terrain.js';
import { mat, glow, shadowy, makeContext } from './props.js';
import { snowman } from './snow.js';
import { signTex } from './sky.js';
import { mergeGroup } from './bake.js';

// Winter flair along the outside snow road (the road round the snowy mountain and down below its
// corner; the mountain itself, its peaks, the chalet's ledge and the cave are left as they are):
// lanterns along the road, a little ski jump on the long straight down the west side, a short
// tunnel of blue ice crystals, a chairlift up the east face with skiers and a snowboarder coming
// down, a cocoa stand on stilts beside the S-curves, snowmen, a yeti peeking out from behind a
// boulder, a harmless puff of avalanche behind the car, the northern lights at dusk, and where the
// snow gives way to the jungle, icicles and the first flowers.

const R = summit;
const N = R.length;
const at = (i) => R[Math.max(0, Math.min(N - 1, i))];
const nearIx = (x, z, a = 0, b = N) => { let k = a, bd = Infinity; for (let i = a; i < b; i++) { const p = R[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; k = i; } } return k; };
const beside = (p, side, off) => [p.x + p.nx * side * off, p.z + p.nz * side * off];
const yawOf = (p) => Math.atan2(-p.tz, p.tx);
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// (a spot beside the road, clear of every road: nothing here may stand where a car can drive)
const offRoad = (x, z, r) => nearestRoad(x, z).d > ROAD_W / 2 + r;

const M = {
  post: mat(P.chaletDark),
  wood: mat(P.chaletWood),
  snow: mat(P.snowLit, { roughness: 0.9 }),
  shade: mat(P.snowShade, { roughness: 0.9 }),
  metal: mat('#8a96a8', { roughness: 0.5 }),
  red: mat('#e4574c'),
  blue: mat('#3b7bdb'),
  cream: mat('#fff4e2'),
  mug: mat('#f2f2f6', { roughness: 0.5 }),
  cocoa: mat('#6b3b22'),
  fur: mat('#f4f8ff', { roughness: 1 }),
  face: mat('#9fb6d6'),
  dark: mat('#2c3440'),
  stem: mat('#5aa04a'),
};
const iceGlass = new THREE.MeshStandardMaterial({ color: P.ice, emissive: '#6fcaff', emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.78, flatShading: true, depthWrite: false });
const iceLight = new THREE.MeshStandardMaterial({ color: P.iceLine, emissive: '#9fe0ff', emissiveIntensity: 0.3, roughness: 0.15, transparent: true, opacity: 0.85, flatShading: true, depthWrite: false });

// --- lanterns: a dark post with a little glowing lantern under a cap of snow, all along the road --
function lantern() {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.15, 6), M.post);
  post.position.y = 0.57;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), M.post);
  arm.position.set(0.15, 1.12, 0);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.2, 0.17), glow.lantern);
  lamp.position.set(0.28, 0.97, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 4), M.post);
  cap.position.set(0.28, 1.13, 0);
  cap.rotation.y = Math.PI / 4;
  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.08, 6), M.snow);
  snowCap.position.set(0.28, 1.2, 0);
  const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 4), iceLightSolid);
  icicle.rotation.x = Math.PI;
  icicle.position.set(0.2, 1.02, 0.05);
  g.add(post, arm, lamp, cap, snowCap, icicle);
  return shadowy(g);
}
const iceLightSolid = mat(P.iceLine, { roughness: 0.3 });
function lanterns(ctx) {
  const { iS, iT } = SNOW_ROAD;
  let side = 1;
  for (let i = iS + 40; i < iT + 30; i += 44) {
    side = -side;
    for (const sd of [side, -side]) {
      const p = at(i), off = p.hw + 0.75;
      const [x, z] = beside(p, sd, off);
      if (!offRoad(x, z, 0.45) || ctx.near(x, z, 1.2)) continue;
      // (not over the ski jump or in the ice tunnel)
      if (Math.abs(i - ctx.kickI) < 40 || (i > ctx.tunnel[0] - 8 && i < ctx.tunnel[1] + 8)) break;
      const l = lantern();
      l.position.set(x, Math.max(heightAt(x, z), p.y) - 0.02, z);
      l.rotation.y = Math.atan2(sd * p.nz, -sd * p.nx); // (the lantern hangs out over the road)
      ctx.group.add(l);
      ctx.spots.push([x, z, 0.4]);
      break;
    }
  }
}

// --- the ski jump: a wedge of packed snow with blue edges, a striped lip and flags, and the
// landing marked out on the road below it, with soft snow bales along its sides --------------------
function skiJump(ctx) {
  const K = KICK;
  const pt = (s, t, up = 0) => {
    const x = K.ox + K.ux * s - K.uz * t, z = K.oz + K.uz * s + K.ux * t;
    return [x, heightAt(x, z) + kickAt(x, z) * up + 0.03, z];
  };
  const pos = [], push = (...v) => v.forEach((q) => pos.push(...q));
  const S = 8, W = K.w;
  for (let k = 0; k < S; k++) {
    const s0 = K.up0 + (-K.up0 * k) / S, s1 = K.up0 + (-K.up0 * (k + 1)) / S;
    const sIn = (s) => Math.min(-0.001, s);
    const a = pt(sIn(s0), -W + 0.01, 1), b = pt(sIn(s0), W - 0.01, 1), c = pt(sIn(s1), W - 0.01, 1), d = pt(sIn(s1), -W + 0.01, 1);
    push(a, c, b, a, d, c);
    // its sides, down to the road
    for (const t of [-W + 0.01, W - 0.01]) {
      const u0 = pt(sIn(s0), t, 1), u1 = pt(sIn(s1), t, 1), l0 = pt(sIn(s0), t, 0), l1 = pt(sIn(s1), t, 0);
      if (t < 0) push(l0, u1, u0, l0, l1, u1); else push(l0, u0, u1, l0, u1, l1);
    }
  }
  // its face at the lip
  {
    const a = pt(-0.001, -W + 0.01, 1), b = pt(-0.001, W - 0.01, 1), c = pt(-0.001, W - 0.01, 0), d = pt(-0.001, -W + 0.01, 0);
    push(a, b, c, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const wedge = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: P.snowLit, flatShading: true, roughness: 0.85, side: THREE.DoubleSide }));
  wedge.receiveShadow = true;
  ctx.group.add(wedge);
  // blue rails along its edges and a red and white striped lip
  const yaw = Math.atan2(-K.uz, K.ux);
  for (const t of [-W, W]) {
    const [x0, y0, z0] = pt(K.up0, t, 1), [x1, y1, z1] = pt(-0.02, t, 1);
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.1), M.blue);
    rail.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2);
    rail.rotation.set(0, yaw, Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)), 'YXZ');
    ctx.group.add(rail);
  }
  for (let k = 0; k < 6; k++) {
    const t = -W + (2 * W * (k + 0.5)) / 6, [x, y, z] = pt(-0.06, t, 1);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, (2 * W) / 6), k % 2 ? M.red : M.cream);
    b.position.set(x, y + 0.02, z);
    b.rotation.y = yaw;
    ctx.group.add(b);
  }
  // the landing: blue marks across the road, and soft snow bales along both sides
  const p0 = at(ctx.kickI);
  for (const s of [2.2, 3.2, 4.2]) {
    const [x, y, z] = pt(s, 0, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 1.6), M.blue);
    m.position.set(x, y + 0.01, z);
    m.rotation.y = yaw;
    ctx.group.add(m);
  }
  for (let k = -1; k < 6; k++) {
    for (const sd of [1, -1]) {
      const p = at(ctx.kickI + k * 10), [x, z] = beside(p, sd, p.hw + 0.55);
      if (!offRoad(x, z, 0.2)) continue;
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.5, 8), k % 2 ? M.snow : M.shade);
      bale.rotation.set(Math.PI / 2, 0, 0);
      bale.rotation.y = yawOf(p);
      bale.rotation.order = 'YXZ';
      bale.position.set(x, Math.max(heightAt(x, z), p.y) + 0.22, z);
      ctx.group.add(shadowy(bale));
    }
  }
  // flags either side of the lip, and a sign on the mountain side before it
  for (const sd of [1, -1]) {
    const [x, z] = beside(p0, sd, p0.hw + 0.7);
    const y = Math.max(heightAt(x, z), p0.y);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.7, 5), M.post);
    pole.position.set(x, y + 0.85, z);
    const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.36, 0), new THREE.Vector3(0.55, -0.18, 0)]), sd > 0 ? M.red : M.blue);
    flag.geometry.computeVertexNormals();
    flag.material = flag.material.clone();
    flag.material.side = THREE.DoubleSide;
    flag.position.set(x, y + 1.68, z);
    flag.rotation.y = yawOf(p0) + Math.PI;
    ctx.group.add(shadowy(pole), flag);
  }
  {
    const p = at(ctx.kickI - 45), [x, z] = beside(p, 1, p.hw + 0.9);
    const y = Math.max(heightAt(x, z), p.y);
    const face = new THREE.MeshStandardMaterial({ map: signTex(['SKI JUMP', 'take it fast ↑'], 1.5, 0.75, { bg: '#f4fbff', fg: '#2f6fc9', edge: '#e4574c' }), roughness: 0.6 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 0.08), [M.post, M.post, M.post, M.post, face, M.post]);
    board.position.set(x, y + 1.15, z);
    board.rotation.y = yawOf(p) - Math.PI / 2; // (facing the cars coming down the hill)
    const legs = [-0.55, 0.55].map((o) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), M.post); l.position.set(x + p.tx * o, y + 0.42, z + p.tz * o); return l; });
    ctx.group.add(shadowy(board), ...legs.map(shadowy));
  }
}

// --- the ice tunnel: arches of blue crystals over the road, on the straight down the west side ----
function iceTunnel(ctx) {
  const [a, b] = ctx.tunnel;
  const geos = [], light = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const add = (list, geo, pos, dir) => { q.setFromUnitVectors(up, dir); m4.compose(pos, q, one); geo.applyMatrix4(m4); list.push(geo.toNonIndexed()); };
  let k = 0;
  for (let i = a; i <= b; i += 9, k++) {
    const p = at(i), rad = p.hw + 0.5, H = 2.45 + 0.2 * Math.sin(k * 1.7);
    const n = new THREE.Vector3(p.nx, 0, p.nz), tan = new THREE.Vector3(p.tx, 0, p.tz);
    const base = p.y + 0.05;
    const arc = (ang, grow = 0) => new THREE.Vector3(p.x, base, p.z).addScaledVector(n, Math.cos(ang) * (rad + grow)).addScaledVector(up, Math.sin(ang) * (H + grow));
    // the rib itself: a thick band of ice, a little lumpy
    const pts = [];
    for (let j = 0; j <= 16; j++) pts.push(arc((j / 16) * Math.PI, 0.05 * Math.sin(j * 2.1 + k)));
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.17, 6);
    geos.push(tube.toNonIndexed());
    // short crystals standing up out of it, and a few icicles hanging under it
    for (let j = 1; j < 9; j++) {
      const ang = (j / 9) * Math.PI;
      const c = arc(ang);
      const out = new THREE.Vector3().addScaledVector(n, Math.cos(ang) * H).addScaledVector(up, Math.sin(ang) * rad).normalize();
      out.addScaledVector(tan, Math.sin(j * 2.3 + k) * 0.4).normalize();
      const len = 0.35 + 0.3 * Math.abs(Math.sin(j * 1.9 + k * 0.7));
      const geo = new THREE.CylinderGeometry(0, 0.12, len, 6);
      geo.translate(0, len / 2 + 0.05, 0);
      add(j % 2 ? light : geos, geo, c, out);
      if (j > 2 && j < 7 && (j + k) % 2) {
        const l = 0.18 + 0.12 * Math.abs(Math.cos(j + k));
        const ic = new THREE.CylinderGeometry(0, 0.05, l, 5);
        ic.translate(0, l / 2 + 0.1, 0);
        add(light, ic, c, out.clone().negate());
      }
    }
    // a cluster of crystals at each foot
    for (const sd of [1, -1]) {
      for (let c = 0; c < 3; c++) {
        const off = rad + 0.15 + 0.22 * c, x = p.x + p.nx * sd * off + p.tx * (c - 1) * 0.3, z = p.z + p.nz * sd * off + p.tz * (c - 1) * 0.3;
        const len = 0.45 + 0.35 * (((c * 7 + k) % 3) / 2);
        const geo = new THREE.CylinderGeometry(0, 0.13, len, 6);
        geo.translate(0, len / 2, 0);
        add(c % 2 ? geos : light, geo, new THREE.Vector3(x, Math.max(heightAt(x, z), p.y) - 0.05, z), new THREE.Vector3(p.nx * sd * 0.35, 1, p.nz * sd * 0.35).normalize());
      }
    }
  }
  for (const [list, m] of [[geos, iceGlass], [light, iceLight]]) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false), m);
    mesh.userData.live = true;
    ctx.live.add(mesh);
  }
}

// --- the chairlift: from a little station at the mountain's north-east foot up its east face to a
// station high on the shoulder, on three towers, its chairs going round ---------------------------
function chairlift(ctx) {
  const B = { x: -14.3, z: -64.2 }, T = { x: -21.0, z: -66.3 };
  B.y = heightAt(B.x, B.z); T.y = heightAt(T.x, T.z);
  const dx = T.x - B.x, dz = T.z - B.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, vx = -uz, vz = ux;
  const yaw = Math.atan2(-uz, ux);
  const station = (S, top) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.4), M.wood);
    base.position.y = 0.45;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.7), M.post);
    roof.position.y = 1.0;
    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.1, 1.74), M.snow);
    roofSnow.position.y = 1.11;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.4, 6), M.metal);
    mast.position.set(top ? -0.3 : 0.3, 1.8, 0);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12), M.red);
    wheel.position.set(top ? -0.3 : 0.3, 2.45, 0);
    g.add(base, roof, roofSnow, mast, wheel);
    g.position.set(S.x, S.y - 0.15, S.z);
    g.rotation.y = yaw;
    ctx.group.add(shadowy(g));
    return S.y - 0.15 + 2.45;
  };
  const yB = station(B, false), yT = station(T, true);
  // towers, tall enough that the chairs clear the slope everywhere
  const stops = [{ f: 0, y: yB }];
  for (const f of [0.28, 0.55, 0.8]) {
    const x = B.x + dx * f, z = B.z + dz * f, g = heightAt(x, z);
    const y = Math.max(g + 2.6, yB + (yT - yB) * f + 0.3);
    stops.push({ f, y });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, y - g + 0.3, 6), M.metal);
    pole.position.set(x, (g - 0.3 + y) / 2, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 1.2), M.metal);
    arm.position.set(x, y + 0.02, z);
    arm.rotation.y = yaw;
    ctx.group.add(shadowy(pole), shadowy(arm));
  }
  stops.push({ f: 1, y: yT });
  const cableY = (f) => {
    for (let k = 0; k < stops.length - 1; k++) {
      const a = stops[k], b = stops[k + 1];
      if (f <= b.f) { const u = (f - a.f) / (b.f - a.f); return a.y + (b.y - a.y) * u - 0.18 * Math.sin(Math.PI * u); }
    }
    return yT;
  };
  // the two cables
  for (const sd of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 40; k++) { const f = k / 40; pts.push(new THREE.Vector3(B.x + dx * f + vx * sd * 0.55, cableY(f), B.z + dz * f + vz * sd * 0.55)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.022, 4), M.dark);
    ctx.group.add(tube);
  }
  // the chairs: up one side, down the other, a few of them with someone riding
  const chair = (rider, k) => {
    const g = new THREE.Group();
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), M.dark);
    hanger.position.y = -0.45;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.5), k % 2 ? M.blue : M.red);
    seat.position.set(0, -0.9, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.5), k % 2 ? M.blue : M.red);
    back.position.set(-0.17, -0.75, 0);
    g.add(hanger, seat, back);
    if (rider) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.2), [M.red, M.blue, mat('#f2b134'), mat('#7a5cc9')][k % 4]);
      body.position.set(-0.06, -0.72, 0);
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), mat('#f0c9a8'));
      head.position.set(-0.06, -0.5, 0);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.12, 6), M.red);
      hat.position.set(-0.06, -0.4, 0);
      const skis = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.05), M.dark);
      skis.position.set(0.12, -1.05, 0);
      skis.rotation.z = -0.3;
      g.add(body, head, hat, skis);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.live = true; } });
    g.userData.live = true;
    ctx.live.add(g);
    return g;
  };
  const chairs = [];
  for (let k = 0; k < 10; k++) chairs.push({ g: chair(k % 3 !== 2 && k < 7, k), u: k / 10 });
  ctx.ticks.push((t) => {
    for (const c of chairs) {
      const u = (c.u + t * 0.018) % 1; // (round the loop: up the right-hand cable, down the left)
      const upHill = u < 0.5, f = upHill ? u * 2 : 2 - u * 2, sd = upHill ? 1 : -1;
      const y = cableY(f);
      c.g.position.set(B.x + dx * f + vx * sd * 0.55, y, B.z + dz * f + vz * sd * 0.55);
      c.g.rotation.y = yaw + (upHill ? 0 : Math.PI);
      c.g.rotation.z = Math.sin(t * 1.7 + c.u * 9) * 0.05;
    }
  });
  ctx.spots.push([B.x, B.z, 1.2], [T.x, T.z, 1.2]);
  ctx.lift = { B, T };
}

// --- skiers and a snowboarder, sliding down the snow in long S-turns, then back up again (by lift) --
function figure(kind, col) {
  const g = new THREE.Group();
  const jacket = mat(col);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.2), jacket);
  body.position.y = 0.42;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.16), M.dark);
  legs.position.y = 0.19;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), mat('#f0c9a8'));
  head.position.y = 0.62;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.13, 6), M.cream);
  hat.position.y = 0.72;
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.14), mat('#ffb84a', { emissive: '#ff9a2a', emissiveIntensity: 0.3 }));
  goggles.position.set(0.07, 0.64, 0);
  g.add(body, legs, head, hat, goggles);
  if (kind === 'ski') {
    for (const s of [-1, 1]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.05), M.red);
      ski.position.set(0.05, 0.03, s * 0.06);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 4), M.dark);
      pole.position.set(-0.08, 0.3, s * 0.16);
      pole.rotation.z = 0.5;
      g.add(ski, pole);
    }
  } else {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.7), mat('#f2b134'));
    board.position.y = 0.03;
    g.add(board);
    g.children.forEach((o) => { if (o !== board) o.rotation.y = 0; });
    body.rotation.y = Math.PI / 2 * 0.15;
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.live = true; } });
  g.userData.live = true;
  return g;
}
function skiers(ctx) {
  const runs = [
    { kind: 'ski', col: '#e4574c', pts: [[-20.4, -66.9], [-19.4, -64.6], [-18.2, -67.3], [-17.0, -64.9], [-15.9, -66.0]], sp: 0.16, ph: 0 },
    { kind: 'ski', col: '#3b7bdb', pts: [[-20.6, -65.6], [-19.0, -67.4], [-18.0, -64.8], [-16.8, -66.9], [-15.8, -65.2]], sp: 0.14, ph: 0.45 },
    { kind: 'board', col: '#7a5cc9', pts: [[-27.2, -55.0], [-28.6, -57.4], [-27.6, -59.6], [-29.4, -61.6], [-28.6, -63.8], [-30.2, -65.4]], sp: 0.12, ph: 0.2 },
  ];
  const list = runs.map((r) => {
    const curve = new THREE.CatmullRomCurve3(r.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const g = figure(r.kind, r.col);
    ctx.live.add(g);
    return { ...r, curve, g };
  });
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  ctx.ticks.push((t) => {
    for (const r of list) {
      const u = (t * r.sp + r.ph) % 1.15; // (a pause at the bottom, gone, before the next run)
      const f = Math.min(1, u);
      r.curve.getPointAt(f, v);
      r.curve.getTangentAt(f, d);
      r.g.visible = u < 1.0 && u > 0.01;
      r.g.position.set(v.x, heightAt(v.x, v.z) + 0.02, v.z);
      r.g.rotation.order = 'YXZ';
      r.g.rotation.y = Math.atan2(-d.z, d.x) + (r.kind === 'board' ? Math.PI / 2 : 0);
      // (leaning into each turn)
      const ahead = new THREE.Vector3();
      r.curve.getTangentAt(Math.min(1, f + 0.02), ahead);
      const turn = d.x * ahead.z - d.z * ahead.x;
      r.g.rotation.z = Math.max(-0.5, Math.min(0.5, turn * 12)) * (r.kind === 'board' ? 0 : 1);
      r.g.rotation.x = r.kind === 'board' ? Math.max(-0.5, Math.min(0.5, turn * 12)) : 0;
    }
  });
}

// --- a cocoa stand on stilts beside the S-curves: a striped awning, a big mug with steam -----------
function cocoaStand(ctx) {
  // (the best flat-ish spot beside the S-curves, on the outside of a bend)
  const { iT } = SNOW_ROAD;
  let best = null;
  for (let i = iT - 140; i < iT - 20; i += 4) {
    for (const sd of [1, -1]) {
      const p = at(i), off = p.hw + 1.25;
      const [x, z] = beside(p, sd, off);
      if (!offRoad(x, z, 0.95) || ctx.near(x, z, 1.4) || x < -11.2) continue;
      const drop = p.y - heightAt(x, z);
      const score = Math.abs(drop - 0.6) + (p.kap > 0.2 ? 0 : 0.6);
      if (!best || score < best.score) best = { i, sd, x, z, y: p.y, score, p };
    }
  }
  if (!best) return;
  const { x, z, y, p, sd } = best;
  const g = new THREE.Group();
  // a deck on stilts, level with the road
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 1.3), M.wood);
  deck.position.y = 0;
  g.add(deck);
  const low = Math.min(...[[-0.75, -0.55], [0.75, -0.55], [-0.75, 0.55], [0.75, 0.55]].map(([a, b]) => heightAt(x + Math.cos(yawOf(p)) * a, z - Math.sin(yawOf(p)) * a + b)));
  for (const [a, b] of [[-0.75, -0.55], [0.75, -0.55], [-0.75, 0.55], [0.75, 0.55]]) {
    const h = Math.max(0.3, y - low + 0.6);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.1), M.post);
    leg.position.set(a, -h / 2, b);
    g.add(leg);
  }
  // the kiosk: a counter, a back wall, posts and a red and white striped awning with snow on it
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.35), M.wood);
  counter.position.set(0, 0.32, -0.2);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.45), M.cream);
  top.position.set(0, 0.62, -0.2);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.08), M.post);
  wall.position.set(0, 0.6, 0.5);
  g.add(counter, top, wall);
  for (const [a, b] of [[-0.62, -0.38], [0.62, -0.38]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.07), M.post);
    post.position.set(a, 0.67, b);
    g.add(post);
  }
  for (let k = 0; k < 6; k++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.5 / 6, 0.06, 1.05), k % 2 ? M.red : M.cream);
    s.position.set(-0.75 + (k + 0.5) * (1.5 / 6), 1.37, 0.05);
    s.rotation.x = 0.28;
    g.add(s);
  }
  const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.9), M.snow);
  awningSnow.position.set(0, 1.45, 0.12);
  awningSnow.rotation.x = 0.28;
  g.add(awningSnow);
  // the big mug on the roof, and little mugs on the counter
  const bigMug = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.42, 10), M.mug);
  bigMug.position.set(0.15, 1.75, 0.2);
  const cocoa = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 10), M.cocoa);
  cocoa.position.set(0.15, 1.95, 0.2);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 5, 8), M.mug);
  handle.position.set(0.42, 1.75, 0.2);
  const marsh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.09), M.cream);
  marsh.position.set(0.1, 1.98, 0.18);
  g.add(bigMug, cocoa, handle, marsh);
  for (const a of [-0.4, 0.05, 0.4]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.11, 8), a > 0 ? M.red : M.mug);
    m.position.set(a, 0.7, -0.25);
    g.add(m);
  }
  // a sign: COCOA
  const face = new THREE.MeshStandardMaterial({ map: signTex(['HOT COCOA'], 1.2, 0.3, { bg: '#fff4e2', fg: '#8a3b22', edge: '#e4574c' }), roughness: 0.6 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.05), [M.post, M.post, M.post, M.post, face, M.post]);
  sign.position.set(0, 1.08, -0.42);
  g.add(sign);
  // a little string of warm lights along the awning's edge
  for (let k = 0; k < 7; k++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), glow.lantern);
    b.position.set(-0.66 + k * 0.22, 1.2 - 0.04 * Math.sin((k / 6) * Math.PI), -0.4);
    g.add(b);
  }
  // facing the road (its counter towards it)
  g.position.set(x, y + 0.02, z);
  g.rotation.y = Math.atan2(sd * p.nz, -sd * p.nx) + Math.PI / 2;
  ctx.group.add(shadowy(g));
  ctx.spots.push([x, z, 1.1]);
  // steam rising off the big mug
  const steamM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false });
  const puffs = [];
  g.updateMatrixWorld(true);
  const src = new THREE.Vector3(0.15, 2.0, 0.2).applyMatrix4(g.matrixWorld);
  for (let k = 0; k < 4; k++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), steamM.clone());
    s.userData.live = true;
    ctx.live.add(s);
    puffs.push(s);
  }
  ctx.ticks.push((t) => {
    puffs.forEach((s, k) => {
      const u = (t * 0.35 + k / 4) % 1;
      s.position.set(src.x + Math.sin(t * 1.3 + k) * 0.08 * u, src.y + u * 0.8, src.z + Math.cos(t + k) * 0.06 * u);
      s.scale.setScalar(0.6 + u * 1.4);
      s.material.opacity = 0.55 * (1 - u);
    });
  });
}

// --- snowmen along the road ---------------------------------------------------------------------
function snowmen(ctx) {
  const { iS, iT } = SNOW_ROAD;
  const want = [iS + 70, Math.round(iS + (iT - iS) * 0.36), Math.round(iS + (iT - iS) * 0.62), iT - 70];
  const scarves = ['#e4574c', '#3b7bdb', '#f2b134', '#7a5cc9'];
  want.forEach((i0, k) => {
    for (let d = 0; d < 60; d += 4) {
      const i = i0 + d, p = at(i);
      let done = false;
      for (const sd of [1, -1]) {
        const [x, z] = beside(p, sd, p.hw + 1.15);
        const y = heightAt(x, z);
        if (!offRoad(x, z, 0.6) || ctx.near(x, z, 1.0) || Math.abs(y - p.y) > 0.9 || (i > ctx.tunnel[0] - 15 && i < ctx.tunnel[1] + 15) || Math.abs(i - ctx.kickI) < 50) continue;
        const sm = snowman();
        sm.scale.setScalar(0.85 + 0.1 * k);
        sm.traverse((o) => { if (o.isMesh && o.material.color?.getHexString() === 'e4574c') o.material = mat(scarves[k]); });
        sm.position.set(x, Math.max(y, p.y) - 0.04, z);
        sm.rotation.y = Math.atan2(-sd * p.nz, sd * p.nx) - Math.PI / 2 + 0.3; // (watching the road)
        ctx.group.add(sm);
        ctx.spots.push([x, z, 0.6]);
        done = true;
        break;
      }
      if (done) break;
    }
  });
}

// --- the yeti: hides behind a big snowy boulder above the road behind the mountain, and pops up
// to wave as a car goes by ----------------------------------------------------------------------
function yeti(ctx) {
  // (beside the road above the S-curves, where it runs along the top of a bank: it hides below the
  // road's edge and pops up over it, beside a snowy boulder)
  const { iT } = SNOW_ROAD;
  let i = iT - 150, sd = 1, bestS = Infinity;
  for (let k = iT - 230; k <= iT - 90; k += 3) for (const s of [1, -1]) {
    const q = at(k), [x, z] = beside(q, s, q.hw + 1.7);
    if (!offRoad(x, z, 0.7) || ctx.near(x, z, 1.2)) continue;
    const drop = q.y - heightAt(x, z), sc = Math.abs(drop - 1.6) + q.kap * 2;
    if (sc < bestS) { bestS = sc; i = k; sd = s; }
  }
  const p = at(i);
  const [rx0, rz0] = beside(at(i + 14), sd, at(i + 14).hw + 1.3);
  const rx = rx0, rz = rz0;
  const ry = heightAt(rx, rz);
  const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), mat(P.snowRock[1]));
  boulder.scale.set(1.2, 0.9, 1);
  boulder.position.set(rx, ry + 0.4, rz);
  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), M.snow);
  cap.scale.set(1.15, 0.45, 0.95);
  cap.position.set(rx, ry + 0.95, rz);
  ctx.group.add(shadowy(boulder), shadowy(cap));
  ctx.spots.push([rx, rz, 1.0]);
  // the yeti, a little further up behind it
  const [yx, yz] = beside(p, sd, p.hw + 1.75);
  const yy = p.y + 0.05;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), M.fur);
  body.scale.set(1, 1.2, 0.9);
  body.position.y = 0.6;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), M.fur);
  head.position.y = 1.35;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.face);
  face.rotation.x = Math.PI / 2;
  face.scale.set(1, 1, 0.6);
  face.position.set(0, 1.3, 0.26);
  const eyeM = mat('#ffffff', { roughness: 0.4 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeM);
    eye.position.set(s * 0.1, 1.38, 0.37);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), M.dark);
    pupil.position.set(s * 0.1, 1.38, 0.43);
    g.add(eye, pupil);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 4, 8, Math.PI), M.dark);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, 1.24, 0.4);
  g.add(body, head, face, mouth);
  const arm = new THREE.Group();
  const armM = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.65, 6), M.fur);
  armM.position.y = 0.3;
  arm.add(armM);
  arm.position.set(0.5, 0.95, 0);
  g.add(arm);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.live = true; } });
  g.userData.live = true;
  g.name = 'yeti';
  // (facing the road)
  const faceYaw = Math.atan2(-sd * p.nx, -sd * p.nz);
  g.rotation.y = faceYaw;
  ctx.live.add(g);
  const hide = yy - 1.9, show = yy - 0.55;
  g.position.set(yx, hide, yz);
  let up = 0, timer = 0, cool = 0;
  ctx.life.push((dt, car) => {
    const d = Math.hypot(car.x - p.x, car.z - p.z);
    cool -= dt;
    if (d < 7 && cool <= 0 && timer <= 0) { timer = 3.2; cool = 9; }
    timer -= dt;
    const want = timer > 0 ? 1 : 0;
    up += (want - up) * Math.min(1, dt * (want ? 5 : 3));
    g.position.y = hide + (show - hide) * up;
    g.visible = up > 0.02;
    g.rotation.z = Math.sin(timer * 3) * 0.1 * up;
    arm.rotation.z = up > 0.6 ? 2.2 + Math.sin(timer * 9) * 0.5 : 0.3;
  });
}

// --- a harmless avalanche: when a car has gone by below the slope, a tumble of snow pours down
// behind it, onto the bank at the side of the road, and puffs out -------------------------------
function avalanche(ctx) {
  const i = nearIx(-26.8, -79.9, SNOW_ROAD.iS, SNOW_ROAD.iT), p = at(i);
  const sd = heightAt(...beside(p, 1, p.hw + 3)) > heightAt(...beside(p, -1, p.hw + 3)) ? 1 : -1;
  const [bx, bz] = beside(p, sd, p.hw + 0.9);
  const [ux, uz] = beside(p, sd, p.hw + 4.2);
  const COUNT = 46;
  const balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0), mat(P.snowLit, { roughness: 1, emissive: '#e4eef8', emissiveIntensity: 0.4 }), COUNT);
  balls.userData.live = true;
  balls.frustumCulled = false;
  balls.castShadow = true;
  balls.visible = false;
  balls.name = 'avalanche';
  ctx.live.add(balls);
  const seeds = Array.from({ length: COUNT }, (_, k) => ({ a: (k * 0.618) % 1, b: ((k * 0.377) % 1) - 0.5, s: 0.6 + ((k * 0.53) % 1) * 0.9, d: ((k * 0.71) % 1) * 0.5 }));
  const o = new THREE.Object3D();
  let t0 = -1, cool = 0, side0 = 0;
  const along = (car) => (car.x - p.x) * p.tx + (car.z - p.z) * p.tz;
  ctx.life.push((dt, car, t) => {
    cool -= dt;
    // (once the car has gone past the chute, either way, the snow comes down behind it)
    const a = along(car), near = Math.abs(car.x - p.x) + Math.abs(car.z - p.z) < 14;
    if (!near) side0 = 0;
    else if (side0 && Math.sign(a) !== side0) {
      if (Math.abs(a) > 3) { if (cool <= 0 && t0 < 0) { t0 = t; cool = 14; } side0 = Math.sign(a); }
    } else if (Math.abs(a) > 1) side0 = Math.sign(a);
    if (t0 < 0) return;
    const e = t - t0;
    if (e > 3.2) { t0 = -1; balls.visible = false; return; }
    balls.visible = true;
    seeds.forEach((s, k) => {
      const f = Math.min(1, Math.max(0, (e - s.d) / 1.5));
      const spread = 1.6 + f * 1.2;
      const x = ux + (bx - ux) * f + p.tx * s.b * spread * 2, z = uz + (bz - uz) * f + p.tz * s.b * spread * 2;
      const y = heightAt(x, z) + 0.15 + Math.abs(Math.sin((e - s.d) * 9 + k)) * 0.25 * (1 - f);
      const fade = e < s.d ? 0 : f < 1 ? 1 : Math.max(0, 1 - (e - s.d - 1.5) / 1.1);
      o.position.set(x, y + (f >= 1 ? (1 - fade) * 0.4 : 0), z);
      o.rotation.set(e * 5 + k, e * 3, 0);
      o.scale.setScalar(s.s * (f >= 1 ? 1 + (1 - fade) * 1.5 : 1) * fade);
      o.updateMatrix();
      balls.setMatrixAt(k, o.matrix);
    });
    balls.instanceMatrix.needsUpdate = true;
  });
  ctx.avalanche = { x: p.x, z: p.z };
}

// --- the northern lights: green and pink curtains rippling high over the back of the mountain,
// at dusk -----------------------------------------------------------------------------------
function aurora(ctx) {
  const mat2 = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: `
      uniform float uTime; varying vec2 vUv; varying float vW;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.22 + uTime * 0.6) * 1.6 + sin(p.x * 0.07 - uTime * 0.25) * 2.4;
        p.z += w * (0.4 + uv.y);
        vW = sin(p.x * 0.5 + uTime * 1.3) * 0.5 + 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uAlpha; uniform float uTime; varying vec2 vUv; varying float vW;
      void main() {
        vec3 green = vec3(0.35, 1.0, 0.65), teal = vec3(0.3, 0.85, 1.0), pink = vec3(1.0, 0.45, 0.85);
        vec3 c = mix(green, teal, smoothstep(0.2, 0.6, vUv.y));
        c = mix(c, pink, smoothstep(0.6, 1.0, vUv.y));
        float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float rays = 0.55 + 0.45 * sin(vUv.x * 120.0 + uTime * 0.8 + sin(vUv.x * 30.0) * 2.0);
        float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        gl_FragColor = vec4(c * (0.6 + 0.4 * vW), fade * rays * ends * uAlpha * 0.55);
      }`,
  });
  const curtains = [
    { x0: -46, x1: 2, z: -96, y: 30, h: 11 },
    { x0: -40, x1: -4, z: -102, y: 34, h: 13 },
    { x0: -30, x1: 10, z: -92, y: 27, h: 9 },
  ];
  const meshes = curtains.map((c) => {
    const geo = new THREE.PlaneGeometry(c.x1 - c.x0, c.h, 80, 1);
    const m = new THREE.Mesh(geo, mat2);
    m.position.set((c.x0 + c.x1) / 2, c.y, c.z);
    m.rotation.x = -0.25;
    m.frustumCulled = false;
    m.renderOrder = -1;
    m.userData.live = true;
    m.visible = false;
    ctx.live.add(m);
    return m;
  });
  ctx.ticks.push((t) => { mat2.uniforms.uTime.value = t; });
  return (t) => { mat2.uniforms.uAlpha.value = smooth(0.35, 0.95, t); meshes.forEach((m) => (m.visible = t > 0.36)); };
}

// --- the thaw: icicles off the snow banks and rocks as the snow runs out, and then the first
// flowers poking up through the last patches of snow, more and more of them into the jungle ---------
function thaw(ctx) {
  const { iT, iJ } = SNOW_ROAD;
  const rand = ctx.rand;
  const icicleGeo = [], snowGeo = [], stemGeo = [], petalGeo = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const put = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0, s = one) => { m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s); geo.applyMatrix4(m4); list.push(geo.toNonIndexed()); };
  const petalCols = ['#ff8fb4', '#ffd25a', '#b99cff', '#ffffff', '#ff9e6b'];
  // icicles hanging off snowy rocks beside the road, over the last stretch of snow
  const rocks = [];
  for (let i = iT - 170; i < iT + 20; i += 14) {
    const p = at(i), sd = (i / 14) % 2 ? 1 : -1;
    const [x, z] = beside(p, sd, p.hw + 1.05 + rand() * 0.3);
    if (!offRoad(x, z, 0.5) || ctx.near(x, z, 0.6)) continue;
    const y = Math.max(heightAt(x, z), p.y - 0.2), r = 0.32 + rand() * 0.14;
    rocks.push(new THREE.Vector3(x, y + r * 0.35, z));
    put(snowGeo, new THREE.DodecahedronGeometry(r * 0.95, 0), x, y + r * 0.72, z, 0, rand() * 6, 0, new THREE.Vector3(1.05, 0.38, 1.05));
    for (let k = 0; k < 4; k++) {
      const l = 0.16 + rand() * 0.16, ang = (k / 4) * Math.PI * 2 + rand();
      put(icicleGeo, new THREE.ConeGeometry(0.035, l, 4), x + Math.cos(ang) * r * 0.85, y + r * 0.6 - l / 2, z + Math.sin(ang) * r * 0.85, Math.PI, 0, 0);
    }
    ctx.spots.push([x, z, 0.5]);
  }
  if (rocks.length) {
    const rockM = mat(P.snowRock[0]), geos = [];
    for (const c of rocks) { const g = new THREE.DodecahedronGeometry(0.36, 0); g.scale(1, 0.7, 1); g.translate(c.x, c.y, c.z); geos.push(g.toNonIndexed()); }
    const m = new THREE.Mesh(mergeGeometries(geos, false), rockM);
    m.castShadow = m.receiveShadow = true;
    ctx.group.add(m);
  }
  // patches of snow lingering on the ground after the road has thawed, fewer further on, and
  // flowers: a few up through the snow at first, more and more of them into the jungle
  for (let i = iT - 100; i < iJ + 80; i += 3) {
    const p = at(i), f = (i - (iT - 100)) / (iJ + 80 - (iT - 100)); // (0 in the snow, 1 in the jungle)
    for (const sd of [1, -1]) {
      const off = p.hw + 0.5 + rand() * 1.3;
      const [x, z] = beside(p, sd, off);
      const r1 = rand(), r2 = rand(), r3 = rand();
      if (!offRoad(x, z, 0.15) || ctx.near(x, z, 0.5)) continue;
      const y = heightAt(x, z);
      if (Math.abs(y - p.y) > 1.2) continue;
      if (i > iT && r1 < 0.55 * (1 - f) ** 1.5) put(snowGeo, new THREE.IcosahedronGeometry(0.28 + r2 * 0.25, 0), x, y - 0.12, z, 0, r3 * 6, 0, new THREE.Vector3(1.3, 0.3, 1.1));
      if (r2 < 0.12 + 0.55 * f) {
        const n = 1 + Math.floor(r3 * 3);
        for (let k = 0; k < n; k++) {
          const fx = x + (rand() - 0.5) * 0.5, fz = z + (rand() - 0.5) * 0.5, fy = heightAt(fx, fz);
          const h = 0.12 + rand() * 0.14;
          put(stemGeo, new THREE.CylinderGeometry(0.012, 0.015, h, 4), fx, fy + h / 2, fz);
          put(stemGeo, new THREE.BoxGeometry(0.09, 0.01, 0.035), fx + 0.03, fy + h * 0.4, fz, 0, rand() * 6, 0.4);
          const col = petalCols[Math.floor(rand() * petalCols.length)];
          if (!petalGeo.has(col)) petalGeo.set(col, []);
          for (let a = 0; a < 5; a++) {
            const ang = (a / 5) * Math.PI * 2;
            put(petalGeo.get(col), new THREE.IcosahedronGeometry(0.035, 0), fx + Math.cos(ang) * 0.04, fy + h, fz + Math.sin(ang) * 0.04);
          }
          put(petalGeo.get(col), new THREE.IcosahedronGeometry(0.025, 0), fx, fy + h + 0.01, fz);
        }
      }
    }
  }
  const meshOf = (list, m) => { if (!list.length) return; const mesh = new THREE.Mesh(mergeGeometries(list, false), m); mesh.castShadow = true; mesh.receiveShadow = true; ctx.group.add(mesh); };
  meshOf(icicleGeo, iceLightSolid);
  meshOf(snowGeo, M.snow);
  meshOf(stemGeo, M.stem);
  for (const [col, list] of petalGeo) meshOf(list, mat(col, { roughness: 0.6 }));
  // (the centres: yellow, merged in with the yellow petals well enough)
}

export function buildWinter() {
  const ctx = makeContext(4049);
  ctx.live = new THREE.Group();
  ctx.spots = [];
  ctx.life = [];
  ctx.near = (x, z, r) => ctx.spots.some(([a, b, c]) => Math.hypot(x - a, z - b) < c + r);
  const { iS, iT } = SNOW_ROAD;
  ctx.kickI = nearIx(KICK.ox, KICK.oz, iS, iT);
  // the ice tunnel: on the straight down the west side, after the ski jump
  ctx.tunnel = [nearIx(-33.0, -61.8, iS, iT), nearIx(-32.9, -67.4, iS, iT)];
  iceTunnel(ctx);
  skiJump(ctx);
  chairlift(ctx);
  skiers(ctx);
  cocoaStand(ctx);
  yeti(ctx);
  avalanche(ctx);
  snowmen(ctx);
  lanterns(ctx);
  thaw(ctx);
  const auroraTime = aurora(ctx);
  void snowLine;
  mergeGroup(ctx.group, 'winter');
  ctx.group.add(ctx.live);
  ctx.range = [ctx.group]; // (hidden in the cave, with the mountain)
  ctx.setTime = (t) => {
    auroraTime(t);
    iceGlass.emissiveIntensity = 0.25 + 0.45 * t;
    iceLight.emissiveIntensity = 0.3 + 0.55 * t;
  };
  const car = { x: 0, z: 0 };
  ctx.tick = (dt, pos, t) => { car.x = pos.x; car.z = pos.z; for (const f of ctx.life) f(dt, car, t); };
  // (nothing here is solid: it all stands off the road, where the snow road's own edges keep the car)
  ctx.taken = [];
  return ctx;
}
