// Clear the Trail's puzzle bank (98-new-games.md, sections 1 and 5.4). Trails are made at
// random: rock in clumps, a creek or two, and the boulders, holes and logs. solve.mjs finds
// the fewest pushes, and a trail's kept if that's in the tier's range and the pushes go
// back and forth between the pieces enough. (Every hole has to be filled and every creek
// bridged, so every boulder and log is needed.) One bank for a hiker alone, and one each
// for 2, 3 and 4 players online, whose trails have the big boulder from Tier III.
//
// Run from the repo root (Node 22.18+ reads balance.ts as it is):
//   node tools/clear-trail/gen.mjs src/minigames/clearTrail/puzzles.ts
//   npx prettier --write src/minigames/clearTrail/puzzles.ts
import { BALANCE } from '../../src/config/balance.ts';
import { randomFrom, TIERS, writeBank } from '../bank.mjs';
import { pushesTo, read, solve } from './solve.mjs';

const CT = BALANCE.minigames.clearTrail;
const PER = BALANCE.minigames.bank.boards;
const SEC = Number(process.env.SEC ?? 240);
/** The most pushes from a piece to a hole, on its own; and the answer's steps for each second. */
const FAR = 9;
const STEPS = 1.3;
const { rand, int, pick, shuffle } = randomFrom(20261230);

/** A clump of rock: a few squares that touch. */
function clump(g, W, H, n) {
  let [x, y] = [int(0, W - 1), int(0, H - 1)];
  let got = 0;
  for (let k = 0; k < n; k++) {
    if (g[y]?.[x] === '.') {
      g[y][x] = '#';
      got++;
    }
    const [dx, dy] = pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
    x = Math.max(0, Math.min(W - 1, x + dx));
    y = Math.max(0, Math.min(H - 1, y + dy));
  }
  return got;
}

function make(T, big) {
  const { w: W, h: H } = T;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  // The creeks, straight down, with room on both banks.
  const creeks =
    T.logs === 0
      ? []
      : T.logs === 1
        ? [int(Math.floor(W * 0.5), W - 5)]
        : [int(4, Math.floor(W * 0.38)), int(Math.floor(W * 0.62), W - 5)];
  for (const c of creeks) for (let y = 0; y < H; y++) g[y][c] = g[y][c + 1] = '~';
  let rock = Math.round(W * H * T.rocks);
  for (let k = 0; k < 60 && rock > 0; k++) rock -= clump(g, W, H, Math.min(rock, int(1, 5)));

  const exit = int(0, H - 1);
  if (g[exit][W - 1] !== '.') return null;
  const free = () => {
    const out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.') out.push([x, y]);
    return out;
  };
  // Each bank's one piece of ground.
  const bank = (x) => creeks.filter((c) => x > c).length;
  const seen = new Set();
  for (let b = 0; b <= creeks.length; b++) {
    const cells = free().filter(([x]) => bank(x) === b);
    if (cells.length < 9) return null;
    const queue = [cells[0]];
    const mine = new Set([cells[0].join()]);
    for (const [x, y] of queue)
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const n = [x + dx, y + dy];
        if (g[n[1]]?.[n[0]] !== '.' || mine.has(n.join())) continue;
        mine.add(n.join());
        queue.push(n);
      }
    if (mine.size !== cells.length) return null;
    mine.forEach((k) => seen.add(k));
  }
  const put = (ch, at) => (g[at[1]][at[0]] = ch);
  // Squares from where a piece can be pushed to a hole, with only the rock in the way.
  const rocks = read(g.map((r) => r.join('')));
  const from = (hole, size) => {
    const far = pushesTo(rocks, (hole[1] + 1) * rocks.w + hole[0] + 1, size);
    return ([x, y]) => {
      const n = far[(y + 1) * rocks.w + x + 1];
      return n > 0 && n <= FAR;
    };
  };
  if (big) {
    const FOUR = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const room = ([x, y]) => FOUR.every(([dx, dy]) => g[y + dy]?.[x + dx] === '.');
    const cover = (ch, [x, y]) => FOUR.forEach(([dx, dy]) => put(ch, [x + dx, y + dy]));
    const holes = free().filter(room);
    if (!holes.length) return null;
    const hole = pick(holes);
    const near = from(hole, 2);
    cover('O', hole);
    const spots = free().filter((c) => room(c) && near(c) && bank(c[0]) === bank(hole[0]));
    if (!spots.length) return null;
    cover('B', pick(spots));
  }
  // A log for each creek, somewhere before it.
  for (const c of creeks) {
    const clear = ([x, y]) => x > 0 && x + 1 < c && g[y].slice(x + 2, c).every((ch) => ch !== '#') && g[y][x - 1] === '.';
    const s = shuffle(free()).find(([x, y]) =>
      T.sideways
        ? x + 1 < c && g[y][x + 1] === '.' && (x === 0 || g[y][x - 1] !== '=')
        : // Only along its length: nothing solid between it and the water, and room behind it.
          g[y][x + 1] === '.' && clear([x, y]),
    );
    if (!s) return null;
    put('=', s);
    put('=', [s[0] + 1, s[1]]);
  }
  const boulders = T.boulders - (big ? 1 : 0);
  for (let k = 0; k < boulders; k++) {
    const hole = pick(free());
    put('o', hole);
    // Its boulder's usually on the same bank.
    const can = from(hole, 1);
    const near = free().filter((c) => can(c) && (rand() < 0.15 || bank(c[0]) === bank(hole[0])));
    if (!near.length) return null;
    put('*', pick(near));
  }
  const start = pick(free().filter(([x]) => bank(x) === 0));
  if (!start) return null;
  put('@', start);
  return { rows: g.map((r) => r.join('')), exit };
}

