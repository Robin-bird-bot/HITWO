/**
 * Panning doesn't redo the game's lists (68-hike-lag-and-crashes.md,
 * section 2): the action lists are worked out once per game state and
 * selection, and a pan only moves the live camera (no new state, no new
 * pick), so asking again after it is free. And the map's drag, pinch and
 * wheel move only the live camera: the game screen's state hears of it at
 * the gesture's end.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../panels/hikerInfo', async (importOriginal) => {
  const real = await importOriginal<typeof import('../panels/hikerInfo')>();
  return {
    ...real,
    groupActionStates: vi.fn(real.groupActionStates),
    simpleActions: vi.fn(real.simpleActions),
  };
});

import { STARTING_PARTY } from '../../content/characters';
import { createGame } from '../../engine';
import { wheelActionsFor } from '../game/wheel';
import { actionGridFor, lastCall, simpleActionsFor } from '../panels/actionLists';
import { groupActionStates, simpleActions } from '../panels/hikerInfo';
import { createCameraStore, panCamera, pinchCamera, zoomCamera } from './cameraStore';
import { focusOn, mapBounds } from './mapLayout';
import mapViewSource from './MapView.tsx?raw';
import gameScreenSource from '../game/GameScreen.tsx?raw';

describe('a pan doesn’t redo the action lists', () => {
  const state = createGame({ seed: 21, hikers: STARTING_PARTY });
  const hiker = state.hikers[0]!;
  const group: readonly string[] = [];
  const bounds = mapBounds(state.section);

  it('works out the turn panel’s, Simple mode’s and the wheel’s lists once', () => {
    const grid = vi.mocked(groupActionStates);
    const simple = vi.mocked(simpleActions);
    grid.mockClear();
    simple.mockClear();

    const first = {
      grid: actionGridFor(state, hiker, group),
      simple: simpleActionsFor(state, hiker, group),
      wheel: wheelActionsFor(state, hiker, group),
    };
    // The turn panel and the wheel each ask the engine once; Simple mode once.
    expect(grid).toHaveBeenCalledTimes(2);
    expect(simple).toHaveBeenCalledTimes(1);

    // A drag, a pinch and the wheel: the live camera moves, the game doesn't.
    const store = createCameraStore(focusOn({ x: 0, y: 0 }, 1, bounds));
    for (let i = 0; i < 60; i++) panCamera(store, 7, -3, bounds);
    pinchCamera(store, { factor: 1.1, at: { x: 700, y: 500 }, dx: 4, dy: 4 }, bounds);
    zoomCamera(store, 1.25, { x: 700, y: 500 }, bounds);
    store.commit();

    // The screen renders again at the gesture's end, with the same state and pick.
    const again = {
      grid: actionGridFor(state, hiker, group),
      simple: simpleActionsFor(state, hiker, group),
      wheel: wheelActionsFor(state, hiker, group),
    };
    expect(grid).toHaveBeenCalledTimes(2);
    expect(simple).toHaveBeenCalledTimes(1);
    // The very same lists, so the memoised panels see nothing new.
    expect(again.grid).toBe(first.grid);
    expect(again.simple).toBe(first.simple);
    expect(again.wheel).toBe(first.wheel);
  });

  it('a new game state, or another hiker, works them out again', () => {
    const grid = vi.mocked(groupActionStates);
    grid.mockClear();
    actionGridFor(state, hiker, group);
    const next = { ...state };
    actionGridFor(next, hiker, group);
    expect(grid).toHaveBeenCalledTimes(1);
    const other = state.hikers[1]!;
    actionGridFor(next, other, group);
    expect(grid).toHaveBeenCalledTimes(2);
    actionGridFor(next, other, group);
    expect(grid).toHaveBeenCalledTimes(2);
  });

  it('remembers one answer, by the arguments themselves', () => {
    const fn = vi.fn((a: object, b?: number) => ({ a, b }));
    const once = lastCall(fn);
    const a = {};
    expect(once(a, 1)).toBe(once(a, 1));
    expect(fn).toHaveBeenCalledTimes(1);
    once({}, 1);
    once(a);
    expect(fn).toHaveBeenCalledTimes(3);
  });
});

/** The body of the arrow function that starts at `head`, up to its closing brace. */
const bodyOf = (source: string, head: string): string => {
  const at = source.indexOf(head);
  expect(at, head).toBeGreaterThan(-1);
  const open = source.indexOf('{', at + head.length - 1);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(open, i + 1);
  }
  throw new Error(`No end for ${head}`);
};

describe('the map’s gestures move only the live camera', () => {
  it('a drag or pinch doesn’t set the screen’s camera while the fingers move', () => {
    const move = bodyOf(mapViewSource, 'const move = (ev: PointerEvent) => {');
    expect(move).not.toContain('setCamera(');
    expect(move).toContain('panCamera(');
    expect(move).toContain('pinchCamera(');
  });

  it('nor does the wheel, until it has been quiet a moment', () => {
    const wheel = bodyOf(mapViewSource, 'const onWheel = (e: WheelEvent) => {');
    expect(wheel).not.toContain('setCamera(');
    expect(wheel).toContain('zoomCamera(');
    expect(wheel).toContain('panCamera(');
    // The gesture's end: the store hears it's over, then commit (74, section 5.2).
    expect(wheel).toMatch(/setTimeout\(endGesture, MAP_STYLE\.camera\.commitMs\)/);
    expect(bodyOf(mapViewSource, 'const endGesture = useStableCallback(() => {')).toMatch(
      /store\.gesture\(false\);\s*commit\(\);/,
    );
  });

  it('the screen’s camera is set in one place: the gesture’s end', () => {
    // Calls, not the prop's type (`setCamera(cam: Camera): void`).
    const calls = mapViewSource.match(/setCamera\((?!cam: )/g) ?? [];
    expect(calls).toHaveLength(1);
    expect(bodyOf(mapViewSource, 'const commit = useStableCallback(() => {')).toContain(
      'setCamera(cam)',
    );
    // The lifted finger ends it, or its fling's end (and so does the next touch, if a pointerup
    // got lost).
    const stop = bodyOf(mapViewSource, 'const stop = (andCommit = true, lifted = false) => {');
    expect(stop).toContain('endGesture()');
    expect(stop).toMatch(/flingCamera\([^]*endGesture\(\);/);
  });

  it('the game screen hands the map its store, and its lists come from the caches', () => {
    expect(gameScreenSource).toMatch(/<MapView\s+store=\{cameraStore\}/);
    expect(gameScreenSource).toContain('wheelActionsFor(state, selected, group)');
    expect(gameScreenSource).not.toMatch(/[^.]wheelActions\(/);
  });
});
