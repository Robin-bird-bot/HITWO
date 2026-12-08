/**
 * Hiker packs on a pass (55-medium-fixes-caps-and-the-shop.md, sections 11
 * to 13): who's in the pool, the types a pack can be, what's sold out, and
 * what buying an item gives. Pure; drawing and opening are in `packOpening`.
 *
 * - **The pool** (13.3): hikers who can be played, aren't open from the
 *   start, and haven't used up their repeats (13.4).
 * - **A type** is offered with at least `minType` hikers in the pool; fewer
 *   is `NONE YET`.
 * - **Sold out:** an item with no hikers left to give. The bundles sell out
 *   with the last Random pack.
 */
import { BALANCE } from '../config/balance';
import { keyCost, lockOf } from '../content/hikerLocks';
import {
  PACKS,
  PACK_TYPES,
  RANDOM_PACKS,
  keyOf,
  packType,
  type ItemId,
  type KeyKind,
  type PackId,
  type PackType,
  type TypeKind,
} from '../content/packs';
import { ROSTER, type RosterHiker } from '../content/roster';
import type { TrailPass, UnopenedPack } from './passes';
import type { Price } from './shop';

type PassLike = Pick<TrailPass, 'record' | 'repeats'>;

/** The pass has this hiker: open from the start, or unlocked. */
export const hasHiker = (pass: PassLike, id: string): boolean =>
  lockOf(id, pass.record.unlocked, false) === 'open';

const starter = (h: RosterHiker) => BALANCE.keys.openFromStart.includes(h.id);

/** Every hiker packs can ever hold: not open from the start (WIP too, for the pickers' rows). */
const PACKABLE = ROSTER.filter((h) => !starter(h));

/** The pool (13.3): playable, not open from the start, with repeats left. */
export function packPool(pass: PassLike): RosterHiker[] {
  return PACKABLE.filter((h) => !h.wip && (pass.repeats[h.id] ?? 0) < BALANCE.packs.repeats);
}

/** A pack's own pool: cut to its type, to variants, or (the Lucky Pack) to hikers the pass doesn't have. */
export function poolFor(pass: PassLike, pack: PackId, typeId?: string): RosterHiker[] {
  const def = PACKS[pack];
  const type = packType(typeId);
  return packPool(pass).filter(
    (h) =>
      (!def.variants || !!h.variantOf) &&
      (!def.lucky || !hasHiker(pass, h.id)) &&
      (!def.type || !type || type.has(h)),
  );
}

export interface TypeChoice {
  type: PackType;
  /** Hikers of this type in the pool. */
  total: number;
  /** Of them, hikers the pass doesn't have. */
  fresh: number;
  /** Enough to be offered (`minType`); else `NONE YET`. */
  offered: boolean;
  /** Two faces for its chip: new hikers first. */
  faces: string[];
}

/**
 * A kind's types for a picker, in order. A type shows when any hiker packs
 * could ever hold has it (so Holiday shows, as `NONE YET`), and classes no
 * one outside the starters has are left out.
 */
export function typeChoices(pass: PassLike, kind: TypeKind): TypeChoice[] {
  const pool = packPool(pass);
  return PACK_TYPES[kind]
    .filter((type) => PACKABLE.some((h) => type.has(h)))
    .map((type) => {
      const members = pool.filter((h) => type.has(h));
      const fresh = members.filter((h) => !hasHiker(pass, h.id));
      return {
        type,
        total: members.length,
        fresh: fresh.length,
        offered: members.length >= BALANCE.packs.minType,
        faces: [...fresh, ...members.filter((h) => hasHiker(pass, h.id))]
          .slice(0, 2)
          .map((h) => h.id),
      };
    });
}

/** The types a pack of this kind can be picked from (offered ones). */
export const offeredTypes = (pass: PassLike, kind: TypeKind): PackType[] =>
  typeChoices(pass, kind)
    .filter((c) => c.offered)
    .map((c) => c.type);

/** Has this item no hikers left to give? Keys never sell out. */
export function soldOut(pass: PassLike, item: ItemId): boolean {
  if (keyOf(item)) return false;
  const def = PACKS[item as PackId];
  if (def.bundle) return RANDOM_PACKS.every((p) => soldOut(pass, p));
  if (def.type) return offeredTypes(pass, def.type).length === 0;
  return poolFor(pass, def.id).length === 0;
}

/** A typed pack's hikers, when the type has fewer than the pack draws: it holds them all (13.3). */
export const holdsAll = (pass: PassLike, pack: PackId, typeId?: string): number | null => {
  const n = poolFor(pass, pack, typeId).length;
  return n > 0 && n < PACKS[pack].draws ? n : null;
};

// ------------------------------------------------------------------ buying

/** What a machine item costs (11.2, 12). */
export function machinePrice(item: ItemId): Price {
  const key = keyOf(item);
  return key ? BALANCE.keys.price[key] : BALANCE.packs.price[item as PackId];
}

/** The pass with a bought pack waiting in the machine's tray (`pass.unopened`, 11.3). */
export function addUnopened<P extends { unopened: UnopenedPack[] }>(
  pass: P,
  pack: PackId,
  type?: string,
): P {
  return { ...pass, unopened: [...pass.unopened, { pack, ...(type ? { type } : {}) }] };
}

/** The pass with a key bought (`pass.keys`, 12). */
export function addKey<P extends { keys: Record<KeyKind, number> }>(pass: P, kind: KeyKind): P {
  return { ...pass, keys: { ...pass.keys, [kind]: pass.keys[kind] + 1 } };
}

/** Keys a Locked hiker takes: their golden-key cost, or one prismatic key (12). */
export const keysFor = (hikerId: string, kind: KeyKind): number =>
  kind === 'prism' ? 1 : keyCost(hikerId);

/**
 * The pass with a Locked hiker opened by its keys, or null when it hasn't
 * enough (nothing is spent). Already-open hikers cost nothing.
 */
export function unlockWithKeys<P extends Pick<TrailPass, 'record' | 'keys'>>(
  pass: P,
  hikerId: string,
  kind: KeyKind,
): P | null {
  if (pass.record.unlocked.includes(hikerId)) return pass;
  const n = keysFor(hikerId, kind);
  if (pass.keys[kind] < n) return null;
  return {
    ...pass,
    keys: { ...pass.keys, [kind]: pass.keys[kind] - n },
    record: { ...pass.record, unlocked: [...pass.record.unlocked, hikerId] },
  };
}
