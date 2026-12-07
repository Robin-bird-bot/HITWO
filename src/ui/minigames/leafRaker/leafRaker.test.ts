/**
 * Leaf Raker on screen, in the pop-up and on its card
 * (52-gallery-dodge-biome-games-and-muffin.md, section 4.2; one rake for the
 * party, 53-dec-7-fixes-games-and-dodge-weather.md, section 15; the words
 * are 52-game-text.md's and 53-game-text.md's).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { CARDS } from '../../../content/challenges';
import type { ChallengeDef } from '../../../engine/challenges/types';
import { defaultSettings, endInfo, LEAF_RAKER } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { LEAF_RAKER_POPUP } from '../../../minigames/popups/dec6evening';
import type { MinigameSettings, Tier } from '../../../minigames/types';
import { LeafRaker } from './LeafRaker';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const at = (tier: Tier, more: MinigameSettings = {}): MinigameSettings => ({
  ...defaultSettings(LEAF_RAKER),
  tier,
  hikers: HIKERS.map((h) => h.id),
  ...more,
});
const render = (settings: MinigameSettings) =>
  renderToStaticMarkup(
    createElement(LeafRaker, { settings, hikers: HIKERS, seed: 3, onDone: () => {}, still: true }),
  );
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');

const LR = BALANCE.minigames.leafRaker;

describe('Leaf Raker on screen', () => {
  it('its name, the words doc’s hint and the LEAVES meter for the party', () => {
    const html = render(at(1));
    expect(html).toContain('LEAF RAKER');
    expect(html).toContain('WASD MOVES · THE RAKE POINTS TOWARD THE MOUSE');
    // Each hiker's 6, three hikers.
    expect(html).toMatch(/LEAVES \d+\/18/);
  });

  it('the testing tab’s goal shows on the meter', () => {
    expect(render(at(5, { each: 12 }))).toMatch(/LEAVES \d+\/36/);
  });

  it('each hiker’s count in the strip', () => {
    const html = render(at(2));
    expect(html.match(/\d+ OF 7/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('each hiker’s leaves in their color', () => {
    const html = render(at(1));
    for (const h of HIKERS)
      expect(html.split(`fill="${h.color}"`).length - 1, h.id).toBeGreaterThanOrEqual(
        LR.tiers[1].goal,
      );
  });
});

describe('Leaf Raker’s pop-up', () => {
  it('How to play (53-game-text.md), with one line in red and each hiker’s leaves', () => {
    expect(text(LEAF_RAKER_POPUP.howToPlay(at(1)))).toBe(
      "Rake everyone's leaves onto the tarp: each hiker's are in their color. Walk with WASD; the rake points the way the mouse is from the middle of the screen. Each hiker needs 6 of their leaves on the tarp before time runs out.",
    );
    expect(LEAF_RAKER_POPUP.howToPlay(at(1)).filter((p) => p.red)).toHaveLength(1);
    expect(text(LEAF_RAKER_POPUP.howToPlay(at(5)))).toContain('needs 10 of their leaves');
    expect(text(LEAF_RAKER_POPUP.howToPlay(at(2, { each: 4 })))).toContain(
      'needs 4 of their leaves',
    );
  });

  it('the rule lines come with their tiers: gusts from III, the tarp’s edge from IV', () => {
    const rules = (tier: Tier, more: MinigameSettings = {}) =>
      LEAF_RAKER_POPUP.rules(at(tier, more)).map((r) => [text(r.text), r.when]);
    expect(rules(2)).toEqual([]);
    expect(rules(3)).toEqual([['Gusts blow leaves around.', 'TIER III AND UP']]);
    expect(rules(5)).toEqual([
      ['Gusts blow leaves around.', 'TIER III AND UP'],
      ['Leaves near the tarp’s edge can blow off.', 'TIER IV AND UP'],
    ]);
    // Switched on by hand below its tier: no tag; no gusts, no edge.
    expect(rules(1, { gusts: 'on' })).toEqual([['Gusts blow leaves around.', undefined]]);
    expect(rules(4, { gusts: 'off' })).toEqual([]);
  });

  it('move and aim the rake; all together', () => {
    expect(LEAF_RAKER_POPUP.controls.map((c) => c.action)).toEqual(['MOVE', 'AIM THE RAKE']);
    expect(LEAF_RAKER_POPUP.chips(at(1))).toEqual(['ALL TOGETHER']);
    expect(LEAF_RAKER_POPUP.ifFail.map((f) => f.value)).toEqual(['fails']);
  });

  it('bars: LEAVES EACH by tier and TIME by the party; no Prepare', () => {
    const bars = (tier: Tier, more: MinigameSettings = {}) =>
      LEAF_RAKER_POPUP.bars(at(tier, more)).map((b) => [b.id, b.label, b.base, b.max]);
    expect(bars(1)).toEqual([
      ['each', 'LEAVES EACH', 6, 10],
      ['time', 'TIME', 60, 70],
    ]);
    expect(bars(5)).toEqual([
      ['each', 'LEAVES EACH', 10, 10],
      ['time', 'TIME', 60, 70],
    ]);
    // Two hikers: 30 + 10 × 2.
    expect(bars(3, { hikers: ['finn', 'mom'] })[1]).toEqual(['time', 'TIME', 50, 70]);
    expect(LEAF_RAKER_POPUP.options(at(1))).toEqual([]);
  });
});

describe('the card (52, section 4.2)', () => {
  const card = (id: string) => CARDS[id] as ChallengeDef;

  it('from Tier II, Forest and Wildlife nodes, Autumn Hardwoods only; lose Energy', () => {
    const c = card('leaf-raker');
    expect(c.tier).toBe(2);
    expect(c.nodes).toEqual(['forest', 'wildlife']);
    expect(c.biomes).toEqual(['autumnHardwoods']);
    expect(c.minigame?.game).toBe('leafRaker');
    expect(c.penalty).toEqual(card('corral').penalty);
    expect(c.penaltyText).toEqual(['If failed: lose {x} Energy.']);
    expect(c.description).toBe(
      'The ranger wants the trail cleared. Rake every leaf onto the tarp.',
    );
  });

  it('the end screen names it', () => {
    expect(endInfo(LEAF_RAKER, { tier: 2 }).subtitle).toBe('LEAF RAKER · TIER II');
  });
});
