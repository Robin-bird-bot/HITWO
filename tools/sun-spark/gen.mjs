// Sun Spark's puzzle bank (98-new-games.md, sections 1 and 2.4). A board is made
// backwards: a beam is drawn from the sun, round its mirrors, through the glass (and
// the prism) to the tinder, then what moves is put somewhere else. The solver then
// finds the quickest answer, and the board's kept if that's in the tier's range and
// uses what the tier brings.
//
// The solver. Every way the beam could light the tinder is listed (which squares need
// a mirror, which way it lies, where the glass is, which squares have to be clear).
// Each one's cost, with every piece moving as if the others weren't there, is the
// least it could take. The answer kept takes exactly the least of all of them, so
// nothing's quicker. A board whose pieces get in each other's way (it would take
// longer than that) isn't kept, nor is one where lighting a fire at a time, each its
// own way, could be as quick.
//
// Run from the repo root (Node 22.18+ reads balance.ts as it is):
//   node tools/sun-spark/gen.mjs src/minigames/sunSpark/puzzles.ts
//   npx prettier --write src/minigames/sunSpark/puzzles.ts
import { BALANCE } from '../../src/config/balance.ts';
import { randomFrom, TIERS, writeBank } from '../bank.mjs';

const SS = BALANCE.minigames.sunSpark;
const PER = BALANCE.minigames.bank.boards;
const { rand, int, pick, shuffle } = randomFrom(20261226);
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
/** Up, right, down, left. */
const LETTER = 'urdl';
/** Which way a beam goes on from a mirror that lies / (0) or \ (1). */
const turn = (d, back) => (back ? [3, 2, 1, 0][d] : [1, 0, 3, 2][d]);

// ── The solver ──────────────────────────────────────────────────────────────

/**
 * A board: `w`, `h`; `wall` (a set of squares that never move: rocks, tinder, the
 * prism, bolted mirrors, a glass that stays); `fires`; `prism`; `bolted` [{x, back}];
 * `glass` and `glassMoves`; `mirrors` [{x, back}]; `packs` [x]; `sun` {side, at}.
 */
function distances(b) {
  const n = b.w * b.h;
  const all = [];
  for (let from = 0; from < n; from++) {
    const d = new Int16Array(n).fill(999);
    all.push(d);
    if (b.wall.has(from)) continue;
    d[from] = 0;
    const q = [from];
    for (let i = 0; i < q.length; i++) {
      const x = q[i];
      for (let k = 0; k < 4; k++) {
        const c = (x % b.w) + DX[k];
        const r = Math.floor(x / b.w) + DY[k];
        const y = r * b.w + c;
        if (c < 0 || c >= b.w || r < 0 || r >= b.h || d[y] < 999 || b.wall.has(y)) continue;
        d[y] = d[x] + 1;
        q.push(y);
      }
    }
  }
  return all;
}

