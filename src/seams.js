import * as THREE from 'three';
import { P } from './palette.js';
import { SEAMS, heightAt, nearestRoadAll, ROAD_W, sea, summit, sky, SNOW_ROAD } from './terrain.js';
import { makeContext, mat, shadowy, leafMats, pineTree } from './props.js';
import { breakable } from './breakables.js';
import { toTunnel, LEN2 } from './mountain.js';

// Where two areas meet (seams.js goes with the colour tongues in terrain.js's seamWarp): a loose
// scatter of little things straddling the line, so neither side stops at it. Pebbles and stones,
// tufts of grass, flower clumps, a few low bushes and the odd small pine, in the colours of the
// areas either side. Never on or beside a road, in water, on steep ground or on anything already
// there; the bushes and pines knock over like the others, the rest is too small to be in the way.

const STONE = {
  meadow: ['#a9a49a', '#b8b2a6', '#9c978d'],
  ridge: ['#b8a493', '#cfc2b4', '#a89684'],
  snow: ['#aeb9ca', '#9ba9bd', '#c7d0dc'],
  jungle: ['#7f9a52', '#8a8070', '#6f6a5c'],
  harbor: ['#c9c2b4', '#b4aa98', '#d8cfbd'],
};
const style = (name) =>
  name === 'Lantern Ridge' || name === 'Mountain Pass' ? 'ridge'
    : name === 'Snowy Peaks' ? 'snow'
      : name === 'Back Country' ? 'jungle'
        : name === 'Lighthouse Cove' || name === 'Hilltop Raceway' ? 'harbor' : 'meadow';
const stoneMats = {}; for (const k in STONE) stoneMats[k] = STONE[k].map((h) => mat(h));
const tuftMats = [mat(P.grassLow), mat(P.grassEdge), mat(P.grassHigh || P.grassLow)];
const flowerMats = P.flower.map((c) => mat(c, { roughness: 0.6 }));
const petal = new THREE.IcosahedronGeometry(0.075, 0);
const pebble = new THREE.DodecahedronGeometry(1, 0);

function roomy(others, x, z, r) {
  for (const c of others) for (const t of c.taken) if (Math.hypot(t[0] - x, t[1] - z) < t[2] + r) return false;
  return true;
}
function okSpot(x, z, others, r) {
  const { s, v } = toTunnel(x, z);
  if (s > -1.5 && s < LEN2 + 1.5 && v > -0.9 && v < 9.6) return false; // (Mountain Pass's mountain)
  if (nearestRoadAll(x, z).d < ROAD_W / 2 + 1.0 + r) return false;
  const y = heightAt(x, z);
  if (y < -0.05 || Math.hypot(x - sea.x, z - sea.z) < sea.r + 1) return false;
  const sl = Math.max(Math.abs(heightAt(x + 0.4, z) - y), Math.abs(heightAt(x - 0.4, z) - y), Math.abs(heightAt(x, z + 0.4) - y), Math.abs(heightAt(x, z - 0.4) - y));
  if (sl > 0.3) return false;
  return roomy(others, x, z, r + 0.1);
}

