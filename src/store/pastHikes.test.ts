/**
 * Past Hikes' record (51-past-hikes-pop-up-shops-and-trail-signs.md, section
 * 1.2 and section 12's Past Hikes list): every field, once per hike, the
 * newest [50], old passes, the backfill and the device's older list.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DIFFICULTY } from '../config/difficulty';
import { biome } from '../content/biomes';
import { hikerColor } from '../content/characters';
import { serialize, type GameState } from '../engine';
import { runBiomes } from '../engine/run';
import { hikeScore } from '../engine/score';
import { END, fixtureGame, run } from '../engine/test/fixtures';
import {
  addPastHike,
  olderHikes,
  pastHikeOf,
  readPastHikes,
  summitLookFor,
  type HikeRecord,
  type PastHike,
} from './pastHikes';
import {
  backfillPastHikes,
  emptyPassList,
  makePass,
  PASSES_KEY,
  readPasses,
  recordEnd,
  recordStart,
  slotKey,
  type PassList,
} from './passes';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-06T21:30:00.000Z';
const LATER = '2026-12-06T23:00:00.000Z';

/** A game that has ended: everyone abandoned, or the summit. */
function over(state: GameState, summit = false): GameState {
  const s = structuredClone(state);
  if (summit) s.summit = true;
  else for (const h of s.hikers) h.status = 'abandoned';
  return s;
}

