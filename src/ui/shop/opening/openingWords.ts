/**
 * Opening a pack's words (55-game-text.md, "Opening a pack"; 56-game-text.md,
 * "Opening a pack": repeats pay as they turn, and choosing is among the new
 * hikers).
 */
import type { Rarity } from '../../../content/hikerLocks';
import { PACKS, packType, type PackId } from '../../../content/packs';
import { ROSTER_BY_ID } from '../../../content/roster';

export const RIP_LINE = 'SWIPE ACROSS THE TOP TO RIP IT OPEN';
export const RIP_OR = 'OR CLICK THE PACK';

/** The box's line; once every pack is opened, without "pick the next one" (Claude's call). */
export const bundleLine = (n: number, opened: number): string =>
  opened >= n
    ? `${n} RANDOM PACKS · ALL OPENED`
    : `${n} RANDOM PACKS · ${opened} OF ${n} OPENED · PICK THE NEXT ONE`;
export const OPEN = 'OPEN';
export const OPENED = '✓ OPENED';
export const youKept = (names: readonly string[]): string =>
  `YOU KEPT ${names.map((n) => n.toUpperCase()).join(' AND ')}`;
export const LEAVE = 'LEAVE NOW AND THE REST WAIT IN THE TRAY';

export const CHOOSE_TITLE = 'Choose 1 New Hiker';
export const TURN_LINE = 'TURN THEM OVER · REPEATS PAY AS THEY TURN · THEN CHOOSE 1 NEW HIKER';
export const CHOOSE_LINE = 'ALL TURNED OVER · CLICK 1 TO KEEP IT';
export const REVEAL_ALL = 'REVEAL ALL';
export const FOOT = 'REPEATS PAY WHEN THEY TURN OVER · EACH HIKER CAN REPEAT 3 TIMES';
export const MINI_TITLE = 'You Get Both';
export const TAKE_BOTH = 'TAKE BOTH ▶';
export const take = (name: string): string => `TAKE ${name.toUpperCase()} ▶`;
/** No new card: every repeat has paid already. */
export const ALL_REPEATS = 'All Repeats';
export const COLLECT = 'COLLECT ▶';
/** The Mini Pack with two repeats. */
export const DONE = 'DONE ▶';

/**
 * The title, the line under it and the button while the cards are out (56,
 * section 23.1). The Mini Pack says nothing while turning, as before.
 */
export function revealWords(o: {
  phase: 'turn' | 'choose';
  mini: boolean;
  /** New hikers among the cards (the ones that can be chosen). */
  fresh: number;
  /** The chosen new hiker's name, once one is. */
  chosen: string | null;
}): { title: string; sub: string; button: string | null } {
  if (o.phase === 'turn')
    return o.mini
      ? { title: '', sub: '', button: null }
      : { title: CHOOSE_TITLE, sub: TURN_LINE, button: null };
  if (!o.fresh) return { title: ALL_REPEATS, sub: '', button: o.mini ? DONE : COLLECT };
  if (o.mini) return { title: MINI_TITLE, sub: '', button: TAKE_BOTH };
  return { title: CHOOSE_TITLE, sub: CHOOSE_LINE, button: o.chosen ? take(o.chosen) : null };
}

export const RARITY_TAGS: Readonly<Record<Rarity, string>> = {
  common: 'COMMON',
  rare: 'RARE',
  epic: 'EPIC',
  legendary: 'LEGENDARY',
};

export const NEW = 'NEW';
export const youHave = (name: string): string => `YOU HAVE ${name.toUpperCase()}`;
export const repeatOf = (n: number): string => `REPEAT ${n} OF 3`;
/** A repeat once turned: counted and paid (56, section 23.1). */
export const COLLECTED = 'COLLECTED';
export const collected = (n: number): string => `${COLLECTED} · ${repeatOf(n)}`;
export const LAST_REPEAT = 'LAST REPEAT';

export const SOLD_OUT = 'SOLD OUT';
export const SOLD_OUT_LINE = 'You have every hiker this pack can give.';

export const UNLOCKED = 'UNLOCKED!';
export const completeLine = (name: string): string =>
  `${name} is complete! They won't be in packs any more.`;
export const BACK_TO_SHOP = 'BACK TO THE SHOP';
export const BACK_TO_PACKS = 'BACK TO THE PACKS';

/** A hiker's name as the cards say it. */
export const hikerName = (id: string): string => ROSTER_BY_ID.get(id)?.name ?? id;

/** The banner after the rip: the pack's type (`CLASS: HARDY`, `THE LEICHTYS`, `VARIANTS`), or none. */
export function typeBanner(pack: PackId, typeId: string | undefined): string | null {
  if (PACKS[pack].variants) return 'VARIANTS';
  return packType(typeId)?.banner ?? null;
}

/** The top right while the cards float: `RANDOM FAMILY · THE LEICHTYS`, or just the pack. */
export function packLine(pack: PackId, typeId: string | undefined): string {
  const name = PACKS[pack].name.toUpperCase();
  const type = typeBanner(pack, typeId);
  return type ? `${name} · ${type}` : name;
}
