/**
 * What a hiker card shows (Phase 10b, mockups/HikerCards.png), worked out
 * from the roster so it's easy to test:
 *
 * - **Front:** the name and "TITLE", the role tabs (main first), one badge
 *   per slot (an open slot is a dashed diamond), and the starting bag.
 * - **Back:** the same, with one row per slot spelling each trait out.
 *
 * Phase 10.7: a designed hiker's card shows their 3 trees' classes as tabs,
 * the 3 Tier 1 traits they can start with, and on the back the 3 trees with
 * their traits. Every other hiker is locked: a black silhouette, "Locked",
 * and nothing else.
 *
 * Phase 12d (41-phase-12d.md, section 1): the trading card adds the frame's
 * 3 class colors, the morale type and its rule, the scene behind the
 * portrait, one row per path ("Leader Path", "Starts with Leash Puller"),
 * and the collector's number ("No. 04 / 10").
 *
 * Phase 12e (42-phase-12e.md, section 19): the back's facts (the morale
 * type and its rule, the difficulty band, the households) and each step's
 * kind and levels, for the bands and the reading panel.
 */
import { asset } from '../../config/assets';
import { CLASS_COLORS, CLASS_NAMES } from '../../content/classes';
import { FAMILIES } from '../../content/families';
import { MORALE_TYPES, moraleRule } from '../../content/moraleTypes';
import { HOUSEHOLDS, ROSTER, ROSTER_BY_ID, type RosterHiker } from '../../content/roster';
import { TRAITS } from '../../content/traits';
import type { StartingBag } from '../../engine/newGame';
import type { ClassId, MoraleTypeId, TraitSlot } from '../../engine/types';
import { initials, kindWord, SLOT_WORD, type BadgeInfo } from '../traits/badges';
import { familyIcon, type ArtSize, type FamilyIcon } from './portraitArt';
import {
  atLevel,
  levelCount,
  STEPS,
  TREES_BY_HIKER,
  type HikerTrees,
  type StepKind,
  type StepWords,
  type TrailStep,
} from '../../content/trails/trees';
import { stepText } from '../../content/trails/traits';
import { stepBadge } from '../trails/stepLook';
import { bandOf } from './difficulty';

export interface CardRole {
  id: string;
  /** In capitals, as the banner shows it. */
  name: string;
  color: string;
}

export interface CardRow {
  /** None for an open slot. */
  traitId?: string;
  type?: 'T' | 'U' | 'M';
  name: string;
  text: string;
  /** Usable traits: a round icon and a USABLE tag. */
  usable: boolean;
  open: boolean;
}

export interface HikerCardData {
  id: string;
  name: string;
  /** For screen readers: "Finn, The Follower. Tank." */
  label: string;
  /** In capitals and quotes; none yet for Ben, Mindy and the variants. */
  title?: string;
  family: FamilyIcon;
  /** The hiker's own family (a duo's base), for the Trail Post's mark. */
  baseFamily: 'human' | 'dog' | 'cat' | 'plush';
  /** Variants show the star next to their family icon. */
  variant: boolean;
  roles: CardRole[];
  /** The main role's color: the STARTING BAG tab. */
  mainColor: string;
  badges: BadgeInfo[];
  rows: CardRow[];
  /** "Dog Food + 1 random Tier 1 blueprint". */
  bag: string;
  /** Locked (Phase 10.7): only the silhouette and "Locked" show. */
  locked: boolean;
  /** A locked card for a WIP hiker (no Skill Trails yet): its banner says WIP (49, section 3.2). */
  wip?: boolean;
  /** A designed hiker's 3 trees, for the back (Phase 10.7). */
  trees?: CardTree[];
  /** The frame's gradient: the 3 classes' colors (fewer classes repeat the last). */
  frame: readonly [string, string, string];
  /** The title as the ribbon shows it: The Follower. */
  titleText?: string;
  /**
   * The family's own rules, for a family that has them (a plush: 55-medium-
   * fixes-caps-and-the-shop.md, section 27), and the family's name.
   */
  familyRule?: string;
  familyName?: string;
  /** The morale type, its name and its rule, and its +1 and −1 alone (designed hikers). */
  morale?: { id: MoraleTypeId; name: string; rule: string; up: string; down: string };
  /** The scene behind the portrait. */
  scene: string;
  /** The rows under the art: a path each (designed hikers), or a trait each. */
  paths: CardPath[];
  /** The collector's number among the designed hikers, in roster order. */
  collector?: { no: number; of: number };
  /** The back's difficulty band (designed hikers). */
  band?: { label: string; color: string };
  /** The back's household tags (not Other). */
  households: { name: string; color: string }[];
  /**
   * The Trail Post stamp's background art (43-phase-12f.md, section 1): one
   * of Wyatt's four watercolors, and where it's anchored (from the top).
   */
  cardArt: { src: string; y: string };
  /** The postmark's household (the first that isn't Other). */
  postmark?: string;
}

