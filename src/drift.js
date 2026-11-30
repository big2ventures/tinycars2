import { nearestRoad, drift, summit, cave, canyon, bypass, dunes } from './terrain.js';

// The drift score on Lantern Ridge's drift road (and on the summit road, the icy snow road and the desert canyon's rally road). Slide through a corner and a small score counts
// up while you're sideways; finish the slide without knocking into a rail or a wall and it pops up,
// worth double in a hairpin, and more for a combo of drifts back to back. A light brush only trims
// it; a real knock and the slide's score is lost. Anywhere else, a long clean drift gets a little
// "Nice drift!" pop.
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
    const clean = drive.bigHits === S.hits;
    if (!clean) { show(Math.round(S.score / 10) * 10, 'hit the rail', 'lost'); S.hide = 1.1; return; }
    if (S.t < 0.6) { S.hide = 0.01; return; }
    const combo = Math.max(1, drive.combo);
    const pts = Math.round((S.score * (S.pin ? 2 : 1) * (1 + 0.5 * (combo - 1))) / 10) * 10;
    S.total += pts;
    const best = pts > S.best && S.best > 0;
    S.best = Math.max(S.best, pts);
    show(pts, (S.pin ? 'Clean hairpin drift' : 'Clean drift') + (combo > 1 ? ' · combo x' + combo : '') + (best ? ' · best yet!' : ''), 'done');
    S.hide = 1.8;
  }
  // (off the drift roads: just the pop, when a long clean drift ends)
  let kicks = drive.kicks;
  function pop() {
    const c = drive.combo;
    num.textContent = 'Nice drift!';
    tag.textContent = c > 1 ? 'combo x' + c : '';
    el.className = 'show done pop';
    el.hidden = false;
    S.hide = 1.4;
  }
  function tick(dt) {
    if (S.hide > 0 && (S.hide -= dt) <= 0) { el.className = ''; el.hidden = true; }
    const inCave = drive.on && drive.world.inCave?.(car.position.x, car.position.z);
    const r = drive.on && !drive.onTrack ? (inCave ? cave : nearestRoad(car.position.x, car.position.z).road) : null;
    const on = r === drift || r === summit || r === cave || r === canyon || r === bypass || r === dunes; // (Lantern Ridge's drift road, the snow road down to the jungle, the cave road, and the desert canyon's rally road)
    // (a clean drift's just ended, with its little kick of speed)
    const nice = drive.kicks !== kicks;
    kicks = drive.kicks;
    if (nice) S.nice = 1.0; else if (S.nice > 0) S.nice -= dt;
    if (!on) { if (S.active) { S.active = false; S.hide = 0.01; } if (nice && drive.on) pop(); return; }
    const slip = Math.abs(drive.slip), sp = Math.abs(drive.speed);
    if (slip > 0.15 && sp > 4.5 && !drive.air) {
      if (!S.active) Object.assign(S, { active: true, t: 0, score: 0, pin: false, hits: drive.bigHits, brushes: drive.brushes });
      if (drive.brushes !== S.brushes) { S.brushes = drive.brushes; S.score *= 0.8; } // (a brush trims it)
      S.t += dt;
      S.score += slip * sp * dt * 60;
      S.quiet = 0;
      if (!inCave && nearestRoad(car.position.x, car.position.z).p.pin) S.pin = true;
      if (drive.bigHits !== S.hits) { end(); return; }
      // (chained back to back, one drift runs into the next and the score keeps counting)
      if (S.t > 0.3) { show(Math.round(S.score / 10) * 10, S.nice > 0 ? 'Nice drift!' + (drive.combo > 1 ? ' · combo x' + drive.combo : '') : S.pin ? 'hairpin!' : 'drift', S.nice > 0 ? 'live nice' : 'live'); S.hide = 0; }
    } else if (S.active && (S.quiet += dt) > 0.35) end();
  }
  return { tick, get state() { return S; } };
}
