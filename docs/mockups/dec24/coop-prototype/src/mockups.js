// ===================== MOCK-UPS (drawn, not played) =====================
const MK = {
  f: (px) => `${px}px EditUndo, monospace`,
  ink: '#d3dfaf', dark: '#1d2918', panel: '#2b3a23', line: '#52653f',
  text(c, s, x, y, px, col, align) { c.font = MK.f(px); c.fillStyle = col || MK.ink; c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y); },
  box(c, x, y, w, h, fill, stroke, r) {
    c.beginPath(); c.roundRect(x, y, w, h, r == null ? 6 : r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
  },
  // The bar along the top of every minigame screen.
  hud(c, x, y, w, title, mid, frac, tier) {
    MK.box(c, x, y, w, 40, MK.dark, MK.line);
    MK.box(c, x + 8, y + 6, 190, 28, MK.panel); MK.text(c, title, x + 103, y + 21, 15, MK.ink, 'center');
    MK.box(c, x + 206, y + 6, w - 206 - 110, 28, MK.panel);
    MK.text(c, mid, x + 220, y + 21, 13, MK.ink);
    const bx = x + 206 + 150, bw = w - 206 - 110 - 170;
    MK.box(c, bx, y + 14, bw, 12, '#111a10', null, 3); MK.box(c, bx, y + 14, bw * frac, 12, MK.ink, null, 3);
    MK.box(c, x + w - 96, y + 6, 88, 28, MK.panel); MK.text(c, tier, x + w - 52, y + 21, 14, MK.ink, 'center');
  },
  foot(c, x, y, w, chips) {
    MK.box(c, x, y, w, 34, MK.dark, MK.line);
    const cw = (w - 16 - 8 * (chips.length - 1)) / chips.length;
    chips.forEach((ch, i) => {
      const cx = x + 8 + i * (cw + 8);
      MK.box(c, cx, y + 5, cw, 24, MK.panel, i === 0 ? MK.ink : null, 4);
      c.fillStyle = ch.color; c.beginPath(); c.arc(cx + 14, y + 17, 6, 0, 7); c.fill();
      MK.text(c, ch.text, cx + 26, y + 17.5, 12, MK.ink);
    });
  },
  tag(c, s, x, y, col) {
    c.font = MK.f(12);
    const w = c.measureText(s).width + 12;
    MK.box(c, x - w / 2, y - 9, w, 18, col, null, 3);
    MK.text(c, s, x, y + 0.5, 12, '#111a10', 'center');
  },
    arrow(c, x, y, dir, size, col) {
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    c.fillStyle = col; c.strokeStyle = '#1d2918'; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + d[0] * size, y + d[1] * size);
    c.lineTo(x - d[1] * size * 0.7 - d[0] * size * 0.2, y + d[0] * size * 0.7 - d[1] * size * 0.2);
    c.lineTo(x + d[1] * size * 0.7 - d[0] * size * 0.2, y - d[0] * size * 0.7 - d[1] * size * 0.2);
    c.closePath(); c.fill(); c.stroke();
  },
};

// ---------- pixel helpers (scenes are 320 x 240, 1 px per unit) ----------
const PX = {
  r(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
  // A filled pixel blob: outline, fill, a shaded lower right and a lit upper left.
  blob(c, cx, cy, rx, ry, cols) {
    const ins = (x, y) => (x * x) / ((rx + 0.5) ** 2) + (y * y) / ((ry + 0.5) ** 2) <= 1;
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      if (!ins(x, y)) continue;
      let col = cols.f;
      if (!ins(x + 1, y) || !ins(x - 1, y) || !ins(x, y + 1) || !ins(x, y - 1)) col = cols.o;
      else if (cols.s && x / rx + y / ry > 0.55) col = cols.s;
      else if (cols.h && x / rx + y / ry < -0.75) col = cols.h;
      c.fillStyle = col; c.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  },
  // A shape given as inside(x, y) on -1..1, drawn w x h at x, y.
  mask(c, x0, y0, w, h, inside, col, outline) {
    const at = (i, j) => inside((i + 0.5) / w * 2 - 1, (j + 0.5) / h * 2 - 1);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!at(i, j)) continue;
      const edge = outline && (!at(i + 1, j) || !at(i - 1, j) || !at(i, j + 1) || !at(i, j - 1));
      c.fillStyle = edge ? outline : col; c.fillRect(x0 + i, y0 + j, 1, 1);
    }
  },
  line(c, x0, y0, x1, y1, col, w) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) PX.r(c, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, w || 1, w || 1, col);
  },
  tree(c, x, y, r) {
    PX.r(c, x - r + 2, y + r - 1, r * 2, 3, 'rgba(17,26,16,0.35)');
    PX.blob(c, x, y, r, r, { o: G[1], f: G[3], s: G[2], h: G[4] });
    for (let k = 0; k < r; k++) PX.r(c, x - r + 2 + ((k * 7) % (r * 2 - 3)), y - r + 3 + ((k * 5) % (r * 2 - 4)), 2, 1, k % 2 ? G[4] : G[2]);
  },
  hiker(c, x, y, col) {
    pixelCanvas(c, TENT.hiker, { K: G[1], H: mix(col, '#000000', 0.35), C: col, D: mix(col, '#000000', 0.2), S: '#E8C39E', P: G[2] }, x, y, 1);
  },
  dirt(c, x, y, w, h, seed) {
    PX.r(c, x, y, w, h, G[7]);
    const r = rng(seed || 1);
    for (let k = 0; k < (w * h) / 40; k++) PX.r(c, x + r() * w, y + r() * h, r() < 0.7 ? 1 : 2, 1, r() < 0.6 ? G[6] : G[8]);
  },
  grass(c, x, y, w, h, base, seed) {
    PX.r(c, x, y, w, h, base);
    const r = rng(seed || 2);
    for (let k = 0; k < (w * h) / 55; k++) { const gx = x + r() * w, gy = y + r() * h; PX.r(c, gx, gy, 1, 2, G[6]); PX.r(c, gx - 1, gy + 1, 1, 1, G[6]); PX.r(c, gx + 1, gy + 1, 1, 1, G[6]); }
  },
};
// Lay scenes out with the game's bar on top and the player chips below.
function stage(cv, panels, k, side) {
  const gap = 14, W = panels.length * 320 * k + (panels.length - 1) * gap + (side ? side + gap : 0);
  const H = 44 + 240 * k + 8 + 34;
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#111A10'; c.fillRect(0, 0, W, H);
  panels.forEach((p, i) => {
    const x = i * (320 * k + gap);
    MK.hud(c, x, 0, 320 * k, ...p.hud);
    c.drawImage(p.sc, x, 44, 320 * k, 240 * k);
    MK.foot(c, x, 44 + 240 * k + 8, 320 * k, p.foot);
    if (p.tags) p.tags.forEach(([t, tx, ty, col]) => MK.tag(c, t, x + tx * k, 44 + ty * k, col || G[9]));
  });
  return { c, sideX: panels.length * (320 * k + gap), H };
}

