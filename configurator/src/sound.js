// Little synthesized sounds (Web Audio, no sound files): clicks, a clunk, a spray, a whoosh and a
// soft engine rev. Audio starts on the first tap, as browsers require.

let ctx = null, master = null, muted = false;
try { muted = localStorage.getItem('tinycars.muted') === '1'; } catch { /* (fine) */ }
function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function noiseBuf(a, len = 1) {
  const b = a.createBuffer(1, a.sampleRate * len, a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
let noise = null;
function tone({ f = 600, f2 = f, type = 'sine', dur = 0.08, vol = 0.25, at = 0 }) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
function hiss({ dur = 0.8, vol = 0.18, from = 2500, to = 5000, q = 0.8, at = 0 }) {
  const a = ac(); if (!a) return;
  noise = noise || noiseBuf(a, 2);
  const t = a.currentTime + at;
  const s = a.createBufferSource(); s.buffer = noise;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.06);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t); s.stop(t + dur + 0.05);
}

export const sound = {
  get muted() { return muted; },
  setMuted(m) {
    muted = m;
    try { localStorage.setItem('tinycars.muted', m ? '1' : '0'); } catch { /* (fine) */ }
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.05);
  },
  wake: () => ac(),
  tab: () => { tone({ f: 520, f2: 760, type: 'triangle', dur: 0.07, vol: 0.16 }); },
  pick: () => { tone({ f: 660, f2: 990, type: 'triangle', dur: 0.09, vol: 0.18 }); tone({ f: 990, f2: 1320, type: 'sine', dur: 0.08, vol: 0.1, at: 0.05 }); },
  locked: () => { tone({ f: 300, f2: 220, type: 'square', dur: 0.12, vol: 0.06 }); },
  clunk: () => { tone({ f: 160, f2: 60, type: 'sine', dur: 0.18, vol: 0.45 }); hiss({ dur: 0.08, vol: 0.12, from: 900, to: 400, q: 1.5 }); tone({ f: 1800, f2: 1500, type: 'triangle', dur: 0.05, vol: 0.05, at: 0.02 }); },
  spray: () => { hiss({ dur: 1.0, vol: 0.16, from: 3000, to: 6000, q: 0.6 }); },
  whoosh: () => { hiss({ dur: 0.45, vol: 0.14, from: 400, to: 2400, q: 1.2 }); },
  // the printer: a little stepper-motor buzz that climbs while the body prints
  print: () => { for (let i = 0; i < 10; i++) tone({ f: 220 + i * 40, f2: 260 + i * 40, type: 'square', dur: 0.1, vol: 0.035, at: i * 0.12 }); hiss({ dur: 1.2, vol: 0.05, from: 1500, to: 3000, q: 2 }); },
  fanfare: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => tone({ f, type: 'triangle', dur: k === 3 ? 0.5 : 0.16, vol: 0.16, at: k * 0.1 })); },
  // a soft little engine: two detuned saws through a low-pass, revving up and settling
  // (each body has its own engine for now: a pitch; the sound lab's real ones can replace it later)
  rev(k = 1) {
    const a = ac(); if (!a) return;
    const t = a.currentTime;
    const out = a.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.32, t + 0.08);
    out.gain.setValueAtTime(0.32, t + 1.0);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 4;
    lp.frequency.setValueAtTime(420, t); lp.frequency.linearRampToValueAtTime(1600, t + 0.45); lp.frequency.linearRampToValueAtTime(500, t + 1.5);
    lp.connect(out).connect(master);
    const curve = (p) => { p.setValueAtTime(52 * k, t); p.linearRampToValueAtTime(150 * k, t + 0.42); p.linearRampToValueAtTime(118 * k, t + 0.6); p.linearRampToValueAtTime(165 * k, t + 0.85); p.exponentialRampToValueAtTime(55 * k, t + 1.6); };
    [0, 7].forEach((det) => {
      const o = a.createOscillator(); o.type = 'sawtooth'; curve(o.frequency); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + 1.75);
    });
    // a putter: amplitude wobble at the firing rate
    const lfo = a.createOscillator(), lg = a.createGain();
    lfo.type = 'square'; lfo.frequency.setValueAtTime(18, t); lfo.frequency.linearRampToValueAtTime(40, t + 0.45); lfo.frequency.linearRampToValueAtTime(14, t + 1.6);
    lg.gain.value = 0.12; lfo.connect(lg).connect(out.gain); lfo.start(t); lfo.stop(t + 1.75);
    hiss({ dur: 0.5, vol: 0.05, from: 600, to: 1200, q: 1, at: 0.1 });
  },
};
