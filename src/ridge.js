import * as THREE from 'three';
import { P } from './palette.js';
import { TILES, HALF, ROAD_W, drift, summit, cave, desertUp, DESERT, DESERT_UP, PLAZA, CAVE, SNOW_ROAD, JRUN, SUMMIT_MOUTH, link, DRIFT_FENCE, LOOKOUT, SHRINE, flatLocal, inFlat, heightAt, nearestRoad, ridgeMask, seeThrough, onRange } from './terrain.js';
import { mat, glow, shadowy, makeContext, streetLamp, rock } from './props.js';
import { breakable } from './breakables.js';

// Tiles 8-10: Lantern Ridge. A cedar-forest mountain with a narrow drift road over it: three
// tight hairpins up the south face, a shrine gate partway up, a lookout with a glowing vending
// machine at the summit, and long flowing curves down the far side to the board's back edge.
// The road has its own height: the mountain is cut away above it (mossy stone walls) and falls
// away below it (white guard rails). Lamps and lanterns make it glow at dusk.

const N = drift.length;
const at = (i) => drift[Math.min(N - 1, Math.max(0, i))];
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
// a point beside the drift road: sample i, side (+1 is the road's left normal), distance out
const off = (p, side, d) => [p.x + p.nx * side * d, p.z + p.nz * side * d];
const inFlatRange = (f, p, side, pad = 0.15) => side === f.side && Math.abs(flatLocal(f, p.x, p.z).u) < f.hl + pad && Math.abs(flatLocal(f, p.x, p.z).v) < 1;

// --- vertex-coloured geometry, built up quad by quad --------------------------------
function builder() {
  const pos = [], col = [];
  const c = new THREE.Color();
  return {
    quad(a, b, cc, d, color) { // a b c d round the quad
      c.set(color);
      pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
      for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    },
    box(x, y, z, sx, sy, sz, yaw, color) {
      const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
      g.rotateY(yaw);
      g.translate(x, y, z);
      const p = g.attributes.position;
      c.set(color);
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
    },
    mesh(extra = {}) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, ...extra }));
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    },
  };
}

