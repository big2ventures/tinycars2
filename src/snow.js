import * as THREE from 'three';
import { P } from './palette.js';
import { TILES, HALF, ROAD_W, SNOW_PADS, MINE_DOOR, summit, mine, heightAt, nearestRoad, snowLine } from './terrain.js';
import { mat, glow, shadowy, makeContext, rock } from './props.js';
import { cedar, pine, snowy, woodSign } from './ridge.js';

// The back rows. Over their two west tiles, behind Lantern Ridge, one big snowy mountain: the
// summit road wraps round it as a road of packed snow and ice, down to the edge of the next tile.
// On its east face, towards the rest of the board, a little ski chalet on a ledge with a snowman
// and a sled, and a frozen waterfall; at its foot an old boarded-up mine door, where the lower
// Lantern Ridge road ends. Snowy pines high up, forest lower down, and snow falling over it all.
// The other back-row tiles are plain grass and rock for now.

const TILES_SNOW = TILES.filter((t) => t.name === 'Snowy Peaks');
const X0 = -36, X1 = -12, Z0 = -84, Z1 = -36; // (the mountain's two tiles)

// --- the chalet: log walls, a steep roof under a thick layer of snow, warm windows ----------
const chaletGlass = new THREE.MeshStandardMaterial({ color: P.chaletWindow, emissive: P.chaletGlow, emissiveIntensity: 0.8, flatShading: true, roughness: 0.4 });
glow.chalet = chaletGlass; // (main.js turns it up at dusk; it glows a little in the day too)
function chalet() {
  const g = new THREE.Group();
  const wood = mat(P.chaletWood), dark = mat(P.chaletDark), snowM = mat(P.snowLit, { roughness: 0.9 }), stone = mat(P.wallStone[1]);
  const W = 2.2, D = 1.7, H = 1.2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.25, D + 0.2), stone);
  base.position.y = 0.12;
  g.add(base);
  // log walls: stacked logs, alternating shades
  for (let k = 0; k < 5; k++) {
    const y = 0.25 + (k + 0.5) * (H / 5);
    const m = k % 2 ? dark : wood;
    for (const [sx, sz, w, d] of [[0, D / 2, W, 0.14], [0, -D / 2, W, 0.14], [W / 2, 0, 0.14, D], [-W / 2, 0, 0.14, D]]) {
      const log = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, H / 5 - 0.01, d), m);
      log.position.set(sx, y, sz);
      g.add(log);
    }
  }
  const core = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, H, D - 0.1), wood);
  core.position.y = 0.25 + H / 2;
  g.add(core);
  // gable ends and the roof
  const top = 0.25 + H, ridgeH = 1.05;
  const gable = new THREE.Shape([new THREE.Vector2(-W / 2 - 0.05, 0), new THREE.Vector2(W / 2 + 0.05, 0), new THREE.Vector2(0, ridgeH)]);
  for (const s of [-1, 1]) {
    const gg = new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false });
    gg.translate(0, 0, -0.05);
    const m = new THREE.Mesh(gg, wood);
    m.position.set(0, top, s * (D / 2));
    g.add(m);
  }
  const slope = Math.atan2(ridgeH, W / 2), len = Math.hypot(ridgeH, W / 2) + 0.35;
  for (const s of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, D + 0.6), dark);
    roof.position.set(s * (W / 4 + 0.08), top + ridgeH / 2 - 0.02, 0);
    roof.rotation.z = -s * slope;
    g.add(roof);
    const snowL = new THREE.Mesh(new THREE.BoxGeometry(len - 0.05, 0.16, D + 0.66), snowM);
    snowL.position.set(s * (W / 4 + 0.13), top + ridgeH / 2 + 0.1, 0);
    snowL.rotation.z = -s * slope;
    g.add(snowL);
  }
  // chimney
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), stone);
  ch.position.set(0.55, top + 0.75, -0.3);
  const chCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.38), snowM);
  chCap.position.set(0.55, top + 1.18, -0.3);
  g.add(ch, chCap);
  // warm windows with shutters, and the door
  const win = (x, y, z, ry) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.05), chaletGlass);
    w.position.set(x, y, z);
    w.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), dark);
    frame.position.set(x, y - 0.21, z);
    frame.rotation.y = ry;
    g.add(w, frame);
  };
  win(-0.55, 0.85, D / 2 + 0.08, 0);
  win(0.6, 0.85, D / 2 + 0.08, 0);
  win(W / 2 + 0.08, 0.85, 0, Math.PI / 2);
  win(0, top + 0.42, D / 2 + 0.06, 0); // up in the gable
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.06), dark);
  door.position.set(0.02, 0.6, D / 2 + 0.08);
  g.add(door);
  // a little porch roof over the door, and a lantern
  const porch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.07, 0.45), dark);
  porch.position.set(0.02, 1.08, D / 2 + 0.28);
  porch.rotation.x = 0.25;
  const porchSnow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.47), snowM);
  porchSnow.position.set(0.02, 1.14, D / 2 + 0.28);
  porchSnow.rotation.x = 0.25;
  g.add(porch, porchSnow);
  // firewood stacked by the wall
  for (let k = 0; k < 6; k++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), k % 2 ? wood : dark);
    log.rotation.x = Math.PI / 2;
    log.position.set(-W / 2 - 0.25, 0.1 + Math.floor(k / 3) * 0.14, -0.3 + (k % 3) * 0.15);
    g.add(log);
  }
  shadowy(g);
  const light = new THREE.PointLight(P.chaletGlow, 0, 6, 1.6);
  light.position.set(0, 0.9, D / 2 + 0.9);
  g.add(light);
  g.userData.light = light;
  return g;
}

