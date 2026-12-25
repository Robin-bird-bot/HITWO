/**
 * The hike on the phone stage (70-phone-hike.md): its sizes as plain
 * functions of the stage's width (the phone stage is [440] tall, its width
 * the phone's: 868 on an iPhone 15).
 */
import { BALANCE } from '../../config/balance';
import type { GameState } from '../../engine';
import { isOnline } from '../../engine/coop';
import { partyInjuryRule } from '../../engine/injuries';
import {
  focusOn,
  HEX,
  viewOf,
  worldToStage,
  type Bounds,
  type Camera,
  type Point,
  type View,
} from '../map/mapLayout';

const H = BALANCE.phone.hike;

/**
 * The free area (section 8): the stage less the party strip, the top row and
 * the bottom row. The camera frames it (section 10), and the wheel opens in it.
 */
export function freeArea(stageWidth: number): View {
  const F = H.free;
  return { x: F.left, y: F.top, w: stageWidth - F.rightGap - F.left, h: F.bottom - F.top };
}

/**
 * A strip tile's height for `n` hikers (section 4): [68], or with more than
 * 4 (followers) the share of the strip's space, `min(68, (292 − 6 × (n − 1)) / n)`.
 */
export function stripTileHeight(n: number): number {
  const S = H.strip;
  const count = Math.max(1, n);
  return Math.min(S.tileHeight, (S.bottom - S.top - S.gap * (count - 1)) / count);
}

export interface StripLayout {
  /** Each tile's height, stage px. */
  tile: number;
  /** The portrait's square side: the tile's less [12] (so [56] at full size). */
  portrait: number;
  /** Too many to fit at [48]: the strip scrolls, its tiles that tall. */
  scrolls: boolean;
}

/** The strip for `n` hikers (section 4): the tiles' size, and whether it scrolls. */
export function stripLayout(n: number): StripLayout {
  const S = H.strip;
  const share = stripTileHeight(n);
  const scrolls = share < S.scrollUnder;
  const tile = scrolls ? S.scrollUnder : share;
  return { tile, portrait: Math.min(S.portrait, tile - S.portraitLess), scrolls };
}

/**
 * Where a tap on a strip tile glides the camera (section 4): nowhere (null)
 * while the hiker's tile is on screen, in the free area with half a tile of
 * room; else onto them at the same zoom, kept inside the map.
 */
export function stripGlideTarget(cam: Camera, at: Point, b: Bounds): Camera | null {
  const view = viewOf(b);
  const p = worldToStage(cam, at, b);
  const rx = (HEX.w / 2) * cam.zoom;
  const ry = (HEX.h / 2) * cam.zoom;
  const inside =
    p.x - rx >= view.x &&
    p.x + rx <= view.x + view.w &&
    p.y - ry >= view.y &&
    p.y + ry <= view.y + view.h;
  if (inside) return null;
  const next = focusOn(at, cam.zoom, b);
  return next.x === cam.x && next.y === cam.y ? null : next;
}

/** A box on the phone stage, stage px. */
export interface Slot {
  left: number;
  width: number;
}

/**
 * The bottom row across (section 3): the three map tools from left [124],
 * [70] apart; END at the right; the next step centred between them, up to
 * [300] wide.
 */
export function bottomRow(stageWidth: number): { tools: number[]; next: Slot; end: Slot } {
  const B = H.bottom;
  const tools = [0, 1, 2].map((i) => B.toolsLeft + i * B.toolsStep);
  const toolsRight = (tools.at(-1) ?? B.toolsLeft) + B.toolWidth;
  const endLeft = stageWidth - BALANCE.phone.layout.edgePx - B.endWidth;
  const room = endLeft - toolsRight - 2 * B.nextGap;
  const width = Math.max(0, Math.min(B.nextMaxWidth, room));
  const middle = (toolsRight + endLeft) / 2;
  return {
    tools,
    next: { left: middle - width / 2, width },
    end: { left: endLeft, width: B.endWidth },
  };
}

/**
 * The extra chips under the top row show (section 3): Black Diamond's party
 * injuries, Endless rows, the Perfection tracker, or a Trial's countdown
 * (today's chips near the day bar). The toasts then sit lower (top [104],
 * not [64]).
 */
export function extraChipsShow(state: GameState, tracker: boolean): boolean {
  return (
    tracker ||
    !!state.endless ||
    (partyInjuryRule(state)?.slots ?? 0) > 0 ||
    !!state.trials?.length ||
    // Pass and play's turn chip (72, section 3.3). Online the players' chips
    // sit under the turn card instead (87, section 6).
    (!!state.coop && !isOnline(state))
  );
}

/** The toasts' top on the phone layout (section 3): under the top row, or under the extra chips. */
export const toastTop = (extras: boolean): number =>
  extras ? H.top.toastUnderExtras : H.top.toastTop;

/**
 * The turn note's toast across (section 3): in the gap between the strip and the turn card,
 * which share its top. Centred under the top row it would cover the turn card, since the
 * note and ✕ CANCEL make a row about 470 wide; it wraps only when the gap is narrower.
 */
export function toastSpan(stageWidth: number): { center: number; maxWidth: number } {
  const left = H.free.left;
  const right = stageWidth - BALANCE.phone.layout.edgePx * 2 - H.turnCard.width;
  return { center: (left + right) / 2, maxWidth: Math.max(0, right - left) };
}
