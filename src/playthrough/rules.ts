/**
 * What may never happen in a hike (91-final-clean-up.md, section 7): the bot
 * looks after every move, and any line this returns is a failure.
 */
import { CONDITIONS, ITEMS } from '../content';
import { PRESENT_ID } from '../content/items/presents';
import { isHikeOver, statMax } from '../engine';
import {
  PHASES,
  type GameEvent,
  type GameState,
  type Hiker,
  type ItemInstance,
  type StatName,
} from '../engine/types';

const STATS: readonly StatName[] = ['energy', 'appetite', 'morale'];

/** The conditions that move a bar while they last. */
const SHIFTS = new Set(
  Object.values(CONDITIONS).flatMap((c) => ('shift' in c && c.shift ? [c.name] : [])),
);

/** Every item somebody has or that waits somewhere, with where it is. */
export function itemsIn(state: GameState): { item: ItemInstance; at: string }[] {
  const out: { item: ItemInstance; at: string }[] = [];
  for (const h of state.hikers) {
    for (const item of h.inventory.bag) out.push({ item, at: `${h.name}’s bag` });
    for (const item of Object.values(h.inventory.equipped)) {
      if (item) out.push({ item, at: `${h.name}, worn` });
    }
  }
  for (const t of Object.values(state.section.tiles)) {
    for (const w of t.waiting ?? []) out.push({ item: w.item, at: `waiting on ${t.id}` });
  }
  if (state.party?.trinket) out.push({ item: state.party.trinket, at: 'the level-up reel' });
  return out;
}

/** What's new in the log since `before`. */
export const newEvents = (before: GameState, after: GameState): GameEvent[] =>
  after.log.filter((e) => e.id >= before.nextEventId);

/** The log's own ways of saying an item only changed hands or places. */
const STILL_HERE = new Set([
  'dressed',
  'give',
  'swap',
  'pickedUp',
  'gained',
  'item',
  'found',
  'crafted',
]);

function itemRules(before: GameState, after: GameState): string[] {
  const out: string[] = [];
  const where = new Map<string, string>();
  for (const { item, at } of itemsIn(after)) {
    const other = where.get(item.uid);
    if (other)
      out.push(`${ITEMS[item.itemId]?.name ?? item.itemId} is in two places: ${other}, ${at}`);
    where.set(item.uid, at);
    if (!ITEMS[item.itemId]) out.push(`there’s no item called ${item.itemId}`);
  }
  // An item that's gone has to say so in the log. A new section leaves the old one's tiles behind.
  let said: string | undefined;
  for (const { item, at } of itemsIn(before)) {
    if (where.has(item.uid)) continue;
    if (after.sectionIndex !== before.sectionIndex && at.startsWith('waiting')) continue;
    said ??= JSON.stringify(newEvents(before, after).filter((e) => !STILL_HERE.has(e.kind)));
    // A Present is named by its color, not its item.
    const named =
      item.itemId === PRESENT_ID ? /"(presentOpened|presentGone|wrapped)"/.test(said) : false;
    if (!named && !said.includes(`"${item.itemId}"`)) {
      out.push(
        `${ITEMS[item.itemId]?.name ?? item.itemId} is gone from ${at}, and nothing says why`,
      );
    }
  }
  return out;
}

const when = (s: GameState) => s.day * PHASES.length + PHASES.indexOf(s.phase);

/**
 * A bar's top around a move: a night's bonus may have ended with it, and a
 * plush hiker's Energy and Appetite are one bar (Stuffing).
 */
function topOf(before: GameState, after: GameState, h: Hiker, stat: StatName): number {
  const was = before.hikers.find((x) => x.id === h.id) ?? h;
  const stats = stat === 'morale' ? [stat] : (['energy', 'appetite'] as const);
  const tops = (s: GameState, who: Hiker) =>
    (h.family === 'plush' ? stats : [stat]).map((one) => statMax(s, who, one));
  return Math.max(...tops(before, was), ...tops(after, h));
}

/**
 * The trail recap's record at a hike's end (97-co-op-changes.md, section 2):
 * every section kept has its visited tiles, everywhere its moves went among
 * them. One without them would draw as blank squares.
 */
