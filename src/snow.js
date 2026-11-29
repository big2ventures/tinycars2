import * as THREE from 'three';
import { P } from './palette.js';
import { TILES, HALF, ROAD_W, BACK_Z, SNOW_PADS, summit, heightAt, nearestRoad } from './terrain.js';
import { mat, glow, shadowy, makeContext, rock } from './props.js';
import { cedar, pine, snowy } from './ridge.js';

// The back row. Its west tile, Snowy Peaks, is a winter wonderland behind Lantern Ridge: the summit
// road carries on as an icy road over a snowy col, round a sheltered basin and down in wide curves
// to the edge of the next tile. Snowy pines, a little ski chalet with warm windows, a frozen pond,
// a frozen waterfall on the big peak's face, a snowman, and snow falling over it all.
// The other back-row tiles are plain grass and rock for now.

const TILE = TILES[10];
const N = summit.length;
const at = (i) => summit[Math.min(N - 1, Math.max(0, i))];
const nearIx = (x, z) => { let b = 0, bd = Infinity; summit.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
const inSnow = (x, z) => z < BACK_Z - 0.8 && x < -12.6 && x > -35.4 && z > -59.4;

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

// --- the frozen waterfall: ice columns spilling down the big peak's face into a frozen pool -----
const iceMat = mat(P.ice, { roughness: 0.35 });
const iceDeep = mat(P.iceDeep, { roughness: 0.35 });
const iceLight = mat(P.iceLine, { roughness: 0.3 });
function frozenFall(ctx, top, bottom) {
  const g = new THREE.Group();
  const steps = 14;
  const dx = bottom.x - top.x, dz = bottom.z - top.z, len = Math.hypot(dx, dz);
  const ux = dx / len, uz = dz / len, vx = -uz, vz = ux; // down the fall, and across it
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const x = top.x + dx * t, z = top.z + dz * t, y = heightAt(x, z);
    const wide = 0.9 + 0.5 * Math.sin(t * Math.PI); // wider in the middle
    for (let c = -2; c <= 2; c++) {
      const r = 0.16 + ctx.rand() * 0.14, h = 0.9 + ctx.rand() * 0.9;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 6), (c + k) % 3 === 0 ? iceDeep : (c + k) % 3 === 1 ? iceMat : iceLight);
      const o = (c / 2) * wide * 0.55 + (ctx.rand() - 0.5) * 0.15;
      col.position.set(x + vx * o, y + h * 0.35, z + vz * o);
      col.rotation.set((ctx.rand() - 0.5) * 0.2, ctx.rand() * 3, (ctx.rand() - 0.5) * 0.2);
      g.add(col);
    }
  }
  // icicles hanging off the lip at the top
  const ty = heightAt(top.x, top.z);
  for (let c = -3; c <= 3; c++) {
    const l = 0.4 + ctx.rand() * 0.5;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.09, l, 5), iceLight);
    ic.rotation.x = Math.PI;
    ic.position.set(top.x + vx * c * 0.28 - ux * 0.2, ty + 0.4 - l / 2 + 0.6, top.z + vz * c * 0.28 - uz * 0.2);
    g.add(ic);
  }
  // the frozen pool at the bottom: a slab of ice with lumps of ice round it
  const by = heightAt(bottom.x, bottom.z);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 9), iceMat);
  pool.position.set(bottom.x, by + 0.05, bottom.z);
  g.add(pool);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + ctx.rand() * 0.12, 0), k % 2 ? iceDeep : iceLight);
    lump.position.set(bottom.x + Math.cos(a) * 1.0, by + 0.12, bottom.z + Math.sin(a) * 1.0);
    g.add(lump);
  }
  ctx.group.add(shadowy(g));
  ctx.taken.push([bottom.x, bottom.z, 1.3], [(top.x + bottom.x) / 2, (top.z + bottom.z) / 2, 1.2], [top.x, top.z, 1.0]);
}