// --- a snowman with a carrot nose and a scarf ----------------------------------------
function snowman() {
  const g = new THREE.Group();
  const snowM = mat(P.snowLit, { roughness: 0.9 });
  [[0.38, 0.32], [0.27, 0.86], [0.2, 1.27]].forEach(([r, y]) => {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), snowM);
    b.position.y = y;
    g.add(b);
  });
  const coal = mat('#3a3a44');
  [[-0.07, 1.33], [0.07, 1.33]].forEach(([x, y]) => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), coal); e.position.set(x, y, 0.18); g.add(e); });
  [0.95, 0.8].forEach((y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), coal); b.position.set(0, y, 0.27); g.add(b); });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 5), mat('#ff8a2a'));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.27, 0.3);
  const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 8), mat('#e4574c'));
  scarf.position.y = 1.08;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.05), mat('#e4574c'));
  tail.position.set(0.12, 0.95, 0.18);
  tail.rotation.z = 0.2;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.2, 8), mat('#3b5bdb'));
  hat.position.y = 1.47;
  const bobble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), snowM);
  bobble.position.y = 1.6;
  g.add(nose, scarf, tail, hat, bobble);
  // stick arms
  const stick = mat(P.trunk);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.5, 4), stick);
    a.position.set(s * 0.42, 0.98, 0);
    a.rotation.z = s * -1.0;
    g.add(a);
  }
  return shadowy(g);
}

// --- a sled and a pair of skis -----------------------------------------------------------------
function sled() {
  const g = new THREE.Group();
  const red = mat('#e4574c'), dark = mat(P.chaletDark);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.4), red);
  seat.position.y = 0.2;
  g.add(seat);
  for (const s of [-1, 1]) {
    const run = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.05), dark);
    run.position.set(0.04, 0.04, s * 0.17);
    const curl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), dark);
    curl.position.set(0.54, 0.12, s * 0.17);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), dark);
    leg.position.set(-0.3, 0.12, s * 0.17);
    const leg2 = leg.clone();
    leg2.position.x = 0.3;
    g.add(run, curl, leg, leg2);
  }
  return shadowy(g);
}

