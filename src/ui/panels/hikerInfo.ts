/**
 * Plain-language facts about hikers and what they can do, for the panels.
 * Pure functions of the game state, so they're easy to test.
 */
import { WONDER_BY_ID } from '../../content/wonders';
import { CONDITIONS } from '../../content/conditions';
import { tileLabel } from '../../content/tileLabels';
import { BALANCE } from '../../config/balance';
import { injuryLimit } from '../../config/difficulty';
import {
  adjacentTileIds,
  blockedByStatus,
  stackEnergy,
  bringReach,
  farMoveAll,
  firesFree,
  rideTargets,
  tileDistance,
  sleepEnergyFor,
  sittersOn,
  moraleLuck,
  moraleLuckOf,
  moveCost,
  scavengeCost,
  STAT_NAMES,
  statMax,
  levelReached,
  onXpRow,
  xpForLevel,
  tendCost,
  thresholdStates,
  validateAction,
  type Action,
  type ConditionInstance,
  type GameState,
  type Hiker,
  type HikerId,
  type StatName,
  type Tile,
  craftCost,
  craftOpenReason,
} from '../../engine';
import type { IconName } from '../icons/paths';
import { NODE_NAME, SPECIAL_LOOK } from '../map/looks';

const T = BALANCE.thresholds;
const P = BALANCE.plush;

/**
 * A bar on a hiker card: Energy, Appetite and Morale, or for a Plush hiker
 * one Stuffing bar in place of Energy and Appetite (Nov 20 update).
 */
export type BarStat = StatName | 'stuffing';

export const STAT_META: Record<BarStat, { label: string; icon: IconName }> = {
  energy: { label: 'Energy', icon: 'zap' },
  appetite: { label: 'Appetite', icon: 'utensils' },
  morale: { label: 'Morale', icon: 'heart' },
  stuffing: { label: 'Stuffing', icon: 'package' },
};

/**
 * Where each bar turns amber (a threshold) and red (critical). Energy and
 * Appetite follow the threshold states; Morale has none in the rules, so its
 * bar uses 5 and 2 (Wyatt, Nov 3).
 */
export const BAR_LEVELS: Record<BarStat, { low: number; critical: number }> = {
  energy: { low: T.fatigued, critical: T.exhausted },
  appetite: { low: T.hungry, critical: T.famished },
  morale: { low: 5, critical: 2 },
  stuffing: { low: P.low, critical: P.veryLow },
};

/**
 * Stats with threshold states (Fatigued and Exhausted; Hungry and Famished).
 * Simple mode ticks these bars too (Nov 5, 2c).
 */
export const THRESHOLD_STATS: readonly StatName[] = ['energy', 'appetite'];

/** Bar colors (Wyatt, Nov 3): each stat's own color, amber at a threshold, red when critical. */
export const BAR_COLOR: Record<BarStat, string> & { low: string; critical: string } = {
  energy: '#7FC29B',
  appetite: '#C08A5A',
  morale: '#B98AE0',
  stuffing: '#E58FB0',
  low: '#F0A83A',
  critical: '#E5624A',
};

export type BarLevel = 'normal' | 'low' | 'critical';

export function barLevel(stat: BarStat, value: number): BarLevel {
  const l = BAR_LEVELS[stat];
  if (value <= l.critical) return 'critical';
  if (value <= l.low) return 'low';
  return 'normal';
}

export function barColor(stat: BarStat, value: number): string {
  const level = barLevel(stat, value);
  return level === 'normal' ? BAR_COLOR[stat] : BAR_COLOR[level];
}

