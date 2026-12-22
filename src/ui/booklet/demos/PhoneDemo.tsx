/**
 * A demo that doesn't fit its phone box (81-booklet-second-edition.md,
 * section 9): the page shows its first frame, still, with TRY IT ⤢, which
 * opens it full screen over the booklet, with ✕ back to the page. Which demos
 * do this is `full` in the demos' list (`index.ts`).
 */
import { useState, type CSSProperties } from 'react';
import { useStageSize } from '../../stage/StageContext';
import { Board, DemoClose, DemoWindow } from './DemoParts';
import type { BookDemo } from './index';
import styles from './Demos.module.css';

/** The full screen's sheet: its gap round the stage, its header, and its own margins, in stage px. */
const SHEET = { gap: 6, head: 50, side: 14, bottom: 12 };

export function PhoneDemo({
  demo,
  color,
  onLink,
}: {
  demo: BookDemo;
  /** The page's section color, for the filled buttons. */
  color: string;
  onLink(page: string): void;
}) {
  const stage = useStageSize();
  const [open, setOpen] = useState(false);
  const room = {
    w: stage.width - 2 * (SHEET.gap + SHEET.side),
    h: stage.height - 2 * SHEET.gap - SHEET.head - SHEET.bottom,
  };
  const close = () => setOpen(false);
  return (
    <div className={styles.stillDemo}>
      <Board width={room.w} height={room.h} className={styles.stillBoard}>
        <div className={styles.stillFrame} aria-hidden="true" {...{ inert: '' }}>
          <demo.Demo phone onLink={onLink} />
        </div>
      </Board>
      {/* The whole picture opens it, not only the button. */}
      <button type="button" className={styles.openFull} onClick={() => setOpen(true)}>
        <span>TRY IT ⤢</span>
      </button>
      {open && (
        <DemoWindow>
          <div
            className={styles.fullSheet}
            style={{ '--color': color, inset: SHEET.gap } as CSSProperties}
            role="dialog"
            aria-label={demo.prompt}
          >
            <div className={styles.fullHead} style={{ height: SHEET.head }}>
              <p>{demo.prompt}</p>
            </div>
            <div
              className={styles.fullRoom}
              style={{ left: SHEET.side, top: SHEET.head, width: room.w, height: room.h }}
            >
              <demo.Demo
                phone
                onLink={(page) => {
                  close();
                  onLink(page);
                }}
              />
            </div>
            <DemoClose onClose={close} />
          </div>
        </DemoWindow>
      )}
    </div>
  );
}
