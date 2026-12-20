/**
 * Hiker Select in pass and play (72-pass-and-play.md, section 2; mock-up
 * docs/mockups/dec19b/coop-select.png): the players bar, with each
 * player's color pick from their own pass, and a spot's name tag, which
 * opens WHO PLAYS {HIKER}?.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import type { PlayerIndex } from '../../engine/coop';
import { ColorSwatch } from '../cosmetics/playerColorLook';
import styles from './coop.module.css';

export interface SelectPlayer {
  name: string;
  colorId: PlayerColorId;
  /** The colors this player's pass owns, in the shop's order. */
  owned: readonly PlayerColorId[];
  /** The Locked hikers this player's pass has opened (74, section 1.3; the starters count too). */
  unlocked?: readonly string[];
}

const inkOn = (id: PlayerColorId) => (playerColor(id).light ? '#2b2520' : '#ffffff');

/** A pop-up under a button; a click anywhere else or Escape closes it. */
function usePop() {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);
  return { open, setOpen, boxRef };
}

/** PLAYERS, a chip per player (their color pick), and the line. */
export function PlayersBar({
  players,
  onColor,
  compact = false,
}: {
  players: readonly [SelectPlayer, SelectPlayer];
  onColor(player: PlayerIndex, id: PlayerColorId): void;
  /** The phone: no line. */
  compact?: boolean;
}) {
  return (
    <div className={styles.bar} data-players-bar="" data-compact={compact || undefined}>
      <span className={styles.barLabel}>PLAYERS</span>
      {([0, 1] as const).map((p) => (
        <PlayerChip key={p} player={p} players={players} onColor={(id) => onColor(p, id)} />
      ))}
      {!compact && (
        <span className={styles.barLine}>
          Tap a spot’s name tag to give it to the other player.
        </span>
      )}
    </div>
  );
}

function PlayerChip({
  player,
  players,
  onColor,
}: {
  player: PlayerIndex;
  players: readonly [SelectPlayer, SelectPlayer];
  onColor(id: PlayerColorId): void;
}) {
  const { open, setOpen, boxRef } = usePop();
  const me = players[player];
  const other = players[(1 - player) as PlayerIndex];
  return (
    <div ref={boxRef} className={styles.chipBox} onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={styles.chip}
        style={{ '--c': playerColor(me.colorId).shade } as CSSProperties}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${me.name}’s color: ${playerColor(me.colorId).name}`}
        data-player-chip={player + 1}
        onClick={() => setOpen((o) => !o)}
      >
        <ColorSwatch colorId={me.colorId} size={18} />
        {me.name.toUpperCase()} ▾
      </button>
      {open && (
        <div
          className={styles.colors}
          role="listbox"
          aria-label={`${me.name}’s color`}
          data-player-colors={player + 1}
        >
          {me.owned.map((id) => {
            const taken = id === other.colorId;
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={id === me.colorId}
                aria-disabled={taken || undefined}
                aria-label={
                  taken
                    ? `${playerColor(id).name}: ${other.name} has this one.`
                    : playerColor(id).name
                }
                title={taken ? `${other.name} has this one.` : playerColor(id).name}
                className={styles.colorOption}
                data-current={id === me.colorId || undefined}
                data-taken={taken || undefined}
                data-color-option={id}
                onClick={() => {
                  if (taken) return;
                  onColor(id);
                  setOpen(false);
                }}
              >
                <ColorSwatch colorId={id} size={30} />
              </button>
            );
          })}
          {me.owned.includes(other.colorId) && (
            <p className={styles.taken}>{other.name} has this one.</p>
          )}
        </div>
      )}
    </div>
  );
}

/** A spot's name tag: `{PLAYER} ▾`, opening WHO PLAYS {HIKER}? (or THIS SPOT). */
export function OwnerTag({
  spot,
  hikerName,
  owner,
  players,
  onOwner,
  className,
  children,
}: {
  spot: number;
  hikerName: string | null;
  owner: PlayerIndex;
  players: readonly [SelectPlayer, SelectPlayer];
  onOwner(player: PlayerIndex): void;
  className?: string;
  /** The tag's look, when the spot has its own (the phone's tiles). */
  children?: ReactNode;
}) {
  const { open, setOpen, boxRef } = usePop();
  const me = players[owner];
  const title = hikerName ? `WHO PLAYS ${hikerName.toUpperCase()}?` : 'WHO PLAYS THIS SPOT?';
  return (
    <div
      ref={boxRef}
      className={`${styles.ownerBox} ${className ?? ''}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className={styles.ownerTag}
        style={
          {
            '--c': playerColor(me.colorId).shade,
            '--ink': inkOn(me.colorId),
          } as CSSProperties
        }
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Who plays ${hikerName ?? 'this spot'}? ${me.name}`}
        data-owner-tag={spot + 1}
        data-owner={owner + 1}
        onClick={() => setOpen((o) => !o)}
      >
        {children ?? <>{me.name.toUpperCase()} ▾</>}
      </button>
      {open && (
        <div className={styles.owners} role="listbox" aria-label={title} data-owner-pick={spot + 1}>
          <p className={styles.ownersTitle}>{title}</p>
          {([0, 1] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="option"
              aria-selected={p === owner}
              className={styles.ownerOption}
              data-on={p === owner || undefined}
              data-owner-option={p + 1}
              style={{ '--c': playerColor(players[p].colorId).shade } as CSSProperties}
              onClick={() => {
                onOwner(p);
                setOpen(false);
              }}
            >
              <ColorSwatch colorId={players[p].colorId} size={22} />
              {players[p].name.toUpperCase()}
              {p === owner && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
