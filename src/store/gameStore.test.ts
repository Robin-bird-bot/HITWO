import { describe, expect, it, vi } from 'vitest';
import { serialize } from '../engine';
import { fixtureGame } from '../engine/test/fixtures';
import { browserStorage, type StorageLike } from './autosave';
import { createGameStore } from './gameStore';
import { slotKey } from './passes';

/** The slot the tests play in (46-menu-and-trail-passes.md, section 3.2). */
const PASS = 'p_test000000';
const KEY = slotKey(PASS, 0);

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: StorageLike & { writes: number } = {
    writes: 0,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      storage.writes += 1;
      data.set(key, value);
    },
    removeItem: (key) => void data.delete(key),
  };
  return storage;
}

const throwingStorage: StorageLike = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

const MOVE = { type: 'move', hikerId: 'ash', toTileId: 'L' } as const;

describe('game store', () => {
  it('starts with no slot open, and an empty slot opens empty', () => {
    const store = createGameStore({ storage: memoryStorage() });
    expect(store.getState()).toBeNull();
    expect(store.where()).toBeNull();
    store.open(PASS, 0);
    expect(store.where()).toEqual({ passId: PASS, slot: 0 });
    expect(store.getState()).toBeNull();
    expect(store.loadProblem).toBeNull();
    expect(store.dispatch(MOVE)).toEqual({ ok: false, reason: 'There’s no hike in progress.' });
  });

  it('saves to the open slot after a new game and after every action, and loads it on open', () => {
    const storage = memoryStorage();
    const store = createGameStore({ storage });
    store.open(PASS, 0);
    store.newGame(fixtureGame());
    expect(storage.writes).toBe(1);
    expect(store.dispatch(MOVE)).toEqual({ ok: true });
    expect(storage.writes).toBe(2);

    const reopened = createGameStore({ storage });
    reopened.open(PASS, 0);
    expect(reopened.getState()).toEqual(store.getState());
    expect(reopened.getState()?.hikers[0]?.tileId).toBe('L');
  });

  it('returns the reason for an action that isn’t allowed, and changes nothing', () => {
    const storage = memoryStorage();
    const store = createGameStore({ storage });
    store.open(PASS, 0);
    store.newGame(fixtureGame());
    const before = store.getState();
    const result = store.dispatch({ type: 'move', hikerId: 'ash', toTileId: 'C' });
    expect(result).toEqual({ ok: false, reason: 'That tile isn’t connected to this one.' });
    expect(store.getState()).toBe(before);
    expect(storage.writes).toBe(1);
  });

  it('tells subscribers about each change', () => {
    const store = createGameStore({ storage: memoryStorage() });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.open(PASS, 0);
    store.newGame(fixtureGame());
    store.dispatch(MOVE);
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    store.dispatch({ type: 'endPhase' });
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('opens a corrupt slot save without crashing, and says why', () => {
    const store = createGameStore({ storage: memoryStorage({ [KEY]: '{oops' }) });
    store.open(PASS, 0);
    expect(store.getState()).toBeNull();
    expect(store.loadProblem).toBe('corrupt');
    store.close();
    expect(store.loadProblem).toBeNull();
  });

  it('opens a save from a newer version as one that can’t be played', () => {
    const newer = serialize({ ...fixtureGame(), saveVersion: 999 });
    const store = createGameStore({ storage: memoryStorage({ [KEY]: newer }) });
    store.open(PASS, 0);
    expect(store.getState()).toBeNull();
    expect(store.loadProblem).toBe('tooNew');
  });

  it('tells the pass store when a slot opens, a hike starts and an action changes it', () => {
    const opened = vi.fn();
    const started = vi.fn();
    const changed = vi.fn();
    const store = createGameStore({
      storage: memoryStorage(),
      hooks: { opened, started, changed },
    });
    store.open(PASS, 2);
    expect(opened).toHaveBeenCalledWith({ passId: PASS, slot: 2 }, null);
    store.newGame(fixtureGame());
    expect(started).toHaveBeenCalledTimes(1);
    store.dispatch(MOVE);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed.mock.calls[0]?.[1]).toBe(store.getState());
  });

  it('keeps playing when the browser refuses storage', () => {
    const store = createGameStore({ storage: throwingStorage });
    store.open(PASS, 0);
    store.newGame(fixtureGame());
    expect(store.lastSaveFailed()).toBe(true);
    expect(store.dispatch(MOVE)).toEqual({ ok: true });
    expect(store.getState()?.hikers[0]?.tileId).toBe('L');
  });

  it('works with no storage at all', () => {
    expect(browserStorage()).toBeUndefined(); // Node has no window.localStorage
    const store = createGameStore({ storage: undefined });
    store.open(PASS, 0);
    store.newGame(fixtureGame());
    expect(store.dispatch(MOVE)).toEqual({ ok: true });
    // With no slot open, a game plays without saving.
    const loose = createGameStore({ storage: memoryStorage() });
    loose.newGame(fixtureGame());
    expect(loose.lastSaveFailed()).toBe(true);
    expect(loose.dispatch(MOVE)).toEqual({ ok: true });
  });
});
