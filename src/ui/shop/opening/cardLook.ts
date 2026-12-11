/**
 * A card's glow and rims as it floats in a pack opening (55-medium-fixes-
 * caps-and-the-shop.md, section 14.1), and their Lighter look
 * (63-phone-patch.md, section 3).
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { RARITY_COLORS } from '../../../content/packs';
import type { PackCard } from '../../../store/packOpening';

const O = BALANCE.ui.shop.opening;

/** A rarity's edge glow on the card's outline (14.1): none for Common. */
function rimOf(rarity: PackCard['rarity']): string {
  const g = O.glow[rarity];
  if (!g) return 'none';
  const c = RARITY_COLORS[rarity];
  const rim = `drop-shadow(0 0 ${g.rim * 0.5}px ${c}) drop-shadow(0 0 ${g.rim}px ${c})`;
  return rarity === 'legendary' ? `${rim} drop-shadow(0 0 ${g.rim * 1.6}px ${c})` : rim;
}

/**
 * A card's glow behind it and its faces' rims (14.1). On a computer, a
 * blurred gradient and drop-shadow rims. With Lighter effects (63, section 3)
 * no filters: no rims, and the glow its own softer gradient in the rarity's
 * color (`--glow`, in the CSS), which only changes opacity.
 */
export function cardLook(
  rarity: PackCard['rarity'],
  light: boolean,
): { glow: CSSProperties | null; back?: CSSProperties; front?: CSSProperties } {
  const g = O.glow[rarity];
  const color = RARITY_COLORS[rarity];
  const glow = g
    ? ({
        left: `${-30 * g.spread}%`,
        top: `${-22 * g.spread}%`,
        width: `${100 + 60 * g.spread}%`,
        height: `${100 + 44 * g.spread}%`,
        ...(light
          ? { '--glow': color }
          : {
              filter: `blur(${g.blur}px)`,
              background: `radial-gradient(circle, ${color}, transparent 65%)`,
            }),
      } as CSSProperties)
    : null;
  if (light) return { glow };
  const rim = rimOf(rarity);
  return { glow, back: { filter: O.glowBeforeTurn ? rim : 'none' }, front: { filter: rim } };
}
