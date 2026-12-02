// Little pictures for the part cards (60 x 60). Simple shapes in the garage's colours.
const V = '0 0 60 60';
const svg = (b) => `<svg viewBox="${V}" aria-hidden="true">${b}</svg>`;
const DK = '#3b2c2c', CAR = '#5a4a72', TY = '#2d313b', CR = '#f4ead6', CH = '#e4e8f0', AM = '#ffb340', GL = '#34475a';
const rear = `<path d="M8 46h44l-2-9-8-2-5-8H22l-6 8-7 2z" fill="${CAR}"/><circle cx="18" cy="47" r="5" fill="${TY}"/><circle cx="42" cy="47" r="5" fill="${TY}"/>`;
const front = `<path d="M8 44h44l-2-9-8-2-5-8H22l-6 8-7 2z" fill="${CAR}"/><path d="M23 27h14l4 6H19z" fill="${GL}"/><rect x="11" y="36" width="7" height="4" rx="1" fill="#fff4d6"/><rect x="42" y="36" width="7" height="4" rx="1" fill="#fff4d6"/>`;
const side = `<path d="M4 40h52l-2-8-9-2-6-9H20l-6 9-9 2z" fill="${CAR}"/><path d="M22 23h8v7H17zM33 23h7l5 7H33z" fill="${GL}"/><circle cx="16" cy="42" r="6" fill="${TY}"/><circle cx="44" cy="42" r="6" fill="${TY}"/>`;
const roofBase = `<path d="M6 50h48l-3-12H9z" fill="${CAR}"/><rect x="10" y="35" width="40" height="3" fill="${DK}"/>`;
const wheel = (inner, tyre = TY, tread = '#3d4250') => `<circle cx="30" cy="30" r="22" fill="${tyre}"/><circle cx="30" cy="30" r="22" fill="none" stroke="${tread}" stroke-width="3" stroke-dasharray="7 4"/>${inner}`;
const star = (cx, cy, r1, r2) => { let d = ''; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? r2 : r1; d += (k ? 'L' : 'M') + (cx + Math.cos(a) * r).toFixed(1) + ' ' + (cy + Math.sin(a) * r).toFixed(1); } return d + 'Z'; };
const spokes = (n, col, w = 4) => { let s = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; s += `<path d="M30 30L${(30 + Math.cos(a) * 14).toFixed(1)} ${(30 + Math.sin(a) * 14).toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`; } return s; };
const glowColor = { cyan: '#3ff0ff', pink: '#ff4fc0', amber: '#ffae2a', lime: '#8aff4a', purple: '#a06aff', white: '#fff6ea' };