// --- Retaining walls (the uphill side) and guard rails (the downhill side) -------------
// along one mountain road from sample `from`, except where skip(p, side, i) says not to
function roadSides(walls, rails, r, from, skip) {
  const n = r.length, rat = (i) => r[Math.min(n - 1, Math.max(0, i))];
  for (const side of [1, -1]) {
    for (let i = from; i < n - 3; i += 3) {
      // (heights taken at the road's edge, which is tilted where the road is)
      const tilt = (o) => { if (r !== summit) return o; const [x, z] = off(o, side, o.hw - 0.1); return { ...o, y: heightAt(x, z) }; };
      // (on Lava Island: dark basalt with a cap of pale ash, instead of mossy stone)
      const stones = rat(i).lava ? P.basalt : P.wallStone, capC = rat(i).lava ? P.ash : P.moss;
      const p = tilt(rat(i)), q = tilt(rat(i + 3));
      const cut = side > 0 ? p.cutL : p.cutR;
      if (skip(p, side, i)) continue;
      if (p.snow) {
        // in the snow: a lumpy bank of snow, ploughed up along each side of the icy road
        const lump = (o, k) => 0.34 + 0.16 * hash(Math.floor(k / 3), side);
        const pt = (o, d, h, k) => { const [x, z] = off(o, side, o.hw + d); return [x, (h === null ? Math.max(heightAt(x, z), o.y) + 0.04 : o.y + h), z]; };
        const ha = lump(p, i), hb = lump(q, i + 3);
        const a0 = pt(p, 0.08, 0.02), b0 = pt(q, 0.08, 0.02), a1 = pt(p, 0.42, ha), b1 = pt(q, 0.42, hb), a2 = pt(p, 0.95, null), b2 = pt(q, 0.95, null);
        walls.quad(a0, b0, b1, a1, hash(i, 7) < 0.5 ? P.snowShade : P.snowPacked);
        walls.quad(a1, b1, b2, a2, P.snowLit);
        continue;
      }
      if (cut) {
        // a wall of mossy stone blocks, as high as the cut (up to a point: above that it's rock)
        const top = (o) => { const [x, z] = off(o, side, o.hw + 0.7); return Math.min(heightAt(x, z) - o.y, 1.7) + 0.06; };
        const tp = top(p), tq = top(q);
        if (Math.max(tp, tq) < 0.25) continue;
        const [ax, az] = off(p, side, p.hw + 0.26), [bx, bz] = off(q, side, q.hw + 0.26);
        const [cx, cz] = off(p, side, p.hw + 0.52), [dx, dz] = off(q, side, q.hw + 0.52);
        const rows = Math.max(1, Math.ceil(Math.max(tp, tq) / 0.36));
        for (let k = 0; k < rows; k++) {
          const f0 = k / rows, f1 = (k + 1) / rows;
          const col = k === rows - 1 && hash(i, k) < 0.6 ? capC : stones[Math.floor(hash(Math.floor((i / 3 + (k % 2) * 1.5) / 2), k) * stones.length)];
          walls.quad([ax, p.y - 0.15 + (tp + 0.15) * f0, az], [bx, q.y - 0.15 + (tq + 0.15) * f0, bz], [bx, q.y - 0.15 + (tq + 0.15) * f1, bz], [ax, p.y - 0.15 + (tp + 0.15) * f1, az], col);
        }
        walls.quad([ax, p.y + tp, az], [bx, q.y + tq, bz], [dx, q.y + tq, dz], [cx, p.y + tp, cz], capC);
      } else if (p.lava) {
        // on Lava Island, where the ground falls away: a low wall of chunky basalt blocks, capped
        // with pale ash (it reads well against the dark rock and the lava)
        const [ax, az] = off(p, side, p.hw + 0.28), [bx, bz] = off(q, side, q.hw + 0.28);
        const [cx, cz] = off(p, side, p.hw + 0.5), [dx, dz] = off(q, side, q.hw + 0.5);
        const col = stones[Math.floor(hash(Math.floor(i / 6), side) * stones.length)];
        walls.quad([ax, p.y - 0.2, az], [bx, q.y - 0.2, bz], [bx, q.y + 0.4, bz], [ax, p.y + 0.4, az], col);
        walls.quad([cx, p.y - 0.6, cz], [dx, q.y - 0.6, dz], [dx, q.y + 0.4, dz], [cx, p.y + 0.4, cz], col);
        walls.quad([ax, p.y + 0.4, az], [bx, q.y + 0.4, bz], [dx, q.y + 0.4, dz], [cx, p.y + 0.4, cz], hash(i, 5) < 0.5 ? P.ash : P.ashLight);
      } else if (p.jungle || p.thaw > 0.5 || p.out) {
        // in the jungle: a rail of rough logs on stubby posts
        if (p.deck) continue; // (the rope bridge has its own ropes)
        const [ax, az] = off(p, side, p.hw + 0.3), [bx, bz] = off(q, side, q.hw + 0.3);
        rails.quad([ax, p.y + 0.26, az], [bx, q.y + 0.26, bz], [bx, q.y + 0.46, bz], [ax, p.y + 0.46, az], hash(i, side) < 0.5 ? P.palmTrunk : P.dirtDark);
        if ((i - from) % 9 === 0) {
          const [px, pz] = off(p, side, p.hw + 0.34);
          rails.box(px, p.y + 0.2, pz, 0.14, 0.5, 0.14, hash(i, 3), P.chaletDark);
        }
      } else {
        // a white guard rail on short posts
        const [ax, az] = off(p, side, p.hw + 0.3), [bx, bz] = off(q, side, q.hw + 0.3);
        rails.quad([ax, p.y + 0.3, az], [bx, q.y + 0.3, bz], [bx, q.y + 0.5, bz], [ax, p.y + 0.5, az], P.rail);
        if ((i - from) % 12 === 0) {
          const [px, pz] = off(p, side, p.hw + 0.38);
          rails.box(px, p.y + 0.2, pz, 0.09, 0.52, 0.09, 0, P.railPost);
        }
      }
    }
  }
}
function wallsAndRails(ctx) {
  const walls = builder(), rails = builder();
  const M = SUMMIT_MOUTH;
  roadSides(walls, rails, drift, DRIFT_FENCE, (p, side, i) =>
    inFlatRange(LOOKOUT, p, side) || inFlatRange(SHRINE, p, side, 0) || (side < 0 && i + 3 > M.a && i < M.b)); // (open where the summit road turns off)
  // (open where the cave road joins, the old temple's walls instead of rails, Lava Island's bridges
  // have their own parapets (lava.js), and open into the plaza)
  // (the volcano climb and the spiral: no wall where one runs into the other, only along the gore between them)
  // (m: how far clear of the other road a wall has to be; where two roads merge the wall between them stops well short of the tip, so it never pokes out into the road)
  const over = (r, a, b, p, side, m = 0.35) => { const [x, z] = off(p, side, p.hw + 0.3); for (let k = a; k < b; k++) { const q = r[k]; if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.hw + m) ** 2) return true; } return false; };
  const nearPlaza = (p, side) => { const [x, z] = off(p, side, p.hw + 0.3); return Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.25; };
  roadSides(walls, rails, summit, M.i0, (p, side, i) => (side < 0 && i > SNOW_ROAD.iJoin - 45 && i < SNOW_ROAD.iJoin + 4) || Math.abs(i - JRUN.temple) < 24 ||
    p.span || (side > 0 && i > DESERT_UP.iM - 90 && i < DESERT_UP.iM + 40 && over(desertUp, 0, desertUp.length, p, side, 1.6)) || (i > summit.length - 80 && nearPlaza(p, side)));
  roadSides(walls, rails, desertUp, 0, (p, side, i) => p.span || !p.lava || i < 4 || i > desertUp.length - 6 || over(summit, DESERT.iF, DESERT_UP.iM + 40, p, side, 1.6));
  // the cave road outside the range: up to the cave mouth, and out of the monster head (not where
  // it runs alongside the jungle road at the meeting point)
  roadSides(walls, rails, cave, 0, (p, side, i) => (i > CAVE.iE - 2 && i < CAVE.iH + 2) || (i > cave.length - 40 && side > 0));
  void HALF;
  // rails round the lookout and stone walls round the temple garage's courtyard
  const L = LOOKOUT, S = SHRINE;
  const lw = (f, u, v) => [f.cx + f.ux * u + f.vx * v, f.cz + f.uz * u + f.vz * v];
  const railRun = (f, pts) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = lw(f, ...pts[k]), [bx, bz] = lw(f, ...pts[k + 1]);
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1));
      rails.quad([ax, f.y + 0.3, az], [bx, f.y + 0.3, bz], [bx, f.y + 0.5, bz], [ax, f.y + 0.5, az], P.rail);
      for (let j = 0; j <= n; j++) rails.box(ax + ((bx - ax) * j) / n, f.y + 0.2, az + ((bz - az) * j) / n, 0.09, 0.52, 0.09, 0, P.railPost);
    }
  };
  railRun(L, [[-L.hl - 0.15, L.d0 + 0.6], [-L.hl - 0.15, L.d1 + 0.12], [L.hl + 0.15, L.d1 + 0.12], [L.hl + 0.15, L.d0 + 0.6]]);
  const wallRun = (f, pts) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = lw(f, ...pts[k]), [bx, bz] = lw(f, ...pts[k + 1]);
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.6));
      for (let j = 0; j < n; j++) {
        const x0 = ax + ((bx - ax) * j) / n, z0 = az + ((bz - az) * j) / n, x1 = ax + ((bx - ax) * (j + 1)) / n, z1 = az + ((bz - az) * (j + 1)) / n;
        const h = Math.min(f === S ? 3.2 : 1.7, Math.max(0.4, heightAt((x0 + x1) / 2 + f.vx * 0.5, (z0 + z1) / 2 + f.vz * 0.5) - f.y)) + 0.06;
        for (let r = 0; r < Math.ceil(h / 0.36); r++) {
          const y0 = f.y - 0.15 + r * 0.36, y1 = Math.min(f.y + h, y0 + 0.36);
          walls.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], y1 >= f.y + h - 0.01 && hash(j, r) < 0.6 ? P.moss : P.wallStone[Math.floor(hash(j + k * 7 + (r % 2) * 0.5, r) * 3)]);
        }
      }
    }
  };
  wallRun(S, [[-S.hl - 0.05, S.d0 + 0.3], [-S.hl - 0.05, S.d1 + 0.05], [S.hl + 0.05, S.d1 + 0.05], [S.hl + 0.05, S.d0 + 0.3]]);
  const wm = walls.mesh(), rm = rails.mesh({ roughness: 0.75 });
  seeThrough(wm, onRange, -0.5); // (the range's roads fade with it while you're in the cave)
  seeThrough(rm, onRange, -0.5);
  ctx.group.add(wm, rm);
}

