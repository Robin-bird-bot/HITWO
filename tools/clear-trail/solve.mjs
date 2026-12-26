// Clear the Trail's solver (98-new-games.md, sections 1 and 5): the fewest pushes that
// put everything in place, exactly. Best-first search (A*), counting how far each piece
// still has to go. The same pushes as src/minigames/clearTrail/trail.ts.
//
// A trail is its rows: `#` rock, `.` ground, `~` creek, `o` a hole, `*` a boulder, `==` a
// log, `BB` over `BB` the big boulder, `OO` over `OO` its hole, `@` where the hikers start.

const [FREE, ROCK, WATER, HOLE, PIECE, BIGHOLE] = [0, 1, 2, 3, 4, 5];

/** A trail with a wall round it, and what's on it. */
export function read(rows) {
  const W = rows[0].length;
  const w = W + 2;
  const h = rows.length + 2;
  const base = new Uint8Array(w * h).fill(ROCK);
  const t = { w, h, base, boulders: [], logs: [], big: -1, holes: [], bigHole: -1, start: -1, creeks: [] };
  rows.forEach((row, y) => {
    for (let x = 0; x < W; x++) {
      const at = (y + 1) * w + x + 1;
      const ch = row[x];
      base[at] = ch === '#' ? ROCK : ch === '~' ? WATER : ch === 'o' ? HOLE : ch === 'O' ? BIGHOLE : FREE;
      if (ch === '*') t.boulders.push(at);
      else if (ch === 'o') t.holes.push(at);
      else if (ch === '@') t.start = at;
      else if (ch === '=') {
        t.logs.push(at);
        x++;
      } else if (ch === 'B' && t.big < 0) t.big = at;
      else if (ch === 'O' && t.bigHole < 0) t.bigHole = at;
      if (ch === '~' && y === 0 && row[x - 1] !== '~') t.creeks.push(x + 1);
    }
  });
  return t;
}

/** How many pushes a boulder needs from every square to one hole, with nothing else in the way. */
export function pushesTo(t, hole, size) {
  const { w, base } = t;
  const far = new Int16Array(base.length).fill(-1);
  const clear = (x) => base[x] !== undefined && base[x] !== ROCK;
  const cells = (b) => (size === 1 ? [b] : [b, b + 1, b + w, b + w + 1]);
  const queue = [hole];
  far[hole] = 0;
  for (let k = 0; k < queue.length; k++) {
    const q = queue[k];
    for (const d of [-w, 1, w, -1]) {
      const p = q - d;
      if (p < 0 || far[p] >= 0 || !cells(p).every(clear)) continue;
      // (Whoever pushes stands behind it.)
      if (!cells(p - d).every(clear)) continue;
      far[p] = far[q] + 1;
      queue.push(p);
    }
  }
  return far;
}

/** The cheapest way to give each piece a place of its own; -1 if there's none. */
function cheapest(costs, places) {
  const n = costs.length;
  let best = -1;
  const go = (i, used, sum) => {
    if (best >= 0 && sum >= best) return;
    if (i === n) {
      best = sum;
      return;
    }
    for (let j = 0; j < places; j++)
      if (!(used & (1 << j)) && costs[i][j] >= 0) go(i + 1, used | (1 << j), sum + costs[i][j]);
  };
  go(0, 0, 0);
  return best;
}

