import * as THREE from 'three';
import { P } from './palette.js';
import { makeCar } from './car.js';
import { TILES, HALF, track, exitLane, road, beside, band, stripMesh, nearestRoad, heightAt, ROAD_W, CREST } from './terrain.js';
import { mat, shadowy, makeContext, settle, scatterTrees, scatterFlowers, rock, streetLamp } from './props.js';

// Hilltop Raceway (ref 29), two tiles wide. The tunnel road runs straight onto the start
// straight under the chequered arch. The circuit climbs a hill, drops into a tight hairpin,
// rolls back over the jump crest and sweeps round to the start again. After a lap, a painted
// exit lane with an EXIT sign peels off to the north edge, where the next area will join.

const HW = track.width / 2;
const N = track.length;
const wrap = (i) => ((i % N) + N) % N;
const CURB = 0.42; // curb width, just outside the track edge

const nearestIndex = (r, x, z) => {
  let best = Infinity, bi = 0;
  r.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) { best = d; bi = i; }
  });
  return bi;
};
const nearestTrackIndex = (x, z) => nearestIndex(track, x, z);
// distance from a point to a road's centreline (by its samples)
const distTo = (r, x, z) => {
  let best = Infinity;
  for (let i = 0; i < r.length; i += 2) best = Math.min(best, (r[i].x - x) ** 2 + (r[i].z - z) ** 2);
  return Math.sqrt(best);
};

// is a point inside the track loop? (even-odd test against the centreline)
export function insideTrack(x, z) {
  let inside = false;
  for (let i = 0, j = N - 1; i < N; j = i++) {
    const a = track[i], b = track[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

// signed curvature at sample i (1/radius; positive turns towards the left normal)
const curvature = (i, k = 10) => {
  const a = track[wrap(i - k)], b = track[wrap(i + k)];
  return Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / (2 * k * 0.104);
};
const CURV = track.map((_, i) => curvature(i));
// corners: anything tighter than a radius of about 13, widened a little each way
const corner = CURV.map((_, i) => {
  for (let k = -14; k <= 14; k += 2) if (Math.abs(CURV[wrap(i + k)]) > 1 / 13) return true;
  return false;
});

// where the exit lane and the tunnel road meet the track, the curbs and edge lines stop
const isGap = (x, z) => distTo(exitLane, x, z) < exitLane.width / 2 + 0.35 || distTo(road, x, z) < ROAD_W / 2 + 0.35;
const sideAt = (i, side, off) => {
  const p = track[i];
  return [p.x + p.nx * side * off, p.z + p.nz * side * off];
};

// red-and-white curbs on the corners and down the start straight, both sides
function curbs(group, startFrom, startTo) {
  const red = [], white = [];
  const step = 6;
  for (const side of [1, -1]) {
    for (let i = 0; i < N; i += step) {
      const straight = i >= startFrom && i <= startTo;
      if (!corner[i] && !straight) continue;
      const [x, z] = sideAt(i, side, HW + CURB / 2);
      if (isGap(x, z)) continue;
      const to = Math.min(N - 1, i + step);
      const verts = side > 0 ? band(track, HW, HW + CURB, 0.06, i, to) : band(track, -HW - CURB, -HW, 0.06, i, to);
      ((i / step) % 2 ? white : red).push(...verts);
    }
  }
  group.add(stripMesh(red, P.curbRed), stripMesh(white, P.curbWhite));
}

// thin white lines just inside both edges of the track and the exit lane
function edgeLines(group) {
  const v = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < N; i += 2) {
      const [x, z] = sideAt(i, side, HW - 0.14);
      if (isGap(x, z)) continue;
      const a = side > 0 ? HW - 0.2 : -HW + 0.08, b = a + 0.12;
      v.push(...band(track, a, b, 0.058, i, Math.min(N - 1, i + 2)));
    }
    const ehw = exitLane.width / 2;
    for (let i = 0; i < exitLane.length - 1; i += 2) {
      const p = exitLane[i];
      const x = p.x + p.nx * side * (ehw - 0.14), z = p.z + p.nz * side * (ehw - 0.14);
      if (distTo(track, x, z) < HW + 0.2) continue; // not across the track where they overlap
      const a = side > 0 ? ehw - 0.2 : -ehw + 0.08;
      v.push(...band(exitLane, a, a + 0.12, 0.056, i, Math.min(exitLane.length - 1, i + 2)));
    }
  }
  group.add(stripMesh(v, P.curbWhite));
}

// a flat painted arrow on the road, pointing along `yaw`
const arrowShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.75, -0.13); s.lineTo(0.15, -0.13); s.lineTo(0.15, -0.36); s.lineTo(0.75, 0);
  s.lineTo(0.15, 0.36); s.lineTo(0.15, 0.13); s.lineTo(-0.75, 0.13); s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
})();
function paintArrow(group, x, z, y, yaw, scale = 1) {
  const m = new THREE.Mesh(arrowShape, mat(P.curbWhite, { side: THREE.DoubleSide }));
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  m.scale.setScalar(scale);
  m.receiveShadow = true;
  m.userData.noInk = true;
  group.add(m);
}