/** The bars on a hiker's card, in order: a Plush hiker's Stuffing stands in for Energy and Appetite. */
export function hikerBars(
  state: GameState,
  h: Hiker,
): { stat: BarStat; value: number; max: number; stacks?: number; luck?: number }[] {
  // Energized's stacks show past the Energy (48-hikers-games-and-gallery.md, section 3).
  const stacks = stackEnergy(h);
  // Rotten turns Morale's Luck around (85-holiday-hikers-skill-trails.md, section 6.4).
  const luck = moraleLuckOf(state, h);
  const bent = luck !== moraleLuck(h.stats.morale);
  const bar = (stat: StatName) => ({
    stat,
    value: h.stats[stat],
    max: statMax(state, h, stat),
    ...(stat === 'energy' && stacks > 0 ? { stacks } : {}),
    ...(stat === 'morale' && bent ? { luck } : {}),
  });
  if (h.family !== 'plush') return STAT_NAMES.map(bar);
  // Stuffing is kept in both Energy and Appetite; they always match.
  return [{ ...bar('energy'), stat: 'stuffing' }, bar('morale')];
}

/** The Energy bar's Energized line: "ENERGIZED ×2 (pays first)". */
export const energizedNote = (stacks: number): string => `ENERGIZED ×${stacks} (pays first)`;

/** The next threshold for a stat, or the state it's in (`luck`: Morale's Luck, when a trait bends it). */
export function statNote(stat: BarStat, value: number, luck = moraleLuck(value)): string {
  if (stat === 'stuffing') {
    if (value <= P.veryLow) return 'Very low: can only sleep';
    if (value <= P.low) return `Very low at ${P.veryLow}`;
    return `Low at ${P.low}`;
  }
  if (stat === 'energy') {
    if (value <= T.exhausted) return 'Exhausted';
    if (value <= T.fatigued) return `Exhausted at ${T.exhausted}`;
    return `Fatigued at ${T.fatigued}`;
  }
  if (stat === 'appetite') {
    if (value <= T.famished) return 'Famished';
    if (value <= T.hungry) return `Famished at ${T.famished}`;
    return `Hungry at ${T.hungry}`;
  }
  // Morale: no injury at 0 (Wyatt, Nov 5); it sets the hiker's base Luck instead.
  return luck === 0 ? 'Luck 0' : `Luck ${luck > 0 ? '+' : '−'}${Math.abs(luck)}`;
}

/**
 * Whether a stat bar is causing a penalty now (39-phase-12c.md, #21): 1 at
 * the first threshold (Fatigued, Hungry, low Stuffing, bad Luck), 2 at the
 * worse one (Exhausted, Famished, very low Stuffing, worse Luck); 0 otherwise.
 * The bar turns yellow, then red.
 */
export function barPenalty(stat: BarStat, value: number, luck = moraleLuck(value)): 0 | 1 | 2 {
  if (stat === 'morale') {
    // Morale's penalty is bad Luck.
    return luck <= -2 ? 2 : luck < 0 ? 1 : 0;
  }
  const level = barLevel(stat, value);
  return level === 'critical' ? 2 : level === 'low' ? 1 : 0;
}

export interface ConditionChip {
  key: string;
  icon: IconName;
  label: string;
  kind: 'state' | 'injury' | 'positive' | 'negative';
}

const UNIT_WORD = { phases: 'phase', days: 'day', nights: 'night' } as const;

/** "2 more phases", "1 more day", or "until the weather ends". */
export function timeLeft(c: ConditionInstance): string {
  if (c.unit === 'weather') return 'until the weather ends';
  const word = UNIT_WORD[c.unit];
  return `${c.remaining} more ${c.remaining === 1 ? word : `${word}s`}`;
}

/**
 * Threshold states, injuries and timed conditions, as icons on the hiker card.
 * A plain list for now: Phase 6 designs the real condition display.
 */
