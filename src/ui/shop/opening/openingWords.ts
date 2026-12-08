/**
 * Opening a pack's words (55-game-text.md, "Opening a pack").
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

export const CHOOSE_TITLE = 'Choose 1 Hiker';
export const TURN_LINE = 'CLICK A CARD TO TURN IT OVER · THEN CHOOSE 1';
export const CHOOSE_LINE = 'ALL TURNED OVER · CLICK 1 TO KEEP IT';
export const REVEAL_ALL = 'REVEAL ALL';
export const FOOT = 'EACH HIKER CAN REPEAT 3 TIMES · THE REWARD GROWS EACH TIME';
export const MINI_TITLE = 'You Get Both';
export const TAKE_BOTH = 'TAKE BOTH ▶';
export const take = (name: string): string => `TAKE ${name.toUpperCase()} ▶`;

export const RARITY_TAGS: Readonly<Record<Rarity, string>> = {
  common: 'COMMON',
  rare: 'RARE',
  epic: 'EPIC',
  legendary: 'LEGENDARY',
};

export const NEW = 'NEW';
export const youHave = (name: string): string => `YOU HAVE ${name.toUpperCase()}`;
export const repeatOf = (n: number): string => `REPEAT ${n} OF 3`;
export const LAST_REPEAT = 'LAST REPEAT';
export const leaves = (name: string): string => `THEN ${name.toUpperCase()} LEAVES THE PACKS`;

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
