/**
 * The handoff (72-pass-and-play.md, section 4; mock-ups
 * docs/mockups/dec19b/coop-pc-handoff.png and coop-handoff.png): it covers
 * the screen, dims and blurs it, and nothing under it reacts. PASS THE
 * DEVICE on a band in the player's color, `{PLAYER}’S TURN` big, and
 * CONTINUE. Chosen adds the hiker who's up. Enter or Space continue too,
 * after [0.5] s.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { sfx } from '../../audio/engine';
import styles from './coopTrail.module.css';

const C = BALANCE.coop;

export function HandoffScreen({
  name,
  colorId,
  hiker,
  phone = false,
  onContinue,
}: {
  /** The player taking the device. */
  name: string;
  colorId: PlayerColorId;
  /** Chosen: the hiker who's up. */
  hiker?: { id: string; name: string } | undefined;
  phone?: boolean;
  onContinue(): void;
}) {
  const color = playerColor(colorId);
  const live = useRef(onContinue);
  useEffect(() => {
    live.current = onContinue;
  });
  const go = () => {
    sfx('ui.confirm');
    live.current();
  };
  // Enter or Space, after a moment, so a key held from the last turn doesn't skip it.
  useEffect(() => {
    const from = performance.now() + C.handoffKeyDelaySec * 1000;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || performance.now() < from) return;
      sfx('ui.confirm');
      live.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div
      className={styles.veil}
      data-handoff=""
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={styles.handoff}
        role="dialog"
        aria-modal="true"
        aria-label={`Pass the device. ${name}’s turn.`}
        data-phone={phone || undefined}
        style={
          {
            '--c': color.shade,
            '--ink': color.light ? '#2b2520' : '#ffffff',
            '--z': phone ? C.phoneScale : 1,
          } as CSSProperties
        }
      >
        <div className={styles.band}>PASS THE DEVICE</div>
        <div className={styles.handoffBody}>
          <div className={styles.whose} data-chosen={hiker ? '' : undefined}>
            {name.toUpperCase()}’S TURN
          </div>
          {hiker && (
            <div className={styles.face} data-handoff-hiker={hiker.id}>
              <span className={styles.faceBox}>
                <HikerPortrait hikerId={hiker.id} art="list" hats />
              </span>
              <span className={styles.faceName}>{hiker.name.toUpperCase()}</span>
            </div>
          )}
          <button
            type="button"
            className={styles.continue}
            data-sound="none"
            autoFocus
            onClick={go}
          >
            CONTINUE
          </button>
        </div>
      </div>
    </div>
  );
}
