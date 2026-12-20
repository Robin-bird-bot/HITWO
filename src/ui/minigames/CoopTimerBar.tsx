/**
 * A `time` game's bar in pass and play (72-pass-and-play.md, section 7.3;
 * mock-ups docs/mockups/dec19b/coop-pc-dodge.png and coop-dodge.png): cut
 * into the players' parts, each in their color with their name inside it,
 * filling as the game goes. No seconds. Scene units; it takes the place of
 * the game's own bar (`className` sizes it).
 */
import type { CSSProperties } from 'react';
import type { CoopRun } from '../../minigames/coop';
import { useCoopPlay } from './coopPlay';
import styles from './CoopTimerBar.module.css';

export function CoopTimerBar({
  run,
  at,
  className,
}: {
  run: CoopRun;
  /** How far the game has gone, in its measure (seconds, distance or chunks). */
  at: number;
  className?: string;
}) {
  const coop = useCoopPlay();
  const total = run.parts[run.parts.length - 1]?.to ?? 0;
  return (
    <span className={`${styles.bar} ${className ?? ''}`} data-coop-bar="">
      {run.parts.map((p, i) => {
        const player = coop?.teams.players[p.side];
        const len = p.to - p.from;
        const fill = len > 0 ? Math.max(0, Math.min(1, (at - p.from) / len)) : 1;
        return (
          <span
            key={i}
            className={styles.part}
            data-now={i === run.at || undefined}
            style={
              {
                width: `${total > 0 ? (len / total) * 100 : 100}%`,
                '--c': player?.color ?? '#bac995',
              } as CSSProperties
            }
          >
            <span className={styles.fill} style={{ width: `${fill * 100}%` }} />
            <span className={styles.who}>{(player?.name ?? '').toUpperCase()}</span>
          </span>
        );
      })}
    </span>
  );
}
