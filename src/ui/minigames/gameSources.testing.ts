/**
 * Each catalog game's own source files, for tests that read them (not part of
 * the game): its component from `runners.tsx`, and what that imports short of
 * the files every game shares.
 */
export const SOURCES = import.meta.glob<string>('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
export const sourceOf = (path: string): string => SOURCES[path] ?? '';

/** `./a/b/../c` → `./a/c`. */
function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '..') out.pop();
    else if (part !== '.' && part !== '') out.push(part);
  }
  return `./${out.join('/')}`;
}

const dirOf = (path: string): string => path.slice(0, path.lastIndexOf('/'));

/** The file an import points at, if it's a game file here. */
function resolve(from: string, spec: string): string | undefined {
  const base = normalize(`${dirOf(from)}/${spec}`);
  return [base, `${base}.tsx`, `${base}.ts`, `${base}/index.ts`, `${base}/index.tsx`].find(
    (p) => p in SOURCES && !p.includes('.test.'),
  );
}

/** The relative files a file imports at run time (not type-only imports). */
export function importsOf(path: string): string[] {
  const out: string[] = [];
  const re = /import\s+(?!type\s)[^;]*?from\s+'(\.{1,2}\/[^']+)'/g;
  for (const m of sourceOf(path).matchAll(re)) {
    const to = resolve(path, m[1]!);
    if (to) out.push(to);
  }
  return out;
}

/** Each catalog game's component file, from `runners.tsx`. */
export function componentFiles(): Map<string, string> {
  const runners = sourceOf('./runners.tsx');
  const fileOf = new Map<string, string>();
  for (const m of runners.matchAll(/import \{ (\w+) \} from '(\.\/[^']+)'/g)) {
    const to = resolve('./runners.tsx', m[2]!);
    if (to) fileOf.set(m[1]!, to);
  }
  const block = runners.slice(runners.indexOf('export const PUZZLES'));
  const out = new Map<string, string>();
  for (const m of block.slice(0, block.indexOf('\n};')).matchAll(/^\s+(\w+): (\w+),$/gm)) {
    const file = fileOf.get(m[2]!);
    if (file) out.set(m[1]!, file);
  }
  return out;
}

/**
 * The shared files every game may use: the play stage's own pieces, checked on
 * their own below. A game's files are the ones it reaches without them.
 */
export const SHARED = (path: string): boolean =>
  !path.slice(2).includes('/') || path.startsWith('./shell/') || path === './quick/useQuick.ts';

/** A game's own files: its component and what it imports, short of the shared ones. */
export function gameFiles(component: string): string[] {
  const seen = new Set<string>([component]);
  const queue = [component];
  while (queue.length) {
    for (const to of importsOf(queue.pop()!)) {
      if (seen.has(to) || SHARED(to)) continue;
      seen.add(to);
      queue.push(to);
    }
  }
  return [...seen];
}
