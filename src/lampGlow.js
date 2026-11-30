import * as THREE from 'three';

// The painted glow of the lamps at dusk. Only a few lamps near the camera get a real light (main.js's
// pool); every other lamp lights the ground round its foot with this instead: a soft pool of its
// light's colour laid over the ground, added on top of what's there. All of them are one mesh, so
// they cost a single draw. A lamp that has a real light at the moment paints nothing (or it'd be lit
// twice); as the pool moves on, its glow comes back.

const N = 9; // vertices across each glow (draped over the ground, so it follows slopes)
export function createLampGlows(spots, heightAt) {
  const use = spots.filter((s) => { const dy = s.pos.y - heightAt(s.pos.x, s.pos.z); return dy > 0.3 && dy < 4.5; });
  const per = N * N, pos = new Float32Array(use.length * per * 3), col = new Float32Array(use.length * per * 3), base = new Float32Array(col.length);
  const idx = [];
  const c = new THREE.Color();
  use.forEach((s, k) => {
    const l = s.light, R = Math.min(5, l.distance * 0.65), h0 = heightAt(s.pos.x, s.pos.z);
    c.copy(l.color);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1, v = (j / (N - 1)) * 2 - 1, x = s.pos.x + u * R, z = s.pos.z + v * R;
      const h = heightAt(x, z), dy = Math.abs(h - h0);
      // (fading out where the ground drops away or rises steeply from the lamp's foot)
      const r = Math.min(1, Math.hypot(u, v)), f = (1 - r * r) ** 2 * Math.max(0, 1 - dy / 1.1) ** 2;
      const o = (k * per + j * N + i) * 3;
      pos[o] = x; pos[o + 1] = h + 0.05; pos[o + 2] = z;
      base[o] = c.r * f; base[o + 1] = c.g * f; base[o + 2] = c.b * f;
    }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
      const a = k * per + j * N + i;
      idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
    }
  });
  col.set(base);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.userData.live = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'lamp-glow';
  mesh.userData.live = true;
  mesh.renderOrder = 2;
  mesh.visible = false;
  const where = new Map(use.map((s, k) => [s, k]));
  let off = new Set();
  return {
    mesh,
    count: use.length,
    // t: how far into dusk (0 day .. 1 dusk)
    setTime(t) { mat.opacity = 0.55 * t; mesh.visible = t > 0.01; },
    // the lamps that have a real light just now
    update(lit) {
      const now = new Set([...lit].filter((s) => where.has(s)));
      let changed = false;
      for (const s of new Set([...off, ...now])) {
        const k = where.get(s), on = !now.has(s), o = k * per * 3, e = o + per * 3;
        for (let i = o; i < e; i++) col[i] = on ? base[i] : 0;
        changed = true;
      }
      off = now;
      if (changed) geo.attributes.color.needsUpdate = true;
    },
  };
}
