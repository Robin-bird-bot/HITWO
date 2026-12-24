/**
 * The turn card on the hike's phone layout (70-phone-hike.md, section 5):
 * top right, 236 × 76. The selected hiker's portrait in a party-color ring,
 * their name (shrunk to fit, down to 13), `MORNING TURN`, their bag `2/4` and
 * resources `7`, and a ‹ pull tab. A tap opens the bag drawer.
 *
 * - No hiker selected: `TAP A HIKER`. The selected hiker is out: their status.
 * - While the bag drawer is closed, the bag and resources numbers are where
 *   things fly to the bag land (TakeFly looks for `data-pack-of`).
 */
import { isOnline, playerAt, playerUp } from '../../engine/coop';
import { playerColor } from '../../content/playerColors';
import { useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { hikerColor } from '../../content/characters';
import { bagSlots, resourceCount, type GameState, type Hiker } from '../../engine';
import { useFit } from '../hikers/fitText';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import styles from './PhoneHike.module.css';

const T = BALANCE.phone.hike.turnCard;

const PHASE_TURN = {
  morning: 'MORNING TURN',
  afternoon: 'AFTERNOON TURN',
  night: 'NIGHT TURN',
} as const;

/** The card's second line for a hiker who isn't active (70-game-text.md). */
const OUT_LINE: Partial<Record<Hiker['status'], string>> = {
  passedOut: 'PASSED OUT',
  abandoned: 'LEFT',
  checkedIn: 'CHECKED IN',
};

export function TurnCard({
  state,
  hiker,
  bagOpen,
  onOpen,
}: {
  state: GameState;
  hiker: Hiker | null;
  /** The bag drawer is open: the drops land there, not here. */
  bagOpen: boolean;
  onOpen(): void;
}) {
  const name = useRef<HTMLElement>(null);
  useFit(name, hiker?.name ?? '', { mode: 'width', base: T.namePx, min: T.nameMinPx });
  if (!hiker) {
    return (
      <div className={`${styles.paper} ${styles.turnCard}`} data-empty>
        <span className={styles.turnEmpty}>TAP A HIKER</span>
      </div>
    );
  }
  const out = hiker.status !== 'active';
  // Pass and play's turns (72); online (87) there are none.
  const turns = isOnline(state) ? undefined : state.coop;
  const slots = bagSlots(state, hiker);
  // Where flown things land while the drawer is shut (TakeFly).
  const pack = (which: 'bag' | 'resources') =>
    bagOpen ? {} : { 'data-pack-of': hiker.id, 'data-pack': which };
  return (
    <button
      type="button"
      className={`${styles.paper} ${styles.turnCard}`}
      data-out={out || undefined}
      aria-label={`Open ${hiker.name}’s bag`}
      aria-expanded={bagOpen}
      style={{ '--c': hikerColor(hiker) } as CSSProperties}
      onClick={onOpen}
    >
      <span className={styles.turnPic}>
        <HikerPortrait art="list" hikerId={hiker.id} className={styles.turnFace} />
      </span>
      <span className={styles.turnText}>
        <span className={styles.turnNameBox}>
          <b ref={name} className={styles.turnName}>
            {hiker.name.toUpperCase()}
          </b>
        </span>
        <small
          className={styles.turnPhase}
          // Pass and play: the line is in the player's color (72, section 3.3).
          style={
            turns && !out
              ? { color: playerColor(playerAt(turns, playerUp(state)).colorId).shade }
              : undefined
          }
        >
          {out
            ? (OUT_LINE[hiker.status] ?? '')
            : turns
              ? // Pass and play: whose turn it is (72, section 3.3).
                `${playerAt(turns, playerUp(state)).name.toUpperCase()}’S TURN`
              : PHASE_TURN[state.phase]}
        </small>
        <span className={styles.turnMinis}>
          <span {...pack('bag')}>
            <Icon name="backpack" size={17} />
            {hiker.inventory.bag.length}/{slots.total}
          </span>
          <span {...pack('resources')}>
            <Icon name="package" size={17} />
            {resourceCount(hiker)}
          </span>
        </span>
      </span>
      <span className={styles.turnPull} aria-hidden="true">
        <Icon name="chevronDown" size={26} strokeWidth={2.6} />
      </span>
    </button>
  );
}
