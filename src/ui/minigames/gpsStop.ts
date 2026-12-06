/**
 * The TrailMate's STOP (49-tutorial-gallery-and-rewards.md, section 2): only
 * in test mode (the Gallery), and only while a game plays. In a hike the side
 * buttons stay decoration.
 */

/** Where the minigame flow is: the pop-up, turning, playing, or turning back. */
export type FlowStage = 'popup' | 'turning' | 'playing' | 'returning';

export function stopFor(
  testMode: boolean,
  stage: FlowStage,
  onStop: (() => void) | undefined,
): { onStop: () => void } | Record<string, never> {
  return testMode && onStop && stage === 'playing' ? { onStop } : {};
}
