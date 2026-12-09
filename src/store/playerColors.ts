/**
 * Player colors on a pass (56-custom-black-diamond-and-shop.md, sections
 * 19.3 and 19.4): the colors belong to the four spots, saved in
 * `pass.style.colors` (Player 1 to 4), and no two spots ever share one.
 * Owning a color is its cosmetic id (`color:pink`) in `pass.cosmetics`; the
 * four spots' own colors are everyone's. Pure: the pass store saves the
 * result (`passStore.setStyle`).
 */
import {
  colorCosmetic,
  DEFAULT_PLAYER_COLORS,
  isPlayerColorId,
  ownedByAll,
  PLAYER_COLORS,
  PLAYER_SPOTS,
  shadesOf,
  type PlayerColor,
  type PlayerColorId,
} from '../content/playerColors';
import type { PassStyle, TrailPass } from './passes';
import { owns } from './shop';

/** Does the pass own this color (the four spots' own are everyone's)? */
export const ownsColor = (pass: Pick<TrailPass, 'cosmetics'>, id: PlayerColorId): boolean =>
  ownedByAll(id) || owns(pass, colorCosmetic(id));

/** The colors a pass owns, in the shop's order. */
export const ownedColors = (pass: Pick<TrailPass, 'cosmetics'> | null | undefined): PlayerColor[] =>
  PLAYER_COLORS.filter((c) => (pass ? ownsColor(pass, c.id) : ownedByAll(c.id)));

/** Each spot's color on a pass; no pass: the four defaults. */
export const passColors = (
  pass: { style: Pick<PassStyle, 'colors'> } | null | undefined,
): PlayerColorId[] => [...(pass?.style.colors ?? DEFAULT_PLAYER_COLORS)];

/** Each spot's still shade on a pass (the Gallery, the menu map, lines and graphs). */
export const passShades = (pass: { style: Pick<PassStyle, 'colors'> } | null | undefined) =>
  shadesOf(passColors(pass));

/**
 * The spots' colors, read leniently: each a known color the pass owns, and
 * none twice. A spot left without one takes its own default (orange, blue,
 * yellow, purple), or the first default no other spot has.
 */
export function readColors(v: unknown, owned: (id: PlayerColorId) => boolean): PlayerColorId[] {
  const given = Array.isArray(v) ? v : [];
  const kept: (PlayerColorId | null)[] = [];
  for (let i = 0; i < PLAYER_SPOTS; i++) {
    const id: unknown = given[i];
    kept.push(isPlayerColorId(id) && owned(id) && !kept.includes(id) ? id : null);
  }
  const out: PlayerColorId[] = [];
  kept.forEach((id, i) => {
    if (id) {
      out.push(id);
      return;
    }
    const taken = (c: PlayerColorId) => out.includes(c) || kept.includes(c);
    const own = DEFAULT_PLAYER_COLORS[i]!;
    out.push(taken(own) ? (DEFAULT_PLAYER_COLORS.find((c) => !taken(c)) ?? own) : own);
  });
  return out;
}

/**
 * Spots' colors with `id` on `spot` (19.3): the spot that had it takes this
 * spot's old color, so no two share one. The same list when nothing changes.
 */
export function swapColor(
  colors: readonly PlayerColorId[],
  spot: number,
  id: PlayerColorId,
): readonly PlayerColorId[] {
  const was = colors[spot];
  if (was === undefined || was === id) return colors;
  return colors.map((c, i) => (i === spot ? id : c === id ? was : c));
}

/** The style with `id` on `spot`, swapping with the spot that had it; only an owned color. */
export function withSpotColor(
  style: PassStyle,
  pass: Pick<TrailPass, 'cosmetics'>,
  spot: number,
  id: PlayerColorId,
): PassStyle {
  if (!ownsColor(pass, id)) return style;
  const colors = swapColor(style.colors, spot, id);
  return colors === style.colors ? style : { ...style, colors: [...colors] };
}
