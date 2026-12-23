/**
 * Trail passes and their hike slots (46-menu-and-trail-passes.md, section
 * 10, tests 1–7), with in-memory storage.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { BIOME_IDS } from '../content/biomes';
import { ROSTER } from '../content/roster';
import { makeWip } from '../content/wipHiker.testkit';
import { isHikeOver, serialize, type GameState } from '../engine';
import { fixtureGame } from '../engine/test/fixtures';
import { hikeScore } from '../engine/score';
import { AUTOSAVE_KEY } from './autosave';
import { createGameStore } from './gameStore';
import {
  brokenKey,
  deletePass,
  editPass,
  emptyPassList,
  makePass,
  nextNo,
  passHikers,
  PASS_VERSION,
  PASSES_KEY,
  readPasses,
  recordEnd,
  recordStart,
  slotKey,
  type PassInput,
  type PassList,
  type TrailPass,
} from './passes';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-03T15:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
const input = (name: string): PassInput => ({ name, color: 'blue', favorite: 'finn' });

function made(list: PassList, name: string): { list: PassList; pass: TrailPass } {
  const out = makePass(list, input(name), { now: NOW, rand });
  if (!out.ok) throw new Error(out.error);
  return out;
}

const storeOn = (storage = memoryStorage()) => {
  const passes = createPassStore({ storage, now: () => NOW, rand });
  const game = createGameStore({ storage, hooks: passes.gameHooks });
  return { storage, passes, game };
};

/** A game that has ended: everyone abandoned, or the summit. */
function over(state: GameState, summit = false): GameState {
  const s = structuredClone(state);
  if (summit) s.summit = true;
  else for (const h of s.hikers) h.status = 'abandoned';
  return s;
}

describe('46 test 1: making, editing and deleting a pass', () => {
  it('numbers go up and aren’t reused while taken; names are trimmed, 1–12 characters', () => {
    const first = made(emptyPassList(), '  Wyatt  ');
    const pass = first.pass;
    let list = first.list;
    expect(pass).toMatchObject({ no: 1, name: 'Wyatt', color: 'blue', favorite: 'finn' });
    expect(pass.id).toMatch(/^p_[0-9a-z]{10}$/);
    expect(pass.slots).toEqual([null, null, null]);
    // The welcome gift (55, section 9.1).
    expect(pass.caps).toEqual({ gold: BALANCE.goldenCaps.welcome, prism: 0 });
    // Character Keys (49, section 3): a new pass has opened nobody yet.
    expect(pass.record.unlocked).toEqual([]);
    ({ list } = made(list, 'Mom'));
    ({ list } = made(list, 'Grandpa'));
    expect(list.passes.map((p) => p.no)).toEqual([1, 2, 3]);
    // Deleting No. 1 doesn't free a lower number while 2 and 3 are taken.
    list = deletePass(undefined, list, list.passes[0]!.id);
    expect(nextNo(list)).toBe(4);
    // The highest goes: its number can come back.
    list = deletePass(undefined, list, list.passes.find((p) => p.no === 3)!.id);
    expect(nextNo(list)).toBe(3);

    expect(makePass(list, input('   '), { now: NOW, rand })).toEqual({ ok: false, error: 'name' });
    expect(makePass(list, input('Thirteen chrs'), { now: NOW, rand })).toEqual({
      ok: false,
      error: 'name',
    });
    expect(made(list, 'Twelve chars').pass.name).toBe('Twelve chars');
  });

  it('editing changes the name, color and favorite', () => {
    const { list, pass } = made(emptyPassList(), 'Wyatt');
    const edited = editPass(list, pass.id, { name: ' Wy ', color: 'gold', favorite: 'gdog' });
    expect(edited.ok && edited.pass).toMatchObject({
      name: 'Wy',
      color: 'gold',
      favorite: 'gdog',
      no: 1,
    });
    expect(editPass(list, pass.id, input(''))).toEqual({ ok: false, error: 'name' });
    expect(editPass(list, 'p_nobody', input('X'))).toEqual({ ok: false, error: 'missing' });
  });

  it('the seventh pass is refused', () => {
    let list = emptyPassList();
    for (let i = 1; i <= BALANCE.ui.who.maxPasses; i++) list = made(list, `P${i}`).list;
    expect(list.passes).toHaveLength(6);
    expect(makePass(list, input('Seven'), { now: NOW, rand })).toEqual({
      ok: false,
      error: 'full',
    });
  });

  it('the pass store saves the list and picks a new pass', () => {
    const { storage, passes } = storeOn();
    const out = passes.make(input('Wyatt'));
    expect(out.ok).toBe(true);
    expect(passes.getSnapshot().active?.name).toBe('Wyatt');
    const stored = JSON.parse(storage.data.get(PASSES_KEY)!) as PassList;
    expect(stored).toMatchObject({
      passVersion: PASS_VERSION,
      last: passes.getSnapshot().active?.id,
    });
    expect(stored.passes).toHaveLength(1);
    // Reopened: the same passes, none active until one is picked.
    const again = createPassStore({ storage, now: () => NOW, rand });
    expect(again.getSnapshot().list).toEqual(passes.getSnapshot().list);
    expect(again.getSnapshot().active).toBeNull();
  });
});

