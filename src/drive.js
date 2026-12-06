import * as THREE from 'three';
import { heightAt, nearestRoad, tileAt, SIZE, pond, sea, seaDist, deckAt, JUMP, BRIDGE, ridgeBlocks, ridgeEdge, drift, summit, cave, caveNear, BACK_Z, inIsland, canyon, bypass, CJUMP, inCanyon, canyonBlocks, canyonHard, desertUp, nearestRoadAll, nearestSkyRoad, SJUMP, SGEY, spireAt, SKY_SPIRE, SKY_SUMMIT, SPIRE_TOP, SKY, skyBlocks, skyEdge, KICK, kickAt, DHOP, dunes, spurBlocks, spurHard, JRUN } from './terrain.js';
import { mountainBlocks, toTunnel, LEN2 } from './mountain.js';
import { smash as knock, MIN_SPEED } from './breakables.js';

// Drive mode: arcade handling for the little orange car, with keyboard and touch controls.
// The camera keeps its orbit angle and simply follows the car, so you still look into
// the mountain's cutaway while you drive through the tunnel. Two other cameras can be switched
// to (V): a chase camera behind the car, like in most car games, and one from the side.

const CORNERS = [[0.78, 0.42], [0.78, -0.42], [-0.72, 0.42], [-0.72, -0.42]]; // (the car's body, from its middle)
const MAX = 11, REVERSE = 4.5, ACCEL = 9.5, BRAKE = 18, DRAG = 2.2, STEER = 2.3, CAR_R = 0.75;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// A "world" tells drive mode where the ground is and what's in the way.
// The board world is the diorama; the desk has its own (desk.js).
// a jump's own frame: s along it from the lip (the ramp is before 0), t across it
// (the raceway's jump over the creek and the canyon's over the gap go both ways: the landing ramp is a
// take-off ramp for a car coming the other way, so each also has a mirror image, turned round)
const RJUMP = { ox: JUMP.lip, oz: JUMP.z, ux: 1, uz: 0, up0: JUMP.up0 - JUMP.lip, land: JUMP.land - JUMP.lip, down1: JUMP.down1 - JUMP.lip, boost: JUMP.boost, both: true, get y() { return JUMP.y; }, get yaw() { return JUMP.yaw; } };
const mirror = (j) => ({ ox: j.ox + j.ux * j.land, oz: j.oz + j.uz * j.land, ux: -j.ux, uz: -j.uz, up0: j.land - j.down1, land: j.land, down1: j.land - j.up0, boost: j.boost, gapBoost: j.gapBoost, both: true, get y() { return j.y; }, get yaw() { return j.yaw + Math.PI; } });
CJUMP.both = true;
const JUMPS = [
  RJUMP, mirror(RJUMP),
  CJUMP, mirror(CJUMP),
  SJUMP,
  SGEY, // (the Sky Fair's geyser: one way, from the north island back up to the fair)
  KICK, // (the snow road's little ski jump)
  DHOP, // (the hop over the first dune crest on the dunes road)
];
const jl = (j, x, z) => { const dx = x - j.ox, dz = z - j.oz; return [dx * j.ux + dz * j.uz, -dx * j.uz + dz * j.ux]; };

