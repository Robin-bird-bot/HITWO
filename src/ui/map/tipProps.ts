/** Spread on a map element to give it a popup (TileTips; 39-phase-12c.md, #3). */
export function tipProps(line: string, line2?: string): Record<string, string> {
  return line2 ? { 'data-tip': line, 'data-tip2': line2 } : { 'data-tip': line };
}
