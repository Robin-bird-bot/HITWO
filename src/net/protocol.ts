/**
 * The messages two computers send each other (61-play-together-test.md,
 * section 5): every one an object with `t`. Anything else (a bad shape, an
 * unknown `t`) is dropped by `parseMsg`, never thrown. Pure.
 */

/** Both computers must run the same version; the host refuses another. */
export const PROTOCOL_VERSION = 1;

/** A player: their pass's name, its favorite hiker (a hiker id) and a player color id. */
export interface PlayerCard {
  name: string;
  portrait: string;
  colorId: string;
}

export type Msg =
  /**
   * The joiner says hello: their version, their card, and their spots'
   * colors in order (so the host can move them off a clash, §6.5). A hello
   * from another version may carry no card the host can read.
   */
  | { t: 'hello'; v: number; card: PlayerCard | null; colors: string[] }
  /** The host lets them in: both cards, as the host fixed them. */
  | { t: 'welcome'; host: PlayerCard; joiner: PlayerCard }
  /** The room already has two players. */
  | { t: 'full' }
  /** The versions differ: the host's. */
  | { t: 'version'; v: number }
  /** The host opens the test, and ends it (both back to the lobby). */
  | { t: 'start' }
  | { t: 'back' }
  /** Where this computer's hiker is (scene units), counting up. */
  | { t: 'pos'; seq: number; x: number; y: number; moving: boolean }
  | { t: 'ping'; id: number }
  | { t: 'pong'; id: number }
  /** Leaving. */
  | { t: 'bye' };

export type MsgType = Msg['t'];

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/** A player card, or null if it isn't one. */
export function parseCard(v: unknown): PlayerCard | null {
  if (!isObj(v)) return null;
  const { name, portrait, colorId } = v;
  if (!isStr(name) || !isStr(portrait) || !isStr(colorId)) return null;
  return { name, portrait, colorId };
}

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every(isStr) ? [...(v as string[])] : null;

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
        if (!colors) return null;
        return { t: 'hello', v: raw.v, card, colors };
      }
      case 'welcome': {
        const host = parseCard(raw.host);
        const joiner = parseCard(raw.joiner);
        return host && joiner ? { t: 'welcome', host, joiner } : null;
      }
      case 'version':
        return isNum(raw.v) ? { t: 'version', v: raw.v } : null;
      case 'pos': {
        const { seq, x, y, moving } = raw;
        if (!isNum(seq) || !Number.isInteger(seq) || seq < 0) return null;
        if (!isNum(x) || !isNum(y) || typeof moving !== 'boolean') return null;
        return { t: 'pos', seq, x, y, moving };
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

/** Does a joiner's version match this computer's? */
export const sameVersion = (v: number): boolean => v === PROTOCOL_VERSION;

/** This computer's hello. */
export const helloOf = (card: PlayerCard, colors: readonly string[]): Msg => ({
  t: 'hello',
  v: PROTOCOL_VERSION,
  card,
  colors: [...colors],
});

/**
 * The joiner's card as the host fixes it (§6.5): if their color is the
 * host's, they take their second spot's color; if that's missing or the
 * host's too, the first other color in their list that's free (Claude's
 * call). With none free it stays as it is.
 */
export function fixJoinerColor(
  joiner: PlayerCard,
  colors: readonly string[],
  hostColor: string,
): PlayerCard {
  if (joiner.colorId !== hostColor) return joiner;
  const second = colors[1];
  const free =
    second !== undefined && second !== hostColor
      ? second
      : colors.find((c) => c !== hostColor && c !== joiner.colorId);
  return free ? { ...joiner, colorId: free } : joiner;
}
