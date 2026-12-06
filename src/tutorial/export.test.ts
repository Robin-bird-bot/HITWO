/**
 * The tutorial script page (docs/design/49-tutorial-script.md) is made from
 * the lessons. `npm run tutorial:script` writes it; otherwise this fails when
 * it's stale, so the page always matches the game.
 */
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../content/tutorial';
import { scriptMarkdown } from './export';

const DOC = '../../docs/design/49-tutorial-script.md';
const docs = import.meta.glob<string>('../../docs/design/49-tutorial-script.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const WRITE = import.meta.env.WRITE_TUTORIAL === '1';

describe('the tutorial script page', () => {
  it('fills every number and lists every lesson', () => {
    const md = scriptMarkdown(LESSONS);
    expect(md).not.toMatch(/\{[a-zA-Z.]+\}/);
    for (const l of LESSONS) expect(md).toContain(`## Lesson ${l.n}. ${l.name}`);
    expect(md).toContain('the game action `sleep` or `sleepAll`');
  });

  it(
    WRITE
      ? 'writes docs/design/49-tutorial-script.md'
      : 'docs/design/49-tutorial-script.md is current',
    async () => {
      const md = scriptMarkdown(LESSONS);
      if (WRITE) {
        // Node's fs only when asked to write: the app's types have no Node.
        const NODE_FS = 'node:fs';
        const fs = (await import(/* @vite-ignore */ NODE_FS)) as {
          writeFileSync(path: URL, data: string): void;
        };
        fs.writeFileSync(new URL(DOC, import.meta.url), md);
        return;
      }
      expect(docs[DOC], 'run `npm run tutorial:script`').toBe(md);
    },
  );
});
