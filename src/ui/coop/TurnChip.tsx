/**
 * The turn chip (72-pass-and-play.md, section 3.3; mock-up
 * docs/mockups/dec19b/coop-pc-trail.png): under the day pill, whose turn it
 * is in their color.
 */
import type { CSSProperties } from 'react';
import { playerColor } from '../../content/playerColors';
import { isOnline, playerAt, playerUp } from '../../engine/coop';
import type { GameState } from '../../engine';
import { TrailPlayers } from '../online/hike/TrailPlayers';
import { turnChip } from './coopWords';
import styles from './coopTrail.module.css';

function OnlinePlayers({ state, phone }: { state: GameState; phone: boolean }) {
  return (
    <div className={phone ? undefined : styles.onlinePlayers}>
      <TrailPlayers state={state} phone={phone} />
    </div>
  );
}

export function TurnChip({ state, phone = false }: { state: GameState; phone?: boolean }) {
  const c = state.coop;
  if (!c) return null;
  // Online (87, section 6): no turns, but what each player is doing.
  if (isOnline(state)) return <OnlinePlayers state={state} phone={phone} />;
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
