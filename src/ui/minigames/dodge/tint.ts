/**
 * The party sprite in each hiker's color (docs/design/12-minigames-dodge.md,
 * section 1): person.png's white pixels are recolored, and the dark outline
 * stays. Made once per color in a canvas and kept.
 */
import { useEffect, useState } from 'react';
import { asset } from '../../../config/assets';
import { greyLevel } from '../grey';

const made = new Map<string, string>();

function tint(img: HTMLImageElement, color: string, grey?: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img.src;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const hex = color.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let i = 0; i < data.data.length; i += 4) {
    const white = data.data[i]! > 230 && data.data[i + 1]! > 230 && data.data[i + 2]! > 230;
    if (white && data.data[i + 3]! > 0) {
      data.data[i] = r ?? 255;
      data.data[i + 1] = g ?? 255;
      data.data[i + 2] = b ?? 255;
    }
    // A knocked-out hiker's copy: grey all over, as grayscale(1) brightness(grey) drew it.
    if (grey !== undefined && data.data[i + 3]! > 0) {
      const v = greyLevel(data.data[i]!, data.data[i + 1]!, data.data[i + 2]!, grey);
      data.data[i] = v;
      data.data[i + 1] = v;
      data.data[i + 2] = v;
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL();
}

/** A knocked-out hiker's sprite in `useTinted`: the tint in grey (86-phone-lag-fixes.md, section 2). */
export const outKey = (color: string): string => `${color}~out`;
/** The grey's brightness: what the slots' filter used. */
const OUT_BRIGHTNESS = 0.7;

/** The tinted sprites for these colors (and each one's grey, under `outKey`) (missing ones fall back to the plain sprite until ready). */
export function useTinted(colors: readonly string[]): Readonly<Record<string, string>> {
  const key = [...new Set(colors)].join(',');
  const [tints, setTints] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      colors
        .flatMap((c) => [c, outKey(c)])
        .flatMap((k) => (made.has(k) ? [[k, made.get(k)!]] : [])),
    ),
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      const out: Record<string, string> = {};
      for (const c of key.split(',')) {
        if (!c) continue;
        if (!made.has(c)) made.set(c, tint(img, c));
        if (!made.has(outKey(c))) made.set(outKey(c), tint(img, c, OUT_BRIGHTNESS));
        out[c] = made.get(c)!;
        out[outKey(c)] = made.get(outKey(c))!;
      }
      setTints(out);
    };
    img.src = asset('minigames/dodge/person.png');
  }, [key]);
  return tints;
}
