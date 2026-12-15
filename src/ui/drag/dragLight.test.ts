/**
 * A lighter drag (69-hiker-select-tap-and-drag.md, sections 3 and 4): the
 * spots' boxes read once per drag on Hiker Select (spied on stand-in
 * elements), the ghost moved by `transform` at most once a frame, and drag
 * sources that don't re-render as a drag goes on. The hike's own drags still
 * look at the page as before.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Box } from '../app/fromScreen';
import { boxOf } from '../app/fromScreen';
import gameScreenSource from '../game/GameScreen.tsx?raw';
import selectSource from '../select/HikerSelect.tsx?raw';
import { PointerStore, trackPointer, type DragPayload, type DropTarget } from './drag';
import dragSource from './drag.ts?raw';
import { spotCache, type SpotEl, type SpotPage } from './spotCache';

type Spot = SpotEl & { getBoundingClientRect: ReturnType<typeof vi.fn>; kids: Spot[] };

/** A stand-in drop spot: its box (screen px), with a spy on reading it. */
function spot(
  id: string,
  arg: string | undefined,
  left: number,
  top: number,
  w: number,
  h: number,
  exact = false,
): Spot {
  const kids: Spot[] = [];
  const el: Spot = {
    dataset: { dropId: id, ...(arg ? { dropArg: arg } : {}), ...(exact ? { dropExact: '' } : {}) },
    kids,
    contains: (other: unknown) => other === el || kids.some((k) => k.contains(other)),
    getBoundingClientRect: vi.fn(() => ({
      left,
      top,
      right: left + w,
      bottom: top + h,
      width: w,
      height: h,
    })),
  };
  return el;
}

/** Hiker Select's: the screen ('away'), and four spots in it. */
function selectPage() {
  const screen = spot('away', undefined, 0, 0, 1600, 1000);
  const spots = [0, 1, 2, 3].map((i) => spot('spot', String(i), 41 + i * 380, 100, 250, 350));
  screen.kids.push(...spots);
  let top: unknown = null;
  const page: SpotPage<Spot> = {
    spots: () => [screen, ...spots],
    box: (el) => boxOf(el as unknown as Element) as Box,
    top: () => top,
  };
  return { screen, spots, page, cover: (el: unknown) => (top = el) };
}

const pick = (spotAt: number | null): DragPayload => ({
  kind: 'pick',
  hikerId: 'finn',
  spot: spotAt,
});
const targets = new Map<string, DropTarget>([
  ['spot', { accepts: (p, arg) => p.kind === 'pick' && arg !== '3', onDrop: () => {} }],
  ['away', { accepts: (p) => p.kind === 'pick' && p.spot !== null, onDrop: () => {} }],
]);

