/**
 * Bigger pieces, lifted (64-touch-reworks.md, section 11; phone only), the
 * parts Pack It Up, Snagged Pack, Picture Puzzle and Cracked Pots share:
 *
 * - **Lifted:** while a finger drags a piece, it's drawn [30] screen px
 *   above the finger. In scene units that's 30 ÷ the phone layer's px a
 *   scene unit (about 19 units on an iPhone 15), and the piece snaps or drops
 *   where it's drawn, not under the finger.
 * - **Easier to pick:** a finger picks the piece whose shape it lands on;
 *   on no piece, the nearest within [12] screen px.
 *
 * The px a scene unit come from the phone layer's own layout (`phoneLayout`
 * of the screen, which the layer puts in its store), not from measuring an
 * element, so a game reads the same number the layer draws it at.
 */
import { useContext } from 'react';
import { BALANCE } from '../../../config/balance';
import { GAME, SCENE } from '../../../minigames/screen';
import { useDemoMode } from '../demo';
import { phoneLayout, type Box } from './layout';
import type { PhoneScreen } from './screen';
import { PhoneStoreContext } from './store';

const P = BALANCE.phone.touch.pieces;

/** Screen px a scene unit on the phone layer for this screen (1.55 on an iPhone 15). */
export function unitPxOf(screen: PhoneScreen): number {
  return phoneLayout(screen.width, screen.height, screen.safe).scale * (GAME.width / SCENE.width);
}

/** How far a dragged piece is drawn above the finger (scene units): [30] px ÷ px a unit. */
export const liftOf = (unitPx: number): number => (unitPx > 0 ? P.liftPx / unitPx : 0);

/** How far from a piece a finger still picks it (scene units): [12] px ÷ px a unit. */
export const pickReachOf = (unitPx: number): number => (unitPx > 0 ? P.pickPx / unitPx : 0);

/** What a game needs for its pieces on a phone. */
export interface PieceTouch {
  /** On the phone layer or in the phone pop-up's demo: the phone's look (bigger pieces). */
  look: boolean;
  /** A player's finger can drag: the phone layer, not the demo. Lift and pick only then. */
  on: boolean;
  /** Screen px a scene unit on the phone layer (0 on a computer). */
  unitPx: number;
  /** A dragged piece is drawn this far above the finger (scene units; 0 when not `on`). */
  lift: number;
  /** A finger on no piece picks the nearest within this (scene units; 0 when not `on`). */
  reach: number;
}

const OFF: PieceTouch = { look: false, on: false, unitPx: 0, lift: 0, reach: 0 };

/**
 * The lift and the pick for a game on the phone layer: the layer's px a
 * scene unit (the store's `unitPx`). Off on a computer; in the pop-up's demo
 * only the look (the bot doesn't use a finger).
 */
export function usePieceTouch(): PieceTouch {
  const store = useContext(PhoneStoreContext);
  const demo = useDemoMode();
  if (!store) return OFF;
  const unitPx = store.unitPx();
  const on = !store.demo && !demo;
  return {
    look: true,
    on,
    unitPx,
    lift: on ? liftOf(unitPx) : 0,
    reach: on ? pickReachOf(unitPx) : 0,
  };
}

/** How far a point is from a box (0 inside or on its edge). */
export function fromBox(p: { x: number; y: number }, b: Box): number {
  const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w));
  const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h));
  return Math.hypot(dx, dy);
}

/** A piece a finger could pick: its shape as boxes (its cells, a shard's pixels), topmost last. */
export interface PieceShape<T> {
  id: T;
  boxes: readonly Box[];
}

/**
 * The piece a finger at `p` picks: the topmost whose shape it lands on, or
 * else the nearest within `reach` (scene units). `box` is which of its boxes
 * (the cell it's held by). Null if none is that close.
 */
export function pickPiece<T>(
  p: { x: number; y: number },
  pieces: readonly PieceShape<T>[],
  reach: number,
): { id: T; box: number; far: number } | null {
  let best: { id: T; box: number; far: number } | null = null;
  // Topmost first: a later piece is drawn over an earlier one, so it wins a tie.
  for (let i = pieces.length - 1; i >= 0; i--) {
    const piece = pieces[i]!;
    for (let k = 0; k < piece.boxes.length; k++) {
      const far = fromBox(p, piece.boxes[k]!);
      if (far <= reach && (best === null || far < best.far)) best = { id: piece.id, box: k, far };
    }
    if (best !== null && best.far === 0) return best;
  }
  return best;
}
