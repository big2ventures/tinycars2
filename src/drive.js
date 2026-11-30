import * as THREE from 'three';
import { heightAt, nearestRoad, tileAt, SIZE, pond, sea, seaDist, deckAt, JUMP, BRIDGE, ridgeBlocks, ridgeEdge, drift, summit, cave, caveNear, BACK_Z, desert, inIsland, canyon, bypass, CJUMP, inCanyon, canyonBlocks, canyonHard, desertUp, nearestRoadAll, nearestSkyRoad, SJUMP, SKY, skyBlocks, skyEdge, KICK, kickAt } from './terrain.js';
import { mountainBlocks } from './mountain.js';

// Drive mode: arcade handling for the little orange car, with keyboard and touch controls.
// The camera keeps its orbit angle and simply follows the car, so you still look into
// the mountain's cutaway while you drive through the tunnel. Two other cameras can be switched
// to (V): a chase camera behind the car, like in most car games, and one from the side.

const MAX = 11, REVERSE = 4.5, ACCEL = 9, BRAKE = 18, DRAG = 2.2, STEER = 2.3, CAR_R = 0.75;

// A "world" tells drive mode where the ground is and what's in the way.
// The board world is the diorama; the desk has its own (desk.js).
// a jump's own frame: s along it from the lip (the ramp is before 0), t across it
const JUMPS = [
  { ox: JUMP.lip, oz: JUMP.z, ux: 1, uz: 0, up0: JUMP.up0 - JUMP.lip, land: JUMP.land - JUMP.lip, down1: JUMP.down1 - JUMP.lip, boost: JUMP.boost, get y() { return JUMP.y; }, get yaw() { return JUMP.yaw; } },
  CJUMP,
  SJUMP,
  KICK, // (the snow road's little ski jump)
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
  const ground = (x, z) => {
    const c = inCave(x, z);
    if (c) return c.p.y;
    const p = deckAt(x, z);
    return p && onDeck(p, x, z) ? p.y : heightAt(x, z) + kickAt(x, z);
  };
  const pillars = BRIDGE.pillars || [];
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
    inCave,
    blocked(x, z) {
      const c = inCave(x, z);
      if (c) return c.d > c.p.hw - 0.12;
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
      if (skyBlocks(x, z)) return true; // the Sky Fair's fences
      for (const [tx, tz, tr] of footprints) {
        const dx = x - tx, dz = z - tz, r = tr * 0.8 + CAR_R * 0.7;
        if (dx * dx + dz * dz < r * r) return true;
      }
      return false;
    },
    // never to be crossed, even by a car that's got stuck inside something: off the board, into
    // Lantern Ridge's mountainside, or further out from its roads' edges (only back towards them)
    hard: (x, z, ox, oz) => {
      const c = inCave(x, z);
      if (c) return c.d > c.p.hw + 0.5 && c.d >= (inCave(ox, oz)?.d ?? 0);
      if (!onLand(x, z) || ridgeBlocks(x, z, true) || canyonHard(x, z, ox, oz)) return true;
      const e = ridgeEdge(x, z);
      if (e > 0 && e >= ridgeEdge(ox, oz)) return true;
      const k = skyEdge(x, z);
      return k > 0 && k >= skyEdge(ox, oz);
    },
    offRoad: (x, z) => !inCave(x, z) && nearestRoadAll(x, z).d > 1.3,
    slippery: (x, z) => { if (x > SKY.x0 - 0.5 && nearestRoadAll(x, z).road.name?.startsWith('sky')) return true; if (inCanyon(x, z)) { const r = nearestRoad(x, z).road; return r === canyon || r === bypass; } if ((x > 12 && !inIsland(x, z)) || z > 6) return false; if (inCave(x, z)) return true; const r = nearestRoad(x, z).road; return r === drift || r === summit || r === cave || r === desert || r === desertUp; },
    // the desert canyon's sand and dirt: dust flies up off the tyres
    dusty: (x, z) => inCanyon(x, z) && x > 36.4,
    // the snow road is icy: the car slides wide of where it's pointing
    icy: (x, z) => { if (x > -3 || z > BACK_Z || inCave(x, z)) return false; const n = nearestRoad(x, z); return n.road === summit && !!n.p.snow; },
    // the two jumps (the raceway's over the creek and the canyon's over the gap) are the only places
    // the car leaves the ground; everywhere else it hugs the hills
    air: (x, z) => JUMPS.some((j) => { const [s, t] = jl(j, x, z); return s > -0.5 && s < j.land && Math.abs(t) < 2.4; }),
    // driving off a lip: from the ramp, forwards over the gap (not off its sides, not backwards)
    launch: (fromX, fromZ, x, z) => JUMPS.some((j) => { const [s, t] = jl(j, x, z); return jl(j, fromX, fromZ)[0] < 0.05 && s > 0 && s < j.land && Math.abs(t) < 2.4; }),
    airYaw: (x, z) => { for (const j of JUMPS) { const [s, t] = jl(j, x, z); if (s > -0.5 && s < j.down1 && Math.abs(t) < 3.5) return j.yaw; } return undefined; },
    // the boost strips up the jumps' ramps (and over the canyon's gap, so the car isn't slowed to its
    // top speed in the air and always makes the landing)
    boost: (x, z) => { for (const j of JUMPS) { const [s, t] = jl(j, x, z); if (s > j.up0 - 1.5 && s < (j.gapBoost ? j.land : 0) && Math.abs(t) < 2 && ref > j.y - 2.5) return j.boost; } return 0; },
    // the Sky Fair's cloud sea is bouncy: a car that falls into it springs back out, and is put back
    // on the jump's run-up (the only place it can leave the road)
    // (anywhere in the column well below the road: the cloud, or an island's rocky side)
    cloud: (x, z) => x > SKY.x0 + 0.6 && heightAt(x, z) < nearestSkyRoad(x, z).p.y - 0.7,
    rescue: () => SJUMP.back,
    nearest(x, z) {
      const c = inCave(x, z);
      if (c) return { x: c.p.x, z: c.p.z, y: c.p.y, yaw: Math.atan2(-c.p.tz, c.p.tx) };
      let { p, road: r, i } = nearestRoadAll(x, z);
      if (p.gap || p.deck === 'ramp') { while (i > 0 && (r[i].gap || r[i].deck)) i--; p = r[i]; } // (never back over a jump's gap: before its ramp)
      return { x: p.x, z: p.z, y: p.y, yaw: Math.atan2(-p.tz, p.tx) };
    },
  };
}

