/**
 * The new Black Diamond (56-custom-black-diamond-and-shop.md, Part B; tests
 * in section 27): the Nightmare Lands' one long trail, its areas and fixed
 * tiers, the party's start, the storm and smog, and the save.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { enterTile } from './actions/common';
import { areaLines, biomeStage } from './areas';
import { startNewDay } from './dayLoop';
import { createGame } from './newGame';
import { validateAction } from './applyAction';
import { pickRunBiomes } from './run';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { smogCovered, smogNow, visibleTile } from './smog';
import { adjacentTileIds, tileDistance } from './map';
import { stormMorning, stormRowsADay } from './storm';
import { aboveTier, biomeTier, biomeTierWeights } from './station/stock';
import { pickTier } from './night/nightEvents';
import { seedRng } from './rng';
import { scavengeSetup } from './scavenge/setup';
import { extremeTier } from './challenges/pick';
import { CHALLENGES } from '../content/challenges';
import { tileLabel } from '../content/trails/effects';
import { moveCost } from './costs';
import { queryContext } from './effects';
import { makeItem } from './items/make';
import { gogglesOn } from './items/phoneApps';
import { learnStep } from './trails';
import type { HikerSetup } from './newGame';
import { END, run, trailHiker } from './test/fixtures';
import type { Action, GameState, Tile } from './types';

const S = BALANCE.storm;

const blackDiamond = (seed = 11): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

const onRow = (s: GameState, row: number): Tile =>
  Object.values(s.section.tiles).find((t) => t.row === row && t.kind === 'normal')!;

/** The first hiker walks onto a tile of this row (as a move would enter it). */
const reach = (s: GameState, row: number): void => {
  const tile = onRow(s, row);
  s.hikers[0]!.tileId = tile.id;
  enterTile(s, tile.id);
};

describe('the Nightmare Lands’ trail (56, sections 10 and 11.1)', () => {
  it('a new Black Diamond hike is one section of the Nightmare Lands with 21 middle rows', () => {
    const s = blackDiamond();
    expect(s.runBiomes).toEqual(['nightmareLands']);
    expect(s.section.biome).toBe('nightmareLands');
    expect(s.sectionRows).toBe(21);
    const top = Math.max(...Object.values(s.section.tiles).map((t) => t.row));
    expect(top).toBe(22);
    expect(s.section.tiles[s.section.checkpointId]!.row).toBe(22);
    expect(s.stage).toBe(0);
  });

  it('Random never picks the Nightmare Lands for any level', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        expect(pickRunBiomes(seed, difficulty, 'full')).not.toContain('nightmareLands');
        expect(pickRunBiomes(seed, difficulty, 'normal')).not.toContain('nightmareLands');
      }
    }
  });

  it('the areas’ lines sit at rows 8 and 15', () => {
    expect(areaLines(blackDiamond())).toEqual([
      { row: 8, area: 1 },
      { row: 15, area: 2 },
    ]);
  });
});

describe('the areas (56, sections 11.2, 11.3 and 18.2)', () => {
  it('reaching row 8 sets stage 1, raises section.tier to 2 and logs the banner’s line; row 15 does the same', () => {
    const s = blackDiamond();
    expect(s.section.tier).toBe(1);
    reach(s, 7);
    expect(s.stage).toBe(0);
    reach(s, 8);
    expect(s.stage).toBe(1);
    expect(biomeStage(s)).toBe(1);
    expect(s.section.tier).toBe(2);
    expect(s.log.at(-1)).toMatchObject({ kind: 'areaReached', area: 1, tier: 4 });
    // Going back down doesn't lower it, and coming up again isn't news.
    reach(s, 3);
    reach(s, 9);
    expect(s.stage).toBe(1);
    expect(s.log.filter((e) => e.kind === 'areaReached')).toHaveLength(1);
    reach(s, 15);
    expect(s.stage).toBe(2);
    expect(s.section.tier).toBe(3);
    expect(s.log.at(-1)).toMatchObject({ kind: 'areaReached', area: 2, tier: 5 });
  });

  it('an older three-biome try has no area lines: its biomes are its areas', () => {
    const s = blackDiamond();
    s.runBiomes = ['meadow', 'borealForest', 'alpine'];
    s.sectionRows = 7;
    delete s.stage;
    expect(areaLines(s)).toEqual([]);
    expect(biomeStage({ ...s, sectionIndex: 2 })).toBe(2);
  });
});

