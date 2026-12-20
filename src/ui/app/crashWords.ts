/**
 * The words for a reopened hike and the crash guard (68-hike-lag-and-
 * crashes.md, section 5; 68-69-game-text.md).
 */

/** The big button under a reopened hike's card: `CONTINUE: WHACKOON`. */
export const continueLabel = (name: string): string => `CONTINUE: ${name.toUpperCase()}`;

/** Under it after a crash, or a small note where there's no button (DM Sans). */
export const PICKED_UP = 'The game closed unexpectedly last time, so it picked up here.';

/** Settings → TESTING (debug only). */
export const CLEAR_BUSY = 'Clear the busy marker';

/**
 * Crash breadcrumbs (74-stamps-daily-and-pass-and-play.md, section 5.3;
 * 74-game-text.md): where the last session was when it ended suddenly.
 */
export const SUDDEN_NONE = 'No sudden endings recorded.';
export const SUDDEN_COPY = 'COPY';
export const SUDDEN_COPIED = 'COPIED';

/** `The last session ended suddenly: TRAIL · zoom 2.4 · panning · 12:41`. */
export function suddenLine(c: {
  screen: string;
  zoom: number | null;
  panning: boolean;
  t: number;
}): string {
  const parts = [c.screen.toUpperCase()];
  if (c.zoom !== null) parts.push(`zoom ${Math.round(c.zoom * 10) / 10}`);
  parts.push(c.panning ? 'panning' : 'not panning');
  parts.push(new Date(c.t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));
  return `The last session ended suddenly: ${parts.join(' · ')}`;
}