/** Every way the beam can light all of `want` (bits of `b.fires`) at once, at no more than `most` moves. */
function waysTo(b, want, D, most) {
  const n = b.w * b.h;
  const EMPTY = 1, SLASH = 2, BACK = 3, GLASS = 4;
  const need = new Uint8Array(n);
  const boltedAt = new Map(b.bolted.map((m) => [m.x, m.back]));
  const fireAt = new Map(b.fires.map((x, i) => [x, 1 << i]));
  const packs = new Set(b.packs);
  const nearest = (x) => Math.min(...b.mirrors.map((m) => D[m.x][x]));
  const out = [];
  const list = [];
  let used = 0, glassUsed = !b.glassMoves, cost = 0, steps = 0, count = 0;
  const set = (x, v, c, next) => {
    if (cost + c > most) return;
    need[x] = v;
    list.push(x);
    cost += c;
    next();
    cost -= c;
    list.pop();
    need[x] = 0;
  };
  const go = (x, d, hot, rest, hits) => {
    if (++count > 3e6) return;
    if ((hits & want) === want) {
      out.push(list.map((y) => [y, need[y]]));
      return;
    }
    const c = (x % b.w) + DX[d];
    const r = Math.floor(x / b.w) + DY[d];
    enter(c, r, d, hot, rest, hits);
  };
  const end = (rest, hits) => {
    if ((hits & want) === want) {
      out.push(list.map((y) => [y, need[y]]));
      return;
    }
    if (!rest.length) return;
    const [x, d, hot] = rest[0];
    go(x, d, hot, rest.slice(1), hits);
  };
  const enter = (c, r, d, hot, rest, hits) => {
    if (c < 0 || c >= b.w || r < 0 || r >= b.h || steps > 120) return end(rest, hits);
    const x = r * b.w + c;
    steps++;
    const on = (dir, h) => go(x, dir, h, rest, hits);
    if (fireAt.has(x)) end(rest, hot ? hits | fireAt.get(x) : hits);
    else if (x === b.prism) go(x, (d + 1) % 4, hot, [[x, (d + 3) % 4, hot], ...rest], hits);
    else if (boltedAt.has(x)) {
      if (need[x]) on(turn(d, need[x] === BACK), hot);
      else
        for (const back of [false, true])
          set(x, back ? BACK : SLASH, back === boltedAt.get(x) ? 0 : 1, () => on(turn(d, back), hot));
    } else if (x === b.glass && !b.glassMoves) on(d, true);
    else if (b.wall.has(x)) end(rest, hits);
    else if (need[x] === EMPTY) on(d, hot);
    else if (need[x] === GLASS) on(d, true);
    else if (need[x]) on(turn(d, need[x] === BACK), hot);
    else {
      const clear = packs.has(x) ? 1 : 0;
      set(x, EMPTY, clear, () => on(d, hot));
      if (used < b.mirrors.length) {
        used++;
        for (const back of [false, true])
          set(x, back ? BACK : SLASH, clear + nearest(x), () => on(turn(d, back), hot));
        used--;
      }
      if (!glassUsed && !hot) {
        glassUsed = true;
        set(x, GLASS, clear + D[b.glass][x], () => on(d, true));
        glassUsed = false;
      }
    }
    steps--;
  };
  const row = b.sun.at;
  if (b.sun.side === 'left') enter(0, row, 1, false, [], 0);
  else enter(b.w - 1, row, 3, false, [], 0);
  return count > 3e6 ? null : out.map((g) => wayFrom(b, g));
}

/** A way, sorted into what it needs. */
function wayFrom(b, g) {
  const boltedAt = new Set(b.bolted.map((m) => m.x));
  const way = { need: new Map(g), mirrors: [], bolted: [], glass: null };
  for (const [x, v] of g) {
    if (v === 4) way.glass = x;
    else if (v > 1) (boltedAt.has(x) ? way.bolted : way.mirrors).push({ x, back: v === 3 });
  }
  return way;
}

/** Every way to give `roles` to `n` mirrors (which has which, or -1). */
const seats = new Map();
function seatings(n, roles) {
  const key = `${n},${roles}`;
  let all = seats.get(key);
  if (all) return all;
  all = [];
  const put = (k, got) => {
    if (k === n) {
      if (got.filter((r) => r >= 0).length === roles) all.push(got.slice());
      return;
    }
    for (let r = -1; r < roles; r++) {
      if (r >= 0 && got.includes(r)) continue;
      got.push(r);
      put(k + 1, got);
      got.pop();
    }
  };
  put(0, []);
  seats.set(key, all);
  return all;
}

/** The least moves from where the pieces are to a way of lighting it, if none got in another's way. */
function least(at, way, D) {
  let fixed = 0;
  for (const m of way.bolted) if (at.bolted.find((o) => o.x === m.x).back !== m.back) fixed++;
  if (way.glass !== null) fixed += D[at.glass][way.glass];
  else if (at.glassMoves && way.need.has(at.glass)) fixed++;
  for (const x of at.packs) if (way.need.has(x)) fixed++;
  let best = 999;
  for (const s of seatings(at.mirrors.length, way.mirrors.length)) {
    let c = 0;
    for (let i = 0; i < s.length; i++) {
      const m = at.mirrors[i];
      const to = way.mirrors[s[i]];
      c += to ? D[m.x][to.x] + (m.back === to.back ? 0 : 1) : way.need.has(m.x) ? 1 : 0;
    }
    if (c < best) best = c;
  }
  return fixed + best;
}

/**
 * The least moves to light one fire, then change something and light the other.
 * (With nothing the first needed changed for the second, both are lit at once, which
 * is one of the ways to light them all.)
 */
