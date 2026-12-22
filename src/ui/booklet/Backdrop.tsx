/**
 * The booklet's backdrop (78-the-booklet.md, section 4.1; 81, section 8): a
 * pale green-gray with sunburst rays and halftone dots, and misty pines
 * across the window's bottom, over a mirrored copy on the right. It reaches
 * the whole window, past the stage's edges, as the menu's map does.
 */
import type { CSSProperties } from 'react';
import { backgroundFile } from '../hikers/cardData';
import { StageBleed } from '../stage/Stage';
import { useWindowBox } from '../stage/StageContext';
import styles from './Booklet.module.css';

/** How far it reaches past the stage's edges (Booklet.module.css, `.backdrop`). */
const PAD = 240;
/** The pines' share of the window's height, and where the mirrored copy starts (81, section 8). */
const PINES = { height: 0.62, mirrorFrom: 0.45 };

/** The sunburst's middle: the same on every page, so nothing jumps as one turns. */
const raysCenter = (phone: boolean, stage: { width: number; height: number }) =>
  phone ? { x: stage.width / 3, y: stage.height / 2 } : { x: 460, y: 470 };

export function Backdrop({
  phone,
  stage,
  still = false,
}: {
  phone: boolean;
  stage: { width: number; height: number };
  /** On the contact sheet: just behind its page, not the whole window. */
  still?: boolean;
}) {
  const whole = useWindowBox();
  const win = still ? { left: 0, top: 0, right: stage.width, bottom: stage.height } : whole;
  const rays = raysCenter(phone, stage);
  const pines = `url(${backgroundFile('backgrounds/239-forest-misty.webp', phone ? 'list' : 'lift')})`;
  const width = win.right - win.left;
  const height = (win.bottom - win.top) * PINES.height;
  const strip = (from: number): CSSProperties => ({
    left: PAD + win.left + width * from,
    width: width * (1 - from),
    top: PAD + win.bottom - height,
    height,
  });
  const backdrop = (
    <div className={styles.backdrop} aria-hidden="true">
      <div className={styles.rays} style={{ left: rays.x + PAD, top: rays.y + PAD }} />
      <div className={styles.dots} />
      <div className={styles.pines} style={strip(0)}>
        <div style={{ backgroundImage: pines }} />
      </div>
      <div className={styles.pines} data-mirror="" style={strip(PINES.mirrorFrom)}>
        <div style={{ backgroundImage: pines }} />
      </div>
    </div>
  );
  return still ? backdrop : <StageBleed>{backdrop}</StageBleed>;
}
