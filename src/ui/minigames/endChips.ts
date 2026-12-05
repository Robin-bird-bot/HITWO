/**
 * The end screen's change chips (47-opportunities-and-new-challenges.md,
 * section 1.1): what each hiker really lost or gained, as chips after
 * PASSED or FAILED. A row wraps to a second line when it must; past two
 * lines, the last chip reads "+N MORE" and tapping the row lists them all.
 */
import type { Change } from '../../engine/changes';

/** The chips' room on a line (scene px), and a pixel-font letter's width at their size. */
export const CHIP_ROOM = 88;
const LETTER = 2.3;
const ICON = 7.5;
const GAP = 3;

/** "−3", "+2". */
export const signed = (n: number): string => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Does this chip show the green icon (a resource or a stat)? */
export const hasIcon = (c: Change): boolean => c.kind === 'resource' || c.kind === 'stat';

/** The chip's words after any icon: "−3", "BLEEDING 2 PHASES", "TRAIL MIX −1", "+20 XP". */
export function chipText(c: Change): string {
  if (hasIcon(c)) return signed(c.count ?? 0);
  if (c.kind === 'xp') return `${signed(c.count ?? 0)} XP`;
  if (c.kind === 'caps') return `${signed(c.count ?? 0)} ${c.text}`;
  if (c.kind === 'item' || c.kind === 'uses') return `${c.text} ${signed(c.count ?? 0)}`;
  return c.text;
}

/** About how wide a chip is (scene px). */
export const chipWidth = (c: Change): number =>
  (hasIcon(c) ? ICON : 0) + chipText(c).length * LETTER;

/**
 * Which chips fit in two lines: the rest become "+N MORE" (which takes the
 * last place). `lines` is how many lines the row needs.
 */
export function fitChips(
  changes: readonly Change[],
  room = CHIP_ROOM,
): { shown: Change[]; more: number; lines: 1 | 2 } {
  let line = 1;
  let x = 0;
  const shown: Change[] = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i]!;
    const w = chipWidth(c);
    const next = x === 0 ? w : x + GAP + w;
    if (next <= room) {
      x = next;
      shown.push(c);
      continue;
    }
    if (line === 1) {
      line = 2;
      x = w;
      shown.push(c);
      continue;
    }
    // Past two lines: "+N MORE" takes the last place.
    const moreWord = `+${changes.length - shown.length} MORE`;
    while (shown.length && x + GAP + moreWord.length * LETTER > room) {
      const dropped = shown.pop()!;
      x -= GAP + chipWidth(dropped);
    }
    return { shown, more: changes.length - shown.length, lines: 2 };
  }
  return { shown, more: 0, lines: line as 1 | 2 };
}
