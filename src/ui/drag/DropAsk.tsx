/**
 * A small menu where something was dropped (42-phase-12e.md, section 7): a
 * pack thing let go over the trail map offers its use and DROP, or RETURN TO
 * NATURE. Choosing doesn't ask again. The ×, Esc or a click elsewhere closes it
 * without doing anything, and the thing stays in the pack.
 */
import { useEffect, useRef } from 'react';
import { useStageSize } from '../stage/StageContext';
import styles from './DropAsk.module.css';

export interface DropAskOption {
  label: string;
  onChoose(): void;
  /** DROP shows in red. */
  tone?: 'danger';
}

export interface DropAskProps {
  /** Where it was dropped, in stage pixels. */
  at: { x: number; y: number };
  title: string;
  text?: string;
  options: DropAskOption[];
  onCancel(): void;
}

const WIDTH = 280;

export function DropAsk({ at, title, text, options, onCancel }: DropAskProps) {
  const first = useRef<HTMLButtonElement>(null);
  // The stage's size: 1600 × 1000, or the phone stage's (70-phone-hike.md, section 2).
  const stage = useStageSize();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) onCancel();
    };
    window.addEventListener('keydown', onKey);
    const later = window.setTimeout(() => window.addEventListener('pointerdown', onDown), 0);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(later);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [onCancel]);

  // Just right of the drop point, kept on the stage.
  const left = Math.min(stage.width - WIDTH - 16, Math.max(16, at.x + 16));
  const top = Math.min(stage.height - 200, Math.max(16, at.y - 40));
  return (
    <div
      ref={box}
      className={styles.ask}
      style={{ left, top, width: WIDTH }}
      role="dialog"
      aria-label={title}
    >
      <span className={styles.head}>
        <span className={styles.title}>{title}</span>
        <button type="button" className={styles.close} aria-label="Cancel" onClick={onCancel}>
          ×
        </button>
      </span>
      {text && <span className={styles.text}>{text}</span>}
      <div className={styles.buttons}>
        {options.map((o, i) => (
          <button
            key={o.label}
            ref={i === 0 ? first : undefined}
            type="button"
            className={styles.choose}
            data-tone={o.tone}
            onClick={o.onChoose}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
