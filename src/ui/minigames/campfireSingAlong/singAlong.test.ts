/**
 * Campfire Sing-Along's instruments on screen (50-gallery-mode-fixes-and-new-looks.md,
 * section 7): the strip says what each hiker plays, and the pop-up's rules say
 * each plays a different one.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { INSTRUMENT_WORDS, newSingAlong } from '../../../minigames/campfireSingAlong/logic';
import { CAMPFIRE_SING_ALONG, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { CAMPFIRE_SING_ALONG_POPUP } from '../../../minigames/popups/dec5';
import { CampfireSingAlong } from './CampfireSingAlong';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const SEED = 11;

describe('Sing-Along’s instruments on screen', () => {
  it('the strip says what each hiker plays', () => {
    const html = renderToStaticMarkup(
      createElement(CampfireSingAlong, {
        settings: { ...defaultSettings(CAMPFIRE_SING_ALONG), tier: 2 },
        hikers: HIKERS,
        seed: SEED,
        onDone: () => {},
        still: true,
      }),
    );
    const dealt = newSingAlong(
      { tier: 2 },
      HIKERS.map((h) => h.id),
      SEED,
    ).instruments;
    for (const h of HIKERS) expect(html).toContain(`>${INSTRUMENT_WORDS[dealt[h.id]!]}<`);
  });

  it('the rules say each hiker plays a different instrument, when there’s more than one', () => {
    const rules = (hikers: string[]) =>
      CAMPFIRE_SING_ALONG_POPUP.rules({ ...defaultSettings(CAMPFIRE_SING_ALONG), hikers })
        .map((l) => l.text.map((p) => p.text).join(''))
        .join('\n');
    expect(rules(['finn', 'mom'])).toContain('Each hiker plays a different instrument.');
    expect(rules(['finn'])).not.toContain('instrument');
  });
});
