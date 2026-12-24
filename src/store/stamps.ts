/**
 * Stamps on a trail pass (74-stamps-daily-and-pass-and-play.md, section 3):
 * what a finished hike adds, the tiers that earns (in order, section 3.2),
 * the caps waiting to be collected, the stamps shown on the pass, and the
 * backfill from what a pass kept before stamps (section 3.6). All pure.
 */
import { BALANCE } from '../config/balance';
import type { DifficultyId } from '../config/difficulty';
import { AREAS } from '../content/areas';
import { BIOME_IDS } from '../content/biomes';
import { STAMPS, STAMP_IDS, isStampId, type StampId, type StampTier } from '../content/stamps';
import { DESIGNED_HIKERS, TREES_BY_HIKER } from '../content/trails/trees';
import { summitReached, type GameState, type StampShare } from '../engine';
import type { PlayerIndex } from '../engine/coop';
import { runBiomes } from '../engine/run';
import { blackDiamondScore, trailLength } from '../engine/score';
import type { Family } from '../engine/types';
import { MINIGAMES } from '../minigames/catalog';
import type { PastHike } from './pastHikes';

const S = BALANCE.stamps;

/** Five numbers, I..V. */
type Five = [number, number, number, number, number];
const five = (): Five => [0, 0, 0, 0, 0];

/** A pass's stamps (section 3.5). */
export interface StampState {
  /** Running totals (Challenger, Crafter…) and bests in one hike (Party Animal, No End in Sight). */
  counts: Partial<Record<StampId, number>>;
  /** Overcome: challenges beaten at each tier, I..V. */
  byTier: Five;
  /** Master Crafter: items crafted at each item tier, I..V. */
  craftedByTier: Five;
  /** The "different" stamps: minigames beaten, items crafted, hikers who reached a summit. */
  seen: { games: string[]; items: string[]; hikers: string[] };
  /** Summits by hiker (Old Favorite). */
  summitsBy: Record<string, number>;
  /** Not a Scratch: summits with no injuries, on any level, Medium or harder, and Hard or harder. */
  ladder: { any: number; medium: number; hard: number };
  /** Feat stamps: each tier's need, met once and kept. */
  met: Partial<Record<StampId, boolean[]>>;
  /** The tier each stamp is at (missing: 0). */
  tier: Partial<Record<StampId, number>>;
  /** Tiers earned whose caps wait in the Gallery: "stampId:tier". */
  uncollected: string[];
  /** The stamps on the pass, in order, once picked (missing: its highest 6). */
  shown?: StampId[];
  /** Tiers the last hikes earned that the end-of-hike window hasn't shown yet. */
  fresh?: { id: StampId; tier: number }[];
  /** Progress the last hike made toward a next tier ("Also got closer"). */
  closer?: { id: StampId; from: number; to: number }[];
}

/** What one finished hike adds to a pass (section 3.3), also kept on its Past Hike. */
export interface StampAdds {
  /** Added to the running totals. */
  counts: Partial<Record<StampId, number>>;
  /** Bests in one hike. */
  bests: Partial<Record<StampId, number>>;
  byTier: Five;
  craftedByTier: Five;
  games: string[];
  items: string[];
  /** Hikers who reached the summit (this pass's own, in pass and play). */
  summitHikers: string[];
  ladder: { any: number; medium: number; hard: number };
  /** Feat tiers met on this hike. */
  feats: Partial<Record<StampId, boolean[]>>;
}

/** What a stamp's progress reads from the pass besides its stamps. */
export interface StampPass {
  stamps: StampState;
  capsEarned: { gold: number; prism: number };
  record: { biomes: readonly string[]; bestTier: Readonly<Record<string, number>> };
}

/** A tier's progress: have, of. */
export interface TierProgress {
  have: number;
  of: number;
}

