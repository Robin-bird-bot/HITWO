/**
 * Summit Reached's helpers (43-phase-12f.md, section 12): the party as the
 * title's sprites, the summit's look by the run's Biome 3, a letter's chip,
 * and a row's numbers counting up.
 *
 * The screen draws a `SummitView` (51-past-hikes-pop-up-shops-and-trail-
 * signs.md, section 1.3): what it shows, built from a hike's state or from
 * its Past Hikes record, so a past hike's end can play again.
 */
import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../../config/difficulty';
import { hikerColor } from '../../content/characters';
import type { GameState } from '../../engine';
import { fullLengthBonus } from '../../engine/score';
import type { Family } from '../../engine/types';
import {
  pastHikerOf,
  peakOf,
  summitLookFor,
  type PastHike,
  type PastHiker,
  type SummitLookId,
} from '../../store/pastHikes';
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
/** What a sprite needs of a hiker: a hike's, or one kept in Past Hikes. */
export interface SpriteHiker {
  id: string;
  family: Family;
  color?: string;
  characterId?: string;
}

const coatOf = (h: SpriteHiker): [string, string] =>
  COATS[h.characterId ?? h.id] ??
  OTHER_COATS[[...h.id].reduce((n, c) => n + c.charCodeAt(0), 0) % OTHER_COATS.length]!;

/** A hiker as the title's sprites draw them: people in a jacket of their colour, animals in their coat. */
export function spriteOf(h: SpriteHiker): PartySprite {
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
export const summitLookOf = (state: GameState): SummitLook => summitLookFor(state);

/** What the end screen draws: the summit, the party, and the words over them. */
export interface SummitView {
  look: SummitLookId;
  /** The run's peak ("Mount Jefferson"). */
  peak: string;
  /** The difficulty's name ("Medium"). */
  difficulty: string;
  /** An Easy or Medium hike at full length: "ON MEDIUM · FULL LENGTH" (54, section 3.2). */
  fullLength?: boolean;
  day: number;
  party: PastHiker[];
}

/** A hike's view, from its state (the day a debug sample's own). */
export function summitViewOf(state: GameState, day = state.day): SummitView {
  return {
    look: summitLookFor(state),
    peak: peakOf(state),
    difficulty: DIFFICULTY[state.difficulty ?? DEFAULT_DIFFICULTY].name,
    ...(fullLengthBonus(state) ? { fullLength: true } : {}),
    day,
    party: state.hikers.map(pastHikerOf),
  };
}

/** A past hike's view, from its record: the same scene, party and words. */
export function summitViewOfHike(h: PastHike): SummitView {
  return {
    look: h.look,
    peak: h.peak,
    difficulty: h.difficulty,
    ...(h.fullLength ? { fullLength: true } : {}),
    day: h.day,
    party: h.party,
  };
}

/** The screen's title, the line under it and the difficulty (the real screen's and the safe board's). */
export function summitWords(view: SummitView, abandoned: boolean) {
  return {
    title: abandoned ? 'HIKE ABANDONED' : 'SUMMIT REACHED',
    sub: abandoned
      ? `NO ONE IS LEFT WHO CAN KEEP HIKING · DAY ${view.day}`
      : `${view.peak.toUpperCase()} · DAY ${view.day}`,
    difficulty: `${view.difficulty.toUpperCase()}${view.fullLength ? ' · FULL LENGTH' : ''}`,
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
