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
import { buildRidge } from './ridge.js';
import { buildDesk, DESK, PRINTER, PAPER } from './desk.js';
import { makePrinter, createIntro } from './printer.js';
import { buildToyTrack } from './toytrack.js';
import { buildRoom } from './room.js';
import { createDrive, boardWorld } from './drive.js';
import { P } from './palette.js';
import { bakeStatic } from './bake.js';
import { createFx } from './fx.js';
import { createRace } from './race.js';
import { createDriftScore, createGymkhana } from './drift.js';
import { buildYard, yardWorld, PHOTO, BUCKET, GAP, SPIN180, PATIO, plankW, plankE, ramp } from './yard.js';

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
camera.position.set(CENTER_X + 48, 84, CENTER_Z + 110); // far enough back to see the whole board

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
const raceway = buildRaceway();
const tiles = [buildMeadow(), buildCove(), buildMountain(), raceway, buildRidge(), desk];
tiles.forEach((t) => scene.add(t.group));
// the backyard behind the board: the end of the test drive (not a tile, so the board stays one rectangle)
const yard = buildYard();
scene.add(yard.group);
const lampLights = tiles.flatMap((t) => t.lights);
// Every street lamp has its own light, but a light costs every pixel on screen something, even
// far away. So the lamps' lights are taken out and a pool of LAMP_POOL lights is moved each moment
// to the lamps nearest to where the camera is looking. The far lamps still glow; they just don't
// light the ground round them.
const LAMP_POOL = 10;
scene.updateMatrixWorld(true);
const lampSpots = lampLights.map((l) => {
  const spot = { light: l, pos: new THREE.Vector3().setFromMatrixPosition(l.matrixWorld), d: 0 };
  l.parent.remove(l);
  return spot;
});
const lampPool = Array.from({ length: Math.min(LAMP_POOL, lampSpots.length) }, () => {
  const l = new THREE.PointLight(0xffffff, 0, 7, 1.6);
  l.visible = false;
  scene.add(l);
  return l;
});
let lampAt = null;
function placeLamps(target) {
  if (lampAt && lampAt.distanceToSquared(target) < 1) return;
  lampAt = (lampAt || new THREE.Vector3()).copy(target);
  lampSpots.forEach((s) => (s.d = s.pos.distanceToSquared(target)));
  const near = [...lampSpots].sort((a, b) => a.d - b.d);
  lampPool.forEach((l, i) => {
    const src = near[i].light;
    l.position.copy(near[i].pos);
    l.color.copy(src.color);
    l.distance = src.distance;
    l.decay = src.decay;
    l.intensity = src.intensity;
    l.visible = src.intensity > 0.01 && !roomLit; // off in the day and in the bedroom, so the shaders skip them
  });
}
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
const board = boardWorld(tiles.flatMap((t) => t.taken), yardWorld);
board.movers.push(yard.topMover); // the spinning top in the drift park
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
const carBeam = new THREE.SpotLight(P.headlight, 0, 13, 0.55, 0.6, 1.2); // (long enough to sweep across the trees on the mountain road)
carBeam.position.set(1.1, 0.5, 0);
carBeam.target.position.set(5, -0.4, 0);
car.add(carBeam, carBeam.target);

