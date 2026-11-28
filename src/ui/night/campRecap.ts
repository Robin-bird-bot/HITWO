/**
 * The night camp recap (35-ui-overhaul.md, section 7), as data: the XP the
 * party earned since the last recap in lines grouped by what caused it, the
 * party bar's fill one tick at a time, and the level-ups on the way. Pure,
 * so the timing and the sums can be tested.
 */
import { BALANCE } from '../../config/balance';
import { partyOf, xpForLevel, type GameEvent, type GameState, type XpSource } from '../../engine';
import type { IconName } from '../icons/paths';
import { lastRecap } from '../trails/partyProgress';

const C = BALANCE.ui.overhaul.camp;

export interface RecapLine {
  key: string;
  icon: IconName;
  text: string;
  /** XP, negative for XP lost. */
  xp: number;
}

export interface BarPoint {
  xp: number;
  level: number;
}

export interface RecapPlan {
  from: BarPoint;
  to: BarPoint;
  lines: RecapLine[];
  /** What the lines add up to: the XP since the last recap. */
  total: number;
  /** The party levels reached since, in order. */
  levels: number[];
  /** The points those levels gave. */
  points: number;
  /** Skill trail tiers that opened (Tier II at party level 2, Tier III at 4). */
  opened: number[];
}

type XpEvent = Extract<GameEvent, { kind: 'xp' }>;

/** Action XP groups by kind; milestones by what they were. */
const GROUPED: readonly (XpSource | undefined)[] = ['scavenge', 'craft', 'fire', 'challenge'];

const ICON: Record<XpSource, IconName> = {
  scavenge: 'search',
  craft: 'hammer',
  fire: 'flame',
  challenge: 'alert',
  wonder: 'eye',
  checkpoint: 'tower',
  objective: 'check',
  reward: 'star',
  item: 'bag',
  trait: 'sparkles',
  shared: 'users',
  debug: 'zap',
};

function both(names: readonly string[]): string {
  return names.length === 2 ? `${names[0]} and ${names[1]}` : (names[0] ?? '');
}

function words(source: XpSource | undefined, events: readonly XpEvent[]): string {
  const n = events.length;
  const causes = [...new Set(events.map((e) => e.cause))];
  switch (source) {
    case 'scavenge':
      return n === 1 ? 'Scavenged once' : `Scavenged ${n} times`;
    case 'craft':
      return n === 1 ? (causes[0] ?? 'Crafted') : `Crafted ${n} things`;
    case 'fire': {
      const hikers = new Set(events.map((e) => e.hikerId)).size;
      return hikers === 1 ? 'Sat by the fire' : `${hikers} hikers sat by the fire`;
    }
    case 'challenge':
      return causes.length <= 2 ? `Passed ${both(causes)}` : `Passed ${causes.length} challenges`;
    case 'wonder':
      return `Found ${causes[0] ?? 'a Wonder'}`;
    case 'item':
      return `Used ${causes[0] ?? 'an item'}`;
    default:
      return causes[0] ?? 'XP';
  }
}

/** The XP lines since the last recap, in the order they first happened. */
export function recapLines(state: GameState, sinceId = lastRecap(state).eventId): RecapLine[] {
  const groups = new Map<string, { source: XpSource | undefined; events: XpEvent[] }>();
  for (const e of state.log) {
    if (e.id < sinceId || e.kind !== 'xp' || e.xp <= 0 || e.none) continue;
    const key = GROUPED.includes(e.source) ? `${e.source}` : `${e.source ?? 'xp'}:${e.cause}`;
    const group = groups.get(key) ?? { source: e.source, events: [] };
    group.events.push(e);
    groups.set(key, group);
  }
  return [...groups].map(([key, g]) => ({
    key,
    icon: g.source ? ICON[g.source] : 'star',
    text: words(g.source, g.events),
    xp: g.events.reduce((n, e) => n + e.xp, 0),
  }));
}

/** Everything the recap shows tonight. */
export function recapPlan(state: GameState): RecapPlan {
  const party = partyOf(state);
  const last = lastRecap(state);
  const from = { xp: last.xp, level: last.level };
  const to = { xp: party.xp, level: Math.max(party.level, last.level) };
  const lines = recapLines(state, last.eventId);
  // XP the lines don't explain: lost (a night event, a card) or gone from the log.
  const rest = to.xp - from.xp - lines.reduce((n, l) => n + l.xp, 0);
  if (rest < 0) lines.push({ key: 'lost', icon: 'minus', text: 'XP lost', xp: rest });
  if (rest > 0) lines.push({ key: 'more', icon: 'star', text: 'More XP', xp: rest });
  const levels: number[] = [];
  for (let l = from.level + 1; l <= to.level; l++) levels.push(l);
  const unlock = BALANCE.trails.unlockLevel;
  const opened = ([2, 3] as const).filter(
    (tier) => from.level < unlock[tier] && to.level >= unlock[tier],
  );
  return {
    from,
    to,
    lines,
    total: to.xp - from.xp,
    levels,
    points: levels.length * BALANCE.trails.pointsPerLevel,
    opened,
  };
}