/** `limit` is the level's injury limit (54, section 4). */
export function conditionChips(h: Hiker, limit: number = injuryLimit({})): ConditionChip[] {
  const states = thresholdStates(h);
  const chips: ConditionChip[] = [];
  if (states.includes('famished')) {
    chips.push({
      key: 'famished',
      icon: 'utensils',
      kind: 'state',
      label: 'Famished: can’t move or scavenge',
    });
  } else if (states.includes('hungry')) {
    chips.push({
      key: 'hungry',
      icon: 'utensils',
      kind: 'state',
      label: `Hungry: can’t move the group; −${BALANCE.thresholdEffects.hungry.luck} Luck`,
    });
  }
  if (states.includes('veryLowStuffing')) {
    chips.push({
      key: 'veryLowStuffing',
      icon: 'package',
      kind: 'state',
      // 56-game-text.md, Part D.
      label: `Very low Stuffing (${P.veryLow} or less): can only sleep, and its traits are off.`,
    });
  } else if (states.includes('lowStuffing')) {
    chips.push({
      key: 'lowStuffing',
      icon: 'package',
      kind: 'state',
      label: 'Low Stuffing: at night, can only sleep',
    });
  }
  if (states.includes('exhausted')) {
    chips.push({
      key: 'exhausted',
      icon: 'battery',
      kind: 'state',
      label: 'Exhausted: can only sleep',
    });
  } else if (states.includes('fatigued')) {
    chips.push({
      key: 'fatigued',
      icon: 'battery',
      kind: 'state',
      label: 'Fatigued: at night, can only sleep; Energy actions are worse',
    });
  }
  if (h.injuries > 0) {
    chips.push({
      key: 'injury',
      icon: 'medical',
      kind: 'injury',
      label: `${h.injuries} ${h.injuries === 1 ? 'injury' : 'injuries'} (passes out at ${limit})`,
    });
  }
  for (const c of h.conditions) {
    const def = CONDITIONS[c.id];
    const positive = def?.kind === 'positive';
    const node = c.node ? ` (${NODE_NAME[c.node]})` : '';
    chips.push({
      key: `condition-${c.id}`,
      icon: positive ? 'sparkles' : 'alert',
      kind: positive ? 'positive' : 'negative',
      label: `${def?.name ?? c.id}${node}: ${timeLeft(c)}`,
    });
  }
  return chips;
}

export type StatusTag = 'PASSED OUT' | 'ACTED' | 'ACTING' | 'READY' | 'CHECKED IN' | 'LEFT';

export function statusTag(h: Hiker, selected: boolean): StatusTag {
  if (h.status === 'passedOut') return 'PASSED OUT';
  if (h.status === 'checkedIn') return 'CHECKED IN';
  if (h.status === 'abandoned') return 'LEFT';
  if (h.acted) return 'ACTED';
  return selected ? 'ACTING' : 'READY';
}

/**
 * One short line for a hiker card about passing out and carrying:
 * "Alone: leaves in 2 nights", "Carried by Ash", "Carrying Birch". `short`
 * fits after "Passed out ·" on Simple mode's narrower cards.
 */
export function carryNote(
  state: GameState,
  h: Hiker,
): { text: string; short: string; tone: 'danger' | 'calm' | 'carry' } | undefined {
  if (h.status === 'passedOut') {
    const carrier = state.hikers.find((o) => o.carrying === h.id);
    if (carrier) return { text: `Carried by ${carrier.name}`, short: 'carried', tone: 'calm' };
    const company = state.hikers.some(
      (o) => o.status === 'active' && o.tileId === h.tileId && o.id !== h.id,
    );
    if (company) return { text: 'Someone is with them', short: 'not alone', tone: 'calm' };
    const n = h.countdown ?? BALANCE.passOut.countdownNights;
    const left = `${n} night${n === 1 ? '' : 's'}`;
    return { text: `Alone: leaves in ${left}`, short: `${left} left`, tone: 'danger' };
  }
  const carried = h.carrying ? state.hikers.find((o) => o.id === h.carrying) : undefined;
  if (h.status === 'active' && carried) {
    const text = `Carrying ${carried.name}`;
    return { text, short: text, tone: 'carry' };
  }
  return undefined;
}

export const FAMILY_LOOK = {
  human: { label: 'HUMAN', icon: 'user' },
  dog: { label: 'DOG', icon: 'paw' },
  cat: { label: 'CAT', icon: 'paw' },
  plush: { label: 'PLUSH', icon: 'paw' },
} as const satisfies Record<Hiker['family'], { label: string; icon: IconName }>;

export interface XpProgress {
  /** Levels taken. */
  level: number;
  xp: number;
  /** XP the level reached started at, and what the next one needs (both totals). */
  from: number;
  next: number;
  /** Levels reached that wait for the next camp step. */
  waiting: number;
  /** The row rule: crafting, finds and the fire give XP here today. */
  rowXp: boolean;
}

