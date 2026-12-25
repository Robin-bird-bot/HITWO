/**
 * Someone to wait at the Trailhead with (87-online-co-op.md, section 2.3):
 * the prototype's bots, for the pretend player and the tests. It wanders from
 * one thing to do to the next, and goes to the arch once someone else is
 * waiting there. Pure but for the camp it plays, a step at a time.
 */
import { BALANCE } from '../config/balance';
import { ARCH, BENCH, DOCK, FIRE, PITCH_MIDDLE, SPOTS, STUMPS } from '../content/trailheadMap';
import { recipesFor } from './campCraft';
import type { Camp } from './campRoom';
import { offStump, underArch, type Point } from './trailhead';

const T = BALANCE.online.trailhead;

/** What it's off to do: where, and what then. */
type Errand =
  | { to: Point; then: 'use' | 'say' | 'stay' }
  /** Holds E this long (s). */
  | { to: Point; then: 'hold'; sec: number }
  /** Sits first, then roasts. */
  | { to: Point; then: 'sit'; sec: number }
  | { to: Point; then: 'fish' }
  | { to: Point; then: 'arch' };

export function trailheadBot(camp: Camp, seat: () => number, random: () => number) {
  let errand: Errand | null = null;
  /** When it got there, and when it's done resting (s). */
  let there: number | null = null;
  let rest = 1;
  let held: number | null = null;
  const pick = <V>(list: readonly V[]): V => list[Math.floor(random() * list.length)]!;
  const next = (): Errand => {
    const roll = random();
    if (roll < 0.45) {
      const s = pick(SPOTS);
      const to = { x: s.at[0], y: s.at[1] };
      if (s.id === 'fish') return { to, then: 'fish' };
      return s.hold ? { to, then: 'hold', sec: s.hold + 0.3 } : { to, then: 'use' };
    }
    if (roll < 0.65) {
      const n = Math.floor(random() * STUMPS.length);
      return { to: offStump(n), then: 'sit', sec: 1.5 + random() * 5 };
    }
    if (roll < 0.75) return { to: { x: DOCK.x + 20, y: DOCK.y + 4 }, then: 'use' };
    if (roll < 0.85) return { to: { x: PITCH_MIDDLE.x, y: PITCH_MIDDLE.y }, then: 'stay' };
    if (roll < 0.92) return { to: { x: BENCH.x, y: BENCH.y + 14 }, then: 'stay' };
    return { to: { x: FIRE.x + 30, y: FIRE.y + 40 }, then: 'say' };
  };
  /** One look around: call it about ten times a second. */
  return () => {
    const me = camp.hikers[seat()];
    if (!me) return;
    const t = camp.time();
    const waiting = camp.hikers.some((h) => h.seat !== me.seat && h.here && underArch(h));
    if (waiting && errand?.then !== 'arch') {
      camp.release();
      errand = { to: { x: ARCH.x - 6 + random() * 12, y: ARCH.y + 8 }, then: 'arch' };
      there = null;
      camp.walkTo(errand.to);
      return;
    }
    if (errand?.then === 'arch' && !waiting) errand = null;
    if (!errand) {
      if (t < rest) return;
      errand = next();
      there = null;
      held = null;
      camp.walkTo(errand.to);
      return;
    }
    if (there === null) {
      if (me.walking || Math.hypot(me.x - errand.to.x, me.y - errand.to.y) > 14) {
        // Somewhere on the way it stopped: that's far enough.
        if (!me.walking && random() < 0.05) errand = null;
        return;
      }
      there = t;
      if (errand.then === 'arch') return;
      if (errand.then === 'say') camp.say(Math.floor(random() * 4));
      else if (errand.then !== 'stay') camp.press();
      held = t;
    }
    const done = () => {
      errand = null;
      rest = t + 0.5 + random() * 2;
    };
    switch (errand.then) {
      case 'arch':
        return;
      case 'hold':
        if (t - there < errand.sec) return;
        camp.release();
        return done();
      case 'sit':
        // Down on the stump, then the marshmallow.
        if (me.doing.sit === undefined) return done();
        if (!me.doing.roast && held !== null && t - held > 0.6) {
          if (camp.hold === null && held === there) camp.press();
          held = there + 0.01;
          return;
        }
        if (t - there < errand.sec + 0.6) return;
        camp.release();
        return done();
      case 'fish':
        if (camp.line === 'bite') {
          camp.press();
          return done();
        }
        if (camp.line === null || t - there > T.biteSec[1]! + 1) done();
        return;
      default:
        camp.release();
        return done();
    }
  };
}

/** Something to make from what it's found, now and then (a bot has seen every item). */
export function botMakes(camp: Camp, random: () => number): void {
  const { seen } = recipesFor(random() < 0.5 ? 'food' : 'tool', [], true);
  const def = seen[Math.floor(random() * seen.length)];
  if (def) camp.make(def.id, 3);
}