describe('the party starts at Level 3 (56, section 12)', () => {
  const finn = (): GameState =>
    createGame({ seed: 5, hikers: [trailHiker('finn')], difficulty: 'blackDiamond' });
  const learn = { type: 'learnStep', hikerId: 'finn', stepId: 'finn-leader-t2' } as const;

  it('Level 3 with 6 points and no rolls owed; the next level at 140 XP', () => {
    const s = blackDiamond();
    expect(s.party).toEqual({
      xp: 90,
      level: 3,
      points: 6,
      rolls: [],
      recap: { xp: 90, level: 3, eventId: 0 },
    });
    expect(BALANCE.xp.levelAt[3]).toBe(140);
    // Other levels start at 0.
    const m = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'medium' });
    expect(m.party).toEqual({ xp: 0, level: 0, points: 0 });
  });

  it('a Tier 2 step can be learned before anyone acts, and not after the first action until night', () => {
    const s = finn();
    expect(validateAction(s, learn)).toBeNull();
    const learned = run(s, learn);
    expect(learned.hikers[0]!.trails?.learned).toContain('finn-leader-t2');
    // After the first action, it waits for the night.
    const acted = finn();
    acted.hikers[0]!.acted = true;
    expect(validateAction(acted, learn)).toBe('Learn at night or at a ranger station.');
    // Medium has no points to spend at the start.
    const m = createGame({ seed: 5, hikers: [trailHiker('finn')], difficulty: 'medium' });
    m.party = { xp: 90, level: 3, points: 6 };
    expect(validateAction(m, learn)).toBe('Learn at night or at a ranger station.');
  });
});

describe('the storm (56, section 13)', () => {
  it('moves 1 row a morning, and 2 once its front reaches row 15', () => {
    const s = blackDiamond();
    expect(stormRowsADay(s)).toBe(S.rowsPerDay);
    s.storm = { row: 14 };
    expect(stormRowsADay(s)).toBe(S.rowsPerDay);
    s.stormNoticed = true;
    stormMorning(s);
    expect(s.storm.row).toBe(15);
    // It sped up: the notice shows again.
    expect(s.stormNoticed).toBeUndefined();
    expect(stormRowsADay(s)).toBe(S.fastRowsPerDay);
    stormMorning(s);
    expect(s.storm.row).toBe(17);
  });

  it('with the first hiker on row 8 and the storm at row 3: row 7 at the next dawn, then it waits a day', () => {
    const s = blackDiamond();
    s.storm = { row: 3 };
    reach(s, 8);
    expect(s.stormCatchUp).toEqual({ row: 7 });
    stormMorning(s);
    expect(s.storm.row).toBe(7);
    expect(s.log.some((e) => e.kind === 'stormCaughtUp' && e.area === 1)).toBe(true);
    stormMorning(s);
    expect(s.storm.row).toBe(7);
    stormMorning(s);
    expect(s.storm.row).toBe(8);
  });

  it('it waits BALANCE’s [1] day after catching up: two, when that says 2', () => {
    const wait = S as { catchUpWaitDays: number };
    const was = wait.catchUpWaitDays;
    wait.catchUpWaitDays = 2;
    try {
      const s = blackDiamond();
      s.storm = { row: 3 };
      reach(s, 8);
      stormMorning(s);
      expect(s.storm.row).toBe(7);
      stormMorning(s);
      stormMorning(s);
      expect(s.storm.row).toBe(7);
      stormMorning(s);
      expect(s.storm.row).toBe(8);
    } finally {
      wait.catchUpWaitDays = was;
    }
  });

  it('with the storm already at row 9, it stays at 9 and still waits a day', () => {
    const s = blackDiamond();
    s.storm = { row: 9 };
    reach(s, 8);
    stormMorning(s);
    expect(s.storm.row).toBe(9);
    stormMorning(s);
    expect(s.storm.row).toBe(9);
    stormMorning(s);
    expect(s.storm.row).toBe(10);
  });

  it('a save from before with stormFastLastBiome loads as stormFastLastThird', () => {
    const s = blackDiamond();
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    old.saveVersion = 55;
    old.rules = { storm: 'everyBiome', stormFastLastBiome: true };
    old.runBiomes = ['meadow', 'borealForest', 'alpine'];
    old.sectionRows = 7;
    delete old.stage;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.rules).toEqual({ storm: 'everyBiome', stormFastLastThird: true });
    // Its Biome 3 is still fast, its first two aren't.
    expect(stormRowsADay({ ...loaded.state, sectionIndex: 2 })).toBe(S.fastRowsPerDay);
    expect(stormRowsADay({ ...loaded.state, sectionIndex: 1 })).toBe(S.rowsPerDay);
  });
});

