/**
 * The hiker selection screen's swirling background, behind the whole window
 * (backgroundGl.ts, drawn by useShaderCanvas). The bend follows the pointer
 * and drifts when it's away.
 *
 * The packing screen's TrailMate look uses the `dark` preset: the same paint,
 * darker and quieter, under a soft vignette.
 */
import { useMemo, useRef } from 'react';
import { useReducedMotion } from '../../app/useReducedMotion';
import { BG_PRESETS, selectShader, type BackgroundPresetId } from './backgroundGl';
import styles from './SelectBackground.module.css';
import { useShaderCanvas } from './useShaderCanvas';

export function SelectBackground({ preset = 'select' }: { preset?: BackgroundPresetId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();
  const colors = BG_PRESETS[preset];
  const spec = useMemo(() => selectShader(colors), [colors]);
  useShaderCanvas(ref, spec, reducedMotion);

  return (
    <div className={styles.backdrop} style={{ background: colors.deep }} aria-hidden="true">
      <canvas ref={ref} className={styles.canvas} />
      {preset === 'dark' && <div className={styles.vignette} />}
    </div>
  );
}
