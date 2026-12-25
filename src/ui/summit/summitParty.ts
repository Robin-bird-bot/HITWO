/**
 * Summit Reached's helpers (43-phase-12f.md, section 12): the party as the
 * title's sprites, the summit's look by the run's Biome 3, a letter's chip,
 * and a row's numbers counting up.
 *
 * The screen draws a `SummitView` (51-past-hikes-pop-up-shops-and-trail-
 * signs.md, section 1.3): what it shows, built from a hike's state or from
 * its Past Hikes record, so a past hike's end can play again.
 */
import {
  coopColumns,
  hikerColumns,
  type CoopColumn,
  type HikerColumn,
} from '../../engine/coopScore';
import { levelNameOf } from '../../config/difficulty';
import { AREAS } from '../../content/areas';
import { biome } from '../../content/biomes';
import { hikerColor } from '../../content/characters';
import type { BiomeId, GameState } from '../../engine';
import { runBiomes } from '../../engine/run';
import { blackDiamondScore, fullLengthBonus, trailLength } from '../../engine/score';
import type { Family } from '../../engine/types';
import {
  pastHikerOf,
  peakOf,
  summitLookFor,
  type PastBlackDiamond,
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

/** Co-op's two ways to see who added what: BY PLAYER, and BY HIKER when it was kept. */
export interface CoopSides {
  players: CoopColumn[];
  /** None on a Past Hike from before Dec 25: the board then has no switch. */
  hikers?: HikerColumn[];
}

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
  /** The player ended it for its caps (95, section 3): nobody passed out. */
  cashedOut?: true;
  party: PastHiker[];
  /** A Black Diamond hike: its board shows these instead of letters (54, section 7.2). */
  blackDiamond?: BlackDiamondView;
  /** Co-op (72, section 8; 92, section 2): the board's columns beside the party's. */
  coop?: CoopSides;
}

/** Black Diamond's board: the counters, the trail and the pass's best before this hike. */
export interface BlackDiamondView extends PastBlackDiamond {
  /** The hike's biome names, one under each part of the trail line. */
  labels: string[];
}

/**
 * The names under the trail line: each biome's, or on the Nightmare Lands'
 * one long trail its three areas' (56-custom-black-diamond-and-shop.md,
 * section 11.3).
 */
const biomeLabels = (biomes: readonly BiomeId[]): string[] =>
  biomes.length === 1 && biomes[0] === 'nightmareLands'
    ? AREAS.map((a) => a.caps)
    : biomes.map((b) => biome(b).name.toUpperCase());

/**
 * A hike's view, from its state (the day a debug sample's own). A Black
 * Diamond hike's board comes from its Past Hikes record when the pass has it
 * (its BEST and NEW BEST); without one (a sandbox), just its counters.
 */
export function summitViewOf(
  state: GameState,
  day = state.day,
  record?: PastBlackDiamond,
): SummitView {
  const bd =
    state.difficulty === 'blackDiamond'
      ? (record ?? {
          ...blackDiamondScore(state),
          of: trailLength(state),
          ...(state.endless ? { loop: state.endless.loop } : {}),
        })
      : null;
  const columns = coopColumns(state);
  const byHiker = hikerColumns(state);
  return {
    look: summitLookFor(state),
    peak: peakOf(state),
    // A Custom hike says Custom (56, section 8); a daily, Daily (74, section 4.6).
    difficulty: levelNameOf(state),
    ...(fullLengthBonus(state) ? { fullLength: true } : {}),
    day,
    ...(state.cashedOut ? { cashedOut: true as const } : {}),
    party: state.hikers.map((h) => pastHikerOf(h)),
    ...(bd ? { blackDiamond: { ...bd, labels: biomeLabels(runBiomes(state)) } } : {}),
    ...(columns ? { coop: { players: columns, ...(byHiker ? { hikers: byHiker } : {}) } } : {}),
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
    ...(h.cashedOut ? { cashedOut: true as const } : {}),
    party: h.party,
    ...(h.blackDiamond
      ? { blackDiamond: { ...h.blackDiamond, labels: biomeLabels(h.biomes) } }
      : {}),
    ...(h.coop
      ? { coop: { players: h.coop, ...(h.coopHikers ? { hikers: h.coopHikers } : {}) } }
      : {}),
  };
}

/** The screen's title, the line under it and the difficulty (the real screen's and the safe board's). */
export function summitWords(view: SummitView, abandoned: boolean) {
  return {
    title: abandoned ? 'HIKE ABANDONED' : 'SUMMIT REACHED',
    sub: abandoned
      ? `${view.cashedOut ? 'CASHED OUT' : 'NO ONE IS LEFT WHO CAN KEEP HIKING'} · DAY ${view.day}`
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

/** A board row without a letter: Black Diamond's two plain rows. */
export interface PlainRow {
  id: string;
  name: string;
  shown: string;
  letter: null;
  penalty?: never;
}

/**
 * The words where the overall sits on Black Diamond's board: `◆ ON BLACK
 * DIAMOND`, or past the summit `◆ BLACK DIAMOND · ENDLESS · LOOP {n} · {rows}
 * ROWS` (56-game-text.md, "Endless").
 */
export const blackDiamondOn = (bd: Pick<BlackDiamondView, 'loop' | 'climbed'>): string =>
  bd.loop
    ? `◆ BLACK DIAMOND · ENDLESS · LOOP ${bd.loop} · ${bd.climbed} ROWS`
    : '◆ ON BLACK DIAMOND';

/** Black Diamond's two plain rows (54-game-text.md, "Black Diamond's board"). */
export const blackDiamondRows = (bd: BlackDiamondView): PlainRow[] => [
  { id: 'beaten', name: 'Challenges beaten', shown: String(bd.beaten), letter: null },
  { id: 'crafted', name: 'Items crafted', shown: String(bd.crafted), letter: null },
];

/**
 * Black Diamond's stamp: BLACK DIAMOND SUMMIT in gold at the top, else
 * NEW BEST when it beat the pass's best; none otherwise.
 */
export function blackDiamondStamp(
  bd: BlackDiamondView,
  abandoned: boolean,
): { kind: 'summit' | 'best'; text: string } | null {
  if (!abandoned) return { kind: 'summit', text: 'BLACK DIAMOND SUMMIT' };
  return bd.newBest ? { kind: 'best', text: 'NEW BEST' } : null;
}
