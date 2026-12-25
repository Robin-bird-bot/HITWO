/**
 * The Trailhead's words (docs/design/87-89-game-text.md, "The Trailhead",
 * "Your tent", "The settings board" and "The co-op panel"). Edit Undo unless
 * a line says DM Sans.
 */
import { DIFFICULTY } from '../../../config/difficulty';
import { biome } from '../../../content/biomes';
import { CUSTOM_RULES } from '../../../content/customRules';
import type { SpotId } from '../../../content/trailheadMap';
import { ITEMS } from '../../../content/items';
import { RESOURCE_BY_ID } from '../../../content/resources';
import type { CampEvent } from '../../../net/campMsgs';
import type { CampType } from '../../../net/campCraft';
import { hikersAt } from '../../../net/continueHike';
import {
  boxesOf,
  pickedSave,
  type BoardLevel,
  type Box,
  type RoomSettings,
} from '../../../net/roomSettings';
import type { CustomRules } from '../../../engine/custom';
import type { ItemDef } from '../../../engine/effects';
import type { RecipePart } from '../../../engine/items/recipe';
import type { Near } from '../../../net/trailhead';
import { lengthOn, ROMAN } from '../../levels/howHard';

export const CAMP_WORDS = {
  sign: 'TRAILHEAD',
  board: 'SETTINGS',
  code: 'ROOM CODE',
  joining: 'JOINING…',
  here: 'HERE',
  inTent: 'IN THE TENT',
  atArch: 'AT THE TRAILHEAD',
  host: 'HOST',
  empty: 'WAITING FOR A PLAYER…',
  start: 'START HIKE',
  /** With a saved hike picked (93-game-text.md, "The clearing"). */
  continue: 'CONTINUE HIKE',
  test: 'START TEST',
  /** DM Sans, under a dim START HIKE. */
  alone: 'Needs at least one more player.',
  use: 'USE',
  sayButton: 'SAY',
  none: 'NOTHING LEFT · BACK SOON',
  biteWait: 'E WHEN IT BITES',
  bite: 'E: CATCH IT!',
  bang: '!',
  letGo: 'LET GO WHEN IT’S HOW YOU LIKE IT',
  goal: 'GOAL!',
  close: 'CLOSE',
  waiting: 'WAITING FOR PLAYERS',
  controls: 'CONTROLS',
  says: ['HI!', 'LET’S GO!', 'WAIT UP!', 'WOO!'],
  roasts: ['GOOEY', 'GOLDEN', 'TOASTY', 'BURNT!'],

  pouch: {
    chip: 'POUCH',
    empty: 'NOTHING YET',
    title: 'YOUR POUCH',
    finds: 'FINDS',
    made: 'MADE',
    eat: 'EAT',
    show: 'SHOW',
    give: 'GIVE',
    /** DM Sans. */
    noneMade: 'Nothing yet. Cook at the camp kitchen, or make things at the workbench.',
    nobody: 'Stand next to someone to give them something.',
    only: 'Lobby only: your finds and what you make stay at the Trailhead.',
  },

  craft: {
    kitchen: 'CAMP KITCHEN',
    bench: 'WORKBENCH',
    tabs: { tool: 'TOOLS', clothes: 'CLOTHES', shelter: 'SHELTERS' },
    kinds: { food: 'FOOD', tool: 'TOOL', clothes: 'CLOTHES', shelter: 'SHELTER' },
    pouch: 'YOUR POUCH',
    empty: 'NOTHING YET: GATHER AROUND THE CLEARING',
    quality: 'QUALITY',
    recipe: 'RECIPE',
    short: 'NOT ENOUGH IN YOUR POUCH',
    /** DM Sans. */
    none: 'No recipes here yet. An item shows up once you’ve seen it on a hike (it’s in the Gallery).',
  },

  tent: {
    color: 'YOUR COLOR',
    yours: 'YOURS',
    shop: 'TRADING POST',
    /** DM Sans. */
    shopLine:
      'Packs, card art and cosmetics, from your own pass. The room stays open while you shop.',
    open: 'OPEN THE TRADING POST',
  },

  settings: {
    custom: 'Custom',
    /** DM Sans. */
    mine: 'Your own rules, from your presets.',
    presets: 'PRESETS',
    last: 'LAST RULES',
    cards: { biomes: 'BIOMES', tiles: 'TILES A BIOME', challenges: 'CHALLENGES' },
    edit: 'Edit the rules',
    back: 'Back',
    everyone: 'EVERYONE SEES THESE ON THE BOARD',
    done: 'DONE',
  },

  panel: {
    title: 'Playing Together',
    mode: 'MODE',
    coop: 'CO-OP',
    versus: 'VERSUS · LATER',
    hikers: 'HIKERS',
    noHiker: 'NO HIKER',
    /** DM Sans. */
    help: 'Click a box to give that hiker to the next player, or leave it empty.',
    hike: 'HIKE',
    newHike: 'NEW HIKE',
    continue: 'CONTINUE',
    /** DM Sans (93-game-text.md, "The Playing Together panel"). */
    kept: 'The save keeps who plays which hiker.',
    noSaves: 'No online hikes saved yet.',
    out: 'OUT',
  },
} as const;
const W = CAMP_WORDS;

