/**
 * The vending machine's words (55-game-text.md, "The vending machine").
 */
import type { Rarity } from '../../../content/hikerLocks';
import {
  PACKS,
  keyOf,
  packType,
  type ItemId,
  type PackId,
  type TypeKind,
} from '../../../content/packs';

export const MARQUEE = 'TRADING POST';
export const STICKER_HEAD = 'HOW IT WORKS';
export const STICKER =
  'Click a pack, check it on the screen, then BUY. It drops in the tray; click it to open it.';
export const PUSH = 'PUSH';
export const CLICK_TO_OPEN = 'CLICK TO OPEN';
export const BUY = 'BUY';
export const BASE_LABEL = 'HIKE IN THE WOODS · TRADING POST';
export const SOLD_OUT = 'SOLD OUT';
export const SOLD_OUT_LINE = 'You’ve collected every hiker this pack can hold.';
export const EACH_ONE_IS_A = 'EACH ONE IS A';
export const LUCKIER = '▲ LUCKIER THAN OTHER PACKS';
export const OR = 'OR';
export const GOLDEN_CAPS = 'GOLDEN CAPS';
export const PRISMATIC_CAPS = 'PRISMATIC CAPS';
export const NONE_YET = 'NONE YET';

/** The screen's first line: `A1 · PACK`, `C2 · SET`, `C3 · BOX`, `C4 · KEY`. */
export function kindLine(code: string, item: ItemId): string {
  if (keyOf(item)) return `${code} · KEY`;
  const bundle = PACKS[item as PackId].bundle;
  return `${code} · ${bundle === 2 ? 'SET' : bundle ? 'BOX' : 'PACK'}`;
}

/** What it draws: `DRAW 3 · CHOOSE 1`, `DRAW 2 · CHOOSE 2`, `3 RANDOM PACKS`. Null for keys. */
export function drawLine(item: ItemId): string | null {
  if (keyOf(item)) return null;
  const p = PACKS[item as PackId];
  if (p.bundle) return `${p.bundle} RANDOM PACKS`;
  return `DRAW ${p.draws} · CHOOSE ${p.keepAll ? p.draws : 1}`;
}

/** Each item's description on the screen. */
export const DESCRIPTIONS: Readonly<Record<ItemId, string>> = {
  randomHiker: 'Draw 3 hikers and choose 1.',
  randomClass: 'Draw 3 hikers who share a class and choose 1. The class is a surprise.',
  randomFamily: 'Draw 3 hikers from one family and choose 1. The family is a surprise.',
  randomDifficulty: 'Draw 3 hikers from one difficulty and choose 1. The difficulty is a surprise.',
  choiceClass: 'Pick a class, then draw 3 hikers who have it and choose 1.',
  choiceFamily: 'Pick a family, then draw 3 of its hikers and choose 1.',
  choiceDifficulty: 'Pick Easy, Medium, Hard or Expert, then draw 3 hikers from it and choose 1.',
  variant: 'Draw 3 variants (other versions of hikers you know) and choose 1.',
  mega: 'Draw 5 hikers and choose 1. More choice, and more chances to use up a repeat.',
  mini: 'Draw 2 hikers and keep both.',
  lucky:
    'Draw 3 hikers you don’t have yet and choose 1. Never a repeat, and rarer hikers are likelier.',
  boosterSet: '2 random packs. Each one draws 3 hikers, and you choose 1 from each.',
  boosterBox: '3 random packs. Each one draws 3 hikers, and you choose 1 from each.',
  goldKey: 'Opens a Locked hiker in Hiker Select. Most take 1 or 2; rarer hikers take more.',
  prismKey: 'Opens any Locked hiker on its own, however rare.',
};

/** A key's line: "You have 3." */
export const youHave = (n: number): string => `You have ${n}.`;

/** A small type: "Only 2 hikers have this so far, so the pack draws 2." */
export const onlyN = (n: number): string =>
  `Only ${n} hiker${n === 1 ? '' : 's'} ${n === 1 ? 'has' : 'have'} this so far, so the pack draws ${n}.`;

/** `PICK A CLASS`, `PICK A FAMILY`, `PICK A DIFFICULTY`. */
export const pickA = (kind: TypeKind): string => `PICK A ${kind.toUpperCase()}`;

/** A type chip's second line: `3 NEW OF 4`, or `NONE YET`. */
export const newOf = (fresh: number, total: number, offered: boolean): string =>
  offered ? `${fresh} NEW OF ${total}` : NONE_YET;

/** The odds chips: `COMMON 55%`… (`LEGEND.` to fit). */
export const RARITY_WORDS: Readonly<Record<Rarity, string>> = {
  common: 'COMMON',
  rare: 'RARE',
  epic: 'EPIC',
  legendary: 'LEGEND.',
};

/** The keys' hang cards (11.4). */
export const KEY_CARD: Readonly<Record<'gold' | 'prism', { title: string; foot: string }>> = {
  gold: { title: 'GOLDEN KEY', foot: 'OPENS A HIKER' },
  prism: { title: 'PRISMATIC KEY', foot: 'OPENS ANYONE' },
};

/** More packs waiting than the tray shows: `+3`. */
export const moreInTray = (n: number): string => `+${n}`;

/** The keypad's clear key. */
export const CLEAR_KEY = '◀';

/**
 * The thing in the confirm's question (10.4): "a Random Hiker pack", "a Mega
 * Pack", "a Choice Family pack (Leichty)", "a Booster Set", "a Golden Key".
 */
export function thingName(item: ItemId, typeId?: string | null): string {
  const key = keyOf(item);
  if (key) return `a ${key === 'gold' ? 'Golden Key' : 'Prismatic Key'}`;
  const p = PACKS[item as PackId];
  if (p.bundle) return `a ${p.name}`;
  // "Variant Pack", "Mega Pack": already a pack; the rest add "pack".
  const name = /Pack$/.test(p.name) ? `a ${p.name}` : `a ${p.name} pack`;
  const type = p.choice ? packType(typeId ?? undefined) : undefined;
  return type ? `${name} (${type.name})` : name;
}
