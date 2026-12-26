/**
 * The party GPS (docs/design/10-minigames.md, "The party GPS";
 * docs/mockups/minigames/4-vertical-gps-preview-then-turn.jpg): a yellow,
 * vertical handheld the whole party shares. Drawn in CSS: no image files.
 *
 * - **Upright** in its slot in the pop-up, its 3:4 screen shows the demo
 *   (20-challenge-popup.md, section 2): the 4:3 game drawn as wide as the
 *   screen and centered, under a dark strip with a blinking DEMO and "A BOT
 *   IS PLAYING". Clicks on it do nothing. A skipped challenge shows SKIPPED.
 * - **Turned:** on Start it turns 90° clockwise and grows to the middle of
 *   the window (700 ms); the game plays on its now 4:3 screen, laid out at
 *   1280 × 960 and turned back so it reads upright. On Continue it turns back
 *   and shrinks (500 ms). With reduced motion it crossfades instead.
 *
 * It's drawn at its turned size and only its transform changes, so it's
 * sharp once it settles. The knob and buttons are decoration, except in the
 * Gallery: there, while a game plays, the two side buttons STOP it
 * (49-tutorial-gallery-and-rewards.md, section 2).
 *
 * Practice (94-practice-postcards-and-version.md, section 2): in a hike, the
 * upright demo is a button that starts one, with CLICK TO PRACTICE in the dark
 * under the game; while one plays, the side buttons are RESTART and EXIT.
 * Watching another player's (97-co-op-changes.md, section 4.2), only the
 * bottom one is lit: BACK.
 */
