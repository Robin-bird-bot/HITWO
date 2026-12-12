/**
 * Abandoned Ranger Station's footsteps and its easier bear at the low tiers
 * (57-minigame-changes.md, sections 1.1, 1.2 and 14).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { POPUPS } from '../popups';
import { solidSet, type Plan } from '../station/plan';
import { hearStep, loudness, panFor, wayLength } from './hearing';
import { bearFor, hide, newCreepy, sees, tick, type Bear, type CreepyState } from './logic';

const CS = BALANCE.minigames.creepyStation;
const S = CS.steps;

/**
 * One area, 38 × 21: the left room (x 1–9) and the right (x 11–36), the wall
 * between them open only at y 10. So from (9, 1) to (11, 1) is 2 cells as the
 * crow flies but 20 round through the gap.
 */
function twoRooms(): Plan {
  const cols = 38;
  const rows = 21;
  const walls = Array.from({ length: cols * rows }, (_, k) => {
    const x = k % cols;
    const y = Math.floor(k / cols);
    return x === 0 || y === 0 || x === cols - 1 || y === rows - 1 || (x === 10 && y !== 10);
  });
  return {
    cols,
    rows,
    walls,
    rooms: [
      { x0: 1, y0: 1, x1: 9, y1: 19 },
      { x0: 11, y0: 1, x1: 36, y1: 19 },
    ],
    // No doorways in the graph: the bears stay where they're put.
    doorways: [],
    exits: [],
    startRooms: [0],
    furniture: [],
    start: { x: 1.5, y: 19.5 },
    entrance: { x: 1, y: 20 },
  };
}

const bearAt = (x: number, y: number, wanders = false): Bear => ({
  pos: { x, y },
  facing: 0,
  mode: 'patrol',
  recent: [],
  goal: null,
  path: [],
  target: null,
  sawAt: -9,
  until: 0,
  turnAt: 99,
  sawHide: false,
  wanders,
  stay: { x, y, at: 0 },
  nearHide: null,
});

/** The open station with the hiker and one bear placed (cell middles). */
function placed(hiker: { x: number; y: number }, bear: { x: number; y: number }): CreepyState {
  const plan = twoRooms();
  const s = newCreepy({ tier: 3 }, ['a'], 1);
  return {
    ...s,
    plan,
    solid: solidSet(plan),
    areas: 1,
    doors: [],
    pos: { x: hiker.x + 0.5, y: hiker.y + 0.5 },
    bears: [bearAt(bear.x + 0.5, bear.y + 0.5)],
    follow: null,
  };
}

