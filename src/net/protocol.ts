/**
 * The messages devices send each other (61-play-together-test.md, section 5;
 * 87-online-co-op.md, sections 2 and 5.1): every one an object with `t`.
 * Anything else (a bad shape, an unknown `t`) is dropped by `parseMsg`,
 * never thrown. Pure.
 *
 * A room is a star: joiners link only to the host, who passes on what each
 * needs. A player's **seat** is their place in the room, the host's 0.
 */
import { parseSelect, parseSelectOp, type SelectOp, type SelectShared } from './selectRules';
import type { LinkKind } from './transport';

/** Every device must run the same version; the host refuses another. */
export const PROTOCOL_VERSION = 2;

/** A player: their pass's name, its favorite hiker (a hiker id) and a player color id. */
export interface PlayerCard {
  name: string;
  portrait: string;
  colorId: string;
}

/** A player's spot in the lobby as the host sees it: their card, their link and its ping. */
export interface LobbySpot {
  card: PlayerCard;
  kind: LinkKind | null;
  ping: number | null;
}

export type Msg =
  /**
   * The joiner says hello: their version, their card, their spots' colors in
   * order, and the Locked hikers their pass has opened. A hello from another
   * version may carry no card the host can read.
   */
  | { t: 'hello'; v: number; card: PlayerCard | null; colors: string[]; unlocked: string[] }
  /** The host lets them in: their seat, and everyone's cards, as the host fixed them. */
  | { t: 'welcome'; you: number; cards: PlayerCard[] }
  /** The host: the spots as they stand (someone came or left, new pings), and the reader's seat. */
  | { t: 'lobby'; you: number; spots: LobbySpot[] }
  /** The room is full. */
  | { t: 'full' }
  /** The versions differ: the host's. */
  | { t: 'version'; v: number }
  /** The host opens the test, and ends it or Hiker Select (everyone back to the lobby). */
  | { t: 'start' }
  | { t: 'back' }
  /** Hiker Select online: a player's change, counting up… */
  | { t: 'select'; n: number; op: SelectOp }
  /** …and the host's word on how it stands. */
  | { t: 'selected'; state: SelectShared }
  /** Where a hiker is in the test (scene units), counting up; from the host, whose (their seat). */
  | { t: 'pos'; seq: number; x: number; y: number; moving: boolean; p?: number }
  | { t: 'ping'; id: number }
  | { t: 'pong'; id: number }
  /** Leaving. */
  | { t: 'bye' };

export type MsgType = Msg['t'];

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
/** A whole number from 0. */
const isCount = (v: unknown): v is number => isNum(v) && Number.isInteger(v) && v >= 0;

/** A player card, or null if it isn't one. */
export function parseCard(v: unknown): PlayerCard | null {
  if (!isObj(v)) return null;
  const { name, portrait, colorId } = v;
  if (!isStr(name) || !isStr(portrait) || !isStr(colorId)) return null;
  return { name, portrait, colorId };
}

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every(isStr) ? [...(v as string[])] : null;

/** Every item of a list read with `read`, or null if any can't be (or it isn't a list). */
function listOf<T>(v: unknown, read: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null;
  const out: T[] = [];
  for (const x of v) {
    const got = read(x);
    if (got === null) return null;
    out.push(got);
  }
  return out;
}

const KINDS: readonly LinkKind[] = ['local', 'lan', 'internet', 'relay'];

function parseSpot(v: unknown): LobbySpot | null {
  if (!isObj(v)) return null;
  const card = parseCard(v.card);
  if (!card) return null;
  const kind = KINDS.find((k) => k === v.kind) ?? null;
  return { card, kind, ping: isNum(v.ping) ? v.ping : null };
}

/** A message as received, or null when it isn't one we know (dropped, never thrown). */
export function parseMsg(raw: unknown): Msg | null {
  try {
    if (!isObj(raw) || !isStr(raw.t)) return null;
    switch (raw.t) {
      case 'hello': {
        if (!isNum(raw.v)) return null;
        const card = parseCard(raw.card);
        // This version's hello must be whole; another version's only needs its `v`.
        if (sameVersion(raw.v) && !card) return null;
        const colors = raw.colors === undefined ? [] : strings(raw.colors);
        const unlocked = raw.unlocked === undefined ? [] : strings(raw.unlocked);
        if (!colors || !unlocked) return null;
        return { t: 'hello', v: raw.v, card, colors, unlocked };
      }
      case 'welcome': {
        const cards = listOf(raw.cards, parseCard);
        return cards && isCount(raw.you) && raw.you < cards.length
          ? { t: 'welcome', you: raw.you, cards }
          : null;
      }
      case 'lobby': {
        const spots = listOf(raw.spots, parseSpot);
        return spots && isCount(raw.you) && raw.you < spots.length
          ? { t: 'lobby', you: raw.you, spots }
          : null;
      }
      case 'select': {
        const op = parseSelectOp(raw.op);
        return op && isCount(raw.n) ? { t: 'select', n: raw.n, op } : null;
      }
      case 'selected': {
        const state = parseSelect(raw.state);
        return state ? { t: 'selected', state } : null;
      }
      case 'version':
        return isNum(raw.v) ? { t: 'version', v: raw.v } : null;
      case 'pos': {
        const { seq, x, y, moving, p } = raw;
        if (!isCount(seq) || !isNum(x) || !isNum(y) || typeof moving !== 'boolean') return null;
        return { t: 'pos', seq, x, y, moving, ...(isCount(p) ? { p } : {}) };
      }
      case 'ping':
      case 'pong':
        return isNum(raw.id) ? { t: raw.t, id: raw.id } : null;
      case 'full':
      case 'start':
      case 'back':
      case 'bye':
        return { t: raw.t };
      default:
        return null;
    }
  } catch {
    // A getter that throws, or anything stranger: not a message.
    return null;
  }
}

/** Does a joiner's version match this device's? */
export const sameVersion = (v: number): boolean => v === PROTOCOL_VERSION;

/** This device's hello. */
export const helloOf = (
  card: PlayerCard,
  colors: readonly string[],
  unlocked: readonly string[] = [],
): Msg => ({
  t: 'hello',
  v: PROTOCOL_VERSION,
  card,
  colors: [...colors],
  unlocked: [...unlocked],
});

/** The colors everyone has: orange, blue, yellow, purple. */
const DEFAULTS = ['orange', 'blue', 'yellow', 'purple'] as const;

/**
 * The joiner's card as the host fixes it (87, section 2): a color someone in
 * the room already wears becomes the first default that's free.
 */
export function fixJoinerColor(joiner: PlayerCard, taken: readonly string[]): PlayerCard {
  if (!taken.includes(joiner.colorId)) return joiner;
  const free = DEFAULTS.find((c) => !taken.includes(c));
  return free ? { ...joiner, colorId: free } : joiner;
}
