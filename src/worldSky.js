import * as THREE from 'three';
import { rng } from './props.js';

// The diorama's own sky, now that it no longer sits in the bedroom: a soft pastel gradient all the
// way round (pale blue overhead, warm peach at the horizon, going deep blue and orange at dusk with a
// warm glow where the sun sets), a ring of puffy low-poly clouds far off on the horizon, and a light
// sea of cloud below the board's edges, so the board floats in the sky.
// The dome and the far clouds travel with the camera (they're "at infinity"); the cloud sea stays put.

const BOARD = { x0: -36, x1: 108, z0: -84, z1: 12 }; // (the whole board, Sky Fair's column included)
const SEA_Y = -8.5; // (the tops of the billows sit a few units under the board's bottom edge at y -3)

const domeVert = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
}`;
const domeFrag = `
uniform vec3 uTop, uHorizon, uBelow, uGlow, uSunDir;
uniform float uGlowAmt;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 c = y > 0.0 ? mix(uHorizon, uTop, pow(clamp(y * 1.25, 0.0, 1.0), 0.62)) : mix(uHorizon, uBelow, clamp(-y * 7.0, 0.0, 1.0));
  // the warm glow round the sun, wide and soft along the horizon (stronger at dusk)
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  float band = exp(-abs(y) * 5.0);
  c += uGlow * uGlowAmt * (pow(s, 6.0) * 0.55 + pow(s, 40.0) * 0.6) * (0.45 + 0.55 * band);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

// one puffy cloud: a few flattened low-poly balls in a row, merged
function puffGeo(rand, n, size) {
  const parts = [];
  for (let k = 0; k < n; k++) {
    const r = size * (0.55 + rand() * 0.5) * (k === Math.floor(n / 2) ? 1.25 : 1);
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(1, 0.7, 0.85);
    g.translate((k - (n - 1) / 2) * size * 0.95 + (rand() - 0.5) * size * 0.3, r * 0.35 + rand() * size * 0.2, (rand() - 0.5) * size * 0.5);
    parts.push(g.toNonIndexed());
  }
  const pos = [];
  for (const g of parts) pos.push(...g.attributes.position.array);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildWorldSky() {
  const rand = rng(1207);
  // --- the dome and the far clouds (moved with the camera every frame) ---
  const far = new THREE.Group();
  far.name = 'world-sky';
  const uniforms = {
    uTop: { value: new THREE.Color('#86cdf0') }, uHorizon: { value: new THREE.Color('#ffe3c2') }, uBelow: { value: new THREE.Color('#fbefe6') },
    uGlow: { value: new THREE.Color('#ffd9a8') }, uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3) }, uGlowAmt: { value: 0.2 },
  };
  const domeMat = new THREE.ShaderMaterial({ uniforms, vertexShader: domeVert, fragmentShader: domeFrag, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false });
  domeMat.userData.live = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 20), domeMat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.userData.live = true;
  far.add(dome);
  // puffy clouds far round the horizon, a little above it
  const farMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.3, fog: false });
  farMat.userData.live = true;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.3, R = 330 + rand() * 40, el = 0.03 + rand() * 0.11;
    const cl = new THREE.Mesh(puffGeo(rand, 3 + Math.floor(rand() * 3), 9 + rand() * 7), farMat);
    cl.position.set(Math.cos(a) * R, Math.sin(el) * R, Math.sin(a) * R);
    cl.lookAt(0, cl.position.y, 0);
    cl.rotateY(Math.PI / 2);
    cl.userData.live = true;
    far.add(cl);
  }

  // --- the cloud sea under the board (stays where it is) ---
  const sea = new THREE.Group();
  sea.name = 'cloud-sea';
  const seaMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.34, fog: false });
  seaMat.userData.live = true;
  const ball = puffGeo(rand, 3, 0.62); // (one billow: three low-poly balls, the middle one biggest)
  ball.translate(0, -0.35, 0);
  const N = 520, puffs = new THREE.InstancedMesh(ball, seaMat, N);
  puffs.userData.live = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const cx = (BOARD.x0 + BOARD.x1) / 2, cz = (BOARD.z0 + BOARD.z1) / 2, hx = (BOARD.x1 - BOARD.x0) / 2, hz = (BOARD.z1 - BOARD.z0) / 2;
  let n = 0;
  while (n < N) {
    // a thick collar of billows right under the board's edges, then clumps thinning out into the distance
    const out = n < 260 ? -6 + rand() * 22 : 16 + Math.pow(rand(), 1.6) * 150, a = rand() * Math.PI * 2;
    const x = cx + Math.cos(a) * (hx + out), z = cz + Math.sin(a) * (hz + out);
    const ex = Math.max(0, Math.abs(x - cx) - hx), ez = Math.max(0, Math.abs(z - cz) - hz);
    if (n >= 260 && rand() < 0.55 && out > 40) { // (out in the open they gather into little clumps)
      const k = Math.floor(rand() * 12); if ((Math.floor(x / 40) + Math.floor(z / 40) + k) % 3 !== 0) continue;
    }
    const r = 3.4 + rand() * 4.5 + Math.min(5, Math.max(0, out) * 0.035);
    p.set(x, SEA_Y - r * 0.25 - rand() * 1.6, z);
    e.set(0, rand() * Math.PI, 0); q.setFromEuler(e);
    s.set(r * (0.9 + rand() * 0.5), r * (0.62 + rand() * 0.2), r * (0.9 + rand() * 0.3));
    m.compose(p, q, s);
    puffs.setMatrixAt(n++, m);
  }
  puffs.instanceMatrix.needsUpdate = true;
  puffs.computeBoundingSphere();
  puffs.receiveShadow = true;
  sea.add(puffs);
  const tmp = new THREE.Color();
  return {
    far, sea,
    // the colours: overhead, the horizon, the haze below it (the fog's colour), the sun's glow and how
    // much of it (stronger at dusk), and where the sun is
    setColors({ top, horizon, below, glow, glowAmt, sunDir, cloud }) {
      uniforms.uTop.value.copy(top);
      uniforms.uHorizon.value.copy(horizon);
      uniforms.uBelow.value.copy(below);
      uniforms.uGlow.value.copy(glow);
      uniforms.uGlowAmt.value = glowAmt;
      uniforms.uSunDir.value.copy(sunDir);
      farMat.emissive.copy(tmp.copy(cloud));
      seaMat.emissive.copy(cloud);
    },
    follow(camera) { far.position.copy(camera.position); },
  };
}
