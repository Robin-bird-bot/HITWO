/**
 * Snagged Pack's harder rules on screen and in the pop-up (Dec 8,
 * 57-minigame-changes.md, section 9; the words from 56-game-text.md,
 * Part E): the rules by tier, the rings, diamonds and tags, the empty
 * cells, and the line that says what's still wrong. Dec 9
 * (58-hikers-unlocks-and-crafters.md, section 21; 58-game-text.md,
 * "Snagged Pack"): every cell from Tier III, rings only at I and II, and the
 * answer after a fail under HERE'S HOW IT GOES.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { minigameHiker } from '../../../minigames/hikers';
import { POPUPS } from '../../../minigames/popups';
import type { Phrase } from '../../../minigames/popups/types';
import type { Tier } from '../../../minigames/types';
import { SnaggedPack } from './SnaggedPack';
import source from './SnaggedPack.tsx?raw';
import css from './SnaggedPack.module.css?raw';

const popup = POPUPS.snaggedPack!;
const text = (p: readonly Phrase[]) => p.map((x) => x.text).join('');
const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));

const still = (tier: Tier) =>
  renderToStaticMarkup(
    createElement(SnaggedPack, {
      settings: { tier },
      hikers: HIKERS,
      seed: 4,
      onDone: () => undefined,
      still: true,
    }),
  );

describe('Snagged Pack’s pop-up (Part E)', () => {
  it('the text stays, with "Ropes can’t cross." in red', () => {
    const how = popup.howToPlay({ tier: 1 });
    expect(text(how)).toBe(
      'Your pack is snagged! Drag each rope to the socket of the same color. Ropes can’t cross. Each hiker untangles their own pack.',
    );
    expect(how.filter((p) => p.red).map((p) => p.text)).toEqual(['Ropes can’t cross.']);
  });

  it('the rules by tier: rings (I–II), diamonds (II+), MAX (III+), MIN (IV+), every cell (III+)', () => {
    const rules = (tier: Tier) => popup.rules({ tier }).map((r) => [text(r.text), r.when ?? '']);
    const RING = ['A ring needs a rope through it, any color.', ''];
    const DIAMOND = ['A diamond needs its own color’s rope through it.', 'TIER II AND UP'];
    const MAX = ['MAX: that rope can’t be longer than that.', 'TIER III AND UP'];
    const MIN = ['MIN: that rope must be at least that long.', 'TIER IV AND UP'];
    const FILL = ['Every cell needs a rope.', 'TIER III AND UP'];
    expect(rules(1)).toEqual([RING]);
    expect(rules(2)).toEqual([RING, DIAMOND]);
    expect(rules(3)).toEqual([DIAMOND, MAX, FILL]);
    expect(rules(4)).toEqual([DIAMOND, MAX, MIN, FILL]);
    expect(rules(5)).toEqual([DIAMOND, MAX, MIN, FILL]);
  });

  it('the clock chip and TIME bar follow the new clocks', () => {
    expect(popup.chips({ tier: 1 })[0]).toContain('40');
    expect(popup.chips({ tier: 5 })[0]).toContain('80');
    expect(popup.bars({ tier: 3 }).find((b) => b.id === 'time')?.value).toBe(60);
  });
});

describe('Snagged Pack’s board', () => {
  it('Tier I: two cream rings, no diamonds or tags', () => {
    const html = still(1);
    expect(html.match(/data-spot="ring"/g)).toHaveLength(2);
    expect(html).not.toContain('data-spot="diamond"');
    expect(html).not.toContain('data-tag');
    expect(html).not.toContain('EMPTY CELLS');
  });

  it('Tier IV: no rings, diamonds, a MAX and a MIN tag on both sockets, and EMPTY CELLS', () => {
    const html = still(4);
    expect(html).not.toContain('data-spot="ring"');
    expect(html).toMatch(/EMPTY CELLS: \d+/);
    expect(html.match(/data-spot="diamond"/g)).toHaveLength(2);
    expect(html.match(/data-tag="max"/g)).toHaveLength(2);
    expect(html.match(/data-tag="min"/g)).toHaveLength(2);
    expect(html).toMatch(/>MAX \d+</);
    expect(html).toMatch(/>MIN \d+</);
  });

  it.each([3, 5] as const)(
    'Tier %i: EMPTY CELLS under the board, the empty cells a shade darker, no rings',
    (tier) => {
      const html = still(tier);
      expect(html).not.toContain('data-spot="ring"');
      expect(html).toMatch(/EMPTY CELLS: \d+/);
      expect(source).toContain('fill={empty(c) ? g(6) : g(7)}');
    },
  );

  it('Tier II: rings and no EMPTY CELLS', () => {
    const html = still(2);
    expect(html.match(/data-spot="ring"/g)).toHaveLength(2);
    expect(html).not.toContain('EMPTY CELLS');
  });

  it('what’s still wrong, in Part E’s words; a red MIN tag; missed spots pulse (not with reduced motion)', () => {
    expect(source).toContain("return 'A RING NEEDS A ROPE';");
    expect(source).toContain('`THE ${rope(p.color).name} ROPE MUST GO THROUGH ITS DIAMOND`');
    expect(source).toContain('`THE ${rope(p.color).name} ROPE IS TOO SHORT`');
    expect(source).toContain('`${p.cells} CELLS ARE EMPTY`');
    expect(source).toContain('`EMPTY CELLS: ${n}`');
    expect(source).toContain('fill={wrong ? MISTAKE_RED : full ? GOLD : CREAM}');
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.pulse \{\s*animation: none;/,
    );
  });
});

describe('58 §21: the answer after a fail', () => {
  it('HERE’S HOW IT GOES over the board; the hiker’s ropes fade; the answer’s ropes draw in', () => {
    expect(source).toContain("answer: 'HERE’S HOW IT GOES',");
    expect(source).toMatch(
      /\{drawn && \(\s*<span className=\{`\$\{ui\.box\} \$\{styles\.answer\}`\} role="status">/,
    );
    expect(source).toContain("className={`${styles.rope} ${drawn ? styles.faded : ''}`}");
    expect(source).toContain('points={partLine(game, p.path, drawn[p.color]!, B)}');
    // A rope part of the way: the cells it passed, and a point between the next two.
    expect(source).toContain('cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k');
    expect(css).toMatch(/\.faded \{\s*opacity: 0\.25;/);
    expect(css).toMatch(/\.answer \{[^}]*white-space: nowrap;/);
    // No hand-off banner, hint, or what's-wrong line over the answer.
    expect(source).toContain('const onTurn = playing(game.turns) && !drawn;');
    expect(source).toContain('{!onBoard && !game.over && who && (');
    // Reduced motion: each rope comes whole, in turn.
    expect(source).toContain('[c, f > 0 ? 1 : 0]');
    // Not shown on a fresh board.
    expect(still(3)).not.toContain('HERE’S HOW IT GOES');
  });
});
