/**
 * The messages devices send each other (61-play-together-test.md, section 5;
 * 87-online-co-op.md, sections 2 and 5.1): every one an object with `t`.
 * Anything else (a bad shape, an unknown `t`) is dropped by `parseMsg`,
 * never thrown. Pure.
 *
 * A room is a star: joiners link only to the host, who passes on what each
 * needs. A player's **seat** is their place in the room, the host's 0.
 */
import type { Action } from '../engine';
import { parseGalGame, parseGalPick, parsePicks, type GalGame, type GalPick } from './gallery';
import { isCampMsg, parseCampMsg, type CampMsg } from './campMsgs';
import { isPackMsg, parsePackMsg, type PackMsg } from './packMsgs';
import { parseNews, parseSettings, type BoardNews, type RoomSettings } from './roomSettings';
import { parseSelect, parseSelectOp, type SelectOp, type SelectShared } from './selectRules';
import type { LinkKind } from './transport';
import { isTradeMsg, parseTradeMsg, type TradeMsg } from './trades';
import { LIVE_KINDS, parseMgFrame, parseMgOp, type LiveKind, type MgFrame, type MgOp } from './mg';

/** Every device must run the same version; the host refuses another. */
export const PROTOCOL_VERSION = 26;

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
  /** In a hike: they've lost the connection, and their spot waits for them. */
  away?: true;
}

export type Msg =
  /**
   * The joiner says hello: their version, their card, their spots' colors in
   * order, the Locked hikers their pass has opened, and the pass's id, which
   * gives them their own spot back in a hike. A hello from another version may
   * carry no card the host can read.
   */
  | {
      t: 'hello';
      v: number;
      card: PlayerCard | null;
      colors: string[];
      unlocked: string[];
      pass: string;
    }
  /**
   * The host lets them in: their seat, and everyone's cards, as the host fixed
   * them. `hike`: into one that's on, which comes next (`state`).
   */
  | { t: 'welcome'; you: number; cards: PlayerCard[]; hike?: true }
  /** The host: the spots as they stand (someone came or left, new pings), and the reader's seat. */
  | { t: 'lobby'; you: number; spots: LobbySpot[] }
  /** The room is full. */
  | { t: 'full' }
  /** The hike is on its way, and this pass isn't one of its players'. */
  | { t: 'started' }
  /** The versions differ: the host's. */
  | { t: 'version'; v: number }
  /** The host opens the test, and ends it or Hiker Select (everyone back to the lobby). */
  | { t: 'start' }
  | { t: 'back' }
  // The Trailhead (87, section 2.3).
  /** The host: the settings board, and what it just changed there. */
  | { t: 'settings'; settings: RoomSettings; news?: BoardNews }
  /**
   * The host goes on with a saved hike (93, section 2.4): the reader's place
   * in it, their seat from now on, and everyone's cards. The hike comes next.
   */
  | { t: 'resumed'; you: number; cards: PlayerCard[] }
  /** A joiner's color from their tent… */
  | { t: 'color'; colorId: string }
  /** …and the host's no: this seat has it. */
  | { t: 'colorNo'; seat: number }
  /** A joiner back from the Trading Post: what their pass has now. */
  | { t: 'pass'; unlocked: string[]; colors: string[] }
  /** The camp's own, many times a second. */
  | CampMsg
  /** Hiker Select online: a player's change, counting up… */
  | { t: 'select'; n: number; op: SelectOp }
  /** …and the host's word on how it stands. */
  | { t: 'selected'; state: SelectShared }
  /** Where a hiker is in the test (scene units), counting up; from the host, whose (their seat). */
  | { t: 'pos'; seq: number; x: number; y: number; moving: boolean; p?: number }
  /** Packing, everyone at once (87, section 3.2). */
  | PackMsg
  // The hike (87, section 5).
  /** A joiner's tap, as an engine action, counting up… */
  | { t: 'act'; id: number; a: Action }
  /** …the host's next action, for everyone in this order (`id`: whose tap it was knows it by)… */
  | { t: 'applied'; n: number; a: Action; by: number; id?: number }
  /** …or why that tap can't be done. */
  | { t: 'refused'; id: number; why: string }
  /** The fingerprint of a device's hike after action `n`. An empty one asks for the hike. */
  | { t: 'fp'; n: number; h: string }
  /** The host: the whole hike after action `n`, one part of it. */
  | { t: 'state'; n: number; i: number; of: number; part: string }
  /** A minigame (88, section 1): what a player did in the one with this id… */
  | { t: 'mg'; id: string; op: MgOp }
  /** …and the host's word on how it stands. `goIn`: it starts this many ms from now (or did, ago)… */
  | { t: 'mgIs'; frame: MgFrame; goIn?: number }
  /**
   * …and what goes many times a second in it: a hiker's place, a watched game
   * (88, sections 2 to 5). The host passes a joiner's on, with their seat.
   */
  | { t: 'mgLive'; id: string; k: LiveKind; d: unknown; p?: number }
  // The Gallery with friends (88, section 8).
  /** A joiner's hikers from Who's Playing?, for when a game starts… */
  | { t: 'galHikers'; ids: string[] }
  /** …a game they start for everyone, or stop… */
  | { t: 'galPlay'; pick: GalPick }
  | { t: 'galStop' }
  /** …and the host's word: the game that's on, or none. */
  | { t: 'gal'; game: GalGame | null }
  /** Trades between players (97, section 5): an offer, and how it closed. */
  | TradeMsg
  /** The host: someone is waiting for you. */
  | { t: 'nudge' }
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
  return {
    card,
    kind,
    ping: isNum(v.ping) ? v.ping : null,
    ...(v.away === true ? { away: true as const } : {}),
  };
}

