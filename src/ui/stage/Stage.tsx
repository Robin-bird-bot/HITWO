import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { viewSize } from '../app/fromScreen';
import { fitStage, STAGE_HEIGHT, STAGE_WIDTH, type StageFit } from './fitStage';
import { TitleTips } from '../touch/TitleTips';
import { BleedContext, StageContext, TopLayerContext, useBleed, useStage } from './StageContext';
import styles from './Stage.module.css';

/**
 * Lays children out on the 1600×1000 stage, scaled to fit the window and
 * centered. A `backdrop` fills the whole window behind it, letterbox included
 * (the selection screen's swirling background), and a screen can put its
 * own backdrop there with `StageBleed` (the menu's map).
 */
export function Stage({ children, backdrop }: { children: ReactNode; backdrop?: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  // Played sideways anyway (63-phone-patch.md, section 16), the window is the turned box.
  const [fit, setFit] = useState<StageFit>(() => {
    const v = viewSize();
    return fitStage(v.width, v.height);
  });
  const [view, setView] = useState(() => {
    const v = viewSize();
    return { w: v.width, h: v.height };
  });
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

  return (
    <div ref={viewportRef} className={styles.viewport}>
      {backdrop}
      <div ref={setBleedLayer} className={styles.bleed} />
      <div
        className={styles.stage}
        data-stage=""
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.scale})`,
        }}
      >
        <StageContext.Provider value={fit}>
          <BleedContext.Provider value={bleed}>
            <TopLayerContext.Provider value={topLayer}>
              {children}
              {/* Phone mode: a long-press shows a title's words (60, section 9). */}
              <TitleTips />
            </TopLayerContext.Provider>
          </BleedContext.Provider>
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
        width: STAGE_WIDTH,
        height: STAGE_HEIGHT,
        transform: `translate(${fit.left}px, ${fit.top}px) scale(${fit.scale})`,
      }}
    >
      {children}
    </div>,
    bleed.el,
  );
}
