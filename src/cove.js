import * as THREE from 'three';
import { P } from './palette.js';
import { glow } from './glow.js';
import { makeCar } from './car.js';
import { TILES, ROAD_W, sea, headland, seaDist, nearestRoad, heightAt, roadAt } from './terrain.js';
import { mat, shadowy, makeContext, settle, clearOfRoad, cottage, scatterTrees, scatterFlowers, rock, lampsAlong } from './props.js';
import { harborZone } from './harbor.js';
import { breakable } from './breakables.js';

// Tile 2: Lighthouse Cove. The road from the meadow runs past a sandy bay
// with beach huts, a little pier, umbrellas, an ice cream van, and a lighthouse on the rocks.

// a point on the shore circle: angle in degrees, distance from the shoreline (+ is inland)
const shore = (deg, inland) => {
  const a = (deg * Math.PI) / 180;
  const r = sea.r + inland;
  return { x: sea.x + Math.cos(a) * r, z: sea.z + Math.sin(a) * r };
};
// yaw that turns an object's front (+z) to face the sea
const faceSea = (x, z) => Math.atan2(sea.x - x, sea.z - z);

function lighthouse() {
  const g = new THREE.Group();
  const red = mat(P.lighthouseRed, { roughness: 0.6 }), white = mat(P.lighthouseWhite, { roughness: 0.6 });
  const bands = 5, h = 0.72;
  for (let i = 0; i < bands; i++) {
    const r0 = 0.78 - i * 0.06, r1 = 0.78 - (i + 1) * 0.06;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8), i % 2 ? white : red);
    band.position.y = h * i + h / 2;
    g.add(band);
  }
  const top = bands * h;
  const dark = mat(P.lampPost, { roughness: 0.6 });
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 8), dark);
  gallery.position.y = top + 0.06;
  const room = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.6, 8), glow.lighthouse);
  room.position.y = top + 0.42;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.55, 8), red);
  cap.position.y = top + 0.99;
  const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), dark);
  knob.position.y = top + 1.3;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.6, 0.08), mat(P.woodDark));
  door.position.set(0, 0.3, 0.76);
  g.add(gallery, room, cap, knob, door);
  // little portholes up the tower
  [1.1, 2.5].forEach((y, i) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.06), glow.window);
    w.position.set(0, y, 0.74 - i * 0.12);
    g.add(w);
  });
  shadowy(g);

  // sweeping light beam, only visible at dusk
  const beam = new THREE.Group();
  beam.position.y = top + 0.42;
  const coneGeo = new THREE.ConeGeometry(1.3, 9, 10, 1, true);
  coneGeo.translate(0, -4.5, 0);
  coneGeo.rotateZ(Math.PI / 2);
  [0, Math.PI].forEach((a) => {
    const c = new THREE.Mesh(coneGeo, glow.beam);
    c.rotation.y = a;
    c.userData.noInk = true;
    c.renderOrder = 2;
    beam.add(c);
  });
  g.add(beam);
  const light = new THREE.PointLight(P.lampGlow, 0, 10, 1.4);
  light.position.y = top + 0.42;
  g.add(light);
  g.userData = { beam, light };
  return g;
}

function pier(ctx, start, dir, length) {
  const g = new THREE.Group();
  const plank = mat(P.plank), post = mat(P.woodDark);
  const y = sea.level + 0.4;
  const steps = Math.round(length / 0.36);
  for (let i = 0; i < steps; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 1.3), plank);
    p.position.set(i * 0.36, y, 0);
    g.add(p);
    if (i % 4 === 1) {
      [0.58, -0.58].forEach((z) => {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), post);
        s.position.set(i * 0.36, y - 1.05, z);
        g.add(s);
      });
    }
  }
  // posts at the end for tying up a boat
  [0.58, -0.58].forEach((z) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6), post);
    s.position.set((steps - 1) * 0.36, y + 0.25, z);
    g.add(s);
  });
  shadowy(g);
  g.position.set(start.x, 0, start.z);
  g.rotation.y = Math.atan2(-dir.z, dir.x);
  ctx.group.add(g);
  return { endX: start.x + dir.x * length, endZ: start.z + dir.z * length };
}

function boat() {
  const g = new THREE.Group();
  const shape = new THREE.Shape([
    new THREE.Vector2(-0.9, 0.35), new THREE.Vector2(0.75, 0.35), new THREE.Vector2(1.05, 0.5),
    new THREE.Vector2(0.6, 0), new THREE.Vector2(-0.8, 0),
  ]);
  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
  hullGeo.translate(0, 0, -0.35);
  const hull = new THREE.Mesh(hullGeo, mat(P.boat, { roughness: 0.6 }));
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.8), mat(P.lighthouseWhite));
  rim.position.y = 0.37;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.66), mat(P.plank));
  seat.position.set(-0.1, 0.28, 0);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.5), mat(P.lighthouseWhite));
  cabin.position.set(0.2, 0.55, 0);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.3), glow.window);
  win.position.set(0.2, 0.6, 0);
  g.add(hull, rim, seat, cabin, win);
  return shadowy(g);
}

function umbrella(color) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), mat(P.lighthouseWhite));
  pole.position.y = 0.75;
  pole.rotation.z = 0.12;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.35, 8), mat(color, { roughness: 0.7 }));
  top.position.set(-0.09, 1.55, 0);
  top.rotation.z = 0.12;
  g.add(pole, top);
  return shadowy(g);
}