// --- the frozen waterfall: a sheet of ice down the east face, bulging over each ledge, with
// icicles hanging off the lips and a frozen pool at the bottom ----------------------------------
const iceMat = mat(P.ice, { roughness: 0.35 });
const iceDeep = mat(P.iceDeep, { roughness: 0.35 });
const iceLight = mat(P.iceLine, { roughness: 0.3 });
function frozenFall(ctx, top, bottom) {
  const g = new THREE.Group();
  const dx = bottom.x - top.x, dz = bottom.z - top.z, len = Math.hypot(dx, dz);
  const ux = dx / len, uz = dz / len, vx = -uz, vz = ux; // down the fall, and across it
  const steps = 26, W = 0.85;
  const pos = [];
  const pt = (t, c) => {
    const x = top.x + dx * t + vx * c, z = top.z + dz * t + vz * c;
    return [x + ux * 0.18, heightAt(x, z) + 0.16 + 0.12 * Math.cos(c * 2.2), z + uz * 0.18];
  };
  const across = [-W, -W / 2, 0, W / 2, W];
  for (let k = 0; k < steps; k++) {
    const t0 = k / steps, t1 = (k + 1) / steps;
    const w0 = 0.75 + 0.35 * Math.sin(t0 * Math.PI), w1 = 0.75 + 0.35 * Math.sin(t1 * Math.PI);
    for (let c = 0; c < across.length - 1; c++) {
      const a = pt(t0, across[c] * w0), b = pt(t0, across[c + 1] * w0), cc = pt(t1, across[c + 1] * w1), d = pt(t1, across[c] * w1);
      pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
    }
  }
  const sheetGeo = new THREE.BufferGeometry();
  sheetGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sheetGeo.computeVertexNormals();
  const sheet = new THREE.Mesh(sheetGeo, mat(P.ice, { roughness: 0.3, side: THREE.DoubleSide }));
  sheet.receiveShadow = true;
  g.add(sheet);
  // bulging columns of ice where it pours over the steep bits, and icicles off the lips
  for (let k = 1; k < steps; k++) {
    const t = k / steps, [x, y, z] = pt(t, 0);
    const [, y2] = pt(t + 1 / steps, 0);
    if (y - y2 < 0.45) continue; // (only where it drops)
    for (const c of [-0.5, 0, 0.5]) {
      const h = 0.6 + ctx.rand() * 0.5, r = 0.16 + ctx.rand() * 0.08;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 6), c === 0 ? iceLight : iceMat);
      col.position.set(x + vx * c * 0.8 + ux * 0.1, y - h * 0.35, z + vz * c * 0.8 + uz * 0.1);
      g.add(col);
    }
    for (let j = 0; j < 4; j++) {
      const l = 0.25 + ctx.rand() * 0.35;
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.06, l, 5), iceLight);
      ic.rotation.x = Math.PI;
      const c = (j / 3 - 0.5) * 1.6;
      ic.position.set(x + vx * c + ux * 0.25, y - l / 2 + 0.05, z + vz * c + uz * 0.25);
      g.add(ic);
    }
  }
  // the frozen pool at the bottom: a slab of ice with lumps of ice round it
  const by = SNOW_PADS.pool.y;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.16, 10), iceMat);
  pool.position.set(bottom.x, by + 0.05, bottom.z);
  g.add(pool);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + ctx.rand() * 0.12, 0), k % 2 ? iceDeep : iceLight);
    lump.position.set(bottom.x + Math.cos(a) * 1.3, by + 0.12, bottom.z + Math.sin(a) * 1.3);
    g.add(lump);
  }
  ctx.group.add(shadowy(g));
  for (let k = 0; k <= 6; k++) ctx.taken.push([top.x + (dx * k) / 6, top.z + (dz * k) / 6, 1.4]);
}

