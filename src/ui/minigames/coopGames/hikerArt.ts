/** A hiker in a co-op game that's drawn on a canvas: 12 × 12, in their own color. */
import { g } from '../../../minigames/greens';
import { mixHex } from '../../../minigames/hikerColor';
import { SKIN } from '../shell/pixelSprites';
import { paintArt, px, type Paint } from './pixelCanvas';

const HIKER = [
  '....KKKK....',
  '...KHHHHK...',
  '..KKKKKKKK..',
  '...KSSSSK...',
  '...KSKKSK...',
  '..KCCCCCCK..',
  '.KCCCCCCCCK.',
  '.KCDCCCCDCK.',
  '..KCCCCCCK..',
  '...KPKKPK...',
  '...KPK.KPK..',
  '...KK...KK..',
];
const BLACK = '#000000';

export function drawHiker(c: Paint, x: number, y: number, color: string): void {
  px(c, x + 3, y + 11, 6, 1, 'rgba(17, 26, 16, 0.35)');
  paintArt(
    c,
    HIKER,
    {
      K: g(1),
      H: mixHex(color, BLACK, 0.35),
      C: color,
      D: mixHex(color, BLACK, 0.2),
      S: SKIN,
      P: g(2),
    },
    x,
    y,
  );
}

/** An arrow over this player's own hiker: 12 wide, its point at `y`. */
export function drawYou(c: Paint, x: number, y: number, color: string): void {
  px(c, x + 3, y - 5, 6, 2, g(1));
  px(c, x + 4, y - 3, 4, 1, g(1));
  px(c, x + 5, y - 2, 2, 1, g(1));
  px(c, x + 4, y - 5, 4, 1, color);
  px(c, x + 5, y - 4, 2, 1, color);
}
