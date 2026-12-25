/**
 * Who's still reading a party window (87-online-co-op.md, section 4.7): a
 * chip of color per player, which goes dim when they press CONTINUE, and who
 * the window still waits for. It sits over every window, so each one needn't
 * draw its own.
 */
import type { CSSProperties } from 'react';
import { playerColor, type PlayerColorId } from '../../../content/playerColors';
import { ColorSwatch } from '../../cosmetics/playerColorLook';
import { arePracticing, stillWaitingFor } from '../onlineWords';
import styles from './onlineHike.module.css';

export interface ReadyChip {
  name: string;
  colorId: PlayerColorId;
  /** They've pressed it. */
  ready: boolean;
  me: boolean;
  /** They're practicing the minigame first (94, section 2.5). */
  practicing?: boolean;
}

export function ReadyStrip({
  chips,
  phone = false,
  inGame = false,
  station = false,
}: {
  chips: ReadyChip[];
  phone?: boolean;
  /** Over a minigame: nothing of the trail is under it. */
  inGame?: boolean;
  /** At the Ranger Station: under REST & GO, clear of the packs. */
  station?: boolean;
}) {
  if (chips.length < 2) return null;
  // Named once this player has pressed: until then it's them it waits for.
  const mine = chips.find((c) => c.me)?.ready;
  const names = chips.filter((c) => !c.ready && !c.me && !c.practicing).map((c) => c.name);
  const practicing = chips.filter((c) => c.practicing && !c.me).map((c) => c.name);
  return (
    <div
      className={styles.strip}
      role="status"
      data-ready-strip=""
      data-phone={phone || undefined}
      // This player is back on the trail while the others read: above the map tools.
      data-raised={(mine && !inGame && !station) || undefined}
      data-station={station || undefined}
    >
      {chips.map((c) => (
        <span
          key={c.name}
          className={styles.stripChip}
          style={{ '--c': playerColor(c.colorId).shade } as CSSProperties}
          data-ready={c.ready || undefined}
          title={c.name}
        >
          <ColorSwatch colorId={c.colorId} size={14} />
          {c.name.toUpperCase()}
        </span>
      ))}
      {practicing.length > 0 && (
        <span className={styles.stripPractice}>{arePracticing(practicing)}</span>
      )}
      {mine && names.length > 0 && (
        <span className={styles.stripLine}>{stillWaitingFor(names)}</span>
      )}
    </div>
  );
}