/** The panel's help (DM Sans): **bold** is a key or a place. */
export const HELP_LINES: readonly string[] = [
  '**WASD** or the arrow keys to walk, or click where to go.',
  '**E** near something to use it. **E** at a stump to sit by the fire, then hold **E** to roast a marshmallow and let go when it’s how you like it.',
  '**Gather** at the bush, the woodpile, the rock, the ore vein, the game trail and the cooler, and **fish** at the top of the pond: E to cast, E again when it bites.',
  '**E** at the **camp kitchen** or the **workbench**: recipes for what you’ve seen in the Gallery, made from your finds. **P** or the pouch: eat, show or give what you made. It all stays in the lobby.',
  '**E** at your **tent**: your color and the Trading Post. **E** at the **board**: the hike’s settings (the host picks them).',
  '**1–4** to say something. Dribble the pinecone between the stumps on the pitch.',
  'Stand under the **trailhead** arch when you’re ready. When everyone’s there, the hike starts.',
];
export const PHONE_HELP: readonly string[] = [
  'Tap where to go. **USE** appears near something to use (hold it at the fire, the woodpile and the ore vein). Tap the pouch for what you’ve found and made.',
  'Dribble the pinecone between the stumps. Stand under the **trailhead** arch when you’re ready. When everyone’s there, the hike starts.',
];

const up = (s: string): string => s.toUpperCase();
/** {NAME}'S, as Edit Undo has it. */
const of = (name: string): string => `${up(name)}’S`;

export const startsTheHike = (host: string): string => `${up(host)} STARTS THE HIKE`;
export const atTheArch = (n: number, all: number): string => `${n} OF ${all} AT THE TRAILHEAD`;
export const startingIn = (n: number): string => `STARTING IN ${n}`;
export const joinedLine = (name: string): string => `${up(name)} JOINED`;
export const leftLine = (name: string): string => `${up(name)} LEFT`;
export const hasThatColor = (name: string): string => `${up(name)} HAS THAT COLOR`;
export const goalsLine = (l: number, r: number): string => `GOALS ${l} · ${r}`;
export const bestSkip = (n: number): string => `BEST SKIP ${n}`;
export const madeCount = (n: number): string => `MADE ${n}`;
export const giveTo = (name: string): string => `GIVE TO ${up(name)}`;
export const tentTitle = (name: string): string => `${of(name)} TENT`;

// ------------------------------------------------------------------- settings

export const levelWords = (level: BoardLevel): string =>
  level === 'custom' ? 'CUSTOM' : up(DIFFICULTY[level].name);
export const lengthWords = (length: RoomSettings['length']): string =>
  length === 'full' ? 'FULL' : 'NORMAL';
/** The picked preset's name, or LAST RULES. */
export const presetWords = (s: Pick<RoomSettings, 'preset' | 'presets'>): string =>
  up(s.preset === null ? W.settings.last : (s.presets[s.preset] ?? W.settings.last));

/** The label under the board: the level and length, then each player's hikers. */
export function boardLines(s: RoomSettings, names: readonly string[]): string[] {
  const save = pickedSave(s);
  if (save) {
    // The sign's too narrow for all of it: CONTINUING has a line of its own.
    const [first, ...rest] = continuing(save.level, save.day).split(' · ');
    const line = [first!, rest.join(' · ')];
    if (names.length < 2) return [...line, W.waiting];
    // Everyone who has a place: a player who isn't here too, by their saved name.
    const each = save.players.flatMap((p, place) => {
      const seat = save.by[place];
      const name = typeof seat === 'number' ? names[seat] : p.name;
      return p.left ? [] : [`${up(name ?? '')} ${hikersAt(save, place)}`];
    });
    return [...line, each.join(' · ')];
  }
  const top =
    s.level === 'custom'
      ? `CUSTOM · ${presetWords(s)}`
      : s.level === 'blackDiamond'
        ? levelWords(s.level)
        : `${levelWords(s.level)} · ${lengthWords(lengthOn(s.level, s.length))}`;
  if (names.length < 2) return [top, W.waiting];
  const none = names.findIndex((_, i) => !boxesOf(s.boxes, i));
  if (none >= 0) return [top, `${up(names[none]!)} HAS NO HIKER`];
  return [top, names.map((n, i) => `${up(n)} ${boxesOf(s.boxes, i)}`).join(' · ')];
}

