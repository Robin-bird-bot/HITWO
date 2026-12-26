/**
 * The phone layer (60-phone-controls.md, section 5; mock-ups phone-lava.png,
 * phone-station.png): in Phone mode a minigame plays here, at the screen's
 * own size, in a portal over the 1600 × 1000 stage. The 320 × 240 scene is
 * as tall as the screen allows above the home bar, centered, with no GPS
 * frame; a strip each side holds the controls the game's scheme asks for,
 * so thumbs never cover the game. The notch's safe areas are shaded with
 * faint diagonal lines, and the game's hint shows at the top of the left
 * strip. With `screen` (64-touch-reworks.md, section 4), a finger on a
 * strip, off its controls, reaches the game's gestures (screenTouch.ts).
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BALANCE } from '../../../config/balance';
import { GAME, SCENE } from '../../../minigames/screen';
import { useJoysticks, useStickSize, stickScale } from '../../app/device';
import { TriText } from '../../icons/Tri';
import type { SideButtons } from '../gpsStop';
import { PracticeStrip } from '../PracticeStrip';
import { FadeIn } from '../../loading/FadeIn';
import { usePhoneChoice } from './choice';
import { phoneLayout, type Strip } from './layout';
import { PhoneButton } from './PhoneButton';
import { PhonePad } from './PhonePad';
import { PhoneToggle } from './PhoneToggle';
import { controlsFor, floatReachPx, hintFor, screenFor, type PhoneControl } from './scheme';
import { usePhoneScreen } from './screen';
import { stripTouch } from './screenTouch';
import { Stick } from './Stick';
import { createPhoneStore, PhoneStoreContext, useStoreVersion } from './store';
import styles from './phone.module.css';

/** One strip's controls, top to bottom (in the layer, or small under the pop-up's demo). */
export function PhoneControls({
  controls,
  float = false,
  scale = 1,
  side = 'left',
  reach = 0,
}: {
  controls: readonly PhoneControl[];
  float?: boolean;
  scale?: number;
  /** The strip they're in. */
  side?: 'left' | 'right';
  /** Float: how far a stick's area reaches into the game (px). */
  reach?: number;
}) {
  return (
    <>
      {controls.map((c) =>
        c.kind === 'stick' ? (
          <Stick key={c.id} control={c} float={float} scale={scale} side={side} reach={reach} />
        ) : c.kind === 'button' ? (
          <PhoneButton key={c.id} control={c} scale={scale} />
        ) : c.kind === 'toggle' ? (
          <PhoneToggle key={c.id} control={c} scale={scale} />
        ) : c.kind === 'pad' ? (
          <PhonePad key={c.id} control={c} scale={scale} />
        ) : (
          <p key={c.text} className={styles.note}>
            {c.text}
          </p>
        ),
      )}
    </>
  );
}

export function PhoneGameLayer({
  children,
  onStop,
  sides,
  corner,
}: {
  /** The game screen, laid out at 1280 × 960. */
  children: ReactNode;
  /** The Gallery: a STOP at the top of the right strip (the GPS's side buttons on a computer). */
  onStop?: (() => void) | undefined;
  /** A practice's RESTART and EXIT, in STOP's place (94-practice-postcards-and-version.md, section 2.2). */
  sides?: SideButtons | undefined;
  /** Online: how the other players are doing, at the top of the right strip (88, section 4). */
  corner?: ReactNode;
}) {
  const [store] = useState(createPhoneStore);
  useStoreVersion(store);
  const screen = usePhoneScreen();
  const L = phoneLayout(screen.width, screen.height, screen.safe);
  // The game reads it as it draws (pieces lifted above the finger, 64-touch-reworks.md,
  // section 11): set as the layer lays out, before the game under it renders.
  store.setUnitPx(L.scale * (GAME.width / SCENE.width));
  const scheme = store.scheme();
  const [choice] = usePhoneChoice(scheme?.game ?? '');
  const float = useJoysticks() === 'float';
  const scale = stickScale(useStickSize());
  const hint = hintFor(scheme, choice) ?? store.hint();
  const reach = floatReachPx(scheme, choice, L.scene.w);
  // Someone else's practice: nothing here plays it.
  const watching = !!sides?.says?.watching;
  // `screen`: a finger on a strip's empty part goes to the game's gestures.
  const touch = !watching && screenFor(scheme, choice) ? stripTouch(() => store.screen()) : null;

  const strip = (side: 'left' | 'right', s: Strip) => (
    <div
      className={styles.strip}
      data-side={side}
      data-screen={touch ? '' : undefined}
      style={{ left: s.usable.x, top: s.usable.y, width: s.usable.w, height: s.usable.h }}
      {...touch}
    >
      {side === 'left' && sides && <PracticeStrip left={sides.left} says={sides.says} beside />}
      {side === 'left' && hint && !watching && (
        <p className={styles.hint} style={{ fontSize: BALANCE.phone.hintPx }}>
          <TriText text={hint} />
        </p>
      )}
      {side === 'right' && onStop && (
        <button type="button" className={styles.stop} data-sound="ui.cancel" onClick={onStop}>
          STOP
        </button>
      )}
      {side === 'right' && sides && (
        <span className={styles.sides}>
          {(['top', 'bottom'] as const).map((k) => {
            const b = sides[k];
            return (
              b && (
                <button
                  key={k}
                  type="button"
                  className={styles.stop}
                  data-glow={b.glow || undefined}
                  disabled={!b.onPress}
                  data-sound={k === 'top' ? 'confirm' : 'ui.cancel'}
                  onClick={() => b.onPress?.()}
                >
                  {b.label}
                </button>
              )
            );
          })}
        </span>
      )}
      {side === 'right' && corner}
      {!watching && (
        <div className={styles.controls}>
          <PhoneControls
            controls={controlsFor(side === 'left' ? scheme?.left : scheme?.right, choice)}
            float={float}
            scale={scale}
            side={side}
            reach={reach}
          />
        </div>
      )}
    </div>
  );

  // It fades in over [0.18 s] (63-phone-patch.md, section 8); the game is
  // ready as soon as it's handed over, so the mark shows only if it isn't.
  return createPortal(
    <PhoneStoreContext.Provider value={store}>
      <FadeIn
        className={styles.layer}
        data-phone-layer=""
        sec={BALANCE.phone.screens.layerFadeSec}
        scale={1}
        ready={children != null && children !== false}
      >
        <span className={styles.safe} style={{ left: 0, width: screen.safe.left }} />
        <span className={styles.safe} style={{ right: 0, width: screen.safe.right }} />
        <div
          className={styles.scene}
          style={{ left: L.scene.x, top: L.scene.y, width: L.scene.w, height: L.scene.h }}
        >
          <div
            className={styles.game}
            style={
              {
                width: GAME.width,
                height: GAME.height,
                transform: `scale(${L.scale})`,
              } as CSSProperties
            }
          >
            {children}
          </div>
        </div>
        {strip('left', L.left)}
        {strip('right', L.right)}
      </FadeIn>
    </PhoneStoreContext.Provider>,
    document.body,
  );
}