function leastTwo(b, one, two, D, most) {
  let fixed = 0;
  let changes = false;
  for (const m of b.bolted) {
    const f = one.need.get(m.x);
    const t = two.need.get(m.x);
    const then = f ? f === 3 : t ? t === 3 : m.back;
    if (then !== m.back) fixed++;
    if (t && (t === 3) !== then) {
      fixed++;
      changes = true;
    }
  }
  if (b.glassMoves) {
    fixed += D[b.glass][one.glass] + D[one.glass][two.glass];
    if (one.glass !== two.glass) changes = true;
  }
  for (const x of b.packs) if (one.need.has(x) || two.need.has(x)) fixed++;
  let best = 999;
  if (fixed > most) return best;
  const N = b.mirrors.length;
  for (const s of seatings(N, one.mirrors.length)) {
    let first = fixed;
    for (let i = 0; i < N; i++) {
      const f = one.mirrors[s[i]];
      if (f) first += D[b.mirrors[i].x][f.x] + (b.mirrors[i].back === f.back ? 0 : 1);
    }
    if (first > most || first >= best) continue;
    for (const t of seatings(N, two.mirrors.length)) {
      let c = first;
      let moved = changes;
      for (let i = 0; i < N && c < best; i++) {
        const m = b.mirrors[i];
        const f = one.mirrors[s[i]];
        const to = two.mirrors[t[i]];
        const from = f ?? m;
        if (to) {
          const more = D[from.x][to.x] + (from.back === to.back ? 0 : 1);
          c += more;
          // A piece the first needed goes, or one goes where the first needed nothing.
          if ((f && more) || (one.need.get(to.x) ?? to.x) === 1) moved = true;
        } else if (f && two.need.get(f.x) === 1) {
          c++;
          moved = true;
        }
      }
      if (moved && c < best) best = c;
    }
  }
  return best;
}

/** The moves that do it in exactly the least, or null if the pieces get in the way. */
function walk(b, way, D, moves) {
  const seen = new Set();
  const path = [];
  const key = (s) =>
    [...s.mirrors.map((m) => m.x * 2 + (m.back ? 1 : 0)), s.glass, ...s.packs, ...s.bolted.map((m) => +m.back)].join();
  const free = (s, x) =>
    !b.wall.has(x) && s.glass !== x && !s.mirrors.some((m) => m.x === x) && !s.packs.includes(x);
  const go = (s, left) => {
    if (left === 0) return true;
    const k = key(s);
    if (seen.has(k) || seen.size > 40000) return false;
    seen.add(k);
    const tries = [];
    const slide = (what, x, put) => {
      for (let d = 0; d < 4; d++) {
        const c = (x % b.w) + DX[d];
        const r = Math.floor(x / b.w) + DY[d];
        if (c < 0 || c >= b.w || r < 0 || r >= b.h) continue;
        const y = r * b.w + c;
        if (free(s, y)) tries.push([what, LETTER[d], put(y)]);
      }
    };
    s.mirrors.forEach((m, i) => {
      const put = (now) => ({ ...s, mirrors: s.mirrors.map((o, k2) => (k2 === i ? now : o)) });
      slide(`m${i}`, m.x, (y) => put({ ...m, x: y }));
      tries.push([`m${i}`, 'f', put({ ...m, back: !m.back })]);
    });
    s.bolted.forEach((m, i) =>
      tries.push([`b${i}`, 'f', { ...s, bolted: s.bolted.map((o, k2) => (k2 === i ? { ...o, back: !o.back } : o)) }]),
    );
    if (b.glassMoves) slide('g', s.glass, (y) => ({ ...s, glass: y }));
    s.packs.forEach((x, i) =>
      slide(`p${i}`, x, (y) => ({ ...s, packs: s.packs.map((o, k2) => (k2 === i ? y : o)) })),
    );
    // The same piece again first, so an answer doesn't hop between pieces.
    const last = path.at(-1)?.[0];
    tries.sort((p, q) => (q[0] === last) - (p[0] === last));
    for (const [what, act, next] of tries) {
      if (least(next, way, D) !== left - 1) continue;
      path.push([what, act]);
      if (go(next, left - 1)) return true;
      path.pop();
    }
    return false;
  };
  return go(b, moves) ? path : null;
}

