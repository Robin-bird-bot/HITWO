/**
 * The Storm (54-difficulty-storm-and-food.md, section 6; tests in section 12):
 * which biomes have it, how it moves, Lost, the Merchant and old saves.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import type { DifficultyId } from '../config/difficulty';
import { CONDITIONS } from '../content';
import { STARTING_PARTY } from '../content/characters';
import { startNewDay } from './dayLoop';
import { createGame } from './newGame';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { popupSpots, popupUnderStorm } from './station/popup';
import {
  checkpointRow,
  inStorm,
  STORM_CAUSE,
  startStorm,
  stormCatch,
  stormCovers,
  stormInSection,
  stormRowsADay,
} from './storm';
import { END, fixtureGame, run } from './test/fixtures';
import type { GameEvent, GameState, Hiker, Tile } from './types';

const S = BALANCE.storm;
const hike = (difficulty: DifficultyId, seed = 4): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty });

/**
 * A Black Diamond try from before Dec 8: three biomes of 7 rows, which its
 * save keeps (56-custom-black-diamond-and-shop.md, section 25).
 */
const oldBlackDiamond = (seed = 4): GameState => {
  const s = hike('blackDiamond', seed);
  s.runBiomes = ['meadow', 'borealForest', 'alpine'];
  s.sectionRows = 7;
  delete s.stage;
  return s;
};

const rowTiles = (s: GameState, row: number): Tile[] =>
  Object.values(s.section.tiles).filter((t) => t.row === row && t.kind === 'normal');

/** Everyone up on the row below the checkpoint, rested, out of the storm's way. */
function upTop(s: GameState): GameState {
  const far = rowTiles(s, checkpointRow(s.section) - 1)[0]!.id;
  for (const h of s.hikers) {
    h.tileId = far;
    h.stats.energy = 10;
    h.stats.appetite = 10;
  }
  return s;
}

/** Ends phases until the next morning. */
const toMorning = (s: GameState): GameState => {
  let out = run(upTop(s), END);
  while (out.phase !== 'morning') out = run(upTop(out), END);
  return out;
};

const eventsSince = (s: GameState, id: number): GameEvent[] => s.log.filter((e) => e.id >= id);

/** A Black Diamond hike with the storm on `row` and the first hiker on a covered tile. */
function caught(row = 1) {
  const s = upTop(hike('blackDiamond'));
  s.storm = { row };
  const h = s.hikers[0]!;
  h.tileId = rowTiles(s, 1)[0]!.id;
  h.stats.energy = 10;
  return { s, h };
}

describe('the storm: which biomes (6.1)', () => {
  it('Easy and Medium never; Hard only in Biome 3; Black Diamond in every biome', () => {
    for (const id of ['easy', 'medium'] as const) {
      const s = hike(id);
      expect(s.rules.storm).toBe('off');
      expect(s.storm).toBeUndefined();
      expect([0, 1, 2].some((i) => stormInSection(s, i))).toBe(false);
    }
    const hard = hike('hard');
    expect([0, 1, 2].map((i) => stormInSection(hard, i))).toEqual([false, false, true]);
    expect(hard.storm).toBeUndefined();
    const bd = hike('blackDiamond');
    expect([0, 1, 2].map((i) => stormInSection(bd, i))).toEqual([true, true, true]);
    expect(bd.storm).toEqual({ row: -1 });
  });

  it('a hike made without a level has no storm', () => {
    const s = createGame({ seed: 4, hikers: STARTING_PARTY });
    expect(s.rules.storm).toBe('off');
    expect(s.storm).toBeUndefined();
  });

  it('moves 1 row a morning, and 2 in an older Black Diamond’s Biome 3 only', () => {
    const bd = oldBlackDiamond();
    expect(stormRowsADay(bd)).toBe(S.rowsPerDay);
    expect(stormRowsADay({ ...bd, sectionIndex: 2 })).toBe(S.fastRowsPerDay);
    expect(stormRowsADay({ ...hike('hard'), sectionIndex: 2 })).toBe(S.rowsPerDay);
    expect([S.rowsPerDay, S.fastRowsPerDay]).toEqual([1, 2]);
  });
});

