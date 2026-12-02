import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glow } from './glow.js';
import { noteMerged } from './breakables.js';

// Static batching. The world is built from a few thousand small meshes, each with its own
// material, which costs a draw call per mesh in every pass (shadow and colour). Once everything
// is built, this merges the meshes that never move into one mesh per material look and area
// cell, so the GPU gets a few hundred draw calls instead of thousands.
//
// What counts as "never moves" is found by watching: `probe` runs every animation through a few
// states (see main.js), and any mesh whose transform, visibility or vertices change, or whose
// material changes, is left alone. Meshes (or materials) tagged userData.live are left alone too.

const CELL = 24; // one tile: merged meshes are split per tile-sized cell so far ones still get culled

function matKey(m) {
  const parts = [m.type];
  for (const k of Object.keys(m).sort()) {
    if (k === 'uuid' || k === 'name' || k === 'id' || k === 'version' || k === 'userData' || k[0] === '_') continue;
    const v = m[k];
    if (v === null || v === undefined) parts.push(k + ':-');
    else if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') parts.push(k + ':' + v);
    else if (v.isColor) parts.push(k + ':' + v.getHexString());
    else if (v.isTexture) parts.push(k + ':' + v.uuid);
    else if (v.isVector2) parts.push(k + ':' + v.x + ',' + v.y);
  }
  return parts.join('|');
}

const ok = (o) =>
  o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.name &&
  !o.userData.live && !o.material.userData.live && !o.material.transparent &&
  !(o.material.clippingPlanes && o.material.clippingPlanes.length) && !o.geometry.morphAttributes.position &&
  o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && o.children.length === 0;

// plain one-colour materials (their colour can go into the vertices instead)
const tintable = (m) => !m.map && !m.vertexColors && !m.emissiveMap && !(m.emissive && m.emissive.getHex()) && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial);
const noColor = (k) => 'tint|' + k.split('|').filter((p) => !p.startsWith('color:')).join('|');
const tintGeo = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
const tintMat = (m) => { const t = m.clone(); t.color.set(0xffffff); t.vertexColors = true; return t; };

const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export function bakeStatic(scene, { roots, probe, skip = [], split = [] }) {
  // (meshes under each of the `split` roots are merged only with each other, into a batch of their own,
  // so that part can be shown and hidden on its own)
  const regionOf = (o) => { for (let p = o; p; p = p.parent) { const i = split.indexOf(p); if (i >= 0) return i + 1; } return 0; };
  const skipSet = new Set(skip);
  const meshes = [];
  for (const root of roots) {
    root.traverse((o) => {
      for (let p = o; p && p !== root.parent; p = p.parent) if (skipSet.has(p)) return;
      if (ok(o)) meshes.push(o);
    });
  }
  // snapshot, run the animations through their states, and see what changed
  scene.updateMatrixWorld(true);
  const snap = (o) => ({ m: o.matrixWorld.clone(), v: shown(o), g: o.geometry.attributes.position.version });
  const before = new Map(meshes.map((o) => [o, snap(o)]));
  const mats = new Map();
  meshes.forEach((o) => mats.set(o.material, matKey(o.material)));
  const moving = new Set(), changedMat = new Set();
  probe(() => {
    scene.updateMatrixWorld(true);
    for (const o of meshes) {
      if (moving.has(o)) continue;
      const b = before.get(o);
      if (!b.m.equals(o.matrixWorld) || b.v !== shown(o) || b.g !== o.geometry.attributes.position.version) moving.add(o);
    }
    for (const [m, k] of mats) if (!changedMat.has(m) && matKey(m) !== k) changedMat.add(m);
  });

  // group the still meshes by material look (or by the material itself if it changes over time),
  // shadow flags and cell
  const groups = new Map(), sharedMat = new Map();
  const sphere = new THREE.Sphere();
  // plain one-colour materials that differ only in colour are put together too: the colour goes into
  // the vertices instead (it multiplies the same way, so it looks the same), one draw for all of them
  const tintKey = (m) => noColor(mats.get(m));
  for (const o of meshes) {
    if (moving.has(o) || !before.get(o).v) continue;
    const m = o.material, live = changedMat.has(m);
    const mk = live ? 'live:' + m.uuid : tintable(m) ? tintKey(m) : mats.get(m);
    if (!sharedMat.has(mk)) sharedMat.set(mk, m);
    o.geometry.computeBoundingSphere();
    sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    const region = regionOf(o);
    const key = [mk, o.castShadow, o.receiveShadow, !!m.map, region, Math.floor(sphere.center.x / CELL), Math.floor(sphere.center.z / CELL)].join('#');
    if (!groups.has(key)) groups.set(key, { mat: sharedMat.get(mk), cast: o.castShadow, recv: o.receiveShadow, uv: !!m.map, tint: !live && tintable(m), region, list: [] });
    groups.get(key).list.push(o);
  }

  // the ones left alone in their cell are put together board-wide instead (one draw for all of them;
  // a merged mesh that spans the board can't be culled, but a lone small mesh hardly ever is anyway)
  const lone = new Map();
  for (const [key, gr] of groups) {
    if (gr.list.length > 1) continue;
    groups.delete(key);
    const k = key.split('#').slice(0, 5).join('#');
    if (!lone.has(k)) lone.set(k, { ...gr, list: [] });
    lone.get(k).list.push(gr.list[0]);
  }
  for (const [k, gr] of lone) groups.set('lone:' + k, gr);

  let merged = 0, removed = 0;
  const tintMats = new Map();
  const batches = [0, ...split].map((_, i) => { const b = new THREE.Group(); b.name = i ? 'static-batch-' + i : 'static-batch'; return b; });
  for (const gr of groups.values()) {
    if (gr.list.length < 2) continue;
    const geos = [];
    const tinted = gr.tint && gr.list.some((o) => !o.material.color.equals(gr.list[0].material.color));
    for (const o of gr.list) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const vc = gr.mat.vertexColors;
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && !(gr.uv && name === 'uv') && !(vc && name === 'color')) g.deleteAttribute(name);
      if (tinted) tintGeo(g, o.material.color);
      if (!g.attributes.normal) g.computeVertexNormals();
      if ((gr.uv && !g.attributes.uv) || (vc && !g.attributes.color)) { g.dispose(); g = null; break; }
      g.clearGroups();
      g.applyMatrix4(o.matrixWorld);
      if (o.matrixWorld.determinant() < 0) flip(g); // mirrored: keep the faces pointing out
      geos.push(g);
    }
    if (geos.length !== gr.list.length) { geos.forEach((g) => g && g.dispose()); continue; }
    const geo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!geo) continue;
    let mat = gr.tint ? gr.list[0].material : gr.mat; // (a colour group whose meshes all share one colour keeps that colour's own material)
    if (tinted) {
      const k = mats.get(gr.mat);
      if (!tintMats.has(k)) tintMats.set(k, tintMat(gr.mat));
      mat = tintMats.get(k);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = gr.cast;
    mesh.receiveShadow = gr.recv;
    mesh.matrixAutoUpdate = false;
    batches[gr.region].add(mesh);
    merged++;
    let at = 0;
    for (const o of gr.list) {
      const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count);
      noteMerged(o, o.parent, mesh, at, n); // (the things the car can knock over: where they went)
      at += n;
      o.parent.remove(o); removed++;
    }
  }
  batches.forEach((b) => scene.add(b));
  return { batches, merged, removed, kept: meshes.length - removed, moving: moving.size, liveMats: changedMat.size };
}

