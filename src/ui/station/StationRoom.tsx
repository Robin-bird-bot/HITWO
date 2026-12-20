/**
 * The station's room (docs/mockups/Station.dc.html): the window wall onto a
 * darkened forest (layers 241, 271, 266 and 265), the stone fireplace with its
 * flickering fire and warm light (still under reduced motion), the hanging
 * sign with the theme's name, and the shopkeeper behind the counter, grown
 * by their `scale` (36-phase-12b.md, section 14).
 *
 * The forest drifts slowly left (Nov 14 update), far layers slower than near
 * ones. Each layer repeats as the image and its mirror, which always meet
 * without a seam. It holds still under reduced motion. In the phone layout
 * or under Lighter it's one baked band drifting at the middle layers' speed
 * (74-stamps-daily-and-pass-and-play.md, section 5.1).
 *
 * Its pictures load ahead (stationArt.ts); one still not in when the room
 * shows fades in rather than popping (63-phone-patch.md, section 8).
 */
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { StationTheme } from '../../engine';
import { ART_FADE, imgFadeRef } from '../loading/fade';
import stones from './fireplace-stones.svg';
import { keeperBox } from './rangerLayout';
import { useLighter, usePhoneLayout } from '../app/device';
import { FOREST, forestBandOn, MANTEL } from './stationArt';
import styles from './StationScreen.module.css';

/** How long each layer takes to loop, back to front. */
const { farSeconds, nearSeconds } = BALANCE.ui.stationDrift;
const LOOP_SECONDS = FOREST.layers.map(
  (_, i) => farSeconds + ((nearSeconds - farSeconds) * i) / Math.max(1, FOREST.layers.length - 1),
);
/** The baked band loops at the middle layers' speed. */
export const BAND_SECONDS = (farSeconds + nearSeconds) / 2;

export function StationRoom({ theme, checkpoint }: { theme: StationTheme; checkpoint: number }) {
  const long = theme.name.length > 26;
  const band = forestBandOn(usePhoneLayout(), useLighter());
  return (
    <>
      <div className={styles.window} aria-hidden="true">
        <div className={styles.forest}>
          {band ? (
            // One opaque layer: the band (the image and its mirror), twice.
            <div
              className={styles.drift}
              data-band=""
              style={{ animationDuration: `${BAND_SECONDS}s` }}
            >
              {[0, 1].map((k) => (
                <img
                  key={k}
                  ref={imgFadeRef}
                  className={ART_FADE}
                  src={FOREST.phoneBand}
                  alt=""
                  draggable={false}
                  style={{ left: k * 3200 }}
                />
              ))}
            </div>
          ) : (
            FOREST.layers.map((src, i) => (
              <div
                key={src}
                className={styles.drift}
                style={{ animationDuration: `${LOOP_SECONDS[i]}s` }}
              >
                {[0, 1, 2, 3].map((k) => (
                  <img
                    key={k}
                    ref={imgFadeRef}
                    className={ART_FADE}
                    src={src}
                    alt=""
                    draggable={false}
                    data-mirror={k % 2 === 1 || undefined}
                    style={{ left: k * 1600 }}
                  />
                ))}
              </div>
            ))
          )}
        </div>
        <div className={styles.glass} />
        <div className={styles.beamTop} />
        <div className={styles.beamMid} />
        <div className={styles.mullions} />
      </div>

      <Fireplace />

      <div className={styles.rope} style={{ left: 600 }} aria-hidden="true" />
      <div className={styles.rope} style={{ left: 880 }} aria-hidden="true" />
      <div className={`${styles.sign} ${styles.wood}`}>
        <h1 className={styles.signName} data-long={long || undefined}>
          {theme.name.toUpperCase()}
        </h1>
        <span className={styles.signSub}>RANGER STATION · CHECKPOINT {checkpoint}</span>
      </div>

      <div className={styles.keeper} style={keeperBox(theme.shopkeeper.scale)}>
        <img
          ref={imgFadeRef}
          className={ART_FADE}
          src={ASSETS.shopkeeper(theme.shopkeeper.portrait)}
          alt={`${theme.shopkeeper.name}, the shopkeeper`}
          draggable={false}
        />
      </div>
    </>
  );
}

/** The Businessman's resting arm: in front of the counter, in the same frame. */
export function KeeperArm({ theme }: { theme: StationTheme }) {
  if (!theme.shopkeeper.arm) return null;
  return (
    <div
      className={`${styles.keeper} ${styles.arm}`}
      style={keeperBox(theme.shopkeeper.scale)}
      aria-hidden="true"
    >
      <img
        ref={imgFadeRef}
        className={ART_FADE}
        src={ASSETS.shopkeeper(theme.shopkeeper.arm)}
        alt=""
        draggable={false}
      />
    </div>
  );
}

function Fireplace() {
  return (
    <>
      <div className={styles.chimney} aria-hidden="true">
        <img
          ref={imgFadeRef}
          className={`${styles.stones} ${ART_FADE}`}
          src={stones}
          alt=""
          draggable={false}
        />
        <div className={styles.hearth}>
          <div className={styles.embers} />
          <svg className={styles.flames} width="170" height="130" viewBox="0 0 170 130">
            <g className={styles.flameA}>
              <path
                d="M85 128C40 128 34 92 56 66c6 18 16 22 18 10 3-22-8-40 10-72 6 30 30 44 32 74 1 14 8 8 14-4 16 26 8 54-45 54z"
                fill="#FF7A2F"
              />
            </g>
            <g className={styles.flameB}>
              <path
                d="M86 128c-30 0-36-24-22-44 4 12 12 12 12 2 0-14 2-28 12-44 6 22 22 32 22 54 0 6 6 4 10-2 8 20-6 34-34 34z"
                fill="#FFB347"
              />
            </g>
            <g className={styles.flameC}>
              <path
                d="M86 128c-16 0-20-12-12-24 3 6 7 5 7-1 0-8 2-14 7-22 4 12 12 18 12 30 0 10-6 17-14 17z"
                fill="#FFE08A"
              />
            </g>
          </svg>
          <div
            className={styles.log}
            style={{
              left: 34,
              bottom: 18,
              width: 132,
              background: 'linear-gradient(#6B4426, #3E2414)',
              transform: 'rotate(-6deg)',
            }}
          />
          <div
            className={styles.log}
            style={{
              left: 40,
              bottom: 14,
              width: 124,
              background: 'linear-gradient(#7A4C2A, #4A2C18)',
              transform: 'rotate(7deg)',
            }}
          />
          <div className={styles.coals} />
        </div>
      </div>
      <div className={`${styles.mantel} ${styles.wood}`} aria-hidden="true" />
      {MANTEL.map((m) => (
        <img
          key={m.id}
          ref={imgFadeRef}
          className={`${styles.mantelThing} ${ART_FADE}`}
          src={ASSETS.resources[m.id]}
          alt=""
          style={{ left: m.left, top: m.top, width: m.size, height: m.size }}
          draggable={false}
          aria-hidden="true"
        />
      ))}
      <div className={styles.firelight} aria-hidden="true" />
    </>
  );
}
