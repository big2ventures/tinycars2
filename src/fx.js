import * as THREE from 'three';

// Little effects that come and go: tyre smoke and fading skid marks (anywhere you drive), and the
// confetti and fireworks for the end of a race. Everything is pooled up front (a fixed number of
// marks and particles, each kind drawn in one go), so they cost next to nothing when idle.

const dummy = new THREE.Object3D();
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

// --- Skid marks: a ring of dark quads laid on the ground behind the rear wheels, fading out ---
function skidMarks(scene) {
  const MAX = 1400, LIFE = 7, W = 0.13;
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
  const age = new Float32Array(MAX).fill(99), str = new Float32Array(MAX), life = new Float32Array(MAX).fill(LIFE), rgb = new Float32Array(MAX * 3);
  let next = 0, live = 0;
  const DARK = [0.04, 0.035, 0.045];
  // a strip from a to b (each [x, y, z]); strength 0..1; tyre tracks in sand are sand-brown and last longer
  function add(a, b, s, color = DARK, span = LIFE, width = W) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz);
    if (l < 0.02 || l > 1.2) return;
    const nx = (-dz / l) * width, nz = (dx / l) * width, k = next;
    next = (next + 1) % MAX;
    const v = [a[0] + nx, a[1], a[2] + nz, a[0] - nx, a[1], a[2] - nz, b[0] - nx, b[1], b[2] - nz, b[0] + nx, b[1], b[2] + nz];
    pos.set(v, k * 12);
    age[k] = 0;
    str[k] = s;
    life[k] = span;
    rgb.set(color, k * 3);
    live = Math.min(MAX, live + 1);
    mesh.visible = true;
    geo.attributes.position.needsUpdate = true;
  }
  function tick(dt) {
    if (!live) { mesh.visible = false; return; }
    let any = 0;
    for (let k = 0; k < MAX; k++) {
      const L = life[k];
      if (age[k] >= L) { if (age[k] < 90) { age[k] = 99; for (let v = 0; v < 4; v++) col[(k * 4 + v) * 4 + 3] = 0; } continue; }
      age[k] += dt;
      const f = age[k] >= L ? 0 : str[k] * 0.8 * Math.min(1, (L - age[k]) / 2.5);
      for (let v = 0; v < 4; v++) { const o = (k * 4 + v) * 4; col[o] = rgb[k * 3]; col[o + 1] = rgb[k * 3 + 1]; col[o + 2] = rgb[k * 3 + 2]; col[o + 3] = f; }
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
  const dust = puffs(scene, { max: 160, color: 0xf0d39a, opacity: 0.6, size: 0.24 }); // sand clouds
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

  // tyres: called every frame with the car's rear wheel spots on the ground and how hard it skids.
  // In sand the wheels always leave tracks, and sliding throws up big clouds of sand.
  const last = [null, null];
  let smokeAcc = 0, dustAcc = 0;
  const TRACK = [0.42, 0.28, 0.15];
  function tyres(dt, wheels, skid, moving, sand = false, speed = 0, slip = 0) {
    if (sand) {
      wheels.forEach((w, k) => {
        if (!moving) { last[k] = null; return; }
        if (!last[k]) { last[k] = w; return; }
        if (Math.hypot(w[0] - last[k][0], w[2] - last[k][2]) < 0.3) return;
        skids.add(last[k], w, 0.55 + skid * 0.35, TRACK, 16, 0.17);
        last[k] = w;
      });
      const kick = Math.max(skid, Math.min(1, Math.abs(slip) * 2.2)) * (speed > 2.5 ? 1 : 0);
      dustAcc += dt * (kick > 0.08 ? 24 * kick : speed > 6 ? 4 : 0);
      while (dustAcc > 1) {
        dustAcc -= 1;
        const w = wheels[Math.floor(Math.random() * wheels.length)];
        const big = kick > 0.08;
        dust.emit(w[0] + (Math.random() - 0.5) * 0.3, w[1] + 0.1, w[2] + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * (big ? 2.4 : 0.8), (big ? 1.2 : 0.5) + Math.random() * 0.8, (Math.random() - 0.5) * (big ? 2.4 : 0.8), (big ? 0.9 : 0.6) + Math.random() * 0.6, big ? 1.1 + kick * 1.2 : 0.7);
      }
      return;
    }
    wheels.forEach((w, k) => {
      if (skid > 0.05 && moving) {
        if (last[k]) skids.add(last[k], w, Math.min(1, 0.4 + skid));
        last[k] = w;
      } else last[k] = null;
    });
    if (skid > 0.05 && moving) {
      smokeAcc += dt * 26 * skid;
      while (smokeAcc > 1) {
        smokeAcc -= 1;
        const w = wheels[Math.floor(Math.random() * wheels.length)];
        smoke.emit(w[0] + (Math.random() - 0.5) * 0.2, w[1] + 0.12, w[2] + (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8, 0.7 + Math.random() * 0.5, 0.8 + skid * 0.6);
      }
    }
  }
  // a cloud of dust and smoke round a point (landing a jump); a big sand cloud in the sandbox
  function burst(x, y, z, n = 10, sand = false) {
    if (sand) n = 22;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const sp = sand ? 3.2 : 2;
      (sand ? dust : smoke).emit(x + Math.cos(a) * 0.4, y + 0.1, z + Math.sin(a) * 0.4, Math.cos(a) * sp, (sand ? 1 : 0.4) + Math.random() * 0.4, Math.sin(a) * sp, (sand ? 0.9 : 0.6) + Math.random() * 0.4, sand ? 1.7 : 1);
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
    dust.tick(dt);
    confetti.tick(dt);
    sparks.tick(dt);
  }
  return { tyres, burst, confettiBurst, firework, tick };
}
