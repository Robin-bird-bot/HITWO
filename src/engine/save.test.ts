import { describe, expect, it } from 'vitest';
import { applyAction } from './applyAction';
import { SAVE_VERSION, deserialize, serialize } from './save';
import { CARDS } from '../content/challenges';
import { STARTING_PARTY } from '../content/characters';
import { createGame } from './newGame';
import { END, fixtureGame, fixtureHiker, run, trailGame } from './test/fixtures';
import type { Action, ClassId, GameState } from './types';
import { injuryLimit } from '../config/difficulty';
import { pushEvent } from './log';

const SCRIPT: Action[] = [
  { type: 'moveAll', hikerId: 'ash', toTileId: 'M', bring: ['birch'] },
  { type: 'move', hikerId: 'cedar', toTileId: 'L' },
  END,
  { type: 'move', hikerId: 'cedar', toTileId: 'M' },
  END,
  { type: 'sleep', hikerId: 'ash' },
  END,
];

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe('save and load', () => {
  it('round-trips a game exactly', () => {
    const state = run(fixtureGame({ seed: 77 }), ...SCRIPT);
    const loaded = deserialize(serialize(state));
    expect(loaded).toEqual({ ok: true, state });
  });

  it('stamps every game with the save version', () => {
    expect(fixtureGame().saveVersion).toBe(SAVE_VERSION);
  });

  it('reports a missing save as empty', () => {
    expect(deserialize(null)).toEqual({ ok: false, reason: 'empty' });
    expect(deserialize('')).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuses broken JSON without throwing', () => {
    expect(deserialize('{"saveVersion": 1, "day":')).toEqual({ ok: false, reason: 'corrupt' });
    expect(deserialize('[1, 2, 3]')).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('refuses a save with missing parts', () => {
    const data = JSON.parse(serialize(fixtureGame())) as Record<string, unknown>;
    delete data.hikers;
    expect(deserialize(JSON.stringify(data))).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('refuses a save from a newer version of the game', () => {
    const data = { ...fixtureGame(), saveVersion: SAVE_VERSION + 1 };
    expect(deserialize(JSON.stringify(data))).toEqual({ ok: false, reason: 'tooNew' });
  });

  it('upgrades a version 2 save: no challenges used yet (Phase 5)', () => {
    const v2 = structuredClone(fixtureGame()) as Partial<GameState>;
    delete v2.usedCards;
    const loaded = deserialize(JSON.stringify({ ...v2, saveVersion: 2 }));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
      expect(loaded.state.usedCards).toEqual([]);
      expect(loaded.state.trials).toBeUndefined();
    }
  });

  it('upgrades a version 3 save: run counters start at zero (Nov 6 update)', () => {
    const v3 = structuredClone(fixtureGame()) as Partial<GameState>;
    delete v3.counters;
    const loaded = deserialize(JSON.stringify({ ...v3, saveVersion: 3 }));
    expect(loaded.ok && loaded.state.counters).toEqual({
      passed: {},
      failed: {},
      crafted: {},
      daysSinceSleep: {},
      sheltersPlaced: {},
      minigameFails: 0,
      tierVWins: 0,
    });
  });

  it('upgrades a version 4 save: the Wonder it gets on a tile nobody has reached becomes a quiet tile (Wonders are off)', () => {
    const v4 = structuredClone(fixtureGame());
    v4.section.tiles.L!.visited = true;
    const loaded = deserialize(JSON.stringify({ ...v4, saveVersion: 4 }));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const tiles = Object.values(loaded.state.section.tiles);
    expect(tiles.some((t) => t.wonder)).toBe(false);
    const quiet = tiles.filter((t) => t.quiet);
    expect(quiet).toHaveLength(1);
    expect(['M', 'R']).toContain(quiet[0]!.id);
    // The same save always loads the same.
    const again = deserialize(JSON.stringify({ ...v4, saveVersion: 4 }));
    expect(again.ok && again.state.section).toEqual(loaded.state.section);
  });

  it('upgrades a version 5 save: the old debug weather becomes today’s, with a forecast', () => {
    const v5 = structuredClone(fixtureGame()) as unknown as Record<string, unknown>;
    v5.weather = 'stormy';
    const loaded = deserialize(JSON.stringify({ ...v5, saveVersion: 5 }));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    // Storm is gone (Phase 10.6): a stormy day is Rain.
    expect(loaded.state.weather.today).toBe('rain');
    expect(loaded.state.weather.since).toBe(loaded.state.day);
    expect(loaded.state.weather.ahead.length).toBeGreaterThanOrEqual(3);
    const none = structuredClone(fixtureGame()) as unknown as Record<string, unknown>;
    delete none.weather;
    const clear = deserialize(JSON.stringify({ ...none, saveVersion: 5 }));
    expect(clear.ok && clear.state.weather.today).toBe('clear');
  });

  it('round-trips conditions with their timing', () => {
    const state = fixtureGame();
    const ash = state.hikers[0];
    if (!ash) throw new Error('no hiker');
    ash.conditions = [
      { id: 'frozen', remaining: 1, unit: 'phases', fresh: true },
      {
        id: 'hangry',
        remaining: 2,
        unit: 'days',
        then: { id: 'nauseous', remaining: 1, unit: 'days' },
      },
    ];
    expect(deserialize(serialize(state))).toEqual({ ok: true, state });
  });

  it('refuses an old version with no migration', () => {
    const data = { ...fixtureGame(), saveVersion: 0 };
    expect(deserialize(JSON.stringify(data))).toEqual({ ok: false, reason: 'unsupported' });
  });
});

describe('determinism', () => {
  it('gives an identical game for the same seed and the same actions', () => {
    const a = run(fixtureGame({ seed: 123 }), ...SCRIPT);
    const b = run(fixtureGame({ seed: 123 }), ...SCRIPT);
    expect(serialize(a)).toBe(serialize(b));
  });

  it('carries the RNG state, so different seeds give different games', () => {
    const a = fixtureGame({ seed: 1 });
    const b = fixtureGame({ seed: 2 });
    expect(a.rng).not.toEqual(b.rng);
  });

  it('continues identically after a save and load mid-game', () => {
    const straight = run(fixtureGame({ seed: 9 }), ...SCRIPT);
    const half = run(fixtureGame({ seed: 9 }), ...SCRIPT.slice(0, 3));
    const reloaded = deserialize(serialize(half));
    if (!reloaded.ok) throw new Error('reload failed');
    const resumed = run(reloaded.state, ...SCRIPT.slice(3));
    expect(serialize(resumed)).toBe(serialize(straight));
  });

  it('never changes the state passed in', () => {
    let state: GameState = deepFreeze(fixtureGame());
    for (const action of SCRIPT) {
      const before = serialize(state);
      const next = applyAction(state, action);
      expect(serialize(state)).toBe(before);
      state = deepFreeze(next);
    }
  });
});

describe('the Nov 26 evening challenge reset (save v22 → v23)', () => {
  it('retired cards leave the tiles, and the section gets its pool', () => {
    const game = createGame({
      seed: 4,
      hikers: ['finn', 'mom'].map((id) => fixtureHiker(id)),
      startingResources: false,
    });
    // As a v22 save: no pool, the tiles drawing on landing, one with an old card shown.
    delete game.section.pool;
    for (const t of Object.values(game.section.tiles)) delete t.revealedCard;
    const tile = Object.values(game.section.tiles).find(
      (t) => t.kind === 'normal' && !t.quiet && !t.opportunity,
    )!;
    tile.revealedCard = { cardId: 'withered-forest', tier: 1, scale: 1 };
    const old = { ...JSON.parse(serialize(game)), saveVersion: 22 };
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error(loaded.reason);
    const s = loaded.state;
    expect(s.saveVersion).toBe(SAVE_VERSION);
    expect(s.section.pool?.length).toBeGreaterThan(0);
    const now = s.section.tiles[tile.id]!.revealedCard;
    expect(now?.cardId).not.toBe('withered-forest');
    expect(CARDS[now!.cardId]?.kind).toBe('challenge');
  });
});

describe('Wyatt’s new trees (save v23 → v24)', () => {
  /** A v23 save where Wyatt learned these steps (the log says what each cost). */
  const oldSave = (learned: { id: string; cost: number; start?: true }[], points = 0) => {
    const game = trailGame([['wyatt', 'wyatt-naturalist']]);
    const wyatt = game.hikers.find((h) => h.id === 'wyatt')!;
    // An old save's class ids: Daredevil before it was Challenger.
    wyatt.classes = ['naturalist', 'daredevil', 'smith'] as unknown as ClassId[];
    wyatt.trails = { learned: learned.map((l) => l.id) };
    wyatt.slots = learned.map((l) => ({ type: 'trail', traitId: l.id }));
    game.party = { xp: 0, level: 3, points };
    game.log = learned.map((l, i) => ({
      id: i,
      day: 1,
      phase: 'night' as const,
      kind: 'learned' as const,
      hikerId: 'wyatt',
      stepId: l.id,
      cost: l.cost,
      ...(l.start ? { start: l.start } : {}),
    }));
    const loaded = deserialize(JSON.stringify({ ...JSON.parse(serialize(game)), saveVersion: 23 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    return loaded.state;
  };
  const wyattOf = (s: GameState) => s.hikers.find((h) => h.id === 'wyatt')!;

  it('Smith steps and the old Rule Changer II and III are unlearned, and their points come back', () => {
    const s = oldSave(
      [
        { id: 'wyatt-naturalist-t1', cost: 0, start: true },
        { id: 'wyatt-daredevil-t1', cost: 2 },
        { id: 'wyatt-daredevil-t2', cost: 1 },
        { id: 'wyatt-smith-t1', cost: 2 },
      ],
      1,
    );
    expect(s.saveVersion).toBe(SAVE_VERSION);
    const w = wyattOf(s);
    // v24 took Smith and the old Daredevil II away (3 back); Phase 12c (v29) resets the rest (2 back).
    expect(w.trails?.learned).toEqual(['wyatt-naturalist-t1']);
    expect(w.slots.map((x) => x.traitId)).toEqual(['wyatt-naturalist-t1']);
    // v37 renamed Daredevil to Challenger.
    expect(w.classes).toEqual(['naturalist', 'challenger', 'scout']);
    expect(s.party?.points).toBe(1 + 1 + 2 + 2);
  });

  it('a hiker who started on Smith Path starts on the Scout Trail instead, free', () => {
    const s = oldSave([
      { id: 'wyatt-smith-t1', cost: 0, start: true },
      { id: 'wyatt-smith-t2', cost: 1 },
    ]);
    expect(wyattOf(s).trails?.learned).toEqual(['wyatt-scout-t1']);
    expect(s.party?.points).toBe(1);
  });
});

describe('Phase 12c items (save v27 → v28)', () => {
  /** A v27 save with these items in Ash's bag, placed shelters and an open craft. */
  const oldSave = (): GameState => {
    const game = fixtureGame({ seed: 5 });
    const ash = game.hikers[0]!;
    ash.inventory.bag = [
      { uid: 'p1', itemId: 'forestPack', usesLeft: 1, quality: 4 },
      { uid: 'p2', itemId: 'mountainPack', usesLeft: 1, quality: 2 },
      { uid: 'p3', itemId: 'resourcePack', usesLeft: 1, quality: 3 },
      { uid: 't1', itemId: 'tent', deploymentsLeft: 2 },
      { uid: 'n1', itemId: 'fieldNotebook', durability: 2 },
      { uid: 'w1', itemId: 'wallet' },
    ];
    ash.blueprints = ['forestPack', 'riverPack', 'shovel'];
    game.section.tiles.L!.shelters = [{ uid: 's1', itemId: 'cabin', deploymentsLeft: 3 }];
    game.crafting = {
      hikerId: ash.id,
      type: 'tool',
      options: [
        { itemId: 'riverPack', quality: 3 },
        { itemId: 'shovel', quality: 3 },
      ],
      paid: [],
    };
    const old = { ...JSON.parse(serialize(game)), saveVersion: 27 };
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error(loaded.reason);
    return loaded.state;
  };

  it('never crashes, and reaches this version', () => {
    expect(oldSave().saveVersion).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(28);
  });

  it('the node packs become a Resource Pack of their node; the old one gives every node', () => {
    const bag = oldSave().hikers[0]!.inventory.bag;
    expect(bag.slice(0, 3)).toEqual([
      { uid: 'p1', itemId: 'resourcePack', usesLeft: 1, quality: 4, node: 'forest' },
      { uid: 'p2', itemId: 'resourcePack', usesLeft: 1, quality: 2, node: 'mountain' },
      { uid: 'p3', itemId: 'resourcePack', usesLeft: 1, quality: 3, everyNode: true },
    ]);
  });

  it('shelters and trinkets get Quality 3; trinkets with Mana get their Quality 3 Mana', () => {
    const s = oldSave();
    const bag = s.hikers[0]!.inventory.bag;
    expect(bag.find((i) => i.uid === 't1')).toEqual({
      uid: 't1',
      itemId: 'tent',
      deploymentsLeft: 2,
      quality: 3,
    });
    expect(bag.find((i) => i.uid === 'n1')).toMatchObject({ quality: 3, durability: 4 });
    // A one-use trinket has no Mana.
    expect(bag.find((i) => i.uid === 'w1')).toEqual({ uid: 'w1', itemId: 'wallet', quality: 3 });
    expect(s.section.tiles.L?.shelters?.[0]).toMatchObject({ itemId: 'cabin', quality: 3 });
  });

  it('pack blueprints merge into one; an open deal keeps every card face up', () => {
    const s = oldSave();
    expect(s.hikers[0]!.blueprints).toEqual(['resourcePack', 'shovel']);
    expect(s.crafting?.options.map((o) => o.itemId)).toEqual(['resourcePack', 'shovel']);
    // No flips recorded: every card counts as face up, so one can be kept.
    expect(applyAction(s, { type: 'craftTake', index: 1 }).crafting).toBeUndefined();
  });

  it('a save made now loads unchanged', () => {
    const s = oldSave();
    const again = deserialize(serialize(s));
    expect(again.ok && again.state).toEqual(s);
  });
});

describe('Phase 12d: Biome 2 is the Boreal Forest (save v29 → v30)', () => {
  it('reads the old id as the new one, as a value and as a key, and leaves the RNG alone', () => {
    const game = fixtureGame({ seed: 7 });
    game.section.biome = 'borealForest';
    const text = serialize(game)
      .replaceAll('"borealForest"', '"temperateRainforest"')
      .replace('"saveVersion":' + SAVE_VERSION, '"saveVersion":29');
    const old = JSON.parse(text) as Record<string, unknown>;
    // A record keyed by the biome, as some content tables are.
    old.byBiome = { temperateRainforest: 2, meadow: 1 };
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.section.biome).toBe('borealForest');
    expect(JSON.stringify(loaded.state)).not.toContain('temperateRainforest');
    expect((loaded.state as unknown as Record<string, unknown>).byBiome).toEqual({
      borealForest: 2,
      meadow: 1,
    });
    expect(loaded.state.rng).toEqual(game.rng);
  });

  it('a save made now loads unchanged', () => {
    const game = fixtureGame({ seed: 7 });
    const again = deserialize(serialize(game));
    expect(again.ok && again.state).toEqual(game);
  });
});

describe('Challenger and Academic (save v36 → v37)', () => {
  it('renames Daredevil and gives Hershal’s and Catie’s XP paths the Academic class, keeping learned steps', () => {
    const game = trailGame([
      ['wyatt', 'wyatt-daredevil'],
      ['hershal', 'hershal-support'],
      ['catie', 'catie-entertainer'],
    ]);
    const byId = (s: GameState, id: string) => s.hikers.find((h) => h.id === id)!;
    byId(game, 'wyatt').classes = ['naturalist', 'daredevil', 'scout'] as unknown as ClassId[];
    byId(game, 'hershal').classes = ['watcher', 'support', 'entertainer'] as unknown as ClassId[];
    byId(game, 'catie').classes = ['hardy', 'crafter', 'entertainer'];
    const learned = byId(game, 'hershal').trails?.learned;
    const loaded = deserialize(JSON.stringify({ ...JSON.parse(serialize(game)), saveVersion: 36 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(byId(loaded.state, 'wyatt').classes).toEqual(['naturalist', 'challenger', 'scout']);
    // v38 folded Watcher into Support.
    expect(byId(loaded.state, 'hershal').classes).toEqual(['support', 'academic', 'entertainer']);
    expect(byId(loaded.state, 'catie').classes).toEqual(['hardy', 'crafter', 'academic']);
    expect(byId(loaded.state, 'hershal').trails?.learned).toEqual(learned);
  });
});

describe('Moneymaker, Controller and no Watcher (save v37 → v38)', () => {
  it('gives Mom Controller and Moneymaker', () => {
    const game = trailGame([['mom', 'mom-merchant']]);
    const mom = game.hikers.find((h) => h.id === 'mom')!;
    mom.classes = ['support', 'merchant', 'packer'] as unknown as ClassId[];
    const loaded = deserialize(JSON.stringify({ ...JSON.parse(serialize(game)), saveVersion: 37 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.hikers.find((h) => h.id === 'mom')!.classes).toEqual([
      'controller',
      'moneymaker',
      'packer',
    ]);
  });
});

describe('the Dec 5 card renames (save v38 → v39)', () => {
  it('renames the cards in one pass, wherever a save holds one', () => {
    const game = fixtureGame();
    const tiles = Object.values(game.section.tiles);
    const [a, b] = tiles;
    a!.revealedCard = {
      cardId: 'creepy-ranger-station',
      tier: 2,
      scale: 1,
      alternative: 'abandoned-ranger-station',
    };
    b!.guess = ['beekout', 'citro-tub', 'bee-attack'];
    game.section.pool = ['abandoned-ranger-station', 'creepy-ranger-station', 'beekout'];
    game.section.infoboard = { faceUp: ['citro-tub'], found: [] };
    game.usedCards = ['citro-tub', 'bee-attack'];
    const raw = { ...JSON.parse(serialize(game)), saveVersion: 38 };
    // A minigame's id that happens to match an old card id stays as it is.
    raw.debugNote = { game: 'beekout' };
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    const s = loaded.state;
    expect(s.section.tiles[a!.id]!.revealedCard).toMatchObject({
      cardId: 'abandoned-ranger-station',
      alternative: 'bountiful-ranger-station',
    });
    // Gone Fishin' is called Citro Tub again since Dec 21 (77, section 11).
    expect(s.section.tiles[b!.id]!.guess).toEqual(['honey-beekout', 'citro-tub', 'bee-attack']);
    expect(s.section.pool).toEqual([
      'bountiful-ranger-station',
      'abandoned-ranger-station',
      'honey-beekout',
    ]);
    expect(s.section.infoboard?.faceUp).toEqual(['citro-tub']);
    expect(s.usedCards).toEqual(['citro-tub', 'bee-attack']);
    expect((s as unknown as { debugNote: unknown }).debugNote).toEqual({ game: 'beekout' });
  });

  it('every new id is a real card', () => {
    for (const id of [
      'bountiful-ranger-station',
      'abandoned-ranger-station',
      'citro-tub',
      'honey-beekout',
    ])
      expect(CARDS[id], id).toBeDefined();
  });
});

describe('reward crates replace the old space reward (save v42 → v43)', () => {
  it('logged challenges lose their old reward, and the save reaches this version', () => {
    for (const from of [41, 42]) {
      const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: from };
      raw.log.push({
        id: 999,
        day: 1,
        phase: 'morning',
        kind: 'challenge',
        cardId: 'bee-attack',
        tileId: 'L',
        party: false,
        results: [
          { hikerId: 'ash', passed: true, xp: 2, reward: { kind: 'lucky' } },
          { hikerId: 'birch', passed: false },
        ],
      });
      const loaded = deserialize(JSON.stringify(raw));
      if (!loaded.ok) throw new Error(loaded.reason);
      expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
      const event = loaded.state.log.find((e) => e.kind === 'challenge' && e.tileId === 'L');
      expect(event).toMatchObject({ results: [{ hikerId: 'ash', passed: true, xp: 2 }, {}] });
      expect(event?.kind === 'challenge' && event.results.some((r) => 'reward' in r)).toBe(false);
      expect(loaded.state.crates).toBeUndefined();
    }
  });
});

describe('the Woods Monster (save v46 → v47)', () => {
  /** Ash moves onto L, where the Woods Monster takes Bee Attack!'s place. */
  function metHim(): GameState {
    const s = fixtureGame({ seed: 5, challenges: true });
    s.section.tiles.L!.revealedCard = {
      cardId: 'bee-attack',
      tier: 2,
      scale: 1,
      shownTier: 2,
      hidden: true,
    };
    s.debugMonster = true;
    return run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
  }

  it('round-trips a game with him open, and the day he came', () => {
    const s = metHim();
    expect(s.challenge).toMatchObject({
      cardId: 'woods-monster',
      replaced: { cardId: 'bee-attack', tier: 2 },
    });
    expect(s.woodsMonsterDay).toBe(s.day);
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });

  it('a v46 save loads: its biome (and the next, at a station) hasn’t met him', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(47);
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 46 };
    delete raw.section.monsterMet;
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.section.monsterMet).toBe(false);
    // The next biome's section, waiting at a station.
    const next = JSON.parse(serialize(fixtureGame())).section;
    const atStation = { ...raw, station: { next } };
    const both = deserialize(JSON.stringify(atStation));
    if (!both.ok) throw new Error(both.reason);
    expect(both.state.station?.next?.monsterMet).toBe(false);
  });

  it('a v46 save mid-challenge never crashes, and its biome can still meet him', () => {
    const raw = { ...JSON.parse(serialize(metHim())), saveVersion: 46 };
    delete raw.section.monsterMet;
    delete raw.challenge.replaced;
    delete raw.debugMonster;
    raw.challenge.cardId = 'bee-attack';
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    const done = run(loaded.state, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash'] },
      spent: [],
    });
    expect(done.challenge).toBeUndefined();
    expect(done.section.monsterMet).toBe(false);
  });
});

describe('the food audit (save v47 → v48)', () => {
  it('food keeps its bites; a bitten Meatball Soup remembers its carrier', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(48);
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 47 };
    const ash = raw.hikers.find((h: { id: string }) => h.id === 'ash');
    ash.inventory.bag.push(
      { uid: 'old-soup', itemId: 'meatballSoup', quality: 5, bitesLeft: 1 },
      { uid: 'new-soup', itemId: 'meatballSoup', quality: 3, bitesLeft: 1 },
      { uid: 'old-osf', itemId: 'oldSpaghettiFactory', quality: 5, bitesLeft: 2 },
    );
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    const bag = loaded.state.hikers.find((h) => h.id === 'ash')!.inventory.bag;
    const of = (uid: string) => bag.find((i) => i.uid === uid)!;
    expect(of('old-soup')).toMatchObject({ bitesLeft: 1, eatenBy: ['ash'] });
    expect(of('new-soup').eatenBy).toBeUndefined();
    expect(of('new-soup').bitesLeft).toBe(1);
    expect(of('old-osf').eatenBy).toBeUndefined();
  });
});

describe('the four levels (save v48 → v49)', () => {
  const old = (extra: Record<string, unknown> = {}) => {
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 48, ...extra };
    delete raw.length;
    delete raw.sectionRows;
    delete raw.rules;
    return raw;
  };

  it('an old hike keeps today’s shape: 3 biomes of 5 rows, no storm, Medium’s injury limit', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(49);
    const loaded = deserialize(JSON.stringify(old()));
    if (!loaded.ok) throw new Error(loaded.reason);
    const s = loaded.state;
    expect(s.difficulty).toBeUndefined();
    expect(s.sectionRows).toBe(5);
    expect(s.length).toBe('full');
    expect(s.rules).toEqual({ storm: 'off' });
    expect(injuryLimit(s)).toBe(2);
  });

  it('Nightmare is Black Diamond now', () => {
    const loaded = deserialize(JSON.stringify(old({ difficulty: 'nightmare' })));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.difficulty).toBe('blackDiamond');
    // Its shape is still the one it had, not Black Diamond's.
    expect(loaded.state.sectionRows).toBe(5);
    expect(loaded.state.rules).toEqual({ storm: 'off' });
  });

  it('a new hike’s shape round-trips', () => {
    const s = createGame({ seed: 8, hikers: STARTING_PARTY, difficulty: 'easy', length: 'normal' });
    const loaded = deserialize(serialize(s));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state).toMatchObject({
      difficulty: 'easy',
      length: 'normal',
      sectionRows: 5,
      rules: { storm: 'off' },
    });
    expect(loaded.state.runBiomes).toHaveLength(2);
  });
});

