/**
 * A tiny 3 × 5 pixel font (the title prototype's `tinyText`), for the save
 * line under CONTINUE ("DAY 3 · MEADOW"): drawn on a small canvas with a dark
 * shadow and shown at 5×, nearest-neighbour (39-phase-12c.md, section 24).
 */
import { useEffect, useRef } from 'react';
import { TINY, tinyWidth } from './tinyFont';

export function TinyText({
  text,
  color = '#e3c6ee',
  className,
}: {
  text: string;
  color?: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const glyphs = [...text.toUpperCase()].map((ch) => TINY[ch] ?? TINY[' ']!);
  const w = tinyWidth(glyphs);
  const h = 7;
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    g.clearRect(0, 0, w, h);
    const on: [number, number][] = [];
    let x = 2;
    for (const glyph of glyphs) {
      glyph.forEach((row, y) => {
        [...row].forEach((ch, i) => {
          if (ch === '1') on.push([x + i, y + 1]);
        });
      });
      x += glyph[0]!.length + 1;
    }
    g.fillStyle = '#231a24';
    for (const [px, py] of on) g.fillRect(px + 1, py + 1, 1, 1);
    g.fillStyle = color;
    for (const [px, py] of on) g.fillRect(px, py, 1, 1);
  });
  return (
    <canvas
      ref={ref}
      className={className}
      width={w}
      height={h}
      role="img"
      aria-label={text}
      style={{ width: w * 5, height: h * 5, imageRendering: 'pixelated' }}
    />
  );
}