export function recapRules(state: GameState): string[] {
  if (!state.trail) return ['the hike has no trail record'];
  return state.trail.sections.flatMap((s) => {
    const seen = new Set(s.visited ?? []);
    const went = state.trail!.moves.filter((m) => m.s === s.index).flatMap((m) => [m.from, m.to]);
    const missed = [s.map.trailheadId, ...went].filter((id) => !seen.has(id));
    return missed.length
      ? [`the recap of section ${s.index} is missing ${[...new Set(missed)].join(', ')}`]
      : [];
  });
}

/** Everything wrong with the hike after a move. */
export function broken(before: GameState, after: GameState): string[] {
  const out: string[] = [];
  for (const h of after.hikers) {
    if (h.status === 'abandoned') continue;
    for (const stat of STATS) {
      const n = h.stats[stat];
      const max = topOf(before, after, h, stat);
      const was = before.hikers.find((x) => x.id === h.id)?.stats[stat] ?? 0;
      // Only a positive condition lifts a bar past its top (stats.ts's pastMax), or the helping hand.
      const lifted = newEvents(before, after).some(
        (e) =>
          e.kind === 'debug' ||
          (e.kind === 'stat' && e.hikerId === h.id && e.to > max && SHIFTS.has(e.cause)),
      );
      if (!Number.isInteger(n) || n < 0 || (n > max && n > was && !lifted)) {
        out.push(`${h.name}’s ${stat} is ${n} of ${max}`);
      }
    }
    if (!Number.isInteger(h.injuries) || h.injuries < 0)
      out.push(`${h.name} has ${h.injuries} injuries`);
    if (!after.section.tiles[h.tileId])
      out.push(`${h.name} is on ${h.tileId}, which doesn’t exist`);
    for (const [id, n] of Object.entries(h.inventory.resources)) {
      if (!Number.isInteger(n) || (n ?? 0) < 0) out.push(`${h.name} has ${n} ${id}`);
    }
    for (const c of h.conditions) {
      const left = c.remaining;
      if (!(left >= 0)) out.push(`${h.name}’s ${c.id} has ${left} left`);
    }
  }
  if (!Number.isInteger(after.caps) || after.caps < 0) out.push(`the party has ${after.caps} caps`);
  if (!Number.isInteger(after.abundance) || after.abundance < 0) {
    out.push(`Abundance is ${after.abundance}`);
  }
  if (when(after) < when(before)) {
    out.push(
      `it went from day ${before.day}, ${before.phase}, back to ${after.day}, ${after.phase}`,
    );
  }
  if (after.sectionIndex < before.sectionIndex) out.push('the party went back a section');
  if (isHikeOver(after) && !isHikeOver(before)) out.push(...recapRules(after));
  out.push(...itemRules(before, after));
  return out;
}

/** Where two hikes first differ ("hikers.0.stats.energy: 4 or 5"), or undefined when they're the same. */
export function difference(a: unknown, b: unknown, path = ''): string | undefined {
  if (a === b || (a ?? null) === (b ?? null)) return undefined;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) {
    return `${path}: ${JSON.stringify(a)?.slice(0, 80)} or ${JSON.stringify(b)?.slice(0, 80)}`;
  }
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    const found = difference(x[k], y[k], path ? `${path}.${k}` : k);
    if (found) return found;
  }
  return undefined;
}

/**
 * The first object that's in the hike twice: changing one place would change
 * the other too, until a save (or another player's copy) comes back with two.
 */
export function shared(state: GameState): string | undefined {
  const seen = new Map<object, string>();
  const walk = (v: unknown, path: string): string | undefined => {
    if (!v || typeof v !== 'object') return undefined;
    const other = seen.get(v);
    if (other !== undefined) return `${other} and ${path}`;
    seen.set(v, path);
    for (const [k, x] of Object.entries(v)) {
      const found = walk(x, path ? `${path}.${k}` : k);
      if (found) return found;
    }
    return undefined;
  };
  // The log is only ever added to, so what it shares can't change.
  return walk({ ...state, log: [] }, '');
}
