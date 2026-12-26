/**
 * The level-up reel's words, colors and sounds (44-phase-12g.md, section
 * 14.3), kept apart from the component so they can be tested.
 */
import { BALANCE } from '../../config/balance';
import {
  bonusXpFor,
  leastLifts,
  leastPoints,
  nextRoller,
  peekLevelRoll,
  pointsOf,
  rollersFor,
  rollOutcomes,
  rollReason,
  rollsOf,
  shareOf,
  trinketOf,
  WHOLE,
  type GameState,
  type ItemId,
  type LevelRollEvent,
  type RollOutcome,
  type Share,
} from '../../engine';
import { isOnline, playerAt, viewerOf, type PlayerIndex } from '../../engine/coop';
import { pointsWords } from '../trails/partyProgress';

const RC = BALANCE.ui.overhaul.camp.reel;

/** The game's rarity colors (CLAUDE.md), Common to Mythic. */
export const RARITY = {
  common: '#C9C2B2',
  uncommon: '#7FC29B',
  rare: '#E9B44C',
  epic: '#CDA6EE',
  legendary: '#F0875A',
  mythic: '#7FD3E6',
} as const;

/**
 * An outcome's color, by its chance: 30% or more Common, 15% Uncommon, 6%
 * Rare, 3% Epic, under 3% Legendary. Bonus XP is Epic; the trinket Mythic.
 */
export function outcomeColor(o: Pick<RollOutcome, 'kind' | 'chance'>): string {
  if (o.kind === 'trinket') return RARITY.mythic;
  if (o.kind === 'xp') return RARITY.epic;
  if (o.chance >= 0.3) return RARITY.common;
  if (o.chance >= 0.15) return RARITY.uncommon;
  if (o.chance >= 0.06) return RARITY.rare;
  if (o.chance >= 0.03) return RARITY.epic;
  return RARITY.legendary;
}

const pointWord = (n: number) => (n === 1 ? 'POINT' : 'POINTS');

/**
 * The heading's right side: what the level's points roll gives, "LEVEL 3 · 3 TO 4
 * POINTS", or "LEVEL 8 · 5 POINTS" when every roll gives the same. The outcomes
 * already give at least the level's least (73, section 3).
 */
export function bandWords(level: number, share: Share = WHOLE): string {
  const points = rollOutcomes(level, share).flatMap((o) =>
    o.kind === 'points' ? [o.points ?? 0] : [],
  );
  const low = Math.min(...points);
  const high = Math.max(...points);
  return low === high
    ? `LEVEL ${level} · ${low} ${pointWord(low)}`
    : `LEVEL ${level} · ${low} TO ${high} POINTS`;
}

/** A chance as the chips show it: whole percents, one decimal under 10%. */
export const chanceWords = (chance: number): string =>
  `${(chance * 100).toFixed(chance < 0.1 ? 1 : 0).replace(/\.0$/, '')}%`;

/** The chips under the reel: each outcome with its color and chance ("+3 POINTS 16%"). */
export function oddsChips(
  level: number,
  share: Share = WHOLE,
): { key: string; label: string; chance: string; color: string }[] {
  return rollOutcomes(level, share).map((o) => ({
    key: o.kind === 'points' ? `p${o.points}` : o.kind,
    label:
      o.kind === 'points'
        ? `+${o.points} ${pointWord(o.points ?? 0)}`
        : o.kind === 'xp'
          ? 'BONUS XP + ROLL AGAIN'
          : 'FREE TRINKET + ROLL AGAIN',
    chance: chanceWords(o.chance),
    color: outcomeColor(o),
  }));
}

/** A tile on the strip. */
export interface ReelTile {
  kind: RollOutcome['kind'];
  points?: number;
  /** Bonus XP's amount. */
  xp?: number;
  /** A trinket tile's item. */
  itemId?: string;
  color: string;
}

