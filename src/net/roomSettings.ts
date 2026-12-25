/**
 * The settings board at the Trailhead (87-online-co-op.md, section 2.3): the
 * hike's level, length and Custom rules, and the four hiker boxes, one per
 * hiker in party order, each a player's seat or empty. The host's word: a
 * joiner's device only shows them. Pure.
 *
 * - The boxes start at the usual split and follow it as players come and go,
 *   until the host changes one.
 * - After that, a player who joins takes the first empty box, or the last box
 *   of whoever has the most; a player who leaves leaves theirs empty.
 * - Every player needs a hiker: START HIKE and the arch wait until they do.
 *
 * Or the host picks one of their saved online hikes to go on with (93-co-op-
 * continue-and-resume.md, section 2.2; `resume`): its level, length and
 * hikers are the save's, and the board's own wait for NEW HIKE.
 */
import { BALANCE } from '../config/balance';
import type { HikeLength } from '../config/difficulty';
import { isLevel, type BoardLevel } from './boardLevel';
import {
  MOST_SAVES,
  parseSave,
  placesFor,
  placesIn,
  type Places,
  type SavedHike,
} from './continueHike';
import { customReset, readCustomRules, type CustomRules } from '../engine/custom';

export const BOXES = 4;

export type { BoardLevel };

/** A hiker's player (their seat), or nobody. */
export type Box = number | null;

/** What the host's pass gives the board as the room opens. */
export interface BoardSetup {
  level: BoardLevel;
  length: HikeLength;
  /** The rules of the host's last Custom hike, or the defaults. */
  rules: CustomRules;
  /** The names of the host's presets, in order. */
  presets: readonly string[];
  /** The slot the hike goes in: the host's next free one, or null for none. */
  slot: number | null;
  /** Black Diamond is open on the host's pass. */
  black: boolean;
  /** The host's online hikes that can go on (93, section 2.2), and their pass's id. */
  saved: readonly SavedHike[];
  hostPass: string;
}

/** A saved hike on the board: who in the room plays its places, or null when it's for fewer. */
export type BoardSave = SavedHike & { by: Places | null };

export interface RoomSettings extends Omit<BoardSetup, 'saved'> {
  boxes: Box[];
  /** The host has changed a box: they don't follow the usual split any more. */
  touched: boolean;
  /** The picked preset (its place in `presets`), or null for LAST RULES. */
  preset: number | null;
  /** Custom's TURN TIMER (s a round; 0 is off). */
  timer: number;
  /** The host's saved online hikes, in slot order. */
  saves: BoardSave[];
  /** The picked one's slot; null for a new hike. */
  resume: number | null;
}

/** What the host changes on the board. */
export type BoardChange =
  | { set: 'level'; level: BoardLevel }
  | { set: 'length'; length: HikeLength }
  /** A preset (null: LAST RULES) with its rules. */
  | { set: 'preset'; preset: number | null; rules: CustomRules }
  /** The presets' names, after the Custom Hike window saved, renamed or deleted one. */
  | { set: 'presets'; presets: readonly string[] }
  | { set: 'timer'; timer: number }
  | { set: 'slot'; slot: number }
  /** A click on a box: the next player, then nobody. */
  | { set: 'box'; box: number }
  /** CONTINUE's pick, by its slot, or NEW HIKE. */
  | { set: 'resume'; slot: number | null }
  /** The host's slots changed (one was deleted). */
  | { set: 'saves'; saves: readonly SavedHike[] };

/** What a change was, for the toast everyone sees. */
export type BoardNews =
  | { kind: 'level'; level: BoardLevel }
  | { kind: 'length'; length: HikeLength }
  | { kind: 'preset'; name: string | null }
  | { kind: 'box'; box: number; to: Box }
  /** A saved hike to go on with, or back to a new one. */
  | { kind: 'saved'; level: BoardLevel; day: number }
  | { kind: 'new' }
  /** Someone joined, and the picked hike is for fewer: it's a new hike again. */
  | { kind: 'tooMany'; name: string; places: number };

export const DEFAULT_SETUP: BoardSetup = {
  level: 'medium',
  length: 'normal',
  rules: customReset(),
  presets: [],
  slot: 0,
  black: false,
  saved: [],
  hostPass: '',
};

