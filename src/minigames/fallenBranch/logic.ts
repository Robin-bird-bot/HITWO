/**
 * Fallen Branch (docs/design/30-quick-minigames.md, section 3; as a team
 * since 59-injuries-slots-and-black-diamond.md, section 6): a branch fell
 * across the trail, cut into a log for each hiker. The party saws them one
 * after another on one clock, keeping a steady rhythm.
 *
 * - **A log each, in line order:** when a log is cut through it falls, and
 *   the next rolls in over [0.5 s]. The clock keeps running; strokes during
 *   the roll keep the rhythm but don't cut. No turns, no shifts.
 * - **Who passes:** each hiker whose log is cut before the clock runs out.
 *   The rest fail, however far their log got.
 * - **The clock:** [3] s plus a time a log for each hiker, by tier.
 * - A stroke is A then D then A… (or a swipe back and forth on a phone).
 *   The tempo is the time between strokes, smoothed over the last [3]; a
 *   long pause starts the rhythm again (the first stroke after it only
 *   sets the beat). The same key twice is a slip: no cut.
 * - **The zone:** in it, a stroke cuts. Slower, it cuts nothing (TOO
 *   SLOW). Faster but still on the TEMPO bar, it cuts nothing (TOO FAST).
 *   Only past the bar's fast end does the saw bind (stops for [0.6 s]).
 * - **The needle** glides toward the tempo every frame, faster toward fast
 *   than toward slow, so it never jumps. If nobody strokes, the gap since
 *   the last stroke counts as the tempo, so it eases toward TOO SLOW.
 * - Knots (from Tier II): while the cut is in one, the zone moves toward
 *   slow. From Tier III the zone drifts.
 * - Prepare: FOOD adds seconds, SHARPEN THE SAW cuts more a stroke, WAX THE
 *   BLADE halves binding, and a SWISS ARMY KNIFE starts the first log [20%]
 *   through.
 *
 * Pure and seeded. A log's cut is a share of it (0 to 1).
 *
 * Online (88-minigames-online.md, section 2): a crosscut saw for every two
 * players (`saws`). They pull opposite ways in turn, so whatever a player
 * presses is their own pull. A saw cuts its own players' hikers' logs, one
 * after another, and every saw is on the one clock, which is for the saw with
 * the most logs. A player left over saws alone, as on one device.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { seatsIn } from '../online';
import { passingResult } from '../passing';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const F = BALANCE.minigames.fallenBranch;

export type SawKey = 'a' | 'd';

export interface FallenBranchOptions {
  tier: Tier;
  /** The Clock setting ("auto": the start plus the tier's time a log for each hiker). */
  clockSec?: number | 'auto';
  /** Prepare: seconds added, SHARPEN THE SAWs, WAX THE BLADE, a SWISS ARMY KNIFE. */
  extraSec?: number;
  sharpen?: number;
  wax?: number;
  knife?: number;
  /** Online: each hiker's player's seat. */
  seats?: Readonly<Record<string, number>>;
}

/**
 * What a stroke did, for the screen: `fast` is too fast but still on the
 * bar (no cut, no bind); `roll` is a stroke while the next log rolls in.
 */
export type StrokeKind = 'start' | 'cut' | 'bind' | 'slow' | 'fast' | 'slip' | 'roll';

export interface Knot {
  /** Where it starts (a share of the log), and how deep it runs. */
  at: number;
  span: number;
}

/** Online: one saw, with its own logs, rhythm and needle (`FallenBranchState`'s own fields on one device). */
export interface Saw extends Pick<
  FallenBranchState,
  | 'order'
  | 'knots'
  | 'log'
  | 'cut'
  | 'rollUntil'
  | 'intervals'
  | 'lastKey'
  | 'lastAt'
  | 'boundUntil'
  | 'needle'
  | 'lastStroke'
> {
  /** Its players, by seat: the way each pulls. One alone pulls both ways. */
  pulls: Readonly<Record<number, SawKey | 'both'>>;
}