describe('46 test 2: each pass sees only its own slots', () => {
  it('keys by pass and slot; deleting a pass removes its slot keys', () => {
    const { storage, passes, game } = storeOn();
    const a = passes.make(input('Wyatt'));
    const b = passes.make(input('Mom'));
    if (!a.ok || !b.ok) throw new Error('no pass');
    game.open(a.pass.id, 0);
    game.newGame(fixtureGame({ seed: 11 }));
    game.open(b.pass.id, 2);
    game.newGame(fixtureGame({ seed: 22 }));
    expect(storage.data.has(slotKey(a.pass.id, 0))).toBe(true);
    expect(storage.data.has(slotKey(b.pass.id, 2))).toBe(true);
    // Mom's Slot 1 is empty; Wyatt's holds his hike.
    game.open(b.pass.id, 0);
    expect(game.getState()).toBeNull();
    game.open(a.pass.id, 0);
    expect(game.getState()?.seed).toBe(11);
    expect(passes.peekSlot(b.pass.id, 2).ok).toBe(true);
    expect(passes.peekSlot(a.pass.id, 2)).toEqual({ ok: false, reason: 'empty' });

    passes.remove(b.pass.id);
    expect(storage.data.has(slotKey(b.pass.id, 2))).toBe(false);
    expect(storage.data.has(slotKey(a.pass.id, 0))).toBe(true);
    expect(passes.getSnapshot().list.passes.map((p) => p.name)).toEqual(['Wyatt']);
  });
});

describe('46 test 3: a new hike in a full slot replaces the old one only when it starts', () => {
  it('keeps the old save until newGame writes; backing out leaves it', () => {
    const { storage, passes, game } = storeOn();
    const a = passes.make(input('Wyatt'));
    if (!a.ok) throw new Error('no pass');
    game.open(a.pass.id, 1);
    game.newGame(fixtureGame({ seed: 5 }));
    const old = storage.data.get(slotKey(a.pass.id, 1));
    // Picking the slot for a new hike, then backing out of hiker select or packing.
    game.open(a.pass.id, 1);
    game.close();
    expect(storage.data.get(slotKey(a.pass.id, 1))).toBe(old);
    // The new hike starts.
    game.open(a.pass.id, 1);
    game.newGame(fixtureGame({ seed: 6 }));
    expect(storage.data.get(slotKey(a.pass.id, 1))).not.toBe(old);
    expect(game.getState()?.seed).toBe(6);
    expect(passes.getSnapshot().list.passes[0]?.record.hikes).toBe(2);
    expect(passes.getSnapshot().list.passes[0]?.slots[1]).toMatchObject({
      mode: 'standard',
      difficulty: 'medium',
      seed: 6,
      over: false,
      recorded: false,
    });
  });
});

