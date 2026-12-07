/**
 * An on-screen button for a phone, over a game's scene (in scene units):
 * held (◀ ▶) or tapped (JUMP). Its press and its let-go don't reach the scene
 * below.
 */
import ui from '../gpsUi.module.css';

export function Pad({
  label,
  x,
  y = 172,
  width = 34,
  onDown,
  onUp,
}: {
  label: string;
  x: number;
  y?: number;
  width?: number;
  onDown(): void;
  onUp?(): void;
}) {
  return (
    <button
      type="button"
      className={ui.button}
      onPointerDown={(e) => {
        e.stopPropagation();
        onDown();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        onUp?.();
      }}
      onPointerLeave={onUp}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height: 18,
        fontSize: 7,
        opacity: 0.85,
      }}
    >
      {label}
    </button>
  );
}
