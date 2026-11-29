import * as THREE from 'three';
import { mat, shadowy } from './props.js';
import { PRINTER, BAY } from './desk.js';

// A small, cute desktop 3D printer, and the intro that prints the player's car at the start
// of a test drive: the camera moves in, the car appears layer by layer from the bottom up while
// the nozzle sweeps back and forth, the build plate slides out and the car drops onto the road.

const BASE_H = 0.9, PLATE_TOP = BASE_H + 0.15, CAR_H = 1.42, LAYERS = 16;
const nozzleMat = new THREE.MeshStandardMaterial({ color: '#ffb35c', emissive: '#ff8a2e', emissiveIntensity: 0, flatShading: true });
const layerMat = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ff9a2e', emissiveIntensity: 1.6, flatShading: true, transparent: true, opacity: 0.9 });
const screenMat = new THREE.MeshStandardMaterial({ color: '#5fd6c4', emissive: '#5fd6c4', emissiveIntensity: 0.8, flatShading: true });

// Built facing +x, with its origin on the desk at the middle of its footprint; main.js turns it
// (PRINTER.yaw) so it faces the room.
export function makePrinter() {
  const g = new THREE.Group();
  const { w, d, h } = PRINTER;
  const cream = mat('#fbf4e6'), red = mat('#e45a4c'), dark = mat('#3a3f4a'), orange = mat('#ff9a2e');
  const box = (sx, sy, sz, m, x, y, z) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
  };
  box(w, BASE_H, d, cream, 0, BASE_H / 2, 0);
  box(w + 0.1, 0.18, d + 0.1, red, 0, 0.09, 0); // a red foot stripe
  // little screen and knob on the side facing the room
  const screen = box(1.1, 0.5, 0.06, screenMat, -0.9, 0.48, d / 2 + 0.03);
  screen.userData.noInk = true;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 8), orange);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.5, 0.48, d / 2 + 0.06);
  g.add(knob);
  // boxy frame
  const px = w / 2 - 0.16, pz = d / 2 - 0.16;
  [[px, pz], [px, -pz], [-px, pz], [-px, -pz]].forEach(([x, z]) => box(0.3, h - BASE_H, 0.3, red, x, BASE_H + (h - BASE_H) / 2, z));
  box(w, 0.3, 0.3, red, 0, h - 0.15, pz); box(w, 0.3, 0.3, red, 0, h - 0.15, -pz);
  box(0.3, 0.3, d, red, px, h - 0.15, 0); box(0.3, 0.3, d, red, -px, h - 0.15, 0);
  // a cream back panel, so the printer reads as a little box
  box(0.12, h - BASE_H - 0.3, d - 0.4, cream, -px, BASE_H + (h - BASE_H - 0.3) / 2, 0);

  // build plate (slides out along +x)
  const plate = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.15, 2.0), dark);
  slab.position.y = BASE_H + 0.075;
  const grid = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.01, 1.8), mat('#4b5160'));
  grid.position.y = PLATE_TOP + 0.005;
  grid.userData.noInk = true;
  plate.add(slab, grid);
  g.add(plate);

  // gantry: a bar across the printer that moves up and down, with the print head sliding along it
  const gantry = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.2, 0.24), mat('#c9cbd6', { roughness: 0.4, metalness: 0.3 }));
  gantry.add(bar);
  const head = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.62), orange);
  block.position.y = 0.05;
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8), dark);
  fan.rotation.x = Math.PI / 2;
  fan.position.set(0, 0.05, 0.33);
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 6), nozzleMat);
  nozzle.rotation.x = Math.PI;
  nozzle.position.y = -0.37;
  head.add(block, fan, nozzle);
  gantry.add(head);
  g.add(gantry);
  // threaded rods the gantry rides on
  [px - 0.05, -px + 0.05].forEach((x) => box(0.08, h - BASE_H - 0.3, 0.08, mat('#c9cbd6', { metalness: 0.3 }), x, BASE_H + (h - BASE_H - 0.3) / 2, 0));

  // a spool of orange filament on the side
  const spool = new THREE.Group();
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 12), orange);
  reel.rotation.x = Math.PI / 2;
  const flangeGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.07, 12);
  [0.25, -0.25].forEach((z) => {
    const f = new THREE.Mesh(flangeGeo, cream);
    f.rotation.x = Math.PI / 2;
    f.position.z = z;
    spool.add(f);
  });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 8), dark);
  hub.rotation.x = Math.PI / 2;
  spool.add(reel, hub);
  spool.position.set(-1.25, h - 1.15, d / 2 + 0.45);
  g.add(spool);
  box(0.14, 0.14, 0.6, dark, -1.25, h - 1.15, d / 2 + 0.15); // holder arm
  // filament from the spool over to the print head
  const filamentMat = mat('#ff9a2e', { roughness: 0.5 });
  const filament = new THREE.Mesh(new THREE.BufferGeometry(), filamentMat);
  filament.userData.noInk = true;
  g.add(filament);

  shadowy(g);
  screen.castShadow = false;

  const api = { group: g, plate, gantry, head, spool, filament };
  api.setHead = (x, y) => {
    gantry.position.set(0, y, 0);
    head.position.x = x;
    const a = new THREE.Vector3(-1.25 + 0.3, h - 1.15 + 0.6, d / 2 + 0.45);
    const b = new THREE.Vector3(x, y + 0.35, 0.15);
    const mid = a.clone().lerp(b, 0.5);
    mid.y = Math.max(a.y, b.y) + 0.7;
    filament.geometry.dispose();
    filament.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 14, 0.045, 5, false);
  };
  api.setHead(0, h - 0.9);
  return api;
}

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const T = { fly: 0.9, print: 3.6, slide: 4.3, drop: 4.9, end: 5.4 };

