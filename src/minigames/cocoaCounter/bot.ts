/**
 * Cocoa Counter's bots (50-gallery-mode-fixes-and-new-looks.md, section 6.6;
 * 52, section 7; 53, section 18): each walks the kitchen to the brewer with
 * the next wanted kind, takes mugs (holding E to brew when the brewer is
 * dry), and slides each mug down the counter with the closest wish for it.
 *
 * **Fair by color:** with more than one hiker, a patron in the color of a
 * hiker who has fewer served goes first, unless someone else is about to
 * reach the rail cold. Alone, it's simply the most pressing wish first.
 *
 * - `cocoaCounterBot` is the demo bot: it acts at most every [0.12] s.
 * - `sharpCocoaBot` acts every frame: as near perfect as these rules play,
 *   the one the top prize's numbers are set by (balance.ts, `prizes.top`).
 */
import { BALANCE } from '../../config/balance';
import {
  counterY,
  END,
  PATRON_W,
  spotIndexAt,
  stillWants,
  viewOf,
  type CocoaCounterState,
  type Patron,
} from './logic';

const CC = BALANCE.minigames.cocoaCounter;

/** E down, E up, or walk to a spot (its index in `spots`). */
export type CocoaAction = 'press' | 'release' | { to: number };

export type CocoaBot = (s: CocoaCounterState, mem: Record<string, unknown>) => CocoaAction | null;

/**
 * Fairness: a patron whose hiker has 1 more served than the fewest counts as
 * this many seconds less pressing (a mug sliding to them, this many units
 * further). Claude's call.
 */
const FAIR_SEC = 4;
const FAIR_UNITS = 40;

/** A mug a patron still waits for: the kinds that would do (all of them for "any"). */
interface Need {
  patron: Patron;
  kinds: readonly number[] | 'any';
}

const accepts = (n: Need, kind: number) => n.kinds === 'any' || n.kinds.includes(kind);

/** How far a hiker's served count is past the party's fewest. */
function ahead(s: CocoaCounterState): (owner: string) => number {
  const fewest = Math.min(...s.order.map((id) => s.served[id] ?? 0));
  return (owner) => (s.served[owner] ?? 0) - fewest;
}

/** Seconds until a patron reaches the rail. */
const timeLeft = (s: CocoaCounterState, p: Patron) =>
  (END - (p.x + PATRON_W)) / CC.tiers[s.tier].walk;

/**
 * Every mug still wanted, the most pressing first (the nearest the rail,
 * less pressing for a hiker ahead of the others), less the mugs already
 * sliding toward them (each claims the first need it would meet).
 */
function openNeeds(s: CocoaCounterState): Need[] {
  const lead = ahead(s);
  const urgency = (p: Patron) => timeLeft(s, p) + FAIR_SEC * lead(p.owner);
  const needs: Need[] = s.patrons
    .filter((p) => p.state === 'walk')
    .sort((a, b) => urgency(a) - urgency(b))
    .flatMap((p): Need[] =>
      p.wish.mode === 'several'
        ? stillWants(p).map((k) => ({ patron: p, kinds: [k] }))
        : [{ patron: p, kinds: p.wish.mode === 'any' ? 'any' : p.wish.kinds }],
    );
  for (const m of [...s.mugs].sort((a, b) => a.x - b.x)) {
    // The patron it'll meet first: the one nearest the rail on its counter.
    const k = needs
      .map((n, i) => ({ n, i }))
      .filter(
        ({ n }) =>
          n.patron.counter === m.counter &&
          n.patron.x < m.x &&
          !m.passed.includes(n.patron.id) &&
          accepts(n, m.kind),
      )
      .sort((a, b) => b.n.patron.x - a.n.patron.x)[0]?.i;
    if (k !== undefined) needs.splice(k, 1);
  }
  return needs;
}

/** Online: the other players' hikers in the kitchen. */
const others = (s: CocoaCounterState) =>
  Object.values(s.servers ?? {}).filter((o) => o.server !== s.server);

/** The needs the tray's mugs don't cover yet (each mug covers one, a particular wish first). */
function uncovered(s: CocoaCounterState, needs: Need[]): Need[] {
  const left = [...needs];
  // (Online, nor the others' trays.)
  for (const kind of [...others(s).flatMap((o) => o.tray), ...s.tray]) {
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

/** A bot that acts at most every `pace` seconds (0: every frame). */
export function makeCocoaBot(pace: number): CocoaBot {
  return (s, mem) => {
    if (s.over || s.shiftOver) return null;
    if (pace > 0 && typeof mem.last === 'number' && s.time - mem.last < pace) return null;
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

    // Mugs on the tray: slide the first down the counter with the best wish for it (the
    // nearest the rail, and fair by color).
    const next = s.tray[0];
    if (next !== undefined) {
      const lead = ahead(s);
      let best = -1;
      let bestScore = Infinity;
      for (let c = 0; c < s.counters; c++) {
        const taker = needs
          .filter((n) => n.patron.counter === c && accepts(n, next))
          .sort((a, b) => b.patron.x - a.patron.x)[0];
        if (!taker) continue;
        const score =
          END -
          (taker.patron.x + PATRON_W) +
          Math.abs(s.y - counterY(c, s.counters)) +
          FAIR_UNITS * lead(taker.patron.owner);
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
    // Online each goes for the next one along, so they don't all fetch for the same patron.
    const nth = Object.values(s.servers ?? {}).findIndex((o) => o.server === s.server);
    const want = todo[Math.max(0, Math.min(nth, todo.length - 1))];
    if (!want || s.tray.length >= s.trayMax) return null;
    const kinds = want.kinds === 'any' ? s.brewers.map((b) => b.kind) : want.kinds;
    const cost = (k: number) =>
      farTo(s, spotOf(s, 'brewer', k)) - (s.brewers[k]!.fill > 0 ? 40 : 0);
    const brewer = [...kinds].filter((k) => k < s.kinds).sort((a, b) => cost(a) - cost(b))[0];
    if (brewer === undefined) return null;
    return act(goTo(s, spotOf(s, 'brewer', brewer)));
  };
}

/** The demo bot: it acts at most every [0.12] s. */
export const cocoaCounterBot: CocoaBot = makeCocoaBot(0.12);

/** The sharp bot: acts every frame. */
export const sharpCocoaBot: CocoaBot = makeCocoaBot(0);

/** Online, for a player who's gone: the demo bot, with their hiker. */
export const cocoaSeatBot = (
  s: CocoaCounterState,
  seat: number,
  mem: Record<string, unknown>,
): CocoaAction | null => (s.servers?.[seat] ? cocoaCounterBot(viewOf(s, seat), mem) : null);