export interface CardPath {
  /** The tree id (a designed hiker's starting-trait pick), or the trait slot. */
  id: string;
  cls?: ClassId;
  color: string;
  /** "Leader Path", or a trait's name. */
  name: string;
  /** "Starts with Leash Puller", or the trait's kind. */
  sub: string;
  /** A designed hiker's path: its Tier I step, drawn as a badge at the row's end. */
  first?: string;
}

export interface CardTree {
  id: string;
  cls: ClassId;
  /** "Leader Trail". */
  name: string;
  color: string;
  steps: CardStep[];
}

export interface CardStep {
  stepId: string;
  name: string;
  text: string;
  upgrade: boolean;
  kind: StepKind;
  /** How many levels it has: a dot each on the back. */
  levels: number;
}

/**
 * The scene behind the portrait, by family for now (41-phase-12d.md, section
 * 1, Claude's call): dogs the misty forest, humans the blue mountains, cats the
 * dense pines; anyone else the mountains.
 */
const SCENES: Readonly<Record<string, string>> = {
  dog: 'backgrounds/239-forest-misty.webp',
  human: 'backgrounds/241-mountains-blue.webp',
  cat: 'backgrounds/266-pine-forest-dense.webp',
};
export const sceneFor = (family: string, size: ArtSize = 'full'): string =>
  backgroundFile(SCENES[family] ?? SCENES.human ?? 'backgrounds/241-mountains-blue.webp', size);

/** The small background copies on disk (public/assets/cards/list/), read when the game is built. */
const LIST_BACKGROUNDS = new Set(
  Object.keys(import.meta.glob('/public/assets/cards/list/*.webp')).map((path) =>
    path.slice(path.lastIndexOf('/') + 1, -'.webp'.length),
  ),
);

/** The 1600 × 1000 scene copies (public/assets/cards/lift/; 71-phone-select-and-audit.md, section 2). */
const LIFT_BACKGROUNDS = new Set(
  Object.keys(import.meta.glob('/public/assets/cards/lift/*.webp')).map((path) =>
    path.slice(path.lastIndexOf('/') + 1, -'.webp'.length),
  ),
);

/**
 * A scene's or watercolor's file at this size (66-hiker-select-light.md,
 * section 4): its 800 × 500 copy in cards/list/ for `list`, its 1600 × 1000
 * copy in cards/lift/ for `lift` (71, section 2), when there is one; else
 * the full file.
 */
export function backgroundFile(path: string, size: ArtSize = 'full'): string {
  const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '');
  if (size === 'list' && LIST_BACKGROUNDS.has(name)) return asset(`cards/list/${name}.webp`);
  if (size === 'lift' && LIFT_BACKGROUNDS.has(name)) return asset(`cards/lift/${name}.webp`);
  return asset(path);
}

/**
 * The Trail Post stamp's background art (43-phase-12f.md, section 1): Wyatt's
 * four watercolors (public/assets/cards/backgrounds/). The first twelve are
 * the spec's table (Claude's call); everyone else takes them in turn. The
 * mountain range is anchored at [75%], the rest at the bottom.
 */
export const CARD_ART = {
  forestMist: { src: 'cards/backgrounds/forest-mist.webp', y: '100%' },
  sunsetHills: { src: 'cards/backgrounds/sunset-hills.webp', y: '100%' },
  mountainRange: { src: 'cards/backgrounds/mountain-range.webp', y: '75%' },
  mirrorPines: { src: 'cards/backgrounds/mirror-pines.webp', y: '100%' },
} as const;
const ART_ORDER = ['forestMist', 'sunsetHills', 'mountainRange', 'mirrorPines'] as const;
const ART_BY_HIKER: Readonly<Record<string, keyof typeof CARD_ART>> = {
  finn: 'forestMist',
  wyatt: 'forestMist',
  pearl: 'forestMist',
  ellie: 'sunsetHills',
  scarlet: 'sunsetHills',
  grandpaWink: 'sunsetHills',
  mom: 'mountainRange',
  duke: 'mountainRange',
  grandpaSherman: 'mountainRange',
  gdog: 'mirrorPines',
  cody: 'mirrorPines',
  brutus: 'mirrorPines',
};

