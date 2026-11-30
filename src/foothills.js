import * as THREE from 'three';
import { P } from './palette.js';
import { FOOTHILLS, spurIn, spurWarm, spurHeight, heightAt, nearestRoad, ROAD_W } from './terrain.js';
import { mat, shadowy, makeContext, rock } from './props.js';
import { basaltColumns, charredTree, crackAt } from './lava.js';
import { saguaro, barrelCactus } from './desert.js';

// The foothills east of Mountain Pass's mountain (their ground is in terrain.js: FOOTHILLS). Here: what
// grows and lies on them. Towards Lava Island, basalt columns, charred trees, black boulders and
// glowing cracks round their feet; towards the desert, sandstone boulders and cacti. Nothing solid is
// put on the scree round their feet, so there's no pocket there for a car to get stuck in.

// first, the trees and odds and ends the tiles next door scattered where the foothills now stand
export function clearSpurs(ctxs) {
  const box = new THREE.Box3(), size = new THREE.Vector3();
  for (const c of ctxs) {
    for (const o of [...c.group.children]) {
      if (o.isLight || spurIn(o.position.x, o.position.z) > 1.46) continue;
      box.setFromObject(o).getSize(size);
      if (Math.max(size.x, size.z) > 3.5) continue;
      c.group.remove(o);
    }
    // (and the lamps' lights, if a lamp went)
    const kept = (l) => { for (let p = l; p; p = p.parent) if (p === c.group) return true; return false; };
    if (c.lights) c.lights = c.lights.filter(kept);
    for (let k = c.taken.length - 1; k >= 0; k--) {
      const [x, z] = c.taken[k];
      if (spurIn(x, z) < 1.46) c.taken.splice(k, 1);
    }
  }
}

const sandRockM = P.canyonRock.map((h) => mat(h)), basaltM = P.basalt.map((h) => mat(h));

export function buildFoothills() {
  const ctx = makeContext(4411);
  const { rand } = ctx;
  const cracks = new THREE.Group();
  // a spot on one of them: q (how far out from its middle, 1 at the foot of its rock) in [q0, q1]
  const spotOn = (m, q0, q1) => {
    for (let k = 0; k < 40; k++) {
      const a = rand() * 6.28, q = q0 + rand() * (q1 - q0);
      const c = Math.cos(m.a), s = Math.sin(m.a), u = Math.cos(a) * q * m.rx, v = Math.sin(a) * q * m.rz;
      const x = m.x + u * c + v * s, z = m.z - u * s + v * c;
      if (nearestRoad(x, z).d < ROAD_W / 2 + 1.2) continue;
      const y = heightAt(x, z), slope = Math.hypot(heightAt(x + 0.3, z) - y, heightAt(x, z + 0.3) - y) / 0.3;
      return { x, z, y, slope, w: spurWarm(x, z) };
    }
    return null;
  };
  for (const m of FOOTHILLS) {
    const big = m.rx * m.rz;
    // on the rock: basalt columns and charred trees, or sandstone boulders and cacti (out of reach:
    // inside its solid part, so they're never in a car's way)
    for (let n = 0; n < Math.round(big * 0.9); n++) {
      const p = spotOn(m, 0.15, 1.05);
      if (!p || spurHeight(p.x, p.z) < 0.4) continue;
      const warm = p.w > 0.5;
      const r = rand();
      if (!warm) {
        if (r < 0.2 && p.slope < 1.6) {
          const g = basaltColumns(rand, 3 + Math.floor(rand() * 3));
          g.scale.setScalar(0.7 + rand() * 0.4);
          g.position.set(p.x, p.y - 0.15, p.z);
          g.rotation.y = rand() * 6.28;
          ctx.group.add(g);
        } else if (r < 0.5 && p.slope < 1.2) {
          const t = charredTree(rand, 0.7 + rand() * 0.4);
          t.position.set(p.x, p.y - 0.06, p.z);
          t.rotation.y = rand() * 6.28;
          ctx.group.add(t);
        } else rock(ctx, p.x, p.z, 0.25 + rand() * 0.35, basaltM[n % 3]);
      } else if (r < 0.45) rock(ctx, p.x, p.z, 0.25 + rand() * 0.4, sandRockM[n % 4]);
      else if (p.slope < 1.0) {
        const c = r < 0.75 ? saguaro(rand) : barrelCactus(rand);
        c.scale.setScalar(r < 0.75 ? 0.65 + rand() * 0.25 : 1);
        c.position.set(p.x, p.y - 0.05, p.z);
        c.rotation.y = rand() * 6.28;
        ctx.group.add(shadowy(c));
      }
    }
    // round the feet of the basalt ones: glowing cracks in the scree (flat: you drive over them)
    if (spurWarm(m.x, m.z) < 0.4) for (let n = 0; n < 3; n++) { const p = spotOn(m, 1.0, 1.4); if (p && p.slope < 0.7) crackAt(cracks, rand, p.x, p.z); }
  }
  ctx.group.add(cracks);
  return ctx;
}
