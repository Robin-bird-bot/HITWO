/**
 * Pass covers (55-medium-fixes-caps-and-the-shop.md, section 16.1): the top
 * of the trail pass on Who's Hiking? and the menu's pass chip, drawn in code.
 * Today's (the pass's own color) is the default. Prices are in
 * `BALANCE.cosmetics.covers.price`.
 *
 * Colors are CSS values; `pass` in a cover means the pass's own color. How
 * each is drawn is in `ui/cosmetics/coverLook.ts`.
 *
 * The nine after Sunset move (62-posters-covers-and-colors.md, section 4):
 * each is a box of layers behind the words (`ui/cosmetics/CoverArt.tsx`).
 * Golden, Prismatic and Nightmare are earned before they can be bought
 * (section 4.3).
 */
import type { ShopUnlockId } from './unlocks';

/** The covers that move (62, section 4.1), in the shop's order. */
export type AnimatedCoverId =
  | 'aurora'
  | 'galaxy'
  | 'ocean'
  | 'campfire'
  | 'snowfall'
  | 'lavaLamp'
  | 'golden'
  | 'prismatic'
  | 'nightmare';

export type PassCoverId = 'rangerStripes' | 'topoMap' | 'nightSky' | 'sunset' | AnimatedCoverId;

/** A cover that moves: a box of layers (62, section 4.2) over a plain dark fill. */
export interface AnimatedCover {
  id: AnimatedCoverId;
  name: string;
  animated: true;
  /** Earned before it can be bought (62, section 4.3): what the pass must unlock. */
  unlock?: ShopUnlockId;
}

export type PassCover =
  | {
      id: 'rangerStripes';
      name: string;
      /** Two greens in wide diagonal stripes, a khaki pinstripe, and the pass's color along the bottom. */
      colors: { dark: string; light: string; pin: string };
    }
  | {
      id: 'topoMap';
      name: string;
      /** The pass's color with contour lines over it. */
      colors: { lines: string; index: string };
    }
  | {
      id: 'nightSky';
      name: string;
      /** A night sky with stars and a crescent moon, and the pass's color along the bottom. */
      colors: { top: string; bottom: string; star: string; moon: string };
    }
  | {
      id: 'sunset';
      name: string;
      /** Sunset bands (top first), a low sun and a ridge. */
      colors: { bands: readonly string[]; sun: string; ridge: string };
    }
  | AnimatedCover;

export const PASS_COVERS: readonly PassCover[] = [
  {
    id: 'rangerStripes',
    name: 'Ranger Stripes',
    colors: { dark: '#2d5638', light: '#3d6e48', pin: '#d8c48e' },
  },
  {
    id: 'topoMap',
    name: 'Topo Map',
    colors: { lines: 'rgba(255, 246, 228, 0.3)', index: 'rgba(255, 246, 228, 0.55)' },
  },
  {
    id: 'nightSky',
    name: 'Night Sky',
    colors: { top: '#0d1430', bottom: '#2a3768', star: '#fff6e4', moon: '#fbe7a8' },
  },
  {
    id: 'sunset',
    name: 'Sunset',
    colors: {
      bands: ['#4e3477', '#9a4a8e', '#ec5f72', '#ff9a5a', '#ffd36e'],
      sun: '#fff0b8',
      ridge: '#2e1f45',
    },
  },
  // The nine that move (62, section 4.1); the last three are earned first (4.3).
  { id: 'aurora', name: 'Aurora', animated: true },
  { id: 'galaxy', name: 'Galaxy', animated: true },
  { id: 'ocean', name: 'Ocean', animated: true },
  { id: 'campfire', name: 'Campfire', animated: true },
  { id: 'snowfall', name: 'Snowfall', animated: true },
  { id: 'lavaLamp', name: 'Lava Lamp', animated: true },
  { id: 'golden', name: 'Golden', animated: true, unlock: 'goldenCover' },
  { id: 'prismatic', name: 'Prismatic', animated: true, unlock: 'prismaticCover' },
  { id: 'nightmare', name: 'Nightmare', animated: true, unlock: 'nightmareCover' },
];

export const PASS_COVER_BY_ID: Readonly<Record<PassCoverId, PassCover>> = Object.fromEntries(
  PASS_COVERS.map((c) => [c.id, c]),
) as Record<PassCoverId, PassCover>;

/** A known cover id (an unknown one, from a newer save, is today's cover). */
export const isPassCoverId = (id: string): id is PassCoverId => Object.hasOwn(PASS_COVER_BY_ID, id);

/** Does this cover move (62, section 4.2)? */
export const isAnimatedCover = (c: PassCover): c is AnimatedCover => 'animated' in c;

/** The cover a shop unlock opens, if it's one (62, section 4.3). */
export const coverOfUnlock = (id: string): AnimatedCover | undefined =>
  PASS_COVERS.find((c): c is AnimatedCover => isAnimatedCover(c) && c.unlock === id);
