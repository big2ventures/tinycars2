import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { buildTerrain, heightAt, road, roads, skyRoads, deckAt, CENTER_X, CENTER_Z, PLAZA, crackX, WORLD } from './terrain.js';
import { createStage } from './garage/stage.js';
import { createGarageUI } from './garage/ui.js';
import { buildMeadow, buildClouds, glow } from './props.js';
import { buildCove } from './cove.js';
import { buildRaceway } from './raceway.js';
import { buildMountain } from './mountain.js';
import { buildRidge } from './ridge.js';
import { buildSnowPeaks, buildBackCountry } from './snow.js';
import { buildCave, createCaveView, caveCeiling } from './cave.js';
import { buildJungle } from './jungle.js';
import { buildLavaIsland } from './lava.js';
import { buildDesert } from './desert.js';
import { buildSky, clearSkyWay } from './sky.js';
import { buildWinter } from './winter.js';
import { buildFoothills, clearSpurs } from './foothills.js';
import { buildSignposts } from './signposts.js';
import { buildSeams } from './seams.js';
import { buildDesk, DESK, PRINTER, PAPER } from './desk.js';
import { makePrinter, createIntro } from './printer.js';
import { buildToyTrack } from './toytrack.js';
import { buildRoom, ROOM, HOLE } from './room.js';
import { buildWorldSky } from './worldSky.js';
import { createDrive, boardWorld } from './drive.js';
import { createFreeRoam } from './freeRoam.js';
import { P } from './palette.js';
import { createShadowCache } from './shadowCache.js';
import { buildHarbor } from './harbor.js';
import { setNeonTime } from './neon.js';
import { bakeStatic } from './bake.js';
import { createLampGlows } from './lampGlow.js';
import { setBreakHooks, tickBreakables, breakables } from './breakables.js';
import { createFx } from './fx.js';
import { createRace } from './race.js';
import { createDriftScore } from './drift.js';
import { createCarStyle, decodeStyle, encodeStyle, BASIC, SPECIAL, VARIANT_OF } from './carStyle.js';
import { buildGarages, clearGarages, createGarageVisits, GARAGES } from './garages.js';
import { createAdmire } from './admire.js';
import { createCapsules } from './capsules.js';
import { createSuspension } from './suspension.js';
import { createCarSound, nextVolume, onVolume, volume, setVolume, audio as sharedAudio, sfxOut } from './sound.js';

// --- Renderer, scene, camera ------------------------------------------------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // (sharper than that is too fine to see, and costs a lot)
renderer.setSize(app.clientWidth, app.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true; // for printing the car layer by layer
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// what's on screen: 'garage' (the start screen, where the car is built), 'opening' (Test drive: the
// garage folds open and hands the car to the world) or 'world'
let mode = 'world';
const BOARD_VIEW = new THREE.Vector3(73, 134, 170); // where the camera looks at the whole board from
const camera = new THREE.PerspectiveCamera(32, app.clientWidth / app.clientHeight, 0.5, 500);
const BOARD_AT = new THREE.Vector3(CENTER_X + 4, 0.2, CENTER_Z + 2); // a touch south-east of the middle, so the near corner fits
camera.position.set(BOARD_AT.x + BOARD_VIEW.x, BOARD_VIEW.y, BOARD_AT.z + BOARD_VIEW.z); // far enough back to see the whole board

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(BOARD_AT);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 14;
controls.maxDistance = 290;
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
scene.fog = new THREE.Fog(0xffffff, 170, 440);

// --- Lights ---------------------------------------------------------------
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 92, bottom: -92, near: 1, far: 260 });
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
const snowPeaks = buildSnowPeaks(), caveCtx = buildCave(), jungle = buildJungle(), lava = buildLavaIsland(), desertCanyon = buildDesert(), skyFair = buildSky();
const harbor = buildHarbor();
const winter = buildWinter();
const tiles = [buildMeadow(), buildCove(), buildMountain(), raceway, harbor, buildRidge(), snowPeaks, caveCtx, jungle, buildBackCountry(), lava, desertCanyon, skyFair, winter, desk];
clearSkyWay(tiles.filter((t) => t !== skyFair && t.group && t.taken)); // (the Sky Fair's road runs out over the harbor's corner and through the desert)
clearSpurs(tiles.filter((t) => t.group && t.taken)); // (the foothills east of Mountain Pass's mountain stand where trees were)
tiles.push(buildFoothills());
const signposts = buildSignposts(tiles.filter((t) => t.group && t.taken));
tiles.push(signposts);
const seamBits = buildSeams(tiles.filter((t) => t.group && t.taken));
tiles.push(seamBits); // (rocks and plants straddling the seams between areas)
// the five garages (garages.js): the little things where they stand are cleared away first
clearGarages(tiles.filter((t) => t.group && t.taken));
const garageSet = buildGarages();
tiles.push(garageSet);
tiles.forEach((t) => scene.add(t.group));
const lampLights = tiles.flatMap((t) => t.lights);
// Every street lamp has its own light, but a light costs every pixel on screen something, even
// far away. So the lamps' lights are taken out and a small pool of lights is moved to the lamps
// nearest to where the camera is looking; every other lamp lights the ground round it with a soft
// painted glow instead (lampGlow.js), which costs next to nothing. The pool always has the same
// number of lights switched on (2 in the day, for the tunnel's lamps, and LAMP_POOL at dusk and in
// the cave), so the shaders never have to be rebuilt as you drive about.
const LAMP_POOL = 6, DAY_POOL = 2;
scene.updateMatrixWorld(true);
const lampSpots = lampLights.map((l) => {
  const spot = { light: l, pos: new THREE.Vector3().setFromMatrixPosition(l.matrixWorld), d: 0, cave: caveCtx.lights.includes(l), day: !!l.userData.day };
  l.parent.remove(l);
  return spot;
});
const lampPool = Array.from({ length: LAMP_POOL }, () => {
  const l = new THREE.PointLight(0xffffff, 0, 7, 1.6);
  l.visible = false;
  scene.add(l);
  return l;
});
const lampGlow = createLampGlows(lampSpots.filter((s) => !s.cave && !s.day), heightAt);
scene.add(lampGlow.mesh);
let lampAt = null, caveSee = 0, litMode = false;
function placeLamps(target) {
  if (lampAt && lampAt.distanceToSquared(target) < 1) return;
  lampAt = (lampAt || new THREE.Vector3()).copy(target);
  const n = roomLit ? 0 : litMode ? LAMP_POOL : DAY_POOL; // (off in the bedroom: its own lights light it)
  const pick = litMode ? lampSpots : lampSpots.filter((s) => s.day);
  pick.forEach((s) => (s.d = s.pos.distanceToSquared(target)));
  const near = [...pick].sort((a, b) => a.d - b.d);
  const lit = new Set();
  lampPool.forEach((l, i) => {
    l.visible = i < n;
    const s = near[i];
    if (!l.visible || !s) { l.intensity = 0; return; }
    const src = s.light;
    l.position.copy(s.pos);
    l.color.copy(src.color);
    l.distance = src.distance;
    l.decay = src.decay;
    // (the cave's torches and lanterns light up in the day too, while you're in there)
    l.intensity = s.cave ? Math.max(src.intensity, caveSee * 2.4) : src.intensity;
    lit.add(s);
  });
  lampGlow.update(lit); // (the lamps with a real light don't paint a glow as well)
}
const ticks = tiles.flatMap((t) => t.ticks);
const FAR = { x: 1e4, z: 1e4 };
const clouds = buildClouds();
scene.add(clouds);
// the diorama's own sky: a gradient dome with far-off clouds, and a sea of cloud under the board
const worldSky = buildWorldSky();
scene.add(worldSky.far, worldSky.sea);