export function THUMB(slot, id, paint = '#f29a3a', body = 'hatch') {
  const P = paint;
  if (slot === 'spoiler') {
    const parts = {
      none: `<path d="M12 22h36" stroke="#fff6ea" stroke-width="2" stroke-dasharray="3 4" opacity=".5"/>`,
      gold: `<path d="M21 27v-6M39 27v-6" stroke="#ffcc4a" stroke-width="3"/><path d="M10 18l40-2v5l-40 2z" fill="#ffcc4a"/><path d="M10 16h5v8h-5zM45 15h5v8h-5z" fill="#e8a820"/>`,
      wing: `<path d="M21 27V15M39 27V14" stroke="#c9ced9" stroke-width="3"/><path d="M6 12l48-3v6L6 18z" fill="#2f3140"/><path d="M5 8h6v13H5zM49 6h6v13h-6z" fill="#e8504a"/>`,
      duck: `<path d="M13 28h34l3-6H10z" fill="${P}"/>`,
      lip: `<path d="M13 27h34l1-3H12z" fill="${DK}"/>`,
      gt: `<path d="M22 28l3-14M38 28l-3-14" stroke="${DK}" stroke-width="3"/><path d="M4 12h52v5H4z" fill="${DK}"/><path d="M3 9h5v12H3zM52 9h5v12h-5z" fill="${P}"/>`,
      twin: `<path d="M20 28V12M40 28V12" stroke="${CH}" stroke-width="2.5"/><path d="M9 19h42v4H9z" fill="${DK}"/><path d="M11 11h38v4H11z" fill="${P}"/><path d="M7 9h4v16H7zM49 9h4v16h-4z" fill="${DK}"/>`,
      fin: `<path d="M29 28V10h3v18z" fill="${P}"/><path d="M12 12h36v4H12z" fill="${DK}"/>`,
    };
    return svg(rear + (parts[id] || ''));
  }
  if (slot === 'rims') {
    const r = {
      cream: `<circle cx="30" cy="30" r="14" fill="${P}"/><circle cx="30" cy="30" r="6" fill="${CR}"/>`,
      star: `<path d="${star(30, 30, 13, 5.5)}" fill="#ffcf4a"/>`,
      neon: `<circle cx="30" cy="30" r="13" fill="none" stroke="#3ff0ff" stroke-width="3.5"/><circle cx="30" cy="30" r="8" fill="#bffaff"/>`,
      chrome: `<circle cx="30" cy="30" r="14" fill="${CH}"/><circle cx="26" cy="26" r="4" fill="#fff" opacity=".7"/><circle cx="30" cy="30" r="5" fill="${DK}"/>`,
      midnight: `<circle cx="30" cy="30" r="14" fill="${DK}"/><circle cx="30" cy="30" r="5" fill="${P}"/>`,
      gold: `<circle cx="30" cy="30" r="14" fill="#f0be3c"/><circle cx="30" cy="30" r="5" fill="${DK}"/>`,
      spokes: `<circle cx="30" cy="30" r="14" fill="${DK}"/>${spokes(5, CR)}<circle cx="30" cy="30" r="5" fill="${CR}"/>`,
      turbine: `<circle cx="30" cy="30" r="14" fill="${CR}"/>${spokes(8, DK, 2.5)}<circle cx="30" cy="30" r="4" fill="${DK}"/>`,
    };
    return svg(wheel(r[id] || ''));
  }
  if (slot === 'tyres') {
    const hub = `<circle cx="30" cy="30" r="12" fill="${P}"/><circle cx="30" cy="30" r="5" fill="${CR}"/>`;
    const ring = (c) => `<circle cx="30" cy="30" r="17" fill="none" stroke="${c}" stroke-width="3"/>`;
    const t = {
      chunky: wheel(hub), slick: `<circle cx="30" cy="30" r="22" fill="${TY}"/>${hub}`,
      mud: `<circle cx="30" cy="30" r="21" fill="${TY}"/><circle cx="30" cy="30" r="24" fill="none" stroke="${TY}" stroke-width="5" stroke-dasharray="6 5"/>${hub}`,
      whitewall: wheel(ring('#fff6ea') + hub), redline: `<circle cx="30" cy="30" r="22" fill="${TY}"/>${ring('#e8423b')}${hub}`, blueline: wheel(ring('#3fd6ff') + hub),
      candy: wheel(hub, '#ff8fc0', '#ffb3d6'), cream: wheel(hub, '#f4e6cc', '#e2d2b4'),
    };
    return svg(t[id] || '');
  }
  if (slot === 'roof') {
    const r = {
      bag: `<rect x="17" y="20" width="26" height="15" rx="2" fill="#3fb5a6"/><rect x="28" y="20" width="4" height="15" fill="#7a4b33"/>`,
      bare: '',
      surf: `<ellipse cx="30" cy="30" rx="27" ry="5" fill="#ffd35a"/><ellipse cx="30" cy="30" rx="27" ry="1.8" fill="#ff6f91"/>`,
      lights: `<rect x="10" y="30" width="40" height="4" fill="${DK}"/>${[14, 24, 34, 44].map((x) => `<rect x="${x - 1}" y="22" width="8" height="8" rx="1" fill="${DK}"/><rect x="${x}" y="24" width="6" height="4" fill="${AM}"/>`).join('')}`,
      box: `<ellipse cx="30" cy="29" rx="20" ry="7" fill="${CR}"/><path d="M10 29h40" stroke="${DK}" stroke-width="1.5"/>`,
      basket: `<rect x="10" y="24" width="40" height="11" fill="none" stroke="${DK}" stroke-width="3"/><ellipse cx="25" cy="29" rx="9" ry="4" fill="${TY}"/><rect x="36" y="22" width="7" height="11" fill="#e8423b"/>`,
      tent: `<rect x="12" y="22" width="36" height="13" rx="1" fill="#ffd35a"/><rect x="11" y="20" width="38" height="3" fill="${DK}"/>`,
      duck: `<ellipse cx="27" cy="29" rx="13" ry="7" fill="#ffd35a"/><circle cx="38" cy="20" r="6" fill="#ffd35a"/><path d="M43 19h6l-6 3z" fill="#ff8a2a"/><circle cx="39" cy="18" r="1.3" fill="#2b2a33"/>`,
    };
    return svg(roofBase + (r[id] ?? ''));
  }
  if (slot === 'exhaust') {
    const tip = (x, y, r = 3.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${CH}"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#2b2a33"/>`;
    const puff = `<circle cx="14" cy="34" r="4" fill="#d9d2e6" opacity=".5"/><circle cx="46" cy="33" r="5" fill="#d9d2e6" opacity=".4"/>`;
    const e = {
      none: '', twin: tip(23, 42) + tip(37, 42) + puff, single: tip(38, 42, 5), quad: tip(17, 42, 2.6) + tip(24, 42, 2.6) + tip(36, 42, 2.6) + tip(43, 42, 2.6),
      center: tip(30, 41, 6), rally: tip(22, 44, 4) + tip(38, 44, 4),
      side: `<rect x="2" y="44" width="56" height="3" rx="1.5" fill="${CH}"/>`,
      stacks: `<rect x="9" y="16" width="4" height="26" fill="${CH}"/><rect x="47" y="16" width="4" height="26" fill="${CH}"/><rect x="8" y="14" width="6" height="3" fill="${DK}"/><rect x="46" y="14" width="6" height="3" fill="${DK}"/>`,
    };
    return svg(rear + (e[id] || ''));
  }
  if (slot === 'bumper') {
    const b = {
      stock: `<rect x="9" y="41" width="42" height="4" fill="${DK}"/>`,
      bullbar: `<path d="M18 50V28M42 50V28M14 29h32M14 38h32" stroke="${DK}" stroke-width="3" fill="none"/>`,
      rally: `<rect x="10" y="29" width="40" height="3" fill="${DK}"/>${[15, 25, 35, 45].map((x) => `<circle cx="${x}" cy="25" r="4" fill="${DK}"/><circle cx="${x}" cy="25" r="2.6" fill="${AM}"/>`).join('')}`,
      bubble: `<ellipse cx="30" cy="44" rx="25" ry="5" fill="${CR}"/>`,
      splitter: `<rect x="6" y="46" width="48" height="3" fill="${DK}"/><rect x="7" y="49" width="46" height="1.5" fill="${AM}"/>`,
      chrome: `<rect x="7" y="42" width="46" height="4" rx="2" fill="${CH}"/><rect x="18" y="40" width="3" height="8" fill="${CH}"/><rect x="39" y="40" width="3" height="8" fill="${CH}"/>`,
      lip: `<path d="M9 46h42l-3 3H12z" fill="${DK}"/>`,
      tube: `<path d="M8 44h44" stroke="${CH}" stroke-width="3" stroke-linecap="round"/><path d="M15 44l-3 5M45 44l3 5" stroke="${CH}" stroke-width="2.5"/>`,
      winch: `<rect x="6" y="40" width="48" height="8" fill="${DK}"/><rect x="24" y="38" width="12" height="5" rx="2" fill="${CH}"/><rect x="29" y="44" width="2" height="4" fill="${AM}"/>`,
      skid: `<path d="M10 46h40l-5 6H15z" fill="#c9ced9"/>`,
      ram: `<path d="M8 40h44l-4 10H12z" fill="${DK}"/>`,
      canards: `<rect x="8" y="46" width="44" height="3" fill="${DK}"/><path d="M4 38l6 2M4 42l6 2M56 38l-6 2M56 42l-6 2" stroke="${P}" stroke-width="2.5"/>`,
      twin: `<rect x="6" y="44" width="48" height="3" fill="${P}"/><rect x="9" y="39" width="42" height="2.5" fill="${DK}"/>`,
      wide: `<rect x="2" y="44" width="56" height="3" fill="${P}"/><rect x="1" y="39" width="3" height="10" fill="${DK}"/><rect x="56" y="39" width="3" height="10" fill="${DK}"/>`,
      spoon: `<path d="M6 41l14 4h20l14-4v3l-14 4H20L6 44z" fill="${P}"/>`,
      delta: `<path d="M30 42L6 48v2l24-5 24 5v-2z" fill="${P}"/>`,
      triple: `<rect x="6" y="46" width="48" height="2.5" fill="${P}"/><rect x="8" y="42" width="44" height="2.5" fill="${DK}"/><rect x="10" y="38" width="40" height="2.5" fill="${P}"/>`,
      stub: `<rect x="16" y="45" width="28" height="3" fill="${P}"/>`,
    };
    const f = body === 'formula' ? `<path d="M22 44h16l-2-10h-12z" fill="${CAR}"/><circle cx="30" cy="30" r="5" fill="#fff6ea"/>${id === 'bubble' ? `<ellipse cx="30" cy="40" rx="7" ry="4" fill="${CR}"/><rect x="6" y="45" width="48" height="3" fill="${P}"/>` : id === 'stock' ? `<rect x="6" y="45" width="48" height="3" fill="${P}"/>` : ''}` : front;
    return svg(f + (body === 'formula' && (id === 'bubble' || id === 'stock') ? '' : b[id] || ''));
  }
  if (slot === 'hood') {
    const base = `<path d="M6 46h48V32l-10-4H16L6 32z" fill="${CAR}"/>`;
    const h = {
      scoop: `<rect x="20" y="25" width="20" height="6" rx="1" fill="${DK}"/><rect x="24" y="22" width="12" height="4" fill="${DK}"/>`,
      smooth: '',
      vents: `<rect x="15" y="27" width="10" height="4" fill="${DK}"/><rect x="35" y="27" width="10" height="4" fill="${DK}"/>`,
      blower: `<rect x="23" y="18" width="14" height="10" fill="${CH}"/><rect x="22" y="13" width="16" height="6" fill="${DK}"/>`,
      louvres: [18, 24, 30, 36, 42].map((x) => `<path d="M${x} 33l3-6" stroke="${DK}" stroke-width="2"/>`).join(''),
      ram: `<path d="M20 30h20v-8h-4z" fill="${DK}"/>`,
      snorkel: `<rect x="44" y="8" width="4" height="22" fill="${DK}"/><rect x="42" y="6" width="9" height="4" fill="${DK}"/>`,
      lamps: `<circle cx="22" cy="24" r="5" fill="${DK}"/><circle cx="22" cy="24" r="3.4" fill="${AM}"/><circle cx="38" cy="24" r="5" fill="${DK}"/><circle cx="38" cy="24" r="3.4" fill="${AM}"/>`,
    };
    return svg(base + (h[id] ?? ''));
  }
  if (slot === 'skirt') {
    const k = {
      stock: `<rect x="21" y="38" width="18" height="4" fill="${DK}"/>`, bare: '',
      race: `<rect x="20" y="38" width="20" height="6" fill="${DK}"/><rect x="20" y="43" width="20" height="1.5" fill="${AM}"/>`,
      step: `<rect x="19" y="43" width="22" height="2.5" fill="${CH}"/>`,
      tube: `<rect x="19" y="42" width="22" height="3" rx="1.5" fill="${DK}"/>`,
      cream: `<rect x="21" y="38" width="18" height="4" fill="${CR}"/>`,
      vents: `<rect x="21" y="38" width="18" height="4" fill="${DK}"/><path d="M24 32v5M28 32v5M32 32v5" stroke="${DK}" stroke-width="2"/>`,
      lights: `<rect x="21" y="38" width="18" height="4" fill="${DK}"/><rect x="23" y="39" width="3" height="2" fill="${AM}"/><rect x="29" y="39" width="3" height="2" fill="${AM}"/><rect x="35" y="39" width="3" height="2" fill="${AM}"/>`,
    };
    return svg(side + (k[id] ?? ''));
  }
  if (slot === 'glow') {
    if (id === 'none') return svg(side);
    const g = id === 'rainbow' ? `<defs><linearGradient id="rb"><stop offset="0" stop-color="#ff4fc0"/><stop offset=".5" stop-color="#3ff0ff"/><stop offset="1" stop-color="#8aff4a"/></linearGradient></defs><ellipse cx="30" cy="48" rx="28" ry="6" fill="url(#rb)" opacity=".8"/>` : `<ellipse cx="30" cy="48" rx="28" ry="6" fill="${glowColor[id]}" opacity=".7"/>`;
    return svg(g + side);
  }
  if (slot === 'decal') {
    const d = {
      none: '', stripe: `<rect x="6" y="31" width="46" height="2" fill="#fff6ea"/><rect x="6" y="35" width="46" height="2" fill="#fff6ea"/>`,
      flames: `<path d="M50 30l-16 1 8 2-14 1 10 2-12 1 24 1z" fill="#ff5a1a"/><path d="M50 31l-9 1 5 1-7 1 11 1z" fill="#ffd35a"/>`,
      bolt: `<path d="M48 30l-12 1 2 2-14 0 6 2-12 1 18 1-2-2 14 0z" fill="#ffd35a"/>`,
      number: `<circle cx="30" cy="33" r="5.5" fill="#fff6ea"/><text x="30" y="35.4" font-size="6.5" font-weight="700" text-anchor="middle" fill="#2b2140" font-family="Fredoka, sans-serif">27</text>`,
      checker: [8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48].map((x, i) => `<rect x="${x}" y="${i % 2 ? 31 : 34}" width="4" height="3" fill="#fff6ea"/>`).join(''),
      stars: `<path d="${star(20, 34, 4, 1.8)}" fill="#fff6ea"/><path d="${star(31, 33, 3, 1.4)}" fill="#fff6ea"/><path d="${star(40, 34, 2.2, 1)}" fill="#fff6ea"/>`,
      hearts: `<path d="M20 37c-5-3-4-7-1-7 1 0 1 1 1 1s0-1 1-1c3 0 4 4-1 7z" fill="#ff8fc0"/><path d="M31 36c-4-2-3-5-1-5 1 0 1 1 1 1s0-1 1-1c2 0 3 3-1 5z" fill="#ff8fc0"/>`,
    };
    return svg(side.replace(CAR, P) + (d[id] ?? ''));
  }
  return svg('');
}
