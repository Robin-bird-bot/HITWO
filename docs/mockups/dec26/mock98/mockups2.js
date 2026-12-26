// ===================== DEC 25: NEW PUZZLE AND CO-OP GAMES (mock-ups) =====================
// Sun Spark, Tumble Box, Water Filter, Clear the Trail (puzzles), TLC Needed and
// Bear Breakfast (co-op). Same 320 x 240 scenes and greens as the others.

const NEW = {
  // A 3 x 5 question mark.
  q: ['111', '001', '011', '000', '010'],
  bear: [
    '..KK........KK..',
    '.KHHK......KHHK.',
    '.KHHKKKKKKKKHHK.',
    '..KHHHHHHHHHHK..',
    '.KHHHHHHHHHHHHK.',
    '.KHHKKHHHHKKHHK.',
    '.KHHHHHHHHHHHHK.',
    '.KHHHHMMMMHHHHK.',
    '..KHHHMKKMHHHK..',
    '...KHHMMMMHHK...',
    '..KKHHHHHHHHKK..',
    '.KHHHHHHHHHHHHK.',
    'KHHHHHHHHHHHHHHK',
    'KHHHHHHHHHHHHHHK',
    '.KKKKKKKKKKKKKK.',
  ],
};
function tinyMap(c, rows, x, y, col) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '1') PX.r(c, x + i, y + j, 1, 1, col); }));
}
function drawBear(c, x, y, fur, px) {
  pixelCanvas(c, NEW.bear, { K: G[1], H: fur || G[4], M: G[7] }, x, y, px || 1);
}
// A stage, then text drawn at screen size on top (scene units in, screen pixels out).
function sceneText(st, k, panelX, sx, sy, s, px, col, align) {
  MK.text(st.c, s, panelX + sx * k, 44 + sy * k, px, col, align);
}

// ---------- small food and item icons (about 10 x 10) ----------
function foodIcon(c, kind, x, y) {
  if (kind === 'fish') {
    PX.blob(c, x + 4, y + 5, 4, 2, { o: G[1], f: G[8], s: G[6] });
    PX.r(c, x + 8, y + 3, 1, 5, G[1]); PX.r(c, x + 9, y + 2, 1, 2, G[1]); PX.r(c, x + 9, y + 7, 1, 2, G[1]);
    PX.r(c, x + 2, y + 4, 1, 1, G[1]);
  }
  if (kind === 'berries') {
    [[2, 6], [6, 6], [4, 3]].forEach(([bx, by]) => PX.blob(c, x + bx, y + by, 2, 2, { o: G[1], f: G[3], h: G[5] }));
    PX.r(c, x + 4, y, 1, 2, G[1]); PX.r(c, x + 5, y, 2, 1, G[6]);
  }
  if (kind === 'honey') {
    PX.r(c, x + 1, y + 3, 8, 7, G[1]); PX.r(c, x + 2, y + 4, 6, 5, G[8]); PX.r(c, x + 2, y + 4, 6, 1, G[9]);
    PX.r(c, x + 2, y + 1, 6, 2, G[1]); PX.r(c, x + 3, y + 2, 4, 1, G[6]);
    PX.r(c, x + 4, y + 5, 2, 2, G[6]);
  }
  if (kind === 'toast') {
    PX.r(c, x + 1, y + 2, 8, 8, G[1]); PX.r(c, x + 2, y + 3, 6, 6, G[6]); PX.r(c, x + 3, y + 4, 4, 4, G[8]);
    PX.r(c, x + 2, y + 1, 6, 1, G[1]);
  }
  if (kind === 'egg') {
    PX.blob(c, x + 5, y + 5, 4, 3, { o: G[1], f: G[9] });
    PX.blob(c, x + 5, y + 5, 1, 1, { o: G[6], f: G[6] });
  }
  if (kind === 'pancake') {
    PX.blob(c, x + 5, y + 7, 5, 2, { o: G[1], f: G[6] }); PX.blob(c, x + 5, y + 5, 5, 2, { o: G[1], f: G[7] });
    PX.r(c, x + 4, y + 2, 3, 2, G[9]);
  }
}
function orderBubble(c, x, y, items, patience) {
  const w = items.length * 12 + 6;
  PX.r(c, x, y, w, 16, G[1]); PX.r(c, x + 1, y + 1, w - 2, 14, G[9]);
  PX.r(c, x + 5, y + 16, 3, 2, G[1]); PX.r(c, x + 6, y + 16, 1, 1, G[9]);
  items.forEach((it, i) => foodIcon(c, it, x + 3 + i * 12, y + 3));
  // Patience, under the bubble.
  PX.r(c, x, y - 5, w, 3, G[1]);
  PX.r(c, x + 1, y - 4, Math.max(1, Math.round((w - 2) * patience)), 1, patience < 0.3 ? RED : G[8]);
}