describe('46 test 4: a hike’s end is recorded once', () => {
  const pass0 = () => made(emptyPassList(), 'Wyatt').pass;

  it('records the end once, and once more never; summits only with the summit', () => {
    const game = fixtureGame();
    let pass = recordStart(pass0(), 0, game, NOW);
    expect(recordEnd(pass, 0, game, NOW)).toBe(pass); // not over yet
    const ended = over(game);
    pass = recordEnd(pass, 0, ended, NOW);
    expect(pass.record).toMatchObject({ hikes: 1, finished: 1, summits: 0 });
    expect(pass.slots[0]).toMatchObject({ over: true, recorded: true });
    expect(recordEnd(pass, 0, ended, NOW)).toBe(pass);

    let two = recordStart(pass, 1, game, NOW);
    two = recordEnd(two, 1, over(game, true), NOW);
    expect(two.record).toMatchObject({ hikes: 2, finished: 2, summits: 1 });
  });

  it('still counts once after reloading', () => {
    const { storage, passes, game } = storeOn();
    const a = passes.make(input('Wyatt'));
    if (!a.ok) throw new Error('no pass');
    game.open(a.pass.id, 0);
    game.newGame(fixtureGame());
    // The hike ends with an action (everyone abandons through the debug op is
    // more than this needs): write an ended game into the slot and reopen it.
    storage.data.set(slotKey(a.pass.id, 0), serialize(over(fixtureGame())));
    game.open(a.pass.id, 0);
    expect(isHikeOver(game.getState()!)).toBe(true);
    expect(passes.getSnapshot().list.passes[0]?.record.finished).toBe(1);
    // A reload: new stores over the same storage.
    const again = storeOn(storage);
    again.passes.pick(a.pass.id);
    again.game.open(a.pass.id, 0);
    again.game.open(a.pass.id, 0);
    expect(again.passes.getSnapshot().list.passes[0]?.record.finished).toBe(1);
  });

  it('best keeps the higher average', () => {
    const game = fixtureGame();
    const low = over(game);
    const high = over(game, true);
    const lowScore = hikeScore(low).average;
    const highScore = hikeScore(high).average;
    expect(highScore).toBeGreaterThan(lowScore);
    let pass = recordEnd(recordStart(pass0(), 0, game, NOW), 0, high, NOW);
    pass = recordEnd(recordStart(pass, 1, game, NOW), 1, low, NOW);
    expect(pass.record.best).toEqual({ average: highScore, letter: hikeScore(high).overall });
  });

  it('biomes merge without repeats', () => {
    const game = fixtureGame();
    game.runBiomes = ['meadow', 'borealForest', 'alpine'];
    const first = over(game);
    first.sectionIndex = 1;
    first.section.biome = 'borealForest';
    let pass = recordEnd(recordStart(pass0(), 0, game, NOW), 0, first, NOW);
    expect(pass.record.biomes).toEqual(['meadow', 'borealForest']);
    expect(pass.record.lastBiome).toBe('borealForest');
    const second = over({ ...game, runBiomes: ['meadow', 'marshland', 'alpine'] });
    second.sectionIndex = 2;
    second.section.biome = 'alpine';
    pass = recordEnd(recordStart(pass, 1, game, NOW), 1, second, NOW);
    expect(pass.record.biomes).toEqual(['meadow', 'borealForest', 'marshland', 'alpine']);
  });
});

describe('74 section 3: stamps on the pass (patches retired)', () => {
  const pass0 = () => made(emptyPassList(), 'Wyatt').pass;

  it('a new pass has no stamps and nothing waiting', () => {
    const pass = pass0();
    expect(pass).not.toHaveProperty('patches');
    expect(pass.stamps).toMatchObject({ uncollected: [], tier: {} });
  });

  it('a version-5 pass loads: patches go, stamps are worked out once, and wait uncollected', () => {
    const pass = pass0();
    const old = JSON.parse(JSON.stringify(pass)) as Record<string, unknown>;
    delete old.stamps;
    old.patches = ['firstHike', 'fiveBiomes'];
    old.record = { ...pass.record, biomes: BIOME_IDS.slice(0, 5) };
    const raw = { passVersion: 5, passes: [old], last: pass.id };
    const storage = memoryStorage({ [PASSES_KEY]: JSON.stringify(raw) });
    const read = readPasses(storage, NOW).list.passes[0]!;
    expect(read).not.toHaveProperty('patches');
    expect(read.stamps.tier.biomePassport).toBe(2);
    expect(read.stamps.uncollected).toEqual(['biomePassport:1', 'biomePassport:2']);
    expect(read.stamps.fresh).toBeUndefined();
    // Saved and read again: the same, not counted twice.
    const again = readPasses(
      memoryStorage({ [PASSES_KEY]: JSON.stringify({ ...raw, passVersion: 6, passes: [read] }) }),
      NOW,
    ).list.passes[0]!;
    expect(again.stamps).toEqual(read.stamps);
  });

  it('a hike’s end earns its stamps for the window, once', () => {
    const game = fixtureGame();
    let pass = recordStart(pass0(), 0, game, NOW);
    const ended = over(game, true);
    pass = recordEnd(pass, 0, ended, NOW);
    // A summit with no injuries on Medium: Not a Scratch I and II.
    expect(pass.stamps.tier.notAScratch).toBe(2);
    expect(pass.stamps.fresh).toEqual(
      expect.arrayContaining([
        { id: 'notAScratch', tier: 1 },
        { id: 'notAScratch', tier: 2 },
      ]),
    );
    expect(pass.record.pastHikes[0]?.stamps?.ladder).toEqual({ any: 1, medium: 1, hard: 0 });
    expect(recordEnd(pass, 0, ended, NOW)).toBe(pass);
  });
});