describe('the hike graph (save v51 → v52)', () => {
  it('round-trips a game with its history and running totals', () => {
    const s = run(fixtureGame({ seed: 12 }), ...SCRIPT);
    expect(s.history?.length).toBeGreaterThan(0);
    expect(s.history?.[0]?.hikers.ash?.notes).toEqual(['Moved to a new tile.']);
    s.score!.passedBy = { ash: 2 };
    s.score!.craftedBy = { birch: 1 };
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });

  it('a v51 save loads with no history and empty totals, and keeps playing', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(52);
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 51 };
    delete raw.history;
    delete raw.score.passedBy;
    delete raw.score.craftedBy;
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.history).toEqual([]);
    expect(loaded.state.score).toMatchObject({ passedBy: {}, craftedBy: {} });
    const next = run(loaded.state, END);
    expect(next.history?.map((h) => h.phase)).toEqual(['morning']);
  });

  it('a v51 save without a tally still loads, and the graph starts from there', () => {
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 51 };
    delete raw.history;
    delete raw.score;
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.history).toEqual([]);
    const s = run(loaded.state, END);
    expect(s.history).toHaveLength(1);
    expect(s.history?.[0]?.hikers.ash).toMatchObject({ passed: 0, crafted: 0 });
  });
});

describe('the results table’s totals (save v52 → v53)', () => {
  it('round-trips a game with totals in its tally and snapshots', () => {
    const s = run(fixtureGame({ seed: 12 }), ...SCRIPT);
    expect(s.score?.by.ash?.tiles).toBe(1);
    expect(s.history?.[0]?.hikers.ash?.totals).toMatchObject({ tiles: 1 });
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });

  it('a v52 save counts from its next event, and its old snapshots keep no totals', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(53);
    const played = run(fixtureGame({ seed: 12 }), SCRIPT[0]!, END);
    const raw = { ...JSON.parse(serialize(played)), saveVersion: 52 };
    delete raw.score.by;
    delete raw.score.counted;
    for (const snap of raw.history)
      for (const h of Object.values(snap.hikers)) delete (h as { totals?: unknown }).totals;
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.score).toMatchObject({ by: {}, counted: played.nextEventId });
    expect(loaded.state.history?.[0]?.hikers.ash?.totals).toBeUndefined();
    // The move before the save isn't counted again; the next one is.
    const next = run(loaded.state, { type: 'move', hikerId: 'cedar', toTileId: 'L' }, END);
    expect(next.score?.by.ash).toBeUndefined();
    expect(next.score?.by.cedar?.tiles).toBe(1);
    expect(next.history?.at(-1)?.hikers.cedar?.totals).toMatchObject({ tiles: 1 });
  });
});