// ---------- Trail Crew: a hand-built arena, more tools than hikers ----------
const CREW_MAP = [
  '#########E##########',
  '#1....#..k..#......#',
  '#.....L.....R..P...#',
  '#.....#.....#......#',
  '###R###.....####O###',
  '#.......#.#........#',
  '#.###.#.#.#.#####..#',
  '#.#...C...L.......P#',
  '#.#.#####.###.###..#',
  '#...#...#...#.#.q..#',
  '#.P.#.w.L...R.#....#',
  '#...#...#.....#..2.#',
  '##L######.#####.####',
  '#................R.#',
  '####################',
];
function crewTool(c, kind, x, y) {
  // A cut stump with the tool lying on it.
  PX.blob(c, x + 8, y + 10, 6, 4, { o: G[1], f: G[5], s: G[4], h: G[6] });
  PX.blob(c, x + 8, y + 9, 4, 2, { o: G[4], f: G[7] });
  crewToolIcon(c, kind, x + 2, y - 1);
}
function crewToolIcon(c, kind, x, y) {
  if (kind === 'axe') { PX.line(c, x + 2, y + 10, x + 8, y + 4, G[1], 2); PX.line(c, x + 3, y + 10, x + 8, y + 5, G[6]); PX.r(c, x + 7, y + 1, 5, 5, G[1]); PX.r(c, x + 8, y + 2, 3, 3, G[9]); }
  if (kind === 'pick') { PX.line(c, x + 3, y + 11, x + 7, y + 4, G[1], 2); PX.line(c, x + 2, y + 4, x + 11, y + 2, G[1], 2); PX.line(c, x + 3, y + 3, x + 10, y + 2, G[9]); }
  if (kind === 'bucket') { PX.r(c, x + 2, y + 4, 9, 7, G[1]); PX.r(c, x + 3, y + 5, 7, 5, G[6]); PX.r(c, x + 3, y + 5, 7, 1, G[9]); PX.r(c, x + 4, y + 1, 5, 1, G[1]); PX.r(c, x + 3, y + 2, 1, 2, G[1]); PX.r(c, x + 9, y + 2, 1, 2, G[1]); }
  if (kind === 'whistle') { PX.blob(c, x + 7, y + 7, 3, 3, { o: G[1], f: G[9], s: G[8] }); PX.r(c, x + 1, y + 6, 5, 3, G[1]); PX.r(c, x + 2, y + 7, 4, 1, G[9]); PX.line(c, x + 9, y + 4, x + 11, y + 1, G[1]); }
}
function mockCrew(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  const T = 16;
  const at = (x, y) => (CREW_MAP[y] || '')[x] || '#';
  const wall = (x, y) => at(x, y) === '#';
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
    const X = x * T, Y = y * T;
    if (!wall(x, y)) { PX.dirt(c, X, Y, T, T, x * 31 + y); if (wall(x, y - 1)) PX.r(c, X, Y, T, 3, G[6]); }
  }
  // Brush walls: leafy tops, a dark front face over the trail.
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
  const puddle = (X, Y) => { PX.blob(c, X + 8, Y + 9, 7, 5, { o: G[4], f: G[5], s: G[4] }); PX.r(c, X + 4, Y + 8, 4, 1, G[8]); PX.r(c, X + 9, Y + 11, 3, 1, G[7]); };
  const rock = (X, Y) => { PX.r(c, X + 2, Y + 13, 13, 2, 'rgba(17,26,16,0.35)'); PX.blob(c, X + 8, Y + 8, 7, 6, { o: G[1], f: G[6], s: G[5], h: G[8] }); PX.r(c, X + 5, Y + 5, 2, 1, G[9]); };
  for (let y = 0; y < 15; y++) for (let x = 0; x < 20; x++) {
    const ch = at(x, y), X = x * T, Y = y * T;
    const across = wall(x - 1, y) && wall(x + 1, y); // a door in a wall running left-right: the log lies across it
    if (ch === 'L') {
      if (across) { PX.r(c, X - 1, Y + 4, T + 2, 9, G[1]); PX.r(c, X, Y + 5, T, 7, G[4]); PX.r(c, X, Y + 6, T - 3, 1, G[5]); PX.r(c, X + 2, Y + 8, T - 5, 1, G[3]); PX.r(c, X, Y + 10, T - 3, 1, G[3]); PX.blob(c, X + T - 2, Y + 8, 2, 3, { o: G[1], f: G[8], s: G[6] }); PX.r(c, X + T - 2, Y + 8, 1, 1, G[5]); }
      else { PX.r(c, X + 4, Y - 1, 9, T + 2, G[1]); PX.r(c, X + 5, Y, 7, T, G[4]); PX.r(c, X + 6, Y, 1, T - 3, G[5]); PX.r(c, X + 8, Y + 2, 1, T - 5, G[3]); PX.r(c, X + 10, Y, 1, T - 3, G[3]); PX.blob(c, X + 8, Y + T - 2, 3, 2, { o: G[1], f: G[8], s: G[6] }); PX.r(c, X + 8, Y + T - 2, 1, 1, G[5]); }
    }
    if (ch === 'R') rock(X, Y);
    if (ch === 'P') puddle(X, Y);
    if (ch === 'q') { puddle(X, Y); PX.blob(c, X + 8, Y + 7, 5, 4, { o: G[1], f: G[6], s: G[5], h: G[8] }); }
    if (ch === 'C') { pixelCanvas(c, TENT.raccoon, { K: G[1], H: G[4], W: G[8] }, X + 2, Y + 2, 1); }
    if (ch === 'k') crewTool(c, 'pick', X, Y);
    if (ch === 'w') crewTool(c, 'whistle', X, Y);
    if (ch === 'O') {
      for (let k = 0; k < 4; k++) { PX.r(c, X + 1 + k * 4, Y + 1, 3, 14, G[1]); PX.r(c, X + 2 + k * 4, Y + 2, 1, 12, G[6]); }
      PX.r(c, X, Y + 4, T, 2, G[1]); PX.r(c, X, Y + 10, T, 2, G[1]);
      PX.r(c, X + 4, Y + 5, 8, 6, G[1]); PX.r(c, X + 5, Y + 6, 6, 4, PLAYERS[0].color);
    }
    if (ch === 'E') { PX.dirt(c, X, Y, T, T, 9); PX.r(c, X + 7, Y + 2, 2, 12, G[1]); PX.r(c, X + 2, Y + 1, 12, 6, G[1]); PX.r(c, X + 3, Y + 2, 10, 4, G[5]); PX.r(c, X + 5, Y + 3, 6, 1, G[8]); }
  }
  // Hikers, each with the tool in hand.
  PX.hiker(c, 1 * T + 2, 1 * T + 2, PLAYERS[0].color); crewToolIcon(c, 'axe', 1 * T + 9, 1 * T - 4);
  PX.hiker(c, 17 * T + 2, 11 * T + 2, PLAYERS[1].color); crewToolIcon(c, 'bucket', 17 * T + 9, 11 * T - 4);
  stage(cv, [{ sc, hud: ['TRAIL CREW', 'BLOCKS LEFT 14', 0.7, 'TIER III'],
    foot: [{ color: PLAYERS[0].color, text: 'WYATT · AXE · E TO SWAP' }, { color: PLAYERS[1].color, text: 'MOM · BUCKET · E TO SWAP' }],
    tags: [['ONLY WYATT', 264, 66], ['WHISTLE IT AWAY', 104, 104], ['BUCKET, THEN PICKAXE', 264, 140], ['PICKAXE', 184, 28], ['WHISTLE', 104, 154]] }], 3);
}

