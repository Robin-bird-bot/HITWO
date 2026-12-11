/**
 * How the Hike Went's words (54-game-text.md, "How the Hike Went" and "Past
 * Hikes"), used exactly.
 */
import type { Phase } from '../../engine/types';

/** The graph's tabs, in their row's order. */
export type TabId =
  'energy' | 'appetite' | 'morale' | 'injuries' | 'resources' | 'caps' | 'passed' | 'crafted';

export const TAB_IDS: readonly TabId[] = [
  'energy',
  'appetite',
  'morale',
  'injuries',
  'resources',
  'caps',
  'passed',
  'crafted',
];

/** A tab's chip. */
export const TAB_LABEL: Readonly<Record<TabId, string>> = {
  energy: 'ENERGY',
  appetite: 'APPETITE',
  morale: 'MORALE',
  injuries: 'INJURIES',
  resources: 'RESOURCES HELD',
  caps: 'CAPS',
  passed: 'CHALLENGES PASSED',
  crafted: 'ITEMS CRAFTED',
};

/** A tab's value in the tooltip: `EN 6`, `CAPS 9`. */
export const TAB_SHORT: Readonly<Record<TabId, string>> = {
  energy: 'EN',
  appetite: 'AP',
  morale: 'MO',
  injuries: 'INJ',
  resources: 'RES',
  caps: 'CAPS',
  passed: 'PASSED',
  crafted: 'CRAFTED',
};

export const GRAPH_WORDS = {
  title: 'How the Hike Went',
  /** The button on the end screens and Past Hikes' board. */
  button: 'HOW THE HIKE WENT',
  hint: 'Open up to 4 to compare them. Click a hiker to hide or show them.',
  /** CAPS' one line. */
  party: 'PARTY',
  /** The switch at the top (55-game-text.md). */
  graph: 'GRAPH',
  table: '▦ TABLE',
  /** The hikers' boxes. */
  all: 'ALL',
  /** Under the results table. */
  crownNote:
    'A crown marks the most in each column (the fewest for injuries). Click a number to see it turn by turn.',
  /** After the game's left triangle. */
  back: 'All stats',
  turn: 'TURN',
  more: 'More columns',
  less: 'Back to the first columns',
} as const;

/** "{Stat}, turn by turn". */
export const turnTitle = (stat: string): string => `${stat}, turn by turn`;
/** "What {name} did". */
export const whatTheyDid = (name: string): string => `What ${name} did`;

/** The results table's columns (55-game-text.md), in order; the rest sit behind ▶. */
export type StatId =
  | 'passed'
  | 'caps'
  | 'resources'
  | 'crafted'
  | 'food'
  | 'tiles'
  | 'injuries'
  | 'energy'
  | 'scavenges'
  | 'watches'
  | 'lost';

export const MAIN_STATS: readonly StatId[] = [
  'passed',
  'caps',
  'resources',
  'crafted',
  'food',
  'tiles',
  'injuries',
];
export const MORE_STATS: readonly StatId[] = ['energy', 'scavenges', 'watches', 'lost'];

export const STAT_LABEL: Readonly<Record<StatId, string>> = {
  passed: 'CHALLENGES PASSED',
  caps: 'CAPS FOUND',
  resources: 'RESOURCES GATHERED',
  crafted: 'ITEMS CRAFTED',
  food: 'FOOD EATEN',
  tiles: 'TILES WALKED',
  injuries: 'INJURIES',
  energy: 'ENERGY SPENT',
  scavenges: 'SCAVENGES',
  watches: 'NIGHTS ON WATCH',
  lost: 'LOST',
};

/** The stat in turn by turn's title: "Caps found". */
export const statName = (stat: StatId): string => {
  const l = STAT_LABEL[stat].toLowerCase();
  return `${l[0]!.toUpperCase()}${l.slice(1)}`;
};

const PHASE_WORD: Readonly<Record<Phase, string>> = {
  morning: 'MORNING',
  afternoon: 'AFTERNOON',
  night: 'NIGHT',
};

/** The axis's phase ticks under each day. */
export const PHASE_TICK: Readonly<Record<Phase, string>> = {
  morning: 'M',
  afternoon: 'A',
  night: 'N',
};

/** `DAY 4 · AFTERNOON`. */
export const phaseTitle = (day: number, phase: Phase): string =>
  `DAY ${day} · ${PHASE_WORD[phase]}`;

export const dayLabel = (day: number): string => `DAY ${day}`;
export const biomeLabel = (n: number): string => `BIOME ${n}`;
/** Black Diamond's areas on one long trail (56-game-text.md, "The areas"). */
export const areaLabel = (n: number): string => `AREA ${n}`;
/** Endless's loops past Black Diamond's summit (56-game-text.md, "Endless"). */
export const loopLabel = (n: number): string => `LOOP ${n}`;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** The kicker: `PAST HIKES · DEC 7` (the hike's end, in local time). */
export function graphKicker(ended: string): string {
  const d = new Date(ended);
  if (Number.isNaN(d.getTime())) return 'PAST HIKES';
  return `PAST HIKES · ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}
