// Tumble Box's puzzle bank (98-new-games.md, sections 1, 3 and 8). A box is made at
// random, and the solver tries every tilt from it, breadth first, so its answer is the
// quickest there is. A box is kept if that's in the tier's range and it needs what the
// tier brings: without its thorns it's quicker, without a crate it's not the same,
// a ledge has to hold once and then give way, and every bear costs a detour.
//
// Two banks: a box for one hiker, and for 2, 3 and 4 hikers at once (online).
//
// Run from the repo root (Node 22.18+ reads balance.ts as it is):
//   node tools/tumble-box/gen.mjs src/minigames/tumbleBox/puzzles.ts
//   npx prettier --write src/minigames/tumbleBox/puzzles.ts
import { BALANCE } from '../../src/config/balance.ts';
import { randomFrom, TIERS, writeBank } from '../bank.mjs';

const TB = BALANCE.minigames.tumbleBox;
const PER = BALANCE.minigames.bank.boards;
/** The most states the solver looks at before it gives a box up. */
const CAP = Number(process.env.CAP ?? 60000);
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const LETTER = 'urdl';
const GONE = 255;

// ── The box ─────────────────────────────────────────────────────────────────

/**
 * A box: `n`; `wall` and `thorn` (a byte a square); `hatch`; `acorns`, `ledges` (their
 * squares); `movers`: the hikers (`hikers` of them) first, then crates, then bears.
 * A state: every mover's square, then the acorns left and the ledges standing (bits).
 */
const occ = new Int8Array(100).fill(-1);
function tilt(b, s, way) {
  const { n, wall, thorn, hatch, acorns, ledges, hikers, bears } = b;
  const m = s.length - 2;
  const at = s.slice();
  const [dx, dy] = [DX[way], DY[way]];
  const near = (x) => (dx ? dx * (x % n) : dy * Math.floor(x / n));
  const line = [];
  for (let i = 0; i < m; i++) if (at[i] !== GONE) (line.push(i), (occ[at[i]] = i));
  line.sort((p, q) => near(at[q]) - near(at[p]));
  const held = new Set();
  let any = false, dead = false;
  for (let on = true; on && !dead; ) {
    on = false;
    for (const i of line) {
      if (held.has(i) || at[i] === GONE) continue;
      const x = at[i];
      const c = (x % n) + dx, r = Math.floor(x / n) + dy;
      if (c < 0 || c >= n || r < 0 || r >= n) continue;
      const to = r * n + c;
      if (wall[to]) continue;
      if (thorn[to]) {
        if (i < hikers) { dead = true; break; }
        continue;
      }
      const l = ledges.indexOf(to);
      if (l >= 0 && at[m + 1] & (1 << l)) {
        at[m + 1] &= ~(1 << l);
        held.add(i);
        any = true;
        continue;
      }
      const o = occ[to];
      if (o >= 0) {
        if (i < hikers !== o < hikers && (i >= m - bears || o >= m - bears)) { dead = true; break; }
        continue;
      }
      occ[x] = -1;
      occ[to] = i;
      at[i] = to;
      on = any = true;
      if (i < hikers) {
        const a = acorns.indexOf(to);
        if (a >= 0) at[m] &= ~(1 << a);
      }
    }
    if (!dead && at[m] === 0)
      for (let i = 0; i < hikers; i++) if (at[i] === hatch) ((occ[hatch] = -1), (at[i] = GONE), (on = true));
  }
  for (let i = 0; i < m; i++) if (at[i] !== GONE) occ[at[i]] = -1;
  // (A mover that started somewhere it left has been cleared as it left.)
  return dead ? null : any ? at : s;
}

const start = (b) => [...b.movers, (1 << b.acorns.length) - 1, (1 << b.ledges.length) - 1];
const keyOf = (s) => String.fromCharCode(...s);
const out = (b, s) => { for (let i = 0; i < b.hikers; i++) if (s[i] !== GONE) return false; return true; };

/** The quickest answer of at most `most` tilts: its letters, null for none, or 'big'. */
function solve(b, most, cap = CAP) {
  let front = [start(b)];
  const from = new Map([[keyOf(front[0]), '']]);
  for (let k = 0; k < most; k++) {
    const next = [];
    for (const s of front) {
      const path = from.get(keyOf(s));
      for (let way = 0; way < 4; way++) {
        const t = tilt(b, s, way);
        if (!t || t === s) continue;
        const key = keyOf(t);
        if (from.has(key)) continue;
        if (out(b, t)) return path + LETTER[way];
        from.set(key, path + LETTER[way]);
        next.push(t);
      }
    }
    if (from.size > cap) return 'big';
    if (!next.length) return null;
    front = next;
  }
  return null;
}

// ── Making one ──────────────────────────────────────────────────────────────

function make(tier, hikers) {
  const T = TB.tiers[tier];
  const n = T.size;
  const squares = shuffle(Array.from({ length: n * n }, (_, i) => i));
  const take = (k) => squares.splice(0, k);
  const wall = new Uint8Array(n * n), thorn = new Uint8Array(n * n);
  for (const x of take(int(...T.walls))) wall[x] = 1;
  for (const x of take(int(...T.thorns))) thorn[x] = 1;
  const [hatch] = take(1);
  const acorns = take(T.acorns);
  const ledges = take(int(...T.ledges));
  const crates = int(...T.crates);
  const movers = take(hikers + crates + T.bears);
  return { n, wall, thorn, hatch, acorns, ledges, movers, hikers, bears: T.bears };
}

