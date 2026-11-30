import * as THREE from 'three';
import { P } from './palette.js';
import { glow } from './glow.js';

// A chunky, faceted little car (ref 23 for the flat low-poly look, ref 24 for the luggage).
// Built from extruded side profiles with a one-step bevel, which gives crisp chamfered facets.
const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, metalness: 0, ...extra });

function prism(points, depth, bevel, material) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}

export function makeCar({ body = P.car, lights } = {}) {
  const car = new THREE.Group();
  car.userData.drives = true; // (its shadow is redrawn every frame: see shadowCache.js)
  const bodyMat = mat(body, { roughness: 0.45 });
  car.userData.paint = bodyMat.color; // (the harbor's neon sign and big screen use the car's colour)
  const trimMat = mat(P.carTrim, { roughness: 0.8 });

  // lower body: short and tall, with a slightly raised nose
  car.add(prism([[-1.05, 0.24], [1.02, 0.24], [1.1, 0.5], [0.96, 0.64], [-0.98, 0.66], [-1.1, 0.52]], 1.0, 0.06, bodyMat));
  // glass cabin, set back and a bit narrower
  car.add(prism([[0.52, 0.64], [0.2, 1.0], [-0.6, 1.0], [-0.82, 0.64]], 0.86, 0.03, mat(P.glass, { roughness: 0.25 })));
  // roof slab overhanging the glass
  car.add(prism([[0.26, 0.99], [-0.66, 0.99], [-0.66, 1.07], [0.21, 1.07]], 0.92, 0.03, bodyMat));

  // bumpers
  [[1.13, 0.32], [-1.13, 0.32]].forEach(([x, y]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 1.0), trimMat);
    b.position.set(x, y, 0);
    car.add(b);
  });

  // lights (emissive materials are shared so the day/dusk switch can light them)
  const head = lights?.head ?? glow.head;
  const tail = lights?.tail ?? glow.tail;
  [0.33, -0.33].forEach((z) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.2), head);
    h.position.set(1.12, 0.5, z);
    car.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.18), tail);
    t.position.set(-1.13, 0.52, z);
    car.add(t);
  });

  // wheels: eight-sided tyres with cream hubs
  const tyreGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.24, 8);
  tyreGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.26, 6);
  hubGeo.rotateX(Math.PI / 2);
  const tyreMat = mat(P.tyre, { roughness: 0.9 }), hubMat = mat(P.hub);
  car.wheels = [];
  const hubs = [];
  [[0.66, 0.5], [0.66, -0.5], [-0.66, 0.5], [-0.66, -0.5]].forEach(([x, z]) => {
    const w = new THREE.Group();
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hubs.push(hub);
    w.add(new THREE.Mesh(tyreGeo, tyreMat), hub);
    w.position.set(x, 0.29, z);
    car.add(w);
    car.wheels.push(w);
  });

  // roof rack with a little teal suitcase
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.7), trimMat);
  rack.position.set(-0.22, 1.11, 0);
  car.add(rack);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.42), mat(P.luggage));
  bag.position.set(-0.24, 1.24, 0.02);
  bag.rotation.y = 0.12;
  car.add(bag);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.235, 0.43), mat(P.woodDark));
  strap.position.copy(bag.position);
  strap.rotation.y = 0.12;
  car.add(strap);

  car.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  // (the bits the garages swap: see carStyle.js)
  car.userData.parts = { bodyMat, hubs, rack, bag, strap };
  return car;
}
