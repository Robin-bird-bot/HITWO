/**
 * The Trail Post stamp's colors (43-phase-12f.md, section 1), worked out from
 * a hiker's path colors:
 *
 * - **Picked:** the engraved panel is the path's class color mixed [42%]
 *   toward #1E1A2A; the art window is the color over the paper.
 * - **Not picked:** the panel drifts through all three colors, each darkened
 *   the same way; the window drifts through them mixed [55%] toward the paper.
 * - **Words on a color:** white, or dark (#2B2520) when the color is light
 *   (luminance over [0.42]).
 */
import { BALANCE } from '../../config/balance';

const S = BALANCE.ui.trailPost;
export const PAPER = '#F7F1E3';
export const INK = '#2B2520';

const rgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};

/** `a` mixed `t` of the way toward `b`. */
export function mix(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  return `#${A.map((v, i) =>
    Math.round(v + ((B[i] ?? v) - v) * t)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`;
}

/** The engraved panel's color for a class color. */
export const stampDark = (color: string): string => mix(color, S.darkTo, S.dark);
/** The art window's drifting color for a class color. */
export const stampLight = (color: string): string => mix(color, PAPER, S.light);

/** Relative luminance (WCAG), 0 to 1. */
export function luminance(color: string): number {
  const [r, g, b] = rgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Words on a class color: white, or dark on a light color. */
export const inkOn = (color: string): string => (luminance(color) > S.lightInk ? INK : '#FFFFFF');

/**
 * The stamp for a card: its color when a path is picked, or the three colors
 * it drifts through when none is.
 */
export function stampOf(
  colors: readonly string[],
  picked: number | undefined,
):
  | { drift: false; color: string; dark: string }
  | { drift: true; darks: string[]; lights: string[] } {
  const pickedColor = picked !== undefined ? colors[picked] : undefined;
  if (pickedColor) return { drift: false, color: pickedColor, dark: stampDark(pickedColor) };
  const three = [0, 1, 2].map((i) => colors[i] ?? colors[colors.length - 1] ?? '#55524C');
  return { drift: true, darks: three.map(stampDark), lights: three.map(stampLight) };
}