const len = (a) => (a === null ? 99 : a.length);
function good(b, answer, hi) {
  const most = hi + 3;
  const now = answer.length;
  const than = (change) => {
    const a = solve({ ...b, ...change }, most);
    return a === 'big' ? null : len(a);
  };
  if (b.thorn.some(Boolean)) {
    const k = than({ thorn: new Uint8Array(b.n * b.n) });
    if (k === null || k >= now) return false;
  }
  const crates = b.movers.length - b.hikers - b.bears;
  for (let i = 0; i < crates; i++) {
    const k = than({ movers: b.movers.filter((_, j) => j !== b.hikers + i) });
    if (k === null || k === now) return false;
  }
  for (let i = 0; i < b.bears; i++) {
    const k = than({ movers: b.movers.filter((_, j) => j !== b.hikers + crates + i), bears: b.bears - 1 });
    if (k === null || k >= now) return false;
  }
  if (b.ledges.length) {
    const wall = b.wall.slice();
    b.ledges.forEach((x) => (wall[x] = 1));
    const [stays, gone] = [than({ ledges: [], wall }), than({ ledges: [] })];
    if (stays === null || gone === null || stays === now || gone === now) return false;
  }
  return true;
}

function render(b, answer) {
  const rows = Array.from({ length: b.n }, () => Array(b.n).fill('.'));
  const put = (x, ch) => (rows[Math.floor(x / b.n)][x % b.n] = ch);
  b.wall.forEach((v, x) => v && put(x, '#'));
  b.thorn.forEach((v, x) => v && put(x, 'x'));
  b.ledges.forEach((x) => put(x, '='));
  b.acorns.forEach((x) => put(x, 'o'));
  put(b.hatch, 'H');
  b.movers.forEach((x, i) =>
    put(x, i < b.hikers ? `${i + 1}` : i < b.movers.length - b.bears ? 'C' : 'B'),
  );
  return { rows: rows.map((r) => r.join('')), moves: answer.length, answer };
}

let rand, int, pick, shuffle;
function bankFor(hikers, seed) {
  ({ rand, int, pick, shuffle } = randomFrom(seed));
  const bank = Object.fromEntries(TIERS.map((t) => [t, []]));
  for (const tier of TIERS) {
    const [lo, hi] = TB.tiers[tier].moves;
    const most = Math.ceil(PER / (hi - lo + 1)) + 1;
    let tries = 0, solved = 0, big = 0;
    const began = Date.now();
    while (bank[tier].length < PER && Date.now() - began < Number(process.env.SEC ?? 600) * 1000) {
      tries++;
      const b = make(tier, hikers);
      const answer = solve(b, hi);
      if (answer === 'big') big++;
      if (!answer || answer === 'big' || answer.length < lo) continue;
      solved++;
      // A spread over the range: each length twice or so before any a third time.
      if (bank[tier].filter((x) => x.moves === answer.length).length >= most) continue;
      if (!good(b, answer, hi)) continue;
      bank[tier].push(render(b, answer));
    }
    const got = bank[tier];
    process.stderr.write(
      `${hikers} hiker${hikers > 1 ? 's' : ''}, tier ${tier}: ${got.length} of ${tries} tried, ${solved} solved, ${big} too big, ${Math.round((Date.now() - began) / 1000)} s: ${got.map((x) => x.moves).sort((p, q) => p - q)}\n`,
    );
    got.sort((p, q) => p.moves - q.moves);
  }
  return bank;
}

const only = process.env.HIKERS?.split(',').map(Number) ?? [1, 2, 3, 4];
const banks = Object.fromEntries(only.map((h) => [h, bankFor(h, 20261226 + h)]));
if (process.env.SHOW) for (const [h, bank] of Object.entries(banks)) for (const t of TIERS) for (const x of bank[t].slice(0, 2)) process.stderr.write(`${h}/${t} ${x.answer}\n${x.rows.join('\n')}\n`);

const file = process.argv[2];
const TYPE = 'Readonly<Record<1 | 2 | 3 | 4 | 5, readonly TumblePuzzle[]>>';
if (file)
  writeBank(
    file,
    [
      '/**',
      " * Tumble Box's boxes (98-new-games.md, sections 3.3 and 8), made and solved by",
      ' * tools/tumble-box/gen.mjs. `rows`: `.` an empty square, `#` a wall, `x` thorns,',
      ' * `=` a crumbling ledge, `o` an acorn, `H` the hatch, `C` a crate, `B` a bear, and',
      ' * `1` to `4` the hikers. `answer` is the quickest there is, `moves` tilts long: up,',
      ' * right, down or left.',
      ' */',
      'export interface TumblePuzzle {',
      '  rows: readonly string[];',
      '  moves: number;',
      '  answer: string;',
      '}',
    ],
    [
      [`export const PUZZLES: ${TYPE}`, banks[1]],
      ...[2, 3, 4].map((h) => [`/** Online, with ${h} hikers in the box. */\nexport const FOR_${h}: ${TYPE}`, banks[h]]),
    ],
  );
