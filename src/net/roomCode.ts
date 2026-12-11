/**
 * Room codes (61-play-together-test.md, section 3): a word from the list and
 * a number, shown `MAPLE 42`, easy to say across a room. Reading what
 * someone typed ignores case, spaces and dashes. The PeerJS id is
 * `hitwo-maple42`, and the window-to-window channel `hitwo-room-maple42`.
 * Pure: making a code takes its random source.
 */
import { BALANCE } from '../config/balance';

const C = BALANCE.together.code;

/** The words: all 3–6 letters, easy to say and spell. */
export const ROOM_WORDS = [
  'ACORN',
  'ASPEN',
  'BEAR',
  'BIRCH',
  'BISON',
  'BLAZE',
  'BROOK',
  'CABIN',
  'CAIRN',
  'CANOE',
  'CEDAR',
  'CLIFF',
  'CREEK',
  'DEER',
  'EAGLE',
  'ELK',
  'FERN',
  'FINCH',
  'FROG',
  'GROVE',
  'HAWK',
  'HERON',
  'HIKER',
  'LAKE',
  'LARCH',
  'LODGE',
  'LYNX',
  'MAPLE',
  'MARSH',
  'MOOSE',
  'MOSS',
  'OTTER',
  'OWL',
  'PEAK',
  'PINE',
  'QUAIL',
  'RAVEN',
  'RIDGE',
  'RIVER',
  'ROBIN',
  'SPRUCE',
  'STONE',
  'SUMMIT',
  'TRAIL',
  'WILLOW',
  'WREN',
  'BADGER',
  'MEADOW',
] as const;

export type RoomWord = (typeof ROOM_WORDS)[number];

/** A room's code: a word and a number. */
export interface RoomCode {
  word: RoomWord;
  n: number;
}

const isWord = (w: string): w is RoomWord => (ROOM_WORDS as readonly string[]).includes(w);

/** A new code, from a random source giving numbers in [0, 1). */
export function makeRoomCode(random: () => number): RoomCode {
  const pick = (count: number) => Math.min(count - 1, Math.floor(random() * count));
  return {
    word: ROOM_WORDS[pick(ROOM_WORDS.length)]!,
    n: C.min + pick(C.max - C.min + 1),
  };
}

/** How a code is shown: `MAPLE 42`. */
export const formatRoomCode = (c: RoomCode): string => `${c.word} ${c.n}`;

/**
 * What someone typed, as a code: case doesn't matter, and spaces and dashes
 * are ignored. A word not on the list, no number, or a number out of range
 * isn't a code (null).
 */
export function readRoomCode(typed: string): RoomCode | null {
  const squeezed = typed.toUpperCase().replace(/[\s-]+/g, '');
  const m = /^([A-Z]+)(\d+)$/.exec(squeezed);
  if (!m) return null;
  const word = m[1]!;
  const n = Number(m[2]);
  if (!isWord(word) || !Number.isInteger(n) || n < C.min || n > C.max) return null;
  return { word, n };
}

/** The same room? */
export const sameRoom = (a: RoomCode | null, b: RoomCode | null): boolean =>
  !!a && !!b && a.word === b.word && a.n === b.n;

const slug = (c: RoomCode) => `${c.word.toLowerCase()}${c.n}`;

/** The host's PeerJS id: `hitwo-maple42`. */
export const peerIdOf = (c: RoomCode): string => `hitwo-${slug(c)}`;

/** The window-to-window `BroadcastChannel`: `hitwo-room-maple42`. */
export const channelOf = (c: RoomCode): string => `hitwo-room-${slug(c)}`;
