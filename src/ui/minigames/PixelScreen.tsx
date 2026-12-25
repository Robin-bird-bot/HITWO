/**
 * The puzzle minigames' screen (docs/design/11-minigames-puzzles.md, "Screen"):
 * a 320 × 240 scene, scaled up at a whole-number scale where it fits (like
 * the pixel art), on the screen's own green so any letterbox
 * doesn't show. Everything inside is laid out in scene units: CSS `zoom`
 * scales it, so sprites stay nearest-neighbor and text stays sharp. In a
 * shared puzzle online, the other players' pointers are drawn on top.
 */
import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react';
import { SCENE } from '../../minigames/screen';
import { SCREEN_GREEN } from '../../minigames/greens';
import { PeerPointers } from './PeerPointers';
import { usePixelFrame } from './usePixelFrame';
import styles from './PixelScreen.module.css';

export const PixelScreen = forwardRef<
  HTMLDivElement,
  {
    /** Measure the whole-number scale (the game); previews just fill. */
    measure?: boolean;
    children: ReactNode;
    className?: string;
    /** No green behind it: laid over another screen (the end screen over the game). */
    transparent?: boolean;
  }
>(function PixelScreen({ measure = true, children, className, transparent = false }, sceneRef) {
  const outer = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  useImperativeHandle(sceneRef, () => scene.current!, []);
  const frame = usePixelFrame(outer, measure);
  return (
    <div
      ref={outer}
      className={`${styles.screen} ${className ?? ''}`}
      style={transparent ? undefined : { background: SCREEN_GREEN }}
    >
      <div
        className={styles.frame}
        style={{
          left: frame.x,
          top: frame.y,
          width: SCENE.width * frame.unit,
          height: SCENE.height * frame.unit,
        }}
      >
        <div ref={scene} className={styles.scene} style={{ zoom: frame.unit }}>
          {children}
          {measure && !transparent && <PeerPointers scene={scene} />}
        </div>
      </div>
    </div>
  );
});