/** The lead hiker's every step, U D L R, for the pushes: the shortest walk to each, then out. */
function walk(t, exit, pushes, sideways) {
  const { w } = t;
  const free = t.base.map((x) => (x === 0 ? 1 : 0));
  const blocked = new Set([
    ...t.boulders,
    ...t.logs.flatMap((l) => [l, l + 1]),
    ...(t.big >= 0 ? [t.big, t.big + 1, t.big + w, t.big + w + 1] : []),
  ]);
  const LETTER = { [-w]: 'U', [w]: 'D', [-1]: 'L', 1: 'R' };
  const path = (from, to) => {
    const back = new Map([[from, null]]);
    const queue = [from];
    for (const q of queue) {
      if (q === to) break;
      for (const d of [-w, 1, w, -1]) {
        const p = q + d;
        if (back.has(p) || !(free[p] || p === exit) || blocked.has(p)) continue;
        back.set(p, [q, d]);
        queue.push(p);
      }
    }
    if (!back.has(to)) throw new Error('no way there');
    let out = '';
    for (let x = to; back.get(x); x = back.get(x)[0]) out = LETTER[back.get(x)[1]] + out;
    return out;
  };
  let at = t.start;
  let said = '';
  const go = (to) => {
    said += path(at, to);
    at = to;
  };
  const wet = new Map();
  t.base.forEach((x, i) => x === 2 && wet.set(i, true));
  /** Where the hiker beside the lead was when they last pushed the big one. */
  let beside = null;
  for (const p of pushes) {
    if (p.kind === 'big') {
      const a = p.at - p.d;
      const b = p.other - p.d;
      // The one behind the lead ends up beside them: the lead goes by the other square.
      if (!(beside && beside[0] === at && ((at === a && beside[1] === b) || (at === b && beside[1] === a)))) {
        const [first, last] = path(at, a).length <= path(at, b).length ? [a, b] : [b, a];
        go(first);
        go(last);
      }
      const other = at === a ? b : a;
      const from = t.big;
      [from, from + 1, from + w, from + w + 1].forEach((c) => blocked.delete(c));
      const to = from + p.d;
      if (to === t.bigHole) {
        [to, to + 1, to + w, to + w + 1].forEach((c) => (free[c] = 1));
        t.big = -1;
      } else {
        [to, to + 1, to + w, to + w + 1].forEach((c) => blocked.add(c));
        t.big = to;
      }
      said += LETTER[p.d];
      at += p.d;
      beside = [at, other + p.d];
      continue;
    }
    go(p.at - p.d);
    said += LETTER[p.d];
    at = p.at;
    if (p.kind === 'boulder') {
      blocked.delete(p.at);
      const to = p.at + p.d;
      if (t.base[to] === 3 && !free[to]) free[to] = 1;
      else blocked.add(to);
      continue;
    }
    const i = t.logs.findIndex((l) => l === p.at || l + 1 === p.at);
    const l = t.logs[i];
    blocked.delete(l);
    blocked.delete(l + 1);
    const n = l + p.d;
    if (t.base[n] === 2 && t.base[n + 1] === 2 && !free[n]) {
      free[n] = free[n + 1] = 1;
      t.logs.splice(i, 1);
    } else {
      blocked.add(n);
      blocked.add(n + 1);
      t.logs[i] = n;
    }
  }
  go(exit);
  return said;
}

