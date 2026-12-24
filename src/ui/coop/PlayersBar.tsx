/**
 * Hiker Select in pass and play (72-pass-and-play.md, section 2; mock-up
 * docs/mockups/dec19b/coop-select.png): the players bar, with each
 * player's color pick from their own pass, and a spot's name tag, which
 * opens WHO PLAYS {HIKER}?.
 *
 * Online (87-online-co-op.md, section 3) up to 4 players: `mine` is this
 * device's, whose color is the only one it can change, and a ✓ marks who's
 * ready.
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

const GIVE_LINE = 'Tap a spot’s name tag to give it to the other player.';

/** PLAYERS, a chip per player (their color pick), and the line. */
export function PlayersBar({
  players,
  onColor,
  compact = false,
  line = GIVE_LINE,
  mine,
  ready,
}: {
  players: readonly SelectPlayer[];
  onColor(player: PlayerIndex, id: PlayerColorId): void;
  /** The phone: no line. */
  compact?: boolean;
  /** The line after the chips; null for none. */
  line?: string | null;
  /** Online: this device's player. */
  mine?: number;
  /** Online: who has pressed READY. */
  ready?: readonly boolean[];
}) {
  return (
    <div className={styles.bar} data-players-bar="" data-compact={compact || undefined}>
      <span className={styles.barLabel}>PLAYERS</span>
      {players.map((me, p) =>
        mine === undefined || mine === p ? (
          <PlayerChip
            key={p}
            player={p as PlayerIndex}
            me={me}
            players={players}
            ready={!!ready?.[p]}
            onColor={(id) => onColor(p as PlayerIndex, id)}
          />
        ) : (
          <span
            key={p}
            className={`${styles.chip} ${styles.fixedChip}`}
            style={{ '--c': playerColor(me.colorId).shade } as CSSProperties}
            data-player-chip={p + 1}
            data-ready={ready?.[p] || undefined}
          >
            <ColorSwatch colorId={me.colorId} size={18} />
            {me.name.toUpperCase()}
            {ready?.[p] && <ReadyMark />}
          </span>
        ),
      )}
      {!compact && line && <span className={styles.barLine}>{line}</span>}
    </div>
  );
}

/** Online: this player has pressed READY. */
const ReadyMark = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" role="img" aria-label="Ready">
    <path d="M2 8.5l4 4 8-9" fill="none" stroke="#8fe3a8" strokeWidth="3" />
  </svg>
);

function PlayerChip({
  player,
  me,
  players,
  ready,
  onColor,
}: {
  player: PlayerIndex;
  me: SelectPlayer;
  players: readonly SelectPlayer[];
  ready: boolean;
  onColor(id: PlayerColorId): void;
}) {
  const { open, setOpen, boxRef } = usePop();
  /** The other player who has this color. */
  const holder = (id: PlayerColorId) => players.find((p, i) => i !== player && p.colorId === id);
  const taken = me.owned.map(holder).filter((p): p is SelectPlayer => !!p);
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
        {me.name.toUpperCase()} ▾{ready && <ReadyMark />}
      </button>
      {open && (
        <div
          className={styles.colors}
          role="listbox"
          aria-label={`${me.name}’s color`}
          data-player-colors={player + 1}
        >
          {me.owned.map((id) => {
            const other = holder(id);
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={id === me.colorId}
                aria-disabled={!!other || undefined}
                aria-label={
                  other
                    ? `${playerColor(id).name}: ${other.name} has this one.`
                    : playerColor(id).name
                }
                title={other ? `${other.name} has this one.` : playerColor(id).name}
                className={styles.colorOption}
                data-current={id === me.colorId || undefined}
                data-taken={!!other || undefined}
                data-color-option={id}
                onClick={() => {
                  if (other) return;
                  onColor(id);
                  setOpen(false);
                }}
              >
                <ColorSwatch colorId={id} size={30} />
              </button>
            );
          })}
          {taken.map((p) => (
            <p key={p.colorId} className={styles.taken}>
              {p.name} has this one.
            </p>
          ))}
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
  hint,
  className,
  children,
}: {
  spot: number;
  hikerName: string | null;
  owner: PlayerIndex;
  players: readonly SelectPlayer[];
  /** Left out (online, a spot that can't be given): only the name. */
  onOwner?: ((player: PlayerIndex) => void) | undefined;
  /** Under the question (DM Sans). */
  hint?: string;
  className?: string;
  /** The tag's look, when the spot has its own (the phone's tiles). */
  children?: ReactNode;
}) {
  const { open, setOpen, boxRef } = usePop();
  const me = players[owner] ?? players[0]!;
  const look = {
    '--c': playerColor(me.colorId).shade,
    '--ink': inkOn(me.colorId),
  } as CSSProperties;
  if (!onOwner) {
    return (
      <div className={`${styles.ownerBox} ${className ?? ''}`}>
        <span
          className={`${styles.ownerTag} ${styles.fixedTag}`}
          style={look}
          data-owner-tag={spot + 1}
          data-owner={owner + 1}
        >
          {children ?? me.name.toUpperCase()}
        </span>
      </div>
    );
  }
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
        style={look}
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
          {hint && <p className={styles.ownersHint}>{hint}</p>}
          {players.map((who, p) => (
            <button
              key={p}
              type="button"
              role="option"
              aria-selected={p === owner}
              className={styles.ownerOption}
              data-on={p === owner || undefined}
              data-owner-option={p + 1}
              style={{ '--c': playerColor(who.colorId).shade } as CSSProperties}
              onClick={() => {
                onOwner(p as PlayerIndex);
                setOpen(false);
              }}
            >
              <ColorSwatch colorId={who.colorId} size={22} />
              {who.name.toUpperCase()}
              {p === owner && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
