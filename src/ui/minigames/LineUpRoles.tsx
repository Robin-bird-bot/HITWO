/**
 * Line up's box for Abandoned Ranger Station online
 * (docs/design/96-online-movement-games.md, section 3.1;
 * docs/mockups/dec25/96-station-lineup.png): a row for each player, with
 * STATION or CAMERAS. Each picks their own, everyone sees it, and at most one
 * is on the cameras: a second one is told who is, for a moment.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { camerasSeat, roleOf, type MgFrame, type MgRole } from '../../net/mg';
import ui from './gpsUi.module.css';
import styles from './LineUpRoles.module.css';

/** Player-facing words (95-96-game-text.md, The Abandoned Ranger Station). */
const ROLE_WORDS = {
  ask: 'WHO GOES IN?',
  line: 'ONE PLAYER CAN WATCH THE CAMERAS.',
  station: 'STATION',
  cameras: 'CAMERAS',
  taken: (name: string) => `${name.toUpperCase()} IS ON THE CAMERAS`,
} as const;

const ROLES: readonly MgRole[] = ['station', 'cameras'];

export interface SharedRoles {
  /** Everyone with hikers in it, in seat order. */
  players: readonly { seat: number; name: string; color: string }[];
  /** This player's seat: the only row they can change. */
  me: number;
  roles: MgFrame['roles'];
  onPick(role: MgRole): void;
}

export function LineUpRoles({ players, me, roles, onPick }: SharedRoles) {
  // When this player last asked for the cameras: if someone else is on them, it says who.
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!asked) return;
    const t = window.setTimeout(() => setAsked(0), BALANCE.online.minigames.takenSec * 1000);
    return () => window.clearTimeout(t);
  }, [asked]);
  const on = camerasSeat(roles);
  const other = on === null || on === me ? undefined : players.find((p) => p.seat === on);
  const pick = (role: MgRole) => {
    if (role === 'cameras') setAsked((n) => n + 1);
    if (role === roleOf(roles, me) || (role === 'cameras' && other)) return;
    onPick(role);
  };
  return (
    <div className={styles.box} data-many={players.length > 2 || undefined}>
      <div className={styles.words}>
        <p className={`${ui.text} ${styles.ask}`}>{ROLE_WORDS.ask}</p>
        {asked > 0 && other ? (
          <p className={`${ui.text} ${styles.line}`} role="alert">
            {ROLE_WORDS.taken(other.name)}
          </p>
        ) : (
          <p className={`${ui.muted} ${styles.line}`}>{ROLE_WORDS.line}</p>
        )}
      </div>
      <div className={styles.rows}>
        {players.map((p) => (
          <div
            key={p.seat}
            className={styles.row}
            data-mine={p.seat === me || undefined}
            style={{ '--c': p.color } as CSSProperties}
          >
            <span className={styles.dot} aria-hidden="true" />
            <span className={`${ui.text} ${styles.name}`}>{p.name}</span>
            <span className={styles.switch} role="group" aria-label={p.name}>
              {ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  className={styles.side}
                  aria-pressed={roleOf(roles, p.seat) === role}
                  disabled={p.seat !== me}
                  onClick={() => pick(role)}
                >
                  {ROLE_WORDS[role]}
                </button>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