// ---------- Supply Line: steer the basket, grab the clocks ----------
function mockSupply(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  // Canyon rock in bands.
  for (let y = 0; y < 240; y++) PX.r(c, 0, y, 320, 1, Math.floor(y / 7) % 3 === 0 ? G[3] : Math.floor(y / 7) % 3 === 1 ? G[4] : G[3]);
  const r = rng(5);
  for (let k = 0; k < 260; k++) PX.r(c, r() * 320, r() * 240, 2 + r() * 4, 1, r() < 0.5 ? G[2] : G[5]);
  // The course: the open air the basket can move through.
  const P = [[-20, 196], [70, 196], [118, 188], [146, 160], [150, 118], [134, 86], [100, 70], [76, 50], [92, 22], [150, 16], [206, 22], [236, 52], [246, 98], [270, 128], [340, 128]];
  const carve = (wd, col) => { for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1]; const n = Math.hypot(x1 - x0, y1 - y0); for (let k = 0; k <= n; k += 1) { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; c.fillStyle = col; c.beginPath(); c.arc(Math.round(x), Math.round(y), wd, 0, 7); c.fill(); } } };
  carve(24, G[1]); carve(22, G[2]); carve(20, G[8]);
  // Far cliffs inside the gap.
  for (let k = 0; k < 90; k++) { const x = r() * 320, y = r() * 240; const d = c.getImageData(x | 0, y | 0, 1, 1).data; if (d[0] > 170) PX.r(c, x, y, 3, 1, G[7]); }
  // The rope from the last post, and the posts.
  const post = (x, y) => { PX.r(c, x, y - 14, 3, 18, G[1]); PX.r(c, x + 1, y - 13, 1, 16, G[5]); PX.r(c, x + 3, y - 14, 6, 4, G[1]); PX.r(c, x + 3, y - 13, 5, 2, G[9]); };
  post(66, 212); post(144, 140);
  const bx = 138, by = 104;
  PX.line(c, 148, 128, bx + 6, by - 6, G[9]);
  // Obstacles: a branch, birds, a falling rock, the waterfall.
  PX.r(c, 164, 94, 22, 4, G[1]); PX.r(c, 164, 95, 21, 2, G[4]); PX.blob(c, 180, 92, 4, 3, { o: G[1], f: G[4], s: G[3] });
  [[96, 56], [110, 62]].forEach(([x, y]) => { PX.r(c, x, y, 2, 1, G[1]); PX.r(c, x + 2, y + 1, 1, 1, G[1]); PX.r(c, x + 3, y, 2, 1, G[1]); });
  PX.blob(c, 160, 34, 4, 4, { o: G[1], f: G[6], s: G[5], h: G[8] }); PX.r(c, 159, 24, 1, 5, G[9]); PX.r(c, 162, 22, 1, 6, G[9]);
  for (let y = 172; y < 216; y++) PX.r(c, 98, y, 8, 1, y % 4 < 2 ? G[9] : G[8]);
  // Time clocks near the edges: grab them for more time.
  const clock = (x, y) => { PX.blob(c, x, y, 5, 5, { o: G[1], f: G[9], s: G[8] }); PX.r(c, x, y - 3, 1, 3, G[1]); PX.r(c, x, y, 3, 1, G[1]); pixText(c, '+5', x - 5, y + 8, G[9]); };
  clock(126, 172); clock(164, 66); clock(232, 38);
  // The basket.
  PX.r(c, bx + 5, by - 8, 1, 6, G[1]); PX.r(c, bx, by - 3, 13, 1, G[1]);
  PX.r(c, bx - 1, by - 2, 15, 12, G[1]); PX.r(c, bx, by - 1, 13, 10, G[6]);
  for (let k = 0; k < 3; k++) PX.r(c, bx, by + 1 + k * 3, 13, 1, G[5]);
  PX.r(c, bx + 2, by - 5, 4, 3, G[4]); PX.r(c, bx + 7, by - 6, 4, 4, G[8]);
  // The whole course, small.
  PX.r(c, 252, 168, 62, 64, G[1]); PX.r(c, 254, 170, 58, 60, G[2]);
  const mm = ([x, y]) => [254 + 2 + Math.round(((x + 20) / 360) * 54), 170 + 3 + Math.round(((y - 10) / 190) * 54)];
  for (let i = 0; i < P.length - 1; i++) { const [a0, a1] = mm(P[i]), [b0, b1] = mm(P[i + 1]); PX.line(c, a0, a1, b0, b1, i < 4 ? G[9] : G[6]); }
  { const [qx, qy] = mm([bx + 6, by + 4]); PX.r(c, qx - 1, qy - 1, 3, 3, PLAYERS[2].color); }
  const { c: d, sideX } = stage(cv, [{ sc, hud: ['SUPPLY LINE', 'TO CAMP 160 M OF 400 M', 0.4, 'TIER II'],
    foot: [{ color: PLAYERS[1].color, text: 'MOM · UP AND DOWN' }, { color: PLAYERS[0].color, text: 'WYATT · LEFT AND RIGHT' }, { color: RED, text: 'BUMPS 1 OF 3' }],
    tags: [['+5 S CLOCKS', 196, 52]] }], 3, 470);
  const k = 3, ox = 0, oy = 44;
  MK.arrow(d, ox + (bx + 6) * k, oy + (by - 22) * k, 'up', 15, PLAYERS[1].color); MK.arrow(d, ox + (bx + 6) * k, oy + (by + 22) * k, 'down', 15, PLAYERS[1].color);
  MK.arrow(d, ox + (bx - 14) * k, oy + (by + 3) * k, 'left', 15, PLAYERS[0].color); MK.arrow(d, ox + (bx + 26) * k, oy + (by + 3) * k, 'right', 15, PLAYERS[0].color);
  supplyLineUp(d, sideX, 0, 470, 44 + 240 * 3 + 42);
}
function supplyLineUp(c, lx, ly, lw, lh) {
  MK.box(c, lx, ly, lw, lh, G[1], G[4], 8);
  MK.text(c, 'LINE UP · WHO STEERS WHAT', lx + 20, ly + 28, 16, G[9]);
  c.font = '13px Poppins, sans-serif'; c.fillStyle = G[7]; c.textAlign = 'left';
  c.fillText('Move a hiker higher or lower to swap jobs.', lx + 20, ly + 54);
  [[1, ['up', 'down'], 'UP AND DOWN'], [0, ['left', 'right'], 'LEFT AND RIGHT']].forEach(([p, dirs, job], i) => {
    const y = ly + 74 + i * 84;
    MK.box(c, lx + 20, y, lw - 40, 72, G[2], i === 0 ? G[9] : null, 6);
    MK.text(c, `${i + 1}`, lx + 44, y + 36, 24, G[9], 'center');
    const hk = lowRes(12, 12); PX.hiker(hk.c, 0, 0, PLAYERS[p].color); c.imageSmoothingEnabled = false; c.drawImage(hk.cv, lx + 64, y + 12, 48, 48);
    MK.text(c, PLAYERS[p].name.toUpperCase(), lx + 124, y + 36, 17, G[9]);
    dirs.forEach((dd, j) => MK.arrow(c, lx + 290 + j * 30, y + 36, dd, 12, PLAYERS[p].color));
    MK.text(c, job, lx + 345, y + 36, 13, G[9]);
  });
  MK.text(c, 'JOBS BY PLACE IN LINE', ly + lx + 20, ly + 270, 13, G[8]);
  const gx = lx + 120, gw = (lw - 140) / 4;
  ['1ST', '2ND', '3RD', '4TH'].forEach((t, j) => MK.text(c, t, gx + j * gw + gw / 2, ly + 298, 12, G[7], 'center'));
  [['2 PLAYERS', [['up', 'down'], ['left', 'right']]], ['3 PLAYERS', [['up'], ['down'], ['left', 'right']]], ['4 PLAYERS', [['up'], ['down'], ['left'], ['right']]]].forEach(([title, jobs], i) => {
    const y = ly + 314 + i * 70;
    MK.box(c, lx + 20, y, lw - 40, 60, G[2], null, 6);
    MK.text(c, title, lx + 32, y + 30, 12, G[9]);
    jobs.forEach((dirs, j) => {
      const cx = gx + j * gw + gw / 2;
      MK.box(c, gx + j * gw + 4, y + 8, gw - 8, 44, G[1], null, 4);
      dirs.forEach((dd, q) => MK.arrow(c, cx + (q - (dirs.length - 1) / 2) * 26, y + 30, dd, 10, G[9]));
    });
  });
  c.font = '13px Poppins, sans-serif'; c.fillStyle = G[7];
  ['Clocks sit near the walls: grabbing one adds 5 seconds,', 'but steering close to the edge risks a bump.', 'Three bumps send the basket back to the last post.'].forEach((t, i) => c.fillText(t, lx + 20, ly + 560 + i * 20));
}