/** The quickest answer, or null: too long, in each other's way, or not the only way as quick. */
function solve(b, lo, hi) {
  const D = distances(b);
  const all = (1 << b.fires.length) - 1;
  const ways = waysTo(b, all, D, hi);
  if (!ways?.length) return null;
  let best = 999;
  const costs = ways.map((w) => {
    const c = least(b, w, D);
    if (c < best) best = c;
    return c;
  });
  if (best < lo || best > hi) return null;
  if (b.fires.length > 1) {
    const [a, z] = [1, 2].map((bit) => waysTo(b, bit, D, best)?.filter((w) => least(b, w, D) <= best));
    if (!a || !z || a.length * z.length > 4e5) return null;
    for (const p of a)
      for (const q of z)
        if (leastTwo(b, p, q, D, best) <= best || leastTwo(b, q, p, D, best) <= best) return null;
  }
  for (let i = 0; i < ways.length; i++) {
    if (costs[i] !== best) continue;
    const path = walk(b, ways[i], D, best);
    if (path) return { moves: best, path, way: ways[i] };
  }
  return null;
}

// ── Making a board ──────────────────────────────────────────────────────────

/** A beam drawn at random from the sun: its mirrors, the glass, the prism and the fires. */
function draw(tier, w, h) {
  const T = SS.tiers[tier];
  const sun = { side: rand() < 0.5 ? 'left' : 'right', at: int(0, h - 1) };
  const path = new Set();
  const pieces = new Map();
  let mirrors = T.mirrors;
  let glass = null, prism = null;
  const fires = [];
  const run = (c, r, d, hot, left, split) => {
    // `left` mirrors to use on this branch, then a fire.
    let turned = 0;
    for (;;) {
      const room = [];
      for (let k = 1; ; k++) {
        const x = c + DX[d] * k, y = r + DY[d] * k;
        if (x < 0 || x >= w || y < 0 || y >= h || pieces.has(y * w + x)) break;
        room.push(y * w + x);
      }
      if (!room.length) return false;
      let far = int(1, room.length);
      const stretch = room.slice(0, far);
      const last = stretch.at(-1);
      if (path.has(last)) return false;
      // Somewhere on this stretch: the glass, and (hot) the prism at its end.
      if (!hot && stretch.length > 1 && (rand() < 0.5 || turned >= left)) {
        const at = pick(stretch.slice(0, -1).filter((x) => !path.has(x)));
        if (at === undefined) return false;
        glass = at;
        pieces.set(at, 'glass');
        hot = true;
      }
      for (const x of stretch.slice(0, -1)) if (!pieces.has(x)) path.add(x);
      c = last % w;
      r = Math.floor(last / w);
      if (split && hot && turned >= split) {
        prism = last;
        pieces.set(last, 'prism');
        const a = int(0, left - turned);
        return (
          run(c, r, (d + 1) % 4, true, a, 0) && run(c, r, (d + 3) % 4, true, left - turned - a, 0)
        );
      }
      if (turned >= left) {
        if (!hot) return false;
        fires.push(last);
        pieces.set(last, 'fire');
        return true;
      }
      const back = rand() < 0.5;
      pieces.set(last, back ? 'back' : 'slash');
      mirrors--;
      turned++;
      d = turn(d, back);
    }
  };
  const start = sun.side === 'left' ? [-1, 1] : [w, 3];
  if (!run(start[0], sun.at, start[1], false, T.mirrors, T.prism ? int(1, 2) : 0)) return null;
  if (mirrors !== 0 || glass === null || fires.length !== T.fires) return null;
  return { sun, path, pieces, glass, prism, fires };
}

function make(tier) {
  const T = SS.tiers[tier];
  const [w, h] = T.board;
  const drawn = draw(tier, w, h);
  if (!drawn) return null;
  const { sun, path, pieces, glass, prism, fires } = drawn;
  const n = w * h;
  const all = Array.from({ length: n }, (_, x) => x);
  const mirrorsAt = shuffle([...pieces].filter(([, k]) => k === 'back' || k === 'slash'));
  const bolted = mirrorsAt.splice(0, int(...T.bolted)).map(([x]) => ({ x, back: rand() < 0.5 }));
  const wall = new Set([...fires, ...bolted.map((m) => m.x)]);
  if (prism !== null) wall.add(prism);
  if (!T.glassMoves) wall.add(glass);
  const rocks = shuffle(all.filter((x) => !pieces.has(x) && !path.has(x))).slice(0, int(...T.rocks));
  rocks.forEach((x) => wall.add(x));
  const taken = new Set(wall);
  const place = (near) => {
    // Somewhere near where it's needed, not in place already.
    const spots = all.filter((x) => {
      if (taken.has(x)) return false;
      const away = Math.abs((x % w) - (near % w)) + Math.abs(Math.floor(x / w) - Math.floor(near / w));
      return away <= T.away;
    });
    const x = pick(spots);
    if (x !== undefined) taken.add(x);
    return x;
  };
  const mirrors = mirrorsAt.map(([x]) => ({ x: place(x), back: rand() < 0.5 }));
  const g = T.glassMoves ? place(glass) : glass;
  const packs = Array.from({ length: int(...T.packs) }, () => {
    const on = [...path].filter((x) => !taken.has(x));
    const x = rand() < 0.75 && on.length ? pick(on) : pick(all.filter((y) => !taken.has(y)));
    taken.add(x);
    return x;
  });
  if (g === undefined || mirrors.some((m) => m.x === undefined)) return null;
  return { w, h, sun, wall, fires, prism, bolted, glass: g, glassMoves: T.glassMoves, mirrors, packs, rocks };
}

