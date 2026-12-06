import * as THREE from 'three';

// The free camera: fly anywhere over the board while the car waits where it is, and drop the car on
// any road. WASD or the arrows fly (along where you look), E/Space up, Q down, Shift faster; drag to
// look round; the wheel (or a pinch) flies forward and back. Pointing at the board shows a marker on
// the nearest road, with an arrow for the way the car will face; a click (or a tap) drops it there.
//
// `ground(x, z, y)` is the board's ground under a spot, for something at height y (the Sky Fair's
// spire has its turns over each other); `snap(x, z, y)` is the nearest road spot to it ({x, y, z, yaw},
// or null where the car can't go), and `onDrop(spot)` puts the car there.
export function createFreeRoam({ scene, camera, controls, dom, ground, snap, inside, onDrop }) {
  const keys = new Set();
  const fr = { on: false, yaw: 0, pitch: -0.5, look: false, px: 0, py: 0, moved: 0, mx: NaN, my: NaN, spot: null, aimAt: -1, pinch: 0 };
  const dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), go = new THREE.Vector3();
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster();

  // the marker: a ring on the road and an arrow pointing the way the car will face
  const mark = new THREE.Group();
  const mm = new THREE.MeshBasicMaterial({ color: '#ffe36e', transparent: true, opacity: 0.95, depthTest: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 40), mm);
  ring.rotation.x = -Math.PI / 2;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 3), mm);
  arrow.rotation.set(0, 0, -Math.PI / 2); // (pointing along +x: the car's forward at yaw 0)
  arrow.position.set(1.55, 0, 0);
  arrow.scale.set(0.25, 1, 1); // (flat, lying on the road)
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), mm);
  pin.position.y = 1.2;
  mark.add(ring, arrow, pin);
  mark.renderOrder = 10;
  mark.traverse((o) => { o.renderOrder = 10; });
  mark.visible = false;
  scene.add(mark);

  // the hint along the bottom while it's on
  const hint = document.createElement('div');
  hint.id = 'free-hint';
  hint.className = 'free-hint';
  hint.innerHTML = '<b>Free camera</b> · WASD fly · E/Q up and down · drag to look · Shift faster · <b>click a road to drop the car</b> · V or Esc back';
  hint.hidden = true;
  document.body.appendChild(hint);

  const typing = (e) => e.target?.closest?.('input, textarea, select');
  window.addEventListener('keydown', (e) => {
    if (!fr.on || typing(e)) return;
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  window.addEventListener('blur', () => keys.clear());
  const k = (...n) => n.some((x) => keys.has(x));

  // drag to look, click to drop
  const touches = new Map();
  dom.addEventListener('pointerdown', (e) => {
    if (!fr.on) return;
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 1) { fr.look = true; fr.px = e.clientX; fr.py = e.clientY; fr.moved = 0; }
    else { fr.look = false; fr.moved = 99; const [a, b] = [...touches.values()]; fr.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    dom.setPointerCapture?.(e.pointerId);
  });
  dom.addEventListener('pointermove', (e) => {
    if (!fr.on) return;
    fr.mx = e.clientX; fr.my = e.clientY;
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) {
      const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (fr.pinch) fly((d - fr.pinch) * 0.08);
      fr.pinch = d;
      return;
    }
    if (!fr.look) return;
    const dx = e.clientX - fr.px, dy = e.clientY - fr.py;
    fr.px = e.clientX; fr.py = e.clientY;
    fr.moved += Math.abs(dx) + Math.abs(dy);
    fr.yaw -= dx * 0.0042;
    fr.pitch = Math.min(1.45, Math.max(-1.45, fr.pitch - dy * 0.0042));
  });
  const end = (e) => {
    if (!fr.on) return;
    const wasOne = touches.size === 1 && fr.look;
    touches.delete(e.pointerId);
    if (touches.size === 0) fr.pinch = 0;
    if (e.type === 'pointerup' && wasOne && fr.moved < 6) {
      // (a click or a tap: drop the car on the road under it)
      fr.mx = e.clientX; fr.my = e.clientY;
      const s = aim();
      if (s) onDrop(s);
    }
    fr.look = false;
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);
  dom.addEventListener('pointerleave', () => { if (fr.on && !fr.look) { fr.mx = NaN; mark.visible = false; } });
  dom.addEventListener('wheel', (e) => { if (!fr.on) return; e.preventDefault(); fly(-e.deltaY * 0.02); }, { passive: false });

  function view() {
    dir.set(-Math.sin(fr.yaw) * Math.cos(fr.pitch), Math.sin(fr.pitch), -Math.cos(fr.yaw) * Math.cos(fr.pitch));
    return dir;
  }
  function fly(d) { camera.position.addScaledVector(view(), d); keepIn(); }
  // (stay over the board and its surroundings, and above the ground)
  function keepIn() {
    const p = camera.position;
    p.x = Math.min(170, Math.max(-150, p.x));
    p.z = Math.min(80, Math.max(-150, p.z));
    p.y = Math.min(140, Math.max(p.y, -6));
    if (inside(p.x, p.z)) p.y = Math.max(p.y, ground(p.x, p.z, p.y) + 0.6);
  }

  // where the pointer points: march down the ray to the ground, then the nearest road to that
  function aim() {
    if (!Number.isFinite(fr.mx)) return null;
    const r = dom.getBoundingClientRect();
    ndc.set(((fr.mx - r.left) / r.width) * 2 - 1, -((fr.my - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    for (let t = 0.5; t < 260; t += Math.max(0.12, t * 0.008)) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y < -12) return null;
      if (!inside(x, z)) { if (d.y >= 0) return null; continue; }
      if (y <= ground(x, z, y)) return snap(x, z, y);
    }
    return null;
  }

  return {
    get on() { return fr.on; },
    enter() {
      if (fr.on) return;
      fr.on = true;
      camera.getWorldDirection(dir);
      fr.yaw = Math.atan2(-dir.x, -dir.z);
      fr.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
      camera.rotation.order = 'YXZ';
      controls.enabled = false;
      hint.hidden = false;
      document.body.classList.add('free-cam');
      keys.clear();
    },
    exit() {
      if (!fr.on) return;
      fr.on = false;
      mark.visible = false;
      hint.hidden = true;
      document.body.classList.remove('free-cam');
      touches.clear();
      fr.look = false;
      keys.clear();
    },
    update(dt) {
      if (!fr.on) return;
      view();
      side.crossVectors(dir, up).normalize();
      const fast = k('Shift') ? 3 : 1;
      const speed = 9 * fast * Math.max(0.6, Math.min(3, (camera.position.y + 8) / 14));
      go.set(0, 0, 0);
      if (k('w', 'ArrowUp')) go.add(dir);
      if (k('s', 'ArrowDown')) go.sub(dir);
      if (k('d', 'ArrowRight')) go.add(side);
      if (k('a', 'ArrowLeft')) go.sub(side);
      if (k('e', ' ')) go.y += 1;
      if (k('q')) go.y -= 1;
      if (go.lengthSq() > 0) { camera.position.addScaledVector(go.normalize(), speed * dt); keepIn(); }
      camera.rotation.set(fr.pitch, fr.yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
      // (the orbit controls' target: just ahead, so what's near the camera is shown and lit)
      controls.target.copy(camera.position).addScaledVector(dir, 5);
      // the marker, where a click would drop the car (worked out a few times a second)
      fr.aimAt -= dt;
      if (fr.aimAt <= 0 && !fr.look) {
        fr.aimAt = 0.08;
        fr.spot = aim();
        mark.visible = !!fr.spot;
        if (fr.spot) { mark.position.set(fr.spot.x, fr.spot.y + 0.08, fr.spot.z); mark.rotation.y = fr.spot.yaw; }
      }
      if (mark.visible) { const s = 1 + Math.sin(performance.now() * 0.006) * 0.08; ring.scale.set(s, s, s); }
    },
  };
}
