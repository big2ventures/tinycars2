import { nearestRoad, drift } from './terrain.js';

// The drift score on Lantern Ridge's drift road. Slide through a corner and a small score counts
// up while you're sideways; finish the slide without touching a rail or a wall and it pops up,
// worth double in a hairpin. Touch one and the slide's score is lost.
export function createDriftScore({ drive, car }) {
  const el = document.getElementById('drift');
  const num = el.querySelector('.drift-num'), tag = el.querySelector('.drift-tag');
  const S = { active: false, t: 0, score: 0, pin: false, hits: 0, quiet: 0, hide: 0, best: 0, total: 0 };
  const show = (n, label, cls) => {
    num.textContent = (n > 0 ? '+' : '') + n.toLocaleString('en-US');
    tag.textContent = label;
    el.className = 'show ' + cls;
    el.hidden = false;
  };
  function end() {
    S.active = false;
    const clean = drive.hits === S.hits;
    if (!clean) { show(Math.round(S.score / 10) * 10, 'hit the rail', 'lost'); S.hide = 1.1; return; }
    if (S.t < 0.6) { S.hide = 0.01; return; }
    const pts = Math.round((S.score * (S.pin ? 2 : 1)) / 10) * 10;
    S.total += pts;
    const best = pts > S.best && S.best > 0;
    S.best = Math.max(S.best, pts);
    show(pts, (S.pin ? 'Clean hairpin drift' : 'Clean drift') + (best ? ' · best yet!' : ''), 'done');
    S.hide = 1.8;
  }
  function tick(dt) {
    if (S.hide > 0 && (S.hide -= dt) <= 0) { el.className = ''; el.hidden = true; }
    const on = drive.on && !drive.onTrack && nearestRoad(car.position.x, car.position.z).road === drift;
    if (!on) { if (S.active) { S.active = false; S.hide = 0.01; } return; }
    const slip = Math.abs(drive.slip), sp = Math.abs(drive.speed);
    if (slip > 0.15 && sp > 4.5 && !drive.air) {
      if (!S.active) Object.assign(S, { active: true, t: 0, score: 0, pin: false, hits: drive.hits });
      S.t += dt;
      S.score += slip * sp * dt * 60;
      S.quiet = 0;
      if (nearestRoad(car.position.x, car.position.z).p.pin) S.pin = true;
      if (drive.hits !== S.hits) { end(); return; }
      if (S.t > 0.3) { show(Math.round(S.score / 10) * 10, S.pin ? 'hairpin!' : 'drift', 'live'); S.hide = 0; }
    } else if (S.active && (S.quiet += dt) > 0.35) end();
  }
  return { tick, get state() { return S; } };
}

