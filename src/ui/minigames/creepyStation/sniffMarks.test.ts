/**
 * The sniffing bear's "?" (55-medium-fixes-caps-and-the-shop.md, section
 * 2.3): drawn over the dark, so it shows even where no light falls on the
 * bear, for the bears in the hiker's area only.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { areaOf, newCreepy, type CreepyState } from '../../../minigames/creepyStation/logic';
import { g } from '../../../minigames/greens';
import { sx, sy } from '../station/coords';
import { StationScene } from '../station/StationScene';
import { SniffMarks } from './SniffMarks';

const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));

/** Tier V with three bears: sniffing here, patrolling here, and sniffing in the next area. */
function station(): CreepyState {
  const s = newCreepy({ tier: 5 }, ['a'], 3);
  const here = s.bears.filter((b) => areaOf(s, b.pos) === 0);
  const there = s.bears.find((b) => areaOf(s, b.pos) === 1)!;
  return {
    ...s,
    bears: [
      { ...here[0]!, mode: 'sniff' },
      { ...here[1]!, mode: 'patrol' },
      { ...there, mode: 'sniff' },
    ],
  };
}

describe('the sniffing bear’s "?" (55, 2.3)', () => {
  it('shows over each sniffing bear in the hiker’s area, in a light green', () => {
    const s = station();
    const html = svg(createElement(SniffMarks, { game: s }));
    expect(html.match(/>\?<\/text>/g)).toHaveLength(1);
    const b = s.bears[0]!;
    expect(html).toContain(`x="${sx(b.pos.x)}"`);
    expect(html).toContain(`y="${sy(b.pos.y) - 6}"`);
    expect(html).toContain(`fill="${g(9)}"`);
    // None while nobody sniffs.
    const calm = { ...s, bears: s.bears.map((x) => ({ ...x, mode: 'patrol' as const })) };
    expect(svg(createElement(SniffMarks, { game: calm }))).not.toContain('?');
  });

  it('is drawn over the dark, not only where the light falls', () => {
    const s = station();
    const html = svg(
      createElement(StationScene, {
        plan: s.plan,
        look: 'torn',
        pos: s.pos,
        facing: s.facing,
        hiker: undefined,
        searched: [],
        darkness: 0.96,
        lit: createElement('g', { 'data-lit': '' }),
        over: createElement(SniffMarks, { game: s }),
      }),
    );
    // The dark is a plain rect, and what's lit is drawn again over it, cut to the light (86, section 3).
    const dark = html.indexOf('fill="#0b1209" opacity="0.96"');
    expect(dark).toBeGreaterThan(-1);
    expect(html).not.toContain('mask=');
    expect(html.indexOf('data-lit')).toBeLessThan(dark);
    expect(html.lastIndexOf('data-lit')).toBeGreaterThan(dark);
    expect(html.indexOf('>?</text>')).toBeGreaterThan(html.lastIndexOf('data-lit'));
  });
});