// The car: the group the driving moves. The body model inside it comes from the garage (the start
// screen, garage/stage.js), which builds whichever of the eight bodies you picked, with its parts.
const car = new THREE.Group();
car.userData.drives = true; // (its shadow is redrawn every frame: see shadowCache.js)
car.wheels = [];
const stage = createStage({ renderer, holder: car });
const style = createCarStyle(stage); // (its paint and parts: see carStyle.js)
{
  const p = road[92];
  car.position.set(p.x, p.y + 0.04, p.z);
  car.rotation.y = Math.atan2(-p.tz, p.tx);
  car.position.x -= p.nx * 0.55; // keep to its lane
  car.position.z -= p.nz * 0.55;
  car.userData.baseY = car.position.y;
}
scene.add(car); // (in the world while it's built and its shaders are made; then into the garage)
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
// inside the range's pirate cave the mountain turns see-through
caveCtx.life.onFind = (n, of) => showToast(n < of ? `🏴‍☠️ Treasure! ${n} of ${of} chests found` : `🏴‍☠️ Arr! All ${of} treasure chests found!`, 2600);
const caveView = createCaveView({ car, camera, drive, hide: [...snowPeaks.range, ...jungle.range, ...winter.range], mouths: caveCtx.mouths, solids: caveCtx.solids });
const ceiling = caveCeiling(renderer.getPixelRatio()); // (the rock ceiling over the cave, in place of the sky)
scene.add(ceiling.group);

// the desk's 3D printer prints the car at the start of every test drive
const printer = makePrinter();
printer.group.position.set(PRINTER.x, PAPER.y, PRINTER.z);
printer.group.rotation.y = PRINTER.yaw; // facing the room
desk.group.add(printer.group);
const intro = createIntro({
  printer, car, camera, controls,
  onDone: () => { drive.setOn(true, { world: desk.world, keepCamera: true }); driveLabel(); },
});
const suspension = createSuspension({ car, drive });
const carBeam = new THREE.SpotLight(P.headlight, 0, 13, 0.55, 0.6, 1.2); // (long enough to sweep across the trees on the mountain road)
carBeam.position.set(1.1, 0.5, 0);
carBeam.target.position.set(5, -0.4, 0);
car.add(carBeam, carBeam.target);

