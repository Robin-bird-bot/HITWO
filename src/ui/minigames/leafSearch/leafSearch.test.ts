/**
 * Leaf Search and Beach Glass on screen, in the pop-up and on their cards
 * (52-gallery-dodge-biome-games-and-muffin.md, section 4.1; the words are
 * 52-game-text.md's).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { CARDS } from '../../../content/challenges';
import type { ChallengeDef } from '../../../engine/challenges/types';
import { defaultSettings, endInfo, LEAF_SEARCH } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { LEAF_SEARCH_POPUP } from '../../../minigames/popups/dec6evening';
import type { MinigameSettings, Tier } from '../../../minigames/types';
import { LeafSearch } from './LeafSearch';

const LS = BALANCE.minigames.leafSearch;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const at = (tier: Tier, more: MinigameSettings = {}): MinigameSettings => ({
  ...defaultSettings(LEAF_SEARCH),
  tier,
  hikers: HIKERS.map((h) => h.id),
  ...more,
});
const render = (settings: MinigameSettings) =>
  renderToStaticMarkup(
    createElement(LeafSearch, { settings, hikers: HIKERS, seed: 3, onDone: () => {}, still: true }),
  );
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');

describe('Leaf Search on screen', () => {
  it('Leaf Search: its name, the words doc’s hint, the clock and a found strip', () => {
    const html = render(at(1));
    expect(html).toContain('LEAF SEARCH');
    expect(html).toContain('DRAG LEAVES AWAY · FIND EVERYONE’S MITTEN');
    expect(html).toContain('TIME');
    // Everyone's still hidden or found: the bottom bar says which.
    expect(html).toMatch(/HIDDEN|FOUND/);
  });

  it('Beach Glass: its own name and hint', () => {
    const html = render(at(1, { skin: 'beachGlass' }));
    expect(html).toContain('BEACH GLASS');
    expect(html).toContain('DRAG STONES AWAY · FIND EVERYONE’S GLASS');
    expect(html).not.toContain('LEAF SEARCH');
  });
});

describe('Leaf Search’s pop-up', () => {
  it('How to play, for each look', () => {
    expect(text(LEAF_SEARCH_POPUP.howToPlay(at(1)))).toBe(
      'Each hiker’s mitten is hidden somewhere under the leaves, in their color. Drag leaves out of the way to uncover them. Leaves on top have to move before the ones under them. Any mitten still hidden when time runs out fails its hiker.',
    );
    expect(LEAF_SEARCH_POPUP.howToPlay(at(1)).filter((p) => p.red)).toHaveLength(1);
    expect(text(LEAF_SEARCH_POPUP.howToPlay(at(1, { skin: 'beachGlass' })))).toBe(
      'Each hiker has a piece of sea glass in their color under the stones. Drag stones out of the way to find it. Any glass still hidden when time runs out fails its hiker.',
    );
  });

  it('the rule lines come with their tiers: decoys from III, falling cover from IV', () => {
    const rules = (tier: Tier, more: MinigameSettings = {}) =>
      LEAF_SEARCH_POPUP.rules(at(tier, more)).map((r) => [text(r.text), r.when]);
    expect(rules(2)).toEqual([]);
    expect(rules(3)).toEqual([
      ['Gray gloves hide in the leaves too. They don’t count.', 'TIER III AND UP'],
    ]);
    expect(rules(4, { skin: 'beachGlass' })).toEqual([
      ['Plain glass hides there too. It doesn’t count.', 'TIER III AND UP'],
      ['Waves roll in and shift the stones.', 'TIER IV AND UP'],
    ]);
    expect(rules(5)[1]).toEqual(['Leaves keep falling.', 'TIER IV AND UP']);
    // Switched on by hand below its tier: no tag.
    expect(rules(1, { falling: 'on' })).toEqual([['Leaves keep falling.', undefined]]);
  });

  it('drag with a mouse or a finger; all together', () => {
    expect(LEAF_SEARCH_POPUP.controls.map((c) => c.action)).toEqual(['DRAG']);
    expect(LEAF_SEARCH_POPUP.chips(at(1))).toEqual(['ALL TOGETHER']);
  });

  it('bars: TIME and LEAVES (STONES), by tier, and what Prepare changes', () => {
    const bars = LEAF_SEARCH_POPUP.bars(at(5));
    expect(bars.map((b) => [b.id, b.label, b.base, b.max])).toEqual([
      ['time', 'TIME', 20, 30],
      ['cover', 'LEAVES', 44, 44],
    ]);
    const stones = LEAF_SEARCH_POPUP.bars(at(1, { skin: 'beachGlass' }))[1]!;
    expect([stones.label, stones.base, stones.max]).toEqual(['STONES', 14, 30]);
    const prepared = LEAF_SEARCH_POPUP.bars(
      at(1, { 'prep.extraSec': LS.plusSec, 'prep.fewer': LS.fewerStep }),
    );
    expect(prepared.map((b) => b.value)).toEqual([30 + LS.plusSec, 18 - LS.fewerStep]);
  });

  it('Prepare: Find the Object’s +time, and FEWER LEAVES (FEWER STONES) for its −1 TO FIND; no FLASHLIGHT', () => {
    const labels = (s: MinigameSettings) => LEAF_SEARCH_POPUP.options(s).map((o) => o.label);
    expect(labels(at(1))).toEqual([`+${LS.plusSec} S`, 'FEWER LEAVES']);
    expect(labels(at(1, { skin: 'beachGlass' }))).toEqual([`+${LS.plusSec} S`, 'FEWER STONES']);
    const fewer = LEAF_SEARCH_POPUP.options(at(1)).find((o) => o.id === 'fewer')!;
    expect(fewer.param).toBe('prep.fewer');
    expect(fewer.step).toBe(LS.fewerStep);
    expect(fewer.accepts.map((t) => t.id)).toEqual(['binoculars', 'glasses']);
  });
});

describe('the cards (52, section 4.1)', () => {
  const card = (id: string) => CARDS[id] as ChallengeDef;

  it('Leaf Search: Tier I, Forest nodes, Autumn Hardwoods only; lose Appetite', () => {
    const c = card('leaf-search');
    expect(c.tier).toBe(1);
    expect(c.nodes).toEqual(['forest']);
    expect(c.biomes).toEqual(['autumnHardwoods']);
    expect(c.minigame).toEqual({ game: 'leafSearch' });
    // Like Fossil Dig.
    expect(c.penalty).toEqual(card('fossil-dig').penalty);
    expect(c.penaltyText).toEqual(['If your mitten isn’t found: lose {x} Appetite.']);
    expect(c.description).toBe(
      'Everyone dropped a mitten in the leaves. Find them before your hands freeze.',
    );
    expect(c.descriptionPlaceholder).toBeUndefined();
  });

  it('Beach Glass: Tier I, any node, Oregon Coast only; the skin', () => {
    const c = card('beach-glass');
    expect(c.tier).toBe(1);
    expect(c.nodes).toBe('any');
    expect(c.biomes).toEqual(['oregonCoast']);
    expect(c.minigame).toEqual({ game: 'leafSearch', settings: { skin: 'beachGlass' } });
    expect(c.penalty).toEqual(card('fossil-dig').penalty);
    expect(c.penaltyText).toEqual(['If your glass isn’t found: lose {x} Appetite.']);
    expect(c.description).toBe('Sea glass in everyone’s colors, somewhere under the stones.');
  });

  it('the end screen names the look', () => {
    expect(endInfo(LEAF_SEARCH, { tier: 2 }).subtitle).toBe('LEAF SEARCH · TIER II');
    expect(endInfo(LEAF_SEARCH, { tier: 1, skin: 'beachGlass' }).subtitle).toBe(
      'BEACH GLASS · TIER I',
    );
  });
});
