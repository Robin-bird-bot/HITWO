/**
 * The selection screen's list (42-phase-12e.md, section 18): ORDER, GROUP
 * BY and ONE CARD PER PATH, and the category strip.
 *
 * - **ORDER:** Unlock order (the collector's number, then the locked hikers
 *   in roster order), A to Z, Difficulty, Species.
 * - **GROUP BY:** None, Class, Morale type, Species, Difficulty, Family.
 *   Groups are sorted inside by ORDER, and locked hikers stay at the end of
 *   each group.
 * - **One card per path:** checked, each designed hiker shows once per path
 *   (in a class group, only the matching path's card). Unchecked, one card
 *   per hiker; grouped by class, a hiker shows under each class they have a
 *   path in, with that path's row outlined.
 * - **The strip:** a chip per group with its glyph, name and counts. A hidden
 *   group's cards are left out.
 * - Phase 12g (44-phase-12g.md, section 4): each group is one row that
 *   scrolls sideways; the strip's chips are circles with a count of the
 *   row's cards; SHOW LOCKED leaves locked hikers out everywhere; and the
 *   sidebar rings the row in view.
 *
 * All of it is remembered on this device; which groups are hidden is
 * remembered for each GROUP BY.
 */
import { CLASS_COLORS, CLASS_NAMES } from '../../content/classes';
import { MORALE_TYPES } from '../../content/moraleTypes';
import type { HikerLock } from '../../content/hikerLocks';
import { HOUSEHOLDS, ROSTER, type RosterHiker } from '../../content/roster';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import {
  CLASS_IDS,
  FAMILY_IDS,
  MORALE_TYPE_IDS,
  type ClassId,
  type Family,
  type MoraleTypeId,
} from '../../engine/types';
import { deviceSetting, deviceText } from '../app/deviceSetting';
import { DESIGNED } from '../hikers/cardData';
import { bandOf, DIFFICULTY_BANDS } from '../hikers/difficulty';

export { DIFFICULTY_BANDS } from '../hikers/difficulty';

export const ORDERS = [
  ['unlock', 'UNLOCK ORDER'],
  ['az', 'A TO Z'],
  ['difficulty', 'DIFFICULTY'],
  ['species', 'SPECIES'],
] as const;
export type OrderId = (typeof ORDERS)[number][0];

export const GROUPS = [
  ['none', 'NONE'],
  ['class', 'CLASS'],
  ['morale', 'MORALE TYPE'],
  ['species', 'SPECIES'],
  ['difficulty', 'DIFFICULTY'],
  ['family', 'FAMILY'],
  // Pass and play only (74, section 1.3): who has each hiker. Elsewhere it reads as NONE.
  ['player', 'PLAYER'],
] as const;
export type GroupId = (typeof GROUPS)[number][0];

/** GROUP BY's choices here: PLAYER only in pass and play. */
export const groupsFor = (coop: boolean): readonly (typeof GROUPS)[number][] =>
  coop ? GROUPS : GROUPS.filter(([id]) => id !== 'player');

/** A saved GROUP BY as it reads here: PLAYER outside pass and play is NONE. */
export const groupHere = (group: GroupId, coop: boolean): GroupId =>
  group === 'player' && !coop ? 'none' : group;

/** ORDER, GROUP BY and the checkbox, remembered on this device. */
export const HIKER_ORDER = deviceSetting<OrderId>(
  'hike-in-the-woods/hiker-order',
  ORDERS.map(([id]) => id),
  'unlock',
);
export const HIKER_GROUP = deviceSetting<GroupId>(
  'hike-in-the-woods/hiker-group',
  GROUPS.map(([id]) => id),
  'class',
);
export const ONE_CARD_PER_PATH = deviceSetting<'on' | 'off'>(
  'hike-in-the-woods/hiker-per-path',
  ['on', 'off'],
  'off',
);
/** SHOW LOCKED (44-phase-12g.md, section 4.3): on at first. */
export const SHOW_LOCKED = deviceSetting<'on' | 'off'>(
  'hike-in-the-woods/hiker-show-locked',
  ['on', 'off'],
  'on',
);
/** Which groups are hidden, for each GROUP BY: `{ "class": ["leader"] }`, as JSON. */
export const HIDDEN_GROUPS = deviceText('hike-in-the-woods/hiker-hidden', '{}');

/** The hidden groups for this GROUP BY, from the stored JSON (anything unreadable: none). */
export function hiddenFor(stored: string, group: GroupId): ReadonlySet<string> {
  try {
    const all: unknown = JSON.parse(stored);
    const list = all && typeof all === 'object' ? (all as Record<string, unknown>)[group] : [];
    return new Set(
      Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [],
    );
  } catch {
    return new Set();
  }
}

