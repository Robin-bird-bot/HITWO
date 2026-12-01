/**
 * The action wheel's buttons (35-ui-overhaul.md, section 4): by day Move,
 * Move all, Scavenge, Craft, Tend, Sit by the fire and Abilities. At night
 * (39-phase-12c.md, #16) the top half holds the night's main actions (Sleep,
 * Keep Watch, Sit by the fire) and the bottom half the rest (Scavenge, Craft,
 * Tend, Move, Move all); one that will cost Energy tonight is purple. Use
 * item went in Phase 12d (41-phase-12d.md, section 3): items are used from
 * the pack. Each has its cost on a badge, and a line that says what it does,
 * or why it can't be done now. The side grid setting shows the same actions
 * in the old grid, in the same order.
 */
import { BALANCE } from '../../config/balance';
import { abilitiesFor, type GameState, type Hiker, type HikerId } from '../../engine';
import type { IconName } from '../icons/paths';
import {
  groupActionStates,
  NIGHT_MAIN,
  NIGHT_REST,
  type ActionId,
  type ActionState,
} from '../panels/hikerInfo';

export type WheelId = ActionId | 'abilities';

export interface WheelAction {
  id: WheelId;
  label: string;
  icon: IconName;
  /** The cost badge: "−1" with a stat icon, or a few words ("1 ready"). Null when blocked. */
  cost: { text: string; icon?: 'zap' | 'utensils' } | null;
  ready: boolean;
  /** What it does (ready), or why it can't be done now (blocked). */
  text: string;
  /** Sit by the Fire while someone on this tile sits there already: orange (joining pays). */
  lit?: true;
  /** At night: which half of the wheel (39-phase-12c.md, #16). */
  half?: 'top' | 'bottom';
  /** At night: taking it means no sleep, so it costs Energy (purple). */
  nightEnergy?: true;
}

/** What each action does, in a few plain words. */
const DOES: Record<WheelId, string> = {
  move: 'Walk to a connected tile.',
  moveAll: 'Bring the hikers on this tile along.',
  scavenge: 'Draw cards from this tile and keep 1.',
  craft: 'Make an item from your resources.',
  tend: 'Raise the biome’s Abundance.',
  abilities: 'Use one of this hiker’s abilities.',
  sleep: 'Rest for the night.',
  watch: 'Guard this tile tonight.',
  fire: 'Sit by the fire.',
};

/** By day too (39-phase-12c.md, section 22: any phase). */
const DAY: readonly ActionId[] = ['move', 'moveAll', 'scavenge', 'craft', 'tend', 'fire'];
/** What a purple night action adds to its line. */
const NO_SLEEP = ' Costs Energy tonight: no sleep.';

/**
 * "−1 Appetite" → "−1" with the Appetite icon ("−1 per hiker" is Move all's
 * Appetite each); "No Energy" → "Free"; other words stay as they are.
 */
function costOf(sub: string): WheelAction['cost'] {
  if (/^No (Energy|Appetite)$/.test(sub)) return { text: 'Free' };
  const m = /^([−+]\d+)( each| per hiker)?(?: (Energy|Appetite))?$/.exec(sub);
  if (m?.[1] && (m[2] || m[3])) {
    return {
      text: `${m[1]}${m[2] ? ' each' : ''}`,
      icon: m[3] === 'Energy' ? 'zap' : 'utensils',
    };
  }
  return sub ? { text: sub } : null;
}

function fromState(a: ActionState): WheelAction {
  const ready = a.status === 'ready';
  return {
    id: a.id,
    label: a.id === 'moveAll' ? 'Move all' : a.id === 'fire' ? 'Sit by the fire' : a.label,
    icon: a.icon,
    cost: ready ? costOf(a.sub) : null,
    ready,
    text: ready
      ? `${a.lit ? 'Join the fire: everyone sitting gains Morale.' : DOES[a.id]}${
          a.nightEnergy ? NO_SLEEP : ''
        }`
      : (a.reason ?? 'Not right now.'),
    ...(a.lit && ready ? { lit: true as const } : {}),
    ...(a.nightEnergy && ready ? { nightEnergy: true as const } : {}),
  };
}

/** The wheel's buttons for this hiker (and their group), in order: number keys press them. */
export function wheelActions(
  state: GameState,
  hiker: Hiker,
  group?: readonly HikerId[],
): WheelAction[] {
  const states = groupActionStates(state, hiker, group);
  const pick = (ids: readonly ActionId[], half?: 'top' | 'bottom') =>
    ids.flatMap((id) => {
      const a = states.find((s) => s.id === id);
      return a ? [{ ...fromState(a), ...(half ? { half } : {}) }] : [];
    });
  if (state.phase === 'night') {
    return [...pick(NIGHT_MAIN, 'top'), ...pick(NIGHT_REST, 'bottom')];
  }
  const out = pick(DAY);
  const usable = abilitiesFor(state, hiker).filter((a) => a.usesLeft > 0).length;
  const acted = hiker.acted && hiker.status === 'active';
  out.push({
    id: 'abilities',
    label: 'Abilities',
    icon: 'sparkles',
    cost: usable ? { text: `${usable} ready` } : null,
    ready: usable > 0,
    text: usable
      ? DOES.abilities
      : acted || abilitiesFor(state, hiker).length
        ? 'No abilities ready right now.'
        : 'This hiker has no abilities.',
  });
  return out;
}

/**
 * Where the night's top half places its buttons, left to right (41-phase-12d.md,
 * section 3): Sleep in the middle, at the top of the wheel. The number keys
 * keep the list's order (1 Sleep, 2 Keep Watch, 3 Sit by the fire).
 */
export const NIGHT_TOP_PLACES: readonly WheelId[] = ['fire', 'sleep', 'watch'];

/** The night's top-half buttons in the order they're placed, left to right. */
export function placedTop(actions: readonly WheelAction[]): WheelAction[] {
  const at = (a: WheelAction) => {
    const i = NIGHT_TOP_PLACES.indexOf(a.id);
    return i < 0 ? NIGHT_TOP_PLACES.length : i;
  };
  return actions.filter((a) => a.half === 'top').sort((a, b) => at(a) - at(b));
}

/** The action a number key presses (1 is the first button). */
export function actionForKey(actions: readonly WheelAction[], key: string): WheelAction | null {
  const n = Number(key);
  if (!Number.isInteger(n) || n < 1) return null;
  return actions[n - 1] ?? null;
}

/** Where the arc opens: above the token, or below it near the top edge (Claude's idea). */
export function wheelOpensBelow(y: number): boolean {
  const W = BALANCE.ui.overhaul.wheel;
  return y - W.radius - W.button - W.bubbleRoom < 0;
}