// ---------- Sun Spark ----------
function mockSunSpark(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  PX.grass(c, 0, 0, 320, 240, G[6], 31);
  const T = 26, X0 = 50, Y0 = 30, COLS = 9, ROWS = 7;
  const cx = (col) => X0 + col * T + T / 2, cy = (row) => Y0 + row * T + T / 2;
  // The board: packed dirt with a faint grid.
  PX.r(c, X0 - 3, Y0 - 3, COLS * T + 6, ROWS * T + 6, G[1]);
  PX.r(c, X0, Y0, COLS * T, ROWS * T, G[3]);
  { const r = rng(7); for (let k = 0; k < 420; k++) PX.r(c, X0 + r() * (COLS * T - 2), Y0 + r() * (ROWS * T - 1), r() < 0.7 ? 1 : 2, 1, r() < 0.5 ? G[2] : G[4]); }
  for (let i = 1; i < COLS; i++) PX.r(c, X0 + i * T, Y0, 1, ROWS * T, G[2]);
  for (let j = 1; j < ROWS; j++) PX.r(c, X0, Y0 + j * T, COLS * T, 1, G[2]);
  // The sun, low on the left.
  const sx = 22, sy = cy(1);
  for (let a = 0; a < 8; a++) { const ang = (a * Math.PI) / 4; PX.line(c, sx + Math.cos(ang) * 13, sy + Math.sin(ang) * 13, sx + Math.cos(ang) * 18, sy + Math.sin(ang) * 18, G[9], 2); }
  PX.blob(c, sx, sy, 10, 10, { o: G[8], f: G[9] });
  // The beam: wide before the glass, thin and hot after it.
  const beam = (x0, y0, x1, y1, hot) => {
    if (hot) { PX.line(c, x0, y0, x1, y1, G[8], 3); PX.line(c, x0, y0, x1, y1, G[9], 1); }
    else { PX.line(c, x0 - (y0 === y1 ? 0 : 2), y0 - (y0 === y1 ? 2 : 0), x1 - (y0 === y1 ? 0 : 2), y1 - (y0 === y1 ? 2 : 0), G[8], 5); PX.line(c, x0 - (y0 === y1 ? 0 : 1), y0 - (y0 === y1 ? 1 : 0), x1 - (y0 === y1 ? 0 : 1), y1 - (y0 === y1 ? 1 : 0), G[9], 3); }
  };
  beam(sx + 10, sy, cx(3), sy, false); // in from the sun to the mirror
  beam(cx(3), cy(1), cx(3), cy(3), false); // down to the glass
  beam(cx(3), cy(3), cx(3), cy(5), true); // focused, down to the prism
  beam(cx(3), cy(5), cx(1), cy(5), true); // left to pit 1
  beam(cx(3), cy(5), cx(6) - 9, cy(5), true); // right, stopped by the pack
  // Pieces.
  const mirror = (col, row, slope, bolted) => {
    const x = X0 + col * T, y = Y0 + row * T;
    PX.r(c, x + 9, y + T - 6, 8, 3, G[1]);
    const a = slope === '\\' ? [x + 5, y + 5, x + T - 6, y + T - 6] : [x + T - 6, y + 5, x + 5, y + T - 6];
    PX.line(c, a[0], a[1], a[2], a[3], G[1], 5); PX.line(c, a[0] + 1, a[1] + (slope === '\\' ? 0 : 1), a[2] - 1, a[3] - (slope === '\\' ? 0 : 1), G[9], 2);
    if (bolted) { PX.blob(c, x + T - 6, y + 5, 2, 2, { o: G[1], f: G[6] }); PX.r(c, x + T - 6, y + 5, 1, 1, G[1]); }
  };
  const rock = (col, row) => { const x = X0 + col * T, y = Y0 + row * T; PX.r(c, x + 4, y + T - 6, T - 7, 3, 'rgba(17,26,16,0.35)'); PX.blob(c, x + T / 2, y + T / 2, 10, 8, { o: G[1], f: G[5], s: G[4], h: G[7] }); PX.r(c, x + 8, y + 8, 3, 1, G[8]); };
  const pack = (col, row) => {
    const x = X0 + col * T, y = Y0 + row * T;
    PX.r(c, x + 5, y + 4, 16, 19, G[1]); PX.r(c, x + 6, y + 5, 14, 17, G[3]); PX.r(c, x + 6, y + 5, 14, 6, G[4]);
    PX.r(c, x + 8, y + 11, 10, 1, G[1]); PX.r(c, x + 11, y + 13, 4, 3, G[1]); PX.r(c, x + 12, y + 14, 2, 1, G[6]);
    PX.r(c, x + 9, y + 1, 8, 4, G[1]); PX.r(c, x + 10, y + 2, 6, 2, G[4]);
  };
  const glass = (col, row) => {
    const x = cx(col), y = cy(row);
    PX.line(c, x + 6, y + 6, x + 11, y + 11, G[1], 3); PX.line(c, x + 7, y + 7, x + 10, y + 10, G[4], 1);
    PX.blob(c, x, y, 8, 8, { o: G[1], f: G[8] });
    PX.blob(c, x, y, 6, 6, { o: G[3], f: G[8], h: G[9] });
    PX.r(c, x - 3, y - 4, 2, 2, G[9]);
  };
  const prism = (col, row) => {
    const x = X0 + col * T, y = Y0 + row * T;
    PX.mask(c, x + 4, y + 4, T - 8, T - 8, (u, v) => v > -0.9 + Math.abs(u) * 1.8 - 0.1, G[8], G[1]);
    PX.r(c, x + 11, y + 10, 2, 6, G[9]);
  };
  const pit = (col, row, lit) => {
    const x = cx(col), y = cy(row);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; PX.blob(c, x + Math.cos(a) * 9, y + 3 + Math.sin(a) * 5, 2, 2, { o: G[1], f: G[6], s: G[5] }); }
    PX.line(c, x - 5, y + 4, x + 5, y, G[1], 2); PX.line(c, x - 5, y, x + 5, y + 4, G[1], 2); PX.line(c, x - 4, y + 3, x + 4, y + 1, G[4]);
    if (lit) {
      PX.mask(c, x - 8, y - 14, 16, 17, (u, v) => Math.abs(u + Math.sin(v * 3) * 0.15) < (v + 1) * 0.5 + 0.05, G[8], G[1]);
      PX.mask(c, x - 4, y - 8, 8, 10, (u, v) => Math.abs(u) < (v + 1) * 0.5, G[9]);
      [[3, -20, 3], [-2, -27, 4], [4, -35, 5]].forEach(([dx, dy, r]) => PX.blob(c, x + dx, y + dy, r, r, { o: G[5], f: G[7] }));
    }
  };
  rock(1, 2); rock(6, 1); rock(7, 6); rock(0, 3);
  mirror(3, 1, '\\'); mirror(5, 3, '/', true); mirror(7, 3, '\\');
  glass(3, 3);
  prism(3, 5);
  pack(6, 5);
  pit(1, 5, true);
  pit(8, 5, false);
  // Hovering the pack: a click near a side moves it one square that way. The left side is lit.
  const arrowTab = (x, y, dir, on) => {
    const pts = { up: [[0, -3], [-3, 1], [3, 1]], down: [[0, 3], [-3, -1], [3, -1]], left: [[-3, 0], [1, -3], [1, 3]], right: [[3, 0], [-1, -3], [-1, 3]] }[dir];
    PX.blob(c, x, y, 5, 5, { o: G[1], f: on ? G[9] : G[6] });
    c.fillStyle = G[1]; c.beginPath(); pts.forEach(([dx, dy], i) => (i ? c.lineTo(x + dx + 0.5, y + dy + 0.5) : c.moveTo(x + dx + 0.5, y + dy + 0.5))); c.closePath(); c.fill();
  };
  { const px = cx(6), py = cy(5);
    PX.r(c, px - 13, py - 13, 26, 1, G[9]); PX.r(c, px - 13, py + 12, 26, 1, G[9]); PX.r(c, px - 13, py - 13, 1, 26, G[9]); PX.r(c, px + 12, py - 13, 1, 26, G[9]);
    arrowTab(px, py - 17, 'up', false); arrowTab(px, py + 17, 'down', false); arrowTab(px - 17, py, 'left', true); arrowTab(px + 17, py, 'right', false);
    // The pointer, on the pack's left side.
    const mx = px - 9, my = py + 2;
    pixelCanvas(c, ['K.....', 'KK....', 'KWK...', 'KWWK..', 'KWWWK.', 'KWWWWK', 'KWWKKK', 'KK.KW.', '....KW'], { K: G[1], W: G[9] }, mx, my, 1); }
  // A free mirror: clicking its middle turns it.
  { const mx = cx(7), my = cy(3);
    for (let a = 0; a < 20; a++) { const an = -0.6 + (a / 20) * 4.6; PX.r(c, mx + Math.cos(an) * 6, my + Math.sin(an) * 6, 1, 1, G[9]); }
    PX.r(c, mx + 3, my - 7, 3, 1, G[9]); PX.r(c, mx + 5, my - 8, 1, 3, G[9]); }
  const st = stage(cv, [{ sc, hud: ['SUN SPARK', 'SUNSET', 0.45, 'TIER III'],
    foot: [{ color: PLAYERS[0].color, text: "FINN'S BOARD · FIRES 1 OF 2" }, { color: PLAYERS[1].color, text: 'ELLIE NEXT' }, { color: G[7], text: 'U: UNDO' }],
    tags: [['CLICK ITS MIDDLE: TURN', cx(7), Y0 + 3 * T - 8], ['LIT!', cx(1) + 22, cy(5) - 30], ['BOLTED: TURNS, NEVER MOVES', cx(5) - 8, Y0 + 3 * T - 8], ['CLICK A SIDE: ONE SQUARE THAT WAY', cx(6), Y0 + 6 * T + 17], ['THE GLASS FOCUSES IT', cx(5) + 8, cy(3) + 16], ['SPLITS IN TWO', cx(3), cy(5) + 22]] }], 3);
  return st;
}