/** An engine action by its look only: whether it can be done is the engine's to say. */
const parseAction = (v: unknown): Action | null =>
  isObj(v) && isStr(v.type) ? (v as unknown as Action) : null;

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
        const pass = isStr(raw.pass) ? raw.pass : '';
        return { t: 'hello', v: raw.v, card, colors, unlocked, pass };
      }
      case 'welcome': {
        const cards = listOf(raw.cards, parseCard);
        return cards && isCount(raw.you) && raw.you < cards.length
          ? { t: 'welcome', you: raw.you, cards, ...(raw.hike === true ? { hike: true } : {}) }
          : null;
      }
      case 'resumed': {
        const cards = listOf(raw.cards, parseCard);
        return cards && isCount(raw.you) && raw.you < cards.length
          ? { t: 'resumed', you: raw.you, cards }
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
      case 'settings': {
        const settings = parseSettings(raw.settings);
        const news = raw.news === undefined ? null : parseNews(raw.news);
        return settings && { t: 'settings', settings, ...(news ? { news } : {}) };
      }
      case 'color':
        return isStr(raw.colorId) ? { t: 'color', colorId: raw.colorId } : null;
      case 'colorNo':
        return isCount(raw.seat) ? { t: 'colorNo', seat: raw.seat } : null;
      case 'pass': {
        const unlocked = strings(raw.unlocked);
        const colors = strings(raw.colors);
        return unlocked && colors && { t: 'pass', unlocked, colors };
      }
      case 'version':
        return isNum(raw.v) ? { t: 'version', v: raw.v } : null;
      case 'pos': {
        const { seq, x, y, moving, p } = raw;
        if (!isCount(seq) || !isNum(x) || !isNum(y) || typeof moving !== 'boolean') return null;
        return { t: 'pos', seq, x, y, moving, ...(isCount(p) ? { p } : {}) };
      }
      case 'act': {
        const a = parseAction(raw.a);
        return a && isCount(raw.id) ? { t: 'act', id: raw.id, a } : null;
      }
      case 'applied': {
        const a = parseAction(raw.a);
        const { n, by, id } = raw;
        if (!a || !isCount(n) || !isCount(by)) return null;
        return { t: 'applied', n, a, by, ...(isCount(id) ? { id } : {}) };
      }
      case 'refused':
        return isCount(raw.id) && isStr(raw.why)
          ? { t: 'refused', id: raw.id, why: raw.why }
          : null;
      case 'fp':
        return isCount(raw.n) && isStr(raw.h) ? { t: 'fp', n: raw.n, h: raw.h } : null;
      case 'state': {
        const { n, i, of, part } = raw;
        if (!isCount(n) || !isCount(i) || !isCount(of) || i >= of || !isStr(part)) return null;
        return { t: 'state', n, i, of, part };
      }
      case 'mg': {
        const op = parseMgOp(raw.op);
        return op && isStr(raw.id) ? { t: 'mg', id: raw.id, op } : null;
      }
      case 'mgIs': {
        const frame = parseMgFrame(raw.frame);
        if (!frame) return null;
        return { t: 'mgIs', frame, ...(isNum(raw.goIn) ? { goIn: raw.goIn } : {}) };
      }
      case 'mgLive': {
        const k = LIVE_KINDS.find((x) => x === raw.k);
        if (!k || !isStr(raw.id) || raw.d === undefined) return null;
        return {
          t: 'mgLive',
          id: raw.id,
          k,
          d: raw.d,
          ...(isCount(raw.p) ? { p: raw.p } : {}),
        };
      }
      case 'galHikers': {
        const ids = parsePicks(raw.ids);
        return ids && { t: 'galHikers', ids };
      }
      case 'galPlay': {
        const pick = parseGalPick(raw.pick);
        return pick && { t: 'galPlay', pick };
      }
      case 'gal': {
        if (raw.game === null) return { t: 'gal', game: null };
        const game = parseGalGame(raw.game);
        return game && { t: 'gal', game };
      }
      case 'ping':
      case 'pong':
        return isNum(raw.id) ? { t: raw.t, id: raw.id } : null;
      case 'full':
      case 'started':
      case 'start':
      case 'back':
      case 'nudge':
      case 'galStop':
      case 'bye':
        return { t: raw.t };
      default:
        if (isPackMsg(raw as { t: string })) return parsePackMsg(raw);
        if (isTradeMsg(raw as { t: string })) return parseTradeMsg(raw);
        return isCampMsg(raw as { t: string }) ? parseCampMsg(raw) : null;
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
  pass = '',
): Msg => ({
  t: 'hello',
  v: PROTOCOL_VERSION,
  card,
  colors: [...colors],
  unlocked: [...unlocked],
  pass,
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
