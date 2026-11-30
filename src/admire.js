import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SHRINE, summit, nearestSkyRoad, DUNES } from './terrain.js';

// Admire spots: a few scenic parking bays round the board. Roll into one slowly and press Enter
// (or tap the button): the car glides into a pose, the camera circles it, and the photo mode opens
// (drag to turn round it, scroll or pinch to zoom, filters, hide the buttons, save a picture, copy
// a link that opens the world with this very car parked here, or buy it). Enter or Esc drives on.

// ---- where they are -------------------------------------------------------------------------------
const yawTo = (dx, dz) => Math.atan2(-dz, dx);
function spotList(world, lava) {
  const list = [];
  // (a free spot for the car near where it's wanted: the nearest place round it where nothing is in
  // the way of a car standing at that heading)
  const fits = (x, z, yaw) => {
    const c = Math.cos(yaw), s = -Math.sin(yaw);
    for (const a of [-1.15, -0.4, 0.4, 1.15]) for (const b of [-0.55, 0, 0.55]) if (world.blocked(x + c * a - s * b, z + s * a + c * b)) return false;
    return true;
  };
  const near = (x, z, yaw, R = 2.4) => {
    for (let r = 0; r <= R; r += 0.2) for (let k = 0; k < Math.max(1, Math.round(r * 10)); k++) {
      const a = (k / Math.max(1, Math.round(r * 10))) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (fits(px, pz, yaw)) return [px, pz];
    }
    return [x, z];
  };
  const add = (id, name, x, z, yaw, opts = {}) => {
    const [px, pz] = opts.exact ? [x, z] : near(x, z, yaw, opts.R);
    list.push({ id, name, x: px, z: pz, yaw, ...opts });
  };
  // the shrine on Lantern Ridge: in its niche, side on, with the red gate behind
  {
    const S = SHRINE, u = 0, v = (S.d0 + S.d1) / 2 + 0.15;
    const x = S.cx + S.ux * u * S.side + S.vx * v, z = S.cz + S.uz * u * S.side + S.vz * v;
    add('shrine', 'Lantern Ridge shrine', x, z, yawTo(S.ux * S.side, S.uz * S.side), { R: 1.0 });
  }
  // the summit of Lava Island: its photo spot (already painted on the paving)
  if (lava?.plaza?.spot) { const s = lava.plaza.spot; add('volcano', 'Lava Island summit', s.x, s.z, s.yaw ?? 0, { exact: true, painted: true }); }
  // the pirate ship in the cave: on the floor by the jetty, looking at the ship
  add('ship', 'The pirate ship', -21.4, -57.6, yawTo(-27 + 21.4, -58.6 + 57.6), { R: 1.6 });
  // the harbor: on the sandy quay at the bay's edge, side on to the water and the yachts
  add('harbor', 'Neon Harbor bay', 53.4, 8.7, yawTo(0.1, -1), { R: 1.0 });
  // the desert oasis: between the dunes road and the pool, looking at the palms
  add('oasis', 'Desert oasis', DUNES.pool.x + 0.2, DUNES.pool.z - 2.6, yawTo(0.3, 1), { R: 1.6 });
  // the Sky Fair's Ferris wheel: at the road's edge nearest the wheel
  {
    const W = { x: 95.4, z: -63.4 }, n = nearestSkyRoad(W.x, W.z), p = n.p;
    const s = Math.sign((W.x - p.x) * p.nx + (W.z - p.z) * p.nz) || 1, off = (p.hw ?? n.road.width / 2) - 0.55;
    add('wheel', 'Sky Fair Ferris wheel', p.x + p.nx * s * off, p.z + p.nz * s * off, yawTo(p.tx, p.tz), { R: 0.8 });
  }
  // the snowy peak: at the top of the snow road, where it widens round the bend
  {
    let bi = 0;
    for (let i = 0; i < 700; i++) if (summit[i].y > summit[bi].y) bi = i;
    const p = summit[bi], off = (p.hw ?? 1.5) - 0.6;
    // (on the outside of the bend, looking out over the peaks)
    const a = summit[bi - 20], b = summit[bi + 20];
    const turn = Math.sign((b.tx * a.tz - b.tz * a.tx)) || 1;
    add('peak', 'Snowy Peaks summit', p.x - p.nx * turn * off, p.z - p.nz * turn * off, yawTo(p.tx, p.tz), { R: 0.8 });
  }
  return list;
}

