/**
 * The Stamps page's and window's words (74-game-text.md, "Gallery" and "The
 * hike's end"), worked out from a pass: pure, for the tests.
 */
import { BALANCE } from '../../config/balance';
import {
  STAMPS,
  STAMP_BY_ID,
  STAMP_TIERS,
  TIER_NUMERALS,
  type StampDef,
  type StampId,
} from '../../content/stamps';
import {
  nextOf,
  progressOf,
  readKey,
  rewardOf,
  stampKey,
  tierOf,
  waiting,
  waits,
  type StampPass,
} from '../../store/stamps';

export type StampFilter = 'all' | 'earned' | 'progress' | 'rewards';
export const STAMP_FILTERS: readonly { id: StampFilter; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'earned', label: 'EARNED' },
  { id: 'progress', label: 'IN PROGRESS' },
  { id: 'rewards', label: 'REWARDS' },
];

/** Tiers waiting to be collected for a stamp. */
export const uncollectedOf = (pass: StampPass, id: StampId): number[] =>
  pass.stamps.uncollected
    .map(readKey)
    .filter((k): k is NonNullable<typeof k> => !!k && k.id === id)
    .map((k) => k.tier);

/** The stamps a filter shows, in the list order. */
export function filtered(pass: StampPass, filter: StampFilter): StampDef[] {
  return STAMPS.filter((s) => {
    const t = tierOf(pass, s.id);
    if (filter === 'earned') return t > 0;
    if (filter === 'rewards') return uncollectedOf(pass, s.id).length > 0;
    if (filter === 'progress') return t < 5 && nextOf(pass, s.id).progress.have > 0;
    return true;
  });
}

/** `{n} OF 26 EARNED`: a stamp at tier I or more. */
export const earnedCount = (pass: StampPass): number =>
  STAMPS.filter((s) => tierOf(pass, s.id) > 0).length;

/** A tile's bar: TO III · 7 / 10, or ALL TIERS at V. */
/** A tier's count: `7 / 10`, or a one-time feat's `0 / 1` / `DONE` (the Dec 20 mock page). */
export const countWords = (have: number, of: number): string =>
  of > 1 ? `${Math.min(have, of)} / ${of}` : have >= of ? 'DONE' : `0 / ${of}`;

export function tileBar(
  pass: StampPass,
  id: StampId,
): { label: string; count: string; frac: number; top: boolean } {
  const t = tierOf(pass, id);
  if (t >= 5) return { label: 'ALL TIERS', count: '', frac: 1, top: true };
  const { tier, progress } = nextOf(pass, id);
  return {
    label: `TO ${TIER_NUMERALS[tier]}`,
    count: countWords(progress.have, progress.of),
    frac: progress.of ? Math.min(1, progress.have / progress.of) : 0,
    top: false,
  };
}

/** The detail's kicker: BRONZE · TIER II, or NOT EARNED YET. */
export const tierKicker = (tier: number): string =>
  tier > 0 ? `${STAMP_TIERS[tier]!.name} · TIER ${TIER_NUMERALS[tier]}` : STAMP_TIERS[0]!.name;

/** What a tier row shows at its right (section 3.8). */
export type RowEnd =
  | { kind: 'earned' }
  | { kind: 'collect'; key: string; gold: number; prism: number }
  | { kind: 'waits'; first: string }
  | { kind: 'reward'; gold: number; prism: number };

export interface TierRow {
  tier: number;
  need: string;
  have: number;
  of: number;
  met: boolean;
  /** The stamp's current goal (the next tier): ink border and the light paper. */
  current: boolean;
  end: RowEnd;
}

/** The detail's five tier rows. */
export function tierRows(pass: StampPass, id: StampId): TierRow[] {
  const def = STAMP_BY_ID.get(id)!;
  const progress = progressOf(id, pass);
  const t = tierOf(pass, id);
  const open = uncollectedOf(pass, id);
  return progress.map((p, i) => {
    const tier = i + 1;
    const met = p.have >= p.of;
    const r = rewardOf(tier);
    const end: RowEnd =
      tier <= t
        ? open.includes(tier)
          ? { kind: 'collect', key: stampKey(id, tier), gold: r.gold, prism: r.prism }
          : { kind: 'earned' }
        : waits(progress, t, i)
          ? { kind: 'waits', first: TIER_NUMERALS[t + 1]! }
          : { kind: 'reward', gold: r.gold, prism: r.prism };
    return {
      tier,
      need: def.needs[i]!,
      have: Math.min(p.have, p.of),
      of: p.of,
      met,
      current: tier === t + 1,
      end,
    };
  });
}

/** `COLLECT ALL · {n}`: the tiers waiting. */
export const collectCount = (pass: StampPass): number => pass.stamps.uncollected.length;

/** A stamp's `+{n}` badge: its golden caps waiting. */
export const badgeOf = (pass: StampPass, id: StampId): number => waiting(pass, id).gold;

// ------------------------------------------------------------- the end-of-hike window

export interface FreshCard {
  id: StampId;
  tier: number;
  /** Golden caps waiting for this stamp. */
  gold: number;
}

/**
 * The window's new stamps (section 3.10): each stamp once, at its highest
 * new tier, the 3 highest first; the rest are `more`.
 */
export function freshCards(
  pass: StampPass,
  n: number = BALANCE.stamps.window.shown,
): { shown: FreshCard[]; more: number } {
  const best = new Map<StampId, number>();
  for (const f of pass.stamps.fresh ?? []) best.set(f.id, Math.max(best.get(f.id) ?? 0, f.tier));
  const order = (id: StampId) => STAMPS.findIndex((s) => s.id === id);
  const all = [...best.entries()]
    .map(([id, tier]) => ({ id, tier, gold: badgeOf(pass, id) }))
    .sort((a, b) => b.tier - a.tier || order(a.id) - order(b.id));
  return { shown: all.slice(0, n), more: Math.max(0, all.length - n) };
}

/** The window's "Also got closer" rows: TO IV · 68 / 75. */
export function closerRows(
  pass: StampPass,
): { id: StampId; name: string; label: string; frac: number }[] {
  return (pass.stamps.closer ?? []).flatMap((c) => {
    const def = STAMP_BY_ID.get(c.id);
    if (!def || tierOf(pass, c.id) >= 5) return [];
    const { tier, progress } = nextOf(pass, c.id);
    const have = Math.min(progress.have, progress.of);
    return [
      {
        id: c.id,
        name: def.name,
        label: `TO ${TIER_NUMERALS[tier]} · ${have} / ${progress.of}`,
        frac: progress.of ? have / progress.of : 0,
      },
    ];
  });
}

/** The window's title: New stamp! for one. */
export const freshTitle = (pass: StampPass): string =>
  new Set((pass.stamps.fresh ?? []).map((f) => f.id)).size === 1 ? 'New stamp!' : 'New stamps!';