// --- falling snow over the tile -------------------------------------------------------------
function snowfall(ctx) {
  const COUNT = 320, Y0 = 2, Y1 = 24;
  const geo = new THREE.OctahedronGeometry(0.075, 0);
  const flakes = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), COUNT);
  flakes.userData.live = true;
  flakes.frustumCulled = false;
  const seed = [];
  for (let k = 0; k < COUNT; k++) seed.push({ x: TILE.cx + (ctx.rand() * 2 - 1) * (HALF - 0.4), z: TILE.cz + (ctx.rand() * 2 - 1) * (HALF - 0.4), y: ctx.rand(), sp: 0.7 + ctx.rand() * 0.6, ph: ctx.rand() * 6.28, s: 0.7 + ctx.rand() * 0.7 });
  const m = new THREE.Object3D();
  const place = (t) => {
    seed.forEach((f, k) => {
      const fall = (f.y + (t * 0.06 * f.sp)) % 1;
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

  // the chalet in the basin, facing the pond, with a snowman, a sled and a lantern path
  const C = SNOW_PADS.chalet, Pd = SNOW_PADS.pond;
  {
    const h = chalet();
    const yaw = Math.atan2(Pd.x - C.x, Pd.z - C.z); // its front (+z) faces the pond
    h.position.set(C.x, C.y - 0.02, C.z);
    h.rotation.y = yaw;
    ctx.group.add(h);
    ctx.lights.push(h.userData.light);
    ctx.taken.push([C.x, C.z, 2.2]);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
    const sm = snowman();
    ctx.place(sm, { x: C.x + fx * 2.1 + sx * 1.3, z: C.z + fz * 2.1 + sz * 1.3, y: heightAt(C.x + fx * 2.1 + sx * 1.3, C.z + fz * 2.1 + sz * 1.3) - 0.05, yaw: yaw + 0.4 }, 0.6);
    const sl = sled();
    ctx.place(sl, { x: C.x + fx * 1.9 - sx * 1.5, z: C.z + fz * 1.9 - sz * 1.5, y: heightAt(C.x + fx * 1.9 - sx * 1.5, C.z + fz * 1.9 - sz * 1.5), yaw: yaw + 1.2 }, 0.6);
  }
  // the frozen pond
  {
    const ice = new THREE.Mesh(new THREE.CylinderGeometry(Pd.r, Pd.r + 0.1, 0.12, 12), mat(P.ice, { roughness: 0.3 }));
    ice.position.set(Pd.x, Pd.y + 0.02, Pd.z);
    ice.receiveShadow = true;
    ctx.group.add(ice);
    // skate marks
    const marks = new THREE.Mesh(new THREE.TorusGeometry(Pd.r * 0.55, 0.025, 3, 18), mat(P.iceLine));
    marks.rotation.x = Math.PI / 2;
    marks.scale.set(1, 0.6, 1);
    marks.position.set(Pd.x, Pd.y + 0.09, Pd.z);
    ctx.group.add(marks);
    ctx.taken.push([Pd.x, Pd.z, Pd.r + 0.6]);
  }
  // the frozen waterfall down the big peak's face, above the road's way back
  {
    // (where the road comes closest to the front, so the whole fall fits on the board behind it)
    const i = nearIx(-21.6, -52.2), p = at(i);
    const side = p.cutL ? 1 : -1; // (the uphill side)
    const ux = p.nx * side, uz = p.nz * side;
    const bx = p.x + ux * (p.hw + 2.1), bz = p.z + uz * (p.hw + 2.1);
    const EDGE = TILE.cz - HALF + 1.2; // (the board's back edge, less a margin for the ice)
    const len = Math.min(4.2, uz < 0 ? (bz - EDGE) / -uz : 4.2);
    frozenFall(ctx, { x: bx + ux * len, z: bz + uz * len }, { x: bx, z: bz });
  }

  // snowy pines everywhere it isn't too steep, away from the road
  let planted = 0;
  for (let tries = 0; tries < 3000 && planted < 110; tries++) {
    const x = TILE.cx + (rand() * 2 - 1) * (HALF - 0.7), z = TILE.cz + (rand() * 2 - 1) * (HALF - 0.7);
    if (!inSnow(x, z)) continue;
    const nr = nearestRoad(x, z);
    if (nr.d < ROAD_W / 2 + 1.3 || !ctx.free(x, z, 0.55)) continue;
    const y = heightAt(x, z);
    const slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
    if (slope > 1.0 || y > 13.5) continue;
    const s = 0.7 + rand() * 0.55;
    const tree = rand() < 0.55 ? pine(rand, s) : cedar(rand, s * 0.95);
    snowy(tree, 0.6 + rand() * 0.4);
    ctx.place(tree, { x, z, y: y - 0.08, yaw: rand() * 6.28 }, 0.5);
    planted++;
  }
  // snow-capped boulders
  const snowRock = mat(P.snowRock[0]);
  for (let k = 0; k < 18; k++) {
    const x = TILE.cx + (rand() * 2 - 1) * (HALF - 0.8), z = TILE.cz + (rand() * 2 - 1) * (HALF - 0.8);
    if (!inSnow(x, z) || nearestRoad(x, z).d < ROAD_W / 2 + 1.1 || !ctx.free(x, z, 0.5)) continue;
    rock(ctx, x, z, 0.25 + rand() * 0.35, snowRock);
  }

  snowfall(ctx);
  return ctx;
}

// The rest of the back row: plain grass with a few rocks, for now
export function buildBackCountry() {
  const ctx = makeContext(131);
  const { rand } = ctx;
  const stone = [mat(P.backRock[0]), mat(P.backRock[1])];
  for (const t of [TILES[11], TILES[12], TILES[13], TILES[14]]) {
    for (let k = 0; k < 16; k++) {
      const x = t.cx + (rand() * 2 - 1) * (HALF - 1), z = t.cz + (rand() * 2 - 1) * (HALF - 1);
      if (nearestRoad(x, z).d < ROAD_W / 2 + 1.5 || !ctx.free(x, z, 0.8)) continue;
      // little clusters of rocks
      const n = 1 + Math.floor(rand() * 3);
      for (let j = 0; j < n; j++) rock(ctx, x + (rand() - 0.5) * 1.2, z + (rand() - 0.5) * 1.2, 0.25 + rand() * 0.45, stone[j % 2]);
      ctx.taken.push([x, z, 1]);
    }
  }
  return ctx;
}