/** Who has which hiker to begin with, by how many play (section 1's table; alone: the host's two). */
export function usualSplit(players: number): Box[] {
  if (players < 2) return [0, 0, null, null];
  return [...BALANCE.online.spots[Math.min(BOXES, players) as 2 | 3 | 4]];
}

export const newSettings = ({ saved, ...setup }: BoardSetup, players = 1): RoomSettings => ({
  ...setup,
  presets: [...setup.presets],
  boxes: usualSplit(players),
  touched: false,
  preset: null,
  timer: 0,
  saves: saved.slice(0, MOST_SAVES).map((s) => ({ ...s, by: placesFor(s, [setup.hostPass]) })),
  resume: null,
});

/** The picked saved hike, with who plays its places. */
export function pickedSave(s: RoomSettings): (BoardSave & { by: Places }) | null {
  const save = s.saves.find((x) => x.slot === s.resume);
  return save?.by ? { ...save, by: save.by } : null;
}

/** The host: who's in the room changed (their passes, by seat), so who plays each save does too. */
export function seatSaves(
  s: RoomSettings,
  passes: readonly string[],
  saves: readonly SavedHike[] = s.saves,
): RoomSettings {
  const next = saves
    .slice(0, MOST_SAVES)
    .map((save): BoardSave => ({ ...save, by: placesFor(save, passes) }));
  const resume = next.find((x) => x.slot === s.resume)?.by ? s.resume : null;
  return { ...s, saves: next, resume };
}

/** Someone joined (the last of these passes): a picked hike with no place for them isn't any more. */
export function savesAfterJoin(
  s: RoomSettings,
  passes: readonly string[],
  name: string,
): { settings: RoomSettings; news: BoardNews | null } {
  const was = pickedSave(s);
  const settings = seatSaves(s, passes);
  const news =
    was && settings.resume === null
      ? ({ kind: 'tooMany', name, places: placesIn(was) } as const)
      : null;
  return { settings, news };
}

/** How many hikers a player has. */
export const boxesOf = (boxes: readonly Box[], seat: number): number =>
  boxes.filter((b) => b === seat).length;

/** The players with no hiker, by seat. */
export const withoutHiker = (boxes: readonly Box[], players: number): number[] =>
  Array.from({ length: players }, (_, i) => i).filter((i) => !boxesOf(boxes, i));

/** A click on a box: through the players in spot order, then empty, then the first again. */
export function cycleBox(boxes: readonly Box[], box: number, players: number): Box[] {
  const at = boxes[box] ?? null;
  const next = at === null ? 0 : at + 1 < players ? at + 1 : null;
  return boxes.map((b, i) => (i === box ? next : b));
}

/** A player joined, at the last seat (`players` counts them). */
export function boxesAfterJoin(s: RoomSettings, players: number): Box[] {
  if (!s.touched) return usualSplit(players);
  const seat = players - 1;
  if (boxesOf(s.boxes, seat)) return s.boxes;
  const empty = s.boxes.indexOf(null);
  if (empty >= 0) return s.boxes.map((b, i) => (i === empty ? seat : b));
  let most = 0;
  for (let i = 1; i < seat; i++) if (boxesOf(s.boxes, i) > boxesOf(s.boxes, most)) most = i;
  if (boxesOf(s.boxes, most) < 2) return s.boxes;
  const last = s.boxes.lastIndexOf(most);
  return s.boxes.map((b, i) => (i === last ? seat : b));
}

/** A player left their seat, and the ones after them moved up (`players` are left). */
export function boxesAfterLeave(s: RoomSettings, seat: number, players: number): Box[] {
  if (!s.touched) return usualSplit(players);
  return s.boxes.map((b) => (b === null || b === seat ? null : b > seat ? b - 1 : b));
}

