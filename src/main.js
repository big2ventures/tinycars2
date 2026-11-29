import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildTerrain, road, roads, CENTER_X, CENTER_Z } from './terrain.js';
import { makeCar } from './car.js';
import { buildMeadow, buildClouds, glow } from './props.js';
import { buildCove } from './cove.js';
import { buildRaceway } from './raceway.js';
import { buildMountain } from './mountain.js';
import { buildDesk, DESK, PRINTER, PAPER } from './desk.js';
import { makePrinter, createIntro } from './printer.js';
import { buildToyTrack } from './toytrack.js';
import { buildRoom } from './room.js';
import { createDrive, boardWorld } from './drive.js';
import { P } from './palette.js';
import { createOutline } from './outline.js';

// --- Renderer, scene, camera ------------------------------------------------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(app.clientWidth, app.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true; // for printing the car layer by layer
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, app.clientWidth / app.clientHeight, 0.5, 300);
camera.position.set(CENTER_X + 40, 70, CENTER_Z + 92);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(CENTER_X, 0.2, CENTER_Z);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 14;
controls.maxDistance = 200;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = 1.32; // never dip under the board
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;
controls.addEventListener('start', () => (controls.autoRotate = false));

// --- Backdrop: a soft vertical gradient, redrawn when the time of day changes ---
const sky = document.createElement('canvas');
sky.width = 2; sky.height = 256;
const skyCtx = sky.getContext('2d');
const skyTex = new THREE.CanvasTexture(sky);
skyTex.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTex;
function paintSky(top, bottom) {
  const g = skyCtx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#' + top.getHexString());
  g.addColorStop(1, '#' + bottom.getHexString());
  skyCtx.fillStyle = g;
  skyCtx.fillRect(0, 0, 2, 256);
  skyTex.needsUpdate = true;
}
scene.fog = new THREE.Fog(0xffffff, 100, 280);

// --- Lights ---------------------------------------------------------------
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -112, right: 112, top: 80, bottom: -80, near: 1, far: 240 });
sun.target.position.set(CENTER_X - 40, 0, CENTER_Z); // shifted west so the desk and the bedroom get shadows too
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

// --- World ------------------------------------------------------------------
scene.add(buildTerrain());
// each tile adds its own props, lamp lights and little animations
const desk = buildDesk(); // its own area off to the west, not joined to any tile
const tiles = [buildMeadow(), buildCove(), buildMountain(), buildRaceway(), desk];
tiles.forEach((t) => scene.add(t.group));
const lampLights = tiles.flatMap((t) => t.lights);
const ticks = tiles.flatMap((t) => t.ticks);
const clouds = buildClouds();
scene.add(clouds);

const car = makeCar();
{
  const p = road[92];
  car.position.set(p.x, p.y + 0.04, p.z);
  car.rotation.y = Math.atan2(-p.tz, p.tx);
  car.position.x -= p.nx * 0.55; // keep to its lane
  car.position.z -= p.nz * 0.55;
  car.userData.baseY = car.position.y;
}
scene.add(car);
// the board can be driven too, once the toy track joins it to the desk
const board = boardWorld(tiles.flatMap((t) => t.taken));
// the orange toy track from the desk's front edge down to the floor
const toyTrack = buildToyTrack();
desk.group.add(toyTrack.group);
// the bedroom floor round the desk, where the track lands: open to explore, with hints to the bed
const room = buildRoom(toyTrack, { board, onHint: (text) => showToast(text, 3200) });
desk.group.add(room.group);
toyTrack.glance = room.glance; // the camera catches the glowing bed during the drop
const drive = createDrive({ car, camera, controls, world: board, track: toyTrack, trackFrom: desk.world, trackTo: room.world });

// the desk's 3D printer prints the car at the start of every test drive
const printer = makePrinter();
printer.group.position.set(PRINTER.x, PAPER.y, PRINTER.z);
printer.group.rotation.y = PRINTER.yaw; // facing the room
desk.group.add(printer.group);
const intro = createIntro({
  printer, car, camera, controls,
  onDone: () => { drive.setOn(true, { world: desk.world, keepCamera: true }); bayArmed = false; driveLabel(); },
});
let bayArmed = false;
const carBeam = new THREE.SpotLight(P.headlight, 0, 9, 0.5, 0.6, 1.2);
carBeam.position.set(1.1, 0.5, 0);
carBeam.target.position.set(5, -0.4, 0);
car.add(carBeam, carBeam.target);