export function solve(t, exit, { sideways = true, cap = 200000, most = 99 } = {}) {
  const { w, base } = t;
  const N = base.length;
  const dist = t.holes.map((h) => pushesTo(t, h, 1));
  const bigDist = t.big >= 0 ? pushesTo(t, t.bigHole, 2) : null;
  const holeNo = new Map(t.holes.map((h, i) => [h, i]));
  const colOf = (x) => x % w;

  const toGo = (s) => {
    let sum = 0;
    if (s.boulders.length) {
      const left = [];
      for (let j = 0; j < t.holes.length; j++) if (!(s.filled & (1 << j))) left.push(j);
      sum = cheapest(s.boulders.map((b) => left.map((j) => dist[j][b])), left.length);
      if (sum < 0) return -1;
    }
    const creeks = t.creeks.filter((c) => !s.bridges.some((b) => colOf(b) === c));
    if (creeks.length) {
      if (s.logs.length < creeks.length) return -1;
      const k = cheapest(creeks.map((c) => s.logs.map((l) => Math.abs(colOf(l) - c))), s.logs.length);
      if (k < 0) return -1;
      sum += k;
    }
    if (s.big >= 0) {
      const d = bigDist[s.big];
      if (d < 0) return -1;
      sum += d;
    }
    return sum;
  };

  const grid = new Uint8Array(N);
  const seen = new Uint8Array(N);
  const queue = new Int32Array(N);
  /** Lays out a state and floods from its hiker; the lowest square they can reach. */
  const lay = (s) => {
    grid.set(base);
    for (let j = 0; j < t.holes.length; j++) if (s.filled & (1 << j)) grid[t.holes[j]] = FREE;
    for (const b of s.bridges) grid[b] = grid[b + 1] = FREE;
    if (t.big >= 0 && s.big < 0)
      for (const c of [0, 1, w, w + 1]) grid[t.bigHole + c] = FREE;
    for (const b of s.boulders) grid[b] = PIECE;
    for (const l of s.logs) grid[l] = grid[l + 1] = PIECE;
    if (s.big >= 0) for (const c of [0, 1, w, w + 1]) grid[s.big + c] = PIECE;
    seen.fill(0);
    let [a, z, low] = [0, 1, s.at];
    queue[0] = s.at;
    seen[s.at] = 1;
    while (a < z) {
      const q = queue[a++];
      if (q < low) low = q;
      for (const d of [-w, 1, w, -1]) {
        const p = q + d;
        if (!seen[p] && grid[p] === FREE) {
          seen[p] = 1;
          queue[z++] = p;
        }
      }
    }
    return low;
  };
  const keyOf = (s, low) =>
    `${s.boulders.join()}|${s.filled}|${s.logs.join()}|${s.bridges.join()}|${s.big}|${low}`;

  const first = {
    boulders: [...t.boulders].sort((a, b) => a - b),
    filled: 0,
    logs: [...t.logs].sort((a, b) => a - b),
    bridges: [],
    big: t.big,
    at: t.start,
    g: 0,
    from: null,
    by: null,
  };
  const h0 = toGo(first);
  if (h0 < 0 || h0 > most) return null;
  const buckets = [];
  const put = (s, f) => (buckets[f] ??= []).push(s);
  put(first, h0);
  const best = new Map();
  let looked = 0;
  for (let f = h0; f < buckets.length && f <= most; f++) {
    const list = buckets[f];
    if (!list) continue;
    while (list.length) {
      const s = list.pop();
      const low = lay(s);
      const key = keyOf(s, low);
      const was = best.get(key);
      if (was !== undefined && was <= s.g) continue;
      best.set(key, s.g);
      if (++looked > cap) return 'big';
      if (!s.boulders.length && s.big < 0 && s.bridges.length === t.creeks.length && seen[exit - 1]) {
        const out = [];
        for (let x = s; x.by; x = x.from) out.push(x.by);
        return { pushes: out.reverse(), looked };
      }
      const add = (next, by) => {
        const n = { boulders: s.boulders, filled: s.filled, logs: s.logs, bridges: s.bridges, big: s.big, ...next, g: s.g + 1, from: s, by };
        const k = toGo(n);
        if (k >= 0) put(n, n.g + k);
      };
      s.boulders.forEach((b, i) => {
        for (const d of [-w, 1, w, -1]) {
          if (!seen[b - d]) continue;
          const to = b + d;
          const rest = s.boulders.filter((_, k) => k !== i);
          if (grid[to] === FREE)
            add({ boulders: [...rest, to].sort((x, y) => x - y), at: b }, { kind: 'boulder', at: b, d });
          else if (grid[to] === HOLE)
            add({ boulders: rest, filled: s.filled | (1 << holeNo.get(to)), at: b }, { kind: 'boulder', at: b, d });
        }
      });
      s.logs.forEach((l, i) => {
        const rest = s.logs.filter((_, k) => k !== i);
        for (const d of [1, -1]) {
          const [back, to] = d > 0 ? [l - 1, l + 2] : [l + 2, l - 1];
          if (!seen[back] || (grid[to] !== FREE && grid[to] !== WATER)) continue;
          const n = l + d;
          // Both squares over water: it's a bridge.
          const wet = base[n] === WATER && base[n + 1] === WATER && !s.bridges.includes(n);
          const at = d > 0 ? l : l + 1;
          if (wet) add({ logs: rest, bridges: [...s.bridges, n].sort((x, y) => x - y), at }, { kind: 'log', at, d });
          else add({ logs: [...rest, n].sort((x, y) => x - y), at }, { kind: 'log', at, d });
        }
        if (!sideways) return;
        for (const d of [-w, w]) {
          if (grid[l + d] !== FREE || grid[l + 1 + d] !== FREE) continue;
          for (const at of [l, l + 1]) {
            if (!seen[at - d]) continue;
            add({ logs: [...rest, l + d].sort((x, y) => x - y), at }, { kind: 'log', at, d });
            break;
          }
        }
      });
      if (s.big >= 0)
        for (const d of [-w, 1, w, -1]) {
          const b = s.big;
          // The two squares on the side it's pushed from, and the two it goes to.
          const near = d === 1 ? [b, b + w] : d === -1 ? [b + 1, b + w + 1] : d === w ? [b, b + 1] : [b + w, b + w + 1];
          if (!near.every((x) => seen[x - d])) continue;
          const ahead = near.map((x) => grid[x + 2 * d]);
          if (ahead[0] !== ahead[1] || (ahead[0] !== FREE && ahead[0] !== BIGHOLE)) continue;
          add({ big: b + d === t.bigHole ? -1 : b + d, at: near[0] }, { kind: 'big', at: near[0], other: near[1], d });
        }
    }
  }
  return null;
}
