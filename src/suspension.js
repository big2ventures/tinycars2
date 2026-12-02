// Suspension: the body rides on springs over the wheels. It's only for the look: the driving
// (drive.js) still moves the car as before, and this works out from how the car moves what the
// body would do on soft springs: it leans out of corners, squats when you put your foot down,
// dips its nose when you brake, and bounces on landings, kerbs and bumps in the road. The
// wheels stay down on the road while the body moves over them, so each one squashes up into
// its arch or drops out of it on its own.
//
// The car (the holder that drive.js moves) carries the body model (holder.userData.model), and
// the wheels are the model's children: the model gets the heave, pitch and roll, and each wheel
// is moved the other way by as much as the body moved over it (within its travel).

// a damped spring: x is where it is, v how fast it's going, k how stiff, c how damped
const spring = (k, c) => ({ x: 0, v: 0, k, c });
function stepSpring(s, goal, dt) {
  s.v += (-(s.x - goal) * s.k - s.v * s.c) * dt;
  s.x += s.v * dt;
}

export function createSuspension({ car, drive }) {
  // (soft and bouncy, like a toy on springs, and settling within about a second)
  const heave = spring(260, 11), pitch = spring(190, 8.5), roll = spring(170, 8);
  let lastSpeed = 0, lastYaw = null, lastVy = 0, lastY = null, wasAir = false, hits = 0, lastHits = -1, knockT = 0;
  const TRAVEL = 0.085; // (how far a wheel can go up into its arch or drop out of it)
  const rest = new WeakMap(); // (each wheel's resting height on the model)

  function settle() {
    heave.x = heave.v = pitch.x = pitch.v = roll.x = roll.v = 0;
    lastYaw = lastY = null; lastSpeed = 0; lastVy = 0; wasAir = false;
    apply(true);
  }

  // the body's pose on the springs, and each wheel back down by as much as the body moved over it
  function apply(zero = false) {
    const m = car.userData.model;
    if (!m) return;
    const h = zero ? 0 : heave.x, p = zero ? 0 : pitch.x, r = zero ? 0 : roll.x;
    m.position.y = h;
    m.rotation.set(r, 0, p);
    for (const w of car.wheels) {
      if (!rest.has(w)) rest.set(w, w.position.y);
      // how far up the body moved at this wheel (+x is forward, +z is the car's right side)
      const dy = h + Math.sin(p) * w.position.x - Math.sin(r) * w.position.z;
      w.position.y = rest.get(w) - Math.max(-TRAVEL, Math.min(TRAVEL, dy));
    }
  }

  // one step, after drive.js has moved the car (dt in seconds)
  function tick(dt, driving = true) {
    if (!(dt > 0)) return;
    if (!drive.on || !driving) {
      // (parked, or being shown off: the springs settle)
      stepSpring(heave, 0, dt); stepSpring(pitch, 0, dt); stepSpring(roll, 0, dt);
      lastYaw = null; lastY = null; lastSpeed = drive.speed || 0;
      apply();
      return;
    }
    const speed = drive.onTrack ? drive.railSpeed : drive.speed;
    const yaw = car.rotation.y, y = car.position.y;
    // how hard it's speeding up or slowing down, and how hard it's turning (the push sideways)
    const accel = Math.max(-40, Math.min(40, (speed - lastSpeed) / dt));
    let turn = 0;
    if (lastYaw !== null) { const d = Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)); turn = d / dt; }
    const side = Math.max(-30, Math.min(30, turn * speed));
    if (lastY !== null && Math.abs(y - lastY) > 1.5) lastY = null; // (put somewhere else: no jolt from that)
    const vy = lastY === null ? 0 : (y - lastY) / dt;
    // a bump into a wall or a fence: a jolt into the springs
    knockT -= dt;
    if (drive.hits !== lastHits) { if (lastHits >= 0 && knockT <= 0 && Math.abs(speed) > 2) { kick(Math.min(1.5, 0.4 + Math.abs(speed) * 0.06)); knockT = 0.35; } lastHits = drive.hits; }
    lastSpeed = speed; lastYaw = yaw; lastY = y;

    const air = drive.air;
    if (air) {
      // in the air the wheels hang down and the body floats level on its springs
      stepSpring(heave, 0.03, dt); stepSpring(pitch, 0, dt); stepSpring(roll, 0, dt);
    } else {
      // squat on the gas, nose down on the brakes (a sharp drop in speed: a hit, a nose-dive)
      stepSpring(pitch, Math.max(-0.09, Math.min(0.07, accel * 0.0042)), dt);
      // lean out of the corner (more when it's drifting)
      stepSpring(roll, Math.max(-0.11, Math.min(0.11, side * (drive.drifting ? 0.0062 : 0.005))), dt);
      stepSpring(heave, 0, dt);
      // bumps: when the road's rise or fall changes suddenly, the body carries on and the springs catch it
      const jolt = (vy - lastVy);
      if (!wasAir && Math.abs(jolt) > 0.6) heave.v -= Math.max(-2.2, Math.min(2.2, jolt * 0.22));
      // a landing: the body keeps falling into the springs, then bounces back up
      if (wasAir) {
        const fall = Math.min(14, Math.max(2, -lastVy));
        heave.v -= fall * 0.4; pitch.v -= fall * 0.04; hits++;
      }
    }
    lastVy = air ? Math.min(lastVy, vy) : vy;
    if (air && !wasAir) lastVy = vy;
    wasAir = air;
    // (bump stops: the body can't sink further than the springs go)
    if (heave.x < -0.1) { heave.x = -0.1; heave.v = Math.max(0, heave.v) * 0.3 + Math.abs(heave.v) * 0.25; }
    if (heave.x > 0.07) { heave.x = 0.07; heave.v = Math.min(0, heave.v); }
    apply();
  }

  // a knock from outside (a crash into a wall, a breakable): a jolt into the springs
  function kick(strength = 1) {
    heave.v -= 0.5 * strength;
    pitch.v -= 0.6 * strength;
  }

  return { tick, settle, kick, get heave() { return heave.x; }, get pitch() { return pitch.x; }, get roll() { return roll.x; }, get landings() { return hits; } };
}
