import * as THREE from 'three';

// Cached sun shadows. The sun's shadow map covers the whole board, so drawing it means drawing every
// shadow-casting thing in the world, every frame, even though almost all of it never moves. Here the
// things that never move are drawn into the map once and kept in a copy; each frame only the patches
// of the map where moving things are (or just were) are put back from that copy, and the moving things
// are drawn over them. Moving things whose shadow can't fall anywhere on screen are left out. It looks
// exactly the same: everywhere the screen can see, the map holds the same depths a full redraw would.
//
// What moves is found by watching: anything whose place, turn, size or shape changes from one frame to
// the next is from then on drawn every frame (as are things tagged userData.live, and the cars). One
// that then stays put for a while goes back to the still things. If something still changes (a still
// thing shows up or is hidden, a new one appears, one starts moving, or the sun moves with the time of
// day), the still things are drawn again.
//
// The bedroom and the board are shown and hidden as you drive from one to the other (main.js's
// portal); `portals` are their roots. For the shadows they count as shown all the time: what's in
// them stays in the kept copy, so going under the bed or out onto the board doesn't mean drawing
// all the still things again.
export function createShadowCache(renderer, scene, camera, sun, portals = []) {
  const portal = new Set(portals);
  const gl = renderer.getContext();
  const sm = renderer.shadowMap;
  const shadow = sun.shadow;
  sm.autoUpdate = false;
  scene.matrixWorldAutoUpdate = false; // (updated here, once, before the shadows are looked at)

  // the shadow map's draw clears it first; for the moving things' draw it mustn't
  let keep = false;
  const clear0 = renderer.clear;
  renderer.clear = function (...a) { if (!keep || this.getRenderTarget() !== shadow.map) return clear0.apply(this, a); };

  const info = new WeakMap();
  let frame = 0, full = true, copy = null, statics = [], rects = [], movers = [], marks = new Uint8Array(0);
  const TILE = 64; // (texels: the grid the patches are put back on)
  const sunWas = new Float32Array(9);
  // (why the still things were last redrawn, for checking)
  const log = [];
  function redo(why, o) { full = true; if (log.length > 200) log.shift(); log.push([frame, why, o]); }
  const sphere = new THREE.Sphere(), v = new THREE.Vector3();
  const fbOf = (rt) => renderer.properties.get(rt).__webglFramebuffer;

  function sunMoved() {
    const c = shadow.camera, now = [sun.position.x, sun.position.y, sun.position.z, sun.target.position.x, sun.target.position.y, sun.target.position.z, c.left + c.right * 3, c.top + c.bottom * 3, shadow.mapSize.x];
    let moved = false;
    for (let i = 0; i < 9; i++) if (sunWas[i] !== now[i]) { sunWas[i] = now[i]; moved = true; }
    return moved;
  }
  // where a moving thing lands on the map, in texels (from its bounding sphere, with a margin)
  function rectOf(o) {
    const g = o.geometry;
    if (!g) return null;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); sphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); }
    else { if (!g.boundingSphere) g.computeBoundingSphere(); sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); }
    const c = shadow.camera, W = shadow.mapSize.x, H = shadow.mapSize.y;
    v.copy(sphere.center).applyMatrix4(shadow.matrix);
    const ru = sphere.radius / ((c.right - c.left) / c.zoom), rv = sphere.radius / ((c.top - c.bottom) / c.zoom);
    const x0 = Math.max(0, Math.floor((v.x - ru) * W) - 3), x1 = Math.min(W, Math.ceil((v.x + ru) * W) + 3);
    const y0 = Math.max(0, Math.floor((v.y - rv) * H) - 3), y1 = Math.min(H, Math.ceil((v.y + rv) * H) + 3);
    return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
  }
  // whether the shadow of the thing in `sphere` could be on screen: the thing itself, or anywhere along
  // the line its shadow falls down to the lowest floor (with room to spare)
  const frustum = new THREE.Frustum(), viewProj = new THREE.Matrix4(), toSun = new THREE.Vector3(), probe = new THREE.Sphere();
  let shown = 0;
  function shadowInView() {
    probe.radius = sphere.radius + 3;
    const down = Math.max(0.05, toSun.y), reach = Math.min(120, (sphere.center.y + sphere.radius + 12) / down);
    for (let t = 0; ; t += 5) {
      probe.center.copy(sphere.center).addScaledVector(toSun, -Math.min(t, reach));
      if (frustum.intersectsSphere(probe)) return true;
      if (t >= reach) return false;
    }
  }
  function blit(from, to, r) {
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fbOf(from));
    renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbOf(to));
    gl.blitFramebuffer(r[0], r[1], r[2], r[3], r[0], r[1], r[2], r[3], gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }
  // a camera that sees nothing, and a one-pixel target: rendering the scene with them draws only
  // the shadow map (the shadow map can only be drawn from inside a render)
  const voidCam = new THREE.OrthographicCamera(-1e-3, 1e-3, 1e-3, -1e-3, 0.1, 0.2);
  voidCam.position.set(0, -5000, 0);
  voidCam.lookAt(0, -6000, 0);
  const tiny = new THREE.WebGLRenderTarget(1, 1);
  let switched = [];
  function only(casters, on) {
    for (const o of casters) o.castShadow = false;
    for (const o of on) o.castShadow = true;
    switched = casters;
  }
  function restore() { for (const o of switched) o.castShadow = true; switched = []; }
  // (everything shown, with the portals' roots counting as shown)
  function walk(o, f) {
    if (!o.visible && !portal.has(o)) return;
    f(o);
    const c = o.children;
    for (let i = 0, n = c.length; i < n; i++) walk(c[i], f);
  }
  function drawNow() {
    const was = renderer.getRenderTarget(), bg = scene.background;
    const hid = [];
    for (const o of portal) if (!o.visible) { o.visible = true; hid.push(o); }
    voidCam.layers.mask = camera.layers.mask;
    scene.background = null;
    sm.needsUpdate = true;
    renderer.setRenderTarget(tiny);
    renderer.render(scene, voidCam);
    renderer.setRenderTarget(was);
    scene.background = bg;
    for (const o of hid) o.visible = false;
  }

  return {
    get stats() { return { statics: statics.length, rects: rects.length, moving: movers.length, drawn: shown }; },
    get movers() { return movers; },
    invalidate() { redo('asked'); },
    // a still thing's shape was changed on purpose, once (a tree knocked over: its triangles in the
    // static batch squeezed away): draw the still things again, and don't take it for a moving one
    refresh(o) { const e = info.get(o); if (e) e.pv = o.geometry.attributes.position.version; redo('changed', o); },
    log,
    update() {
      frame++;
      scene.updateMatrixWorld();
      if (!renderer.shadowMap.enabled || !sun.castShadow) return;
      if (sunMoved()) redo('sun');
      const casters = [], moving = [], still = [];
      walk(scene, (o) => {
        if (!o.castShadow || !(o.isMesh || o.isInstancedMesh)) return;
        casters.push(o);
        let e = info.get(o);
        const m = o.matrixWorld.elements, pv = o.geometry?.attributes?.position?.version ?? 0;
        if (!e) {
          let tag = !!(o.userData.live || o.material?.userData?.live);
          for (let q = o.parent; q && !tag; q = q.parent) tag = !!q.userData.drives; // (a car, parked or not)
          e = { m: new Float64Array(m), pv, moves: tag, tag, rest: 0, settled: 0, seen: 0 };
          info.set(o, e);
          if (!e.moves) redo('new', o); // (a still thing we haven't drawn yet)
        } else if (!e.moves) {
          // (its shape changing in place, like the curtain swaying, counts as moving too)
          if (e.pv !== pv) { e.moves = true; redo('shape', o); }
          for (let i = 0; i < 16 && !e.moves; i++) if (e.m[i] !== m[i]) { e.moves = true; redo('moved', o); }
          if (!e.moves && e.seen !== frame - 1) redo('shown', o); // (it's back in view)
        } else if (!e.tag) {
          // a moving thing that has stopped for a good while (one that only moved while the world
          // was setting up, or a car parked at the podium) goes back to the still things; one that
          // keeps stopping and starting stays moving, so the still things aren't redrawn over and over
          let same = e.pv === pv;
          for (let i = 0; i < 16 && same; i++) if (e.m[i] !== m[i]) same = false;
          if (!same) { e.m.set(m); e.pv = pv; e.rest = 0; }
          else if (++e.rest > 150 && e.settled < 2) { e.moves = false; e.settled++; e.rest = 0; redo('settled', o); }
        }
        e.seen = frame;
        (e.moves ? moving : still).push(o);
      });
      for (const o of statics) if (info.get(o).seen !== frame) { redo('hidden', o); break; } // (one's been hidden)
      statics = still; movers = moving;

      if (full || !copy) {
        // draw the still things on their own, and keep a copy
        only(casters, still);
        drawNow();
        restore();
        const map = shadow.map;
        if (!copy || copy.width !== map.width || copy.height !== map.height) {
          copy?.dispose();
          copy = new THREE.WebGLRenderTarget(map.width, map.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
          const was = renderer.getRenderTarget();
          renderer.setRenderTarget(copy);
          renderer.setRenderTarget(was);
        }
        blit(map, copy, [0, 0, map.width, map.height]);
        rects = [];
        full = false;
      }
      // put back the still things where the moving ones were and are; the moving ones are drawn over
      // them by the frame's own render (without clearing the map first)
      // (a moving thing whose shadow can't fall anywhere on screen isn't drawn at all)
      camera.updateMatrixWorld();
      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProj);
      toSun.subVectors(sun.position, sun.target.position).normalize();
      const now = [], drawn = [];
      for (const o of moving) { const r = rectOf(o); if (r && shadowInView()) { now.push(r); drawn.push(o); } }
      // (the patches are gathered onto a coarse grid and put back a row of cells at a time: a few
      // big copies instead of one or two for every moving thing)
      const W = shadow.mapSize.x, H = shadow.mapSize.y, cw = Math.ceil(W / TILE), ch = Math.ceil(H / TILE);
      if (marks.length !== cw * ch) marks = new Uint8Array(cw * ch); else marks.fill(0);
      for (const r of [...rects, ...now]) {
        for (let ty = Math.floor(r[1] / TILE); ty <= Math.floor((r[3] - 1) / TILE); ty++)
          for (let tx = Math.floor(r[0] / TILE); tx <= Math.floor((r[2] - 1) / TILE); tx++) marks[ty * cw + tx] = 1;
      }
      for (let ty = 0; ty < ch; ty++) {
        for (let tx = 0; tx < cw; tx++) {
          if (!marks[ty * cw + tx]) continue;
          let te = tx;
          while (te + 1 < cw && marks[ty * cw + te + 1]) te++;
          blit(copy, shadow.map, [tx * TILE, ty * TILE, Math.min(W, (te + 1) * TILE), Math.min(H, (ty + 1) * TILE)]);
          tx = te;
        }
      }
      rects = now; shown = drawn.length;
      only(casters, drawn);
      keep = true;
      sm.needsUpdate = true;
    },
    // after the frame's render: everything casts shadows again
    after() { restore(); keep = false; },
  };
}