/** A hiker's level and XP, for the details panel. */
export function xpProgress(state: GameState, h: Hiker): XpProgress {
  const reached = levelReached(h);
  return {
    level: h.level,
    xp: h.xp,
    from: xpForLevel(reached),
    next: xpForLevel(reached + 1),
    waiting: h.pendingLevels ?? 0,
    rowXp: onXpRow(state, h),
  };
}

/** What to call a tile: its label, special space, or kind. */
export function tileName(tile: Tile): string {
  if (tile.kind === 'trailhead') return 'Trailhead';
  if (tile.kind === 'checkpoint') return 'Checkpoint';
  const wonder = tile.wonder?.goals && WONDER_BY_ID[tile.wonder.id];
  if (wonder) return wonder.name;
  const allKnown = tile.nodes.length > 0 && tile.nodes.every((n) => n.revealed);
  const label = allKnown ? tileLabel(tile.nodes) : null;
  if (label) return label;
  if (tile.special) return SPECIAL_LOOK[tile.special].name;
  return 'Trail tile';
}

// ── Actions ────────────────────────────────────────────────────────────────

export type ActionId =
  | 'move'
  | 'moveAll'
  /** Sleigh Puller IV's Move All of 2 lines, while there's one left (85, section 5.1). */
  | 'sleighRide'
  | 'scavenge'
  | 'craft'
  | 'fire'
  | 'tend'
  | 'sleep'
  | 'watch';

export interface ActionState {
  id: ActionId;
  label: string;
  icon: IconName;
  /** Short line under the label, e.g. "−1 Appetite". */
  sub: string;
  /**
   * ready; blocked for a normal reason (grey, hidden in Simple mode); stopped
   * by an abnormal status like Exhausted or Morale 0 (red, shown in both
   * modes); or not built yet.
   */
  status: 'ready' | 'blocked' | 'status' | 'soon';
  /** Why it can't be taken, in plain words. */
  reason?: string;
  /** Sit by the Fire: someone on this tile sits there already, so joining pays (orange). */
  lit?: true;
  /**
   * At night, taking it means no sleep, so it costs Energy (purple;
   * 39-phase-12c.md, #16). Never Sleep or Keep Watch.
   */
  nightEnergy?: true;
}

/**
 * The night's order (39-phase-12c.md, #16): its main actions first (Sleep,
 * Keep Watch, Sit by the Fire), then the rest. The wheel puts the first
 * three on top and the rest below; the side grid keeps the same order.
 */
export const NIGHT_MAIN: readonly ActionId[] = ['sleep', 'watch', 'fire'];
export const NIGHT_REST: readonly ActionId[] = [
  'scavenge',
  'craft',
  'tend',
  'move',
  'moveAll',
  'sleighRide',
];

/** Whether taking this action tonight costs Energy (the hiker won't sleep). */
function costsEnergyTonight(state: GameState, h: Hiker, id: ActionId): boolean {
  if (state.phase !== 'night' || id === 'sleep' || id === 'watch') return false;
  // Sitting by the fire doesn't use a Fire Keeper's action, so they can still sleep.
  return id !== 'fire' || !firesFree(state, h);
}

/**
 * Sit by the Fire (39-phase-12c.md, section 22): free, but it uses the
 * action. It's orange while someone on this tile sits there already, so
 * joining pays.
 */
function fireAction(state: GameState, h: Hiker): ActionState {
  const lit = sittersOn(state, h.tileId).some((x) => x.id !== h.id);
  return {
    id: 'fire',
    label: 'Fire',
    icon: 'flame',
    sub: lit ? `+${BALANCE.sitByFire.morale} Morale` : 'Free',
    ...judge(state, [{ type: 'sitByFire', hikerId: h.id }], ''),
    ...(lit ? { lit: true as const } : {}),
  };
}

const costText = (appetite: number) => (appetite === 0 ? 'No Appetite' : `−${appetite} Appetite`);
/** Work's cost: scavenging, tending and crafting take Energy (29-core-loop.md, section 1). */
const energyText = (energy: number) => (energy === 0 ? 'No Energy' : `−${energy} Energy`);