// --- Post-processing: gentle bloom so lamps and windows glow at dusk ---------
const target = new THREE.WebGLRenderTarget(app.clientWidth, app.clientHeight, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
// (while the garage opens, its picture, drawn from the same camera, fades out over the world's)
const garageRT = new THREE.WebGLRenderTarget(app.clientWidth, app.clientHeight, { samples: 4, type: THREE.HalfFloatType });
const garageMix = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, tGarage: { value: garageRT.texture }, uMix: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse, tGarage; uniform float uMix; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(texture2D(tDiffuse, vUv).rgb, texture2D(tGarage, vUv).rgb, uMix), 1.0); }',
});
garageMix.uniforms.tGarage.value = garageRT.texture; // (ShaderPass copies its uniforms, so the texture is set on the copy)
garageMix.enabled = false;
composer.addPass(garageMix);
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
const caveDark = new THREE.Color('#120e18'), caveWarm = new THREE.Color('#c08a5a');
let lastDim = 0;
const skyBelow = new THREE.Color(), belowDay = new THREE.Color('#bfdcf0'), belowDusk = new THREE.Color('#6d5a92');
const skyGlow = new THREE.Color(), glowDay = new THREE.Color('#fff0d0'), glowDusk = new THREE.Color('#ff9a5c'), skySun = new THREE.Vector3();
const skyCloud = new THREE.Color(), cloudDay = new THREE.Color('#ffffff'), cloudDusk = new THREE.Color('#ff9f86');
const roomBg = new THREE.Color('#f3dcc0'), roomDay = new THREE.Color('#f3dcc0'), roomDusk = new THREE.Color('#5d4b6b');
function applyTime(t) {
  const a = presets.day, b = presets.dusk;
  for (const k of Object.keys(tmp)) tmp[k].lerpColors(a[k], b[k], t);
  // in the pirate cave the lights go down (the mountain turns see-through, and it's dark in there):
  // the sky and the far-off board fade into the dark
  const cd = caveSee;
  if (cd > 0) { tmp.top.lerp(caveDark, cd); tmp.bottom.lerp(caveDark, cd); tmp.fog.lerp(caveDark, cd); }
  scene.fog.near = lerp(170, 26, cd);
  scene.fog.far = lerp(440, 66, cd);
  paintSky(tmp.top, tmp.bottom);
  worldSky.setColors({ top: tmp.top, horizon: tmp.bottom, below: skyBelow.lerpColors(belowDay, belowDusk, t).lerp(caveDark, cd), glow: skyGlow.lerpColors(glowDay, glowDusk, t), glowAmt: (0.25 + 0.75 * t) * (1 - cd), sunDir: skySun.lerpVectors(presets.day.sunPos, presets.dusk.sunPos, t), cloud: skyCloud.lerpColors(cloudDay, cloudDusk, t) });
  roomBg.lerpColors(roomDay, roomDusk, t);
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
  glow.lantern.emissiveIntensity = lerp(a.lamp, b.lamp, t) * 0.9;
  glow.vending.emissiveIntensity = lerp(0.8, 2.0, t);
  glow.chalet.emissiveIntensity = lerp(0.7, 2.2, t); // (the chalet's windows glow warm day and night)
  glow.beam.opacity = lerp(0, 0.22, t);
  glow.beam.visible = t > 0.02;
  carBeam.intensity = lerp(a.beam, b.beam, t);
  lampLights.forEach((l) => { if (!l.userData.day) l.intensity = lerp(a.lampLight, b.lampLight, t); });
  lampGlow.setTime(t);
  litMode = t > 0.002 || cd > 0.002; // (the lamps and the car's headlight beam come on together)
  if (lampAt) { lampAt = null; placeLamps(controls.target); }
  desk.setTime(t);
  room.setTime(t);
  jungle.setTime(t);
  setNeonTime(t);
  harbor.setTime(t);
  lava.setTime(t);
  desertCanyon.setTime(t);
  skyFair.setTime(t);
  winter.setTime(t);
  // under the bed it's dim and blue: the room light drops away round the flashlight
  const d = room.dim;
  if (d > 0) {
    hemi.intensity *= 1 - 0.62 * d;
    sun.intensity *= 1 - 0.75 * d;
    hemi.color.lerp(underBlue, 0.5 * d);
    hemi.groundColor.lerp(underNavy, 0.6 * d);
  }
  // ...and inside it, only the torches, the lanterns, the glowing crystals and the car's own
  // headlights light the way
  if (cd > 0) {
    hemi.intensity *= 1 - 0.45 * cd;
    sun.intensity *= 1 - 0.85 * cd;
    hemi.color.lerp(caveWarm, 0.55 * cd);
    hemi.groundColor.lerp(caveWarm, 0.35 * cd);
    carBeam.intensity = Math.max(carBeam.intensity, 16 * cd);
    glow.head.emissiveIntensity = Math.max(glow.head.emissiveIntensity, 2.5 * cd);
    glow.tail.emissiveIntensity = Math.max(glow.tail.emissiveIntensity, 2.0 * cd);
  }
  carBeam.visible = litMode && mode === 'world';
  bloom.strength = lerp(lerp(a.bloom, b.bloom, t), 0.7, cd);
  bloom.enabled = t > 0.01 || cd > 0.01; // the day's bloom is too faint to see, so it only runs from dusk (and in the cave)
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
  if (mode !== 'world') return; // (the garage has keys of its own)
  if (e.key === 'n' || e.key === 'N') setGoal(timeGoal < 0.5);
});
// while driving: switch between the chase camera (the one you start with) and the follow camera (V)
const camBtn = document.getElementById('cam-toggle');
const camNames = { follow: 'Follow', chase: 'Chase', free: 'Free' };
const camLabel = () => { camBtn.querySelector('.mode').textContent = camNames[drive.cam]; };
let shownCam = drive.cam;
const nextCam = () => { if (drive.on && !intro.playing) { drive.cycleCam(); camLabel(); } };
camBtn.addEventListener('click', () => { nextCam(); camBtn.blur(); });
window.addEventListener('keydown', (e) => { if (mode === 'world' && (e.key === 'v' || e.key === 'V') && !e.repeat) nextCam(); });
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
  if (mode !== 'world') return; // (the garage has keys of its own)
  if (intro.playing && [' ', 'Escape', 'Enter'].includes(e.key)) { intro.skip(); e.preventDefault(); return; }
  if (e.key === 'c' || e.key === 'C' || (e.key === 'Enter' && !drive.on)) { toggleDrive(); e.preventDefault(); }
  else if (e.key === 'Escape' && drive.cam === 'free') { drive.setCam('chase'); camLabel(); }
  else if (e.key === 'Escape' && drive.on) { drive.setOn(false); driveLabel(); }
});
document.getElementById('skip-intro').addEventListener('click', () => intro.skip());

// "Print it for real" (the Buy button) shows when you park on the photo spot at the top of Lava Island
const printBtn = document.getElementById('print-real');
// (the car as it is now goes with it: its paint and parts, and a link that shows it)
function buyCar() {
  const s = style.style;
  console.log('[Tiny Cars] Buy clicked. The shop is not built yet.', { car: style.describe(s), code: encodeStyle(s) });
  const d = style.describe(s);
  showToast(`🛒 ${d.paint} car${s.spoiler !== 'none' ? ' · ' + d.spoiler : ''}${s.rims !== 'cream' ? ' · ' + d.rims : ''}: the shop is coming soon!`, 3200);
}
printBtn.addEventListener('click', () => { buyCar(); printBtn.blur(); });

// honk (H): mostly for waking the cat a little
const honkBtn = document.getElementById('honk');
const honk = () => { if (drive.on) room.honk(car.position); };
honkBtn.addEventListener('pointerdown', (e) => { honk(); e.preventDefault(); });
window.addEventListener('keydown', (e) => { if (mode === 'world' && (e.key === 'h' || e.key === 'H') && !e.repeat) honk(); });
// the summit plaza on Lava Island: confetti and fireworks when you get there, a camera flash when
// you park on the photo spot, and then the Buy button
let onPlaza = false, onSpot = false, plazaCool = 0;
const flash = document.createElement('div');
flash.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .5s ease-out;z-index:5';
document.body.appendChild(flash);
function plazaCheck(dt) {
  plazaCool = Math.max(0, plazaCool - dt);
  const p = car.position, here = drive.on && drive.world === board;
  const dp = Math.hypot(p.x - PLAZA.x, p.z - PLAZA.z);
  const inPlaza = here && dp < PLAZA.r - 0.2 && p.y > PLAZA.y - 1;
  if (inPlaza && !onPlaza && plazaCool === 0) {
    plazaCool = 20;
    fx.confettiBurst(PLAZA.x, PLAZA.y + 2.4, PLAZA.z, 180);
    [[-1.6, -1.2], [1.8, -0.6], [0.2, 1.9], [-1.2, 1.4]].forEach(([a, b], k) => fx.firework(PLAZA.x + a, PLAZA.y + 1.2, PLAZA.z + b, 0.3 + k * 0.4));
    showToast('🌋 You made it to the top of Lava Island!', 3000);
  }
  onPlaza = inPlaza;
  const s = lava.plaza.spot;
  const parked = here && Math.hypot(p.x - s.x, p.z - s.z) < 1.0 && Math.abs(drive.speed) < 0.6;
  if (parked && !onSpot) {
    flash.style.transition = 'none';
    flash.style.opacity = '0.85';
    requestAnimationFrame(() => { flash.style.transition = 'opacity .6s ease-out'; flash.style.opacity = '0'; });
    showToast('📸 Say cheese! Love it? Print it for real.', 3200);
  }
  onSpot = parked || (onSpot && here && Math.hypot(p.x - s.x, p.z - s.z) < 1.3);
  printBtn.hidden = !(onSpot && Math.abs(drive.speed) < 2.5);
}