describe('Pepper’s and Goldie’s Skill Trails (save v53 → v54)', () => {
  it('round-trips what a step rolled, its pop-up line, and a hiker sitting a challenge out', () => {
    const s = trailGame([
      ['goldie', 'goldie-crafter'],
      ['pepper', 'pepper-trekker'],
    ]);
    const goldie = s.hikers.find((h) => h.id === 'goldie');
    expect(goldie?.trails?.rolled?.['goldie-crafter-t1']).toHaveLength(1);
    expect(s.log.some((e) => e.kind === 'trait' && !!e.popup)).toBe(true);
    const line = 'Pepper is hiding. He sits this one out.';
    s.challenge = {
      cardId: 'flies',
      tileId: 'L',
      tier: 1,
      scale: 1,
      hikerIds: ['goldie'],
      rolls: {},
      sitOut: [{ hikerId: 'pepper', source: 'Hidden', line }],
    } as unknown as GameState['challenge'];
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });

  it('a v53 save loads unchanged, and keeps playing', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(54);
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 53 };
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect({ ...loaded.state, saveVersion: 53 }).toEqual(raw);
    expect(run(loaded.state, END).phase).toBe('afternoon');
  });
});

describe('Mindy’s, Wywee’s and Graduate Mom’s Skill Trails (save v54 → v55)', () => {
  it('round-trips the next station’s market looked at ahead, and a log line’s marks', () => {
    const s = trailGame([
      ['graduateMom', 'graduateMom-moneymaker'],
      ['wywee', 'wywee-trekker'],
    ]);
    s.nextMarket = { section: 0, order: ['wood', 'fish', 'moss'], shown: 1 };
    const trait = { kind: 'trait', hikerId: 'wywee' } as const;
    pushEvent(s, {
      ...trait,
      trait: 'Trooper',
      text: 'the line is normal now.',
      mark: { line: 'T-M' },
    });
    pushEvent(s, {
      ...trait,
      trait: 'Live Laugh Love',
      text: 'Wywee +1 Energy.',
      mark: { heart: true },
    });
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });

  it('a v54 save loads unchanged, and keeps playing', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(55);
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 54 };
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect({ ...loaded.state, saveVersion: 54 }).toEqual(raw);
    expect(run(loaded.state, END).phase).toBe('afternoon');
  });
});

