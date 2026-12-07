/**
 * Cocoa Counter's screens, rebuilt (50-gallery-mode-fixes-and-new-looks.md,
 * sections 6 and 10; 52-gallery-dodge-biome-games-and-muffin.md, section 7,
 * and 52-game-text.md): the pop-up's words, rules, controls and bars; the
 * Gallery's sliders; the card; the still frame with its PNG layers, brewers,
 * sprites and panels; the kinds' symbols, the brewers' lights and ring; and
 * the frames drawn as the mock-ups' `px.py` draws them.
 *
 * Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, section 18, and
 * 53-game-text.md): the party's shift in the pop-up (its words, the chef's
 * rule, the chips, the Time and Patrons at once bars); patrons in the
 * hikers' colors; the tray over the hiker's head; the chef; the results.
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
import { atOnceFor, holdsAt, missesFor, shiftSecFor } from '../../../minigames/cocoaCounter/logic';
import {
  bubbleRows,
  CHEF_COLORS,
  CHEF_ROWS,
  CHEF_W,
  KIND_NAMES,
  KIND_ROWS,
  KIND_SYMBOLS,
  ledSegments,
  LEDS,
  PATRON_ROWS,
  patronColors,
  ringPixels,
  rrectRows,
  servedWords,
} from './art';

const CC = BALANCE.minigames.cocoaCounter;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const IDS = HIKERS.map((h) => h.id);
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');

describe('Cocoa Counter’s pop-up and card', () => {
  const popup = POPUPS.cocoaCounter!;
  const at = (tier: number) => ({ ...defaultSettings(COCOA_COUNTER), tier, hikers: IDS });

  it('has the game text’s words (the party’s shift too), the misses in red', () => {
    expect(text(popup.howToPlay(at(1)))).toBe(
      'Cold hikers and critters come in and wait at the counters, each wanting a kind of cocoa. Walk the kitchen to the brewers, take mugs, and slide them down the counters. Your mugs go in the order you took them. The whole party works one shift. Each patron wears a hiker’s color: serve them right, and it counts for that hiker. A mug nobody wants, or someone who reaches you still cold, is a miss. 5 misses end your shift.',
    );
    expect(
      popup
        .howToPlay(at(1))
        .filter((p) => p.red)
        .map((p) => p.text),
    ).toEqual([
      'A mug nobody wants, or someone who reaches you still cold, is a miss. 5 misses end your shift.',
    ]);
    // The misses by the party's size: [3], plus [1] for each hiker after the first.
    for (const n of [1, 2, 4]) {
      const red = popup
        .howToPlay({ ...at(1), hikers: ['a', 'b', 'c', 'd'].slice(0, n) })
        .filter((p) => p.red)
        .map((p) => p.text)
        .join('');
      expect(red).toContain(`${missesFor(n)} misses end your shift.`);
    }
    // Two rows, as the words doc has two parts, with labels that fit on one line, so the
    // pop-up's left column fits its window.
    expect(popup.controls.map((c) => c.action)).toEqual(['WALK', 'MUG']);
    expect(popup.controls[0]!.inputs).toContainEqual({ key: 'W' });
    expect(popup.controls[0]!.inputs).toContainEqual({ key: '→' });
    expect(popup.controls[1]!.inputs).toContainEqual({ key: 'E' });
  });

  it('its rules: the brewers and the tray, and only the wishes the tier has', () => {
    const rules = (tier: number, more = {}) =>
      popup.rules({ ...at(tier), ...more }).map((r) => text(r.text));
    expect(rules(4)).toEqual([
      'A brewer holds 4 mugs. When it runs dry it brews a new batch, faster while you hold E there. Your tray holds 4.',
      'Some patrons want one kind, some want either of two, some want any, and some want several.',
      'A chef walks the kitchen. Go around them.',
    ]);
    expect(rules(5)[2]).toBe('A chef walks the kitchen. Go around them.');
    expect(rules(3)).toHaveLength(2);
    expect(rules(1)[0]).toContain('A brewer holds 5 mugs.');
    expect(rules(5)[0]).toContain('A brewer holds 3 mugs.');
    expect(rules(5, { holds: 7, trayMax: 2 })[0]).toBe(
      'A brewer holds 7 mugs. When it runs dry it brews a new batch, faster while you hold E there. Your tray holds 2.',
    );
    expect(rules(1)[1]).toBe('Some patrons want one kind, and some want any.');
    expect(rules(2)[1]).toBe(
      'Some patrons want one kind, some want either of two, and some want any.',
    );
  });

  it('says the whole party plays at once, for the party’s time', () => {
    expect(popup.chips(at(1))).toEqual(['1:40', 'ALL TOGETHER', 'KEEP WHAT YOU WIN']);
    expect(popup.chips({ ...at(1), hikers: ['a'] })[0]).toBe('60 SECONDS');
    expect(popup.chips({ ...at(1), time: 25 })[0]).toBe('25 SECONDS');
  });

  it('has the time, patrons at once, brewer and tray bars, and the Gallery’s sliders follow them', () => {
    expect(popup.bars(at(3)).map((b) => [b.id, b.label, b.value, b.max])).toEqual([
      ['time', 'TIME', shiftSecFor(3), CC.most.timeSec],
      ['atOnce', 'PATRONS AT ONCE', atOnceFor(3), atOnceFor(4)],
      ['holds', 'MUGS A BREWER HOLDS', holdsAt(3), CC.most.holds],
      ['trayMax', 'MUGS YOU CAN CARRY', CC.trayMax, CC.most.trayMax],
    ]);
    expect(popup.bars({ ...at(3), hikers: ['a'] })[0]!.value).toBe(shiftSecFor(1));
    expect(COCOA_COUNTER.settings.map((s) => s.id)).toEqual([
      'tier',
      'hikers',
      'holds',
      'trayMax',
      'time',
    ]);
    const shown = sliders(COCOA_COUNTER, pageSettings(COCOA_COUNTER, 2));
    expect(shown.map((x) => [x.id, x.moves, x.min, x.max])).toEqual([
      ['time', true, 10, CC.most.timeSec],
      ['atOnce', false, atOnceFor(3), atOnceFor(3)],
      ['holds', true, 3, 5],
      ['trayMax', true, 1, CC.most.trayMax],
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

  it('draws the lodge from its layers, the four brewers, the counters and the patrons', () => {
    const html = still();
    expect(html).toContain('/assets/minigames/cocoa-counter/room.png');
    expect(html.split('/assets/minigames/cocoa-counter/counter.png').length - 1).toBe(4);
    expect(html.split('/assets/minigames/cocoa-counter/brewer.png').length - 1).toBe(4);
    expect(html).not.toContain('pot-');
    expect(html).toContain('image-rendering:pixelated');
    for (const name of KIND_NAMES) expect(html).toContain(`<title>${name}</title>`);
    // A few seconds in, patrons are at the counters (pixel sprites, twice size).
    expect(html).toContain('scale(2)');
  });

  it('says the game text’s words: the sign, the panels and the hint', () => {
    const html = still();
    expect(html).toContain('>HOT COCOA</text>');
    expect(html).toContain('>MISSES</text>');
    // The tray rides over the hiker's head now, not in a panel.
    expect(html).not.toContain('>TRAY');
    expect(html).toContain('WASD MOVES · E: TAKE A MUG, HOLD TO BREW, SLIDE A MUG');
    expect(html).toContain('COCOA COUNTER');
    for (const h of HIKERS) expect(html).toContain(`>${h.name.toUpperCase()}</span>`);
    // Each hiker's line says how many they've had served, with their prize steps.
    expect(html).toMatch(/SERVED \d+/);
    expect(html).toContain('aria-label="Prizes');
  });

  it('two kinds and three counters at Tier I', () => {
    const html = still({ tier: 1, trayMax: 6 });
    expect(html.split('/assets/minigames/cocoa-counter/counter.png').length - 1).toBe(3);
    expect(html.split('/assets/minigames/cocoa-counter/brewer.png').length - 1).toBe(2);
    expect(html).not.toContain('<title>Peppermint</title>');
  });

  it('draws the hiker and the patrons in the hikers’ colors, and red only for misses', () => {
    const html = still();
    for (const h of HIKERS) expect(html).toContain(h.color);
    expect(html).not.toContain('#C8423A');
  });

  it('a chef walks the kitchen from Tier IV', () => {
    expect(still({ tier: 4 })).toContain('<title>Chef</title>');
    expect(still({ tier: 5 })).toContain('<title>Chef</title>');
    expect(still({ tier: 3 })).not.toContain('<title>Chef</title>');
  });

  it('when the shift ends, the results: each hiker’s name and how many they served', () => {
    expect(servedWords('Finn', 7)).toBe('FINN SERVED 7');
    const html = still({ tier: 1, time: 4 });
    for (const h of HIKERS)
      expect(html).toMatch(new RegExp(`>${h.name.toUpperCase()} SERVED \\d+</text>`));
    expect(still()).not.toMatch(/SERVED \d+<\/text>/);
  });
});

describe('Cocoa Counter’s patrons and chef', () => {
  it('every patron wears a hat and a scarf in a hiker’s color', () => {
    for (const [look, rows] of PATRON_ROWS.entries()) {
      expect(rows.join('').split('h').length - 1).toBeGreaterThan(8);
      expect(patronColors(look, '#123456').h).toBe('#123456');
    }
  });

  it('the chef: 14 wide, in the greens, a white hat on top and an apron', () => {
    expect(CHEF_ROWS.every((r) => r.length === CHEF_W)).toBe(true);
    expect(CHEF_W).toBe(14);
    expect(CHEF_ROWS[1]).toContain('w');
    expect(CHEF_ROWS.slice(17, 25).every((r) => r.includes('w'))).toBe(true);
    // Drawn from the greens and skin, never a hiker's color.
    for (const h of HIKERS) expect(Object.values(CHEF_COLORS)).not.toContain(h.color);
  });
});

describe('Cocoa Counter’s kinds, lights and ring', () => {
  it('the kinds in order with their symbols: square, circle, triangle, snowflake', () => {
    expect(KIND_NAMES).toEqual(['Classic', 'Marshmallow', 'Peppermint', 'Mint']);
    expect(KIND_SYMBOLS).toEqual(['square', 'circle', 'triangle', 'snowflake']);
    const filled = (rows: readonly string[]) => rows.map((r) => r.replace(/[^.]/g, '#'));
    expect(filled(KIND_ROWS[0]!)).toEqual(Array(7).fill('#######'));
    expect(filled(KIND_ROWS[1]!)).toEqual([
      '..###..',
      '.#####.',
      '#######',
      '#######',
      '#######',
      '.#####.',
      '..###..',
    ]);
    // The triangle widens from a point to a flat base.
    const widths = KIND_ROWS[2]!.map((r) => r.replace(/\./g, '').length);
    expect(widths[0]).toBe(1);
    expect(widths.at(-1)).toBe(7);
    expect([...widths].sort((a, b) => a - b)).toEqual(widths);
    // The snowflake: six arms, the same turned and mirrored.
    const flake = KIND_ROWS[3]!;
    expect(flake).toEqual([...flake].reverse());
    expect(flake.map((r) => [...r].reverse().join(''))).toEqual(flake);
    expect(flake.map((_, i) => flake.map((r) => r[i]).join(''))).toEqual(flake);
    // Each one 7 × 7 and different from the others.
    for (const rows of KIND_ROWS) expect(rows.map((r) => r.length)).toEqual(Array(7).fill(7));
    expect(new Set(KIND_ROWS.map((r) => r.join('/'))).size).toBe(4);
  });

  it('a light per mug a brewer holds, side by side in its slot', () => {
    for (const n of [3, 4, 5, 8]) {
      const { xs, w } = ledSegments(n);
      expect(xs).toHaveLength(n);
      expect(w).toBeGreaterThanOrEqual(1);
      expect(xs[0]!).toBeGreaterThanOrEqual(LEDS.x);
      expect(xs.at(-1)! + w).toBeLessThanOrEqual(LEDS.x + LEDS.w);
      xs.slice(1).forEach((x, k) => expect(x - xs[k]!).toBe(w + 1));
    }
  });

  it('the batch’s ring goes round clockwise from the top', () => {
    const ring = ringPixels(6);
    expect(ring[0]).toEqual({ x: 0, y: -6 });
    const quarter = ring[Math.round(ring.length / 4)]!;
    expect(quarter.x).toBeGreaterThan(4);
    const half = ring[Math.round(ring.length / 2)]!;
    expect(half.y).toBeGreaterThan(4);
    expect(new Set(ring.map((p) => `${p.x},${p.y}`)).size).toBe(ring.length);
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