// ── What a board has to have ────────────────────────────────────────────────

/** The squares the beam crosses, to each fire (in order), once a way is set up. */
function lit(b, way) {
  const mirrorAt = new Map([...way.mirrors, ...way.bolted].map((m) => [m.x, m.back]));
  const paths = new Map();
  let prisms = 0;
  const go = (c, r, d, so, depth) => {
    if (depth > 200) return;
    const x = r * b.w + c;
    if (c < 0 || c >= b.w || r < 0 || r >= b.h) return;
    const now = [...so, x];
    if (b.fires.includes(x)) return void paths.set(x, now);
    if (x === b.prism) {
      prisms++;
      for (const k of [(d + 1) % 4, (d + 3) % 4]) go(c + DX[k], r + DY[k], k, now, depth + 1);
      return;
    }
    if (b.rocks.includes(x)) return;
    if (mirrorAt.has(x)) d = turn(d, mirrorAt.get(x));
    go(c + DX[d], r + DY[d], d, now, depth + 1);
  };
  if (b.sun.side === 'left') go(0, b.sun.at, 1, [], 0);
  else go(b.w - 1, b.sun.at, 3, [], 0);
  return { paths: b.fires.map((x) => paths.get(x)), prisms };
}

/** How long from `t0` until every fire has had its sun, with the clouds going by. */
function wait(b, paths, clouds, t0) {
  let worst = 0;
  for (const path of paths) {
    let sun = 0, t = t0;
    for (; sun < SS.catchSec; t += 0.05) {
      const under = clouds.some(([c, r]) => path.includes(r * b.w + (Math.round(c + t / SS.cloudSec) % b.w)));
      sun = under ? 0 : sun + 0.05;
      if (t - t0 > 60) return 999;
    }
    worst = Math.max(worst, t - t0);
  }
  return worst;
}

function clouded(b, paths, moves) {
  for (let t = 0; t < 40; t++) {
    const rows = shuffle(Array.from({ length: b.h }, (_, r) => r)).slice(0, SS.tiers[5].clouds);
    const clouds = rows.map((r) => [int(0, b.w - 1), r]);
    // Every cloud goes over the beam somewhere, and never keeps the sun off for long.
    if (!rows.every((r) => paths.some((p) => p.some((x) => Math.floor(x / b.w) === r)))) continue;
    let worst = 0;
    for (let t0 = 0; t0 < b.w * SS.cloudSec; t0 += 0.25) worst = Math.max(worst, wait(b, paths, clouds, t0));
    if (worst > SS.cloudWaitSec) continue;
    // At the bot's speed it's done in good time.
    if (moves * SS.botSec + wait(b, paths, clouds, moves * SS.botSec) > SS.tiers[5].sec * 0.6) continue;
    return clouds;
  }
  return null;
}

/** Nothing's lit, and no beam is already on the tinder, before the first move. */
function startsDark(b) {
  const at = { mirrors: b.mirrors, bolted: b.bolted };
  const blocked = { ...b, rocks: [...b.rocks, ...b.packs] };
  return lit(blocked, at).paths.every((p) => !p);
}

const uses = (path, what) => path.some(([p]) => p.startsWith(what));

function good(tier, b, answer) {
  const T = SS.tiers[tier];
  if (!startsDark(b)) return false;
  const { paths, prisms } = lit(b, answer.way);
  if (paths.some((p) => !p)) return false;
  // Every mirror's needed, and most of them take a move.
  if (answer.way.mirrors.length + answer.way.bolted.length < T.mirrors) return false;
  if (new Set(answer.path.map(([p]) => p)).size < Math.min(3, 1 + tier)) return false;
  if (tier === 2 && !uses(answer.path, 'p')) return false;
  if (T.prism && !prisms) return false;
  if (T.glassMoves && !uses(answer.path, 'g')) return false;
  if (T.clouds) {
    b.clouds = clouded(b, paths, answer.moves);
    if (!b.clouds) return false;
  }
  return true;
}

