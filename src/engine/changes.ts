/**
 * What really happened to each hiker (47-opportunities-and-new-challenges.md,
 * section 1.1): the difference between a hiker before and after an action,
 * so the minigame end screen shows exactly what the punishment did (not the
 * game's default "−1 ENERGY").
 *
 * It compares the hiker objects (stats, pack, items, conditions, injuries,
 * tile, XP), not the log. The log is still read for the "why": the shortfall
 * penalty's cause, Fluff Armor's waiver, how far a hiker was sent back, and
 * winnings that didn't fit.
 */
import { CONDITIONS } from '../content/conditions';
import { ITEMS } from '../content';
import { RESOURCES } from '../content/resources';
import type { GameEvent, GameState, Hiker, HikerId, ItemInstance } from './types';

export type ChangeKind =
  | 'move'
  | 'injury'
  | 'condition'
  | 'stat'
  | 'resource'
  | 'caps'
  | 'item'
  | 'uses'
  | 'xp'
  | 'shortfall'
  | 'noRoom'
  | 'waived';

export interface Change {
  kind: ChangeKind;
  /** Stable: "s:energy", "r:wood", "i:trailMix", "c:bleeding". */
  key: string;
  /** In capitals: "BACK ONE TILE", "BLEEDING 2 PHASES", "WOOD", "TRAIL MIX". */
  text: string;
  /** Signed, for stats, resources, items, uses and XP. */
  count?: number;
  /** A gain (green), or a loss (red). */
  gain: boolean;
}

/** The end screen's order: moves, then injuries, conditions, stats, resources, items, XP. */
const ORDER: readonly ChangeKind[] = [
  'waived',
  'move',
  'injury',
  'condition',
  'stat',
  'resource',
  'caps',
  'item',
  'uses',
  'xp',
  'noRoom',
  'shortfall',
];

const STATS = ['energy', 'appetite', 'morale'] as const;

const upper = (s: string) => s.toUpperCase();
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const resourceName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;
const itemName = (id: string) => ITEMS[id]?.name ?? id;

/** Every item a hiker carries or wears, by uid. */
function itemsOf(h: Hiker): Map<string, ItemInstance> {
  const out = new Map<string, ItemInstance>();
  for (const i of h.inventory.bag) out.set(i.uid, i);
  for (const i of Object.values(h.inventory.equipped)) if (i) out.set(i.uid, i);
  return out;
}

/** A condition's length in words: "2 PHASES", "1 DAY". */
function lengthWords(c: { remaining: number; unit: string }): string {
  if (c.unit === 'weather') return '';
  const unit = c.unit.replace(/s$/, '');
  return `${c.remaining} ${upper(c.remaining === 1 ? unit : `${unit}s`)}`;
}

