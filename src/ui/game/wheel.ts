/**
 * The action wheel's buttons (42-phase-12e.md, section 9): a full ring,
 * clockwise from the top. By day Move, Scavenge, Craft, Tend, Abilities, Sit
 * by the fire and Move all, with Move and Scavenge big. At night Sleep and
 * Keep Watch side by side at the top (big), then Sit by the fire, Scavenge,
 * Craft, Tend, Move and Move all (small); one that will cost Energy tonight
 * is purple. An action that's better right now for a limited time (a free
 * move) is gold, with a tag naming it and a line that says what ends it. Each
 * button has its cost on a badge and its name under it. Use item went in
 * Phase 12d (41-phase-12d.md, section 3): items are used from the pack.
 */
import { BALANCE } from '../../config/balance';
import {
  abilitiesFor,
  offTraitHas,
  traitsOffReason,
  type GameState,
  type Hiker,
  type HikerId,
} from '../../engine';
import { ITEMS } from '../../content/items';
import { traitFreeMoves } from '../../engine/effects';
import { freeMoveFor } from '../../engine/items/freeMoves';
import { adjacentTileIds } from '../../engine/map';
import type { IconName } from '../icons/paths';
import { groupActionStates, type ActionId, type ActionState } from '../panels/hikerInfo';
import { lastCall } from '../panels/actionLists';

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
  /** At night: taking it means no sleep, so it costs Energy (purple). */
  nightEnergy?: true;
  /** Its size on the ring (42-phase-12e.md, section 9). */
  size: 'big' | 'normal' | 'small';
  /** Better right now for a limited time (gold): the tag over it ("FREE MOVE"). */
  bonus?: string;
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

/** Clockwise from the top (42-phase-12e.md, section 9). */
const DAY_RING: readonly WheelId[] = [
  'move',
  'scavenge',
  'craft',
  'tend',
  'abilities',
  'fire',
  'moveAll',
];
const NIGHT_RING: readonly WheelId[] = [
  'sleep',
  'watch',
  'fire',
  'scavenge',
  'craft',
  'tend',
  'move',
  'moveAll',
];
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

function fromState(a: ActionState): Omit<WheelAction, 'size'> {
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

/** A button's size: Move and Scavenge by day; Sleep and Keep Watch at night, the rest small. */
function sizeOf(id: WheelId, night: boolean): WheelAction['size'] {
  if (!night) return id === 'move' || id === 'scavenge' ? 'big' : 'normal';
  if (id === 'sleep' || id === 'watch') return 'big';
  return id === 'fire' ? 'normal' : 'small';
}

const ENDS = { phase: 'Ends at the end of the phase.', day: 'Ends at the end of the day.' };

/**
 * A move that's free for a limited time, and its line: shoes (Jogging Shoes
 * each phase; Hiking Crocs and Work Boots once earned, for the day), or a
 * trait's limited free move to a tile next to the hiker (Wanderer III,
 * Stalker, Fast…). Never Alone's, which is never used up, isn't limited.
 */
export function freeMoveBonus(state: GameState, hiker: Hiker): string | undefined {
  const shoes = freeMoveFor(state, hiker);
  if (shoes?.itemId) {
    const def = ITEMS[shoes.itemId];
    const each = def?.freeMove === 'eachPhase';
    return `${def?.name ?? 'Shoes'}: one free move that doesn’t use an action. ${each ? ENDS.phase : ENDS.day}`;
  }
  const next = adjacentTileIds(state.section, hiker.tileId);
  const found = new Map<string, { per: 'phase' | 'day'; tiles: number }>();
  for (const to of next) {
    for (const { source, move } of traitFreeMoves(state, hiker, hiker.tileId, to)) {
      if (move.unlimited) continue;
      const f = found.get(source) ?? { per: move.per, tiles: 0 };
      found.set(source, { ...f, tiles: f.tiles + 1 });
    }
  }
  const [first] = found;
  if (!first) return undefined;
  const [source, { per, tiles }] = first;
  const where = tiles < next.length ? ', to some tiles' : '';
  return `${source}: one move that doesn’t use an action${where}. ${ENDS[per]}`;
}

/**
 * The cause of an extra action this phase (Agility Class, Tank Butt III,
 * Leash Puller III): the hiker's action came back and hasn't been used yet.
 */
export function extraActionFrom(state: GameState, hiker: Hiker): string | undefined {
  if (hiker.acted || hiker.status !== 'active') return undefined;
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i];
    if (!e || e.day !== state.day || e.phase !== state.phase) break;
    if (e.kind === 'freeAction' && e.extra && e.hikerId === hiker.id) return e.cause;
  }
  return undefined;
}

