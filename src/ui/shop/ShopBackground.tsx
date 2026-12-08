/**
 * The Trading Post's rays behind the whole window (shopShader.ts). The
 * plain purple shows until (or unless) it draws. A pack opening over the shop
 * passes `dim` ([0.55], 10.2).
 */
import { useMemo, useRef } from 'react';
import { useReducedMotion } from '../app/useReducedMotion';
import styles from '../select/background/SelectBackground.module.css';
import { useShaderCanvas } from '../select/background/useShaderCanvas';
import { SHOP_FALLBACK, shopShader } from './shopShader';

export function ShopBackground({ dim = 1 }: { dim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  const spec = useMemo(() => shopShader({ dim, still }), [dim, still]);
  useShaderCanvas(ref, spec, still);
  return (
    <div className={styles.backdrop} style={{ background: SHOP_FALLBACK }} aria-hidden="true">
      <canvas ref={ref} className={styles.canvas} data-shop-bg="" />
    </div>
  );
}
