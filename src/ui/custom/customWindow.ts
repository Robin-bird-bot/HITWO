/**
 * The Custom Hike window's workings (56-custom-black-diamond-and-shop.md,
 * sections 3, 6 and 7), pure: the minigame and item grids, the minimums,
 * the tabs' dots, the hardness and caps lines, and the presets' state.
 */
import { BALANCE } from '../../config/balance';
import {
  CUSTOM_RULES,
  CUSTOM_TABS,
  HELPERS,
  TWISTS,
  choiceLong,
  hardnessWords,
  ruleDiffers,
  type CustomTabId,
} from '../../content/customRules';
import { OFFERED_ITEMS } from '../../content/items';
import {
  capsMultiplier,
  customHardness,
  customReset,
  customSummitCaps,
  helpersMultiplier,
  sameRules,
  shownHardness,
  twistsMultiplier,
  type CustomRules,
} from '../../engine/custom';
import type { ItemDef } from '../../engine/effects';
import type { ItemTypeName } from '../../engine/types';
import { GALLERY_TILES, type GalleryTile } from '../../minigames/galleryTiles';
import { CATEGORIES, type MinigameCategory } from '../../minigames/types';

const C = BALANCE.custom;
const GRADE = BALANCE.goldenCaps.grade;

// ── Minigames (3.1) ──

/**
 * The tiles a card uses (3.1): every Gallery tile with a card, challenges and
 * opportunities. A `game:` tile (a game no card plays, Dodge's own, the
 * Woods Monster's) can't come up on the trail, so it isn't listed.
 */
export const CUSTOM_GAME_TILES: readonly GalleryTile[] = GALLERY_TILES.filter(
  (t) => !!t.cardId && t.kind !== 'game',
);

const TILE_KEYS: ReadonlySet<string> = new Set(CUSTOM_GAME_TILES.map((t) => t.key));

/** The challenge tiles: the ones the minimum counts (opportunities don't). */
export const CHALLENGE_TILES: readonly GalleryTile[] = CUSTOM_GAME_TILES.filter(
  (t) => t.kind === 'challenge',
);

export interface GameSection {
  id: MinigameCategory;
  name: string;
  tiles: GalleryTile[];
}

/** The grid's sections: the Gallery's categories in order, every opportunity under Opportunities. */
export function gameSections(): GameSection[] {
  const sectionOf = (t: GalleryTile): MinigameCategory =>
    t.kind === 'opportunity' ? 'opportunity' : t.category;
  return CATEGORIES.map((c) => ({
    id: c.id,
    name: c.name,
    tiles: CUSTOM_GAME_TILES.filter((t) => sectionOf(t) === c.id),
  })).filter((s) => s.tiles.length > 0);
}

/** Challenge tiles still on. */
export const challengeGamesOn = (rules: Pick<CustomRules, 'gamesOff'>): number =>
  CHALLENGE_TILES.filter((t) => !rules.gamesOff.includes(t.key)).length;

/** Every listed tile still on (the counter's `{n} OF {total} ON`). */
export const gamesOn = (rules: Pick<CustomRules, 'gamesOff'>): number =>
  CUSTOM_GAME_TILES.filter((t) => !rules.gamesOff.includes(t.key)).length;

/** Enough challenge tiles on (3.1). */
export const gamesOk = (rules: Pick<CustomRules, 'gamesOff'>): boolean =>
  challengeGamesOn(rules) >= Math.min(C.minGamesOn, CHALLENGE_TILES.length);

/** These keys switched on or off. */
export function setGames(rules: CustomRules, keys: readonly string[], on: boolean): CustomRules {
  const off = new Set(rules.gamesOff);
  for (const k of keys) {
    if (on) off.delete(k);
    else off.add(k);
  }
  return { ...rules, gamesOff: CUSTOM_GAME_TILES.map((t) => t.key).filter((k) => off.has(k)) };
}