describe('Trail Gauntlet goes (save v55 → v56, 57-minigame-changes.md, section 12)', () => {
  it('a save with it on a tile, open, in the pool and on the Infoboard loads without it', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(56);
    const game = createGame({
      seed: 4,
      hikers: ['finn', 'mom'].map((id) => fixtureHiker(id)),
      startingResources: false,
    });
    const tiles = Object.values(game.section.tiles).filter((t) => t.revealedCard);
    expect(tiles.length).toBeGreaterThan(1);
    const [gone, kept] = [tiles[0]!, tiles[1]!];
    const keptCard = structuredClone(kept.revealedCard);
    const raw = JSON.parse(serialize(game));
    // As a v55 save from before it went.
    raw.saveVersion = 55;
    raw.section.tiles[gone.id].revealedCard = { cardId: 'trail-gauntlet', tier: 3, scale: 1 };
    raw.section.tiles[gone.id].guess = ['trail-gauntlet', 'corral', 'logjam'];
    raw.section.tiles[gone.id].scan = { has: true, kind: 'challenge', tier: 3, nose: true };
    raw.section.tiles[kept.id].guess = [kept.revealedCard!.cardId, 'trail-gauntlet', 'corral'];
    raw.section.pool = [...(raw.section.pool ?? []), 'trail-gauntlet'];
    raw.section.infoboard = {
      faceUp: ['trail-gauntlet', ...raw.section.pool.slice(0, 1)],
      found: [],
    };
    raw.lastPool = ['trail-gauntlet', 'corral'];
    raw.challenge = {
      cardId: 'trail-gauntlet',
      tileId: gone.id,
      tier: 3,
      scale: 1,
      hikerIds: ['finn'],
      rolls: {},
    };
    raw.log.push({
      id: 999,
      day: 1,
      phase: 'morning',
      kind: 'challengeChosen',
      cardId: 'trail-gauntlet',
      over: 'corral',
    });
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    const s = loaded.state;
    expect(s.saveVersion).toBe(SAVE_VERSION);
    // The tile draws again on landing; the others keep theirs.
    expect(s.section.tiles[gone.id]!.revealedCard).toBeUndefined();
    expect(s.section.tiles[kept.id]!.revealedCard).toEqual(keptCard);
    // What Binoculars and scouting said of the gone card goes too; a safe mark stays.
    expect(s.section.tiles[gone.id]!.guess).toBeUndefined();
    expect(s.section.tiles[gone.id]!.scan).toEqual({ has: true, nose: true });
    expect(s.section.tiles[kept.id]!.guess).toEqual([keptCard!.cardId, 'corral']);
    expect(s.challenge).toBeUndefined();
    expect(s.section.pool).not.toContain('trail-gauntlet');
    expect(s.section.pool).toEqual(game.section.pool);
    expect(s.section.infoboard?.faceUp).toEqual(game.section.pool?.slice(0, 1));
    expect(s.lastPool).toEqual(['corral']);
    // Words only in the log: its name stays there.
    const { log, ...rest } = s;
    expect(JSON.stringify(rest)).not.toContain('trail-gauntlet');
    expect(log.at(-1)).toMatchObject({ cardId: 'trail-gauntlet' });
    expect(run(s, END).phase).toBe('afternoon');
  });

  it('a v55 save without it loads unchanged, and keeps playing', () => {
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 55 };
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect({ ...loaded.state, saveVersion: 55 }).toEqual(raw);
    expect(run(loaded.state, END).phase).toBe('afternoon');
  });
});