// chequered squares laid flat across the track at sample i
function startLine(group, i) {
  const p = track[i];
  const yaw = Math.atan2(-p.tz, p.tx);
  const dark = mat(P.checker), light = mat(P.curbWhite);
  const cols = 8, size = track.width / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      const sq = new THREE.Mesh(new THREE.BoxGeometry(size, 0.02, size), (r + c) % 2 ? dark : light);
      const lat = -HW + size * (c + 0.5), lon = (r - 0.5) * size;
      sq.position.set(p.x + p.nx * lat + p.tx * lon, p.y + 0.07, p.z + p.nz * lat + p.tz * lon);
      sq.rotation.y = yaw;
      sq.receiveShadow = true;
      sq.userData.noInk = true;
      group.add(sq);
    }
  }
}

function arch(i) {
  const p = track[i];
  const g = new THREE.Group();
  const post = mat(P.curbWhite), red = mat(P.curbRed), dark = mat(P.checker);
  const span = HW + 0.7;
  [span, -span].forEach((z) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.7, 0.34), red);
    pillar.position.set(0, 1.35, z);
    g.add(pillar);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, span * 2 + 0.34), post);
  beam.position.y = 2.95;
  g.add(beam);
  // chequered band on both faces of the beam
  const n = 12, w = (span * 2) / n;
  for (let k = 0; k < n; k++) {
    for (let r = 0; r < 2; r++) {
      const sq = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, w), (k + r) % 2 ? dark : post);
      sq.position.set(0, 2.85 + r * 0.2, -span + w * (k + 0.5));
      sq.userData.noInk = true;
      g.add(sq);
    }
  }
  const flagMats = P.seat.map((c) => mat(c));
  [-span, 0, span].forEach((z, k) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), post);
    pole.position.set(0, 3.6, z);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.42), flagMats[k % flagMats.length]);
    flag.position.set(0, 3.8, z + 0.22);
    g.add(pole, flag);
  });
  shadowy(g);
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = Math.atan2(-p.tz, p.tx);
  return g;
}

// A green road sign on two posts with "EXIT" and an arrow up and to the left
function exitSign() {
  const g = new THREE.Group();
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#2f9e6a';
  c.fillRect(0, 0, 256, 128);
  c.strokeStyle = '#fbf4e6';
  c.lineWidth = 8;
  c.strokeRect(9, 9, 238, 110);
  c.fillStyle = '#fbf4e6';
  c.font = 'bold 64px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  c.textBaseline = 'middle';
  c.fillText('EXIT', 92, 68);
  // a chunky arrow bending up and to the left
  c.lineWidth = 13;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(62, 104); c.lineTo(62, 62); c.lineTo(34, 36);
  c.stroke();
  c.beginPath();
  c.moveTo(28, 62); c.lineTo(26, 28); c.lineTo(60, 30);
  c.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const green = mat('#2f9e6a');
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  // BoxGeometry faces: +x, -x, +y, -y, +z, -z. The sign faces +z.
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 0.1), [green, green, green, green, face, green]);
  board.position.y = 2.05;
  g.add(board);
  [-0.7, 0.7].forEach((x) => {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.1), mat(P.lampPost));
    pole.position.set(x, 1.05, -0.08);
    g.add(pole);
  });
  return shadowy(g);
}

