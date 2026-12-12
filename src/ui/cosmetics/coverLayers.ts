/**
 * The animated pass covers' layers (62-posters-covers-and-colors.md, section
 * 4.2; `dec11-cover-layers-v2.json`, with the more epic Nightmare of
 * 63-phone-patch.md, section 17): each cover's layers, bottom to top, as
 * their classes. `CoverArt` draws each as a span with `cvL` and these, then
 * the strip; their pictures and motion are in `covers.css`.
 */
import type { AnimatedCoverId } from '../../content/passCovers';

export const COVER_LAYERS: Readonly<Record<AnimatedCoverId, readonly (readonly string[])[]>> = {
  aurora: [['s1'], ['s2'], ['c1'], ['c2'], ['rg']],
  galaxy: [['nb'], ['s1'], ['s2'], ['sh']],
  ocean: [['gl'], ['w1'], ['w2'], ['w3']],
  campfire: [['gw'], ['em'], ['em2'], ['f2'], ['f1']],
  snowfall: [['rg2'], ['s2'], ['rg'], ['s1']],
  lavaLamp: [
    ['b', 'b1'],
    ['b', 'b2'],
    ['b', 'b3'],
    ['b', 'b4'],
  ],
  golden: [['em'], ['sp'], ['gl']],
  prismatic: [['ln'], ['sp'], ['gl']],
  nightmare: [
    ['cl'],
    ['cl2'],
    ['ey'],
    ['fl'],
    ['cg'],
    ['er'],
    ['vo'],
    ['lv'],
    ['em'],
    ['rk'],
    ['fg'],
    ['vg'],
  ],
};