/** A hiker's card art: the table's, or the four in turn by collector number (roster order for the rest). */
export function cardArtFor(hikerId: string, size: ArtSize = 'full'): { src: string; y: string } {
  const own = ART_BY_HIKER[hikerId];
  const n = DESIGNED.indexOf(hikerId);
  const i = n >= 0 ? n : ROSTER.findIndex((h) => h.id === hikerId);
  const key = own ?? ART_ORDER[Math.max(0, i) % ART_ORDER.length] ?? 'forestMist';
  const art = CARD_ART[key];
  return { src: backgroundFile(art.src, size), y: art.y };
}

const listCards = new WeakMap<HikerCardData, HikerCardData>();
const liftCards = new WeakMap<HikerCardData, HikerCardData>();

/**
 * The card's data with its art at this size (66, section 4): at `list`, the
 * scene and the watercolor are the small copies; at `lift`, their 1600 × 1000
 * copies when there are any (71, section 2). The portrait's size is
 * HikerCard's. Kept per card and size, so the same card gives the same object.
 */
export function sizedArt(
  data: HikerCardData | undefined,
  size: ArtSize,
): HikerCardData | undefined {
  if (!data || size === 'full') return data;
  const kept = size === 'list' ? listCards : liftCards;
  const hit = kept.get(data);
  if (hit) return hit;
  const hiker = ROSTER_BY_ID.get(data.id);
  const fileOf = (src: string) => {
    const at = src.indexOf('/assets/');
    return at >= 0 ? src.slice(at + '/assets/'.length) : src;
  };
  const out: HikerCardData = {
    ...data,
    scene: hiker ? sceneFor(hiker.family, size) : backgroundFile(fileOf(data.scene), size),
    cardArt: { ...data.cardArt, src: backgroundFile(fileOf(data.cardArt.src), size) },
  };
  kept.set(data, out);
  return out;
}

/** A locked hiker's frame. */
const LOCKED_FRAME = ['#8a857a', '#5f5b53', '#8a857a'] as const;

/** Three frame colors from 0–3 class colors. */
function frameOf(colors: readonly string[]): readonly [string, string, string] {
  const a = colors[0] ?? CLASS_COLORS.jack;
  const b = colors[1] ?? a;
  const c = colors[2] ?? b;
  return [a, b, c];
}

/**
 * The designed hikers (with trees): the collector's numbers. The first ten in
 * roster order, then each later one after them as they arrive (Phase 12e:
 * Duke No. 11, Brutus No. 12; 42-phase-12e.md, section 18. Phase 12g: the
 * five new hikers No. 13 to 17 in 44-phase-12g.md's order, section 13. Dec 5:
 * from No. 18 in 48-hikers-games-and-gallery.md's order, section 4, as each
 * gets trees. Dec 6: Muffin after them, 52-gallery-dodge-biome-games-and-muffin.md,
 * section 8).
 */
const LATER: readonly string[] = [
  ...['duke', 'brutus', 'hershal', 'sinjon', 'erin', 'anni', 'catie'],
  ...['kai', 'bossGracie', 'loki', 'melissa', 'jackson', 'noseworkEllie'],
  ...['agilityFinn', 'madeline', 'ben', 'coco'],
  'muffin',
  // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, section 26), in the spec's order.
  ...['mindy', 'wywee', 'graduateMom', 'pepper', 'goldie'],
  // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4), in the spec's order: No. 34
  // to 37. TODO(wyatt): 58 gives them no numbers; they follow the rule above.
  ...['nathan', 'mitchell', 'leah', 'preparedWink'],
  // Dec 21, part 2 (77-new-hikers-citro-tub-and-sounds.md, sections 1 and 2), in the spec's
  // order: No. 38 and 39. TODO(wyatt): 77 gives them no numbers; they follow the rule above.
  ...['showqueenGdog', 'modernArtErin'],
  // Dec 22 (85-holiday-hikers-skill-trails.md, section 1), in the spec's order: No. 40 to 43.
  // TODO(wyatt): 85 gives them no numbers; they follow the rule above.
  ...['grammyClause', 'lelf', 'redolf', 'grinch'],
];
export const DESIGNED: readonly string[] = [
  ...ROSTER.filter((h) => !h.wip && TREES_BY_HIKER.has(h.id) && !LATER.includes(h.id)).map(
    (h) => h.id,
  ),
  ...LATER.filter((id) => TREES_BY_HIKER.has(id)),
];

