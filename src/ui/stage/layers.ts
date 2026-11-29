/**
 * The stacking scale (36-phase-12b.md, section 1), the same numbers as the
 * `--layer-*` variables in `src/styles/tokens.css`. Bottom to top:
 *
 * - **map:** the land, paths, tiles, tokens and the night's lighting;
 * - **mapUi:** the party frames, the wheel, the side panel, pills, map
 *   controls and the next-step button;
 * - **windows:** every window and pop-up over the map (challenge, scavenge,
 *   craft, Wonder, night event, the station, infoboard, confirm dialogs, the
 *   item card);
 * - **overlays:** the night recap, the hiker picker, level-ups, the hike's
 *   end and the loading screens;
 * - **transitions:** the spotlight, the station sign and the clock wipe;
 * - **toasts:** toasts, hints, hover previews and dragged things.
 */
export const LAYERS = {
  map: 0,
  mapUi: 30,
  windows: 100,
  overlays: 200,
  transitions: 300,
  toasts: 400,
} as const;

export type Layer = keyof typeof LAYERS;

const VAR: Record<string, Layer> = {
  '--layer-map': 'map',
  '--layer-map-ui': 'mapUi',
  '--layer-windows': 'windows',
  '--layer-overlays': 'overlays',
  '--layer-transitions': 'transitions',
  '--layer-toasts': 'toasts',
};

/** A CSS z-index on the scale as a number: `var(--layer-windows)` or `calc(var(--layer-windows) + 10)`. */
export function zIndexValue(css: string): number | null {
  const m = /^(?:calc\()?var\((--layer-[\w-]+)\)(?:\s*\+\s*(\d+)\))?$/.exec(css.trim());
  const layer = m && VAR[m[1]!];
  if (!m || !layer) return /^-?\d+$/.test(css.trim()) ? Number(css) : null;
  return LAYERS[layer] + Number(m[2] ?? 0);
}
