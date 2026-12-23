/**
 * What the Movement demo is doing (83-movement-crossroads-and-logjam.md,
 * section 1), and what it hands the hike's own wheel and pop-up. Pure, so
 * it's tested; `MoveDemo` draws it.
 *
 * - A tap on Wyatt opens the wheel, with only Move and Move All.
 * - Move or Move All: the tiles he can reach show their costs; a tap on one asks.
 * - A tap on a tile he can reach asks right away, for a plain move, and so
 *   does dropping him on it.
 */
import { BALANCE } from '../../../config/balance';
import { isHungry, type DebugOp, type GameState, type HikerId, type TileId } from '../../../engine';
import {
  bringChoices,
  bringOptions,
  dragCostText,
  movePreview,
  moveTargets,
  type MoveMode,
  type MoveTarget,
} from '../../game/movePlan';
import { demoHiker, trailGame } from './demoState';

/** The wheel's two buttons, always both. */
export const MOVE_WHEEL = ['move', 'moveAll'] as const;

/** The move pop-up is up for a tile; `all`: Move All led there. */
export interface AskStep {
  kind: 'ask';
  tile: TileId;
  all: boolean;
}

export type MoveStep =
  | { kind: 'rest' }
  /** The wheel is open around Wyatt. */
  | { kind: 'wheel' }
  /** Move (or Move All) was pressed: pick a tile. */
  | { kind: 'aim'; all: boolean }
  | AskStep;

export const REST: MoveStep = { kind: 'rest' };

/** A tap on his token or his frame's portrait: the wheel, or away with it. */
export const tapWyatt = (step: MoveStep): MoveStep =>
  step.kind === 'wheel' ? REST : { kind: 'wheel' };

/** One of the wheel's buttons. */
export const pickAction = (id: string): MoveStep => ({ kind: 'aim', all: id === 'moveAll' });

/** A tap on a tile he can reach. */
export const tapTile = (step: MoveStep, tile: TileId): AskStep => ({
  kind: 'ask',
  tile,
  all: step.kind === 'aim' && step.all,
});

/** Wyatt dropped on a tile: always a plain move to start with, as in a hike. */
export const dropOn = (tile: TileId): AskStep => ({ kind: 'ask', tile, all: false });

/** Walking alone, or with everyone who's ready. */
function modeNow(state: GameState, step: MoveStep): MoveMode {
  if (step.kind !== 'aim' || !step.all) return { kind: 'move' };
  const ready = bringOptions(state, demoHiker(state, 'wyatt')).filter((o) => o.reason === null);
  return { kind: 'moveAll', bring: ready.map((o) => o.hiker.id) };
}

/** Each tile beside his, and whether he can go there: alone, or with everyone who's ready. */
export function targetsNow(state: GameState, step: MoveStep): MoveTarget[] {
  return moveTargets(state, demoHiker(state, 'wyatt'), modeNow(state, step));
}

/** The cost on each tile he can reach, once Move or Move All is pressed. */
export function costsNow(
  state: GameState,
  step: MoveStep,
  reachable: readonly TileId[],
): Record<TileId, string> | null {
  if (step.kind !== 'aim') return null;
  const wyatt = demoHiker(state, 'wyatt');
  const mode = modeNow(state, step);
  return Object.fromEntries(reachable.map((id) => [id, dragCostText(state, wyatt, id, mode)]));
}

/** What the hike gives its move pop-up, for this tile. */
export function popupFor(state: GameState, ask: AskStep) {
  const wyatt = demoHiker(state, 'wyatt');
  return {
    hiker: wyatt,
    choices: bringChoices(state, wyatt, ask.tile),
    startWithAll: ask.all,
    previewFor: (bring: HikerId[] | null) =>
      movePreview(state, wyatt, bring ? { kind: 'moveAll', bring } : { kind: 'move' }, ask.tile),
  };
}

export const wyattHungry = (state: GameState): boolean => isHungry(demoHiker(state, 'wyatt'));

const appetiteOp = (appetite: number): DebugOp => ({
  kind: 'setStats',
  hikerId: 'wyatt',
  stats: { appetite },
});

/** HUNGRY: his Appetite down to the Hungry line, which shuts Move All off. */
export const hungryOp = (): DebugOp => appetiteOp(BALANCE.thresholds.hungry);

/** FED: the Appetite he had, or what he started with if he walked himself hungry. */
export const fedOp = (before: number | null): DebugOp =>
  appetiteOp(before ?? demoHiker(trailGame(), 'wyatt').stats.appetite);
