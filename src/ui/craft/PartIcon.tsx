/**
 * A recipe slot's picture (39-phase-12c.md, #13): a slot that takes
 * "Fish, Meat or Mushroom" or "Forest or River" shows each in turn, every
 * [1.5 s] with a quick fade, or all of them side by side where there's room
 * (the Recipe Book's open row). "Any resource" shows a ?.
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';
import type { RecipePart } from '../../engine/items/recipe';
import { useReducedMotion } from '../app/useReducedMotion';
import styles from './PartIcon.module.css';
import { partImages } from './partImages';

export function PartIcon({
  part,
  spread = false,
  q,
}: {
  part: RecipePart | undefined;
  /** Show every choice side by side instead of one at a time. */
  spread?: boolean;
  /** The class for the ? of "any resource". */
  q?: string | undefined;
}) {
  const imgs = partImages(part);
  if (!imgs.length) return <span className={q}>?</span>;
  if (imgs.length === 1) return <img src={imgs[0]} alt="" />;
  if (spread) {
    return (
      <span className={styles.spread}>
        {imgs.map((src) => (
          <img key={src} src={src} alt="" />
        ))}
      </span>
    );
  }
  return <Cycle imgs={imgs} />;
}

function Cycle({ imgs }: { imgs: string[] }) {
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setAt((i) => i + 1), BALANCE.ui.recipeCycleMs);
    return () => window.clearInterval(id);
  }, [reduced, imgs.length]);
  const on = at % imgs.length;
  return (
    <span className={styles.cycle}>
      {imgs.map((src, k) => (
        <img key={src} src={src} alt="" data-on={k === on || undefined} />
      ))}
    </span>
  );
}
