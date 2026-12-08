/**
 * Wearing hats (55-medium-fixes-caps-and-the-shop.md, section 17.1), saved
 * per pass in `pass.style.hats[hikerId] = { head?, face? }`. Owning a hat
 * lets any number of hikers wear it; variants never do. Pure: the pass store
 * saves the result (`passStore.setStyle`).
 */
import {
  canWearHats,
  HAT_BY_ID,
  hatCosmetic,
  isHatId,
  type HatId,
  type HatsWorn,
} from '../content/hats';
import type { PassStyle, TrailPass } from './passes';
import { owns } from './shop';

type HatPass = Pick<TrailPass, 'cosmetics' | 'style'>;

/** Does the pass own this hat? */
export const ownsHat = (pass: Pick<TrailPass, 'cosmetics'>, id: HatId): boolean =>
  owns(pass, hatCosmetic(id));

/**
 * What a hiker wears on this pass: only hats the pass owns, each in its own
 * place, and nothing on a variant. Null when nothing is on.
 */
export function hatsOn(pass: HatPass, hikerId: string): HatsWorn | null {
  if (!canWearHats(hikerId)) return null;
  const saved = pass.style.hats[hikerId];
  if (!saved) return null;
  const worn: HatsWorn = {};
  for (const slot of ['head', 'face'] as const) {
    const id = saved[slot];
    if (id && isHatId(id) && HAT_BY_ID.get(id)?.slot === slot && ownsHat(pass, id)) {
      worn[slot] = id;
    }
  }
  return worn.head || worn.face ? worn : null;
}

/** The style with a hiker wearing an owned hat in its place (replacing what was there). */
export function putOn(style: PassStyle, pass: HatPass, hikerId: string, id: HatId): PassStyle {
  const hat = HAT_BY_ID.get(id);
  if (!hat || !canWearHats(hikerId) || !ownsHat(pass, id)) return style;
  const now = style.hats[hikerId] ?? {};
  if (now[hat.slot] === id) return style;
  return { ...style, hats: { ...style.hats, [hikerId]: { ...now, [hat.slot]: id } } };
}

/** The style with a hat taken off a hiker (if they had it on). */
export function takeOff(style: PassStyle, hikerId: string, id: HatId): PassStyle {
  const hat = HAT_BY_ID.get(id);
  const now = style.hats[hikerId];
  if (!hat || now?.[hat.slot] !== id) return style;
  const rest: { head?: string; face?: string } = { ...now };
  delete rest[hat.slot];
  const hats = { ...style.hats };
  if (rest.head || rest.face) hats[hikerId] = rest;
  else delete hats[hikerId];
  return { ...style, hats };
}

/** Who has this hat on, in the order given (the shop's WEARING NOW). */
export const wearing = (pass: HatPass, id: HatId, hikerIds: readonly string[]): string[] =>
  hikerIds.filter((h) => {
    const on = hatsOn(pass, h);
    return on?.head === id || on?.face === id;
  });

/** Trying a hat on (never saved): what the hiker has on, with this hat in its place. */
export function tryOn(worn: HatsWorn | null, id: HatId): HatsWorn {
  const hat = HAT_BY_ID.get(id);
  return hat ? { ...worn, [hat.slot]: id } : { ...worn };
}
