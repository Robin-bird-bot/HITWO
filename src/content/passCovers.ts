/**
 * Pass covers (55-medium-fixes-caps-and-the-shop.md, section 16.1): the top
 * of the trail pass on Who's Hiking? and the menu's pass chip, drawn in code.
 * Today's (the pass's own color) is the default. Prices are in
 * `BALANCE.cosmetics.covers.price`.
 *
 * Colors are CSS values; `pass` in a cover means the pass's own color. How
 * each is drawn is in `ui/cosmetics/coverLook.ts`.
 */

export type PassCoverId = 'rangerStripes' | 'topoMap' | 'nightSky' | 'sunset';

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
    };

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
];

export const PASS_COVER_BY_ID: Readonly<Record<PassCoverId, PassCover>> = Object.fromEntries(
  PASS_COVERS.map((c) => [c.id, c]),
) as Record<PassCoverId, PassCover>;

export const isPassCoverId = (id: string): id is PassCoverId => id in PASS_COVER_BY_ID;