type Judgement = Pick<ActionState, 'status' | 'reason'>;

/**
 * Ready if any of the candidate actions is allowed. Otherwise red when only
 * a status (Exhausted, Morale 0, a condition…) stops one of them, or grey
 * with the first normal reason.
 */
function judge(state: GameState, candidates: Action[], fallback: string): Judgement {
  let first: string | null = null;
  let red: string | undefined;
  for (const a of candidates) {
    const reason = validateAction(state, a);
    if (reason === null) return { status: 'ready' };
    first ??= reason;
    red ??= blockedByStatus(state, a);
  }
  if (red) return { status: 'status', reason: red };
  return { status: 'blocked', reason: first ?? fallback };
}

/**
 * Craft opens the Craft window. It's ready when the hiker could use their
 * action to craft; the window says what each recipe still needs.
 */
function craftAction(state: GameState, h: Hiker): ActionState {
  const probe: Action = { type: 'craft', hikerId: h.id, itemType: 'tool' };
  const reason = craftOpenReason(state, h);
  const sub = energyText(craftCost(state, h));
  if (!reason) return { id: 'craft', label: 'Craft', icon: 'hammer', sub, status: 'ready' };
  const red = blockedByStatus(state, probe);
  return {
    id: 'craft',
    label: 'Craft',
    icon: 'hammer',
    sub,
    status: red ? 'status' : 'blocked',
    reason: red ?? reason,
  };
}

/** The action grid for the selected hiker: what's ready, what's not and why. */
export function actionStates(state: GameState, h: Hiker): ActionState[] {
  const targets = adjacentTileIds(state.section, h.tileId);

  // Move: ready if any connected tile can be reached.
  const moves = targets.map((t): Action => ({ type: 'move', hikerId: h.id, toTileId: t }));
  const moveOk = targets.filter(
    (t) => validateAction(state, { type: 'move', hikerId: h.id, toTileId: t }) === null,
  );
  const cheapest = Math.min(...moveOk.map((t) => moveCost(state, h.id, t)?.appetite ?? 0));
  const move: ActionState = {
    id: 'move',
    label: 'Move',
    icon: 'footprints',
    sub: moveOk.length ? costText(cheapest) : '−1 Appetite',
    ...judge(state, moves, 'No connected tiles.'),
  };

  // Move All: ready if someone here (or nearby, for a Sherpa) can come along to some connected
  // tile. The rules judge each one (a Tank Butt leader can bring hikers who've acted).
  const reach = bringReach(state, h);
  const company = state.hikers.filter(
    (o) =>
      o.id !== h.id &&
      o.status === 'active' &&
      tileDistance(state.section, o.tileId, h.tileId) <= reach,
  );
  const groupMoves = targets.flatMap((t) =>
    company.map((o): Action => ({ type: 'moveAll', hikerId: h.id, toTileId: t, bring: [o.id] })),
  );
  const moveAll: ActionState = {
    id: 'moveAll',
    label: 'Move All',
    icon: 'users',
    sub: '−1 per hiker',
    ...judge(
      state,
      groupMoves,
      company.length ? 'Nobody can come along.' : 'Nobody else on this tile can come along.',
    ),
  };

  // SLEIGH RIDE (85, section 5.1): only while there's one left this biome, or day.
  const far = farMoveAll(state, h);
  const rides = far?.left
    ? rideTargets(state.section, h.tileId).flatMap((t) =>
        company.map((o): Action => ({
          type: 'moveAll',
          hikerId: h.id,
          toTileId: t,
          bring: [o.id],
          ride: true,
        })),
      )
    : [];
  const sleighRide: ActionState | undefined = far?.left
    ? {
        id: 'sleighRide',
        label: 'Sleigh ride',
        icon: 'chevronsUp',
        sub: '−1 per hiker',
        ...judge(
          state,
          rides,
          company.length
            ? 'Nowhere 2 tiles away to go.'
            : 'Nobody else on this tile can come along.',
        ),
      }
    : undefined;

  // Tend: ready if this tile has a resource node and Abundance isn't full.
  const tends: Action[] = [{ type: 'tend', hikerId: h.id }];
  const tend: ActionState = {
    id: 'tend',
    label: 'Tend',
    icon: 'sprout',
    sub: energyText(tendCost(state, h)),
    ...judge(state, tends, 'There’s nothing to tend on this tile.'),
  };

  const scavenge: ActionState = {
    id: 'scavenge',
    label: 'Scavenge',
    icon: 'search',
    sub: energyText(scavengeCost(state, h)),
    ...judge(state, [{ type: 'scavenge', hikerId: h.id }], ''),
  };

  const gain = sleepEnergyFor(state, h);
  const sleep: ActionState = {
    id: 'sleep',
    label: 'Sleep',
    icon: 'moon',
    sub: state.phase !== 'night' ? 'Night' : gain > 0 ? `+${gain} Energy` : 'No Energy lost',
    ...judge(state, [{ type: 'sleep', hikerId: h.id }], ''),
  };

  const watch: ActionState = {
    id: 'watch',
    label: 'Watch',
    icon: 'eye',
    sub: state.phase === 'night' ? 'Guards tile' : 'Night',
    ...judge(state, [{ type: 'keepWatch', hikerId: h.id }], ''),
  };

  const all = [
    move,
    moveAll,
    ...(sleighRide ? [sleighRide] : []),
    scavenge,
    craftAction(state, h),
    fireAction(state, h),
    tend,
    sleep,
    watch,
  ].map((a) => (costsEnergyTonight(state, h, a.id) ? { ...a, nightEnergy: true as const } : a));
  if (state.phase !== 'night') return all;
  const byId = new Map(all.map((a) => [a.id, a]));
  return [...NIGHT_MAIN, ...NIGHT_REST].flatMap((id) => byId.get(id) ?? []);
}

