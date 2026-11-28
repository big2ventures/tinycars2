import * as THREE from 'three';
import { P } from './palette.js';
import { makeCar } from './car.js';
import { TILES, track, beside, band, stripMesh, nearestRoad, ROAD_W } from './terrain.js';
import { mat, shadowy, makeContext, settle, scatterTrees, scatterFlowers, rock, lampsAlong } from './props.js';

// Hilltop Raceway (ref 29), two tiles wide: a big circuit with red-and-white curbs, a chequered
// start arch, grandstands, a pit garage, tyre stacks, a golden trophy on the infield hill
// and two little race cars doing laps.

const HW = track.width / 2;
// on this loop the left-hand side is always the outside
const OUT = 1;

const nearestTrackIndex = (x, z) => {
  let best = Infinity, bi = 0;
  track.forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) { best = d; bi = i; }
  });
  return bi;
};

// is a point inside the track loop? (even-odd test against the centreline)
export function insideTrack(x, z) {
  let inside = false;
  for (let i = 0, j = track.length - 1; i < track.length; j = i++) {
    const a = track[i], b = track[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function curbs(group) {
  const red = [], white = [];
  const step = 7;
  for (let i = 0, k = 0; i < track.length; i += step, k++) {
    const to = Math.min(track.length - 1, i + step);
    const list = k % 2 ? white : red;
    list.push(...band(track, HW, HW + 0.34, 0.055, i, to), ...band(track, -HW - 0.34, -HW, 0.055, i, to));
  }
  // close the loop's last little gap
  red.push(...band(track, HW, HW + 0.34, 0.055, track.length - 1, track.length - 1));
  group.add(stripMesh(red, P.curbRed), stripMesh(white, P.curbWhite));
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
  shadowy(racer);
  ctx.group.add(racer);
  ctx.racers.push(racer);
  ctx.ticks.push((t) => {
    const s = ((t * speed) / 0.104 + offset) % track.length;
    const i = Math.floor(s), f = s - i;
    const a = track[i], b = track[(i + 1) % track.length];
    racer.position.set(
      a.x + (b.x - a.x) * f + a.nx * lane,
      a.y + (b.y - a.y) * f + 0.045,
      a.z + (b.z - a.z) * f + a.nz * lane
    );
    racer.rotation.y = Math.atan2(-a.tz, a.tx);
    racer.wheels.forEach((w) => (w.rotation.z = -t * speed * 3.4));
  });
}

// Tiles 4 and 5: Hilltop Raceway, one big circuit across two tiles
export function buildRaceway() {
  const tiles = [TILES[3], TILES[4]];
  const ctx = makeContext(37);
  ctx.racers = [];
  curbs(ctx.group);

  // Start/finish on the long top straight
  const s0 = nearestTrackIndex(55, -15.4);
  startLine(ctx.group, s0);
  ctx.group.add(arch(s0));
  ctx.taken.push([track[s0].x + track[s0].nx * (HW + 0.7), track[s0].z + track[s0].nz * (HW + 0.7), 0.4]);
  ctx.taken.push([track[s0].x - track[s0].nx * (HW + 0.7), track[s0].z - track[s0].nz * (HW + 0.7), 0.4]);

  // Two grandstands in the infield, facing the top straight
  [[49.5, -15.4], [62.5, -16]].forEach(([x, z]) => {
    const at = beside(nearestTrackIndex(x, z), -OUT, HW + 1.3, track);
    at.y = settle(at.x, at.z, 1.4);
    ctx.place(grandstand(), at, 2.6);
  });
  // Pit garage outside the bottom of the big hairpin
  {
    const at = beside(nearestTrackIndex(72.5, -28), OUT, HW + 1.9, track);
    at.y = settle(at.x, at.z, 1.4);
    ctx.place(pitGarage(), at, 2.6);
  }
  // Tyre stacks on the outside of the corners
  [[80.8, -18.8], [80.6, -24.6], [44.5, -33], [41, -30.2], [41.2, -17.6]].forEach(([x, z]) => {
    const i = nearestTrackIndex(x, z);
    [-0.7, 0, 0.7].forEach((along) => {
      const j = (i + Math.round(along * 9) + track.length) % track.length;
      const at = beside(j, OUT, HW + 0.9, track);
      ctx.place(tyreStack(ctx.rand), at, 0.45);
    });
  });

  // Golden trophy on the little hill in the infield
  {
    const x = 72, z = -21.4;
    ctx.place(trophy(), { x, z, y: settle(x, z, 0.6), yaw: 0.3 }, 1.4);
  }

  // Two race cars lapping, a blue one and a purple one
  raceCar(P.raceCar, ctx, 6.2, -0.55, 0);
  raceCar(P.raceCar2, ctx, 5.6, 0.6, 340);

  lampsAlong(ctx, 3, [0.25, 0.75], track);
  lampsAlong(ctx, 4, [0.2, 0.55, 0.9], track);

  // Trees on the hills round the circuit, flowers and rocks
  tiles.forEach((tile) => {
    scatterTrees(ctx, tile, 26, { ok: (x, z) => !insideTrack(x, z) || ctx.rand() < 0.12, pineOdds: 0.5, blossomOdds: 0.12 });
    for (let k = 0; k < 8; k++) {
      const x = tile.cx + (ctx.rand() * 2 - 1) * 11, z = tile.cz + (ctx.rand() * 2 - 1) * 11;
      if (!ctx.free(x, z, 0.5) || nearestRoad(x, z).d < ROAD_W / 2 + 0.8) continue;
      rock(ctx, x, z, 0.2 + ctx.rand() * 0.3);
    }
    scatterFlowers(ctx, tile, 24, (x, z) => insideTrack(x, z) || ctx.rand() < 0.25);
  });
  return ctx;
}
