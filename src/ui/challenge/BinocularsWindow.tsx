/**
 * Binoculars (42-phase-12e.md, section 5): a window built like the Choice
 * Space's PICK ONE. The challenges the tile could hold, side by side, one of
 * them right; Binoculars can't tell which. It opens when they're used, and
 * again (look only) from the binoculars mark the tile keeps.
 */
import { useEffect } from 'react';
import { CARDS } from '../../content/challenges';
import { guessLine, guessTier } from './binocularsWords';
import { cardPicture } from '../reveal/posterPath';
import type { GameState, TileId } from '../../engine';
import { tierLabel } from '../../minigames/types';
import { tileName } from '../panels/hikerInfo';
import styles from './BinocularsWindow.module.css';

export function BinocularsWindow({
  state,
  tileId,
  usesLeft,
  onClose,
}: {
  state: GameState;
  tileId: TileId;
  /** Right after using them: the uses left. Look only (from the mark): none. */
  usesLeft?: number;
  onClose(): void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const tile = state.section.tiles[tileId];
  const guess = tile?.guess ?? [];
  if (!tile || !guess.length) return null;
  const tier = guessTier(state, tileId);
  return (
    <div className={styles.overlay} data-dim-on="" onClick={onClose}>
      <div
        className={styles.window}
        role="dialog"
        aria-modal="true"
        aria-label="Binoculars: one of these"
        onClick={(e) => e.stopPropagation()}
      >
        <header className={styles.banner}>
          <span className={styles.side}>BINOCULARS · TIER {tierLabel(tier)}</span>
          <h2 className={styles.title}>ONE OF THESE</h2>
          <span className={`${styles.side} ${styles.right}`}>
            {usesLeft === undefined
              ? 'LOOK ONLY'
              : usesLeft > 0
                ? `${usesLeft} USE${usesLeft === 1 ? '' : 'S'} LEFT`
                : 'USED UP'}
          </span>
        </header>
        <div className={styles.cards}>
          {guess.map((id) => {
            const card = CARDS[id];
            if (!card) return null;
            return (
              <div key={id} className={styles.card}>
                <div className={styles.art}>
                  {cardPicture(card) ? (
                    <img src={cardPicture(card)} alt="" draggable={false} />
                  ) : null}
                </div>
                <div className={styles.head}>
                  <span className={styles.name}>{card.name.toUpperCase()}</span>
                  <span className={styles.tier}>{tierLabel(tier)}</span>
                </div>
                <span className={styles.line}>{guessLine(id, tier)}</span>
              </div>
            );
          })}
        </div>
        <footer className={styles.foot}>
          <p>
            One of these is on <b>{tileName(tile)}</b>. Binoculars can’t tell which.
          </p>
          <button type="button" className={styles.close} onClick={onClose} data-autofocus>
            CLOSE
          </button>
        </footer>
      </div>
    </div>
  );
}
