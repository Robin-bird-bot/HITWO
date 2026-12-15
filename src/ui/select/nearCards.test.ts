/**
 * Hiker Select builds only the list cards near the screen (66-hiker-select-
 * light.md, sections 3 and 8). The watcher goes by the cards' places, not an
 * IntersectionObserver (each row clips its cards at its own edges, so an
 * observer can't see a card one screen along a row): these tests stand in a
 * window and the cards' boxes.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { lockOf } from '../../content/hikerLocks';
import { ROSTER } from '../../content/roster';
import { SHOW_DIFFICULTY } from '../debug/debugFlags';
import { HikerSelect } from './HikerSelect';
import selectSource from './HikerSelect.tsx?raw';
import {
  checkNearCards,
  eagerCard,
  holdNearCards,
  nearCardCounts,
  nearness,
  resetNearCards,
  scheduleNearCheck,
  unwatchNear,
  useNearCard,
  watchNear,
} from './nearCards';
import { HIKER_GROUP, HIKER_ORDER, listHikers, SHOW_LOCKED } from './sorting';

const L = BALANCE.ui.selectLight;
const VIEW = { width: 852, height: 393 };

/** A stand-in window and page: the size, and frames that run when asked. */
function fakeWindow() {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('window', {
    innerWidth: VIEW.width,
    innerHeight: VIEW.height,
    requestAnimationFrame: (cb: FrameRequestCallback) => frames.push(cb),
    addEventListener: () => {},
    removeEventListener: () => {},
    // What the rest of the screen reads from a window while it draws.
    location: { search: '', hash: '', href: 'http://127.0.0.1/' },
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {} });
  return {
    frame: () => {
      for (const cb of frames.splice(0)) cb(0);
    },
  };
}

/** A card's box, `x` screens across and `y` screens down from the window's top left. */
const boxAt = (x: number, y: number) => {
  const left = x * VIEW.width;
  const top = y * VIEW.height;
  return { left, top, right: left + 192, bottom: top + 269 };
};

/** A stand-in card element whose box can move. */
function card(x: number, y: number) {
  let box = boxAt(x, y);
  return {
    el: { getBoundingClientRect: () => box } as unknown as Element,
    move: (nx: number, ny: number) => {
      box = boxAt(nx, ny);
    },
  };
}

/** A list card's place with the hook, drawn once. */
function Probe({ eager, keep }: { eager: boolean; keep: boolean }) {
  const [, built] = useNearCard(eager, keep);
  return createElement('i', { 'data-built': built ? 'yes' : 'no' });
}
const probe = (eager: boolean, keep: boolean) =>
  renderToStaticMarkup(createElement(Probe, { eager, keep }));

afterEach(() => {
  vi.unstubAllGlobals();
  resetNearCards();
});

describe('how far a card is (66, section 3)', () => {
  it('builds within one screen in any direction, and lets go past two', () => {
    expect(L.nearScreens).toBe(1);
    expect(L.keepScreens).toBe(2);
    expect(nearness(boxAt(0, 0), VIEW)).toBe('near');
    expect(nearness(boxAt(1.9, 0), VIEW)).toBe('near'); // along the row, under a screen past the edge
    expect(nearness(boxAt(-1.2, 0), VIEW)).toBe('near');
    expect(nearness(boxAt(0, 1.9), VIEW)).toBe('near'); // down the page
    expect(nearness(boxAt(2.5, 0), VIEW)).toBe('between');
    expect(nearness(boxAt(0, -2.5), VIEW)).toBe('between');
    expect(nearness(boxAt(3.2, 0), VIEW)).toBe('far');
    expect(nearness(boxAt(0, 3.2), VIEW)).toBe('far');
  });
});

describe('the watcher', () => {
  it('a card is empty until near, built when near, and kept until far', () => {
    const { frame } = fakeWindow();
    const c = card(4, 0);
    const set = vi.fn();
    const w = watchNear(c.el, false, set);
    frame();
    expect(set).not.toHaveBeenCalled();
    expect(nearCardCounts()).toEqual({ watched: 1, built: 0 });
    c.move(1.5, 0);
    checkNearCards();
    expect(set).toHaveBeenLastCalledWith(true);
    c.move(2.6, 0); // between one and two screens away: kept
    checkNearCards();
    c.move(0.3, 0); // and back: nothing to do
    checkNearCards();
    expect(set).toHaveBeenCalledTimes(1);
    c.move(0, 3.5); // past two: let go
    checkNearCards();
    expect(set).toHaveBeenLastCalledWith(false);
    expect(set).toHaveBeenCalledTimes(2);
    unwatchNear(w);
    expect(nearCardCounts().watched).toBe(0);
  });

  it('a scroll or a resize asks for one check on the next frame', () => {
    const { frame } = fakeWindow();
    const a = card(0, 0);
    const b = card(0.5, 1);
    const setA = vi.fn();
    const setB = vi.fn();
    watchNear(a.el, false, setA);
    watchNear(b.el, false, setB);
    expect(setA).not.toHaveBeenCalled();
    frame();
    expect(setA).toHaveBeenCalledWith(true);
    expect(setB).toHaveBeenCalledWith(true);
    expect(nearCardCounts()).toEqual({ watched: 2, built: 2 });
  });
});