function grandstand() {
  const g = new THREE.Group();
  const concrete = mat(P.stand);
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4 + r * 0.4, 0.7), concrete);
    step.position.set(0, (0.4 + r * 0.4) / 2, -r * 0.7);
    g.add(step);
    // a row of little coloured seats
    for (let s = 0; s < 8; s++) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.26), mat(P.seat[(s + r) % P.seat.length]));
      seat.position.set(-1.8 + s * 0.51, 0.5 + r * 0.4, -r * 0.7 - 0.1);
      g.add(seat);
    }
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 0.16), concrete);
  back.position.set(0, 1.1, -rows * 0.7 + 0.25);
  g.add(back);
  [-2.1, 2.1].forEach((x) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.14), mat(P.lampPost));
    post.position.set(x, 1.25, 0.3);
    g.add(post);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 2.7), mat(P.curbRed, { roughness: 0.7 }));
  roof.position.set(0, 2.55, -0.75);
  roof.rotation.x = -0.08;
  g.add(roof);
  return shadowy(g);
}

function pitGarage() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 2.0), mat(P.garage));
  body.position.y = 0.8;
  g.add(body);
  [-1.3, 0, 1.3].forEach((x) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 0.06), mat(P.lampPost));
    door.position.set(x, 0.55, 1.02);
    g.add(door);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.08), mat(P.window, { emissive: P.windowGlow, emissiveIntensity: 0 }));
    lamp.position.set(x, 1.3, 1.03);
    g.add(lamp);
  });
  // chequered trim along the roof edge
  for (let k = 0; k < 14; k++) {
    const sq = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.06), mat(k % 2 ? P.checker : P.curbWhite));
    sq.position.set(-1.95 + k * 0.3, 1.5, 1.03);
    sq.userData.noInk = true;
    g.add(sq);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.12, 2.3), mat(P.curbRed));
  roof.position.y = 1.66;
  g.add(roof);
  return shadowy(g);
}

function tyreStack(rand) {
  const g = new THREE.Group();
  const black = mat(P.tyre), white = mat(P.curbWhite);
  const n = 3 + Math.floor(rand() * 2);
  for (let k = 0; k < n; k++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8), k % 2 ? white : black);
    t.position.y = 0.1 + k * 0.2;
    g.add(t);
  }
  return shadowy(g);
}

function trophy() {
  const g = new THREE.Group();
  const gold = mat(P.trophy, { roughness: 0.35, metalness: 0.3 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.2), mat(P.stand));
  base.position.y = 0.25;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 0.7, 8), gold);
  stem.position.y = 0.85;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.32, 1.0, 8), gold);
  cup.position.y = 1.7;
  g.add(base, stem, cup);
  [0.78, -0.78].forEach((x) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 5, 8), gold);
    h.position.set(x, 1.75, 0);
    g.add(h);
  });
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), gold);
  star.position.y = 2.45;
  g.add(star);
  return shadowy(g);
}

function raceCar(body, ctx, speed, lane, offset) {
  const racer = makeCar({ body });
  racer.children.filter((o) => o.position.y > 1.08).forEach((o) => racer.remove(o)); // no roof rack on a racer
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.02, 0.22), mat(P.curbWhite));
  stripe.position.y = 1.08;
  stripe.userData.noInk = true;
  racer.add(stripe);
  racer.rotation.order = 'YXZ';
  shadowy(racer);
  ctx.group.add(racer);
  ctx.racers.push(racer);
  ctx.ticks.push((t) => {
    const s = ((t * speed) / 0.104 + offset) % N;
    const i = Math.floor(s), f = s - i;
    const a = track[i], b = track[(i + 1) % N];
    racer.position.set(
      a.x + (b.x - a.x) * f + a.nx * lane,
      a.y + (b.y - a.y) * f + 0.045,
      a.z + (b.z - a.z) * f + a.nz * lane
    );
    // nose up and down with the hills
    const ahead = track[(i + 7) % N], behind = track[(i - 7 + N) % N];
    racer.rotation.set(0, Math.atan2(-a.tz, a.tx), Math.atan2(ahead.y - behind.y, 1.46));
    racer.wheels.forEach((w) => (w.rotation.z = -t * speed * 3.4));
  });
}

