/**
 * Sort Resource's things, words and tools (89-co-op-games.md, sections 3.1 to
 * 3.4), from Wyatt's prototype (`SR` in
 * docs/mockups/dec24/coop-prototype/src/sort.js).
 */
export const KINDS = ['mushroom', 'berry', 'flower', 'leaf', 'feather'] as const;
export type Kind = (typeof KINDS)[number];

export const PLURAL: Readonly<Record<Kind, string>> = {
  mushroom: 'mushrooms',
  berry: 'berries',
  flower: 'flowers',
  leaf: 'leaves',
  feather: 'feathers',
};

export const THING_COLORS = ['red', 'blue', 'yellow', 'white', 'purple'] as const;
export type ThingColor = (typeof THING_COLORS)[number];

export const MARKS = ['plain', 'spotted', 'striped'] as const;
export type Mark = (typeof MARKS)[number];

/** What two-step notes call things: "Red berries are poisonous." */
export const PROPERTIES = [
  'poisonous',
  'edible',
  'medicinal',
  'bitter',
  'sweet',
  'sticky',
  'smelly',
  'rare',
] as const;

/** True, and no help. */
export const USELESS = ['lucky', 'crunchy', 'shiny', 'old', 'noisy'] as const;

/** Each place in line labels its bins its own way. None is ever an item color. */
const LABELS: readonly (readonly string[])[] = [
  ['1', '2', '3', '4'],
  ['A', 'B', 'C', 'D'],
  ['Green', 'Gold', 'Gray', 'Pink'],
  ['Star', 'Moon', 'Sun', 'Drop'],
];
export const binLabel = (place: number, i: number): string => LABELS[place]![i]!;
const NAMED = new Set([...LABELS[2]!, ...LABELS[3]!]);
/** In a note: "bin 1", "the Green bin". */
export const binText = (label: string): string =>
  NAMED.has(label) ? `the ${label} bin` : `bin ${label}`;
/** On its lid, and in a message: "BIN 1", "GREEN BIN". */
export const binName = (label: string): string => binText(label).replace(/^the /, '').toUpperCase();

/** Tiers IV and V: what a kind is… */
export const NATURES = ['poisonous', 'edible', 'medicinal', 'bitter'] as const;
export type Nature = (typeof NATURES)[number];
export const NATURE_NOUN: Readonly<Record<Nature, string>> = {
  poisonous: 'poisons',
  edible: 'foods',
  medicinal: 'medicines',
  bitter: 'bitter things',
};
/** …what a color or a tool adds… */
export const ADDED = ['microbial', 'sticky', 'dusty'] as const;
/** …and what the two make. */
export const DESCRIPTIONS = [
  'safe for everyone',
  'bad for everyone',
  'safe only for humans',
  'safe only for dogs',
  'safe only for cats',
  'safe for humans and dogs',
  'safe for humans and cats',
  'safe for dogs and cats',
  'good for bait',
  'good for dye',
  'good for tea',
  'good for trading',
] as const;
/** The ones about who it's safe for: the rest only when there are more bins than these. */
export const SAFE_FOR = 8;

export const TOOLS = ['pipette', 'glass', 'lamp', 'scale'] as const;
export type Tool = (typeof TOOLS)[number];

/** Each tool shows one hidden thing about an item, on every screen (section 3.4). */
export const TOOL_WORDS: Readonly<
  Record<
    Tool,
    { name: string; help: string; yes: string; no: string; tagYes: string; tagNo: string }
  >
> = {
  pipette: {
    name: 'pipette',
    help: 'A drop turns some things purple for a moment.',
    yes: 'that change color',
    no: 'that don’t change color',
    tagYes: 'CHANGED',
    tagNo: 'NO CHANGE',
  },
  glass: {
    name: 'magnifying glass',
    help: 'Shows whether tiny bugs live on it.',
    yes: 'with bugs',
    no: 'with no bugs',
    tagYes: 'BUGS',
    tagNo: 'NO BUGS',
  },
  lamp: {
    name: 'UV lamp',
    help: 'Some things glow under it.',
    yes: 'that glow',
    no: 'that don’t glow',
    tagYes: 'GLOWS',
    tagNo: 'NO GLOW',
  },
  scale: {
    name: 'scale',
    help: 'Weighs it: heavy or light.',
    yes: 'that are heavy',
    no: 'that are light',
    tagYes: 'HEAVY',
    tagNo: 'LIGHT',
  },
};

export const upperFirst = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
