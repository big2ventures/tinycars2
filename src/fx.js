import * as THREE from 'three';

// Little effects that come and go: tyre smoke and fading skid marks (anywhere you drive), and the
// confetti and fireworks for the end of a race. Everything is pooled up front (a fixed number of
// marks and particles, each kind drawn in one go), so they cost next to nothing when idle.

const dummy = new THREE.Object3D();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

// --- Skid marks: a ring of dark quads laid on the ground behind the rear wheels, fading out ---
function skidMarks(scene) {
  const MAX = 700, LIFE = 7, W = 0.13;
  const pos = new Float32Array(MAX * 4 * 3), col = new Float32Array(MAX * 4 * 4), idx = [];
  for (let k = 0; k < MAX; k++) { const o = k * 4; idx.push(o, o + 2, o + 1, o, o + 3, o + 2); } // (facing up)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.userData.live = true;
  scene.add(mesh);
  const age = new Float32Array(MAX).fill(LIFE), str = new Float32Array(MAX), tint = new Uint8Array(MAX);
  let next = 0, live = 0;
  // a strip from a to b (each [x, y, z]); strength 0..1
  // (tint: 0 rubber, 1 grooves in the ice, 2 tracks in the dunes' sand)
  function add(a, b, s, snow = false) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz);
    if (l < 0.02 || l > 1.2) return;
    const nx = (-dz / l) * W, nz = (dx / l) * W, k = next;
    next = (next + 1) % MAX;
    const v = [a[0] + nx, a[1], a[2] + nz, a[0] - nx, a[1], a[2] - nz, b[0] - nx, b[1], b[2] - nz, b[0] + nx, b[1], b[2] + nz];
    pos.set(v, k * 12);
    age[k] = 0;
    str[k] = s;
    tint[k] = snow === 'sand' ? 2 : snow ? 1 : 0;
    live = Math.min(MAX, live + 1);
    mesh.visible = true;
    geo.attributes.position.needsUpdate = true;
  }
  function tick(dt) {
    if (!live) { mesh.visible = false; return; }
    let any = 0;
    for (let k = 0; k < MAX; k++) {
      if (age[k] >= LIFE) continue;
      age[k] += dt;
      const f = age[k] >= LIFE ? 0 : str[k] * 0.8 * Math.min(1, (LIFE - age[k]) / 2.5);
      // (grooves scraped in the ice are a deeper blue than the black rubber marks)
      // (and tracks pressed into the sand a soft darker tan)
      const [r, g, b] = tint[k] === 2 ? [0.66, 0.46, 0.27] : tint[k] ? [0.25, 0.42, 0.58] : [0.04, 0.035, 0.045];
      for (let v = 0; v < 4; v++) { const o = (k * 4 + v) * 4; col[o] = r; col[o + 1] = g; col[o + 2] = b; col[o + 3] = tint[k] === 2 ? f * 0.62 : tint[k] ? f * 0.7 : f; }
      if (f > 0) any++;
    }
    live = any;
    mesh.visible = live > 0; // (nothing to draw: skip it)
    geo.attributes.color.needsUpdate = true;
  }
  return { add, tick };
}

// --- Puffs: low-poly balls that grow, drift and shrink away (smoke) ---
function puffs(scene, { max, color, opacity, size }) {
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(size, 0),
    new THREE.MeshStandardMaterial({ color, flatShading: true, transparent: true, opacity, depthWrite: false, roughness: 1 }),
    max
  );
  mesh.frustumCulled = false;
  mesh.userData.live = true;
  for (let k = 0; k < max; k++) mesh.setMatrixAt(k, hidden);
  scene.add(mesh);
  const P = Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, s: 1, r: 0 }));
  let next = 0, live = 0;
  function emit(x, y, z, vx, vy, vz, life, s) {
    const p = P[next];
    next = (next + 1) % max;
    Object.assign(p, { x, y, z, vx, vy, vz, age: 0, life, s, r: Math.random() * 6 });
    live = max;
    mesh.visible = true;
  }
  function tick(dt) {
    if (!live) { mesh.visible = false; return; }
    let any = 0;
    P.forEach((p, k) => {
      if (p.age >= p.life) { if (live) mesh.setMatrixAt(k, hidden); return; }
      p.age += dt;
      any++;
      const f = Math.min(1, p.age / p.life);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.vy *= 1 - dt * 0.8;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.r, p.r * 0.7 + f, 0);
      dummy.scale.setScalar(p.s * (0.5 + f * 1.6) * (1 - f * f * f));
      dummy.updateMatrix();
      mesh.setMatrixAt(k, f >= 1 ? hidden : dummy.matrix);
    });
    live = any;
    mesh.visible = live > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { emit, tick };
}

