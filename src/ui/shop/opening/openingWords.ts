/**
 * Opening a pack's words (55-game-text.md, "Opening a pack"; 56-game-text.md,
 * "Opening a pack"; 59-60-game-text.md, "Repeats (59 §11)": repeats pay a
 * little as they turn, and choosing is a new hiker or a repeat to cash in).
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
/** While the cards turn (59 §11's "line while choosing"). */
export const TURN_LINE =
  'TURN THEM OVER · REPEATS PAY A LITTLE AS THEY TURN · THEN CHOOSE 1: A NEW HIKER, OR CASH IN A REPEAT';
export const CHOOSE_LINE = 'ALL TURNED OVER · CLICK 1 TO KEEP IT';
export const REVEAL_ALL = 'REVEAL ALL';
export const FOOT =
  'REPEATS PAY A LITTLE AS THEY TURN, OR CASH ONE IN FOR MORE · EACH HIKER CAN REPEAT 3 TIMES';
export const MINI_TITLE = 'You Get Both';
/** The pack's buttons (TAKE BOTH, TAKE …, CASH IN, COLLECT, DONE) end with the game's right triangle. */
export const TAKE_BOTH = 'TAKE BOTH';
export const take = (name: string): string => `TAKE ${name.toUpperCase()}`;
/** No new card: pick a repeat to cash in (59, section 11). */
export const ALL_REPEATS = 'All Repeats';
export const PICK_REPEAT = 'PICK 1 REPEAT TO CASH IN';
/** The pack's button with a repeat picked. */
export const CASH_IN = 'CASH IN';
/** Hover or long-press on CASH IN. */
export const CASH_IN_TIP =
  'Take this repeat’s full pay instead of a new hiker. It counts toward their Prismatic card either way.';
/** No new card and nothing to cash in (repeats paid in full before cashing in came). */
export const COLLECT = 'COLLECT';
/** The Mini Pack with two repeats. */
export const DONE = 'DONE';

/**
 * The title, the line under it and the button while the cards are out (56,
 * section 23.1; 59, section 11). The Mini Pack says nothing while turning, as
 * before.
 */
export function revealWords(o: {
  phase: 'turn' | 'choose';
  mini: boolean;
  /** New hikers among the cards. */
  fresh: number;
  /** Repeats that can be cashed in (turned here, not cashed in yet). */
  cashable: number;
  /** The chosen card's name, once one is. */
  chosen: string | null;
  /** The chosen card is a repeat (to cash in). */
  chosenRepeat?: boolean;
}): { title: string; sub: string; button: string | null } {
  if (o.phase === 'turn')
    return o.mini
      ? { title: '', sub: '', button: null }
      : { title: CHOOSE_TITLE, sub: TURN_LINE, button: null };
  if (o.mini)
    return o.fresh
      ? { title: MINI_TITLE, sub: '', button: TAKE_BOTH }
      : { title: ALL_REPEATS, sub: '', button: DONE };
  const button = o.chosen ? (o.chosenRepeat ? CASH_IN : take(o.chosen)) : null;
  if (o.fresh) return { title: CHOOSE_TITLE, sub: CHOOSE_LINE, button };
  if (o.cashable) return { title: ALL_REPEATS, sub: PICK_REPEAT, button };
  return { title: ALL_REPEATS, sub: '', button: COLLECT };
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
/** Under a turned repeat, before its full pay with icons: `CASH IN: 20` (59, section 11). */
export const CASH_IN_LINE = 'CASH IN:';
/** A Mini Pack's repeat, before its full pay: `REPEAT 2 OF 3 · CASHED IN +20`. */
export const CASHED_IN = 'CASHED IN';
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