/** An open slot on a card: filled on a level-up. */
const OPEN = { name: 'Open slot', text: 'Filled on a level-up.' } as const;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A starting bag in words: "1 random Tier 1 blueprint", "2 Presents", or "" for none. */
export function bagWords(bag: StartingBag): string {
  const parts: string[] = [];
  // The holiday hikers' Presents.
  const n = bag.presents?.length ?? 0;
  if (n) parts.push(plural(n, 'Red Present'));
  const bp = bag.blueprints;
  if (bp && bp.count > 0) {
    const kind = bp.type ? `${bp.type} blueprint` : 'blueprint';
    parts.push(`${bp.count} random Tier ${bp.tier} ${plural(bp.count, kind).replace(/^\d+ /, '')}`);
  }
  return parts.join(' + ');
}

/** A slot's trait as the card spells it: its setting filled in ("River Finder"). */
function slotTrait(slot: TraitSlot) {
  const def = slot.traitId ? TRAITS[slot.traitId] : undefined;
  if (!def) return undefined;
  const setting = slot.setting;
  const set = setting?.x !== undefined ? setting : undefined;
  return {
    def,
    name: (set && def.nameWith?.(set)) || def.name,
    text: (set && def.textWith?.(set)) || def.text,
  };
}

/** A family's rules line, if it has one (every plush). */
function familyRuleOf(hiker: RosterHiker): Pick<HikerCardData, 'familyRule' | 'familyName'> {
  const family = FAMILIES[hiker.family];
  return family.rules ? { familyRule: family.rules, familyName: family.name } : {};
}

/** A locked hiker's card: nothing but the silhouette and the word. */
function lockedCard(hiker: RosterHiker): HikerCardData {
  return {
    id: hiker.id,
    name: 'Locked',
    label: 'A locked hiker.',
    family: familyIcon(hiker),
    baseFamily: hiker.family,
    variant: false,
    roles: [],
    mainColor: CLASS_COLORS.jack,
    badges: [],
    rows: [],
    bag: '',
    locked: true,
    ...(hiker.wip ? { wip: true } : {}),
    frame: LOCKED_FRAME,
    scene: sceneFor(hiker.family),
    paths: [],
    households: [],
    cardArt: cardArtFor(hiker.id),
  };
}

/** A designed hiker's card: tree classes, Tier 1 badges, and the trees on the back. */
function trailCard(hiker: RosterHiker, trees: HikerTrees): HikerCardData {
  const roles = trees.trees.map((t) => ({
    id: t.cls,
    name: CLASS_NAMES[t.cls].toUpperCase(),
    color: CLASS_COLORS[t.cls],
  }));
  const roleWords = trees.trees.map((t) => CLASS_NAMES[t.cls]).join(', ');
  const morale = MORALE_TYPES[trees.moraleType];
  const no = DESIGNED.indexOf(hiker.id);
  return {
    id: hiker.id,
    name: hiker.name,
    label: `${hiker.name}${hiker.title ? `, ${hiker.title}` : ''}. ${roleWords}.`,
    ...(hiker.title ? { title: `"${hiker.title.toUpperCase().replace(/’/g, "'")}"` } : {}),
    family: familyIcon(hiker),
    baseFamily: hiker.family,
    variant: !!hiker.variantOf,
    roles,
    mainColor: roles[0]?.color ?? CLASS_COLORS.jack,
    // In this hiker's own words (a shared path names whoever has it; 52, section 9).
    badges: trees.trees.map((t, i) =>
      stepBadge(t.steps[0]!.id, i, { text: stepText(atLevel(t.steps[0]!, 1)) }),
    ),
    rows: [],
    bag: bagWords(hiker.startingBag),
    locked: false,
    frame: frameOf(roles.map((r) => r.color)),
    ...(hiker.title ? { titleText: hiker.title } : {}),
    ...familyRuleOf(hiker),
    morale: {
      id: trees.moraleType,
      name: morale.name,
      rule: moraleRule(morale),
      up: morale.up,
      down: morale.down,
    },
    scene: sceneFor(hiker.family),
    paths: trees.trees.map((t) => ({
      id: t.id,
      cls: t.cls,
      color: CLASS_COLORS[t.cls],
      name: t.name,
      sub: `Starts with ${t.steps[0]!.name}`,
      first: t.steps[0]!.id,
    })),
    ...(no >= 0 ? { collector: { no: no + 1, of: DESIGNED.length } } : {}),
    band: { label: bandOf(hiker.difficulty).label, color: bandOf(hiker.difficulty).color },
    households: householdTags(hiker),
    cardArt: cardArtFor(hiker.id),
    ...(householdTags(hiker)[0] ? { postmark: householdTags(hiker)[0]?.name } : {}),
    trees: trees.trees.map((t) => ({
      id: t.id,
      cls: t.cls,
      name: t.name,
      color: CLASS_COLORS[t.cls],
      steps: t.steps.map((step) => ({
        stepId: step.id,
        name: step.name,
        // A card is before any hike: every step reads the ones below at Level 1 (58, section 11).
        text: stepText(atLevel(step, 1)),
        upgrade: step.step === 'upgrade',
        kind: step.kind,
        levels: levelCount(step),
      })),
    })),
  };
}

