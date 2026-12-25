/** Picture Puzzle's jigsaw pieces as pixels (94-practice-postcards-and-version.md, section 3.1). */
import { describe, expect, it } from 'vitest';
import { cutOf, type Grid } from '../../../minigames/picturePuzzle/logic';
import { BOARD_PX, cutPiece, edgeAt, marginOf, outlineOf } from './jigsaw';

const GRIDS: readonly Grid[] = [4, 5, 6, 7];

/** How many pieces cover each pixel of a picture. */
function cover(grid: Grid, cut: number): Uint8Array {
  const board = new Uint8Array(BOARD_PX * BOARD_PX);
  for (let cell = 0; cell < grid * grid; cell++) {
    const p = cutPiece(grid, cell, cutOf(cut, grid, cell));
    p.mask.forEach((on, k) => {
      if (!on) return;
      const x = p.x - p.margin + (k % p.width);
      const y = p.y - p.margin + Math.floor(k / p.width);
      // Flat sides: nothing past the picture.
      expect(x >= 0 && y >= 0 && x < BOARD_PX && y < BOARD_PX).toBe(true);
      board[y * BOARD_PX + x]!++;
    });
  }
  return board;
}

describe('the pieces’ shapes', () => {
  it('placed, they cover the picture exactly: no gap and no overlap, whatever the grid', () => {
    for (const grid of GRIDS)
      for (const cut of [1, 77]) {
        const board = cover(grid, cut);
        expect([grid, board.every((n) => n === 1)]).toEqual([grid, true]);
      }
  });

  it('cells meet on whole pixels and fill the board', () => {
    for (const grid of GRIDS) {
      expect(edgeAt(grid, 0)).toBe(0);
      expect(edgeAt(grid, grid)).toBe(BOARD_PX);
      for (let i = 0; i < grid; i++) {
        const w = edgeAt(grid, i + 1) - edgeAt(grid, i);
        expect(Math.abs(w - BOARD_PX / grid)).toBeLessThan(1);
      }
    }
  });

  it('a tab reaches about a third of a cell past its square, inside the margin', () => {
    for (const grid of GRIDS) {
      const p = cutPiece(grid, grid + 1, ['tab', 'hole', 'tab', 'hole']);
      const rows = p.mask.reduce<number[]>((all, on, k) => {
        if (on) all.push(Math.floor(k / p.width));
        return all;
      }, []);
      const past = p.margin - Math.min(...rows);
      expect(past).toBeLessThanOrEqual(marginOf(grid));
      expect(past / (BOARD_PX / grid)).toBeGreaterThan(0.28);
      expect(past / (BOARD_PX / grid)).toBeLessThan(0.37);
    }
  });

  it('the outline is the piece’s own outermost pixels', () => {
    const p = cutPiece(4, 5, cutOf(3, 4, 5));
    const line = outlineOf(p);
    expect(line.some((on) => on === 1)).toBe(true);
    line.forEach((on, k) => {
      if (on) expect(p.mask[k]).toBe(1);
    });
    const [mine, drawn] = [p.mask, line].map((m) => m.reduce((n, on) => n + on, 0));
    expect(drawn! / mine!).toBeLessThan(0.2);
  });
});