export function buildSeams(others = []) {
  const ctx = makeContext(6061);
  const { rand } = ctx;
  const all = [...others, ctx];
  for (const m of SEAMS) {
    const len = Math.hypot(m.x1 - m.x0, m.z1 - m.z0), ux = (m.x1 - m.x0) / len, uz = (m.z1 - m.z0) / len;
    const sa = style(m.a), sb = style(m.b);
    for (let t = 0.4; t < len - 0.4; t += 0.45 + rand() * 0.6) {
      // (mostly close to the line, thinning out a few metres either side)
      const off = (rand() + rand() + rand() - 1.5) * 2.6;
      const x = m.x0 + ux * t + m.nx * off, z = m.z0 + uz * t + m.nz * off;
      const side = off + (rand() - 0.5) * 2 < 0 ? sa : sb;
      const k = rand();
      if (k < 0.34) {
        // a few pebbles and a stone
        if (!okSpot(x, z, all, 0.3)) continue;
        const n = 2 + Math.floor(rand() * 3), ms = stoneMats[side];
        for (let j = 0; j < n; j++) {
          const px = x + (rand() - 0.5) * 0.8, pz = z + (rand() - 0.5) * 0.8, r = j === 0 ? 0.16 + rand() * 0.2 : 0.06 + rand() * 0.08;
          const st = new THREE.Mesh(pebble, ms[Math.floor(rand() * ms.length)]);
          st.scale.set(r, r * (0.55 + rand() * 0.25), r * (0.8 + rand() * 0.4));
          st.rotation.set(rand(), rand() * 3, rand());
          st.position.set(px, heightAt(px, pz) + r * 0.15, pz);
          shadowy(st); ctx.group.add(st);
        }
      } else if (k < 0.68) {
        // a tuft of grass
        if (!okSpot(x, z, all, 0.2) || side === 'snow') continue;
        const tuft = new THREE.Group();
        const n = 4 + Math.floor(rand() * 4);
        for (let j = 0; j < n; j++) {
          const b = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26 + rand() * 0.2, 4), tuftMats[j % tuftMats.length]);
          const a = rand() * 6.28, d = rand() * 0.14;
          b.position.set(Math.cos(a) * d, 0.12, Math.sin(a) * d);
          b.rotation.set((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
          tuft.add(b);
        }
        tuft.position.set(x, heightAt(x, z) - 0.03, z);
        ctx.group.add(tuft);
      } else if (k < 0.86) {
        // a clump of flowers
        if (!okSpot(x, z, all, 0.3) || side === 'snow') continue;
        const fm = flowerMats[Math.floor(rand() * flowerMats.length)];
        for (let j = 0; j < 5; j++) {
          const px = x + (rand() - 0.5) * 0.7, pz = z + (rand() - 0.5) * 0.7;
          const fl = new THREE.Mesh(petal, fm);
          fl.position.set(px, heightAt(px, pz) + 0.08, pz);
          fl.userData.noInk = true;
          ctx.group.add(fl);
        }
      } else if (k < 0.96) {
        // a low bush
        if (!okSpot(x, z, all, 0.5)) continue;
        const g = new THREE.Group(), lm = leafMats[Math.floor(rand() * leafMats.length)];
        const s = 0.7 + rand() * 0.4;
        for (let j = 0; j < 3; j++) {
          const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.3 - j * 0.05) * s, 0), lm);
          b.position.set((j - 1) * 0.22 * s, 0.2 * s, (rand() - 0.5) * 0.2);
          b.scale.y = 0.8;
          g.add(b);
        }
        shadowy(g);
        ctx.place(g, { x, z, y: heightAt(x, z) - 0.04, yaw: rand() * 6.28 }, 0.45);
        breakable(ctx, g, 'bush');
      } else {
        // the odd small pine
        if (!okSpot(x, z, all, 0.6)) continue;
        const tree = shadowy(pineTree(rand, 0.55 + rand() * 0.3, leafMats[Math.floor(rand() * leafMats.length)]));
        ctx.place(tree, { x, z, y: heightAt(x, z) - 0.05, yaw: rand() * 6.28 }, 0.45);
        breakable(ctx, tree, 'tree');
      }
    }
  }
  roadMarks(ctx);
  ctx.count = ctx.group.children.length;
  return ctx;
}

// Red-and-white snow poles where the drift mountain's road goes into the snow (no colliders: they
// stand just off the road and are too thin to be in the way)
function roadMarks(ctx) {
  // the snow poles
  const red = mat('#e8463a'), white = mat('#fbfbff'), refl = mat('#ffb83b', { emissive: '#ffb83b', emissiveIntensity: 0.5 });
  const segG = new THREE.CylinderGeometry(0.045, 0.05, 0.24, 6);
  for (const [k, sd] of [[SNOW_ROAD.iS - 8, 1], [SNOW_ROAD.iS - 2, -1], [SNOW_ROAD.iS + 34, 1], [SNOW_ROAD.iS + 40, -1]]) {
    const p = summit[k], o = p.hw + 0.42, x = p.x + p.nx * o * sd, z = p.z + p.nz * o * sd;
    const g = new THREE.Group();
    for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(segG, j % 2 ? white : red); m.position.y = 0.12 + j * 0.24; g.add(m); }
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.07), refl); r.position.y = 1.0; g.add(r);
    g.position.set(x, heightAt(x, z) - 0.05, z); g.rotation.z = (sd * 0.04);
    shadowy(g); ctx.group.add(g);
  }
  // (the Sky Fair's road already has its big banner over it where it leaves the track)
}
