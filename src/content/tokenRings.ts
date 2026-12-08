/**
 * Token rings (55-medium-fixes-caps-and-the-shop.md, section 16.1): a ring
 * drawn in code around each of the party's tokens on the map, outside the
 * hiker's own color. No ring is the default. Prices are in
 * `BALANCE.cosmetics.rings.price`; the ring's width and its motion's speed in
 * `BALANCE.cosmetics.rings.look`.
 *
 * Colors are CSS values. How each is drawn is in `ui/cosmetics/ringLook.ts`.
 */

export type TokenRingId = 'trailRope' | 'pineWreath' | 'campfire' | 'aurora';

/** How a ring moves: Campfire flickers, Aurora's colors drift round. Still under reduced motion. */
export type RingMotion = 'flicker' | 'shift';

export type TokenRing =
  | {
      id: 'trailRope';
      name: string;
      /** The rope, its twists' shadow and shine, and its edges. */
      colors: { rope: string; twist: string; shine: string; edge: string };
    }
  | {
      id: 'pineWreath';
      name: string;
      /** The bough under the needles, the needles (three greens) and the berries. */
      colors: { bough: string; needles: readonly string[]; berry: string; berryShine: string };
    }
  | {
      id: 'campfire';
      name: string;
      motion: 'flicker';
      /** The embers under the flames, the flames, their hearts and their glow. */
      colors: { ember: string; flame: string; heart: string; glow: string };
    }
  | {
      id: 'aurora';
      name: string;
      motion: 'shift';
      /** The colors round the ring, in order, and its glow. */
      colors: { bands: readonly string[]; glow: string };
    };

export const TOKEN_RINGS: readonly TokenRing[] = [
  {
    id: 'trailRope',
    name: 'Trail Rope',
    colors: { rope: '#d2ad6e', twist: '#8a6233', shine: '#f3dcaa', edge: '#5a3f1e' },
  },
  {
    id: 'pineWreath',
    name: 'Pine Wreath',
    colors: {
      bough: '#24452a',
      needles: ['#2f6a3a', '#3f8a4a', '#5aa865'],
      berry: '#d9443c',
      berryShine: '#ffb3a6',
    },
  },
  {
    id: 'campfire',
    name: 'Campfire',
    motion: 'flicker',
    colors: {
      ember: '#7a2a10',
      flame: '#ff7a24',
      heart: '#ffd257',
      glow: 'rgba(255, 140, 40, 0.75)',
    },
  },
  {
    id: 'aurora',
    name: 'Aurora',
    motion: 'shift',
    colors: {
      bands: ['#5bf2a8', '#38d3c9', '#4aa8ff', '#9a7bff', '#d77bff', '#7bf0c0'],
      glow: 'rgba(120, 240, 210, 0.7)',
    },
  },
];

export const TOKEN_RING_BY_ID: Readonly<Record<TokenRingId, TokenRing>> = Object.fromEntries(
  TOKEN_RINGS.map((r) => [r.id, r]),
) as Record<TokenRingId, TokenRing>;

export const isTokenRingId = (id: string): id is TokenRingId => id in TOKEN_RING_BY_ID;