export interface FallenBranchState {
  tier: Tier;
  order: readonly string[];
  /** The right tempo (seconds between strokes) before knots and drift. */
  zone: readonly [number, number];
  cutPer: number;
  /** Each hiker's log's knots, in line order. */
  knots: readonly (readonly Knot[])[];
  driftSec: number;
  driftPhase: number;
  bindSec: number;
  clockSec: number;
  timeLeft: number;
  /** Whose log is being sawn (an index into `order`); `order.length` once every log is cut. */
  log: number;
  /** How far through that log the cut is. */
  cut: number;
  /** The cut log rolls off and the next rolls in until then: strokes don't cut. */
  rollUntil: number;
  /** The last few times between strokes (the rhythm). */
  intervals: readonly number[];
  lastKey: SawKey | null;
  /** When the last stroke was (null: the rhythm starts again). */
  lastAt: number | null;
  /** The saw is stuck until then. */
  boundUntil: number;
  /** Where the TEMPO needle is (seconds between strokes): it glides toward the tempo. */
  needle: number;
  lastStroke?: { at: number; kind: StrokeKind };
  time: number;
  over: boolean;
  /** Every log was cut in time. */
  passed: boolean;
  /** Online: every saw (the log, the rhythm and the needle above aren't used). */
  saws?: readonly Saw[];
}

/** The clock for this many hikers at this tier: the start, plus a log's time each. */
export const clockFor = (tier: Tier, hikers: number): number =>
  F.startSec + F.tiers[tier].logSec * Math.max(1, hikers);

/** Whose log is being sawn now. */
export const sawyer = (s: FallenBranchState): string | undefined => s.order[s.log];

/** Whose log waits next. */
export const nextUp = (s: FallenBranchState): string | undefined => s.order[s.log + 1];

/** The hikers whose logs are cut, in line order. */
export const cutLogs = (s: FallenBranchState): readonly string[] =>
  s.saws
    ? s.order.filter((id) => s.saws!.some((w) => w.order.slice(0, w.log).includes(id)))
    : s.order.slice(0, s.log);

/** The knot the cut is in now, if any. */
export const knotNow = (s: FallenBranchState): Knot | undefined =>
  s.knots[s.log]?.find((k) => s.cut >= k.at && s.cut < k.at + k.span);

/** The right tempo now: knots move it toward slow; from Tier III it drifts. */
export function zoneNow(s: FallenBranchState, time = s.time): [number, number] {
  const hz = F.tiers[s.tier].driftHz;
  const drift = s.driftSec * Math.sin(2 * Math.PI * hz * time + s.driftPhase);
  const knot = knotNow(s) ? F.knot.slowerSec : 0;
  return [s.zone[0] + drift + knot, s.zone[1] + drift + knot];
}

/** The tempo now (seconds between strokes, smoothed), or null before the rhythm starts. */
export function tempo(s: FallenBranchState): number | null {
  if (s.intervals.length === 0) return null;
  return s.intervals.reduce((n, x) => n + x, 0) / s.intervals.length;
}

/**
 * Where the needle heads: the tempo, or the gap since the last stroke once
 * that's longer (it eases toward TOO SLOW while nobody strokes); TOO SLOW
 * before the rhythm starts. Kept on the bar.
 */
export function tempoTarget(s: FallenBranchState): number {
  const t = tempo(s);
  if (t === null || s.lastAt === null) return F.tempoBar.slowest;
  const beat = Math.max(t, s.time - s.lastAt);
  return Math.min(F.tempoBar.slowest, Math.max(F.tempoBar.fastest, beat));
}

/** The needle's glide this frame: toward the target, faster toward fast than toward slow. */
export function glide(needle: number, target: number, dt: number): number {
  const rate = target < needle ? F.glide.toFast : F.glide.toSlow;
  return needle + (target - needle) * (1 - Math.exp(-rate * dt));
}

/** Knots: the tier's number, between [25%] and [85%] of the way through, never overlapping. */
function makeKnots(tier: Tier, rng: RngState): Knot[] {
  const [lo, hi] = F.tiers[tier].knots;
  const count = lo + Math.floor(nextFloat(rng) * (hi - lo + 1));
  const [from, to] = F.knot.between;
  const out: Knot[] = [];
  for (let k = 0; k < count; k++) {
    // An even share of the stretch each, somewhere in it.
    const room = (to - from) / count;
    const at = from + room * k + nextFloat(rng) * Math.max(0, room - F.knot.span);
    out.push({ at, span: F.knot.span });
  }
  return out;
}

