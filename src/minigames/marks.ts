/**
 * How each hiker is doing, read from any turn game's state for the other
 * players' corner strip (88-minigames-online.md, section 4): a tick or a
 * cross once their turn's over, who's playing now, and a score in the games
 * that count one.
 *
 * The games keep these the same way (`turns`, `wins`, `record`), so one
 * reader does for all of them; the few that don't are read by what they have
 * (`status` in Trails; `out` in Birdsong, Honey Beekout and Rock Climb;
 * `lives` and `active` in Dodge).
 */
import type { HikerMark, HikerMarks } from './online';
import type { MinigameResult, Win } from './types';

/** The parts of a game's state this reads, if it has them. */
interface Loose {
  over?: boolean;
  order?: readonly string[];
  queue?: readonly string[];
  turns?: { order: readonly string[]; at?: number; done: Readonly<Record<string, boolean>> };
  status?: Readonly<Record<string, string>>;
  out?: readonly string[];
  /** Dodge: each hiker's hearts, and who's in the box. */
  lives?: unknown;
  active?: unknown;
  wins?: Readonly<Record<string, Win | undefined>>;
  record?: Readonly<Record<string, unknown>>;
}

/** How many things a hiker has won: each resource, item and point, and their caps as one. */
export function winCount(w: Win | undefined): number {
  if (!w) return 0;
  return (
    (w.resources?.length ?? 0) +
    (w.items?.length ?? 0) +
    (w.energy ?? 0) +
    (w.appetite ?? 0) +
    (w.morale ?? 0) +
    (w.caps ? 1 : 0)
  );
}

/** A hiker's score, in a game that counts one. */
function scoreOf(g: Loose, id: string): number | undefined {
  if (g.wins) return winCount(g.wins[id]);
  const r = g.record?.[id];
  if (typeof r === 'number') return r;
  if (typeof r === 'object' && r !== null) {
    const { matched, swats } = r as { matched?: unknown; swats?: unknown };
    if (typeof matched === 'number') return matched;
    if (typeof swats === 'number') return swats;
  }
  return undefined;
}

/** A hiker's own hearts, in a game that keeps them for each (Dodge). */
function heartsOf(g: Loose, id: string): number | undefined {
  if (typeof g.lives !== 'object' || g.lives === null) return undefined;
  const n = (g.lives as Record<string, unknown>)[id];
  return typeof n === 'number' ? n : undefined;
}

/** Every hiker's mark, or null for a game this can't read. `ended`: its result, once it's over. */
export function marksOf(game: unknown, ended?: MinigameResult): HikerMarks | null {
  if (typeof game !== 'object' || game === null) return null;
  const g = game as Loose;
  const order = g.turns?.order ?? g.order;
  if (!order) return null;
  const at = (id: string): HikerMark['mark'] => {
    if (ended) return ended.safe.includes(id) ? 'passed' : 'failed';
    if (g.turns && id in g.turns.done) return g.turns.done[id] ? 'passed' : 'failed';
    const s = g.status?.[id];
    if (s === 'passed' || s === 'failed') return s;
    return g.out?.includes(id) || heartsOf(g, id) === 0 ? 'failed' : null;
  };
  const next = order.find((id) =>
    typeof g.active === 'string' && heartsOf(g, id) !== undefined
      ? g.active === id
      : g.status
        ? g.status[id] === 'now'
        : at(id) === null && (!g.queue || g.queue[0] === id),
  );
  return Object.fromEntries(
    order.map((id) => {
      const mark = at(id);
      const score = scoreOf(g, id);
      return [
        id,
        {
          mark,
          ...(!g.over && id === next && mark === null ? { now: true as const } : {}),
          ...(score === undefined ? {} : { score }),
        },
      ];
    }),
  );
}
