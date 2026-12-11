/**
 * Pile Dive (Pile Jump until Dec 11: 62-posters-covers-and-colors.md, section
 * 2) and Cliff Dive on screen, in the pop-up and on their cards
 * (52-gallery-dodge-biome-games-and-muffin.md, section 4.3; the words are
 * 52-game-text.md's).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { CARDS } from '../../../content/challenges';
import type { ChallengeDef } from '../../../engine/challenges/types';
import { defaultSettings, endInfo, PILE_JUMP } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { PILE_JUMP_POPUP } from '../../../minigames/popups/dec6evening';
import type { MinigameSettings, Tier } from '../../../minigames/types';
import { PileJump } from './PileJump';

const PJ = BALANCE.minigames.pileJump;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const at = (tier: Tier, more: MinigameSettings = {}): MinigameSettings => ({
  ...defaultSettings(PILE_JUMP),
  tier,
  hikers: HIKERS.map((h) => h.id),
  ...more,
});
const render = (settings: MinigameSettings) =>
  renderToStaticMarkup(
    createElement(PileJump, { settings, hikers: HIKERS, seed: 3, onDone: () => {}, still: true }),
  );
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');

describe('Pile Dive on screen', () => {
  it('Pile Dive: its name, the words doc’s hint and the DOWN meter', () => {
    const html = render(at(1));
    expect(html).toContain('PILE DIVE');
    expect(html).not.toContain('PILE JUMP');
    expect(html).toContain('A D OR ← → TO STEER · LAND IN THE PILE');
    expect(html).toContain('DOWN');
  });

  it('Cliff Dive: its own name and hint', () => {
    const html = render(at(4, { skin: 'cliffDive' }));
    expect(html).toContain('CLIFF DIVE');
    expect(html).toContain('A D OR ← → TO STEER · LAND IN THE DEEP WATER');
    expect(html).not.toContain('PILE DIVE');
  });
});

describe('Pile Dive’s pop-up', () => {
  it('How to play, for each look', () => {
    expect(text(PILE_JUMP_POPUP.howToPlay(at(1)))).toBe(
      'Jump and steer as you fall. Miss the branches and birds, and land in the leaf pile. Each hit costs a heart.',
    );
    expect(PILE_JUMP_POPUP.howToPlay(at(1)).filter((p) => p.red)).toHaveLength(1);
    expect(text(PILE_JUMP_POPUP.howToPlay(at(1, { skin: 'cliffDive' })))).toBe(
      'Jump and steer as you fall. Miss the rocks and gulls, and land in the deep water. Each hit costs a heart.',
    );
  });

  it('the rule lines come with their tiers: gusts and circles from III, figure eights from IV (53, section 14)', () => {
    const rules = (tier: Tier, more: MinigameSettings = {}) =>
      PILE_JUMP_POPUP.rules(at(tier, more)).map((r) => [text(r.text), r.when]);
    expect(rules(2)).toEqual([]);
    expect(rules(3)).toEqual([
      ['Gusts push you sideways.', 'TIER III AND UP'],
      ['Some birds fly in circles.', 'TIER III AND UP'],
    ]);
    expect(rules(5)).toEqual([
      ['Gusts push you sideways.', 'TIER III AND UP'],
      ['Some birds fly in circles.', 'TIER III AND UP'],
      ['Some birds fly figure eights.', 'TIER IV AND UP'],
    ]);
    // Switched on by hand below its tier: no tag; off by hand: gone.
    expect(rules(1, { gusts: 'on' })).toEqual([['Gusts push you sideways.', undefined]]);
    expect(rules(4, { gusts: 'off' })).toEqual([
      ['Some birds fly in circles.', 'TIER III AND UP'],
      ['Some birds fly figure eights.', 'TIER IV AND UP'],
    ]);
    // Cliff Dive's are gulls.
    expect(rules(4, { gusts: 'off', skin: 'cliffDive' })).toEqual([
      ['Some gulls fly in circles.', 'TIER III AND UP'],
      ['Some gulls fly figure eights.', 'TIER IV AND UP'],
    ]);
  });

  it('steer with A D, ← → or ◀ ▶; one at a time, with the hearts; a Fall', () => {
    expect(PILE_JUMP_POPUP.controls.map((c) => c.action)).toEqual(['STEER']);
    expect(PILE_JUMP_POPUP.chips(at(1))).toEqual(['ONE AT A TIME', `${PJ.hearts} HEARTS`]);
    expect(PILE_JUMP_POPUP.chips(at(1, { hearts: 1 }))).toEqual(['ONE AT A TIME', '1 HEART']);
    expect(PILE_JUMP_POPUP.ifFail.map((f) => f.value)).toEqual(['a Fall']);
  });

  it('bars: TARGET, DROP and SPEED by tier; no Prepare yet', () => {
    const bars = (tier: Tier) => PILE_JUMP_POPUP.bars(at(tier)).map((b) => [b.id, b.label, b.kind]);
    expect(bars(1)).toEqual([
      ['target', 'TARGET', 'count'],
      ['screens', 'DROP', 'count'],
      ['fall', 'SPEED', 'count'],
    ]);
    const base = (tier: Tier) => PILE_JUMP_POPUP.bars(at(tier)).map((b) => b.base);
    expect(base(1).slice(0, 2)).toEqual([64, 3]);
    expect(base(5).slice(0, 2)).toEqual([34, 6]);
    // SPEED is the tier's fall speed (53, section 14), faster at each tier up.
    expect([1, 2, 3, 4, 5].map((t) => base(t as Tier)[2])).toEqual(
      [1, 2, 3, 4, 5].map((t) => PJ.tiers[t as Tier].fall),
    );
    expect(base(5)[2]).toBeGreaterThan(base(1)[2]!);
    expect(PILE_JUMP_POPUP.options(at(1))).toEqual([]);
  });

  it('SPEED follows the Fall speed setting, on the same bar as the tiers', () => {
    const speed = (more: MinigameSettings) =>
      PILE_JUMP_POPUP.bars(at(1, more)).find((b) => b.id === 'fall')!;
    const most = Math.max(...[1, 2, 3, 4, 5].map((t) => PJ.tiers[t as Tier].fall));
    expect(speed({}).value).toBe(PJ.tiers[1].fall);
    expect(speed({}).max).toBe(most);
    expect(speed({ fall: 130 }).value).toBe(130);
    expect(speed({ fall: 130 }).base).toBe(PJ.tiers[1].fall);
  });
});

describe('the cards (52, section 4.3)', () => {
  const card = (id: string) => CARDS[id] as ChallengeDef;

  it('Pile Dive keeps the ids pile-jump (card) and pileJump (game), and Cliff Dive its name (62, section 2)', () => {
    const c = card('pile-jump');
    expect(c.id).toBe('pile-jump');
    expect(c.name).toBe('Pile Dive');
    expect(c.minigame?.game).toBe('pileJump');
    expect(PILE_JUMP).toMatchObject({ id: 'pileJump', name: 'Pile Dive' });
    expect(card('cliff-dive').name).toBe('Cliff Dive');
    // Nothing the player reads says Pile Jump.
    for (const words of [c.name, PILE_JUMP.name, c.description ?? '', ...c.penaltyText]) {
      expect(words).not.toMatch(/pile jump/i);
    }
  });

  it('Pile Dive: Tier I, Forest and Mountain nodes, Autumn Hardwoods only; a Fall', () => {
    const c = card('pile-jump');
    expect(c.tier).toBe(1);
    expect(c.nodes).toEqual(['forest', 'mountain']);
    expect(c.biomes).toEqual(['autumnHardwoods']);
    expect(c.minigame?.game).toBe('pileJump');
    // Like Coastal Cliff's "over the edge": a Fall, and they stay.
    expect(c.minigame?.fall).toEqual(card('coastal-cliff').minigame?.fall);
    expect(c.penalty).toEqual(card('coastal-cliff').minigame?.fall);
    expect(c.penalty.some((e) => e.op === 'move')).toBe(false);
    expect(c.penaltyText).toEqual(['Missed the pile, or out of hearts: a Fall for {fall}.']);
    expect(c.description).toBe(
      'A cliff, a long way down, and a big pile of leaves at the bottom. Probably.',
    );
  });

  it('Cliff Dive: Tier I, any node, Oregon Coast only; the skin', () => {
    const c = card('cliff-dive');
    expect(c.tier).toBe(1);
    expect(c.nodes).toBe('any');
    expect(c.biomes).toEqual(['oregonCoast']);
    expect(c.minigame?.settings).toEqual({ skin: 'cliffDive' });
    expect(c.penalty).toEqual(card('pile-jump').penalty);
    expect(c.penaltyText).toEqual(['Missed the deep water, or out of hearts: a Fall for {fall}.']);
    expect(c.description).toBe('The locals say it’s safe. The locals are gulls.');
  });

  it('the end screen names the look', () => {
    expect(endInfo(PILE_JUMP, { tier: 2 }).subtitle).toBe('PILE DIVE · TIER II');
    expect(endInfo(PILE_JUMP, { tier: 1, skin: 'cliffDive' }).subtitle).toBe('CLIFF DIVE · TIER I');
  });
});
