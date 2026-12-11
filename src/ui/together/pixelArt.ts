/**
 * Play Together's pixel icons (61-play-together-test.md, section 6.2),
 * painted on a grid like How are you playing?'s (`pixelGrid.ts`), from the
 * prototype (docs/mockups/dec11/tools/zzConnect.tsx).
 */
import { disc, fill, grid, line, put, rowsOf } from '../device/pixelGrid';

/** A tent with a flag, and a small fire beside it: hosting is setting up camp. */
export function paintTent(): string[] {
  const g = grid(60, 30);
  // The tent: an outlined triangle, faint inside, with a dark door.
  for (let y = 6; y <= 27; y++) {
    const half = Math.round((y - 6) * 0.95);
    for (let x = 24 - half; x <= 24 + half; x++) put(g, x, y, 'g');
    put(g, 24 - half, y, '#');
    put(g, 24 - half + 1, y, '#');
    put(g, 24 + half, y, '#');
    put(g, 24 + half - 1, y, '#');
  }
  fill(g, 2, 27, 46, 28, '#'); // the ground line under it
  for (let y = 16; y <= 26; y++) {
    const half = Math.round((y - 16) * 0.5);
    for (let x = 24 - half; x <= 24 + half; x++) put(g, x, y, 'd');
  }
  fill(g, 24, 0, 24, 6, '#'); // the pole
  fill(g, 25, 0, 30, 3, 'm'); // the flag
  // The fire: logs and a flame.
  line(g, 47, 28, 56, 25, '#');
  line(g, 47, 25, 56, 28, '#');
  disc(g, 51, 22, 2, 'm');
  fill(g, 51, 17, 51, 21, 'm');
  fill(g, 50, 19, 52, 23, 'm');
  put(g, 53, 18, 'm');
  put(g, 49, 20, 'm');
  return rowsOf(g);
}

/** A hiker with a pack and a stick, walking toward an arrow: joining is hiking over. */
export function paintHiker(): string[] {
  const g = grid(60, 30);
  disc(g, 20, 4, 3, '#'); // the head
  fill(g, 15, 1, 25, 1, '#'); // the hat brim
  fill(g, 18, 0, 22, 0, '#');
  fill(g, 17, 8, 23, 17, '#'); // the body
  fill(g, 11, 8, 16, 18, 'm'); // the pack
  fill(g, 11, 8, 16, 8, '#');
  fill(g, 11, 18, 16, 18, '#');
  fill(g, 11, 8, 11, 18, '#');
  // Legs in a stride.
  line(g, 18, 18, 14, 28, '#');
  line(g, 19, 18, 15, 28, '#');
  line(g, 22, 18, 26, 28, '#');
  line(g, 23, 18, 27, 28, '#');
  fill(g, 12, 28, 15, 28, '#');
  fill(g, 26, 28, 29, 28, '#');
  // An arm and the stick.
  line(g, 23, 10, 28, 14, '#');
  line(g, 29, 8, 31, 28, 'm');
  // The arrow, ahead.
  fill(g, 38, 13, 52, 16, 'g');
  for (let i = 0; i <= 7; i++) fill(g, 52 + i, 8 + i, 52 + i, 21 - i, 'g');
  fill(g, 38, 13, 52, 13, '#');
  fill(g, 38, 16, 52, 16, '#');
  fill(g, 38, 13, 38, 16, '#');
  for (let i = 0; i <= 7; i++) {
    put(g, 52 + i, 8 + i, '#');
    put(g, 52 + i, 21 - i, '#');
  }
  fill(g, 52, 8, 52, 13, '#');
  fill(g, 52, 16, 52, 21, '#');
  return rowsOf(g);
}

/** The small walking hiker by WAITING FOR PLAYER 2...: the hiker without the arrow. */
export const walkerOf = (hiker: readonly string[]): string[] => hiker.map((r) => r.slice(10, 34));