/** The difference for one hiker; `events` are the log's new entries. */
export function hikerChanges(
  before: Hiker,
  after: Hiker,
  events: readonly GameEvent[] = [],
): Change[] {
  const out: Change[] = [];
  const mine = events.filter((e) => 'hikerId' in e && e.hikerId === after.id);

  // Fluff Armor waived a failure: nothing was lost.
  const waived = events.some(
    (e) => e.kind === 'challenge' && e.results.some((r) => r.hikerId === after.id && r.waived),
  );
  if (waived)
    out.push({ kind: 'waived', key: 'waived', text: 'FLUFF ARMOR: NOTHING LOST', gain: true });

  // Over the edge (Coastal Cliff): they stay on the tile (47, section 8.6).
  const fell = events.some(
    (e) => e.kind === 'challenge' && e.results.some((r) => r.hikerId === after.id && r.fell),
  );
  if (fell && after.tileId === before.tileId) {
    out.push({ kind: 'move', key: 'move', text: 'STAYS ON THE TILE', gain: false });
  }

  // Moves: how many times they were sent back.
  if (after.tileId !== before.tileId) {
    const back = mine.filter(
      (e) => e.kind === 'moved' && (e.how === 'back' || e.how === 'blown' || e.how === 'chased'),
    ).length;
    out.push({
      kind: 'move',
      key: 'move',
      text: back <= 1 ? 'BACK ONE TILE' : `BACK ${back} TILES`,
      gain: false,
    });
  }

  // Injuries gained, Black Diamond's party injuries too (59, section 3).
  const party = mine.filter((e) => e.kind === 'partyInjury').length;
  const injuries = after.injuries - before.injuries + party;
  if (injuries > 0) {
    out.push({
      kind: 'injury',
      key: 'injury',
      text: injuries === 1 ? 'INJURY' : `${injuries} INJURIES`,
      gain: false,
    });
  }

  // Conditions gained (or lengthened), and stacks gained.
  for (const c of after.conditions) {
    const was = before.conditions.find((x) => x.id === c.id);
    const def = CONDITIONS[c.id];
    const name = upper(def?.name ?? c.id);
    const good = def?.kind === 'positive';
    if (def?.stacking) {
      const gained = (c.stacks ?? 0) - (was?.stacks ?? 0);
      if (gained > 0) {
        out.push({ kind: 'condition', key: `c:${c.id}`, text: `+${gained} ${name}`, gain: good });
      }
      continue;
    }
    // New, or made longer (a Fall refreshes one they had).
    if (!was || c.unit !== was.unit || c.remaining > was.remaining) {
      const len = lengthWords(c);
      out.push({
        kind: 'condition',
        key: `c:${c.id}`,
        text: len ? `${name} ${len}` : name,
        gain: good,
      });
    }
  }

  // Stats, as signed changes.
  for (const stat of STATS) {
    const n = after.stats[stat] - before.stats[stat];
    if (n) out.push({ kind: 'stat', key: `s:${stat}`, text: upper(stat), count: n, gain: n > 0 });
  }

  // Resources lost and gained.
  const ids = new Set([
    ...Object.keys(before.inventory.resources),
    ...Object.keys(after.inventory.resources),
  ]);
  for (const id of ids) {
    const key = id as keyof Hiker['inventory']['resources'];
    const n = (after.inventory.resources[key] ?? 0) - (before.inventory.resources[key] ?? 0);
    if (n) {
      out.push({
        kind: 'resource',
        key: `r:${id}`,
        text: upper(resourceName(id)),
        count: n,
        gain: n > 0,
      });
    }
  }

  // Caps a hiker won go to the party purse; their row still shows them (47, section 5.5).
  // Caps they paid from it (Citro Tub's extra picks) show as a loss.
  const caps = mine.reduce(
    (n, e) => n + (e.kind === 'gained' ? (e.caps ?? 0) : e.kind === 'lost' ? -(e.caps ?? 0) : 0),
    0,
  );
  if (caps) {
    out.push({
      kind: 'caps',
      key: 'caps',
      text: Math.abs(caps) === 1 ? 'CAP' : 'CAPS',
      count: caps,
      gain: caps > 0,
    });
  }

  // Items lost and gained (an item that broke reads as lost), and uses lost.
  const had = itemsOf(before);
  const has = itemsOf(after);
  const itemCounts = new Map<string, number>();
  for (const [uid, i] of had) {
    if (!has.has(uid)) itemCounts.set(i.itemId, (itemCounts.get(i.itemId) ?? 0) - 1);
  }
  for (const [uid, i] of has) {
    if (!had.has(uid)) itemCounts.set(i.itemId, (itemCounts.get(i.itemId) ?? 0) + 1);
  }
  for (const [itemId, n] of itemCounts) {
    if (n) {
      out.push({
        kind: 'item',
        key: `i:${itemId}`,
        text: upper(itemName(itemId)),
        count: n,
        gain: n > 0,
      });
    }
  }
  const usesLost = new Map<string, { n: number; food: boolean }>();
  for (const [uid, i] of has) {
    const was = had.get(uid);
    if (!was) continue;
    const bites = (was.bitesLeft ?? 0) - (i.bitesLeft ?? 0);
    const uses = (was.usesLeft ?? 0) - (i.usesLeft ?? 0);
    const n = Math.max(0, bites) + Math.max(0, uses);
    if (n > 0) {
      const now = usesLost.get(i.itemId) ?? { n: 0, food: bites > 0 };
      usesLost.set(i.itemId, { n: now.n + n, food: now.food || bites > 0 });
    }
  }
  for (const [itemId, { n, food }] of usesLost) {
    out.push({
      kind: 'uses',
      key: `u:${itemId}`,
      text: `${upper(itemName(itemId))} ${food ? plural(n, 'BITE', 'BITES') : plural(n, 'USE', 'USES')}`,
      count: -n,
      gain: false,
    });
  }

  // XP gained.
  const xp = after.xp - before.xp;
  if (xp > 0) out.push({ kind: 'xp', key: 'xp', text: 'XP', count: xp, gain: true });

  // Winnings that didn't fit in the pack.
  const noRoom = mine.reduce((n, e) => n + (e.kind === 'gained' ? (e.noRoom ?? 0) : 0), 0);
  if (noRoom > 0) {
    out.push({ kind: 'noRoom', key: 'noRoom', text: `NO ROOM: ${noRoom} LOST`, gain: false });
  }

  // The shortfall penalty, and why: "NOT ENOUGH WOOD: −4 ENERGY".
  for (const e of mine) {
    if (e.kind !== 'shortfall') continue;
    out.push({
      kind: 'shortfall',
      key: 'shortfall',
      text: `NOT ENOUGH ${upper(e.what)}: ${upper(e.penalty)}`,
      gain: false,
    });
  }

  return out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}

/** The changes for these hikers between two states (`after` came from `before`). */
export function changesBetween(
  before: GameState,
  after: GameState,
  hikerIds: readonly HikerId[],
): Record<HikerId, Change[]> {
  const events = after.log.filter((e) => e.id >= before.nextEventId);
  const out: Record<HikerId, Change[]> = {};
  for (const id of hikerIds) {
    const was = before.hikers.find((h) => h.id === id);
    const now = after.hikers.find((h) => h.id === id);
    if (was && now) out[id] = hikerChanges(was, now, events);
  }
  return out;
}