// ── Items (3.2) ──

export interface ItemTab {
  type: ItemTypeName;
  name: string;
  /** In "Keep at least 3 {plural} on." */
  plural: string;
  items: ItemDef[];
}

/** The items' tabs, by type: every offered item (the Switched Off list isn't shown). */
export const ITEM_TABS: readonly ItemTab[] = (
  [
    ['tool', 'Tools', 'tools'],
    ['clothes', 'Clothes', 'clothes'],
    ['food', 'Food', 'foods'],
    ['shelter', 'Shelters', 'shelters'],
    ['trinket', 'Trinkets', 'trinkets'],
  ] as const
).map(([type, name, plural]) => ({
  type,
  name,
  plural,
  items: OFFERED_ITEMS.filter((d) => d.type === type),
}));

const ITEM_IDS: ReadonlySet<string> = new Set(ITEM_TABS.flatMap((t) => t.items.map((d) => d.id)));

/** A tab's items still on. */
export const itemsOn = (tab: ItemTab, rules: Pick<CustomRules, 'itemsOff'>): number =>
  tab.items.filter((d) => !rules.itemsOff.includes(d.id)).length;

/** Enough of this type on (3.2). */
export const itemsOk = (tab: ItemTab, rules: Pick<CustomRules, 'itemsOff'>): boolean =>
  itemsOn(tab, rules) >= Math.min(C.minItemsOn, tab.items.length);

/** These items switched on or off. */
export function setItems(rules: CustomRules, ids: readonly string[], on: boolean): CustomRules {
  const off = new Set(rules.itemsOff);
  for (const id of ids) {
    if (on) off.delete(id);
    else off.add(id);
  }
  return { ...rules, itemsOff: [...ITEM_IDS].filter((id) => off.has(id)) };
}

/**
 * Rules as the window keeps them: games and items it doesn't list (a key
 * from an older version) dropped, so they never turn the caps off unseen.
 */
export function cleanRules(rules: CustomRules): CustomRules {
  return {
    ...rules,
    gamesOff: rules.gamesOff.filter((k) => TILE_KEYS.has(k)),
    itemsOff: rules.itemsOff.filter((id) => ITEM_IDS.has(id)),
  };
}

// ── The minimums and START (3) ──

/** Why START is greyed, the first reason (none: it can start). */
export function startBlock(rules: CustomRules): string | null {
  if (!gamesOk(rules)) return `Turn on at least ${C.minGamesOn} minigames.`;
  const short = ITEM_TABS.find((t) => !itemsOk(t, rules));
  return short ? `Keep at least ${C.minItemsOn} ${short.plural} on.` : null;
}

// ── The tabs' dots (7.1) ──

/** A tab's dot: gold when it differs from Medium, red when Minigames or Items has something off. */
export function tabDot(tab: CustomTabId, rules: CustomRules): 'gold' | 'red' | null {
  if (tab === 'minigames') return rules.gamesOff.length ? 'red' : null;
  if (tab === 'items') return rules.itemsOff.length ? 'red' : null;
  if (tab === 'twists') {
    return Object.values(rules.twists).some(Boolean) || rules.helpers.length ? 'gold' : null;
  }
  const differs = CUSTOM_RULES.some((r) => r.tab === tab && ruleDiffers(r, rules));
  const picked = tab === 'trail' && rules.biomes.some((b) => b !== 'random');
  return differs || picked ? 'gold' : null;
}

export const TAB_IDS: readonly CustomTabId[] = CUSTOM_TABS.map((t) => t.id);

// ── The foot (7.3) ──

/** A multiplier as shown: two decimals. */
export const timesWords = (m: number): string => `×${m.toFixed(2)}`;

/** The twists tab's head: `TWISTS ×1.39 · HELPERS ×0.85 · GOLDEN CAPS ×1.18`. */
export const twistsHead = (rules: CustomRules) => ({
  twists: timesWords(twistsMultiplier(rules)),
  helpers: timesWords(helpersMultiplier(rules)),
  caps: timesWords(capsMultiplier(rules)),
});

