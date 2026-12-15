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