function bankFor(tier, players) {
  const T = CT.tiers[tier];
  const big = players > 1 && tier >= CT.bigFrom;
  const more = Math.max(0, players - 2) * CT.movesPerPlayer;
  const [lo, hi] = [T.moves[0] + more, T.moves[1]];
  const most = Math.max(2, Math.ceil(PER / (hi - lo + 1)) + 1);
  const got = [];
  const why = { made: 0, none: 0, big: 0, short: 0, straight: 0, spread: 0, long: 0 };
  const began = Date.now();
  while (got.length < PER && Date.now() - began < SEC * 1000) {
    const m = make(T, big);
    if (!m) continue;
    why.made++;
    const t = read(m.rows);
    const exit = (m.exit + 1) * t.w + t.w - 1;
    const a = solve(t, exit, { sideways: T.sideways, cap: 60000, most: hi });
    if (!a) {
      why.none++;
      continue;
    }
    if (a === 'big') {
      why.big++;
      continue;
    }
    const { pushes } = a;
    if (pushes.length < lo) {
      why.short++;
      continue;
    }
    let turns = 1;
    for (let k = 1; k < pushes.length; k++) {
      const [p, q] = [pushes[k - 1], pushes[k]];
      if (q.d !== p.d || q.at !== p.at + p.d) turns++;
    }
    if (turns < T.turns) {
      why.straight++;
      continue;
    }
    if (got.filter((x) => x.moves === pushes.length).length >= most) {
      why.spread++;
      continue;
    }
    const answer = walk(read(m.rows), exit, pushes);
    if (answer.length > T.sec * STEPS) {
      why.long++;
      continue;
    }
    got.push({ rows: m.rows, exit: m.exit, moves: pushes.length, answer });
  }
  got.sort((p, q) => p.moves - q.moves);
  process.stderr.write(
    `tier ${tier}, ${players}: ${got.length} in ${Math.round((Date.now() - began) / 1000)} s, pushes ${got.map((x) => x.moves)}, steps ${got.map((x) => x.answer.length)} ${JSON.stringify(why)}\n`,
  );
  return got;
}

const only = process.env.TIERS?.split(',').map(Number) ?? TIERS;
const tables = (process.env.PLAYERS ?? '1,2,3,4').split(',').map(Number).map((n) => [
  `const FOR_${n}: Bank`,
  Object.fromEntries(only.map((tier) => [tier, bankFor(tier, n)])),
]);
if (process.env.SHOW)
  for (const [, bank] of tables)
    for (const [tier, list] of Object.entries(bank))
      for (const p of list.slice(0, Number(process.env.SHOW)))
        console.log(`tier ${tier}: ${p.moves} pushes, out at ${p.exit}\n${p.rows.join('\n')}\n${p.answer}\n`);

const file = process.argv[2];
if (file) {
  writeBank(
    file,
    [
      '/**',
      " * Clear the Trail's trails (98-new-games.md, section 5.4), made and solved by",
      ' * tools/clear-trail/gen.mjs: a bank for a hiker alone, and for 2, 3 and 4 players',
      ' * online. `rows`: `#` rock, `.` ground, `~` creek, `o` a hole, `*` a boulder, `==` a',
      ' * log, `B` the big boulder, `O` its hole, `@` the start. `exit`: the row of the way',
      " * out, on the right. `moves`: the fewest pushes there are. `answer`: the lead hiker's",
      ' * every step for them.',
      ' */',
      'export interface TrailPuzzle {',
      '  rows: readonly string[];',
      '  exit: number;',
      '  moves: number;',
      '  answer: string;',
      '}',
      'type Bank = Readonly<Record<1 | 2 | 3 | 4 | 5, readonly TrailPuzzle[]>>;',
    ],
    tables,
  );
  const { appendFileSync } = await import('node:fs');
  appendFileSync(
    file,
    '\n/** By how many players there are. */\nexport const PUZZLES: Readonly<Record<1 | 2 | 3 | 4, Bank>> = { 1: FOR_1, 2: FOR_2, 3: FOR_3, 4: FOR_4 };\n',
  );
}