// --- Post-processing: gentle bloom so lamps and windows glow at dusk ---------
const target = new THREE.WebGLRenderTarget(app.clientWidth, app.clientHeight, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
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
  // the backyard always has a big warm sunset (a little later in the evening at dusk)
  sunset: {
    top: C('#6b7fd6'), bottom: C('#ffb370'), fog: C('#ffc89c'),
    hemiSky: C('#ffd6b0'), hemiGround: C('#9a8a62'), hemi: 1.15,
    sunColor: C('#ffa968'), sun: 2.3, sunPos: new THREE.Vector3(-62, 30, -44),
    lamp: 1.6, lampLight: 3, window: 0.9, car: 1.2, beam: 5, bloom: 0.42, exposure: 1.04,
  },
  sunsetLate: {
    top: C('#3b3f8e'), bottom: C('#ff8f62'), fog: C('#d98a86'),
    hemiSky: C('#b08ad0'), hemiGround: C('#4a4058'), hemi: 0.75,
    sunColor: C('#ff7f52'), sun: 1.3, sunPos: new THREE.Vector3(-62, 18, -44),
    lamp: 3.2, lampLight: 8, window: 1.8, car: 2.5, beam: 12, bloom: 0.7, exposure: 1.05,
  },
};
const tmp = { top: C(0), bottom: C(0), fog: C(0), hemiSky: C(0), hemiGround: C(0), sunColor: C(0) };
const lerp = (a, b, t) => a + (b - a) * t;
const COLS = ['top', 'bottom', 'fog', 'hemiSky', 'hemiGround', 'sunColor'];
const NUMS = ['hemi', 'sun', 'lamp', 'lampLight', 'window', 'car', 'beam', 'bloom', 'exposure'];
const mixP = (out, a, b, t) => {
  for (const k of COLS) (out[k] || (out[k] = C(0))).lerpColors(a[k], b[k], t);
  for (const k of NUMS) out[k] = lerp(a[k], b[k], t);
  (out.sunPos || (out.sunPos = new THREE.Vector3())).lerpVectors(a.sunPos, b.sunPos, t);
  return out;
};
const pBoard = {}, pYard = {}, pNow = {};
const boardAnchor = new THREE.Vector3(CENTER_X - 40, 0, CENTER_Z), yardAnchor = new THREE.Vector3(28, 0, -84);
const sunDisc = yard.sun, sunHalo = yard.halo;
let yardMix = 0; // 0 over the board, 1 in the backyard (from where the camera looks)
const underBlue = new THREE.Color('#7f98ff'), underNavy = new THREE.Color('#1d2450');
let lastDim = 0;
function applyTime(t) {
  // the board's day or dusk, blended into the backyard's sunset as the camera goes behind the board
  mixP(pBoard, presets.day, presets.dusk, t);
  mixP(pYard, presets.sunset, presets.sunsetLate, t);
  const p = yardMix > 0 ? mixP(pNow, pBoard, pYard, yardMix) : pBoard;
  const lt = lerp(t, Math.max(t, 0.45), yardMix); // how lit the lamps are, 0..1
  paintSky(p.top, p.bottom);
  scene.fog.color.copy(p.fog);
  hemi.color.copy(p.hemiSky);
  hemi.groundColor.copy(p.hemiGround);
  hemi.intensity = p.hemi;
  sun.color.copy(p.sunColor);
  sun.intensity = p.sun;
  sun.target.position.lerpVectors(boardAnchor, yardAnchor, yardMix);
  sun.position.copy(p.sunPos).add(sun.target.position);
  glow.lamp.emissiveIntensity = p.lamp;
  glow.window.emissiveIntensity = p.window;
  glow.head.emissiveIntensity = p.car;
  glow.tail.emissiveIntensity = p.car * 0.8;
  glow.lighthouse.emissiveIntensity = p.lamp * 1.2;
  glow.lantern.emissiveIntensity = p.lamp * 0.9;
  glow.vending.emissiveIntensity = lerp(0.8, 2.0, lt);
  glow.beam.opacity = lerp(0, 0.22, t);
  glow.beam.visible = t > 0.02;
  carBeam.intensity = p.beam;
  carBeam.visible = carBeam.intensity > 0.01;
  sunDisc.material.opacity = yardMix;
  sunHalo.material.opacity = yardMix * 0.35;
  sunDisc.visible = yardMix > 0.01;
  sunDisc.material.color.set(t > 0.5 ? '#ffb070' : '#ffd98a');
  lampLights.forEach((l) => (l.intensity = p.lampLight));
  if (lampAt) { lampAt = null; placeLamps(controls.target); }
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
  bloom.strength = p.bloom;
  bloom.enabled = t > 0.01 || yardMix > 0.3; // the day's bloom is too faint to see, so it only runs from dusk (and at the sunset)
  renderer.toneMappingExposure = p.exposure;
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
// while driving: switch between the follow camera, a chase camera and one from the side (V)
const camBtn = document.getElementById('cam-toggle');
const camNames = { follow: 'Follow', chase: 'Chase', side: 'Side' };
const camLabel = () => { camBtn.querySelector('.mode').textContent = camNames[drive.cam]; };
const nextCam = () => { if (drive.on && !intro.playing) { drive.cycleCam(); camLabel(); } };
camBtn.addEventListener('click', () => { nextCam(); camBtn.blur(); });
window.addEventListener('keydown', (e) => { if ((e.key === 'v' || e.key === 'V') && !e.repeat) nextCam(); });
const driveBtn = document.getElementById('drive-toggle');
const driveLabel = () => {
  driveBtn.setAttribute('aria-pressed', String(drive.on));
  driveBtn.querySelector('.label').innerHTML = drive.on ? 'Stop<span class="word"> driving</span>' : 'Drive';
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
  else if (e.key === 'Escape' && photo.on) leavePhoto();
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

// --- The backyard: a welcome, the sunset, and the photo spot at the end of the test drive ---------
// Park on the photo spot and the camera swings round low in front of the car with the sunset
// behind it, and the "Buy this car" button comes up.
const photoEl = document.getElementById('photo');
const photo = { on: false, armed: true, t: 0, k: 0, from: null, fromT: null, yaw0: 0, yaw1: 0, x0: 0, z0: 0, welcomed: false };
const PHOTO_CAM = new THREE.Vector3(0.73, 0, 0.68).normalize(); // the camera stands south-east of the car, looking back at the sunset
const camAt = new THREE.Vector3(), lookAt = new THREE.Vector3();
function photoPose() {
  camAt.set(PHOTO.x + PHOTO_CAM.x * 6.6, 0, PHOTO.z + PHOTO_CAM.z * 6.6);
  // low, about level with the car's roof, so the car sits mid-frame with the sunset above it
  const g = board.ground(PHOTO.x, PHOTO.z);
  camAt.y = Math.max(board.ground(camAt.x, camAt.z) + 0.45, g + 0.75);
  lookAt.set(PHOTO.x - PHOTO_CAM.x * 1.5, g + 0.62, PHOTO.z - PHOTO_CAM.z * 1.5);
}
function enterPhoto() {
  photo.on = true;
  photo.armed = false;
  photo.k = 0;
  drive.hold = true;
  controls.enabled = false;
  photo.from = camera.position.clone();
  photo.fromT = controls.target.clone();
  photo.x0 = car.position.x; photo.z0 = car.position.z;
  // the car turns to show its best side: three-quarters on to the camera
  const toCam = Math.atan2(-PHOTO_CAM.z, PHOTO_CAM.x);
  photo.yaw0 = car.rotation.y;
  let y1 = toCam + 0.75, d = y1 - photo.yaw0;
  photo.yaw1 = photo.yaw0 + Math.atan2(Math.sin(d), Math.cos(d));
  photoPose();
  document.body.classList.add('photo');
  photoEl.hidden = false;
  requestAnimationFrame(() => photoEl.classList.add('show'));
  fx.confettiBurst(PHOTO.x, board.ground(PHOTO.x, PHOTO.z) + 0.8, PHOTO.z, 120);
  photoEl.querySelector('.buy').focus({ preventScroll: true });
}
function leavePhoto() {
  if (!photo.on) return;
  photo.on = false;
  drive.hold = false;
  photoEl.classList.remove('show');
  photoEl.hidden = true;
  document.body.classList.remove('photo');
  controls.enabled = !drive.on || drive.cam === 'follow';
  // back behind the car
  const back = new THREE.Vector3(-Math.cos(car.rotation.y), 0, Math.sin(car.rotation.y)).multiplyScalar(12);
  controls.target.copy(car.position);
  camera.position.copy(car.position).add(back).setY(car.position.y + 8);
}
function photoStep(dt) {
  if (!photo.welcomed && drive.on && car.position.z < PATIO.z1 && car.position.z > PATIO.z0 - 2) {
    photo.welcomed = true;
    showToast('Welcome to the backyard! Park at the 📸 photo spot, or play in the drift park.', 4200);
  }
  if (photo.on) {
    if (!drive.on) { leavePhoto(); return; }
    photo.k = Math.min(1, photo.k + dt / 1.3);
    const e = photo.k * photo.k * (3 - 2 * photo.k);
    const ce = Math.min(1, photo.k * 1.6), cc = ce * ce * (3 - 2 * ce);
    drive.teleport(lerp(photo.x0, PHOTO.x, cc), lerp(photo.z0, PHOTO.z, cc), lerp(photo.yaw0, photo.yaw1, cc));
    camera.position.lerpVectors(photo.from, camAt, e);
    controls.target.lerpVectors(photo.fromT, lookAt, e);
    camera.lookAt(controls.target);
    return;
  }
  const at = drive.on && !drive.onTrack && yardWorld.atPhoto(car.position.x, car.position.z);
  if (!at && Math.hypot(car.position.x - PHOTO.x, car.position.z - PHOTO.z) > PHOTO.r + 1.5) photo.armed = true;
  if (at && photo.armed && Math.abs(drive.speed) < 1.2) { if ((photo.t += dt) > 0.5) enterPhoto(); }
  else photo.t = 0;
}
photoEl.querySelector('.buy').addEventListener('click', (e) => {
  console.log('[Tiny Cars] "Buy this car" clicked. The shop is not built yet.', { car: 'orange' });
  showToast('The shop is coming soon!');
  e.currentTarget.blur();
});
photoEl.querySelector('.again').addEventListener('click', (e) => { leavePhoto(); e.currentTarget.blur(); });

// jump the camera between the diorama and the desk
const deskBtn = document.getElementById('desk-toggle');
let atDesk = false;
const views = {
  board: { target: new THREE.Vector3(CENTER_X, 0.2, CENTER_Z), offset: new THREE.Vector3(48, 84, 110) },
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

// --- Static batching: merge everything that never moves (see bake.js) -------------
// The probe runs each animation through a spread of states: tile animations at a few times,
// the toy track with its booster on, day and dusk, a honk, and the car visiting the cat, the
// bed's curtains and the passage, so anything that moves or changes is left out of the merge.
const baked = bakeStatic(scene, {
  roots: [scene],
  skip: [car, clouds, printer.group],
  probe(check) {
    const home = car.position.clone(), yaw = car.rotation.y;
    const spots = [[-10.2, 29.8], [-15.4, 24.7], [28.6, 22.8], [33.6, 15.4], [36, 15.4], [40, 14], [44, 16], [48, 17.4], [42, 10], [37, 18]];
    [0.3, 1.7, 4.1, 9.6, 13.3].forEach((t, i) => {
      ticks.forEach((f) => f(t));
      toyTrack.tick(0.15, true);
      applyTime(i % 2 ? 1 : 0.5);
      check();
    });
    room.honk(car.position);
    spots.forEach(([x, z], i) => {
      car.position.set(DESK.x + x, DESK.top - 14 + 0.1, DESK.z + z);
      for (let k = 0; k < 4; k++) room.tick(0.2, 20 + i + k * 0.3, { car, driving: true });
      if (i === 0) room.honk(car.position);
      check();
    });
    car.position.copy(home);
    car.rotation.y = yaw;
    for (let k = 0; k < 40; k++) room.tick(0.1, 30 + k * 0.1, { car, driving: false });
    check();
    applyTime(0);
    ticks.forEach((f) => f(0));
  },
});
console.info('[Tiny Cars] static batching', baked);

// --- Effects and the race (added after the merge, since they move) ------------------
const fx = createFx(scene);
const race = createRace({ ...raceway, car, drive, board, fx, showToast });
const driftScore = createDriftScore({ drive, car });
const gymkhana = createGymkhana({ drive, car, yard: { BUCKET, GAP, SPIN180, inBox: yardWorld.inBox }, events: yard.events });
const rearWheels = car.wheels.filter((w) => w.position.x < 0);
const wheelPos = new THREE.Vector3();
let landings = 0;
function tyreFx(dt) {
  if (!drive.on || drive.onTrack) return;
  const g = drive.world.ground;
  const spots = rearWheels.map((w) => { w.getWorldPosition(wheelPos); return [wheelPos.x, g(wheelPos.x, wheelPos.z) + 0.06, wheelPos.z]; });
  const sand = !!drive.world.sand?.(car.position.x, car.position.z) && !drive.air;
  fx.tyres(dt, spots, drive.skid, Math.abs(drive.speed) > (sand ? 0.3 : 1), sand, Math.abs(drive.speed), drive.slip);
  if (drive.landings !== landings) { landings = drive.landings; fx.burst(car.position.x, car.position.y, car.position.z, 10, !!drive.world.sand?.(car.position.x, car.position.z)); }
}

// The bedroom's own lights (the glow under the blanket, the flashlight and the lamps under the bed)
// only light the bedroom, so they're switched off while the camera is over the diorama, and the
// shaders skip them. Each mix of lights needs its own shader versions, so they're all compiled now
// rather than with a stutter the first time you look at the room or switch to dusk.
const roomLights = [];
room.group.traverse((o) => { if (o.isLight) roomLights.push(o); });
let roomLit = true;
function lightRoom(on) {
  if (on === roomLit) return;
  roomLit = on;
  roomLights.forEach((l) => (l.visible = on));
  lampAt = null; // the street lamps take over from the bedroom's lights on the board, and back
}
{
  for (const dusk of [false, true]) for (const lit of [true, false]) {
    lampPool.forEach((l) => (l.visible = dusk && !lit));
    carBeam.visible = dusk;
    roomLights.forEach((l) => (l.visible = lit));
    renderer.compile(scene, camera);
  }
  roomLights.forEach((l) => (l.visible = true));
  applyTime(0);
}

// --- Loop ---------------------------------------------------------------------
const clock = new THREE.Clock();
const water = scene.getObjectByName('water');
function render() {
  composer.render();
}
let now = 0, paused = false;
// one step of everything that moves (the frame loop calls it; tests can step it by hand)
function simulate(dt) {
  now += dt;
  const t = now;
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
  race.tick(dt, t);
  driftScore.tick(dt);
  tyreFx(dt);
  fx.tick(dt);
  room.tick(dt, t, { car, driving: drive.on && drive.world === room.world });
  yard.tick(dt, t, drive.on && !drive.onTrack ? car : null, drive.speed);
  gymkhana.tick(dt);
  photoStep(dt);
  // the sunset takes over as the camera looks behind the board
  const ym = THREE.MathUtils.smoothstep(-controls.target.z, 38, 56);
  if (Math.abs(ym - yardMix) > 0.002 || (ym !== yardMix && (ym === 0 || ym === 1))) { yardMix = ym; applyTime(timeNow); }
  if (Math.abs(room.dim - lastDim) > 0.0005) { lastDim = room.dim; applyTime(timeNow); }
  bayCheck();
  const tx = controls.target.x;
  if (roomLit ? tx > DESK.x + 58 : tx < DESK.x + 54) lightRoom(!roomLit); // the room ends where the board begins
  placeLamps(controls.target);
  flyStep(Math.max(dt, 1 / 60));
  if (controls.enabled) controls.update(); // (off while the chase or side camera is on)
}
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) simulate(dt);
  render();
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
}
window.addEventListener('resize', resize);
resize();

// handy for poking at the scene from the browser console
window.tinycars = { scene, camera, controls, car, drive, intro, board, desk, toyTrack, room, roads, renderer, composer, sun, fx, race, drift: driftScore, yard, yardWorld, yardRoads: { plankW, plankE, ramp }, gymkhana, photo, leavePhoto, frameOnce: render, step: simulate, pause: (p) => (paused = p) };
