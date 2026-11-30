import * as THREE from 'three';
import { P } from './palette.js';
import { TILES, TUNNEL, road, heightAt, nearestRoad, ROAD_W } from './terrain.js';
import { mat, shadowy, makeContext, scatterTrees, scatterFlowers, rock, lampsAlong } from './props.js';

// Tile 3: Mountain Pass. A rocky mountain with a road tunnel through it. The half of the mountain
// facing the viewer is sliced away, like a cutaway diorama, so you can see into the tunnel and
// watch the car drive through. The cut face shows layers of rock.

// Tunnel frame: s runs along the tunnel from portal A, v runs from the tunnel centre towards the back.
const A = TUNNEL.a, B = TUNNEL.b;
const LEN = Math.hypot(B.x - A.x, B.z - A.z);
// At the east end (B) the tunnel runs on a little further over the road, under a hood of rock that
// leans out and slopes down from the mountain to a rough rock arch, half buried in the foothills
// beside it, instead of the mountain stopping in a flat wall with a hole in it
export const HOOD = 2.6;
export const LEN2 = LEN + HOOD; // (the tunnel's whole length)
const RAIL_END = LEN2 - 1.0; // (the low front wall stops short of the end, where the road bends away from it)
const dir = { x: (B.x - A.x) / LEN, z: (B.z - A.z) / LEN };
const back = { x: dir.z, z: -dir.x }; // away from the camera side
export const V_CUT = -0.25; // the cut runs right through the tunnel, a little in front of its middle
const V_WALL = 1.8; // tunnel back wall
const V_BACK = 8.6; // where the mountain meets the ground behind
const CEIL = 3.4; // height of the tunnel's vault where it is cut
const V_RAIL = -1.62; // low wall along the open side of the road

export const toTunnel = (x, z) => {
  const dx = x - A.x, dz = z - A.z;
  return { s: dx * dir.x + dz * dir.z, v: dx * back.x + dz * back.z };
};
const fromTunnel = (s, v) => ({ x: A.x + dir.x * s + back.x * v, z: A.z + dir.z * s + back.z * v });

// Can a car be at (x, z)? Used by drive mode: the mountain rock and the low front wall block you,
// the tunnel itself is open.
export function mountainBlocks(x, z, r = 0) {
  const { s, v } = toTunnel(x, z);
  if (s < -r || s > LEN2 + r) return false;
  // the mouths are a little funnel-shaped, so a car coming in wide off the hairpin is steered in
  // along the rock instead of stopping dead against the portal
  const mouth = Math.max(0, 1.4 - Math.min(s + r, LEN2 + r - s)) * 0.9;
  if (s < RAIL_END && v > V_RAIL - 0.22 - r - mouth && v < V_RAIL + 0.22 + r) return true; // front wall
  if (v > V_WALL - 0.15 - r + mouth && v < V_BACK - 1.2) return true; // the mountain behind the tunnel
  return false;
}