// ---- the painted bay and the little camera sign over it ----------------------------------------------
function bayTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.setLineDash([34, 20]);
  g.beginPath(); g.roundRect(14, 14, 228, 484, 36); g.stroke();
  g.setLineDash([]);
  g.fillStyle = 'rgba(255,211,90,0.28)'; g.beginPath(); g.roundRect(30, 30, 196, 452, 26); g.fill();
  // a camera, drawn in the middle
  g.save(); g.translate(128, 256); g.rotate(Math.PI / 2);
  g.fillStyle = '#ffffff';
  g.beginPath(); g.roundRect(-70, -40, 140, 92, 18); g.fill();
  g.beginPath(); g.roundRect(-30, -58, 60, 26, 8); g.fill();
  g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(0, 6, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 6, 14, 0, Math.PI * 2); g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function signTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#2b2a33'; g.stroke();
  g.fillStyle = '#2b2a33';
  g.beginPath(); g.roundRect(30, 46, 68, 46, 9); g.fill();
  g.beginPath(); g.roundRect(48, 37, 30, 14, 4); g.fill();
  g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(64, 69, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b2a33'; g.beginPath(); g.arc(64, 69, 8, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function bayMesh(s, ground, tex) {
  // draped over the ground (1.6 wide, 3 long)
  const geo = new THREE.PlaneGeometry(1.6, 3.0, 4, 8);
  geo.rotateX(-Math.PI / 2);
  geo.rotateY(s.yaw + Math.PI / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, ground(s.x + pos.getX(k), s.z + pos.getZ(k)) + 0.045);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(s.x, 0, s.z);
  m.receiveShadow = true;
  m.renderOrder = 2;
  return m;
}

// ---- the photo filters: a last pass over the finished picture -------------------------------------------
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, mode: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform int mode; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      float vig = smoothstep(0.95, 0.35, distance(vUv, vec2(0.5)));
      if (mode == 1) { // warm: golden hour
        c = c * vec3(1.08, 1.0, 0.84) + vec3(0.03, 0.015, 0.0);
        c = mix(vec3(l), c, 1.12);
        c *= mix(0.86, 1.0, vig);
      } else if (mode == 2) { // dusk: pink and violet, a darker sky
        vec3 top = vec3(0.55, 0.45, 0.95), low = vec3(1.08, 0.72, 0.62);
        c = c * mix(low, top, smoothstep(0.2, 1.0, vUv.y)) * 0.95;
        c += vec3(0.04, 0.0, 0.06) * (1.0 - l);
        c *= mix(0.72, 1.0, vig);
      } else if (mode == 3) { // toy box: bright, poppy, a soft white edge like a photo print
        c = mix(vec3(l), c, 1.45);
        c = (c - 0.5) * 1.12 + 0.53;
        c = floor(c * 7.0 + 0.5) / 7.0 * 0.35 + c * 0.65;
        c = mix(vec3(1.0, 0.97, 0.92), c, smoothstep(0.0, 0.035, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y))));
      }
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
export const FILTERS = [['normal', 'Normal'], ['warm', 'Warm'], ['dusk', 'Dusk'], ['toy', 'Toy-box']];

