import { track } from './terrain.js';

// The race at Hilltop Raceway. The blue race car waits on the grid just before the arch. Drive up
// to it and the start lights count down 3, 2, 1, GO; then it's one lap against the blue car, with
// a lap timer. Crossing the line again ends it: confetti, fireworks and a little podium, then the
// exit lane (or go round again: the blue car comes back to the grid after a cool-down lap).

const N = track.length, DS = 0.104;
const LANE = 0.85; // the two grid slots: you on the left, the blue car on the right
const wrapI = (i) => ((i % N) + N) % N;
const diff = (a, b) => { let d = wrapI(a - b); if (d > N / 2) d -= N; return d; }; // a - b along the loop
const fmt = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2); };
const smooth = (t) => t * t * (3 - 2 * t);
// the blue car's pace (a share of the ideal line's speed) and how much it gives and takes when
// you're behind or ahead (per unit of gap)
const TUNE = { base: 0.955, band: 0.006, lo: 0.94, hi: 1.03 };

export function createRace({ race, startLights, blue, purple, car, drive, board, fx, showToast }) {
  const { start, pace } = race;
  const GRID = wrapI(start - 15); // 1.5 units behind the line
  const el = {
    hud: document.getElementById('race'), time: document.getElementById('race-time'), pos: document.getElementById('race-pos'),
    count: document.getElementById('race-count'), podium: document.getElementById('podium'),
  };
  let best = null;
  try { best = Number(localStorage.getItem('tinycars.best')) || null; } catch { /* private mode: no best time */ }

  // the blue car: always driven from here, so it never jumps about. It waits on the grid, races,
  // does a slow cool-down lap and stops on the grid again.
  const B = { s: GRID, prog: 0, v: 0, lane: LANE, mode: 'wait', spin: 0, done: null };
  blue.ctrl = 'race';
  const blueSolid = { x: 0, z: 0, r: 1.05, solid: true }, purpleSolid = { x: 0, z: 0, r: 1.05, solid: false };
  board.movers.push(blueSolid, purpleSolid);
  // the purple car pulls over onto the grass while you race (somewhere flat and out of the way),
  // then pulls back on
  const Pp = { mode: 'lap', t: 0, s: 0 };
  const SIDE = track.width / 2 + 1.1;
  const quiet = (s) => {
    for (let k = -20; k <= 40; k++) { const q = track[wrapI(Math.floor(s) + k)]; if (q.deck || q.gap || q.bk) return false; }
    if (Math.abs(diff(Math.floor(s), start)) < 80) return false; // and not by the start line
    // with room on the verge: nothing in the way where it stops, or on the way there
    for (let k = 15; k <= 55; k += 5) {
      const p = track[wrapI(Math.floor(s) + k)];
      for (const f of [0.6, 1, 1.35]) if (board.blocked(p.x + p.nx * SIDE * f, p.z + p.nz * SIDE * f)) return false;
    }
    return true;
  };

  let state = 'idle', t0 = 0, clock = 0, cd = 0, armed = true;
  const me = { i: 0, prog: 0, offFor: 0, from: null };

  // where the player is along the track: a local search from last time, so the figure-eight's
  // crossing never confuses it
  function follow() {
    const { x, z } = car.position;
    let bi = me.i, bd = Infinity;
    for (let k = -20; k <= 60; k++) {
      const i = wrapI(me.i + k), p = track[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) { bd = d; bi = i; }
    }
    if (bd < 49) { me.prog += diff(bi, me.i); me.i = bi; }
    return Math.sqrt(bd);
  }
  const latOf = (i) => { const p = track[i]; return (car.position.x - p.x) * p.nx + (car.position.z - p.z) * p.nz; };
  const nearestAll = () => {
    const { x, z } = car.position;
    let bi = 0, bd = Infinity;
    track.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } });
    return { i: bi, d: Math.sqrt(bd) };
  };

  function showCount(text, cls = '') {
    el.count.textContent = text;
    el.count.className = cls;
    void el.count.offsetWidth; // restart the pop animation
    el.count.classList.add('pop');
  }

  function begin() {
    state = 'grid';
    cd = 0;
    drive.hold = true;
    me.from = { x: car.position.x, z: car.position.z, yaw: car.rotation.y };
    el.hud.hidden = false;
    el.podium.hidden = true;
    el.time.textContent = fmt(0);
    el.pos.textContent = '';
    startLights(0);
    if (Pp.mode === 'lap') Pp.mode = 'park';
  }
  function cancel(msg) {
    state = 'idle';
    armed = false;
    drive.hold = false;
    el.hud.hidden = true;
    startLights(0);
    toCool();
    purpleOut();
    if (msg) showToast(msg, 2600);
  }

  function finish() {
    state = 'podium';
    cd = 0;
    drive.hold = true;
    const time = clock - t0, won = !B.done;
    const newBest = best === null || time < best;
    if (newBest) { best = time; try { localStorage.setItem('tinycars.best', String(time)); } catch { /* fine */ } }
    el.time.textContent = fmt(time);
    const vs = !B.done ? 'Blue was behind you' : time - B.done < 0.05 ? 'Photo finish!' : 'Blue was ' + (time - B.done).toFixed(2) + 's ahead';
    el.podium.innerHTML = `
      <div class="podium-title">${won ? 'You win!' : 'So close!'}</div>
      <div class="steps">
        <div class="step second"><span class="who ${won ? 'blue' : 'you'}">${won ? 'Blue' : 'You'}</span><b>2</b></div>
        <div class="step first"><span class="who ${won ? 'you' : 'blue'}">${won ? 'You' : 'Blue'}</span><b>1</b></div>
      </div>
      <div class="podium-time">Your lap <strong>${fmt(time)}</strong></div>
      <div class="podium-sub">${vs} · ${newBest ? 'New best time!' : 'Best ' + fmt(best)}</div>`;
    el.podium.hidden = false;
    el.podium.classList.remove('show');
    void el.podium.offsetWidth;
    el.podium.classList.add('show');
    showCount(won ? '1st' : '2nd', won ? 'gold' : 'silver');
    // the celebration
    const p = car.position;
    fx.confettiBurst(p.x, p.y + 2.6, p.z, won ? 200 : 120);
    const g = track[start];
    const spots = [[-3, -4], [3, -5], [0, -6.5], [-5, 3], [5, 4], [1, 6]];
    spots.slice(0, won ? 6 : 3).forEach(([a, b], k) => fx.firework(g.x + a, g.y + 1, g.z + b, k * 0.35));
  }

  function toCool() { if (B.mode === 'race') { B.mode = 'cool'; B.prog = 0; } }
  function tickBlue(dt) {
    let target = 0, want = LANE;
    const i = Math.floor(B.s);
    if (B.mode === 'wait') B.s = GRID;
    else if (B.mode === 'race') {
      if (B.prog >= N) { B.done = clock - t0; toCool(); }
      // rubber band: a little quicker when you're ahead, a little easier when you're far behind
      const gap = (me.prog - B.prog) * DS; // + when you're ahead
      target = pace[wrapI(i)] * TUNE.base * Math.max(TUNE.lo, Math.min(TUNE.hi, 1 + gap * TUNE.band));
    } else if (B.mode === 'cool') {
      target = pace[wrapI(i)] * 0.85; // a cool-down lap, back round to the grid
      if (B.prog > 30 && diff(GRID, i) > 0 && diff(GRID, i) * DS < 9) B.mode = 'return';
    } else if (B.mode === 'return') {
      const left = Math.max(0, diff(GRID, B.s) * DS);
      target = Math.min(7, Math.sqrt(2 * 3.5 * left));
      // the lights are already counting down: hurry onto the grid (still braking in time)
      if (state === 'grid') target = Math.min(Math.sqrt(2 * 13 * left), Math.max(target, (left / Math.max(0.3, 2.9 - cd)) * 1.3));
      if (left < 0.03) { B.mode = 'wait'; B.s = GRID; }
    }
    if (B.mode !== 'wait' && drive.on) {
      // don't drive through the player: move over to the other side, or ease off behind them
      const ahead = diff(me.i, i) * DS, lat = latOf(me.i);
      if (ahead > -1.5 && ahead < 4 && Math.abs(lat) < 3) {
        want = lat > 0 ? -LANE - 0.3 : LANE + 0.3;
        if (ahead > 0 && ahead < 2.4 && Math.abs(lat - B.lane) < 0.95) target = Math.min(target, Math.max(0, drive.speed * 0.9));
      }
    }
    B.lane += Math.sign(want - B.lane) * Math.min(Math.abs(want - B.lane), dt * 1.6);
    B.v += Math.sign(target - B.v) * Math.min(Math.abs(target - B.v), dt * (target < B.v ? 14 : 8));
    const ds = (B.v * dt) / DS;
    B.s = (B.s + ds) % N;
    B.prog += ds;
    B.spin += B.v * dt * 3.4;
    blue.put(B.s, B.lane, B.spin);
    blueSolid.x = blue.mesh.position.x;
    blueSolid.z = blue.mesh.position.z;
  }

  // the purple car: off the track when a race starts, back on after it
  function purpleOut() {
    if (Pp.mode === 'park') { purple.release(clock, Pp.s); purple.s = Pp.s; Pp.mode = 'lap'; }
    else if (Pp.mode === 'in' || Pp.mode === 'parked') { Pp.mode = 'leave'; Pp.t = 0; }
  }
  // where it is at sample s, a share e of the way from its lane to the verge
  function purpleAt(s, e, spin) {
    purple.put(s, purple.lane + (SIDE - purple.lane) * e, spin);
    const pos = purple.mesh.position;
    if (e > 0) pos.y += (board.ground(pos.x, pos.z) + 0.045 - pos.y) * Math.min(1, e * 1.5);
    purple.mesh.rotation.y += Math.sin(e * Math.PI) * 0.35; // turn off and back on
  }
  // the quiet spots, worked out once (every half unit round the track)
  const QUIET = [];
  for (let i = 0; i < N; i += 5) if (quiet(i)) QUIET.push(i);
  function tickPurple(dt, t) {
    if (Pp.mode === 'park') {
      // hurry on to the next quiet spot (it's usually there before the lights go green), then pull over
      if (!purple.ctrl) { purple.ctrl = 'race'; Pp.s = purple.s; Pp.to = QUIET.find((i) => diff(i, Pp.s) > 0) ?? QUIET[0]; }
      const left = diff(Pp.to, Pp.s) * DS;
      Pp.s += (Math.min(11, Math.max(5.6, left / 2)) * dt) / DS;
      purpleAt(Pp.s, 0, Pp.s * 0.35);
      if (left < 0.2) { Pp.mode = 'in'; Pp.t = 0; }
    } else if (Pp.mode === 'in') {
      Pp.t = Math.min(1, Pp.t + dt / 1.4);
      Pp.s += (5.6 * (1 - Pp.t) * dt) / DS;
      purpleAt(Pp.s, smooth(Pp.t), Pp.s * 0.35);
      if (Pp.t >= 1) Pp.mode = 'parked';
    } else if (Pp.mode === 'parked') {
      purpleAt(Pp.s, 1, Pp.s * 0.35);
    } else if (Pp.mode === 'leave') {
      Pp.t = Math.min(1, Pp.t + dt / 1.4);
      Pp.s += (5.6 * Pp.t * dt) / DS;
      purpleAt(Pp.s, 1 - smooth(Pp.t), Pp.s * 0.35);
      if (Pp.t >= 1) { purple.release(t, Pp.s); purple.s = Pp.s; Pp.mode = 'lap'; }
    }
    purpleSolid.x = purple.mesh.position.x;
    purpleSolid.z = purple.mesh.position.z;
    purpleSolid.solid = Pp.mode !== 'lap' && Pp.mode !== 'park';
  }

  function tick(dt, t) {
    clock = t;
    tickBlue(dt);
    tickPurple(dt, t);
    const onBoard = drive.on && !drive.onTrack && car.position.x > 36 && car.position.z < 12;

    if (state === 'idle') {
      if (!onBoard) { armed = true; return; }
      me.i = nearestAll().i; // (the start is nowhere near where the eight crosses itself)
      const toGrid = diff(GRID, me.i) * DS;
      if (!armed) { if (Math.abs(toGrid) > 12) armed = true; return; }
      const p = track[me.i], aligned = Math.cos(car.rotation.y - Math.atan2(-p.tz, p.tx)) > 0.5;
      if ((B.mode === 'wait' || B.mode === 'return') && toGrid < 2.6 && toGrid > -1.2 && Math.abs(latOf(me.i)) < 2.6 && aligned && drive.speed > -0.5) begin();
      return;
    }

    if (!drive.on) { cancel(); return; }
    cd += dt;

    if (state === 'grid') {
      // roll the player onto the left grid slot, then 3, 2, 1, GO
      const g = track[GRID], yaw = Math.atan2(-g.tz, g.tx);
      if (cd < 0.5) {
        const e = smooth(cd / 0.5), f = me.from;
        drive.teleport(f.x + (g.x - g.nx * LANE - f.x) * e, f.z + (g.z - g.nz * LANE - f.z) * e, f.yaw + Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * e);
      } else if (cd < 0.6) drive.teleport(g.x - g.nx * LANE, g.z - g.nz * LANE, yaw);
      const step = cd < 0.8 ? 0 : cd < 1.6 ? 1 : cd < 2.4 ? 2 : cd < 3.2 ? 3 : 4;
      if (step !== me.step) {
        me.step = step;
        if (step >= 1 && step <= 3) { startLights(step, 'red'); showCount(String(4 - step)); }
        if (step === 4) {
          startLights(3, 'green');
          showCount('GO!', 'go');
          state = 'racing';
          drive.hold = false;
          t0 = t;
          me.i = GRID; me.prog = -diff(start, GRID); me.offFor = 0;
          B.mode = 'race'; B.s = GRID; B.v = 0; B.prog = -diff(start, GRID); B.done = null;
        }
      }
      return;
    }

    if (state === 'racing') {
      el.time.textContent = fmt(t - t0);
      if (cd > 6) startLights(0);
      const d = follow();
      me.offFor = d > 6 ? me.offFor + dt : 0;
      el.pos.textContent = !B.done && me.prog >= B.prog ? '1st' : '2nd';
      if (me.prog >= N) { finish(); return; }
      if (me.offFor > 4) cancel('Race called off: you left the track');
      else if (t - t0 > 150) cancel('Race called off');
      return;
    }

    if (state === 'podium') {
      if (cd > 2.8 && drive.hold) {
        drive.hold = false;
        showToast('The EXIT is on your left. Or go round again for a rematch!', 3800);
      }
      if (cd > 6.5) {
        el.podium.hidden = true;
        el.hud.hidden = true;
        state = 'idle';
        armed = false;
        purpleOut();
      }
    }
  }

  return {
    tick,
    get state() { return state; },
    tune: TUNE,
    idealLap: pace.reduce((a, v) => a + DS / v, 0),
    get blue() { return { s: B.s, prog: B.prog, mode: B.mode, v: B.v }; },
    get purple() { const q = purple.mesh.position; return { mode: Pp.mode, x: +q.x.toFixed(1), y: +q.y.toFixed(2), z: +q.z.toFixed(1) }; },
    get me() { return { i: me.i, prog: me.prog }; },
  };
}