// jump the camera between the diorama and the desk
const deskBtn = document.getElementById('desk-toggle');
let atDesk = false;
const views = {
  board: { target: BOARD_AT.clone(), offset: BOARD_VIEW.clone() },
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
  skip: [car, clouds, printer.group, ...garageSet.doors],
  split: [desk.group], // (the bedroom and the desk get batches of their own: they're shown and hidden apart from the board)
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

// --- The bedroom and the diorama, apart ---------------------------------------------
// The bedroom is closed in by its walls, and the diorama is only reached through the mousehole
// behind the bed. Each is hidden while you're in the other: in the room (driving in it, the printer
// intro, or looking at the desk) the board and its sky are hidden; out on the board (or looking at
// it) the room is. Close to the mousehole, under the bed, both are there, so you can see the sunny
// board through the hole; once the car is through, the room is gone and the board floats in its sky.
const roomRoot = [desk.group, baked.batches[1]];
const worldRoot = new THREE.Group();
worldRoot.name = 'diorama';
for (const o of [...scene.children]) if (!roomRoot.includes(o) && o !== car && !o.isLight && o !== sun.target && !o.isCamera) worldRoot.add(o);
scene.add(worldRoot);
let showRoom = null, showWorld = null;
function showParts(room, world) {
  if (room === showRoom && world === showWorld) return;
  showRoom = room; showWorld = world;
  roomRoot.forEach((o) => (o.visible = room));
  worldRoot.visible = world;
  scene.background = world ? skyTex : roomBg;
}
function placeParts() {
  const focus = (drive.on || intro.playing) && !freeCam.on ? car.position : controls.target;
  const lx = focus.x - DESK.x, lz = focus.z - DESK.z;
  const inRoom = lx < ROOM.x1 && lx > ROOM.x0 - 40 && lz > ROOM.z0 - 40 && lz < ROOM.z1 + 40;
  const nearHole = inRoom && drive.on && lx > ROOM.x1 - 9 && Math.abs(lz - HOLE.z) < 6;
  showParts(inRoom, !inRoom || nearHole);
}

// --- Effects and the race (added after the merge, since they move) ------------------
const fx = createFx(scene);
const race = createRace({ ...raceway, car, drive, board, fx, showToast });
harbor.attach({ car, drive, race, fx, racers: raceway.racers, showToast });
skyFair.attach({ car, drive, fx, showToast });
const driftScore = createDriftScore({ drive, car });
// the free camera (V, after Follow): fly about the board, and click a road to drop the car there
const onBoard = (x, z) => x > WORLD.minX && x < WORLD.maxX && z > WORLD.minZ && z < WORLD.maxZ;
const freeCam = createFreeRoam({
  scene, camera, controls, dom: renderer.domElement, inside: onBoard,
  ground: (x, z, y) => { board.setRef(y); return board.ground(x, z); },
  snap: (x, z, y) => { board.setRef(y); const p = board.nearest(x, z); return p && onBoard(p.x, p.z) ? { x: p.x, y: p.y ?? board.ground(p.x, p.z), z: p.z, yaw: p.yaw } : null; },
  onDrop: (p) => {
    drive.dropAt(p, board);
    drive.setCam('chase');
    camLabel();
    showToast('📍 Dropped on the road: off you go!', 2200);
  },
});
// garages, admire spots and the hidden capsule boxes
const garageVisits = createGarageVisits({ car, camera, controls, drive, board, renderer, style, showToast, fx, app });
const admire = createAdmire({ scene, car, camera, controls, drive, board, composer, render: () => render(), renderer, style, encode: encodeStyle, showToast, buy: () => buyCar(), lava, app });
const capsules = createCapsules({ scene, car, drive, board, room, style, fx, showToast, garages: garageVisits });
// the car's sounds (engine, tyres, knocks; see sound.js), and the sound button: loud, soft, off (M)
const carSound = createCarSound({ car, drive });
const soundBtn = document.getElementById('sound-btn');
const soundLabel = (v) => { soundBtn.querySelector('.ico').textContent = v === 0 ? '🔇' : v < 1 ? '🔉' : '🔊'; soundBtn.setAttribute('aria-label', v === 0 ? 'Sound off' : v < 1 ? 'Sound soft' : 'Sound on'); };
soundLabel(volume());
onVolume(soundLabel);
soundBtn.addEventListener('click', () => { nextVolume(); soundBtn.blur(); });
window.addEventListener('keydown', (e) => { if (mode === 'world' && (e.key === 'm' || e.key === 'M') && !e.repeat && !e.target.closest?.('input, textarea')) nextVolume(); });
const wheelPos = new THREE.Vector3();
let landings = 0, bounces = 0, kicks = 0;
function tyreFx(dt) {
  if (!drive.on || drive.onTrack) return;
  const g = drive.world.ground;
  const spots = car.wheels.filter((w) => w.position.x < 0).map((w) => { w.getWorldPosition(wheelPos); return [wheelPos.x, g(wheelPos.x, wheelPos.z) + 0.06, wheelPos.z]; });
  // on the snow road the spray flies out the way the car is sliding (sideways from its nose)
  const sd = Math.sign(drive.slip), yaw = car.rotation.y;
  const dusty = !!drive.world.dusty?.(car.position.x, car.position.z) && !drive.air;
  const sandy = !drive.air && !!drive.world.sandy?.(car.position.x, car.position.z); // (the dunes: tracks in the sand)
  fx.tyres(dt, spots, drive.skid, Math.abs(drive.speed) > 1, drive.ice, [sd * Math.sin(yaw), sd * Math.cos(yaw)], dusty, drive.drifting ? Math.max(0.01, drive.driftT) : 0, sandy);
  if (drive.drifting && !drive.air && !drive.ice && Math.abs(drive.speed) > 4) fx.driftSparks(dt, spots, drive.driftT, drive.combo + 1);
  if (drive.kicks !== kicks) { kicks = drive.kicks; fx.kick(car.position.x, car.position.y, car.position.z, -Math.cos(yaw), Math.sin(yaw)); }
  // in the desert canyon a cloud of dust trails off behind the car
  if (dusty) fx.tyreDust(dt, spots, drive.speed, drive.skid, [-Math.cos(yaw) * Math.sign(drive.speed), Math.sin(yaw) * Math.sign(drive.speed)]);
  if (drive.landings !== landings) { landings = drive.landings; fx.burst(car.position.x, car.position.y, car.position.z); }
  if (drive.bounces !== bounces) { bounces = drive.bounces; fx.burst(car.position.x, car.position.y, car.position.z); skyFair.bounce(car.position.x, car.position.z); }
  // splashing across the jungle stream, and setting the rope bridge rocking
  if (Math.abs(drive.speed) > 0.6 && jungle.wetAt(car.position.x, car.position.z)) {
    const all = car.wheels.map((w) => { w.getWorldPosition(wheelPos); return [wheelPos.x, g(wheelPos.x, wheelPos.z), wheelPos.z]; });
    fx.splash(dt, all, drive.speed, Math.cos(yaw) * Math.sign(drive.speed), -Math.sin(yaw) * Math.sign(drive.speed));
  }
  jungle.onBridge(Math.abs(car.position.x - 7.4) < 2.2 && Math.abs(car.position.z + 51.4) < 2.2 && !!deckAt(car.position.x, car.position.z), drive.speed);
}

// The bedroom's own lights (the glow under the blanket, the flashlight and the lamps under the bed)
// only light the bedroom, so they're switched off while the camera is over the diorama, and the
// shaders skip them. Each mix of lights needs its own shader versions: they're all made ready while
// you're in the garage (see "Warming up"), rather than with a stutter the first time you see them.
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
  // (the garage's shaders now, since it's the first thing you see; the world's are warmed up while
  // you're in the garage: see "Warming up" further down)
  renderer.setRenderTarget(target);
  renderer.compile(stage.scene, camera);
  renderer.setRenderTarget(null);
}