/** The board's label with a saved hike picked (93-game-text.md, "The clearing"). */
const continuing = (level: BoardLevel, day: number): string =>
  `CONTINUING · ${levelWords(level)} · DAY ${day}`;

export const setLevel = (host: string, level: BoardLevel): string =>
  `${up(host)} SET THE LEVEL TO ${levelWords(level)}`;
export const setLength = (host: string, length: RoomSettings['length']): string =>
  `${up(host)} SET THE LENGTH TO ${lengthWords(length)}`;
export const setPreset = (host: string, name: string | null): string =>
  `${up(host)} SET THE PRESET TO ${up(name ?? W.settings.last)}`;
export const setBox = (host: string, box: number, to: string | null): string =>
  to === null
    ? `${up(host)} LEFT HIKER ${box + 1} EMPTY`
    : `${up(host)} GAVE HIKER ${box + 1} TO ${up(to)}`;

export const roomKicker = (code: string): string => `ONLINE · ROOM ${up(code)}`;
export const boardKicker = (code: string, host: string, slot: number | null): string =>
  slot === null
    ? `${roomKicker(code)} · PICK A SLOT`
    : `${roomKicker(code)} · ${of(host)} SLOT ${slot + 1}`;
/** Custom's line (DM Sans): the host's own, or whose presets they are. */
export const customLine = (host: string | null): string =>
  host === null ? W.settings.mine : `Your own rules, from ${host}’s presets.`;
/** Under BIOMES: each biome's name, or Random, in order (DM Sans). */
export const biomesLine = (rules: Pick<CustomRules, 'biomes'>): string =>
  rules.biomes.map((b) => (b === 'random' ? 'Random' : biome(b).name)).join(', then ');
/** Under CHALLENGES: the tier they start at, or the fixed one (DM Sans). */
export function tierRise(rules: CustomRules): string {
  const { fixedTiers, challengeTierOffset } = rules.dials;
  if (!fixedTiers?.length) {
    return `Tier ${roman(Math.min(5, Math.max(1, 1 + challengeTierOffset)))}, rising each biome`;
  }
  return `Tier ${fixedTiers.map(roman).join(', then ')}`;
}
/** A rule's value, as the Custom Hike window has it. */
export function ruleValue(id: 'tilesPerBiome' | 'challengeShare', rules: CustomRules): string {
  const rule = CUSTOM_RULES.find((r) => r.id === id);
  const choice = rule?.choices[rule.index(rules)];
  return choice?.long ?? choice?.label ?? '';
}
export const onlyTheHost = (host: string): string => `ONLY THE HOST, ${up(host)}, CAN CHANGE THESE`;
export const handsOut = (host: string): string => `${host} hands out the hikers.`;
export const hikerN = (box: number): string => `HIKER ${box + 1}`;
export const boxOwner = (box: Box, names: readonly string[]): string =>
  box === null ? W.panel.noHiker : up(names[box] ?? '');

/** EVERY PLAYER NEEDS A HIKER: who has none, or null when they all do. */
export function needsHiker(without: readonly string[]): string | null {
  if (!without.length) return null;
  const names = without.map(up);
  const last = names.pop()!;
  return names.length
    ? `EVERY PLAYER NEEDS A HIKER: ${names.join(', ')} AND ${last} HAVE NONE`
    : `EVERY PLAYER NEEDS A HIKER: ${last} HAS NONE`;
}

// ---------------------------------------------------------------------- camp

const SPOT_HINTS: Readonly<Record<SpotId, string>> = {
  fish: 'E: FISH',
  bush: 'E: SEARCH THE BUSH',
  tree: 'HOLD E: CHOP WOOD',
  rock: 'E: CRACK THE ROCK',
  ore: 'HOLD E: MINE THE ORE',
  tracks: 'E: FOLLOW THE TRACKS',
  cooler: 'E: OPEN THE COOLER',
};