export const freshStamps = (): StampState => ({
  counts: {},
  byTier: five(),
  craftedByTier: five(),
  seen: { games: [], items: [], hikers: [] },
  summitsBy: {},
  ladder: { any: 0, medium: 0, hard: 0 },
  met: {},
  tier: {},
  uncollected: [],
});

export const noAdds = (): StampAdds => ({
  counts: {},
  bests: {},
  byTier: five(),
  craftedByTier: five(),
  games: [],
  items: [],
  summitHikers: [],
  ladder: { any: 0, medium: 0, hard: 0 },
  feats: {},
});

// ------------------------------------------------------------- levels

const RANK: Readonly<Record<DifficultyId, number>> = {
  easy: 0,
  medium: 1,
  hard: 2,
  blackDiamond: 3,
};
/** Is this level that one or harder ("Medium or harder"; Black Diamond is harder than Hard)? */
export const atLeast = (level: DifficultyId, need: DifficultyId): boolean =>
  RANK[level] >= RANK[need];

// ------------------------------------------------------------- the "all" needs

const CATALOG: ReadonlySet<string> = new Set(MINIGAMES.map((m) => m.id));
const BIOMES: ReadonlySet<string> = new Set(BIOME_IDS);
const DESIGNED: ReadonlySet<string> = new Set(DESIGNED_HIKERS);

/** A hiker's own top Skill Trail tier (3 or 4): the highest tier any of their steps has. */
function topTierOf(hikerId: string): number {
  const trees = TREES_BY_HIKER.get(hikerId);
  let top = 0;
  for (const t of trees?.trees ?? []) for (const s of t.steps) top = Math.max(top, s.tier);
  return top;
}
const TOP_TIERS: ReadonlyMap<string, number> = new Map(
  DESIGNED_HIKERS.map((id) => [id, topTierOf(id)]),
);

/** "Every minigame / biome / hiker", read from the content. */
export const STAMP_ALL = {
  minigames: CATALOG.size,
  biomes: BIOMES.size,
  hikers: DESIGNED.size,
} as const;

// ------------------------------------------------------------- progress

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
/** At this tier or higher (Overcome and Master Crafter). */
const atOrAbove = (byTier: readonly number[], tier: number): number => sum(byTier.slice(tier - 1));
const counted = (have: number, needs: readonly number[]): TierProgress[] =>
  needs.map((of) => ({ have, of }));
const feat = (met: readonly boolean[] | undefined): TierProgress[] =>
  [0, 1, 2, 3, 4].map((i) => ({ have: met?.[i] ? 1 : 0, of: 1 }));

/** Each tier's progress, I..V, from the pass (section 3.1). */
export function progressOf(id: StampId, pass: StampPass): TierProgress[] {
  const st = pass.stamps;
  const n = (k: StampId) => st.counts[k] ?? 0;
  switch (id) {
    case 'challenger':
    case 'opportunist':
    case 'untouchable':
    case 'crafter':
    case 'recipeBook':
    case 'capCollector':
    case 'partyAnimal':
    case 'noEndInSight':
      return counted(id === 'recipeBook' ? st.seen.items.length : n(id), S[id]);
    case 'campCook':
    case 'toolmaker':
    case 'tailor':
    case 'builder':
      return counted(n(id), S.byType);
    case 'overcome':
      return S.overcome.map(({ count, tier }) => ({ have: atOrAbove(st.byTier, tier), of: count }));
    case 'masterCrafter':
      return S.masterCrafter.map(({ count, tier }) => ({
        have: atOrAbove(st.craftedByTier, tier),
        of: count,
      }));
    case 'minigameMaster':
      return counted(st.seen.games.filter((g) => CATALOG.has(g)).length, [
        ...S.minigameMaster,
        STAMP_ALL.minigames,
      ]);
    case 'goldenTouch':
      return counted(pass.capsEarned.gold, S.goldenTouch);
    case 'biomePassport':
      return counted(pass.record.biomes.filter((b) => BIOMES.has(b)).length, [
        ...S.biomePassport,
        STAMP_ALL.biomes,
      ]);
    case 'manyFriends':
      return counted(st.seen.hikers.filter((h) => DESIGNED.has(h)).length, [
        ...S.manyFriends,
        STAMP_ALL.hikers,
      ]);
    case 'trailMaster': {
      const topped = DESIGNED_HIKERS.filter(
        (h) => (pass.record.bestTier[h] ?? 1) >= (TOP_TIERS.get(h) ?? Infinity),
      ).length;
      return counted(topped, [...S.trailMaster, STAMP_ALL.hikers]);
    }
    case 'oldFavorite':
      return counted(Math.max(0, ...Object.values(st.summitsBy)), S.oldFavorite);
    case 'notAScratch':
      return S.ladder.map((need) => ({
        have:
          Math.min(st.ladder.any, need.any) +
          Math.min(st.ladder.medium, need.medium) +
          Math.min(st.ladder.hard, need.hard),
        of: need.any + need.medium + need.hard,
      }));
    case 'quickFeet':
    case 'happyCampers':
    case 'dogPack':
    case 'mixedBag':
    case 'intoTheFire':
      return feat(st.met[id]);
  }
}

