/**
 * How the other players' hikers are doing, while everyone plays their own at
 * once (88-minigames-online.md, section 4): a face for each in the top
 * corner, ringed in their player's color, with a tick or a cross once their
 * turn's over, and their score in the games that count one. No words.
 */
import type { CSSProperties } from 'react';
import type { HikerMark } from '../../../minigames/online';
import { HikerPortrait } from '../../hikers/HikerPortrait';
import type { OnlinePlayer } from '../../minigames/onlinePlay';
import { isPlaying } from '../onlineWords';
import type { SeatMarks } from './seatMarks';
import styles from './onlineGame.module.css';

export function CornerStrip({
  players,
  marks,
  nameOf,
  phone = false,
}: {
  /** The other players. */
  players: readonly OnlinePlayer[];
  marks: SeatMarks;
  nameOf(hiker: string): string;
  phone?: boolean;
}) {
  if (!players.length) return null;
  return (
    <div className={styles.corner} data-corner-strip="" data-phone={phone || undefined}>
      {players.map((p) => (
        <div
          key={p.seat}
          className={styles.cornerPlayer}
          style={{ '--c': p.color } as CSSProperties}
          title={p.name}
        >
          {p.hikers.map((id) => (
            <MarkedFace
              key={id}
              id={id}
              name={nameOf(id)}
              mark={marks[p.seat]?.[id]}
              size={phone ? 36 : 44}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A game this player's watching: `MOM IS PLAYING`, in her color. */
export function WatchTag({ player, phone = false }: { player: OnlinePlayer; phone?: boolean }) {
  return (
    <div
      className={styles.corner}
      data-phone={phone || undefined}
      role="status"
      style={{ '--c': player.color } as CSSProperties}
    >
      <span className={styles.watchTag}>{isPlaying(player.name)}</span>
    </div>
  );
}

/** A hiker's face with how they're doing on it. */
export function MarkedFace({
  id,
  name,
  mark,
  size,
}: {
  id: string;
  name: string;
  mark: HikerMark | undefined;
  size: number;
}) {
  const ended = mark?.mark ?? null;
  const said =
    ended === 'passed' ? 'passed' : ended === 'failed' ? 'failed' : mark?.now ? 'playing' : '';
  return (
    <span
      className={styles.face}
      data-mark={ended ?? undefined}
      data-now={mark?.now || undefined}
      role="img"
      aria-label={[name, said, mark?.score].filter((x) => x !== '' && x !== undefined).join(', ')}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      <HikerPortrait
        art="list"
        small
        foil={null}
        hikerId={id}
        className={styles.faceArt}
        style={{ width: size, height: size }}
      />
      {ended && (
        <span className={styles.mark}>
          <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path
              d={ended === 'passed' ? 'M2 5.5 4.2 7.6 8 2.8' : 'M2.4 2.4 7.6 7.6M7.6 2.4 2.4 7.6'}
            />
          </svg>
        </span>
      )}
      {mark?.score !== undefined && <span className={styles.score}>{mark.score}</span>}
    </span>
  );
}