// --- Trees: cedars (tall, dark, layered) and pines ---------------------------------
const trunkMat = mat(P.trunk);
const cedarMats = P.cedar.map((c) => mat(c));
const pineMats = P.leaf.map((c) => mat(c));
export function cedar(rand, s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.11 * s, 0.9 * s, 5), trunkMat);
  trunk.position.y = 0.45 * s;
  g.add(trunk);
  const m = cedarMats[Math.floor(rand() * cedarMats.length)];
  [[0.6, 1.0, 0.95], [0.48, 0.9, 1.5], [0.36, 0.8, 2.0], [0.22, 0.7, 2.45]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 6), m);
    c.position.y = y * s;
    c.rotation.y = rand();
    g.add(c);
  });
  return shadowy(g);
}
export function pine(rand, s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 0.6 * s, 5), trunkMat);
  trunk.position.y = 0.3 * s;
  g.add(trunk);
  const m = rand() < 0.5 ? pineMats[3] : pineMats[0];
  [[0.75, 0.95, 0.75], [0.56, 0.8, 1.3], [0.36, 0.62, 1.78]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 6), m);
    c.position.y = y * s;
    c.rotation.y = rand();
    g.add(c);
  });
  return shadowy(g);
}
// a dusting of snow on a tree high up: a white tip on the top cone and, higher still, a band of
// snow on each tier of branches
const snowMat = mat(P.snow, { roughness: 0.9 });
const smooth01 = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
export function snowy(tree, amount) {
  const cones = tree.children.filter((m) => m.geometry?.type === 'ConeGeometry');
  cones.forEach((c, k) => {
    const { radius: r, height: h } = c.geometry.parameters;
    const top = k === cones.length - 1;
    if (!top && amount < 0.45) return;
    // the top 45% of the top cone, or a band from 40% to 65% up a lower one, a little bigger
    const a = top ? 0.55 : 0.4, b = top ? 1 : 0.65;
    const geo = new THREE.CylinderGeometry(r * (1 - b) * 1.1 + 0.001, r * (1 - a) * 1.1, h * (b - a), 6, 1, !top);
    const m = new THREE.Mesh(geo, snowMat);
    m.position.y = c.position.y - h / 2 + h * (a + b) / 2;
    m.rotation.y = c.rotation.y;
    m.castShadow = true;
    tree.add(m);
  });
}
function forest(ctx, tile, count) {
  const { rand } = ctx;
  let planted = 0, tries = 0;
  while (planted < count && tries < 4000) {
    tries++;
    const x = tile.cx + (rand() * 2 - 1) * (HALF - 0.7), z = tile.cz + (rand() * 2 - 1) * (HALF - 0.7);
    const nr = nearestRoad(x, z);
    if (nr.d < ROAD_W / 2 + (nr.road === drift ? 0.95 : 1.1) || !ctx.free(x, z, 0.55)) continue;
    if (inFlat(LOOKOUT, x, z, -1.2) || inFlat(SHRINE, x, z, -3)) continue;
    const y = heightAt(x, z);
    const slope = Math.hypot(heightAt(x + 0.4, z) - y, heightAt(x, z + 0.4) - y) / 0.4;
    if (slope > 1.1 || y > 12.2) continue;
    const s = 0.75 + rand() * 0.5;
    const mtn = ridgeMask(x, z) > 0.5 && y > 0.8;
    const tree = mtn ? (rand() < 0.6 ? cedar(rand, s) : pine(rand, s)) : pine(rand, s * 0.95);
    if (mtn && y > 8.8) snowy(tree, smooth01((y - 8.8) / 2.2));
    ctx.place(tree, { x, z, y: y - 0.08, yaw: rand() * 6.28 }, 0.5);
    breakable(ctx, tree, 'tree');
    planted++;
  }
}