/** A tile for an outcome at this level (a trinket shows `itemId`'s picture). */
export function tileFor(
  o: RollOutcome,
  level: number,
  itemId?: string,
  share: Share = WHOLE,
): ReelTile {
  return {
    kind: o.kind,
    color: outcomeColor(o),
    ...(o.kind === 'points' ? { points: o.points ?? 1 } : {}),
    ...(o.kind === 'xp' ? { xp: bonusXpFor(level, share) } : {}),
    ...(o.kind === 'trinket' && itemId ? { itemId } : {}),
  };
}

/**
 * The strip: `n` tiles drawn from the roll's own odds, so rare tiles go by
 * rarely. `random` is 0–1 (the UI's own; the roll itself is the engine's).
 */
export function reelStrip(
  level: number,
  n: number,
  random: () => number,
  trinkets: readonly string[],
  share: Share = WHOLE,
): ReelTile[] {
  const list = rollOutcomes(level, share);
  const total = list.reduce((a, o) => a + o.chance, 0);
  return Array.from({ length: n }, () => {
    let r = random() * total;
    const o = list.find((x) => (r -= x.chance) < 0) ?? list[0]!;
    const art = trinkets.length ? trinkets[Math.floor(random() * trinkets.length)] : undefined;
    return tileFor(o, level, art, share);
  });
}

/** The outcome a roll landed on, in the list's terms: the tile that gives its points. */
export function landedOutcome(e: LevelRollEvent, share: Share = WHOLE): RollOutcome {
  const list = rollOutcomes(e.level, share);
  const shown = e.points;
  return (
    list.find((o) =>
      e.outcome === 'points' ? o.kind === 'points' && o.points === shown : o.kind === e.outcome,
    ) ?? { kind: e.outcome, chance: 0, ...(shown ? { points: shown } : {}) }
  );
}

/** What plays as it lands: `card.rare`, or the reveals for rarer points, Bonus XP and the trinket. */
export function landingSound(e: LevelRollEvent, share: Share = WHOLE): string {
  if (e.outcome === 'trinket') return 'card.reveal.veryRare';
  if (e.outcome === 'xp') return 'card.reveal.rare';
  const chance = landedOutcome(e, share).chance;
  if (chance < RC.veryRare) return 'card.reveal.veryRare';
  if (chance < RC.rare) return 'card.reveal.rare';
  return 'card.rare';
}

/** The stamp under the reel, and the line under it. */
export function resultWords(
  e: LevelRollEvent,
  names: { item?: string } = {},
): {
  stamp: string;
  line: string;
  tone: 'points' | 'xp' | 'trinket';
  wise?: string;
} {
  if (e.outcome === 'points') {
    const n = (e.points ?? 0) + (e.wise ?? 0);
    return {
      stamp: `+${e.points} SKILL ${pointWord(e.points ?? 0)}!`,
      line: `${n} ${n === 1 ? 'point' : 'points'} to spend in the Skill Trails`,
      tone: 'points',
      ...(e.wise ? { wise: `+${e.wise} WISE` } : {}),
    };
  }
  if (e.outcome === 'xp') {
    return {
      stamp: `BONUS XP +${e.xp}! ROLL AGAIN`,
      line: `The bar starts a little further into Level ${e.level + 1}`,
      tone: 'xp',
    };
  }
  if (e.caps) {
    return {
      stamp: `FREE TRINKET! ROLL AGAIN`,
      line: `Every bag is full: +${e.caps} caps instead`,
      tone: 'trinket',
    };
  }
  return {
    stamp: 'FREE TRINKET! ROLL AGAIN',
    line: names.item ? `${names.item}: pick who carries it` : 'Pick who carries it',
    tone: 'trinket',
  };
}

/** Where the strip sits (px, ≤ 0) so a spot `off` px from tile `k`'s middle is under the marker. */
export function stripAt(k: number, off = 0): number {
  const step = RC.tileW + RC.gap;
  return -(k * step + RC.tileW / 2 - RC.width / 2 + off);
}

/** The tile under the marker with the strip at `x`. */
export function tileAt(x: number): number {
  const step = RC.tileW + RC.gap;
  return Math.floor((-x + RC.width / 2) / step);
}

/** The ease as it slows: fast, then a long glide (ease-out, quartic). */
export const easeOut = (t: number): number => 1 - Math.pow(1 - t, 4);