// ---------- Tumble Box ----------
const TB_MAP = [
  '###########',
  '#a....#..E#',
  '#.##.....##',
  '#...T..#..#',
  '#.#.......#',
  '#.#..==...#',
  '#B....CH.a#',
  '###########',
];
function mockTumble(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  // A camp table under the box.
  for (let y = 0; y < 240; y += 12) { PX.r(c, 0, y, 320, 12, (y / 12) % 2 ? G[3] : G[2]); PX.r(c, 0, y + 11, 320, 1, G[1]); }
  const box = lowRes(232, 178);
  const b = box.c, T = 20, IX = 6, IY = 9;
  // The box: wood with metal corners.
  PX.r(b, 0, 0, 232, 178, G[1]);
  PX.r(b, 2, 2, 228, 174, G[4]);
  for (let y = 4; y < 176; y += 6) PX.r(b, 3, y, 226, 1, G[3]);
  [[0, 0], [214, 0], [0, 160], [214, 160]].forEach(([x, y]) => { PX.r(b, x, y, 18, 18, G[1]); PX.r(b, x + 2, y + 2, 14, 14, G[8]); PX.r(b, x + 7, y + 7, 4, 4, G[5]); });
  PX.r(b, IX - 1, IY - 1, 11 * T + 2, 8 * T + 2, G[1]);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) {
    const ch = TB_MAP[y][x], X = IX + x * T, Y = IY + y * T;
    if (ch === '#') { PX.r(b, X, Y, T, T, G[3]); PX.r(b, X, Y, T, 2, G[5]); PX.r(b, X, Y + T - 2, T, 2, G[2]); PX.r(b, X + T - 1, Y, 1, T, G[2]); continue; }
    PX.r(b, X, Y, T, T, G[6]);
    PX.r(b, X, Y, T, 1, G[5]);
  }
  for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) {
    const ch = TB_MAP[y][x], X = IX + x * T, Y = IY + y * T;
    if (ch === 'a') { PX.blob(b, X + 10, Y + 12, 5, 5, { o: G[1], f: G[5], s: G[4], h: G[7] }); PX.r(b, X + 5, Y + 6, 10, 4, G[1]); PX.r(b, X + 6, Y + 7, 8, 2, G[3]); PX.r(b, X + 10, Y + 3, 1, 3, G[1]); }
    if (ch === 'E') { PX.r(b, X + 2, Y + 2, T - 4, T - 4, G[1]); PX.r(b, X + 4, Y + 4, T - 8, T - 8, G[8]); PX.r(b, X + 8, Y + 7, 4, 4, G[1]); PX.r(b, X + 9, Y + 11, 2, 3, G[1]); }
    if (ch === 'T') { for (let k = 0; k < 6; k++) PX.line(b, X + 10, Y + 12, X + 10 + Math.cos(k) * 9, Y + 12 + Math.sin(k * 1.7) * 8, G[1], 1); PX.blob(b, X + 10, Y + 12, 6, 5, { o: G[1], f: G[3], h: G[4] }); for (let k = 0; k < 5; k++) PX.r(b, X + 5 + k * 2, Y + 7 + (k % 2) * 8, 1, 1, G[9]); }
    if (ch === '=') { PX.r(b, X, Y + 1, T, 9, G[1]); PX.r(b, X + 1, Y + 2, T - 2, 7, G[5]); PX.line(b, X + 4, Y + 3, X + 9, Y + 8, G[1]); PX.line(b, X + 12, Y + 2, X + 15, Y + 6, G[1]); }
    if (ch === 'C') { PX.r(b, X + 2, Y + 2, T - 4, T - 4, G[1]); PX.r(b, X + 3, Y + 3, T - 6, T - 6, G[5]); PX.line(b, X + 3, Y + 3, X + T - 4, Y + T - 4, G[3]); PX.line(b, X + T - 4, Y + 3, X + 3, Y + T - 4, G[3]); }
    if (ch === 'H') PX.hiker(b, X + 4, Y + 4, PLAYERS[0].color);
    if (ch === 'B') { drawBear(b, X + 2, Y + 3, G[3]); }
  }
  // Speed lines: everything sliding left.
  const streak = (x, y) => { for (let k = 0; k < 3; k++) PX.r(b, x + 4 + k * 5, y + 4 + k * 4, 6, 1, G[8]); };
  streak(IX + 8 * T, IY + 6 * T); streak(IX + 7 * T, IY + 6 * T + 2);
  // Tilt it, leaning left, onto the scene.
  c.save(); c.translate(160, 122); c.rotate(-0.09); c.drawImage(box.cv, -116, -89); c.restore();
  const st = stage(cv, [{ sc, hud: ['TUMBLE BOX', 'ACORNS 1 OF 3', 0.6, 'TIER III'],
    foot: [{ color: PLAYERS[0].color, text: 'FINN · MOVES 7' }, { color: G[7], text: 'ARROWS OR SWIPE TO TILT · U: UNDO (2) · R: RESTART' }],
    tags: [['THE BEAR TUMBLES TOO', 84, 164, G[8]], ['CRUMBLES AFTER ONE PASS', 186, 142, G[8]], ['THORNS: START THE BOX OVER', 140, 102, G[8]], ['THE HATCH OPENS WITH 3 ACORNS', 248, 22, G[8]]] }], 3);
  MK.arrow(st.c, 34, 44 + 120 * 3, 'left', 26, G[9]);
  MK.text(st.c, 'TILT', 34, 44 + 120 * 3 + 44, 16, G[9], 'center');
  return st;
}