const isMet = (p: TierProgress | undefined): boolean => !!p && p.have >= p.of;

/** The tier a stamp's progress reaches in order (section 3.2), never below what it had. */
export function tierFrom(progress: readonly TierProgress[], had = 0): StampTier {
  let t = 0;
  while (t < 5 && isMet(progress[t])) t++;
  return Math.max(had, t) as StampTier;
}

/** A met tier waiting on an unmet one below it (DONE · EARN III FIRST). */
export const waits = (progress: readonly TierProgress[], tier: number, index: number): boolean =>
  index > tier && isMet(progress[index]);

export const tierOf = (pass: StampPass, id: StampId): StampTier =>
  Math.max(0, Math.min(5, pass.stamps.tier[id] ?? 0)) as StampTier;

/** The next tier's progress (or the top one's, at V). */
export function nextOf(pass: StampPass, id: StampId): { tier: number; progress: TierProgress } {
  const p = progressOf(id, pass);
  const t = tierOf(pass, id);
  const i = Math.min(4, t);
  return { tier: i + 1, progress: p[i]! };
}

// ------------------------------------------------------------- rewards

export const rewardOf = (tier: number): { gold: number; prism: number } =>
  S.rewards[Math.max(0, Math.min(4, tier - 1))]!;

export const stampKey = (id: StampId, tier: number): string => `${id}:${tier}`;
export function readKey(key: string): { id: StampId; tier: number } | null {
  const [id, t] = key.split(':');
  const tier = Number(t);
  return isStampId(id) && Number.isInteger(tier) && tier >= 1 && tier <= 5 ? { id, tier } : null;
}

/** The caps waiting in the Gallery, in all or for one stamp. */
export function waiting(pass: StampPass, id?: StampId): { gold: number; prism: number } {
  let gold = 0;
  let prism = 0;
  for (const key of pass.stamps.uncollected) {
    const k = readKey(key);
    if (!k || (id && k.id !== id)) continue;
    const r = rewardOf(k.tier);
    gold += r.gold;
    prism += r.prism;
  }
  return { gold, prism };
}

// ------------------------------------------------------------- earning

/**
 * Earns every tier the pass now meets, in order (section 3.2): new tiers go
 * in `uncollected`, and with `fresh` in the end-of-hike window's list too.
 * `before` (the pass before a hike) gives "Also got closer". The same pass
 * when nothing changed.
 */
