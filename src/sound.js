import { toTunnel, LEN2 } from './mountain.js';
import { deckAt } from './terrain.js';

// The car's sounds, all made up on the spot with Web Audio (no sound files), as tuned in the Tiny
// Cars sound lab: a "kart brrm" engine (one warm rounded tone) that pulls through six gears like a
// real gearbox (the revs drop on each upshift with a little kick of power, and blip back up with a
// pop or two on each downshift), in four cute variants for different cars; a low gritty tyre scrub
// in a drift (the engine steps back to make room); clacks and ticks over planks and gravel; thuds and
// bonks for landings and knocks; and a muffled echo in the cave and the tunnel. One volume for everything (the capsule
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
  // a gentle compressor, a trim for its make-up gain, a brick-wall limiter well under full scale, and
  // a soft clip that rounds off anything still spiking below 0.5 (the loudest peaks stay under ~0.45)
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  const trim = ctx.createGain(); trim.gain.value = 0.5;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -9; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
  const soft = ctx.createWaveShaper(), cv = new Float32Array(2049);
  for (let i = 0; i < cv.length; i++) { const x = (i / 1024 - 1) * 1.5; cv[i] = 0.5 * Math.tanh(x / 0.5); }
  soft.curve = cv; soft.oversample = '2x';
  out.connect(comp).connect(trim).connect(lim).connect(soft).connect(ctx.destination);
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

// ---- the sound lab's settings (its defaults: nothing was locked) ----
const ENGINE = { vol: 0.06, idlePitch: 58, revRange: 92, gearStep: 4, shape: 0.55, sub: 0.22, brightIdle: 2.4, brightGas: 2.2,
  chugRate: 3.2, chugDepth: 0.18, revLoud: 0.025, pullLoud: 0.02, revUp: 7, revDown: 4, offQuiet: 0.35, offDull: 0.5, burble: 0.04, burbleRate: 9 };
const SHIFTS = { gears: 6, revDrop: 0.4, dropShrink: 0.84, firstGear: 0.95, gearGrow: 1.15, topRev: 0.85, upKick: 0.35, kickTime: 0.25, upPop: 0.05,
  upDrop: 0.13, downBlip: 0.28, downPops: 0.05, downAt: 0.75, snap: 9, shiftTime: 0.26, shiftQuiet: 0.3, blipTime: 0.2 };
const DRIFT = { duck: 0.35, scrubPitch: 620, scrubRate: 85, scrubRough: 0.6, scrubBody: 0.6, vol: 0.12, rise: 90, angleVol: 0.45, offroad: 0.45, skid: 0.55 };
// the car variants, all on the same kart tone (each changes only the engine and the gearbox)
export const VARIANTS = {
  standard: { name: 'Standard car', engine: {}, shifts: {} },
  suv: { name: 'SUV', engine: { idlePitch: 40, revRange: 62, gearStep: 2.5, shape: 0.5, sub: 0.5, brightIdle: 2, brightGas: 1.5, chugRate: 2.6, chugDepth: 0.22, vol: 0.068, revUp: 4.5, revDown: 3.5, burble: 0.02, offQuiet: 0.4 },
    shifts: { gears: 6, firstGear: 1.15, gearGrow: 1.15, shiftTime: 0.36, snap: 6, upDrop: 0.08, upKick: 0.15, kickTime: 0.35, upPop: 0, downBlip: 0.18, downPops: 0.02, blipTime: 0.3, topRev: 0.65 } },
  race: { name: 'Race car', engine: { idlePitch: 62, revRange: 115, gearStep: 4, shape: 0.6, sub: 0.18, brightIdle: 2.6, brightGas: 2.8, vol: 0.064, revUp: 11, revDown: 8, burble: 0.07, burbleRate: 12, offQuiet: 0.35 },
    shifts: { gears: 6, firstGear: 0.85, gearGrow: 1.15, shiftTime: 0.14, snap: 16, upDrop: 0.15, upKick: 0.5, kickTime: 0.22, upPop: 0.1, downBlip: 0.4, downPops: 0.1, blipTime: 0.16, topRev: 0.88 } },
  f1: { name: 'F1', engine: { idlePitch: 72, revRange: 125, gearStep: 3, shape: 0.45, sub: 0.1, brightIdle: 2.1, brightGas: 1.9, chugDepth: 0.05, vol: 0.06, revUp: 16, revDown: 10, burble: 0.04, burbleRate: 16, offQuiet: 0.35 },
    shifts: { gears: 7, firstGear: 0.7, gearGrow: 1.12, shiftTime: 0.07, snap: 28, upDrop: 0.12, upKick: 0.35, kickTime: 0.15, upPop: 0.06, downBlip: 0.45, downPops: 0.06, blipTime: 0.12, topRev: 0.92 } },
};
const MAX_SPEED = 11; // (the car's top speed on the road, as in drive.js and the lab)
const MAX_PITCH = 220; // (the engine's note never goes above this: no whine)
// how the lab's test car picks up speed at full gas: the engine's gears play out at this pace even though
// the real car gets to top speed much faster, so all six gears are heard as they were tuned
const labAccel = (v) => Math.max(0.6, 6.5 * (1 - clamp(v / MAX_SPEED) ** 1.6));

