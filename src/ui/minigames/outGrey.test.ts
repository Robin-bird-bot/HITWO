/**
 * A knocked-out hiker's grey is worked out once, never a CSS filter
 * (86-phone-lag-fixes.md, section 2.5). A filter inside a moving game was
 * redone on every frame, and on a phone it cost more than the game itself.
 */
import { describe, expect, it } from 'vitest';

const SHEETS = import.meta.glob<string>('/src/ui/minigames/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Each rule's selector and body, comments taken out. */
function rules(css: string): { selector: string; body: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1]!.trim(),
    body: m[2]!,
  }));
}

describe('knocked-out hikers in the minigames', () => {
  it('are greyed by color, not by a filter', () => {
    const filtered = Object.entries(SHEETS).flatMap(([file, css]) =>
      rules(css)
        .filter(
          (r) =>
            /\[data-out\]|data-state=['"]out['"]/.test(r.selector) &&
            /(^|[;\s])filter\s*:/.test(r.body),
        )
        .map((r) => `${file}: ${r.selector}`),
    );
    expect(filtered).toEqual([]);
  });

  it('finds the rules it checks', () => {
    // So a change in how the sheets are read can't quietly pass the test above.
    const out = Object.values(SHEETS).flatMap((css) =>
      rules(css).filter((r) => /\[data-out\]|data-state=['"]out['"]/.test(r.selector)),
    );
    expect(out.length).toBeGreaterThanOrEqual(4);
  });
});