// --- Signs ------------------------------------------------------------------------
export function canvasMat(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
}
// orange-and-white curve warning boards (chevrons pointing which way the road bends)
const chevronMats = [1, -1].map((dir) => canvasMat(128, 64, (c, w, h) => {
  c.fillStyle = P.chevron; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff8ee';
  for (const x0 of [30, 70]) {
    c.beginPath();
    const a = (x) => (dir > 0 ? x : w - x);
    c.moveTo(a(x0 - 14), 10); c.lineTo(a(x0 + 14), 32); c.lineTo(a(x0 - 14), 54); c.lineTo(a(x0 - 2), 54); c.lineTo(a(x0 + 26), 32); c.lineTo(a(x0 - 2), 10);
    c.closePath(); c.fill();
  }
}));
function chevronSign(dir) {
  const g = new THREE.Group();
  // (a plain board with the picture on a plane in front, so the static batching can merge them)
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.06), mat(P.chevron));
  board.position.y = 0.75;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), chevronMats[dir > 0 ? 0 : 1]);
  face.position.set(0, 0.75, 0.032);
  g.add(face);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), mat(P.railPost));
  post.position.set(0, 0.4, -0.05);
  g.add(board, post);
  return shadowy(g);
}
export function woodSign(lines) {
  const g = new THREE.Group();
  const face = canvasMat(256, 128, (c, w, h) => {
    c.fillStyle = '#7a4b33'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f6e7cc'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#f6e7cc'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 30px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
    c.fillText(lines[0], w / 2, 50);
    c.font = 'bold 26px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
    c.fillText(lines[1], w / 2, 92);
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.1), mat(P.woodDark));
  board.position.y = 1.35;
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), face);
  pic.position.set(0, 1.35, 0.052);
  g.add(board, pic);
  [-0.7, 0.7].forEach((x) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), mat(P.trunk));
    post.position.set(x, 0.7, -0.08);
    g.add(post);
  });
  return shadowy(g);
}

