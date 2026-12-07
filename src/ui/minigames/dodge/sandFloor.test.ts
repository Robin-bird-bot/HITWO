/**
 * Dodge's sand, drawn and passed along (52-gallery-dodge-biome-games-and-muffin.md,
 * section 2): sand in the Painted Hills and the High Desert, SAND in MORE
 * SETTINGS, the pop-up's line, and (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 8) the cells as one smooth shape in the spotted tile, no outline.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { fixtureGame, place, run } from '../../../engine/test/fixtures';
import type { BiomeId, GameState } from '../../../engine/types';
import { DODGE, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { POPUPS } from '../../../minigames/popups';
import { floorFor, popupFor } from '../../challenge/minigameOnTile';
import dodgeCss from './Dodge.module.css?raw';
import { Dodge } from './Dodge';

const S = BALANCE.minigames.dodge.sand;
const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));

const dodge = (floor: string, tier: 1 | 2 | 3 | 4 | 5 = 1, animal = 'bees') =>
  renderToStaticMarkup(
    createElement(Dodge, {
      settings: { ...defaultSettings(DODGE), animal, floor, tier },
      hikers: HIKERS,
      seed: 5,
      onDone: () => {},
      still: true,
    }),
  );

function opened(cardId: string, biome: BiomeId): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  s.section.biome = biome;
  place(s, 'ash', 'L');
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L' } });
}

describe('52 section 2: where there’s sand', () => {
  it('the Painted Hills and the High Desert give Dodge sand; the others don’t', () => {
    expect(floorFor('paintedHills')).toBe('sand');
    expect(floorFor('highDesert')).toBe('sand');
    expect(floorFor('meadow')).toBeUndefined();
    expect(floorFor('lavaLands')).toBe('hot');
    const at = (biome: BiomeId) =>
      popupFor(opened('bee-attack', biome), opened('bee-attack', biome).challenge!)!;
    expect(at('paintedHills').settings?.floor).toBe('sand');
    expect(at('highDesert').settings?.floor).toBe('sand');
  });

  it('MORE SETTINGS can pick SAND anywhere', () => {
    const floor = DODGE.settings!.find((x) => x.id === 'floor');
    const ids =
      floor && 'options' in floor
        ? floor.options.map((o) => (typeof o === 'object' ? o.id : o))
        : [];
    expect(ids).toEqual(['auto', 'normal', 'ice', 'hot', 'sand']);
  });

  it('the pop-up says so, but not for the snow animals (ice wins)', () => {
    const rules = POPUPS.dodge!.rules;
    expect(JSON.stringify(rules({ tier: 1, animal: 'bees', floor: 'sand' }))).toContain(
      'Sand slows you down.',
    );
    expect(JSON.stringify(rules({ tier: 1, animal: 'bees' }))).not.toContain('Sand');
    expect(JSON.stringify(rules({ tier: 1, animal: 'snowgirl', floor: 'sand' }))).not.toContain(
      'Sand slows you down.',
    );
  });
});

describe('52 section 2 and 53 section 8: the look', () => {
  it('the tier’s cells as one shape, filled with the sand tile at one pixel a unit', () => {
    for (const tier of [1, 3, 5] as const) {
      const html = dodge('sand', tier);
      expect(html.split('data-patch="sand"').length - 1).toBe(1);
      expect(html).toContain(`data-cells="${S.cells[tier]}"`);
      expect(html).toContain('minigames/dodge/sand.png');
      // The tile repeats every 32 units, from the box's corner.
      expect(html).toMatch(/<pattern[^>]*patternUnits="userSpaceOnUse"[^>]*width="32" height="32"/);
    }
    // No sand on other floors.
    for (const floor of ['normal', 'ice', 'hot', 'auto']) {
      expect(dodge(floor)).not.toContain('data-patch');
    }
    // The snow animals stand on ice.
    expect(dodge('sand', 2, 'snowgirl')).not.toContain('data-patch');
  });

  it('smooth: no edge or outline, the tile pixelated; the puffs are drawn in code', () => {
    const rule = (sel: string) => dodgeCss.match(new RegExp(`\\${sel} \\{[^}]+\\}`))?.[0] ?? '';
    expect(dodgeCss).not.toContain('inset 0 0 0 1px');
    expect(rule('.tile')).toContain('pixelated');
    const html = dodge('sand', 3);
    const path = html.match(/<path[^>]*data-patch="sand"[^>]*>/)?.[0] ?? '';
    expect(path).not.toContain('stroke');
    // Its corners are rounded: arcs in the shape.
    expect(path).toMatch(/A\d/);
    expect(rule('.puff')).toContain('border-radius: 50%');
    // Standing still at the start: no puffs yet.
    expect(html).not.toContain('data-puff');
  });
});
