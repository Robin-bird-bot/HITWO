/**
 * The map under what covers it (75-phone-memory-for-real.md, section 5). Its
 * loops (the land's shimmer and rain, the water, the weather, the Nightmare
 * Lands' fire, the night lights) stop on their last frame whenever something
 * covers the map, and the map's viewport is hidden (`visibility: hidden`, so
 * its sizes and camera stay) under the screens that cover all of it. When the
 * cover lifts, the map draws once and its loops start again.
 */
export interface MapCoverInput {
  /** The injury flash's hold: a window, the reveal, a pop-up, a big screen, the loading screen. */
  injuryHold: boolean;
  /** The Ranger Station is the screen. */
  station: boolean;
  /** A minigame's flow is up (its pop-up too). */
  minigame: boolean;
  /** The minigame is past its pop-up's PLAY, until it turns back for the end screen. */
  minigamePlaying: boolean;
  /** The night camp recap, with its level reel. */
  recap: boolean;
  /** The Woods Monster's VHS screen covers all of it (84, section 2.4). */
  monster?: boolean;
}

export interface MapCover {
  /** The map's loops stop on their last frame. */
  paused: boolean;
  /** The viewport is hidden: a screen covers all of it. */
  hidden: boolean;
}

/**
 * The night recap shows the map blurred behind it, so the map stays there,
 * still (Wyatt, Dec 21); it's hidden only under the station and a minigame.
 */
export function mapCover(s: MapCoverInput): MapCover {
  const hidden = s.station || (s.minigame && s.minigamePlaying) || !!s.monster;
  return { hidden, paused: hidden || s.injuryHold || s.minigame || s.recap };
}