// ---------- Water Filter ----------
function mockWater(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  // Woods behind, a plank table in front.
  PX.r(c, 0, 0, 320, 110, G[2]);
  for (let k = 0; k < 9; k++) PX.tree(c, 18 + k * 36, 40 + ((k * 13) % 20), 16);
  for (let y = 108; y < 240; y += 11) { PX.r(c, 0, y, 320, 11, (y / 11) % 2 ? G[4] : G[5]); PX.r(c, 0, y + 10, 320, 1, G[3]); }
  PX.r(c, 0, 108, 320, 2, G[1]);
  const H = ['#E2683C', '#4A8FD4', '#EBC04A', '#A06CC9'];
  const water = (col) => mix(col, '#ffffff', 0.12);
  const canteen = (x, y, col, layers, label) => {
    // Body 30 x 60 with a neck, a cap in its color and a strap.
    const w = 30, h = 62, L = 12;
    PX.r(c, x + 9, y - 10, 12, 4, G[1]); PX.r(c, x + 10, y - 9, 10, 2, col || G[6]);
    PX.r(c, x + 11, y - 6, 8, 6, G[1]); PX.r(c, x + 12, y - 6, 6, 6, G[8]);
    PX.r(c, x, y, w, h, G[1]); PX.r(c, x + 2, y + 2, w - 4, h - 4, G[8]);
    layers.forEach((ly, i) => {
      const yy = y + h - 4 - (i + 1) * L;
      if (ly === '?') { PX.r(c, x + 3, yy, w - 6, L, G[2]); tinyMap(c, NEW.q, x + 13, yy + 3, G[7]); }
      else { PX.r(c, x + 3, yy, w - 6, L, water(ly)); PX.r(c, x + 3, yy, w - 6, 1, mix(ly, '#ffffff', 0.45)); }
      PX.r(c, x + 3, yy + L - 1, w - 6, 1, 'rgba(17,26,16,0.25)');
    });
    PX.r(c, x + 4, y + 4, 2, h - 12, 'rgba(255,255,255,0.35)');
    if (col) { PX.r(c, x - 1, y + 20, w + 2, 4, G[1]); PX.r(c, x, y + 21, w, 2, col); }
    if (label) PX.r(c, x + 6, y + h + 4, w - 12, 3, col || G[6]);
  };
  const X = [14, 56, 98, 140, 182, 224];
  const Y = 128;
  // Finn's canteen is the one lifted: just its shadow where it stood.
  PX.blob(c, X[0] + 15, Y + 60, 16, 3, { o: G[3], f: G[3] });
  for (let k = 0; k < 30; k += 4) { PX.r(c, X[0] + k, Y, 2, 1, G[8]); PX.r(c, X[0] + k, Y + 61, 2, 1, G[8]); }
  for (let k = 0; k < 62; k += 4) { PX.r(c, X[0], Y + k, 1, 2, G[8]); PX.r(c, X[0] + 29, Y + k, 1, 2, G[8]); }
  canteen(X[1], Y, H[1], [H[1], H[1], H[3], H[2]], true);
  canteen(X[2], Y, H[2], [H[2], H[0], '?', '?'], true);
  canteen(X[3], Y, H[3], [H[3], H[2], H[2], H[1]], true);
  canteen(X[4], Y, null, [], false);
  canteen(X[5], Y, null, [H[3]], false);
  // The filter cup: one layer, with a mesh on top.
  const fx = 270, fy = 152;
  PX.r(c, fx, fy, 30, 38, G[1]); PX.r(c, fx + 2, fy + 2, 26, 34, G[8]);
  PX.r(c, fx + 3, fy + 24, 24, 11, G[2]); tinyMap(c, NEW.q, fx + 13, fy + 27, G[7]);
  for (let k = 0; k < 26; k += 3) PX.r(c, fx + 2 + k, fy + 2, 1, 4, G[4]);
  PX.r(c, fx + 2, fy + 4, 26, 1, G[4]);
  // A canteen lifted and pouring its top layer (orange) into the empty spare.
  const pour = lowRes(40, 80);
  const p = pour.c;
  PX.r(p, 5, 10, 30, 62, G[1]); PX.r(p, 7, 12, 26, 58, G[8]);
  PX.r(p, 8, 46, 24, 12, water(H[1])); PX.r(p, 8, 58, 24, 11, water(H[0]));
  PX.r(p, 5, 30, 32, 4, G[1]); PX.r(p, 6, 31, 30, 2, H[0]);
  PX.r(p, 16, 4, 8, 6, G[1]); PX.r(p, 17, 4, 6, 6, G[8]);
  // Turned so its mouth points down and right, over the spare.
  c.save(); c.translate(171, 70); c.rotate(2.36); c.drawImage(pour.cv, -20, -40); c.restore();
  // The stream, from its mouth into the spare.
  for (let y = 98; y < Y + 2; y++) PX.r(c, X[4] + 13 + Math.round(Math.sin(y / 4)), y, 3, 1, water(H[0]));
  PX.blob(c, X[4] + 15, Y + 54, 6, 2, { o: water(H[0]), f: water(H[0]) });
  const st = stage(cv, [{ sc, hud: ['WATER FILTER', 'CANTEENS DONE 0 OF 4', 0.5, 'TIER III'],
    foot: [{ color: PLAYERS[0].color, text: "CLICK A CANTEEN, THEN WHERE IT POURS" }, { color: G[7], text: 'U: UNDO' }],
    tags: [['FINN', X[0] + 15, Y + 76, H[0]], ['ELLIE', X[1] + 15, Y + 76, H[1]], ['GDOG', X[2] + 15, Y + 76, H[2]], ['WINK', X[3] + 15, Y + 76, H[3]], ['SPARE', X[4] + 15, Y + 76, G[7]], ['SPARE', X[5] + 15, Y + 76, G[7]], ['FILTER', fx + 15, Y + 76, G[7]], ['MUDDY: FILTER IT TO SEE', X[2] + 15, Y - 22, G[8]], ['FINN\u2019S, POURING', 150, 30, G[8]]] }], 3);
  return st;
}

