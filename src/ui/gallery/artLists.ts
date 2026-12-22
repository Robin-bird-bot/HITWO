/**
 * The Art gallery's sections (76-daily-paths-geocache-and-gallery.md,
 * section 5): HIKERS, ITEMS, RANGERS, TRAITS and BIOMES next to the posters.
 * Each lists its entries, which the pass has seen, and the count. Pure, so it
 * can be tested without a page.
 */
import { ART_ITEMS, ART_ITEM_TYPES, ART_RANGERS, type ArtRanger } from '../../content/artGallery';
import { BIOMES, BIOME_IDS } from '../../content/biomes';
import { CLASS_NAMES } from '../../content/classes';
import { openHikerIds, readyHikerIds } from '../../content/hikerLocks';
import { HOUSEHOLDS, ROSTER_BY_ID } from '../../content/roster';
import { stepText } from '../../content/trails/traits';
import { levelCount, type TrailStep } from '../../content/trails/treeKit';
import { atLevel, STEPS, TREES_BY_HIKER } from '../../content/trails/trees';
import type { ClassId } from '../../engine';
import type { BiomeId } from '../../engine/types';
import type { ItemDef } from '../../engine/effects';
import type { TrailPass } from '../../store/passes';
import { TYPE_LOOK } from '../items/itemLook';
import type { IconName } from '../icons/paths';

export type ArtSection = 'posters' | 'hikers' | 'items' | 'rangers' | 'traits' | 'biomes';

/** The row of section buttons (76-game-text.md, "Sections"). */
export const ART_SECTIONS: readonly { id: ArtSection; label: string; icon: IconName }[] = [
  { id: 'posters', label: 'POSTERS', icon: 'flag' },
  { id: 'hikers', label: 'HIKERS', icon: 'user' },
  { id: 'items', label: 'ITEMS', icon: 'backpack' },
  { id: 'rangers', label: 'RANGERS', icon: 'tent' },
  { id: 'traits', label: 'TRAITS', icon: 'sparkles' },
  { id: 'biomes', label: 'BIOMES', icon: 'sprout' },
];

/** An unseen tile's hint: its title, and what it says when it shakes. */
export const ART_HINTS: Readonly<Record<Exclude<ArtSection, 'posters'>, string>> = {
  hikers: 'Unlock this hiker to see them.',
  items: 'Have this item in a bag on a hike to see it.',
  rangers: 'Meet this ranger on a hike to see them.',
  traits: 'Unlock a hiker with this trait to see it.',
  biomes: 'Reach this biome on a hike to see it.',
};

/** The count on the right: `TRAITS 37 / 135`. */
export const COUNT_WORDS: Readonly<Record<Exclude<ArtSection, 'posters'>, string>> = {
  hikers: 'HIKERS',
  items: 'ITEMS',
  rangers: 'RANGERS MET',
  traits: 'TRAITS',
  biomes: 'BIOMES REACHED',
};

/** A section's count: how many seen, of how many. */
export interface ArtCount {
  seen: number;
  total: number;
}

const countOf = (list: readonly { seen: boolean }[]): ArtCount => ({
  seen: list.filter((e) => e.seen).length,
  total: list.length,
});

/** What an entry does when pressed: a seen one opens big, an unseen one shakes. */
export const pressOf = (seen: boolean): 'open' | 'shake' => (seen ? 'open' : 'shake');

/** "1 HIKE", "3 HIKES". */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- HIKERS

export interface HikerEntry {
  id: string;
  name: string;
  /** Their paths' classes, for the dots under the portrait. */
  classes: readonly ClassId[];
  seen: boolean;
}

/** Every hiker but WIP ones, variants included, in roster order (5.1). */
export function hikerEntries(pass: TrailPass, dev: boolean): HikerEntry[] {
  const open = new Set(openHikerIds(pass.record.unlocked, dev));
  return readyHikerIds().map((id) => ({
    id,
    name: ROSTER_BY_ID.get(id)?.name ?? id,
    classes: (TREES_BY_HIKER.get(id)?.trees ?? []).map((t) => t.cls),
    seen: open.has(id),
  }));
}

/** The big view's kicker: their households, `BROOKS · ELMERS`, else `HIKER`. */
export function householdWords(hikerId: string): string {
  const names = HOUSEHOLDS.filter(
    (h) => h.members.includes(hikerId) || ROSTER_BY_ID.get(hikerId)?.households.includes(h.id),
  ).map((h) => h.name.toUpperCase());
  return names.length ? names.join(' · ') : 'HIKER';
}

