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
import {
  clampCamera,
  panBy,
  viewCenter,
  viewOf,
  worldToStage,
  type Bounds,
  type Camera,
  type Point,
} from '../map/mapLayout';
import { editUndoWidth } from '../reveal/ribbonFit';
import { groupActionStates, type ActionId, type ActionState } from '../panels/hikerInfo';
import { lastCall } from '../panels/actionLists';

export type WheelId = ActionId | 'abilities';

export interface WheelCost {
  text: string;
  icon?: 'zap' | 'utensils' | 'heart';
  /** A second cost beside it: a steep line's Energy (the booklet's Movement page, 81, section 7). */
  also?: readonly { text: string; icon: 'zap' | 'utensils' | 'heart' }[];
}

export interface WheelAction {
  id: WheelId;
  label: string;
  icon: IconName;
  /** The cost badge: "−1" with a stat icon, or a few words ("1 ready"). Null when blocked. */
  cost: WheelCost | null;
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

/**
 * The line over the wheel. Phone mode has no number keys (60, section 12);
 * with every action gray, there's nothing to pick, only a reason to read.
 */
export function wheelHint(actions: readonly Pick<WheelAction, 'ready'>[], phone: boolean): string {
  if (!actions.some((a) => a.ready)) {
    return phone
      ? 'Nothing to do right now. Tap one to see why.'
      : 'Nothing to do right now. Point at one to see why.';
  }
  return phone ? 'Pick an action.' : `Pick an action, or press 1 to ${actions.length}.`;
}

/** What each action does, in a few plain words (the booklet's heading icons say them too). */
export const DOES: Readonly<Record<WheelId, string>> = {
  move: 'Walk to a connected tile.',
  moveAll: 'Bring the hikers on this tile along.',
  sleighRide: 'Move all, 2 tiles in one go.',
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
  'sleighRide',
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
  'sleighRide',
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
export function freeMoveBonus(
  state: GameState,
  hiker: Hiker,
): { tag: string; text: string } | undefined {
  const shoes = freeMoveFor(state, hiker);
  if (shoes?.itemId) {
    const def = ITEMS[shoes.itemId];
    const each = def?.freeMove === 'eachPhase';
    return {
      tag: 'FREE MOVE',
      text: `${def?.name ?? 'Shoes'}: one free move that doesn’t use an action. ${each ? ENDS.phase : ENDS.day}`,
    };
  }
  const next = adjacentTileIds(state.section, hiker.tileId);
  const found = new Map<string, { per: 'phase' | 'day'; tiles: number; tag?: string }>();
  for (const to of next) {
    for (const { source, move } of traitFreeMoves(state, hiker, hiker.tileId, to)) {
      if (move.unlimited) continue;
      const f = found.get(source) ?? {
        per: move.per,
        tiles: 0,
        ...(move.label ? { tag: move.label } : {}),
      };
      found.set(source, { ...f, tiles: f.tiles + 1 });
    }
  }
  const [first] = found;
  if (!first) return undefined;
  const [source, { per, tiles, tag }] = first;
  const where = tiles < next.length ? ', to some tiles' : '';
  return {
    tag: tag ?? 'FREE MOVE',
    text: `${source}: one move that doesn’t use an action${where}. ${ENDS[per]}`,
  };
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

const COST_STAT = { zap: 'Energy', utensils: 'Appetite', heart: 'Morale' } as const;

/** A button's cost in words: "−1 Energy", "−1 each Appetite", "Free". */
export const costWords = (c: WheelCost): string =>
  [c, ...(c.also ?? [])]
    .map((x) => (x.icon ? `${x.text} ${COST_STAT[x.icon]}` : x.text))
    .join(', ');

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
    return [free ? { ...action, bonus: free.tag, text: free.text } : action];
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
export function ringPlace(
  i: number,
  n: number,
  night: boolean,
  radius: number = BALANCE.ui.overhaul.wheel.radius,
): { dx: number; dy: number } {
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
  return shiftInto(at, room);
}

/** How far to move a point so it's inside a box (to its middle where the box is too small). */
function shiftInto(
  at: { x: number; y: number },
  room: { left: number; right: number; top: number; bottom: number },
): { dx: number; dy: number } {
  const shift = (v: number, min: number, max: number) =>
    min > max ? (min + max) / 2 - v : v < min ? min - v : v > max ? max - v : 0;
  return { dx: shift(at.x, room.left, room.right), dy: shift(at.y, room.top, room.bottom) };
}

// ── The wheel on the phone stage (70-phone-hike.md, section 8) ─────────────

const P = BALANCE.phone.hike.wheel;

/** Where a label sits by its button on the phone stage: outside the ring. */
export type LabelSide = 'top' | 'right' | 'bottom' | 'left';

/**
 * A button's label side from its place on the ring: beside it where the
 * angle's sine is more than 0.5 either way, above the top one, below the
 * bottom ones.
 */
export function labelSide(dx: number, dy: number): LabelSide {
  const r = Math.hypot(dx, dy) || 1;
  const sin = dx / r;
  const cos = -dy / r;
  if (Math.abs(sin) > 0.5) return sin > 0 ? 'right' : 'left';
  return cos > 0 ? 'top' : 'bottom';
}

/**
 * A label's box on the phone stage, as ActionWheel.module.css's phone rules
 * place it: 13 px Edit Undo with 0.05 em letter spacing, 7 px padding each
 * side and 18 px tall; `GAP_SIDE` px beside the button, `GAP_TOP` above it,
 * or under its cost chip (`BELOW` past the button's bottom).
 */
const LABEL = { spacing: 0.05, pad: 7, height: 18 };
const GAP_SIDE = 6;
const GAP_TOP = 4;
const BELOW = 12;

export interface StageRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function labelBox(
  side: LabelSide | 'under',
  x: number,
  y: number,
  size: number,
  text: string,
): StageRect {
  const w =
    editUndoWidth(text.toUpperCase(), P.labelPx, LABEL.spacing) +
    LABEL.spacing * P.labelPx +
    LABEL.pad * 2;
  const h = LABEL.height;
  const half = size / 2;
  switch (side) {
    case 'right':
      return {
        left: x + half + GAP_SIDE,
        right: x + half + GAP_SIDE + w,
        top: y - h / 2,
        bottom: y + h / 2,
      };
    case 'left':
      return {
        left: x - half - GAP_SIDE - w,
        right: x - half - GAP_SIDE,
        top: y - h / 2,
        bottom: y + h / 2,
      };
    case 'top':
      return {
        left: x - w / 2,
        right: x + w / 2,
        top: y - half - GAP_TOP - h,
        bottom: y - half - GAP_TOP,
      };
    default:
      return {
        left: x - w / 2,
        right: x + w / 2,
        top: y + half + BELOW,
        bottom: y + half + BELOW + h,
      };
  }
}

/**
 * Where the phone wheel's labels may go (stage px): the free area across
 * (x from [122] to the stage's width less [68]); up and down, from the top
 * row's foot to the stage's bottom edge, as the map tools and the next step
 * hide while the wheel is open (the mock-up's top and bottom labels sit
 * there, outside the free area's 64–376).
 */
export function labelRoom(stageWidth: number): StageRect {
  const F = BALANCE.phone.hike.free;
  const L = BALANCE.phone.layout;
  return {
    left: F.left,
    right: stageWidth - F.rightGap,
    top: L.edgePx + BALANCE.phone.hike.top.height,
    bottom: L.stageHeight - L.edgePx,
  };
}

/**
 * Each label's side on the phone stage (section 8), for a wheel with its
 * middle at `at`: outside the ring, or null when any of them would leave
 * `room`, and then all of them go back under their buttons, as today.
 */
export function phoneLabelSides(
  actions: readonly Pick<WheelAction, 'label' | 'size'>[],
  night: boolean,
  at: Point,
  room: StageRect,
): LabelSide[] | null {
  const n = actions.length;
  const sides = actions.map((_, i) => {
    const { dx, dy } = ringPlace(i, n, night, P.radius);
    return labelSide(dx, dy);
  });
  const fits = actions.every((a, i) => {
    const { dx, dy } = ringPlace(i, n, night, P.radius);
    const b = labelBox(sides[i]!, at.x + dx, at.y + dy, P.sizes[a.size], a.label);
    return (
      b.left >= room.left && b.right <= room.right && b.top >= room.top && b.bottom <= room.bottom
    );
  });
  return fits ? sides : null;
}

/**
 * Where the camera glides when the wheel opens on the phone stage (section
 * 8), at the same zoom: the hiker (the world point `at`) at the free area's
 * middle across and [172] px below its top (on the phone layout the camera's
 * view is the free area, `viewOf(b)`). Where the map's edge stops it, the
 * ring is kept inside the free area as far as the edge allows (today's fit).
 * Null when the camera is there already.
 */
export function wheelGlideTarget(cam: Camera, at: Point, b: Bounds): Camera | null {
  const view = viewOf(b);
  const c = viewCenter(b);
  const want = { x: view.x + view.w / 2, y: view.y + P.targetTop };
  const raw = {
    zoom: cam.zoom,
    x: at.x - (want.x - c.x) / cam.zoom,
    y: at.y - (want.y - c.y) / cam.zoom,
  };
  let next = clampCamera(raw, b);
  if (next.x !== raw.x || next.y !== raw.y) {
    const out = P.radius + P.sizes.big / 2;
    const p = worldToStage(next, at, b);
    const fit = shiftInto(p, {
      left: view.x + out,
      right: view.x + view.w - out,
      top: view.y + out,
      bottom: view.y + view.h - out,
    });
    if (fit.dx || fit.dy) next = panBy(next, fit.dx, fit.dy, b);
  }
  const same = Math.abs(next.x - cam.x) < 0.01 && Math.abs(next.y - cam.y) < 0.01;
  return same ? null : next;
}