// ── Writing it out ──────────────────────────────────────────────────────────

/** The board as rows, and its answer by where each piece comes in them (rocks and tinder left out). */
function render(b, answer) {
  const rows = Array.from({ length: b.h }, () => Array(b.w).fill('.'));
  const put = (x, ch) => (rows[Math.floor(x / b.w)][x % b.w] = ch);
  const names = new Map();
  b.rocks.forEach((x) => put(x, '#'));
  b.fires.forEach((x) => put(x, '*'));
  if (b.prism !== null) (put(b.prism, '^'), names.set(b.prism, 'prism'));
  b.mirrors.forEach((m, i) => (put(m.x, m.back ? '\\' : '/'), names.set(m.x, `m${i}`)));
  b.bolted.forEach((m, i) => (put(m.x, m.back ? ']' : '['), names.set(m.x, `b${i}`)));
  put(b.glass, b.glassMoves ? 'O' : 'o');
  names.set(b.glass, 'g');
  b.packs.forEach((x, i) => (put(x, i % 2 ? 'L' : 'P'), names.set(x, `p${i}`)));
  const order = [...names].sort(([p], [q]) => p - q).map(([, name]) => name);
  return {
    rows: rows.map((r) => r.join('')),
    sun: [b.sun.side, b.sun.at],
    ...(b.clouds ? { clouds: b.clouds } : {}),
    moves: answer.moves,
    answer: answer.path.map(([what, act]) => `${order.indexOf(what)}${act}`).join(' '),
  };
}

const bank = Object.fromEntries(TIERS.map((t) => [t, []]));
const seen = new Set();
for (const tier of TIERS) {
  const [lo, hi] = SS.tiers[tier].moves;
  let tries = 0, solved = 0;
  const began = Date.now();
  while (bank[tier].length < PER && tries < 3e6) {
    tries++;
    const b = make(tier);
    if (!b) continue;
    // A spread over the range: each length twice or so before any a third time.
    const answer = solve(b, lo, hi);
    if (!answer) continue;
    solved++;
    const most = Math.ceil(PER / (hi - lo + 1)) + 1;
    if (bank[tier].filter((x) => x.moves === answer.moves).length >= most) continue;
    if (!good(tier, b, answer)) continue;
    const board = render(b, answer);
    const k = board.rows.join() + board.sun.join();
    if (seen.has(k)) continue;
    seen.add(k);
    bank[tier].push(board);
    process.stderr.write(`${tier}: ${board.moves}\n${board.rows.join('\n')}\n${board.sun} ${board.answer}\n`);
  }
  process.stderr.write(`tier ${tier}: ${bank[tier].length} of ${tries} tried, ${solved} solved, ${Math.round((Date.now() - began) / 1000)} s\n`);
}
for (const t of TIERS) bank[t].sort((p, q) => p.moves - q.moves);

const file = process.argv[2];
if (file)
  writeBank(
    file,
    [
      '/**',
      " * Sun Spark's boards (98-new-games.md, section 2.4), made and solved by",
      ' * tools/sun-spark/gen.mjs. `rows`: `.` an empty square, `#` a rock, `*` tinder,',
      ' * `/` and `\\\\` mirrors, `[` and `]` bolted mirrors lying the same two ways, `o` the',
      ' * magnifying glass (`O` when it moves), `^` the prism, `P` a pack and `L` a log.',
      ' * `sun`: the side it shines in from, and the row. `clouds`: where each starts',
      ' * (column, row). `moves`: the quickest answer, and `answer` is one that quick:',
      ' * which piece (in reading order, without rocks and tinder), then up, right,',
      ' * down, left or flip.',
      ' */',
      'export interface SunPuzzle {',
      '  rows: readonly string[];',
      "  sun: readonly ['left' | 'right', number];",
      '  clouds?: readonly (readonly [number, number])[];',
      '  moves: number;',
      '  answer: string;',
      '}',
    ],
    [['export const PUZZLES: Readonly<Record<1 | 2 | 3 | 4 | 5, readonly SunPuzzle[]>>', bank]],
  );
