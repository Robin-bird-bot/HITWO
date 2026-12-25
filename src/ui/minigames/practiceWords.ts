/** What practice says (docs/design/94-game-text.md, "Practice"). */
export const clickToPractice = (phone: boolean): string =>
  phone ? 'TAP TO PRACTICE' : 'CLICK TO PRACTICE';
export const practiceLabel = (game: string): string => `Practice ${game}`;
export const NO_PRACTICES_LEFT = 'NO PRACTICES LEFT';
export const leftWords = (n: number): string => `${n} LEFT`;
export const NOTHING_COUNTS = 'NOTHING COUNTS';
/** The end's subtitle. */
export const PRACTICE_NOTHING_COUNTS = `PRACTICE · ${NOTHING_COUNTS}`;
export const PRACTICE_PASSED = 'PRACTICE PASSED';
export const PRACTICE_FAILED = 'PRACTICE FAILED';
export const RESTART = 'RESTART';
export const EXIT = 'EXIT';
export const PRACTICE_AGAIN = 'PRACTICE AGAIN';
export const BACK_TO_PREPARE = 'BACK TO PREPARE';