import type { CSSProperties, ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { useReducedMotion } from '../app/useReducedMotion';
import { deviceVars } from '../cosmetics/deviceLook';
import { useDeviceColor } from '../cosmetics/useLooks';
import { GAME } from '../../minigames/screen';
import {
  DEVICE,
  gpsMotion,
  gpsTransform,
  gpsUpright,
  scanlineMotion,
  type Rect,
  type TurnedGps,
} from './gpsLayout';
import type { SideButtons } from './gpsStop';
import styles from './PartyGps.module.css';
import { clickToPractice, leftWords, NO_PRACTICES_LEFT } from './practiceWords';
import { ScanlineCanvas } from './ScanlineCanvas';

/** The demo as a button: a click starts a practice (94, sections 2.1 and 2.4). */
export interface DemoPractice {
  /** Practice {game}. */
  label: string;
  /** Null is no limit; at 0 it says so, and a click does nothing. */
  left: number | null;
  onStart(): void;
}

export function PartyGps({
  turned,
  slot,
  layout,
  mode,
  showContent,
  moved,
  playing = false,
  content,
  skipped = false,
  onStop,
  sides,
  practice,
}: {
  /** Turned sideways to play (true), or upright in the pop-up. */
  turned: boolean;
  /** The slot in the pop-up it stands in when upright (stage pixels). */
  slot: Rect;
  /** Its turned size and place (gpsTurned). */
  layout: TurnedGps;
  /** What the screen shows: the upright demo (or a preview), or the game turned to read upright. */
  mode: 'preview' | 'demo' | 'game';
  /** Over the upright demo: SKIPPED (SKIP IT is filled). */
  skipped?: boolean;
  /** False while it turns: the screen goes dark. */
  showContent: boolean;
  /** It has turned at least once (reduced motion: no fade when the pop-up first opens). */
  moved: boolean;
  /** A game is being played: the scanlines drift and a band sweeps across. */
  playing?: boolean;
  /** Laid out at 1280 × 960. */
  content: ReactNode;
  /** The Gallery, while a game plays: the side buttons light up on hover and STOP it. */
  onStop?(): void;
  /** A practice, while it plays: RESTART and EXIT. */
  sides?: SideButtons | undefined;
  /** The upright demo starts a practice when it's clicked. */
  practice?: DemoPractice | undefined;
}) {
  const reduced = useReducedMotion();
  // The pass's device color (55, section 16.1): the shell and buttons.
  const device = useDeviceColor();
  const u = layout.unit;
  const pose = turned ? 'turned' : 'upright';
  const motion = gpsMotion(reduced, pose);
  const scan = scanlineMotion(playing, reduced);
  const S = BALANCE.minigames.gps.scanlines;
  const w = DEVICE.width * u;
  const h = DEVICE.height * u;
  const screenH = DEVICE.screen.h * u;
  const screenW = DEVICE.screen.w * u;
  const contentTransform =
    mode === 'game'
      ? `translate(-50%, -50%) rotate(-90deg) scale(${screenH / GAME.width})`
      : mode === 'demo'
        ? `translate(-50%, -50%) scale(${screenW / GAME.width})`
        : `translate(-50%, -50%) scale(${screenH / GAME.height})`;
  return (
    <div className={styles.layer}>
      <div
        className={styles.device}
        data-turned={turned || undefined}
        data-motion={motion.kind}
        data-moved={moved || undefined}
        data-device={device.id}
        role="region"
        aria-label="Party GPS"
        style={
          {
            left: layout.center.x - w / 2,
            top: layout.center.y - h / 2,
            width: w,
            height: h,
            transform: gpsTransform(pose, gpsUpright(layout, slot)),
            '--u': u,
            '--ms': `${motion.ms}ms`,
            '--band-share': `${S.bandShare * 100}%`,
            '--band-ms': `${S.bandEveryMs}ms`,
            ...deviceVars(device),
          } as CSSProperties
        }
      >
        <span className={styles.nub} aria-hidden="true" />
        <span className={styles.sideLeft} aria-hidden="true" />
        <span className={styles.sideLeftSmall} aria-hidden="true" />
        <span className={styles.sideRight} aria-hidden="true" />
        <div className={styles.body}>
          <div className={styles.face} />
          <div className={styles.bezel}>
            <div className={styles.screen}>
              {showContent && (
                <div
                  key={mode}
                  className={styles.content}
                  data-mode={mode}
                  style={{ transform: contentTransform }}
                >
                  {content}
                </div>
              )}
              {showContent && mode === 'demo' && (
                <span className={styles.demoStrip} aria-label="Demo: a bot is playing">
                  <b>DEMO</b>
                  <span>A BOT IS PLAYING</span>
                </span>
              )}
              {showContent && mode === 'demo' && skipped && (
                <span className={styles.skipped}>SKIPPED</span>
              )}
              <ScanlineCanvas drift={scan.drift} settleKey={`${pose}|${mode}|${u}`} />
              {scan.band && <span className={styles.band} aria-hidden="true" />}
              <span className={styles.sheen} aria-hidden="true" />
              <span className={styles.inner} aria-hidden="true" />
            </div>
            {showContent && mode === 'demo' && !turned && !skipped && practice && (
              <button
                type="button"
                className={styles.practice}
                aria-label={
                  practice.left === null
                    ? practice.label
                    : `${practice.label}: ${practice.left === 0 ? 'none left' : `${practice.left} left`}`
                }
                disabled={practice.left === 0}
                data-sound="none"
                data-practice=""
                onClick={practice.onStart}
              >
                <b>{practice.left === 0 ? NO_PRACTICES_LEFT : clickToPractice(false)}</b>
                {!!practice.left && <span>{leftWords(practice.left)}</span>}
              </button>
            )}
          </div>
          <span className={styles.brand} aria-hidden="true">
            TRAILMATE
          </span>
          <span className={styles.knob} aria-hidden="true">
            <span />
          </span>
          {sides ? (
            (['top', 'bottom'] as const).map((k) => {
              const place = k === 'top' ? styles.buttonLeft : styles.buttonRight;
              const side = sides[k];
              if (!side) return <span key={k} className={place} aria-hidden="true" />;
              const { label, onPress, glow } = side;
              return (
                <button
                  key={k}
                  type="button"
                  className={`${place} ${styles.side}`}
                  data-glow={glow || undefined}
                  aria-label={label}
                  disabled={!onPress}
                  data-gps-side={k}
                  data-sound={k === 'top' ? 'confirm' : 'ui.cancel'}
                  onClick={() => onPress?.()}
                >
                  <span>{label}</span>
                </button>
              );
            })
          ) : onStop ? (
            (['buttonLeft', 'buttonRight'] as const).map((b) => (
              <button
                key={b}
                type="button"
                className={`${styles[b]} ${styles.stop}`}
                aria-label="Stop the game"
                data-gps-stop
                data-sound="ui.cancel"
                onClick={onStop}
              >
                <span className={styles.stopTag}>STOP</span>
              </button>
            ))
          ) : (
            <>
              <span className={styles.buttonLeft} aria-hidden="true" />
              <span className={styles.buttonRight} aria-hidden="true" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