/** The stored JSON with one group shown or hidden for this GROUP BY. */
export function toggleHidden(stored: string, group: GroupId, key: string, hide?: boolean): string {
  let all: Record<string, string[]> = {};
  try {
    const parsed: unknown = JSON.parse(stored);
    if (parsed && typeof parsed === 'object') all = { ...(parsed as Record<string, string[]>) };
  } catch {
    // Start over.
  }
  const now = new Set(hiddenFor(stored, group));
  if (hide ?? !now.has(key)) now.add(key);
  else now.delete(key);
  all[group] = [...now].sort();
  return JSON.stringify(all);
}

/** What a category's chip and ribbon draw before its name. */
export type CategoryGlyph =
  | { kind: 'class'; cls: ClassId }
  | { kind: 'morale'; id: MoraleTypeId }
  | { kind: 'family'; family: Family }
  | { kind: 'bars'; n: number }
  | { kind: 'house' }
  /** Pass and play's PLAYER rows: the player's color, or both split. */
  | { kind: 'players'; colors: readonly string[] }
  | { kind: 'unknown' };

export interface Category {
  key: string;
  name: string;
  color: string;
  glyph: CategoryGlyph;
  /** Who's in it: hikers to pick, and locked ones. */
  hikers: number;
  locked: number;
  /** How many cards its row has (one per path with ONE CARD PER PATH). */
  cards: number;
  /** GROUP BY PLAYER's BOTH: the two players' colors, painted split. */
  split?: readonly [string, string];
}

/**
 * What a category's circle or ribbon is painted with: its color, or BOTH's
 * two colors split (a hard cut on circles, a blend along a ribbon).
 */
export const paintOf = (c: Pick<Category, 'color' | 'split'>, ribbon = false): string =>
  c.split
    ? ribbon
      ? `linear-gradient(90deg, ${c.split[0]}, ${c.split[1]})`
      : `linear-gradient(135deg, ${c.split[0]} 50%, ${c.split[1]} 50%)`
    : c.color;

/** A card in the list. */
export interface ListEntry {
  /** Unique in its group: the hiker, and the path for a card per path. */
  key: string;
  hiker: RosterHiker;
  /** One card per path: this card starts with this path (the others dimmed, a START tag). */
  start?: string;
  /** Grouped by class, one card per hiker: this path's row outlined, nothing dimmed. */
  outline?: string;
}

export interface HikerGroup {
  key: string;
  /** None when GROUP BY is None. */
  category?: Category;
  cards: ListEntry[];
}

export interface ListOptions {
  order: OrderId;
  group: GroupId;
  perPath: boolean;
  hidden?: ReadonlySet<string>;
  /** SHOW LOCKED: off leaves Locked and WIP hikers out of everything. */
  showLocked?: boolean;
  /**
   * Each hiker's lock on the pass (49-tutorial-gallery-and-rewards.md,
   * section 3): Locked and WIP hikers sort last and show one card. Without
   * it, only WIP hikers are locked.
   */
  lock?: LockFn;
  /** Pass and play (74, section 1.3): the two players, for GROUP BY PLAYER. */
  players?: readonly [GroupPlayer, GroupPlayer];
}

/** A player for GROUP BY PLAYER: their name, color and whether their pass has a hiker. */
export interface GroupPlayer {
  name: string;
  color: string;
  has(id: string): boolean;
}

/** A hiker's lock on the pass playing. */
export type LockFn = (id: string) => HikerLock;

/** With no pass: only WIP hikers are locked. */
const WIP_ONLY: LockFn = (id) => (ROSTER.find((h) => h.id === id)?.wip ? 'wip' : 'open');
const LOCK_RANK: Readonly<Record<HikerLock, number>> = { open: 0, locked: 1, wip: 2 };

/** Species, in this order (Humans, Dogs, Cats, Plush), with the prototype's colors. */
export const SPECIES: Readonly<Record<Family, { name: string; color: string }>> = {
  human: { name: 'Humans', color: '#5C7FA3' },
  dog: { name: 'Dogs', color: '#B5543A' },
  cat: { name: 'Cats', color: '#7A5AA6' },
  plush: { name: 'Plush', color: '#D27AA0' },
};

/** Morale type colors (the prototype's), and "Not set yet" for locked hikers with none. */
export const MORALE_COLORS: Readonly<Record<MoraleTypeId, string>> = {
  extrovert: '#D9642E',
  introvert: '#3D5A80',
  ambivert: '#7A5AA6',
  foody: '#C08A2A',
  energetic: '#4E9A5F',
  wanderlust: '#2F8F9D',
  homebody: '#8A6A3E',
  stinky: '#6F8F3A',
};
const NOT_SET = { key: 'none', name: 'Not set yet', color: '#6B6F78' };

