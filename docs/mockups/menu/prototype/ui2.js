/* 12h round 2: button set with colors and icons, and the scene painters for the poster and linocut menus. */
const gearPath = (() => {
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 16, r = i % 2 ? 7.2 : 9.6;
    const a2 = a + Math.PI / 8;
    d += `${i ? 'L' : 'M'}${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)} L${(12 + r * Math.cos(a2)).toFixed(2)} ${(12 + r * Math.sin(a2)).toFixed(2)} `;
  }
  return d + 'Z';
})();
const capPath = (() => {
  let p = '';
  for (let i = 0; i < 28; i++) { const r = i % 2 ? 8.2 : 9.8, a = (i / 28) * Math.PI * 2; p += `${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)} `; }
  return p;
})();
const ICON = {
  continue: '<circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 7.6l6.6 4.4-6.6 4.4z" fill="currentColor"/>',
  single: '<circle cx="10.4" cy="4.4" r="2.4" fill="currentColor"/><path d="M10.4 8.4 9.2 14.6l2.8 2.4 1 4.8M9.2 14.6 7 21.2M10.8 9.6l3.2 2.4M7.2 11.2l3-2.8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="12.1" y="7.4" width="4.4" height="6.2" rx="1.3" fill="currentColor"/><path d="M18 9.4 19.4 21.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  multi: '<circle cx="7.4" cy="5.2" r="2.3" fill="currentColor"/><circle cx="16.6" cy="5.2" r="2.3" fill="currentColor"/><path d="M7.4 9v6.4M7.4 15.4l-2 5.6M7.4 15.4l2 5.6M4.2 12l3.2-2 3 2M16.6 9v6.4M16.6 15.4l-2 5.6M16.6 15.4l2 5.6M13.6 12l3-2 3.2 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  shop: `<polygon points="${capPath}" fill="currentColor"/><circle cx="12" cy="12" r="6" fill="none" stroke="var(--ib, #fff)" stroke-width="1.4" opacity=".75"/><path d="M12 8.2l1.2 2.5 2.7.3-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.3z" fill="var(--ib, #fff)"/>`,
  gallery: '<rect x="2.6" y="5.4" width="11.4" height="15" rx="1.6" transform="rotate(-9 8.3 12.9)" fill="none" stroke="currentColor" stroke-width="2"/><rect x="9.4" y="3.4" width="11.6" height="15.4" rx="1.6" transform="rotate(7 15.2 11.1)" fill="currentColor"/><path d="M11.4 15.6l2.6-3.4 1.8 2 1.6-1.6 2.2 3.4z" fill="var(--ib, #fff)" transform="rotate(7 15.2 11.1)"/><circle cx="17.6" cy="8" r="1.2" fill="var(--ib, #fff)" transform="rotate(7 15.2 11.1)"/>',
  settings: `<path d="${gearPath}" fill="currentColor"/><circle cx="12" cy="12" r="3.3" fill="var(--ib, #fff)"/>`,
};
const icon = (k, size = 26) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const BTN = [
  ['continue', 'Continue', 'Slot 2 · Boreal Forest · Day 4', '#C1502E', '#6E2817'],
  ['single', 'Singleplayer', 'Standard · Endless · Tutorial · Custom · Challenges', '#2E7D6B', '#174238'],
  ['multi', 'Multiplayer', 'Co-op and Versus on one screen · coming later', '#7A5AA6', '#3F2C5E'],
  ['shop', 'Shop', 'Packs, hikers and cosmetics', '#D99A2B', '#7A5212'],
  ['gallery', 'Gallery', 'Cards, challenges and rangers you’ve met', '#2F6FA8', '#173A5C'],
  ['settings', 'Settings', 'Sound, controls and saves', '#53636F', '#26323B'],
];

/* ── Scenes: one composition each, painted as a flat poster or as a two-ink linocut. ── */
const SCENES = {
  lake:   { poster: ['#F4E6C6', '#F3D7A0', '#EFB977', '#F5C26B', '#F3A64A', '#9BBDB6', '#6C9A96', '#3F6F70', '#264A46', '#2F5B66', '#14302C', '#F7E7C2'], lino: ['#EDE2C8', '#23392F', '#B4492B'], name: 'Lake at dawn' },
  mesa:   { poster: ['#F6D9B8', '#F2A87E', '#E27A62', '#FBD27A', '#F2A33A', '#C9846C', '#A55A52', '#7A3A45', '#4A2236', '#8C4F58', '#2A1424', '#FBE5C4'], lino: ['#F1E0C5', '#3B2340', '#D9682B'], name: 'Desert sunset' },
  alpine: { poster: ['#1B2440', '#2A3A66', '#46588E', '#F3EBD2', '#DCD2B4', '#5F739E', '#3E4F7C', '#27355A', '#17223D', '#22355A', '#0C1326', '#E9EEF5'], lino: ['#E3E6E4', '#1D2B4A', '#5C8FC2'], name: 'Alpine night' },
  autumn: { poster: ['#F7E6B8', '#F2CD7C', '#E8A955', '#FCE08E', '#F0B542', '#C9A15A', '#A9773B', '#8A4B2A', '#5E3A22', '#6E5A2E', '#3A2416', '#FFF0C8'], lino: ['#EFE3C8', '#3E2A1E', '#C8902B'], name: 'Autumn hills' },
};
function scene(kind, mode, W = 1600, H = 1000, uid = 's') {
  const P = SCENES[kind][mode === 'lino' ? 'lino' : 'poster'];
  seed = { lake: 11, mesa: 23, alpine: 37, autumn: 51 }[kind];
  const L = mode === 'lino';
  const paper = L ? P[0] : null, ink = L ? P[1] : null, ink2 = L ? P[2] : null;
  const defs = L ? `<pattern id="${uid}h1" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="3" fill="${ink}"/></pattern>
    <pattern id="${uid}h2" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="10" height="10" fill="${ink}"/><rect width="10" height="2.4" fill="${paper}"/></pattern>
    <pattern id="${uid}h3" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)"><rect width="7" height="2.6" fill="${ink2}"/></pattern>` : '';
  const f = (i) => (L ? null : P[i]);
  const sunX = { lake: 1110, mesa: 1040, alpine: 1180, autumn: 980 }[kind], sunY = { lake: 560, mesa: 600, alpine: 250, autumn: 520 }[kind];
  let s = '';
  // sky
  if (L) s += `<rect width="${W}" height="${H}" fill="${paper}"/>`;
  else s += `<defs><linearGradient id="${uid}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset=".55" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[2]}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${uid}sky)"/>`;
  if (kind === 'alpine') {
    let st = ''; for (let i = 0; i < 120; i++) st += `<circle cx="${(i * 977) % W}" cy="${(i * 613) % 640}" r="${1 + (i % 3) * .7}" fill="${L ? ink : '#F3EBD2'}" opacity="${L ? 1 : .5 + (i % 5) * .1}"/>`;
    s += st;
    s += L ? `<circle cx="${sunX}" cy="${sunY}" r="74" fill="${ink2}"/><circle cx="${sunX + 30}" cy="${sunY - 16}" r="64" fill="${paper}"/>` : `<circle cx="${sunX}" cy="${sunY}" r="120" fill="${P[3]}" opacity=".12"/><circle cx="${sunX}" cy="${sunY}" r="74" fill="${P[3]}"/><circle cx="${sunX + 30}" cy="${sunY - 16}" r="64" fill="${P[1]}"/>`;
  } else {
    let rays = ''; for (let i = 0; i < 18; i++) { const a0 = (i / 18) * Math.PI * 2, a1 = a0 + Math.PI / 18; rays += `M${sunX} ${sunY} L${sunX + 1500 * Math.cos(a0)} ${sunY + 1500 * Math.sin(a0)} L${sunX + 1500 * Math.cos(a1)} ${sunY + 1500 * Math.sin(a1)} Z `; }
    s += `<path d="${rays}" fill="${L ? ink2 : P[11]}" opacity="${L ? 1 : .5}"/>`;
    s += L ? `<circle cx="${sunX}" cy="${sunY}" r="200" fill="${paper}"/><circle cx="${sunX}" cy="${sunY}" r="150" fill="${ink2}"/><circle cx="${sunX}" cy="${sunY}" r="112" fill="${paper}"/><circle cx="${sunX}" cy="${sunY}" r="84" fill="${ink2}"/>`
      : `<circle cx="${sunX}" cy="${sunY}" r="190" fill="${P[3]}"/><circle cx="${sunX}" cy="${sunY}" r="140" fill="${P[4]}"/>`;
  }
  const lay = (d, i, hatch) => `<path d="${d}" fill="${L ? (hatch ? `url(#${uid}${hatch})` : ink) : f(i)}"/>`;
  if (kind === 'lake' || kind === 'alpine') {
    const far = ridge(W, 610, kind === 'alpine' ? 330 : 210, 28, H + 10, kind === 'alpine' ? 1.6 : .9);
    s += lay(far, 5, 'h1');
    if (kind === 'alpine') s += `<path d="${far}" fill="${L ? paper : P[11]}" opacity="${L ? 1 : .9}" clip-path="url(#${uid}snow)"/><clipPath id="${uid}snow"><rect y="0" width="${W}" height="430"/></clipPath>`;
    s += lay(ridge(W, 690, kind === 'alpine' ? 200 : 150, 34, H + 10, .7), 6, 'h2');
    s += lay(ridge(W, 760, 90, 40, H + 10, .6), 7);
    s += lay(pines(W, 842, 120, 46), 8);
    s += `<rect y="836" width="${W}" height="${H - 836}" fill="${L ? ink : f(9)}"/>`;
    for (let i = 0; i < 6; i++) s += `<rect x="${sunX - 470 + i * 37}" y="${860 + i * 22}" width="${360 - i * 60}" height="6" fill="${L ? (kind === 'alpine' ? paper : ink2) : (kind === 'alpine' ? P[3] : P[4])}" opacity="${L ? 1 : 0.75 - i * 0.1}"/>`;
    for (let i = 0; i < 9; i++) s += `<path d="M${40 + (i * 173) % 1500} ${880 + (i * 37) % 100} q 30 -8 60 0" stroke="${L ? paper : f(5)}" stroke-width="3" fill="none" opacity="${L ? 1 : .5}"/>`;
    s += lay(pines(220, 1010, 560, 3, .2), 10).replace('<path ', '<path transform="translate(1380 0)" ');
  } else if (kind === 'mesa') {
    const mesa = (y, h, n, i, hatch) => {
      let d = `M0 ${H + 10} L0 ${y}`; let x = 0;
      for (let k = 0; k < n; k++) { const w = 160 + rnd() * 260, top = y - h * (0.4 + rnd() * 0.6), sl = 30 + rnd() * 40; d += ` L${x + sl} ${top} L${x + w - sl} ${top} L${x + w} ${y}`; x += w + rnd() * 80; d += ` L${x} ${y}`; if (x > W) break; }
      return lay(d + ` L${W} ${y} L${W} ${H + 10} Z`, i, hatch);
    };
    s += mesa(640, 180, 9, 5, 'h1') + mesa(730, 120, 10, 6, 'h2') + mesa(810, 70, 12, 7);
    s += `<rect y="806" width="${W}" height="${H - 806}" fill="${L ? ink : f(8)}"/>`;
    for (let i = 0; i < 60; i++) { const x = (i * 271) % W, y = 830 + (i * 53) % 160, r = 10 + (i % 4) * 5; s += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .55}" fill="${L ? ink2 : f(9)}"/>`; }
    s += `<path d="M560 ${H} C 700 920, 760 880, 1040 820" stroke="${L ? paper : P[11]}" stroke-width="16" fill="none" opacity="${L ? 1 : .55}"/>`;
  } else if (kind === 'autumn') {
    s += lay(ridge(W, 640, 120, 18, H + 10, .2), 5, 'h1') + lay(ridge(W, 720, 90, 22, H + 10, .2), 6, 'h2');
    s += lay(ridge(W, 800, 60, 26, H + 10, .2), 8);
    const cols = L ? [ink2, ink, ink2] : [P[7], P[4], P[9]];
    for (let i = 0; i < 70; i++) { const x = (i * 211 + (i % 3) * 37) % (W + 80) - 40, y = 790 + (i * 47) % 130, r = 26 + (i % 5) * 7; s += `<rect x="${x - 3}" y="${y}" width="6" height="${r + 16}" fill="${L ? ink : P[10]}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${cols[i % 3]}"/>`; }
    s += `<rect y="930" width="${W}" height="70" fill="${L ? ink : P[10]}"/>`;
    s += `<g transform="translate(1260 742)"><rect x="0" y="22" width="90" height="56" fill="${L ? ink : P[10]}"/><path d="M-12 26 L45 -12 L102 26Z" fill="${L ? ink2 : P[7]}"/><rect x="36" y="46" width="18" height="32" fill="${L ? paper : P[3]}"/></g>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${s}</svg>`;
}
