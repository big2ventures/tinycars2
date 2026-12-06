import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCar, rimBits, shadowy, paintOf, SPECIAL } from '../../configurator/src/car.js';
import { buildPart, RIM, TYRE, ringGeo } from '../../configurator/src/parts.js';

// The garage: a cosy toy workshop at dusk, the car on a glowing turntable, a spotlight overhead.
// Everything is built in code (no model or texture files), so it opens straight away.
// (From the configurator's stage.js. In the world it is a scene of its own, drawn with the world's
// renderer, and it stands on the desk where the printer's bay is: `root` is placed there. The car on
// the turntable is the world's own car, so the one you build is the one you drive. When you go for a
// test drive the workshop folds open round it: see setOpen.)

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, ...extra });
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

// camera angles for each part of the car (positions are for a car facing +x on an unturned table)
export const VIEWS = {
  intro: { pos: [7.5, 4.6, 9.5], at: [0, 0.6, 0], spin: true },
  overview: { pos: [4.6, 2.3, 5.6], at: [0, 0.55, 0], spin: true },
  body: { pos: [0.4, 1.5, 5.6], at: [0, 0.6, 0], yaw: 0 },
  paint: { pos: [5.6, 3.2, 6.6], at: [0, 0.5, 0], spin: true },
  wheels: { pos: [2.6, 0.75, 3.1], at: [0.4, 0.35, 0.3], yaw: 0 },
  spoiler: { pos: [-4.6, 2.3, 2.0], at: [-0.4, 0.75, 0], yaw: 0 },
  roof: { pos: [2.6, 3.4, 3.4], at: [-0.2, 0.95, 0], yaw: 0 },
  exhaust: { pos: [-3.4, 0.8, 2.2], at: [-0.8, 0.4, 0.1], yaw: 0 },
  front: { pos: [4.3, 1.35, 2.4], at: [0.75, 0.5, 0], yaw: 0 },
  side: { pos: [0.6, 0.75, 4.6], at: [0, 0.45, 0], yaw: 0 },
  finish: { pos: [4.4, 1.5, 4.3], at: [0.05, 0.6, 0], spin: true },
};