function hash(a, b, c) {
  const n = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

// the floor of the tunnel: the road's average height inside it
function floorY() {
  const ys = road.filter((p) => { const t = toTunnel(p.x, p.z); return t.s > 0 && t.s < LEN && Math.abs(t.v) < 1; }).map((p) => p.y);
  return ys.reduce((a, b) => a + b, 0) / ys.length;
}

const basaltC = P.basalt.map((h) => new THREE.Color(h));
function mountainMesh() {
  // Cross-section of the mountain (x = v, y = height above the road), with the tunnel notched
  // out of its front-bottom corner. Extruded along the tunnel.
  const TOP = 7.6;
  const top = [
    [V_BACK, 0.1], [7.3, 1.9], [6.1, 3.8], [4.8, 5.5], [3.4, 6.8], [2.0, 7.6], [0.8, 7.9], [V_CUT, TOP],
  ];
  const face = [];
  for (let y = TOP - 0.5; y > CEIL + 0.2; y -= 0.5) face.push([V_CUT, y]); // many points so the rock layers show
  const outline = [
    [V_WALL, -0.6], [V_BACK + 0.4, -0.6], ...top, ...face, [V_CUT, CEIL],
    [0.5, CEIL - 0.08], [1.1, CEIL - 0.38], [1.5, CEIL - 0.85], [V_WALL, CEIL - 1.5], [V_WALL, 0.6], // vault and back wall
  ];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  let geo = new THREE.ExtrudeGeometry(shape, { depth: LEN2, steps: 16, bevelEnabled: false });
  const pos = geo.attributes.position;
  const above = CEIL + 0.6;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i);
    const s = pos.getZ(i);
    // (over the hood at the east end: the rock pulls in towards the tunnel and comes down, so the
    // end slopes away in a rough shoulder down to the arch)
    const t = Math.min(1, Math.max(0, (s - LEN) / HOOD)), tt = t * t * (3 - 2 * t);
    if (t > 0 && x > V_WALL) x = V_WALL + (x - V_WALL) * (1 - 0.62 * tt);
    if (y > above) {
      // mountain shape: tallest in the middle, lower towards the portals, lumpy everywhere
      const f = (0.5 + 0.5 * Math.pow(Math.sin((Math.PI * Math.min(s, LEN)) / LEN), 0.8)) * (1 - 0.78 * tt);
      const lump = (hash(Math.round(x * 4), Math.round(y * 4), Math.round(s * 4)) - 0.5) * 0.7;
      const peak = 1.4 * Math.exp(-(((s - LEN * 0.42) / 3.2) ** 2) - ((x - 1.5) / 2.5) ** 2);
      y = above + (y - above) * f + lump * (1 + 0.6 * t) + peak;
      if (x > V_CUT + 0.01) x += (hash(Math.round(x * 3), Math.round(s * 3), 7) - 0.5) * 0.5; // the cut face stays flat
    }
    pos.setXY(i, x, y);
  }
  geo.computeVertexNormals();

  // paint faces: layered rock on the cut face and the portal ends, dark rock inside the tunnel,
  // grass on the lower slopes, grey rock higher up and a little snow cap
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const strata = P.strata.map((h) => new THREE.Color(h));
  const nrm = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    va.fromBufferAttribute(pos, i); vb.fromBufferAttribute(pos, i + 1); vc.fromBufferAttribute(pos, i + 2);
    nrm.crossVectors(e1.subVectors(vb, va), e2.subVectors(vc, va)).normalize();
    const cy = (va.y + vb.y + vc.y) / 3, cx = (va.x + vb.x + vc.x) / 3;
    const h = hash(i, 1, 2);
    const inside = cx < V_WALL + 0.05 && cy < CEIL + 0.3;
    const cz = (va.z + vb.z + vc.z) / 3, hood = Math.min(1, Math.max(0, (cz - LEN + 0.6) / (HOOD + 0.6)));
    const cut = nrm.x < -0.9 || (Math.abs(nrm.z) > 0.9 && cz < LEN2 - 0.05); // cut face or the west portal's end
    if (inside) c.set(P.tunnel).offsetHSL(0, 0, (h - 0.5) * 0.04);
    else if (cut) c.copy(strata[Math.floor((cy + 0.6) / 0.8) % strata.length]).offsetHSL(0, 0, (h - 0.5) * 0.03);
    else if (cy > 7.7) c.set(P.snow);
    else if (cy > 4.8 || nrm.y < 0.5 || hood > 0.35) c.set(cy > 6.3 ? P.cliffHigh : P.cliff).offsetHSL(0, 0, (h - 0.5) * 0.05);
    else c.set(h < 0.5 ? P.grassLow : P.grassEdge).offsetHSL(0, 0, (h - 0.5) * 0.04);
    // (and over the hood the mountain's warm rock darkens into the foothills' basalt)
    if (hood > 0 && !inside && !(nrm.x < -0.9)) c.lerp(basaltC[i % 3], 0.75 * hood * hood);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mesh = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// A stone frame round a portal, following the tunnel's arch
