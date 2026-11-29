import * as THREE from 'three';
import { P } from './palette.js';

// Shared glowing materials. The day/dusk switch in main.js turns these up and down.
const lit = (color, emissive = color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, flatShading: true, roughness: 0.6, ...extra });

export const glow = {
  lamp: lit(P.lampGlow),
  window: lit(P.window, P.windowGlow, { roughness: 0.4 }),
  head: lit(P.headlight),
  tail: lit(P.taillight),
  lantern: lit('#ffb27a', '#ff9a4a'),
  vending: lit(P.vendGlow, P.vendGlow, { roughness: 0.3 }), // glows day and night
  lighthouse: lit(P.lighthouseGlass, P.lampGlow, { roughness: 0.3 }),
  beam: new THREE.MeshBasicMaterial({
    color: P.beam, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }),
};