// --- Bits: small coloured pieces with gravity (confetti and firework sparks) ---
function bits(scene, { max, geometry, material, gravity, drag, spin }) {
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.frustumCulled = false;
  mesh.userData.live = true;
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  for (let k = 0; k < max; k++) mesh.setMatrixAt(k, hidden);
  scene.add(mesh);
  const B = Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, a: 0, b: 0, s: 1 }));
  const c = new THREE.Color();
  let next = 0, live = 0;
  function emit(x, y, z, vx, vy, vz, life, color, s = 1) {
    const p = B[next], k = next;
    next = (next + 1) % max;
    Object.assign(p, { x, y, z, vx, vy, vz, age: 0, life, a: Math.random() * 6, b: Math.random() * 6, s });
    mesh.setColorAt(k, c.set(color));
    mesh.instanceColor.needsUpdate = true;
    live = max;
    mesh.visible = true;
  }
  function tick(dt) {
    if (!live) { mesh.visible = false; return; }
    let any = 0;
    B.forEach((p, k) => {
      if (p.age >= p.life) { mesh.setMatrixAt(k, hidden); return; }
      p.age += dt;
      any++;
      p.vy -= gravity * dt;
      const d = 1 - Math.min(1, drag * dt);
      p.vx *= d; p.vy *= p.vy < 0 ? d : 1; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.a += spin * dt; p.b += spin * 0.6 * dt;
      const f = p.age / p.life;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.a, p.b, p.a * 0.5);
      dummy.scale.setScalar(p.s * (f > 0.8 ? (1 - f) / 0.2 : 1));
      dummy.updateMatrix();
      mesh.setMatrixAt(k, f >= 1 ? hidden : dummy.matrix);
    });
    live = any;
    mesh.visible = live > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { emit, tick };
}

const CONFETTI = ['#ff5a4e', '#ffd35a', '#4fc3ff', '#7ee06a', '#ff8ad8', '#ffffff', '#b28cff'];
const SPARKS = [['#ffd35a', '#fff3b0'], ['#ff5a4e', '#ffc2a8'], ['#4fc3ff', '#d6f3ff'], ['#7ee06a', '#e4ffd0'], ['#ff8ad8', '#ffe0f4']];

