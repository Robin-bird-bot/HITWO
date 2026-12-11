/**
 * The game's own triangle (63-phone-patch.md, section 5.1), in place of the
 * ▶ and ◀ characters, which an iPhone can draw as color emoji. A pixel
 * triangle (8 × 7 pixels) as tall as the text (1em), in the text's color
 * (`currentColor`), with crisp edges, lined up with the capitals. Decorative:
 * its button or parent carries the words.
 */
import type { CSSProperties, ReactNode } from 'react';

/**
 * The grid: 8 wide, 11 tall, the triangle in rows 2 to 8 so it sits in the
 * middle. Its rows grow 2 pixels at a time, so it's as wide as the fonts' own
 * ▶ (a little wider than tall), not a thin ▸.
 */
const W = 8;
const H = 11;
const PATHS = {
  right: 'M0 2h2v1h2v1h2v1h2v1H6v1H4v1H2v1H0z',
  left: 'M8 2H6v1H4v1H2v1H0v1h2v1h2v1h2v1h2z',
} as const;

/**
 * Lowered so the triangle's middle meets the capitals' middle in a line of
 * text (Edit Undo's capitals are 0.58em, the others' about 0.7em). In a
 * flex row it's centered like any other item.
 */
const STYLE: CSSProperties = { verticalAlign: '-0.18em', flex: 'none' };

export function Tri({ dir, className }: { dir: 'left' | 'right'; className?: string }) {
  return (
    <svg
      className={className}
      data-tri={dir}
      width={`${(W / H).toFixed(3)}em`}
      height="1em"
      viewBox={`0 0 ${W} ${H}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      style={STYLE}
    >
      <path d={PATHS[dir]} />
    </svg>
  );
}

/** ◀ or ▶, each with or without the plain-text mark after it (U+FE0E). */
const MARK = /[\u25C0\u25B6]\uFE0E?/g;

/**
 * Words from a table or a scheme (a phone button's label, a hint, a
 * Controls row) with their ◀ and ▶ drawn as the game's triangle. The
 * strings keep the characters, with the plain-text mark, for the places
 * that can only hold text. One span, so a flex or grid parent keeps the
 * words and their spaces together.
 */
export function TriText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(MARK)) {
    if (m.index > at) parts.push(text.slice(at, m.index));
    parts.push(<Tri key={m.index} dir={m[0].startsWith('\u25C0') ? 'left' : 'right'} />);
    at = m.index + m[0].length;
  }
  if (at === 0) return text;
  if (at < text.length) parts.push(text.slice(at));
  return <span>{parts}</span>;
}