describe('burned: Abundance (56, section 10.2)', () => {
  it('starts at 20 in the Nightmare Lands and 15 elsewhere', () => {
    expect(blackDiamond().abundance).toBe(20);
    expect(createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'hard' }).abundance).toBe(15);
  });
});

describe('smog (56, section 14)', () => {
  it('in The Blaze: clear in the morning, smog in the afternoon and at night; not before', () => {
    const s = blackDiamond();
    for (const phase of ['morning', 'afternoon', 'night'] as const) {
      expect(smogNow({ ...s, phase })).toBe(false);
    }
    reach(s, 15);
    expect(smogNow({ ...s, phase: 'morning' })).toBe(false);
    expect(smogNow({ ...s, phase: 'afternoon' })).toBe(true);
    expect(smogNow({ ...s, phase: 'night' })).toBe(true);
    // Medium never has it.
    const m = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'medium' });
    expect(smogNow({ ...m, phase: 'night', stage: 2 })).toBe(false);
  });
});

describe('smog covers and forgets (56, sections 14.2 and 14.3)', () => {
  /** Everyone on one row-15 tile (The Blaze), with a tile far from them all. */
  function inTheBlaze() {
    const s = blackDiamond();
    s.noChallenges = true;
    s.noNightEvents = true;
    s.weather.hold = true;
    const here = onRow(s, 15);
    for (const h of s.hikers) {
      h.tileId = here.id;
      h.stats.appetite = 10;
      h.stats.energy = 10;
    }
    enterTile(s, here.id);
    const far = Object.values(s.section.tiles).find(
      (t) => t.row >= 18 && t.kind === 'normal' && t.nodes.length > 0,
    )!;
    return { s, here, far };
  }

  it('in the afternoon a far tile isn’t visible; a hiker’s tile and its neighbors are', () => {
    const { s, here, far } = inTheBlaze();
    expect(visibleTile(s, far)).toBe(true);
    const after = run(s, END);
    expect(after.phase).toBe('afternoon');
    expect(visibleTile(after, after.section.tiles[far.id]!)).toBe(false);
    expect(smogCovered(after).has(far.id)).toBe(true);
    expect(visibleTile(after, after.section.tiles[here.id]!)).toBe(true);
    for (const id of adjacentTileIds(after.section, here.id)) {
      expect(visibleTile(after, after.section.tiles[id]!)).toBe(true);
    }
  });

  it('a tile scouted in the morning is forgotten, and stays forgotten the next morning until revealed again', () => {
    const { s, far } = inTheBlaze();
    for (const n of far.nodes) n.revealed = true;
    let next = run(s, END);
    const lost = next.section.tiles[far.id]!;
    expect(lost.fogged).toBe(true);
    expect(lost.nodes.every((n) => !n.revealed)).toBe(true);
    // The same nodes are there to find again.
    expect(lost.nodes.map((n) => n.type)).toEqual(far.nodes.map((n) => n.type));
    next = run(next, END, END);
    expect(next.phase).toBe('morning');
    expect(smogNow(next)).toBe(false);
    expect(visibleTile(next, next.section.tiles[far.id]!)).toBe(false);
    // A hiker standing on it reveals it again.
    const h = next.hikers[0]!;
    h.tileId = far.id;
    enterTile(next, far.id);
    next = run(next, { type: 'debug', op: { kind: 'revealMap' } });
    expect(next.section.tiles[far.id]!.fogged).toBeUndefined();
    expect(visibleTile(next, next.section.tiles[far.id]!)).toBe(true);
  });

  it('a tile revealed during the smog shows until the phase ends, then it’s forgotten', () => {
    const { s, far } = inTheBlaze();
    let next = run(s, END);
    expect(visibleTile(next, next.section.tiles[far.id]!)).toBe(false);
    next = run(next, { type: 'debug', op: { kind: 'revealMap' } });
    expect(visibleTile(next, next.section.tiles[far.id]!)).toBe(true);
    expect(next.smogSeen).toContainEqual({ tileId: far.id, until: 1 });
    next = run(next, END);
    expect(next.phase).toBe('night');
    expect(visibleTile(next, next.section.tiles[far.id]!)).toBe(false);
    expect(next.section.tiles[far.id]!.fogged).toBe(true);
    expect(next.smogSeen).toBeUndefined();
  });

  it('outside The Blaze every tile follows today’s rules', () => {
    const s = blackDiamond();
    s.noChallenges = true;
    s.weather.hold = true;
    const far = onRow(s, 6);
    for (const n of far.nodes) n.revealed = true;
    const next = run(s, END);
    expect(next.section.tiles[far.id]!.fogged).toBeUndefined();
    expect(next.section.tiles[far.id]!.nodes.every((n) => n.revealed)).toBe(true);
    expect(visibleTile(next, next.section.tiles[far.id]!)).toBe(true);
  });
});