export interface HardnessView {
  /** The hardness rounded to one decimal. */
  value: number;
  words: string;
}

export function hardnessView(rules: CustomRules): HardnessView {
  const value = shownHardness(customHardness(rules));
  return { value, words: hardnessWords(value) };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The caps line (7.3): half caps with the B and A amounts, or why there are none. */
export function capsLine(
  rules: CustomRules,
): { kind: 'half'; times: string | null; b: number; a: number } | { kind: 'none'; words: string } {
  const games = rules.gamesOff.length;
  const items = rules.itemsOff.length;
  if (games || items) {
    const parts = [
      ...(games ? [count(games, 'MINIGAME', 'MINIGAMES')] : []),
      ...(items ? [count(items, 'ITEM', 'ITEMS')] : []),
    ];
    const one = parts.length === 1 && (games || items) === 1;
    return {
      kind: 'none',
      words: `NO GOLDEN CAPS · ${parts.join(' AND ')} ${one ? 'IS' : 'ARE'} OFF`,
    };
  }
  const m = capsMultiplier(rules);
  return {
    kind: 'half',
    times: m.toFixed(2) === '1.00' ? null : timesWords(m),
    b: customSummitCaps(rules, GRADE.B ?? 1),
    a: customSummitCaps(rules, GRADE.A ?? 1),
  };
}

// ── The game menu's RULES (section 8) ──

/** Each rule that differs from Medium, then each twist and helper that's on. */
export function rulesLines(rules: CustomRules, biomeName: (id: string) => string): string[] {
  const lines = CUSTOM_RULES.flatMap((rule) => {
    if (rule.id === 'biomeCount') {
      const named = rules.biomes.some((b) => b !== 'random');
      if (!named && !ruleDiffers(rule, rules)) return [];
      return [
        `Biomes: ${rules.biomes.map((b) => (b === 'random' ? 'Random' : biomeName(b))).join(', ')}`,
      ];
    }
    if (!ruleDiffers(rule, rules)) return [];
    return [`${rule.name}: ${choiceLong(rule.choices[rule.index(rules)])}`];
  });
  if (rules.gamesOff.length) {
    lines.push(`Minigames: ${gamesOn(rules)} of ${CUSTOM_GAME_TILES.length} on`);
  }
  if (rules.itemsOff.length) lines.push(`Items: ${rules.itemsOff.length} off`);
  for (const t of TWISTS) {
    const step = rules.twists[t.id];
    if (step) lines.push(`Twist: ${t.stepNames[step - 1] ?? t.name}`);
  }
  for (const h of HELPERS) if (rules.helpers.includes(h.id)) lines.push(`Helper: ${h.name}`);
  return lines;
}

// ── Presets (section 6) ──

/** Does the window show these rules as a loaded preset's, with no changes? */
export const presetDirty = (preset: { rules: CustomRules } | undefined, rules: CustomRules) =>
  !!preset && !sameRules(preset.rules, rules);

/**
 * What the window opens on (section 6): the last setup started, or Medium's
 * numbers the first time; with the preset it matches, if one does.
 */
export function openingSetup(record: {
  lastCustom: CustomRules | null;
  customPresets: readonly { rules: CustomRules }[];
}): { rules: CustomRules; loaded: number | null } {
  const rules = cleanRules(record.lastCustom ?? customReset());
  const at = record.customPresets.findIndex((p) => sameRules(cleanRules(p.rules), rules));
  return { rules, loaded: at >= 0 ? at : null };
}

/** SAVE AS PRESET at the limit says so (section 6). */
export const presetsFull = (n: number): boolean => n >= C.presetsMax;

export const PRESETS_FULL_WORDS = `You have ${C.presetsMax} presets. Delete one to save another.`;
