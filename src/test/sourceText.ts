/**
 * For tests that read the game's own source (`?raw`): the source with its
 * comments blanked out, so a word in a comment doesn't count (the emoji test,
 * 63-phone-patch.md, section 5.2; the fromScreen guard, section 16).
 */

/** Words after which a `/` starts a regular expression, not a division. */
const BEFORE_REGEX = new Set([
  'return',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'throw',
  'case',
  'do',
  'else',
  'yield',
  'await',
]);

/**
 * The source with its comments blanked out (newlines kept, so lines still
 * count). A small tokenizer: it knows strings, template literals (and the
 * code inside their `${…}`) and regular expressions, so a `//` in a URL or a
 * pattern isn't a comment. A string that reaches the end of its line stops
 * there, which keeps an apostrophe in JSX text from running on.
 */
export function withoutComments(src: string): string {
  let out = '';
  let i = 0;
  const n = src.length;
  /** Template literals open, each with the brace depth of the `${…}` it's in. */
  const stack: ({ kind: 'code'; depth: number } | { kind: 'template' })[] = [
    { kind: 'code', depth: 0 },
  ];
  /** The last thing in the code: a word, or a punctuation mark. */
  let prev = '';
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');
  while (i < n) {
    const top = stack[stack.length - 1]!;
    const c = src[i]!;
    if (top.kind === 'template') {
      if (c === '\\') {
        out += src.slice(i, i + 2);
        i += 2;
      } else if (c === '`') {
        out += c;
        i++;
        stack.pop();
        prev = ')';
      } else if (c === '$' && src[i + 1] === '{') {
        out += '${';
        i += 2;
        stack.push({ kind: 'code', depth: 0 });
        prev = '{';
      } else {
        out += c;
        i++;
      }
      continue;
    }
    const d = src[i + 1];
    if (c === '/' && d === '/') {
      const end = src.indexOf('\n', i);
      const j = end < 0 ? n : end;
      out += blank(src.slice(i, j));
      i = j;
    } else if (c === '/' && d === '*') {
      const end = src.indexOf('*/', i + 2);
      const j = end < 0 ? n : end + 2;
      out += blank(src.slice(i, j));
      i = j;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      if (src[j] === c) j++;
      out += src.slice(i, j);
      i = j;
      prev = ')';
    } else if (c === '`') {
      out += c;
      i++;
      stack.push({ kind: 'template' });
    } else if (c === '/' && (!/[\w$)\]}]$/.test(prev) || BEFORE_REGEX.has(prev))) {
      let j = i + 1;
      let inClass = false;
      while (j < n && src[j] !== '\n') {
        const e = src[j];
        if (e === '\\') {
          j += 2;
          continue;
        }
        j++;
        if (e === '[') inClass = true;
        else if (e === ']') inClass = false;
        else if (e === '/' && !inClass) break;
      }
      while (j < n && /[a-z]/i.test(src[j]!)) j++;
      out += src.slice(i, j);
      i = j;
      prev = ')';
    } else if (c === '}' && top.depth === 0 && stack.length > 1) {
      // The end of a template literal's `${…}`.
      out += c;
      i++;
      stack.pop();
    } else if (/[\w$]/.test(c)) {
      let j = i;
      while (j < n && /[\w$]/.test(src[j]!)) j++;
      prev = src.slice(i, j);
      out += prev;
      i = j;
    } else {
      if (c === '{') top.depth++;
      else if (c === '}') top.depth--;
      if (!/\s/.test(c)) prev = c;
      out += c;
      i++;
    }
  }
  return out;
}
