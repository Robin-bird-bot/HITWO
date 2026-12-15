/**
 * For tests that read the game's stylesheets as text (`?raw`): a small
 * reader that lists each style rule's selectors and declarations, and the
 * keyframes an `animation` declaration runs (68-hike-lag-and-crashes.md,
 * section 6: the Lighter pause rules). It knows comments, strings, brackets
 * and at-rules; `@keyframes`, `@property` and `@font-face` blocks are
 * skipped, and rules inside `@media` or `@supports` are listed with it.
 */

export interface CssRule {
  /** The selectors, split at their top-level commas, each with its spaces squeezed. */
  selectors: string[];
  /** Each declaration, in order: the property (lower case) and its value. */
  declarations: { prop: string; value: string }[];
  /** The at-rules it's inside, outermost first (`@media (prefers-reduced-motion: reduce)`). */
  within: string[];
  /** Where it is in the stylesheet: from its selector's first character to its closing `}`. */
  start: number;
  end: number;
}

/** The line (from 1) that a place in the text is on. */
export const lineAt = (text: string, at: number): number => text.slice(0, at).split('\n').length;

const SKIPPED = /^@(keyframes|-webkit-keyframes|property|font-face|counter-style|page)\b/i;

/** The text with its comments blanked out (the same length, so places still match). */
const uncommented = (css: string): string =>
  css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

/** Squeeze runs of white space to one space. */
const squeeze = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** Split at `sep` where it isn't inside brackets or a string. */
export function splitTop(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === sep && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out;
}

/** The index of the `}` that closes the block whose `{` is at `open`. */
function closeOf(css: string, open: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = open; i < css.length; i++) {
    const c = css[i]!;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return css.length;
}

/** The next `{`, `;` or `}` from `from` that isn't inside brackets or a string. */
function nextStop(css: string, from: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = from; i < css.length; i++) {
    const c = css[i]!;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && (c === '{' || c === ';' || c === '}')) return i;
  }
  return css.length;
}

function declarationsOf(body: string): CssRule['declarations'] {
  return splitTop(body, ';')
    .map((d) => {
      const colon = d.indexOf(':');
      if (colon < 0) return null;
      return { prop: d.slice(0, colon).trim().toLowerCase(), value: squeeze(d.slice(colon + 1)) };
    })
    .filter((d): d is { prop: string; value: string } => d !== null && d.prop !== '');
}

/** Every style rule in a stylesheet, in order. */
export function cssRules(source: string): CssRule[] {
  const css = uncommented(source);
  const out: CssRule[] = [];
  const walk = (from: number, to: number, within: string[]) => {
    let i = from;
    while (i < to) {
      const stop = nextStop(css, i);
      if (stop >= to) return;
      const raw = css.slice(i, stop);
      const prelude = squeeze(raw);
      if (css[stop] !== '{') {
        // A statement (`@import …;`) or a stray `}`: skip it.
        i = stop + 1;
        continue;
      }
      const close = closeOf(css, stop);
      if (prelude.startsWith('@')) {
        if (!SKIPPED.test(prelude)) walk(stop + 1, close, [...within, prelude]);
      } else {
        out.push({
          selectors: splitTop(prelude, ',').map(squeeze),
          declarations: declarationsOf(css.slice(stop + 1, close)),
          within,
          start: i + (raw.length - raw.trimStart().length),
          end: close,
        });
      }
      i = close + 1;
    }
  };
  walk(0, css.length, []);
  return out;
}

/** Every `@keyframes` name in a stylesheet. */
export function keyframeNames(source: string): string[] {
  return [...uncommented(source).matchAll(/@(?:-webkit-)?keyframes\s+([\w-]+)/g)].map((m) => m[1]!);
}

/** The inside of `@keyframes name { … }` (comments blanked), or null when there's none. */
export function keyframesBody(source: string, name: string): string | null {
  const css = uncommented(source);
  const at = new RegExp(`@keyframes\\s+${name}\\s*\\{`).exec(css);
  if (!at) return null;
  const open = at.index + at[0].length - 1;
  return css.slice(open + 1, closeOf(css, open));
}

/** The value with its function calls (`var(…)`, `steps(…)`, `cubic-bezier(…)`) taken out. */
function withoutCalls(value: string): string {
  let out = value;
  for (;;) {
    const next = out.replace(/[\w-]*\([^()]*\)/g, ' ');
    if (next === out) return out;
    out = next;
  }
}

/** One animation an `animation` (or `animation-name`) declaration runs: its keyframes and whether it loops forever. */
export interface AnimationUse {
  name: string;
  infinite: boolean;
}

/** The animations a rule's declarations run (`none` and custom properties don't count). */
export function animationsOf(rule: CssRule): AnimationUse[] {
  const out: AnimationUse[] = [];
  for (const { prop, value } of rule.declarations) {
    if (prop !== 'animation' && prop !== 'animation-name') continue;
    for (const layer of splitTop(value, ',')) {
      const words = squeeze(withoutCalls(layer)).split(' ');
      for (const w of words) {
        if (!/^-?[a-zA-Z_][\w-]*$/.test(w) || ANIMATION_KEYWORDS.has(w.toLowerCase())) continue;
        out.push({ name: w, infinite: words.includes('infinite') });
      }
    }
  }
  return out;
}

/** The words an `animation` shorthand may hold besides the keyframes' name. */
const ANIMATION_KEYWORDS = new Set([
  'none',
  'infinite',
  'normal',
  'reverse',
  'alternate',
  'alternate-reverse',
  'forwards',
  'backwards',
  'both',
  'running',
  'paused',
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'step-start',
  'step-end',
  'initial',
  'inherit',
  'unset',
  'revert',
  'auto',
]);
