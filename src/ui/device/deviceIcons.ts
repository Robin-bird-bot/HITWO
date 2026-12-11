/**
 * How are you playing?'s pixel icons (62-posters-covers-and-colors.md,
 * section 3): a laptop with a mouse, and a phone held sideways with two
 * sticks and a button, each with a little mountain scene on its screen.
 * Painted from shapes on a grid (`pixelGrid.ts`) as the prototype paints
 * them (docs/mockups/dec11/tools/zzPick.tsx), and drawn by `PixelIcon`.
 */
import { box, disc, fill, grid, peaks, ring, rowsOf } from './pixelGrid';

/** The laptop (58 × 27): the lid with its screen, the deck, and the mouse to its right. */
export function paintLaptop(): string[] {
  const g = grid(58, 27);
  fill(g, 10, 2, 37, 19, 'g'); // the screen
  disc(g, 31, 6, 2, 'w'); // the sun
  peaks(
    g,
    10,
    37,
    19,
    [
      [17, 9],
      [27, 12],
      [36, 14],
    ],
    'm',
  );
  box(g, 8, 0, 39, 21, 2, '#', 2); // the lid
  fill(g, 3, 23, 44, 24, 'g'); // the deck
  box(g, 1, 22, 46, 25, 1, '#', 1);
  fill(g, 20, 22, 27, 22, 'g'); // the notch
  // The mouse, its buttons split down the middle.
  fill(g, 50, 13, 56, 25, 'g');
  box(g, 49, 12, 57, 26, 1, '#', 3);
  fill(g, 53, 13, 53, 17, '#');
  fill(g, 50, 18, 56, 18, '#');
  return rowsOf(g);
}

/** The phone held sideways (54 × 30): the game in the middle, a stick each side and a button. */
export function paintPhone(): string[] {
  const g = grid(54, 30);
  fill(g, 3, 3, 50, 26, 'o'); // the screen
  fill(g, 15, 4, 38, 25, 'g'); // the game in the middle
  disc(g, 33, 8, 2, 'w');
  peaks(
    g,
    15,
    38,
    25,
    [
      [21, 12],
      [31, 15],
    ],
    'm',
  );
  box(g, 15, 4, 38, 25, 1, '#');
  fill(g, 5, 6, 6, 12, '#'); // the island
  ring(g, 10, 20, 3, '#'); // the left stick
  disc(g, 11, 19, 1, 'w');
  disc(g, 44, 9, 2, '#'); // a button
  ring(g, 44, 20, 3, '#'); // the right stick
  disc(g, 43, 21, 1, 'w');
  box(g, 0, 0, 53, 29, 2, '#', 3); // the case
  return rowsOf(g);
}

/** Painted once. */
export const LAPTOP_PIXELS: readonly string[] = paintLaptop();
export const PHONE_PIXELS: readonly string[] = paintPhone();