/**
 * One smooth stretch of the party bar (36-phase-12b.md, section 5): within a
 * level, from one XP to another; `levelUp` when it ends on a new level.
 */
export interface BarFill {
  level: number;
  from: number;
  to: number;
  levelUp?: number;
}

/** The bar's fills from the last recap to now: one per level it passes through. */
export function barFills(plan: Pick<RecapPlan, 'from' | 'to'>): BarFill[] {
  const fills: BarFill[] = [];
  let { xp, level } = plan.from;
  while (level < plan.to.level) {
    const edge = Math.max(xp, xpForLevel(level + 1));
    fills.push({ level, from: xp, to: edge, levelUp: level + 1 });
    xp = edge;
    level += 1;
  }
  if (plan.to.xp !== xp) fills.push({ level, from: xp, to: plan.to.xp });
  return fills;
}

/** How long a fill takes: [70 ms] an XP, at least [0.3 s]. */
export const fillMs = (f: BarFill): number =>
  Math.max(C.fillMinMs, Math.abs(f.to - f.from) * C.fillMsPerXp);

/** The bar's ease: slow, fast, slow. */
export const easeInOut = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** One moment of the recap. */
export type CampStep =
  | { at: number; kind: 'roll'; sound?: CampSound }
  | { at: number; kind: 'chips'; sound?: CampSound }
  | { at: number; kind: 'today'; sound?: CampSound }
  | { at: number; kind: 'fill'; index: number; ms: number; sound?: CampSound }
  | { at: number; kind: 'levelUp'; level: number; sound?: CampSound }
  | { at: number; kind: 'news'; sound?: CampSound }
  | { at: number; kind: 'done'; sound?: CampSound };

export interface CampSound {
  id: string;
  rate?: number;
  volume?: number;
}

/**
 * When each part of the recap happens (ms from the start), with its sound:
 * the nights roll to tonight (only at the night's end), the chips and the
 * total come in, the bar fills (a fill's own loop, `xp.fill`, plays in
 * `NightCamp`), each level-up holds, then the news and the buttons.
 * Reduced motion: everything at once, with the bar at its end and one jingle.
 */
export function campTimeline(
  plan: RecapPlan,
  fills: readonly BarFill[],
  { reduced = false, night = true }: { reduced?: boolean; night?: boolean } = {},
): CampStep[] {
  const steps: CampStep[] = [];
  if (reduced) {
    steps.push({ at: 0, kind: 'roll' }, { at: 0, kind: 'chips' }, { at: 0, kind: 'today' });
    if (fills.length) steps.push({ at: 0, kind: 'fill', index: fills.length - 1, ms: 0 });
    plan.levels.forEach((level, i) => {
      const last = i === plan.levels.length - 1;
      steps.push({ at: 0, kind: 'levelUp', level, ...(last ? { sound: { id: 'levelUp' } } : {}) });
    });
    if (plan.levels.length) steps.push({ at: 0, kind: 'news' });
    steps.push({ at: 0, kind: 'done' });
    return steps;
  }
  let at = C.startMs;
  if (night) {
    steps.push({ at, kind: 'roll', sound: { id: 'camp.nightRoll' } });
    at += C.rollMs + 100;
  }
  steps.push({ at, kind: 'chips', sound: { id: 'ui.tab', volume: 0.6 } });
  at += Math.max(C.todayMs, plan.lines.length * C.chipGapMs);
  steps.push({ at, kind: 'today' });
  at += C.todayMs - 100;
  fills.forEach((f, index) => {
    const ms = fillMs(f);
    steps.push({ at, kind: 'fill', index, ms });
    at += ms;
    if (f.levelUp !== undefined) {
      steps.push({ at, kind: 'levelUp', level: f.levelUp, sound: { id: 'levelUp' } });
      // The stamp, the rays and the confetti, then the bar fills again from 0.
      at += C.levelMs;
    }
  });
  if (plan.levels.length) {
    steps.push({ at, kind: 'news', sound: { id: 'trait.learn', volume: 0.7 } });
  }
  at += C.buttonsMs;
  steps.push({ at, kind: 'done' });
  return steps;
}

/**
 * The strip of nights (36-phase-12b.md, section 5): last night slides out of
 * the middle and tonight in. Tonight is the day's number; the strip holds
 * every night up to two after it.
 */
export function nightStrip(day: number): { nights: number[]; from: number; to: number } {
  const to = Math.max(1, day);
  return {
    nights: Array.from({ length: to + 2 }, (_, i) => i + 1),
    from: Math.max(1, to - 1),
    to,
  };
}

/**
 * The moon on night `k` grows a little fuller each night (Claude's idea):
 * where the shadow's middle sits, left of the moon's (the prototype's).
 */
export const moonShade = (k: number): number => -(14 + 8 * k);
