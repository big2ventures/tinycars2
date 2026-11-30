import { nearestRoad, drift, summit, cave, canyon, bypass, dunes } from './terrain.js';

// The drift score on Lantern Ridge's drift road (and on the summit road, the icy snow road and the desert canyon's rally road). Slide through a corner and a small score counts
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
    const inCave = drive.on && drive.world.inCave?.(car.position.x, car.position.z);
    const r = drive.on && !drive.onTrack ? (inCave ? cave : nearestRoad(car.position.x, car.position.z).road) : null;
    const on = r === drift || r === summit || r === cave || r === canyon || r === bypass || r === dunes; // (Lantern Ridge's drift road, the snow road down to the jungle, the cave road, and the desert canyon's rally road)
    if (!on) { if (S.active) { S.active = false; S.hide = 0.01; } return; }
    const slip = Math.abs(drive.slip), sp = Math.abs(drive.speed);
    if (slip > 0.15 && sp > 4.5 && !drive.air) {
      if (!S.active) Object.assign(S, { active: true, t: 0, score: 0, pin: false, hits: drive.hits });
      S.t += dt;
      S.score += slip * sp * dt * 60;
      S.quiet = 0;
      if (!inCave && nearestRoad(car.position.x, car.position.z).p.pin) S.pin = true;
      if (drive.hits !== S.hits) { end(); return; }
      if (S.t > 0.3) { show(Math.round(S.score / 10) * 10, S.pin ? 'hairpin!' : 'drift', 'live'); S.hide = 0; }
    } else if (S.active && (S.quiet += dt) > 0.35) end();
  }
  return { tick, get state() { return S; } };
}