/** Runs the clock, gathering each step's time for one bear. */
function stepTimes(s0: CreepyState, sec: number, bear = 0) {
  let s = s0;
  const times: number[] = [];
  let seen = s.stepCount;
  for (let k = 0; k < Math.round(sec * 60) && !s.over; k++) {
    s = tick(s, 1 / 60);
    for (const st of s.steps) if (st.n > seen && st.bear === bear) times.push(st.at);
    seen = s.stepCount;
  }
  return { s, times };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const gaps = (ts: number[]) => ts.slice(1).map((t, k) => t - ts[k]!);

describe('57 §1: the bears’ footsteps', () => {
  it('a bear 2 cells away is heard at full; 16 away, silent; 15, faint', () => {
    expect(hearStep(placed({ x: 3, y: 3 }, { x: 5, y: 3 }), 0)?.volume).toBe(1);
    expect(hearStep(placed({ x: 12, y: 2 }, { x: 28, y: 2 }), 0)).toBeNull();
    const faint = hearStep(placed({ x: 12, y: 2 }, { x: 27, y: 2 }), 0)!.volume;
    expect(faint).toBeGreaterThan(0);
    expect(faint).toBeLessThan(0.05);
    // By the square of the distance: halfway between full and silent is a quarter.
    expect(loudness((S.fullCells + S.silentCells) / 2)).toBeCloseTo(0.25);
  });

  it('a bear behind a wall but 20 cells round is silent', () => {
    const s = placed({ x: 9, y: 1 }, { x: 11, y: 1 });
    expect(Math.hypot(s.bears[0]!.pos.x - s.pos.x, s.bears[0]!.pos.y - s.pos.y)).toBe(2);
    expect(wayLength(s, s.pos, s.bears[0]!.pos)).toBe(20);
    expect(hearStep(s, 0)).toBeNull();
  });

  it('a bear to the right pans right; to the left, left; never past the most', () => {
    expect(hearStep(placed({ x: 12, y: 5 }, { x: 17, y: 5 }), 0)!.pan).toBeCloseTo(0.4);
    expect(hearStep(placed({ x: 17, y: 5 }, { x: 12, y: 5 }), 0)!.pan).toBeCloseTo(-0.4);
    expect(panFor({ x: 40, y: 0 }, { x: 0, y: 0 })).toBe(S.panMost);
    expect(hearStep(placed({ x: 12, y: 5 }, { x: 12, y: 7 }), 0)!.pan).toBe(0);
  });

  it('a step each cell: a walking bear’s steps come at its walk, a charging bear’s at its charge', () => {
    // Tier I, the hiker hidden so no bear chases.
    let s = newCreepy({ tier: 1 }, ['a'], 5);
    const spot = s.plan.furniture.find((f) => f.kind === 'locker' || f.kind === 'barrel')!;
    s = hide({ ...s, pos: { x: spot.x - 0.5, y: spot.y + 0.5 } }, spot.id);
    expect(s.hidden).toBe(spot.id);
    const walking = gaps(stepTimes(s, 30).times);
    expect(walking.length).toBeGreaterThan(20);
    expect(median(walking)).toBeCloseTo(1 / bearFor(1).walk, 1);
    // The same bear charging to a far spot (it watched the hiker hide there).
    const b = s.bears[0]!;
    const far = s.plan.rooms
      .map((r) => ({ x: r.x0 + 0.5, y: r.y0 + 0.5 }))
      .sort(
        (p, q) =>
          Math.hypot(q.x - b.pos.x, q.y - b.pos.y) - Math.hypot(p.x - b.pos.x, p.y - b.pos.y),
      )[0]!;
    const charging = {
      ...s,
      bears: [{ ...b, mode: 'chase' as const, sawHide: true, target: far, path: [] }],
      strides: [0],
    };
    const run = gaps(stepTimes(charging, 2).times);
    expect(run.length).toBeGreaterThan(4);
    expect(median(run)).toBeCloseTo(1 / bearFor(1).chase, 1);
    expect(median(run)).toBeLessThan(median(walking) * 0.6);
  });

  it('every step says how it’s heard; none while the hand-off holds the game', () => {
    let s = newCreepy({ tier: 3 }, ['a', 'b'], 7);
    const before = s.stepCount;
    // The hand-off before the first hiker: nothing moves.
    s = tick(s, 0.2);
    expect(s.stepCount).toBe(before);
    const { s: later } = stepTimes(s, 6);
    expect(later.stepCount).toBeGreaterThan(before);
    for (const st of later.steps)
      if (st.heard) {
        expect(st.heard.volume).toBeGreaterThan(0);
        expect(st.heard.volume).toBeLessThanOrEqual(1);
        expect(st.heard.rate).toBeCloseTo(S.rate);
      }
  });

  it('a bear in another area is heard through the door, quieter and muffled', () => {
    const s0 = newCreepy({ tier: 4 }, ['a'], 3);
    const out = s0.doors.find((d) => d.area === 0)!;
    const into = s0.doors[out.to]!;
    const s = {
      ...s0,
      pos: { x: out.inside.x + 0.5, y: out.inside.y + 0.5 },
      bears: [bearAt(into.inside.x + 0.5, into.inside.y + 0.5)],
    };
    const h = hearStep(s, 0)!;
    expect(h.muffled).toBe(true);
    expect(h.volume).toBeCloseTo(S.otherArea);
    expect(h.rate).toBeCloseTo(S.rate * S.otherRate);
    // From the door's side, not the bear's place in the plan.
    expect(h.from).toEqual({ x: out.x + 0.5, y: out.y + 0.5 });
  });

  it('the wanderer following through a door is heard behind it, closer each moment', () => {
    const s0 = newCreepy({ tier: 5 }, ['a'], 4);
    const into = s0.doors.find((d) => d.area === 1 && s0.doors[d.to]!.area === 0)!;
    const k = s0.bears.findIndex((b) => b.wanders);
    expect(k).toBeGreaterThanOrEqual(0);
    const at = (left: number): CreepyState => ({
      ...s0,
      pos: { x: into.inside.x + 0.5, y: into.inside.y + 0.5 },
      turnTime: 10,
      follow: { at: 10 + left, door: s0.doors.indexOf(into) },
    });
    const far = hearStep(at(CS.followSec), k)!;
    const near = hearStep(at(0.2), k)!;
    expect(far.muffled).toBe(true);
    expect(near.from).toEqual({ x: into.x + 0.5, y: into.y + 0.5 });
    expect(near.volume).toBeGreaterThan(far.volume);
    expect(near.volume).toBeLessThanOrEqual(S.otherArea);
  });
});

describe('57 §1.2: a little easier at the low tiers', () => {
  it('Tier I’s bear walks 1.9, charges 3.8 and sees 7; Tier II’s sees 8; Tier III’s as before', () => {
    expect(bearFor(1)).toMatchObject({ walk: 1.9, chase: 3.8, sight: 7 });
    expect(bearFor(2)).toMatchObject({ walk: 2.2, chase: 4.4, sight: 8 });
    expect(bearFor(3)).toMatchObject({ walk: 2.2, chase: 4.4, sight: 9 });
    expect(bearFor(1).coneDeg).toBe(CS.bear.coneDeg);
  });

  it('a hiker 8 cells ahead in the open is seen at Tier III, not at Tier I', () => {
    const at = (tier: 1 | 3) => {
      const s = placed({ x: 20, y: 5 }, { x: 12, y: 5 });
      return { ...s, tier, hidden: null };
    };
    const b = { ...at(1).bears[0]!, facing: 0 };
    expect(sees(at(3), b)).toBe(true);
    expect(sees(at(1), b)).toBe(false);
  });
});

describe('57 §1.3: the pop-up', () => {
  it('says to listen for the steps, at every tier', () => {
    for (const tier of [1, 2, 3, 4, 5])
      expect(JSON.stringify(POPUPS.creepyStation!.rules({ tier }))).toContain(
        'Listen: a bear’s steps get louder as it comes closer.',
      );
  });
});
