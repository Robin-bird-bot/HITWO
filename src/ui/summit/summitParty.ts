/**
 * Summit Reached's helpers (43-phase-12f.md, section 12): the party as the
 * title's sprites, the summit's look by the run's Biome 3, a letter's chip,
 * and a row's numbers counting up.
 */
import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../../config/difficulty';
import { biome } from '../../content/biomes';
import { hikerColor } from '../../content/characters';
import type { GameState, Hiker } from '../../engine';
import { runBiomes } from '../../engine/run';
import type { PartySprite, SummitLook } from './summitScene';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => u * u * (3 - 2 * u);

/** A dog's (or cat's) coat for the sprite: fur and ears. Claude's call, from their portraits. */
const COATS: Record<string, [string, string]> = {
  finn: ['#2a2a2a', '#111111'],
  ellie: ['#e8e0d0', '#b8a890'],
  cody: ['#c8803a', '#8a5020'],
  pearl: ['#f0e8dc', '#c8b8a0'],
  brutus: ['#d8b88a', '#2a2018'],
  duke: ['#a86a3a', '#6a3a1a'],
  scarlet: ['#d8a85a', '#a87a3a'],
};
const OTHER_COATS: [string, string][] = [
  ['#8a5a2a', '#5a3a1a'],
  ['#2a2a2a', '#111111'],
  ['#d8a85a', '#a87a3a'],
  ['#e8e0d0', '#b8a890'],
  ['#a86a3a', '#6a3a1a'],
];
const coatOf = (h: Hiker): [string, string] =>
  COATS[h.characterId ?? h.id] ??
  OTHER_COATS[[...h.id].reduce((n, c) => n + c.charCodeAt(0), 0) % OTHER_COATS.length]!;

/** A hiker as the title's sprites draw them: people in a jacket of their colour, animals in their coat. */
export function spriteOf(h: Hiker): PartySprite {
  const color = hikerColor(h);
  if (h.family === 'dog' || h.family === 'cat') {
    const [d, e] = coatOf(h);
    return { kind: 'dog', color, colors: { d, e, t: d, n: '#151010' } };
  }
  // A person (a plush stands like one, in their own brown).
  const plush = h.family === 'plush';
  return {
    kind: 'human',
    color,
    colors: {
      h: plush ? '#8a5a2a' : '#3a2a1a',
      s: plush ? '#c89a6a' : '#f1c7a0',
      j: color,
      b: '#7a4a2a',
      k: '#2a1a12',
      p: plush ? '#8a5a2a' : '#3a3a4a',
      o: '#2a1a12',
    },
  };
}

/** The summit's look by the run's Biome 3. */
export function summitLookOf(state: GameState): SummitLook {
  const last = runBiomes(state).at(-1);
  return last === 'lavaLands' ? 'lava' : last === 'glacierFields' ? 'glacier' : 'alpine';
}

/** The screen's title, the line under it and the difficulty (the real screen's and the safe board's). */
export function summitWords(state: GameState, day: number, abandoned: boolean) {
  const lastBiome = runBiomes(state).at(-1);
  const peakName = (lastBiome && biome(lastBiome).summitName) ?? 'THE SUMMIT';
  return {
    title: abandoned ? 'HIKE ABANDONED' : 'SUMMIT REACHED',
    sub: abandoned
      ? `NO ONE IS LEFT WHO CAN KEEP HIKING · DAY ${day}`
      : `${peakName.toUpperCase()} · DAY ${day}`,
    difficulty: DIFFICULTY[state.difficulty ?? DEFAULT_DIFFICULTY].name.toUpperCase(),
  };
}

/** A letter's chip class ('P+' → 'Pp'). */
export const gradeKey = (l: string | null) =>
  l === null ? 'none' : l.replace(/\+/g, 'p').replace('−', 'm');

/** "41/48 ×1.9" as it counts up: every number in it counts from 0. */
export function countUp(shown: string, u: number): string {
  return shown.replace(/\d+(\.\d+)?/g, (m) => {
    const v = parseFloat(m) * smooth(clamp(u, 0, 1));
    return m.includes('.') ? v.toFixed(m.split('.')[1]!.length) : String(Math.round(v));
  });
}