// ---------- Clear the Trail ----------
const CT_MAP = [
  '####################',
  '#......#.......~~..#',
  '#.W....#..R....~~..#',
  '#......#.......~~..#',
  '#..LL....###...~~..#',
  '#........###...==...',
  '#..o.....###...~~..#',
  '###..###..XY...~~..#',
  '#......#..BB...~~..#',
  '#......#..BB...~~..#',
  '#..............~~..#',
  '#.R......##..x.~~..#',
  '#.........OO...~~..#',
  '#....##...OO...~~..#',
  '####################',
];
function mockClear(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  const T = 16;
  const at = (x, y) => (CT_MAP[y] || '')[x] || '#';
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
    const ch = at(x, y), X = x * T, Y = y * T;
    if (ch === '~' || ch === '=') { PX.r(c, X, Y, T, T, G[4]); for (let k = 0; k < 3; k++) PX.r(c, X + ((x * 5 + k * 6 + y * 3) % 12), Y + 3 + k * 5, 4, 1, G[6]); }
    else if (ch !== '#') { PX.r(c, X, Y, T, T, G[5]); const r = rng(x * 17 + y * 5); for (let k = 0; k < 7; k++) PX.r(c, X + r() * 15, Y + r() * 15, r() < 0.7 ? 1 : 2, 1, r() < 0.6 ? G[4] : G[6]); }
  }
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) if (at(x, y) === '#') { PX.grass(c, x * T, y * T, T, T, G[3], x + y * 20); }
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) if (at(x, y) === '#' && (x + y) % 2 === 0) PX.tree(c, x * T + 8, y * T + 8, 8);
  // The bridge spot across the creek.
  for (let k = 0; k < 32; k += 4) { PX.r(c, 15 * T + k, 5 * T + 2, 2, 1, G[9]); PX.r(c, 15 * T + k, 5 * T + 13, 2, 1, G[9]); }
  // Holes: a boulder's and the big one's, with dashed rings; one already filled.
  const hole = (x, y, r) => { PX.blob(c, x, y, r, r - 1, { o: G[1], f: G[2] }); for (let a = 0; a < 16; a++) if (a % 2 === 0) PX.r(c, x + Math.cos((a / 16) * 6.283) * (r + 3), y + Math.sin((a / 16) * 6.283) * (r + 2), 2, 1, G[9]); };
  const boulder = (x, y, r) => { PX.r(c, x - r + 2, y + r - 2, r * 2, 3, 'rgba(17,26,16,0.45)'); PX.blob(c, x, y, r, r - 1, { o: G[1], f: G[8], s: G[7], h: G[9] }); PX.r(c, x - r / 2, y - r / 2, 3, 1, G[9]); };
  hole(3 * T + 8, 6 * T + 8, 6);
  hole(13 * T + 8, 11 * T + 8, 6);
  boulder(13 * T + 8, 11 * T + 7, 6); // done: in its hole
  hole(11 * T, 13 * T, 13);
  boulder(10 * T + 8, 2 * T + 8, 7);
  boulder(2 * T + 8, 11 * T + 8, 7);
  boulder(11 * T, 9 * T, 14); // the big one
  // The log, two squares long.
  const lx = 3 * T, ly = 4 * T;
  PX.r(c, lx - 1, ly + 3, 2 * T + 2, 11, G[1]); PX.r(c, lx, ly + 4, 2 * T, 9, G[4]); PX.r(c, lx, ly + 5, 2 * T - 3, 1, G[5]); PX.r(c, lx + 2, ly + 8, 2 * T - 6, 1, G[3]);
  PX.blob(c, lx + 2 * T - 2, ly + 8, 3, 4, { o: G[1], f: G[8], s: G[6] }); PX.r(c, lx + 2 * T - 2, ly + 8, 1, 1, G[5]);
  // The way out.
  PX.r(c, 19 * T + 7, 5 * T + 1, 2, 13, G[1]); PX.r(c, 19 * T + 1, 5 * T, 14, 6, G[1]); PX.r(c, 19 * T + 2, 5 * T + 1, 12, 4, G[5]);
  // Wyatt and Mom both above the big boulder, pushing it down.
  PX.hiker(c, 10 * T + 2, 7 * T + 2, PLAYERS[0].color);
  PX.hiker(c, 11 * T + 2, 7 * T + 2, PLAYERS[1].color);
  const st = stage(cv, [{ sc, hud: ['CLEAR THE TRAIL', 'IN PLACE 1 OF 4', 0.6, 'TIER III'],
    foot: [{ color: PLAYERS[0].color, text: 'WYATT · PUSH' }, { color: PLAYERS[1].color, text: 'MOM · PUSH' }, { color: G[7], text: 'U: UNDO · R: RESTART' }],
    tags: [['BOTH PUSH THE BIG ONE', 176, 104], ['INTO ITS HOLE', 56, 120], ['ACROSS THE CREEK', 248, 70], ['IN!', 216, 166], ['YOU CAN ONLY PUSH', 62, 54]] }], 3);
  MK.arrow(st.c, 11 * T * 3, 44 + (10 * T + 6) * 3, 'down', 18, G[9]);
  return st;
}

