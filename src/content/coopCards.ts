/**
 * The co-op games' cards (docs/design/89-co-op-games.md). They're only on pair
 * tiles (section 1), so they're in no list a pool or a pick draws from.
 *
 * One result for everyone in it: every hiker there passes, or none does. Crates,
 * XP and stamps go to each, at the tile's tier, as for any minigame challenge.
 *
 * The spec gives no punishments, so each has one from the short list
 * (24-challenges-reset.md, section 2). TODO(wyatt): pick them after playing.
 */
import type { ChallengeDef, Effect } from '../engine/challenges/types';
import { listed, P } from './cardBuilders';
import { MINIGAME_CHALLENGES } from './minigameChallenges';

/** One co-op game's card: on any tile, from Tier I (the tile gives the tier). */
const coop = (input: {
  name: string;
  game: string;
  penalty: readonly Effect[];
  penaltyText: string;
}): ChallengeDef =>
  listed({
    name: input.name,
    art: false,
    tier: 1,
    nodes: 'any',
    scope: 'each',
    cost: [],
    costText: [],
    penalty: input.penalty,
    penaltyText: [input.penaltyText],
    minigame: { game: input.game },
  });

export const COOP_CARDS: readonly ChallengeDef[] = [
  coop({
    name: 'Sort Resource',
    game: 'sortResource',
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  coop({
    name: 'Build-a-Tent',
    game: 'buildTent',
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  coop({
    name: 'Trail Crew',
    game: 'trailCrew',
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  coop({
    name: 'Supply Line',
    game: 'supplyLine',
    penalty: [P.random],
    penaltyText: 'If failed: lose {x} random resources.',
  }),
  coop({
    name: 'Lost in the Maze',
    game: 'lostMaze',
    penalty: [P.appetite],
    penaltyText: 'If failed: lose {x} Appetite.',
  }),
  coop({
    name: 'Map & Compass',
    game: 'mapCompass',
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  coop({
    name: 'Canoe Carry',
    game: 'canoeCarry',
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  coop({
    name: 'Cover Me!',
    game: 'coverMe',
    penalty: [P.category('food')],
    penaltyText: 'If failed: lose {x} Food.',
  }),
  coop({
    name: 'Shadow Puppets',
    game: 'shadowPuppets',
    penalty: [P.energy],
    penaltyText: 'If failed: lose {x} Energy.',
  }),
  // Bear Breakfast (98-new-games.md, section 7.8): the bears help themselves.
  coop({
    name: 'Bear Breakfast',
    game: 'bearBreakfast',
    penalty: [P.category('food')],
    penaltyText: 'If failed: lose {x} Food.',
  }),
];

/** Games with a card of their own that a pair tile can hold too (98-new-games.md, section 8). */
const PAIRS_TOO: ReadonlySet<string> = new Set(['tlcNeeded']);

/** Every card a pair tile can hold as its co-op game. */
export const PAIR_CARDS: readonly ChallengeDef[] = [
  ...COOP_CARDS,
  ...MINIGAME_CHALLENGES.filter((c) => PAIRS_TOO.has(c.minigame?.game ?? '')),
];
