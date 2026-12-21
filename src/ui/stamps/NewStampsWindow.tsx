/**
 * New stamps! (74-stamps-daily-and-pass-and-play.md, section 3.10; words in
 * 74-game-text.md, "The hike's end"): after the summit (or the hike's end)
 * and its score board, the tiers the hike earned, each pressed in like the
 * pass's stamp, 250 ms apart (they just appear under reduced motion), and
 * the stamps it brought closer. See stamps opens the Gallery on STAMPS;
 * Continue ▸ goes on as before. In pass and play, one window per pass,
 * headed with the player's name in their color.
 */
import { useEffect, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import { BALANCE } from '../../config/balance';
import { STAMP_BY_ID } from '../../content/stamps';
import { tierOf } from '../../store/stamps';
import type { TrailPass } from '../../store/passes';
import { useReducedMotion } from '../app/useReducedMotion';
import { Cap } from '../parchment/Cap';
import parch from '../parchment/parchment.module.css';
import { usePhoneStage, useStageSize } from '../stage/StageContext';
import { StampArt } from './StampArt';
import { closerRows, freshCards, freshTitle, tierKicker } from './stampWords';
import styles from './Stamps.module.css';

const S = BALANCE.stamps;

export function NewStampsWindow({
  pass,
  summit,
  player,
  onSee,
  onContinue,
}: {
  pass: TrailPass;
  /** Summit Reached (else the hike ended early). */
  summit: boolean;
  /** Pass and play: whose stamps, in their color. */
  player?: { name: string; color: string };
  onSee(): void;
  onContinue(): void;
}) {
  const phone = usePhoneStage();
  const size = useStageSize();
  const reduced = useReducedMotion();
  const { shown, more } = freshCards(pass, phone ? S.window.phoneShown : S.window.shown);
  const closer = closerRows(pass).slice(0, S.window.closer);
  // Each stamp's press has the pass's stamp sound (Who's Hiking?'s), one after another.
  useEffect(() => {
    if (reduced) return;
    const timers = shown.map((_, i) =>
      window.setTimeout(() => sfx('score.stamp'), i * S.arriveGapMs),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // Once, when it opens for this pass.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass.id]);
  const box = phone
    ? { left: 8, top: 8, width: size.width - 16, height: size.height - 16 }
    : { left: 300, top: 120, width: 1000, height: 760 };
  const stampSize = phone ? 96 : 168;
  return (
    // Over the summit screen (the overlays' layer).
    <div
      className={parch.dim}
      data-new-stamps
      style={{ zIndex: 'calc(var(--layer-overlays) + 10)' }}
    >
      <div
        className={parch.parch}
        role="dialog"
        aria-modal="true"
        aria-label={freshTitle(pass)}
        style={{ position: 'absolute', ...box, padding: phone ? '12px 18px' : '34px 48px 30px' }}
      >
        <div className={styles.fresh} data-phone={phone || undefined}>
          {player ? (
            <span
              className={`${styles.pix} ${styles.freshKicker}`}
              data-player
              style={{ '--pc': player.color } as CSSProperties}
            >
              {player.name.toUpperCase()}’S STAMPS
            </span>
          ) : (
            <span className={`${styles.pix} ${styles.freshKicker}`}>
              {summit ? 'SUMMIT REACHED · STAMPS' : 'HIKE OVER · STAMPS'}
            </span>
          )}
          <h2 className={styles.freshTitle}>{freshTitle(pass)}</h2>
          <div className={styles.freshBody}>
            <div className={styles.freshCards}>
              {shown.map((c, i) => {
                const def = STAMP_BY_ID.get(c.id)!;
                return (
                  <div
                    key={c.id}
                    className={styles.freshCard}
                    data-fresh={c.id}
                    data-arrive={!reduced || undefined}
                    style={
                      {
                        '--delay': `${i * S.arriveGapMs}ms`,
                        '--press': `${S.pressMs}ms`,
                      } as CSSProperties
                    }
                  >
                    <StampArt def={def} tier={tierOf(pass, c.id)} size={stampSize} tilt={-4} />
                    <span className={`${styles.pix} ${styles.freshTier}`}>
                      {tierKicker(c.tier)}
                    </span>
                    <span className={styles.freshName}>{def.name}</span>
                    {c.gold > 0 && (
                      <span className={styles.freshWait}>
                        <Cap kind="gold" size={phone ? 20 : 28} />
                        <b>{c.gold}</b> waiting in the Gallery
                      </span>
                    )}
                  </div>
                );
              })}
              {more > 0 && <span className={`${styles.pix} ${styles.more}`}>AND {more} MORE</span>}
            </div>
            {closer.length > 0 && (
              <div className={styles.closer} data-closer>
                <span className={`${styles.pix} ${styles.closerLabel}`}>ALSO GOT CLOSER</span>
                {closer.map((r) => (
                  <div key={r.id} className={styles.closerRow}>
                    <StampArt
                      def={STAMP_BY_ID.get(r.id)!}
                      tier={tierOf(pass, r.id)}
                      size={phone ? 34 : 44}
                      badge={!phone}
                    />
                    <div className={styles.closerMid}>
                      <div className={styles.closerTop}>
                        <span className={styles.closerName}>{r.name}</span>
                        <span className={`${styles.pix} ${styles.closerCount}`}>{r.label}</span>
                      </div>
                      <span
                        className={styles.bar}
                        style={{ '--f': r.frac } as CSSProperties}
                        aria-hidden="true"
                      >
                        <i />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className={styles.freshButtons}>
            <button type="button" className={styles.freshBtn} data-see-stamps onClick={onSee}>
              See stamps
            </button>
            <button
              type="button"
              className={styles.freshBtn}
              data-go
              data-continue
              autoFocus
              onClick={onContinue}
            >
              Continue ▸
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
