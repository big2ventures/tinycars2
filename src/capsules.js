import * as THREE from 'three';
import { summit, cave, drift, canyon, dunes, roads, SKY_SUMMIT, SNOW_ROAD, JRUN, CAVE, DUNES } from './terrain.js';
import { DESK } from './desk.js';
import { itemName, ITEMS } from './carStyle.js';
import { audio as sharedAudio, sfxOut } from './sound.js';

// Ten glowing capsule-toy boxes hidden round the board, one in each area's secret corner. Drive
// through one and it pops open: a special paint or a part for the car, to fit at a garage. An arrow
// over the car then points the way to the nearest garage. What's been found is saved in the browser.

const nearestOn = (r, x, z) => { let bi = 0, bd = Infinity; r.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return r[bi]; };
const onRoad = (r, i, lat = 0) => { const p = r[Math.max(0, Math.min(r.length - 1, Math.round(i)))]; return { x: p.x + p.nx * lat, z: p.z + p.nz * lat }; };
export function capsuleSpots() {
  const hotel = (() => { let best = null, bd = Infinity; for (const r of roads) for (const p of r) { const d = (p.x - 56.2) ** 2 + (p.z + 19.0) ** 2; if (d < bd) { bd = d; best = p; } } return best; })();
  const treasure = nearestOn(cave.slice(CAVE.iE, CAVE.iH), -24.7, -69.8);
  const arch = nearestOn(dunes, DUNES.crests[1].at[0], DUNES.crests[1].at[1]);
  return [
    { id: 'volcano', where: 'the top of the volcano', item: 'paint:lava', color: '#ff7a3a', ...onRoad(summit, summit.length - 75) },
    { id: 'cave', where: "the pirates' treasure", item: 'paint:gold', color: '#ffcf4a', x: treasure.x, z: treasure.z },
    { id: 'yeti', where: 'the yeti', item: 'paint:aurora', color: '#7ff5d8', ...onRoad(summit, SNOW_ROAD.iT - 150) },
    { id: 'hotel', where: 'the Grand Hotel tunnel', item: 'paint:neon', color: '#ff4fd8', x: hotel.x, z: hotel.z },
    { id: 'trophy', where: 'the trophy island at the top of the spire', item: 'spoiler:gold', color: '#ffd36b', sky: true, x: SKY_SUMMIT.x - 1.6, z: SKY_SUMMIT.z + 0.9, y: SKY_SUMMIT.y },
    { id: 'canyon', where: 'the canyon', item: 'spoiler:wing', color: '#ff8a5c', ...onRoad(canyon, canyon.length * 0.55) },
    { id: 'temple', where: 'the jungle temple', item: 'rims:star', color: '#8dff6a', ...onRoad(summit, JRUN.temple) },
    { id: 'bed', where: 'under the bed', item: 'rims:neon', color: '#3ff0ff', room: true, x: DESK.x + 40.5, z: DESK.z + 17.5 },
    { id: 'ruins', where: 'the desert ruins', item: 'roof:surf', color: '#ffd35a', x: arch.x, z: arch.z },
    { id: 'ridge', where: 'the top of Lantern Ridge', item: 'exhaust:twin', color: '#b48cff', ...onRoad(drift, 805) },
  ];
}

// a little fanfare (made up on the spot: no sound files)
function fanfare() {
  const audio = sharedAudio(), dest = sfxOut();
  if (!audio || !dest) return;
  try {
    const t0 = audio.currentTime + 0.02;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      const t = t0 + k * 0.09, len = k === 3 ? 0.45 : 0.14;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.05);
    });
  } catch { /* (no sound: fine) */ }
}

function capsuleModel(color) {
  const g = new THREE.Group();
  const c = new THREE.Color(color);
  // the glowing ring on the ground and a soft beam of light going up, to spot it from afar
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 28), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4 }));
  ring.material.userData.fades = true; // (it fades away when the capsule pops: main.js's warm-up builds that shader too)
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.06;
  const beamM = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 3.2, 16, 1, true), beamM);
  beam.position.y = 1.6;
  // the capsule: a clear-ish coloured top, a solid bottom, a white band, and a little prize inside
  const cap = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color('#ffffff'), 0.55), emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.62, roughness: 0.15 }));
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, roughness: 0.35 }));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 6, 24), new THREE.MeshStandardMaterial({ color: '#fff6ea', roughness: 0.4 }));
  band.rotation.x = Math.PI / 2;
  const prize = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 }));
  prize.position.y = 0.06;
  const lid = new THREE.Group(); lid.add(top);
  cap.add(lid, bot, band, prize);
  cap.position.y = 0.85;
  g.add(ring, beam, cap);
  g.userData = { cap, lid, bot, band, prize, beam, ring, beamM };
  return g;
}

