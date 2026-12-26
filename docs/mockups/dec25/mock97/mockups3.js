// ===================== MOCK-UPS, Dec 25 part 4 (spec 97) =====================

// ---------- Shadow Puppets, stacked: every hand casts on the same spot ----------
// A part: a shape, a turn (quarter turns), and a small shift (Tier V only).
function spInside(p, x, y, R) {
  let u = (x - (p.x || 0)) / R, v = (y - (p.y || 0)) / R;
  for (let k = 0; k < (p.turn || 0); k++) [u, v] = [v, -u];
  return Math.abs(u) <= 1 && Math.abs(v) <= 1 && SP_SHAPES[p.s](u, v);
}
function spWall(c) {
  PX.r(c, 0, 0, 320, 240, G[2]);
  for (let y = 0; y < 168; y++) for (let x = 16; x < 304; x++) {
    const d = Math.hypot((x - 160) / 1.6, y - 170);
    c.fillStyle = d < 110 ? G[9] : d < 140 ? G[8] : d < 170 ? G[7] : G[6];
    if ((x + y) % 2 && Math.abs(d - 110) < 2) c.fillStyle = G[8];
    c.fillRect(x, y, 1, 1);
  }
  PX.line(c, 16, 168, 60, 0, G[1], 3); PX.line(c, 304, 168, 260, 0, G[1], 3); PX.r(c, 0, 166, 320, 3, G[1]);
  for (let k = 0; k < 9; k++) PX.r(c, 40 + k * 30, 0, 1, 166, 'rgba(82,101,63,0.25)');
  PX.r(c, 154, 150, 12, 14, G[1]); PX.r(c, 156, 152, 8, 10, G[9]); PX.r(c, 158, 146, 4, 4, G[1]);
  PX.hiker(c, 128, 152, PLAYERS[0].color);
  PX.hiker(c, 184, 152, PLAYERS[1].color);
}
// One shape on the wall made of every part, centered at (cx, cy).
function spCast(c, parts, cx, cy, R, look) {
  const inAny = (x, y) => parts.some((p) => spInside(p, x - cx, y - cy, R));
  for (let y = cy - R - 12; y < cy + R + 12; y++) for (let x = cx - R - 12; x < cx + R + 12; x++) {
    if (!inAny(x, y)) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inAny(x + dx, y + dy));
    if (look === 'ghost') { if (edge && (x + y) % 3 === 0) PX.r(c, x, y, 1, 1, G[3]); else if (!edge && (x + y) % 5 === 0) PX.r(c, x, y, 1, 1, G[7]); }
    else PX.r(c, x, y, 1, 1, edge ? G[0] : G[2]);
  }
}
function spCard(c, parts) {
  PX.r(c, 22, 8, 70, 66, G[1]); PX.r(c, 24, 10, 66, 62, G[9]);
  spCast(c, parts, 57, 41, 22, 'solid');
}
let spNote = [];
function spTray(c, picks, turnable) {
  PX.r(c, 0, 170, 320, 70, G[1]);
  const shapes = ['arch', 'wedge', 'disc', 'bar', 'hook', 'fan', 'step', 'crescent'];
  [0, 1].forEach((h) => {
    const y = 176 + h * 32;
    PX.r(c, 4, y, 312, 28, G[2]);
    if (h >= picks.length) { PX.r(c, 50, y + 3, 260, 22, G[1]); spNote.push(y); return; }
    const pick = picks[h];
    shapes.forEach((sname, i) => {
      const x = (turnable ? 50 : 56) + i * (turnable ? 29 : 32), on = pick.s === sname;
      PX.r(c, x, y + 3, 22, 22, on ? G[9] : G[1]);
      const turn = on ? pick.turn || 0 : 0;
      PX.mask(c, x + 3, y + 6, 16, 16, (u, v) => { for (let k = 0; k < turn; k++) [u, v] = [v, -u]; return SP_SHAPES[sname](u, v); }, on ? G[1] : G[7]);
    });
    if (turnable) {
      // TURN: a quarter-turn arrow.
      const x = 286, on = !!pick.turn;
      PX.r(c, x, y + 3, 26, 22, on ? G[8] : G[3]);
      const col = on ? G[1] : G[8];
      for (let a = 0; a < 40; a++) { const t = -2.4 + (a / 40) * 4.2; PX.r(c, x + 13 + Math.cos(t) * 6, y + 14 + Math.sin(t) * 6, 2, 2, col); }
      PX.r(c, x + 16, y + 6, 4, 2, col); PX.r(c, x + 18, y + 6, 2, 5, col);
    }
  });
}
function spScene(o) {
  const { c, cv } = lowRes(320, 240);
  spWall(c);
  spCast(c, o.target, 172, 86, o.R, 'ghost');
  spCast(c, o.now, 172, 86, o.R, 'solid');
  if (o.dots) o.target.forEach((p) => { PX.r(c, 172 + p.x - 1, 86 + p.y - 1, 3, 3, G[9]); PX.r(c, 172 + p.x, 86 + p.y, 1, 1, G[0]); });
  spCard(c, o.target);
  spTray(c, o.mine, o.turnable);
  return cv;
}
function mockShadowStacked(cv) {
  // Tier II: one hand each. Wyatt's wedge and Mom's crescent make one shape.
  const t2 = [{ s: 'wedge' }, { s: 'crescent' }];
  // Tier IV: two hands each, all on one spot; Mom's bar is turned.
  const t4 = [{ s: 'arch' }, { s: 'hook' }, { s: 'wedge' }, { s: 'bar', turn: 1 }];
  const t4now = [{ s: 'arch' }, { s: 'hook' }, { s: 'wedge' }, { s: 'bar' }];
  const a = spScene({ target: t2, now: t2, R: 34, mine: [{ s: 'wedge' }] });
  const b = spScene({ target: t4, now: t4now, R: 32, mine: [{ s: 'wedge' }, { s: 'bar' }], turnable: true });
  const k = 2;
  const { c, sideX, H } = stage(cv, [
    { sc: a, hud: ['SHADOW PUPPETS', 'SHAPES 2 OF 4', 0.5, 'TIER II'], foot: [{ color: PLAYERS[0].color, text: "WYATT'S SCREEN · WEDGE" }, { color: PLAYERS[1].color, text: 'MOM · CRESCENT' }],
      tags: [["THAT'S IT", 172, 30], ['MAKE THIS', 57, 82]] },
    { sc: b, hud: ['SHADOW PUPPETS', 'SHAPES 1 OF 4', 0.7, 'TIER IV'], foot: [{ color: PLAYERS[1].color, text: "MOM'S SCREEN · WEDGE, BAR" }, { color: PLAYERS[0].color, text: 'WYATT · ARCH, HOOK' }],
      tags: [['MAKE THIS', 57, 82], ['NOT YET', 232, 40]] },
  ], k, 300);
  [0, 1].forEach((i) => {
    const x = i * (320 * k + 14);
    MK.text(c, 'MY HAND', x + 8 * k, 44 + 190 * k, 11, G[9]);
    MK.text(c, i ? 'MY OTHER' : '', x + 8 * k, 44 + 222 * k - 7, 11, G[9]);
    if (!i) MK.text(c, 'ONE HAND EACH AT TIERS I AND II', x + 180 * k, 44 + 222 * k, 12, G[6], 'center');
    MK.text(c, i ? 'HAND' : '', x + 8 * k, 44 + 222 * k + 7, 11, G[9]);
  });
  // The note on the right: what made Tier IV's shape.
  const x0 = sideX;
  MK.box(c, x0, 0, 300, H, MK.dark, MK.line);
  MK.text(c, 'MOCK-UP NOTE', x0 + 16, 22, 12, G[7]);
  MK.text(c, "TIER IV'S SHAPE IS", x0 + 16, 52, 14, MK.ink);
  MK.text(c, 'FOUR HANDS ON ONE SPOT', x0 + 16, 72, 14, MK.ink);
  const parts = [[t4[0], 0, 'ARCH'], [t4[1], 0, 'HOOK'], [t4[2], 1, 'WEDGE'], [t4[3], 1, 'BAR, TURNED']];
  parts.forEach(([p, who, name], i) => {
    const y = 108 + i * 74;
    const box = lowRes(48, 48);
    PX.r(box.c, 0, 0, 48, 48, G[9]);
    spCast(box.c, [p], 24, 24, 20, 'solid');
    c.drawImage(box.cv, x0 + 20, y, 60, 60);
    c.strokeStyle = PLAYERS[who].color; c.lineWidth = 3; c.strokeRect(x0 + 20, y, 60, 60);
    MK.text(c, name, x0 + 96, y + 18, 13, MK.ink);
    MK.text(c, who ? 'MOM' : 'WYATT', x0 + 96, y + 38, 12, PLAYERS[who].color);
  });
  MK.text(c, 'ANY HANDS THAT MAKE', x0 + 16, 420, 13, MK.ink);
  MK.text(c, 'THE SAME SHAPE COUNT', x0 + 16, 440, 13, MK.ink);
  const all = lowRes(60, 60); PX.r(all.c, 0, 0, 60, 60, G[9]); spCast(all.c, t4, 30, 30, 24, 'solid');
  c.drawImage(all.cv, x0 + 100, 458, 96, 96);
}

