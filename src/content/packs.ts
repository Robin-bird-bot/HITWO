/**
 * Hiker packs and the vending machine's items (55-medium-fixes-caps-and-the-
 * shop.md, sections 11.2, 13.1 and 14.1): what each pack draws, how many you
 * keep, the type its cards share, and its art. Prices are in
 * `BALANCE.packs.price` and `BALANCE.keys.price` (`itemPrice` in
 * `store/packs`).
 *
 * The types a typed pack can be (13.1):
 * - **Class:** any of a hiker's three classes (their paths' classes).
 * - **Family:** the households of Hiker Select's Family sort; a hiker in two
 *   families counts in both.
 * - **Difficulty:** the four bands of the hidden 1–10 rating.
 * - **Variants:** every variant, Holiday hikers included (the Variant Pack).
 */
import type { ClassId } from '../engine/types';
import { CLASS_NAMES } from './classes';
import { DIFFICULTY_BANDS, bandOf } from './difficultyBands';
import type { Rarity } from './hikerLocks';
import { HOUSEHOLDS, ROSTER, type RosterHiker } from './roster';
import { TREES_BY_HIKER } from './trails/trees';

export type PackId =
  | 'randomHiker'
  | 'randomClass'
  | 'randomFamily'
  | 'randomDifficulty'
  | 'choiceClass'
  | 'choiceFamily'
  | 'choiceDifficulty'
  | 'variant'
  | 'mega'
  | 'mini'
  | 'lucky'
  | 'boosterSet'
  | 'boosterBox';

export type KeyKind = 'gold' | 'prism';

/** Each rarity's color: the odds chips, the cards' glow and tag (13.2). */
export const RARITY_COLORS: Readonly<Record<Rarity, string>> = {
  common: '#F4EFE2',
  rare: '#4AA8FF',
  epic: '#B46CFF',
  legendary: '#FFA436',
};
export type ItemId = PackId | 'goldKey' | 'prismKey';

/** The kinds of type a pack's cards can share. */
export type TypeKind = 'class' | 'family' | 'difficulty';

export interface PackDef {
  id: PackId;
  /** As the screen and the question say it. */
  name: string;
  /** Hikers it draws (0 for a bundle). */
  draws: number;
  /** You keep every card (the Mini Pack), not 1. */
  keepAll?: true;
  /** Its cards share a type of this kind... */
  type?: TypeKind;
  /** ...which you pick before buying (else it's picked at random). */
  choice?: true;
  /** Only variants. */
  variants?: true;
  /** Only hikers the pass doesn't have, with luckier odds. */
  lucky?: true;
  /** A bundle: this many random packs, picked when it's opened. */
  bundle?: number;
  /** Wyatt's art, `public/assets/shop/packs/art/{art}.png` (11.5). */
  art: string;
  /** The tinted foil pouch under the stand-in front, if his art won't load (11.4). */
  foil: string;
  /** The rays' first color when it opens (14.1), and the stand-in's ring. */
  color: string;
}

export const PACKS: Readonly<Record<PackId, PackDef>> = {
  randomHiker: {
    id: 'randomHiker',
    name: 'Random Hiker',
    draws: 3,
    art: 'random-hiker',
    foil: 'random',
    color: '#B2C6DA',
  },
  randomClass: {
    id: 'randomClass',
    name: 'Random Class',
    draws: 3,
    type: 'class',
    art: 'random-class',
    foil: 'random-class',
    color: '#4A7FE0',
  },
  randomFamily: {
    id: 'randomFamily',
    name: 'Random Family',
    draws: 3,
    type: 'family',
    art: 'random-family',
    foil: 'random-family',
    color: '#E0508A',
  },
  randomDifficulty: {
    id: 'randomDifficulty',
    name: 'Random Difficulty',
    draws: 3,
    type: 'difficulty',
    art: 'random-difficulty',
    foil: 'random-difficulty',
    color: '#F2A03C',
  },
  choiceClass: {
    id: 'choiceClass',
    name: 'Choice Class',
    draws: 3,
    type: 'class',
    choice: true,
    art: 'class',
    foil: 'class',
    color: '#4A7FE0',
  },
  choiceFamily: {
    id: 'choiceFamily',
    name: 'Choice Family',
    draws: 3,
    type: 'family',
    choice: true,
    art: 'family',
    foil: 'family',
    color: '#E0508A',
  },
  choiceDifficulty: {
    id: 'choiceDifficulty',
    name: 'Choice Difficulty',
    draws: 3,
    type: 'difficulty',
    choice: true,
    art: 'difficulty',
    foil: 'difficulty',
    color: '#F2A03C',
  },
  variant: {
    id: 'variant',
    name: 'Variant Pack',
    draws: 3,
    variants: true,
    art: 'variant',
    foil: 'variants',
    color: '#A35CE0',
  },
  mega: { id: 'mega', name: 'Mega Pack', draws: 5, art: 'mega', foil: 'base', color: '#FF7630' },
  mini: {
    id: 'mini',
    name: 'Mini Pack',
    draws: 2,
    keepAll: true,
    art: 'mini',
    foil: 'base',
    color: '#5CD676',
  },
  lucky: {
    id: 'lucky',
    name: 'Lucky Pack',
    draws: 3,
    lucky: true,
    art: 'lucky',
    foil: 'base',
    color: '#48ECBC',
  },
  boosterSet: {
    id: 'boosterSet',
    name: 'Booster Set',
    draws: 0,
    bundle: 2,
    art: 'booster-set',
    foil: 'booster-set',
    color: '#E9B44C',
  },
  boosterBox: {
    id: 'boosterBox',
    name: 'Booster Box',
    draws: 0,
    bundle: 3,
    art: 'booster-box',
    foil: 'booster-box',
    color: '#E9B44C',
  },
};