// --- the old mine door at the mountain's foot: a timber frame round boarded-up planks ---------
function mineDoor() {
  const g = new THREE.Group();
  const timber = mat(P.chaletDark), plank = [mat(P.chaletWood), mat('#8a5432'), mat('#b07045')];
  const W = 2.6, H = 2.5;
  // dark mouth behind the boards
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, H - 0.1, 0.6), mat('#2a2230'));
  mouth.position.set(0, H / 2, -0.35);
  g.add(mouth);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, H + 0.2, 0.26), timber);
    post.position.set(s * (W / 2), (H + 0.2) / 2, 0);
    post.rotation.z = s * 0.04;
    g.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.3, 0.32), timber);
  lintel.position.set(0, H + 0.15, 0);
  g.add(lintel);
  // planks nailed across (a little crooked), and a cross brace
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.3, 0.07), plank[k % 3]);
    p.position.set(0, 0.25 + k * 0.4, 0.08);
    p.rotation.z = (k % 2 ? 1 : -1) * 0.03 * (1 + (k % 3));
    g.add(p);
  }
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(W, H) - 0.3, 0.22, 0.07), plank[1]);
    b.position.set(0, H / 2, 0.15);
    b.rotation.z = s * Math.atan2(H - 0.4, W);
    g.add(b);
  }
  // a sign and a couple of lanterns
  const sign = woodSign(['OLD MINE', 'closed']);
  sign.scale.setScalar(0.7);
  sign.position.set(W / 2 + 0.75, 0, 0.4);
  sign.rotation.y = -0.35;
  g.add(sign);
  return shadowy(g);
}

// --- falling snow over the mountain --------------------------------------------------------------
function snowfall(ctx) {
  const COUNT = 420, Y0 = 2, Y1 = 32;
  const geo = new THREE.OctahedronGeometry(0.05, 0);
  const flakes = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), COUNT);
  flakes.userData.live = true;
  flakes.frustumCulled = false;
  const seed = [];
  for (let k = 0; k < COUNT; k++) seed.push({ x: X0 + 0.4 + ctx.rand() * (X1 - X0 - 0.8), z: Z0 + 0.4 + ctx.rand() * (Z1 - Z0 - 0.8), y: ctx.rand(), sp: 0.7 + ctx.rand() * 0.6, ph: ctx.rand() * 6.28, s: 0.7 + ctx.rand() * 0.6 });
  const m = new THREE.Object3D();
  const place = (t) => {
    seed.forEach((f, k) => {
      const fall = (f.y + (t * 0.05 * f.sp)) % 1;
      const y = Y1 - fall * (Y1 - Y0);
      m.position.set(f.x + Math.sin(t * 0.7 + f.ph) * 0.35, y, f.z + Math.cos(t * 0.5 + f.ph) * 0.35);
      m.rotation.set(t * f.sp, t * 0.7 + f.ph, 0);
      m.scale.setScalar(f.s);
      m.updateMatrix();
      flakes.setMatrixAt(k, m.matrix);
    });
    flakes.instanceMatrix.needsUpdate = true;
  };
  place(0);
  ctx.group.add(flakes);
  ctx.ticks.push((t) => place(t));
}

