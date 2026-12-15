/**
 * Today's look on the phone stage (70-phone-hike.md, section 9.3): the
 * screens and windows not laid out for a phone yet are drawn exactly as on
 * the 1600 × 1000 stage, on their own 1600 × 1000 box scaled to fit the
 * whole window and centred, with today's dark letterbox round it.
 *
 * Inside, they get their own `StageContext` (the phone stage's and the box's
 * scale and offsets together, so pointer math is right), their own top
 * layer (their tooltips stay with them) and `useStageSize()` 1600 × 1000.
 * `z` is the screen's own z-index (its root's, on the stacking scale): the
 * box keeps its place among the phone stage's layers.
 *
 * Off the phone stage (a computer, Phone mode on OLD, or a box inside a box)
 * it's nothing: the children render as they always have.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { computerBoxFit, windowOnStage } from './fitStage';
import {
  StageContext,
  StageLayoutContext,
  TopLayerContext,
  useBleed,
  usePhoneStage,
  useStage,
} from './StageContext';
import styles from './ComputerBox.module.css';

export function ComputerBox({ z, children }: { z: string; children: ReactNode }) {
  const phone = usePhoneStage();
  const outer = useStage();
  const bleed = useBleed();
  const width = bleed?.width ?? 0;
  const height = bleed?.height ?? 0;
  const [topLayer, setTopLayer] = useState<HTMLDivElement | null>(null);
  const placed = useMemo(
    () =>
      phone && width > 0 && height > 0
        ? {
            ...computerBoxFit(outer, { width, height }),
            window: windowOnStage(width, height, outer),
          }
        : null,
    [phone, outer, width, height],
  );
  if (!placed) return <>{children}</>;
  const { fit, box, window: win } = placed;
  const transform = `translate(${box.left}px, ${box.top}px) scale(${box.scale})`;
  return (
    <div className={styles.wrap} style={{ zIndex: z }}>
      <div
        className={styles.letterbox}
        style={{
          left: win.left,
          top: win.top,
          width: win.right - win.left,
          height: win.bottom - win.top,
        }}
      />
      <div className={styles.content} style={{ width: fit.width, height: fit.height, transform }}>
        <StageContext.Provider value={fit}>
          <StageLayoutContext.Provider value="computer">
            <TopLayerContext.Provider value={topLayer}>{children}</TopLayerContext.Provider>
          </StageLayoutContext.Provider>
        </StageContext.Provider>
      </div>
      <div className={styles.tips} style={{ width: fit.width, height: fit.height, transform }}>
        <div ref={setTopLayer} className={styles.topLayer} />
      </div>
    </div>
  );
}
