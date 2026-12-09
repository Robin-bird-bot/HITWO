/**
 * Black Diamond on the pass and in Past Hikes (54-difficulty-storm-and-food.md,
 * section 7.4; tests in section 12): the best and its tie-breaks, the tries'
 * ends, no letter bests, the record's board and old passes.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { createGame, type GameState } from '../engine';
import { freshScore } from '../engine/score';
import { readPastHikes } from './pastHikes';
import {
  blackDiamondOf,
  emptyPassList,
  makePass,
  normalizePass,
  recordEnd,
  recordStart,
  type TrailPass,
} from './passes';

const NOW = '2026-12-07T21:30:00.000Z';

function freshPass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error(made.error);
  return made.pass;
}

/**
 * A Black Diamond hike on the Nightmare Lands' one trail (56, section 11),
 * abandoned at `climbed` rows, with its counters.
 */
function triedTo(seed: number, climbed: number, beaten = 0, crafted = 0, day = 9): GameState {
  const s = createGame({ seed, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
  for (const t of Object.values(s.section.tiles)) {
    if (t.row <= climbed) t.visited = true;
    else delete t.visited;
  }
  for (const h of s.hikers) {
    h.tileId = s.section.trailheadId;
    h.status = 'abandoned';
  }
  s.score = { ...freshScore(), beaten, crafted };
  s.day = day;
  return s;
}

/** An older try, on the three-biome trail from before the Nightmare Lands (7 rows each). */
function oldTriedTo(seed: number, climbed: number, beaten = 0): GameState {
  const s = triedTo(seed, climbed, beaten);
  s.runBiomes = ['meadow', 'borealForest', 'alpine'];
  s.sectionRows = 7;
  return s;
}

/** Each hike in its own slot, ended. */
function play(pass: TrailPass, ...hikes: GameState[]): TrailPass {
  for (const s of hikes) pass = recordEnd(recordStart(pass, 0, s, NOW), 0, s, NOW);
  return pass;
}

describe('54 §7.4: Black Diamond on the pass', () => {
  it('keeps the best try, the tries and where the latest ended, newest first', () => {
    const pass = play(freshPass(), triedTo(1, 12, 5, 2), triedTo(2, 17, 3, 1), triedTo(3, 9));
    expect(pass.record.bestBlackDiamond).toEqual({ climbed: 17, beaten: 3, crafted: 1, days: 9 });
    expect(pass.record.blackDiamondTries).toBe(3);
    expect(pass.record.blackDiamondEnds).toEqual([9, 17, 12]);
  });

  it('breaks a tie on rows by challenges beaten, then items crafted', () => {
    let pass = play(freshPass(), triedTo(1, 15, 20, 9));
    pass = play(pass, triedTo(2, 15, 21, 0));
    expect(pass.record.bestBlackDiamond).toMatchObject({ climbed: 15, beaten: 21, crafted: 0 });
    pass = play(pass, triedTo(3, 15, 21, 4));
    expect(pass.record.bestBlackDiamond).toMatchObject({ beaten: 21, crafted: 4 });
    // A full tie keeps the earlier try.
    pass = play(pass, triedTo(4, 15, 21, 4, 30));
    expect(pass.record.bestBlackDiamond?.days).toBe(9);
  });

  it('keeps only the latest [8] ends', () => {
    const n = BALANCE.score.blackDiamondEnds;
    const tries = Array.from({ length: n + 3 }, (_, i) => triedTo(10 + i, i));
    const pass = play(freshPass(), ...tries);
    expect(pass.record.blackDiamondTries).toBe(n + 3);
    expect(pass.record.blackDiamondEnds).toHaveLength(n);
    expect(pass.record.blackDiamondEnds[0]).toBe(n + 2);
  });

  it('doesn’t change the letter bests', () => {
    const pass = play(freshPass(), triedTo(1, 20, 30, 30));
    expect(pass.record.best).toBeNull();
    expect(pass.record.bestBy).toEqual({});
    expect(pass.record.finished).toBe(1);
  });

  it('a Past Hike keeps the board: its counters, no letter rows, and the best before it', () => {
    let pass = play(freshPass(), triedTo(1, 15));
    expect(pass.record.pastHikes[0]).toMatchObject({
      level: 'blackDiamond',
      card: { rows: [] },
      blackDiamond: { climbed: 15, beaten: 0, crafted: 0, of: 22, newBest: true },
      trail: 2,
    });
    expect(pass.record.pastHikes[0]!.blackDiamond).not.toHaveProperty('best');
    pass = play(pass, triedTo(2, 17));
    expect(pass.record.pastHikes[0]!.blackDiamond).toMatchObject({
      climbed: 17,
      best: 15,
      newBest: true,
    });
    pass = play(pass, triedTo(3, 10));
    expect(pass.record.pastHikes[0]!.blackDiamond).toMatchObject({ climbed: 10, best: 17 });
    expect(pass.record.pastHikes[0]!.blackDiamond).not.toHaveProperty('newBest');
  });

  it('reads back from storage, and a pass from before it builds the record from Past Hikes', () => {
    const pass = play(freshPass(), triedTo(1, 12, 4), triedTo(2, 17, 2));
    const stored = JSON.parse(JSON.stringify(pass)) as Record<string, unknown> & {
      record: Record<string, unknown>;
    };
    expect(normalizePass(stored)?.record.bestBlackDiamond).toEqual(pass.record.bestBlackDiamond);
    delete stored.record.bestBlackDiamond;
    delete stored.record.blackDiamondTries;
    delete stored.record.blackDiamondEnds;
    const old = normalizePass(stored)!;
    expect(old.record.bestBlackDiamond).toMatchObject({ climbed: 17, beaten: 2 });
    expect(old.record.blackDiamondTries).toBe(2);
    expect(old.record.blackDiamondEnds).toEqual([17, 12]);
    // A kept board reads leniently, and only on a Black Diamond hike.
    const [bd] = readPastHikes([{ ...pass.record.pastHikes[0], blackDiamond: { climbed: '?' } }]);
    expect(bd?.blackDiamond).toBeUndefined();
  });

  it('56 §17.2: a fresh start on the new trail; older tries show OLD TRAIL and don’t count', () => {
    // An older three-biome try ends as it did, but isn't a new-trail try.
    let pass = play(freshPass(), oldTriedTo(1, 6, 9));
    expect(pass.record.pastHikes[0]?.trail).toBeUndefined();
    expect(pass.record.bestBlackDiamond).toBeNull();
    expect(pass.record.blackDiamondTries).toBe(0);
    pass = play(pass, triedTo(2, 4));
    expect(pass.record.pastHikes[0]?.trail).toBe(2);
    expect(pass.record.bestBlackDiamond).toMatchObject({ climbed: 4 });
    expect(pass.record.blackDiamondTries).toBe(1);
    // blackDiamondOf ignores entries without trail: 2.
    expect(blackDiamondOf(pass.record.pastHikes).blackDiamondTries).toBe(1);
    // A pass stored before version 3: its record is rebuilt from the new trail's tries only.
    const stored = JSON.parse(JSON.stringify(pass)) as Record<string, unknown> & {
      record: Record<string, unknown> & { pastHikes: Record<string, unknown>[] };
    };
    stored.record.bestBlackDiamond = { climbed: 20, beaten: 9, crafted: 0, days: 4 };
    stored.record.blackDiamondTries = 7;
    expect(normalizePass(stored, 2)?.record.bestBlackDiamond).toMatchObject({ climbed: 4 });
    expect(normalizePass(stored, 2)?.record.blackDiamondTries).toBe(1);
    // From version 3 on, the kept record stands.
    expect(normalizePass(stored, 3)?.record.blackDiamondTries).toBe(7);
    // The marker reads back; anything else is dropped.
    const [kept, junk] = readPastHikes([
      stored.record.pastHikes[0],
      { ...stored.record.pastHikes[1], seed: 99, trail: 3 },
    ]);
    expect(kept?.trail).toBe(2);
    expect(junk?.trail).toBeUndefined();
  });

  it('56 §17.2: an older try is never a NEW BEST, and pays no NEW BEST cap', () => {
    // The first try on a fresh pass, an older one: no best to beat, still no NEW BEST.
    let pass = play(freshPass(), oldTriedTo(1, 6, 9));
    let hike = pass.record.pastHikes[0]!;
    expect(hike.blackDiamond).not.toHaveProperty('newBest');
    expect(hike.earned?.how).toMatchObject({ kind: 'blackDiamond', newBest: false });
    expect(hike.earned?.prism).toBe(
      Math.floor(6 / BALANCE.goldenCaps.blackDiamond.prismEvery) *
        BALANCE.goldenCaps.blackDiamond.prismEach,
    );
    // One that climbs past the new trail's best isn't either.
    pass = play(pass, triedTo(2, 4));
    pass = play(pass, oldTriedTo(3, 7, 9));
    hike = pass.record.pastHikes[0]!;
    expect(hike.blackDiamond).toMatchObject({ climbed: 7, best: 4 });
    expect(hike.blackDiamond).not.toHaveProperty('newBest');
    expect(hike.earned?.how).toMatchObject({ newBest: false });
    // A new-trail try still is.
    pass = play(pass, triedTo(4, 9));
    expect(pass.record.pastHikes[0]!.blackDiamond).toMatchObject({ climbed: 9, newBest: true });
  });
});
