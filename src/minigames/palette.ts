/**
 * The minigames' colors (docs/design/10-minigames.md, "Art: the GPS
 * greens" and "Hikers"): the ten LCD greens, G0 (darkest) to G9
 * (lightest); each hiker's own color; and the red for mistakes and hits.
 * (They came from Bearrels' layout.json until it was removed, Nov 26.)
 */

export const LCD_GREENS: readonly string[] = [
  '#111A10',
  '#1D2918',
  '#2B3A23',
  '#3C4E2F',
  '#52653F',
  '#6A7E51',
  '#859A66',
  '#A0B37D',
  '#BAC995',
  '#D3DFAF',
];

/** Each hiker's minigame color, by art id. */
export const HIKER_COLORS: Readonly<Record<string, string>> = {
  finn: '#E2683C',
  ellie: '#4A8FD4',
  mom: '#EBC04A',
  wyatt: '#6FBF5A',
  gdog: '#B06BD0',
  wink: '#3FB8B0',
};

/** Mistakes and hits only. */
export const MISTAKE_RED = '#C8423A';

/** The dark and light reds of the Dec 6 mock-ups (50-gallery-mode-fixes-and-new-looks.md, section 10): a mistake's shadow and its glow. */
export const MISTAKE_RED_DARK = '#7E2420';
export const MISTAKE_RED_LIGHT = '#F0C9BF';

/** Hiker Dice's wipe-out only (section 10): the one place purple shows. */
export const WIPE_OUT_PURPLE = { mid: '#6B4A9A', dark: '#3B2560', light: '#D9C8F0' } as const;

/**
 * Wyatt's magma (section 9), dark to bright: rock, red rims, orange cracks,
 * yellow hot spots. Lava keeps its own colors, an exception to the greens.
 * The 32 × 32 tile drawn from them is `minigames/lava/magma.png`
 * (`tools/art/dec6/layers.py`).
 */
export const MAGMA = {
  rock: '#620E26',
  red: '#B22D24',
  orange: '#ED7423',
  yellow: '#F9C344',
} as const;
