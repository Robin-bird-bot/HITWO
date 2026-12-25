/**
 * Continue a Hike's words (docs/design/93-game-text.md). Edit Undo unless a
 * line says DM Sans or the slab font.
 */
import { CUSTOM_NAME, DIFFICULTY } from '../../../config/difficulty';
import { AREAS } from '../../../content/areas';
import { biome } from '../../../content/biomes';
import { placesIn, type SavedHike } from '../../../net/continueHike';
import type { BoardLevel, BoardSave } from '../../../net/roomSettings';
import { boardKicker, levelWords } from './trailheadWords';

const up = (s: string): string => s.toUpperCase();
const PHASE = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;
const MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');

/** The slab font. */
export const CONTINUE_TITLE = 'Continue a Hike';
export const saveSlot = (slot: number): string => `Slot ${slot + 1}`;
export const levelName = (level: BoardLevel): string =>
  level === 'custom' ? CUSTOM_NAME : DIFFICULTY[level].name;

export const continueKicker = (code: string, host: string, slot: number): string =>
  `${boardKicker(code, host, slot)} · CONTINUING`;
export const saveLine = (s: Pick<SavedHike, 'level' | 'day' | 'phase'>): string =>
  `${levelWords(s.level)} · DAY ${s.day} · ${up(PHASE[s.phase])}`;
export const lastPlayed = (s: Pick<SavedHike, 'slot' | 'played'>): string => {
  const then = s.played ? new Date(s.played) : null;
  const slot = `SLOT ${s.slot + 1}`;
  if (!then || Number.isNaN(then.getTime())) return slot;
  return `${slot} · LAST PLAYED ${MONTHS[then.getMonth()]} ${then.getDate()}`;
};

/** DM Sans: Day 4, Afternoon, in the Boreal Forest (biome 2 of 3). */
export function whereLine(s: Pick<SavedHike, 'day' | 'phase' | 'biome' | 'at'>): string {
  const when = `Day ${s.day}, ${PHASE[s.phase]}`;
  if (s.at?.area) return `${when}, in ${AREAS[s.at.n - 1]!.name}, area ${s.at.n} of ${s.at.of}.`;
  const where = `${when}, in the ${biome(s.biome).name}`;
  // Past the summit there's no trail's end to count to (Endless).
  return s.at ? `${where} (biome ${s.at.n} of ${s.at.of}).` : `${where}.`;
}

export const CONTINUE_BOXES = { hikers: 'HIKERS', length: 'LENGTH', caps: 'CAPS' } as const;
/** DM Sans, beside each box's number. */
export const knockedOut = (n: number): string => (n ? `${n} knocked out` : '');
export const IN_THE_POUCH = 'in the pouch';
/** The LENGTH box: its word (the slab font) and what it is (DM Sans). */
export function lengthBox(s: Pick<SavedHike, 'level' | 'length' | 'biomes' | 'at'>): {
  value: string;
  note: string;
} {
  const biomes = `${s.biomes} biome${s.biomes === 1 ? '' : 's'}`;
  if (s.at?.area || s.level === 'blackDiamond') {
    return { value: 'One biome', note: `${AREAS.length} areas` };
  }
  // A Custom hike has as many as its rules say.
  if (s.level === 'custom') return { value: CUSTOM_NAME, note: biomes };
  return { value: s.length === 'full' ? 'Full' : 'Normal', note: biomes };
}
export const mapCorner = (s: Pick<SavedHike, 'biome' | 'at'>): string => {
  const name = up(biome(s.biome).name);
  if (s.at?.area) return `${name} · AREA ${s.at.n}`;
  return s.at ? `${name} · BIOME ${s.at.n}` : name;
};

/**
 * A save's tags: who isn't here, who plays for them (by name: Mom on another
 * device is still Mom), or that it's for fewer players than are here.
 */
export function saveTags(s: BoardSave, names: readonly string[]): string[] {
  const { by } = s;
  if (!by) return [`FOR ${placesIn(s)} PLAYERS · ${names.length} ARE HERE`];
  return s.players.flatMap((p, place) => {
    if (p.left || !place) return [];
    const seat = by[place];
    const name = typeof seat === 'number' ? names[seat] : undefined;
    if (name === undefined) return [`${up(p.name)} ISN’T HERE`];
    return up(name) === up(p.name) ? [] : [`${up(name)} PLAYS FOR ${up(p.name)}`];
  });
}

/** DM Sans, in the first empty spot. **bold** is a slot. */
export const ONLY_ONLINE = 'Only online hikes are here.';
export const onlyTheirs = (host: string): string => `Only ${host}’s online hikes are here.`;
export const yoursWith = (host: string, slot: number): string =>
  `You have an online hike with ${host} in your **${saveSlot(slot)}**. To play it, host a room and pick it here.`;

// The clearing's toasts.
export const pickedSaved = (host: string, level: BoardLevel, day: number): string =>
  `${up(host)} PICKED A SAVED HIKE · ${levelWords(level)} · DAY ${day}`;
export const pickedNew = (host: string): string => `${up(host)} PICKED A NEW HIKE`;
export const tooMany = (name: string, places: number): string =>
  `${up(name)} JOINED · THAT HIKE IS FOR ${places}`;
