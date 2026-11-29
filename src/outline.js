import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// Cartoon ink lines: the scene is rendered once more with face normals and depth,
// then a screen pass draws dark lines wherever depth jumps (silhouettes)
// or the surface turns sharply (box corners, roof ridges). Gentle facets on hills stay clean.
const OutlineShader = {
  uniforms: {
    tDiffuse: { value: null },
    tNormal: { value: null },
    tDepth: { value: null },
    resolution: { value: new THREE.Vector2(1, 1) },
    cameraNear: { value: 0.5 },
    cameraFar: { value: 300 },
    thickness: { value: 1 },
    lineColor: { value: new THREE.Color('#1c1a22') },
    strength: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse, tNormal, tDepth;
    uniform vec2 resolution;
    uniform float cameraNear, cameraFar, thickness, strength;
    uniform vec3 lineColor;
    varying vec2 vUv;
    float viewDepth(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar); }
    vec3 normalAt(vec2 uv) { return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }
    void main() {
      vec2 px = thickness / resolution;
      float d = viewDepth(vUv);
      vec3 n = normalAt(vUv);
      float de = 0.0, ne = 0.0;
      vec2 o[4];
      o[0] = vec2(px.x, 0.0); o[1] = vec2(-px.x, 0.0); o[2] = vec2(0.0, px.y); o[3] = vec2(0.0, -px.y);
      for (int i = 0; i < 4; i++) {
        float di = viewDepth(vUv + o[i]);
        de = max(de, (di - d) / max(min(d, di), 1.0));
        ne = max(ne, 1.0 - dot(n, normalAt(vUv + o[i])));
      }
      float depthEdge = smoothstep(0.035, 0.07, de);
      float normalEdge = smoothstep(0.35, 0.6, ne);
      float e = max(depthEdge, normalEdge) * strength;
      vec4 c = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(mix(c.rgb, lineColor, e), c.a);
    }`,
};

export function createOutline(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    depthTexture: new THREE.DepthTexture(size.x, size.y),
    type: THREE.HalfFloatType,
  });
  const normalMat = new THREE.MeshNormalMaterial({ flatShading: true });
  const normalMat2 = new THREE.MeshNormalMaterial({ flatShading: true, side: THREE.DoubleSide }); // for thin sheets like the bed's curtains
  // Round blobs (tree crowns, rocks, clouds, fruit) get one flat colour in the normal pass,
  // so only their silhouette is inked, not little dots where their facets meet.
  const softMat = new THREE.MeshBasicMaterial({ color: 0x8080ff });
  const isSoft = (m) => m.userData.softInk ?? /Icosahedron|Dodecahedron/.test(m.geometry.type);
  const swapped = [], hidden = []; // tiny bits like flowers skip ink entirely
  const pass = new ShaderPass(OutlineShader);
  pass.uniforms.tNormal.value = target.texture;
  pass.uniforms.tDepth.value = target.depthTexture;

  const clear = new THREE.Color();
  function renderNormals() {
    if (!pass.enabled) return;
    const { background, fog } = scene;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    const prevClear = renderer.getClearColor(clear).clone();
    const prevAlpha = renderer.getClearAlpha();
    scene.background = null;
    scene.fog = null;
    scene.traverse((o) => {
      if (!o.isMesh) { if (o.isSprite && o.visible) { hidden.push(o); o.visible = false; } return; }
      if (o.userData.noInk && o.visible) { hidden.push(o); o.visible = false; return; }
      swapped.push(o, o.material);
      o.material = isSoft(o) ? softMat : o.material.side === THREE.DoubleSide ? normalMat2 : normalMat;
    });
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(prevClear, prevAlpha);
    renderer.shadowMap.autoUpdate = shadowAuto;
    for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];
    swapped.length = 0;
    hidden.forEach((o) => (o.visible = true));
    hidden.length = 0;
    scene.background = background;
    scene.fog = fog;
    pass.uniforms.cameraNear.value = camera.near;
    pass.uniforms.cameraFar.value = camera.far;
  }

  function setSize() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    target.setSize(s.x, s.y);
    pass.uniforms.resolution.value.copy(s);
    // about 0.9 CSS pixels each side of an edge, at any screen density
    pass.uniforms.thickness.value = 0.9 * renderer.getPixelRatio();
  }
  setSize();

  return { pass, renderNormals, setSize };
}