// ---------- TLC Needed ----------
function mockTLC(cv) {
  // The fixer: the TrailMate open on a camp table.
  const L = lowRes(320, 240), a = L.c;
  for (let y = 0; y < 240; y += 12) { PX.r(a, 0, y, 320, 12, (y / 12) % 2 ? G[3] : G[2]); PX.r(a, 0, y + 11, 320, 1, G[1]); }
  PX.r(a, 14, 10, 292, 220, G[1]); PX.r(a, 17, 13, 286, 214, G[4]); PX.r(a, 22, 34, 276, 188, G[3]);
  for (let k = 0; k < 40; k++) { const tx = 24 + ((k * 37) % 270), ty = 36 + ((k * 53) % 182); PX.r(a, tx, ty, 6 + (k % 4) * 3, 1, G[4]); PX.r(a, tx, ty, 1, 4, G[4]); }
  // The top strip: serial, battery and strikes.
  PX.r(a, 24, 16, 74, 14, G[8]); PX.r(a, 24, 16, 74, 1, G[9]);
  PX.r(a, 130, 15, 60, 16, G[1]); pixText(a, '2:14', 141, 20, G[9], 2);
  [0, 1, 2].forEach((k) => { PX.blob(a, 246 + k * 16, 23, 5, 5, { o: G[1], f: k === 0 ? RED : G[2] }); });
  const mod = (x, y, done) => { PX.r(a, x, y, 84, 86, G[1]); PX.r(a, x + 2, y + 2, 80, 82, G[5]); PX.blob(a, x + 76, y + 8, 3, 3, { o: G[1], f: done ? G[9] : G[2] }); };
  const M = [[26, 40], [118, 40], [210, 40], [26, 132], [118, 132], [210, 132]];
  M.forEach(([x, y], i) => mod(x, y, i === 1));
  // 1. Loose wires.
  { const [x, y] = M[0]; const cols = [G[9], RED, G[2], G[7], RED]; cols.forEach((col, k) => { const yy = y + 14 + k * 13; PX.r(a, x + 8, yy - 2, 6, 6, G[1]); PX.r(a, x + 68, yy - 2, 6, 6, G[1]); if (k === 2) { PX.line(a, x + 14, yy, x + 34, yy + 3, G[1], 3); PX.line(a, x + 14, yy, x + 34, yy + 3, col, 1); PX.line(a, x + 48, yy + 3, x + 68, yy, G[1], 3); PX.line(a, x + 48, yy + 3, x + 68, yy, col, 1); } else { for (let s = 0; s < 54; s++) { const wy = yy + Math.round(Math.sin(s / 6 + k) * 2); PX.r(a, x + 14 + s, wy - 1, 1, 3, G[1]); PX.r(a, x + 14 + s, wy, 1, 1, col); } } }); }
  // 2. The trail-sign keypad (done).
  { const [x, y] = M[1]; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j], n) => { const bx = x + 10 + i * 34, by = y + 12 + j * 34; PX.r(a, bx, by, 30, 30, G[1]); PX.r(a, bx + 2, by + 2, 26, 26, G[8]); PX.r(a, bx + 2, by + 26, 26, 2, G[6]);
    if (n === 0) PX.mask(a, bx + 7, by + 6, 16, 16, (u, v) => v > -0.8 + Math.abs(u) * 1.6, G[3], G[1]);
    if (n === 1) { PX.mask(a, bx + 8, by + 5, 14, 15, (u, v) => Math.abs(u) < (v + 1) * 0.5, G[3], G[1]); PX.r(a, bx + 14, by + 19, 2, 4, G[1]); }
    if (n === 2) { PX.r(a, bx + 6, by + 13, 14, 3, G[1]); PX.mask(a, bx + 17, by + 8, 8, 13, (u, v) => u < 0.9 - Math.abs(v), G[1]); }
    if (n === 3) { PX.blob(a, bx + 15, by + 17, 5, 4, { o: G[1], f: G[3] }); [[-6, -4], [-2, -7], [3, -7], [7, -4]].forEach(([dx, dy]) => PX.blob(a, bx + 15 + dx, by + 15 + dy, 2, 2, { o: G[1], f: G[3] })); } }); }
  // 3. The tuning dial: a squiggle on a little screen, and a knob.
  { const [x, y] = M[2]; PX.r(a, x + 8, y + 10, 66, 36, G[1]); PX.r(a, x + 10, y + 12, 62, 32, G[2]); for (let s = 0; s < 60; s++) { const wy = y + 28 + Math.round(Math.sin(s / 3) * 6 * Math.sin(s / 17)); PX.r(a, x + 11 + s, wy, 1, 2, G[8]); } PX.blob(a, x + 30, y + 64, 12, 12, { o: G[1], f: G[6], h: G[8], s: G[4] }); PX.line(a, x + 30, y + 64, x + 38, y + 56, G[1], 2); for (let t = 0; t < 9; t++) { const an = Math.PI * (0.8 + t * 0.175); PX.r(a, x + 30 + Math.cos(an) * 17, y + 64 + Math.sin(an) * 17, 2, 2, G[9]); } pixText(a, '3:5', x + 52, y + 60, G[9], 2); }
  // 4. The blinking light and its SEND button.
  { const [x, y] = M[3]; PX.blob(a, x + 30, y + 30, 14, 14, { o: G[1], f: G[9] }); PX.blob(a, x + 30, y + 30, 9, 9, { o: G[8], f: G[9] }); for (let k = 0; k < 8; k++) { const an = (k / 8) * 6.283; PX.r(a, x + 30 + Math.cos(an) * 19, y + 30 + Math.sin(an) * 19, 2, 2, G[9]); } PX.r(a, x + 12, y + 58, 56, 18, G[1]); PX.r(a, x + 14, y + 60, 52, 14, G[7]); PX.r(a, x + 14, y + 72, 52, 2, G[6]); }
  // 5. Batteries: two in, one out, and the slot's + and -.
  { const [x, y] = M[4]; [0, 1, 2].forEach((k) => { const bx = x + 10 + k * 22, by = y + 12; PX.r(a, bx, by, 18, 62, G[1]); PX.r(a, bx + 2, by + 2, 14, 58, k === 2 ? G[2] : G[8]); if (k < 2) { PX.r(a, bx + 2, by + 2, 14, 14, G[6]); PX.r(a, bx + 6, by - 3, 6, 4, G[1]); pixText(a, k === 0 ? '+' : '-', bx + 7, by + 26, G[1], 1); } else pixText(a, '+', bx + 7, by + 6, G[7], 1); }); }
  // 6. The compass: a bezel to turn.
  { const [x, y] = M[5]; PX.blob(a, x + 42, y + 44, 30, 30, { o: G[1], f: G[8] }); PX.blob(a, x + 42, y + 44, 24, 24, { o: G[6], f: G[9] }); for (let t = 0; t < 16; t++) { const an = (t / 16) * 6.283; PX.r(a, x + 42 + Math.cos(an) * 27, y + 44 + Math.sin(an) * 27, t % 4 ? 1 : 2, t % 4 ? 1 : 2, G[1]); } PX.line(a, x + 42, y + 44, x + 52, y + 24, RED, 2); PX.line(a, x + 42, y + 44, x + 34, y + 62, G[1], 2); PX.blob(a, x + 42, y + 44, 3, 3, { o: G[1], f: G[6] }); }
  // The reader: the Repair Manual, open.
  const R = lowRes(320, 240), m = R.c;
  for (let y = 0; y < 240; y += 12) { PX.r(m, 0, y, 320, 12, (y / 12) % 2 ? G[3] : G[2]); PX.r(m, 0, y + 11, 320, 1, G[1]); }
  PX.r(m, 10, 10, 300, 222, G[1]);
  PX.r(m, 13, 13, 145, 216, G[9]); PX.r(m, 162, 13, 145, 216, G[9]);
  PX.r(m, 157, 12, 6, 218, G[6]); PX.r(m, 159, 12, 2, 218, G[4]);
  for (let k = 0; k < 6; k++) { PX.r(m, 307, 22 + k * 32, 9, 26, G[1]); PX.r(m, 308, 23 + k * 32, 7, 24, k === 0 ? G[7] : G[6]); }
  // Wire pictures on the right page.
  [3, 4, 5].forEach((n, r) => { const y0 = 40 + r * 54; for (let k = 0; k < n; k++) { PX.line(m, 176, y0 + k * 7, 236, y0 + k * 7, G[1], 1); PX.r(m, 174, y0 + k * 7 - 1, 3, 3, G[1]); PX.r(m, 236, y0 + k * 7 - 1, 3, 3, G[1]); } PX.r(m, 248, y0 - 4, 48, n * 7 + 2, G[8]); });
  const st = stage(cv, [
    { sc: L.cv, hud: ['TLC NEEDED', 'BATTERY', 0.62, 'TIER III'], foot: [{ color: PLAYERS[0].color, text: "WYATT'S SCREEN · THE TRAILMATE" }, { color: PLAYERS[1].color, text: 'MOM HAS THE MANUAL' }],
      tags: [['STRIKE 1 OF 3', 262, 38, RED], ['FIXED', 160, 129, G[9]], ['ONE CUT', 68, 129, G[8]]] },
    { sc: R.cv, hud: ['TLC NEEDED', 'BATTERY', 0.62, 'TIER III'], foot: [{ color: PLAYERS[1].color, text: "MOM'S SCREEN · THE MANUAL" }, { color: PLAYERS[0].color, text: 'WYATT HAS THE TRAILMATE' }] },
  ], 2);
  const P2 = 320 * 2 + 14, k = 2, ink = G[1];
  sceneText(st, k, 0, 61, 23, 'SN 4K-7T2', 11, G[1], 'center');
  sceneText(st, k, P2, 85, 26, 'LOOSE WIRES', 15, ink, 'center');
  const lines = [
    '3 WIRES:', '  cut the second one.', '',
    '4 WIRES:', '  if there is a red wire,', '  cut the last red one;', '  otherwise cut the first.', '',
    '5 WIRES:', '  if the serial number ends', '  in an even number, cut the', '  fourth. Otherwise, if no', '  wire is dark, cut the first.', '',
    '6 WIRES:', '  cut the wire that matches', '  the light\u2019s first blink.',
  ];
  lines.forEach((s, i) => sceneText(st, k, P2, 22, 44 + i * 10.6, s, s.startsWith(' ') ? 11 : 12, ink));
  sceneText(st, k, P2, 236, 26, 'PAGE 2 OF 7', 11, G[4], 'center');
  ['3', '4', '5'].forEach((n, r) => sceneText(st, k, P2, 272, 44 + r * 54 + Number(n) * 3.5 - 4, `${n} WIRES`, 11, ink, 'center'));
  sceneText(st, k, P2, 236, 206, 'Count from the top.', 11, ink, 'center');
  ['WIRES', 'KEYS', 'DIAL', 'LIGHT', 'POWER', 'NORTH'].forEach((s, i) => { st.c.save(); st.c.translate(P2 + 312 * k, 44 + (35 + i * 32) * k); st.c.rotate(Math.PI / 2); MK.text(st.c, s, 0, 0, 10, ink, 'center'); st.c.restore(); });
  return st;
}

