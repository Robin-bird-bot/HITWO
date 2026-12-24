/**
 * The players bar on the trail (87-online-co-op.md, section 6), where pass and
 * play's turn chip goes: a chip per player with their color, their name and
 * PLANNING, DONE, READING or AWAY. Who has pressed END is marked, and the host
 * taps a waiting player's chip to nudge them (section 5.4).
 */
import { useContext, type CSSProperties } from 'react';
import { playerColor } from '../../../content/playerColors';
import type { GameState } from '../../../engine';
import { ColorSwatch } from '../../cosmetics/playerColorLook';
import { Icon } from '../../icons/Icon';
import { CHIP_STATE } from '../onlineWords';
import { playerChips, type PlayerChip } from '../trail';
import { OnlineHikeContext } from './context';
import styles from './onlineHike.module.css';

export function TrailPlayers({ state, phone = false }: { state: GameState; phone?: boolean }) {
  const online = useContext(OnlineHikeContext);
  const chips = playerChips(state, online?.away ?? []);
  if (!chips.length) return null;
  return (
    <div
      className={styles.players}
      data-phone={phone || undefined}
      data-many={chips.length > 2 || undefined}
      data-trail-players=""
      role="group"
      aria-label="Players"
    >
      {chips.map((c) => (
        <Chip
          key={c.player}
          chip={c}
          onPress={!c.me && c.state !== 'done' ? online?.onChip : undefined}
        />
      ))}
      {online?.secs !== null && online?.secs !== undefined && (
        <span className={styles.secs} data-low={online.secs <= 10 || undefined}>
          {online.secs} S
        </span>
      )}
    </div>
  );
}

function Chip({
  chip,
  onPress,
}: {
  chip: PlayerChip;
  onPress?: ((chip: PlayerChip) => void) | undefined;
}) {
  const inside = (
    <>
      <span className={styles.swatch}>
        <ColorSwatch colorId={chip.colorId} size={16} />
      </span>
      <span className={styles.chipName}>{chip.name.toUpperCase()}</span>
      <span className={styles.chipState}>{CHIP_STATE[chip.state]}</span>
      {chip.end && (
        <span className={styles.chipEnd} title="Pressed END">
          <Icon name="check" size={11} strokeWidth={4} />
          END
        </span>
      )}
    </>
  );
  const look = {
    className: styles.playerChip,
    style: { '--c': playerColor(chip.colorId).shade } as CSSProperties,
    'data-state': chip.state,
    'data-me': chip.me || undefined,
  };
  return onPress ? (
    <button
      type="button"
      {...look}
      data-sound="none"
      aria-label={`${chip.name}: ${CHIP_STATE[chip.state]}. Nudge them`}
      onClick={() => onPress(chip)}
    >
      {inside}
    </button>
  ) : (
    <span {...look}>{inside}</span>
  );
}
