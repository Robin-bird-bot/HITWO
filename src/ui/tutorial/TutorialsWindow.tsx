/**
 * The Tutorials window (49-tutorial-gallery-and-rewards.md, section 9.1):
 * How Do You Hike?'s look, with FULL TUTORIAL on top and a button for each
 * lesson. A lesson this pass has finished shows a check.
 */
import type { CSSProperties } from 'react';
import { LESSONS } from '../../content/tutorial';
import { Icon } from '../icons/Icon';
import { Tri } from '../icons/Tri';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { LESSON_ICONS, TUTORIAL_COLOR } from './look';
import styles from './Tutorial.module.css';

export function TutorialsWindow({
  passName,
  finished,
  onStart,
  onBack,
  onClose,
}: {
  passName: string;
  /** The lessons this pass has finished, by id. */
  finished: readonly string[];
  /** FULL TUTORIAL (null) or one lesson (its index). */
  onStart(lesson: number | null): void;
  onBack(): void;
  onClose(): void;
}) {
  return (
    <ParchWindow
      kicker={`TUTORIAL · ${passName.toUpperCase()}`}
      kickerColor={TUTORIAL_COLOR}
      title="Learn to Hike"
      box={{ left: 230, top: 50, width: 1140, height: 900 }}
      onClose={onClose}
    >
      <div className={styles.lessons} data-tut="tutorials-window">
        <button
          type="button"
          className={styles.full}
          style={{ '--c': TUTORIAL_COLOR } as CSSProperties}
          onClick={() => onStart(null)}
        >
          <b>FULL TUTORIAL</b>
          <small>Every lesson, in order.</small>
          <span className={`${parch.pix} ${styles.go}`}>
            START <Tri dir="right" />
          </span>
        </button>
        <div className={styles.grid}>
          {LESSONS.map((l, i) => {
            const done = finished.includes(l.id);
            return (
              <button
                key={l.id}
                type="button"
                className={styles.lesson}
                data-done={done || undefined}
                aria-label={`${l.n}. ${l.name}${done ? ' (finished)' : ''}`}
                onClick={() => onStart(i)}
              >
                <span className={styles.num}>
                  <Icon name={LESSON_ICONS[l.id] ?? 'help'} size={26} strokeWidth={2.2} />
                  <i>{l.n}</i>
                </span>
                <span className={styles.txt}>
                  <b>{l.name}</b>
                  <small>{l.line}</small>
                </span>
                {done && (
                  <span className={styles.check} aria-hidden="true">
                    <Icon name="check" size={22} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onBack}>
          <Tri dir="left" /> Back
        </button>
      </div>
    </ParchWindow>
  );
}
