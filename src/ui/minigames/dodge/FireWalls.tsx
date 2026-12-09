/**
 * Dodge's fire walls (56-custom-black-diamond-and-shop.md, section 10.3;
 * the look from mockups/tools/dodge-fire-walls.js): a band of pixel flames
 * up to [7] art pixels deep along the inside of each wall, dark red at the
 * wall through orange to pale yellow tips, redrawn every [0.11] s with a
 * spark now and then, and a soft orange glow [9] art pixels in. Still
 * flames under reduced motion. One art pixel is one scene unit.
 */
import { useEffect, useRef } from 'react';
import { BALANCE } from '../../../config/balance';
import styles from './Dodge.module.css';

const F = BALANCE.minigames.dodge.fireWalls;
const COLS = ['#7a1a0e', '#c2341a', '#ee6324', '#ffa53a', '#ffd86a', '#fff2b0'];

export function FireWalls({ w, h, reduced }: { w: number; h: number; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    let t = 0;
    const W = c.width;
    const H = c.height;
    const edge = (len: number, put: (i: number, d: number, col: string) => void) => {
      for (let i = 0; i < len; i++) {
        const high = Math.max(
          1,
          Math.round(
            3 +
              2.2 * Math.sin(i * 0.9 + t * 1.7) +
              1.6 * Math.sin(i * 2.3 - t * 2.9) +
              (!reduced && Math.random() < 0.15 ? 1 : 0),
          ),
        );
        const deep = Math.min(F.flameDepth, high);
        for (let d = 0; d < deep; d++) {
          const k = Math.min(
            COLS.length - 1,
            Math.floor((d / high) * COLS.length + (d === high - 1 ? 1 : 0)),
          );
          put(i, d, COLS[k]!);
        }
        if (!reduced && Math.random() < 0.05)
          put(i, high + 1 + Math.floor(Math.random() * 3), '#ffd86a');
      }
    };
    const draw = () => {
      t += 1;
      g.clearRect(0, 0, W, H);
      // A soft glow inward.
      for (let d = 0; d < F.glowDepth; d++) {
        g.fillStyle = `rgba(255,110,30,${0.12 * (1 - d / F.glowDepth)})`;
        g.fillRect(d, d, W - 2 * d, 1);
        g.fillRect(d, H - 1 - d, W - 2 * d, 1);
        g.fillRect(d, d, 1, H - 2 * d);
        g.fillRect(W - 1 - d, d, 1, H - 2 * d);
      }
      const dot = (x: number, y: number, col: string) => {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      };
      edge(W, (i, d, col) => dot(i, H - 1 - d, col)); // the floor's flames rise
      edge(W, (i, d, col) => dot(i, d, col)); // the top's hang
      edge(H, (i, d, col) => dot(d, i, col)); // left
      edge(H, (i, d, col) => dot(W - 1 - d, i, col)); // right
    };
    draw();
    if (reduced) return;
    // real time: the flames' flicker (a look; the walls burn on the game's clock).
    const timer = window.setInterval(draw, F.flickerSec * 1000);
    return () => window.clearInterval(timer);
  }, [w, h, reduced]);
  return (
    <canvas
      ref={ref}
      className={styles.fireWalls}
      width={Math.max(1, Math.round(w))}
      height={Math.max(1, Math.round(h))}
      aria-hidden="true"
    />
  );
}