/** A designed hiker's paths: each tree's id and class. */
const pathsOf = (h: RosterHiker) =>
  h.wip ? [] : (TREES_BY_HIKER.get(h.id)?.trees.map((t) => ({ id: t.id, cls: t.cls })) ?? []);
/** Classes a hiker has paths in (a WIP hiker: their classes). */
const classesOf = (h: RosterHiker): readonly ClassId[] =>
  h.wip || !TREES_BY_HIKER.has(h.id) ? (h.classes ?? []) : pathsOf(h).map((p) => p.cls);
const moraleOf = (h: RosterHiker): MoraleTypeId | undefined =>
  h.wip ? undefined : TREES_BY_HIKER.get(h.id)?.moraleType;

/** Unlock order: the collector's number, then the locked hikers in roster order. */
export function unlockRank(h: RosterHiker): number {
  const no = DESIGNED.indexOf(h.id);
  return no >= 0 ? no : DESIGNED.length + ROSTER.findIndex((r) => r.id === h.id);
}

const byName = (a: RosterHiker, b: RosterHiker) => a.name.localeCompare(b.name, 'en');
const COMPARE: Record<OrderId, (a: RosterHiker, b: RosterHiker) => number> = {
  unlock: (a, b) => unlockRank(a) - unlockRank(b),
  az: byName,
  difficulty: (a, b) => a.difficulty - b.difficulty || unlockRank(a) - unlockRank(b),
  species: (a, b) =>
    FAMILY_IDS.indexOf(a.family) - FAMILY_IDS.indexOf(b.family) || unlockRank(a) - unlockRank(b),
};

/** Sorted by ORDER, with Locked hikers after the open ones and WIP hikers at the end. */
export function ordered(
  list: readonly RosterHiker[],
  order: OrderId,
  lock: LockFn = WIP_ONLY,
): RosterHiker[] {
  return [...list].sort(
    (a, b) => LOCK_RANK[lock(a.id)] - LOCK_RANK[lock(b.id)] || COMPARE[order](a, b),
  );
}

interface Draft {
  key: string;
  name: string;
  color: string;
  glyph: CategoryGlyph;
  has(h: RosterHiker): boolean;
  /** A class group: the paths of this class. */
  cls?: ClassId;
  split?: readonly [string, string];
}

const DIFFICULTY_NAMES = ['Easy', 'Medium', 'Hard', 'Expert'];

function drafts(group: GroupId, players?: readonly [GroupPlayer, GroupPlayer]): Draft[] {
  switch (group) {
    case 'class':
      return CLASS_IDS.map((cls) => ({
        key: cls,
        name: CLASS_NAMES[cls],
        color: CLASS_COLORS[cls],
        glyph: { kind: 'class', cls },
        has: (h) => classesOf(h).includes(cls),
        cls,
      }));
    case 'morale':
      return [
        ...MORALE_TYPE_IDS.map((id): Draft => ({
          key: id,
          name: MORALE_TYPES[id].name,
          color: MORALE_COLORS[id],
          glyph: { kind: 'morale', id },
          has: (h) => moraleOf(h) === id,
        })),
        { ...NOT_SET, glyph: { kind: 'unknown' }, has: (h) => !moraleOf(h) },
      ];
    case 'species':
      return FAMILY_IDS.map((family) => ({
        key: family,
        ...SPECIES[family],
        glyph: { kind: 'family', family },
        has: (h) => h.family === family,
      }));
    case 'difficulty':
      return DIFFICULTY_BANDS.map((band, i) => ({
        key: band.label.toLowerCase(),
        name: DIFFICULTY_NAMES[i] ?? band.label,
        color: band.color,
        glyph: { kind: 'bars', n: i + 1 },
        has: (h) => bandOf(h.difficulty).label === band.label,
      }));
    case 'family':
      return HOUSEHOLDS.map((house) => ({
        key: house.id,
        name: house.name,
        color: house.color,
        glyph: { kind: 'house' },
        has: (h) => h.households.includes(house.id),
      }));
    case 'player': {
      // Outside pass and play there's nobody to group by: NONE.
      if (!players) return [];
      const [a, b] = players;
      return [
        {
          key: 'both',
          name: 'Both',
          color: a.color,
          glyph: { kind: 'players', colors: [a.color, b.color] },
          split: [a.color, b.color],
          has: (h) => a.has(h.id) && b.has(h.id),
        },
        {
          key: 'p1',
          name: `${a.name} only`,
          color: a.color,
          glyph: { kind: 'players', colors: [a.color] },
          has: (h) => a.has(h.id) && !b.has(h.id),
        },
        {
          key: 'p2',
          name: `${b.name} only`,
          color: b.color,
          glyph: { kind: 'players', colors: [b.color] },
          has: (h) => !a.has(h.id) && b.has(h.id),
        },
        // Only with SHOW LOCKED on: nobody here is open.
        {
          key: 'neither',
          name: 'Neither',
          color: NOT_SET.color,
          glyph: { kind: 'unknown' },
          has: (h) => !a.has(h.id) && !b.has(h.id),
        },
      ];
    }
    case 'none':
      return [];
  }
}