export function createDrive({ car, camera, controls, world: startWorld, track = null, trackFrom = null, trackTo = null }) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false };
  const state = { on: false, speed: 0, yaw: car.rotation.y, dir: car.rotation.y, ice: false, steer: 0, world: startWorld, rail: null, vy: 0, air: false, airTime: 0, maxAir: 0, hold: false, skid: 0, landings: 0, slip: 0, hits: 0, bounces: 0, rescue: 0 };
  const basis = new THREE.Matrix4();
  const fwd = new THREE.Vector3();
  const look = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const front = car.wheels.filter((w) => w.position.x > 0);
  // the other cameras: 'chase' trails behind the car and a little above it, looking down the road
  // ahead (like in most car games), 'side' rides alongside it
  const CAMS = ['follow', 'chase', 'side'];
  const cam = { mode: 'follow', f: new THREE.Vector3(1, 0, 0), pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 1, fresh: true };
  const want3 = new THREE.Vector3(), right = new THREE.Vector3();
  function rig(dt, hx, hz) {
    const L = Math.hypot(hx, hz);
    if (L > 0.3) cam.f.lerp(want3.set(hx / L, 0, hz / L), cam.fresh ? 1 : Math.min(1, dt * 3)).normalize(); // (straight up or down in the loop: keep the last heading)
    const f = cam.f, p = car.position;
    if (cam.mode === 'chase') {
      // low enough to stay under the tunnel's ceiling, high enough to see over the car
      want3.copy(p).addScaledVector(f, -7); want3.y += 2.9;
      look.copy(p).addScaledVector(f, 3.5); look.y += 0.9;
    } else {
      // stay on the side facing the room (towards +z), where nothing is in the way
      right.set(-f.z, 0, f.x);
      if (cam.side * right.z < -0.35) cam.side = -cam.side;
      want3.copy(p).addScaledVector(right, cam.side * 9).addScaledVector(f, -1); want3.y += 2.6;
      look.copy(p).addScaledVector(f, 1); look.y += 0.6;
    }
    if (cam.fresh) { cam.pos.copy(camera.position); cam.look.copy(controls.target); cam.fresh = false; }
    cam.pos.lerp(want3, Math.min(1, dt * 5)); cam.look.lerp(look, Math.min(1, dt * 6));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    controls.target.copy(cam.look);
  }
  // On the toy track the camera always switches to Follow (it frames the drop, the loop and the
  // spiral best), and goes back to whichever camera you had once the car is off the landing ramp
  function toFollow() {
    cam.before = cam.mode;
    if (cam.mode === 'follow') return;
    cam.mode = 'follow';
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
  function cycleCam() {
    cam.mode = CAMS[(CAMS.indexOf(cam.mode) + 1) % CAMS.length];
    cam.fresh = true;
    controls.enabled = cam.mode === 'follow';
    if (cam.mode === 'follow') { controls.target.copy(car.position); controls.target.y += 0.6; }
  }
  car.rotation.order = 'YXZ'; // so rotation.y is always the heading

  // a spot is blocked if the world says so, or if the ground under the car would jump up or
  // down too much (a step, a table edge, the side of a ramp or a bridge)
  const blocked = (x, z) => {
    const w = state.world;
    if (w.blocked(x, z)) return true;
    if (state.air) return false; // in the air: steps and slopes below don't matter
    const here = w.ground(car.position.x, car.position.z);
    for (const [dx, dz] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) {
      const d = w.ground(x + dx, z + dz) - here;
      // the one drop you may drive off: over the jump's lip, at speed
      if (d < -0.45 && state.speed > 5 && w.launch?.(car.position.x, car.position.z, x + dx, z + dz)) continue;
      // (and over the edge into the Sky Fair's bouncy cloud: it falls, springs back and is put back)
      if (d < -0.45 && w.cloud?.(x + dx, z + dz)) continue;
      if (Math.abs(d) > 0.45) return true;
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
      const aim = w.airYaw?.(x, z);
      if (aim !== undefined) { const d = Math.atan2(Math.sin(aim - state.yaw), Math.cos(aim - state.yaw)); state.yaw += d * Math.min(1, dt * 3); }
      // ease the nose down a little while flying
      car.rotation.z += (Math.max(-0.35, Math.atan2(state.vy, Math.max(4, Math.abs(state.speed))) * 0.5) - car.rotation.z) * Math.min(1, dt * 3);
      car.rotation.y = state.yaw + state.slip;
      return;
    }
    if (was - ground > 0.45 && w.cloud?.(x, z)) { state.air = true; state.airTime = 0; state.vy = Math.min(0, state.vy); return; }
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
    state.air = false;
    state.vy = 0;
    place();
  }

  // keepCamera: the camera is already where it should be (after the printer intro)
  function setOn(on, { world, keepCamera = false } = {}) {
    if (world) state.world = world;
    if (state.rail) { state.rail = null; car.rotation.set(0, state.yaw, 0); camBack(); }
    state.on = on;
    state.hold = false;
    state.yaw = car.rotation.y - state.slip;
    state.dir = state.yaw;
    state.slip = 0;
    state.speed = 0;
    state.steer = 0;
    state.air = false;
    state.vy = 0;
    state.rescue = 0;
    document.body.classList.toggle('driving', on);
    controls.enabled = !on || cam.mode === 'follow';
    cam.fresh = true;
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

  // a glancing hit on a wall or a tunnel mouth: slide off along it and turn with it a little,
  // instead of stopping dead
  // On Lantern Ridge's guard rails it slides along even when it hits them nearly head-on (and
  // turns to follow them), so you never get wedged against a rail in a hairpin.
  const TURNS = [0.3, -0.3, 0.6, -0.6], RAIL_TURNS = [0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3];
  function glance(ox, oz, step) {
    const rail = state.world.slippery?.(ox, oz);
    if (rail && Math.abs(step) < 0.05) step = 0.05 * Math.sign(step || 1); // (pushing on it from a standstill)
    for (const turn of rail ? RAIL_TURNS : TURNS) {
      const a = state.yaw + turn, gx = ox + Math.cos(a) * step * 0.8, gz = oz - Math.sin(a) * step * 0.8;
      if (!blocked(gx, gz)) {
        car.position.x = gx;
        car.position.z = gz;
        state.yaw += Math.sign(turn) * (Math.abs(turn) > 0.7 ? 0.1 : 0.05);
        state.dir = state.yaw; // (it follows the bank, even on ice)
        return true;
      }
    }
    return false;
  }

  const k = (...names) => names.some((n) => keys.has(n));
  window.addEventListener('keydown', (e) => {
    if (!state.on) return;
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
    state.world.setRef?.(car.position.y - 0.04);
    // while held (the race's start lights, the podium) the controls do nothing and the car brakes
    const free = !state.hold;
    const gas = free && (k('w', 'ArrowUp') || touch.gas);
    const back = free && (k('s', 'ArrowDown') || touch.brake);
    const hand = free && k(' ');
    const left = free && (k('a', 'ArrowLeft') || touch.left), right = free && (k('d', 'ArrowRight') || touch.right);

    // on ice the wheels spin and the brakes lock up: it speeds up and slows down more gently
    state.ice = !!state.world.icy?.(car.position.x, car.position.z);
    const traction = state.ice ? 0.6 : 1;
    // throttle, brakes and reverse
    let v = state.speed;
    if (state.air) { /* no grip in the air: keep the speed */ }
    else if (gas) v += (v < 0 ? BRAKE : ACCEL) * dt * traction;
    else if (back) v -= (v > 0 ? BRAKE : ACCEL * 0.7) * dt * traction;
    else v -= Math.sign(v) * Math.min(Math.abs(v), DRAG * dt);
    if (hand) v -= Math.sign(v) * Math.min(Math.abs(v), BRAKE * 0.8 * dt);
    if (!free && !state.air) v -= Math.sign(v) * Math.min(Math.abs(v), BRAKE * 0.7 * dt);
    // boost strips (up the raceway's jump) hold the speed up
    const boost = state.world.boost?.(car.position.x, car.position.z);
    if (boost && v > 0.5 && !state.air) v = Math.max(v, boost);
    // a bit slower on grass than on the road
    const offRoad = state.world.offRoad(car.position.x, car.position.z);
    const top = Math.max(offRoad ? MAX * 0.6 : MAX, boost || 0);
    if (v > top) v = Math.max(top, v - BRAKE * 0.5 * dt);
    v = Math.max(-REVERSE, v);

    // steering: eases in, works less at a standstill, flips in reverse
    const want = (left ? 1 : 0) - (right ? 1 : 0);
    state.steer += (want - state.steer) * Math.min(1, dt * 8);
    const grip = Math.min(1, Math.abs(v) / 3) * (1 - Math.min(0.35, Math.abs(v) / 40));
    state.yaw += state.steer * STEER * grip * Math.sign(v) * dt * (hand ? 1.5 : 1) * (state.air ? 0.35 : 1);
    // tyres squeal (smoke and skid marks) when braking hard, or turning hard at speed
    const sp = Math.abs(v);
    let skid = 0;
    if (!state.air) {
      if ((back && v > 4) || (hand && sp > 3) || (!free && sp > 3)) skid = Math.min(1, sp / 9);
      const turn = Math.abs(state.steer) * sp;
      if (turn > 7.5) skid = Math.max(skid, Math.min(1, (turn - 7.5) / 3));
    }
    state.skid = skid;
    // a drift: turning hard at speed (or on the handbrake) the tail steps out, so the body points
    // further into the corner than the way the car is going. It's only for the look (and the drift
    // score): the car still goes where it's steered.
    let slipGoal = 0;
    if (!state.air && sp > 4.5) {
      const turn = Math.abs(state.steer) * sp;
      if (turn > 7.5 || (hand && Math.abs(state.steer) > 0.3)) slipGoal = Math.sign(state.steer * v) * Math.min(0.5, 0.18 + Math.max(0, turn - 7.5) * 0.05 + (hand ? 0.2 : 0));
    }
    if (state.ice) slipGoal *= 0.5; // (on ice the real slide does most of it)
    state.slip += (slipGoal - state.slip) * Math.min(1, dt * (slipGoal ? 5 : 3));
    // which way the car is really going: off the ice, where it points; on the ice it only swings
    // round to where it points slowly, so it slides wide through the curves
    if (state.ice && !state.air) {
      let d = state.yaw - state.dir;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      d = Math.max(-0.7, Math.min(0.7, d));
      state.dir = state.yaw - d + d * Math.min(1, dt * 3.2);
      if (Math.abs(d) > 0.12 && sp > 3) state.skid = Math.max(state.skid, Math.min(1, Math.abs(d) * 1.6));
    } else state.dir = state.yaw;

    // move, sliding along walls if the way ahead is blocked
    const c = Math.cos(state.dir), s = -Math.sin(state.dir);
    const nx = car.position.x + c * v * dt, nz = car.position.z + s * v * dt;
    const ox = car.position.x, oz = car.position.z;
    if (!blocked(nx, nz) || (blocked(ox, oz) && !state.world.hard?.(nx, nz, ox, oz))) car.position.set(nx, car.position.y, nz); // (if stuck inside something, let it drive out, but never off the board or into the mountain)
    else if (!glance(ox, oz, v * dt)) {
      state.hits++;
      if (!blocked(nx, oz)) { car.position.x = nx; v *= 0.85; }
      else if (!blocked(ox, nz)) { car.position.z = nz; v *= 0.85; }
      else v = -v * 0.25; // bonk
    } else if (state.ice) v *= 0.97; // (the snow banks catch a slide softly: it carries on, and doesn't spoil the drift)
    else { v *= 0.9; state.hits++; }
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

  return { update, setOn, get on() { return state.on; }, get speed() { return state.speed; }, get onTrack() { return !!state.rail; }, get world() { return state.world; }, get air() { return state.air; }, get maxAir() { return state.maxAir; }, get skid() { return state.on && !state.rail ? state.skid : 0; }, get landings() { return state.landings; }, get slip() { if (!state.on || state.rail) return 0; const d = state.yaw - state.dir; return state.slip + Math.atan2(Math.sin(d), Math.cos(d)); }, get ice() { return state.on && !state.rail && state.ice; }, get hits() { return state.hits; }, get bounces() { return state.bounces; }, get hold() { return state.hold; }, set hold(h) { state.hold = h; }, teleport, get cam() { return cam.mode; }, cycleCam };
}
