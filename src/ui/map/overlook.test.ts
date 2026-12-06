/** The Overlook's words (51-past-hikes-pop-up-shops-and-trail-signs.md, section 6.3). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { overlookArrival } from '../../engine/challenges/overlook';
import { fixtureGame } from '../../engine/test/fixtures';
import { describeLog } from '../log/describeLog';
import { Legend } from './illustrated/IllustratedOverlay';
import { SPECIAL_LOOK } from './looks';

const TIP = 'Overlook: reveals every tile connected to it.';

describe('51 §6.3: the Overlook’s words', () => {
  it('its tooltip and the legend use the doc’s sentence', () => {
    expect(SPECIAL_LOOK.overlook.tip).toBe(TIP);
    const legend = renderToStaticMarkup(
      createElement(Legend, { hikerColors: [], onClose: () => {} }),
    );
    expect(legend).toContain(TIP);
  });

  it('the trail log says who looked out and how many tiles it revealed', () => {
    const s = fixtureGame();
    s.section.tiles.L!.special = 'overlook';
    overlookArrival(s, ['ash'], 'L');
    const e = s.log.at(-1)!;
    const n = e.kind === 'overlook' ? e.tileIds.length : -1;
    const name = s.hikers.find((h) => h.id === 'ash')!.name;
    const text = describeLog(s, 50).map((l) => l.text);
    expect(text).toContain(
      `${name} looked out from the Overlook: ${n} tile${n === 1 ? '' : 's'} revealed.`,
    );
  });
});