// --- Lanterns and the shrine gate -------------------------------------------------------
const stoneMat = mat(P.stone), stoneDark = mat(P.wallStone[1]);
function stoneLantern(s = 1) {
  const g = new THREE.Group();
  const parts = [
    [new THREE.CylinderGeometry(0.22, 0.26, 0.12, 6), 0.06, stoneDark],
    [new THREE.CylinderGeometry(0.08, 0.1, 0.5, 6), 0.37, stoneMat],
    [new THREE.CylinderGeometry(0.2, 0.16, 0.08, 6), 0.66, stoneMat],
    [new THREE.BoxGeometry(0.24, 0.22, 0.24), 0.81, glow.lantern],
    [new THREE.ConeGeometry(0.3, 0.2, 6), 1.02, stoneMat],
    [new THREE.IcosahedronGeometry(0.06, 0), 1.15, stoneMat],
  ];
  for (const [geo, y, m] of parts) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.y = y * s;
    mesh.scale.setScalar(s);
    g.add(mesh);
  }
  shadowy(g);
  const light = new THREE.PointLight(P.lampGlow, 0, 5, 1.6);
  light.position.y = 0.85 * s;
  g.add(light);
  g.userData.light = light;
  return g;
}
function shrineGate() {
  const g = new THREE.Group();
  const red = mat(P.shrine, { roughness: 0.7 }), dark = mat(P.shrineDark);
  [-0.62, 0.62].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.55, 7), red);
    post.position.set(x, 0.78, 0);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 7), dark);
    foot.position.set(x, 0.06, 0);
    g.add(post, foot);
  });
  const tie = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), red);
  tie.position.y = 1.22;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.2), red);
  top.position.y = 1.5;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, 0.26), dark);
  cap.position.y = 1.6;
  g.add(tie, top, cap);
  [-1, 1].forEach((s) => { // the cap's tips turn up a little
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.26), dark);
    tip.position.set(s * 1.06, 1.64, 0);
    tip.rotation.z = s * 0.3;
    g.add(tip);
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.05), dark);
  plaque.position.set(0, 1.36, 0.06);
  g.add(plaque);
  return shadowy(g);
}
function shrineHouse() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 0.85), stoneMat);
  base.position.y = 0.09;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.5), mat(P.standWood));
  body.position.y = 0.43;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.04), glow.lantern);
  door.position.set(0, 0.4, -0.26);
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0.38)]);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: 0.78, bevelEnabled: false });
  rg.translate(0, 0, -0.39);
  const roof = new THREE.Mesh(rg, mat(P.shrineDark));
  roof.position.y = 0.68;
  g.add(base, body, door, roof);
  return shadowy(g);
}