function settle<P extends StampPass>(
  pass: P,
  { fresh, before }: { fresh: boolean; before?: StampPass },
): P {
  const st = pass.stamps;
  const tier = { ...st.tier };
  const uncollected = [...st.uncollected];
  const earned: { id: StampId; tier: number }[] = [];
  const closer: { id: StampId; from: number; to: number; step: number }[] = [];
  for (const id of STAMP_IDS) {
    const progress = progressOf(id, pass);
    const had = tierOf(pass, id);
    const now = tierFrom(progress, had);
    for (let t = had + 1; t <= now; t++) {
      const key = stampKey(id, t);
      if (!uncollected.includes(key)) uncollected.push(key);
      earned.push({ id, tier: t });
    }
    if (now > had) tier[id] = now;
    if (before && now === had && now < 5) {
      const from = progressOf(id, before)[now]?.have ?? 0;
      const to = progress[now]!;
      if (to.have > from) closer.push({ id, from, to: to.have, step: (to.have - from) / to.of });
    }
  }
  if (!earned.length && !before) return pass;
  const next: StampState = { ...st, tier, uncollected };
  if (fresh && earned.length) next.fresh = [...(st.fresh ?? []), ...earned];
  if (before) {
    const kept = closer.sort((a, b) => b.step - a.step).slice(0, S.window.closer);
    if (kept.length) next.closer = kept.map(({ id, from, to }) => ({ id, from, to }));
    else delete next.closer;
  }
  return { ...pass, stamps: next };
}

/** The tiers the pass meets now (load, a reward collected, caps earned elsewhere): no window. */
export const settleStamps = <P extends StampPass>(pass: P): P => settle(pass, { fresh: false });

const union = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])];
const addFive = (a: readonly number[], b: readonly number[]): Five =>
  [0, 1, 2, 3, 4].map((i) => (a[i] ?? 0) + (b[i] ?? 0)) as Five;

/** Adds a hike's counts to a pass's stamps (no tiers yet). */
export function addHike(st: StampState, adds: StampAdds): StampState {
  const counts = { ...st.counts };
  for (const [k, v] of Object.entries(adds.counts) as [StampId, number][]) {
    counts[k] = (counts[k] ?? 0) + v;
  }
  for (const [k, v] of Object.entries(adds.bests) as [StampId, number][]) {
    counts[k] = Math.max(counts[k] ?? 0, v);
  }
  const summitsBy = { ...st.summitsBy };
  for (const h of new Set(adds.summitHikers)) summitsBy[h] = (summitsBy[h] ?? 0) + 1;
  const met = { ...st.met };
  for (const [k, v] of Object.entries(adds.feats) as [StampId, boolean[]][]) {
    met[k] = [0, 1, 2, 3, 4].map((i) => !!met[k]?.[i] || !!v[i]);
  }
  return {
    ...st,
    counts,
    byTier: addFive(st.byTier, adds.byTier),
    craftedByTier: addFive(st.craftedByTier, adds.craftedByTier),
    seen: {
      games: union(st.seen.games, adds.games),
      items: union(st.seen.items, adds.items),
      hikers: union(st.seen.hikers, adds.summitHikers),
    },
    summitsBy,
    ladder: {
      any: st.ladder.any + adds.ladder.any,
      medium: st.ladder.medium + adds.ladder.medium,
      hard: st.ladder.hard + adds.ladder.hard,
    },
    met,
  };
}

/**
 * A finished hike's stamps (section 3.5): its counts go in, then every tier
 * it now meets is earned, in order, for the end-of-hike window. `before` is
 * the pass before the hike's record (its caps and biomes), for "Also got
 * closer"; it defaults to this pass.
 */
export function earnStamps<P extends StampPass>(
  pass: P,
  adds: StampAdds | null,
  before: StampPass = pass,
): P {
  if (!adds) return settleStamps(pass);
  const added = { ...pass, stamps: addHike(pass.stamps, adds) };
  return settle(added, { fresh: true, before });
}

/** The end-of-hike window has shown the new stamps. */
export function seenFresh<P extends StampPass>(pass: P): P {
  if (!pass.stamps.fresh && !pass.stamps.closer) return pass;
  const stamps = { ...pass.stamps };
  delete stamps.fresh;
  delete stamps.closer;
  return { ...pass, stamps };
}

