/**
 * Rafting's screen and pop-up after the overhaul (57-minigame-changes.md,
 * section 8; the words from 56-game-text.md, Part E): the new sounds and
 * their stand-ins, the pop-up's text, rules by tier and THINGS line, and the
 * pixel river drawn on a canvas. Dec 9 (58-hikers-unlocks-and-crafters.md,
 * section 20; 58-game-text.md, "Rafting"): paddle strokes with keys and taps,
 * the hint, the PADDLE row, the strokes' rule, and the paddle's dip.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import manifest from '../../../../public/assets/audio/manifest.json';
import { BALANCE } from '../../../config/balance';
import { LCD_GREENS } from '../../../minigames/palette';
import type { Phrase } from '../../../minigames/popups/types';
import { POPUPS } from '../../../minigames/popups';
import { newRafting } from '../../../minigames/rafting/logic';
import { minigameHiker } from '../../../minigames/hikers';
import { TIERS, type MinigameSettings, type Tier } from '../../../minigames/types';
import { BarRow } from '../PrepareParts';
import { Rafting } from './Rafting';
import { drawRiver, H, pixel, Pixels, W } from './raftingArt';
import source from './Rafting.tsx?raw';

const RF = BALANCE.minigames.rafting;
const popup = POPUPS.rafting!;
const at = (tier: Tier, more: MinigameSettings = {}): MinigameSettings => ({ tier, ...more });
const text = (p: readonly Phrase[]) => p.map((x) => x.text).join('');
const sounds = manifest.sounds as Record<string, { files: string[]; status: string; bus: string }>;

describe('Rafting’s pop-up (Part E)', () => {
  it('the text: anything you hit costs a life (in red)', () => {
    const how = popup.howToPlay(at(1));
    expect(text(how)).toBe(
      'Steer the raft upriver to the dock. Anything you hit costs a life. Reach the dock with any life left and everyone passes.',
    );
    expect(how.filter((p) => p.red).map((p) => p.text)).toEqual(['Anything you hit costs a life.']);
  });

  it('the rules by tier: strokes and rapids always; logs at Tier I; branches until chutes; whirlpools and chutes from their tiers', () => {
    const rules = (t: Tier) => popup.rules(at(t)).map((r) => [text(r.text), r.when ?? '']);
    const STROKES =
      'Each tap is a paddle stroke. The raft keeps drifting, so stroke the other way to stop.';
    const RAPIDS =
      'Rapids don’t hurt, but they speed everything up and make the raft harder to steer.';
    expect(rules(1)).toEqual([
      [STROKES, ''],
      [RAPIDS, ''],
      ['Logs drift across the river.', ''],
    ]);
    expect(rules(2)).toEqual([
      [STROKES, ''],
      [RAPIDS, ''],
      ['Branches hang out over the water.', 'TIER II AND UP'],
    ]);
    expect(rules(3).map(([t]) => t)).toEqual([
      STROKES,
      RAPIDS,
      'Branches hang out over the water.',
      'Whirlpools pull you in. Steer hard to get out.',
    ]);
    for (const t of [4, 5] as const)
      expect(rules(t)).toEqual([
        [STROKES, ''],
        [RAPIDS, ''],
        ['Whirlpools pull you in. Steer hard to get out.', 'TIER III AND UP'],
        ['Waterfall chutes: go through a gap.', 'TIER IV AND UP'],
      ]);
  });

  it('the PADDLE row: A D, or ← →, or click a side of the screen (a phone has its own)', () => {
    expect(popup.controls).toEqual([
      {
        action: 'PADDLE',
        inputs: [
          { key: 'A' },
          { key: 'D' },
          'or',
          { key: '←' },
          { key: '→' },
          'or',
          { mouse: 'Click a side of the screen' },
        ],
      },
    ]);
  });

  it('the bars: RIVER SPEED stays; a THINGS line lists what’s on the river at the tier', () => {
    const bars = (s: MinigameSettings) => popup.bars(s).map((b) => [b.id, b.label, b.list]);
    expect(bars(at(1))).toEqual([
      ['speed', 'RIVER SPEED', undefined],
      ['things', 'THINGS', 'ROCKS · RAPIDS · LOGS'],
    ]);
    expect(bars(at(2))[1]![2]).toBe('ROCKS · RAPIDS · LOGS · BRANCHES');
    expect(bars(at(3))[1]![2]).toBe('ROCKS · RAPIDS · LOGS · BRANCHES · WHIRLPOOLS');
    expect(bars(at(5))[1]![2]).toBe('ROCKS · RAPIDS · LOGS · BRANCHES · WHIRLPOOLS · CHUTES');
    // The testing tab's one kind: only it, with the rapids.
    expect(bars(at(1, { only: 'chute' }))[1]![2]).toBe('RAPIDS · CHUTES');
    // A line, not a bar: the words in place of the track.
    const things = popup.bars(at(4))[1]!;
    const html = renderToStaticMarkup(createElement(BarRow, { bar: things }));
    expect(html).toContain('THINGS');
    expect(html).toContain('ROCKS · RAPIDS · LOGS · BRANCHES · WHIRLPOOLS · CHUTES');
    expect(html).not.toContain('role="img"');
  });
});

describe('Rafting’s screen', () => {
  it('the hint, and paddling: each key press a stroke (holding is one), a tap on a side; no drag', () => {
    expect(source).toContain("hint: 'TAP A OR D TO PADDLE · THE RAFT KEEPS DRIFTING'");
    expect(source).toContain(
      'const KEY_WAY: Readonly<Record<string, -1 | 1>> = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };',
    );
    // Held keys don't repeat (useKeys' `repeat` is left off), and nothing happens on key up.
    expect(source).toMatch(/useKeys\(running && !demo, \(key\) => \{/);
    expect(source).not.toMatch(/useKeys\([^;]*, true\)/);
    // A tap on a side of the screen: left of the middle strokes left.
    expect(source).toContain('paddle(x < W / 2 ? -1 : 1)');
    expect(source).not.toContain('onPointerMove');
    expect(source).not.toMatch(/\baim\(/);
    // The bot paddles too.
    expect(source).toContain('useDemoBot(demo && running, game, raftingBot, paddle)');
    // No lanes any more.
    expect(source).not.toMatch(/\blanes?\b.*raftAt|slide\(/);
  });

  it('the sounds: a paddle on every stroke, a knock on a log, the whirlpool, the splash; stand-ins in the manifest', () => {
    for (const id of ['raft.paddle', 'raft.bump', 'raft.log', 'raft.whirl', 'raft.splash'])
      expect(source).toContain(`'${id}'`);
    expect(source).toContain("['raft.log', { rate: R.sounds.logRate }]");
    expect(source).toContain("['raft.whirl', { rate: R.sounds.whirlRate }]");
    expect(RF.sounds).toEqual({ logRate: 0.8, whirlRate: 0.7 });
    expect(sounds['raft.log']).toEqual({
      files: ['raft-bump'],
      bus: 'minigame',
      status: 'placeholder',
    });
    const river = sounds['scav.brush.river']!.files;
    for (const id of ['raft.whirl', 'raft.splash'])
      expect(sounds[id]).toEqual({ files: river, bus: 'minigame', status: 'placeholder' });
  });

  it('reduced motion: no blink, no shake, still water', () => {
    expect(source).toContain('const raftShown = !safe || reduced ||');
    expect(source).toContain('const splashing = !reduced &&');
    expect(source).toContain('t: reduced ? 0 : game.time');
  });

  it('the still frame renders with its live DOCK bar and the canvas', () => {
    const html = renderToStaticMarkup(
      createElement(Rafting, {
        settings: { tier: 3 },
        hikers: ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id)),
        seed: 1,
        onDone: () => undefined,
        still: true,
      }),
    );
    expect(html).toContain('<canvas');
    expect(html).toContain('DOCK');
    expect(html).toContain('TAP A OR D TO PADDLE · THE RAFT KEEPS DRIFTING');
  });
});

describe('Rafting’s river in pixels (the mock-up’s drawing)', () => {
  const draw = (s = newRafting({ tier: 5 }, ['a', 'b', 'c'], 3)) => {
    const buf = new Uint32Array(W * H);
    drawRiver(new Pixels(buf), s, {
      t: 0,
      colors: ['#E2683C', '#4A8FD4', '#EBC04A'],
      raftShown: true,
      shake: 0,
      reduced: true,
    });
    return buf;
  };

  it('only the greens, and the hikers in their colors on the raft', () => {
    const buf = draw();
    const allowed = new Set([
      ...LCD_GREENS.map(pixel),
      ...['#E2683C', '#4A8FD4', '#EBC04A', '#FFEBD2'].map(pixel),
    ]);
    expect([...new Set(buf)].filter((p) => !allowed.has(p))).toEqual([]);
    // Each hiker's head, near the raft's middle.
    const row = (y: number) => buf.slice(y * W, (y + 1) * W);
    const heads = new Set([...row(RF.raftY - 1), ...row(RF.raftY + 1)]);
    for (const c of ['#E2683C', '#4A8FD4', '#EBC04A']) expect(heads.has(pixel(c))).toBe(true);
  });

  it('the same course and time draw the same frame', () => {
    expect(draw()).toEqual(draw());
  });

  it('a stroke dips the paddle on the side it pushes from, with a splash', () => {
    const s = newRafting({ tier: 1 }, ['a'], 3);
    const frame = (dip: { side: -1 | 1; k: number } | null) => {
      const buf = new Uint32Array(W * H);
      drawRiver(
        new Pixels(buf),
        { ...s, things: [] },
        {
          t: 0,
          colors: ['#E2683C'],
          raftShown: true,
          shake: 0,
          reduced: true,
          dip,
        },
      );
      return buf;
    };
    /** Pixels that differ from the raft at rest, left and right of its middle. */
    const changed = (buf: Uint32Array) => {
      const rest = frame(null);
      let left = 0;
      let right = 0;
      for (let k = 0; k < buf.length; k++) {
        if (buf[k] === rest[k]) continue;
        if (k % W < s.x) left++;
        else right++;
      }
      return { left, right };
    };
    // Going left (A), the paddle dips on the right; going right (D), on the left.
    const goLeft = changed(frame({ side: 1, k: 0.5 }));
    expect(goLeft.right).toBeGreaterThan(0);
    expect(goLeft.left).toBe(0);
    const goRight = changed(frame({ side: -1, k: 0.5 }));
    expect(goRight.left).toBeGreaterThan(8);
    expect(source).toContain('side: game.lastStroke.dir === 1 ? (-1 as const) : (1 as const)');
  });

  it('every tier draws (every kind of thing on the river)', () => {
    for (const tier of TIERS)
      for (let seed = 1; seed <= 3; seed++) {
        const s = newRafting({ tier }, ['a'], seed);
        for (let traveled = 0; traveled < s.distance; traveled += 200)
          expect(() => draw({ ...s, traveled })).not.toThrow();
      }
  });
});
