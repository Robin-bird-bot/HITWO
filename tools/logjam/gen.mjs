// Logjam's puzzle bank (Node port of gen.py, much faster): random boards, then
// hill-climbing (move, add or remove a log; keep it if still solvable and at least as hard).
import { writeFileSync } from 'node:fs';
const N = 6, EXIT_ROW = 2;
let seed = 20261205;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (n) => Math.floor(rand() * n);

function solve(pieces) {
  const k = pieces.length;
  const fixedH = pieces.map((p) => p.h), fixedL = pieces.map((p) => p.L), line = pieces.map((p) => (p.h ? p.r : p.c));
  const start = pieces.map((p) => (p.h ? p.c : p.r));
  const key = (pos) => pos.join(',');
  const prev = new Map([[key(start), null]]);
  let q = [start];
  while (q.length) {
    const nq = [];
    for (const pos of q) {
      if (pos[0] === N - 2) {
        const moves = [];
        let kk = key(pos);
        while (prev.get(kk)) { const [p0, mv] = prev.get(kk); moves.push(mv); kk = p0; }
        return { n: moves.length, moves: moves.reverse() };
      }
      const g = new Uint8Array(36);
      for (let i = 0; i < k; i++) for (let j = 0; j < fixedL[i]; j++) {
        if (fixedH[i]) g[line[i] * 6 + pos[i] + j] = 1; else g[(pos[i] + j) * 6 + line[i]] = 1;
      }
      for (let i = 0; i < k; i++) for (const d of [-1, 1]) {
        let nx = pos[i];
        for (;;) {
          nx += d;
          const lead = d < 0 ? nx : nx + fixedL[i] - 1;
          if (lead < 0 || lead >= N) break;
          if (fixedH[i] ? g[line[i] * 6 + lead] : g[lead * 6 + line[i]]) break;
          const np = pos.slice(); np[i] = nx;
          const nk = key(np);
          if (!prev.has(nk)) { prev.set(nk, [key(pos), [pieces[i].ch, nx - pos[i]]]); nq.push(np); }
        }
      }
    }
    q = nq;
  }
  return null;
}
const occupied = (ps) => { const s = new Set(); for (const p of ps) for (let j = 0; j < p.L; j++) s.add(p.h ? p.r * 6 + p.c + j : (p.r + j) * 6 + p.c); return s; };
function tryAdd(ps, ch) {
  const occ = occupied(ps);
  for (let t = 0; t < 40; t++) {
    const h = rand() < 0.5, L = rand() < 0.25 ? 3 : 2;
    const r = rr(h ? N : N - L + 1), c = rr(h ? N - L + 1 : N);
    if (h && r === EXIT_ROW) continue;
    let ok = true;
    for (let j = 0; j < L; j++) if (occ.has(h ? r * 6 + c + j : (r + j) * 6 + c)) ok = false;
    if (ok) return [...ps, { ch, h, L, r, c }];
  }
  return null;
}
const relabel = (ps) => ps.map((p, i) => ({ ...p, ch: i === 0 ? 'A' : String.fromCharCode(65 + i) }));
function randomBoard(n) {
  let ps = [{ ch: 'A', h: true, L: 2, r: EXIT_ROW, c: rr(3) }];
  for (let i = 0; i < n; i++) { const nx = tryAdd(ps, String.fromCharCode(66 + i)); if (nx) ps = nx; }
  return ps;
}
function climb(ps, iters) {
  let best = solve(ps);
  if (!best) return [null, null];
  for (let t = 0; t < iters; t++) {
    let cand = ps.slice();
    const op = rand();
    if (op < 0.45 && cand.length > 2) {
      const i = 1 + rr(cand.length - 1);
      const [p] = cand.splice(i, 1);
      const nx = tryAdd(cand, p.ch); if (!nx) continue; cand = nx;
    } else if (op < 0.75 && cand.length < 14) {
      const nx = tryAdd(cand, 'Z'); if (!nx) continue; cand = nx;
    } else if (cand.length > 3) cand.splice(1 + rr(cand.length - 1), 1);
    else continue;
    if (rand() < 0.2) {
      const occ = occupied(cand.slice(1)), nc = rr(4);
      if (!occ.has(EXIT_ROW * 6 + nc) && !occ.has(EXIT_ROW * 6 + nc + 1)) cand[0] = { ...cand[0], c: nc };
    }
    cand = relabel(cand);
    const res = solve(cand);
    if (res && res.n >= best.n) { ps = cand; best = res; }
  }
  return [ps, best];
}
const render = (ps) => { const b = Array(36).fill('o'); for (const p of ps) for (let j = 0; j < p.L; j++) b[p.h ? p.r * 6 + p.c + j : (p.r + j) * 6 + p.c] = p.ch; return b.join(''); };
const RANGES = { 1: [3, 5], 2: [6, 8], 3: [9, 11], 4: [12, 14], 5: [15, 60] };
const PER = 10;
const bank = { 1: [], 2: [], 3: [], 4: [], 5: [] };
const seen = new Set();
let attempts = 0;
while (Object.values(bank).some((v) => v.length < PER) && attempts < 20000) {
  attempts++;
  const want = Object.keys(bank).map(Number).filter((t) => bank[t].length < PER)[0];
  const [ps, best] = climb(randomBoard(5 + rr(5)), want <= 1 ? 0 : want <= 2 ? 60 : want <= 3 ? 200 : 600);
  if (!best) continue;
  for (const [t, [lo, hi]] of Object.entries(RANGES)) {
    if (best.n >= lo && best.n <= hi && bank[t].length < PER) {
      const b = render(ps);
      if (seen.has(b)) break;
      seen.add(b);
      bank[t].push({ b, n: best.n, moves: best.moves });
      process.stderr.write(`${t} ${best.n} ${b}\n`);
      break;
    }
  }
}
const lines = [
  '/**',
  " * Logjam's puzzles (48-hikers-games-and-gallery.md, section 9.9), made by",
  ' * tools/logjam/gen.mjs: 6 x 6 boards, row by row ("o" is open water, "A" the',
  ' * canoe, the other letters logs), with the fewest moves to free the canoe and',
  " * one way to do it (a log's letter and how far it slides).",
  ' */',
  'export interface LogjamPuzzle {',
  '  board: string;',
  '  moves: number;',
  '  solution: readonly (readonly [string, number])[];',
  '}',
  '',
  'export const PUZZLES: Readonly<Record<1 | 2 | 3 | 4 | 5, readonly LogjamPuzzle[]>> = {',
];
for (const t of [1, 2, 3, 4, 5]) {
  lines.push(`  ${t}: [`);
  for (const p of bank[t]) lines.push(`    { board: '${p.b}', moves: ${p.n}, solution: [${p.moves.map(([c, d]) => `['${c}', ${d}]`).join(', ')}] },`);
  lines.push('  ],');
}
lines.push('};');
writeFileSync(process.argv[2], lines.join('\n') + '\n');
process.stderr.write(JSON.stringify(Object.fromEntries(Object.entries(bank).map(([t, v]) => [t, v.length]))) + ' ' + attempts + '\n');