// ------------------------------------------------------------- collecting

type Purse = { caps: { gold: number; prism: number }; capsEarned: { gold: number; prism: number } };

/**
 * Collects one tier's caps (section 3.7): they go in the wallet and count as
 * earned (Golden Touch), once. Golden Touch may then earn a tier itself.
 */
export function collectStamp<P extends StampPass & Purse>(pass: P, key: string): P {
  if (!pass.stamps.uncollected.includes(key)) return pass;
  const k = readKey(key);
  const r = k ? rewardOf(k.tier) : { gold: 0, prism: 0 };
  const paid: P = {
    ...pass,
    caps: { gold: pass.caps.gold + r.gold, prism: pass.caps.prism + r.prism },
    capsEarned: {
      gold: pass.capsEarned.gold + r.gold,
      prism: pass.capsEarned.prism + r.prism,
    },
    stamps: { ...pass.stamps, uncollected: pass.stamps.uncollected.filter((u) => u !== key) },
  };
  return settleStamps(paid);
}

/** COLLECT ALL: every tier waiting, including any Golden Touch earns on the way. */
export function collectAll<P extends StampPass & Purse>(pass: P): P {
  let p = pass;
  for (let guard = 0; guard < 200 && p.stamps.uncollected.length; guard++) {
    p = collectStamp(p, p.stamps.uncollected[0]!);
  }
  return p;
}

// ------------------------------------------------------------- the pass's row

/** The stamps a pass shows (section 3.9): its picks, or its highest 6 (ties by the list). */
export function shownStamps(pass: StampPass): StampId[] {
  const earned = (id: StampId) => tierOf(pass, id) > 0;
  if (pass.stamps.shown) return pass.stamps.shown.filter(earned).slice(0, S.onPass);
  return STAMP_IDS.filter(earned)
    .map((id, i) => ({ id, i, t: tierOf(pass, id) }))
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .slice(0, S.onPass)
    .map((s) => s.id);
}

/** Puts a stamp on the pass; with 6 there, `replacing` comes off for it. */
export function putOnPass<P extends StampPass>(pass: P, id: StampId, replacing?: StampId): P {
  if (tierOf(pass, id) === 0) return pass;
  const now = shownStamps(pass);
  if (now.includes(id)) return pass;
  let shown: StampId[];
  if (now.length < S.onPass) shown = [...now, id];
  else if (replacing && now.includes(replacing)) shown = now.map((s) => (s === replacing ? id : s));
  else return pass;
  return { ...pass, stamps: { ...pass.stamps, shown } };
}

/** Takes a stamp off the pass. */
export function takeOffPass<P extends StampPass>(pass: P, id: StampId): P {
  const now = shownStamps(pass);
  if (!now.includes(id)) return pass;
  return { ...pass, stamps: { ...pass.stamps, shown: now.filter((s) => s !== id) } };
}

// ------------------------------------------------------------- a hike's adds

/** A hike's feats, from the facts any hike keeps (live, or a Past Hike). */
interface HikeFacts {
  level: DifficultyId;
  summit: boolean;
  /** Full length (3 biomes; Black Diamond counts). */
  full: boolean;
  daysPerBiome: number;
  injuries: number;
  abandoned: number;
  /** The lowest Morale reached, if known. */
  lowMorale?: number;
  families: readonly Family[];
  partyLevel: number;
  /** Black Diamond: the area reached (0–2), and rows past the summit. */
  area?: number;
  rowsPast?: number;
}