/** `ON THIS PASS: 7 HIKES · 3 SUMMITS`, from the pass's Past Hikes. */
export function hikerHikesWords(pass: TrailPass, hikerId: string): string {
  const hikes = pass.record.pastHikes.filter((h) =>
    h.party.some((p) => (p.characterId ?? p.id) === hikerId),
  );
  const summits = hikes.filter((h) => h.summit).length;
  return `ON THIS PASS: ${plural(hikes.length, 'HIKE', 'HIKES')} · ${plural(summits, 'SUMMIT', 'SUMMITS')}`;
}

/** A path row in the big view: its tree, and the traits it starts. */
export function pathRows(hikerId: string) {
  return (TREES_BY_HIKER.get(hikerId)?.trees ?? []).map((t) => ({
    id: t.id,
    cls: t.cls,
    name: t.name,
    traits: t.steps
      .filter((s) => s.step === 'new')
      .map((s) => s.name)
      .join(', '),
  }));
}

// ---------------------------------------------------------------- ITEMS

export interface ItemGroup {
  type: (typeof ART_ITEM_TYPES)[number];
  label: string;
  accent: string;
  items: readonly { def: ItemDef; seen: boolean }[];
}

/** The items by type, each by tier (5.2). */
export function itemGroups(pass: TrailPass, dev: boolean): ItemGroup[] {
  const held = new Set(pass.record.seenItems);
  return ART_ITEM_TYPES.map((type) => ({
    type,
    label: TYPE_LOOK[type].label,
    accent: TYPE_LOOK[type].accent,
    items: ART_ITEMS.filter((d) => d.type === type).map((def) => ({
      def,
      seen: dev || held.has(def.id),
    })),
  }));
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

/** `TIER II TOOL`. */
export const itemTierWords = (def: ItemDef): string =>
  `TIER ${ROMAN[def.tier] ?? def.tier} ${TYPE_LOOK[def.type].label.toUpperCase()}`;

// ---------------------------------------------------------------- RANGERS

/** Every ranger, then the Trader (5.3); met by any of their stations. */
export function rangerEntries(
  pass: TrailPass,
  dev: boolean,
): { ranger: ArtRanger; seen: boolean }[] {
  const met = new Set(pass.record.metRangers);
  return ART_RANGERS.map((ranger) => ({
    ranger,
    seen: dev || ranger.metBy.some((id) => met.has(id)),
  }));
}

// ---------------------------------------------------------------- TRAITS

/** One trait tile: a new step and its upgrades, every step of that name, and who has them. */
export interface TraitRow {
  /** Its first step's id. */
  key: string;
  /** The name without II, III or IV. */
  name: string;
  cls: ClassId;
  /** Every step it covers, in tier order: the new steps of this name and their upgrades. */
  steps: readonly TrailStep[];
  /** Each hiker with it, and the path it's on. */
  owners: readonly { hikerId: string; path: string }[];
}

const baseName = (name: string) => name.replace(/ (II|III|IV)$/, '');

/** A step's upgrades, in order (Lead the Way, then II, then III). */
function chainOf(first: TrailStep): TrailStep[] {
  const chain = [first];
  for (let at = first.id, guard = 0; guard < 5; guard++) {
    const up = [...STEPS.values()].find((x) => x.step.upgrades === at)?.step;
    if (!up) break;
    chain.push(up);
    at = up.id;
  }
  return chain;
}

/**
 * Every trait in the Skill Trails (5.4): one tile per name, so Ellie's and
 * Nathan's Singer are one tile, and so are Wise and Hershal's Wise III
 * (Claude's call). By class, then name.
 */
export const ART_TRAITS: readonly TraitRow[] = (() => {
  const rows = new Map<
    string,
    {
      row: TraitRow;
      steps: TrailStep[];
      owners: TraitRow['owners'][number][];
      /** The first owner's hikers: EVERY LEVEL uses only their steps (Claude's call). */
      first: ReadonlySet<string>;
    }
  >();
  for (const { step, tree, owners } of STEPS.values()) {
    if (step.step !== 'new') continue;
    const name = baseName(step.name);
    const had = rows.get(name);
    const entry = had ?? {
      row: { key: step.id, name, cls: tree.cls, steps: [], owners: [] },
      steps: [],
      owners: [],
      first: new Set(owners),
    };
    if (owners.some((o) => entry.first.has(o)))
      for (const s of chainOf(step)) if (!entry.steps.includes(s)) entry.steps.push(s);
    for (const hikerId of owners) {
      if (!entry.owners.some((o) => o.hikerId === hikerId))
        entry.owners.push({ hikerId, path: tree.name });
    }
    rows.set(name, entry);
  }
  const order = Object.keys(CLASS_NAMES);
  return [...rows.values()]
    .map(({ row, steps, owners }) => ({
      ...row,
      steps: [...steps].sort((a, b) => a.tier - b.tier),
      owners,
    }))
    .sort((a, b) => order.indexOf(a.cls) - order.indexOf(b.cls) || a.name.localeCompare(b.name));
})();

export interface TraitGroup {
  cls: ClassId;
  name: string;
  rows: readonly { row: TraitRow; seen: boolean }[];
}

/** The traits by class, in class order. Seen: a hiker with it is unlocked on this pass. */
export function traitGroups(pass: TrailPass, dev: boolean): TraitGroup[] {
  const open = new Set(openHikerIds(pass.record.unlocked, dev));
  const groups: TraitGroup[] = [];
  for (const row of ART_TRAITS) {
    const seen = row.owners.some((o) => open.has(o.hikerId));
    const last = groups.at(-1);
    if (last?.cls === row.cls)
      (last.rows as { row: TraitRow; seen: boolean }[]).push({ row, seen });
    else groups.push({ cls: row.cls, name: CLASS_NAMES[row.cls], rows: [{ row, seen }] });
  }
  return groups;
}

/** `ALWAYS ON`, `USABLE · 1 PER DAY` or `ON / OFF`. A gift is always on (Claude's call). */
export function traitKindWords(step: TrailStep): string {
  if (step.kind === 'usable') return step.uses ? `USABLE · ${step.uses.toUpperCase()}` : 'USABLE';
  if (step.kind === 'toggle') return 'ON / OFF';
  return 'ALWAYS ON';
}

export interface TraitLevelRow {
  key: string;
  tier: string;
  level: number;
  /** An upgrade's (or a later step's) first row starts with its name: `Lead the Way II.` */
  lead?: string;
  text: string;
}

/** EVERY LEVEL: a row for each level of each step, its words with that step at that level. */
export function traitLevels(row: TraitRow): TraitLevelRow[] {
  return row.steps.flatMap((step, i) =>
    Array.from({ length: levelCount(step) }, (_, k) => {
      const level = k + 1;
      const words = atLevel(step, level, (id) => (id === step.id ? level : 1));
      return {
        key: `${step.id}:${level}`,
        tier: `TIER ${ROMAN[step.tier] ?? step.tier}`,
        level,
        ...(i > 0 && level === 1 ? { lead: `${step.name}.` } : {}),
        text: stepText(words),
      };
    }),
  );
}

// ---------------------------------------------------------------- BIOMES

export interface BiomeEntry {
  id: BiomeId;
  name: string;
  /** `BIOME 1`, `2` or `3`. */
  slotWords: string;
  color: string;
  line: string;
  seen: boolean;
}

/** Every biome (5.5). Seen: reached on a hike on this pass, as BIOMES VISITED counts. */
export function biomeEntries(pass: TrailPass, dev: boolean): BiomeEntry[] {
  return BIOME_IDS.map((id) => {
    const b = BIOMES[id];
    return {
      id,
      name: b.name,
      slotWords: `BIOME ${b.slot + 1}`,
      color: b.passColor,
      line: b.tip,
      seen: dev || pass.record.biomes.includes(id),
    };
  });
}

/** `REACHED ON 3 HIKES`: the kept Past Hikes that got into it. */
export function biomeHikesWords(pass: TrailPass, id: BiomeId): string {
  const n = pass.record.pastHikes.filter((h) => h.biomes.slice(0, h.reached).includes(id)).length;
  return `REACHED ON ${plural(n, 'HIKE', 'HIKES')}`;
}

// ---------------------------------------------------------------- counts

/** Each section's count (posters have their own). */
export function sectionCount(
  section: Exclude<ArtSection, 'posters'>,
  pass: TrailPass,
  dev: boolean,
): ArtCount {
  switch (section) {
    case 'hikers':
      return countOf(hikerEntries(pass, dev));
    case 'items':
      return countOf(itemGroups(pass, dev).flatMap((g) => g.items));
    case 'rangers':
      return countOf(rangerEntries(pass, dev));
    case 'traits':
      return countOf(traitGroups(pass, dev).flatMap((g) => g.rows));
    case 'biomes':
      return countOf(biomeEntries(pass, dev));
  }
}
