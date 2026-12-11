import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fitStage, STAGE_HEIGHT, STAGE_WIDTH, type StageFit } from './fitStage';
import { TitleTips } from '../touch/TitleTips';
import { StageContext, TopLayerContext } from './StageContext';
import styles from './Stage.module.css';

/**
 * Lays children out on the 1600×1000 stage, scaled to fit the window and
 * centered. A `backdrop` fills the whole window behind it, letterbox included
 * (the selection screen's swirling background).
 */
export function Stage({ children, backdrop }: { children: ReactNode; backdrop?: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<StageFit>(() => fitStage(window.innerWidth, window.innerHeight));
  const [topLayer, setTopLayer] = useState<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const update = () => setFit(fitStage(viewport.clientWidth, viewport.clientHeight));
    update();
    // Covers window resizes, rotation and phone browser bars showing or hiding.
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={viewportRef} className={styles.viewport}>
      {backdrop}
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
          <TopLayerContext.Provider value={topLayer}>
            {children}
            {/* Phone mode: a long-press shows a title's words (60, section 9). */}
            <TitleTips />
          </TopLayerContext.Provider>
        </StageContext.Provider>
        <div ref={setTopLayer} className={styles.topLayer} />
      </div>
    </div>
  );
}