/** The actions a group shares (multi-select): each of them does it on their own. */
export const GROUP_ACTIONS: readonly ActionId[] = ['move', 'scavenge', 'tend', 'sleep', 'watch'];

/**
 * The action grid while several hikers are picked: a shared action is ready
 * if any of them can take it ("2 of 3 hikers"), so pressing it starts the
 * group even when the selected hiker can't; the others are skipped with a
 * note. Everything else is the selected hiker's own.
 */
export function groupActionStates(
  state: GameState,
  h: Hiker,
  group: readonly HikerId[] = [],
): ActionState[] {
  const own = actionStates(state, h);
  const members = group
    .map((id) => state.hikers.find((x) => x.id === id))
    .filter((x): x is Hiker => !!x);
  if (members.length < 2) return own;
  const theirs = members.map((m) => (m.id === h.id ? own : actionStates(state, m)));
  return own.map((a) => {
    if (!GROUP_ACTIONS.includes(a.id)) return a;
    const able = theirs.filter((list) => list.find((x) => x.id === a.id)?.status === 'ready');
    if (!able.length) return a;
    const sub =
      able.length === members.length
        ? `All ${members.length} hikers`
        : `${able.length} of ${members.length} hikers`;
    return { id: a.id, label: a.label, icon: a.icon, sub, status: 'ready' };
  });
}

/** Simple mode: only the actions the hiker can take right now. */
export function readyActions(state: GameState, h: Hiker): ActionState[] {
  return actionStates(state, h).filter((a) => a.status === 'ready');
}

/**
 * Simple mode's buttons: the actions the hiker can take, plus the ones a
 * status is stopping (red), so it's clear something is wrong (Nov 5, 2b).
 */
export function simpleActions(
  state: GameState,
  h: Hiker,
  group: readonly HikerId[] = [],
): ActionState[] {
  return groupActionStates(state, h, group).filter(
    (a) => a.status === 'ready' || a.status === 'status',
  );
}

/** Simple mode, when nothing is ready: why (Move's reason is the most useful). */
export function nothingToDoReason(state: GameState, h: Hiker): string {
  return (
    actionStates(state, h).find((a) => a.id === 'move')?.reason ?? `${h.name} can’t act right now.`
  );
}
