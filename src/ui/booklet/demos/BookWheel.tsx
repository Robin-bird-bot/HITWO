/**
 * The real action wheel over a booklet board (81, section 7), a little
 * smaller than in the hike so its ring fits the board.
 */
import { ActionWheel } from '../../game/ActionWheel';
import type { WheelAction } from '../../game/wheel';
import styles from './Demos.module.css';

export function BookWheel({
  actions,
  at,
  scale = 0.8,
  title = '',
  night,
  only,
  onPick,
  onClose,
}: {
  actions: readonly WheelAction[];
  /** The token's middle, in the board's px. */
  at: { x: number; y: number };
  scale?: number;
  title?: string;
  night: boolean;
  only?: readonly string[];
  onPick(action: WheelAction): void;
  onClose(): void;
}) {
  return (
    <div className={styles.bookWheel} style={{ transform: `scale(${scale})` }}>
      <ActionWheel
        actions={actions}
        at={{ x: at.x / scale, y: at.y / scale }}
        title={title}
        night={night}
        {...(only ? { only } : {})}
        onPick={onPick}
        onClose={onClose}
      />
    </div>
  );
}
