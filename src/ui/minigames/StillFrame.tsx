/**
 * Around every still frame in `PREVIEWS` (76-daily-paths-geocache-and-
 * gallery.md, section 6): the Minigame Gallery's tiles and pages, and the
 * testing tab's preview. A still makes no sound: the Gallery mounts and
 * unmounts its stills as they come near the view, and a game whose still is
 * built by playing it a little (Cocoa Counter) would sound off each time.
 *
 * The mute is a layout effect, so it runs before the game's own effects
 * (as `DemoRunner`'s does), and it lasts while the still is up. It mutes
 * every minigame sound, so a screen that plays the real game over its still
 * takes the still down first (GamePage, the testing tab).
 *
 * Its hikers also hold their still shade (`StillColors`, 76, section 4.2):
 * a still doesn't move.
 */
import { useLayoutEffect, type ReactNode } from 'react';
import { muteSounds } from './sound';
import { StillColors } from './useMinigameColor';

export function StillFrame({ children }: { children: ReactNode }) {
  useLayoutEffect(() => muteSounds(), []);
  return <StillColors.Provider value>{children}</StillColors.Provider>;
}