/** A hiker's cards in a group: one, or one per path (only this class's in a class group). A locked hiker: one. */
function cardsOf(h: RosterHiker, perPath: boolean, open: boolean, cls?: ClassId): ListEntry[] {
  const paths = pathsOf(h);
  if (!paths.length || !open) return [{ key: h.id, hiker: h }];
  const here = cls ? paths.filter((p) => p.cls === cls) : paths;
  if (perPath) return here.map((p) => ({ key: `${h.id}:${p.id}`, hiker: h, start: p.id }));
  const outline = cls ? here[0]?.id : undefined;
  return [{ key: h.id, hiker: h, ...(outline ? { outline } : {}) }];
}

/** The list's groups (none hidden) and the strip's categories, in order. Empty groups are left out. */
export function listHikers(
  everyone: readonly RosterHiker[],
  {
    order,
    group,
    perPath,
    hidden = new Set(),
    showLocked = true,
    lock = WIP_ONLY,
    players,
  }: ListOptions,
): { groups: HikerGroup[]; categories: Category[] } {
  const isOpen = (h: RosterHiker) => lock(h.id) === 'open';
  const list = showLocked ? everyone : everyone.filter(isOpen);
  const all = drafts(group, players);
  if (!all.length) {
    return {
      groups: [
        {
          key: 'all',
          cards: ordered(list, order, lock).flatMap((h) => cardsOf(h, perPath, isOpen(h))),
        },
      ],
      categories: [],
    };
  }
  const categories: Category[] = [];
  const groups: HikerGroup[] = [];
  for (const d of all) {
    const members = list.filter(d.has);
    if (!members.length) continue;
    const cards = ordered(members, order, lock).flatMap((h) =>
      cardsOf(h, perPath, isOpen(h), d.cls),
    );
    const category: Category = {
      key: d.key,
      name: d.name,
      color: d.color,
      glyph: d.glyph,
      hikers: members.filter(isOpen).length,
      locked: members.filter((h) => !isOpen(h)).length,
      cards: cards.length,
      ...(d.split ? { split: d.split } : {}),
    };
    categories.push(category);
    if (hidden.has(d.key)) continue;
    groups.push({ key: d.key, category, cards });
  }
  return { groups, categories };
}

/** "4 hikers · 2 locked", "1 hiker", "3 locked". */
export function categoryCount(c: Pick<Category, 'hikers' | 'locked'>): string {
  const parts = [
    ...(c.hikers ? [`${c.hikers} hiker${c.hikers === 1 ? '' : 's'}`] : []),
    ...(c.locked ? [`${c.locked} locked`] : []),
  ];
  return parts.join(' · ');
}

/** "12 to pick from, 32 locked", and "(hidden)" after it with SHOW LOCKED off. */
export function pickCount(
  list: readonly RosterHiker[],
  showLocked = true,
  lock: LockFn = WIP_ONLY,
): string {
  const locked = list.filter((h) => lock(h.id) !== 'open').length;
  const open = `${list.length - locked} to pick from`;
  return locked ? `${open}, ${locked} locked${showLocked ? '' : ' (hidden)'}` : open;
}

/** The sidebar's heading: GROUP BY's word (CLASS, MORALE, SPECIES…). */
export const groupWord = (group: GroupId): string =>
  (GROUPS.find(([id]) => id === group)?.[1] ?? '').split(' ')[0] ?? '';

/**
 * The row in view (44-phase-12g.md, section 4.4): the last one whose top is
 * above `line` (the rows' tops and the line in the same units), or the first.
 */
export function rowInView(tops: readonly number[], line: number): number {
  let here = 0;
  tops.forEach((top, i) => {
    if (top < line) here = i;
  });
  return here;
}

/** "8 cards". */
export const cardCount = (n: number): string => `${n} card${n === 1 ? '' : 's'}`;