describe('the unlocks’ counts (save v63 → v64, 58-hikers-unlocks-and-crafters.md, section 23)', () => {
  it('round-trips a hike’s minigame failures and Tier V wins', () => {
    const game = fixtureGame();
    game.counters.minigameFails = 3;
    game.counters.tierVWins = 2;
    const loaded = deserialize(serialize(game));
    expect(loaded).toEqual({ ok: true, state: game });
  });

  it('a v63 save counts from here: both start at 0, and it keeps playing', () => {
    const raw = JSON.parse(serialize(fixtureGame())) as Record<string, unknown>;
    const counters = { ...(raw.counters as Record<string, unknown>) };
    delete counters.minigameFails;
    delete counters.tierVWins;
    const loaded = deserialize(JSON.stringify({ ...raw, counters, saveVersion: 63 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.counters.minigameFails).toBe(0);
    expect(loaded.state.counters.tierVWins).toBe(0);
    expect(run(loaded.state, END).phase).toBe('afternoon');
  });

  it('a v63 hike that had already ended gets no counts (its Past Hike won’t count them)', () => {
    const over = fixtureGame();
    for (const h of over.hikers) h.status = 'abandoned';
    const raw = JSON.parse(serialize(over)) as Record<string, unknown>;
    const counters = { ...(raw.counters as Record<string, unknown>) };
    delete counters.minigameFails;
    delete counters.tierVWins;
    const loaded = deserialize(JSON.stringify({ ...raw, counters, saveVersion: 63 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.counters.minigameFails).toBeUndefined();
    expect(loaded.state.counters.tierVWins).toBeUndefined();
  });

  it('a v63 save that somehow has counts keeps them', () => {
    const raw = JSON.parse(serialize(fixtureGame())) as Record<string, unknown>;
    const counters = { ...(raw.counters as Record<string, unknown>), minigameFails: 2 };
    const loaded = deserialize(JSON.stringify({ ...raw, counters, saveVersion: 63 }));
    expect(loaded.ok && loaded.state.counters.minigameFails).toBe(2);
  });
});

describe('84 section 7: the Woods Monster’s days of rest', () => {
  it('round-trips the day he came, and the three gifts on an open card', () => {
    const s = fixtureGame();
    s.woodsMonsterDay = 2;
    s.challenge = {
      cardId: 'woods-monster-gift',
      tileId: 'L',
      hikerIds: ['ash', 'birch'],
      tier: 2,
      scale: 1,
      rolls: { x: {}, y: {}, includes: {}, luck: 0 },
      replaced: { cardId: 'nap-time', tier: 2 },
      gifts: [{ kind: 'heal' }, { kind: 'condition', condition: 'lucky' }, { kind: 'item' }],
    };
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });

  it('a v72 save loads with no rest running, and keeps playing', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(73);
    const raw = JSON.parse(serialize(fixtureGame())) as Record<string, unknown>;
    const section = { ...(raw.section as Record<string, unknown>), monsterMet: true };
    const loaded = deserialize(JSON.stringify({ ...raw, section, saveVersion: 72 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.woodsMonsterDay).toBeUndefined();
    expect(run(loaded.state, END).phase).toBe('afternoon');
  });
});
