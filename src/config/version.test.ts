/** 94-practice-postcards-and-version.md, section 1. */
import { describe, expect, it } from 'vitest';
import source from './version.ts?raw';
import viteConfig from '../../vite.config.ts?raw';
import ci from '../../.github/workflows/ci.yml?raw';
import { VERSION, versionLabel, versionTip } from './version';

describe('the version', () => {
  it('B1, then B1.1, and no minor when git can’t count', () => {
    expect(versionLabel(1, 0)).toBe('B1');
    expect(versionLabel(1, null)).toBe('B1');
    expect(versionLabel(1, 4)).toBe('B1.4');
    expect(versionLabel(2, 12)).toBe('B2.12');
  });

  it('its hover line', () => {
    expect(versionTip(1, 4, '2026-12-25')).toBe('Beta 1, update 4 · built Dec 25');
    expect(versionTip(1, 0, '2026-12-25')).toBe('Beta 1 · built Dec 25');
    expect(versionTip(2, null, '2027-01-03')).toBe('Beta 2 · built Jan 3');
  });

  it('`major` is on a line of its own, so a new title doesn’t start the count again', () => {
    const lines = source.split('\n').filter((l) => l.includes('major:'));
    // The build looks for changes to lines with `major:`, so there's only the one.
    expect(lines).toEqual([`  major: ${VERSION.major},`]);
    expect(source).toMatch(/\n {2}major: \d+,\n {2}title: '/);
  });

  it('the build counts main’s merges, with the whole history to count from', () => {
    expect(viteConfig).toContain(
      '--first-parent --diff-merges=first-parent --no-patch -G "major:"',
    );
    expect(viteConfig).toContain('__VERSION_MINOR__: JSON.stringify(versionMinor())');
    expect(ci).toMatch(/actions\/checkout@v7\n\s+with:\n\s+fetch-depth: 0/);
  });
});