describe('46 test 6: the old autosave moves into the first pass’s Slot 1', () => {
  const old = fixtureGame({ seed: 77 });

  it('goes to the first pass’s Slot 1, and the old key is removed', () => {
    const storage = memoryStorage({ [AUTOSAVE_KEY]: serialize(old) });
    const { passes, game } = storeOn(storage);
    expect(passes.getSnapshot().waiting).toBe(true);
    const a = passes.make(input('Wyatt'));
    if (!a.ok) throw new Error('no pass');
    expect(storage.data.has(AUTOSAVE_KEY)).toBe(false);
    expect(passes.getSnapshot().waiting).toBe(false);
    expect(a.pass.slots[0]).toMatchObject({ seed: 77, over: false, started: NOW });
    expect(a.pass.record.hikes).toBe(1);
    expect(a.pass.lastSlot).toBe(0);
    game.open(a.pass.id, 0);
    expect(game.getState()?.seed).toBe(77);
    // The second pass gets nothing.
    const b = passes.make(input('Mom'));
    expect(b.ok && b.pass.slots).toEqual([null, null, null]);
  });

  it('keeps the old key when the write is refused, and tries again with the next pass', () => {
    const storage = memoryStorage({ [AUTOSAVE_KEY]: serialize(old) });
    storage.refuseOnce('hike-in-the-woods/slot/');
    const { passes } = storeOn(storage);
    const a = passes.make(input('Wyatt'));
    expect(a.ok && a.pass.slots[0]).toBeNull();
    expect(storage.data.get(AUTOSAVE_KEY)).toBe(serialize(old));
    expect(passes.getSnapshot().waiting).toBe(true);
    const b = passes.make(input('Mom'));
    expect(b.ok && b.pass.slots[0]).toMatchObject({ seed: 77 });
    expect(storage.data.has(AUTOSAVE_KEY)).toBe(false);
  });

  it('does nothing with no old save', () => {
    const { storage, passes } = storeOn();
    expect(passes.getSnapshot().waiting).toBe(false);
    const a = passes.make(input('Wyatt'));
    expect(a.ok && a.pass.slots).toEqual([null, null, null]);
    expect(a.ok && a.pass.record.hikes).toBe(0);
    expect([...storage.data.keys()]).toEqual([PASSES_KEY]);
  });

  it('leaves an unreadable old save alone', () => {
    const storage = memoryStorage({ [AUTOSAVE_KEY]: '{oops' });
    const { passes } = storeOn(storage);
    expect(passes.getSnapshot().waiting).toBe(false);
    passes.make(input('Wyatt'));
    expect(storage.data.get(AUTOSAVE_KEY)).toBe('{oops');
  });

  it('a finished old hike is recorded as it moves (Claude’s call)', () => {
    const storage = memoryStorage({ [AUTOSAVE_KEY]: serialize(over(old, true)) });
    const { passes } = storeOn(storage);
    const a = passes.make(input('Wyatt'));
    expect(a.ok && a.pass.record).toMatchObject({ hikes: 1, finished: 1, summits: 1 });
    expect(a.ok && a.pass.slots[0]).toMatchObject({ over: true, recorded: true });
  });
});