// The gymkhana in the backyard's drift park. Slides score as on the ridge, and linking them
// together builds a combo: each slide, donut, gap or 180 that follows the last within a moment
// adds one to the multiplier. Tricks score a bonus: a full donut round the bucket, sliding
// sideways through the gap between the two castles, a 180 off the little shovel, and big air.
// Let the combo lapse and it's banked (points × combo); hit something or knock a cone and it's lost.
export function createGymkhana({ drive, car, yard, events }) {
  const { BUCKET, GAP, SPIN180, inBox } = yard;
  const el = document.getElementById('drift');
  const num = el.querySelector('.drift-num'), tag = el.querySelector('.drift-tag');
  const LINK = 1.8; // seconds to link the next move
  const S = { slide: null, chain: null, hide: 0, best: 0, total: 0, last: '', ring: 0, ringLast: null, ringQuiet: 0, spin: null, prevX: 0, prevZ: 0, landings: 0, hits: 0, lastBank: null, count: {} };
  const show = (n, label, cls) => {
    num.textContent = (n > 0 ? '+' : '') + n.toLocaleString('en-US');
    tag.textContent = label;
    el.className = 'show ' + cls;
    el.hidden = false;
  };
  const round10 = (n) => Math.round(n / 10) * 10;
  function add(pts, label) {
    if (!S.chain) S.chain = { pts: 0, mult: 0, wait: 0, hits: drive.hits, moves: [] };
    S.chain.pts += pts;
    S.chain.mult += 1;
    S.chain.wait = 0;
    S.chain.moves.push(label);
    S.count[label] = (S.count[label] || 0) + 1;
    if (label !== 'slide' || !S.last) S.last = label;
    S.hide = 0;
  }
  function liveShow() {
    const c = S.chain, sl = S.slide;
    const pts = round10((c ? c.pts : 0) + (sl ? sl.score : 0));
    const mult = (c ? c.mult : 0) + (sl && sl.t > 0.5 ? 1 : 0);
    if (pts <= 0) return;
    show(pts, mult > 1 ? `combo ×${mult}` + (S.last ? ' · ' + S.last : '') : S.last || 'drift', 'live');
  }
  function bank() {
    const c = S.chain;
    S.chain = null;
    if (!c || c.pts <= 0) { S.hide = 0.01; return; }
    const pts = round10(c.pts * c.mult);
    S.total += pts;
    const best = pts > S.best && S.best > 0;
    S.best = Math.max(S.best, pts);
    S.lastBank = { pts, mult: c.mult, moves: c.moves };
    show(pts, (c.mult > 1 ? `Combo ×${c.mult}!` : 'Clean drift') + (best ? ' · best yet!' : ''), 'done');
    S.hide = 2.2;
    S.last = '';
  }
  function lose(why) {
    const c = S.chain, sl = S.slide;
    const pts = round10((c ? c.pts * Math.max(1, c.mult) : 0) + (sl ? sl.score : 0));
    S.chain = null; S.slide = null; S.last = '';
    if (pts > 0) { show(pts, why, 'lost'); S.hide = 1.2; }
  }
  function endSlide() {
    const sl = S.slide;
    S.slide = null;
    if (sl.t >= 0.5) add(sl.score, 'slide');
  }
  function tick(dt) {
    if (S.hide > 0 && (S.hide -= dt) <= 0) { el.className = ''; el.hidden = true; }
    const { x, z } = car.position;
    const on = drive.on && !drive.onTrack && drive.world.sand?.(x, z) && inBox(x, z);
    // cones knocked over break the chain (yard.tick reports them)
    while (events.length) { const e = events.shift(); if (e.type === 'cone' && on) lose('knocked a cone'); }
    if (!on) {
      if (S.slide || S.chain) { S.slide = null; bank(); }
      S.prevX = x; S.prevZ = z; S.landings = drive.landings; S.hits = drive.hits; S.ring = 0; S.spin = null;
      return;
    }
    if (drive.hits !== S.hits) { S.hits = drive.hits; if (S.slide || S.chain) lose('bump!'); }
    const slip = Math.abs(drive.slip), sp = Math.abs(drive.speed);
    const sliding = slip > 0.15 && sp > 3.2 && !drive.air;

    // slides
    if (sliding) {
      if (!S.slide) S.slide = { t: 0, score: 0, quiet: 0 };
      S.slide.t += dt;
      S.slide.score += slip * sp * dt * 45;
      S.slide.quiet = 0;
      if (S.chain) S.chain.wait = 0;
    } else if (S.slide && (S.slide.quiet += dt) > 0.3) endSlide();

    // a donut: a full turn round the bucket while sliding
    const bx = x - BUCKET.x, bz = z - BUCKET.z, br = Math.hypot(bx, bz);
    if (br > 1.5 && br < 6 && (sliding || S.ringQuiet < 0.5)) {
      const a = Math.atan2(bz, bx);
      if (S.ringLast !== null) { let d = a - S.ringLast; d = Math.atan2(Math.sin(d), Math.cos(d)); S.ring += d; }
      S.ringLast = a;
      S.ringQuiet = sliding ? 0 : S.ringQuiet + dt;
      if (Math.abs(S.ring) >= Math.PI * 2) { S.ring = 0; add(600, 'donut!'); }
    } else { S.ring = 0; S.ringLast = null; S.ringQuiet = 0; }

    // sideways through the gap between the two castles
    if ((S.prevX - GAP.x) * (x - GAP.x) <= 0 && x !== S.prevX && Math.abs(z - GAP.z) < GAP.half + 0.4) {
      if (slip > 0.16) add(700, 'sideways through the gap!'); else add(100, 'through the gap');
    }

    // a 180 after landing off the drift park's shovel
    if (drive.landings !== S.landings) {
      S.landings = drive.landings;
      add(drive.airTime > 0.5 ? 300 : 150, 'big air');
      if (x > SPIN180.x0 && x < SPIN180.x1 && z > SPIN180.z0 && z < SPIN180.z1) S.spin = { t: 0, turned: 0, yaw: car.rotation.y };
    }
    if (S.spin) {
      let d = car.rotation.y - S.spin.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      S.spin.turned += d; S.spin.yaw = car.rotation.y; S.spin.t += dt;
      if (Math.abs(S.spin.turned) > Math.PI * 0.85) { add(800, '180° slide!'); S.spin = null; }
      else if (S.spin.t > 2.8) S.spin = null;
    }

    // the combo lapses if nothing follows in time
    if (S.chain && !S.slide && (S.chain.wait += dt) > LINK) bank();
    if (S.slide || S.chain) liveShow();
    S.prevX = x; S.prevZ = z;
  }
  return { tick, get state() { return S; } };
}
