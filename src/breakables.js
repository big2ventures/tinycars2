import * as THREE from 'three';
import { heightAt } from './terrain.js';

// Little things the car can knock over instead of stopping dead on them: small trees and palms,
// bushes and ferns, cacti, flags, beach umbrellas and tyre stacks. Driven into at speed, a tree
// topples over away from the car, a bush gets squashed flat with a puff of leaves, a tyre stack
// tumbles off, and the car only loses a little speed. A while later, once the car is well away,
// each one springs back up where it was. (Big rocks, buildings and the mountains stay solid.)
//
// A breakable is registered where it's placed (breakable(ctx, obj, kind), right after its
// footprint goes into ctx.taken): the footprint gets a fourth entry pointing back at it, which
// is how drive mode finds it. Most of the world's still meshes are merged into big batches
// (bake.js), so bake.js notes where each breakable's triangles went in its batch; knocking one
// over squeezes those triangles to nothing and puts its own meshes back in the scene to animate.

const SLOW = { tree: 0.1, palm: 0.08, bush: 0.03, cactus: 0.06, pole: 0.03, stack: 0.05 };
export const MIN_SPEED = 2.2; // slower than this, they're still in the way
const REGROW = 18; // seconds before one springs back up (once the car is far enough away)

const all = [];
let hooks = { refresh: null, onSmash: null };
export const setBreakHooks = (h) => Object.assign(hooks, h);

export function breakable(ctx, obj, kind = 'tree') {
  const f = ctx.taken[ctx.taken.length - 1];
  const e = { kind, obj, f, broken: false, parts: [], meshes: [], phase: null, t: 0 };
  obj.traverse((o) => { if (o.isMesh) o.userData.brk = e; });
  // the colour of its leaves (or whatever it's mostly made of), for the bits that fly off it
  let best = null;
  obj.traverse((o) => { if (o.isMesh && o.material?.color && (!best || o.position.y > best.position.y)) best = o; });
  e.color = best ? '#' + best.material.color.getHexString() : '#6cbf4a';
  f[3] = e;
  all.push(e);
  return e;
}

// (bake.js) a breakable's mesh was merged into `mesh`, as `count` vertices from `start`; it was
// a child of `parent`
export function noteMerged(o, parent, mesh, start, count) {
  const e = o.userData.brk;
  if (!e) return;
  e.parts.push({ mesh, start, count, keep: null });
  e.meshes.push([o, parent]);
}

function squeeze(p, gone) {
  const a = p.mesh.geometry.attributes.position, arr = a.array, i0 = p.start * 3, i1 = (p.start + p.count) * 3;
  if (!p.keep) p.keep = arr.slice(i0, i1);
  if (gone) for (let i = i0; i < i1; i += 3) { arr[i] = arr[i0]; arr[i + 1] = arr[i0 + 1]; arr[i + 2] = arr[i0 + 2]; }
  else arr.set(p.keep, i0);
  a.clearUpdateRanges?.();
  a.addUpdateRange?.(i0, i1 - i0);
  a.needsUpdate = true;
  hooks.refresh?.(p.mesh);
}

function showOwn(e, on) {
  for (const [o, parent] of e.meshes) {
    if (on) { o.userData.live = true; if (o.parent !== parent) parent.add(o); }
    else o.removeFromParent();
  }
}

const q = new THREE.Quaternion(), axis = new THREE.Vector3();

// knock it over, going (dx, dz) at speed sp; returns how much of its speed the car loses
export function smash(e, dx, dz, sp) {
  e.broken = true;
  e.phase = 'fall';
  e.t = 0;
  const o = e.obj;
  if (!e.p0) { e.p0 = o.position.clone(); e.q0 = o.quaternion.clone(); e.s0 = o.scale.clone(); }
  showOwn(e, true);
  e.parts.forEach((p) => squeeze(p, true));
  e.dx = dx; e.dz = dz; e.sp = sp;
  e.th = 0; e.w = 1.2 + sp * 0.22; // (a tree: how far over it's leant, and how fast it's going over)
  const side = (Math.random() - 0.5) * 3; e.vx = dx * sp * 1.05 - dz * side; e.vz = dz * sp * 1.05 + dx * side; e.vy = 2.8 + sp * 0.15; e.y = 0; e.spin = 6 + sp; // (a tyre stack: flying off)
  e.ox = 0; e.oz = 0;
  const wp = new THREE.Vector3(); o.getWorldPosition(wp);
  hooks.onSmash?.(e, wp.x, wp.y, wp.z, dx, dz, sp);
  return SLOW[e.kind] ?? 0.05;
}

