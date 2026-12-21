/** The land's rain and shimmer loop (75-phone-memory-for-real.md, section 5). */
/**
 * Does the land's loop run (the rain drifting and the heat's shimmer, about 30
 * frames a second)? Only while something moves, motion isn't reduced, WebGL is
 * there, and nothing covers the map (75, section 5).
 */
export const landLoopRuns = (s: {
  moving: boolean;
  reduceMotion: boolean;
  gl: boolean;
  paused: boolean;
}): boolean => s.moving && !s.reduceMotion && s.gl && !s.paused;