function featsOf(f: HikeFacts): Pick<StampAdds, 'feats' | 'ladder' | 'bests'> {
  const feats: StampAdds['feats'] = {};
  const bests: StampAdds['bests'] = { partyAnimal: f.partyLevel };
  if (f.rowsPast) bests.noEndInSight = f.rowsPast;
  const ladder = { any: 0, medium: 0, hard: 0 };
  if (f.summit) {
    feats.quickFeet = S.quickFeet.map((n) => f.daysPerBiome <= n.days && atLeast(f.level, n.level));
    if (f.lowMorale !== undefined) {
      const low = f.lowMorale;
      feats.happyCampers = S.happyCampers.map((n) => low > n.never && atLeast(f.level, n.level));
    }
    const tierOk = S.party.map((n) => atLeast(f.level, n.level) && (!n.full || f.full));
    if (f.families.length && f.families.every((x) => x === 'dog')) feats.dogPack = tierOk;
    const all: Family[] = ['human', 'dog', 'cat', 'plush'];
    if (all.every((x) => f.families.includes(x))) feats.mixedBag = tierOk;
    if (f.injuries === 0) {
      ladder.any = 1;
      if (atLeast(f.level, 'medium')) ladder.medium = 1;
      if (atLeast(f.level, 'hard')) ladder.hard = 1;
    }
  }
  if (f.level === 'blackDiamond' && f.area !== undefined) {
    feats.intoTheFire = [
      f.area >= 1 || f.summit,
      f.area >= 2 || f.summit,
      f.summit,
      f.summit && f.abandoned === 0,
      f.summit && f.injuries === 0,
    ];
  }
  return { feats, ladder, bests };
}

const byType = (share: StampShare, type: string) => share.craftedByType[type] ?? 0;

/** A Black Diamond hike's highest area (0–2): a summit reached them all. */
const areaOf = (state: GameState): number =>
  summitReached(state)
    ? AREAS.length - 1
    : Math.max(0, Math.min(AREAS.length - 1, Math.round(state.stage ?? 0)));

/**
 * What a finished hike adds to a pass (section 3.3). Nothing for a Custom
 * hike or Minigame testing. In co-op, `player` (their place) gets the
 * counts that belong to their own hikers; the hike's feats go to everyone.
 * `asMedium` reads the hike as Medium (the Daily Challenge, section 4.9).
 */
export function stampsFor(
  state: GameState,
  { player, asMedium: medium = false }: { player?: PlayerIndex; asMedium?: boolean } = {},
): StampAdds | null {
  // A daily is a Custom hike underneath, and counts as Medium (section 4.9).
  if ((state.custom && !state.daily) || state.testing?.minigamesOnly) return null;
  const asMedium = medium || !!state.daily;
  const c = state.counters.stamps;
  const coop = state.coop && player !== undefined ? player : undefined;
  const share: StampShare = (coop !== undefined ? c?.byPlayer?.[coop] : c) ?? {
    beatenByTier: five(),
    gamesBeaten: [],
    opportunities: 0,
    dodgeClean: 0,
    craftedByType: {},
    craftedByTier: five(),
    craftedIds: [],
  };
  const mine = (id: string) => coop === undefined || (state.coop?.owner[id] ?? 0) === coop;
  const score = state.score;
  const caps =
    coop === undefined
      ? (score?.capsGained ?? 0)
      : state.hikers
          .filter((h) => mine(h.id))
          .reduce((n, h) => n + (score?.byHiker?.[h.id]?.capsGained ?? 0), score?.sharedCaps ?? 0);
  const level: DifficultyId = asMedium ? 'medium' : (state.difficulty ?? 'medium');
  const summit = summitReached(state);
  const bd = level === 'blackDiamond';
  const facts: HikeFacts = {
    level,
    summit,
    full: bd || state.length === 'full',
    daysPerBiome: state.day / Math.max(1, runBiomes(state).length),
    injuries: score?.injuries ?? 0,
    abandoned: state.hikers.filter((h) => h.status === 'abandoned').length,
    ...(c ? { lowMorale: c.lowMorale } : {}),
    families: state.hikers.map((h) => h.family),
    partyLevel: state.party?.level ?? 1,
    ...(bd ? { area: areaOf(state) } : {}),
    ...(bd && state.endless
      ? { rowsPast: Math.max(0, blackDiamondScore(state).climbed - trailLength(state)) }
      : {}),
  };
  const crafted = sum(Object.values(share.craftedByType).map((n) => n ?? 0));
  return {
    ...noAdds(),
    counts: {
      challenger: sum(share.beatenByTier),
      opportunist: share.opportunities,
      untouchable: share.dodgeClean,
      crafter: crafted,
      campCook: byType(share, 'food'),
      toolmaker: byType(share, 'tool'),
      tailor: byType(share, 'clothes'),
      builder: byType(share, 'shelter'),
      capCollector: caps,
    },
    byTier: [...share.beatenByTier] as Five,
    craftedByTier: [...share.craftedByTier] as Five,
    games: [...share.gamesBeaten],
    items: [...share.craftedIds],
    summitHikers: summit
      ? state.hikers
          .filter((h) => h.status !== 'abandoned' && mine(h.id))
          .map((h) => h.characterId ?? h.id)
      : [],
    ...featsOf(facts),
  };
}