export function createIntro({ printer, car, camera, controls, onDone }) {
  const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const layer = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 1.1), layerMat);
  layer.userData.noInk = true;
  layer.visible = false;
  printer.group.add(layer);
  const W = (x, y, z) => printer.group.localToWorld(new THREE.Vector3(x, y, z));
  // where the car lands, measured straight out in front of the printer
  const bayX = Math.hypot((BAY.x0 + BAY.x1) / 2 - PRINTER.x, (BAY.z0 + BAY.z1) / 2 - PRINTER.z);
  const yaw = PRINTER.yaw || 0;
  const state = { playing: false, t: 0 };
  let saved = [], from = null;

  function swapMaterials(on) {
    if (on) {
      saved = [];
      car.traverse((o) => {
        if (!o.isMesh) return;
        saved.push([o, o.material, o.userData.noInk]);
        o.material = o.material.clone();
        o.material.clippingPlanes = [plane];
        o.material.clipShadows = true;
        o.userData.noInk = true; // no ink lines until it's finished
      });
    } else {
      saved.forEach(([o, m, ink]) => { o.material.dispose(); o.material = m; o.userData.noInk = ink; });
      saved = [];
    }
  }

  function carAt(x, y, pitch = 0) {
    car.position.copy(W(x, y, 0));
    car.rotation.set(0, yaw, pitch);
  }

  function followPose() {
    const target = car.position.clone().add(new THREE.Vector3(0, 0.6, 0));
    return { target, pos: target.clone().add(new THREE.Vector3(7, 10, 15)) };
  }

  function play() {
    printer.group.updateMatrixWorld(true);
    state.playing = true;
    state.t = 0;
    controls.enabled = false;
    controls.autoRotate = false;
    document.body.classList.add('intro');
    const target = W(0.6, 2.0, 0);
    from = {
      t0: controls.target.clone(), p0: camera.position.clone(),
      // in close, a little to the right of straight in front, so you watch it print face on
      t1: target, p1: target.clone().add(new THREE.Vector3(3.4, 3.6, 9.8)),
    };
    swapMaterials(true);
    plane.constant = W(0, PLATE_TOP - 0.02, 0).y; // nothing showing yet
    carAt(0, PLATE_TOP);
    printer.plate.position.x = 0;
  }

  function finish() {
    if (saved.length) swapMaterials(false);
    layer.visible = false;
    nozzleMat.emissiveIntensity = 0;
    printer.plate.position.x = 0;
    printer.setHead(0, PRINTER.h - 0.9);
    carAt(bayX, 0.05);
    const f = followPose();
    controls.target.copy(f.target);
    camera.position.copy(f.pos);
    controls.enabled = true;
    state.playing = false;
    document.body.classList.remove('intro');
    onDone();
  }

  function update(dt) {
    if (!state.playing) return;
    state.t += dt;
    const t = state.t;
    // 1. camera moves in close to the printer
    const k = ease(clamp01(t / T.fly));
    controls.target.lerpVectors(from.t0, from.t1, k);
    camera.position.lerpVectors(from.p0, from.p1, k);

    if (t < T.print) {
      // 2. print layer by layer, with the nozzle sweeping back and forth across each slice
      const p = clamp01((t - T.fly) / (T.print - T.fly));
      const n = Math.min(LAYERS - 1, Math.floor(p * LAYERS));
      const within = p * LAYERS - n;
      const cut = PLATE_TOP + (CAR_H * (n + (t < T.fly ? 0 : 1))) / LAYERS;
      plane.constant = W(0, t < T.fly ? PLATE_TOP - 0.02 : cut, 0).y;
      const sweep = n % 2 ? 1 - within : within;
      const hx = -1.15 + 2.3 * sweep;
      printer.setHead(hx, cut + 0.52);
      nozzleMat.emissiveIntensity = t < T.fly ? 0.6 * k : 2.4;
      layer.visible = t >= T.fly;
      layer.position.set(0, cut - 0.02, 0);
      layer.scale.x = 0.15 + 0.85 * (n % 2 ? 1 - within * 0.6 : 0.4 + within * 0.6);
    } else {
      if (saved.length) swapMaterials(false); // the print is done: real materials and ink lines back
      layer.visible = false;
      nozzleMat.emissiveIntensity = Math.max(0, nozzleMat.emissiveIntensity - dt * 4);
      const park = clamp01((t - T.print) / 0.4);
      printer.setHead(-1.15 * (1 - park), PLATE_TOP + CAR_H + 0.52 + park * 0.8);
    }

    if (t >= T.print && t < T.slide) {
      // 3. the build plate slides out towards the road
      const s = ease(clamp01((t - T.print) / (T.slide - T.print)));
      printer.plate.position.x = s * 2.6;
      carAt(s * 2.6, PLATE_TOP);
    } else if (t >= T.slide && t < T.drop) {
      // 4. the car rolls off the end of the plate and drops onto the paper, with a little bounce
      const s = clamp01((t - T.slide) / (T.drop - T.slide));
      const x = 2.6 + (bayX - 2.6) * ease(s);
      const fall = s < 0.6 ? PLATE_TOP - (PLATE_TOP - 0.05) * (s / 0.6) ** 2 : 0.05 + Math.sin(((s - 0.6) / 0.4) * Math.PI) * 0.18;
      carAt(x, fall, s < 0.6 ? -0.25 * (s / 0.6) : 0);
      car.wheels.forEach((w) => (w.rotation.z -= dt * 10));
    } else if (t >= T.drop) {
      // 5. plate slides home, the camera settles behind the car, then the player takes over
      const s = ease(clamp01((t - T.drop) / (T.end - T.drop)));
      printer.plate.position.x = 2.6 * (1 - s);
      carAt(bayX, 0.05);
      const f = followPose();
      controls.target.lerpVectors(from.t1, f.target, s);
      camera.position.lerpVectors(from.p1, f.pos, s);
      if (t >= T.end) finish();
    }
  }

  return { play, update, skip: () => state.playing && finish(), get playing() { return state.playing; } };
}