// ---- admire mode ------------------------------------------------------------------------------------------
export function createAdmire({ scene, car, camera, controls, drive, board, composer, render, renderer, style, encode, showToast, buy, lava, app }) {
  const saver = typeof window.claude?.use === 'function' ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  const spots = spotList(board, lava);
  const bayTex = bayTexture(), signMat = new THREE.SpriteMaterial({ map: signTexture(), depthWrite: false });
  const signs = [];
  for (const s of spots) {
    if (!s.painted) scene.add(bayMesh(s, board.ground, bayTex));
    const sp = new THREE.Sprite(signMat);
    sp.scale.set(0.7, 0.7, 0.7);
    sp.position.set(s.x, board.ground(s.x, s.z) + 2.0, s.z);
    sp.userData.baseY = sp.position.y;
    scene.add(sp);
    signs.push(sp);
  }
  const grade = new ShaderPass(GradeShader);
  grade.enabled = false;
  composer.addPass(grade);

  // the page's bits
  const prompt = document.getElementById('admire-prompt');
  const panel = document.getElementById('admire');
  const title = panel.querySelector('.admire-title');
  const chips = [...panel.querySelectorAll('[data-filter]')];
  const showBtn = document.getElementById('admire-show');

  const S = { active: false, near: null, spot: null, glide: 0, from: null, yaw: 0, pitch: 0.32, dist: 5.6, auto: true, idle: 0, filter: 'normal', clean: false, t: 0 };
  const tgt = new THREE.Vector3();

  function pose(x, z, yaw) {
    const g = board.ground, c = Math.cos(yaw), s = -Math.sin(yaw);
    const yf = g(x + c * 0.7, z + s * 0.7), yb = g(x - c * 0.7, z - s * 0.7);
    const yl = g(x + s * 0.5, z - c * 0.5), yr = g(x - s * 0.5, z + c * 0.5);
    car.position.set(x, g(x, z) + 0.04, z);
    car.rotation.set(Math.atan2(yl - yr, 1.0) * 0.5, yaw, Math.atan2(yf - yb, 1.4) * 0.5); // (posed: only half leaning with the ground)
  }
  function setFilter(f) {
    S.filter = f;
    const k = FILTERS.findIndex(([id]) => id === f);
    grade.enabled = k > 0;
    grade.uniforms.mode.value = k;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.filter === f)));
  }
  function setClean(on) {
    S.clean = on;
    document.body.classList.toggle('admire-clean', on);
  }

  function enter(spot, { instant = false } = {}) {
    if (S.active || !drive.on) return;
    S.active = true;
    S.spot = spot;
    // the car stops where it is (its speed, its drift), and the controls let go of the camera
    drive.setOn(true, { world: board, keepCamera: true });
    controls.enabled = false;
    S.from = { x: car.position.x, z: car.position.z, yaw: car.rotation.y };
    S.glide = instant ? 1 : 0;
    // the orbit starts from where the camera is now, round the bay
    const dx = camera.position.x - spot.x, dz = camera.position.z - spot.z;
    S.yaw = Math.atan2(dz, dx);
    S.dist = THREE.MathUtils.clamp(Math.hypot(dx, dz, camera.position.y - car.position.y) * 0.75, 4.2, 7.5);
    S.pitch = 0.3;
    S.auto = true; S.idle = 0;
    if (instant) pose(spot.x, spot.z, spot.yaw);
    title.textContent = spot.name;
    setFilter('normal');
    setClean(false);
    document.body.classList.add('admiring');
    panel.hidden = false;
    prompt.hidden = true;
  }
  function exit() {
    if (!S.active) return;
    S.active = false;
    setFilter('normal');
    setClean(false);
    document.body.classList.remove('admiring');
    panel.hidden = true;
    pose(S.spot.x, S.spot.z, S.spot.yaw);
    controls.target.set(car.position.x, car.position.y + 0.6, car.position.z);
    drive.setOn(true, { world: board, keepCamera: true }); // (back to the camera you had)
    S.cool = 1.5; // (no prompt straight away)
  }

  // drag to turn round the car, scroll or pinch to zoom (in place of the usual camera controls)
  {
    let drag = null, pinch = 0;
    const pts = new Map();
    const span = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const stop = (e) => { if (S.active) { e.stopPropagation(); } };
    app.addEventListener('pointerdown', (e) => { if (!S.active) return; stop(e); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { x: e.clientX, y: e.clientY }; if (pts.size === 2) pinch = span(); S.auto = false; S.idle = 0; }, true);
    window.addEventListener('pointermove', (e) => {
      if (!S.active || !pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const d = span(); if (pinch) S.dist = THREE.MathUtils.clamp(S.dist * pinch / Math.max(1, d), 2.8, 12); pinch = d; return; }
      if (!drag) return;
      S.yaw += (e.clientX - drag.x) * 0.008;
      S.pitch = THREE.MathUtils.clamp(S.pitch + (e.clientY - drag.y) * 0.006, 0.05, 1.2);
      drag = { x: e.clientX, y: e.clientY };
      S.idle = 0;
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) drag = null; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    app.addEventListener('wheel', (e) => { if (!S.active) return; stop(e); e.preventDefault(); S.dist = THREE.MathUtils.clamp(S.dist * Math.exp(e.deltaY * 0.0012), 2.8, 12); S.idle = 0; }, { capture: true, passive: false });
    app.addEventListener('touchstart', stop, { capture: true, passive: true });
    app.addEventListener('touchmove', stop, { capture: true, passive: true });
  }
  // keys: Enter to admire (and back), Esc back; the driving keys do nothing meanwhile
  const BLOCK = new Set(['enter', 'escape', 'r', 'c', 'v', 'w', 'a', 's', 'd', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (S.active) {
      if (k === 'enter' || k === 'escape') { if (!e.repeat) exit(); }
      else if (k === 'p' && !e.repeat) photo();
      if (BLOCK.has(k)) { e.stopImmediatePropagation(); e.preventDefault(); }
      return;
    }
    if (k === 'enter' && S.near && !prompt.hidden && !e.repeat) { e.stopImmediatePropagation(); e.preventDefault(); enter(S.near); }
  }, true);
  prompt.addEventListener('click', () => { if (S.near) enter(S.near); prompt.blur(); });
  panel.querySelector('[data-act="back"]').addEventListener('click', exit);
  chips.forEach((c) => c.addEventListener('click', () => setFilter(c.dataset.filter)));
  panel.querySelector('[data-act="hide"]').addEventListener('click', () => setClean(true));
  showBtn.addEventListener('click', () => setClean(false));
  panel.querySelector('[data-act="photo"]').addEventListener('click', photo);
  panel.querySelector('[data-act="share"]').addEventListener('click', share);
  panel.querySelector('[data-act="buy"]').addEventListener('click', () => buy());

  // save a picture: drawn fresh (with the filter, without the buttons), with a little name tag
  function photo() {
    render();
    const src = renderer.domElement, c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    const k = c.height / 900, pad = 22 * k;
    g.font = `600 ${Math.round(26 * k)}px Fredoka, sans-serif`;
    const label = 'Tiny Cars · ' + S.spot.name, w = g.measureText(label).width + pad * 1.6;
    g.fillStyle = 'rgba(255,250,242,0.85)';
    g.beginPath(); g.roundRect(pad, c.height - pad - 44 * k, w, 44 * k, 22 * k); g.fill();
    g.fillStyle = '#2b2a33'; g.textBaseline = 'middle';
    g.fillText(label, pad * 1.8, c.height - pad - 22 * k);
    const flash = document.getElementById('admire-flash');
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    c.toBlob(async (b) => {
      if (!b) { showToast('Couldn’t save the picture here'); return; }
      const filename = `tiny-cars-${S.spot.id}.png`;
      // inside the claude.ai preview a page can't download by itself: it asks the viewer through the downloads capability
      const dl = await saver;
      if (dl) {
        try { await dl.save({ filename, data: b }); showToast('📸 Saved your photo!'); }
        catch (e) { if (e?.code !== 'declined') showToast('Couldn’t save the picture here'); }
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast('📸 Saved your photo!');
    }, 'image/png');
  }
  function linkFor(spot) {
    const u = new URL(location.href);
    u.hash = `car=${encode(style.style)}&spot=${spot.id}`;
    return u.toString();
  }
  async function share() {
    const url = linkFor(S.spot);
    const box = document.getElementById('admire-link');
    try {
      await navigator.clipboard.writeText(url);
      showToast('🔗 Link copied! It opens this car, parked right here.', 2800);
      box.hidden = true;
    } catch {
      box.hidden = false;
      const inp = box.querySelector('input');
      inp.value = url; inp.focus(); inp.select();
      showToast('Copy the link below to share this car', 2600);
    }
  }

  function tick(dt, t) {
    S.t = t;
    // the little camera signs bob over their bays
    signs.forEach((sp, k) => { sp.position.y = sp.userData.baseY + Math.sin(t * 2 + k) * 0.12; sp.visible = !S.active; });
    S.cool = Math.max(0, (S.cool || 0) - dt);
    if (!S.active) {
      // near a bay, going slowly: the prompt
      let near = null;
      if (drive.on && drive.world === board && !drive.onTrack && S.cool === 0) {
        for (const s of spots) if (Math.hypot(car.position.x - s.x, car.position.z - s.z) < (s.painted ? 1.4 : 1.9) && Math.abs(drive.speed) < 3) { near = s; break; }
      }
      S.near = near;
      prompt.hidden = !near;
      return false;
    }
    // gliding in: eased, with a little settle at the end
    if (S.glide < 1) {
      S.glide = Math.min(1, S.glide + dt / 1.1);
      const e = S.glide * S.glide * (3 - 2 * S.glide), f = S.from, sp = S.spot;
      let dy = sp.yaw - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      pose(f.x + (sp.x - f.x) * e, f.z + (sp.z - f.z) * e, f.yaw + dy * e);
      car.wheels.forEach((w) => (w.rotation.z -= dt * 6 * (1 - e)));
    } else {
      pose(S.spot.x, S.spot.z, S.spot.yaw);
      const bounce = Math.max(0, 1 - (S.glide - 1) * 2.5);
      S.glide += dt;
      car.position.y += Math.sin((S.glide - 1) * 18) * 0.03 * bounce; // (a little bounce as it settles)
    }
    // a pose: the front wheels turned out a touch
    car.wheels.forEach((w) => { if (w.position.x > 0) w.rotation.y += (0.32 - w.rotation.y) * Math.min(1, dt * 4); });
    // the camera: circling slowly by itself until you take hold of it (and again after a while)
    S.idle += dt;
    if (S.idle > 6) S.auto = true;
    if (S.auto) S.yaw += dt * 0.22;
    tgt.set(car.position.x, car.position.y + 0.55, car.position.z);
    const cp = Math.cos(S.pitch), x = tgt.x + Math.cos(S.yaw) * cp * S.dist, z = tgt.z + Math.sin(S.yaw) * cp * S.dist;
    let y = tgt.y + Math.sin(S.pitch) * S.dist;
    y = Math.max(y, board.ground(x, z) + 0.5);
    camera.position.set(x, y, z);
    camera.lookAt(tgt);
    controls.target.copy(tgt);
    return true;
  }

  return { spots, tick, enter: (id, o) => { const s = spots.find((q) => q.id === id); if (s) enter(s, o); return !!s; }, exit, get active() { return S.active; }, get near() { return S.near; }, setFilter, photo, linkFor, get state() { return S; } };
}
