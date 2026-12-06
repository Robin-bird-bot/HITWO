/**
 * Cocoa Counter's demo bot (50-gallery-mode-fixes-and-new-looks.md, section
 * 6.6): it walks to the pot with the next wanted kind, takes mugs (holding
 * the button to brew when the pot is empty), and slides each mug down the
 * counter with the closest wish for it.
 */
import { playing } from '../quick/turns';
import {
  counterY,
  END,
  hikerSpot,
  PATRON_W,
  stillWants,
  stopIndexAt,
  type CocoaCounterState,
  type Patron,
} from './logic';

export type CocoaAction = 'press' | 'release' | { to: number };

/** Seconds between the bot's actions. */
const PACE = 0.12;

/** A mug a patron still waits for: the kinds that would do (all of them for "any"). */
interface Need {
  patron: Patron;
  kinds: readonly number[] | 'any';
}

const accepts = (n: Need, kind: number) => n.kinds === 'any' || n.kinds.includes(kind);

/**
 * Every mug still wanted, the patron nearest the aisle first, less the mugs
 * already sliding toward them (each claims the first need it would meet).
 */
function openNeeds(s: CocoaCounterState): Need[] {
  const needs: Need[] = s.patrons
    .filter((p) => p.state === 'walk')
    .sort((a, b) => b.x - a.x)
    .flatMap((p): Need[] =>
      p.wish.mode === 'several'
        ? stillWants(p).map((k) => ({ patron: p, kinds: [k] }))
        : [{ patron: p, kinds: p.wish.mode === 'any' ? 'any' : p.wish.kinds }],
    );
  for (const m of [...s.mugs].sort((a, b) => a.x - b.x)) {
    const k = needs.findIndex(
      (n) =>
        n.patron.counter === m.counter &&
        n.patron.x < m.x &&
        !m.passed.includes(n.patron.id) &&
        accepts(n, m.kind),
    );
    if (k >= 0) needs.splice(k, 1);
  }
  return needs;
}

/** The needs the tray's mugs don't cover yet (each mug covers one, a particular wish first). */
function uncovered(s: CocoaCounterState, needs: Need[]): Need[] {
  const left = [...needs];
  for (const kind of s.tray) {
    let k = left.findIndex((n) => n.kinds !== 'any' && n.kinds.includes(kind));
    if (k < 0) k = left.findIndex((n) => n.kinds === 'any');
    if (k >= 0) left.splice(k, 1);
  }
  return left;
}

/** The stop for a pot or a counter's end. */
const stopOf = (s: CocoaCounterState, what: 'pot' | 'counter', index: number): number =>
  s.stops.findIndex((p) => p.what === what && p.index === index);

/** How far the hiker would walk to a stop. */
const walkTo = (s: CocoaCounterState, stop: number): number =>
  Math.abs((s.stops[stop]?.at ?? 0) - s.pos);

/** Go to a stop, unless already there or on the way. */
function goTo(s: CocoaCounterState, stop: number): CocoaAction | null {
  const p = s.stops[stop];
  if (!p) return null;
  if (s.goal === p.at || (s.goal === null && s.walking === 0 && s.pos === p.at)) return null;
  return { to: stop };
}

export function cocoaCounterBot(
  s: CocoaCounterState,
  mem: Record<string, unknown>,
): CocoaAction | null {
  if (s.over || !playing(s.turns) || s.shiftOver) return null;
  if (typeof mem.last === 'number' && s.time - mem.last < PACE) return null;
  const act = (a: CocoaAction | null) => {
    if (a) mem.last = s.time;
    return a;
  };
  const here = s.stops[stopIndexAt(s)];
  const settled = s.walking === 0 && s.goal === null;

  // The button is down: keep it down only to brew an empty pot it's waiting at.
  if (s.holding) {
    const pot = here?.what === 'pot' ? s.pots[here.index] : undefined;
    if (pot && pot.fill === 0 && mem.brewing === here?.index) return null;
    mem.brewing = undefined;
    return act('release');
  }

  const needs = openNeeds(s);
  const todo = uncovered(s, needs);

  // At a pot whose kind is still wanted: take a mug (or hold to brew one).
  if (here?.what === 'pot' && settled && s.tray.length < s.trayMax) {
    const kind = here.index;
    if (todo.some((n) => accepts(n, kind))) {
      if (s.pots[kind]!.fill === 0) mem.brewing = kind;
      return act('press');
    }
  }

  // Mugs on the tray: slide the first down the counter with the closest wish for it.
  const next = s.tray[0];
  if (next !== undefined) {
    const feet = hikerSpot(s).feet;
    let best = -1;
    let bestScore = Infinity;
    for (let c = 0; c < s.counters; c++) {
      const taker = needs
        .filter((n) => n.patron.counter === c && accepts(n, next))
        .sort((a, b) => b.patron.x - a.patron.x)[0];
      if (!taker) continue;
      const score = END - (taker.patron.x + PATRON_W) + Math.abs(feet - counterY(c, s.counters));
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best >= 0) {
      const stop = stopOf(s, 'counter', best);
      if (here?.what === 'counter' && here.index === best && settled) return act('press');
      return act(goTo(s, stop));
    }
  }

  // Fetch: the pot for the most pressing wish not covered yet (the nearest pot that would do).
  const want = todo[0];
  if (!want || s.tray.length >= s.trayMax) return null;
  const kinds = want.kinds === 'any' ? s.pots.map((p) => p.kind) : want.kinds;
  const pot = [...kinds]
    .filter((k) => k < s.kinds)
    .sort(
      (a, b) =>
        walkTo(s, stopOf(s, 'pot', a)) -
        (s.pots[a]!.fill > 0 ? 40 : 0) -
        (walkTo(s, stopOf(s, 'pot', b)) - (s.pots[b]!.fill > 0 ? 40 : 0)),
    )[0];
  if (pot === undefined) return null;
  return act(goTo(s, stopOf(s, 'pot', pot)));
}
