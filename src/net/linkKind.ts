/**
 * Which way a link goes (61-play-together-test.md, section 4), for the chip:
 * the window-to-window channel is `local`; a PeerJS link is read from its
 * connection's stats (`getStats()`), through the candidate pair in use.
 *
 * | the pair in use | kind |
 * | --- | --- |
 * | either side `relay` | `relay` (THROUGH A RELAY) |
 * | this side `host` | `lan` (DIRECT ON YOUR WI-FI) |
 * | this side `srflx` or `prflx` | `internet` (DIRECT OVER THE INTERNET) |
 *
 * Pure: it's given a stats-like object (a `Map` in tests).
 */
import type { LinkKind, Ways } from './transport';

/** What `RTCStatsReport` offers that this reads. */
export interface StatsLike {
  get(id: string): unknown;
  values(): Iterable<unknown>;
}

type Stat = Record<string, unknown>;
const asStat = (v: unknown): Stat | null =>
  typeof v === 'object' && v !== null ? (v as Stat) : null;

/**
 * The candidate pair in use: the transport's selected pair, or else a
 * nominated pair that `succeeded` (or one marked `selected`, as Firefox does).
 */
function pairInUse(stats: StatsLike): Stat | null {
  const all = [...stats.values()].map(asStat).filter((s): s is Stat => !!s);
  for (const s of all) {
    if (s.type !== 'transport' || typeof s.selectedCandidatePairId !== 'string') continue;
    const pair = asStat(stats.get(s.selectedCandidatePairId));
    if (pair) return pair;
  }
  return (
    all.find(
      (s) =>
        s.type === 'candidate-pair' &&
        ((s.nominated === true && s.state === 'succeeded') || s.selected === true),
    ) ?? null
  );
}

const typeOf = (stats: StatsLike, id: unknown): string | null => {
  if (typeof id !== 'string') return null;
  const c = asStat(stats.get(id));
  return c && typeof c.candidateType === 'string' ? c.candidateType : null;
};

/**
 * The link's kind: `'channel'` (the `BroadcastChannel`) is `local`; stats
 * give `relay`, `lan` or `internet`, or null when no pair is in use yet.
 */
export function linkKind(via: 'channel' | StatsLike): LinkKind | null {
  if (via === 'channel') return 'local';
  const pair = pairInUse(via);
  if (!pair) return null;
  const here = typeOf(via, pair.localCandidateId);
  const there = typeOf(via, pair.remoteCandidateId);
  if (here === 'relay' || there === 'relay') return 'relay';
  if (here === 'host') return 'lan';
  if (here === 'srflx' || here === 'prflx') return 'internet';
  return null;
}

/**
 * This device's ways to the other one (65-play-together-fix.md, section 5):
 * its ICE candidates by kind, `host` on the Wi-Fi, `srflx` and `prflx` over
 * the internet, and `relay`.
 */
export function countWays(stats: StatsLike): Ways {
  const ways: Ways = { wifi: 0, internet: 0, relay: 0 };
  for (const v of stats.values()) {
    const s = asStat(v);
    if (s?.type !== 'local-candidate') continue;
    if (s.candidateType === 'host') ways.wifi += 1;
    else if (s.candidateType === 'srflx' || s.candidateType === 'prflx') ways.internet += 1;
    else if (s.candidateType === 'relay') ways.relay += 1;
  }
  return ways;
}
