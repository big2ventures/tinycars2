import { toTunnel, LEN2 } from './mountain.js';
import { deckAt } from './terrain.js';

// The car's sounds, all made up on the spot with Web Audio (no sound files): a little toy engine
// that hums at idle and revs up through its gears, tyres that squeal in a drift and whisper, crunch,
// hiss or clatter depending on what's underneath, thuds and bonks for landings and knocks, and a
// muffled echo in the cave and the tunnel. One volume for everything (the capsule fanfare and the
// honk too), remembered in the browser. Browsers only allow sound after a key press or a tap, so it
// all starts then.

const VOL_KEY = 'tinycars.volume';
const LEVELS = [1, 0.45, 0]; // (the button steps through: loud, soft, off)
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

let ctx = null, out = null, sfx = null, vol = 1;
try { const v = parseFloat(localStorage.getItem(VOL_KEY)); if (LEVELS.includes(v)) vol = v; } catch { /* (no storage: loud) */ }
const listeners = new Set();

// the shared audio context and the bus everything plays into (null until the first key press or tap)
export function audio() { return ctx; }
export function sfxOut() { return sfx; }
export const volume = () => vol;
export function setVolume(v) {
  vol = v;
  try { localStorage.setItem(VOL_KEY, String(v)); } catch { /* (fine: just not remembered) */ }
  if (out) out.gain.setTargetAtTime(v * 0.9, ctx.currentTime, 0.05);
  listeners.forEach((f) => f(v));
}
export const onVolume = (f) => listeners.add(f);
export function nextVolume() { setVolume(LEVELS[(LEVELS.indexOf(vol) + 1) % LEVELS.length]); }

function start() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; return; }
  out = ctx.createGain();
  out.gain.value = vol * 0.9;
  // (a gentle limiter, so a crash on top of the engine never clips)
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  out.connect(comp).connect(ctx.destination);
  sfx = ctx.createGain();
  sfx.connect(out);
  listeners.forEach((f) => f(vol));
}
for (const ev of ['keydown', 'pointerdown', 'touchstart']) window.addEventListener(ev, start, { capture: true, passive: true });

// a second of white noise, looped for the tyres and used in bursts for knocks and whooshes
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

