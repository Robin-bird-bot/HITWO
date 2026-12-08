import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InjuryDiamonds } from './InjuryDiamonds';

describe('injury diamonds (55, section 3)', () => {
  it('one for each injury a hiker can carry, the taken ones on', () => {
    const html = renderToStaticMarkup(<InjuryDiamonds taken={2} limit={3} />);
    expect(html.match(/<i/g)).toHaveLength(3);
    expect(html.match(/data-on/g)).toHaveLength(2);
    expect(html).toContain('--d:12px');
  });

  it('the confirm’s next injury pulses', () => {
    const html = renderToStaticMarkup(<InjuryDiamonds taken={2} limit={3} next />);
    expect(html.match(/data-next/g)).toHaveLength(1);
  });
});
