/**
 * Move all's question to the other player (74-stamps-daily-and-pass-and-play.md,
 * section 1.2; mock-ups docs/mockups/dec20/move-all-ask-pc.png and
 * move-all-ask-phone.png): between the title and the message, a chip in
 * their player color and each of their hikers' portraits with a ring in that
 * color and the name under it.
 */
import type { CSSProperties } from 'react';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import { ownerOf, playerAt } from '../../engine/coop';
import type { GameState, HikerId } from '../../engine/types';
import { ConfirmDialog } from '../game/ConfirmDialog';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { usePhoneStage } from '../stage/StageContext';
import { bringAsk } from './coopWords';
import styles from './coopTrail.module.css';

export function BringAskHead({
  chip,
  hikers,
  colorId,
  phone = false,
}: {
  /** `MOM’S HIKERS`. */
  chip: string;
  hikers: readonly { id: string; name: string }[];
  colorId: PlayerColorId;
  phone?: boolean;
}) {
  const color = playerColor(colorId);
  return (
    <div
      className={styles.askHead}
      data-bring-ask=""
      data-phone={phone || undefined}
      style={
        {
          '--c': color.shade,
          '--ink': color.light ? '#2b2520' : '#ffffff',
        } as CSSProperties
      }
    >
      <span className={styles.askChip}>{chip}</span>
      {hikers.map((h) => (
        <span key={h.id} className={styles.askFace} data-bring-hiker={h.id}>
          <HikerPortrait hikerId={h.id} art="list" className={styles.askRing} />
          <span className={styles.askName}>{h.name.toUpperCase()}</span>
        </span>
      ))}
    </div>
  );
}

/** The small text button under the question's buttons: `Don't move`. */
export function DontMove({
  label,
  phone = false,
  onClick,
}: {
  label: string;
  phone?: boolean;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      className={styles.askQuiet}
      data-sound="ui.cancel"
      data-dont-move=""
      data-phone={phone || undefined}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

/**
 * The question itself: the real ConfirmDialog in the other player's color.
 * Yes brings them; No (or Esc) goes without them; Don't move, or a click
 * outside, calls the move off so a misclick spends nothing.
 */
export function BringAskDialog({
  state,
  moverId,
  theirs,
  where,
  onYes,
  onNo,
  onDontMove,
}: {
  state: GameState;
  moverId: HikerId;
  /** The other player's hikers in the move. */
  theirs: readonly HikerId[];
  /** The tile's name as the map labels it. */
  where: string;
  onYes(): void;
  onNo(): void;
  onDontMove(): void;
}) {
  const phone = usePhoneStage();
  const c = state.coop;
  if (!c || !theirs.length) return null;
  const player = playerAt(c, ownerOf(state, theirs[0]!));
  const hikers = theirs.map((id) => ({
    id,
    name: state.hikers.find((h) => h.id === id)?.name ?? id,
  }));
  const words = bringAsk({
    player: player.name,
    mover: playerAt(c, ownerOf(state, moverId)).name,
    hikers: hikers.map((h) => h.name),
    tile: where,
    phase: state.phase,
  });
  return (
    <ConfirmDialog
      title={words.title}
      head={
        <BringAskHead chip={words.chip} hikers={hikers} colorId={player.colorId} phone={phone} />
      }
      message={words.message}
      lines={[words.line]}
      confirmLabel={words.yes}
      cancelLabel={words.no}
      focusCancel
      extra={<DontMove label={words.dontMove} phone={phone} onClick={onDontMove} />}
      onConfirm={onYes}
      onCancel={onNo}
      extraInRow
      onBackdrop={onDontMove}
    />
  );
}