export function hikerCardData(hiker: RosterHiker): HikerCardData {
  if (hiker.wip) return lockedCard(hiker);
  const trees = TREES_BY_HIKER.get(hiker.id);
  if (trees) return trailCard(hiker, trees);
  const roles = (hiker.classes ?? []).map((id) => ({
    id,
    name: CLASS_NAMES[id].toUpperCase(),
    color: CLASS_COLORS[id],
  }));
  const badges: BadgeInfo[] = [];
  const rows: CardRow[] = [];
  hiker.slots.forEach((slot, i) => {
    const t = slotTrait(slot);
    if (!t) {
      badges.push({
        slot: i,
        slotType: slot.type,
        name: OPEN.name,
        kindWord: `${SLOT_WORD[slot.type]} slot`,
        text: OPEN.text,
        shape: 'empty',
        state: 'empty',
        initials: '',
      });
      rows.push({ name: OPEN.name, text: OPEN.text, usable: false, open: true });
      return;
    }
    const usable = !!t.def.ability;
    badges.push({
      slot: i,
      slotType: slot.type,
      traitId: t.def.id,
      name: t.name,
      type: t.def.type,
      kindWord: kindWord(t.def),
      text: t.text,
      shape: usable ? 'circle' : 'diamond',
      state: 'on',
      initials: initials(t.name),
    });
    rows.push({
      traitId: t.def.id,
      type: t.def.type,
      name: t.name,
      text: t.text,
      usable,
      open: false,
    });
  });
  const roleWords = (hiker.classes ?? []).map((id) => CLASS_NAMES[id]).join(' and ');
  return {
    id: hiker.id,
    name: hiker.name,
    label: `${hiker.name}${hiker.title ? `, ${hiker.title}` : ''}.${roleWords ? ` ${roleWords}.` : ''}`,
    ...(hiker.title ? { title: `"${hiker.title.toUpperCase().replace(/’/g, "'")}"` } : {}),
    family: familyIcon(hiker),
    baseFamily: hiker.family,
    variant: !!hiker.variantOf,
    roles,
    mainColor: roles[0]?.color ?? CLASS_COLORS.jack,
    badges,
    rows,
    bag: bagWords(hiker.startingBag),
    locked: false,
    frame: frameOf(roles.map((r) => r.color)),
    ...(hiker.title ? { titleText: hiker.title } : {}),
    scene: sceneFor(hiker.family),
    households: householdTags(hiker),
    cardArt: cardArtFor(hiker.id),
    // An old-style hiker: a row per trait (or open slot), in its kind's words.
    paths: badges.map((b) => ({
      id: String(b.slot),
      color: roles[0]?.color ?? CLASS_COLORS.jack,
      name: b.name,
      sub: b.kindWord,
    })),
  };
}

/** The household tags on the back: the real families (not Other), in the table's order. */
function householdTags(hiker: RosterHiker): { name: string; color: string }[] {
  return HOUSEHOLDS.filter((h) => h.id !== 'other' && hiker.households.includes(h.id)).map((h) => ({
    name: h.name,
    color: h.color,
  }));
}

/** A step's kind in words: "Always on", "Use · 1 per day", "Turn on or off". */
export function kindWords(step: Pick<TrailStep, 'kind' | 'uses'>): string {
  if (step.kind === 'usable') return step.uses ? `Use · ${step.uses}` : 'Use';
  return step.kind === 'toggle' ? 'Turn on or off' : 'Always on';
}