export function createCarSound({ car, drive }) {
  let A = null; // (the engine and tyre voices, built once the audio has started)
  const last = { landings: drive.landings, hits: drive.hits, big: drive.bigHits, brush: drive.brushes, kicks: drive.kicks, smashed: drive.smashed };
  const S = { level: 0, rpm: 0, gear: 0, dip: 0, f: 90, plank: 0, wob: 0, t: 0, pv: 0, cool: 0, acc: 0 };

  function build() {
    const c = ctx, now = c.currentTime;
    const P = (v) => { const g = c.createGain(); g.gain.value = v; return g; };
    // the room the car's in: dry, or muffled with a short echo in the cave and the tunnel
    const bus = P(1), dry = c.createBiquadFilter();
    dry.type = 'lowpass'; dry.frequency.value = 18000;
    const send = P(0), delay = c.createDelay(0.5), fb = P(0.38), wet = c.createBiquadFilter();
    delay.delayTime.value = 0.11; wet.type = 'lowpass'; wet.frequency.value = 1400;
    bus.connect(dry).connect(sfx);
    bus.connect(send).connect(delay).connect(wet).connect(sfx);
    wet.connect(fb).connect(delay);
    // the engine: a little toy motor, soft and round: two sines a few hertz apart (they beat slowly,
    // a warm purr rather than one steady drone), a quiet triangle an octave up through a low-pass
    // that follows the pitch (just enough edge to hear it on small speakers), and a soft sine
    // underneath. No square waves and no fast wobble: those are what buzz. At idle it put-puts
    // slowly; revving, it gets a gentle toy-like warble instead.
    const eng = P(0), tone = c.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 500; tone.Q.value = 0.5;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), o4 = c.createOscillator(), whine = c.createOscillator();
    o1.type = 'sine'; o2.type = 'sine'; o3.type = 'triangle'; o4.type = 'sine'; whine.type = 'sine';
    const g1 = P(0.55), g2 = P(0.38), g3 = P(0.16), g4 = P(0.16), gw = P(0);
    const putt = P(1), lfo = c.createOscillator(), lfoAmt = P(0.25);
    lfo.type = 'sine'; lfo.frequency.value = 7;
    lfo.connect(lfoAmt).connect(putt.gain);
    // (the warble: a slow, small wobble in pitch that comes in as it revs)
    const warble = c.createOscillator(), warbleAmt = P(0);
    warble.type = 'sine'; warble.frequency.value = 5.5;
    warble.connect(warbleAmt); [o1, o2, o3].forEach((o) => warbleAmt.connect(o.detune));
    o1.connect(g1).connect(putt); o2.connect(g2).connect(putt); o3.connect(g3).connect(tone); o4.connect(g4).connect(putt);
    tone.connect(putt); whine.connect(gw).connect(putt);
    putt.connect(eng).connect(bus);
    // the tyres: rolling noise shaped per surface, and a squeal (a narrow band of noise plus a
    // wavering tone) for drifts and hard stops
    const roll = c.createBufferSource(); roll.buffer = noise(); roll.loop = true;
    const rollF = c.createBiquadFilter(); rollF.type = 'bandpass'; rollF.frequency.value = 400; rollF.Q.value = 0.7;
    const rollG = P(0), crackle = P(1);
    roll.connect(rollF).connect(crackle).connect(rollG).connect(bus);
    const sq = c.createBufferSource(); sq.buffer = noise(); sq.loop = true;
    const sqF = c.createBiquadFilter(); sqF.type = 'bandpass'; sqF.frequency.value = 1900; sqF.Q.value = 9;
    const sqT = c.createOscillator(); sqT.type = 'sawtooth'; sqT.frequency.value = 950;
    const sqTF = c.createBiquadFilter(); sqTF.type = 'bandpass'; sqTF.frequency.value = 1900; sqTF.Q.value = 6;
    const sqTG = P(0.18), sqG = P(0), vib = c.createOscillator(), vibAmt = P(22);
    vib.frequency.value = 7; vib.connect(vibAmt).connect(sqT.frequency);
    sq.connect(sqF).connect(sqG); sqT.connect(sqTF).connect(sqTG).connect(sqG); sqG.connect(bus);
    [o1, o2, o3, o4, whine, lfo, warble, roll, sq, sqT, vib].forEach((o) => o.start(now));
    A = { bus, dry, send, eng, tone, o1, o2, o3, o4, whine, gw, lfo, lfoAmt, warbleAmt, rollF, rollG, crackle, sqF, sqT, sqTF, sqG };
  }

  // one-off sounds: a thud, a knock, a crunch, a whoosh
  function blip({ f0, f1, len, type = 'sine', gain = 0.2, at = 0 }) {
    const c = ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(A.bus); o.start(t); o.stop(t + len + 0.05);
  }
  function burst({ f0, f1 = f0, len, q = 1, gain = 0.15, type = 'bandpass', attack = 0.005 }) {
    const c = ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise(); s.playbackRate.value = 0.7 + Math.random() * 0.6;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(A.bus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.05);
  }
  const land = (k) => { blip({ f0: 150, f1: 46, len: 0.22, gain: 0.32 * k }); burst({ f0: 500, f1: 120, len: 0.16, type: 'lowpass', gain: 0.12 * k }); };
  const knock = (k) => { blip({ f0: 260, f1: 120, len: 0.09, type: 'triangle', gain: 0.1 * k }); burst({ f0: 900, len: 0.05, q: 2, gain: 0.05 * k }); };
  const crash = () => { blip({ f0: 110, f1: 40, len: 0.3, gain: 0.34 }); burst({ f0: 1400, f1: 300, len: 0.26, type: 'lowpass', gain: 0.22 }); blip({ f0: 420, f1: 190, len: 0.16, type: 'triangle', gain: 0.07, at: 0.05 }); };
  const crunch = () => { burst({ f0: 2600, f1: 1200, len: 0.16, q: 1.5, gain: 0.12 }); blip({ f0: 330, f1: 160, len: 0.08, type: 'triangle', gain: 0.05 }); };
  const whoosh = () => { burst({ f0: 350, f1: 3200, len: 0.42, q: 2.5, gain: 0.14, attack: 0.12 }); blip({ f0: 520, f1: 1040, len: 0.22, type: 'triangle', gain: 0.03, at: 0.04 }); };
  const plank = (k) => { blip({ f0: 210 + Math.random() * 40, f1: 120, len: 0.06, type: 'triangle', gain: 0.07 * k }); };

  // what's under the tyres: asphalt, sand, snow and ice, grass and gravel, or wooden planks
  function surface(w, x, z) {
    if (!w) return 'road';
    if (w.icy?.(x, z)) return 'ice';
    if (w.sandy?.(x, z) || w.dusty?.(x, z)) return 'sand';
    const d = deckAt(x, z);
    if (d && d.deck !== 'bridge') return 'wood';
    if (w.offRoad?.(x, z)) return 'gravel';
    return 'road';
  }
  const SURF = {
    road: { f: 320, q: 0.8, g: 0.028, crackle: 0 },
    sand: { f: 1300, q: 0.6, g: 0.07, crackle: 0.2 },
    ice: { f: 3600, q: 0.9, g: 0.045, crackle: 0.55 },
    gravel: { f: 2100, q: 0.9, g: 0.07, crackle: 0.8 },
    wood: { f: 520, q: 1.2, g: 0.045, crackle: 0 },
  };
  // the gear the little gearbox would be in, by speed (a dip in the hum at each shift)
  const GEARS = [0, 3.0, 5.8, 8.4, 30];

  // every step: engine pitch and volume, squeal, rolling noise, the one-off sounds, the idle wobble
  function tick(dt, t, { on, quiet = false, inside = 0, world = null }) {
    S.t = t;
    const v = drive.onTrack ? (drive.railSpeed || 0) : drive.speed, av = Math.abs(v), thr = drive.throttle || 0;
    // how loud the engine is overall: off unless driving (and hushed in the garage's fitting room)
    const want = on && !quiet ? 1 : 0;
    S.level += (want - S.level) * Math.min(1, dt * (want ? 3 : 4));
    // the idle wobble: the body shakes with the hum, fading out as the car gets going
    const idle = S.level * clamp(1 - av / 2.2) * (drive.air ? 0 : 1);
    const dy = idle * (0.011 * Math.sin(t * 2 * Math.PI * 7.3) + 0.006 * Math.sin(t * 2 * Math.PI * 12.1 + 1.3));
    if (Math.abs(dy) > 1e-5 || S.wob) {
      for (const ch of car.children) {
        if (car.wheels?.includes(ch)) continue;
        ch.position.y += dy - (ch.userData.wob || 0);
        ch.userData.wob = dy;
      }
      S.wob = Math.abs(dy) > 1e-5 ? 1 : 0;
    }
    if (!ctx || !sfx) return;
    if (!A) build();
    const now = ctx.currentTime, T = (p, val, k = 0.06) => p.setTargetAtTime(val, now, k);
    // the engine: which gear, how far through it, and a short dip as it shifts up under throttle
    let g = 0;
    while (g < GEARS.length - 2 && av > GEARS[g + 1]) g++;
    if (g > S.gear && thr > 0.4 && v > 0) S.dip = 0.16;
    S.gear = g;
    S.dip = Math.max(0, S.dip - dt);
    const frac = clamp((av - GEARS[g]) / (GEARS[g + 1] - GEARS[g]));
    const rev = v < -0.3;
    const rpm = rev ? clamp(av / 4.5) * 0.7 : g === 0 && av < 0.4 ? 0 : 0.28 + 0.72 * frac;
    S.rpm += (rpm + thr * 0.08 - S.rpm) * Math.min(1, dt * (rpm > S.rpm ? 7 : 4));
    const dip = S.dip > 0 ? 0.9 : 1;
    // (a gentle range: a low purr at idle up to about two and a half times that at the top of a gear)
    const f = (rev ? 120 : 108 + g * 7) + S.rpm * (rev ? 60 : 118);
    S.f = f * dip;
    T(A.o1.frequency, S.f, 0.05); T(A.o2.frequency, S.f + 2.5 + S.rpm * 2, 0.05); T(A.o3.frequency, S.f * 2, 0.05); T(A.o4.frequency, S.f / 2, 0.05);
    T(A.whine.frequency, S.f * 2.01, 0.05); T(A.gw.gain, rev ? 0.05 : 0, 0.1);
    // put-put at idle (slow, and fading out as it revs), a toy warble when it's revving
    T(A.lfo.frequency, 6 + S.rpm * 4, 0.1); T(A.lfoAmt.gain, 0.3 * (1 - clamp(S.rpm / 0.6)), 0.1);
    T(A.warbleAmt.gain, 14 * clamp(S.rpm * 1.4) * (0.5 + 0.5 * thr), 0.1);
    T(A.tone.frequency, S.f * (2.2 + 0.8 * thr), 0.08);
    // (louder pulling away than cruising, so it never drones on at top speed)
    S.acc += ((thr > 0.3 && av > S.pv - 0.001 && av < 10.5 ? 1 : 0) - S.acc) * Math.min(1, dt * 3);
    const eg = S.level * (0.055 + 0.02 * S.rpm + 0.03 * S.acc) * (S.dip > 0 ? 0.7 : 1);
    T(A.eng.gain, eg, S.dip > 0 ? 0.03 : 0.1);
    // the tyres rolling over whatever's underneath
    const x = car.position.x, z = car.position.z;
    const surf = drive.onTrack ? 'road' : surface(world, x, z), s = SURF[surf];
    const rolling = on && !drive.air ? clamp(av / 9) : 0;
    T(A.rollF.frequency, s.f, 0.08); A.rollF.Q.value = s.q;
    T(A.rollG.gain, S.level * s.g * rolling * (0.4 + 0.6 * rolling), 0.08);
    // (crunchy surfaces: the noise is chopped up a little, at random)
    A.crackle.gain.setValueAtTime(1 - s.crackle * Math.random(), now);
    // planks: a soft clack for each board the wheels go over
    if (surf === 'wood' && on && av > 0.5 && !drive.air) { S.plank += av * dt / 0.32; if (S.plank >= 1) { S.plank %= 1; plank(clamp(av / 8, 0.3, 1)); } }
    // the squeal: louder the further it's sliding, higher in pitch the longer the drift goes on (in
    // step with the sparks' colours), and a little in a hard stop too
    const tier = Math.min(3, Math.floor((drive.driftT || 0) / 1.1) + Math.max(0, (drive.combo || 0) - 1));
    const slide = drive.drifting ? clamp(Math.abs(drive.slip) / 0.55) * (0.55 + 0.45 * clamp((drive.driftT || 0) / 2)) : 0;
    const skid = clamp((drive.skid || 0) * 1.2) * (surf === 'road' || surf === 'wood' ? 1 : 0.35);
    const squeal = on && !drive.air ? Math.max(slide, skid * 0.55) * clamp(av / 3) : 0;
    const pf = 1700 + tier * 260 + slide * 200;
    T(A.sqF.frequency, pf, 0.05); T(A.sqTF.frequency, pf, 0.05); T(A.sqT.frequency, pf / 2, 0.05);
    T(A.sqG.gain, S.level * squeal * (surf === 'road' || surf === 'wood' ? 0.085 : 0.045), squeal > 0.05 ? 0.03 : 0.07);
    // the cave and the tunnel: muffled, with a short echo
    const k = clamp(inside);
    T(A.dry.frequency, 18000 * (1 - k) + 2400 * k, 0.15);
    T(A.send.gain, 0.5 * k, 0.15);
    // the one-offs, when something has happened since the last step
    // (a car pressed along a wall counts a hit every step: a knock at most every so often, and a
    // crash only when it was going at a fair speed)
    S.cool = Math.max(0, (S.cool || 0) - dt);
    if (drive.landings > last.landings) land(0.85);
    if (S.cool === 0) {
      if (drive.bigHits > last.big && S.pv > 5) { crash(); S.cool = 0.6; }
      else if (drive.hits > last.hits && S.pv > 1.2) { knock(clamp(S.pv / 8, 0.3, 1)); S.cool = 0.3; }
      else if (drive.brushes > last.brush) { knock(0.35); S.cool = 0.3; }
    }
    if (drive.smashed > last.smashed) crunch();
    if (drive.kicks > last.kicks) whoosh();
    S.pv = av;
    Object.assign(last, { landings: drive.landings, hits: drive.hits, big: drive.bigHits, brush: drive.brushes, kicks: drive.kicks, smashed: drive.smashed });
  }
  // (is the car under the mountain, in the tunnel? the cave's own darkness comes from main.js)
  const inTunnel = (x, z) => { const tt = toTunnel(x, z); return tt.s > -1 && tt.s < LEN2 + 1 && tt.v > -2.4 && tt.v < 2.6 ? 1 : 0; };
  return { tick, inTunnel, get state() { return S; } };
}