// Tiles 4 and 5: Hilltop Raceway, one flowing circuit across two tiles
export function buildRaceway() {
  const tiles = [TILES[3], TILES[4]];
  const ctx = makeContext(37);
  ctx.racers = [];
  const onBoard = (x, z, m = 0.5) => tiles.some((t) => Math.abs(x - t.cx) < HALF - m && Math.abs(z - t.cz) < HALF - m);
  const clearOfLanes = (x, z, r) => distTo(exitLane, x, z) > exitLane.width / 2 + r && distTo(road, x, z) > ROAD_W / 2 + r;

  // Start/finish just after the tunnel road joins, with the arch over it
  const s0 = nearestTrackIndex(47.6, -28.5);
  const split = nearestTrackIndex(exitLane[0].x, exitLane[0].z);
  const climb = nearestTrackIndex(62, -29.6);
  curbs(ctx.group, nearestTrackIndex(44.6, -28.2), climb);
  edgeLines(ctx.group);
  startLine(ctx.group, s0);
  ctx.group.add(arch(s0));
  for (const side of [1, -1]) ctx.taken.push([...sideAt(s0, side, HW + 0.7), 0.4]);

  // The exit: arrows on the left half of the start straight bending off into the lane, then
  // more arrows down the lane, and the EXIT sign standing in the gore between the two
  const exitSide = Math.sign((exitLane[20].x - track[split].x) * track[split].nx + (exitLane[20].z - track[split].z) * track[split].nz);
  [-60, -30].forEach((back, k) => {
    const i = wrap(split + back), p = track[i];
    const yaw = Math.atan2(-p.tz, p.tx) + exitSide * (k ? 0.32 : 0.16); // turns a little more each time
    paintArrow(ctx.group, p.x + p.nx * exitSide * 0.9, p.z + p.nz * exitSide * 0.9, p.y + 0.065, yaw, 0.9);
  });
  [10, 34].forEach((j) => {
    const p = exitLane[j], q = exitLane[j + 3];
    paintArrow(ctx.group, p.x, p.z, p.y + 0.062, Math.atan2(-(q.z - p.z), q.x - p.x), 0.9);
  });
  {
    // the gore: the first point where lane and track have parted enough to stand a sign between them
    let j = 0;
    while (j < exitLane.length - 1 && distTo(track, exitLane[j].x, exitLane[j].z) < HW + exitLane.width / 2 + 1.4) j++;
    const p = exitLane[j];
    const ti = nearestTrackIndex(p.x, p.z), q = track[ti];
    const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const gap = l - HW - exitLane.width / 2;
    const x = p.x + (dx / l) * (exitLane.width / 2 + gap / 2), z = p.z + (dz / l) * (exitLane.width / 2 + gap / 2);
    // face drivers coming along the start straight
    const yaw = Math.atan2(-q.tx, -q.tz) + Math.PI;
    ctx.place(exitSign(), { x, z, y: heightAt(x, z) - 0.05, yaw }, 0.35);
    ctx.exitSign = { x, z };
  }

  // Two grandstands on the far side of the start straight, looking across it at the arch
  [44.2, 51.6].forEach((x) => {
    const i = nearestTrackIndex(x, -28.4);
    const z = track[i].z - (HW + 2.3);
    ctx.place(grandstand(), { x, z, y: settle(x, z, 1.4), yaw: 0 }, 2.6);
  });
  // Pit garage in the infield, doors onto the start straight
  {
    const x = 58.4, i = nearestTrackIndex(x, -29);
    const z = track[i].z + HW + 2.4;
    ctx.place(pitGarage(), { x, z, y: settle(x, z, 1.6), yaw: Math.PI }, 2.6);
  }
  // Golden trophy on top of the infield hill
  {
    const x = 52, z = -22.4;
    ctx.place(trophy(), { x, z, y: settle(x, z, 0.6), yaw: 0.3 }, 1.4);
  }

  // Little pennant flags on both sides of the jump crest, so you can see it coming
  {
    const i = nearestTrackIndex(CREST.x, CREST.z);
    const pole = mat(P.curbWhite);
    [1, -1].forEach((side, k) => {
      const [x, z] = sideAt(i, side, HW + CURB + 0.35);
      const g = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 5), pole);
      stick.position.y = 0.75;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 3), mat(P.seat[k ? 1 : 0]));
      flag.rotation.z = -Math.PI / 2;
      flag.position.set(0.3, 1.3, 0);
      g.add(stick, flag);
      ctx.place(shadowy(g), { x, z, y: heightAt(x, z) - 0.05, yaw: Math.atan2(-track[i].tz, track[i].tx) + Math.PI }, 0.2);
    });
  }

  // Tyre stacks round the outside of each corner
  for (let i = 0; i < N; i += 16) {
    if (Math.abs(CURV[i]) < 1 / 9) continue;
    const out = -Math.sign(CURV[i]);
    const [x, z] = sideAt(i, out, HW + CURB + 0.75);
    if (!onBoard(x, z) || !clearOfLanes(x, z, 0.8) || distTo(track, x, z) < HW + CURB + 0.5 || !ctx.free(x, z, 0.35)) continue;
    ctx.place(tyreStack(ctx.rand), { x, z, y: heightAt(x, z) - 0.03, yaw: ctx.rand() * 3 }, 0.45);
  }
  // and a little wall of them on the hairpin's outside and where the jump lands
  for (const [ax, az] of [[81.3, -27.6], [81.0, -30.4], [55.3, -14.0], [52.4, -13.6]]) {
    if (onBoard(ax, az, 0.4) && ctx.free(ax, az, 0.35) && distTo(track, ax, az) > HW + CURB + 0.4) ctx.place(tyreStack(ctx.rand), { x: ax, z: az, y: heightAt(ax, az) - 0.03 }, 0.45);
  }

  // Two race cars lapping, a blue one and a purple one
  raceCar(P.raceCar, ctx, 6.2, -0.6, 0);
  raceCar(P.raceCar2, ctx, 5.6, 0.65, 380);

  // Street lamps round the circuit (they light up at dusk)
  [[48.6, -1], [66, 1], [77.5, -1], [70, 1], [58, 1], [46, -1], [41.6, 1]].forEach(([x, side], k) => {
    const zGuess = k < 3 ? -30 : -18;
    const i = nearestTrackIndex(x, k === 6 ? -21 : zGuess);
    for (const s of [side, -side]) {
      const at = beside(i, s, HW + CURB + 0.45, track);
      if (!onBoard(at.x, at.z) || !clearOfLanes(at.x, at.z, 0.6) || !ctx.free(at.x, at.z, 0.4)) continue;
      at.yaw += Math.PI; // arm reaches over the track
      ctx.lights.push(ctx.place(streetLamp(), at, 0.4).userData.light);
      break;
    }
  });

  // Trees on the hills round the circuit, flowers and rocks
  tiles.forEach((tile) => {
    scatterTrees(ctx, tile, 24, { ok: (x, z) => (!insideTrack(x, z) || ctx.rand() < 0.12) && Math.hypot(x - CREST.x, z - CREST.z) > 3, pineOdds: 0.5, blossomOdds: 0.12 });
    for (let k = 0; k < 8; k++) {
      const x = tile.cx + (ctx.rand() * 2 - 1) * 11, z = tile.cz + (ctx.rand() * 2 - 1) * 11;
      if (!ctx.free(x, z, 0.5) || nearestRoad(x, z).d < ROAD_W / 2 + 0.8) continue;
      rock(ctx, x, z, 0.2 + ctx.rand() * 0.3);
    }
    scatterFlowers(ctx, tile, 24, (x, z) => insideTrack(x, z) || ctx.rand() < 0.25);
  });
  return ctx;
}
