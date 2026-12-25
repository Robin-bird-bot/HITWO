/**
 * Picture Puzzle's pieces and boards, drawn on small canvases
 * (94-practice-postcards-and-version.md, sections 3.1 to 3.3). The squares a
 * player grabs are PicturePuzzle.tsx's, over these. A canvas draws again only
 * when what's on it changes, so the clock costs nothing.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { cutOf } from '../../../minigames/picturePuzzle/logic';
import { BOARD_PX, cutPiece, edgeAt, marginOf, outlineOf, PX } from './jigsaw';
import type { SpriteOf } from './useJigsaw';
import styles from './PicturePuzzle.module.css';

/** The grid's lines, and an empty cell's outline at Tiers I and II. */
const LINE = '#839466';
const OUTLINE = '#6e8050';
/** The shadow under a piece in hand, and how far it falls (pixels). */
const SHADOW = 'rgba(17, 26, 16, 0.43)';
const FALLS = { x: 5, y: 7 };

/** One piece: on a pile, or in a hand (`lifted`, with its shape's shadow). Its square is at its parent's corner. */
export function PieceArt({
  id,
  grid,
  sprite,
  lifted = false,
}: {
  id: number;
  grid: number;
  sprite: SpriteOf;
  lifted?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const margin = marginOf(grid);
  const size = Math.ceil(BOARD_PX / grid) + 2 * margin + (lifted ? FALLS.y : 0);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    const art = sprite(id);
    if (!art) return;
    if (lifted) {
      ctx.drawImage(art, FALLS.x, FALLS.y);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = SHADOW;
      ctx.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.drawImage(art, 0, 0);
  }, [id, sprite, size, lifted]);
  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={styles.art}
      style={{ left: -margin / PX, top: -margin / PX, width: size / PX, height: size / PX }}
      aria-hidden="true"
    />
  );
}

/** Pixels round the board for a tab that sticks out of it (a piece in the wrong cell). */
const ROUND = 20;
const BOARD_STYLE: CSSProperties = {
  left: -ROUND / PX,
  top: -ROUND / PX,
  width: (BOARD_PX + 2 * ROUND) / PX,
  height: (BOARD_PX + 2 * ROUND) / PX,
};

/** A hiker's picture: its cells, the pieces in them, and (Tiers I and II) the outline of what goes in the empty ones. */
export function BoardArt({
  cells,
  grid,
  cut,
  outlines,
  sprite,
}: {
  /** The piece in each cell; null for an empty one, or one whose piece is in someone's hand. As text, so the board only draws again when it changes. */
  cells: string;
  grid: number;
  cut: number;
  outlines: boolean;
  sprite: SpriteOf;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const ids = JSON.parse(cells) as (number | null)[];
    ctx.clearRect(0, 0, BOARD_PX + 2 * ROUND, BOARD_PX + 2 * ROUND);
    ctx.fillStyle = LINE;
    for (let i = 1; i < grid; i++) {
      ctx.fillRect(ROUND + edgeAt(grid, i), ROUND, 1, BOARD_PX);
      ctx.fillRect(ROUND, ROUND + edgeAt(grid, i), BOARD_PX, 1);
    }
    const margin = marginOf(grid);
    if (outlines) {
      ctx.fillStyle = OUTLINE;
      ids.forEach((id, cell) => {
        if (id !== null) return;
        const piece = cutPiece(grid, cell, cutOf(cut, grid, cell));
        outlineOf(piece).forEach((on, k) => {
          if (!on) return;
          const x = k % piece.width;
          const y = Math.floor(k / piece.width);
          ctx.fillRect(ROUND + piece.x - margin + x, ROUND + piece.y - margin + y, 1, 1);
        });
      });
    }
    ids.forEach((id, cell) => {
      const art = id === null ? null : sprite(id);
      if (!art) return;
      ctx.drawImage(
        art,
        ROUND + edgeAt(grid, cell % grid) - margin,
        ROUND + edgeAt(grid, Math.floor(cell / grid)) - margin,
      );
    });
  }, [cells, grid, cut, outlines, sprite]);
  return (
    <canvas
      ref={ref}
      width={BOARD_PX + 2 * ROUND}
      height={BOARD_PX + 2 * ROUND}
      className={styles.art}
      style={BOARD_STYLE}
      aria-hidden="true"
    />
  );
}
