/**
 * Packing online over the link (87-online-co-op.md, sections 3.2 and 5.1): a
 * player's press as a packing action to the host, the host's word on each in
 * order, and the whole packing for someone just in. Anything that isn't one
 * is dropped. Pure.
 */
import { FORCE_BUNDLES, FORCE_ITEMS, type ForceSpin, type PackingState } from '../packing/logic';
import type { PackAction } from '../packing/online';

/** The party's packing as it stands after action `n`. `id` tells one packing from the next. */
export interface PackRun {
  id: number;
  n: number;
  state: PackingState;
}

export type PackMsg =
  /** The host: packing is on, and how it stands. */
  | { t: 'packRun'; run: PackRun }
  /** A joiner's press, counting up… */
  | { t: 'pack'; run: number; id: number; a: PackAction }
  /** …the host's next action, for everyone in this order (`id`: whose press it was knows it by)… */
  | { t: 'packed'; run: number; n: number; a: PackAction; by: number; id?: number }
  /** …or it can't be done. */
  | { t: 'packNo'; run: number; id: number };

const TYPES: ReadonlySet<string> = new Set<PackMsg['t']>(['packRun', 'pack', 'packed', 'packNo']);
export const isPackMsg = (m: { t: string }): m is PackMsg => TYPES.has(m.t);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

const FORCES: readonly ForceSpin[] = [...FORCE_ITEMS, ...FORCE_BUNDLES].map((f) => f.id);

export function parsePackAction(v: unknown): PackAction | null {
  if (!isObj(v)) return null;
  switch (v.do) {
    case 'vote':
    case 'scan': {
      const force = FORCES.find((f) => f === v.force);
      return { do: v.do, ...(force ? { force } : {}) };
    }
    case 'take':
      return isCount(v.reel) && isCount(v.hiker)
        ? { do: 'take', reel: v.reel, hiker: v.hiker }
        : null;
    case 'hand':
      return isCount(v.player) ? { do: 'hand', player: v.player } : null;
    case 'unvote':
    case 'resources':
    case 'finish':
    case 'leave':
      return { do: v.do };
    default:
      return null;
  }
}

/** The host's packing, by its look: the lists the screen reads are lists, and as long as the party. */
function parseRun(v: unknown): PackRun | null {
  if (!isObj(v) || !isCount(v.id) || !isCount(v.n) || !isObj(v.state)) return null;
  const { state } = v;
  const { seats, packs, reels, online, step } = state;
  if (step !== 'items' && step !== 'resources' && step !== 'done') return null;
  if (!Array.isArray(seats) || !Array.isArray(packs) || !Array.isArray(reels)) return null;
  if (!seats.length || packs.length !== seats.length || !isObj(online)) return null;
  const { playerOf, share, votes, machines } = online;
  if (!Array.isArray(playerOf) || playerOf.length !== seats.length) return null;
  if (!Array.isArray(share) || !Array.isArray(votes) || !Array.isArray(machines)) return null;
  if (votes.length !== share.length || machines.length !== share.length) return null;
  return { id: v.id, n: v.n, state: state as unknown as PackingState };
}

export function parsePackMsg(raw: Obj): PackMsg | null {
  if (raw.t === 'packRun') {
    const run = parseRun(raw.run);
    return run && { t: 'packRun', run };
  }
  const { run, id, n, by } = raw;
  if (!isCount(run)) return null;
  switch (raw.t) {
    case 'pack': {
      const a = parsePackAction(raw.a);
      return a && isCount(id) ? { t: 'pack', run, id, a } : null;
    }
    case 'packed': {
      const a = parsePackAction(raw.a);
      if (!a || !isCount(n) || !isCount(by)) return null;
      return { t: 'packed', run, n, a, by, ...(isCount(id) ? { id } : {}) };
    }
    case 'packNo':
      return isCount(id) ? { t: 'packNo', run, id } : null;
    default:
      return null;
  }
}