describe('46 test 7: a broken passes list', () => {
  it('is kept under passes-broken-<date>, and the game starts with none', () => {
    const storage = memoryStorage({ [PASSES_KEY]: '{"passVersion":1,"passes":[' });
    const read = readPasses(storage, NOW);
    expect(read).toEqual({ list: emptyPassList(), broken: true, fresh: false });
    expect(storage.data.get(brokenKey('2026-12-03'))).toBe('{"passVersion":1,"passes":[');
    const { passes } = storeOn(memoryStorage({ [PASSES_KEY]: 'not json' }));
    expect(passes.getSnapshot()).toMatchObject({ broken: true, active: null });
    expect(passes.getSnapshot().list.passes).toEqual([]);
  });

  it('a list from an unknown version is kept the same way', () => {
    const storage = memoryStorage({ [PASSES_KEY]: '{"passVersion":9,"passes":[]}' });
    expect(readPasses(storage, NOW).broken).toBe(true);
    expect(storage.data.has(brokenKey('2026-12-03'))).toBe(true);
  });

  it('a stored pass missing newer fields is filled in, not thrown away', () => {
    const { list } = made(emptyPassList(), 'Wyatt');
    const raw = JSON.parse(JSON.stringify(list)) as { passes: Record<string, unknown>[] };
    delete raw.passes[0]!.stamps;
    delete raw.passes[0]!.record;
    const read = readPasses(memoryStorage({ [PASSES_KEY]: JSON.stringify(raw) }), NOW);
    expect(read.broken).toBe(false);
    expect(read.list.passes[0]).toMatchObject({
      name: 'Wyatt',
      stamps: { uncollected: [] },
      record: { hikes: 0 },
    });
  });

  it('74 section 1.1: a pass that last picked Chosen opens How Do You Take Turns? on Normal', () => {
    const { list } = made(emptyPassList(), 'Wyatt');
    const raw = JSON.parse(JSON.stringify(list)) as {
      passes: { record: Record<string, unknown> }[];
    };
    raw.passes[0]!.record.lastCoopOrder = 'chosen';
    const read = readPasses(memoryStorage({ [PASSES_KEY]: JSON.stringify(raw) }), NOW);
    expect(read.list.passes[0]!.record.lastCoopOrder).toBe('normal');
    raw.passes[0]!.record.lastCoopOrder = 'serpentine';
    const kept = readPasses(memoryStorage({ [PASSES_KEY]: JSON.stringify(raw) }), NOW);
    expect(kept.list.passes[0]!.record.lastCoopOrder).toBe('serpentine');
  });
});

describe('46 section 3.4: HIKERS n / N', () => {
  it('counts the hikers a pass can pick out of every hiker (the ten, and its unlocks: 49, 55)', () => {
    const { n, total } = passHikers({ record: { unlocked: [] } });
    expect(total).toBe(ROSTER.length);
    expect(n).toBe(10);
    expect(passHikers({ record: { unlocked: ['duke', 'scarlet'] } }).n).toBe(12);
    expect(passHikers({ record: { unlocked: ['lelf'] } }).n).toBe(11);
    // A WIP hiker in the list doesn't count (nobody is since Dec 22, 85).
    const undo = makeWip('lelf');
    expect(passHikers({ record: { unlocked: ['lelf'] } }).n).toBe(10);
    undo();
  });
});

describe('47 section 15.3: deleting a trail slot', () => {
  it('empties the slot and its save; the other slots and the record stay', () => {
    const { storage, passes, game } = storeOn();
    const a = passes.make(input('Wyatt'));
    if (!a.ok) throw new Error('no pass');
    game.open(a.pass.id, 0);
    game.newGame(fixtureGame({ seed: 11 }));
    game.open(a.pass.id, 1);
    game.newGame(fixtureGame({ seed: 22 }));
    const before = passes.getSnapshot().list.passes[0]!;
    expect(before.slots[1]).not.toBeNull();
    expect(before.lastSlot).toBe(1);
    expect(before.record.hikes).toBe(2);

    game.close();
    passes.clearSlot(a.pass.id, 1);
    const after = passes.getSnapshot().list.passes[0]!;
    expect(storage.data.has(slotKey(a.pass.id, 1))).toBe(false);
    expect(passes.peekSlot(a.pass.id, 1)).toEqual({ ok: false, reason: 'empty' });
    expect(after.slots[1]).toBeNull();
    // Slot 1 and the record are untouched; the pass forgets the deleted slot was last played.
    expect(storage.data.has(slotKey(a.pass.id, 0))).toBe(true);
    expect(after.slots[0]).toEqual(before.slots[0]);
    expect(after.record).toEqual(before.record);
    expect(after.lastSlot).toBeNull();
    // It's saved: a fresh read sees the same.
    const reread = readPasses(storage, NOW);
    expect(reread.list.passes[0]?.slots[1]).toBeNull();
  });

  it('deleting another slot keeps the last played', () => {
    const { passes, game } = storeOn();
    const a = passes.make(input('Wyatt'));
    if (!a.ok) throw new Error('no pass');
    game.open(a.pass.id, 0);
    game.newGame(fixtureGame({ seed: 11 }));
    game.open(a.pass.id, 2);
    game.newGame(fixtureGame({ seed: 33 }));
    passes.clearSlot(a.pass.id, 0);
    expect(passes.getSnapshot().list.passes[0]!.lastSlot).toBe(2);
  });
});