// ---------- Lost in the Maze: a stone garden maze, in the greens ----------
function lostMaze() {
  const r = rng(424242);
  const cw = 8, ch = 8, W = 2 * cw + 1, H = 2 * ch + 1;
  const g = Array.from({ length: H }, () => Array(W).fill(1));
  const seen = new Set(['3,3']); const st = [[3, 3]]; g[7][7] = 0;
  while (st.length) {
    const [x, y] = st[st.length - 1];
    const nb = shuffle(r, [[1, 0], [-1, 0], [0, 1], [0, -1]]).map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < cw && b < ch && !seen.has(`${a},${b}`));
    if (!nb.length) { st.pop(); continue; }
    const [a, b, dx, dy] = nb[0]; seen.add(`${a},${b}`); g[2 * y + 1 + dy][2 * x + 1 + dx] = 0; g[2 * b + 1][2 * a + 1] = 0; st.push([a, b]);
  }
  for (let y = 7; y <= 9; y++) for (let x = 7; x <= 9; x++) g[y][x] = 0;
  g[H - 1][1] = 0; g[0][W - 2] = 0;
  const path = (from, to) => {
    const prev = {}; const q = [from]; prev[from.join()] = null;
    while (q.length) { const [x, y] = q.shift(); if (x === to[0] && y === to[1]) break; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (g[b] && g[b][a] === 0 && !(`${a},${b}` in prev)) { prev[`${a},${b}`] = [x, y]; q.push([a, b]); } } }
    const out = []; let cur = to; while (cur) { out.push(cur); cur = prev[cur.join()]; } return out.reverse();
  };
  return { g, W, H, path };
}
function lostScene(M, mePath, who, otherAt, otherCol, ringAge) {
  const { c, cv } = lowRes(320, 240);
  PX.grass(c, 0, 0, 320, 240, G[6], 4 + who);
  [[24, 30, 16], [296, 34, 14], [22, 214, 15], [298, 210, 16], [28, 122, 11], [292, 124, 12]].forEach(([x, y, rr]) => PX.tree(c, x, y, rr));
  const T = 12, ox = 58, oy = 18;
  const wall = (x, y) => !(M.g[y] && M.g[y][x] === 0);
  for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
    const X = ox + x * T, Y = oy + y * T;
    if (!wall(x, y)) { PX.r(c, X, Y, T, T, G[7]); PX.r(c, X, Y + 5, T, 1, G[6]); PX.r(c, X + ((x + y) % 2 ? 4 : 8), Y, 1, 5, G[6]); PX.r(c, X + ((x + y) % 2 ? 8 : 3), Y + 6, 1, 6, G[6]); if (wall(x, y - 1)) PX.r(c, X, Y, T, 2, G[5]); }
  }
  for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
    if (!wall(x, y)) continue;
    const X = ox + x * T, Y = oy + y * T, front = y < M.H - 1 && !wall(x, y + 1);
    PX.r(c, X, Y, T, T, G[3]);
    for (let k = 0; k < 4; k++) PX.r(c, X + 1 + ((x * 3 + k * 5) % 9), Y + 1 + ((y * 5 + k * 3) % (front ? 5 : 9)), 2, 1, G[4]);
    if (front) { PX.r(c, X, Y + 7, T, 5, G[2]); PX.r(c, X, Y + 7, T, 1, G[4]); PX.r(c, X, Y + 11, T, 1, G[1]); }
    if (!wall(x - 1, y)) PX.r(c, X, Y, 1, T, G[1]);
    if (!wall(x + 1, y)) PX.r(c, X + T - 1, Y, 1, T, G[1]);
    if (!wall(x, y - 1)) PX.r(c, X, Y, T, 1, G[1]);
  }
  const at = ([x, y]) => [ox + x * T + T / 2, oy + y * T + T / 2];
  // Landmarks: the fountain, benches, the statue, the sundial, a lamp.
  const [fx, fy] = at([8, 8]);
  PX.blob(c, fx, fy, 15, 15, { o: G[1], f: G[5], s: G[4] }); PX.blob(c, fx, fy, 12, 12, { o: G[4], f: G[6], s: G[5] });
  PX.blob(c, fx, fy, 4, 4, { o: G[1], f: G[8] }); PX.r(c, fx - 1, fy - 8, 2, 5, G[9]); PX.r(c, fx - 6, fy - 3, 2, 1, G[9]); PX.r(c, fx + 5, fy + 2, 2, 1, G[9]);
  const bench = ([x, y]) => { const [a, b] = at([x, y]); PX.r(c, a - 6, b - 3, 12, 6, G[1]); PX.r(c, a - 5, b - 2, 10, 2, G[5]); PX.r(c, a - 5, b + 1, 10, 1, G[4]); };
  bench([1, 1]); bench([15, 13]);
  { const [a, b] = at([13, 3]); PX.r(c, a - 5, b - 2, 10, 7, G[1]); PX.r(c, a - 4, b - 1, 8, 5, G[5]); PX.blob(c, a, b - 4, 3, 4, { o: G[1], f: G[9], s: G[8] }); }
  { const [a, b] = at([3, 13]); PX.blob(c, a, b, 5, 5, { o: G[1], f: G[8], s: G[7] }); PX.r(c, a, b - 4, 1, 4, G[1]); PX.r(c, a, b, 3, 1, G[2]); }
  { const [a, b] = at([9, 15]); PX.r(c, a, b - 6, 1, 10, G[1]); PX.blob(c, a, b - 7, 2, 2, { o: G[1], f: G[9] }); }
  // The fog: thick, thinner where you've walked, clear around you.
  const fog = lowRes(320, 240), f = fog.c;
  f.fillStyle = 'rgba(211,223,175,0.88)'; f.fillRect(0, 0, 320, 240);
  f.globalCompositeOperation = 'destination-out';
  f.fillStyle = 'rgba(0,0,0,0.5)';
  const done = new Set();
  mePath.forEach(([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = `${x + dx},${y + dy}`; if (done.has(k)) continue; done.add(k); f.fillRect(ox + (x + dx) * T, oy + (y + dy) * T, T, T); } });
  const me = at(mePath[mePath.length - 1]);
  f.fillStyle = 'rgba(0,0,0,1)';
  for (let y = -30; y <= 30; y++) for (let x = -30; x <= 30; x++) { const d = Math.hypot(x, y); if (d <= 30) { f.fillStyle = `rgba(0,0,0,${d < 22 ? 1 : 1 - (d - 22) / 8})`; f.fillRect(me[0] + x, me[1] + y, 1, 1); } }
  c.drawImage(fog.cv, 0, 0);
  PX.r(c, fx - 1, fy - 9, 2, 3, G[9]); PX.r(c, fx - 3, fy - 7, 1, 1, G[9]); PX.r(c, fx + 2, fy - 8, 1, 1, G[9]); // the spray shows over the hedges
  PX.hiker(c, me[0] - 6, me[1] - 8, PLAYERS[who].color);
  const op = at(otherAt);
  c.globalAlpha = 1 - ringAge;
  for (let k = 0; k < 3; k++) { const rr = 10 + k * 9 + ringAge * 10; for (let a = 0; a < 64; a++) { if (a % 4 === 3) continue; PX.r(c, op[0] + Math.cos((a / 64) * 6.283) * rr, op[1] + Math.sin((a / 64) * 6.283) * rr, 2, 2, otherCol); } }
  c.globalAlpha = 1;
  return { cv, op };
}
function mockLost(cv) {
  const M = lostMaze();
  const wyPath = M.path([1, 16], [5, 11]);
  const momPath = M.path([15, 0], [13, 5]);
  const a = lostScene(M, wyPath, 0, momPath[momPath.length - 1], PLAYERS[1].color, 0.1);
  const b = lostScene(M, momPath, 1, wyPath[wyPath.length - 1], PLAYERS[0].color, 0.55);
  stage(cv, [
    { sc: a.cv, hud: ['LOST IN THE MAZE', 'DUSK', 0.55, 'TIER II'], foot: [{ color: PLAYERS[0].color, text: "WYATT'S SCREEN · SPACE TO HOLLER" }, { color: PLAYERS[1].color, text: 'MOM HOLLERED' }], tags: [['OVER HERE!', a.op[0], a.op[1] - 34, PLAYERS[1].color]] },
    { sc: b.cv, hud: ['LOST IN THE MAZE', 'DUSK', 0.55, 'TIER II'], foot: [{ color: PLAYERS[1].color, text: "MOM'S SCREEN · SPACE TO HOLLER" }, { color: PLAYERS[0].color, text: 'WYATT HOLLERED A BIT AGO' }] },
  ], 2);
}