export function buildSnowPeaks() {
  const ctx = makeContext(97);
  const { rand } = ctx;

  // the chalet on its ledge, facing out over the board, with a snowman and a sled
  const L = SNOW_PADS.ledge;
  {
    const h = chalet();
    h.scale.setScalar(1.35);
    const yaw = Math.PI / 2 - 0.25; // (its front faces east, a little towards the front of the board)
    h.position.set(L.x - 0.5, L.y - 0.02, L.z);
    h.rotation.y = yaw;
    ctx.group.add(h);
    ctx.lights.push(h.userData.light);
    ctx.taken.push([L.x, L.z, L.r + 0.3]);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
    const sm = snowman();
    sm.scale.setScalar(1.25);
    const smx = L.x - 0.5 + fx * 2.1 + sx * 1.4, smz = L.z + fz * 2.1 + sz * 1.4;
    ctx.place(sm, { x: smx, z: smz, y: L.y - 0.05, yaw: yaw + 0.3 });
    const sl = sled();
    sl.scale.setScalar(1.2);
    ctx.place(sl, { x: L.x - 0.5 + fx * 1.9 - sx * 1.6, z: L.z + fz * 1.9 - sz * 1.6, y: L.y, yaw: yaw + 1.2 });
  }
  // the frozen waterfall down the east face, into its pool
  {
    const B = SNOW_PADS.pool;
    frozenFall(ctx, { x: -21.4, z: B.z + 0.2 }, { x: B.x, z: B.z });
  }
  // the old mine door at the end of the lower road
  {
    const e = mine[mine.length - 1], d = mineDoor();
    const yaw = Math.atan2(e.tx, e.tz) + Math.PI; // (facing back down the road)
    d.position.set(e.x - e.tx * 0.1, heightAt(e.x, e.z) - 0.04, e.z - e.tz * 0.1);
    d.rotation.y = yaw;
    ctx.group.add(d);
    ctx.taken.push([MINE_DOOR.x, MINE_DOOR.z, 2.4]);
  }

  // trees: snowy pines up high, the forest carrying on from Lantern Ridge lower down
  let planted = 0;
  for (let tries = 0; tries < 6000 && planted < 190; tries++) {
    const x = X0 + 0.6 + rand() * (X1 - X0 - 1.2), z = Z0 + 0.6 + rand() * (Z1 - Z0 - 1.2);
    const nr = nearestRoad(x, z);
    if (nr.d < ROAD_W / 2 + 1.3 || !ctx.free(x, z, 0.55)) continue;
    const y = heightAt(x, z);
    const slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
    if (slope > 1.0 || y > 19) continue;
    const line = snowLine(x, z), s = 0.75 + rand() * 0.55;
    const tree = y > line - 1 ? pine(rand, s) : rand() < 0.6 ? cedar(rand, s) : pine(rand, s);
    if (y > line - 2.5) snowy(tree, Math.min(1, Math.max(0.3, (y - line + 2.5) / 3)));
    ctx.place(tree, { x, z, y: y - 0.08, yaw: rand() * 6.28 }, 0.5);
    planted++;
  }
  // snow-capped boulders
  const snowRock = mat(P.snowRock[0]);
  for (let k = 0; k < 30; k++) {
    const x = X0 + 0.8 + rand() * (X1 - X0 - 1.6), z = Z0 + 0.8 + rand() * (Z1 - Z0 - 1.6);
    if (nearestRoad(x, z).d < ROAD_W / 2 + 1.1 || !ctx.free(x, z, 0.5)) continue;
    rock(ctx, x, z, 0.25 + rand() * 0.4, snowRock);
  }

  snowfall(ctx);
  return ctx;
}

// The rest of the back rows: plain grass with a few rocks, for now
export function buildBackCountry() {
  const ctx = makeContext(131);
  const { rand } = ctx;
  const stone = [mat(P.backRock[0]), mat(P.backRock[1])];
  for (const t of TILES.filter((q) => q.name === 'Back Country')) {
    for (let k = 0; k < 16; k++) {
      const x = t.cx + (rand() * 2 - 1) * (HALF - 1), z = t.cz + (rand() * 2 - 1) * (HALF - 1);
      if (nearestRoad(x, z).d < ROAD_W / 2 + 1.5 || !ctx.free(x, z, 0.8) || heightAt(x, z) > 1.6) continue; // (not on the mountain's foothills)
      const n = 1 + Math.floor(rand() * 3);
      for (let j = 0; j < n; j++) rock(ctx, x + (rand() - 0.5) * 1.2, z + (rand() - 0.5) * 1.2, 0.25 + rand() * 0.45, stone[j % 2]);
      ctx.taken.push([x, z, 1]);
    }
  }
  return ctx;
}
