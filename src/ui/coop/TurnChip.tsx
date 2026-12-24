/**
 * The turn chip (72-pass-and-play.md, section 3.3; mock-up
 * docs/mockups/dec19b/coop-pc-trail.png): under the day pill, whose turn it
 * is in their color.
 */
import type { CSSProperties } from 'react';
import { playerColor } from '../../content/playerColors';
import { isOnline, playerAt, playerUp } from '../../engine/coop';
import type { GameState } from '../../engine';
import { turnChip } from './coopWords';
import styles from './coopTrail.module.css';

export function TurnChip({ state, phone = false }: { state: GameState; phone?: boolean }) {
  const c = state.coop;
  // Online (87): no turns.
  if (!c || isOnline(state)) return null;
  const color = playerColor(playerAt(c, playerUp(state)).colorId);
  return (
    <div
      className={styles.turnChip}
      data-phone={phone || undefined}
      data-turn-chip=""
      role="status"
      style={
        {
          '--c': color.shade,
          '--ink': color.light ? '#2b2520' : '#ffffff',
        } as CSSProperties
      }
    >
      {turnChip(state)}
    </div>
  );
}