describe('the save (56, section 25)', () => {
  it('a Black Diamond hike in The Embers round-trips, with the storm catching up', () => {
    const s = blackDiamond();
    s.storm = { row: 3 };
    reach(s, 8);
    const loaded = deserialize(serialize(s));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state).toEqual(s);
    expect(loaded.state.stage).toBe(1);
    expect(loaded.state.stormCatchUp).toEqual({ row: 7 });
  });

  it('a day passes on the long trail', () => {
    const s = blackDiamond();
    startNewDay(s);
    expect(s.storm?.row).toBe(0);
  });
});

describe('fixes after review: what rises with the area (56, sections 11.2 and 18.2)', () => {
  const T = BALANCE.station.tierWeights;
  /** How often tonight's event is Tier 3, over many seeded picks. */
  const tier3Share = (s: GameState): number => {
    const at = { ...s, rng: seedRng(7) };
    let n = 0;
    for (let i = 0; i < 600; i++) if (pickTier(at) === 3) n++;
    return n / 600;
  };

  it('finds, shop stock and night events: The Ashes as Biome 1, The Embers as 2, The Blaze as 3', () => {
    const s = blackDiamond();
    expect(biomeTierWeights(s)).toEqual(T[0]);
    expect(biomeTier(s)).toBe(1);
    const ashes = tier3Share(s);
    reach(s, 8);
    expect(biomeTierWeights(s)).toEqual(T[1]);
    expect(biomeTier(s)).toBe(2);
    reach(s, 15);
    expect(biomeTierWeights(s)).toEqual(T[2]);
    expect(biomeTier(s)).toBe(3);
    expect(aboveTier(s)).toBe(4);
    // A scavenge in The Blaze rolls a third biome's item tiers.
    const h = s.hikers.find((x) => !x.trails?.learned.length)!;
    expect(scavengeSetup(s, h).itemTier).toEqual(T[2]);
    // Its nights: a third biome's odds (Tier 3 [30%], against [5%] in Biome 1).
    const N = BALANCE.nightEvents.tierOdds;
    expect(ashes).toBeLessThan(N[0]![2] + 0.05);
    expect(tier3Share(s)).toBeGreaterThan(N[2]![2] - 0.07);
  });

  it('every other hike reads its section, whatever the stage says', () => {
    const m = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'medium' });
    for (const sectionIndex of [0, 1]) {
      const at = { ...m, sectionIndex, stage: 2 as const };
      expect(biomeTierWeights(at)).toEqual(T[sectionIndex]);
    }
    const N = BALANCE.nightEvents.tierOdds;
    expect(tier3Share({ ...m, stage: 2 })).toBeLessThan(N[0]![2] + 0.05);
    // An older three-biome Black Diamond try reads its biome too.
    const old = blackDiamond();
    old.runBiomes = ['meadow', 'borealForest', 'alpine'];
    old.sectionRows = 7;
    old.stage = 0;
    expect(biomeTierWeights({ ...old, sectionIndex: 2 })).toEqual(T[2]);
  });
});

