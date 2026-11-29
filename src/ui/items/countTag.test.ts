import { describe, expect, it } from 'vitest';

const SHEETS = import.meta.glob<string>(
  ['./CountTag.module.css', '../panels/TurnPanel.module.css', '../station/Counter.module.css'],
  { query: '?raw', import: 'default', eager: true },
);
const sheet = (path: string): string => SHEETS[path] ?? '';

/** Relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

describe('the resource count tag (36-phase-12b.md, section 8)', () => {
  it('is an ink number on cream, readable', () => {
    const css = sheet('./CountTag.module.css');
    const bg = /background:\s*(#[0-9a-f]{6})/i.exec(css)?.[1] ?? '';
    const ink = /\scolor:\s*(#[0-9a-f]{6})/i.exec(css)?.[1] ?? '';
    const [hi, lo] = [luminance(bg), luminance(ink)].sort((a, b) => b - a);
    expect((hi! + 0.05) / (lo! + 0.05)).toBeGreaterThan(7);
    expect(css).toMatch(/font-family:\s*var\(--font-pixel\)/);
  });

  it('is what the pack and the station show', () => {
    expect(sheet('../panels/TurnPanel.module.css')).toMatch(
      /\.badge \{\s*composes: tag from '\.\.\/items\/CountTag\.module\.css';/,
    );
    expect(sheet('../station/Counter.module.css')).toMatch(
      /\.count \{\s*composes: tag from '\.\.\/items\/CountTag\.module\.css';/,
    );
  });
});
