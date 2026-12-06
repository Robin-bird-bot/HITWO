/** The text on a class card: dark ink or white, whichever reads better on the class's color. */
const lum = (hex: string): number => {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
};

const contrast = (a: number, b: number): number =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export const INK = '#2b2520';

export function inkOn(color: string): string {
  const c = lum(color);
  return contrast(c, lum(INK)) > contrast(c, 1) ? INK : '#ffffff';
}
