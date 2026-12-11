/**
 * No emoji (63-phone-patch.md, section 5.2). An iPhone draws some symbols as
 * color emoji when the font doesn't have them, so the game's own code has
 * none: every .ts and .tsx under src (not the tests, nor the test helpers in
 * `test/` folders), with its comments skipped, has no character that can be
 * an emoji (`\p{Extended_Pictographic}`) unless the plain-text mark (U+FE0E)
 * follows it, as the character or as its escape in a string. ▶ and ◀ are the
 * game's own triangle (`ui/icons/Tri.tsx`), and ♥ is the pixel heart
 * (`ui/icons/PixelHeart.tsx`) or carries the mark.
 *
 * ✎ and ⌨ are named as well: ✎ isn't Extended_Pictographic, but it was one
 * of the symbols taken out (Who's Hiking?'s Manage passes).
 */
import { describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;

/** Section 5's symbols that aren't emoji: left as they are. */
const LEAVE_ALONE = [...'→←↑↓▲▼▸◂▾▴✓✕★◆●♪'];
/** The ones of those that match `\p{Extended_Pictographic}` anyway: none today. */
const ALLOWED = new Set(LEAVE_ALONE.filter((c) => PICTOGRAPHIC.test(c)));
/** Taken out by hand, so named here too. */
const NAMED = new Set(['✎', '⌨']);

/** The plain-text mark (U+FE0E), and its escape as written in a string. */
const TEXT_MARK = String.fromCodePoint(0xfe0e);
const TEXT_MARK_ESCAPES = ['uFE0E', 'u{FE0E}'].map((e) => String.fromCharCode(92) + e);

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
function withoutComments(src: string): string {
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

/** "file:line: ▶ (U+25B6)" for each symbol that can be an emoji, without the mark after it. */
function emojiIn(path: string, src: string): string[] {
  const found: string[] = [];
  withoutComments(src)
    .split('\n')
    .forEach((line, k) => {
      for (const m of line.matchAll(/[\p{Extended_Pictographic}✎⌨]/gu)) {
        const c = m[0];
        if (ALLOWED.has(c) && !NAMED.has(c)) continue;
        const after = line.slice(m.index + c.length);
        if (after.startsWith(TEXT_MARK) || TEXT_MARK_ESCAPES.some((e) => after.startsWith(e)))
          continue;
        const code = c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0');
        found.push(`${path}:${k + 1}: ${c} (U+${code})`);
      }
    });
  return found;
}

/** The game's own files: not the tests, nor the helpers in `test/` folders. */
const GAME_FILES = Object.entries(SOURCES).filter(
  ([path]) => !/\.test\.tsx?$/.test(path) && !path.includes('/test/'),
);

describe('no emoji (63, section 5.2)', () => {
  it('reads the game’s files', () => {
    expect(GAME_FILES.length).toBeGreaterThan(1000);
    expect(GAME_FILES.some(([path]) => path === '/src/ui/icons/Tri.tsx')).toBe(true);
    expect(GAME_FILES.some(([path]) => path.includes('.test.'))).toBe(false);
    expect(GAME_FILES.some(([path]) => path.startsWith('/src/test/'))).toBe(false);
  });

  it('no symbol that can be an emoji, outside comments, without the plain-text mark', () => {
    const found = GAME_FILES.flatMap(([path, src]) => emojiIn(path, src));
    expect(
      found,
      `Use <Tri>, the pixel heart, or add the plain-text mark:\n${found.join('\n')}`,
    ).toEqual([]);
  });

  it('the symbols section 5 leaves alone aren’t emoji, so none needs allowing', () => {
    for (const c of LEAVE_ALONE) expect(PICTOGRAPHIC.test(c), c).toBe(false);
    expect([...ALLOWED]).toEqual([]);
    // The emoji that were taken out are.
    for (const c of ['▶', '◀', '♥', '📈', '⌨']) expect(PICTOGRAPHIC.test(c), c).toBe(true);
    // ✎ isn't, which is why it's named.
    expect(PICTOGRAPHIC.test('✎')).toBe(false);
  });
});

describe('the check itself', () => {
  const found = (src: string) => emojiIn('f.ts', src).map((s) => s.replace(/ \(U\+\w+\)$/, ''));

  it('names the file and the line', () => {
    expect(emojiIn('/src/a.tsx', "const a = 1;\nconst b = 'PLAY ▶';\n")).toEqual([
      '/src/a.tsx:2: ▶ (U+25B6)',
    ]);
  });

  it('skips comments, but not strings, templates or JSX that look like them', () => {
    expect(found('// ▶ PLAY\n/* ◀ Back\n ♥ */ const x = 1;\n{/* 📈 */}')).toEqual([]);
    expect(found("const url = 'https://example.com'; const s = '▶';")).toEqual(['f.ts:1: ▶']);
    expect(found('const t = `a ${"//"} ▶ ${`/* ${1} */`} ◀`; // ♥')).toEqual([
      'f.ts:1: ▶',
      'f.ts:1: ◀',
    ]);
    expect(found('const r = /\\/\\//g; const s = "♥";')).toEqual(['f.ts:1: ♥']);
    expect(found('const half = a / 2; const s = "◀"; // ▶')).toEqual(['f.ts:1: ◀']);
    expect(found("<p>Don't go</p>;\n<b>▶</b>")).toEqual(['f.ts:2: ▶']);
  });

  it('lets the plain-text mark through, written out or as its escape', () => {
    const escape = String.fromCharCode(92) + 'uFE0E';
    expect(found(`const s = '▶${TEXT_MARK} ◀${escape} ♥';`)).toEqual(['f.ts:1: ♥']);
  });

  it('names ✎ and ⌨', () => {
    expect(found('<b>✎ Manage passes</b>\n<b>⌨ Enter a save code</b>')).toEqual([
      'f.ts:1: ✎',
      'f.ts:2: ⌨',
    ]);
    expect(found('<b>→ ← ↑ ↓ ▲ ▼ ▸ ◂ ▾ ▴ ✓ ✕ ★ ◆ ● ♪</b>')).toEqual([]);
  });
});