function portalFrame() {
  const g = new THREE.Group();
  const light = mat(P.portal), dark = mat(P.portalDark);
  const path = [[V_CUT, CEIL - 0.1], [0.5, CEIL - 0.18], [1.1, CEIL - 0.48], [1.45, CEIL - 0.95], [V_WALL - 0.1, CEIL - 1.6], [V_WALL - 0.1, 0]];
  let k = 0;
  for (let p = 0; p < path.length - 1; p++) {
    const [x0, y0] = path[p], [x1, y1] = path[p + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(len / 0.55));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      const block = new THREE.Mesh(new THREE.BoxGeometry(len / n - 0.04, 0.42, 0.34), k++ % 2 ? dark : light);
      block.position.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0);
      block.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      g.add(block);
    }
  }
  return shadowy(g);
}

// The east mouth: a rough arch of rock instead of a stone frame, chunky boulders round the opening
// (warm rock fading to basalt), with a slab jutting out over it as an overhang
function rockArch(rand) {
  const g = new THREE.Group();
  const mats = [P.cliff, P.cliffHigh, P.basalt[1], P.basalt[0], P.basaltLight].map((c) => mat(c));
  const path = [[V_CUT + 0.05, CEIL + 0.05], [0.6, CEIL - 0.05], [1.2, CEIL - 0.45], [1.6, CEIL - 1.1], [V_WALL + 0.1, CEIL - 1.9], [V_WALL + 0.15, CEIL - 2.7], [V_WALL + 0.2, 0.25]];
  const z0 = LEN2 - 0.1;
  for (let p = 0; p < path.length; p++) {
    const [x, y] = path[p];
    const r = 0.42 + rand() * 0.2;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mats[(p + Math.floor(rand() * 2)) % mats.length]);
    b.position.set(x + 0.15, y + 0.2, z0 + (rand() - 0.3) * 0.25);
    b.scale.set(1 + rand() * 0.3, 0.8 + rand() * 0.3, 0.9);
    b.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    g.add(b);
  }
  // the overhang: a flat slab of rock jutting out over the mouth, and a smaller one on it
  const slab = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), mats[2]);
  slab.scale.set(1.5, 0.34, 1.0);
  slab.position.set(0.7, CEIL + 0.55, z0 + 0.35);
  slab.rotation.set(0.08, 0.3, -0.06);
  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), mats[0]);
  cap.scale.set(1.2, 0.5, 0.9);
  cap.position.set(1.5, CEIL + 0.95, z0 - 0.2);
  g.add(slab, cap);
  return shadowy(g);
}

// low stone wall along the open side of the tunnel, so cars stay inside
function frontWall() {
  const g = new THREE.Group();
  const light = mat(P.portal), dark = mat(P.portalDark);
  const n = Math.round(RAIL_END / 0.9);
  for (let k = 0; k < n; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, RAIL_END / n), k % 2 ? dark : light);
    b.position.set(V_RAIL, 0.12, (k + 0.5) * (RAIL_END / n));
    g.add(b);
  }
  return shadowy(g);
}

// tunnel lights: warm lamps on the ceiling, lit day and night
const tunnelGlow = new THREE.MeshStandardMaterial({ color: P.lampGlow, emissive: P.lampGlow, emissiveIntensity: 2.2, flatShading: true });
function ceilingLamps(g, lights) {
  const n = 5;
  for (let k = 0; k < n; k++) {
    const s = ((k + 0.5) / n) * LEN2;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.5), tunnelGlow);
    lamp.position.set(0.55, CEIL - 0.14, s);
    lamp.userData.noInk = true;
    // and a wall lamp on the back wall, which you can see from outside
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.6), tunnelGlow);
    wall.position.set(V_WALL - 0.04, 1.55, s);
    g.add(lamp, wall);
  }
  [0.25, 0.75].forEach((t) => {
    const l = new THREE.PointLight(P.lampGlow, 5, 9, 1.4);
    l.position.set(0.3, CEIL - 0.9, LEN2 * t);
    l.userData.day = true; // (lit in the day too; main.js's pool of lights picks these up)
    g.add(l);
    lights.push(l);
  });
}

