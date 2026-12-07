/**
 * Line ink on the graph's parchment (54-difficulty-storm-and-food.md,
 * section 9.2): a party color too pale for a 2.2 px line uses a darker step
 * of the same hue that reaches 3:1 against the plot's paper (#FBF5E6).
 *
 * Contrast is WCAG's: the relative luminance of each color, then
 * (lighter + 0.05) / (darker + 0.05). Today only the third spot's gold
 * (#EBC04A, Ellie's) falls short, and its step is the spec's #B07F0A; any
 * other color that falls short is darkened in HSL, keeping its hue and
 * saturation, until it reaches the line.
 */
import { BALANCE } from '../../config/balance';

const G = BALANCE.hikeGraph;

/** The spec's darker steps for party colors that fall short (54, section 9.2). */
const STEPS: Readonly<Record<string, string>> = { '#EBC04A': '#B07F0A' };

type Rgb = readonly [number, number, number];

/** "#RGB" or "#RRGGBB" as 0–255 channels, or null. */
export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  const at = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return [at(0), at(2), at(4)];
}

const toHex = (rgb: Rgb): string =>
  `#${rgb
    .map((c) =>
      Math.round(Math.max(0, Math.min(255, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`.toUpperCase();

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

/** WCAG contrast ratio between two colors, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === rr
      ? (gg - bb) / d + (gg < bb ? 6 : 0)
      : max === gg
        ? (bb - rr) / d + 2
        : (rr - gg) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** The hue (degrees) of a color, for checking a step keeps it. */
export function hueOf(hex: string): number {
  const rgb = parseHex(hex);
  return rgb ? rgbToHsl(rgb)[0] : 0;
}

/**
 * The ink for a line in this color on the plot: the color itself when it
 * reaches [3]:1 against the paper, else a darker step of its hue that does.
 */
export function lineInk(
  color: string,
  paper: string = G.plotPaper,
  min: number = G.inkContrast,
): string {
  const rgb = parseHex(color);
  if (!rgb || contrast(color, paper) >= min) return color;
  const known = STEPS[toHex(rgb)];
  if (known && contrast(known, paper) >= min) return known;
  const [h, s, l] = rgbToHsl(rgb);
  for (let step = l; step > 0; step -= 0.005) {
    const ink = toHex(hslToRgb(h, s, step));
    if (contrast(ink, paper) >= min) return ink;
  }
  return '#000000';
}
