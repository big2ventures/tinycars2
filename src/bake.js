import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export function bakeStatic(scene, { roots, probe, skip = [] }) {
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
  for (const o of meshes) {
    if (moving.has(o) || !before.get(o).v) continue;
    const m = o.material, live = changedMat.has(m);
    const mk = live ? 'live:' + m.uuid : mats.get(m);
    if (!sharedMat.has(mk)) sharedMat.set(mk, m);
    o.geometry.computeBoundingSphere();
    sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    const key = [mk, o.castShadow, o.receiveShadow, !!m.map, Math.floor(sphere.center.x / CELL), Math.floor(sphere.center.z / CELL)].join('#');
    if (!groups.has(key)) groups.set(key, { mat: sharedMat.get(mk), cast: o.castShadow, recv: o.receiveShadow, uv: !!m.map, list: [] });
    groups.get(key).list.push(o);
  }

  let merged = 0, removed = 0;
  const batch = new THREE.Group();
  batch.name = 'static-batch';
  for (const gr of groups.values()) {
    if (gr.list.length < 2) continue;
    const geos = [];
    for (const o of gr.list) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const vc = gr.mat.vertexColors;
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && !(gr.uv && name === 'uv') && !(vc && name === 'color')) g.deleteAttribute(name);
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
    const mesh = new THREE.Mesh(geo, gr.mat);
    mesh.castShadow = gr.cast;
    mesh.receiveShadow = gr.recv;
    mesh.matrixAutoUpdate = false;
    batch.add(mesh);
    merged++;
    for (const o of gr.list) { o.parent.remove(o); removed++; }
  }
  scene.add(batch);
  return { merged, removed, kept: meshes.length - removed, moving: moving.size, liveMats: changedMat.size };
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
