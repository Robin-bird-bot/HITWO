/**
 * The hike's phone drawers as a state (70-phone-hike.md, sections 4–7 and
 * 11): one at a time; ✕, a swipe, a tap on the map or a window closes it;
 * the strip's taps and long-presses; the grid look's bag; the swipe's [60];
 * and a tutorial step that points inside the bag drawer opening it (section 12).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { setStepTargets, stepTargets } from '../tutorial/stepTargets';
import {
  drawerStep,
  inBagDrawer,
  NO_DRAWER,
  swipeCloses,
  tutorialDrawer,
  type DrawerEvent,
  type DrawerState,
} from './drawers';

const run = (s: DrawerState, ...events: DrawerEvent[]) => events.reduce(drawerStep, s);

describe('which drawer is open', () => {
  it('a button opens its drawer, and closes it again', () => {
    const bag = drawerStep(NO_DRAWER, { kind: 'toggle', drawer: 'bag' });
    expect(bag).toEqual({ open: 'bag', detailsOf: null });
    expect(drawerStep(bag, { kind: 'toggle', drawer: 'bag' })).toEqual(NO_DRAWER);
  });

  it('one at a time: opening another closes the first', () => {
    const s = run(NO_DRAWER, { kind: 'toggle', drawer: 'bag' }, { kind: 'toggle', drawer: 'log' });
    expect(s).toEqual({ open: 'log', detailsOf: null });
    expect(run(s, { kind: 'stripHold', hikerId: 'ash' })).toEqual({
      open: 'details',
      detailsOf: 'ash',
    });
    expect(
      run(s, { kind: 'stripHold', hikerId: 'ash' }, { kind: 'toggle', drawer: 'menu' }),
    ).toEqual({ open: 'menu', detailsOf: null });
  });

  it('✕ or a swipe, a tap on the map, or a window opening closes it', () => {
    for (const kind of ['close', 'away'] as const) {
      expect(run(NO_DRAWER, { kind: 'toggle', drawer: 'menu' }, { kind })).toEqual(NO_DRAWER);
      expect(run(NO_DRAWER, { kind: 'stripHold', hikerId: 'ash' }, { kind })).toEqual(NO_DRAWER);
    }
    // Nothing open: nothing changes (the same state back).
    expect(drawerStep(NO_DRAWER, { kind: 'away' })).toBe(NO_DRAWER);
  });
});

describe('the strip (section 4)', () => {
  it('a tap on another hiker only selects (the drawer stays shut)', () => {
    expect(drawerStep(NO_DRAWER, { kind: 'stripTap', hikerId: 'birch', selectedId: 'ash' })).toBe(
      NO_DRAWER,
    );
  });

  it('a tap on the selected hiker opens their details', () => {
    expect(drawerStep(NO_DRAWER, { kind: 'stripTap', hikerId: 'ash', selectedId: 'ash' })).toEqual({
      open: 'details',
      detailsOf: 'ash',
    });
  });

  it('a long-press on anyone opens their details', () => {
    expect(drawerStep(NO_DRAWER, { kind: 'stripHold', hikerId: 'cedar' })).toEqual({
      open: 'details',
      detailsOf: 'cedar',
    });
  });

  it('while the details are open, a tap on another tile shows them; on the same one, closes', () => {
    const open = drawerStep(NO_DRAWER, { kind: 'stripHold', hikerId: 'ash' });
    expect(drawerStep(open, { kind: 'stripTap', hikerId: 'birch', selectedId: 'ash' })).toEqual({
      open: 'details',
      detailsOf: 'birch',
    });
    expect(drawerStep(open, { kind: 'stripTap', hikerId: 'ash', selectedId: 'ash' })).toEqual(
      NO_DRAWER,
    );
  });

  it('a tap on the strip with the bag or log open opens nothing new unless it’s the selected hiker', () => {
    const bag = drawerStep(NO_DRAWER, { kind: 'toggle', drawer: 'bag' });
    expect(drawerStep(bag, { kind: 'stripTap', hikerId: 'birch', selectedId: 'ash' })).toBe(bag);
    expect(drawerStep(bag, { kind: 'stripTap', hikerId: 'ash', selectedId: 'ash' })).toEqual({
      open: 'details',
      detailsOf: 'ash',
    });
  });
});

describe('the grid look (section 5)', () => {
  it('selecting a hiker opens the bag drawer', () => {
    expect(drawerStep(NO_DRAWER, { kind: 'selected', hikerId: 'ash', grid: true })).toEqual({
      open: 'bag',
      detailsOf: null,
    });
  });

  it('not with the wheel, not with no one selected, and not over the details', () => {
    expect(drawerStep(NO_DRAWER, { kind: 'selected', hikerId: 'ash', grid: false })).toBe(
      NO_DRAWER,
    );
    expect(drawerStep(NO_DRAWER, { kind: 'selected', hikerId: null, grid: true })).toBe(NO_DRAWER);
    const details = drawerStep(NO_DRAWER, { kind: 'stripHold', hikerId: 'birch' });
    expect(drawerStep(details, { kind: 'selected', hikerId: 'birch', grid: true })).toBe(details);
  });
});

describe('the swipe that closes a drawer (sections 5 and 6)', () => {
  it('is [60] px toward its own side', () => {
    expect(BALANCE.phone.hike.drawer.swipePx).toBe(60);
    // From the right: a swipe right.
    expect(swipeCloses('right', 60, 0)).toBe(true);
    expect(swipeCloses('right', 59, 0)).toBe(false);
    expect(swipeCloses('right', -80, 0)).toBe(false);
    // The details, beside the strip: a swipe left.
    expect(swipeCloses('left', -60, 5)).toBe(true);
    expect(swipeCloses('left', 80, 0)).toBe(false);
  });

  it('more across than up or down (a scroll isn’t a swipe)', () => {
    expect(swipeCloses('right', 70, 90)).toBe(false);
    expect(swipeCloses('right', 90, 70)).toBe(true);
    expect(swipeCloses('left', -70, -90)).toBe(false);
  });
});

describe('a tutorial step opens the drawer its target is in (section 12)', () => {
  it('the bag, resources, equipped and trait buttons are in the bag drawer', () => {
    for (const id of ['bag', 'resources', 'equipped', 'trait-buttons']) {
      expect(inBagDrawer(id, false), id).toBe(true);
      expect(inBagDrawer(id, true), id).toBe(true);
      expect(tutorialDrawer([id], false)).toBe('bag');
    }
  });

  it('Abilities and an action’s check only with the grid look (the wheel has them by the token)', () => {
    expect(tutorialDrawer(['abilities'], true)).toBe('bag');
    expect(tutorialDrawer(['confirm'], true)).toBe('bag');
    expect(tutorialDrawer(['abilities'], false)).toBeNull();
    expect(tutorialDrawer(['confirm'], false)).toBeNull();
  });

  it('anything else opens nothing: the strip, the turn card, the map, the wheel', () => {
    expect(tutorialDrawer([], true)).toBeNull();
    expect(
      tutorialDrawer(
        ['party-frames', 'panel-turn', 'map-tools', 'action-wheel', 'frame-ash'],
        true,
      ),
    ).toBeNull();
    // One of several is enough.
    expect(tutorialDrawer(['panel-turn', 'equipped'], false)).toBe('bag');
  });

  it('the overlay’s targets reach the screens, and clear', () => {
    expect(stepTargets()).toEqual([]);
    setStepTargets(['bag', 'resources']);
    expect(stepTargets()).toEqual(['bag', 'resources']);
    const same = stepTargets();
    setStepTargets(['bag', 'resources']);
    expect(stepTargets()).toBe(same);
    setStepTargets([]);
    expect(stepTargets()).toEqual([]);
  });
});
