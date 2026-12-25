/** The version on the menu (94-practice-postcards-and-version.md, section 1). */
export const VERSION = {
  // On its own line: the build counts merges since this line last changed.
  major: 1,
  title: 'Online co-op',
} as const;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * `B1`, then `B1.1`, `B1.2`... (a minor of 0, or one git couldn't count, isn't shown).
 * `beta` is VERSION's first number: no other line here may say its name with a
 * colon, or the build would start counting from that line's changes.
 */
export const versionLabel = (beta: number, minor: number | null): string =>
  minor ? `B${beta}.${minor}` : `B${beta}`;

/** The hover line: `Beta 1, update 4 · built Dec 25`, from the build's date (YYYY-MM-DD). */
export function versionTip(beta: number, minor: number | null, date: string): string {
  const [, month, day] = date.split('-').map(Number);
  const update = minor ? `, update ${minor}` : '';
  return `Beta ${beta}${update} · built ${MONTHS[month! - 1]} ${day}`;
}
