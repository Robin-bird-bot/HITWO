/**
 * DONE and END in an online hike (87-online-co-op.md, sections 4.3, 4.5 and
 * 6), where the End phase button is: DONE says this player has finished
 * planning, who it waits for once pressed, and takes itself back when pressed
 * again. END, above it, ends the phase once every player has pressed it.
 * With nothing left to do, it's the big one at the bottom middle instead
 * (`data-ready`; BigDoneButton, 97-co-op-changes.md, section 3.1).
 */
import { useContext } from 'react';
import type { GameState } from '../../../engine';
import { EVERYONE_IS_SET, onlineReady } from '../../game/bigDone';
import { doneLook, freeHikers } from '../trail';
import { OnlineHikeContext } from './context';
import { meOf } from '../translate';
import styles from './onlineHike.module.css';

/** `Ellie hasn’t acted`, `2 hikers haven’t acted`, as the End button has it. */
function freeLine(state: GameState): string {
  const free = freeHikers(state);
  if (!free.length) return EVERYONE_IS_SET;
  return free.length === 1
    ? `${free[0]!.name} hasn’t acted`
    : `${free.length} hikers haven’t acted`;
}

export function DoneButtons({ state, onDone }: { state: GameState; onDone(): void }) {
  const online = useContext(OnlineHikeContext);
  const look = doneLook(state);
  const ended = !!state.coop?.end?.includes(meOf(state));
  const phase = state.phase.toUpperCase();
  return (
    <>
      <button
        type="button"
        className={styles.endAll}
        data-pressed={ended || undefined}
        disabled={ended || !!state.coop?.done?.includes(meOf(state))}
        data-sound="ui.endPhase"
        onClick={() => online?.onEnd()}
      >
        {`END ${phase}`}
      </button>
      <button
        type="button"
        className={styles.done}
        data-done-button=""
        data-pressed={look.pressed || undefined}
        data-ready={onlineReady(state) || undefined}
        aria-pressed={look.pressed}
        disabled={look.off}
        data-sound={look.pressed ? 'cancel' : 'ui.endPhase'}
        onClick={onDone}
      >
        <span className={styles.doneLabel}>{look.label}</span>
        {(look.sub || !look.pressed) && (
          <span className={styles.doneSub}>{look.sub ?? freeLine(state)}</span>
        )}
      </button>
    </>
  );
}