// reverse the winding of a non-indexed geometry
function flip(g) {
  for (const a of Object.values(g.attributes)) {
    const s = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++) {
      const t = arr[(i + 1) * s + k]; arr[(i + 1) * s + k] = arr[(i + 2) * s + k]; arr[(i + 2) * s + k] = t;
    }
  }
}

// Merge a group's plain meshes into a few named meshes of its own, one per material look (bakeStatic
// leaves named meshes alone). For things that are shown and hidden as one, like the mountain's trees
// and buildings, which are hidden while the car is in the cave: they'd stay separate otherwise.
const mgTint = new Map();
export function mergeGroup(group, name) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  const groups = new Map(), byKey = new Map();
  group.traverse((o) => {
    if (!ok(o) || !shown(o)) return;
    const m = o.material, glowing = Object.values(glow).includes(m) || m.userData.neon;
    const tint = !glowing && tintable(m);
    let k = glowing ? 'g:' + m.uuid : tint ? noColor(matKey(m)) : matKey(m);
    if (!byKey.has(k)) byKey.set(k, m);
    k = [k, o.castShadow, o.receiveShadow, !!m.map].join('#');
    if (!groups.has(k)) groups.set(k, { mat: byKey.get(k.split('#')[0]), cast: o.castShadow, recv: o.receiveShadow, tint, list: [] });
    groups.get(k).list.push(o);
  });
  let n = 0;
  for (const gr of groups.values()) {
    const geos = [];
    const uv = !!gr.mat.map, vc = gr.mat.vertexColors;
    const tinted = gr.tint && gr.list.some((o) => !o.material.color.equals(gr.list[0].material.color));
    for (const o of gr.list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && !(uv && a === 'uv') && !(vc && a === 'color')) g.deleteAttribute(a);
      if (tinted) tintGeo(g, o.material.color);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.clearGroups();
      m4.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(m4);
      if (m4.determinant() < 0) flip(g);
      geos.push(g);
    }
    if (geos.some((g) => (uv && !g.attributes.uv) || (vc && !g.attributes.color))) { geos.forEach((g) => g.dispose()); continue; }
    const geo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, tinted ? (mgTint.get(gr.mat) || mgTint.set(gr.mat, tintMat(gr.mat)).get(gr.mat)) : gr.tint ? gr.list[0].material : gr.mat);
    mesh.name = name + '-' + n++;
    mesh.castShadow = gr.cast;
    mesh.receiveShadow = gr.recv;
    group.add(mesh);
    let at = 0;
    for (const o of gr.list) {
      const c = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
      noteMerged(o, o.parent, mesh, at, c);
      at += c;
      o.parent.remove(o);
    }
  }
  return n;
}
