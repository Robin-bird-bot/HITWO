/**
 * Fallen Branch as a team on the screen and in its pop-up
 * (59-injuries-slots-and-black-diamond.md, section 6; the words are
 * 59-60-game-text.md's): the logs' tags, TEMPO with its ends and BINDS, the
 * party's one clock, the hiker bar, the hint, and the new How to play, rule
 * lines, Controls and chips.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { defaultSettings, MINIGAME_BY_ID } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { POPUPS } from '../../../minigames/popups';
import type { MinigameSettings, Tier } from '../../../minigames/types';
import { PUZZLES } from '../runners';

const F = BALANCE.minigames.fallenBranch;
const LINE = ['finn', 'mom', 'ellie'];
const HIKERS = LINE.map((id) => minigameHiker(id));
const name = (id: string) => minigameHiker(id).name.toUpperCase();

function screen(settings: MinigameSettings = {}): string {
  return renderToStaticMarkup(
    createElement(PUZZLES.fallenBranch!, {
      settings: { tier: 2, hikers: LINE, ...settings },
      hikers: HIKERS,
      seed: 3,
      onDone: () => {},
      still: true,
    }),
  );
}

describe('Fallen Branch on the screen (59, section 6)', () => {
  it('the first hiker’s log, the next one waiting, TEMPO, BINDS, the clock and the hint', () => {
    const html = screen();
    expect(html).toContain(`${name('finn')}&#x27;S LOG`);
    expect(html).toContain(`NEXT: ${name('mom')}`);
    for (const w of ['TEMPO', 'TOO SLOW', 'TOO FAST', 'BINDS']) expect(html).toContain(`>${w}<`);
    // One clock for the party: 3 s plus 7 s a log at Tier II.
    expect(html).toContain(`TIME ${Math.ceil(F.startSec + 3 * F.tiers[2].logSec)}S`);
    expect(html).toContain('ALTERNATE A AND D IN TIME. ONE CLOCK: CUT EVERYONE&#x27;S LOG.');
    // No shifts or hand-offs any more.
    expect(html).not.toContain('SWAP');
  });

  it('the hiker bar: SAWING with how far, then NEXT', () => {
    const html = screen();
    const states = [...html.matchAll(/class="[^"]*slotState[^"]*">([^<]+)</g)].map((m) => m[1]);
    expect(states).toEqual(['SAWING 0%', 'NEXT', 'NEXT']);
  });

  it('the knife starts the first log through', () => {
    expect(screen({ 'prep.knife': 1 })).toContain(`SAWING ${Math.round(F.knifeStart * 100)}%`);
  });
});

describe('Fallen Branch’s pop-up (59, section 6)', () => {
  const info = MINIGAME_BY_ID.get('fallenBranch')!;
  const popup = POPUPS.fallenBranch!;
  const at = (tier: Tier): MinigameSettings => ({ ...defaultSettings(info), tier, hikers: LINE });
  const text = (parts: readonly { text: string }[]) => parts.map((p) => p.text).join('');

  it('How to play, with the stake in red', () => {
    const how = popup.howToPlay(at(1));
    expect(text(how)).toBe(
      'Saw through everyone’s logs before the clock runs out. Keep a steady rhythm: each hiker passes if their log is cut in time.',
    );
    expect(how.filter((p) => p.red).map((p) => p.text)).toEqual([
      'each hiker passes if their log is cut in time.',
    ]);
  });

  it('the rule lines: the four at Tier I; knots from Tier II and drift from Tier III, tagged', () => {
    const rules = (tier: Tier) => popup.rules(at(tier)).map((r) => [text(r.text), r.when]);
    expect(rules(1)).toEqual([
      ['Each hiker has their own log. Cut one, and the next rolls in.', undefined],
      ['One clock for the whole party.', undefined],
      ['In the green, each stroke cuts. Too slow or too fast cuts nothing.', undefined],
      ['Way too fast, off the end of the bar, and the saw binds.', undefined],
    ]);
    expect(rules(2)).toContainEqual(['Knots slow the right tempo.', 'TIER II AND UP']);
    expect(rules(3)).toEqual([
      ['In the green, each stroke cuts. Too slow or too fast cuts nothing.', undefined],
      ['Way too fast, off the end of the bar, and the saw binds.', undefined],
      ['Knots slow the right tempo.', 'TIER II AND UP'],
      ['The right tempo drifts.', 'TIER III AND UP'],
    ]);
  });

  it('the computer’s Controls row, and the clock for the party in the chips', () => {
    expect(popup.controls).toEqual([
      {
        action: 'SAW',
        inputs: [{ key: 'A' }, { key: 'D' }, 'or', { key: '←' }, { key: '→' }],
      },
    ]);
    expect(popup.chips(at(1))).toEqual(['26 SECONDS', 'WHOLE PARTY']);
    expect(popup.chips({ ...at(1), hikers: ['finn'] })).toEqual(['11 SECONDS', 'WHOLE PARTY']);
  });
});
