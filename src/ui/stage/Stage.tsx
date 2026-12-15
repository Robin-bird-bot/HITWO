import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { viewSize } from '../app/fromScreen';
import { NO_SAFE_AREA, type SafeArea } from '../minigames/phone/layout';
import { readSafeArea, watchPhoneScreen } from '../minigames/phone/screen';
import { fitPhoneStage, fitStage, type StageFit } from './fitStage';
import { TitleTips } from '../touch/TitleTips';
import {
  BleedContext,
  StageContext,
  StageLayoutContext,
  TopLayerContext,
  useBleed,
  useStage,
  type StageLayout,
} from './StageContext';
import { publishStage, unpublishStage } from './liveStage';
import styles from './Stage.module.css';

const sameSafe = (a: SafeArea, b: SafeArea): boolean =>
  a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom;

/**
 * The phone's safe areas (the notch's sides and the home bar), kept while
 * `on`; read only then, so the 1600 × 1000 stage never asks.
 */
function useSafeArea(on: boolean): SafeArea {
  const [safe, setSafe] = useState<SafeArea>(() => (on ? readSafeArea() : NO_SAFE_AREA));
  useEffect(() => {
    if (!on) return;
    return watchPhoneScreen((screen) =>
      setSafe((was) => (sameSafe(was, screen.safe) ? was : screen.safe)),
    );
  }, [on]);
  return on ? safe : NO_SAFE_AREA;
}

/**
 * Lays children out on the 1600×1000 stage, scaled to fit the window and
 * centered. A `backdrop` fills the whole window behind it, letterbox included
 * (the selection screen's swirling background), and a screen can put its
 * own backdrop there with `StageBleed` (the menu's map).
 *
 * `layout="phone"` (70-phone-hike.md, section 2; only the game screen asks,
 * with `usePhoneLayout()`): the phone stage instead, [440] tall and as wide
 * as the safe area allows, inside the safe area (`fitPhoneStage`). What's
 * on it may reach past its edges (the map bleeds to the whole window).
 */
export function Stage({
  children,
  backdrop,
  layout = 'computer',
}: {
  children: ReactNode;
  backdrop?: ReactNode;
  layout?: StageLayout;
}) {
  const phone = layout === 'phone';
  const viewportRef = useRef<HTMLDivElement>(null);
  // Played sideways anyway (63-phone-patch.md, section 16), the window is the turned box.
  const [computerFit, setFit] = useState<StageFit>(() => {
    const v = viewSize();
    return fitStage(v.width, v.height);
  });
  const [view, setView] = useState(() => {
    const v = viewSize();
    return { w: v.width, h: v.height };
  });
  const safe = useSafeArea(phone);
  const phoneFit = useMemo(
    () => (phone ? fitPhoneStage({ width: view.w, height: view.h }, safe) : null),
    [phone, view, safe],
  );
  const fit = phoneFit ?? computerFit;
  const [topLayer, setTopLayer] = useState<HTMLDivElement | null>(null);
  const [bleedLayer, setBleedLayer] = useState<HTMLDivElement | null>(null);
  const bleed = useMemo(
    () => ({ el: bleedLayer, width: view.w, height: view.h }),
    [bleedLayer, view],
  );

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const update = () => {
      const w = viewport.clientWidth;
      const h = viewport.clientHeight;
      setFit(fitStage(w, h));
      setView((v) => (v.w === w && v.h === h ? v : { w, h }));
    };
    update();
    // Covers window resizes, rotation and phone browser bars showing or hiding.
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  // The live stage, for what sits outside it (the tutorial's overlay) or above it (70, section 12).
  const [id] = useState(() => Symbol('stage'));
  useLayoutEffect(() => publishStage(id, { fit, layout }), [id, fit, layout]);
  useLayoutEffect(() => () => unpublishStage(id), [id]);

  return (
    <div ref={viewportRef} className={styles.viewport}>
      {backdrop}
      <div ref={setBleedLayer} className={styles.bleed} />
      <div
        className={styles.stage}
        data-stage=""
        data-layout={phone ? 'phone' : undefined}
        style={{
          width: fit.width,
          height: fit.height,
          transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.scale})`,
        }}
      >
        <StageContext.Provider value={fit}>
          <StageLayoutContext.Provider value={layout}>
            <BleedContext.Provider value={bleed}>
              <TopLayerContext.Provider value={topLayer}>
                {children}
                {/* Phone mode: a long-press shows a title's words (60, section 9). */}
                <TitleTips />
              </TopLayerContext.Provider>
            </BleedContext.Provider>
          </StageLayoutContext.Provider>
        </StageContext.Provider>
        <div ref={setTopLayer} className={styles.topLayer} />
      </div>
    </div>
  );
}

/**
 * Draws its children behind the stage, on the whole window (63-phone-patch.md,
 * section 7): in stage pixels like the rest, but not cut off at the stage's
 * edges, so a wide window's sides show them too. The menu's map and its shade
 * live here. Outside a Stage (tests) they draw in place.
 */
export function StageBleed({ children }: { children: ReactNode }) {
  const bleed = useBleed();
  const fit = useStage();
  if (!bleed) return <>{children}</>;
  // The layer mounts with the stage, in the same commit: nothing shows a frame late.
  if (!bleed.el) return null;
  return createPortal(
    <div
      className={styles.bleedStage}
      style={{
        width: fit.width,
        height: fit.height,
        transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.scale})`,
      }}
    >
      {children}
    </div>,
    bleed.el,
  );
}