// --- The summit lookout: vending machine, bench, coin viewer, paper lanterns -------------
function vendingMachine() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.55), mat(P.vending, { roughness: 0.5 }));
  body.position.y = 0.75;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.72, 0.04), glow.vending);
  panel.position.set(0, 1.0, -0.28);
  g.add(body, panel);
  const cans = ['#e45a4c', '#3fb5a6', '#ffd35a', '#8b70d9', '#ff9a2e'];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.03), mat(cans[(k + r) % 5]));
    can.position.set(-0.22 + k * 0.11, 1.22 - r * 0.22, -0.305);
    g.add(can);
  }
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.05), mat(P.shrineDark));
  slot.position.set(0, 0.26, -0.28);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.65), mat(P.roof[0]));
  roof.position.y = 1.54;
  g.add(slot, roof);
  shadowy(g);
  const light = new THREE.PointLight(P.vendGlow, 0, 6, 1.4);
  light.position.set(0, 1.0, -0.9);
  g.add(light);
  g.userData.light = light;
  return g;
}
function bench() {
  const g = new THREE.Group();
  const wood = mat(P.standWood), dark = mat(P.woodDark);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.36), wood);
  seat.position.y = 0.4;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.06), wood);
  back.position.set(0, 0.65, -0.16);
  g.add(seat, back);
  [-0.5, 0.5].forEach((x) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.32), dark); leg.position.set(x, 0.2, 0); g.add(leg); });
  return shadowy(g);
}
function viewer() {
  const g = new THREE.Group();
  const m = mat('#3fb5a6', { roughness: 0.5 }), dark = mat(P.lampPost);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 6), dark);
  post.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.26), m);
  head.position.y = 1.0;
  g.add(post, head);
  [-0.08, 0.08].forEach((x) => { const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 6), dark); eye.rotation.x = Math.PI / 2; eye.position.set(x, 1.02, 0.18); g.add(eye); });
  return shadowy(g);
}
function lanternString(len) {
  const g = new THREE.Group();
  const pole = mat(P.trunk);
  [-len / 2, len / 2].forEach((x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 5), pole); p.position.set(x, 1.0, 0); g.add(p); });
  const n = 6;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, x = -len / 2 + len * t, y = 1.92 - Math.sin(Math.PI * t) * 0.32;
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 6), k % 2 ? glow.lantern : glow.lamp);
    l.position.set(x, y - 0.14, 0);
    g.add(l);
  }
  const wire = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.02), mat(P.shrineDark));
  wire.position.y = 1.78;
  g.add(wire);
  return shadowy(g);
}
// a group set up in a flat's own frame: x along the road, z away from it, y up from the flat
function flatFrame(f) {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.matrix.makeBasis(new THREE.Vector3(f.ux * f.side, 0, f.uz * f.side), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.vx, 0, f.vz)).setPosition(f.cx, f.y, f.cz);
  return g;
}
const toWorld = (f, u, v) => ({ x: f.cx + f.ux * u * f.side + f.vx * v, z: f.cz + f.uz * u * f.side + f.vz * v });