/** The wheel's buttons for this hiker (and their group), clockwise from the top: number keys press them. */
export function wheelActions(
  state: GameState,
  hiker: Hiker,
  group?: readonly HikerId[],
): WheelAction[] {
  const states = groupActionStates(state, hiker, group);
  const night = state.phase === 'night';
  const usable = abilitiesFor(state, hiker).filter((a) => a.usesLeft > 0).length;
  // A plush at Very low Stuffing: its traits' abilities are off (56, section 24).
  const off = !usable && offTraitHas(state, hiker, (s) => !!s.ability);
  const acted = hiker.acted && hiker.status === 'active';
  const alone = !group || group.length <= 1;
  return (night ? NIGHT_RING : DAY_RING).flatMap((id): WheelAction[] => {
    const size = sizeOf(id, night);
    if (id === 'abilities') {
      return [
        {
          id,
          label: 'Abilities',
          icon: 'sparkles',
          cost: usable ? { text: `${usable} ready` } : null,
          ready: usable > 0,
          text: usable
            ? DOES.abilities
            : off
              ? traitsOffReason(hiker)
              : acted || abilitiesFor(state, hiker).length
                ? 'No abilities ready right now.'
                : 'This hiker has no abilities.',
          size,
        },
      ];
    }
    const a = states.find((s) => s.id === id);
    if (!a) return [];
    const action: WheelAction = { ...fromState(a), size };
    const free = id === 'move' && action.ready && alone ? freeMoveBonus(state, hiker) : undefined;
    return [free ? { ...action, bonus: 'FREE MOVE', text: free } : action];
  });
}

/**
 * The wheel's buttons, worked out once per game state, hiker and group
 * (68-hike-lag-and-crashes.md, section 2): a render that changes nothing in
 * the game (a pan's end, a note) reuses them.
 */
export const wheelActionsFor = lastCall(wheelActions);

/** The action a number key presses (1 is the first button). */
export function actionForKey(actions: readonly WheelAction[], key: string): WheelAction | null {
  const n = Number(key);
  if (!Number.isInteger(n) || n < 1) return null;
  return actions[n - 1] ?? null;
}

/**
 * Where button `i` of `n` sits on the ring, from the token's middle: evenly
 * around a full circle, clockwise from the top. At night the first two
 * (Sleep, Keep Watch) sit side by side either side of the top.
 */
export function ringPlace(i: number, n: number, night: boolean): { dx: number; dy: number } {
  const { radius } = BALANCE.ui.overhaul.wheel;
  const step = (2 * Math.PI) / Math.max(1, n);
  const angle = -Math.PI / 2 - (night ? step / 2 : 0) + i * step;
  const round = (v: number) => Math.round(v * 100) / 100;
  return { dx: round(Math.cos(angle) * radius), dy: round(Math.sin(angle) * radius) };
}

/**
 * How far to scroll the map (stage pixels) so the whole ring, its names and
 * the bubble above it fit in the map's view; zero when they already do.
 */
export function ringFit(
  at: { x: number; y: number },
  view: { x: number; y: number; w: number; h: number },
): { dx: number; dy: number } {
  const W = BALANCE.ui.overhaul.wheel;
  const out = W.radius + W.sizes.big / 2;
  const room = {
    left: view.x + W.fit.side + out + W.fit.label,
    right: view.x + view.w - W.fit.side - out - W.fit.label,
    top: view.y + W.fit.top + out + W.bubbleRoom,
    bottom: view.y + view.h - W.fit.bottom - out - W.fit.label,
  };
  const shift = (v: number, min: number, max: number) =>
    min > max ? (min + max) / 2 - v : v < min ? min - v : v > max ? max - v : 0;
  return { dx: shift(at.x, room.left, room.right), dy: shift(at.y, room.top, room.bottom) };
}