/** The hint under your hiker. */
export function hintFor(
  near: Near,
  now: {
    host: boolean;
    sitting: boolean;
    line: 'wait' | 'bite' | null;
    /** Finds left at a spot. */
    left(id: SpotId): number;
    name(seat: number): string;
  },
): string {
  switch (near.at) {
    case 'tent':
      return 'E: YOUR TENT';
    case 'theirTent':
      return tentTitle(now.name(near.seat));
    case 'board':
      return now.host ? 'E: SETTINGS' : 'E: SEE THE SETTINGS';
    case 'stump':
      return 'E: SIT BY THE FIRE';
    case 'fire':
      return now.sitting
        ? 'HOLD E: ROAST A MARSHMALLOW · MOVE TO STAND'
        : 'HOLD E: ROAST A MARSHMALLOW';
    case 'dock':
      return 'E: SKIP A STONE';
    case 'kitchen':
      return 'E: CAMP KITCHEN';
    case 'bench':
      return 'E: WORKBENCH';
    case 'spot':
      if (near.spot === 'fish') {
        if (now.line) return now.line === 'bite' ? W.bite : W.biteWait;
        return SPOT_HINTS.fish;
      }
      return now.left(near.spot) ? SPOT_HINTS[near.spot] : W.none;
  }
}

/** On a phone, USE takes E's place. */
export const phoneHint = (hint: string): string => hint.replace(/\bE\b/, W.use);

/** A or AN. */
const aOrAn = (thing: string): string => (/^[AEIOU]/.test(thing) ? `AN ${thing}` : `A ${thing}`);
const itemName = (id: string): string => up(ITEMS[id]?.name ?? '');

/** What a player just did, in their bubble; null for a thing with no words. */
export function bubbleFor(e: CampEvent, name: (seat: number) => string): string | null {
  switch (e.k) {
    case 'say':
      return W.says[e.i] ?? null;
    case 'roast':
      return W.roasts[e.i] ?? null;
    case 'skip':
      return e.n === 1 ? '1 SKIP!' : `${e.n} SKIPS!`;
    case 'full':
      return `NO ROOM FOR MORE ${up(RESOURCE_BY_ID.get(e.res)?.name ?? '')}`;
    case 'none':
      return 'NOTHING LEFT YET';
    case 'tooSoon':
      return 'TOO SOON';
    case 'gotAway':
      return 'IT GOT AWAY';
    case 'eat':
      return 'YUM!';
    case 'made':
      return `${ITEMS[e.id]?.type === 'food' ? 'COOKED' : 'MADE'} ${aOrAn(itemName(e.id))}!`;
    case 'give':
      return `FOR YOU, ${up(name(e.to))}!`;
    default:
      return null;
  }
}

// -------------------------------------------------------------------- making

export const roman = (tier: number): string => ROMAN[tier] ?? `${tier}`;
export const kindLine = (def: ItemDef): string =>
  `TIER ${roman(def.tier)} ${W.craft.kinds[def.type as CampType] ?? ''}`.trim();
export const tierLine = (def: ItemDef): string => `TIER ${roman(def.tier)}`;
/** {N} BITES, USES, DURABILITY or DEPLOYMENTS. */
export function countLine(
  c: Partial<Record<'usesLeft' | 'bitesLeft' | 'durability' | 'deploymentsLeft', number>>,
): string | null {
  const one = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 'S'}`;
  if (c.bitesLeft !== undefined) return one(c.bitesLeft, 'BITE');
  if (c.usesLeft !== undefined) return one(c.usesLeft, 'USE');
  if (c.durability !== undefined) return `${c.durability} DURABILITY`;
  if (c.deploymentsLeft !== undefined) return one(c.deploymentsLeft, 'DEPLOYMENT');
  return null;
}
export const alwaysQ = (q: number): string => `ALWAYS ${q}`;
export const makeAt = (def: ItemDef, q: number): string =>
  `${def.type === 'food' ? 'COOK' : 'MAKE'} AT QUALITY ${q}`;
/** DM Sans, under the recipes. */
export const moreToFind = (n: number): string =>
  `${n} more to find: an item you’ve seen on a hike (it’s in the Gallery) shows up here.`;
export const craftOnly = (food: boolean): string =>
  `Lobby only: what you ${food ? 'cook' : 'make'} here stays at the Trailhead.`;

/** A part of a recipe that isn't one named resource. */
export function partWords(part: RecipePart): string {
  const names = part.ids?.map((id) => up(RESOURCE_BY_ID.get(id)?.name ?? ''));
  if (names?.length) return `${part.n} ${names.join(part.mix ? ' AND ' : ' OR ')}`;
  if (part.sameNode) return `${part.n} OF ONE KIND`;
  if (part.nodes) return `${part.n} ${part.nodes.map(up).join(' OR ')}`;
  return part.different ? `ANY ${part.n} DIFFERENT` : `ANY ${part.n}`;
}
