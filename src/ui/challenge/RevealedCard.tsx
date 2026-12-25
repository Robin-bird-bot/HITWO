/**
 * A card revealed early (Old Firewatch Tower; Wyatt, Nov 6): a small pop-up with
 * just the banner and the card's text, opened from the icon on its tile. The
 * numbers show as ranges, since they're rolled when someone lands there.
 */
import { useEffect, useRef } from 'react';
import { CARDS } from '../../content';
import type { GameState, TileId } from '../../engine';
import { nameFor } from '../../engine/challenges/minigame';
import { Icon } from '../icons/Icon';
import { pairNames, shownTierWords } from '../map/looks';
import { tileName } from '../panels/hikerInfo';
import { cardText } from './cardText';
import styles from './RevealedCard.module.css';

export function RevealedCard({
  state,
  tileId,
  onClose,
}: {
  state: GameState;
  tileId: TileId;
  onClose(): void;
}) {
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => ok.current?.focus(), []);
  const tile = state.section.tiles[tileId];
  const shown = tile?.revealedCard;
  const card = shown && CARDS[shown.cardId];
  if (!tile || !shown || !card) return null;
  const other = shown.alternative ? CARDS[shown.alternative] : undefined;
  // A pair tile's two games (89-co-op-games.md, section 1).
  const pair = pairNames(tile);
  // The version's own name (Traffic Crossing…; 49, section 8.2).
  const name = nameFor(card, shown.version);
  const kind =
    card.kind === 'trial' ? 'trial' : card.kind === 'opportunity' ? 'opportunity' : 'challenge';
  const label = kind === 'trial' ? 'TRIAL' : kind === 'opportunity' ? 'OPPORTUNITY' : 'CHALLENGE';
  const opts = { scale: shown.scale };
  const ask = card.kind === 'trial' ? card.goalText : card.costText;
  const outcome = card.kind === 'opportunity' ? (card.rewardText ?? []) : card.penaltyText;

  return (
    <div className={styles.overlay} data-dim-on="" onPointerDown={onClose}>
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label={`${label.toLowerCase()} on ${tileName(tile)}: ${name}`}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === 'Enter') onClose();
        }}
      >
        <header className={styles.banner} data-kind={kind}>
          <span className={styles.kind}>
            {label} · TIER {shownTierWords(tile)} · {tileName(tile).toUpperCase()}
          </span>
          <h2 className={styles.name}>{name.toUpperCase()}</h2>
          {pair && (
            <span className={styles.pair} data-pair-names>
              <span>{pair.alone}</span>
              <span>{pair.together}</span>
            </span>
          )}
          {other && <span className={styles.kind}>OR {other.name.toUpperCase()} (CHOICE)</span>}
        </header>
        <div className={styles.body}>
          <p className={styles.ask}>{cardText(card, ask, opts)}</p>
          {outcome.length > 0 && (
            <p className={styles.outcome} data-kind={kind}>
              <Icon name={kind === 'opportunity' ? 'star' : 'alert'} size={18} strokeWidth={2.5} />
              {cardText(card, outcome, opts)}
            </p>
          )}
          <p className={styles.note}>
            It opens when someone lands here. The numbers are rolled then.
          </p>
          <button ref={ok} type="button" className={styles.ok} onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