// --- The garage: the start screen ----------------------------------------------------
// You build your car in the Tiny Cars Garage (garage/: the configurator's workshop and its menus). It
// stands on the desk, on the spot where the printer's car lands. Test drive: the car turns to face the
// room and revs, the camera pulls back, the workshop's walls fold down and it fades away, and there's
// the same car on the desk, ready to drive. The 🔧 Garage button takes you back.
const BAY_AT = new THREE.Vector3(DESK.x - 10.5, DESK.top + PAPER.y + 0.05, DESK.z - 3.8); // (where the printer's car lands)
stage.root.position.set(BAY_AT.x, BAY_AT.y - 0.27, BAY_AT.z);
stage.onMount(() => carSound.setVariant(VARIANT_OF[car.userData.body] || 'standard'));
carSound.setVariant(VARIANT_OF[car.userData.body] || 'standard');
const garageUI = createGarageUI({ stage, onTestDrive: (s) => testDrive(s), onMute: (m) => setVolume(m ? 0 : 1) });
const garageBtn = document.getElementById('garage-btn');
const fade = document.getElementById('garage-fade');
let opening = null;
const ease3 = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const FACE_ROOM = -Math.PI / 2; // (the table's turn that points the car along the desk road, into the room)
function endPose() { const target = BAY_AT.clone().add(new THREE.Vector3(0, 0.6, 0)); return { target, pos: target.clone().add(new THREE.Vector3(7, 10, 15)) }; }

// into the garage (at the start, and from the 🔧 button)
function enterGarage() {
  mode = 'garage';
  stage.unbake(); // (the garage moves the car's pieces about)
  suspension.settle();
  if (drive.on) drive.setOn(false);
  driveLabel();
  stage.setOpen(0);
  stage.seat();
  stage.settle();
  car.wheels.forEach((w) => w.rotation.set(0, 0, 0));
  stage.beam.visible = true;
  carBeam.visible = false;
  controls.enabled = false;
  controls.autoRotate = false;
  stage.active = true;
  document.body.classList.add('garage-mode');
  garageUI.show(style.style);
}
function garageStep(dt) {
  now += dt;
  stage.tick(dt);
  carSound.tick(dt, now, { on: false, quiet: true, world: drive.world, inside: 0 });
  renderer.toneMappingExposure = 1.05;
  stage.render();
}

// Test drive
function testDrive(s) {
  if (mode !== 'garage') return;
  warm.finish(); // (if you're quick: the rest of the warming up, now)
  singlePass(car); // (the car as built in the garage)
  style.took(s);
  mode = 'opening';
  garageUI.hide();
  stage.active = false;
  stage.setFinish(false);
  stage.faceYaw(FACE_ROOM);
  setTimeout(() => garageUI.rev(), 250);
  // the world's camera starts just where the garage's is, and lands where the drive begins
  stage.placeCamera();
  const at = stage.root.localToWorld(stage.cam.at.clone());
  const e = endPose();
  // (first it backs away from the car inside the garage, then sweeps up and round to behind it)
  const p0 = stage.camera.position.clone(), back = p0.clone().sub(at);
  const pm = at.clone().add(back.multiplyScalar(1.7)).add(new THREE.Vector3(0, 2.6, 0));
  opening = { t: 0, p0, pm, a0: at, p1: e.pos, a1: e.target, fov0: stage.camera.fov, shift: stage.shift, mix: 1 };
  camera.position.copy(p0);
  camera.lookAt(at);
  fly = null; atDesk = true;
  deskBtn.querySelector('.label').textContent = 'Board';
  controls.enabled = false;
  controls.target.copy(BAY_AT); // (so the bedroom and the desk are shown, and the board isn't)
  applyTime(timeNow);
  garageMix.enabled = true; // (the car's shaders for the world's lights are ready: see "Warming up")
  document.body.classList.add('opening');
}
const _p = new THREE.Vector3(), _a = new THREE.Vector3();
function openingStep(dt) {
  const o = opening;
  o.t += dt;
  // the car rides the turntable (it's in the garage's scene for its picture, and the world's for the world's)
  stage.seat();
  stage.tick(dt);
  stage.setOpen(clamp01((o.t - 0.9) / 1.6)); // (the walls go down from 0.9 s, the turntable sinks by 2.5 s)
  o.mix = 1 - ease3(clamp01((o.t - 1.2) / 1.4)); // (and the garage fades into the bedroom from 1.2 s to 2.6 s)
  garageMix.uniforms.uMix.value = o.mix;
  // the camera pulls back from the car, watches the walls go down, then settles behind the car
  const e1 = ease3(clamp01(o.t / 1.5)), e2 = ease3(clamp01((o.t - 1.2) / 2.1));
  _p.lerpVectors(o.p0, o.pm, e1).lerp(o.p1, e2);
  _a.lerpVectors(o.a0, o.a1, e2);
  camera.position.copy(_p);
  camera.lookAt(_a);
  const base = camera.userData.baseFov || 32;
  camera.fov = o.fov0 + (base - o.fov0) * e2;
  if (o.shift) camera.setViewOffset(app.clientWidth, app.clientHeight, o.shift.x * (1 - e2), o.shift.y * (1 - e2), app.clientWidth, app.clientHeight);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  if (o.t >= 3.4) finishOpening();
}
// (called from render: the garage's picture, then the car goes over to the world's scene just where it is)
function garageLayer() {
  if (opening && opening.mix > 0) {
    stage.seat(); // (the world's step may have taken it back)
    stage.beam.visible = true;
    stage.renderTo(garageRT, camera);
  }
  stage.beam.visible = false;
  scene.attach(car);
}
function finishOpening() {
  const o = opening;
  opening = null;
  mode = 'world';
  garageMix.enabled = false;
  scene.add(car);
  stage.beam.visible = false;
  car.position.copy(BAY_AT);
  car.rotation.set(0, FACE_ROOM, 0);
  car.userData.baseY = car.position.y;
  camera.clearViewOffset();
  camera.fov = camera.userData.baseFov || 32;
  camera.updateProjectionMatrix();
  controls.target.copy(o.a1);
  camera.position.copy(o.p1);
  controls.enabled = true;
  garageUI.gone();
  document.body.classList.remove('garage-mode', 'opening');
  applyTime(timeNow);
  drive.setOn(true, { world: desk.world, keepCamera: true });
  driveLabel();
}

