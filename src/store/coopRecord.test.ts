/**
 * Pass and play's rewards (72-pass-and-play.md, sections 8 and 9): both
 * passes get the hike (caps, record and a Past Hike marked CO-OP WITH the
 * other player), once; a player 2 pass that isn't on the device gets
 * nothing, and nothing breaks.
 */
import { describe, expect, it } from 'vitest';
import { serialize, type GameState } from '../engine';
import { hikeScore } from '../engine/score';
import { fixtureGame } from '../engine/test/fixtures';
import { createGameStore } from './gameStore';
import { readPastHikes } from './pastHikes';
import {
  backfillPastHikes,
  emptyPassList,
  makePass,
  recordCoopEnd,
  recordEnd,
  recordStart,
  slotKey,
} from './passes';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-20T10:00:00.000Z';

/** A random that never repeats a pass's id (a fixed one would make the same id forever). */
function counting(): () => number {
  let n = 0;
  return () => (n += 0.137) % 1;
}

function twoPasses() {
  const one = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'orange', favorite: 'finn' },
    { now: NOW, rand: () => 0.3 },
  );
  if (!one.ok) throw new Error(one.error);
  const two = makePass(
    one.list,
    { name: 'Mom', color: 'blue', favorite: 'finn' },
    { now: NOW, rand: () => 0.6 },
  );
  if (!two.ok) throw new Error(two.error);
  return { p1: one.pass, p2: two.pass };
}

/** A 3 + 1 pass and play hike for these passes, at the summit when `summit`. */
function coopGame(p1: string, p2: string, summit: boolean, seed = 7): GameState {
  const s = fixtureGame({ seed, coop: { order: 'normal', owners: [0, 0, 0, 1] } });
  s.coop!.players[0] = { ...s.coop!.players[0], passId: p1, name: 'Wyatt' };
  s.coop!.players[1] = { ...s.coop!.players[1], passId: p2, name: 'Mom' };
  if (summit) s.summit = true;
  return s;
}

describe('72 section 8: both passes get the hike', () => {
  it('player 1 through the slot, player 2 by recordCoopEnd, each marked with the other', () => {
    const { p1, p2 } = twoPasses();
    const start = coopGame(p1.id, p2.id, false);
    const end = coopGame(p1.id, p2.id, true);
    const one = recordEnd(recordStart(p1, 0, start, NOW), 0, end, NOW);
    const two = recordCoopEnd(p2, end, NOW);
    for (const [pass, other] of [
      [one, 'Mom'],
      [two, 'Wyatt'],
    ] as const) {
      expect(pass.record).toMatchObject({ hikes: 1, finished: 1, summits: 1 });
      const [hike] = pass.record.pastHikes;
      expect(hike).toMatchObject({ seed: 7, summit: true, coopWith: other });
      expect(hike?.coop?.map((c) => [c.name, c.hikers])).toEqual([
        ['Wyatt', 3],
        ['Mom', 1],
      ]);
      // The party's one grade, on each pass (92-co-op-shared-grade.md, section 1).
      expect(hike?.card.overall).toBe(hikeScore(end).overall);
      expect(pass.caps.gold).toBeGreaterThan(0);
    }
    // Its footer: LAST HIKED · the biome.
    expect(two.lastPlayed).toBe(NOW);
    // Once only.
    expect(recordCoopEnd(two, end, NOW)).toBe(two);
    // Not over yet, player 1's own pass, another pass, a single-player hike: unchanged.
    expect(recordCoopEnd(p2, start, NOW)).toBe(p2);
    expect(recordCoopEnd(p1, end, NOW)).toBe(p1);
    const solo = fixtureGame({ seed: 7 });
    solo.summit = true;
    expect(recordCoopEnd(p2, solo, NOW)).toBe(p2);
  });

  it('a crashed end’s backfill keeps the co-op mark too', () => {
    const storage = memoryStorage();
    const { p1, p2 } = twoPasses();
    const end = coopGame(p1.id, p2.id, true);
    let pass = recordStart(p1, 0, end, NOW);
    pass = {
      ...pass,
      slots: pass.slots.map((s) => (s ? { ...s, over: true } : s)) as typeof pass.slots,
    };
    storage.data.set(slotKey(pass.id, 0), serialize(end));
    const filled = backfillPastHikes(storage, { ...emptyPassList(), passes: [pass] });
    expect(filled.passes[0]!.record.pastHikes.map((h) => h.coopWith)).toEqual(['Mom']);
  });

  it('a Past Hike keeps its co-op mark and columns through a save', () => {
    const { p1, p2 } = twoPasses();
    const end = coopGame(p1.id, p2.id, true);
    const [hike] = recordCoopEnd(p2, end, NOW).record.pastHikes;
    const [back] = readPastHikes(JSON.parse(JSON.stringify([hike])));
    expect(back?.coopWith).toBe('Wyatt');
    expect(back?.coop).toEqual(hike?.coop);
    // A broken column drops both, not the hike.
    const [bad] = readPastHikes([{ ...hike, coop: [{ name: 3 }, hike?.coop?.[1]] }]);
    expect(bad?.coop).toBeUndefined();
    expect(bad?.coopWith).toBe('Wyatt');
  });

  it('the pass store records player 2’s pass when the hike ends, and only once', () => {
    const storage = memoryStorage();
    const passes = createPassStore({ storage, now: () => NOW, rand: counting() });
    const store = createGameStore({ storage, hooks: passes.gameHooks });
    const a = passes.make({ name: 'Wyatt', color: 'orange', favorite: 'finn' });
    const b = passes.make({ name: 'Mom', color: 'blue', favorite: 'finn' }, { activate: false });
    if (!a.ok || !b.ok) throw new Error('no pass');
    store.open(a.pass.id, 0);
    store.newGame(coopGame(a.pass.id, b.pass.id, false));
    storage.data.set(slotKey(a.pass.id, 0), serialize(coopGame(a.pass.id, b.pass.id, true)));
    store.open(a.pass.id, 0);
    store.open(a.pass.id, 0);
    const [one, two] = [a.pass.id, b.pass.id].map((id) =>
      passes.getSnapshot().list.passes.find((p) => p.id === id)!,
    );
    expect(one!.record.pastHikes.map((h) => h.coopWith)).toEqual(['Mom']);
    expect(two!.record.pastHikes.map((h) => h.coopWith)).toEqual(['Wyatt']);
    expect(two!.record.finished).toBe(1);
    expect(passes.paidBefore(b.pass.id, 7)).not.toBeNull();
  });

  it('a player 2 pass that isn’t on the device gets nothing, and player 1’s still records', () => {
    const storage = memoryStorage();
    const passes = createPassStore({ storage, now: () => NOW, rand: counting() });
    const store = createGameStore({ storage, hooks: passes.gameHooks });
    const a = passes.make({ name: 'Wyatt', color: 'orange', favorite: 'finn' });
    if (!a.ok) throw new Error('no pass');
    store.open(a.pass.id, 0);
    store.newGame(coopGame(a.pass.id, 'gone', false));
    storage.data.set(slotKey(a.pass.id, 0), serialize(coopGame(a.pass.id, 'gone', true)));
    expect(() => store.open(a.pass.id, 0)).not.toThrow();
    const list = passes.getSnapshot().list.passes;
    expect(list).toHaveLength(1);
    expect(list[0]!.record.pastHikes.map((h) => h.coopWith)).toEqual(['Mom']);
  });
});