// ------------------------------------------------------------- backfill

/** A score row's leading number ("12 / 20", "−2"); 0 when it doesn't read. */
export function rowNumber(hike: PastHike, row: string): number {
  const shown = hike.card.rows.find((r) => r.id === row)?.shown ?? '';
  const n = parseInt(shown.replace(/^[^\d]*/, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

/** The lowest Morale in a Past Hike's phase snapshots (phase ends only), if it kept them. */
function lowestMorale(hike: PastHike): number | undefined {
  let low: number | undefined;
  for (const snap of hike.history ?? []) {
    for (const h of Object.values(snap.hikers)) {
      if (h.status === 'abandoned') continue;
      low = low === undefined ? h.morale : Math.min(low, h.morale);
    }
  }
  return low;
}

/** What a Past Hike from before stamps adds (section 3.6): its own counts if it kept them. */
export function stampsOfPastHike(hike: PastHike): StampAdds | null {
  // A daily is a Custom hike underneath but counts as Medium (74, section 4.9).
  if (hike.custom && !hike.daily) return null;
  if (hike.stamps) return hike.stamps;
  const bd = hike.level === 'blackDiamond';
  const low = lowestMorale(hike);
  const facts: HikeFacts = {
    level: hike.level,
    summit: hike.summit,
    full: bd || hike.length === 'full',
    daysPerBiome: hike.day / Math.max(1, hike.biomes.length),
    // Black Diamond keeps no rows: it can't show it had none.
    injuries: bd ? Infinity : rowNumber(hike, 'injuries'),
    abandoned: bd ? hike.party.filter((h) => h.left).length : rowNumber(hike, 'abandoned'),
    ...(low !== undefined ? { lowMorale: low } : {}),
    families: hike.party.map((h) => h.family),
    partyLevel: Math.max(1, rowNumber(hike, 'level')),
    ...(bd ? { area: hike.summit ? 2 : (hike.area ?? 0) } : {}),
    ...(bd && hike.blackDiamond?.loop !== undefined
      ? { rowsPast: Math.max(0, hike.blackDiamond.climbed - hike.blackDiamond.of) }
      : {}),
  };
  return {
    ...noAdds(),
    counts: { crafter: rowNumber(hike, 'crafted'), capCollector: rowNumber(hike, 'caps') },
    summitHikers: hike.summit
      ? hike.party.filter((h) => !h.left).map((h) => h.characterId ?? h.id)
      : [],
    ...featsOf(facts),
  };
}

/**
 * A pass from before stamps (section 3.6), once: its Past Hikes' counts,
 * and its own biomes, golden caps, best tiers and Tier V wins. The tiers it
 * meets wait in the Gallery, with no window.
 */
export function backfillStamps<P extends Omit<StampPass, 'stamps'>>(
  pass: P,
  hikes: readonly PastHike[],
  tierVWins: number,
): P & { stamps: StampState } {
  let st = freshStamps();
  for (const h of hikes) {
    const adds = stampsOfPastHike(h);
    if (adds) st = addHike(st, adds);
  }
  st = { ...st, byTier: addFive(st.byTier, [0, 0, 0, 0, tierVWins]) };
  return settleStamps({ ...pass, stamps: st });
}

// ------------------------------------------------------------- reading

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const readFive = (v: unknown): Five =>
  [0, 1, 2, 3, 4].map((i) => Math.max(0, num(Array.isArray(v) ? v[i] : 0))) as Five;
const readCounts = (v: unknown): Partial<Record<StampId, number>> =>
  isRecord(v)
    ? Object.fromEntries(
        Object.entries(v)
          .filter(([k]) => isStampId(k))
          .map(([k, n]) => [k, Math.max(0, num(n))]),
      )
    : {};
const readMet = (v: unknown): Partial<Record<StampId, boolean[]>> =>
  isRecord(v)
    ? Object.fromEntries(
        Object.entries(v)
          .filter(([k, m]) => isStampId(k) && Array.isArray(m))
          .map(([k, m]) => [k, [0, 1, 2, 3, 4].map((i) => (m as unknown[])[i] === true)]),
      )
    : {};
const readLadder = (v: unknown) => {
  const r = isRecord(v) ? v : {};
  return { any: num(r.any), medium: num(r.medium), hard: num(r.hard) };
};

/** A pass's stamps, read leniently; null when it has none (a pass from before them). */
export function readStamps(v: unknown): StampState | null {
  if (!isRecord(v)) return null;
  const seen = isRecord(v.seen) ? v.seen : {};
  const summitsBy = isRecord(v.summitsBy)
    ? Object.fromEntries(Object.entries(v.summitsBy).map(([k, n]) => [k, Math.max(0, num(n))]))
    : {};
  const tier = Object.fromEntries(
    Object.entries(readCounts(v.tier)).map(([k, n]) => [k, Math.min(5, Math.round(n))]),
  );
  const listed = (x: unknown) =>
    Array.isArray(x)
      ? x
          .filter(isRecord)
          .filter((f) => isStampId(f.id))
          .map((f) => ({ id: f.id as StampId, n: f }))
      : [];
  const fresh = listed(v.fresh).map(({ id, n }) => ({
    id,
    tier: Math.min(5, Math.max(1, num(n.tier))),
  }));
  const closer = listed(v.closer).map(({ id, n }) => ({ id, from: num(n.from), to: num(n.to) }));
  return {
    counts: readCounts(v.counts),
    byTier: readFive(v.byTier),
    craftedByTier: readFive(v.craftedByTier),
    seen: { games: strings(seen.games), items: strings(seen.items), hikers: strings(seen.hikers) },
    summitsBy,
    ladder: readLadder(v.ladder),
    met: readMet(v.met),
    tier,
    uncollected: strings(v.uncollected).filter((k) => readKey(k) !== null),
    ...(Array.isArray(v.shown) ? { shown: strings(v.shown).filter(isStampId) } : {}),
    ...(fresh.length ? { fresh } : {}),
    ...(closer.length ? { closer } : {}),
  };
}

/** A Past Hike's own stamp counts, read leniently. */
export function readStampAdds(v: unknown): StampAdds | undefined {
  if (!isRecord(v)) return undefined;
  return {
    counts: readCounts(v.counts),
    bests: readCounts(v.bests),
    byTier: readFive(v.byTier),
    craftedByTier: readFive(v.craftedByTier),
    games: strings(v.games),
    items: strings(v.items),
    summitHikers: strings(v.summitHikers),
    ladder: readLadder(v.ladder),
    feats: readMet(v.feats),
  };
}

/** The list order, for the Gallery. */
export const STAMP_LIST = STAMPS;