export function buildRidge() {
  const ctx = makeContext(71);
  wallsAndRails(ctx);

  // the lookout at the summit
  {
    const L = LOOKOUT, g = flatFrame(L);
    const put = (obj, u, v, yaw = 0, r = 0) => {
      obj.position.set(u, 0.03, v); obj.rotation.y = yaw; g.add(obj);
      if (r) { const w = toWorld(L, u, v); ctx.taken.push([w.x, w.z, r]); }
      return obj;
    };
    const vm = put(vendingMachine(), -L.hl + 0.6, L.d1 - 0.55, 0, 0.55);
    ctx.lights.push(vm.userData.light);
    // (the bench and the coin viewer sit by the vending machine: the lookout's east end is the
    // garage's, see garages.js)
    put(bench(), -1.45, L.d1 - 0.45, 0, 0.5);
    put(viewer(), -0.3, L.d1 - 0.35, 0, 0.3);
    put(lanternString(L.hl - 0.05), -L.hl / 2, L.d1 - 0.02);
    // paved, with a parking bay
    const paving = new THREE.Mesh(new THREE.PlaneGeometry(L.hl * 2, L.d1 - L.d0 + 0.1), mat(P.road, { roughness: 0.85 }));
    paving.rotation.x = -Math.PI / 2;
    paving.position.set(0, 0.04, (L.d0 + L.d1) / 2 - 0.05);
    paving.receiveShadow = true;
    g.add(paving);
    const lines = new THREE.Mesh(new THREE.BufferGeometry(), mat(P.roadLine));
    const v = [];
    for (const u of [-1.9, -0.1]) {
      const q = [[u - 0.06, L.d0 + 0.35], [u + 0.06, L.d0 + 0.35], [u + 0.06, L.d0 + 2.6], [u - 0.06, L.d0 + 2.6]];
      v.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    }
    const pv = [];
    for (let k = 0; k < v.length; k += 2) pv.push(v[k], 0.06, v[k + 1]);
    lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
    lines.geometry.computeVertexNormals();
    lines.material.side = THREE.DoubleSide;
    lines.receiveShadow = true;
    g.add(lines);
    // (the photo spot moved to the top of Lava Island)
    ctx.group.add(g);
  }

  // the temple garage's courtyard, carved into the cliff (the garage itself: see garages.js): a
  // stone lantern either side of the way in, a red gate up on the cliff top behind, and the old
  // little shrine up there too
  {
    const S = SHRINE, g = flatFrame(S);
    [-1, 1].forEach((s) => {
      const l = stoneLantern(1.05);
      l.position.set(s * (S.hl - 0.45), 0, S.d0 + 0.55);
      g.add(l);
      ctx.lights.push(l.userData.light);
      const w = toWorld(S, s * (S.hl - 0.45), S.d0 + 0.55);
      ctx.taken.push([w.x, w.z, 0.3]);
    });
    // gravel raked round the stones of the courtyard
    const gravel = new THREE.Mesh(new THREE.PlaneGeometry(S.hl * 2, S.d1 - S.d0 + 0.1), mat('#d9cfbb', { roughness: 0.95 }));
    gravel.rotation.x = -Math.PI / 2;
    gravel.position.set(0, 0.03, (S.d0 + S.d1) / 2);
    gravel.receiveShadow = true;
    g.add(gravel);
    const stones = new THREE.Mesh(new THREE.BufferGeometry(), stoneMat);
    const pv = [];
    for (let k = 0; k < 5; k++) { // stepping stones up to the garage's door
      const v = S.d0 + 0.45 + k * 0.42, u = (k % 2 ? 0.18 : -0.18), r = 0.2;
      for (let j = 0; j < 6; j++) { const a0 = (j / 6) * Math.PI * 2, a1 = ((j + 1) / 6) * Math.PI * 2; pv.push(u, 0.045, v, u + Math.cos(a1) * r, 0.045, v + Math.sin(a1) * r, u + Math.cos(a0) * r, 0.045, v + Math.sin(a0) * r); }
    }
    stones.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
    stones.geometry.computeVertexNormals();
    stones.receiveShadow = true;
    g.add(stones);
    // up on the cliff top behind: the red gate and the little shrine
    const top = toWorld(S, 0, S.d1 + 1.4), topY = heightAt(top.x, top.z) - S.y;
    const gate = shrineGate();
    gate.position.set(-1.6, heightAt(toWorld(S, -1.6, S.d1 + 1.0).x, toWorld(S, -1.6, S.d1 + 1.0).z) - S.y, S.d1 + 1.0);
    g.add(gate);
    const house = shrineHouse();
    house.position.set(1.2, topY - 0.05, S.d1 + 1.6);
    g.add(house);
    ctx.group.add(g);
  }

  // street lamps along the road, mostly on the uphill side, so they light the road and the walls
  for (let i = DRIFT_FENCE + 50; i < N - 40; i += 92) {
    const p = at(i);
    let side = p.cutL ? 1 : p.cutR ? -1 : (i / 92) % 2 ? 1 : -1;
    if (inFlatRange(LOOKOUT, p, side, 1.5) || inFlatRange(SHRINE, p, side, 1.5)) side = -side;
    if (inFlatRange(LOOKOUT, p, side, 1.5) || inFlatRange(SHRINE, p, side, 1.5)) continue;
    const cut = side > 0 ? p.cutL : p.cutR;
    const [x, z] = off(p, side, p.hw + (cut ? 0.4 : 0.55));
    const lamp = streetLamp();
    lamp.position.set(x, cut ? p.y : heightAt(x, z), z);
    lamp.rotation.y = Math.atan2(-p.nx * side, -p.nz * side) + Math.PI;
    ctx.group.add(lamp);
    ctx.lights.push(lamp.userData.light);
  }

  // hairpins: chevron boards round the outside, a stone lantern on the knoll inside
  const pins = [];
  for (let i = DRIFT_FENCE; i < N; i++) {
    if (!at(i).pin) continue;
    const a = i;
    while (i < N && at(i).pin) i++;
    if (i - a > 25) pins.push([a, i - 1]);
  }
  for (const [a, b] of pins) {
    const m = Math.round((a + b) / 2), p = at(m), pa = at(m - 6), pb = at(m + 6);
    const inner = Math.sign((pb.tx - pa.tx) * p.nx + (pb.tz - pa.tz) * p.nz) || 1;
    const outer = -inner;
    if (b - a > 60) {
      for (const f of [-0.32, 0, 0.32]) {
        const q = at(Math.round(m + f * (b - a)));
        const cut = outer > 0 ? q.cutL : q.cutR;
        const [x, z] = off(q, outer, q.hw + (cut ? 0.62 : 0.75));
        const s = chevronSign(-outer); // arrows point the way uphill traffic turns
        s.position.set(x, cut ? q.y + Math.min(1.2, Math.max(0, heightAt(x, z) - q.y)) : q.y, z);
        s.rotation.y = Math.atan2(-outer * q.nx, -outer * q.nz);
        ctx.group.add(s);
      }
      // the knoll inside the hairpin
      const R = 1 / Math.max(0.2, p.kap);
      const kx = p.x + p.nx * inner * R, kz = p.z + p.nz * inner * R;
      if (Math.hypot(kx - p.x, kz - p.z) > p.hw + 0.8) {
        const l = stoneLantern(0.85);
        l.position.set(kx, heightAt(kx, kz) - 0.02, kz);
        ctx.group.add(l);
        ctx.lights.push(l.userData.light);
      }
    }
  }

  // an entrance sign where it leaves the link road
  {
    const p = at(DRIFT_FENCE + 10);
    const [x, z] = off(p, -1, p.hw + 1.4);
    const sign = woodSign(['LANTERN RIDGE', 'drift road  ↑']);
    sign.scale.setScalar(0.85);
    ctx.place(sign, { x, z, y: heightAt(x, z) - 0.05, yaw: -0.25 }, 0.6);
  }

  // cedar and pine forest over the mountain, a few lighter pines on the low ground, mossy rocks
  forest(ctx, TILES[8], 95);
  forest(ctx, TILES[7], 70);
  forest(ctx, TILES[9], 40);
  const mossy = mat(P.wallStone[1]);
  for (let k = 0; k < 40; k++) {
    const tile = TILES[7 + (k % 3)];
    const x = tile.cx + (ctx.rand() * 2 - 1) * (HALF - 0.6), z = tile.cz + (ctx.rand() * 2 - 1) * (HALF - 0.6);
    if (nearestRoad(x, z).d < ROAD_W / 2 + 0.9 || !ctx.free(x, z, 0.4) || inFlat(LOOKOUT, x, z, -1) || inFlat(SHRINE, x, z, -3)) continue;
    rock(ctx, x, z, 0.2 + ctx.rand() * 0.4, mossy);
  }
  void link;
  return ctx;
}