// --- Post-processing: gentle bloom so lamps and windows glow at dusk ---------
const target = new THREE.WebGLRenderTarget(app.clientWidth, app.clientHeight, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const outline = createOutline(renderer, scene, camera);
composer.addPass(outline.pass);
const bloom = new UnrealBloomPass(new THREE.Vector2(app.clientWidth, app.clientHeight), 0.15, 0.55, 0.86);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// --- Time of day --------------------------------------------------------------
const C = (h) => new THREE.Color(h);
const presets = {
  day: {
    top: C('#86cdf0'), bottom: C('#ffe3c2'), fog: C('#ffe6cc'),
    hemiSky: C('#fff1dc'), hemiGround: C('#8db56c'), hemi: 1.45,
    sunColor: C('#ffd9a8'), sun: 2.7, sunPos: new THREE.Vector3(26, 36, 17),
    lamp: 0, lampLight: 0, window: 0, car: 0, beam: 0, bloom: 0.12, exposure: 1.0,
  },
  dusk: {
    top: C('#2b2f6e'), bottom: C('#f39070'), fog: C('#b9728c'),
    hemiSky: C('#8479d0'), hemiGround: C('#3a3550'), hemi: 0.6,
    sunColor: C('#ff8a5c'), sun: 0.85, sunPos: new THREE.Vector3(-36, 12, 14),
    lamp: 3.2, lampLight: 9, window: 1.8, car: 2.5, beam: 14, bloom: 0.75, exposure: 1.05,
  },
};
const tmp = { top: C(0), bottom: C(0), fog: C(0), hemiSky: C(0), hemiGround: C(0), sunColor: C(0) };
const lerp = (a, b, t) => a + (b - a) * t;
const underBlue = new THREE.Color('#7f98ff'), underNavy = new THREE.Color('#1d2450');
let lastDim = 0;
function applyTime(t) {
  const a = presets.day, b = presets.dusk;
  for (const k of Object.keys(tmp)) tmp[k].lerpColors(a[k], b[k], t);
  paintSky(tmp.top, tmp.bottom);
  scene.fog.color.copy(tmp.fog);
  hemi.color.copy(tmp.hemiSky);
  hemi.groundColor.copy(tmp.hemiGround);
  hemi.intensity = lerp(a.hemi, b.hemi, t);
  sun.color.copy(tmp.sunColor);
  sun.intensity = lerp(a.sun, b.sun, t);
  sun.position.lerpVectors(a.sunPos, b.sunPos, t);
  sun.position.x += CENTER_X - 40;
  sun.position.z += CENTER_Z;
  glow.lamp.emissiveIntensity = lerp(a.lamp, b.lamp, t);
  glow.window.emissiveIntensity = lerp(a.window, b.window, t);
  glow.head.emissiveIntensity = lerp(a.car, b.car, t);
  glow.tail.emissiveIntensity = lerp(a.car, b.car, t) * 0.8;
  glow.lighthouse.emissiveIntensity = lerp(a.lamp, b.lamp, t) * 1.2;
  glow.beam.opacity = lerp(0, 0.22, t);
  glow.beam.visible = t > 0.02;
  carBeam.intensity = lerp(a.beam, b.beam, t);
  lampLights.forEach((l) => (l.intensity = lerp(a.lampLight, b.lampLight, t)));
  desk.setTime(t);
  room.setTime(t);
  // under the bed it's dim and blue: the room light drops away round the flashlight
  const d = room.dim;
  if (d > 0) {
    hemi.intensity *= 1 - 0.62 * d;
    sun.intensity *= 1 - 0.75 * d;
    hemi.color.lerp(underBlue, 0.5 * d);
    hemi.groundColor.lerp(underNavy, 0.6 * d);
  }
  bloom.strength = lerp(a.bloom, b.bloom, t);
  renderer.toneMappingExposure = lerp(a.exposure, b.exposure, t);
}
let timeNow = 0, timeGoal = 0;
applyTime(0);

// --- UI -----------------------------------------------------------------------
const toast = document.getElementById('toast');
let toastTimer = 0;
function showToast(text, ms = 2200) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
}
const toggle = document.getElementById('time-toggle');
function setGoal(dusk) {
  timeGoal = dusk ? 1 : 0;
  toggle.setAttribute('aria-pressed', String(dusk));
  toggle.querySelector('.label').textContent = dusk ? 'Dusk' : 'Day';
  document.body.classList.toggle('dusk', dusk);
}
toggle.addEventListener('click', () => setGoal(timeGoal < 0.5));
window.addEventListener('keydown', (e) => {
  if (e.key === 'n' || e.key === 'N') setGoal(timeGoal < 0.5);
});
const inkToggle = document.getElementById('ink-toggle');
function setInk(on) {
  outline.pass.enabled = on;
  inkToggle.setAttribute('aria-pressed', String(on));
  inkToggle.querySelector('.label').textContent = on ? 'Outlines on' : 'Outlines off';
}
inkToggle.addEventListener('click', () => setInk(!outline.pass.enabled));
window.addEventListener('keydown', (e) => {
  if (e.key === 'o' || e.key === 'O') setInk(!outline.pass.enabled);
});
const driveBtn = document.getElementById('drive-toggle');
const driveLabel = () => {
  driveBtn.setAttribute('aria-pressed', String(drive.on));
  driveBtn.querySelector('.label').textContent = drive.on ? 'Stop driving' : 'Drive';
  if (!drive.on) car.userData.baseY = car.position.y;
};
function toggleDrive() {
  if (intro.playing) { intro.skip(); return; }
  if (drive.on) drive.setOn(false);
  else {
    fly = null;
    atDesk = true;
    deskBtn.querySelector('.label').textContent = 'Board';
    intro.play();
  }
  driveLabel();
}
driveBtn.addEventListener('click', () => { toggleDrive(); driveBtn.blur(); });
window.addEventListener('keydown', (e) => {
  if (intro.playing && [' ', 'Escape', 'Enter'].includes(e.key)) { intro.skip(); e.preventDefault(); return; }
  if (e.key === 'c' || e.key === 'C' || (e.key === 'Enter' && !drive.on)) { toggleDrive(); e.preventDefault(); }
  else if (e.key === 'Escape' && drive.on) { drive.setOn(false); driveLabel(); }
});
document.getElementById('skip-intro').addEventListener('click', () => intro.skip());