// ---------- Map & Compass: steer by landmarks nobody has named ----------
const MC_MARKS = [
  { k: 'split', x: 5, y: 10 }, { k: 'bear', x: 9, y: 6 }, { k: 'birch', x: 14, y: 9 }, { k: 'pond', x: 17, y: 4 },
  { k: 'hollow', x: 12, y: 2 }, { k: 'owl', x: 3, y: 3 }, { k: 'ring', x: 19, y: 11 }, { k: 'cairn', x: 8, y: 12 }, { k: 'arch', x: 15, y: 13 },
];
const MC_TRAIL = [[1, 13], [3, 13], [3, 11], [6, 11], [6, 8], [9, 8], [9, 7], [11, 7], [11, 10], [14, 10], [14, 6], [16, 6], [16, 3], [19, 3], [19, 1]];
function mcMark(c, k, x, y) {
  // Each landmark drawn once, its own way, 24 x 24 around (x, y).
  if (k === 'split') { PX.r(c, x - 1, y + 2, 3, 10, G[1]); PX.r(c, x, y + 3, 1, 8, G[5]); [[-5, 0], [5, -2]].forEach(([dx, dy]) => { for (let j = 0; j < 14; j++) { const w = Math.floor(j / 2.4); PX.r(c, x + dx - w, y + dy - 12 + j, w * 2 + 1, 1, j === 13 ? G[1] : (j % 3 ? G[3] : G[2])); PX.r(c, x + dx - w - 1, y + dy - 12 + j, 1, 1, G[1]); PX.r(c, x + dx + w + 1, y + dy - 12 + j, 1, 1, G[1]); } }); PX.line(c, x, y + 3, x - 4, y, G[1], 2); PX.line(c, x, y + 3, x + 4, y - 1, G[1], 2); }
  if (k === 'bear') { PX.blob(c, x - 1, y + 3, 10, 7, { o: G[1], f: G[6], s: G[5], h: G[8] }); PX.blob(c, x + 7, y - 4, 5, 4, { o: G[1], f: G[6], s: G[5], h: G[8] }); PX.blob(c, x + 4, y - 8, 2, 2, { o: G[1], f: G[6] }); PX.blob(c, x + 10, y - 8, 2, 2, { o: G[1], f: G[6] }); PX.r(c, x + 9, y - 4, 1, 1, G[1]); PX.r(c, x + 11, y - 2, 2, 1, G[1]); }
  if (k === 'birch') { PX.blob(c, x, y - 7, 8, 7, { o: G[1], f: G[5], s: G[4], h: G[6] }); PX.r(c, x - 2, y - 2, 5, 14, G[1]); PX.r(c, x - 1, y - 1, 3, 13, G[9]); [1, 5, 9].forEach((d) => PX.r(c, x - 1, y + d, 2, 1, G[1])); }
  if (k === 'pond') { PX.blob(c, x, y + 4, 12, 6, { o: G[1], f: G[5], s: G[4] }); PX.r(c, x - 7, y + 3, 5, 1, G[8]); PX.r(c, x + 2, y + 6, 4, 1, G[7]); PX.r(c, x - 9, y - 6, 9, 4, G[1]); PX.r(c, x - 8, y - 5, 7, 2, G[4]); PX.r(c, x - 8, y - 2, 1, 3, G[1]); PX.r(c, x - 3, y - 2, 1, 3, G[1]); PX.r(c, x - 2, y - 10, 2, 5, G[1]); PX.r(c, x - 1, y - 9, 2, 2, G[4]); PX.r(c, x - 2, y - 13, 1, 3, G[1]); PX.r(c, x + 1, y - 13, 1, 3, G[1]); }
  if (k === 'hollow') { PX.r(c, x - 12, y - 4, 22, 9, G[1]); PX.r(c, x - 11, y - 3, 20, 7, G[4]); for (let d = -10; d < 9; d += 4) PX.r(c, x + d, y - 2, 2, 5, G[3]); PX.blob(c, x + 10, y, 3, 4, { o: G[1], f: G[8] }); PX.blob(c, x + 10, y, 1, 2, { o: G[0], f: G[0] }); PX.r(c, x - 6, y - 7, 1, 3, G[3]); PX.r(c, x - 7, y - 8, 3, 1, G[4]); }
  if (k === 'owl') { PX.r(c, x - 6, y, 12, 10, G[1]); PX.r(c, x - 5, y + 1, 10, 8, G[5]); PX.r(c, x - 5, y + 1, 10, 2, G[7]); PX.blob(c, x, y - 5, 5, 6, { o: G[1], f: G[4], s: G[3] }); PX.r(c, x - 3, y - 7, 2, 2, G[9]); PX.r(c, x + 1, y - 7, 2, 2, G[9]); PX.r(c, x - 2, y - 6, 1, 1, G[0]); PX.r(c, x + 2, y - 6, 1, 1, G[0]); PX.r(c, x - 4, y - 12, 1, 2, G[1]); PX.r(c, x + 3, y - 12, 1, 2, G[1]); }
  if (k === 'ring') { for (let a = 0; a < 7; a++) { const mx = x + Math.round(Math.cos((a / 7) * 6.283) * 9), my = y + Math.round(Math.sin((a / 7) * 6.283) * 6); PX.r(c, mx - 1, my, 2, 3, G[1]); PX.blob(c, mx, my - 1, 2, 1, { o: G[1], f: G[9] }); } }
  if (k === 'cairn') { PX.blob(c, x, y + 7, 8, 3, { o: G[1], f: G[6], s: G[5], h: G[8] }); PX.blob(c, x + 1, y + 2, 6, 3, { o: G[1], f: G[7], s: G[6], h: G[8] }); PX.blob(c, x - 1, y - 3, 4, 2, { o: G[1], f: G[6], s: G[5], h: G[8] }); PX.blob(c, x, y - 7, 2, 2, { o: G[1], f: G[8] }); }
  if (k === 'arch') { for (let a = 0; a <= 40; a++) { const t = (a / 40) * Math.PI; PX.r(c, x + Math.round(-Math.cos(t) * 11), y + 8 - Math.round(Math.sin(t) * 14), 3, 3, G[1]); } for (let a = 0; a <= 40; a++) { const t = (a / 40) * Math.PI; PX.r(c, x + 1 + Math.round(-Math.cos(t) * 11), y + 9 - Math.round(Math.sin(t) * 14), 1, 1, G[4]); } PX.blob(c, x + 11, y + 9, 3, 2, { o: G[1], f: G[4] }); }
}
function mockMap(cv) {
  const S = 16;
  const onTrail = new Set();
  for (let i = 0; i < MC_TRAIL.length - 1; i++) { const [ax, ay] = MC_TRAIL[i], [bx, by] = MC_TRAIL[i + 1]; for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) onTrail.add(`${x},${y}`); }
  // Trees on an even, jittered grid everywhere: nothing about them shows the trail.
  const r = rng(77), trees = [];
  for (let gy = 0; gy < 15; gy++) for (let gx = 0; gx < 22; gx++) {
    if ((gx + gy) % 2) continue;
    const near = MC_MARKS.some((m) => Math.abs(m.x - gx) <= 1 && Math.abs(m.y - gy) <= 1);
    if (!near) trees.push([gx + 0.5 + (r() - 0.5) * 0.6, gy + 0.5 + (r() - 0.5) * 0.6, 7 + Math.floor(r() * 3)]);
  }
  // Walker: close up, around the walker; no trail on the ground.
  const wv = lowRes(320, 240), c = wv.c;
  const wx = 6.5, wy = 9.6, cx0 = Math.round(160 - wx * S * 1.5), cy0 = Math.round(120 - wy * S * 1.5);
  PX.grass(c, 0, 0, 320, 240, G[7], 31);
  const Z = S * 1.5;
  const things = [...trees.map((t) => ({ t: 'tree', x: t[0], y: t[1], r: t[2] })), ...MC_MARKS.map((m) => ({ t: 'mark', k: m.k, x: m.x + 0.5, y: m.y + 0.5 }))].sort((a, b) => a.y - b.y);
  things.forEach((o) => { const X = cx0 + o.x * Z, Y = cy0 + o.y * Z; if (X < -30 || Y < -30 || X > 350 || Y > 270) return; if (o.t === 'tree') PX.tree(c, Math.round(X), Math.round(Y), o.r + 3); else mcMark(c, o.k, Math.round(X), Math.round(Y)); });
  PX.hiker(c, 154, 112, PLAYERS[0].color);
  mcCompass(c, 296, 214);
  // Map: the whole forest on paper, with the trail and every landmark.
  const mv = lowRes(320, 240), m = mv.c;
  PX.r(m, 0, 0, 320, 240, G[9]);
  for (let k = 0; k < 500; k++) PX.r(m, r() * 320, r() * 240, 1, 1, G[8]);
  PX.r(m, 2, 2, 316, 1, G[6]); PX.r(m, 2, 237, 316, 1, G[6]); PX.r(m, 2, 2, 1, 236, G[6]); PX.r(m, 317, 2, 1, 236, G[6]);
  const mx0 = 8, my0 = 6, MS = 14;
  trees.forEach(([x, y]) => { PX.blob(m, Math.round(mx0 + x * MS), Math.round(my0 + y * MS), 3, 3, { o: G[8], f: G[8] }); });
  for (let i = 0; i < MC_TRAIL.length - 1; i++) {
    const [ax, ay] = MC_TRAIL[i], [bx, by] = MC_TRAIL[i + 1];
    const x0 = mx0 + (ax + 0.5) * MS, y0 = my0 + (ay + 0.5) * MS, x1 = mx0 + (bx + 0.5) * MS, y1 = my0 + (by + 0.5) * MS;
    const n = Math.hypot(x1 - x0, y1 - y0);
    for (let k = 0; k < n; k++) if (k % 6 < 4) PX.r(m, x0 + ((x1 - x0) * k) / n - 1, y0 + ((y1 - y0) * k) / n - 1, 2, 2, G[4]);
  }
  MC_MARKS.forEach((mk) => mcMark(m, mk.k, Math.round(mx0 + (mk.x + 0.5) * MS), Math.round(my0 + (mk.y + 0.5) * MS)));
  const [sx, sy] = [mx0 + 1.5 * MS, my0 + 13.5 * MS];
  PX.line(m, sx - 4, sy - 4, sx + 4, sy + 4, G[1], 2); PX.line(m, sx - 4, sy + 4, sx + 4, sy - 4, G[1], 2);
  const [ex, ey] = [mx0 + 19.5 * MS, my0 + 1.5 * MS];
  PX.r(m, ex, ey - 9, 2, 12, G[1]); PX.r(m, ex + 2, ey - 9, 7, 5, G[1]); PX.r(m, ex + 2, ey - 8, 6, 3, G[5]);
  mcCompass(m, 296, 214);
  stage(cv, [
    { sc: wv.cv, hud: ['MAP & COMPASS', 'TIME', 0.7, 'TIER III'], foot: [{ color: PLAYERS[0].color, text: "WYATT'S SCREEN · WALKING" }, { color: PLAYERS[1].color, text: 'MOM HAS THE MAP' }] },
    { sc: mv.cv, hud: ['MAP & COMPASS', 'TIME', 0.7, 'TIER III'], foot: [{ color: PLAYERS[1].color, text: "MOM'S SCREEN · THE MAP" }, { color: PLAYERS[0].color, text: 'WYATT IS SOMEWHERE ON IT' }], tags: [['START', 22, 214, G[8]]] },
  ], 2);
}
function mcCompass(c, x, y) {
  PX.blob(c, x, y, 11, 11, { o: G[1], f: G[2] });
  PX.blob(c, x, y, 9, 9, { o: G[4], f: G[2] });
  for (let k = 0; k < 7; k++) { PX.r(c, x - Math.floor(k / 2), y - 8 + k, Math.floor(k / 2) * 2 + 1, 1, RED); PX.r(c, x - Math.floor(k / 2), y + 8 - k, Math.floor(k / 2) * 2 + 1, 1, G[9]); }
  PX.r(c, x - 1, y - 1, 2, 2, G[1]);
}

