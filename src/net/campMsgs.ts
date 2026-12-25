/**
 * The camp's messages (87-online-co-op.md, section 2.3): what the Trailhead
 * sends many times a second or as things happen. They skip the session's
 * reducer and go to the camp (campRoom.ts). Pure.
 *
 * The host's `lob` carries everything it keeps for the room (the pinecone,
 * the goals, the best skip, the spots' finds and the arch's count), so a
 * device that joins late, or missed one, has it a moment later.
 */
import { ITEMS } from '../content/items';
import { SPOT_BY_ID, SPOTS, type SpotId } from '../content/trailheadMap';
import { RESOURCE_BY_ID } from '../content/resources';
import type { Quality } from '../engine/items/quality';
import type { ResourceId } from '../engine/types';

/** A hiker's place: which way they face, and what they're doing (`doingText`). */
export interface LobPlace {
  x: number;
  y: number;
  f: 1 | -1;
  d: string;
}

/** What the host keeps for the room. */
export interface CampNow {
  cone: { x: number; y: number; vx: number; vy: number };
  /** Goals at the left and the right. */
  score: [number, number];
  best: number;
  /** Finds left, in the spots' order. */
  left: number[];
  /** How long everyone has stood under the arch (s). */
  waited: number;
}

/** Something a player did, as everyone sees it. */
export type CampEvent =
  | { k: 'say'; i: number }
  | { k: 'roast'; i: number }
  | { k: 'skip'; n: number }
  | { k: 'find'; res: ResourceId; n: number }
  | { k: 'full'; res: ResourceId }
  | { k: 'none' | 'tooSoon' | 'gotAway' | 'eat' }
  | { k: 'made' | 'show'; id: string }
  | { k: 'give'; to: number; id: string }
  /** The host's: a goal at that end. */
  | { k: 'goal'; side: number };

export type CampMsg =
  /** A joiner's own place (one), or the host's: everyone's by seat, and the room's. */
  | { t: 'lob'; seq: number; at: (LobPlace | null)[]; camp?: CampNow }
  /** A joiner's hiker touched the pinecone. */
  | { t: 'kick'; vx: number; vy: number }
  /** A joiner takes a find, and the host's answer. */
  | { t: 'take'; spot: SpotId }
  | { t: 'took'; spot: SpotId; ok: boolean }
  /** What a player did; the host passes a joiner's on, with their seat. */
  | { t: 'lobEvent'; p: number; e: CampEvent }
  /** Something made, handed to a player, through the host. */
  | { t: 'give'; to: number; id: string; q: Quality };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isCount = (v: unknown): v is number => isNum(v) && Number.isInteger(v) && v >= 0;
const isSpot = (v: unknown): v is SpotId => isStr(v) && Object.hasOwn(SPOT_BY_ID, v);
const isRes = (v: unknown): v is ResourceId => isStr(v) && RESOURCE_BY_ID.has(v as ResourceId);
const isItem = (v: unknown): v is string => isStr(v) && Object.hasOwn(ITEMS, v);

function parsePlace(v: unknown): LobPlace | null {
  if (!isObj(v) || !isNum(v.x) || !isNum(v.y) || !isStr(v.d)) return null;
  return { x: v.x, y: v.y, f: v.f === -1 ? -1 : 1, d: v.d };
}

function parseNow(v: unknown): CampNow | null {
  if (!isObj(v) || !isObj(v.cone)) return null;
  const { x, y, vx, vy } = v.cone;
  if (!isNum(x) || !isNum(y) || !isNum(vx) || !isNum(vy)) return null;
  const { score, left, best, waited } = v;
  if (!Array.isArray(score) || score.length !== 2 || !score.every(isCount)) return null;
  if (!Array.isArray(left) || left.length !== SPOTS.length || !left.every(isCount)) return null;
  if (!isCount(best) || !isNum(waited)) return null;
  return {
    cone: { x, y, vx, vy },
    score: [score[0] as number, score[1] as number],
    best,
    left: [...(left as number[])],
    waited,
  };
}

function parseEvent(v: unknown): CampEvent | null {
  if (!isObj(v)) return null;
  const { k } = v;
  switch (k) {
    case 'say':
    case 'roast':
      return isCount(v.i) && v.i < 4 ? { k, i: v.i } : null;
    case 'skip':
      return isCount(v.n) ? { k, n: v.n } : null;
    case 'find':
      return isRes(v.res) && isCount(v.n) ? { k, res: v.res, n: v.n } : null;
    case 'full':
      return isRes(v.res) ? { k, res: v.res } : null;
    case 'none':
    case 'tooSoon':
    case 'gotAway':
    case 'eat':
      return { k };
    case 'made':
    case 'show':
      return isItem(v.id) ? { k, id: v.id } : null;
    case 'give':
      return isItem(v.id) && isCount(v.to) ? { k, to: v.to, id: v.id } : null;
    case 'goal':
      return v.side === 0 || v.side === 1 ? { k, side: v.side } : null;
    default:
      return null;
  }
}

/** A camp message as received; null when it isn't one (protocol.ts drops it). */
export function parseCampMsg(raw: Obj): CampMsg | null {
  switch (raw.t) {
    case 'lob': {
      if (!isCount(raw.seq) || !Array.isArray(raw.at)) return null;
      const at = raw.at.map((x) => (x === null ? null : parsePlace(x)));
      const camp = raw.camp === undefined ? null : parseNow(raw.camp);
      return { t: 'lob', seq: raw.seq, at, ...(camp ? { camp } : {}) };
    }
    case 'kick':
      return isNum(raw.vx) && isNum(raw.vy) ? { t: 'kick', vx: raw.vx, vy: raw.vy } : null;
    case 'take':
      return isSpot(raw.spot) ? { t: 'take', spot: raw.spot } : null;
    case 'took':
      return isSpot(raw.spot) ? { t: 'took', spot: raw.spot, ok: raw.ok === true } : null;
    case 'lobEvent': {
      const e = parseEvent(raw.e);
      return e && isCount(raw.p) ? { t: 'lobEvent', p: raw.p, e } : null;
    }
    case 'give': {
      const { to, id, q } = raw;
      if (!isCount(to) || !isItem(id) || !isCount(q) || q < 1 || q > 5) return null;
      return { t: 'give', to, id, q: q as Quality };
    }
    default:
      return null;
  }
}

const CAMP: ReadonlySet<string> = new Set<CampMsg['t']>([
  'lob',
  'kick',
  'take',
  'took',
  'lobEvent',
  'give',
]);
export const isCampMsg = (m: { t: string }): m is CampMsg => CAMP.has(m.t);
