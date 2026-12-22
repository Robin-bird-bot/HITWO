/** Icons in one layer and in two (80-trail-recap-icon-costs-and-tier-v.md, section 2). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';
import { ICON_LAYERS, ICON_PATHS } from './paths';

const paths = (html: string) => html.match(/<path [^>]*>/g) ?? [];

describe('Icon', () => {
  it('draws a plain icon as one path', () => {
    const html = renderToStaticMarkup(<Icon name="swords" />);
    expect(paths(html)).toHaveLength(1);
    expect(html).toContain(ICON_PATHS.swords);
  });

  it('draws the three swords’ back, a wide halo, then the front', () => {
    const html = renderToStaticMarkup(
      <Icon name="swordsTriple" strokeWidth={2.5} halo="#6E0F1A" />,
    );
    const [back, halo, front] = paths(html);
    const { back: b, front: f } = ICON_LAYERS.swordsTriple;
    expect(paths(html)).toHaveLength(3);
    expect(back).toContain(ICON_PATHS[b]);
    expect(halo).toContain(ICON_PATHS[f]);
    expect(halo).toContain('stroke:#6E0F1A');
    expect(halo).toContain('stroke-width="5.5"');
    expect(front).toContain(ICON_PATHS[f]);
    expect(front).not.toContain('stroke');
  });

  it('takes its halo from the color around it when none is given', () => {
    const html = renderToStaticMarkup(<Icon name="swordsTriple" />);
    expect(html).toContain('stroke:var(--icon-halo, transparent)');
  });
});
