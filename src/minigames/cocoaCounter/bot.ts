/**
 * Cocoa Counter's demo bot (50-gallery-mode-fixes-and-new-looks.md, section
 * 6.6; 52, section 7): it walks the kitchen to the brewer with the next
 * wanted kind, takes mugs (holding E to brew when the brewer is dry), and
 * slides each mug down the counter with the closest wish for it.
 */
import { playing } from '../quick/turns';
import {
  counterY,
  END,
  PATRON_W,
  spotIndexAt,
  stillWants,
  type CocoaCounterState,
  type Patron,
} from './logic';

/** E down, E up, or walk to a spot (its index in `spots`). */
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

/** The spot for a brewer or a counter's end. */
const spotOf = (s: CocoaCounterState, what: 'brewer' | 'counter', index: number): number =>
  s.spots.findIndex((p) => p.what === what && p.index === index);

/** How far the hiker would walk to a spot. */
const farTo = (s: CocoaCounterState, spot: number): number => {
  const p = s.spots[spot];
  return p ? Math.hypot(p.x - s.x, p.y - s.y) : Infinity;
};

/** Go to a spot, unless already there or on the way. */
function goTo(s: CocoaCounterState, spot: number): CocoaAction | null {
  const p = s.spots[spot];
  if (!p) return null;
  if (s.goal ? s.goal.x === p.x && s.goal.y === p.y : s.x === p.x && s.y === p.y) return null;
  return { to: spot };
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
  const here = s.spots[spotIndexAt(s)];
  const settled = s.goal === null && s.dir.x === 0 && s.dir.y === 0;

  // E is down: keep it down only to brew a dry brewer it's waiting at.
  if (s.holding) {
    const b = here?.what === 'brewer' ? s.brewers[here.index] : undefined;
    if (b && b.fill === 0 && mem.brewing === here?.index) return null;
    mem.brewing = undefined;
    return act('release');
  }

  const needs = openNeeds(s);
  const todo = uncovered(s, needs);

  // At a brewer whose kind is still wanted: take a mug (or hold E to brew a batch).
  if (here?.what === 'brewer' && settled && s.tray.length < s.trayMax) {
    const kind = here.index;
    if (todo.some((n) => accepts(n, kind))) {
      if (s.brewers[kind]!.fill === 0) mem.brewing = kind;
      return act('press');
    }
  }

  // Mugs on the tray: slide the first down the counter with the closest wish for it.
  const next = s.tray[0];
  if (next !== undefined) {
    let best = -1;
    let bestScore = Infinity;
    for (let c = 0; c < s.counters; c++) {
      const taker = needs
        .filter((n) => n.patron.counter === c && accepts(n, next))
        .sort((a, b) => b.patron.x - a.patron.x)[0];
      if (!taker) continue;
      const score = END - (taker.patron.x + PATRON_W) + Math.abs(s.y - counterY(c, s.counters));
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best >= 0) {
      if (here?.what === 'counter' && here.index === best && settled) return act('press');
      return act(goTo(s, spotOf(s, 'counter', best)));
    }
  }

  // Fetch: the brewer for the most pressing wish not covered yet (the nearest that would do).
  const want = todo[0];
  if (!want || s.tray.length >= s.trayMax) return null;
  const kinds = want.kinds === 'any' ? s.brewers.map((b) => b.kind) : want.kinds;
  const cost = (k: number) => farTo(s, spotOf(s, 'brewer', k)) - (s.brewers[k]!.fill > 0 ? 40 : 0);
  const brewer = [...kinds].filter((k) => k < s.kinds).sort((a, b) => cost(a) - cost(b))[0];
  if (brewer === undefined) return null;
  return act(goTo(s, spotOf(s, 'brewer', brewer)));
}
