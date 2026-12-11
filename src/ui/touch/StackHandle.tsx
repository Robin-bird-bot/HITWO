/**
 * The stack handle (60-phone-controls.md, section 11): in Phone mode, every
 * stack of 2 or more resources (in a bag, at the workbench, at the station)
 * gets a small dark tab at its top-right corner with a two-squares icon.
 * Dragging from it takes the whole stack (`×4` on the ghost), as Shift-drag
 * does on a computer; dragging from anywhere else on the chip takes one.
 *
 * Put it inside the chip (which must be `position: relative`): the drag
 * starts on the chip, and the DragLayer sees the press began on the handle.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { useIsPhone } from '../app/device';
import { hasStackHandle } from './touch';
import styles from './StackHandle.module.css';

export function StackHandle({ stack }: { stack: number }) {
  const phone = useIsPhone();
  if (!hasStackHandle(phone, stack)) return null;
  const T = BALANCE.phone.trail;
  return (
    <span
      className={styles.handle}
      data-stack-handle=""
      aria-hidden="true"
      style={{ '--tab': `${T.handlePx}px`, '--touch': `${T.handleTouchPx}px` } as CSSProperties}
    >
      <span className={styles.tab}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="13" height="13" x="9" y="9" rx="2" />
          <path d="M5 15c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h9c1.1 0 2 .9 2 2v1" />
        </svg>
      </span>
    </span>
  );
}
