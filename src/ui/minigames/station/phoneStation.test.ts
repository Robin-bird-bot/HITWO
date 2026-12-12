/**
 * Abandoned Ranger Station on a phone (60-phone-controls.md, section 8.2):
 * the sticks walk, run and look, and SEARCH's word is what E does there;
 * Bountiful Ranger Station's sticks and SEARCH as well.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import {
  hide,
  newCreepy,
  tick,
  walkTo,
  type CreepyState,
} from '../../../minigames/creepyStation/logic';
import {
  newAbandoned,
  tick as abandonedTick,
  type AbandonedState,
} from '../../../minigames/abandonedStation/logic';
import {
  BOUNTIFUL_HINT,
  bountifulButton,
  bountifulSticks,
  creepyButton,
  creepyPress,
  creepySticks,
  lookAngle,
  PHONE_BOUNTIFUL,
} from './phoneStation';

const ST = BALANCE.minigames.station;
const STILL = { x: 0, y: 0, full: false };

/** A fresh station with no bears, and only these pieces of furniture. */
function station(only?: (s: CreepyState) => CreepyState['plan']['furniture']): CreepyState {
  const s = newCreepy({ tier: 5 }, ['a'], 3);
  return { ...s, bears: [], plan: only ? { ...s.plan, furniture: only(s) } : s.plan };
}

/** The middle of a free cell beside a piece. */
function beside(s: CreepyState, f: { x: number; y: number }) {
  const c = [
    { x: f.x - 1, y: f.y },
    { x: f.x + 1, y: f.y },
    { x: f.x, y: f.y - 1 },
    { x: f.x, y: f.y + 1 },
  ].find((n) => !s.solid.has(n.y * s.plan.cols + n.x))!;
  return { x: c.x + 0.5, y: c.y + 0.5 };
}

describe('the station’s SEARCH button by what’s near (section 8.2)', () => {
  it('HIDE beside a locker or barrel, SEARCH beside furniture not searched, GET OUT while hiding', () => {
    const base = station();
    const spot = base.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
    let s = station(() => [spot]);
    s = { ...s, pos: beside(s, spot) };
    expect(creepyButton(s)).toEqual({ word: 'HIDE', lit: true });
    s = creepyPress(s);
    expect(s.hidden).toBe(spot.id);
    expect(creepyButton(s)).toEqual({ word: 'GET OUT', lit: true });
    expect(creepyPress(s).hidden).toBeNull();

    const box = base.plan.furniture.find((f) => f.kind !== 'locker' && f.kind !== 'barrel')!;
    let b = station(() => [box]);
    b = { ...b, pos: beside(b, box) };
    expect(creepyButton(b)).toEqual({ word: 'SEARCH', lit: true });
    expect(creepyPress(b).searching?.id).toBe(box.id);
    // Searched already: nothing to do here, the button goes dark.
    expect(creepyButton({ ...b, searched: [box.id] })).toEqual({ word: 'SEARCH', lit: false });
  });

  it('OPEN next to a door to another area, and pressing it walks through', () => {
    let s = station(() => []);
    const i = s.doors.findIndex((d) => d.kind === 'door');
    const d = s.doors[i]!;
    s = { ...s, pos: { x: d.inside.x + 0.5, y: d.inside.y + 0.5 } };
    expect(Math.hypot(d.x + 0.5 - s.pos.x, d.y + 0.5 - s.pos.y)).toBeLessThanOrEqual(ST.reachCells);
    expect(creepyButton(s)).toEqual({ word: 'OPEN', lit: true, door: i });
    const pressed = creepyPress(s);
    expect(pressed.toDoor).toBe(i);
    expect(pressed).toEqual(walkTo(s, { x: d.x, y: d.y }));
  });

  it('dark with nothing in reach, while searching, and once the game is over', () => {
    const s = station(() => []);
    expect(creepyButton(s)).toEqual({ word: 'SEARCH', lit: false });
    expect(creepyButton({ ...s, over: true })).toEqual({ word: 'SEARCH', lit: false });
    expect(creepyButton({ ...s, searching: { id: 1, at: 0 } }).lit).toBe(false);
  });
});