// back to the garage: a quick dip to the garage's dusk, and you're in it again with the car you drove
function backToGarage() {
  if (mode !== 'world' || intro.playing || garageVisits.studio) return;
  fade.classList.add('on');
  setTimeout(() => {
    enterGarage();
    stage.flyTo('overview', 1.4);
    fade.classList.remove('on');
  }, 380);
}
garageBtn.addEventListener('click', () => { backToGarage(); garageBtn.blur(); });

// --- Loop ---------------------------------------------------------------------
const clock = new THREE.Clock();
const water = scene.getObjectByName('water');
// the sun's shadows: the still things are drawn once and kept, only the moving ones every frame
const shadowCache = createShadowCache(renderer, scene, camera, sun, [worldRoot, ...roomRoot]);
// knocking over the little trees and bushes: their shadows go with them, and leaves fly
setBreakHooks({ refresh: (m) => shadowCache.refresh(m), onSmash: (e, x, y, z, dx, dz, sp) => fx.knock(x, y, z, e.color, dx, dz, sp, e.kind === 'stack' ? 0 : 18) });
function render() {
  if (mode === 'opening') garageLayer();
  worldSky.follow(camera);
  shadowCache.update();
  composer.render();
  shadowCache.after();
}
const skyView = new THREE.Frustum(), skyMat = new THREE.Matrix4(), SKY_VIEW_BOX = new THREE.Box3(new THREE.Vector3(83, -14, -102), new THREE.Vector3(142, 18, 14));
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
    if (!drive.on && mode === 'world') car.position.y = car.userData.baseY + Math.abs(Math.sin(t * 9)) * 0.012; // idling engine wobble
    if (water) water.material.opacity = 0.8 + Math.sin(t * 1.3) * 0.03;
    // (the Sky Fair's floating things, whales and birds only move while it's in view)
    skyView.setFromProjectionMatrix(skyMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    skyFair.awake = skyFair.group.visible !== false && skyView.intersectsBox(SKY_VIEW_BOX);
    ticks.forEach((f) => f(t));
  }
  intro.update(Math.max(dt, 1 / 60));
  // (in a garage, or admiring the car at an admire spot, they move the car and the camera)
  const inGarage = garageVisits.tick(dt, t);
  // (out in the world the car is drawn as a few merged pieces; in a garage, as its real ones)
  if (garageVisits.studio) { if (stage.baked) stage.unbake(); } else if (mode === 'world' && !stage.baked) stage.bake();
  const admiring = !inGarage && admire.tick(dt, t);
  if (!inGarage && !admiring) drive.update(dt);
  suspension.tick(dt, !inGarage && !admiring); // (the body on its springs over the wheels: see suspension.js)
  capsules.tick(dt, t);
  carSound.tick(dt, t, { on: drive.on && !intro.playing, quiet: garageVisits.studio, world: drive.world, inside: Math.max(caveView.see, drive.on ? carSound.inTunnel(car.position.x, car.position.z) : 0) });
  style.tick(t);
  { const P = car.userData.parts; P.head.emissiveIntensity = 0.3 + glow.head.emissiveIntensity * 0.9; P.tail.emissiveIntensity = 0.4 + glow.tail.emissiveIntensity * 0.9; }
  tickBreakables(dt, drive.on && drive.world === board ? car.position : FAR);
  race.tick(dt, t);
  driftScore.tick(dt);
  caveView.tick(dt);
  ceiling.tick(caveView.see, camera, t);
  clouds.visible = caveView.see < 0.35; // (no clouds under the cave's ceiling)
  caveCtx.life.tick(dt, car.position, drive.on && drive.world === board, t);
  harbor.life.tick(dt, car.position, t);
  skyFair.life.tick(dt, car.position, t, timeNow);
  winter.tick(dt, drive.on && drive.world === board ? car.position : FAR, t);
  if (drive.cam !== shownCam) { shownCam = drive.cam; camLabel(); } // (the toy track switches it to Follow and back)
  if ((drive.on && drive.cam === 'free') !== freeCam.on) { if (freeCam.on) freeCam.exit(); else freeCam.enter(); }
  freeCam.update(Math.max(dt, 1 / 60));
  if (Math.abs(caveView.see - caveSee) > 0.001) { caveSee = caveView.see; lampAt = null; applyTime(timeNow); }
  tyreFx(dt);
  fx.tick(dt);
  room.tick(dt, t, { car, driving: drive.on && drive.world === room.world });
  if (Math.abs(room.dim - lastDim) > 0.0005) { lastDim = room.dim; applyTime(timeNow); }
  plazaCheck(dt);
  const tx = controls.target.x;
  if (roomLit ? tx > DESK.x + 58 : tx < DESK.x + 54) lightRoom(!roomLit); // the room ends where the board begins
  placeLamps(controls.target);
  placeParts();
  flyStep(Math.max(dt, 1 / 60));
  if (controls.enabled) controls.update(); // (off while the chase camera is on)
}
// Steady pacing: at most 60 frames a second (a 120 Hz laptop screen would otherwise draw every
// frame twice as often for no gain), and the step is eased so a frame that comes a little early or
// late doesn't make the car jump.
let lastFrame = -1, stepDt = 1 / 60;
function frame(ms) {
  requestAnimationFrame(frame);
  if (lastFrame >= 0 && ms - lastFrame < 1000 / 60 - 3) return;
  const raw = lastFrame < 0 ? 1 / 60 : Math.min((ms - lastFrame) / 1000, 0.05);
  lastFrame = ms;
  clock.getDelta();
  stepDt = Math.abs(raw - stepDt) > 0.012 ? raw : stepDt + (raw - stepDt) * 0.3;
  if (mode === 'garage') { if (!paused) garageStep(stepDt); return; }
  if (mode === 'opening' && !paused) openingStep(stepDt);
  if (!paused) simulate(stepDt);
  if (garageVisits.studio) garageVisits.render(); // (the fitting screen: the car on its turntable)
  else render();
}
requestAnimationFrame(frame);

