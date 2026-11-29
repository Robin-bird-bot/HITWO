/**
 * The spotlight's overlay (35-ui-overhaul.md, section 10; the prototype's
 * `#iris`): black with a round hole, its middle and size in CSS variables,
 * over the whole window. Checking in (36-phase-12b.md, section 6), the
 * station's sign drops in on black, then a clock wipe reveals the station.
 * Mounted once by the app.
 */
import { useEffect, useSyncExternalStore, type CSSProperties } from 'react';
import {
  noteClicks,
  SIGN_NAME_BOX,
  signNameFit,
  spotlightView,
  type StationSign,
} from './transition';
import styles from './Spotlight.module.css';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

/** The wipe's hand: slow, fast, slow. */
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function Spotlight() {
  useEffect(() => noteClicks(), []);
  const view = useSyncExternalStore(spotlightView.subscribe, spotlightView.get);
  if (!view.active) return null;
  const sign = view.sign;
  if (sign) {
    // A hand sweeps clockwise from 12 o'clock, uncovering the station behind.
    const turned = easeInOut(sign.wipe) * 360;
    const wipe =
      sign.wipe > 0
        ? `conic-gradient(from 0deg, transparent ${turned}deg, #000 ${turned}deg)`
        : undefined;
    return (
      <div className={styles.overlay} aria-hidden="true">
        <div className={styles.signCard} style={wipe ? { mask: wipe } : undefined}>
          <div
            className={styles.signStage}
            style={
              sign.rect
                ? {
                    left: sign.rect.left,
                    top: sign.rect.top,
                    width: sign.rect.width,
                    height: sign.rect.height,
                  }
                : undefined
            }
          >
            <div className={styles.hang}>
              <SignBoard {...sign} />
            </div>
            <div className={styles.dust} />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.overlay} aria-hidden="true">
      {view.fade === null ? (
        <div
          className={styles.iris}
          style={
            {
              '--ix': `${view.x}px`,
              '--iy': `${view.y}px`,
              '--ir': `${view.r}px`,
            } as CSSProperties
          }
        />
      ) : (
        <div className={styles.fade} style={{ opacity: view.fade }} />
      )}
    </div>
  );
}

/** The station's wooden sign on two ropes (`station-sign-example.svg` is the look). */
function SignBoard({ name, checkpoint }: StationSign) {
  const fit = signNameFit(name);
  return (
    <svg className={styles.board} viewBox="0 -150 760 620">
      <path
        d="M190 -150 V150 M570 -150 V150"
        stroke="#c9b48a"
        strokeWidth="6"
        strokeDasharray="10 6"
      />
      <rect
        x="20"
        y="150"
        width="720"
        height="210"
        rx="18"
        fill="#6b4422"
        stroke="#1e1008"
        strokeWidth="8"
      />
      {[0, 1, 2, 3].map((k) => (
        <path
          key={k}
          d={`M28 ${200 + k * 45} H732`}
          stroke="#4a2c13"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
      ))}
      <rect
        x="44"
        y="172"
        width="672"
        height="166"
        rx="10"
        fill="none"
        stroke="#e8d3a2"
        strokeOpacity="0.55"
        strokeWidth="3"
      />
      {[
        [52, 182],
        [708, 182],
        [52, 328],
        [708, 328],
      ].map(([cx, cy]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="7"
          fill="#c99a3a"
          stroke="#1e1008"
          strokeWidth="2.5"
        />
      ))}
      <text x="380" y="215" textAnchor="middle" className={styles.signSub}>
        RANGER STATION · CHECKPOINT {ROMAN[checkpoint] ?? checkpoint}
      </text>
      <text
        x="380"
        y="284"
        textAnchor="middle"
        className={styles.signName}
        style={{ fontSize: fit.size }}
        {...(fit.squeeze ? { textLength: SIGN_NAME_BOX, lengthAdjust: 'spacingAndGlyphs' } : {})}
      >
        {name.toUpperCase()}
      </text>
      <path d="M250 312 H510" stroke="#e8d3a2" strokeOpacity="0.5" strokeWidth="3" />
      <circle cx="190" cy="150" r="9" fill="#3a2a18" />
      <circle cx="570" cy="150" r="9" fill="#3a2a18" />
    </svg>
  );
}
