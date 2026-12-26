// What the puzzle-bank makers share (98-new-games.md, section 1): a seeded
// random number, a shuffle, and writing a bank as TypeScript.
import { writeFileSync } from 'node:fs';

export const TIERS = [1, 2, 3, 4, 5];

/** The same numbers every time, from a seed. */
export function randomFrom(seed) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { rand, int, pick, shuffle };
}

const quote = (s) => `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
/** A value as TypeScript. */
export const ts = (v) =>
  typeof v === 'string'
    ? quote(v)
    : Array.isArray(v)
      ? `[${v.map(ts).join(', ')}]`
      : v && typeof v === 'object'
        ? `{ ${Object.entries(v).map(([k, x]) => `${/^\w+$/.test(k) ? k : quote(k)}: ${ts(x)}`).join(', ')} }`
        : String(v);

/** Writes the bank: the head (its comment and types), then each table. */
export function writeBank(file, head, tables) {
  const lines = [...head];
  for (const [declare, bank] of tables) {
    lines.push('', `${declare} = {`);
    for (const [tier, boards] of Object.entries(bank)) {
      lines.push(`  ${tier}: [`);
      for (const b of boards) lines.push(`    ${ts(b)},`);
      lines.push('  ],');
    }
    lines.push('};');
  }
  writeFileSync(file, `${lines.join('\n')}\n`);
}