// "Print it for real" shows when you park back in the bay in front of the printer
const printBtn = document.getElementById('print-real');
printBtn.addEventListener('click', () => {
  console.log('[Tiny Cars] "Print it for real" clicked. The shop is not built yet.', { car: 'orange' });
  showToast('The shop is coming soon!');
  printBtn.blur();
});

// honk (H): mostly for waking the cat a little
const honkBtn = document.getElementById('honk');
const honk = () => { if (drive.on) room.honk(car.position); };
honkBtn.addEventListener('pointerdown', (e) => { honk(); e.preventDefault(); });
window.addEventListener('keydown', (e) => { if ((e.key === 'h' || e.key === 'H') && !e.repeat) honk(); });
function bayCheck() {
  const inBay = drive.on && drive.world === desk.world && desk.world.inBay(car.position.x, car.position.z);
  if (drive.on && !inBay) bayArmed = true; // only after you've driven off once
  printBtn.hidden = !(inBay && bayArmed && Math.abs(drive.speed) < 2.5);
}

// jump the camera between the diorama and the desk
const deskBtn = document.getElementById('desk-toggle');
let atDesk = false;
const views = {
  board: { target: new THREE.Vector3(CENTER_X, 0.2, CENTER_Z), offset: new THREE.Vector3(40, 70, 92) },
  desk: { target: new THREE.Vector3(DESK.x, DESK.top, DESK.z + 2), offset: new THREE.Vector3(26, 30, 44) },
};
let fly = null;
deskBtn.addEventListener('click', () => {
  if (intro.playing) return;
  if (drive.on) { drive.setOn(false); driveLabel(); }
  atDesk = !atDesk;
  const v = views[atDesk ? 'desk' : 'board'];
  fly = { t: 0, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: v.target, toP: v.target.clone().add(v.offset) };
  controls.autoRotate = false;
  deskBtn.querySelector('.label').textContent = atDesk ? 'Board' : 'Desk';
  deskBtn.blur();
});
function flyStep(dt) {
  if (!fly) return;
  fly.t = Math.min(1, fly.t + dt / 1.4);
  const e = fly.t * fly.t * (3 - 2 * fly.t);
  controls.target.lerpVectors(fly.fromT, fly.toT, e);
  camera.position.lerpVectors(fly.fromP, fly.toP, e);
  if (fly.t >= 1) fly = null;
}
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduceMotion) controls.autoRotate = false;

// --- Loop ---------------------------------------------------------------------
const clock = new THREE.Clock();
const water = scene.getObjectByName('water');
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (Math.abs(timeGoal - timeNow) > 0.001) {
    timeNow += Math.sign(timeGoal - timeNow) * Math.min(Math.abs(timeGoal - timeNow), Math.max(dt, 1 / 60) / 1.6);
    applyTime(timeNow);
  }
  if (!reduceMotion) {
    clouds.children.forEach((c) => {
      c.position.x = c.userData.base.x + Math.sin(t * 0.06 + c.userData.phase) * 2.2;
      c.position.y = c.userData.base.y + Math.sin(t * 0.4 + c.userData.phase) * 0.12;
    });
    if (!drive.on) car.position.y = car.userData.baseY + Math.abs(Math.sin(t * 9)) * 0.012; // idling engine wobble
    if (water) water.material.opacity = 0.8 + Math.sin(t * 1.3) * 0.03;
    ticks.forEach((f) => f(t));
  }
  intro.update(Math.max(dt, 1 / 60));
  drive.update(dt);
  room.tick(dt, t, { car, driving: drive.on && drive.world === room.world });
  if (Math.abs(room.dim - lastDim) > 0.0005) { lastDim = room.dim; applyTime(timeNow); }
  bayCheck();
  flyStep(Math.max(dt, 1 / 60));
  controls.update();
  outline.renderNormals();
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function resize() {
  const w = app.clientWidth, h = app.clientHeight;
  camera.aspect = w / h;
  // pull back on narrow screens so the whole board fits
  camera.fov = w / h < 0.8 ? 58 : w / h < 1.3 ? 42 : 32;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  outline.setSize();
}
window.addEventListener('resize', resize);
resize();

// handy for poking at the scene from the browser console
window.tinycars = { scene, camera, controls, car, drive, intro, board, desk, toyTrack, room, roads };
