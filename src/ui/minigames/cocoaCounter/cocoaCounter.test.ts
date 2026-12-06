/**
 * Cocoa Counter's screens, rebuilt (50-gallery-mode-fixes-and-new-looks.md,
 * sections 6 and 10, and 50-game-text.md): the pop-up's words, rules, controls
 * and bars; the Gallery's sliders; the card; the still frame with its PNG
 * layers, sprites and panels; and the frames drawn as the mock-ups' `px.py`
 * draws them.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { CARDS } from '../../../content/challenges';
import { COCOA_COUNTER, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { POPUPS } from '../../../minigames/popups';
import type { ChallengeDef } from '../../../engine/challenges/types';
import { pageSettings, sliders } from '../../gallery/gallery';
import { PREVIEWS } from '../runners';
import { bubbleRows, rrectRows } from './art';

const CC = BALANCE.minigames.cocoaCounter;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const IDS = HIKERS.map((h) => h.id);
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');

describe('Cocoa Counter’s pop-up and card', () => {
  const popup = POPUPS.cocoaCounter!;
  const at = (tier: number) => ({ ...defaultSettings(COCOA_COUNTER), tier, hikers: IDS });

  it('has the game text’s words, the misses in red', () => {
    expect(text(popup.howToPlay(at(1)))).toBe(
      'Cold hikers and critters come in and wait at the counters, each wanting a kind of cocoa. Walk the aisle to the pots, take mugs, and slide them down the counters. Your mugs go in the order you took them. A mug nobody wants, or someone who reaches you still cold, is a miss. 3 misses end your shift.',
    );
    expect(
      popup
        .howToPlay(at(1))
        .filter((p) => p.red)
        .map((p) => p.text),
    ).toEqual([
      'A mug nobody wants, or someone who reaches you still cold, is a miss. 3 misses end your shift.',
    ]);
    expect(popup.controls.map((c) => c.action)).toEqual([
      'WALK',
      'TAKE A MUG',
      'BREW FASTER',
      'SLIDE YOUR NEXT MUG',
    ]);
  });

  it('its rules: the brewing, the sizes, and only the wishes the tier has', () => {
    const rules = (tier: number, more = {}) =>
      popup.rules({ ...at(tier), ...more }).map((r) => text(r.text));
    expect(rules(4)).toEqual([
      'Pots brew on their own, faster while you hold the button there.',
      'A pot holds 6 mugs and your tray holds 4.',
      'Some patrons want one kind, some want either of two, some want any, and some want several.',
    ]);
    expect(rules(1)[2]).toBe('Some patrons want one kind, and some want any.');
    expect(rules(2)[2]).toBe(
      'Some patrons want one kind, some want either of two, and some want any.',
    );
    expect(rules(1, { potMax: 3, trayMax: 2 })[1]).toBe(
      'A pot holds 3 mugs and your tray holds 2.',
    );
  });

  it('has the two bars, and the Gallery’s sliders follow them', () => {
    expect(popup.bars(at(3)).map((b) => [b.id, b.label, b.value, b.max])).toEqual([
      ['potMax', 'MUGS A POT HOLDS', CC.potMax, CC.most.potMax],
      ['trayMax', 'MUGS YOU CAN CARRY', CC.trayMax, CC.most.trayMax],
    ]);
    expect(COCOA_COUNTER.settings.map((s) => s.id)).toEqual([
      'tier',
      'hikers',
      'potMax',
      'trayMax',
    ]);
    const shown = sliders(COCOA_COUNTER, pageSettings(COCOA_COUNTER, 2));
    expect(shown.map((x) => [x.id, x.moves, x.min, x.max, x.value])).toEqual([
      ['potMax', true, 1, CC.most.potMax, CC.potMax],
      ['trayMax', true, 1, CC.most.trayMax, CC.trayMax],
    ]);
  });

  it('the card says what the game text says', () => {
    expect((CARDS['cocoa-counter'] as ChallengeDef).rewardText).toEqual([
      'Warm up the cold: brew the right cocoa and slide it down the counters.',
    ]);
  });
});

describe('Cocoa Counter’s screen', () => {
  const still = (settings: Record<string, string | number> = {}) =>
    renderToStaticMarkup(
      createElement(PREVIEWS.cocoaCounter!, { settings: { tier: 4, ...settings }, hikers: HIKERS }),
    );

  it('draws the lodge from its layers, the four pots, the counters and the patrons', () => {
    const html = still();
    expect(html).toContain('/assets/minigames/cocoa-counter/room.png');
    expect(html.split('/assets/minigames/cocoa-counter/counter.png').length - 1).toBe(4);
    for (const kind of ['classic', 'marsh', 'mint', 'pepper'])
      expect(html).toMatch(new RegExp(`cocoa-counter/pot-${kind}(-empty)?\\.png`));
    expect(html).toContain('image-rendering:pixelated');
    expect(html).toContain('<title>Peppermint</title>');
    // A few seconds in, patrons are at the counters (pixel sprites, twice size).
    expect(html).toContain('scale(2)');
  });

  it('says the game text’s words: the sign, the panels and the hint', () => {
    const html = still();
    expect(html).toContain('>HOT COCOA</text>');
    expect(html).toContain('>MISSES</text>');
    expect(html).toMatch(/>TRAY 0\/4<\/text>/);
    expect(html).toContain(
      '↑ ↓ WALK · AT A POT: TAP TO TAKE A MUG, HOLD TO BREW FASTER · AT A COUNTER: SPACE SLIDES YOUR NEXT MUG',
    );
    expect(html).toContain('COCOA COUNTER');
    for (const h of HIKERS) expect(html).toContain(`>${h.name.toUpperCase()}</span>`);
  });

  it('two kinds and three counters at Tier I; the tray as big as the Gallery says', () => {
    const html = still({ tier: 1, trayMax: 6 });
    expect(html.split('/assets/minigames/cocoa-counter/counter.png').length - 1).toBe(3);
    expect(html).not.toMatch(/pot-mint/);
    expect(html).toMatch(/>TRAY 0\/6<\/text>/);
  });

  it('draws the hiker in their own color, and red only for misses', () => {
    const html = still();
    expect(html).toContain(HIKERS[0]!.color);
    expect(html).not.toContain('#C8423A');
  });
});

describe('Cocoa Counter’s frames match the mock-ups’ px.py', () => {
  it('rounded rects', () => {
    expect(rrectRows(13, 12, 2)).toEqual([
      '.aaaaaaaaaaa.',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      '.aaaaaaaaaaa.',
    ]);
    expect(rrectRows(30, 6, 2)[0]).toBe('.aaaaaaaaaaaaaaaaaaaaaaaaaaaa.');
    expect(rrectRows(46, 22, 3).slice(0, 3)).toEqual([
      '..aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa..',
      '.abbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbba.',
      'abbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbba',
    ]);
  });

  it('a wish bubble with its tail', () => {
    expect(bubbleRows(13)).toEqual([
      '..aaaaaaaaa..',
      '.abbbbbbbbba.',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      'abbbbbbbbbbba',
      '.abbbbbbbbba.',
      '..aabbbbbaa..',
      '....abbbb....',
      '....babb.....',
      '.....abb.....',
      '......a......',
    ]);
    expect(bubbleRows(27)[11]).toBe('..aabbbbbaaaaaaaaaaaaaaaa..');
  });
});