export function createFx(scene) {
  const skids = skidMarks(scene);
  const smoke = puffs(scene, { max: 90, color: 0xf4f1ee, opacity: 0.6, size: 0.22 });
  const spray = puffs(scene, { max: 120, color: 0xffffff, opacity: 0.85, size: 0.1 }); // snow thrown up by the tyres
  const drops = puffs(scene, { max: 140, color: 0xbfeeff, opacity: 0.8, size: 0.07 }); // water thrown up crossing a stream
  const dust = puffs(scene, { max: 140, color: 0xe8c08a, opacity: 0.62, size: 0.26 }); // dust off the canyon's dirt and sand
  const sandSpray = puffs(scene, { max: 120, color: 0xf2d29a, opacity: 0.9, size: 0.09 }); // sand thrown out of a slide in the dunes
  const confetti = bits(scene, {
    max: 320, gravity: 5, drag: 2.2, spin: 7,
    geometry: new THREE.PlaneGeometry(0.16, 0.1),
    material: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  });
  const sparks = bits(scene, {
    max: 360, gravity: 2.2, drag: 1.6, spin: 4,
    geometry: new THREE.OctahedronGeometry(0.09, 0),
    material: new THREE.MeshBasicMaterial(),
  });
  const rockets = [];

  // tyres: called every frame with the car's rear wheel spots on the ground and how hard it skids
  const last = [null, null];
  let smokeAcc = 0, sprayAcc = 0;
  // (snow: on the icy snow road, where the tyres throw up a spray of snow instead of smoke; side:
  // which way the car is sliding, so the spray flies out from the outside of the slide)
  // (dusty: in the desert canyon, a cloud of dust trails off the tyres whenever the car's moving,
  // thicker the faster it goes and billowing when it slides; back: the way behind the car)
  let dustAcc = 0;
  function tyreDust(dt, wheels, speed, skid, back = [0, 0]) {
    dustAcc += dt * (Math.max(0, Math.abs(speed) - 2) * 2.4 + 34 * skid);
    while (dustAcc > 1) {
      dustAcc -= 1;
      const w = wheels[Math.floor(Math.random() * wheels.length)];
      dust.emit(w[0] + (Math.random() - 0.5) * 0.3, w[1] + 0.1, w[2] + (Math.random() - 0.5) * 0.3,
        back[0] * (0.6 + Math.random()) + (Math.random() - 0.5) * 1.1, 0.35 + Math.random() * 0.6, back[1] * (0.6 + Math.random()) + (Math.random() - 0.5) * 1.1,
        0.9 + Math.random() * 0.8, 0.8 + skid * 0.9 + Math.random() * 0.4);
    }
  }
  // (sand: in the dunes, where the tyres always leave tracks in the sand while the car's rolling, and
  // a slide throws sand out sideways)
  const lastS = [null, null];
  function tyres(dt, wheels, skid, moving, snow = false, side = [0, 0], dusty = false, drifting = false, sand = false) {
    wheels.forEach((w, k) => {
      if (!sand || !moving) { lastS[k] = null; return; }
      if (!lastS[k]) { lastS[k] = w; return; }
      const l = Math.hypot(w[0] - lastS[k][0], w[2] - lastS[k][2]);
      if (l > 0.34) { skids.add(lastS[k], w, 0.55 + 0.45 * Math.min(1, skid), 'sand'); lastS[k] = w; }
    });
    if (sand && skid > 0.05 && moving) {
      sprayAcc += dt * 55 * skid;
      while (sprayAcc > 1) {
        sprayAcc -= 1;
        const w = wheels[Math.floor(Math.random() * wheels.length)];
        sandSpray.emit(w[0] + (Math.random() - 0.5) * 0.2, w[1] + 0.06, w[2] + (Math.random() - 0.5) * 0.2,
          side[0] * (1.3 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.1, 1.2 + Math.random() * 1.4, side[1] * (1.3 + Math.random() * 1.8) + (Math.random() - 0.5) * 1.1, 0.4 + Math.random() * 0.3, 0.6 + Math.random() * 0.6);
      }
    }
    wheels.forEach((w, k) => {
      if (sand) { last[k] = null; return; } // (in the sand the tracks are the marks)
      if (skid > 0.05 && moving) {
        if (last[k]) skids.add(last[k], w, Math.min(1, 0.4 + skid), snow);
        last[k] = w;
      } else last[k] = null;
    });
    if (skid > 0.05 && moving && snow) {
      smokeAcc += dt * 60 * skid;
      while (smokeAcc > 1) {
        smokeAcc -= 1;
        const w = wheels[Math.floor(Math.random() * wheels.length)];
        spray.emit(w[0] + (Math.random() - 0.5) * 0.2, w[1] + 0.08, w[2] + (Math.random() - 0.5) * 0.2,
          side[0] * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.2, 1.4 + Math.random() * 1.6, side[1] * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.2, 0.45 + Math.random() * 0.35, 0.6 + Math.random() * 0.7);
      }
    } else if (skid > 0.05 && moving && !dusty) {
      // (in a drift: thick billows of it, rolling out sideways from the tail)
      // (the longer the drift's held, the bigger and thicker the trail: drifting is how long, in seconds)
      const grow = drifting ? 1 + 0.8 * Math.min(1, (+drifting || 0) / 2.5) : 0;
      smokeAcc += dt * (drifting ? 46 * grow : 26) * skid;
      while (smokeAcc > 1) {
        smokeAcc -= 1;
        const w = wheels[Math.floor(Math.random() * wheels.length)], d = grow;
        smoke.emit(w[0] + (Math.random() - 0.5) * 0.2, w[1] + 0.12, w[2] + (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.8 + side[0] * d * (0.6 + Math.random()), 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8 + side[1] * d * (0.6 + Math.random()),
          0.7 + Math.random() * 0.5 + d * 0.35, 0.8 + skid * 0.6 + d * (0.5 + Math.random() * 0.4));
      }
    }
  }
  // sparks off the tyres in a drift, which change colour the longer it's held (and with a combo):
  // warm yellow, then orange, pink, and at last blue
  const SPARK = [0xfff1a8, 0xffa940, 0xff5fae, 0x6fd8ff].map((h) => new THREE.Color(h));
  let sparkAcc = 0;
  function driftSparks(dt, wheels, t, combo = 0) {
    const tier = Math.min(3, Math.floor(t / 1.1) + Math.max(0, combo - 1));
    sparkAcc += dt * (22 + 12 * tier);
    while (sparkAcc > 1) {
      sparkAcc -= 1;
      const w = wheels[Math.floor(Math.random() * wheels.length)], a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.2;
      sparks.emit(w[0], w[1] + 0.14, w[2], Math.cos(a) * r, 1.2 + Math.random() * 1.6, Math.sin(a) * r, 0.35 + Math.random() * 0.3, SPARK[tier], 1.4 + 0.3 * tier);
    }
  }
  // splashing through water: drops thrown up and out from the wheels, more the faster it goes
  let dropAcc = 0;
  function splash(dt, wheels, speed, fx, fz) {
    dropAcc += dt * Math.min(90, 14 * Math.abs(speed));
    while (dropAcc > 1) {
      dropAcc -= 1;
      const w = wheels[Math.floor(Math.random() * wheels.length)], a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.4;
      drops.emit(w[0], w[1] + 0.03, w[2], Math.cos(a) * r - fx * 0.6, 1.6 + Math.random() * 1.8, Math.sin(a) * r - fz * 0.6, 0.35 + Math.random() * 0.3, 0.5 + Math.random() * 0.6);
    }
  }
  // a cloud of dust and smoke round a point (landing a jump)
  function burst(x, y, z, n = 10) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      smoke.emit(x + Math.cos(a) * 0.4, y + 0.1, z + Math.sin(a) * 0.4, Math.cos(a) * 2, 0.4 + Math.random() * 0.4, Math.sin(a) * 2, 0.6 + Math.random() * 0.4, 1);
    }
  }
  // knocking over a little tree or a bush: a puff of dust and a flurry of leaves (or whatever it's
  // made of) in its colour, thrown forwards
  function knock(x, y, z, color, dx, dz, sp, n = 18) {
    burst(x, y, z, 6);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.6;
      confetti.emit(x + (Math.random() - 0.5) * 0.5, y + 0.4 + Math.random() * 0.8, z + (Math.random() - 0.5) * 0.5,
        Math.cos(a) * r + dx * sp * 0.25, 1.5 + Math.random() * 2.5, Math.sin(a) * r + dz * sp * 0.25, 1.2 + Math.random() * 0.8, color, 0.8 + Math.random() * 0.5);
    }
  }
  // the little kick out of a long clean drift: a pop of smoke out of the back
  function kick(x, y, z, bx, bz) {
    for (let k = 0; k < 8; k++) {
      smoke.emit(x + bx * 0.5, y + 0.25, z + bz * 0.5, bx * (1.5 + Math.random() * 1.5) + (Math.random() - 0.5), 0.3 + Math.random() * 0.4, bz * (1.5 + Math.random() * 1.5) + (Math.random() - 0.5), 0.5 + Math.random() * 0.3, 0.9 + Math.random() * 0.5);
    }
  }
  function confettiBurst(x, y, z, n = 160) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3;
      confetti.emit(x, y, z, Math.cos(a) * r, 4 + Math.random() * 4, Math.sin(a) * r, 3 + Math.random() * 1.5, CONFETTI[k % CONFETTI.length]);
    }
  }
  // a rocket that climbs from (x, y, z) and bursts at the top
  function firework(x, y, z, delay = 0) {
    rockets.push({ x, y, z, vy: 9 + Math.random() * 2, t: -delay, fuse: 0.85 + Math.random() * 0.25, pal: SPARKS[Math.floor(Math.random() * SPARKS.length)] });
  }
  function tick(dt) {
    for (let k = rockets.length - 1; k >= 0; k--) {
      const r = rockets[k];
      r.t += dt;
      if (r.t < 0) continue;
      r.y += r.vy * dt;
      r.vy -= 4 * dt;
      sparks.emit(r.x, r.y, r.z, (Math.random() - 0.5) * 0.3, -1, (Math.random() - 0.5) * 0.3, 0.35, r.pal[1], 0.6); // the trail
      if (r.t >= r.fuse) {
        for (let n = 0; n < 60; n++) {
          // an even-ish sphere of sparks
          const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = 4.5 + Math.random() * 1.2;
          sparks.emit(r.x, r.y, r.z, Math.cos(a) * s * sp, u * sp + 0.6, Math.sin(a) * s * sp, 1.3 + Math.random() * 0.5, n % 3 ? r.pal[0] : r.pal[1], 1.3);
        }
        rockets.splice(k, 1);
      }
    }
    skids.tick(dt);
    smoke.tick(dt);
    spray.tick(dt);
    drops.tick(dt);
    dust.tick(dt);
    sandSpray.tick(dt);
    confetti.tick(dt);
    sparks.tick(dt);
  }
  return { tyres, driftSparks, tyreDust, splash, burst, knock, kick, confettiBurst, firework, tick };
}
