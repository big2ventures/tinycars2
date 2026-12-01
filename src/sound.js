import { toTunnel, LEN2 } from './mountain.js';
import { deckAt } from './terrain.js';

// The car's sounds, all made up on the spot with Web Audio (no sound files): a little toy engine
// that purrs at idle and revs up through its gears (three voices to pick from), tyres that screech
// in a drift and clack or tick over planks and gravel, thuds and bonks for landings and
// knocks, and a muffled echo in the cave and the tunnel. One volume for everything (the capsule
// fanfare and the honk too), remembered in the browser. Browsers only allow sound after a key press
// or a tap, so it all starts then.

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

// the engine voices (E flips through them; remembered in the browser)
const VOICE_KEY = 'tinycars.engine';
export const VOICES = ['kart', 'putt', 'hush'];
export const VOICE_NAMES = { kart: 'Kart engine', putt: 'Putt-putt engine', hush: 'Engine off (tyres only)' };
let voice = 0;
try { const v = VOICES.indexOf(localStorage.getItem(VOICE_KEY)); if (v >= 0) voice = v; } catch { /* (kart) */ }
export function nextVoice() {
  voice = (voice + 1) % VOICES.length;
  try { localStorage.setItem(VOICE_KEY, VOICES[voice]); } catch { /* (fine) */ }
  return VOICE_NAMES[VOICES[voice]];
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
    // the engine, in one of three voices the player can flip through (E): a little kart motor (one
    // warm, rounded tone, a low "brrm" that rises through the gears, its brightness opening up as you
    // press the gas), a putt-putt (single soft pops that speed up into a purr, like a wind-up toy
    // scooter), or hush (no engine, just the tyres and the bumps). No noise, no pitch wobble, no
    // detuned beating and no fast tremolo: those are what made it buzz, hiss or sound like a UFO.
    const eng = P(0), tone = c.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 300; tone.Q.value = 0.7;
    tone.connect(eng).connect(bus);
    const H = [0, 1, 0.55, 0.32, 0.18, 0.1, 0.055, 0.03];
    const kart = c.createOscillator();
    kart.setPeriodicWave(c.createPeriodicWave(new Float32Array(H.length), Float32Array.from(H)));
    const kartG = P(1), sub = c.createOscillator(), subG = P(0.22);
    sub.type = 'sine';
    kart.connect(kartG).connect(tone); sub.connect(subG).connect(kartG);
    // (the idle chug: a slow, shallow swell in volume, only while it's standing still)
    const chug = c.createOscillator(), chugAmt = P(0);
    chug.frequency.value = 3.2; chug.connect(chugAmt).connect(kartG.gain);
    // the putt-putt: a loop with one soft pop in it, played faster for more revs
    const PR = 12, pop = c.createBuffer(1, Math.round(c.sampleRate / PR), c.sampleRate), pd = pop.getChannelData(0);
    for (let i = 0; i < pd.length; i++) { const tt = i / c.sampleRate; pd[i] = Math.sin(2 * Math.PI * 150 * tt) * Math.exp(-tt / 0.014) * 0.9 + Math.sin(2 * Math.PI * 300 * tt) * Math.exp(-tt / 0.006) * 0.35; }
    const putt = c.createBufferSource(); putt.buffer = pop; putt.loop = true;
    const puttG = P(0);
    putt.connect(puttG).connect(tone);
    // the tyres: no rolling hiss. Planks clack and gravel ticks (one-offs, below). The drift
    // screech: two bright tones that clash a little (rubber screeches on two notes at once, never a
    // chord), made rough by
    // a jittery wobble in pitch and loudness (the stick-and-slip of a tyre skating over the road),
    // with a thin breath of scrape on top, all through a band that sits where tyre squeal does
    const GR = 2, grit = c.createBuffer(1, c.sampleRate * GR, c.sampleRate), gd = grit.getChannelData(0);
    { const step = Math.round(c.sampleRate / 50); let a0 = 0, a1 = Math.random() * 2 - 1;
      for (let i = 0; i < gd.length; i++) { if (i % step === 0) { a0 = a1; a1 = Math.random() * 2 - 1; } const u = (i % step) / step; gd[i] = a0 + (a1 - a0) * (0.5 - 0.5 * Math.cos(Math.PI * u)); } }
    const gritF = c.createBufferSource(), gritA = c.createBufferSource();
    gritF.buffer = grit; gritA.buffer = grit; gritF.loop = gritA.loop = true; gritA.playbackRate.value = 1.37;
    const sqA = c.createOscillator(), sqB = c.createOscillator(), sqAG = P(0.7), sqBG = P(0.35);
    sqA.type = 'sawtooth'; sqB.type = 'sawtooth'; sqA.frequency.value = 1100; sqB.frequency.value = 1310;
    const fmAmt = P(130), fmAmtB = P(110); gritF.connect(fmAmt).connect(sqA.detune); gritA.connect(fmAmtB).connect(sqB.detune);
    const scr = c.createBufferSource(); scr.buffer = noise(); scr.loop = true;
    const scrF = c.createBiquadFilter(); scrF.type = 'bandpass'; scrF.frequency.value = 2600; scrF.Q.value = 3;
    const scrG = P(0.55);
    const band = c.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1600; band.Q.value = 0.8;
    const sqF = c.createBiquadFilter(); sqF.type = 'lowpass'; sqF.frequency.value = 4800; sqF.Q.value = 0.5;
    const rough = P(0.65), amAmt = P(0.35); gritA.connect(amAmt).connect(rough.gain);
    const sqG = P(0);
    sqA.connect(sqAG).connect(band); sqB.connect(sqBG).connect(band); scr.connect(scrF).connect(scrG).connect(sqF);
    band.connect(sqF).connect(rough).connect(sqG).connect(bus);
    [gritF, gritA, scr].forEach((o) => o.start(now));
    [kart, sub, chug, putt, sqA, sqB].forEach((o) => o.start(now));
    A = { bus, dry, send, eng, tone, kart, kartG, sub, chugAmt, putt, puttG, sqA, sqB, band, scrF, sqG };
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
  const tick1 = (k) => { blip({ f0: 1500 + Math.random() * 900, f1: 700, len: 0.025, type: 'triangle', gain: 0.025 * k }); };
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
  // (gravel, sand and snow tick a little under the wheels; asphalt, ice and grass are quiet)
  const TICKS = { gravel: 1, sand: 0.5 };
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
    const dip = S.dip > 0 ? 0.92 : 1;
    // (a low purr at idle, up to about two and a half times that at the top of a gear)
    const f = (rev ? 64 : 58 + g * 6) + S.rpm * (rev ? 40 : 92);
    S.f = f * dip;
    const vo = VOICES[voice];
    T(A.kart.frequency, S.f, 0.05); T(A.sub.frequency, S.f / 2, 0.05);
    T(A.putt.playbackRate, (11 + S.rpm * 17 + thr * 2) / 12, 0.06);
    T(A.kartG.gain, vo === 'kart' ? 1 : 0, 0.05); T(A.puttG.gain, vo === 'putt' ? 2.6 : 0, 0.05);
    T(A.chugAmt.gain, vo === 'kart' ? 0.18 * (1 - clamp(S.rpm / 0.4)) : 0, 0.15);
    // (brighter when you press the gas: the "vroom")
    T(A.tone.frequency, Math.max(220, S.f * (2.4 + 2.2 * thr)), 0.08);
    // (louder pulling away than cruising, so it never drones on at top speed)
    S.acc += ((thr > 0.3 && av > S.pv - 0.001 && av < 10.5 ? 1 : 0) - S.acc) * Math.min(1, dt * 3);
    const eg = vo === 'hush' ? 0 : S.level * (0.06 + 0.025 * S.rpm + 0.03 * S.acc) * (S.dip > 0 ? 0.7 : 1);
    T(A.eng.gain, eg, S.dip > 0 ? 0.03 : 0.1);
    // the tyres over whatever's underneath: planks clack, gravel and sand tick now and then
    const x = car.position.x, z = car.position.z;
    const surf = drive.onTrack ? 'road' : surface(world, x, z);
    const grounded = on && !drive.air;
    if (surf === 'wood' && grounded && av > 0.5) { S.plank += av * dt / 0.32; if (S.plank >= 1) { S.plank %= 1; plank(clamp(av / 8, 0.3, 1)); } }
    else if (TICKS[surf] && grounded && av > 0.8 && Math.random() < dt * Math.min(9, av * 1.1) * TICKS[surf]) tick1(TICKS[surf] * clamp(av / 6, 0.4, 1));
    // the screech: louder the further it's sliding and a little higher the longer the drift goes on
    // (in step with the sparks' colours), and a short one in a hard stop
    const tier = Math.min(3, Math.floor((drive.driftT || 0) / 1.1) + Math.max(0, (drive.combo || 0) - 1));
    const slide = drive.drifting ? clamp(Math.abs(drive.slip) / 0.55) * (0.55 + 0.45 * clamp((drive.driftT || 0) / 2)) : 0;
    const skid = clamp((drive.skid || 0) * 1.2) * (surf === 'road' || surf === 'wood' ? 1 : 0.35);
    const squeal = grounded ? Math.max(slide, skid * 0.55) * clamp(av / 3) : 0;
    const pf = 1050 + tier * 90 + slide * 120 + clamp(av / 10) * 60;
    T(A.sqA.frequency, pf, 0.05); T(A.sqB.frequency, pf * 1.19, 0.05);
    T(A.band.frequency, pf * 1.4, 0.05); T(A.scrF.frequency, pf * 2.4, 0.05);
    T(A.sqG.gain, S.level * squeal * (surf === 'road' || surf === 'wood' ? 0.12 : 0.055), squeal > 0.05 ? 0.03 : 0.07);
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
