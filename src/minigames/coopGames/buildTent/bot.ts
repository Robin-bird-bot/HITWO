/**
 * Build-a-Tent's bot (89-co-op-games.md, section 4.3): it knows the maze.
 * Every bot works out who should do what from the game alone, so they never
 * go for the same thing, and one helps whoever it plays with:
 *
 * - someone behind a gate gets its button held until they're out;
 * - whoever holds a piece takes it to camp;
 * - pieces nobody needs a gate for come first, each to whoever is nearest;
 * - then one stands on a gate's button, and another goes through.
 *
 * It never uses the flashlight.
 */
import { BALANCE } from '../../../config/balance';
import type { CoopBot } from '../frame';
import { STEP, type Spot, type Way } from '../walk';
import { canEnter, isLight, type TentAct, type TentState } from './logic';
import { distances } from '../grid';
import { gateFor, inCamp, reachOf, type Reach, type TentMap } from './maze';

const { bot: BOT } = BALANCE.coopGames.buildTent;

/** A maze's gates never move, so what they shut in is worked out once. */
const reaches = new WeakMap<TentMap, Reach>();
function reachIn(m: TentMap): Reach {
  let r = reaches.get(m);
  if (!r) reaches.set(m, (r = reachOf(m)));
  return r;
}

/** The maze with the gates at these places in `gates` open, and the rest shut. */
const shutBut =
  (m: TentMap, open: readonly number[]) =>
  (x: number, y: number): boolean =>
    m.gates.some((g, i) => !open.includes(i) && g.x === x && g.y === y);

/** Where everyone should go now, by place (null: nowhere). */
export function tentPlan(s: TentState): (Spot | null)[] {
  const m = s.map;
  const reach = reachIn(m);
  const goals: (Spot | null)[] = s.walkers.map(() => null);
  const busy = new Set<number>();
  const from = new Map<string, number[][]>();
  const steps = (i: number, to: Spot): number => {
    const key = `${to.x},${to.y}`;
    if (!from.has(key)) from.set(key, distances(m, [to]));
    const w = s.walkers[i]!;
    return from.get(key)![w.y]![w.x]!;
  };
  const give = (i: number, to: Spot) => {
    goals[i] = { x: to.x, y: to.y };
    busy.add(i);
  };
  const nearest = (to: Spot, could: (i: number) => boolean): number | undefined =>
    s.walkers
      .map((_, i) => i)
      .filter((i) => !busy.has(i) && could(i))
      .sort((a, b) => steps(a, to) - steps(b, to) || a - b)[0];
  const button = (g: number): Spot => ({ x: m.gates[g]!.bx, y: m.gates[g]!.by });
  /** The gate each one is shut in by (-1: none). */
  const behind = s.walkers.map((w) => gateFor(reach, w));

  // Someone's in there: hold the gate for them.
  for (const g of m.gates.keys()) {
    if (!behind.includes(g)) continue;
    const i = nearest(button(g), (k) => behind[k] !== g);
    if (i !== undefined) give(i, button(g));
  }
  s.walkers.forEach((w, i) => {
    if (w.holds !== null && !isLight(s, w.holds) && !busy.has(i)) give(i, m.camp);
  });
  const out = s.things
    .filter((t) => t.kind !== 'flashlight' && t.at === 'ground')
    .map((t) => ({ t, gate: gateFor(reach, t) }));
  const empty = (i: number) => s.walkers[i]!.holds === null || isLight(s, s.walkers[i]!.holds);
  // Someone in there gets the piece that's in there.
  const pieces = out.filter((o) => o.gate < 0 || behind.includes(o.gate)).map((o) => o.t);
  while (pieces.length) {
    let best: { i: number; k: number; d: number } | null = null;
    pieces.forEach((t, k) => {
      const { gate } = out.find((o) => o.t === t)!;
      const i = nearest(t, (n) => empty(n) && (gate < 0 || behind[n] === gate));
      if (i !== undefined && (!best || steps(i, t) < best.d)) best = { i, k, d: steps(i, t) };
    });
    if (!best) break;
    const { i, k } = best as { i: number; k: number };
    give(i, pieces.splice(k, 1)[0]!);
  }
  for (const g of m.gates.keys()) {
    const there = out.filter((o) => o.gate === g).map((o) => o.t);
    if (!there.length || behind.includes(g)) continue;
    const holder = nearest(button(g), () => true);
    if (holder === undefined) break;
    give(holder, button(g));
    for (const t of there) {
      const i = nearest(t, empty);
      if (i !== undefined) give(i, t);
    }
  }
  return goals;
}

/** The first way along to a goal, by no gate it doesn't need, and round the flashlights when that can be done. */
function wayTo(s: TentState, from: Spot, to: Spot): Way | null {
  const reach = reachIn(s.map);
  const shut = shutBut(s.map, [gateFor(reach, from), gateFor(reach, to)]);
  const light = (x: number, y: number) =>
    s.things.some((t) => t.kind === 'flashlight' && t.at === 'ground' && t.x === x && t.y === y);
  let dist = distances(s.map, [to], (x, y) => shut(x, y) || light(x, y));
  if (dist[from.y]![from.x]! < 0) dist = distances(s.map, [to]);
  const d = dist[from.y]![from.x]!;
  const way = STEP.findIndex(([dx, dy]) => dist[from.y + dy]?.[from.x + dx] === d - 1);
  return d > 0 && way >= 0 ? (way as Way) : null;
}

export const tentBot: CoopBot<TentState, TentAct> = (s, place, mem, _rng, time) => {
  const w = s.walkers[place];
  if (!w || s.end) return null;
  // It puts the flashlight down, but never into someone's hands: it steps away first.
  const light = isLight(s, w.holds);
  const here = (o: Spot) => o.x === w.x && o.y === w.y;
  if (
    light &&
    !s.walkers.some((o, i) => i !== place && o.holds === null && here(o)) &&
    !s.things.some((o) => o.at === 'ground' && here(o))
  )
    return { k: 'drop' };
  const stop: TentAct | null = w.want.length ? { k: 'go', ways: [] } : null;
  // It looks again at every tile, and when anyone gets to one.
  const now = [
    ...s.walkers.flatMap((o) => [o.x, o.y, o.holds, !!o.left]),
    ...s.things.map((o) => o.at),
  ].join();
  if (now !== mem.seen) {
    mem.seen = now;
    const goal = tentPlan(s)[place] ?? null;
    const key = goal ? `${goal.x},${goal.y}` : '';
    if (key !== mem.goal) {
      mem.goal = key;
      mem.from = time + BOT.thinkSec;
    }
    const camp = goal && inCamp(s.map, goal.x, goal.y) && inCamp(s.map, w.x, w.y);
    mem.way = goal && !camp ? wayTo(s, w, goal) : null;
    // Off the tile, too, when what it wants is under its feet: it was just put down.
    if (light || (goal && !camp && here(goal) && w.left))
      mem.way ??= STEP.findIndex(([dx, dy]) => canEnter(s, w.x + dx, w.y + dy));
  }
  const way = mem.way as Way | null;
  if (way === null || time < (mem.from as number)) return stop;
  return w.want.length === 1 && w.want[0] === way ? null : { k: 'go', ways: [way] };
};