describe('the spots’ boxes are read once per drag (69, section 3)', () => {
  it('20 moves over the spots: each box read once', () => {
    const { screen, spots, page } = selectPage();
    const cache = spotCache(page);
    for (let i = 0; i < 20; i++) {
      cache.at(60 + i * 60, 200, pick(null), targets);
      cache.at(60 + i * 60, 200, pick(null), targets, true);
    }
    for (const el of [screen, ...spots]) expect(el.getBoundingClientRect).toHaveBeenCalledTimes(1);
  });

  it('a scroll or a resize reads them again, once', () => {
    const { spots, page } = selectPage();
    const cache = spotCache(page);
    cache.at(100, 200, pick(null), targets);
    cache.dirty();
    for (let i = 0; i < 5; i++) cache.at(100, 200, pick(null), targets);
    expect(spots[0]!.getBoundingClientRect).toHaveBeenCalledTimes(2);
  });

  it('finds the same spots as before: the innermost that takes it, else the one around it', () => {
    const { page } = selectPage();
    const cache = spotCache(page);
    // Over spot 2.
    expect(cache.at(41 + 2 * 380 + 100, 250, pick(null), targets)).toEqual({
      id: 'spot',
      arg: '2',
    });
    // Spot 3 won't take it: from the list, nothing; from a spot, out of the party ('away').
    const over3 = 41 + 3 * 380 + 100;
    expect(cache.at(over3, 250, pick(null), targets)).toBeNull();
    expect(cache.at(over3, 250, pick(1), targets)).toEqual({ id: 'away' });
    // Over the list: out of the party, only from a spot.
    expect(cache.at(800, 700, pick(0), targets)).toEqual({ id: 'away' });
    expect(cache.at(800, 700, pick(null), targets)).toBeNull();
  });

  it('in Phone mode, a spot reaches a little further than it’s drawn, unless covered', () => {
    const { page, spots, cover } = selectPage();
    const cache = spotCache(page);
    // 6 px below spot 0, from the list: nothing under it, so the nearest spot.
    expect(cache.at(100, 456, pick(null), targets)).toBeNull();
    expect(cache.at(100, 456, pick(null), targets, true)).toEqual({ id: 'spot', arg: '0' });
    // Something else on top there: not that spot.
    cover({});
    expect(cache.at(100, 456, pick(null), targets, true)).toBeNull();
    cover(spots[0]);
    expect(cache.at(100, 456, pick(null), targets, true)).toEqual({ id: 'spot', arg: '0' });
  });

  it('an "exact" spot counts only where nothing covers it', () => {
    const map = spot('map', undefined, 0, 0, 500, 500, true);
    let top: unknown = map;
    const cache = spotCache({
      spots: () => [map],
      box: (el) => boxOf(el as never),
      top: () => top,
    });
    const any = new Map<string, DropTarget>([['map', { accepts: () => true, onDrop: () => {} }]]);
    expect(cache.at(10, 10, pick(null), any)).toEqual({ id: 'map' });
    top = {};
    expect(cache.at(10, 10, pick(null), any)).toBeNull();
  });

  it('only Hiker Select caches them; the hike’s drags look at the page as before', () => {
    expect(selectSource).toMatch(/<DragLayer cacheSpots /);
    expect(gameScreenSource).toMatch(/<DragLayer onDragChange=\{onDragChange\}>/);
  });
});

describe('the ghost moves by transform, at most once a frame (69, section 3)', () => {
  it('20 moves in one frame: one write; each frame after: one more', () => {
    const pointer = new PointerStore();
    pointer.set({ x: 10, y: 20 });
    let transform = '';
    const set = vi.fn((v: string) => (transform = v));
    const el = {
      style: {
        get transform() {
          return transform;
        },
        set transform(v: string) {
          set(v);
        },
      },
    };
    let frames: (() => void)[] = [];
    const stop = trackPointer(
      el,
      pointer,
      (cb) => frames.push(cb),
      () => undefined,
    );
    // Where it is now, at once.
    expect(el.style.transform).toBe('translate3d(10px, 20px, 0)');
    set.mockClear();
    for (let i = 0; i < 20; i++) pointer.set({ x: 10 + i, y: 20 + i });
    expect(frames).toHaveLength(1);
    const run = frames;
    frames = [];
    run.forEach((cb) => cb());
    expect(set).toHaveBeenCalledTimes(1);
    expect(el.style.transform).toBe('translate3d(29px, 39px, 0)');
    stop();
    pointer.set({ x: 0, y: 0 });
    expect(frames).toHaveLength(0);
  });

  it('drag sources and the ghost read a context that never changes as the drag goes on', () => {
    const useDrag = dragSource.slice(dragSource.indexOf('export function useDrag('));
    expect(useDrag.slice(0, useDrag.indexOf('return {'))).toContain('useContext(DragApiContext)');
    expect(dragSource).toMatch(
      /useDragPointerStore = \(\): PointerStore \| null =>\s*useContext\(DragApiContext\)/,
    );
  });

  it('the list’s groups and cards don’t draw again as the drag moves from spot to spot', () => {
    expect(selectSource).toMatch(/const Group = memo\(function Group\(/);
    expect(selectSource).toMatch(/const ListCard = memo\(function ListCard\(/);
    // Only the dragged card's group hears about the drag.
    expect(selectSource).toContain(
      'dragged={picking?.spot === null && picking.copy === group.key ? picking : null}',
    );
    // A row looks at its arrows when its cards change, not on every render.
    expect(selectSource).toContain('useLayoutEffect(update, [update, count]);');
  });
});