const ease = (t) => 1 - Math.pow(1 - Math.min(1, t), 3);
function pose(e) {
  const o = e.obj;
  o.position.copy(e.p0);
  o.quaternion.copy(e.q0);
  o.scale.copy(e.s0);
}

export function tickBreakables(dt, car) {
  for (const e of all) {
    if (!e.phase) continue;
    e.t += dt;
    const o = e.obj;
    if (e.phase === 'fall') {
      pose(e);
      if (e.kind === 'bush') {
        // squashed flat, with a wobble
        const k = ease(e.t / 0.14), wob = Math.sin(e.t * 22) * Math.exp(-e.t * 6) * 0.12;
        o.scale.set(e.s0.x * (1 + 0.35 * k), e.s0.y * (1 - 0.7 * k + wob), e.s0.z * (1 + 0.35 * k));
        o.position.x += e.dx * 0.15 * k; o.position.z += e.dz * 0.15 * k;
      } else if (e.kind === 'stack') {
        // flies off, tumbling, bounces and rolls to a stop
        e.vy -= 14 * dt;
        e.ox += e.vx * dt; e.oz += e.vz * dt; e.y += e.vy * dt;
        const gx = e.p0.x + e.ox, gz = e.p0.z + e.oz, gy = heightAt(gx, gz) - 0.03 - e.p0.y;
        if (e.y < gy) { e.y = gy; e.vy = Math.abs(e.vy) > 1 ? -e.vy * 0.35 : 0; e.vx *= 0.55; e.vz *= 0.55; e.spin *= 0.5; }
        e.th += e.spin * dt;
        o.position.set(gx, e.p0.y + e.y, gz);
        axis.set(e.dz, 0, -e.dx).normalize();
        o.quaternion.premultiply(q.setFromAxisAngle(axis, Math.min(e.th, Math.PI / 2 + Math.max(0, e.th - Math.PI / 2) * 0.3)));
      } else {
        // a tree (or a cactus, a flag): topples over away from the car, falling faster as it goes,
        // with a little bounce as it lands
        const lie = e.kind === 'pole' ? 1.5 : 1.38;
        e.w += (3 + 10 * Math.sin(e.th)) * dt;
        e.th += e.w * dt;
        if (e.th > lie) { e.th = lie; e.w = Math.abs(e.w) > 0.8 ? -e.w * 0.22 : 0; }
        axis.set(e.dz, 0, -e.dx).normalize();
        o.quaternion.premultiply(q.setFromAxisAngle(axis, e.th));
        const slide = Math.min(0.5, e.sp * 0.04) * ease(e.t / 0.5);
        o.position.x += e.dx * slide; o.position.z += e.dz * slide;
      }
      // then it sinks away into the ground
      const T = e.kind === 'bush' ? 1e9 : 2.2;
      if (e.t > T) {
        const k = Math.min(1, (e.t - T) / 0.6);
        o.scale.multiplyScalar(Math.max(0.001, 1 - k));
        o.position.y -= k * 0.25;
        if (k >= 1) { e.phase = 'gone'; o.visible = false; if (e.meshes.length) showOwn(e, false); }
      }
      if (e.t > REGROW && far(e, car)) regrow(e);
    } else if (e.phase === 'gone') {
      if (e.t > REGROW && far(e, car)) regrow(e);
    } else if (e.phase === 'grow') {
      // springs back up where it was, with a bounce
      pose(e);
      const k = Math.min(1, e.t / 0.55), s = k < 1 ? 1 - Math.cos(k * 7.5) * Math.exp(-k * 5) : 1;
      o.scale.set(e.s0.x * s, e.s0.y * s, e.s0.z * s);
      if (k >= 1) {
        pose(e);
        e.phase = null;
        if (e.meshes.length) { showOwn(e, false); e.parts.forEach((p) => squeeze(p, false)); }
      }
    }
  }
}

const far = (e, car) => !car || Math.hypot(car.x - e.f[0], car.z - e.f[1]) > 16;
function regrow(e) {
  e.phase = 'grow';
  e.t = 0;
  e.broken = false;
  e.obj.visible = true;
  showOwn(e, true);
}

export const breakables = all;
