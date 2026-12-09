/**
 * Which looks a pass has on (55-medium-fixes-caps-and-the-shop.md, section
 * 16): each is saved in `pass.style` by its cosmetic id (`flag:jollyRoger`,
 * `table:futuristic`, …). An unset field, or a look the pass doesn't own,
 * means the default: Party Color, Classic Workbench, Trail Green and
 * today's cover. Player colors are kept per spot (`playerColorLook.ts`). Defaults aren't in `pass.cosmetics`.
 */
import type { PassStyle } from '../../store/passes';
import { owns } from '../../store/shop';

/** The kinds of look a pass equips one of. */
export type LookKind = 'flag' | 'table' | 'device' | 'cover';

/** What these helpers need of a pass. */
export interface Styled {
  style: PassStyle;
  cosmetics: readonly string[];
}

/** A look's cosmetic id: `flag:jollyRoger`. */
export const lookId = (kind: LookKind, key: string): string => `${kind}:${key}`;

/** The key of the look of this kind the pass has on, or undefined for the default. */
export function equippedKey(pass: Styled | null | undefined, kind: LookKind): string | undefined {
  const id = pass?.style[kind];
  if (!pass || !id || !id.startsWith(`${kind}:`) || !owns(pass, id)) return undefined;
  return id.slice(kind.length + 1);
}

/** The style with a look of this kind on (a key), or the default (undefined). */
export function withEquipped(style: PassStyle, kind: LookKind, key: string | undefined): PassStyle {
  const next = { ...style };
  if (key === undefined) delete next[kind];
  else next[kind] = lookId(kind, key);
  return next;
}

/** The pass as if it wore this look (a shop's preview): owned and on, or the default. */
export function wearing<P extends Styled>(pass: P, kind: LookKind, key: string | undefined): P {
  const id = key === undefined ? undefined : lookId(kind, key);
  return {
    ...pass,
    cosmetics: id && !pass.cosmetics.includes(id) ? [...pass.cosmetics, id] : pass.cosmetics,
    style: withEquipped(pass.style, kind, key),
  } as P;
}