// ---------- Bear Breakfast: a little cooking campsite, built by hand like Trail Crew's arena ----------
const BB_MAP = [
  '####################',
  '#..................#',
  '#...b.....b.....b..#',
  '#..ttt...ttt...ttt.#',
  '##====PP====PP=====#',
  '#.......#......#...#',
  '#FB.....#..S...#.ww#',
  '#HE.........S....wW#',
  '#.......#......#.ww#',
  '###..####....####.##',
  '#........CC........#',
  '#..TTTT..CC...RR...#',
  '#..................#',
  '#..................#',
  '####################',
];
function mockBearBreakfast(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  const T = 16;
  const at = (x, y) => (BB_MAP[y] || '')[x] || '#';
  const wall = (x, y) => at(x, y) === '#';
  // Floors: grass outside where the bears sit, packed dirt in the kitchen, the creek for washing up.
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
    const ch = at(x, y), X = x * T, Y = y * T;
    if (wall(x, y)) continue;
    if (y <= 3) PX.grass(c, X, Y, T, T, G[6], x * 7 + y);
    else if (ch === 'w' || ch === 'W') { PX.r(c, X, Y, T, T, G[4]); for (let k = 0; k < 3; k++) PX.r(c, X + ((x * 5 + k * 6 + y * 3) % 11), Y + 3 + k * 5, 4, 1, G[6]); }
    else { PX.r(c, X, Y, T, T, G[5]); const r = rng(x * 13 + y * 7); for (let k = 0; k < 7; k++) PX.r(c, X + r() * 15, Y + r() * 15, r() < 0.7 ? 1 : 2, 1, r() < 0.6 ? G[4] : G[6]); }
    if (y > 4 && wall(x, y - 1)) PX.r(c, X, Y, T, 3, G[4]);
  }
  // Brush walls, as in Trail Crew: leafy tops, a dark front face over the floor.
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
    if (!wall(x, y)) continue;
    const X = x * T, Y = y * T, front = y < 14 && !wall(x, y + 1);
    PX.r(c, X, Y, T, T, G[3]);
    for (let k = 0; k < 7; k++) { const lx = (x * 5 + k * 9 + y * 3) % 13, ly = (y * 7 + k * 5) % (front ? 9 : 14); PX.r(c, X + 1 + lx, Y + 1 + ly, 2, 1, G[4]); PX.r(c, X + 2 + lx, Y + ly, 1, 1, G[4]); }
    if (front) { PX.r(c, X, Y + 10, T, 6, G[2]); PX.r(c, X, Y + 10, T, 1, G[4]); for (let k = 1; k < T; k += 3) PX.r(c, X + k, Y + 12, 1, 3, G[1]); PX.r(c, X, Y + 15, T, 1, G[1]); }
    if (!wall(x - 1, y)) PX.r(c, X, Y, 1, T, G[1]);
    if (!wall(x + 1, y)) PX.r(c, X + T - 1, Y, 1, T, G[1]);
    if (!wall(x, y - 1)) PX.r(c, X, Y, T, 1, G[1]);
  }
  const logTop = (X, Y) => { PX.r(c, X, Y + 3, T, 10, G[1]); PX.r(c, X, Y + 4, T, 8, G[4]); PX.r(c, X, Y + 5, T, 1, G[6]); PX.r(c, X + 2, Y + 8, T - 4, 1, G[3]); PX.r(c, X + 3, Y + 12, 2, 3, G[1]); PX.r(c, X + T - 5, Y + 12, 2, 3, G[1]); };
  const crate = (X, Y, kind) => { PX.r(c, X + 1, Y + 1, T - 2, T - 2, G[1]); PX.r(c, X + 2, Y + 2, T - 4, T - 4, G[5]); PX.r(c, X + 2, Y + 2, T - 4, 1, G[7]); PX.r(c, X + 2, Y + 7, T - 4, 1, G[4]); foodIcon(c, kind, X + 3, Y + 3); };
  const plate = (X, Y) => PX.blob(c, X, Y, 5, 2, { o: G[1], f: G[9] });
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
    const ch = at(x, y), X = x * T, Y = y * T;
    if (ch === 't') { PX.r(c, X, Y + 4, T, 7, G[1]); PX.r(c, X, Y + 5, T, 5, G[4]); PX.r(c, X, Y + 5, T, 1, G[6]); if (at(x - 1, y) !== 't') PX.r(c, X + 1, Y + 11, 2, 4, G[1]); if (at(x + 1, y) !== 't') PX.r(c, X + T - 3, Y + 11, 2, 4, G[1]); }
    if (ch === '=' || ch === 'P') logTop(X, Y);
    if (ch === 'P') plate(X + 8, Y + 7);
    if (ch === 'F') crate(X, Y, 'fish');
    if (ch === 'B') crate(X, Y, 'berries');
    if (ch === 'H') crate(X, Y, 'honey');
    if (ch === 'E') crate(X, Y, 'egg');
    if (ch === 'S') { PX.r(c, X + 2, Y + 12, 13, 3, 'rgba(17,26,16,0.35)'); PX.blob(c, X + 8, Y + 9, 7, 5, { o: G[1], f: G[5], s: G[4], h: G[6] }); PX.blob(c, X + 8, Y + 8, 5, 3, { o: G[4], f: G[8] }); }
    if (ch === 'W') { PX.r(c, X + 1, Y + 3, T - 2, 11, G[1]); PX.r(c, X + 2, Y + 4, T - 4, 9, G[6]); PX.r(c, X + 3, Y + 5, T - 6, 4, G[8]); plate(X + 8, Y + 10); }
    if (ch === 'T') { logTop(X, Y); }
    if (ch === 'R') { PX.r(c, X + 2, Y + 2, 12, 12, G[1]); PX.r(c, X + 3, Y + 3, 10, 10, G[4]); for (let k = 0; k < 4; k++) PX.r(c, X + 4 + k * 2, Y + 3, 1, 10, G[9]); }
  }
  // The fire pit (two by two): a ring of stones, the flames, a pan on a grate.
  { const fx = 10 * T + 16, fy = 10 * T + 18;
    for (let k = 0; k < 10; k++) { const an = (k / 10) * 6.283; PX.blob(c, fx + Math.cos(an) * 13, fy + Math.sin(an) * 9, 3, 3, { o: G[1], f: G[6], s: G[5] }); }
    PX.mask(c, fx - 7, fy - 12, 14, 14, (u, v) => Math.abs(u + Math.sin(v * 3) * 0.15) < (v + 1) * 0.5, G[8], G[1]);
    PX.blob(c, fx + 2, fy - 2, 9, 4, { o: G[1], f: G[2] }); PX.line(c, fx + 11, fy - 3, fx + 20, fy - 7, G[1], 2);
    foodIcon(c, 'egg', fx - 3, fy - 7);
    [[0, -20, 3], [5, -28, 4]].forEach(([dx, dy, r]) => PX.blob(c, fx + dx, fy + dy, r, r, { o: G[7], f: G[8] })); }
  // A plate of fish waiting on the pass; berries being plated.
  foodIcon(c, 'fish', 12 * T + 3, 4 * T + 1);
  plate(4 * T + 8, 11 * T + 8); foodIcon(c, 'berries', 4 * T + 3, 11 * T + 1);
  // Bears at the tables, each with an order and how patient it still is.
  [[4, ['fish', 'berries'], 0.75], [10, ['honey', 'toast'], 0.2], [16, ['pancake'], 0.5]].forEach(([bx, items, pat]) => {
    drawBear(c, bx * T, 2 * T, G[3]);
    orderBubble(c, bx * T + 14, 1 * T - 2, items, pat);
  });
  // The cooks: Wyatt chopping, Mom at the fire.
  PX.hiker(c, 10 * T + 2, 6 * T + 2, PLAYERS[0].color);
  foodIcon(c, 'fish', 11 * T + 3, 6 * T + 2);
  PX.hiker(c, 8 * T + 2, 10 * T + 4, PLAYERS[1].color);
  const st = stage(cv, [{ sc, hud: ['BEAR BREAKFAST', 'SERVED 3 OF 8', 0.55, 'TIER II'],
    foot: [{ color: PLAYERS[0].color, text: 'WYATT · CHOPPING FISH' }, { color: PLAYERS[1].color, text: 'MOM · AT THE FIRE' }],
    tags: [['GETTING GRUMPY', 234, 26, RED], ['SERVE HERE', 104, 86], ['PANTRY', 32, 140], ['CHOP', 184, 140], ['WASH', 288, 92], ['COOK', 176, 196], ['PLATE UP', 80, 196], ['CLEAN PLATES', 232, 196]] }], 3);
  return st;
}