function arrowModel() {
  const sh = new THREE.Shape([[0.42, 0], [-0.22, 0.34], [-0.08, 0], [-0.22, -0.34]].map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffd35a', emissive: '#ffb02e', emissiveIntensity: 0.7, roughness: 0.4 }));
  const g = new THREE.Group(); g.add(m);
  g.visible = false;
  return g;
}

export function createCapsules({ scene, car, drive, board, room, style, fx, showToast, garages }) {
  const spots = capsuleSpots();
  const card = document.getElementById('found');
  const S = { arrow: arrowModel(), pointing: false, live: [] };
  scene.add(S.arrow);
  for (const s of spots) {
    if (style.has(s.item)) continue;
    const w = s.room ? room.world : board;
    const y = s.y ?? w.ground(s.x, s.z); // (the summit's own height: the ground there is far below)
    const m = capsuleModel(s.color);
    m.position.set(s.x, y, s.z);
    scene.add(m);
    S.live.push({ s, m, pop: -1, world: w, y });
  }
  function pointToGarage(on) {
    S.pointing = on;
    S.arrow.visible = on;
  }
  card.querySelector('.found-x').addEventListener('click', () => { card.hidden = true; pointToGarage(false); });

  function found(c) {
    c.pop = 0;
    style.find(c.s.item);
    fanfare();
    fx?.confettiBurst?.(c.s.x, c.y + 1.4, c.s.z, 120);
    const near = garages.nearest(car.position.x, car.position.z);
    card.querySelector('.found-what').textContent = `Found: ${itemName(c.s.item)}!`;
    card.querySelector('.found-sub').textContent = c.s.room ? 'Visit a garage on the board to fit it' : near.d < 14 ? `Fit it at a garage: the ${near.g.name} is right here!` : `Visit a garage to fit it · nearest: ${near.g.name}`;
    card.querySelector('.found-count').textContent = `Parts found ${style.count}/${style.total}`;
    card.classList.remove('show'); void card.offsetWidth; card.classList.add('show');
    card.hidden = false;
    clearTimeout(S.hideT);
    S.hideT = setTimeout(() => { card.hidden = true; }, 7000);
    pointToGarage(true);
    if (style.count === style.total) setTimeout(() => showToast('🏆 All 10 found! Your car can wear anything now.', 3600), 2200);
  }

  const dir = new THREE.Vector3();
  function tick(dt, t) {
    const driving = drive.on && !drive.onTrack;
    for (const c of S.live) {
      const u = c.m.userData;
      if (c.pop < 0) {
        u.cap.position.y = 0.85 + Math.sin(t * 2.2 + c.s.x) * 0.1;
        u.cap.rotation.y = t * 1.4;
        u.beamM.opacity = 0.16 + 0.08 * Math.sin(t * 3 + c.s.z);
        u.ring.scale.setScalar(1 + 0.08 * Math.sin(t * 4));
        if (driving && drive.world === c.world && Math.hypot(car.position.x - c.s.x, car.position.z - c.s.z) < 1.25 && Math.abs(car.position.y - c.y) < 2.5) found(c);
        continue;
      }
      // popping open: the lid flies off spinning, the rest shrinks away with the light
      c.pop += dt;
      const k = c.pop;
      u.lid.position.set(0, k * 3.2 - k * k * 2.6, 0); u.lid.rotation.set(k * 9, 0, k * 6);
      u.prize.position.y = 0.06 + k * 1.4; u.prize.rotation.y = k * 12; u.prize.scale.setScalar(1 + k * 1.5);
      const f = Math.max(0, 1 - k / 1.1);
      u.bot.scale.setScalar(Math.max(0.01, f)); u.band.scale.setScalar(Math.max(0.01, f)); u.beam.scale.set(f + 0.01, 1, f + 0.01); u.ring.scale.setScalar(1 + k * 2);
      u.ring.material.opacity = f;
      if (!u.ring.material.transparent) { u.ring.material.transparent = true; u.ring.material.needsUpdate = true; }
      if (k > 1.3) { scene.remove(c.m); c.done = true; }
    }
    S.live = S.live.filter((c) => !c.done);
    // the arrow over the car: to the nearest garage, till you get there (or close the card)
    if (S.pointing) {
      const near = garages.nearest(car.position.x, car.position.z);
      if (!drive.on || drive.world !== board || garages.busy || near.d < 6) { S.arrow.visible = false; if (garages.busy) { S.pointing = false; card.hidden = true; } else if (near.d < 6) S.pointing = false; }
      else {
        S.arrow.visible = true;
        dir.set(near.g.mat.x - car.position.x, 0, near.g.mat.z - car.position.z).normalize();
        S.arrow.position.set(car.position.x, car.position.y + 2.1 + Math.sin(t * 4) * 0.08, car.position.z);
        S.arrow.rotation.set(0, Math.atan2(-dir.z, dir.x), 0);
      }
    }
  }
  return { tick, spots, get left() { return S.live.length; }, total: ITEMS.length };
}
