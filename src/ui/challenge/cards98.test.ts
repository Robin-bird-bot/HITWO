/**
 * The December 26 challenge cards (98-new-games.md, section 10): their games,
 * nodes, From tiers and punishments, with 98-game-text.md's words.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../content/challenges';
import type { ChallengeDef } from '../../engine/challenges/types';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { cardText } from './cardText';

const card = (id: string) => CARDS[id] as ChallengeDef;

function opened(cardId: string, tier = 1): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 8, appetite: 8, morale: 8 });
    hiker(s, id).cameFrom = 'T';
  }
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L', tier } });
}

const ROWS: readonly {
  id: string;
  game: string;
  from: number;
  nodes: ChallengeDef['nodes'];
  text: string;
  failed: string;
  /** What failing costs. Without one, it's resources. */
  stat?: 'energy' | 'appetite';
}[] = [
  {
    id: 'sun-spark',
    game: 'sunSpark',
    from: 1,
    nodes: ['mountain', 'forest'],
    text: 'The matches got wet. Bounce the sun through the magnifying glass to light the fire.',
    failed: 'If the fire isn’t lit: lose 1–2 Energy.',
    stat: 'energy',
  },
  {
    id: 'tumble-box',
    game: 'tumbleBox',
    from: 1,
    nodes: ['wildlife', 'forest'],
    text: 'A ranger’s puzzle box. Tilt it to slide over every acorn and out the hatch.',
    failed: 'If you’re still in the box: lose 1–2 Appetite.',
    stat: 'appetite',
  },
  {
    id: 'water-filter',
    game: 'waterFilter',
    from: 1,
    nodes: ['river'],
    text: 'Everyone’s canteen got mixed up at the creek. Pour until each hiker has their own water back.',
    failed: 'If your canteen isn’t sorted: lose 1–2 Appetite.',
    stat: 'appetite',
  },
  {
    id: 'clear-the-trail',
    game: 'clearTrail',
    from: 1,
    nodes: ['mountain', 'forest'],
    text: 'A rockslide blocked the trail. Push the boulders into the holes and a log across the creek.',
    failed: 'If the trail isn’t clear: lose 1–2 Energy.',
    stat: 'energy',
  },
  {
    id: 'tlc-needed',
    game: 'tlcNeeded',
    from: 2,
    nodes: 'any',
    text: 'The TrailMate broke. Open it up and fix it with the Repair Manual before the battery dies.',
    failed: 'If it isn’t fixed: lose 1–2 random resources.',
  },
];

describe('the December 26 cards', () => {
  it.each(ROWS)('$id: its game, nodes and words, in every biome', (row) => {
    const c = card(row.id);
    expect(c.kind).toBe('challenge');
    expect(c.minigame).toEqual({ game: row.game });
    expect(c.tier).toBe(row.from);
    expect(c.nodes).toEqual(row.nodes);
    expect(c.biomes).toBeUndefined();
    expect(c.description).toBe(row.text);
    expect(cardText(c, c.penaltyText)).toBe(row.failed);
  });

  it.each(ROWS)('$id: whoever fails pays, and whoever passes doesn’t', ({ id, stat }) => {
    const after = run(opened(id), {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash'] },
      spent: [],
    });
    if (!stat) return;
    expect(hiker(after, 'ash').stats[stat]).toBe(8);
    expect(hiker(after, 'birch').stats[stat]).toBeLessThan(8);
  });
});
