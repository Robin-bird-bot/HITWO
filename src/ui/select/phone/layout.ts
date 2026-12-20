/**
 * Hiker Select on the phone stage (71-phone-select-and-audit.md, section
 * 10.1): where each piece goes, in phone-stage px. W is the stage's width
 * (760 to 1000), and it's [440] tall. Pure, so the sums are easy to test.
 *
 * | Piece | Where | Size |
 * | --- | --- | --- |
 * | BACK | left 8, top 8 | 96 × 48 |
 * | CHOOSE YOUR HIKERS | left 116, top 8 | 48 tall; hidden under [820] |
 * | RANDOM, TEAM BUILDER, KEYS, START HIKE | right, at W − 8, [6] apart | 104, 150, 96, 150 × 48 |
 * | The party | left 8, from top 64, [6] apart | 108 × 86 each |
 * | The list bar | left 124, top 64 | W − 132 × 44 |
 * | The list | left 124, top 114 to the bottom | W − 132 wide |
 * | The lifted card | left 12, top 10 | 300 × 420 (scale 1) |
 * | Its panel | left 330, top 10 | W − 338 × 420 |
 * | The SORT drawer | from the right | [420] wide, full height |
 */
import { BALANCE } from '../../../config/balance';
import { CLASS_NAMES } from '../../../content/classes';
import type { CardPath } from '../../hikers/cardData';
import { CARD_H, CARD_W } from '../../hikers/HikerCard';
import { GROUPS, ORDERS, type GroupId, type OrderId } from '../sorting';

const S = BALANCE.phone.select;

/** The edge gap all round, and the top row's height. */
export const EDGE = 8;
export const TOP_H = 48;

/** The top row's buttons, left to right on the right. */
export const TOP = {
  back: 96,
  titleLeft: 116,
  random: 104,
  team: 150,
  keys: 96,
  start: 150,
} as const;

/** The party tiles. */
export const TILE = { left: EDGE, top: 64, width: 108, height: 86 } as const;

/** The list bar and the list, right of the tiles. */
export const LIST = { left: 124, barTop: 64, barHeight: 44, top: 114 } as const;

/** The lifted card (scale 1) and its panel. */
export const LIFT = { cardLeft: 12, top: 10, panelLeft: 330, height: 420 } as const;

/** Is there room for CHOOSE YOUR HIKERS? */
export const showTitle = (width: number): boolean => width >= S.titleFromWidth;

/** The list's width (and the bar's): the stage's, less the tiles' column and the edge. */
export const listWidth = (width: number): number => width - LIST.left - EDGE;

/** A list card's size at the phone's scale: 156 × 218. */
export const phoneCard = (): { width: number; height: number } => ({
  width: Math.round(CARD_W * S.cardScale),
  height: Math.round(CARD_H * S.cardScale),
});

/** How many list cards across: as many as fit the list, at least [3] (4 on an iPhone 15). */
export function phoneColumns(width: number): number {
  const card = phoneCard().width;
  const fit = Math.floor((listWidth(width) + S.colGap) / (card + S.colGap));
  return Math.max(S.minColumns, fit);
}

/** Where the lifted card's panel goes. */
export const liftPanelBox = (
  width: number,
): { left: number; top: number; width: number; height: number } => ({
  left: LIFT.panelLeft,
  top: LIFT.top,
  width: width - LIFT.panelLeft - EDGE,
  height: LIFT.height,
});

/** The SORT drawer's place: from the right edge, the whole height. */
export const sortBox = (
  width: number,
  height: number,
): { left: number; top: number; width: number; height: number } => ({
  left: width - S.sortWidth,
  top: 0,
  width: S.sortWidth,
  height,
});

/**
 * The SORT button's words (71-game-text.md): `SORT · {GROUP BY choice}`
 * when grouped, else `SORT · {ORDER choice}`.
 */
export function sortWords(group: GroupId, order: OrderId): string {
  const choice =
    group === 'none'
      ? ORDERS.find(([id]) => id === order)?.[1]
      : GROUPS.find(([id]) => id === group)?.[1];
  return `SORT · ${choice ?? ''}`;
}

/**
 * A party tile's tap (10.2): a picked hiker's card lifts, with TAKE OUT; an
 * empty spot does nothing (it takes a drop, or a tap on a card fills it).
 */
export function tileTap(
  party: readonly (string | null)[],
  spot: number,
): { key: string; hikerId: string } | null {
  const id = party[spot];
  return id ? { key: `spot-${spot}`, hikerId: id } : null;
}

/** A path row's two lines on the lifted panel: the class and the path, as the card's tab reads them. */
export const pathWords = (p: CardPath): { cls: string; name: string } => ({
  cls: (p.cls ? CLASS_NAMES[p.cls] : p.name).toUpperCase(),
  name: p.sub.replace(/^Starts with /, ''),
});
