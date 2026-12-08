/**
 * Crafting table skins as the benches draw them (55-medium-fixes-caps-and-the-shop.md,
 * section 19): which skin a pass has on, its surface's file, and its look as
 * CSS custom properties for the bench and its slots. Crafting doesn't change.
 */
import type { CSSProperties } from 'react';
import { asset } from '../../config/assets';
import {
  DEFAULT_TABLE_SKIN,
  isTableSkinId,
  TABLE_SKIN_BY_ID,
  type TableSkin,
} from '../../content/tableSkins';
import { equippedKey, type Styled } from './equip';

/** The skin a pass has on: a bought one, or the Classic Workbench. */
export function equippedTableSkin(pass: Styled | null | undefined): TableSkin {
  const key = equippedKey(pass, 'table');
  return TABLE_SKIN_BY_ID[key && isTableSkinId(key) ? key : DEFAULT_TABLE_SKIN];
}

/** The skin's surface art. */
export const benchArt = (skin: TableSkin): string => asset(skin.art);

/** A slot's shadows: its depth, the ring round its edge, and a glow. */
export const slotShadow = (skin: TableSkin): string =>
  [
    skin.slot.depth,
    `inset 0 0 0 2px ${skin.slot.ring}`,
    skin.slot.glow && `0 0 12px ${skin.slot.glow}`,
  ]
    .filter(Boolean)
    .join(', ');

/**
 * The skin's look for a bench's CSS: `--slot-fill`, `--slot-shadow`,
 * `--slot-img` (a resource's shadow or glow), `--bench-ink`,
 * `--bench-ink-shadow`, `--bench-arrow` and `--bench-well`.
 */
export function benchVars(skin: TableSkin): CSSProperties {
  return {
    '--slot-fill': skin.slot.fill,
    '--slot-shadow': slotShadow(skin),
    '--slot-ring': skin.slot.ring,
    '--slot-img': skin.glow
      ? `drop-shadow(0 0 6px ${skin.glow})`
      : 'drop-shadow(0 3px 2px rgba(0, 0, 0, 0.4))',
    '--bench-ink': skin.ink.text,
    '--bench-ink-shadow': skin.ink.shadow,
    '--bench-arrow': skin.ink.arrow,
    '--bench-well': skin.ink.well,
  } as CSSProperties;
}
