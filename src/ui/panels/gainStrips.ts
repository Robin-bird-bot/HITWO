/**
 * Gains and losses by each hiker's party frame (42-phase-12e.md, section 1).
 * Anything a hiker gains or loses that isn't from their own scavenge or
 * crafting window, eating, or a drag in the pack: a Resource Pack or a
 * Present, Dog Mom, a night event, a punishment, Raccoon Shuffle's steals, a
 * hiker giving to another. Pure, so it's tested.
 *
 * Each becomes a strip: the source's name on a tag and a chip per resource or
 * item, +2 on green or −1 on red. A resource that didn't fit shows greyed,
 * with "No room" under it.
 */
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { RESOURCES } from '../../content/resources';
import type { GameEvent, GameState, HikerId, ResourceId, StatName } from '../../engine';

export interface StripChip {
  key: string;
  name: string;
  image?: string;
  /** A stat (Raccoon Shuffle's stat cards): drawn with its icon. */
  icon?: 'zap' | 'utensils' | 'heart';
  /** +2 for a gain, −1 for a loss. */
  count: number;
  /** It didn't fit in the pack: lost. */
  noRoom?: true;
}

export interface Strip {
  /** The event it came from, and the hiker's side of it. */
  key: string;
  hikerId: HikerId;
  /** The tag: "DOG MOM", "RESOURCE PACK", "FROM ASH". */
  source: string;
  chips: StripChip[];
  loss: boolean;
}

const resName = (id: ResourceId) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** Same things together: 2 Wood is one chip, +2. */
const STAT_CHIP = {
  energy: { name: 'Energy', icon: 'zap' },
  appetite: { name: 'Appetite', icon: 'utensils' },
  morale: { name: 'Morale', icon: 'heart' },
} as const;

export function chipsOf(
  resources: readonly ResourceId[],
  items: readonly string[],
  sign: 1 | -1,
  noRoom: readonly ResourceId[] = [],
  noRoomOther = 0,
  stats: Partial<Record<StatName, number>> = {},
): StripChip[] {
  const out: StripChip[] = [];
  const add = (key: string, name: string, image: string | undefined, extra?: { noRoom: true }) => {
    const was = out.find((c) => c.key === key);
    if (was) was.count += sign;
    else out.push({ key, name, ...(image ? { image } : {}), count: sign, ...extra });
  };
  for (const r of resources) add(`r:${r}`, resName(r), ASSETS.resources[r]);
  for (const i of items) {
    const art = ITEMS[i]?.art;
    add(`i:${i}`, ITEMS[i]?.name ?? i, art === null ? undefined : ASSETS.itemArt(art ?? i));
  }
  for (const r of noRoom) add(`x:${r}`, resName(r), ASSETS.resources[r], { noRoom: true });
  if (noRoomOther > 0) {
    out.push({ key: 'x:other', name: 'Resources', count: noRoomOther * sign, noRoom: true });
  }
  for (const [stat, n] of Object.entries(stats) as [StatName, number][]) {
    if (n) out.push({ key: `s:${stat}`, ...STAT_CHIP[stat], count: n * sign });
  }
  return out;
}

const upper = (s: string) => s.toUpperCase();

/** The strips these new log events make, in order. */
export function stripsFrom(state: GameState, events: readonly GameEvent[]): Strip[] {
  const nameOf = (id: HikerId) => state.hikers.find((h) => h.id === id)?.name ?? id;
  const out: Strip[] = [];
  for (const e of events) {
    switch (e.kind) {
      case 'gained': {
        if (!e.hikerId) break;
        const ids = e.noRoomIds ?? [];
        const chips = chipsOf(e.resources, e.items, 1, ids, (e.noRoom ?? 0) - ids.length);
        if (chips.length) {
          out.push({
            key: `${e.id}`,
            hikerId: e.hikerId,
            source: upper(e.cause),
            chips,
            loss: false,
          });
        }
        break;
      }
      case 'lost': {
        const chips = chipsOf(e.resources, e.items, -1, [], 0, e.stats);
        if (chips.length) {
          out.push({
            key: `${e.id}`,
            hikerId: e.hikerId,
            source: upper(e.cause),
            chips,
            loss: true,
          });
        }
        break;
      }
      case 'swap':
        for (const [from, to, side] of [
          [e.fromId, e.toId, e.gives],
          [e.toId, e.fromId, e.gets],
        ] as const) {
          const res = Object.entries(side.resources).flatMap(([r, n]) =>
            Array<ResourceId>(n ?? 0).fill(r),
          );
          if (!res.length && !side.items.length) continue;
          out.push({
            key: `${e.id}:${from}:from`,
            hikerId: from,
            source: `TO ${upper(nameOf(to))}`,
            chips: chipsOf(res, side.items, -1),
            loss: true,
          });
          out.push({
            key: `${e.id}:${from}:to`,
            hikerId: to,
            source: `FROM ${upper(nameOf(from))}`,
            chips: chipsOf(res, side.items, 1),
            loss: false,
          });
        }
        break;
      case 'give': {
        const res = e.resource ? Array<ResourceId>(e.count ?? 1).fill(e.resource) : [];
        const items = e.itemId ? [e.itemId] : [];
        out.push({
          key: `${e.id}:from`,
          hikerId: e.fromId,
          source: e.taken ? `TAKEN BY ${upper(nameOf(e.toId))}` : `TO ${upper(nameOf(e.toId))}`,
          chips: chipsOf(res, items, -1),
          loss: true,
        });
        out.push({
          key: `${e.id}:to`,
          hikerId: e.toId,
          source: `FROM ${upper(nameOf(e.fromId))}`,
          chips: chipsOf(res, items, 1),
          loss: false,
        });
        break;
      }
      case 'presentOpened':
        if (e.items?.length) {
          out.push({
            key: `${e.id}`,
            hikerId: e.hikerId,
            source: 'PRESENT',
            chips: chipsOf(
              [],
              e.items.map((i) => i.itemId),
              1,
            ),
            loss: false,
          });
        }
        break;
    }
  }
  return out;
}

/** How long a strip stays before its chips fly in (or it fades): the hold, plus a little per extra chip. */
export const stripHoldMs = (strip: Pick<Strip, 'chips'>): number =>
  BALANCE.ui.strips.holdMs + Math.max(0, strip.chips.length - 1) * BALANCE.ui.strips.perChipMs;

/** "Mom · Dog Mom: +1 Wood." for the Trail Log. */
export function stripLine(name: string, cause: string, chips: readonly StripChip[]): string {
  const parts = chips.map((c) =>
    c.noRoom
      ? `${Math.abs(c.count)} ${c.name} (no room)`
      : `${c.count > 0 ? '+' : '−'}${Math.abs(c.count)} ${c.name}`,
  );
  return `${name} · ${cause}: ${parts.join(', ')}.`;
}