/** The host's change, and what to tell everyone (null: nothing new). */
export function changeBoard(
  s: RoomSettings,
  c: BoardChange,
  passes: readonly string[],
): { settings: RoomSettings; news: BoardNews | null } {
  const same = { settings: s, news: null };
  switch (c.set) {
    case 'level':
      if (c.level === s.level || (c.level === 'blackDiamond' && !s.black)) return same;
      return {
        settings: { ...s, level: c.level },
        news: { kind: 'level', level: c.level },
      };
    case 'length':
      if (c.length === s.length) return same;
      return {
        settings: { ...s, length: c.length },
        news: { kind: 'length', length: c.length },
      };
    case 'preset': {
      const name = c.preset === null ? null : (s.presets[c.preset] ?? null);
      if (c.preset !== null && name === null) return same;
      const settings = { ...s, preset: c.preset, rules: c.rules };
      // LAST RULES edited and picked again is still LAST RULES: nothing to say.
      return { settings, news: c.preset === s.preset ? null : { kind: 'preset', name } };
    }
    case 'presets': {
      // The picked one keeps its name's place; gone, its rules stay as the last ones.
      const name = s.preset === null ? null : s.presets[s.preset];
      const at = name === null || name === undefined ? -1 : c.presets.indexOf(name);
      return {
        settings: { ...s, presets: [...c.presets], preset: at < 0 ? null : at },
        news: null,
      };
    }
    case 'timer':
      return { settings: { ...s, timer: c.timer }, news: null };
    case 'slot':
      return { settings: { ...s, slot: c.slot }, news: null };
    case 'box': {
      if (c.box < 0 || c.box >= BOXES) return same;
      const boxes = cycleBox(s.boxes, c.box, passes.length);
      const to = boxes[c.box] ?? null;
      if (to === s.boxes[c.box]) return same;
      return {
        settings: { ...s, boxes, touched: true },
        news: { kind: 'box', box: c.box, to },
      };
    }
    case 'resume': {
      if (c.slot === s.resume) return same;
      if (c.slot === null) return { settings: { ...s, resume: null }, news: { kind: 'new' } };
      const settings = { ...s, resume: c.slot };
      const save = pickedSave(settings);
      if (!save) return same;
      return { settings, news: { kind: 'saved', level: save.level, day: save.day } };
    }
    case 'saves':
      return { settings: seatSaves(s, passes, c.saves), news: null };
  }
}

// ---------------------------------------------------------------- off the wire

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isLength = (v: unknown): v is HikeLength => v === 'normal' || v === 'full';
const isBox = (v: unknown): v is Box => v === null || (isCount(v) && v < BOXES);

/** The host's settings as a joiner reads them, or null when they aren't. */
export function parseSettings(v: unknown): RoomSettings | null {
  if (!isObj(v) || !isLevel(v.level) || !isLength(v.length)) return null;
  if (!Array.isArray(v.boxes) || v.boxes.length !== BOXES || !v.boxes.every(isBox)) return null;
  const rules = readCustomRules(v.rules);
  if (!rules || !Array.isArray(v.presets)) return null;
  const presets = v.presets.filter((x): x is string => typeof x === 'string');
  const saves = (Array.isArray(v.saves) ? v.saves.slice(0, MOST_SAVES) : []).flatMap(
    (x) => parseSave(x) ?? [],
  );
  return {
    level: v.level,
    length: v.length,
    rules,
    presets,
    preset: isCount(v.preset) && v.preset < presets.length ? v.preset : null,
    slot: isCount(v.slot) ? v.slot : null,
    black: v.black === true,
    boxes: [...v.boxes],
    touched: v.touched === true,
    timer: isCount(v.timer) ? v.timer : 0,
    hostPass: typeof v.hostPass === 'string' ? v.hostPass : '',
    saves,
    resume: saves.find((x) => x.slot === v.resume)?.by ? (v.resume as number) : null,
  };
}

export function parseNews(v: unknown): BoardNews | null {
  if (!isObj(v)) return null;
  switch (v.kind) {
    case 'level':
      return isLevel(v.level) ? { kind: 'level', level: v.level } : null;
    case 'length':
      return isLength(v.length) ? { kind: 'length', length: v.length } : null;
    case 'preset':
      return v.name === null || typeof v.name === 'string'
        ? { kind: 'preset', name: v.name }
        : null;
    case 'box':
      return isCount(v.box) && v.box < BOXES && isBox(v.to)
        ? { kind: 'box', box: v.box, to: v.to }
        : null;
    case 'saved':
      return isLevel(v.level) && isCount(v.day)
        ? { kind: 'saved', level: v.level, day: v.day }
        : null;
    case 'new':
      return { kind: 'new' };
    case 'tooMany':
      return typeof v.name === 'string' && isCount(v.places)
        ? { kind: 'tooMany', name: v.name, places: v.places }
        : null;
    default:
      return null;
  }
}
