/**
 * The turn chip (72-pass-and-play.md, section 3.3; mock-up
 * docs/mockups/dec19b/coop-pc-trail.png): under the day pill, whose turn it
 * is in their color. Chosen names the hiker who's up.
 */
import type { CSSProperties } from 'react';
import { playerColor } from '../../content/playerColors';
import { playerUp } from '../../engine/coop';
import type { GameState } from '../../engine';
import { turnChip } from './coopWords';
import styles from './coopTrail.module.css';

export function TurnChip({ state, phone = false }: { state: GameState; phone?: boolean }) {
  const c = state.coop;
  if (!c) return null;
  const color = playerColor(c.players[playerUp(state)].colorId);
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