function resize() {
  const w = app.clientWidth, h = app.clientHeight;
  camera.aspect = w / h;
  // pull back on narrow screens so the whole board fits
  camera.fov = camera.userData.baseFov = w / h < 0.8 ? 58 : w / h < 1.3 ? 42 : 32;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  stage.resize(w, h);
  garageRT.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
}
window.addEventListener('resize', resize);
resize();

// --- The paint menu: the basic colours, any time while driving ----------------------------------------
{
  const btn = document.getElementById('paint-btn'), menu = document.getElementById('paint-menu');
  const draw = () => {
    const cur = style.style.paint;
    menu.innerHTML = `<h3>Paint <span>Parts found ${style.count}/${style.total}</span></h3><div class="fit-swatches">${BASIC.map((p) => `<button type="button" class="sw${cur === p.id ? ' on' : ''}" data-id="${p.id}" style="background:${p.color}" title="${p.name}" aria-label="${p.name}"></button>`).join('')}</div>`
      + `<p>${SPECIAL.some((p) => style.has('paint:' + p.id)) ? '✨ Special paints and parts are fitted at a garage.' : '🔍 Special paints and parts hide in glowing capsule boxes. Fit them at a garage.'}</p>`;
    menu.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { style.keep({ ...style.saved, paint: b.dataset.id }); draw(); }));
  };
  btn.addEventListener('click', () => { menu.hidden = !menu.hidden; if (!menu.hidden) draw(); btn.blur(); });
  window.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) menu.hidden = true; });
  style.onChange(() => { if (!menu.hidden) draw(); });
}

// --- A shared link: this car, parked at that admire spot ------------------------------------------------
const linkSpot = admire.spots.find((s) => s.id === new URLSearchParams(location.hash.slice(1)).get('spot'));
{
  const h = new URLSearchParams(location.hash.slice(1));
  const spot = linkSpot;
  if (spot) { garageUI.gone(); stage.active = false; } // (straight out into the world: the garage stays shut)
  if (h.get('car')) style.apply(decodeStyle(h.get('car')));
  if (spot) {
    fly = null; atDesk = false;
    controls.autoRotate = false;
    car.position.set(spot.x, board.ground(spot.x, spot.z) + 0.04, spot.z);
    car.rotation.set(0, spot.yaw, 0);
    drive.setOn(true, { world: board });
    driveLabel();
    admire.enter(spot.id, { instant: true });
  }
}

// --- Start: in the garage (a link to an admire spot opens the world straight away) ----------------
if (linkSpot) scene.add(car);
else enterGarage();

// --- See-through things that show both sides ----------------------------------------------------
// three.js draws a see-through, two-sided thing twice (back faces, then front), and to do it marks
// its material as changed twice, so its shader is looked up afresh twice a frame for each of them
// (the water, the sun shafts, the glows...). Drawn once with both sides, they look the same.
function singlePass(root) {
  root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; });
}
singlePass(scene);
singlePass(stage.scene);

