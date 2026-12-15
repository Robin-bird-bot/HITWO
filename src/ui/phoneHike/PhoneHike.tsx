/**
 * The hike laid out for a phone (70-phone-hike.md): what the phone stage
 * shows in place of the computer's HUD (the top bar, the party frames, the
 * turn panel, the side rail, the map tools and the trail log).
 *
 * STUB (the foundation): for now only the ☰ menu (today's MenuButton, at
 * right 8, top 8) and END (today's EndButton, with SLEEP ALL above it at
 * night, at right 8, top 376). The party strip, the top row, the turn card,
 * the map tools and the drawers come next; the props for them are already
 * here (`props.ts`).
 */
import { MenuButton } from '../panels/TopBar';
import { EndButton } from '../panels/TurnPanel';
import type { PhoneHikeProps } from './props';
import styles from './PhoneHike.module.css';

export function PhoneHike({ state, menu, turn }: PhoneHikeProps) {
  return (
    <div className={styles.hud}>
      <MenuButton {...menu} phone />
      <div className={styles.end}>
        <EndButton
          state={state}
          onEndPhase={turn.onEndPhase}
          {...(turn.onFree ? { onDispatch: turn.onFree } : {})}
        />
      </div>
    </div>
  );
}