export interface StepReadout {
  name: string;
  /** "Packer Path · Tier II · Always on · 4 levels". */
  meta: string;
  /** Every level's words, with what's new marked (section 11). */
  levels: { n: number; words: StepWords & Pick<TrailStep, 'kind'> }[];
}

const TIER = ['I', 'II', 'III'] as const;

/** What the back's reading panel says for a step (42-phase-12e.md, section 19). */
export function stepReadout(hikerId: string, stepId: string): StepReadout | undefined {
  const trees = TREES_BY_HIKER.get(hikerId);
  for (const tree of trees?.trees ?? []) {
    const at = tree.steps.findIndex((s) => s.id === stepId);
    const step = tree.steps[at];
    if (!step) continue;
    const n = levelCount(step);
    return {
      name: step.name,
      meta: [tree.name, `Tier ${TIER[at] ?? at + 1}`, kindWords(step), plural(n, 'level')].join(
        ' · ',
      ),
      levels: Array.from({ length: n }, (_, i) => {
        const words = atLevel(step, i + 1);
        return {
          n: i + 1,
          // Tier I's first level is where the path starts: nothing is new yet.
          words: { kind: step.kind, ...words, ...(at === 0 && i === 0 ? { changed: [] } : {}) },
        };
      }),
    };
  }
  return undefined;
}

/**
 * A path tab's tooltip on the list and spot cards (44-phase-12g.md, section
 * 3): "LEADER PATH · STEP 1 · TURN ON OR OFF" (with its uses), the Tier I
 * step's name and Level 1 words, and what a click does.
 */
export function pathTipFor(
  hikerId: string,
  path: Pick<CardPath, 'name' | 'first'>,
  picked: boolean,
):
  | {
      caps: string;
      name: string;
      words: StepReadout['levels'][number]['words'];
      how: string;
    }
  | undefined {
  const found = path.first ? STEPS.get(path.first) : undefined;
  const readout = path.first ? stepReadout(hikerId, path.first) : undefined;
  const first = readout?.levels[0];
  if (!found || !first) return undefined;
  return {
    caps: [path.name, 'Step 1', kindWords(found.step)].join(' · ').toUpperCase(),
    name: found.step.name,
    words: { ...first.words, changed: [] },
    how: picked ? 'PICKED · CLICK TO UNPICK' : 'CLICK TO PICK THIS PATH',
  };
}

const cache = new Map<string, HikerCardData>();

/** A roster hiker's card, by id (the roster never changes during a session). */
const silhouettes = new Map<string, HikerCardData>();

/**
 * A hiker drawn as a silhouette (49-tutorial-gallery-and-rewards.md, section
 * 3.2): a Locked hiker in Hiker Select, until a key opens them. A WIP
 * hiker's own card already is one.
 */
export function silhouetteFor(hikerId: string): HikerCardData | undefined {
  const hit = silhouettes.get(hikerId);
  if (hit) return hit;
  const hiker = ROSTER_BY_ID.get(hikerId);
  if (!hiker) return undefined;
  const data = lockedCard(hiker);
  silhouettes.set(hikerId, data);
  return data;
}

export function cardFor(hikerId: string): HikerCardData | undefined {
  const hit = cache.get(hikerId);
  if (hit) return hit;
  const hiker = ROSTER_BY_ID.get(hikerId);
  if (!hiker) return undefined;
  const data = hikerCardData(hiker);
  cache.set(hikerId, data);
  return data;
}

const startCache = new Map<string, HikerCardData>();

/**
 * A BY STARTING TRAIT card (Phase 10.7): the hiker with one start, so it
 * shows that tree's class alone and the one trait it starts with.
 */
export function cardForStart(hikerId: string, start: string): HikerCardData | undefined {
  const key = `${hikerId}:${start}`;
  const hit = startCache.get(key);
  if (hit) return hit;
  const data = cardFor(hikerId);
  const at = data?.trees?.findIndex((t) => t.id === start) ?? -1;
  if (!data || at < 0) return data;
  const role = data.roles[at];
  const badge = data.badges[at];
  const card: HikerCardData = {
    ...data,
    roles: role ? [role] : [],
    mainColor: role?.color ?? data.mainColor,
    badges: badge ? [{ ...badge, slot: 0 }] : [],
  };
  startCache.set(key, card);
  return card;
}
