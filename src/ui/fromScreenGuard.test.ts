/**
 * Every touch through one helper (63-phone-patch.md, sections 16 and 19).
 * Played sideways anyway, the whole app is turned, so a pointer's
 * `clientX` / `clientY`, a movement's `movementX` / `movementY` and an
 * element's `getBoundingClientRect()` are in the window's frame, not the
 * app's. Under `src/ui` (not the tests), each must go straight into its
 * helper (`app/fromScreen.ts`):
 *
 * - `clientX` / `clientY` into `fromScreen(…)`, or `toScene(…)` (which uses it);
 * - `movementX` / `movementY` into `fromScreenDelta(…)`;
 * - `getBoundingClientRect()` into `fromScreenBox(…)` (or use `boxOf(el)`).
 *
 * The few that must stay as they are, in the window's frame, are listed
 * below with why. A new raw read anywhere else fails here.
 */
import { describe, expect, it } from 'vitest';
import { withoutComments } from '../test/sourceText';

const SOURCES = import.meta.glob<string>('/src/ui/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The helper itself reads the raw values. */
const HELPER = '/src/ui/app/fromScreen.ts';

/** The reads that stay in the window's frame: the file, the code on that line, and why. */
const ALLOWED: readonly { file: string; code: string; why: string }[] = [
  {
    file: '/src/ui/windows/useDraggable.ts',
    code: 'document.elementFromPoint(e.clientX, e.clientY)',
    why: 'elementFromPoint takes a point on the window, not in the app',
  },
  {
    file: '/src/ui/packing/PackingScreen.tsx',
    code: 'document.elementFromPoint(e.clientX, e.clientY)',
    why: 'elementFromPoint takes a point on the window, not in the app',
  },
  {
    file: '/src/ui/device/usePhonePage.ts',
    code: 'el.getBoundingClientRect()',
    why: 'the typed field is checked against the keyboard, which stays upright (the visual viewport)',
  },
];

/** Each kind of raw read and the helpers it may go straight into. */
const READS: readonly { pattern: RegExp; helpers: readonly string[] }[] = [
  { pattern: /\bclient[XY]\b/g, helpers: ['fromScreen', 'toScene'] },
  { pattern: /\bmovement[XY]\b/g, helpers: ['fromScreenDelta'] },
  { pattern: /\bgetBoundingClientRect\b/g, helpers: ['fromScreenBox'] },
];

/** The name of the call whose brackets `at` sits directly inside, if any. */
function callAround(code: string, at: number): string | null {
  let depth = 0;
  for (let i = at - 1; i >= 0; i--) {
    const c = code[i]!;
    if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '(' || c === '[' || c === '{') {
      if (depth > 0) {
        depth--;
        continue;
      }
      if (c !== '(') return null;
      return /([\w$]+)\s*$/.exec(code.slice(Math.max(0, i - 60), i))?.[1] ?? null;
    }
  }
  return null;
}

/** "file:line: code" for each raw read that doesn't go straight into its helper. */
function rawReads(path: string, src: string): { where: string; file: string; line: string }[] {
  const code = withoutComments(src);
  const lines = code.split('\n');
  const lineAt = (i: number) => code.slice(0, i).split('\n').length;
  const found: { where: string; file: string; line: string }[] = [];
  for (const { pattern, helpers } of READS) {
    for (const m of code.matchAll(pattern)) {
      const i = m.index;
      // A type's member or a key (`clientX: number`) isn't a read.
      if (code[i - 1] !== '.' && /^\??\s*:/.test(code.slice(i + m[0].length))) continue;
      const call = callAround(code, i);
      if (call && helpers.includes(call)) continue;
      const n = lineAt(i);
      const line = (lines[n - 1] ?? '').trim();
      found.push({ where: `${path}:${n}: ${line}`, file: path, line });
    }
  }
  return found;
}

const UI_FILES = Object.entries(SOURCES).filter(
  ([path]) => !/\.test\.tsx?$/.test(path) && !path.includes('/test/') && path !== HELPER,
);

const allowed = (r: { file: string; line: string }) =>
  ALLOWED.some((a) => a.file === r.file && r.line.includes(a.code));

describe('every touch through fromScreen (63, section 16)', () => {
  it('reads the UI’s files', () => {
    expect(UI_FILES.length).toBeGreaterThan(500);
    expect(UI_FILES.some(([path]) => path === '/src/ui/minigames/sceneCoords.ts')).toBe(true);
    expect(UI_FILES.some(([path]) => path.includes('.test.'))).toBe(false);
  });

  it('no raw clientX, clientY, movementX or getBoundingClientRect outside the helper', () => {
    const found = UI_FILES.flatMap(([path, src]) => rawReads(path, src)).filter((r) => !allowed(r));
    expect(
      found.map((r) => r.where),
      'Put it through fromScreen / fromScreenDelta / fromScreenBox (app/fromScreen.ts), or toScene',
    ).toEqual([]);
  });

  it('every read left in the window’s frame is still there, with a reason', () => {
    const all = UI_FILES.flatMap(([path, src]) => rawReads(path, src));
    for (const a of ALLOWED) {
      expect(a.why.length, a.file).toBeGreaterThan(10);
      expect(
        all.some((r) => r.file === a.file && r.line.includes(a.code)),
        `${a.file}: ${a.code}`,
      ).toBe(true);
    }
  });

  it('catches a raw read, and passes one that goes through the helper', () => {
    const bad = [
      'const x = (e.clientX - r.left) / r.width;',
      'const { clientX, clientY } = e;',
      'const r = el.getBoundingClientRect();',
      'pan(e.movementX, e.movementY);',
      'const p = { x: e.clientX, y: e.clientY };',
    ];
    for (const line of bad) expect(rawReads('/bad.ts', line).length, line).toBeGreaterThan(0);
    const good = [
      'const p = fromScreen(e.clientX, e.clientY);',
      'const q = toScene(sceneRef.current, e.clientX, e.clientY);',
      'const r = fromScreenBox(el.getBoundingClientRect());',
      'const d = fromScreenDelta(e.movementX, e.movementY);',
      'const at = (e: { clientX: number; clientY: number }) => 0;',
      'const s = { ...fromScreen(e.clientX, e.clientY), t: 1 };',
      '// e.clientX in a comment',
      'const p = toScene(\n  sceneRef.current,\n  e.clientX,\n  e.clientY,\n);',
    ];
    for (const line of good) expect(rawReads('/good.ts', line), line).toEqual([]);
  });
});