export const PACK_IDS = Object.keys(PACKS) as PackId[];
export const isPackId = (v: unknown): v is PackId =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(PACKS, v);

/** The four Random packs: what a bundle holds (13.1). */
export const RANDOM_PACKS: readonly PackId[] = [
  'randomHiker',
  'randomClass',
  'randomFamily',
  'randomDifficulty',
];

export const KEY_NAMES: Readonly<Record<KeyKind, string>> = {
  gold: 'Golden Key',
  prism: 'Prismatic Key',
};

/** A machine item's key kind, or null for a pack. */
export const keyOf = (item: ItemId): KeyKind | null =>
  item === 'goldKey' ? 'gold' : item === 'prismKey' ? 'prism' : null;

export const itemName = (item: ItemId): string => {
  const key = keyOf(item);
  return key ? KEY_NAMES[key] : PACKS[item as PackId].name;
};

/** The machine's slots, row by row: A, B, C, each 1 to 5 (11.2). */
export const MACHINE: readonly (readonly ItemId[])[] = [
  ['randomHiker', 'randomClass', 'randomFamily', 'randomDifficulty', 'variant'],
  ['choiceClass', 'choiceFamily', 'choiceDifficulty', 'mega', 'mini'],
  ['lucky', 'boosterSet', 'boosterBox', 'goldKey', 'prismKey'],
];

export const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

/** A slot's code: row 0, column 0 is A1. */
export const slotCode = (row: number, col: number): string =>
  `${ROW_LETTERS[row] ?? '?'}${col + 1}`;

// ------------------------------------------------------------------- types

export interface PackType {
  /** `class:hardy`, `family:leichty`, `difficulty:medium`. */
  id: string;
  kind: TypeKind;
  /** The picker's chip: Hardy, Leichty, Medium. */
  name: string;
  /** The opening's banner (14): `CLASS: HARDY`, `THE LEICHTYS`, `DIFFICULTY: MEDIUM`. */
  banner: string;
  has(h: RosterHiker): boolean;
}

/** The classes a hiker has paths in (a hiker without trees: their roster classes). */
const classesOf = (h: RosterHiker): readonly ClassId[] =>
  TREES_BY_HIKER.get(h.id)?.trees.map((t) => t.cls) ?? h.classes ?? [];

const CLASS_TYPES: PackType[] = (Object.keys(CLASS_NAMES) as ClassId[]).map((cls) => ({
  id: `class:${cls}`,
  kind: 'class',
  name: CLASS_NAMES[cls],
  banner: `CLASS: ${CLASS_NAMES[cls].toUpperCase()}`,
  has: (h) => classesOf(h).includes(cls),
}));

const FAMILY_TYPES: PackType[] = HOUSEHOLDS.map((house) => ({
  id: `family:${house.id}`,
  kind: 'family',
  name: house.name,
  banner: house.id === 'other' ? 'OTHER FAMILIES' : `THE ${house.name.toUpperCase()}S`,
  has: (h) => h.households.includes(house.id),
}));

const DIFFICULTY_NAMES = ['Easy', 'Medium', 'Hard', 'Expert'];
const DIFFICULTY_TYPES: PackType[] = DIFFICULTY_BANDS.map((band, i) => ({
  id: `difficulty:${band.label.toLowerCase()}`,
  kind: 'difficulty',
  name: DIFFICULTY_NAMES[i] ?? band.label,
  banner: `DIFFICULTY: ${band.label}`,
  has: (h) => bandOf(h.difficulty).label === band.label,
}));

export const PACK_TYPES: Readonly<Record<TypeKind, readonly PackType[]>> = {
  class: CLASS_TYPES,
  family: FAMILY_TYPES,
  difficulty: DIFFICULTY_TYPES,
};

const TYPES_BY_ID = new Map(
  Object.values(PACK_TYPES)
    .flat()
    .map((t) => [t.id, t]),
);

export const packType = (id: string | undefined): PackType | undefined =>
  id ? TYPES_BY_ID.get(id) : undefined;

/** Every hiker a type holds, open or not (the pool cuts this down). */
export const typeMembers = (type: PackType): RosterHiker[] => ROSTER.filter((h) => type.has(h));
