/**
 * The games a pass has met (48-hikers-games-and-gallery.md, section 10.2):
 * `record.metGames`, added to through the pass store's game-store hooks when
 * a minigame is played on a hike, a challenge or an opportunity.
 */
import { describe, expect, it } from 'vitest';
import type { BiomeId, GameState } from '../engine';
import { fixtureGame, hiker, place, run } from '../engine/test/fixtures';
import { createGameStore } from './gameStore';
import { openSeen, playedGame, revealedKeys } from './metGames';
import { emptyPassList, makePass, meetGame, normalizePass, PASSES_KEY, seeCards } from './passes';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-05T15:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

/** Ash and Birch on L. */
function onL(biome: BiomeId = 'meadow'): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  s.section.biome = biome;
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 8, appetite: 8, morale: 8 });
    hiker(s, id).cameFrom = 'T';
  }
  return s;
}

/** Ash and Birch on L, with a card open there. */
function opened(cardId: string, tier = 1, biome: BiomeId = 'meadow'): GameState {
  return run(onL(biome), {
    type: 'debug',
    op: { kind: 'openChallenge', cardId, tileId: 'L', tier },
  });
}

/** A pass, and a hike in its Slot 1 with `state`. */
function hikeWith(state: GameState) {
  const storage = memoryStorage();
  const passes = createPassStore({ storage, now: () => NOW, rand });
  const game = createGameStore({ storage, hooks: passes.gameHooks });
  const made = passes.make({ name: 'Wyatt', color: 'blue', favorite: 'finn' });
  if (!made.ok) throw new Error(made.error);
  game.open(made.pass.id, 0);
  game.newGame(state);
  const met = () => passes.getSnapshot().active!.record.metGames;
  const seen = () => passes.getSnapshot().active!.record.seenCards;
  return { storage, passes, game, met, seen };
}

describe('metGames: a played minigame is met', () => {
  it('a minigame challenge, played to its end, adds its game', () => {
    const { game, met } = hikeWith(opened('bee-attack'));
    expect(met()).toEqual([]);
    const done = game.dispatch({
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash', 'birch'] },
      spent: [],
    });
    expect(done.ok).toBe(true);
    expect(game.getState()!.challenge).toBeUndefined();
    expect(met()).toEqual(['dodge']);
  });

  it('a minigame opportunity, played, adds its game', () => {
    const { game, met } = hikeWith(opened('snake-slots'));
    const done = game.dispatch({ type: 'resolveMinigameOpportunity', wins: {} });
    expect(done.ok).toBe(true);
    expect(met()).toEqual(['snakeSlots']);
  });

  it('a game met twice is listed once, and the record is saved', () => {
    const { storage, game, met } = hikeWith(opened('bee-attack'));
    game.dispatch({ type: 'resolveMinigameChallenge', outcome: { passed: [] }, spent: [] });
    game.newGame(opened('squirrel-attack'));
    game.dispatch({ type: 'resolveMinigameChallenge', outcome: { passed: [] }, spent: [] });
    expect(met()).toEqual(['dodge']);
    const stored = JSON.parse(storage.data.get(PASSES_KEY)!) as {
      passes: { record: { metGames: string[] } }[];
    };
    expect(stored.passes[0]!.record.metGames).toEqual(['dodge']);
  });

  it('a card still open, a card that isn’t a minigame, and reopening a slot add nothing', () => {
    const { game, met } = hikeWith(opened('heavy-pack'));
    expect(game.getState()!.challenge?.cardId).toBe('heavy-pack');
    expect(met()).toEqual([]);
    // An action that leaves the minigame open (a debug op): nothing yet.
    const open = hikeWith(opened('bee-attack'));
    open.game.dispatch({ type: 'debug', op: { kind: 'setAbundance', abundance: 3 } });
    expect(open.game.getState()!.challenge?.cardId).toBe('bee-attack');
    expect(open.met()).toEqual([]);
  });
});