function freshPass(list = emptyPassList()) {
  const made = makePass(
    list,
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error(made.error);
  return made;
}

const hikeWith = (seed: number, ended = NOW): PastHike => ({
  ...pastHikeOf(over(fixtureGame(), true), ended),
  seed,
});

describe('51 §1.2: a finished hike’s record', () => {
  it('keeps every field the board and the end screen need', () => {
    const state = over(fixtureGame({ seed: 7 }), true);
    state.day = 12;
    state.hikers[1]!.status = 'abandoned';
    const h = pastHikeOf(state, NOW);
    const score = hikeScore(state);
    const biomes = runBiomes(state);
    const last = biomes.at(-1);
    expect(h).toMatchObject({
      seed: 7,
      ended: NOW,
      difficulty: DIFFICULTY[state.difficulty ?? 'medium'].name,
      biomes: [...biomes],
      reached: Math.min(biomes.length, state.sectionIndex + 1),
      day: 12,
      summit: true,
      peak: (last && biome(last).summitName) ?? 'The Summit',
      look: summitLookFor(state),
    });
    expect(h.card.overall).toBe(score.overall);
    expect(h.card.average).toBe(score.average);
    expect(h.card.partial).toBe(score.partial);
    expect(h.card.rows.map((r) => [r.id, r.name, r.shown, r.letter])).toEqual(
      score.rows.map((r) => [r.id, r.name, r.shown, r.letter]),
    );
    expect(h.card.rows.filter((r) => r.penalty).map((r) => r.id)).toEqual(
      score.rows.filter((r) => r.penalty).map((r) => r.id),
    );
    expect(h.party.map((p) => [p.id, p.name, p.family, p.color])).toEqual(
      state.hikers.map((x) => [x.id, x.name, x.family, hikerColor(x)]),
    );
    expect(h.party.map((p) => !!p.left)).toEqual(state.hikers.map((x) => x.status === 'abandoned'));
    // It's plain data: it survives JSON as it is.
    expect(JSON.parse(JSON.stringify(h))).toEqual(h);
    expect(readPastHikes(JSON.parse(JSON.stringify([h])))).toEqual([h]);
  });

  it('an abandoned hike keeps its abandonment', () => {
    const h = pastHikeOf(over(fixtureGame()), NOW);
    expect(h.summit).toBe(false);
    expect(h.party.every((p) => p.left)).toBe(true);
  });

  it('adds newest first, once per seed, keeping the newest [50]', () => {
    let list: PastHike[] = [];
    list = addPastHike(list, hikeWith(1));
    list = addPastHike(list, hikeWith(2));
    expect(list.map((h) => h.seed)).toEqual([2, 1]);
    expect(addPastHike(list, hikeWith(1, LATER))).toBe(list);
    const max = BALANCE.ui.pastHikes.max;
    for (let s = 3; s <= max + 5; s++) list = addPastHike(list, hikeWith(s));
    expect(list).toHaveLength(max);
    expect(list[0]!.seed).toBe(max + 5);
    expect(list.some((h) => h.seed === 1)).toBe(false);
  });

  it('reads a stored list leniently', () => {
    expect(readPastHikes(undefined)).toEqual([]);
    expect(readPastHikes('oops')).toEqual([]);
    const h = hikeWith(4);
    const read = readPastHikes([h, { ...h, ended: LATER }, null, { seed: 'x' }, { seed: 9 }]);
    expect(read.map((x) => x.seed)).toEqual([4, 9]);
    // A record with only a seed still reads, with plain defaults.
    expect(read[1]).toMatchObject({ summit: false, party: [], biomes: [], look: 'alpine' });
  });
});

describe('54 §9: the hike graph’s history', () => {
  /** A hike played for a day (four phases), then over. */
  const played = (seed: number, ended = NOW): PastHike => {
    const s = run(fixtureGame({ seed }), END, END, END, END);
    return pastHikeOf(over(s, true), ended);
  };

  it('a record keeps its hike’s history, as plain data', () => {
    const h = played(3);
    expect(h.history?.map((r) => `${r.day} ${r.phase}`)).toEqual([
      '1 morning',
      '1 afternoon',
      '1 night',
      '2 morning',
    ]);
    expect(readPastHikes(JSON.parse(JSON.stringify([h])))).toEqual([h]);
    // A hike with no history (an old save) keeps none, and its graph button hides.
    expect('history' in hikeWith(8)).toBe(false);
  });

  it('only the newest [5] hikes keep it', () => {
    const kept = BALANCE.hikeGraph.keptHikes;
    expect(kept).toBe(5);
    let list: PastHike[] = [];
    for (let s = 1; s <= kept + 3; s++) list = addPastHike(list, played(s));
    expect(list.map((h) => !!h.history)).toEqual([
      ...Array<boolean>(kept).fill(true),
      ...Array<boolean>(3).fill(false),
    ]);
    // The oldest dropped theirs, and nothing else.
    expect(list.at(-1)?.seed).toBe(1);
    expect(list.at(-1)?.card.overall).toBeTruthy();
    expect(readPastHikes(list).map((h) => !!h.history)).toEqual(list.map((h) => !!h.history));
  });

  it('reads a stored history leniently', () => {
    const h = played(4);
    const bad = [
      null,
      { phase: 'dusk', hikers: {} },
      {
        day: 2,
        phase: 'night',
        hikers: { ash: { energy: 'x', status: 'gone', notes: [1, 'Ok.'] } },
      },
    ];
    const [read] = readPastHikes([{ ...h, history: bad }]);
    expect(read?.history).toEqual([
      {
        day: 2,
        phase: 'night',
        section: 0,
        caps: 0,
        hikers: {
          ash: {
            energy: 0,
            appetite: 0,
            morale: 0,
            injuries: 0,
            resources: 0,
            passed: 0,
            crafted: 0,
            status: 'active',
            notes: ['Ok.'],
          },
        },
      },
    ]);
    const [none] = readPastHikes([{ ...h, history: 'oops' }]);
    expect(none && 'history' in none).toBe(false);
  });
});

describe('51 §1.2: on the pass', () => {
  it('recordEnd keeps the hike once', () => {
    const game = fixtureGame({ seed: 21 });
    let pass = recordStart(freshPass().pass, 0, game, NOW);
    expect(recordEnd(pass, 0, game, NOW).record.pastHikes).toEqual([]); // not over yet
    pass = recordEnd(pass, 0, over(game, true), NOW);
    expect(pass.record.pastHikes.map((h) => [h.seed, h.ended, h.summit])).toEqual([
      [21, NOW, true],
    ]);
    expect(recordEnd(pass, 0, over(game, true), LATER)).toBe(pass);
  });

  it('a pass from before Past Hikes reads an empty list', () => {
    const { list } = freshPass();
    const raw = JSON.parse(JSON.stringify(list)) as { passes: { record: object }[] };
    for (const p of raw.passes) delete (p.record as { pastHikes?: unknown }).pastHikes;
    const read = readPasses(memoryStorage({ [PASSES_KEY]: JSON.stringify(raw) }), NOW);
    expect(read.list.passes[0]?.record.pastHikes).toEqual([]);
  });

  it('backfills finished slots that aren’t listed, newest first, once', () => {
    const storage = memoryStorage();
    const a = over(fixtureGame({ seed: 31 }), true);
    const b = over(fixtureGame({ seed: 32 }));
    let { list, pass } = freshPass();
    pass = recordStart(pass, 0, a, '2026-12-01T10:00:00.000Z');
    pass = recordStart(pass, 1, b, '2026-12-02T10:00:00.000Z');
    // Both ended before Past Hikes: the slots say over, the list is empty.
    pass = {
      ...pass,
      slots: pass.slots.map((s) =>
        s ? { ...s, over: true, recorded: true } : s,
      ) as typeof pass.slots,
      record: { ...pass.record, pastHikes: [] },
    };
    list = { ...list, passes: [pass] };
    storage.data.set(slotKey(pass.id, 0), serialize(a));
    storage.data.set(slotKey(pass.id, 1), serialize(b));

    const filled = backfillPastHikes(storage, list);
    expect(filled.passes[0]!.record.pastHikes.map((h) => h.seed)).toEqual([32, 31]);
    expect(backfillPastHikes(storage, filled)).toBe(filled);

    // On load, the store writes it back.
    storage.data.set(PASSES_KEY, JSON.stringify(list));
    createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const saved = JSON.parse(storage.data.get(PASSES_KEY)!) as PassList;
    expect(saved.passes[0]!.record.pastHikes.map((h) => h.seed)).toEqual([32, 31]);
  });

  it('skips a slot whose saved hike isn’t over or isn’t the same hike', () => {
    const storage = memoryStorage();
    let { list, pass } = freshPass();
    pass = recordStart(pass, 0, fixtureGame({ seed: 41 }), NOW);
    pass = {
      ...pass,
      slots: pass.slots.map((s) => (s ? { ...s, over: true } : s)) as typeof pass.slots,
    };
    list = { ...list, passes: [pass] };
    storage.data.set(slotKey(pass.id, 0), serialize(fixtureGame({ seed: 41 })));
    expect(backfillPastHikes(storage, list)).toBe(list);
    storage.data.set(slotKey(pass.id, 0), serialize(over(fixtureGame({ seed: 42 }))));
    expect(backfillPastHikes(storage, list)).toBe(list);
  });
});

describe('51 §1.2: the device’s older list', () => {
  const rec = (seed: number, date: string, summit = true): HikeRecord => ({
    seed,
    date,
    difficulty: 'Hard',
    biomes: ['meadow', 'borealForest', 'alpine'],
    rows: [
      { id: 'challenges', shown: '9/12', letter: 'A' },
      { id: 'days', shown: '14 / 20', letter: 'B' },
    ],
    overall: 'A',
    summit,
  });

  it('shows the records no pass has, newest first, as older', () => {
    const history = [rec(1, '2026-11-28'), rec(2, '2026-11-30', false), rec(3, '2026-12-01')];
    const older = olderHikes(history, new Set([3]));
    expect(older.map((h) => h.seed)).toEqual([2, 1]);
    expect(older[0]).toMatchObject({
      older: true,
      summit: false,
      difficulty: 'Hard',
      day: 0,
      party: [],
      ended: '2026-11-30T12:00:00.000Z',
    });
    // Their rows get their names from the score's own words.
    expect(older[1]!.card.rows.map((r) => r.name)).toEqual(['Challenges passed', 'Days']);
    expect(older[0]!.card.rows.map((r) => r.name)).toEqual([
      'Challenges passed',
      'Days on the trail',
    ]);
  });

  it('reads nothing from a broken list', () => {
    expect(olderHikes(undefined, new Set())).toEqual([]);
    expect(olderHikes([null, { seed: 'x' }], new Set())).toEqual([]);
  });
});