export function boardWorld(footprints) {
  // The raceway's bridge and the jump's ramps are decks above the ground. Which one the car is on
  // depends on how high it is: drive mode tells the world the car's height each step (setRef).
  // Near the bottom of a ramp, where it's barely off the ground, the deck always counts.
  let ref = 0;
  const onDeck = (p, x, z) => ref > p.y - 0.9 || p.y - heightAt(x, z) < 0.45;
  // inside the pirate cave (under the range, between its two mouths) the ground is the cave's
  // floor, and its rock walls keep the car on the road; nothing outside counts in there
  const inCave = (x, z) => {
    if (z > -40 || x > 8 || x < -24) return null;
    const c = caveNear(x, z);
    return c && c.dd < c.p.hw + 2.4 && ref < c.p.y + 2.2 ? c : null;
  };
  // on the Sky Fair's spire, its bridge or its summit (its road's turns lie over each other, so which
  // one the car is on is worked out by its height, like the cave's)
  const inSpire = (x, z) => (x > SKY.x0 ? spireAt(x, z, ref) : null);
  // (either of them: a road of its own, found by height, with rails or rock walls along it)
  const inOwn = (x, z) => {
    const c = inCave(x, z);
    if (c) return { y: c.p.y, d: c.d, blocked: c.d > c.p.hw - 0.12, far: c.d > c.p.hw + 0.5, p: c.p, road: cave, i: c.i };
    const k = inSpire(x, z);
    return k && { y: k.y, d: k.d, blocked: k.blocked, far: k.blocked, p: k.p, spire: k.kind };
  };
  const ground = (x, z) => {
    const c = inOwn(x, z);
    if (c) return c.y;
    const p = deckAt(x, z);
    return p && onDeck(p, x, z) ? p.y : heightAt(x, z) + kickAt(x, z);
  };
  const pillars = BRIDGE.pillars || [];
  // the footprints of everything standing on the board, sorted into a grid so only the ones
  // nearby are looked at
  const FG = 2, fgrid = new Map(), NONE = [];
  const fkey = (gx, gz) => (gx + 4096) * 8192 + (gz + 4096);
  for (const f of footprints) {
    const r = (f[4] ?? f[2] * 0.8) + CAR_R * 0.7 + 0.2;
    for (let gx = Math.floor((f[0] - r) / FG); gx <= Math.floor((f[0] + r) / FG); gx++)
      for (let gz = Math.floor((f[1] - r) / FG); gz <= Math.floor((f[1] + r) / FG); gz++) {
        const k = fkey(gx, gz);
        if (!fgrid.has(k)) fgrid.set(k, []);
        fgrid.get(k).push(f);
      }
  }
  const nearBy = (x, z) => fgrid.get(fkey(Math.floor(x / FG), Math.floor(z / FG))) || NONE;
  const movers = []; // things that move but are solid, like the blue car when you race it
  // the car has to stay on the board: every side of it must be over a tile
  const onLand = (x, z) => {
    const m = CAR_R + 0.2;
    return [[m, 0], [-m, 0], [0, m], [0, -m]].every(([dx, dz]) =>
      tileAt(Math.round((x + dx) / SIZE) * SIZE, Math.round((z + dz) / SIZE) * SIZE));
  };
  return {
    ground,
    setRef(y) { ref = y; },
    movers,
    footprints,
    inCave,
    inSpire,
    blocked(x, z) {
      const c = inOwn(x, z);
      if (c) return c.blocked;
      if (!onLand(x, z)) return true;
      for (const m of movers) if (m.solid && Math.hypot(x - m.x, z - m.z) < m.r) return true;
      // under a deck: only the bridge's open span over the lower road lets you through, between its pillars
      const p = deckAt(x, z);
      if (p && !onDeck(p, x, z) && !p.open) return true;
      if (ref < BRIDGE.top - 1.2) for (const [px, pz] of pillars) if (Math.hypot(x - px, z - pz) < 0.4 + CAR_R * 0.7) return true;
      if (Math.hypot(x - pond.x, z - pond.z) < pond.r + 0.5) return true;
      if (seaDist(x, z) < sea.r + 3 && heightAt(x, z) < sea.level + 0.15) return true;
      if (mountainBlocks(x, z, CAR_R * 0.6)) return true;
      if (ridgeBlocks(x, z)) return true; // Lantern Ridge's rails and walls, and its forest
      if (canyonBlocks(x, z)) return true; // the desert canyon's mesas
      if (spurBlocks(x, z)) return true; // the foothills east of Mountain Pass's mountain
      if (skyBlocks(x, z)) return true; // the Sky Fair's fences
      for (const f of nearBy(x, z)) {
        if (f[3]?.broken || f[4] < 0) continue; // (a little tree that's been knocked over; a beach towel)
        const dx = x - f[0], dz = z - f[1], r = (f[4] ?? f[2] * 0.8) + CAR_R * 0.7;
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    },
    // driving into a small tree, a bush, a cactus, a flag or a tyre stack at speed knocks it over:
    // returns how much of its speed the car loses doing it
    smash(x, z, dx, dz, sp) {
      if (sp < MIN_SPEED || inOwn(x, z)) return 0; // (in the cave, the trees up on the range above it aren't in the way)
      let slow = 0;
      for (const f of nearBy(x, z)) {
        const e = f[3];
        if (!e || e.broken) continue;
        const ddx = x - f[0], ddz = z - f[1], r = (f[4] ?? f[2] * 0.8) + CAR_R * 0.7 + 0.04;
        if (ddx * ddx + ddz * ddz < r * r) slow += knock(e, dx, dz, sp);
      }
      return slow;
    },
    // the road under the car (or the cave's), for the steering's little helping hand in the corners
    roadAt(x, z) {
      const c = inOwn(x, z);
      let p, hw, r, i;
      if (c?.spire) {
        // (round the spiral: it bends the same all the way, so the helping hand needs no samples)
        if (c.spire === 'summit') return null;
        const q = c.p, k = c.spire === 'helix' ? 1 / 3.6 : 0, a = [q.tx, q.tz];
        return { tx: q.tx, tz: q.tz, nx: q.nx, nz: q.nz, lat: (x - q.x) * q.nx + (z - q.z) * q.nz, hw: q.hw, kap: k * 0.6, ahead: k ? [Math.cos(Math.atan2(q.tz, q.tx) + 1.0), Math.sin(Math.atan2(q.tz, q.tx) + 1.0)] : a, behind: k ? [Math.cos(Math.atan2(q.tz, q.tx) - 1.0), Math.sin(Math.atan2(q.tz, q.tx) - 1.0)] : a };
      }
      if (c) { p = c.p; hw = p.hw; r = cave; i = c.i; }
      else {
        const n = nearestRoadAll(x, z);
        if (n.d > 1.6) return null;
        p = n.p; hw = p.hw || n.road.width / 2; r = n.road; i = n.i;
        if (p.gap || p.deck === 'ramp') return null; // (not on a jump)
      }
      // how sharply it bends here: the turn of the road over a couple of car lengths either side
      const N = r.length, at = (j) => r[r.closed ? (j + N) % N : Math.max(0, Math.min(N - 1, j))];
      const a = at(i - 9), b = at(i + 9);
      const d = Math.atan2(b.tz, b.tx) - Math.atan2(a.tz, a.tx);
      const kap = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (18 * 0.104);
      return { tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz, lat: (x - p.x) * p.nx + (z - p.z) * p.nz, hw, kap, ahead: [b.tx, b.tz], behind: [a.tx, a.tz] };
    },
    // never to be crossed, even by a car that's got stuck inside something: off the board, into
    // Lantern Ridge's mountainside, or further out from its roads' edges (only back towards them)
    hard: (x, z, ox, oz) => {
      const c = inOwn(x, z);
      if (c) return c.far && c.d >= (inOwn(ox, oz)?.d ?? 0);
      if (!onLand(x, z) || ridgeBlocks(x, z, true) || canyonHard(x, z, ox, oz) || spurHard(x, z, ox, oz)) return true;
      const e = ridgeEdge(x, z);
      if (e > 0 && e >= ridgeEdge(ox, oz)) return true;
      const k = skyEdge(x, z);
      return k > 0 && k >= skyEdge(ox, oz);
    },
    offRoad: (x, z) => !inOwn(x, z) && nearestRoadAll(x, z).d > 1.3,
    slippery: (x, z) => { if (x > SKY.x0 && inSpire(x, z)) return true; if (x > SKY.x0 - 0.5 && nearestRoadAll(x, z).road.name?.startsWith('sky')) return true; if (inCanyon(x, z)) { const r = nearestRoad(x, z).road; return r === canyon || r === bypass || r === dunes; } if ((x > 12 && !inIsland(x, z)) || z > 6) return false; if (inCave(x, z)) return true; const r = nearestRoad(x, z).road; return r === drift || r === summit || r === cave || r === desertUp; },
    // the desert canyon's sand and dirt: dust flies up off the tyres
    dusty: (x, z) => inCanyon(x, z) && x > 36.4,
    // the dunes' loose sand (the dunes road and the sand round it): the tyres leave tracks in it and
    // throw it up in a slide
    sandy: (x, z) => x > 37.2 && x < 60.5 && z < -42.6 && z > -60 && (() => { const n = nearestRoad(x, z); return n.road === dunes || (n.d > 1.3 && n.road !== canyon && n.road !== bypass); })(),
    // the snow road is icy: the car slides wide of where it's pointing
    icy: (x, z) => { if (x > -3 || z > BACK_Z || inCave(x, z)) return false; const n = nearestRoad(x, z); return n.road === summit && !!n.p.snow; },
    // the two jumps (the raceway's over the creek and the canyon's over the gap) are the only places
    // the car leaves the ground; everywhere else it hugs the hills
    air: (x, z) => JUMPS.some((j) => { const [s, t] = jl(j, x, z); return s > -0.5 && s < j.land && Math.abs(t) < 2.4; }),
    // driving off a lip: from the ramp, forwards over the gap (not off its sides, not backwards)
    launch: (fromX, fromZ, x, z) => JUMPS.some((j) => { const [s, t] = jl(j, x, z); return jl(j, fromX, fromZ)[0] < 0.05 && s > 0 && s < j.land && Math.abs(t) < 2.4; }),
    // (a jump you can take either way only straightens up a car flying the way it faces)
    airYaw: (x, z, yaw) => { for (const j of JUMPS) { const [s, t] = jl(j, x, z); if (s > -0.5 && s < j.down1 && Math.abs(t) < 3.5 && !((j.both || j.one) && Math.cos(yaw - j.yaw) < 0.3)) return j.yaw; } return undefined; },
    // the geyser's pad: driving onto it forwards, a gust throws the car up (how hard, upwards)
    geyser: (x, z, yaw) => { const [s, t] = jl(SGEY, x, z); return s > -0.7 && s < 0.05 && Math.abs(t) < 1.5 && Math.cos(yaw - SGEY.yaw) > 0.3 && ref < SGEY.y + 0.6 ? SGEY : null; },
    // the boost strips up the jumps' ramps (and over the canyon's gap, so the car isn't slowed to its
    // top speed in the air and always makes the landing)
    boost: (x, z, yaw) => { for (const j of JUMPS) { const [s, t] = jl(j, x, z); if (s > j.up0 - 1.5 && s < (j.gapBoost ? j.land : 0) && Math.abs(t) < 2 && ref > j.y - 2.5 && !((j.both || j.one) && yaw !== undefined && Math.cos(yaw - j.yaw) < 0.3)) return j.boost; } return 0; },
    // the Sky Fair's cloud sea is bouncy: a car that falls into it springs back out, and is put back
    // on the jump's run-up (the only place it can leave the road)
    // (anywhere in the column well below the road: the cloud, or an island's rocky side)
    cloud: (x, z) => { if (x <= SKY.x0 + 0.6 || inSpire(x, z)) return false; const p = nearestSkyRoad(x, z).p; return heightAt(x, z) < (p.gap ? SKY.cloud + 0.6 : p.y - 0.7); }, // (over a jump's gap: only the cloud itself)
    rescue: () => SJUMP.back,
    nearest(x, z) {
      const c = inOwn(x, z);
      if (c) return { x: c.p.x, z: c.p.z, y: c.p.y, yaw: Math.atan2(-c.p.tz, c.p.tx) };
      let { p, road: r, i } = nearestRoadAll(x, z);
      if (p.gap || p.deck === 'ramp') { while (i > 0 && (r[i].gap || r[i].deck)) i--; p = r[i]; } // (never back over a jump's gap: before its ramp)
      return { x: p.x, z: p.z, y: p.y, yaw: Math.atan2(-p.tz, p.tx) };
    },
  };
}

const HOLD = 0.42, EXIT = 0.6, COMBO_GAP = 1.6; // (drift: how long it holds after letting go; the straightening after; the gap that keeps a combo)
export function createDrive({ car, camera, controls, world: startWorld, track = null, trackFrom = null, trackTo = null }) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false };
  const state = { thr: 0, brk: 0, drift: 0, driftT: 0, driftHits: 0, kickT: 0, kickV: 0, kicks: 0, smashed: 0, on: false, speed: 0, yaw: car.rotation.y, dir: car.rotation.y, ice: false, steer: 0, world: startWorld, rail: null, vy: 0, air: false, airTime: 0, maxAir: 0, hold: false, skid: 0, landings: 0, slip: 0, hits: 0, bounces: 0, rescue: 0 };
  const basis = new THREE.Matrix4();
  const fwd = new THREE.Vector3();
  const look = new THREE.Vector3();
  const aim = new THREE.Vector3();
  // (the front wheels steer; worked out each time, since a new body brings new wheels)
  const front = { forEach: (f) => car.wheels.forEach((w) => { if (w.position.x > 0) f(w); }) };
  // the other cameras: 'chase' trails behind the car, up high enough to see the road ahead over it,
  // looking well down the road (the car sits in the lower third of the picture), swinging a little
  // into the turns and seeing a bit wider as the car speeds up, like in most car games. It's the one
  // you start with. Scroll or pinch zooms the chase camera in and out, and it's remembered.
  // 'free' is the free camera (freeRoam.js flies it; the car waits where it is)
  const CAMS = ['chase', 'follow', 'free'];
  const cam = { mode: 'chase', f: new THREE.Vector3(1, 0, 0), pos: new THREE.Vector3(), look: new THREE.Vector3(), fresh: true, low: 0, lean: 0, fov: 0, sc: -1 };
  const want3 = new THREE.Vector3(), lookF = new THREE.Vector3();
  const ZOOM_KEY = 'tinycars.chaseZoom';
  let zoom = 1;
  try { const z = parseFloat(localStorage.getItem(ZOOM_KEY)); if (z >= 0.65 && z <= 1.7) zoom = z; } catch { /* (no storage: the default) */ }
  const setZoom = (z) => { zoom = Math.min(1.7, Math.max(0.65, z)); try { localStorage.setItem(ZOOM_KEY, zoom.toFixed(3)); } catch { /* (fine: just not remembered) */ } };
  const chasing = () => state.on && cam.mode === 'chase';
  const el = controls.domElement;
  if (el) {
    el.addEventListener('wheel', (e) => { if (!chasing()) return; e.preventDefault(); setZoom(zoom * Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    let pinch = 0;
    const span = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    el.addEventListener('touchstart', (e) => { if (chasing() && e.touches.length === 2) pinch = span(e.touches); }, { passive: true });
    el.addEventListener('touchmove', (e) => { if (!chasing() || e.touches.length !== 2 || !pinch) return; const d = span(e.touches); setZoom(zoom * pinch / Math.max(1, d)); pinch = d; }, { passive: true });
    el.addEventListener('touchend', () => { pinch = 0; }, { passive: true });
  }
  // the camera's own field of view (main.js sets it for the screen's shape); the chase camera widens it
  const baseFov = () => camera.userData.baseFov ?? camera.fov;
  function restoreFov() { if (camera.userData.baseFov && camera.fov !== camera.userData.baseFov) { camera.fov = camera.userData.baseFov; camera.updateProjectionMatrix(); } cam.fov = 0; }
  // (somewhere low overhead: Mountain Pass's tunnel and the pirate cave, where it keeps down low)
  const lowHere = (x, z) => {
    const t = toTunnel(x, z);
    if ((t.s > -2 && t.s < LEN2 + 2.2 && t.v > -2.4 && t.v < 2.6) || state.world?.inCave?.(x, z)) return true;
    if (x > 13 || z > -30 || !JRUN.low.length) return false;
    const n = nearestRoad(x, z);
    return n.road === summit && n.d < 3 && JRUN.low.some(([a, b]) => n.i >= a && n.i <= b);
  };
  // (is the sky spire's rock, a lap of its road or its summit island between a and b?)
  function spireHides(ax, ay, az, bx, by, bz) {
    const S = SKY_SPIRE, U = SKY_SUMMIT;
    for (let i = 0; i < 13; i++) {
      const t = i / 15, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
      if (Math.hypot(x - S.x, z - S.z) < 2.5 && y < S.y1 + 1.8 && y > S.y0 - 3) return true;
      if (Math.hypot(x - U.x, z - U.z) < U.r + 0.3 && y < U.y + 0.3 && y > U.y - 3) return true;
      const k = spireAt(x, z, y);
      if (k && Math.abs(k.y - y) < (i < 2 ? 1.3 : 0.55)) return true; // (and the camera itself not tucked right under or over a lap)
    }
    return false;
  }
  function rig(dt, hx, hz) {
    const L = Math.hypot(hx, hz);
    if (L > 0.3) cam.f.lerp(want3.set(hx / L, 0, hz / L), cam.fresh ? 1 : Math.min(1, dt * 3)).normalize(); // (straight up or down in the loop: keep the last heading)
    const f = cam.f, p = car.position;
    if (cam.mode === 'chase') {
      const sp = Math.min(1, Math.abs(state.speed) / 12);
      // into the turns: the view swings a little towards where you're steering, more at speed
      const leanTo = state.rail ? 0 : -state.steer * Math.sign(state.speed || 1) * (0.1 + 0.18 * sp);
      cam.lean += (leanTo - cam.lean) * Math.min(1, dt * (cam.fresh ? 60 : 2.2));
      const c = Math.cos(cam.lean), s = Math.sin(cam.lean);
      lookF.set(f.x * c - f.z * s, 0, f.x * s + f.z * c);
      // up and back (lower and closer where there's a roof overhead)
      cam.low += ((lowHere(p.x, p.z) ? 1 : 0) - cam.low) * Math.min(1, dt * (cam.fresh ? 60 : 3));
      const back = (8.4 * zoom) * (1 - cam.low) + 7 * cam.low, up = (3.9 * zoom) * (1 - cam.low) + 2.9 * cam.low;
      want3.copy(p).addScaledVector(f, -back); want3.y += up;
      // (never down inside a hill behind the car)
      const gy = state.world?.ground ? state.world.ground(want3.x, want3.z) : -Infinity;
      if (want3.y < gy + 1.2) want3.y = gy + 1.2;
      look.copy(p).addScaledVector(lookF, 7.5 + 4.5 * sp); look.y += 0.05 + 0.8 * cam.low;
      // round the sky spire, its column, the laps of its road and the summit island can come in
      // between: the camera keeps the car in sight, swinging out beside it if it has to
      const ox = p.x - SKY_SPIRE.x, oz = p.z - SKY_SPIRE.z, od = Math.hypot(ox, oz);
      if (!(p.x > SKY.x0 && od < 10 && p.y > SKY_SPIRE.y0 - 1 && p.y < SKY_SPIRE.y1 + 1.5)) cam.sc = -1;
      else {
        const onRing = od < SKY_SPIRE.R + SKY_SPIRE.hw + 0.6 && od > 1.5;
        const cands = [[want3.x, want3.y, want3.z, 0]]; // (behind, as usual: not while it's on the spiral itself)
        const a0 = Math.atan2(oz, ox);
        for (const off of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) for (const h of [3.2, 5.4]) {
          const a = a0 + off, rr = od + 7.2 * zoom;
          cands.push([SKY_SPIRE.x + Math.cos(a) * rr - f.x * 3.2, p.y + h * zoom, SKY_SPIRE.z + Math.sin(a) * rr - f.z * 3.2, 1]);
        }
        // (keeping the spot it had while that still works, so it doesn't flick from side to side)
        const spireLook = [p.x + f.x * 3.5, p.y + 0.5, p.z + f.z * 3.5];
        const clear = (c) => !(onRing && !c[3]) && !spireHides(c[0], c[1], c[2], p.x, p.y + 0.5, p.z) && (c[3] ? !spireHides(c[0], c[1], c[2], ...spireLook) : !spireHides(c[0], c[1], c[2], look.x, look.y, look.z));
        const c = (cam.sc >= 0 && clear(cands[cam.sc]) && cands[cam.sc]) || cands.find(clear) || cands[onRing ? 1 : 0];
        cam.sc = cands.indexOf(c);
        want3.set(c[0], c[1], c[2]);
        if (c[3]) look.set(...spireLook);
      }
      // a little wider as it speeds up
      const fov = Math.max(baseFov(), 50) + 7 * sp;
      cam.fov = cam.fov ? cam.fov + (fov - cam.fov) * Math.min(1, dt * 2) : fov;
      if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    }
    if (cam.fresh) { cam.pos.copy(camera.position); cam.look.copy(controls.target); cam.fresh = false; }
    if (cam.sc >= 0 && cam.mode === 'chase') {
      // (round the spire it swings round on an arc, never cutting through the rock)
      const S = SKY_SPIRE, k = Math.min(1, dt * 5);
      const a0 = Math.atan2(cam.pos.z - S.z, cam.pos.x - S.x), r0 = Math.hypot(cam.pos.x - S.x, cam.pos.z - S.z);
      const a1 = Math.atan2(want3.z - S.z, want3.x - S.x), r1 = Math.hypot(want3.x - S.x, want3.z - S.z);
      const a = a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * k, r = r0 + (r1 - r0) * k;
      cam.pos.set(S.x + Math.cos(a) * r, cam.pos.y + (want3.y - cam.pos.y) * k, S.z + Math.sin(a) * r);
    } else cam.pos.lerp(want3, Math.min(1, dt * 5));
    cam.look.lerp(look, Math.min(1, dt * 6));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    controls.target.copy(cam.look);
  }
  // On the toy track the camera always switches to Follow (it frames the drop, the loop and the
  // spiral best), and goes back to whichever camera you had once the car is off the landing ramp
  function toFollow() {
    // (remember the camera you had only the first time: the printer's spot and then the toy track
    // can both ask for Follow one after the other, and the second must not remember "Follow")
    if (cam.before == null) cam.before = cam.mode;
    if (cam.mode === 'follow') return;
    cam.mode = 'follow';
    restoreFov();
    cam.fresh = true;
    controls.enabled = true;
    controls.target.copy(car.position);
    controls.target.y += 0.6;
  }
  function camBack() {
    const m = cam.before;
    cam.before = null;
    if (!m || m === cam.mode) return;
    cam.mode = m;
    cam.fresh = true;
    controls.enabled = m === 'follow';
    if (m === 'follow') { controls.target.copy(car.position); controls.target.y += 0.6; }
  }
  function cycleCam() { setCam(CAMS[(CAMS.indexOf(cam.mode) + 1) % CAMS.length]); }
  function setCam(m) {
    if (m === 'free') { state.speed = 0; state.thr = 0; state.brk = 0; state.drift = 0; state.vy = 0; keys.clear(); }
    cam.mode = m;
    if (cam.mode !== 'chase') restoreFov();
    cam.fresh = true;
    controls.enabled = cam.mode === 'follow';
    if (cam.mode === 'follow') { controls.target.copy(car.position); controls.target.y += 0.6; }
  }
  // put the car down on a road spot ({x, y, z, yaw}, from the free camera), on the board, ready to go
  function dropAt(p, world) {
    if (world) state.world = world;
    if (state.rail) { state.rail = null; cam.before = null; }
    car.rotation.set(0, p.yaw, 0);
    putAt(p);
    state.hold = false;
  }
  car.rotation.order = 'YXZ'; // so rotation.y is always the heading

  // a spot is blocked if the world says so, or if the ground under the car would jump up or
  // down too much (a step, a table edge, the side of a ramp or a bridge)
  const hereAt = { x: NaN, z: NaN, w: null, y: 0 };
  const blocked = (x, z) => {
    const w = state.world;
    if (w.blocked(x, z)) return true;
    // on the sky spire's narrow spiral and its bridge the car's corners stay inside the rails and off
    // the rock too (a corner that's already out may always come back in, so it never gets stuck)
    if (x > SKY.x0 && w.inSpire) {
      const k = w.inSpire(x, z);
      if (k && k.kind !== 'summit') {
        const yaw = car.rotation.y, fx = Math.cos(yaw), fz = -Math.sin(yaw);
        for (const [a, b] of CORNERS) {
          const ox = fx * a - fz * b, oz = fz * a + fx * b;
          const n = w.inSpire(x + ox, z + oz);
          if (!n || n.kind === 'summit' || n.d <= SKY_SPIRE.hw - 0.02) continue;
          const o = w.inSpire(car.position.x + ox, car.position.z + oz);
          if (!o || n.d > o.d + 1e-4) return true;
        }
      }
    }
    if (state.air) return false; // in the air: steps and slopes below don't matter
    // (the ground where the car is: worked out once for each spot it's at)
    if (car.position.x !== hereAt.x || car.position.z !== hereAt.z || w !== hereAt.w) { hereAt.x = car.position.x; hereAt.z = car.position.z; hereAt.w = w; hereAt.y = w.ground(hereAt.x, hereAt.z); }
    const here = hereAt.y;
    const step = w.sandy?.(x, z) ? 0.72 : 0.45; // (the dunes' soft sand slopes: it can drive up and over their banks)
    for (const [dx, dz] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) {
      const d = w.ground(x + dx, z + dz) - here;
      // the one drop you may drive off: over the jump's lip, at speed
      if (d < -0.45 && state.speed > 5 && w.launch?.(car.position.x, car.position.z, x + dx, z + dz)) continue;
      // (and over the edge into the Sky Fair's bouncy cloud: it falls, springs back and is put back)
      if (d < -0.45 && w.cloud?.(x + dx, z + dz)) continue;
      if (Math.abs(d) > step) return true;
    }
    return false;
  };

  // Off the raceway jump's lip at speed the ground falls away faster than gravity pulls the car
  // down, so it takes off, keeps its nose angle and lands on the ramp across the gap.
  const GRAV = 18;
  function fly(dt) {
    const { x, z } = car.position;
    const w = state.world;
    // (after a bounce out of the Sky Fair's cloud, it's put back on the jump's run-up)
    if (state.rescue > 0 && (state.rescue -= dt) <= 0) { putAt(w.rescue(x, z)); return; }
    const ground = w.ground(x, z);
    const was = car.position.y - 0.04;
    if (state.air) {
      state.vy -= GRAV * dt;
      const y = was + state.vy * dt;
      state.airTime += dt;
      if (y <= ground && w.cloud?.(x, z)) {
        // (into the cloud: it springs back up out of it, and is put back a moment later)
        state.vy = 9;
        if (!state.rescue) { state.rescue = 0.75; state.bounces++; state.speed *= 0.35; }
        car.position.y = ground + 0.04;
        return;
      }
      if (y <= ground) {
        state.air = false;
        state.maxAir = Math.max(state.maxAir, state.airTime);
        state.vy = 0;
        if (state.airTime > 0.25) state.landings++; // (a puff of smoke on a real landing)
        place();
        return;
      }
      car.position.y = y + 0.04;
      // off the jump, the car straightens up in the air towards the landing (an arcade nudge)
      const aim = w.airYaw?.(x, z, state.yaw);
      if (aim !== undefined) { const d = Math.atan2(Math.sin(aim - state.yaw), Math.cos(aim - state.yaw)); state.yaw += d * Math.min(1, dt * 3); }
      // ease the nose down a little while flying
      car.rotation.z += (Math.max(-0.35, Math.atan2(state.vy, Math.max(4, Math.abs(state.speed))) * 0.5) - car.rotation.z) * Math.min(1, dt * 3);
      car.rotation.y = state.yaw + state.slip;
      return;
    }
    if (was - ground > 0.45 && w.cloud?.(x, z)) { state.air = true; state.airTime = 0; state.vy = Math.min(0, state.vy); return; }
    // the geyser: a gust throws the car up and forwards (always far enough to make the landing)
    const gust = state.speed > 1.5 && w.geyser?.(x, z, state.yaw);
    if (gust) {
      state.air = true;
      state.airTime = 0;
      state.vy = gust.vy;
      state.speed = Math.max(state.speed, gust.boost);
      state.yaw = gust.yaw; state.dir = gust.yaw; state.slip = 0; state.drift = 0;
      state.gusts = (state.gusts || 0) + 1;
      car.position.y = was + 0.04 + state.vy * dt;
      car.rotation.y = state.yaw;
      return;
    }
    const vy = dt > 0 ? (ground - was) / dt : 0;
    const ballistic = was + state.vy * dt - 0.5 * GRAV * dt * dt;
    if (w.air?.(x, z) && state.vy > 1.2 && ballistic > ground + 0.015 && Math.abs(state.speed) > 5) {
      state.air = true;
      state.airTime = 0;
      car.position.y = ballistic + 0.04;
      state.vy -= GRAV * dt;
      car.rotation.y = state.yaw + state.slip;
      return;
    }
    state.vy = vy;
    place();
  }

  function place() {
    const { x, z } = car.position;
    const g = state.world.ground;
    const y = g(x, z);
    // tilt with the slope: pitch from the ground in front and behind, roll from the sides
    const c = Math.cos(state.yaw), s = -Math.sin(state.yaw);
    const yf = g(x + c * 0.7, z + s * 0.7), yb = g(x - c * 0.7, z - s * 0.7);
    const yl = g(x + s * 0.5, z - c * 0.5), yr = g(x - s * 0.5, z + c * 0.5);
    car.rotation.set(Math.atan2(yl - yr, 1.0), state.yaw + state.slip, Math.atan2(yf - yb, 1.4)); // (sliding: the body turns into the corner)
    car.position.y = y + 0.04;
  }

  // put the car somewhere (the race's starting grid), standing still
  function teleport(x, z, yaw) {
    car.position.set(x, car.position.y, z);
    state.yaw = yaw;
    state.dir = yaw;
    state.slip = 0;
    state.speed = 0;
    state.drift = 0; state.kickT = 0; state.thr = 0; state.brk = 0;
    state.air = false;
    state.vy = 0;
    state.world.setRef?.(car.position.y - 0.04);
    place();
  }

  function reset() { putAt(state.world.nearest(car.position.x, car.position.z)); }
  function putAt(p) {
    state.rescue = 0;
    state.world.setRef?.(p.y ?? 0);
    car.position.set(p.x, p.y ?? 0, p.z);
    state.yaw = p.yaw;
    state.dir = p.yaw;
    state.slip = 0;
    state.speed = 0;
    state.drift = 0; state.kickT = 0; state.thr = 0; state.brk = 0;
    state.air = false;
    state.vy = 0;
    place();
  }

  // keepCamera: the camera is already where it should be (after the printer intro)
  function setOn(on, { world, keepCamera = false } = {}) {
    if (world) state.world = world;
    if (cam.mode === 'free') cam.mode = 'chase'; // (the free camera is only for while driving)
    if (state.rail) { state.rail = null; car.rotation.set(0, state.yaw, 0); camBack(); }
    state.on = on;
    state.hold = false;
    state.yaw = car.rotation.y - state.slip;
    state.dir = state.yaw;
    state.slip = 0;
    state.speed = 0;
    state.drift = 0; state.kickT = 0; state.thr = 0; state.brk = 0;
    state.steer = 0;
    state.air = false;
    state.vy = 0;
    state.rescue = 0;
    document.body.classList.toggle('driving', on);
    controls.enabled = !on || cam.mode === 'follow';
    cam.fresh = true;
    if (!on) restoreFov();
    if (on) {
      controls.autoRotate = false;
      if (!keepCamera) {
        // jump in close behind the car, keeping roughly the current viewing direction
        const off = camera.position.clone().sub(controls.target).setLength(17);
        off.y = Math.max(off.y, 8);
        off.setLength(17);
        controls.target.copy(car.position);
        camera.position.copy(car.position).add(off);
      }
      controls.minDistance = 7;
    } else {
      controls.minDistance = 14;
    }
  }

  // On the sky spire's narrow spiral (and its bridge) a slide can swing the car's tail out past the
  // rail: the rail pushes it back in, so its body always stays on the road
  function spireNudge() {
    const w = state.world, p = car.position;
    if (!(p.x > SKY.x0) || !w.inSpire || state.air) return;
    const k = w.inSpire(p.x, p.z);
    if (!k || k.kind === 'summit') return;
    const yaw = state.yaw + state.slip, fx = Math.cos(yaw), fz = -Math.sin(yaw), lim = SKY_SPIRE.hw - 0.02;
    let px = 0, pz = 0;
    for (const [a, b] of CORNERS) {
      const qx = p.x + fx * a - fz * b, qz = p.z + fz * a + fx * b, n = w.inSpire(qx, qz);
      if (!n || n.kind === 'summit' || n.d <= lim) continue;
      const e = n.d - lim;
      let ux, uz;
      if (n.kind === 'bridge') { ux = Math.sign(SPIRE_TOP.x - qx); uz = 0; }
      else { const rx = qx - SKY_SPIRE.x, rz = qz - SKY_SPIRE.z, r = Math.hypot(rx, rz) || 1; const sg = r > SKY_SPIRE.R ? -1 : 1; ux = (rx / r) * sg; uz = (rz / r) * sg; }
      if (Math.abs(e * ux) > Math.abs(px)) px = e * ux;
      if (Math.abs(e * uz) > Math.abs(pz)) pz = e * uz;
    }
    if (!px && !pz) return;
    const L = Math.hypot(px, pz), m = Math.min(L, 0.5) / L;
    const nx = p.x + px * m, nz = p.z + pz * m;
    const c = w.inSpire(nx, nz);
    if (c && !c.blocked) { p.x = nx; p.z = nz; }
  }

  // --- Bumping into things ----------------------------------------------------------------------
  // The car is a round little thing: when its way is blocked it finds which way the wall faces
  // (from which spots round it are blocked) and slides along it, keeping the part of its move that
  // runs along the wall. A glancing hit barely slows it, and it turns to run along the wall; only
  // a real head-on hit stops it with a bonk.
  const RING = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4 + 0.2), Math.sin((k * Math.PI) / 4 + 0.2)]);
  const wall = { x: 0, z: 0, n: 0 };
  function wallAt(x, z) {
    let nx = 0, nz = 0, n = 0;
    for (const r of [0.22, 0.45]) for (const [cx, cz] of RING) if (blocked(x + cx * r, z + cz * r)) { nx -= cx; nz -= cz; n++; }
    const L = Math.hypot(nx, nz);
    wall.n = n;
    if (L > 1e-6) { wall.x = nx / L; wall.z = nz / L; } else { wall.x = 0; wall.z = 0; }
    return wall;
  }
  // move by (dx, dz) from (ox, oz); returns null if it went, or what it hit
  function moveBy(ox, oz, dx, dz) {
    const w = state.world, nx = ox + dx, nz = oz + dz;
    const L = Math.hypot(dx, dz) || 1e-9, mx = dx / L, mz = dz / L;
    if (!blocked(nx, nz)) { car.position.x = nx; car.position.z = nz; return null; }
    const inside = blocked(ox, oz);
    if (inside) {
      // stuck inside something (dropped there, or pushed in): it may drive out of it, but never
      // deeper in, nor off the board or into a mountainside
      const n = wallAt(ox, oz);
      if (!w.hard?.(nx, nz, ox, oz) && (n.n >= 15 || !(n.x || n.z) || mx * n.x + mz * n.z > -0.35)) { car.position.x = nx; car.position.z = nz; return null; }
    }
    const n = inside ? wall : wallAt(ox, oz);
    let wx = n.x, wz = n.z;
    if (!(wx || wz)) { wx = -mx; wz = -mz; } // (can't tell which way it faces: head-on)
    const dot = mx * wx + mz * wz;
    const cos = Math.max(0, Math.min(1, -dot));
    // the part of the move along the wall (and when it's only just touching it, going along it or
    // away from it, a little nudge out)
    let tx = dot < -0.05 ? dx - dot * L * wx : dx + 0.1 * L * wx, tz = dot < -0.05 ? dz - dot * L * wz : dz + 0.1 * L * wz;
    const rail = !!w.slippery?.(ox, oz);
    if (rail && Math.hypot(tx, tz) < L * 0.4) {
      // Lantern Ridge's guard rails and the snow banks: even nearly head-on it slides off along
      // them, the way the road goes, so it never gets wedged against one in a hairpin
      let sx = -wz, sz = wx;
      const r = w.roadAt?.(ox, oz);
      const fwd = r ? Math.sign(mx * r.tx + mz * r.tz) || 1 : 1;
      if (r ? (sx * r.tx + sz * r.tz) * fwd < 0 : sx * mx + sz * mz < 0) { sx = -sx; sz = -sz; }
      tx = sx * L * 0.45; tz = sz * L * 0.45;
    }
    for (const f of [1, 0.5, 0.25]) {
      const gx = ox + tx * f + wx * 0.012, gz = oz + tz * f + wz * 0.012;
      if (!blocked(gx, gz)) { car.position.x = gx; car.position.z = gz; return { cos, tx, tz, rail }; }
    }
    // (an awkward spot, a corner or a bumpy wall: turn the move off it, away from the wall, a bit at a time)
    const side = Math.sign(-mz * wx + mx * wz) || 1; // (which way round turns away from it)
    for (const a of [0.35, 0.7, 1.05]) {
      for (const sd of [side, -side]) {
        const ca = Math.cos(a * sd), sa = Math.sin(a * sd);
        const rx = (dx * ca - dz * sa) * 0.8, rz = (dx * sa + dz * ca) * 0.8;
        if (!blocked(ox + rx, oz + rz)) { car.position.x = ox + rx; car.position.z = oz + rz; return { cos: Math.max(cos, Math.sin(a)), tx: rx, tz: rz, rail }; }
      }
    }
    return { cos, tx, tz, rail, stop: true };
  }

  const k = (...names) => names.some((n) => keys.has(n));
  window.addEventListener('keydown', (e) => {
    if (!state.on || cam.mode === 'free') return;
    if ((e.key === 'r' || e.key === 'R') && !state.rail) reset();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  window.addEventListener('blur', () => keys.clear());

  // touch buttons
  document.querySelectorAll('[data-pad]').forEach((b) => {
    const name = b.dataset.pad;
    const down = (e) => { touch[name] = true; b.classList.add('down'); e.preventDefault(); };
    const up = () => { touch[name] = false; b.classList.remove('down'); };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
  });

  // --- On the toy track: the car rides on rails, so the loop always works -------------------
  const G = 22;
  function railUpdate(dt, gas, back, want) {
    const r = state.rail;
    let f = track.at(r.s);
    let v = r.v - G * f.T.y * dt; // gravity pulls it down the slopes
    if (gas) v += 5 * dt;
    if (back) v -= 9 * dt;
    v -= v * 0.12 * dt;
    let boosted = false;
    if (r.s > track.boost[0] && r.s < track.boost[1]) { v = Math.max(v, 21); boosted = true; }
    if (r.s > track.loop[0] - 3 && r.s < track.loop[1]) v = Math.max(v, 13); // never too slow for the loop
    v = Math.min(26, Math.max(3, v));
    r.v = v;
    r.s += v * dt;
    // steering only nudges the car a little from side to side
    r.lat += (want * 0.5 - r.lat) * Math.min(1, dt * 3);
    track.tick(dt, boosted);
    if (r.s >= track.length) {
      // off the landing ramp and onto the floor
      f = track.at(track.length);
      state.rail = null;
      camBack();
      state.world = trackTo;
      state.yaw = Math.atan2(-f.T.z, f.T.x);
      state.speed = Math.min(v, 14);
      state.air = false;
      state.vy = 0;
      car.position.copy(f.p).addScaledVector(f.B, r.lat);
      place();
      return;
    }
    f = track.at(r.s);
    car.position.copy(f.p).addScaledVector(f.B, r.lat).addScaledVector(f.U, 0.03);
    car.quaternion.setFromRotationMatrix(basis.makeBasis(f.T, f.U, f.B));
    state.speed = v;
    car.wheels.forEach((w) => (w.rotation.z -= (v * dt) / 0.29));
    front.forEach((w) => (w.rotation.y = want * 0.15));
    // camera: pulled way back at the top of the drop so the height feels big, then closer
    const wantDist = r.s < track.drop[1] ? 34 : r.s < track.loop[1] + 2 ? 26 : r.s < track.spiral[1] ? 21 : 18;
    const off = camera.position.clone().sub(controls.target);
    const L = off.length();
    off.multiplyScalar((L + (wantDist - L) * Math.min(1, dt * 2.6)) / L);
    // the camera swings round behind the car as it drops, so the glowing bed shows across the room,
    // then drifts back out front to watch the rest of the ride (and the drive across the room after)
    if (track.glance && r.s < track.drop[1] + 3) {
      aim.copy(track.glance).sub(car.position).setY(0).normalize();
      aim.set(-aim.x * 0.62, 0.78, -aim.z * 0.62).multiplyScalar(off.length());
      off.lerp(aim, Math.min(1, dt * 2.4));
    } else {
      aim.set(0.12, 0.62, 0.78).normalize().multiplyScalar(off.length());
      off.lerp(aim, Math.min(1, dt * 0.9));
    }
    if (cam.mode !== 'follow') { rig(dt, f.T.x, f.T.z); return; }
    look.copy(car.position);
    look.y += 0.6;
    controls.target.add(look.sub(controls.target).multiplyScalar(Math.min(1, dt * 6)));
    camera.position.copy(controls.target).add(off);
  }

  function update(dt) {
    if (!state.on) { if (track) track.tick(dt, false); return; }
    if (cam.mode === 'free') return; // (the car waits while the free camera flies about)
    if (state.rail) {
      const left = k('a', 'ArrowLeft') || touch.left, right = k('d', 'ArrowRight') || touch.right;
      railUpdate(dt, k('w', 'ArrowUp') || touch.gas, k('s', 'ArrowDown') || touch.brake, (left ? 1 : 0) - (right ? 1 : 0));
      return;
    }
    if (track && state.world === trackFrom && state.speed > 0.5) {
      const e = track.entry(car.position.x, car.position.z, state.yaw);
      if (e) { state.rail = { s: e.s, v: Math.max(state.speed, 5), lat: e.lateral * 0.5 }; toFollow(); return; }
    }
    if (track) track.tick(dt, false);
    // (somewhere the chase camera can't go, like right in front of the printer: Follow till it's clear)
    const holdFollow = !!state.world.followHere?.(car.position.x, car.position.z);
    if (holdFollow && !state.followHeld) { state.followHeld = true; toFollow(); }
    else if (!holdFollow && state.followHeld) { state.followHeld = false; camBack(); }
    // (from the room down onto the board, and back: the world the car is in hands it over)
    const next = state.world.handoff?.(car.position.x, car.position.z);
    if (next) state.world = next;
    state.world.setRef?.(car.position.y - 0.04);
    // while held (the race's start lights, the podium) the controls do nothing and the car brakes
    const free = !state.hold;
    const gas = free && (k('w', 'ArrowUp') || touch.gas);
    const back = free && (k('s', 'ArrowDown') || touch.brake);
    const hand = free && k(' ');
    const left = free && (k('a', 'ArrowLeft') || touch.left), right = free && (k('d', 'ArrowRight') || touch.right);

    const w = state.world, px = car.position.x, pz = car.position.z;
    // on ice the wheels spin and the brakes lock up: it speeds up and slows down more gently
    state.ice = !!w.icy?.(px, pz);
    const traction = state.ice ? 0.6 : 1;
    // the pedals: the throttle eases in so it pulls away smoothly; the brakes bite harder the
    // longer they're held, so a dab slows it a little and a long press stops it short
    state.thr += ((gas ? 1 : 0) - state.thr) * Math.min(1, dt * (gas ? 6 : 14));
    state.brk = back && state.speed > 0.5 ? Math.min(1, state.brk + dt / 0.35) : 0;
    let v = state.speed;
    const sp0 = Math.abs(v);
    // a bit slower on grass than on the road; boost strips (up the jumps' ramps) hold the speed up,
    // and so does the little kick after a long clean drift
    const offRoad = w.offRoad(px, pz);
    const boost = w.boost?.(px, pz, state.yaw);
    if (state.kickT > 0) state.kickT -= dt;
    const kick = state.kickT > 0 && !offRoad ? state.kickV : 0;
    const top = Math.max((offRoad ? MAX * 0.6 : MAX) + kick, boost || 0);
    if (state.air) { /* no grip in the air: keep the speed */ }
    else if (gas && v >= -0.05) {
      const r = Math.min(1, Math.max(0, v) / top);
      v += (ACCEL * state.thr * (1.25 - 0.45 * r * r) + (kick ? 5 : 0)) * dt * traction; // (strong off the line, easing off near top speed)
    } else if (gas) v += BRAKE * dt * traction;
    else if (back) v -= (v > 0 ? BRAKE * (0.55 + 0.8 * state.brk) : ACCEL * 0.7) * dt * traction;
    else v -= Math.sign(v) * Math.min(Math.abs(v), DRAG * dt);
    // the handbrake: through a corner it kicks the tail out (and only scrubs a little speed); in a
    // straight line it's a brake
    const handTurn = hand && Math.abs(state.steer) > 0.3 && sp0 > 4.5;
    if (hand && !state.air) v -= Math.sign(v) * Math.min(Math.abs(v), BRAKE * (handTurn ? 0.22 : 0.8) * dt);
    if (!free && !state.air) v -= Math.sign(v) * Math.min(Math.abs(v), BRAKE * 0.7 * dt);
    if (boost && v > 0.5 && !state.air) v = Math.max(v, boost);
    // over the top speed (down a hill, out of a boost, onto the grass) it eases back down to it
    if (v > top) v = Math.max(top, v - (BRAKE * 0.3 + (v - top) * 1.5) * dt);
    v = Math.max(-REVERSE, v);
    const sp = Math.abs(v);

    // steering: turns in smoothly, lets go quickly (so it straightens up when you let go), works
    // less at a standstill and a little less at top speed (calm, not twitchy), flips in reverse
    const want = (left ? 1 : 0) - (right ? 1 : 0);
    const letGo = want === 0 || Math.sign(want) !== Math.sign(state.steer);
    state.steer += (want - state.steer) * Math.min(1, dt * (letGo ? 13 : 7.5));
    const grip = Math.min(1, sp / 2.5) * (1 - 0.3 * smooth(4, 11, sp));

    // a drift: turning hard at speed (or on the handbrake) the tail steps out and the car turns
    // tighter than it could gripping, losing only a little speed. Hold it through the corner and come
    // out of it without touching anything, and it gets a little kick of speed.
    const turn = Math.abs(state.steer) * sp;
    state.clock = (state.clock || 0) + dt;
    // once it's drifting, the drift holds itself: a light touch of steering into the corner keeps it
    // going at a steady angle (it doesn't need full lock), and letting go eases it out over a moment
    // rather than snapping straight; only a firm steer the other way, or slowing right down, ends it
    const into = state.drift ? state.steer * Math.sign(v) * state.drift : 0; // (steering into the drift: +)
    if (state.air) { /* (a drift carries on over a bump) */ }
    else if (!state.drift) {
      // (on the handbrake it starts at once; just turning hard, once it's been held a moment, so a
      // quick correction at speed doesn't set it off)
      state.hardTurn = turn > 8 && sp > 4.5 ? (state.hardTurn || 0) + dt : 0;
      if (sp > 4.5 && (handTurn || state.hardTurn > 0.3)) {
        state.drift = Math.sign(state.steer * v); state.driftT = 0; state.driftHits = state.bigHits || 0; state.hardTurn = 0; state.grace = HOLD;
        // (back to back with a clean one just before: the combo goes on)
        if (state.clock - (state.cleanAt ?? -9) > COMBO_GAP) state.combo = 0;
      }
    } else {
      state.grace = into > 0.05 ? HOLD : state.grace - dt;
      if (sp < 3.2 || state.grace <= 0 || into < -0.55) {
        // (out of the drift: a long clean one gets the kick, more for a combo)
        if (state.driftT > 0.9 && (state.bigHits || 0) === state.driftHits && v > 0) {
          state.combo = (state.combo || 0) + 1;
          state.cleanAt = state.clock;
          state.kickT = 0.8 + Math.min(0.6, (state.driftT - 0.9) * 0.4);
          state.kickV = Math.min(3.2, 1.2 + state.driftT * 0.5 + 0.3 * (state.combo - 1));
          state.kicks++;
        } else state.combo = 0;
        state.lastDrift = state.driftT;
        state.drift = 0;
        state.exitT = EXIT; // (and it straightens up gently out of it)
      }
    }
    if (state.drift) state.driftT += dt;
    if (state.exitT > 0) state.exitT -= dt;
    const tight = state.drift ? 1 + ((state.ice ? 0.12 : hand ? 0.45 : 0.3) * smooth(0, 0.3, state.driftT)) : 1; // (eases in)
    // (in a drift: at least a steady 55% into the corner while steering into it at all, fading out
    // over the moment after letting go)
    // (and how much it holds follows the corner: more where the road bends on round, less once the
    // car's already pointing round further than the road goes)
    let hold = 0.45;
    if (state.drift && !state.air && w.roadAt) {
      const r = w.roadAt(px, pz);
      if (r) {
        const hx = Math.cos(state.yaw), hz = -Math.sin(state.yaw), fw = (hx * r.tx + hz * r.tz) * Math.sign(v || 1) > 0;
        const tx = fw ? r.ahead[0] : -r.behind[0], tz = fw ? r.ahead[1] : -r.behind[1];
        let d = Math.atan2(-tz, tx) - state.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d)) * Math.sign(v || 1) * state.drift;
        hold = Math.max(0.1, Math.min(0.75, 0.3 + 1.6 * d));
      }
    }
    const steerNow = state.drift && !state.air
      ? state.drift * Math.sign(v) * (into > 0.05 ? Math.max(into, hold) : Math.max(0, hold + into) * Math.max(0, state.grace / HOLD))
      : state.steer;
    state.yaw += steerNow * STEER * grip * Math.sign(v) * dt * tight * (state.air ? 0.35 : 1);

    // the road's helping hand: in a corner, the car is nudged gently round with the road (more the
    // tighter the corner, and the nearer it is to running off the edge), unless you're steering the
    // other way. It only helps: it never steers for you, and lets you leave the road on purpose.
    if (!state.air && v > 3 && w.roadAt) {
      const r = w.roadAt(px, pz);
      if (r) {
        const hx = Math.cos(state.yaw), hz = -Math.sin(state.yaw);
        const along = hx * r.tx + hz * r.tz;
        const e = r.lat / Math.max(0.5, r.hw);
        if (Math.abs(along) > 0.72 && Math.abs(e) < 1.35) {
          const sg = Math.sign(along), edge = smooth(0.5, 1.05, Math.abs(e));
          // along the road, and back in from the edge
          const gx = r.tx * sg - Math.sign(e) * r.nx * 0.3 * edge, gz = r.tz * sg - Math.sign(e) * r.nz * 0.3 * edge;
          let d = Math.atan2(-gz, gx) - state.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          const out = (hx * r.nx + hz * r.nz) * Math.sign(e) > 0; // (heading out over the edge)
          let k = 0.15 + 1.1 * smooth(0.12, 0.45, r.kap) + (out ? 0.9 * edge : 0);
          if (state.steer * d < -0.25) k *= 0.2; // (you're steering the other way: let you)
          if (state.drift) k *= 1.1; // (a drift follows the corner)
          if (state.exitT > 0 && !(state.steer * d < -0.25)) k *= 1 + 1.4 * (state.exitT / EXIT); // (an over-turned exit straightens up)
          if (state.ice) k *= 0.75;
          state.yaw += Math.max(-0.35, Math.min(0.35, d)) * k * Math.min(1, sp / 6) * dt;
        }
      }
    }

    // tyres squeal (smoke and skid marks) when braking hard, or turning hard at speed, and pour
    // out smoke in a drift
    let skid = 0;
    if (!state.air) {
      if ((back && v > 4) || (hand && sp > 3) || (!free && sp > 3)) skid = Math.min(1, sp / 9);
      if (turn > 7.5) skid = Math.max(skid, Math.min(1, (turn - 7.5) / 3));
      if (state.drift) skid = Math.max(skid, 0.75 + 0.25 * Math.min(1, state.driftT));
    }
    state.skid = skid;
    // the drift's look: the body swings into the corner, further than the way the car is going
    let slipGoal = 0;
    if (!state.air && state.drift) slipGoal = state.drift * Math.min(0.42, Math.max(0.24 * Math.min(1, state.grace / HOLD), 0.14 + Math.max(0, Math.abs(steerNow) * sp - 7) * 0.035 + (hand ? 0.12 : 0)));
    else if (!state.air && sp > 4.5 && turn > 7.5) slipGoal = Math.sign(state.steer * v) * 0.12;
    if (state.ice) slipGoal *= 0.5; // (on ice the real slide does most of it)
    state.slip += (slipGoal - state.slip) * Math.min(1, dt * (slipGoal ? 5 : state.exitT > 0 ? 4.5 : 3));
    // which way the car is really going: on the ice it only swings round to where it points slowly,
    // so it slides wide through the curves; in a drift it slides out a little; otherwise it goes
    // where it points
    {
      let d = state.yaw - state.dir;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (state.air) { /* keeps its way */ }
      else if (state.ice) {
        d = Math.max(-0.7, Math.min(0.7, d));
        state.dir = state.yaw - d + d * Math.min(1, dt * 3.2);
        if (Math.abs(d) > 0.12 && sp > 3) state.skid = Math.max(state.skid, Math.min(1, Math.abs(d) * 1.6));
      } else {
        d = Math.max(-0.22, Math.min(0.22, d));
        state.dir = state.yaw - d + d * Math.min(1, dt * (state.drift ? 7 : 25));
      }
    }

    // move, in small steps so it can't skip through a thin rail even at speed on a slow frame,
    // knocking over the little things in its way and sliding along walls
    const c = Math.cos(state.dir), s = -Math.sin(state.dir);
    const dist = v * dt, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.15));
    const sg = Math.sign(v) || 1;
    let hit = null, slow = 0;
    for (let k = 0; k < n; k++) {
      const ox = car.position.x, oz = car.position.z, dx = (c * dist) / n, dz = (s * dist) / n;
      if (w.smash) { const sl = w.smash(ox + dx, oz + dz, c * sg, s * sg, sp); if (sl) { slow += sl; state.smashed++; } }
      const h = moveBy(ox, oz, dx, dz);
      if (h && (!hit || h.cos > hit.cos)) hit = h;
      if (h?.stop) break;
    }
    if (slow) v *= Math.max(0.6, 1 - slow);
    spireNudge();
    if (hit) {
      const cos = hit.cos;
      if (!state.ice || cos > 0.7) state.hits++; // (brushing a snow bank on the ice doesn't count)
      // (in a drift, a light brush along a rail or a wall only trims it; a real knock spoils it)
      const brush = state.drift && !hit.stop && cos < 0.5;
      if (brush) { state.brushes = (state.brushes || 0) + 1; state.driftT *= 0.8; }
      else if (!state.ice || cos > 0.7) state.bigHits = (state.bigHits || 0) + 1;
      if (state.ice) v *= 1 - 0.1 * cos; // (the snow banks catch a slide softly: it carries on, and doesn't spoil the drift)
      else if (hit.stop && cos > 0.8 && !hit.rail) v = Math.abs(v) > 2 ? -v * 0.2 : 0; // bonk
      else if (hit.stop) v *= 0.55;
      else v *= 1 - 0.6 * Math.pow(cos, 1.5);
      // and it turns to run along the wall
      const tl = Math.hypot(hit.tx, hit.tz);
      if (tl > 1e-6 && !(hit.stop && cos > 0.8 && !hit.rail)) {
        let d = Math.atan2(-hit.tz, hit.tx) + (v < 0 ? Math.PI : 0) - state.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 1.75) { state.yaw += d * Math.min(1, dt * (hit.rail ? 12 : 9)); if (!state.ice) state.dir = state.yaw; }
      }
    }
    state.speed = v;
    fly(dt);

    front.forEach((w) => (w.rotation.y = state.steer * 0.45));
    car.wheels.forEach((w) => (w.rotation.z -= (v * dt) / 0.29));

    // camera follows: move the orbit target and the camera together
    fwd.set(c, 0, s);
    if (cam.mode !== 'follow') { rig(dt, c, s); return; }
    look.copy(car.position).addScaledVector(fwd, Math.min(3, Math.abs(v) * 0.25) * Math.sign(v));
    look.y += 0.6;
    const delta = look.sub(controls.target).multiplyScalar(Math.min(1, dt * 5));
    controls.target.add(delta);
    camera.position.add(delta);
  }

  return { update, setOn, get on() { return state.on; }, get speed() { return state.speed; }, get throttle() { return state.on && !state.rail ? state.thr : 0; }, get railSpeed() { return state.rail ? state.rail.v : 0; }, get onTrack() { return !!state.rail; }, get world() { return state.world; }, get air() { return state.air; }, get maxAir() { return state.maxAir; }, get skid() { return state.on && !state.rail ? state.skid : 0; }, get landings() { return state.landings; }, get slip() { if (!state.on || state.rail) return 0; const d = state.yaw - state.dir; return state.slip + Math.atan2(Math.sin(d), Math.cos(d)); }, get ice() { return state.on && !state.rail && state.ice; }, get hits() { return state.hits; }, get smashed() { return state.smashed; }, get drifting() { return !!state.drift && !state.rail; }, get driftT() { return state.drift ? state.driftT : 0; }, get combo() { return state.combo || 0; }, get bigHits() { return state.bigHits || 0; }, get brushes() { return state.brushes || 0; }, get kicks() { return state.kicks; }, get kick() { return state.kickT > 0 ? state.kickT : 0; }, get bounces() { return state.bounces; }, get gusts() { return state.gusts || 0; }, get hold() { return state.hold; }, set hold(h) { state.hold = h; }, teleport, get cam() { return cam.mode; }, cycleCam, setCam, dropAt };
}