function radial(inner, outer = 'rgba(0,0,0,0)', size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStage({ renderer, holder }) {
  const scene = new THREE.Scene();
  const night = new THREE.Color('#2b2140');
  scene.background = night;
  scene.fog = new THREE.Fog('#2b2140', 16, 34);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 500);
  // everything but the little sprites hangs off the root, which stands where the garage is in the world
  const root = new THREE.Group();
  root.name = 'garage';
  scene.add(root);

  // --- light ---------------------------------------------------------------------------------------
  const hemi = new THREE.HemisphereLight('#ffd9b8', '#5a3a3a', 0.9);
  root.add(hemi);
  const key = new THREE.SpotLight('#ffd9ad', 90, 22, 0.5, 0.55, 1.6);
  key.position.set(2.2, 8.5, 3.2);
  key.target.position.set(0, 0.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 16;
  root.add(key, key.target);
  const rim = new THREE.DirectionalLight('#9fc4ff', 1.0);
  rim.position.set(-6, 4, -5);
  root.add(rim, rim.target);
  const warm = new THREE.PointLight('#ff9a4a', 14, 14, 1.8);
  warm.position.set(-4.5, 2.6, -2.5);
  root.add(warm);

  // --- the workshop --------------------------------------------------------------------------------
  const room = new THREE.Group();
  root.add(room);
  // (the back wall and the left wall each fold down flat when the garage opens, with everything on
  // them; the floor and the workbench go too)
  const backPivot = new THREE.Group(), leftPivot = new THREE.Group(), backG = new THREE.Group(), leftG = new THREE.Group(), floorG = new THREE.Group();
  backPivot.position.set(0, 0, -7.15); backG.position.set(0, 0, 7.15); backPivot.add(backG);
  leftPivot.position.set(-8.15, 0, 0); leftG.position.set(8.15, 0, 0); leftPivot.add(leftG);
  room.add(backPivot, leftPivot, floorG);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 40), mat('#4a3440', { roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floorG.add(floor);
  // floorboards: long thin strips with a few shades
  const plankGeo = new THREE.BoxGeometry(0.9, 0.02, 30);
  const plankMats = ['#4f3743', '#553b47', '#4a333f'].map((c) => mat(c, { roughness: 0.8 }));
  for (let i = -14; i <= 14; i++) {
    const p = new THREE.Mesh(plankGeo, plankMats[(i + 30) % 3]);
    p.position.set(i * 0.92, 0.0, 0);
    p.receiveShadow = true;
    floorG.add(p);
  }
  // back walls: two walls meeting in a corner behind the car
  const wallM = mat('#3d2d55', { roughness: 0.95 });
  const wallA = new THREE.Mesh(new THREE.BoxGeometry(24, 9, 0.3), wallM);
  wallA.position.set(0, 4.5, -7);
  const wallB = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9, 24), wallM);
  wallB.position.set(-8, 4.5, 2);
  const skirt = mat('#2f2244');
  const skA = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 0.4), skirt); skA.position.set(0, 0.2, -6.85);
  const skB = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 24), skirt); skB.position.set(-7.85, 0.2, 2);
  backG.add(wallA, skA); leftG.add(wallB, skB);
  wallA.receiveShadow = wallB.receiveShadow = true;

  // a window on the back wall with a dusk sky
  {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, '#4a3c8c'); gr.addColorStop(0.55, '#e27aa0'); gr.addColorStop(1, '#ffc07a');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
    win.position.set(2.6, 4.2, -6.84);
    const frameM = mat('#6b4a3a');
    const fr = [[3.7, 0.18, 0, 1.25], [3.7, 0.18, 0, -1.25], [0.18, 2.6, 1.75, 0], [0.18, 2.6, -1.75, 0], [0.12, 2.4, 0, 0], [3.4, 0.12, 0, 0]];
    fr.forEach(([w, h, x, y]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), frameM); b.position.set(2.6 + x, 4.2 + y, -6.78); backG.add(b); });
    // little hills and a moon in the window
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), new THREE.MeshBasicMaterial({ color: '#fff3d6', fog: false }));
    moon.position.set(3.4, 4.9, -6.83);
    const hillM = new THREE.MeshBasicMaterial({ color: '#5b3f78', fog: false });
    [[1.6, 3.15, 1.4], [3.3, 3.1, 1.8]].forEach(([x, y, s]) => { const h = new THREE.Mesh(new THREE.CircleGeometry(s * 0.7, 7, 0, Math.PI), hillM); h.position.set(x, y, -6.83); backG.add(h); });
    backG.add(win, moon);
  }

  // pegboard with tools on the left wall
  {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 4.2), mat('#c99a6a'));
    board.position.set(-7.78, 3.3, -2.2);
    leftG.add(board);
    const tools = [['#e8504a', 0.9, -3.6], ['#4a9be8', 1.2, -2.8], ['#ffd04a', 0.7, -2.0], ['#4fc98a', 1.0, -1.2], ['#ff8fc0', 0.8, -0.6]];
    tools.forEach(([c, h, z]) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, h * 0.55, 0.16), mat(c));
      handle.position.set(-7.68, 3.0, z);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.42), mat('#c9ced9', { metalness: 0.4, roughness: 0.35 }));
      head.position.set(-7.68, 3.0 + h * 0.33, z);
      leftG.add(handle, head);
    });
  }
  // shelves with filament spools and toy boxes on the back wall
  {
    const wood = mat('#8a5a40');
    const spoolCols = ['#ff9a3c', '#e8504a', '#4a9be8', '#4fc98a', '#ffd04a', '#9c7ae8', '#ff8fc0', '#f4ecdc'];
    [[-4.2, 2.6], [-4.2, 3.9]].forEach(([x, y], row) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 0.8), wood);
      s.position.set(x, y, -6.45);
      backG.add(s);
      for (let i = 0; i < 5; i++) {
        const c = spoolCols[(i + row * 3) % spoolCols.length];
        const sp = new THREE.Group();
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 10), mat(c, { roughness: 0.5 }));
        const sideM = mat('#2f2a38');
        const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 10), sideM); s1.position.y = 0.17;
        const s2 = s1.clone(); s2.position.y = -0.17;
        sp.add(core, s1, s2);
        sp.rotation.x = Math.PI / 2;
        sp.position.set(x - 1.8 + i * 0.9, y + 0.43, -6.35);
        backG.add(sp);
      }
    });
    // a stack of toy-car boxes in the corner
    [['#ffd35a', 1.2, 0.7, -6.6, 0.35, -5.3, 0.2], ['#e8504a', 1.0, 0.6, -6.5, 1.0, -5.4, -0.15], ['#4a9be8', 0.8, 0.5, -6.55, 1.55, -5.3, 0.3]].forEach(([c, w, h, x, y, z, r]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), mat(c));
      b.position.set(x, y, z); b.rotation.y = r; b.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, h * 0.5, 0.02), mat('#fff6ea', { roughness: 0.3 }));
      win.position.set(0, 0, w * 0.4 + 0.01); b.add(win);
      backG.add(b);
    });
  }
  // a little 3D printer on a workbench, to the right
  let bench = null;
  {
    bench = new THREE.Group();
    const wood = mat('#8a5a40');
    const top = new THREE.Mesh(new THREE.BoxGeometry(3, 0.16, 1.4), wood); top.position.y = 1.5;
    bench.add(top);
    [[-1.35, -0.55], [1.35, -0.55], [-1.35, 0.55], [1.35, 0.55]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), wood); l.position.set(x, 0.75, z); bench.add(l); });
    const frameM = mat('#f4ecdc'), dark = mat('#2f2a38');
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 1.0), frameM); base.position.set(-0.4, 1.67, 0);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), frameM); postL.position.set(-0.9, 2.3, 0);
    const postR = postL.clone(); postR.position.x = 0.1;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.12), frameM); bar.position.set(-0.4, 2.85, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.22), mat('#ff9a3c')); head.position.set(-0.4, 2.7, 0);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.8), dark); plate.position.set(-0.4, 1.78, 0);
    const mini = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.16), mat('#4a9be8')); mini.position.set(-0.4, 1.87, 0);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), mat('#ff9a3c')); spool.rotation.x = Math.PI / 2; spool.position.set(0.8, 1.82, 0);
    bench.add(base, postL, postR, bar, head, plate, mini, spool);
    bench.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    bench.position.set(5.6, 0, -4.6);
    bench.rotation.y = -0.5;
    room.add(bench);
    room.userData.printHead = head;
  }
  // string lights across the back corner
  const bulbs = [];
  {
    const cols = ['#ffcf6a', '#ff8a5c', '#7ff5d8', '#ff8fc0'];
    const bulbGeo = new THREE.SphereGeometry(0.07, 6, 4);
    const run = (a, b, n, sag, to) => {
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        const p = new THREE.Vector3().lerpVectors(a, b, k);
        p.y -= Math.sin(k * Math.PI) * sag;
        const m = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], fog: false }));
        m.position.copy(p);
        to.add(m);
        bulbs.push(m);
      }
    };
    run(new THREE.Vector3(-7.7, 6.4, -6.7), new THREE.Vector3(7, 6.2, -6.7), 26, 0.7, backG);
    run(new THREE.Vector3(-7.6, 6.4, -6.5), new THREE.Vector3(-7.7, 6.0, 7), 20, 0.6, leftG);
  }

  // --- the turntable -------------------------------------------------------------------------------
  const R = 2.35;
  const table = new THREE.Group();
  root.add(table);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.3, 0.26, 40), mat('#2f2440', { roughness: 0.5 }));
  plinth.position.y = 0.13;
  plinth.receiveShadow = true;
  root.add(plinth);
  // the glowing ring round its edge
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffb35c', fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.08, 0.035, 6, 64), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.27;
  root.add(ring);
  // a mirror floor (half resolution, to stay cheap), seen through a tinted, slightly see-through top
  const mirror = new Reflector(new THREE.CircleGeometry(R, 48), {
    textureWidth: 512, textureHeight: 512, color: 0x8a7a99, clipBias: 0.003,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.262;
  root.add(mirror);
  const topM = new THREE.MeshStandardMaterial({ color: '#3a2c50', roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.62 });
  const top = new THREE.Mesh(new THREE.CircleGeometry(R, 48), topM);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.266;
  top.receiveShadow = true;
  root.add(top);
  // faint rings on the table top that turn with it, so you can see it spin
  const lines = new THREE.Group();
  const lineM = new THREE.MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: 0.18, depthWrite: false });
  [R * 0.55, R * 0.82].forEach((r) => { const l = new THREE.Mesh(new THREE.RingGeometry(r - 0.012, r + 0.012, 48), lineM); l.rotation.x = -Math.PI / 2; l.position.y = 0.268; lines.add(l); });
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.2), lineM); t.rotation.x = -Math.PI / 2; t.rotation.z = (i / 12) * Math.PI * 2; t.position.set(Math.cos((i / 12) * Math.PI * 2) * (R - 0.16), 0.268, Math.sin((i / 12) * Math.PI * 2) * (R - 0.16)); t.rotation.order = 'YXZ'; lines.add(t); }
  table.add(lines);
  // the warm pool of glow on the floor round the turntable
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ map: radial('rgba(255,160,80,0.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.03;
  root.add(pool);
  // the visible cone of the spotlight
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, R * 1.05, 8, 32, 1, true),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uStrength: { value: 0.11 } },
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uStrength; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(vec3(1.0,0.86,0.66) * uStrength * edge * (0.25 + vY * 0.9), 1.0); }',
    }),
  );
  cone.position.set(0, 4.3, 0);
  root.add(cone);

  // the car sits on a suspension group (for bounces) on the table
  const susp = new THREE.Group();
  susp.position.y = 0.27;
  table.add(susp);
  // `holder` is the world's car (the group the driving moves); the body model sits inside it, and is
  // swapped when you pick another body. `car` here is that model.
  let car = null, P = null, spec = null;
  holder.wheels = holder.wheels || [];
  // headlight beams for the rev
  const beam = new THREE.SpotLight('#fff1cc', 0, 9, 0.5, 0.6, 1.4);
  const mountHooks = [];
  // Out in the world the car is drawn as a few pieces: its body's many little meshes (panels, trim,
  // lights, bolts...) merged, one per material, so it's ~15 things to draw (and to draw into the
  // shadow) instead of ~50. The wheels stay as they are (they turn and steer). Anything that changes
  // the car (a new body or part, the garage) puts the real pieces back first.
  let baked = null;
  const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
  function unbake() {
    if (!baked) return;
    for (const m of baked.meshes) { m.parent?.remove(m); m.geometry.dispose(); }
    for (const o of baked.hidden) o.visible = true;
    baked = null;
  }
  function flipWinding(g) {
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } return; }
    for (const at of Object.values(g.attributes)) {
      const a = at.array, n = at.itemSize;
      for (let i = 0; i < at.count; i += 3) for (let c = 0; c < n; c++) { const t = a[(i + 1) * n + c]; a[(i + 1) * n + c] = a[(i + 2) * n + c]; a[(i + 2) * n + c] = t; }
    }
  }
  function bake() {
    unbake();
    if (!car) return;
    car.updateMatrixWorld(true);
    _inv.copy(car.matrixWorld).invert();
    const wheels = new Set(car.wheels), groups = new Map();
    const visit = (o) => {
      if (!o.visible || wheels.has(o) || o.isLight) return;
      const m = o.material, g = o.geometry;
      if (o.isMesh && !o.children.length && !o.isInstancedMesh && !o.isSkinnedMesh && m && !Array.isArray(m) && !m.transparent && !g.morphAttributes.position && g.attributes.normal && (!m.map || g.attributes.uv) && !o.userData.noBake) {
        const k = [m.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join('|');
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(o);
      }
      o.children.forEach(visit);
    };
    car.children.forEach(visit);
    const meshes = [], hidden = [];
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const o0m = list[0].material;
      const geos = list.map((o) => {
        // (one material for the whole part, so its groups don't matter; keep only what the material reads)
        const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, g = new THREE.BufferGeometry();
        for (const n of o0m.map ? ['position', 'normal', 'uv'] : ['position', 'normal']) g.setAttribute(n, src.attributes[n].clone());
        if (src !== o.geometry) src.dispose();
        _rel.multiplyMatrices(_inv, o.matrixWorld);
        g.applyMatrix4(_rel);
        if (_rel.determinant() < 0) flipWinding(g); // (a mirrored part: keep its faces facing out)
        return g;
      });
      const geo = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!geo) continue;
      const o0 = list[0], mm = new THREE.Mesh(geo, o0.material);
      Object.assign(mm, { castShadow: o0.castShadow, receiveShadow: o0.receiveShadow, renderOrder: o0.renderOrder, name: 'car-baked' });
      car.add(mm);
      meshes.push(mm);
      for (const o of list) { o.visible = false; hidden.push(o); }
    }
    baked = { meshes, hidden };
  }
  function mount(bodyId) {
    unbake();
    if (car) { car.remove(beam, beam.target); holder.remove(car); }
    car = makeCar(bodyId);
    P = car.userData.parts;
    spec = car.userData.spec;
    beam.position.set(spec.head[0], spec.head[1], 0);
    beam.target.position.set(spec.head[0] + 3, 0.1, 0);
    car.add(beam, beam.target);
    holder.add(car);
    holder.wheels.length = 0;
    holder.wheels.push(...car.wheels);
    Object.assign(holder.userData, { parts: P, spec, body: bodyId, paint: P.bodyMat.color, model: car });
    mountHooks.forEach((f) => f(car));
  }
  function seat() { holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0); susp.add(holder); }
  seat();
  // a soft dark contact shadow under the car, like baked ambient occlusion
  const aoTex = radial('rgba(30,14,10,0.75)', 'rgba(30,14,10,0)', 128);
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false }));
  ao.rotation.x = -Math.PI / 2;
  ao.position.y = 0.275;
  ao.renderOrder = 1;
  table.add(ao);
  const fitAo = () => { ao.scale.set(spec.length * 1.25, 1.75, 1); };
  mount('hatch');
  fitAo();

  // --- soft sprites: paint mist, exhaust puffs, sparkles -------------------------------------------
  const puffTex = radial('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
  const sprites = [];
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    sprites.push({ s, life: 0, max: 1, v: new THREE.Vector3(), grow: 1, fade: 1 });
  }
  let spriteAt = 0;
  function emit(pos, { color = '#ffffff', size = 0.3, grow = 1.5, life = 0.8, v = [0, 0.5, 0], spread = 0.3, additive = false, opacity = 0.7 } = {}) {
    const p = sprites[spriteAt++ % sprites.length];
    p.s.position.copy(pos);
    p.s.material.color.set(color);
    p.s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.s.material.opacity = opacity;
    p.s.scale.setScalar(size);
    p.s.visible = true;
    p.life = 0; p.max = life; p.size = size; p.grow = grow; p.op = opacity;
    p.v.set(v[0] + (Math.random() - 0.5) * spread, v[1] + (Math.random() - 0.5) * spread, v[2] + (Math.random() - 0.5) * spread);
  }
  function tickSprites(dt) {
    for (const p of sprites) {
      if (!p.s.visible) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) { p.s.visible = false; continue; }
      p.s.position.addScaledVector(p.v, dt);
      p.v.multiplyScalar(1 - dt * 1.5);
      p.s.scale.setScalar(p.size * (1 + p.grow * k));
      p.s.material.opacity = p.op * (1 - k) * Math.min(1, k * 8);
    }
  }
  const carPoint = (x, y, z) => car.localToWorld(new THREE.Vector3(x, y, z));

  // --- little tweens -------------------------------------------------------------------------------
  const tweens = [];
  const tween = (dur, fn, done, delay = 0) => tweens.push({ t: -delay, dur, fn, done });
  function tickTweens(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      if (tw.t < 0) continue;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(k);
      if (k >= 1) { tweens.splice(i, 1); tw.done?.(); }
    }
  }

  // the car bounces on its suspension: a damped spring
  const spring = { y: 0, v: 0, pitch: 0, pv: 0, roll: 0, rv: 0 };
  let breathe = 0;
  const shake = { y: 0, rx: 0 };
  const bounce = (amount = 1, pitch = 0) => { spring.v -= 1.6 * amount; spring.pv += pitch; };
  function tickSpring(dt) {
    const steps = 3, h = dt / steps;
    for (let i = 0; i < steps; i++) {
      spring.v += (-110 * spring.y - 5.5 * spring.v) * h; spring.y += spring.v * h;
      spring.pv += (-100 * spring.pitch - 5.5 * spring.pv) * h; spring.pitch += spring.pv * h;
      spring.rv += (-90 * spring.roll - 6 * spring.rv + THREE.MathUtils.clamp(spinV, -6, 6) * 6) * h; spring.roll += spring.rv * h;
    }
    const sh = car.userData.shell;
    sh.position.y = spec.lift + spring.y * 0.12 + Math.sin(breathe += dt * 2.2) * 0.004 + shake.y;
    sh.rotation.z = spring.pitch * 0.08;
    sh.rotation.x = spring.roll * 0.012 + shake.rx;
  }

  // --- fitting the parts ---------------------------------------------------------------------------
  let cur = null;
  const fitted = { rims: [], tyreBits: [] };
  const PART_SLOTS = ['spoiler', 'roof', 'exhaust', 'bumper', 'hood', 'skirt', 'glow', 'decal'];
  function paintNow(id) {
    const sp = SPECIAL.find((p) => p.id === id), p = paintOf(id);
    const m = P.bodyMat;
    m.color.set(p.color);
    m.emissive.set(sp ? sp.emissive : '#000000');
    m.emissiveIntensity = sp ? sp.glow : 1;
    m.metalness = sp?.metal ?? 0;
    m.roughness = sp?.rough ?? 0.45;
  }
  function rimsNow(kind) {
    fitted.rims.forEach((m) => m.parent.remove(m));
    fitted.rims = [];
    const r = RIM[kind]?.(P) || RIM.cream(P);
    P.dishes.forEach((d) => { d.material = kind === 'star' || kind === 'neon' ? P.bodyMat : r.dish; });
    P.hubs.forEach((h) => {
      h.material = kind === 'neon' ? rimBits.neonMat : kind === 'star' ? P.hubMat : r.hub;
      h.visible = kind !== 'star';
      if (kind === 'star') { const m = new THREE.Mesh(rimBits.star, rimBits.starMat); h.parent.add(m); fitted.rims.push(m); }
      if (kind === 'neon') { const m = new THREE.Mesh(rimBits.ring, rimBits.neonMat); m.position.z = h.parent.parent.position.z > 0 ? 0.125 : -0.125; h.parent.add(m); fitted.rims.push(m); }
      if (r.extra && kind !== 'star' && kind !== 'neon') { const m = new THREE.Mesh(r.extra[0], r.extra[1]); h.parent.add(m); fitted.rims.push(m); }
    });
  }
  function tyresNow(kind) {
    fitted.tyreBits.forEach((m) => m.parent.remove(m));
    fitted.tyreBits = [];
    const t = (TYRE[kind] || TYRE.chunky)(P);
    P.tyres.forEach((ty) => {
      ty.geometry = t.geo; ty.material = t.mat;
      if (t.ring) { const m = new THREE.Mesh(ringGeo, t.ring); ty.parent.add(m); fitted.tyreBits.push(m); }
    });
  }
  // drop a part in from above with a clunk and a bounce
  function dropIn(obj, height = 1.4, onLand) {
    obj.position.y = height;
    tween(0.42, (k) => { obj.position.y = height * (1 - k * k); }, () => { obj.position.y = 0; bounce(0.9); onLand?.(); });
  }
  function liftOut(obj) {
    const from = car.userData.shell, y0 = obj.position.y;
    tween(0.25, (k) => { obj.position.y = y0 + k * 1.2; obj.scale.setScalar(1 - k * 0.6); }, () => from.remove(obj));
  }
  const fx = { onClunk: null, onSpray: null, onWhoosh: null, onPrint: null };
  function sparkle(at, color) { for (let i = 0; i < 10; i++) emit(at, { color, size: 0.08, grow: 0.5, life: 0.6, v: [0, 1.2, 0], spread: 2.4, additive: true, opacity: 1 }); }

  // parts are built where they sit on the Hatch, then moved to the same spot on this body:
  // an outer group carries the offset, the inner one is what drops in or slides out
  function placed(obj, slot) {
    const outer = new THREE.Group();
    outer.add(obj);
    if (slot === 'spoiler') { outer.position.set(spec.deck[0] + 0.95, spec.deck[1] - 0.62, 0); if (spec.spoilerY) { outer.scale.y = spec.spoilerY; outer.position.y += 0.62 * (1 - spec.spoilerY); } }
    if (slot === 'roof') outer.position.set(spec.roof[0] + 0.22, spec.roof[1] - 1.07 + (spec.roofLift || 0), 0);
    if (slot === 'exhaust') { outer.position.set(spec.exhaust[0] + 1.15, spec.exhaust[1] - 0.27, 0); outer.scale.z = spec.exhaust[2] / 0.27; }
    outer.userData.inner = obj;
    return shadowy(outer);
  }


  // a new body prints in from the bottom up, with a glowing line where the nozzle is
  const printLine = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.7), new THREE.MeshBasicMaterial({ map: radial('rgba(255,190,110,0.9)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  printLine.rotation.x = -Math.PI / 2;
  printLine.visible = false;
  root.add(printLine);
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  let printing = false;
  function printBody(s) {
    const old = car;
    printing = true;
    fx.onWhoosh?.();
    tween(0.3, (k) => { old.scale.setScalar(1 - 0.9 * k); old.position.y = -0.2 * k; }, () => {
      mount(s.body);
      fitAo();
      fitAll(s);
      const mats = new Set();
      car.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m)); });
      mats.forEach((m) => { m.clippingPlanes = [clip]; });
      const y0 = 0.27, y1 = 0.27 + 1.75;
      printLine.visible = true;
      fx.onPrint?.();
      tween(1.25, (k) => {
        const y = y0 + (y1 - y0) * k;
        clip.constant = y;
        printLine.position.y = y;
        printLine.material.opacity = Math.sin(k * Math.PI) * 0.9 + 0.1;
        if (Math.random() < 0.5) emit(root.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 2.4, y, (Math.random() - 0.5) * 1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), table.rotation.y)), { color: '#ffcf8a', size: 0.05, grow: 0.3, life: 0.4, v: [0, 0.6, 0], spread: 1.2, additive: true, opacity: 1 });
      }, () => {
        mats.forEach((m) => { m.clippingPlanes = []; });
        printLine.visible = false;
        printing = false;
        bounce(1.0, 0.6);
        fx.onClunk?.();
        sparkle(carPoint(0, 1.0, 0), '#ffe39a');
      });
    });
  }

  // put every part on a freshly mounted car, without animation
  function fitAll(s) {
    clearFitted();
    const keep = cur;
    cur = null;
    apply(s, { fresh: true });
    cur = keep ? { ...s } : cur;
  }

  function apply(s, { animate = null, fresh = false } = {}) {
    unbake();
    const prev = cur;
    cur = { ...s };
    if (prev && !fresh && prev.body !== s.body) { printBody(s); return; }
    if ((!prev || fresh) && car.userData.body !== s.body) { mount(s.body); fitAo(); clearFitted(); }
    if (!prev || animate !== 'paint' || prev.paint === s.paint) paintNow(s.paint);
    else {
      // spray the new paint on, front to back, with a mist that follows the edge
      const m = P.bodyMat;
      m.userData.old.value.copy(m.color);
      m.userData.oldEm.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity);
      paintNow(s.paint);
      const col = '#' + new THREE.Color(paintOf(s.paint).color).getHexString();
      const half = spec.length / 2 + 0.15;
      m.userData.sweep.value = half;
      fx.onSpray?.();
      let last = 0;
      tween(1.0, (k) => {
        const x = half - ease(k) * half * 2.1;
        m.userData.sweep.value = x;
        if (k - last > 0.025) {
          last = k;
          for (let i = 0; i < 5; i++) emit(carPoint(x, 0.25 + Math.random() * 0.95, (Math.random() - 0.5) * 1.5), { color: col, size: 0.3, grow: 2.6, life: 1.0, v: [0, 0.5, (Math.random() - 0.5) * 1.8], spread: 0.7, opacity: 0.7 });
          emit(carPoint(x + 0.1, 0.3 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2), { color: '#ffffff', size: 0.06, grow: 0.3, life: 0.5, v: [0.6, 0.8, 0], spread: 2.5, additive: true, opacity: 1 });
        }
      }, () => { m.userData.sweep.value = -3; bounce(0.5); });
    }
    // rims and tyres: the wheels pop off and spin back on
    for (const slot of ['rims', 'tyres']) {
      if (prev && prev[slot] === s[slot]) continue;
      const now = () => (slot === 'rims' ? rimsNow(s.rims) : tyresNow(s.tyres));
      if (animate === slot) {
        fx.onWhoosh?.();
        car.wheels.forEach((w, i) => {
          const home = w.userData.home, out = Math.sign(home.z) * 0.9;
          tween(0.22, (k) => { w.position.z = home.z + out * easeOut(k); w.scale.setScalar(1 - 0.5 * k); }, () => {
            if (i === 0) now();
            tween(0.42, (k) => { w.position.z = home.z + out * (1 - easeOut(k)); w.scale.setScalar(0.5 + 0.5 * easeOut(k)); w.userData.spin.rotation.z -= 0.6 * (1 - k); }, () => {
              w.position.copy(home); w.scale.setScalar(1);
              if (i === 3) { bounce(0.6); fx.onClunk?.(); }
            });
          }, i * 0.08);
        });
      } else now();
    }
    // the formula car's own wings: a fitted spoiler or front wing takes their place
    if (car.userData.baseWing) car.userData.baseWing.visible = s.spoiler === 'none';
    if (car.userData.frontWing) car.userData.frontWing.visible = s.bumper === 'stock' || s.bumper === 'bubble';
    P.roofBag.visible = !!spec.roof && s.roof === 'bag';
    for (const slot of PART_SLOTS) {
      if (prev && prev[slot] === s[slot]) continue;
      const anim = animate === slot;
      const old = fitted[slot];
      if (old) { if (anim && (slot === 'spoiler' || slot === 'roof')) liftOut(old); else old.parent?.remove(old); fitted[slot] = null; }
      const obj = buildPart(slot, s[slot], { spec, body: car.userData.body, bodyMat: P.bodyMat, trimMat: P.trimMat });
      if (slot === 'roof' && anim && spec.roof && s.roof === 'bag') { const top = carPoint(spec.roof[0], spec.roof[1] + 0.18, 0); dropIn(P.roofBag, 1.3, () => { fx.onClunk?.(); sparkle(top, '#fff1c0'); }); }
      if (!obj) { if (anim && !(slot === 'roof' && s.roof === 'bag')) bounce(0.35); continue; }
      const hatchFrame = obj.userData.frame === 'hatch';
      const part = hatchFrame ? placed(obj, slot) : shadowy(obj);
      if (!hatchFrame) part.userData.inner = obj;
      if (slot === 'glow' || slot === 'decal') part.traverse((m) => { if (m.isMesh) m.castShadow = false; });
      (obj.userData.frame === 'car' ? car : car.userData.shell).add(part);
      fitted[slot] = part;
      if (!anim) continue;
      const inner = part.userData.inner;
      if (slot === 'spoiler') dropIn(inner, 1.6, () => { fx.onClunk?.(); sparkle(carPoint(spec.deck[0], spec.deck[1] + 0.4, 0), '#ffe39a'); });
      else if (slot === 'roof') dropIn(inner, 1.3, () => { fx.onClunk?.(); sparkle(carPoint(spec.roof[0], spec.roof[1] + 0.18, 0), '#fff1c0'); });
      else if (slot === 'exhaust') { fx.onClunk?.(); const x0 = inner.position.x; tween(0.35, (k) => { inner.position.x = x0 + 0.3 * (1 - easeOut(k)); }, () => { puff(5); bounce(0.4); }); }
      else if (slot === 'glow') { fx.onWhoosh?.(); tween(0.6, (k) => { inner.scale.setScalar(0.2 + 0.8 * easeOut(k)); }); }
      else if (slot === 'decal') { fx.onSpray?.(); tween(0.5, (k) => { inner.scale.set(Math.max(0.01, easeOut(k)), 1, 1); }, () => bounce(0.3)); }
      else {
        fx.onClunk?.();
        tween(0.35, (k) => { inner.scale.setScalar(Math.max(0.01, 0.3 + 0.7 * easeOut(k))); }, () => { inner.scale.setScalar(1); bounce(0.5); sparkle(carPoint(spec.bump[0], spec.bump[1] + 0.2, 0), '#ffe39a'); });
      }
    }
  }
  function clearFitted() { PART_SLOTS.forEach((k) => { fitted[k] = null; }); fitted.rims = []; fitted.tyreBits = []; }
  // where smoke comes out: the fitted pipes' tips, or the hidden pipe under the bumper
  const exhaustPts = () => {
    const ex = fitted.exhaust, inner = ex?.userData.inner, pts = inner?.userData.pts;
    if (pts) { inner.updateWorldMatrix(true, false); return pts.map(([x, y, z]) => inner.localToWorld(new THREE.Vector3(x, y, z))); }
    const [x, y, z] = spec.exhaust;
    return [carPoint(x, y - 0.05, z)];
  };
  function puff(n = 4) {
    const pts = exhaustPts();
    for (let i = 0; i < n; i++) pts.forEach((p) => emit(p, { color: '#e6dff0', size: 0.24, grow: 3.4, life: 1.3, v: [0, 0.45, 0], spread: 0.6, opacity: 0.7 }));
  }
  function flame() {
    const pts = exhaustPts();
    const back = carPoint(-1, 0, 0).sub(carPoint(0, 0, 0));
    pts.forEach((p) => { for (let i = 0; i < 4; i++) emit(p, { color: i % 2 ? '#ffd35a' : '#ff6a2a', size: 0.14, grow: 1.2, life: 0.35, v: [back.x * 2.5, 0.2, back.z * 2.5], spread: 0.6, additive: true, opacity: 1 }); });
  }
  // --- rev: headlights flick on, the car squats and shakes, exhaust puffs ---------------------------
  let revving = 0;
  function rev() {
    if (printing) return;
    revving = 1.6;
    P.head.emissiveIntensity = 2.6;
    beam.intensity = 30;
    spring.pv -= 4.5;
    spring.v -= 2.2;
    let n = 0;
    const puffs = () => { if (n++ < 8) { puff(3); if (n === 2 || n === 5) flame(); setTimeout(puffs, 120 + n * 25); } };
    puffs();
  }

  // --- camera --------------------------------------------------------------------------------------
  const cam = { pos: new THREE.Vector3(...VIEWS.intro.pos), at: new THREE.Vector3(...VIEWS.intro.at), zoom: 1 };
  let fly = null, view = 'intro', idle = 0, spinV = 0, autoSpin = true, tableYaw = 0, yawGoal = null;
  camera.position.copy(cam.pos);
  function flyTo(name, dur = 1.15) {
    const v = VIEWS[name];
    view = name;
    fly = { t: 0, dur, fromP: cam.pos.clone(), fromA: cam.at.clone(), toP: new THREE.Vector3(...v.pos), toA: new THREE.Vector3(...v.at), fromZ: cam.zoom };
    autoSpin = !!v.spin;
    yawGoal = v.yaw ?? null;
    if (yawGoal !== null) {
      // turn the table the short way round to face the part to the camera
      const full = Math.PI * 2;
      tableYaw = ((tableYaw % full) + full) % full;
      if (tableYaw - yawGoal > Math.PI) tableYaw -= full;
      if (yawGoal - tableYaw > Math.PI) tableYaw += full;
    }
    spinV = 0;
  }

  // drag to spin the turntable, pinch or scroll to zoom
  const el = renderer.domElement;
  let active = true; // (the pointer turns the table only while you're in the garage)
  const pointers = new Map();
  let pinch0 = 0, zoom0 = 1;
  el.addEventListener('pointerdown', (e) => {
    if (!active) return;
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = cam.zoom; }
    idle = 0; yawGoal = null; autoSpin = false;
  });
  el.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (pointers.size === 1) {
      const dx = e.clientX - p.x;
      tableYaw += dx * 0.009;
      spinV = dx * 0.009 / (1 / 60);
    } else if (pointers.size === 2) {
      p.x = e.clientX; p.y = e.clientY;
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) cam.zoom = THREE.MathUtils.clamp(zoom0 * (pinch0 / d), 0.55, 1.7);
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
    idle = 0;
  });
  const up = (e) => { pointers.delete(e.pointerId); pinch0 = 0; };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { if (!active) return; cam.zoom = THREE.MathUtils.clamp(cam.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.55, 1.7); idle = 0; e.preventDefault(); }, { passive: false });

  // --- finish lighting -----------------------------------------------------------------------------
  let finishK = 0, finishGoal = 0;
  const setFinish = (on) => { finishGoal = on ? 1 : 0; };

  // --- size, and one step and one picture at a time (the world's frame loop calls these) -----------
  let frameShift = 0; // shifts the car left or up so the panel doesn't cover it
  let W = 1, H = 1;
  function resize(w, h) {
    W = w; H = h;
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 48 : 36;
    camera.updateProjectionMatrix();
    mirror.getRenderTarget().setSize(Math.round(w * 0.5), Math.round(h * 0.5));
  }

  // --- opening up: the walls fold down flat, the workbench goes, the turntable sinks into the desk ----
  // (k from 0, the closed garage, to 1. The world fades in over it meanwhile: see main.js)
  let openK = 0;
  function setOpen(k) {
    openK = k;
    const fold = ease(Math.min(1, k / 0.7));
    backPivot.rotation.x = -fold * Math.PI / 2;
    leftPivot.rotation.z = fold * Math.PI / 2;
    if (bench) bench.scale.setScalar(Math.max(0.001, 1 - fold));
    cone.material.uniforms.uStrength.value = (0.11 + finishK * 0.1) * (1 - fold);
    pool.visible = cone.visible = fold < 0.999;
    table.position.y = -0.27 * ease(Math.max(0, (k - 0.6) / 0.4));
  }
  // draw the garage into a picture of its own, from the world's camera (for fading it out over the world)
  function renderTo(target, cam) {
    renderer.setRenderTarget(target);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
  }

  function tick(dt) {
    t += dt;
    idle += dt;
    // table
    if (pointers.size === 0) {
      if (yawGoal !== null) tableYaw += (yawGoal - tableYaw) * Math.min(1, dt * 3.2);
      else {
        tableYaw += spinV * dt;
        spinV *= Math.pow(0.04, dt);
        if (autoSpin && Math.abs(spinV) < 0.25) tableYaw += dt * 0.22;
      }
    }
    if (idle > 5 && (view === 'paint' || view === 'overview')) autoSpin = true;
    table.rotation.y = tableYaw;
    // camera: fly, then a slow cinematic sway on top
    if (fly) {
      fly.t += dt;
      const k = ease(Math.min(1, fly.t / fly.dur));
      cam.pos.lerpVectors(fly.fromP, fly.toP, k);
      cam.at.lerpVectors(fly.fromA, fly.toA, k);
      cam.pos.y += Math.sin(k * Math.PI) * 0.35; // (a little arc on the way)
      cam.zoom += (1 - cam.zoom) * Math.min(1, dt * 4);
      if (k >= 1) fly = null;
    }
    // finish: the room dims, the spotlight brightens
    finishK += (finishGoal - finishK) * Math.min(1, dt * 2.5);
    hemi.intensity = 0.9 - finishK * 0.45;
    key.intensity = 90 + finishK * 70;
    if (!openK) cone.material.uniforms.uStrength.value = 0.11 + finishK * 0.1;
    warm.intensity = 14 - finishK * 8;
    // glow pulses
    ringMat.color.setHSL(0.08, 1, 0.62 + Math.sin(t * 2.2) * 0.06 + finishK * 0.08);
    bulbs.forEach((b, i) => { b.visible = Math.sin(t * 1.3 + i * 1.7) > -0.85; });
    room.userData.printHead.position.x = -0.4 + Math.sin(t * 2.4) * 0.3;
    // rev
    if (revving > 0) {
      revving -= dt;
      const sh = car.userData.shell;
      sh.position.x = Math.sin(t * 70) * 0.035 * Math.min(1, revving);
      shake.y = Math.abs(Math.sin(t * 47)) * 0.03 * Math.min(1, revving);
      shake.rx = Math.sin(t * 53) * 0.025 * Math.min(1, revving);
      if (revving <= 0) { sh.position.x = 0; shake.y = shake.rx = 0; }
    } else {
      P.head.emissiveIntensity += (0.6 + finishK * 1.0 - P.head.emissiveIntensity) * Math.min(1, dt * 2);
      beam.intensity += (finishK * 14 - beam.intensity) * Math.min(1, dt * 2);
    }
    if (cur?.glow === 'rainbow' && fitted.glow) fitted.glow.traverse((m) => { if (m.isMesh) m.material.color.setHSL((t * 0.25) % 1, 1, 0.6); });
    if (cur?.paint === 'aurora') {
      const k = (Math.sin(t * 0.7) + 1) / 2, j = (Math.sin(t * 0.43 + 1.3) + 1) / 2;
      P.bodyMat.color.setHSL(0.45 + 0.32 * k, 0.75, 0.6);
      P.bodyMat.emissive.setHSL(0.72 - 0.25 * j, 0.9, 0.5);
    }
    tickTweens(dt);
    tickSpring(dt);
    tickSprites(dt);
    frameHooks.forEach((f) => f(dt, t));
  }
  // where the camera is, in the world (`out` takes a pose straight, without the sway)
  const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _o = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function placeCamera() {
    const sway = Math.min(1, idle / 3) * (finishK > 0.5 ? 0.5 : 1) * (1 - openK);
    const fit = camera.aspect < 0.8 ? 1.7 : camera.aspect < 1.2 ? 1.3 : 1;
    const off = _o.copy(cam.pos).sub(cam.at).multiplyScalar(cam.zoom * fit);
    off.applyAxisAngle(Y, Math.sin(t * 0.21) * 0.07 * sway);
    _p.copy(cam.at).add(off);
    _p.y += Math.sin(t * 0.33) * 0.08 * sway;
    root.updateMatrixWorld();
    camera.position.copy(root.localToWorld(_p));
    camera.lookAt(root.localToWorld(_a.copy(cam.at)));
    if (frameShift) camera.setViewOffset(W, H, frameShift.x, frameShift.y, W, H); else camera.clearViewOffset();
  }
  function render() {
    placeCamera();
    renderer.shadowMap.needsUpdate = true; // (the world keeps its own shadows; the garage's spotlight draws its own)
    renderer.render(scene, camera);
  }
  let t = 0;
  const frameHooks = [];

  return {
    scene, camera, root, table, susp, beam, get car() { return car; }, get body() { return car.userData.body; }, get spec() { return spec; }, apply, flyTo, rev, bounce, setFinish, fx, puff,
    get view() { return view; }, get cam() { return cam; },
    setShift(x, y) { frameShift = x || y ? { x, y } : 0; },
    get shift() { return frameShift; },
    onFrame: (f) => frameHooks.push(f),
    onMount: (f) => mountHooks.push(f),
    tick, render, renderTo, placeCamera, resize, setOpen, seat, bake, unbake, get baked() { return !!baked; },
    // turn the table to face the car a given way (yaw of the table), smoothly
    faceYaw(y) { yawGoal = y; autoSpin = false; spinV = 0; const full = Math.PI * 2; tableYaw = ((tableYaw % full) + full) % full; if (tableYaw - y > Math.PI) tableYaw -= full; if (y - tableYaw > Math.PI) tableYaw += full; },
    get tableYaw() { return tableYaw; },
    set active(v) { active = v; if (!v) { pointers.clear(); } },
    get active() { return active; },
    // put the suspension at rest (before the car leaves for the world)
    settle() { spring.y = spring.v = spring.pitch = spring.pv = spring.roll = spring.rv = 0; revving = 0; shake.y = shake.rx = 0; if (car) { const sh = car.userData.shell; sh.position.set(0, spec.lift, 0); sh.rotation.set(0, 0, 0); } },
    setCam(pos, at) { cam.pos.set(...pos); cam.at.set(...at); fly = null; },
  };
}