// pointy rocky peaks rising behind the cut mountain
function peak(r, h, rand) {
  let geo = new THREE.ConeGeometry(r, h, 7, 3).toNonIndexed();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < h / 2 - 0.01 && y > -h / 2 + 0.01) {
      const k = 1 + (hash(Math.round(pos.getX(i) * 5), Math.round(y * 5), Math.round(pos.getZ(i) * 5)) - 0.5) * 0.35;
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
  }
  geo.translate(0, h / 2, 0);
  geo.computeVertexNormals();
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    if (cy > h * 0.72) c.set(P.snow);
    else if (cy > h * 0.3) c.set(P.cliff).offsetHSL(0, 0, (rand() - 0.5) * 0.06);
    else c.set(P.grassEdge).offsetHSL(0, 0, (rand() - 0.5) * 0.04);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, mat(0xffffff, { vertexColors: true }));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildMountain() {
  const tile = TILES[2];
  const ctx = makeContext(53);
  const y0 = floorY();

  // everything in the tunnel's own frame: x = towards the back, y = up, z = along the tunnel
  const frame = new THREE.Group();
  frame.matrixAutoUpdate = false;
  frame.matrix.makeBasis(
    new THREE.Vector3(back.x, 0, back.z),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(dir.x, 0, dir.z)
  ).setPosition(A.x, y0, A.z);
  frame.add(mountainMesh());
  const fa = portalFrame();
  fa.position.z = -0.05;
  frame.add(fa, rockArch(ctx.rand), frontWall());
  ceilingLamps(frame, ctx.lights);
  ctx.group.add(frame);

  // the mountain's footprint, so trees keep off it (kept inside the tunnel's length, so it doesn't
  // stick out past the portals where a car swings wide into the mouth)
  const n = Math.ceil((LEN - 2.2) / 1.5);
  for (let k = 0, s = 1.1; k <= n; k++, s = 1.1 + ((LEN - 2.2) * k) / n) {
    for (let v = V_WALL + 1.1; v <= V_BACK; v += 1.5) {
      const p = fromTunnel(s, v);
      ctx.taken.push([p.x, p.z, 1.1]);
    }
  }

  // two more peaks behind, so it reads as a range
  [[LEN * 0.2, V_BACK + 0.4, 3.0, 7.4], [LEN * 0.8, V_BACK, 2.6, 6.2]].forEach(([s, v, r, h]) => {
    const p = fromTunnel(s, v);
    const m = peak(r, h, ctx.rand);
    m.position.set(p.x, heightAt(p.x, p.z) - 0.4, p.z);
    m.rotation.y = ctx.rand() * 3;
    ctx.group.add(m);
    ctx.taken.push([p.x, p.z, r + 0.3]);
  });

  // a striped warning post at each tunnel mouth
  [[-1.2, -2.1], [LEN2 + 1.0, -2.9]].forEach(([s, v]) => {
    const p = fromTunnel(s, v);
    const post = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), mat(k % 2 ? P.curbWhite : P.curbRed));
      seg.position.y = 0.11 + k * 0.22;
      post.add(seg);
    }
    ctx.place(shadowy(post), { x: p.x, z: p.z, y: heightAt(p.x, p.z) - 0.02 }, 0.3);
  });

  lampsAlong(ctx, 2, [0.12, 0.3]);

  // pine forest on the foothills, rocks along the hairpin, a few flowers
  const offMountain = (x, z) => {
    const { s, v } = toTunnel(x, z);
    return !(s > -1.5 && s < LEN2 + 1.5 && v > V_CUT - 0.6 && v < V_BACK + 1);
  };
  scatterTrees(ctx, tile, 46, { ok: offMountain, pineOdds: 0.85, blossomOdds: 0.05 });
  for (let k = 0; k < 16; k++) {
    const x = tile.cx + (ctx.rand() * 2 - 1) * 11, z = tile.cz + (ctx.rand() * 2 - 1) * 11;
    if (!offMountain(x, z) || !ctx.free(x, z, 0.4) || nearestRoad(x, z).d < ROAD_W / 2 + 0.5) continue;
    rock(ctx, x, z, 0.2 + ctx.rand() * 0.4);
  }
  scatterFlowers(ctx, tile, 14, offMountain);
  ctx.y0 = y0;
  return ctx;
}