describe('fixes after review: extreme spaces on the long trail (56, sections 11 and 27)', () => {
  it('none in The Ashes; The Embers and The Blaze have them, at Tiers IV and V', () => {
    let later = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const s = blackDiamond(seed);
      for (const t of Object.values(s.section.tiles)) {
        if (t.special !== 'extreme') continue;
        expect(t.row).toBeGreaterThan(7);
        expect(extremeTier(s, t).tier).toBe(t.row <= 14 ? 4 : 5);
        later++;
      }
    }
    expect(later).toBeGreaterThan(0);
  });

  it('other levels still keep them out of the whole first biome', () => {
    for (let seed = 1; seed <= 24; seed++) {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        const s = createGame({ seed, hikers: STARTING_PARTY, difficulty });
        expect(Object.values(s.section.tiles).some((t) => t.special === 'extreme')).toBe(false);
      }
    }
  });
});

describe('fixes after review: smog (56, sections 14.3 and 14.4)', () => {
  /** A Black Diamond hike already in The Blaze, its hikers on one row-15 tile, in the morning. */
  function blaze(...hikers: HikerSetup[]) {
    const s = createGame({
      seed: 11,
      hikers: hikers.length ? hikers : STARTING_PARTY,
      difficulty: 'blackDiamond',
    });
    s.noNightEvents = true;
    s.weather.hold = true;
    s.stage = 2;
    s.section.tier = 3;
    const here = onRow(s, 15);
    here.visited = true;
    for (const h of s.hikers) {
      h.tileId = here.id;
      h.stats.appetite = 10;
      h.stats.energy = 10;
    }
    return { s, here };
  }
  /** A plain tile this many lines from `from`, nobody's been to. */
  const linesAway = (s: GameState, from: string, n: number): Tile =>
    Object.values(s.section.tiles).find(
      (t) =>
        t.kind === 'normal' &&
        !t.visited &&
        t.special === null &&
        !t.feature &&
        tileDistance(s.section, from, t.id) === n,
    )!;
  const minigame = CHALLENGES.find((c) => !!c.minigame && c.nodes === 'any' && c.tier === 1)!;

  it('a covered tile Game Sight reveals as the afternoon starts shows until the phase ends', () => {
    const { s, here } = blaze(trailHiker('wyatt', 'wyatt-scout'));
    const wyatt = s.hikers[0]!;
    learnStep(s, wyatt, 'wyatt-scout-t2');
    wyatt.trails!.levels = { 'wyatt-scout-t1': 4 };
    const far = linesAway(s, here.id, 2);
    far.revealedCard = { cardId: minigame.id, tier: 1, scale: 1, hidden: true };
    const after = run(s, END);
    expect(after.phase).toBe('afternoon');
    expect(smogNow(after)).toBe(true);
    const tile = after.section.tiles[far.id]!;
    expect(tile.revealedCard?.hidden).toBeUndefined();
    expect(after.smogSeen ?? []).toContainEqual({ tileId: far.id, until: 1 });
    expect(visibleTile(after, tile)).toBe(true);
    expect(smogCovered(after).has(far.id)).toBe(false);
  });

  it('a Nose for Trouble mark the smog forgets is hidden but still makes the move cheaper', () => {
    const { s, here } = blaze(trailHiker('duke', 'duke-scout'));
    const duke = s.hikers[0]!;
    learnStep(s, duke, 'duke-scout-t3');
    const far = linesAway(s, here.id, 2);
    far.quiet = true;
    far.scan = { has: false, nose: true };
    const after = run(s, END);
    const lost = after.section.tiles[far.id]!;
    expect(lost.fogged).toBe(true);
    // The map shows nothing scouted there…
    expect(lost.scan).toBeUndefined();
    // …but stepping onto it still costs Duke less.
    const next = adjacentTileIds(after.section, far.id).find(
      (id) => after.section.tiles[id]!.row < far.row,
    )!;
    after.hikers[0]!.tileId = next;
    const marked = moveCost(after, 'duke', far.id)!.appetite;
    const plain = structuredClone(after);
    delete plain.section.tiles[far.id]!.noseSafe;
    expect(marked).toBe(
      Math.max(
        0,
        moveCost(plain, 'duke', far.id)!.appetite - BALANCE.trails.noseForTroubleIII.discount,
      ),
    );
    expect(marked).toBeLessThan(moveCost(plain, 'duke', far.id)!.appetite);
  });

  it('ability lists don’t name the card on a covered tile', () => {
    const { s, here } = blaze();
    const after = run(s, END);
    const far = linesAway(after, here.id, 3);
    // An opportunity left face up on a tile someone visited isn't forgotten, but it's covered.
    far.visited = true;
    far.revealedCard = { cardId: minigame.id, tier: 1, scale: 1 };
    const ctx = queryContext(after, after.hikers[0]!);
    expect(smogCovered(after).has(far.id)).toBe(true);
    expect(tileLabel(ctx, far)).not.toContain(minigame.name);
    expect(tileLabel(ctx, far)).toMatch(new RegExp(`^Row ${far.row + 1}`));
    // A clear tile's shown card is still named.
    const near = linesAway(after, here.id, 1);
    near.revealedCard = { cardId: minigame.id, tier: 1, scale: 1 };
    expect(tileLabel(ctx, near)).toBe(`Row ${near.row + 1}: ${minigame.name}`);
  });

  /** Goggle Maps in the first hiker's bag. */
  const goggles = (s: GameState): Action => {
    const h = s.hikers[0]!;
    const item = makeItem(s, 'goggleMaps', { quality: 3 });
    h.inventory.bag.push(item);
    return { type: 'useItem', hikerId: h.id, itemUid: item.uid, targetId: h.id };
  };

  it('Goggle Maps stops showing the cards when the smog rolls in', () => {
    const s = blackDiamond();
    s.noNightEvents = true;
    s.weather.hold = true;
    s.phase = 'afternoon';
    s.stage = 1;
    s.section.tier = 2;
    const here = onRow(s, 14);
    here.visited = true;
    for (const h of s.hikers) h.tileId = here.id;
    let after = run(s, goggles(s));
    expect(gogglesOn(after)).toBe(true);
    // The first hiker into The Blaze, the same afternoon.
    after = run(after, { type: 'debug', op: { kind: 'gatherAt', tileId: onRow(after, 15).id } });
    expect(smogNow(after)).toBe(true);
    expect(gogglesOn(after)).toBe(false);
  });

  it('Goggle Maps under the smog shows the covered cards until the phase ends', () => {
    const { s, here } = blaze();
    let after = run(s, END);
    after = run(after, goggles(after));
    expect(gogglesOn(after)).toBe(true);
    const far = Object.values(after.section.tiles).find(
      (t) => t.revealedCard && !t.visited && tileDistance(after.section, here.id, t.id) >= 2,
    )!;
    expect(visibleTile(after, far)).toBe(true);
    expect(smogCovered(after).has(far.id)).toBe(false);
    after = run(after, END);
    expect(visibleTile(after, after.section.tiles[far.id]!)).toBe(false);
  });
});