// the shift points (speeds) for a gearbox: by time at full gas, 1st gear revving out for firstGear seconds
// and each next gear a bit longer, squeezed if they'd run past top speed; the top gear keeps revving up
// to topRev at top speed
function gearTable(E, sh) {
  const n = Math.max(1, Math.round(sh.gears)), g = [0];
  const vt = []; let v = 0; for (let t = 0; t < 12; t += 0.01) { vt.push(v); v += 6.5 * (1 - clamp(v / MAX_SPEED) ** 1.6) * 0.01; }
  const at = (t) => vt[Math.min(vt.length - 1, Math.round(t * 100))];
  let budget = 0; while (budget < 11.9 && at(budget) < MAX_SPEED * 0.99) budget += 0.01;
  const ts = []; let t = 0; for (let i = 1; i < n; i++) { t += sh.firstGear * Math.pow(sh.gearGrow, i - 1); ts.push(t); }
  const k = ts.length && ts[ts.length - 1] > budget ? budget / ts[ts.length - 1] : 1;
  const pts = ts.map((tt) => Math.min(at(tt * k), MAX_SPEED * 0.99));
  for (let i = 1; i < pts.length; i++) pts[i] = Math.max(pts[i], pts[i - 1] + 0.12);
  for (let i = pts.length - 1; i >= 0; i--) pts[i] = Math.min(pts[i], i === pts.length - 1 ? MAX_SPEED * 0.99 : pts[i + 1] - 0.12);
  g.push(...pts);
  if (n > 1) { const a = g[g.length - 1], lo = gearLow(n - 1, E, sh); g.push(a + (MAX_SPEED - a) / clamp((sh.topRev - lo) / (1 - lo), 0.1, 1)); }
  else g.push(MAX_SPEED * 1.02);
  return g;
}
// revs (0..1 between idle and the top) at which a share of the top pitch sits in gear g
function revAt(ratio, g, E) { const base = E.idlePitch + g * E.gearStep; return ((base + E.revRange) * ratio - base) / Math.max(1, E.revRange); }
// where the revs land in gear g after the upshift into it: the first upshift drops them the most, higher gears less
function gearLow(g, E, sh) {
  if (g <= 0) return 0.28; // (pulling away: the clutch slipping)
  return clamp(revAt(1.04 * (1 - sh.revDrop * Math.pow(sh.dropShrink, g - 1)), g, E), 0.12, 0.9);
}
// the kart tone: a sine series whose harmonics fall away by `shape` each (low = round, high = buzzier)
const kartWave = (c, shape) => { const n = 9, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) im[i] = Math.pow(shape, i - 1); return c.createPeriodicWave(re, im); };
// smoothed random wobble, looped: a slow living swell in the engine
function gritBuffer(c, rate) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0), step = Math.max(1, Math.round(c.sampleRate / rate));
  let a0 = 0, a1 = Math.random() * 2 - 1;
  for (let i = 0; i < d.length; i++) { if (i % step === 0) { a0 = a1; a1 = Math.random() * 2 - 1; } const u = (i % step) / step; d[i] = a0 + (a1 - a0) * (0.5 - 0.5 * Math.cos(Math.PI * u)); }
  return b;
}
// Tyre scrub: rubber sticks and slips against the road many times a second. Each slip is a little soft
// snap; their uneven rhythm is the grit. The snaps ring through two body resonators and a low rumble.
function ScrubDsp(sr) {
  const st = { next: 0, env: 0, seed: 777, lp: 0 };
  const rnd = () => { st.seed = (st.seed * 1664525 + 1013904223) >>> 0; return st.seed / 4294967296; };
  st.run = (out, rate, rough) => {
    const dec = Math.exp(-1 / (sr * 0.0025));
    for (let i = 0; i < out.length; i++) {
      if (--st.next <= 0) { st.next = Math.max(8, sr / rate * (1 + rough * (rnd() * 0.16 - 0.08))); st.env = 0.4 + 0.6 * (1 - rough * rnd()); }
      st.lp += ((rnd() * 2 - 1) - st.lp) * 0.35;
      out[i] = st.env * (1 + 0.6 * st.lp * rough);
      st.env *= dec;
    }
  };
  return st;
}