/**
 * What STOP does (53-dec-7, section 1.5): it never does nothing. With a roll
 * waiting it rolls; with the free trinket's carrier still to pick (a reload,
 * or the recap opening again before anyone was picked) it asks WHO CARRIES
 * IT?; with no level waiting it lands on nothing, and CONTINUE goes on.
 */
export type StopOutcome =
  | { kind: 'roll'; e: LevelRollEvent }
  | { kind: 'carrier'; itemId: ItemId }
  | { kind: 'none'; reason: string };

export function stopOutcome(state: Readonly<GameState>, p: PlayerIndex = 0): StopOutcome {
  const e = peekLevelRoll(state, p);
  if (e) return { kind: 'roll', e };
  const trinket = trinketOf(state, p);
  if (trinket) return { kind: 'carrier', itemId: trinket.itemId };
  return { kind: 'none', reason: rollReason(state, p) ?? 'The roll gave nothing.' };
}

// --- Co-op: a reel for each player (97-co-op-changes.md, section 7).

/** A reel to show: whose, and the level it's for. */
export interface NextReel {
  level: number;
  player: PlayerIndex;
}

/**
 * The next reel on this screen, among these players: online, first a roll
 * that's in and this device hasn't shown (`seen`: the last it has).
 */
export function nextReel(
  state: Readonly<GameState>,
  rollers: readonly PlayerIndex[],
  seen: number,
): NextReel | undefined {
  const e = isOnline(state) ? rollAfter(state, rollers, seen) : null;
  if (e) return { level: e.level, player: e.player ?? 0 };
  const player = nextRoller(state, rollers);
  const level = player === undefined ? undefined : rollsOf(state, player)[0];
  return player === undefined || level === undefined ? undefined : { level, player };
}

/** The first roll of theirs after this one. */
export function rollAfter(
  state: Readonly<GameState>,
  rollers: readonly PlayerIndex[],
  id: number,
): LevelRollEvent | null {
  const e = state.log.find(
    (x) => x.id > id && x.kind === 'levelRoll' && rollers.includes(x.player ?? 0),
  );
  return e?.kind === 'levelRoll' ? e : null;
}

/** The points there are to spend: `3 points to spend`, or in pass and play `Wyatt: 3 points. Mom: 1 point`. */
export function pickerPoints(state: Readonly<GameState>): string | undefined {
  const c = state.coop;
  if (!c || isOnline(state)) {
    const n = pointsOf(state, viewerOf(state));
    return n > 0 ? pointsWords(n) : undefined;
  }
  const all = rollersFor(state).map((p) => ({ name: playerAt(c, p).name, n: pointsOf(state, p) }));
  if (!all.some((x) => x.n > 0)) return undefined;
  return all.map((x) => `${x.name}: ${x.n} point${x.n === 1 ? '' : 's'}`).join('. ');
}

const SHARES: Record<string, string> = {
  '1/1': 'all',
  '1/2': 'half',
  '1/3': 'a third',
  '2/3': 'two thirds',
  '1/4': 'a quarter',
  '3/4': 'three quarters',
};
/** `2 of 4 hikers · half`. */
export function shareWords({ n, of }: Share): string {
  let [a, b] = [n, of];
  while (b) [a, b] = [b, a % b];
  const part = `${n / (a || 1)}/${of / (a || 1)}`;
  return `${n} of ${of} hiker${of === 1 ? '' : 's'} · ${SHARES[part] ?? part}`;
}

/** What's over a player's reel: `MOM’S REEL`, their share, and the least when it lifts anything. */
export function reelHead(
  state: Readonly<GameState>,
  level: number,
  p: PlayerIndex,
): { title: string; share: string; least?: string } | undefined {
  if (!state.coop) return undefined;
  const share = shareOf(state, p);
  const m = leastPoints(level, share);
  return {
    title: `${playerAt(state.coop, p).name.toUpperCase()}’S REEL`,
    share: shareWords(share),
    ...(leastLifts(level, share)
      ? { least: `Level ${level} gives you at least ${m} point${m === 1 ? '' : 's'}.` }
      : {}),
  };
}