describe('87 section 7: an online hike in its slot', () => {
  it('says ONLINE with every player’s name, in the slot and after a reload', () => {
    const storage = memoryStorage();
    const make = () => createPassStore({ storage, now: () => NOW, rand: counting() });
    const passes = make();
    const store = createGameStore({ storage, hooks: passes.gameHooks });
    const a = passes.make({ name: 'Ana', color: 'orange', favorite: 'finn' });
    const b = passes.make({ name: 'Bo', color: 'blue', favorite: 'finn' });
    if (!a.ok || !b.ok) throw new Error('no pass');
    store.open(a.pass.id, 1);
    const game = fixtureGame({ online: [0, 1, 2, 3] });
    // Bo's pass happens to be on this device too: online, each device keeps its own.
    game.coop!.players[1]!.passId = b.pass.id;
    store.newGame(game);
    const names = ['Ana', 'Bo', 'Cy', 'Di'];
    const slotOf = (p: typeof passes) =>
      p.getSnapshot().list.passes.find((x) => x.id === a.pass.id)!.slots[1];
    expect(slotOf(passes)?.online).toEqual(names);
    expect(slotOf(passes)?.coop).toBeUndefined();
    expect(slotOf(make())?.online).toEqual(names);
    expect(passes.getSnapshot().list.passes.find((x) => x.id === b.pass.id)!.record.hikes).toBe(0);
    // PLAY ON ALONE: a plain hike from then on.
    expect(store.dispatch({ type: 'playOnAlone' }).ok).toBe(true);
    expect(slotOf(passes)?.online).toBeUndefined();
  });

  it('at the end, the pass’s Past Hike names the others', () => {
    const { p1 } = twoPasses();
    const end = fixtureGame({ online: [0, 0, 1, 2] });
    end.coop!.players[0].passId = p1.id;
    end.summit = true;
    const done = recordEnd(recordStart(p1, 0, end, NOW), 0, end, NOW);
    expect(done.record.pastHikes[0]?.coopWith).toBe('Bo and Cy');
    expect(done.record.pastHikes[0]?.coop?.map((c) => c.name)).toEqual(['Ana', 'Bo', 'Cy']);
  });
});