describe('while a card is dragged (69-hiker-select-tap-and-drag.md, section 3)', () => {
  it('the watcher waits, then checks once when the drag ends', () => {
    const { frame } = fakeWindow();
    const c = card(4, 0);
    const set = vi.fn();
    watchNear(c.el, false, set);
    frame();
    holdNearCards(true);
    c.move(0.5, 0);
    // Scrolls and checks during the drag do nothing.
    scheduleNearCheck();
    checkNearCards();
    frame();
    expect(set).not.toHaveBeenCalled();
    // The drag ends: one check on the next frame.
    holdNearCards(false);
    expect(set).not.toHaveBeenCalled();
    frame();
    expect(set).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenLastCalledWith(true);
  });

  it('Hiker Select holds it from the drag’s start to its end, and lets go when it closes', () => {
    expect(selectSource).toContain(
      'const holdDuringDrag = (drag: DragState | null) => holdNearCards(!!drag);',
    );
    expect(selectSource).toMatch(/<DragLayer [^>]*onDragChange=\{holdDuringDrag\}/);
    expect(selectSource).toContain('useEffect(() => () => holdNearCards(false), []);');
  });
});

describe('cards that are always built', () => {
  it('a far card is empty; dragged, lifted, sweeping, focused or chosen, it is built', () => {
    fakeWindow();
    expect(probe(false, false)).toContain('data-built="no"');
    // HikerSelect's list card passes `keep` while any of these hold.
    expect(probe(false, true)).toContain('data-built="yes"');
  });

  it('the first cards of the first groups are built at once', () => {
    fakeWindow();
    expect(L.eagerCards).toBe(6);
    expect(L.eagerGroups).toBe(2);
    expect(probe(true, false)).toContain('data-built="yes"');
    expect(eagerCard(0, 0)).toBe(true);
    expect(eagerCard(1, 5)).toBe(true);
    expect(eagerCard(1, 6)).toBe(false);
    expect(eagerCard(2, 0)).toBe(false);
  });

  it('with no page at all (a server render), every card is built', () => {
    expect(probe(false, false)).toContain('data-built="yes"');
  });
});

describe('Hiker Select draws empty places for the far cards', () => {
  afterEach(() => {
    SHOW_DIFFICULTY.set('off');
  });

  const screen = (party: (string | null)[] = [null, null, null, null]) =>
    renderToStaticMarkup(
      createElement(HikerSelect, {
        remembered: { party, starts: {} } as never,
        keys: { unlocked: [], dev: true, wallet: null, onUnlock: () => {} },
        onStart: () => {},
        onBack: () => {},
      }),
    );

  it('opening, only the first groups’ first cards are built; the rest are faint outlines', () => {
    fakeWindow();
    SHOW_DIFFICULTY.set('on');
    const html = screen();
    const { groups } = listHikers(ROSTER, {
      order: HIKER_ORDER.get(),
      group: HIKER_GROUP.get(),
      perPath: false,
      showLocked: SHOW_LOCKED.get() === 'on',
      lock: () => 'open',
    });
    const eager = groups.reduce(
      (n, g, i) => n + g.cards.filter((_, at) => eagerCard(i, at)).length,
      0,
    );
    const built = html.match(/data-difficulty="\d+"/g) ?? [];
    const empty = html.match(/data-empty="true"/g) ?? [];
    expect(built).toHaveLength(eager);
    const total = groups.reduce((n, g) => n + g.cards.length, 0);
    expect(built.length + empty.length).toBe(total);
    expect(eager).toBeLessThanOrEqual(L.targets.builtCards);
  });

  it('a chosen hiker’s card is built wherever it is in the list', () => {
    fakeWindow();
    const opening = screen().match(/data-empty="true"/g) ?? [];
    const { groups } = listHikers(ROSTER, {
      order: HIKER_ORDER.get(),
      group: HIKER_GROUP.get(),
      perPath: false,
      showLocked: SHOW_LOCKED.get() === 'on',
      lock: () => 'open',
    });
    // The last hiker in the list who can be chosen; a hiker can be in more than one row, and each
    // of their cards is built.
    const id = groups
      .flatMap((g) => g.cards)
      .map((e) => e.hiker.id)
      .filter((h) => lockOf(h, [], true) === 'open')
      .at(-1)!;
    const farCards = groups.reduce(
      (n, g, i) => n + g.cards.filter((e, at) => e.hiker.id === id && !eagerCard(i, at)).length,
      0,
    );
    expect(farCards).toBeGreaterThan(0);
    const html = screen([id, null, null, null]);
    expect(html.match(/data-empty="true"/g) ?? []).toHaveLength(opening.length - farCards);
  });
});
