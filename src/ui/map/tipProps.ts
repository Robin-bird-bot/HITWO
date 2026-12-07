/** Spread on a map element to give it a popup (TileTips; 39-phase-12c.md, #3). */
export function tipProps(line: string, line2?: string, line3?: string): Record<string, string> {
  return {
    'data-tip': line,
    ...(line2 ? { 'data-tip2': line2 } : {}),
    // A plain last line (the storm's; 54, section 6.4).
    ...(line3 ? { 'data-tip3': line3 } : {}),
  };
}
