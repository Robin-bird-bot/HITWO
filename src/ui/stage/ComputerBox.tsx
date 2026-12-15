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
  // Today's dark bars, only round the box: inside it, what's behind (the map) shows through
  // wherever the screen itself doesn't paint, as it does on the 1600 × 1000 stage.
  const right = box.left + fit.width * box.scale;
  const bottom = box.top + fit.height * box.scale;
  const bars = [
    { left: win.left, top: win.top, width: win.right - win.left, height: box.top - win.top },
    { left: win.left, top: bottom, width: win.right - win.left, height: win.bottom - bottom },
    { left: win.left, top: box.top, width: box.left - win.left, height: bottom - box.top },
    { left: right, top: box.top, width: win.right - right, height: bottom - box.top },
  ].filter((b) => b.width > 0.5 && b.height > 0.5);
  return (
    <div className={styles.wrap} style={{ zIndex: z }}>
      {bars.map((b, i) => (
        <div key={i} className={styles.letterbox} style={b} />
      ))}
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
