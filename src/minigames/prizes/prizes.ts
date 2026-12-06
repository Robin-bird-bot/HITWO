/**
 * The opportunity games' prizes (docs/design/47-opportunities-and-new-challenges.md,
 * section 5; Wyatt, Dec 4).
 *
 * - **Everyone takes part, and keeps their own winnings:** a game's result
 *   has every hiker passing, and `wins` says what each one won.
 * - **A prize is small, medium or big.** As resources it's more of them at
 *   higher tiers. From Tier II some resource prizes are stats instead:
 *   Morale (the weaker reward) for a small prize, Energy or Appetite (the
 *   better ones) for a medium or big one, more of them at higher tiers.
 * - **Resource prizes** are random from the place's resources: the
 *   `resources` setting (the biome's, from the tile), or all 16 in the
 *   testing tab.
 * - Items are rolled by the engine (`ItemPrize`); the games only say what kind.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { RESOURCE_BY_ID, RESOURCES } from '../../content/resources';
import type { ResourceId } from '../../engine/types';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type {
  ItemPrize,
  MinigameResult,
  MinigameSettings,
  Tier,
  Win,
  WinCondition,
} from '../types';

const PZ = BALANCE.minigames.prizes;

export type PrizeSize = 'small' | 'medium' | 'big';
export type StatName = 'energy' | 'appetite' | 'morale';

export type Prize =
  | { kind: 'resources'; ids: string[] }
  | { kind: 'stat'; stat: StatName; n: number }
  | { kind: 'caps'; n: number }
  | { kind: 'item'; item: ItemPrize; quality?: number }
  | { kind: 'condition'; condition: WinCondition; label: string }
  | { kind: 'nothing' };

/** The resources prizes come from: the `resources` setting (ids, comma-separated), or all of them. */
export function resourcePool(settings: MinigameSettings): string[] {
  const given = typeof settings.resources === 'string' ? settings.resources.split(',') : [];
  const known = given.map((id) => id.trim()).filter((id) => RESOURCE_BY_ID.has(id as ResourceId));
  return known.length ? known : RESOURCES.map((r) => r.id);
}

/** N random resources from the pool, one id each. */
export function someResources(rng: RngState, pool: readonly string[], n: number): string[] {
  return Array.from({ length: n }, () => pick(rng, pool));
}

/**
 * A prize of a size at a tier: resources, or (from Tier II, some of the
 * time) a stat. Always uses the same numbers from the RNG, so a game's
 * other rolls stay in step whatever it rolls.
 */
export function rollPrize(
  rng: RngState,
  size: PrizeSize,
  tier: Tier,
  pool: readonly string[],
): Prize {
  const asStat = nextFloat(rng) < PZ.statChance[tier];
  const energy = nextFloat(rng) < 0.5;
  const ids = someResources(rng, pool, PZ.resources[size][tier]);
  if (!asStat) return { kind: 'resources', ids };
  if (size === 'small') return { kind: 'stat', stat: 'morale', n: PZ.morale[tier] };
  return { kind: 'stat', stat: energy ? 'energy' : 'appetite', n: PZ.stat[size][tier] };
}

/** A prize twice over (Rocco's double or nothing). */
export function doubled(p: Prize): Prize {
  switch (p.kind) {
    case 'resources':
      return { kind: 'resources', ids: [...p.ids, ...p.ids] };
    case 'stat':
    case 'caps':
      return { ...p, n: p.n * 2 };
    default:
      return p;
  }
}

const name = (id: string) => (RESOURCE_BY_ID.get(id as ResourceId)?.name ?? id).toUpperCase();

/** Resource ids counted: [["WOOD", 2], ["FISH", 1]], in the order they first show up. */
export function counted(ids: readonly string[]): [string, number][] {
  const out = new Map<string, number>();
  for (const id of ids) out.set(id, (out.get(id) ?? 0) + 1);
  return [...out.entries()];
}

const ITEM_WORDS: Readonly<Record<ItemPrize, string>> = {
  any: 'AN ITEM',
  tier3: 'A TIER III ITEM',
  shelter: 'A SHELTER',
  gear: 'A TOOL, CLOTHES OR BLUEPRINT',
  trailMix: 'A TRAIL MIX',
  ofTier: 'AN ITEM',
};

/** A prize in words, for the game's screen: "2 WOOD, 1 FISH", "+2 ENERGY", "3 CAPS". */
export function prizeLabel(p: Prize): string {
  switch (p.kind) {
    case 'resources':
      return counted(p.ids)
        .map(([id, n]) => `${n} ${name(id)}`)
        .join(', ');
    case 'stat':
      return `+${p.n} ${p.stat.toUpperCase()}`;
    case 'caps':
      return `${p.n} CAP${p.n === 1 ? '' : 'S'}`;
    case 'item':
      return ITEM_WORDS[p.item];
    case 'condition':
      return p.label;
    case 'nothing':
      return 'NOTHING';
  }
}

/** A prize added to a hiker's winnings. */
export function addPrize(w: Win, p: Prize): Win {
  switch (p.kind) {
    case 'resources':
      return p.ids.length ? { ...w, resources: [...(w.resources ?? []), ...p.ids] } : w;
    case 'stat':
      return { ...w, [p.stat]: (w[p.stat] ?? 0) + p.n };
    case 'caps':
      return { ...w, caps: (w.caps ?? 0) + p.n };
    case 'item':
      return {
        ...w,
        items: [...(w.items ?? []), p.item],
        ...(p.quality ? { itemQuality: Math.max(w.itemQuality ?? 0, p.quality) } : {}),
      };
    case 'condition':
      return { ...w, conditions: [...(w.conditions ?? []), p.condition] };
    case 'nothing':
      return w;
  }
}

/** Whether a hiker won anything at all (what they paid doesn't count). */
export const wonAnything = (w: Win | undefined): boolean =>
  !!w &&
  !!(
    w.resources?.length ||
    w.energy ||
    w.appetite ||
    w.morale ||
    w.caps ||
    w.items?.length ||
    w.conditions?.length
  );

/** A hiker's winnings in words, for the end screen: "+2 WOOD, +1 ENERGY, A SHELTER". */
export function winText(w: Win | undefined): string {
  if (!w) return '';
  const parts: string[] = [];
  for (const [id, n] of counted(w.resources ?? [])) parts.push(`+${n} ${name(id)}`);
  if (w.energy) parts.push(`+${w.energy} ENERGY`);
  if (w.appetite) parts.push(`+${w.appetite} APPETITE`);
  if (w.morale) parts.push(`+${w.morale} MORALE`);
  if (w.caps) parts.push(`+${w.caps} CAP${w.caps === 1 ? '' : 'S'}`);
  for (const i of w.items ?? []) parts.push(ITEM_WORDS[i]);
  for (const c of w.conditions ?? []) parts.push(c.id.toUpperCase());
  for (const [id, n] of counted(w.paid ?? [])) parts.push(`−${n} ${name(id)}`);
  if (w.capsPaid) parts.push(`−${w.capsPaid} CAP${w.capsPaid === 1 ? '' : 'S'}`);
  return parts.join(', ');
}

/** An opportunity game's result: everyone takes part (so passes), with what each won. */
export function winsResult(
  order: readonly string[],
  wins: Readonly<Record<string, Win>>,
): MinigameResult {
  return {
    safe: [...order],
    hit: [],
    wording: 'passed-failed',
    wins: Object.fromEntries(order.map((id) => [id, wins[id] ?? {}])),
  };
}
