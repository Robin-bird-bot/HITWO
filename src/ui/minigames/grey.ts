/**
 * A knocked-out hiker's grey, worked out once instead of filtered every frame
 * (86-phone-lag-fixes.md, section 2): the color CSS's
 * `grayscale(1) brightness(b)` would draw. A CSS filter inside a moving game
 * was redone on every frame; on a phone that cost more than the game itself.
 */

/** grayscale(1)'s weights (the Filter Effects spec), then brightness. */
export function greyLevel(r: number, g: number, b: number, brightness: number): number {
  return Math.max(
    0,
    Math.min(255, Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * brightness)),
  );
}

const hex2 = (n: number) => n.toString(16).padStart(2, '0');

/** `#rgb`, `#rrggbb` or `rgb()`/`rgba()` in grey; anything else comes back as it was. */
export function greyOf(color: string, brightness: number): string {
  const c = color.trim();
  let rgb: [number, number, number] | null = null;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c);
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
  const fn = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c);
  if (short)
    rgb = [1, 2, 3].map((i) => parseInt(short[i]! + short[i]!, 16)) as [number, number, number];
  else if (long) rgb = [1, 2, 3].map((i) => parseInt(long[i]!, 16)) as [number, number, number];
  else if (fn) rgb = [1, 2, 3].map((i) => Number(fn[i])) as [number, number, number];
  if (!rgb) return color;
  const v = hex2(greyLevel(rgb[0], rgb[1], rgb[2], brightness));
  return `#${v}${v}${v}`;
}
