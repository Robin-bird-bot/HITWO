/**
 * Coastal Cliff's new controls on screen and in the pop-up
 * (50-gallery-mode-fixes-and-new-looks.md, section 8; words from
 * 50-game-text.md): left and right in turn to run, W, Space, ↑ or a click to
 * jump, and no more Tier I drain line.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { COASTAL_CLIFF, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { COASTAL_CLIFF_POPUP } from '../../../minigames/popups/dec4';
import type { Input } from '../../../minigames/popups/types';
import { setDevice } from '../../app/device';
import { CoastalCliff } from './CoastalCliff';

const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));
const render = (still: boolean) =>
  renderToStaticMarkup(
    createElement(CoastalCliff, {
      settings: { ...defaultSettings(COASTAL_CLIFF), tier: 1 },
      hikers: HIKERS,
      seed: 4,
      onDone: () => {},
      still,
    }),
  );
const words = (inputs: readonly Input[]) =>
  inputs.map((i) => (i === 'or' ? 'or' : 'key' in i ? i.key : 'mouse' in i ? i.mouse : i.finger));

describe('Coastal Cliff’s controls (50, section 8)', () => {
  afterEach(() => setDevice('computer'));

  it('the hint is the words doc’s, and there are no on-screen buttons on a computer', () => {
    const html = render(true);
    expect(html).toContain(
      'PRESS ← → (OR A D) IN TURN TO RUN. W, SPACE OR ↑ TO JUMP. LATER GOES FARTHER, BUT DON’T TRIP ON THE ROCK.',
    );
    expect(html).not.toContain('MASH');
    expect(render(false)).not.toContain('<button');
  });

  it('in Phone mode: ◀ ▶ to run and JUMP, with the phone’s hint', () => {
    // Phone mode, not a touch guess (60-phone-controls.md, section 2).
    setDevice('phone');
    const html = render(false);
    expect(
      html.match(/<button[^>]*>([^<]*)<\/button>/g)?.map((b) => b.replace(/<[^>]+>/g, '')),
    ).toEqual(['◀', '▶', 'JUMP']);
    expect(html).toContain('TAP ◀ ▶ IN TURN TO RUN. TAP JUMP TO JUMP.');
  });

  it('the pop-up: how to play, RUN with A D and ← →, JUMP with W, SPACE, ↑ and a click', () => {
    const settings = { ...defaultSettings(COASTAL_CLIFF), tier: 1 };
    const how = COASTAL_CLIFF_POPUP.howToPlay(settings)
      .map((p) => p.text)
      .join('');
    expect(how).toBe(
      'Run at the cliff’s edge and jump the gap. Press left and right in turn to build speed: pressing the same one twice slows you down. Jump at the edge: later goes farther, but don’t trip on the rock.',
    );
    const [run, jump] = COASTAL_CLIFF_POPUP.controls;
    expect(run!.action).toBe('RUN');
    expect(words(run!.inputs)).toEqual(['A', 'D', 'or', '←', '→', 'or', 'Tap ◀ ▶']);
    expect(jump!.action).toBe('JUMP');
    expect(words(jump!.inputs).filter((w) => w !== 'or')).toEqual([
      'W',
      'SPACE',
      '↑',
      'Click',
      'Tap JUMP',
    ]);
    // Space jumps now; it doesn't run.
    expect(words(run!.inputs)).not.toContain('SPACE');
  });

  it('every tier drains the same now, so Tier I has no drain line', () => {
    for (const tier of [1, 2, 3, 4, 5]) {
      const rules = COASTAL_CLIFF_POPUP.rules({ ...defaultSettings(COASTAL_CLIFF), tier })
        .map((l) => l.text.map((p) => p.text).join(''))
        .join('\n');
      expect(rules).not.toContain('drains');
    }
  });
});