// ---------- Shadow Puppets: match the shape, not an animal ----------
const SP_SHAPES = {
  arch: (x, y) => { const d = Math.hypot(x, y + 0.6); return y < 0.6 && d < 1.05 && d > 0.55; },
  wedge: (x, y) => y > -0.9 && Math.abs(x) < (y + 0.9) * 0.55,
  disc: (x, y) => x * x + y * y < 0.75,
  bar: (x, y) => Math.abs(x * 0.7 + y * 0.7) < 0.28 && Math.abs(x * 0.7 - y * 0.7) < 0.95,
  hook: (x, y) => (Math.abs(x - 0.35) < 0.22 && y < 0.3) || (Math.hypot(x, y - 0.3) < 0.57 && Math.hypot(x, y - 0.3) > 0.13 && y > 0.3),
  fan: (x, y) => x > -0.9 && y < 0.9 && Math.hypot(x + 0.9, y - 0.9) < 1.7,
  step: (x, y) => (y > 0.3 && x > -0.9) || (y > -0.3 && x > -0.3) || (y > -0.9 && x > 0.3),
  crescent: (x, y) => x * x + y * y < 0.85 && (x - 0.4) ** 2 + (y + 0.2) ** 2 > 0.45,
};
const SP_GELS = { amber: '#E6C13D', teal: '#3FB8B0', violet: '#8B5CB8' };
function mockShadow(cv) {
  const { c, cv: sc } = lowRes(320, 240);
  // The tent wall, lit from the lantern below.
  PX.r(c, 0, 0, 320, 240, G[2]);
  for (let y = 0; y < 168; y++) for (let x = 16; x < 304; x++) {
    const d = Math.hypot((x - 160) / 1.6, y - 170);
    c.fillStyle = d < 110 ? G[9] : d < 140 ? G[8] : d < 170 ? G[7] : G[6];
    if ((x + y) % 2 && Math.abs(d - 110) < 2) c.fillStyle = G[8];
    c.fillRect(x, y, 1, 1);
  }
  PX.line(c, 16, 168, 60, 0, G[1], 3); PX.line(c, 304, 168, 260, 0, G[1], 3); PX.r(c, 0, 166, 320, 3, G[1]);
  for (let k = 0; k < 9; k++) PX.r(c, 40 + k * 30, 0, 1, 166, 'rgba(82,101,63,0.25)');
  // The target: Mom's parts at the back in amber, Wyatt's in front in teal.
  // Where they overlap, the front color shows: that's how to tell who's in front.
  const target = [
    { x: 192, y: 86, s: 'disc', gel: 'amber', layer: 0 },
    { x: 232, y: 104, s: 'wedge', gel: 'amber', layer: 0 },
    { x: 170, y: 82, s: 'arch', gel: 'teal', layer: 1 },
    { x: 214, y: 116, s: 'bar', gel: 'teal', layer: 1 },
  ];
  const inPart = (p, x, y) => { const u = (x - p.x) / 22, v = (y - p.y) / 22; return Math.abs(u) <= 1 && Math.abs(v) <= 1 && SP_SHAPES[p.s](u, v); };
  const topAt = (parts, x, y) => { let top = null; parts.forEach((p) => { if (inPart(p, x, y) && (!top || p.layer >= top.layer)) top = p; }); return top; };
  for (let y = 50; y < 150; y++) for (let x = 130; x < 270; x++) {
    const top = topAt(target, x, y);
    if (!top) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => topAt(target, x + dx, y + dy) !== top);
    if (edge && (x + y) % 3 === 0) PX.r(c, x, y, 1, 1, mix(SP_GELS[top.gel], G[0], 0.45));
    else if (!edge && (x + y) % 4 === 0) PX.r(c, x, y, 1, 1, mix(SP_GELS[top.gel], G[9], 0.35));
  }
  // What the hands cast now: Mom's are right; Wyatt took amber, but he's in front.
  const now = [
    { x: 192, y: 86, s: 'disc', gel: 'amber', layer: 0 },
    { x: 232, y: 104, s: 'wedge', gel: 'amber', layer: 0 },
    { x: 170, y: 82, s: 'arch', gel: 'amber', layer: 1 },
  ];
  for (let y = 50; y < 150; y++) for (let x = 130; x < 270; x++) {
    const top = topAt(now, x, y);
    if (!top) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => topAt(now, x + dx, y + dy) !== top);
    PX.r(c, x, y, 1, 1, edge ? mix(SP_GELS[top.gel], G[0], 0.6) : mix(SP_GELS[top.gel], G[1], 0.3));
  }
  // MAKE THIS: the target in full color, small, so the overlaps are easy to read.
  PX.r(c, 64, 8, 66, 58, G[1]); PX.r(c, 66, 10, 62, 54, G[9]);
  for (let y = 0; y < 50; y++) for (let x = 0; x < 58; x++) {
    const top = topAt(target, 140 + x * 2.2, 54 + y * 2.2);
    if (top) PX.r(c, 68 + x, 12 + y, 1, 1, SP_GELS[top.gel]);
  }
  // The lantern, and the hikers between it and the wall: Wyatt near the lantern (in front), Mom by the wall (behind).
  PX.r(c, 154, 150, 12, 14, G[1]); PX.r(c, 156, 152, 8, 10, G[9]); PX.r(c, 158, 146, 4, 4, G[1]);
  PX.hiker(c, 128, 152, PLAYERS[0].color);
  PX.hiker(c, 250, 132, PLAYERS[1].color);
  // Wyatt's tray: a shape for each hand, and one gel for both.
  PX.r(c, 0, 170, 320, 70, G[1]);
  const shapes = ['arch', 'wedge', 'disc', 'bar', 'hook', 'fan', 'step', 'crescent'];
  ['LEFT', 'RIGHT'].forEach((hand, h) => {
    const y = 176 + h * 32;
    PX.r(c, 4, y, 262, 28, G[2]);
    shapes.forEach((sname, i) => {
      const x = 46 + i * 26, on = (h === 0 && sname === 'arch') || (h === 1 && sname === 'bar');
      PX.r(c, x, y + 3, 22, 22, on ? G[9] : G[1]);
      PX.mask(c, x + 3, y + 6, 16, 16, SP_SHAPES[sname], on ? G[1] : G[7]);
    });
  });
  PX.r(c, 270, 176, 46, 60, G[2]);
  [['amber', 186, true], ['teal', 210, false]].forEach(([name, y, on]) => { PX.r(c, 278, y, 30, 20, on ? G[9] : G[1]); PX.r(c, 281, y + 3, 24, 14, SP_GELS[name]); });
  stage(cv, [{ sc, hud: ['SHADOW PUPPETS', 'SHAPES 1 OF 4', 0.6, 'TIER IV'],
    foot: [{ color: PLAYERS[0].color, text: "WYATT'S SCREEN · IN FRONT · ARCH, BAR · AMBER" }, { color: PLAYERS[1].color, text: 'MOM · BEHIND · DISC, WEDGE · AMBER' }],
    tags: [['MAKE THIS', 97, 72], ['IN FRONT', 134, 142, PLAYERS[0].color], ['BEHIND', 256, 122, PLAYERS[1].color], ['WRONG GEL: THE FRONT COLOR IS TEAL', 196, 40]] }], 3);
  const d = cv.getContext('2d');
  MK.text(d, 'LEFT HAND', 10 * 3, 44 + 190 * 3, 13, G[9]);
  MK.text(d, 'RIGHT HAND', 10 * 3, 44 + 222 * 3, 13, G[9]);
  MK.text(d, 'GEL', 283 * 3, 44 + 181 * 3, 12, G[9]);
}