describe('the station’s sticks (section 8.2)', () => {
  it('WALK steers any way at the walking speed; all the way runs; let go stops once', () => {
    const s = station(() => []);
    const walking = creepySticks(s, { x: 0.3, y: 0.3, full: false }, STILL);
    expect(walking.move).toEqual({ x: 0.3, y: 0.3 });
    expect(walking.running).toBe(false);
    const ran = creepySticks(s, { x: 1, y: 0, full: true }, STILL);
    expect(ran.running).toBe(true);
    const stopped = creepySticks(ran, STILL, STILL);
    expect(stopped.move).toEqual({ x: 0, y: 0 });
    expect(stopped.running).toBe(false);
    // Never touched: the game is left alone (a tap's walk goes on).
    const tapped = walkTo(s, { x: Math.floor(s.pos.x) + 2, y: Math.floor(s.pos.y) });
    expect(creepySticks(tapped, STILL, STILL)).toBe(tapped);
  });

  it('LOOK points the lamp and it stays; untouched, the lamp follows the walk', () => {
    const s = station(() => []);
    expect(lookAngle({ x: 0, y: 0 })).toBeNull();
    const looked = creepySticks(s, STILL, { x: 0, y: 1 });
    expect(looked.facing).toBeCloseTo(Math.PI / 2);
    expect(looked.aimed).toBe(true);
    // Let go: it stays where it was left, even walking the other way.
    let w = creepySticks(looked, { x: -1, y: 0, full: false }, { x: 0, y: 0 });
    w = tick(w, 1 / 60);
    expect(w.facing).toBeCloseTo(Math.PI / 2);
    // Never used: the lamp points where the hiker walks.
    let f = creepySticks(s, { x: -1, y: 0, full: false }, { x: 0, y: 0 });
    f = tick(f, 1 / 60);
    expect(f.aimed).toBe(false);
    expect(Math.abs(f.facing)).toBeCloseTo(Math.PI);
  });

  it('hiding is still a press away from a locker found by walking', () => {
    const base = station();
    const spot = base.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
    const s = { ...station(() => [spot]), pos: beside(base, spot) };
    expect(creepyPress(s)).toEqual(hide(s, spot.id));
  });
});

describe('Bountiful Ranger Station on a phone (section 8.2, as Abandoned)', () => {
  /** A fresh Bountiful with no rangers or ghosts, and only these pieces of furniture. */
  function bountiful(only?: (s: AbandonedState) => AbandonedState['plan']['furniture']) {
    const s = newAbandoned({ tier: 3, pool: ['wood'] }, ['a'], 5);
    return {
      ...s,
      rangers: [],
      ghosts: [],
      plan: only ? { ...s.plan, furniture: only(s) } : s.plan,
    };
  }

  it('SEARCH lights beside a piece not searched yet (what E searches), dark once searched', () => {
    const base = bountiful();
    const piece = base.plan.furniture[0]!;
    let s = bountiful(() => [piece]);
    s = { ...s, pos: beside(s as unknown as CreepyState, piece) };
    expect(bountifulButton(s)).toEqual({ word: 'SEARCH', lit: true });
    expect(bountifulButton({ ...s, searched: [piece.id] })).toEqual({
      word: 'SEARCH',
      lit: false,
    });
    // Far from it: dark.
    expect(bountifulButton({ ...s, pos: { x: s.pos.x + 6, y: s.pos.y + 6 } }).lit).toBe(false);
  });

  it('the WALK stick walks (it never runs); the LOOK stick points the lamp, which stays', () => {
    const s = bountiful();
    const walking = bountifulSticks(s, { x: 1, y: 0, full: true }, STILL);
    expect(walking.move).toEqual({ x: 1, y: 0 });
    // All the way or halfway, the same walk; the lamp follows it until LOOK is used.
    const half = bountifulSticks(s, { x: 0.5, y: 0, full: false }, STILL);
    expect(abandonedTick(half, 0.1).pos).toEqual(abandonedTick(walking, 0.1).pos);
    expect(abandonedTick(walking, 0.1).facing).toBeCloseTo(0);
    const looked = bountifulSticks(walking, STILL, { x: 0, y: 1 });
    expect(looked.move).toEqual({ x: 0, y: 0 });
    expect(looked.facing).toBeCloseTo(Math.PI / 2);
    expect(looked.aimed).toBe(true);
    // Let go of LOOK: the lamp stays where it was left, even walking.
    const on = abandonedTick(bountifulSticks(looked, { x: -1, y: 0, full: false }, STILL), 0.2);
    expect(on.facing).toBeCloseTo(Math.PI / 2);
  });

  it('the scheme with STICKS: WALK left; SEARCH (E) above LOOK right; the phone hint', () => {
    expect(PHONE_BOUNTIFUL.game).toBe('abandonedStation');
    expect(PHONE_BOUNTIFUL.left).toEqual([
      { kind: 'stick', id: 'walk', label: 'WALK', when: 'sticks' },
    ]);
    expect(PHONE_BOUNTIFUL.right!.map((c) => ('label' in c ? c.label : ''))).toEqual([
      'SEARCH',
      'LOOK',
      'LIGHT',
    ]);
    expect(PHONE_BOUNTIFUL.right![0]).toMatchObject({ key: 'e' });
    expect(BOUNTIFUL_HINT).toBe(
      'LOOK WITH THE RIGHT STICK · SEARCH EVERYTHING BEFORE TIME RUNS OUT',
    );
  });
});
