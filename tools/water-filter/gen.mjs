// Water Filter's puzzle bank (98-new-games.md, sections 1 and 4.4). Every canteen's
// filled at random and some layers are muddied, then solve.mjs finds the quickest way
// to sort them all, creek water too. A table's kept if that's in the tier's range.
// (Muddy water only counts once it's been through the filter, so every answer with
// muddy layers needs it.) A bank for each number of colors.
//
// Run from the repo root (Node 22.18+ reads balance.ts as it is):
//   node tools/water-filter/gen.mjs src/minigames/waterFilter/puzzles.ts
//   npx prettier --write src/minigames/waterFilter/puzzles.ts
import { BALANCE } from '../../src/config/balance.ts';
import { randomFrom, TIERS, writeBank } from '../bank.mjs';
import { solve } from './solve.mjs';

const WF = BALANCE.minigames.waterFilter;
const PER = BALANCE.minigames.bank.boards;
const { shuffle } = randomFrom(20261229);

function make(T, colors) {
  const all = shuffle(
    Array.from({ length: colors * T.layers }, (_, i) => String.fromCharCode(97 + Math.floor(i / T.layers))),
  );
  for (const i of shuffle(all.map((_, k) => k)).slice(0, T.muddy)) all[i] = all[i].toUpperCase();
  return Array.from({ length: colors }, (_, i) => all.slice(i * T.layers, (i + 1) * T.layers).join(''));
}

const tables = [];
for (const tier of TIERS) {
  const T = WF.tiers[tier];
  const bank = {};
  for (let colors = T.colors; colors <= WF.mostColors; colors++) {
    const [lo, hi] = T.moves.map((m) => m + (colors - T.colors) * T.movesPerColor);
    const most = Math.ceil(PER / (hi - lo + 1)) + 1;
    const seen = new Set();
    const got = [];
    let tries = 0;
    const began = Date.now();
    while (got.length < PER && Date.now() - began < 120000) {
      tries++;
      const cans = make(T, colors);
      if (seen.has(cans.join())) continue;
      seen.add(cans.join());
      // None is done as it starts.
      if (cans.some((c, i) => [...c].every((ch) => ch === String.fromCharCode(97 + i)))) continue;
      const answer = solve(
        [...cans, ...Array(T.spares).fill(''), ...(T.filter ? [''] : [])],
        { colors, layers: T.layers, filter: T.filter, spareHolds: T.spareHolds },
      );
      if (!answer || answer === 'big' || answer.length < lo || answer.length > hi) continue;
      if (got.filter((x) => x.moves === answer.length).length >= most) continue;
      got.push({ cans, moves: answer.length, answer: answer.map((p) => p.join('')).join(' ') });
    }
    got.sort((p, q) => p.moves - q.moves);
    bank[colors] = got;
    process.stderr.write(
      `tier ${tier}, ${colors} colors: ${got.length} of ${tries} tried, ${Math.round((Date.now() - began) / 1000)} s: ${got.map((x) => x.moves)}\n`,
    );
  }
  tables.push([`const TIER_${tier}: Bank`, bank]);
}

const file = process.argv[2];
if (file) {
  writeBank(
    file,
    [
      '/**',
      " * Water Filter's tables (98-new-games.md, section 4.4), made and solved by",
      ' * tools/water-filter/gen.mjs: a bank for each tier and number of colors. `cans`: what',
      " * each color's canteen starts with, from the bottom up. `a` is the first color's",
      " * water, and a capital is a muddy layer. `answer`: the quickest there is, `moves`",
      ' * pours long, each from one canteen to another: the colors in order, then the spares,',
      ' * then the filter.',
      ' */',
      'export interface WaterPuzzle {',
      '  cans: readonly string[];',
      '  moves: number;',
      '  answer: string;',
      '}',
      'type Bank = Readonly<Record<number, readonly WaterPuzzle[]>>;',
    ],
    tables,
  );
  const { appendFileSync } = await import('node:fs');
  appendFileSync(
    file,
    `\nexport const PUZZLES: Readonly<Record<1 | 2 | 3 | 4 | 5, Bank>> = {\n${TIERS.map((t) => `  ${t}: TIER_${t},\n`).join('')}};\n`,
  );
}