// ---------- Lost in the Maze: turned views, finds in each hiker's color ----------
// The same 17 x 17 maze, turned a quarter at a time for each seat.
function lostTurn(n, W) {
  const f = ([x, y]) => { let p = [x, y]; for (let k = 0; k < n; k++) p = [W - 1 - p[1], p[0]]; return p; };
  const back = ([x, y]) => { let p = [x, y]; for (let k = 0; k < n; k++) p = [p[1], W - 1 - p[0]]; return p; };
  return { f, back };
}
function lostFind(c, x, y, col, wild) {
  // A small lantern in the hiker's color (the wild one pale, with a sparkle).
  PX.r(c, x - 3, y - 4, 7, 9, G[1]);
  PX.r(c, x - 2, y - 3, 5, 7, wild ? G[9] : col);
  PX.r(c, x - 1, y - 2, 3, 4, wild ? '#ffffff' : mix(col, '#ffffff', 0.45));
  PX.r(c, x - 1, y - 6, 3, 2, G[1]);
  if (wild) { [[-7, -6], [6, -7], [7, 3], [-7, 4]].forEach(([dx, dy]) => { PX.r(c, x + dx, y + dy - 1, 1, 3, G[9]); PX.r(c, x + dx - 1, y + dy, 3, 1, G[9]); }); }
}
function lostTurnedScene(M, n, mePath, who, finds, otherAt, otherCol) {
  const { c, cv } = lowRes(320, 240);
  const T = lostTurn(n, M.W);
  const g = Array.from({ length: M.H }, (_, y) => Array.from({ length: M.W }, (_, x) => { const [a, b] = T.back([x, y]); return M.g[b][a]; }));
  const R = { ...M, g };
  PX.grass(c, 0, 0, 320, 240, G[6], 4 + who);
  [[24, 30, 16], [296, 34, 14], [22, 214, 15], [298, 210, 16], [28, 122, 11], [292, 124, 12]].forEach(([x, y, rr]) => PX.tree(c, x, y, rr));
  const S = 12, ox = 58, oy = 18;
  const wall = (x, y) => !(R.g[y] && R.g[y][x] === 0);
  for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W; x++) {
    const X = ox + x * S, Y = oy + y * S;
    if (!wall(x, y)) { PX.r(c, X, Y, S, S, G[7]); PX.r(c, X, Y + 5, S, 1, G[6]); PX.r(c, X + ((x + y) % 2 ? 4 : 8), Y, 1, 5, G[6]); PX.r(c, X + ((x + y) % 2 ? 8 : 3), Y + 6, 1, 6, G[6]); if (wall(x, y - 1)) PX.r(c, X, Y, S, 2, G[5]); }
  }
  for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W; x++) {
    if (!wall(x, y)) continue;
    const X = ox + x * S, Y = oy + y * S, front = y < R.H - 1 && !wall(x, y + 1);
    PX.r(c, X, Y, S, S, G[3]);
    for (let k = 0; k < 4; k++) PX.r(c, X + 1 + ((x * 3 + k * 5) % 9), Y + 1 + ((y * 5 + k * 3) % (front ? 5 : 9)), 2, 1, G[4]);
    if (front) { PX.r(c, X, Y + 7, S, 5, G[2]); PX.r(c, X, Y + 7, S, 1, G[4]); PX.r(c, X, Y + 11, S, 1, G[1]); }
    if (!wall(x - 1, y)) PX.r(c, X, Y, 1, S, G[1]);
    if (!wall(x + 1, y)) PX.r(c, X + S - 1, Y, 1, S, G[1]);
    if (!wall(x, y - 1)) PX.r(c, X, Y, S, 1, G[1]);
  }
  const at = (p) => { const [x, y] = T.f(p); return [ox + x * S + S / 2, oy + y * S + S / 2]; };
  const [fx, fy] = at([8, 8]);
  PX.blob(c, fx, fy, 15, 15, { o: G[1], f: G[5], s: G[4] }); PX.blob(c, fx, fy, 12, 12, { o: G[4], f: G[6], s: G[5] });
  PX.blob(c, fx, fy, 4, 4, { o: G[1], f: G[8] }); PX.r(c, fx - 1, fy - 8, 2, 5, G[9]);
  const bench = (p) => { const [a, b] = at(p); PX.r(c, a - 6, b - 3, 12, 6, G[1]); PX.r(c, a - 5, b - 2, 10, 2, G[5]); PX.r(c, a - 5, b + 1, 10, 1, G[4]); };
  bench([1, 1]); bench([15, 13]);
  const statue = at([13, 3]); { const [a, b] = statue; PX.r(c, a - 5, b - 2, 10, 7, G[1]); PX.r(c, a - 4, b - 1, 8, 5, G[5]); PX.blob(c, a, b - 4, 3, 4, { o: G[1], f: G[9], s: G[8] }); }
  { const [a, b] = at([3, 13]); PX.blob(c, a, b, 5, 5, { o: G[1], f: G[8], s: G[7] }); PX.r(c, a, b - 4, 1, 4, G[1]); PX.r(c, a, b, 3, 1, G[2]); }
  { const [a, b] = at([9, 15]); PX.r(c, a, b - 6, 1, 10, G[1]); PX.blob(c, a, b - 7, 2, 2, { o: G[1], f: G[9] }); }
  // The fog, clear around this player and thinner where they've walked.
  const fog = lowRes(320, 240), f = fog.c;
  f.fillStyle = 'rgba(211,223,175,0.88)'; f.fillRect(0, 0, 320, 240);
  f.globalCompositeOperation = 'destination-out';
  f.fillStyle = 'rgba(0,0,0,0.5)';
  const done = new Set();
  mePath.forEach((p) => { const [x, y] = T.f(p); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = `${x + dx},${y + dy}`; if (done.has(k)) continue; done.add(k); f.fillRect(ox + (x + dx) * S, oy + (y + dy) * S, S, S); } });
  const me = at(mePath[mePath.length - 1]);
  for (let y = -30; y <= 30; y++) for (let x = -30; x <= 30; x++) { const d = Math.hypot(x, y); if (d <= 30) { f.fillStyle = `rgba(0,0,0,${d < 22 ? 1 : 1 - (d - 22) / 8})`; f.fillRect(me[0] + x, me[1] + y, 1, 1); } }
  c.drawImage(fog.cv, 0, 0);
  PX.r(c, fx - 1, fy - 9, 2, 3, G[9]);
  // Finds glow through the fog on every screen, so players can tell each other where they are.
  finds.forEach((fd) => {
    if (fd.got) return;
    const [a, b] = at(fd.at);
    c.globalAlpha = 0.35; PX.blob(c, a, b, 8, 8, { o: fd.wild ? G[9] : fd.col, f: fd.wild ? G[9] : mix(fd.col, '#ffffff', 0.5) }); c.globalAlpha = 1;
    lostFind(c, a, b, fd.col, fd.wild);
  });
  PX.hiker(c, me[0] - 6, me[1] - 8, PLAYERS[who].color);
  const op = at(otherAt);
  for (let k = 0; k < 2; k++) { const rr = 12 + k * 9; for (let a = 0; a < 64; a++) { if (a % 4 === 3) continue; PX.r(c, op[0] + Math.cos((a / 64) * 6.283) * rr, op[1] + Math.sin((a / 64) * 6.283) * rr, 2, 2, otherCol); } }
  return { cv, at, fountain: [fx, fy], statue };
}
function mockLostTurned(cv) {
  const M = lostMaze();
  const wyPath = M.path([1, 16], [5, 11]);
  const momPath = M.path([15, 0], [13, 5]);
  const Wc = PLAYERS[0].color, Mc = PLAYERS[1].color;
  const finds = [
    { at: [5, 11], col: Wc, got: true }, { at: [11, 13], col: Wc },
    { at: [1, 5], col: Mc }, { at: [15, 9], col: Mc },
    { at: [7, 1], wild: true },
  ];
  // Wyatt sees the maze as it is; Mom's is turned a quarter.
  const a = lostTurnedScene(M, 0, wyPath, 0, finds, momPath[momPath.length - 1], Mc);
  const b = lostTurnedScene(M, 1, momPath, 1, finds, wyPath[wyPath.length - 1], Wc);
  const k = 2;
  const { c } = stage(cv, [
    { sc: a.cv, hud: ['LOST IN THE MAZE', 'WYATT 1/2  MOM 0/2', 0.55, 'TIER III'], foot: [{ color: Wc, text: "WYATT'S SCREEN · AS IT IS" }, { color: Mc, text: 'MOM HOLLERED' }],
      tags: [['FOUNTAIN', a.fountain[0], a.fountain[1] + 22], ['GOT IT', a.at([5, 11])[0], a.at([5, 11])[1] - 16, Wc], ['STATUE', a.statue[0], a.statue[1] - 14]] },
    { sc: b.cv, hud: ['LOST IN THE MAZE', 'WYATT 1/2  MOM 0/2', 0.55, 'TIER III'], foot: [{ color: Mc, text: "MOM'S SCREEN · TURNED A QUARTER" }, { color: Wc, text: 'WYATT HOLLERED' }],
      tags: [['FOUNTAIN', b.fountain[0], b.fountain[1] + 22], ['STATUE', b.statue[0], b.statue[1] - 14]] },
  ], k);
  // The finds' marks on each bar, in each player's color.
  [0, 1].forEach((i) => {
    const x = i * (320 * k + 14) + 206 + 14;
    void x;
  });
  return c;
}