export function createCarSound({ car, drive }) {
  let A = null; // (the engine and tyre voices, built once the audio has started)
  const last = { landings: drive.landings, hits: drive.hits, big: drive.bigHits, brush: drive.brushes, kicks: drive.kicks, smashed: drive.smashed };
  const S = { level: 0, rpm: 0, gear: 0, dip: 0, shiftV: 0, snapT: 0, blip: 0, kick: 0, load: 0, f: 58, ve: 0, sq: 0, plank: 0, wob: 0, t: 0, pv: 0, cool: 0, acc: 0, burbleAcc: 0 };
  // the car's variant (the standard car for now; the others are ready for when their bodies arrive)
  let V = 'standard', E = null, SH = null, G = null;
  function setVariant(name) {
    V = VARIANTS[name] ? name : 'standard';
    E = { ...ENGINE, ...VARIANTS[V].engine }; SH = { ...SHIFTS, ...VARIANTS[V].shifts }; G = gearTable(E, SH);
    if (A) { A.kart.setPeriodicWave(kartWave(ctx, E.shape)); A.kart2.setPeriodicWave(kartWave(ctx, Math.min(0.92, E.shape + 0.17))); A.subG.gain.value = E.sub; A.chug.frequency.value = E.chugRate; }
  }
  setVariant('standard');
  const scrub = { on: false, rate: DRIFT.scrubRate, rough: DRIFT.scrubRough };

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
    // the engine: the kart tone and a brighter copy of it (same pitch, locked in phase) that fades in with
    // the gas, a soft tone an octave below, a slow small random swell so it's never perfectly still, and
    // a slow chug at idle, all through a low-pass that opens up with the gas
    const eng = P(0), tone = c.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 300; tone.Q.value = 0.7;
    tone.connect(eng).connect(bus);
    const kart = c.createOscillator(), kart2 = c.createOscillator(), sub = c.createOscillator();
    kart.setPeriodicWave(kartWave(c, E.shape)); kart2.setPeriodicWave(kartWave(c, Math.min(0.92, E.shape + 0.17))); sub.type = 'sine';
    const kartG = P(1), kart1G = P(1), kart2G = P(0), subG = P(E.sub);
    kart.connect(kart1G).connect(kartG).connect(tone); kart2.connect(kart2G).connect(kartG); sub.connect(subG).connect(kartG);
    const life = c.createBufferSource(), lifeAmt = P(0.06); life.buffer = gritBuffer(c, 13); life.loop = true; life.connect(lifeAmt).connect(kartG.gain);
    const chug = c.createOscillator(), chugAmt = P(0); chug.frequency.value = E.chugRate; chug.connect(chugAmt).connect(kartG.gain);
    // the tyre scrub (a little sample-by-sample generator, then two resonators and a low rumble)
    const dsp = ScrubDsp(c.sampleRate), scrubNode = c.createScriptProcessor(1024, 1, 1);
    scrubNode.onaudioprocess = (ev) => { const o = ev.outputBuffer.getChannelData(0); if (!scrub.on) { o.fill(0); return; } dsp.run(o, scrub.rate, scrub.rough); };
    const scrA = c.createBiquadFilter(), scrB = c.createBiquadFilter(), scrLo = c.createBiquadFilter();
    scrA.type = scrB.type = 'bandpass'; scrA.Q.value = 6; scrB.Q.value = 6; scrA.frequency.value = 620; scrB.frequency.value = 960;
    scrLo.type = 'lowpass'; scrLo.frequency.value = 200; scrLo.Q.value = 0.7;
    const scrBodyG = P(DRIFT.scrubBody), scrBG = P(0.5), scrubG = P(0);
    scrubNode.connect(scrA).connect(scrubG); scrubNode.connect(scrB).connect(scrBG).connect(scrubG); scrubNode.connect(scrLo).connect(scrBodyG).connect(scrubG);
    scrubG.connect(bus);
    [kart, kart2, sub, life, chug].forEach((o) => o.start(now));
    A = { bus, dry, send, eng, tone, kart, kart2, kart1G, kart2G, sub, subG, kartG, chug, chugAmt, scrubNode, scrA, scrB, scrubG };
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
  // a soft engine pop: on an upshift at full gas, on each downshift, and now and then while coasting
  const pop = (k, at = 0) => { if (k <= 0) return; const f = S.f * (1.8 + Math.random() * 0.8); blip({ f0: f, f1: f * 0.45, len: 0.045 + Math.random() * 0.03, gain: k * (0.6 + Math.random() * 0.4), at }); };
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
  // (gravel and sand tick a little under the wheels; asphalt, ice and grass are quiet)
  const TICKS = { gravel: 1, sand: 0.5 };
  // the gear the little gearbox would be in, by speed (a dip in the hum at each shift)
  const GEARS = [0, 3.0, 5.8, 8.4, 30];

  // every step: gears, engine pitch and volume, the tyre scrub, the one-off sounds, the idle wobble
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
    const sh = SH, rev = v < -0.3;
    // the engine's own sense of speed: it follows the car, but climbs no faster than the lab's test car did
    S.ve = av > S.ve ? Math.min(av, S.ve + labAccel(S.ve) * dt) : av;
    const ev = rev ? av : S.ve;
    // gears and shifts (a real gearbox holds a gear a little while slowing down)
    let g = S.gear;
    while (g < G.length - 2 && ev > G[g + 1]) g++;
    while (g > 0 && ev < G[g] * sh.downAt) g--;
    if (g > S.gear) { S.snapT = sh.shiftTime; if (thr > 0.4 && v > 0) { S.dip = sh.shiftTime; S.shiftV = ev; S.kick = 1; pop(sh.upPop * S.level, sh.shiftTime * 0.4); } }
    else if (g < S.gear) {
      S.snapT = sh.blipTime;
      if (ev > 2) { S.blip = 1; for (let i = 0; i < 2 + Math.round(Math.random()); i++) pop(sh.downPops * S.level, 0.04 + i * (0.05 + Math.random() * 0.05)); }
    }
    S.gear = g;
    if (S.dip <= 0 && S.kick > 0) S.kick = Math.max(0, S.kick - dt / Math.max(0.05, sh.kickTime));
    S.dip = Math.max(0, S.dip - dt); S.snapT = Math.max(0, S.snapT - dt);
    S.blip = Math.max(0, S.blip - dt / Math.max(0.05, sh.blipTime));
    // the revs: during an upshift the clutch is in, so they fall to where the new gear picks up
    const rpmFor = (s) => {
      if (g === 0 && s < 0.4) return 0;
      const frac = (s - G[g]) / (G[g + 1] - G[g]), lo = gearLow(g, E, sh);
      if (frac >= 0) return lo + (1 - lo) * Math.min(1, frac);
      const r0 = g === 0 ? 0.28 : 1.04 * (1 - sh.revDrop * Math.pow(sh.dropShrink, g - 1));
      return Math.max(0.1, revAt(r0 * s / Math.max(0.1, G[g]), g, E));
    };
    let rpm = rev ? clamp(av / 4.5) * 0.7 : rpmFor(S.dip > 0 ? Math.min(ev, S.shiftV) : ev);
    if (drive.air) rpm = Math.max(rpm, thr * 0.95);
    rpm += S.blip > 0 ? sh.downBlip * Math.sin(Math.PI * Math.min(1, S.blip * 1.4)) : 0;
    const rate = S.snapT > 0 ? sh.snap : rpm > S.rpm ? E.revUp : E.revDown;
    S.rpm += (rpm + thr * 0.08 - S.rpm) * Math.min(1, dt * rate);
    // load: on the gas (1) or coasting (0); a downshift blip counts as a dab of gas
    S.load += (Math.max(thr, S.blip * 0.8) - S.load) * Math.min(1, dt * 6);
    const offAmt = E.offQuiet * (1 - S.load) * clamp((S.rpm - 0.2) / 0.3);
    const dip = S.dip > 0 ? 1 - sh.upDrop : 1;
    const f = (rev ? E.idlePitch + 6 : E.idlePitch + g * E.gearStep) + S.rpm * (rev ? E.revRange * 0.43 : E.revRange);
    S.f = Math.min(MAX_PITCH, f * dip);
    T(A.kart.frequency, S.f, 0.04); T(A.kart2.frequency, S.f, 0.04); T(A.sub.frequency, S.f / 2, 0.04);
    T(A.kart1G.gain, 0.7 - 0.25 * S.load, 0.06); T(A.kart2G.gain, 0.75 * S.load, 0.06);
    T(A.chugAmt.gain, E.chugDepth * (1 - clamp(S.rpm / 0.4)), 0.15);
    const dull = 1 - offAmt * E.offDull * 0.75;
    T(A.tone.frequency, Math.max(220, S.f * (E.brightIdle + E.brightGas * S.load)) * dull, 0.06);
    // (louder pulling away than cruising, quieter and duller off the gas, a dip during each shift and a
    // little shove of power right after it; and it steps back while the tyres are scrubbing)
    S.acc += ((thr > 0.3 && av > S.pv - 0.001 && av < MAX_SPEED - 0.5 ? 1 : 0) - S.acc) * Math.min(1, dt * 3);
    const quietOff = 1 - offAmt * (1 - E.offDull * 0.5) * 0.8;
    const eg = S.level * (E.vol + E.revLoud * S.rpm + E.pullLoud * S.acc) * quietOff * (S.dip > 0 ? 1 - sh.shiftQuiet : 1 + sh.upKick * S.kick * S.kick);
    T(A.eng.gain, eg * (1 - DRIFT.duck * clamp(S.sq)), S.dip > 0 ? 0.03 : 0.08);
    // a soft burble now and then while coasting with the revs up
    if (E.burble > 0 && S.load < 0.25 && S.rpm > 0.35 && av > 1 && on) {
      S.burbleAcc += dt * E.burbleRate * (0.4 + Math.random() * 1.2);
      if (S.burbleAcc >= 1) { S.burbleAcc = 0; pop(E.burble * S.level * clamp((S.rpm - 0.35) / 0.3)); }
    } else S.burbleAcc = 0;
    // the tyres over whatever's underneath: planks clack, gravel and sand tick now and then
    const x = car.position.x, z = car.position.z;
    const surf = drive.onTrack ? 'road' : surface(world, x, z), onRoad = surf === 'road' || surf === 'wood';
    const grounded = on && !drive.air;
    if (surf === 'wood' && grounded && av > 0.5) { S.plank += av * dt / 0.32; if (S.plank >= 1) { S.plank %= 1; plank(clamp(av / 8, 0.3, 1)); } }
    else if (TICKS[surf] && grounded && av > 0.8 && Math.random() < dt * Math.min(9, av * 1.1) * TICKS[surf]) tick1(TICKS[surf] * clamp(av / 6, 0.4, 1));
    // the tyre scrub: louder the further it's sliding (growing through a drift), a little higher the longer
    // the drift goes on (in step with the sparks' colours), and some in a hard stop too
    const dr = DRIFT;
    const tier = Math.min(3, Math.floor((drive.driftT || 0) / 1.1) + Math.max(0, (drive.combo || 0) - 1));
    const slide = drive.drifting ? clamp(Math.abs(drive.slip) / 0.55) * ((1 - dr.angleVol) + dr.angleVol * clamp((drive.driftT || 0) / 2)) : 0;
    const skid = clamp((drive.skid || 0) * 1.2) * (onRoad ? 1 : 0.35);
    const squeal = grounded ? Math.max(slide, skid * dr.skid) * clamp(av / 3) : 0;
    const dg = S.level * squeal * dr.vol * (onRoad ? 1 : dr.offroad);
    S.sq = squeal;
    const sp = dr.scrubPitch + tier * dr.rise * 0.5 + slide * 60 + clamp(av / 10) * 40;
    scrub.on = dg > 0.0005; scrub.rate = dr.scrubRate * (0.8 + 0.4 * slide + clamp(av / 10) * 0.3);
    T(A.scrA.frequency, sp, 0.05); T(A.scrB.frequency, sp * 1.55, 0.05);
    T(A.scrubG.gain, dg * 5.8, squeal > 0.05 ? 0.03 : 0.07);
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
  return { tick, inTunnel, setVariant, get variant() { return V; }, get state() { return S; } };
}
