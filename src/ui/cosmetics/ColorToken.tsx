/**
 * A hiker's map token as a shop's picture (56-custom-black-diamond-and-shop.md,
 * section 19.4): the portrait ringed in a player color, `edge` px wide, as
 * the map draws it at `size` px. An animated color moves round it (with the
 * shine on the gems, Gold, Holographic and Prismatic); a solid one is a
 * plain ring.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { PlayerRing } from './playerColorLook';
import styles from './ColorToken.module.css';

export function ColorToken({
  hikerId,
  colorId,
  size,
  edge,
  style,
}: {
  hikerId: string;
  colorId: PlayerColorId;
  size: number;
  edge: number;
  style?: CSSProperties;
}) {
  const c = playerColor(colorId);
  return (
    <span
      className={styles.token}
      data-token-color={c.id}
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 0 ${edge}px ${c.shade}, 0 ${edge * 2}px ${edge * 3}px rgba(0, 0, 0, 0.25)`,
        ...style,
      }}
    >
      <HikerPortrait
        hikerId={hikerId}
        art="list"
        className={styles.face}
        small={size < BALANCE.cardArt.portrait.minPx}
      />
      {c.look && (
        <PlayerRing
          colorId={c.id}
          width={edge}
          small={size < BALANCE.cosmetics.colors.shine.minPx}
        />
      )}
    </span>
  );
}
