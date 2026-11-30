import * as THREE from 'three';

// Neon for the harbor circuit: tubes, signs and kerbs. They glow softly by day and brightly at
// dusk (the day/dusk switch in main.js calls setNeonTime).
const tube = (color, day = 0.7, dusk = 2.6, base = color) => {
  const m = new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: day, flatShading: true, roughness: 0.4 });
  m.userData.neon = [day, dusk];
  return m;
};

export const neon = {
  pink: tube('#ff4fd8'),
  cyan: tube('#3ff0ff'),
  violet: tube('#9a6bff'),
  yellow: tube('#ffd84a'),
  lime: tube('#8dff6a'),
  red: tube('#ff3b5c'),
  // the kerbs: plain red and white by day, glowing at dusk
  kerbRed: tube('#ff2f6d', 0, 1.25, '#e8453c'),
  kerbWhite: tube('#7ff6ff', 0, 0.85, '#f6f1ea'),
  // warm signs and windows that glow a little by day too
  warm: tube('#ffb35c', 0.35, 1.9, '#ffd9a0'),
};

export function setNeonTime(t) {
  for (const m of Object.values(neon)) {
    const [a, b] = m.userData.neon;
    m.emissiveIntensity = a + (b - a) * t;
  }
}