/** Online: who saws together. Two to a saw, the one left over with the most logs; the first of two pulls `a`. */
function pairsOf(
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
): Pick<Saw, 'pulls' | 'order'>[] {
  const all = seatsIn(seats);
  const logs = (seat: number) => order.filter((id) => seats[id] === seat).length;
  const alone =
    all.length % 2 === 0
      ? undefined
      : all.reduce((best, seat) => (logs(seat) >= logs(best) ? seat : best));
  const two = all.filter((seat) => seat !== alone);
  const saws: Saw['pulls'][] = [];
  for (let k = 0; k < two.length; k += 2) saws.push({ [two[k]!]: 'a', [two[k + 1]!]: 'd' });
  if (alone !== undefined) saws.push({ [alone]: 'both' });
  return saws.map((pulls) => ({
    pulls,
    order: order.filter((id) => pulls[seats[id] ?? -1] !== undefined),
  }));
}

/** Online: how many logs the busiest saw has: what the clock's for. */
export const mostLogs = (
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
): number => Math.max(0, ...pairsOf(order, seats).map((p) => p.order.length));

export function newFallenBranch(
  options: FallenBranchOptions,
  order: readonly string[],
  seed: number,
): FallenBranchState {
  const t = F.tiers[options.tier];
  const rng = seedRng(seed);
  const pairs = options.seats && order.length > 0 ? pairsOf(order, options.seats) : undefined;
  const logs = pairs ? mostLogs(order, options.seats!) : order.length;
  const clockSec =
    (typeof options.clockSec === 'number' ? options.clockSec : clockFor(options.tier, logs)) +
    Math.max(0, options.extraSec ?? 0);
  const s: FallenBranchState = {
    tier: options.tier,
    order,
    zone: t.zone,
    cutPer: t.cut * (1 + F.sharpen * Math.max(0, options.sharpen ?? 0)),
    knots: order.map(() => makeKnots(options.tier, rng)),
    driftSec: t.driftSec,
    driftPhase: nextFloat(rng) * Math.PI * 2,
    bindSec: F.bindSec * ((options.wax ?? 0) > 0 ? F.wax : 1),
    clockSec,
    timeLeft: clockSec,
    log: 0,
    // The knife starts the first log through; the rest start whole.
    cut: (options.knife ?? 0) > 0 ? F.knifeStart : 0,
    rollUntil: 0,
    intervals: [],
    lastKey: null,
    lastAt: null,
    boundUntil: 0,
    needle: F.tempoBar.slowest,
    time: 0,
    over: order.length === 0,
    passed: false,
  };
  if (!pairs) return s;
  return {
    ...s,
    saws: pairs.map((p) => ({
      ...ownOf(s),
      ...p,
      knots: p.order.map((id) => s.knots[order.indexOf(id)]!),
      // (The knife is for the first log of all.)
      cut: p.order[0] === order[0] ? s.cut : 0,
    })),
  };
}

/** A saw's own part of a game. */
const ownOf = (s: FallenBranchState): Omit<Saw, 'pulls' | 'order' | 'knots'> => ({
  log: s.log,
  cut: s.cut,
  rollUntil: s.rollUntil,
  intervals: s.intervals,
  lastKey: s.lastKey,
  lastAt: s.lastAt,
  boundUntil: s.boundUntil,
  needle: s.needle,
  ...(s.lastStroke ? { lastStroke: s.lastStroke } : {}),
});

/** Every log on a saw is cut. */
const sawDone = (w: Saw): boolean => w.log >= w.order.length;

/** Online: the game as one saw sees it, for everything that works with one saw (that saw's logs, its rhythm). */
export function viewOf(s: FallenBranchState, w: Saw): FallenBranchState {
  const done = sawDone(w);
  return { ...s, ...w, over: s.over || done, passed: done };
}

/** Online: a player's saw. */
export const sawOf = (s: FallenBranchState, seat: number): Saw | undefined =>
  s.saws?.find((w) => w.pulls[seat] !== undefined);

