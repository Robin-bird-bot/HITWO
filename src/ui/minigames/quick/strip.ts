/**
 * The hiker strip's order and cap (Dec 6, 50-gallery-mode-fixes-and-new-looks.md,
 * section 2): the hiker playing now is always leftmost, then those after them
 * in turn order; where 4 hikers clip, a game shows only 3 (TurnBar's `max`).
 */

/** The line rotated so `first` leads; the line as it is when `first` isn't in it. */
export function stripOrder<T extends { id: string }>(line: readonly T[], first?: string): T[] {
  const at = first === undefined ? -1 : line.findIndex((h) => h.id === first);
  return at <= 0 ? [...line] : [...line.slice(at), ...line.slice(0, at)];
}

/** The strip: rotated to the current hiker, then cut to `max`. */
export const stripShown = <T extends { id: string }>(
  line: readonly T[],
  first?: string,
  max?: number,
): T[] => {
  const order = stripOrder(line, first);
  return max && max > 0 ? order.slice(0, max) : order;
};

/** The same for a line of ids. */
export const stripIds = (line: readonly string[], first?: string): string[] =>
  stripOrder(
    line.map((id) => ({ id })),
    first,
  ).map((h) => h.id);