function towel(color) {
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 1.1), mat(color));
  t.receiveShadow = true;
  return t;
}

// Pink ice cream van (ref 21): the little car with a giant cone on its roof
function iceCreamVan() {
  const van = makeCar({ body: P.iceCreamVan });
  // swap the suitcase for a cone
  van.children.filter((o) => o.position.y > 1.15).forEach((o) => van.remove(o));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.6, 8), mat(P.cone));
  cone.rotation.z = Math.PI;
  cone.position.set(-0.22, 1.42, 0);
  const scoop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mat(P.scoop, { roughness: 0.7 }));
  scoop.position.set(-0.22, 1.82, 0);
  const cherry = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(P.taillight));
  cherry.position.set(-0.18, 2.12, 0.02);
  van.add(cone, scoop, cherry);
  return shadowy(van);
}

export function buildCove() {
  const tile = TILES[1];
  const ctx = makeContext(23);

  // Lighthouse on the rocky headland
  {
    const lh = lighthouse();
    ctx.place(lh, { x: headland.x, z: headland.z, y: settle(headland.x, headland.z, 0.6) + 0.05, yaw: faceSea(headland.x, headland.z) + Math.PI }, 1.4);
    ctx.lights.push(lh.userData.light);
    ctx.ticks.push((t) => (lh.userData.beam.rotation.y = t * 0.6));
    // rocks piled round its feet
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      rock(ctx, headland.x + Math.cos(a) * 1.25, headland.z + Math.sin(a) * 1.25, 0.25 + ctx.rand() * 0.25, mat(P.seaRock));
    }
  }

  // Beach huts in a row along the sand, facing the water
  [[162, P.hut[0]], [176, P.hut[1]], [190, P.hut[2]]].forEach(([deg, wall]) => {
    const p = shore(deg, 1.9);
    const y = settle(p.x, p.z, 0.6);
    ctx.place(cottage({ roof: P.hutRoof, wall, w: 1.1, d: 1.0, h: 1.05, roofH: 0.6, chimney: false }), { ...p, y, yaw: faceSea(p.x, p.z) }, 1.1);
  });

  // Umbrellas and towels on the beach
  [[169, 0.7, 0], [183, 0.5, 1], [197, 0.9, 2]].forEach(([deg, inland, k]) => {
    const p = shore(deg, inland);
    breakable(ctx, ctx.place(umbrella(P.umbrella[k]), { ...p, y: heightAt(p.x, p.z) - 0.02, yaw: ctx.rand() * 6 }, 0.6), 'pole');
    const tp = shore(deg + 1.6, inland - 0.1);
    const tw = towel(P.towel[k % 2]);
    tw.userData.noInk = true;
    ctx.place(tw, { ...tp, y: heightAt(tp.x, tp.z) + 0.02, yaw: faceSea(tp.x, tp.z) }, 0.5);
    ctx.taken[ctx.taken.length - 1][4] = -1; // (flat on the sand: room round it, but the car drives over it)
  });

  // Pier into the bay, with a boat bobbing at the end
  {
    const start = shore(206, 0.6);
    const dir = { x: sea.x - start.x, z: sea.z - start.z };
    const l = Math.hypot(dir.x, dir.z);
    dir.x /= l; dir.z /= l;
    const end = pier(ctx, start, dir, 5.4);
    ctx.taken.push([start.x, start.z, 1]);
    const b = boat();
    const bx = end.endX - dir.z * 1.15, bz = end.endZ + dir.x * 1.15;
    ctx.place(b, { x: bx, z: bz, y: sea.level - 0.12, yaw: Math.atan2(-dir.z, dir.x) + 0.15 });
    ctx.ticks.push((t) => {
      b.position.y = sea.level - 0.12 + Math.sin(t * 1.4) * 0.04;
      b.rotation.z = Math.sin(t * 1.1) * 0.04;
    });
  }

  // Ice cream van parked by the road, on the side nearer the beach
  {
    const i = roadAt(1, 0.42);
    const left = clearOfRoad(i, 1, 2.2, 0.8), right = clearOfRoad(i, -1, 2.2, 0.8);
    const at = seaDist(left.x, left.z) < seaDist(right.x, right.z) ? left : right;
    const van = iceCreamVan();
    at.y = settle(at.x, at.z, 0.6) + 0.04;
    ctx.place(van, at, 1.4);
  }

  lampsAlong(ctx, 1, [0.12, 0.52, 0.86]);

  // Trees only on dry land, a bit sparser near the beach
  scatterTrees(ctx, tile, 34, { ok: (x, z, y) => y > 0.35 && seaDist(x, z) > sea.r + 2.6 && !harborZone(x, z), pineOdds: 0.45, blossomOdds: 0.08 });

  // Rocks along the waterline
  for (let k = 0; k < 12; k++) {
    const p = shore(150 + ctx.rand() * 110, (ctx.rand() - 0.5) * 1.2);
    if (nearestRoad(p.x, p.z).d < ROAD_W / 2 + 1 || !ctx.free(p.x, p.z, 0.4)) continue;
    rock(ctx, p.x, p.z, 0.2 + ctx.rand() * 0.35, mat(P.seaRock));
  }

  scatterFlowers(ctx, tile, 14, (x, z, y) => y > 0.4 && seaDist(x, z) > sea.r + 2.5 && !harborZone(x, z));
  return ctx;
}