describe('playedGame: which open card closed', () => {
  const bees = { cardId: 'bee-attack', tileId: 'L' };
  it('a closed minigame card was played; one still open wasn’t', () => {
    expect(playedGame(bees, null)).toBe('dodge');
    expect(playedGame(bees, bees)).toBeNull();
    expect(playedGame(null, bees)).toBeNull();
    // The next tile's card opened right after: the first was played.
    expect(playedGame(bees, { cardId: 'bee-attack', tileId: 'M' })).toBe('dodge');
    expect(playedGame({ cardId: 'snake-slots', tileId: 'L' }, null)).toBe('snakeSlots');
  });

  it('a Choice space picking its other card plays nothing', () => {
    const choice = { cardId: 'bee-attack', tileId: 'L', alternative: 'snake-slots' };
    expect(playedGame(choice, { cardId: 'snake-slots', tileId: 'L' })).toBeNull();
    expect(playedGame(choice, { cardId: 'bee-attack', tileId: 'L' })).toBeNull();
  });

  it('a card that isn’t a minigame is never met', () => {
    expect(playedGame({ cardId: 'heavy-pack', tileId: 'L' }, null)).toBeNull();
    expect(playedGame({ cardId: 'no-such-card', tileId: 'L' }, null)).toBeNull();
  });

  it('reads a game’s open card', () => {
    expect(openSeen(null)).toBeNull();
    expect(openSeen(opened('bee-attack'))).toEqual({ cardId: 'bee-attack', tileId: 'L' });
  });
});

describe('metGames on the pass', () => {
  it('a new pass has met nothing; meetGame adds a game once', () => {
    const made = makePass(
      emptyPassList(),
      { name: 'Mom', color: 'gold', favorite: 'mom' },
      { now: NOW, rand },
    );
    if (!made.ok) throw new Error(made.error);
    expect(made.pass.record.metGames).toEqual([]);
    const once = meetGame(made.pass, 'traildle');
    expect(once.record.metGames).toEqual(['traildle']);
    expect(meetGame(once, 'traildle')).toBe(once);
  });

  it('a pass from before the Gallery loads with none; bad entries are dropped', () => {
    const old = {
      id: 'p_abcdefghij',
      name: 'Old',
      record: { hikes: 2, finished: 1, summits: 0, biomes: ['meadow'] },
    };
    expect(normalizePass(old)?.record.metGames).toEqual([]);
    const messy = { ...old, record: { ...old.record, metGames: ['dodge', 7, 'dodge', 'memory'] } };
    expect(normalizePass(messy)?.record.metGames).toEqual(['dodge', 'memory']);
  });
});

describe('seenCards: the Art wall’s posters (49-tutorial-gallery-and-rewards.md, section 1.2)', () => {
  it('a card revealed on a hike is seen, with its version’s key', () => {
    const { storage, game, seen } = hikeWith(onL());
    expect(seen()).toEqual([]);
    game.dispatch({
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'crossing', tileId: 'L', tier: 1, version: 1 },
    });
    expect(seen()).toEqual(['crossing', 'crossing--river']);
    // Saved with the pass.
    const stored = JSON.parse(storage.data.get(PASSES_KEY)!) as {
      passes: { record: { seenCards: string[] } }[];
    };
    expect(stored.passes[0]!.record.seenCards).toEqual(['crossing', 'crossing--river']);
  });

  it('a card without versions is seen by its id; seen twice, listed once', () => {
    const { game, seen } = hikeWith(onL());
    game.dispatch({
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'bee-attack', tileId: 'L', tier: 1 },
    });
    game.dispatch({ type: 'resolveMinigameChallenge', outcome: { passed: [] }, spent: [] });
    game.dispatch({
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'bee-attack', tileId: 'L', tier: 1 },
    });
    expect(seen()).toEqual(['bee-attack']);
  });

  it('cards revealed before the slot was opened don’t count (old saves start empty)', () => {
    const { seen } = hikeWith(opened('bee-attack'));
    expect(seen()).toEqual([]);
  });

  it('revealedKeys reads only events from the given id, and skips Trials', () => {
    const s = opened('crossing');
    const from = s.log.at(-1)!.id;
    expect(revealedKeys(s, 0)).toContain('crossing');
    expect(revealedKeys(s, from + 1)).toEqual([]);
  });

  it('seeCards adds each key once; a pass from before loads with none', () => {
    const made = makePass(
      emptyPassList(),
      { name: 'Mom', color: 'gold', favorite: 'mom' },
      { now: NOW, rand },
    );
    if (!made.ok) throw new Error(made.error);
    expect(made.pass.record.seenCards).toEqual([]);
    const once = seeCards(made.pass, ['bee-attack', 'bee-attack']);
    expect(once.record.seenCards).toEqual(['bee-attack']);
    expect(seeCards(once, ['bee-attack'])).toBe(once);
    const old = { id: 'p_abcdefghij', name: 'Old', record: { hikes: 1 } };
    expect(normalizePass(old)?.record.seenCards).toEqual([]);
  });
});