describe('the storm: how it moves (6.2)', () => {
  it('starts behind the trailhead: Day 1 nothing, Day 2 the trailhead’s row, Day 3 row 1', () => {
    let s = hike('blackDiamond');
    // No night event chases a hiker over an area's line, which would make the storm catch up.
    s.noNightEvents = true;
    expect(Object.values(s.section.tiles).some((t) => stormCovers(s, t))).toBe(false);
    const from = s.nextEventId;
    s = toMorning(s);
    expect(s.day).toBe(2);
    expect(s.storm?.row).toBe(0);
    expect(eventsSince(s, from)).toContainEqual(
      expect.objectContaining({ kind: 'stormMoved', rows: 1, row: 0 }),
    );
    expect(stormCovers(s, s.section.tiles[s.section.trailheadId]!)).toBe(true);
    s = toMorning(s);
    expect(s.storm?.row).toBe(1);
  });

  it('goes up to the checkpoint’s row and no further', () => {
    const s = hike('blackDiamond');
    const top = checkpointRow(s.section);
    s.storm = { row: top - 1 };
    startNewDay(s);
    expect(s.storm.row).toBe(top);
    const from = s.nextEventId;
    startNewDay(s);
    expect(s.storm.row).toBe(top);
    expect(eventsSince(s, from).some((e) => e.kind === 'stormMoved')).toBe(false);
  });

  it('a new biome’s first morning doesn’t move it; an older Black Diamond’s Biome 3 then moves 2', () => {
    const s = oldBlackDiamond();
    s.sectionIndex = 2;
    startStorm(s, true);
    expect(s.storm).toEqual({ row: -1, fresh: true });
    startNewDay(s);
    expect(s.storm).toEqual({ row: -1 });
    startNewDay(s);
    expect(s.storm?.row).toBe(1);
  });

  it('Rest & Go into Hard’s Biome 3 brings the storm, still behind the trailhead', () => {
    let s = hike('hard');
    s.sectionIndex = 1;
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    s = run(s, { type: 'restAndGo' });
    expect(s.sectionIndex).toBe(2);
    expect(s.storm).toEqual({ row: -1 });
    s = toMorning(s);
    expect(s.storm?.row).toBe(0);
  });

  it('the notice shows once a hike, and again in an older Black Diamond’s Biome 3, where it gets faster', () => {
    let s = oldBlackDiamond();
    s = run(s, { type: 'stormNotice' });
    expect(s.stormNoticed).toBe(true);
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    s = run(s, { type: 'restAndGo' });
    expect(s.sectionIndex).toBe(1);
    expect(s.stormNoticed).toBe(true);
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    s = run(s, { type: 'restAndGo' });
    expect(s.sectionIndex).toBe(2);
    expect(s.stormNoticed).toBeUndefined();
  });

  it('it never goes back, and a section without it has none', () => {
    const hard = hike('hard');
    startNewDay(hard);
    expect(hard.storm).toBeUndefined();
    const bd = hike('blackDiamond');
    const rows: number[] = [];
    for (let i = 0; i < 5; i++) {
      startNewDay(bd);
      rows.push(bd.storm!.row);
    }
    expect(rows).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('the storm: Lost (6.3)', () => {
  it('3 the first time, then +1 each phase; the Energy lost equals Lost', () => {
    const { s, h } = caught();
    expect(h.lost).toBe(0);
    const from = s.nextEventId;
    stormCatch(s);
    expect(h.lost).toBe(S.lostFirst);
    expect(h.stats.energy).toBe(10 - 3);
    stormCatch(s);
    expect(h.lost).toBe(4);
    expect(h.stats.energy).toBe(10 - 3 - 4);
    const events = eventsSince(s, from);
    expect(
      events.filter((e) => e.kind === 'stormCaught').map((e) => 'lost' in e && e.lost),
    ).toEqual([3, 4]);
    const lost = events.filter((e) => e.kind === 'stat' && e.cause === STORM_CAUSE);
    expect(lost.map((e) => (e.kind === 'stat' ? e.to - e.from : 0))).toEqual([-3, -4]);
  });

  it('every phase’s start counts: the afternoon, the night, and the morning after the move', () => {
    const { s, h } = caught(3);
    h.stats.appetite = 10;
    let t = run(s, END);
    expect(t.phase).toBe('afternoon');
    expect(t.hikers[0]!.lost).toBe(3);
    t = run(t, END);
    expect(t.phase).toBe('night');
    expect(t.hikers[0]!.lost).toBe(4);
    t = run(t, END);
    expect(t.phase).toBe('morning');
    expect(t.hikers[0]!.lost).toBe(5);
    expect(h.lost).toBe(0); // the first state is untouched
  });

  it('reaching 0 Energy gives an injury as always', () => {
    const { s, h } = caught();
    // The party's injury slots are full, so it reaches the hiker (59, section 3).
    s.partyInjuries = { filled: BALANCE.injuries.party.slots };
    h.stats.energy = 2;
    stormCatch(s);
    expect(h.injuries).toBe(1);
  });

  it('is kept out of the storm and across biomes, and cures don’t touch it', () => {
    const { s, h } = caught();
    stormCatch(s);
    // Out of the storm: no more, no less.
    h.tileId = rowTiles(s, 3)[0]!.id;
    expect(inStorm(s, h.tileId)).toBe(false);
    stormCatch(s);
    expect(h.lost).toBe(3);
    // A new biome: the storm starts over, Lost doesn't.
    s.sectionIndex = 1;
    startStorm(s, true);
    expect(h.lost).toBe(3);
    // It isn't a condition, so nothing that cures conditions can find it.
    expect(Object.keys(CONDITIONS)).not.toContain('lost');
    const cured = run(s, { type: 'debug', op: { kind: 'clearConditions', hikerId: h.id } });
    expect(cured.hikers[0]!.lost).toBe(3);
  });

  it('passed-out hikers are caught; checked-in and gone hikers are safe', () => {
    const { s } = caught();
    const on = rowTiles(s, 1)[0]!.id;
    const [a, b, c, d] = s.hikers as [Hiker, Hiker, Hiker, Hiker];
    for (const x of [a, b, c, d]) x.tileId = on;
    b.status = 'passedOut';
    c.status = 'checkedIn';
    d.status = 'abandoned';
    stormCatch(s);
    expect([a, b, c, d].map((x) => x.lost)).toEqual([3, 3, 0, 0]);
  });
});

describe('the storm and the Merchant (6.2)', () => {
  it('the Merchant never pops up on a covered tile', () => {
    const s = hike('hard');
    s.storm = { row: 2 };
    const spots = popupSpots(s);
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.some((t) => stormCovers(s, t))).toBe(false);
  });

  it('packs up when the storm reaches it, and pops up again the usual way', () => {
    // Seed 12: the Merchant starts low (row 2), with rows above it to pop up on.
    const s = createGame({ seed: 12, hikers: STARTING_PARTY, difficulty: 'hard' });
    const p = s.section.popup!;
    expect(p.tileId).not.toBeNull();
    const at = s.section.tiles[p.tileId!]!;
    s.storm = { row: at.row };
    const from = s.nextEventId;
    popupUnderStorm(s);
    expect(p.tileId).toBeNull();
    expect(at.shop).toBeUndefined();
    expect(eventsSince(s, from)).toContainEqual(expect.objectContaining({ kind: 'popupGone' }));
    expect(p.back).toBe(s.day + BALANCE.station.popup.goneDays);
    // The next morning it's back, somewhere the storm doesn't cover (after it moves).
    startNewDay(s);
    expect(s.storm.row).toBe(at.row + 1);
    const back = s.section.popup!.tileId;
    expect(back).not.toBeNull();
    expect(stormCovers(s, s.section.tiles[back!]!)).toBe(false);
  });
});

describe('the storm in saves (save v49 → v50)', () => {
  it('an old save has Lost 0 and no storm', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    const raw = { ...JSON.parse(serialize(fixtureGame())), saveVersion: 49 };
    for (const h of raw.hikers) delete h.lost;
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.hikers.map((h) => h.lost)).toEqual(raw.hikers.map(() => 0));
    expect(loaded.state.rules.storm).toBe('off');
    expect(loaded.state.storm).toBeUndefined();
  });

  it('a Black Diamond hike saved before the storm gets one behind the trailhead', () => {
    const s = hike('blackDiamond');
    delete s.storm;
    const raw = { ...JSON.parse(serialize(s)), saveVersion: 49 };
    const loaded = deserialize(JSON.stringify(raw));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.storm).toEqual({ row: -1 });
  });

  it('the storm and Lost round-trip', () => {
    const { s, h } = caught(2);
    stormCatch(s);
    s.stormNoticed = true;
    const loaded = deserialize(serialize(s));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.storm).toEqual({ row: 2 });
    expect(loaded.state.stormNoticed).toBe(true);
    expect(loaded.state.hikers[0]!.lost).toBe(h.lost);
  });
});