/** Online: a player's press on their own saw. Two at one saw each pull their own way, whatever they press. */
function pull(s: FallenBranchState, key: SawKey, seat: number): FallenBranchState {
  const w = sawOf(s, seat);
  if (!w || s.over) return s;
  const own = w.pulls[seat]!;
  const v = viewOf(s, w);
  const after = stroke(v, own === 'both' ? key : own);
  if (after === v) return s;
  const saws = s.saws!.map((x) => (x === w ? { ...x, ...ownOf(after) } : x));
  const all = saws.every(sawDone);
  return { ...s, saws, ...(all ? { over: true, passed: true } : {}) };
}

/** The rhythm starts again (after binding, after a long pause). */
const restart = (s: FallenBranchState): FallenBranchState => ({
  ...s,
  intervals: [],
  lastAt: null,
  lastKey: null,
});

/** A stroke: A or D (a swipe one way or the other). */
export function stroke(s: FallenBranchState, key: SawKey): FallenBranchState {
  if (s.over || s.time < s.boundUntil) return s;
  const mark = (kind: StrokeKind, out: FallenBranchState): FallenBranchState => ({
    ...out,
    lastStroke: { at: s.time, kind },
  });
  if (s.lastKey === key) return mark('slip', { ...s, lastAt: s.time });
  const gap = s.lastAt === null ? null : s.time - s.lastAt;
  if (gap === null || gap > F.restartSec)
    return mark('start', { ...restart(s), lastKey: key, lastAt: s.time });
  const intervals = [...s.intervals, gap].slice(-F.smoothOver);
  const next: FallenBranchState = { ...s, intervals, lastKey: key, lastAt: s.time };
  // The next log is still rolling in: the rhythm goes on, nothing is cut.
  if (s.time < s.rollUntil) return mark('roll', next);
  const beat = tempo(next)!;
  // Off the bar's fast end: the saw binds.
  if (beat < F.tempoBar.fastest)
    return mark('bind', { ...restart(next), boundUntil: s.time + s.bindSec });
  const [lo, hi] = zoneNow(s);
  if (beat > hi) return mark('slow', next);
  if (beat < lo) return mark('fast', next);
  const cut = Math.min(1, s.cut + s.cutPer);
  if (cut < 1) return mark('cut', { ...next, cut });
  // Through: the log falls, and the next rolls in (or every log is cut).
  const log = s.log + 1;
  const all = log >= s.order.length;
  return mark('cut', {
    ...next,
    log,
    cut: all ? 1 : 0,
    rollUntil: all ? s.rollUntil : s.time + F.rollSec,
    ...(all ? { over: true, passed: true } : {}),
  });
}

export function tick(s0: FallenBranchState, dt: number): FallenBranchState {
  if (s0.over) return s0;
  const time = s0.time + dt;
  const timeLeft = s0.timeLeft - dt;
  const s: FallenBranchState = { ...s0, time, timeLeft };
  if (s.saws) {
    const saws = s.saws.map((w) =>
      sawDone(w) ? w : { ...w, needle: glide(w.needle, tempoTarget(viewOf(s, w)), dt) },
    );
    return { ...s, saws, ...(timeLeft <= 0 ? { timeLeft: 0, over: true } : {}) };
  }
  const needle = glide(s0.needle, tempoTarget(s), dt);
  if (timeLeft <= 0) return { ...s, needle, timeLeft: 0, over: true, passed: false };
  return { ...s, needle };
}

/** Each hiker whose log is cut in time passes; the rest go back (a passing challenge). */
export const result = (s: FallenBranchState): MinigameResult =>
  passingResult(s.order, s.tier, cutLogs(s), {});

/** What a player can do (88, section 2): a stroke. */
export interface FallenBranchAct {
  key: SawKey;
}
export const FALLEN_BRANCH_RULES: SharedRules<FallenBranchState, FallenBranchAct> = {
  sec: 1 / 120,
  step: tick,
  act: (s, a, seat) => (s.saws ? pull(s, a.key, seat) : stroke(s, a.key)),
  over: (s) => s.over,
};