// --- Warming up -----------------------------------------------------------------------------------
// A shader is built the first time something is drawn with a mix of lights it hasn't been drawn
// with before, and a mesh is sent to the graphics card the first time it's on screen. Both take a
// moment, so done mid-drive they're a stutter (going under the bed, out onto the board, into the
// cave, at dusk). So while you're in the garage, every light setup the world really has is set up in
// turn (the bedroom; the bedroom with the board through the mousehole; the board; the cave; each by
// day and at dusk, with the car and its headlight in the world), and everything, hidden or not, is
// made ready for it, a step at a time so the garage keeps running smoothly. Nothing is shown.
const warm = (() => {
  const STATES = [
    { room: true, world: false, lit: true, t: 0, cave: 0 }, { room: true, world: true, lit: true, t: 0, cave: 0 },
    { room: false, world: true, lit: false, t: 0, cave: 0 }, { room: false, world: true, lit: false, t: 0, cave: 1 },
    { room: true, world: false, lit: true, t: 1, cave: 0 }, { room: true, world: true, lit: true, t: 1, cave: 0 },
    { room: false, world: true, lit: false, t: 1, cave: 0 }, { room: false, world: true, lit: false, t: 1, cave: 1 },
    // (under the bed, with the bedroom's own lights off)
    { room: true, world: true, lit: false, t: 0, cave: 0 }, { room: true, world: true, lit: false, t: 1, cave: 0 },
  ];
  const tiny = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const tiny2 = tiny.clone();
  let opened = false;
  const voidCam = new THREE.OrthographicCamera(-1e-3, 1e-3, 1e-3, -1e-3, 0.1, 0.2);
  voidCam.position.set(0, -5000, 0);
  voidCam.lookAt(0, -6000, 0);
  let next = 0;
  function one(st) {
    const was = { mode, room: showRoom, world: showWorld, lit: roomLit, cave: caveSee, parent: car.parent, bloom: bloom.enabled, rt: renderer.getRenderTarget(), sm: renderer.shadowMap.needsUpdate, ceil: ceiling.group.visible, beam: stage.beam.visible };
    // the world as it is then: the car (and its headlight) in it, the parts shown, the room's lights, the time and the cave
    mode = 'world';
    if (car.parent !== scene) scene.add(car);
    stage.beam.visible = false; // (the garage's light over the car: not in the world)
    showRoom = showWorld = null;
    showParts(st.room, st.world);
    lightRoom(st.lit);
    caveSee = st.cave;
    applyTime(st.t);
    lampAt = null;
    placeLamps(st.room ? new THREE.Vector3(DESK.x, 0, DESK.z) : new THREE.Vector3(CENTER_X, 0, CENTER_Z));
    ceiling.group.visible = st.cave > 0;
    // everything that's hidden for now (but not the lights: they're part of the setup)
    const shown = [], culled = [];
    const open = (o) => {
      if (o.isLight) return;
      if (!o.visible && o !== worldRoot && !roomRoot.includes(o)) { o.visible = true; shown.push(o); }
      if (o.visible) { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } o.children.forEach(open); }
    };
    scene.children.forEach(open);
    renderer.setRenderTarget(target);
    renderer.compile(scene, camera);
    if (!opened) {
      // (once: the garage as it is while it opens, with the car gone out of it into the world, and
      // the passes that fade it over the world)
      opened = true;
      stage.seat();
      stage.beam.visible = true;
      renderer.compile(stage.scene, camera);
      stage.beam.visible = false;
      scene.add(car);
      const cb = carBeam.visible;
      for (const on of [false, true]) { carBeam.visible = on; garageVisits.warm(); } // (and the fitting screen in the garages out in the world, by day and at dusk)
      carBeam.visible = cb;
      garageMix.render(renderer, tiny2, tiny);
      for (const ps of composer.passes) if (ps instanceof OutputPass) ps.render(renderer, tiny2, tiny);
    }
    // (and the things that fade see-through at times, like the bed's top while you're under it, as
    // they are then)
    const fades = new Set();
    scene.traverseVisible((o) => { for (const m of [].concat(o.material || [])) if (m.userData.fades && !m.transparent) fades.add(m); });
    if (fades.size) {
      fades.forEach((m) => (m.transparent = true));
      renderer.compile(scene, camera);
      fades.forEach((m) => { m.transparent = false; m.needsUpdate = true; });
    }
    // and draw it all into a tiny picture (some graphics cards only really finish a shader the first
    // time it's used, and every mesh and texture goes onto the card), with the sun's shadow drawn
    // too, by just a few things (one of each kind), for the shadow's own shaders
    const casters = [], kinds = new Set();
    scene.traverseVisible((o) => {
      if (!o.castShadow || !o.isMesh) return;
      casters.push(o);
      const m = [].concat(o.material)[0], k = [o.isInstancedMesh, m.side, m.shadowSide, m.alphaTest > 0, !!m.map, !!m.alphaMap, m.isShaderMaterial].join();
      if (kinds.has(k)) o.castShadow = false; else kinds.add(k);
    });
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(tiny);
    renderer.render(scene, camera);
    for (const o of casters) o.castShadow = true;
    shadowCache.invalidate(); // (its kept copy of the shadow is drawn again before it's next used)
    if (bloom.enabled) bloom.render(renderer, null, composer.renderTarget2, 0, false); // (its own shaders)
    culled.forEach((o) => (o.frustumCulled = true));
    // the shadow's shaders, properly: the shadow pass only picks a new shader when it goes from a
    // plain thing to an instanced one or back, and builds it for the thing it's on just then (with
    // or without a picture, one- or two-sided...); so each kind of caster gets drawn on its own,
    // right after one of the other sort (with a camera that sees nothing: only the shadow is drawn)
    const reps = new Map();
    for (const o of casters) {
      const m = [].concat(o.material)[0];
      const k = [o.isInstancedMesh, !!o.instanceColor, m.shadowSide ?? m.side, !!m.map, !!m.alphaMap, m.alphaTest > 0 ? m.uuid : '', o.customDepthMaterial?.uuid ?? ''].join();
      if (!reps.has(k)) reps.set(k, o);
    }
    const plain = [...reps.values()].filter((o) => !o.isInstancedMesh), inst = [...reps.values()].filter((o) => o.isInstancedMesh);
    const shade = (o) => {
      for (const c of casters) c.castShadow = c === o;
      const f = o.frustumCulled;
      o.frustumCulled = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, voidCam);
      o.frustumCulled = f;
    };
    if (plain.length && inst.length) {
      voidCam.layers.mask = camera.layers.mask;
      for (const o of plain) { shade(inst[0]); shade(o); }
      for (const o of inst) { shade(plain[0]); shade(o); }
    }
    for (const o of casters) o.castShadow = true;
    shown.forEach((o) => (o.visible = false));
    // and back as it was
    renderer.setRenderTarget(was.rt);
    renderer.shadowMap.needsUpdate = was.sm;
    ceiling.group.visible = was.ceil;
    stage.beam.visible = was.beam;
    mode = was.mode;
    if (was.parent && was.parent !== scene) was.parent.add(car);
    showRoom = showWorld = null;
    if (was.room !== null) showParts(was.room, was.world);
    lightRoom(was.lit);
    caveSee = was.cave;
    applyTime(timeNow);
    lampAt = null;
    placeLamps(controls.target);
    bloom.enabled = was.bloom;
  }
  function stepAll(all) {
    while (next < STATES.length) { one(STATES[next++]); if (!all) break; }
    if (next < STATES.length && !all) setTimeout(() => stepAll(false), 120);
  }
  return { start: () => setTimeout(() => stepAll(false), 300), finish: () => stepAll(true), get left() { return STATES.length - next; } };
})();
warm.start();

// handy for poking at the scene from the browser console
window.tinycars = { warm, freeCam, tiles, breakables, signposts: signposts.spots, seamBits: seamBits.count, scene, camera, controls, car, drive, intro, board, desk, toyTrack, room, roads, skyRoads, skyFair, winter, renderer, composer, sun, fx, race, drift: driftScore, caveView, lava, CANYON_CRACK: { cx: crackX }, RaycasterClass: THREE.Raycaster, caveLife: caveCtx.life, harbor, shadowCache, frameOnce: render, step: simulate, pause: (p) => (paused = p), style, admire, garages: garageVisits, capsules, garageSet, GARAGES, carSound, soundBus: { audio: sharedAudio, out: sfxOut }, parts: () => ({ room: showRoom, world: showWorld }), worldSky, stage, garageUI, get mode() { return mode; }, testDrive, backToGarage, BAY_AT, garageRT, suspension, setTimeNow: (t) => { timeNow = timeGoal = t; applyTime(t); }, stepOpening: (dt) => { if (mode === 'opening') openingStep(dt); simulate(dt); } };
