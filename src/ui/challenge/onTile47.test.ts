/**
 * What a run passes to the December 4 games
 * (47-opportunities-and-new-challenges.md, sections 5.4, 9.1 and 9.2): the
 * biome's floor for Dodge, each reskin's `skin`, and an opportunity's
 * resources and words.
 */
import { describe, expect, it } from 'vitest';
import { fixtureGame, place, run } from '../../engine/test/fixtures';
import type { BiomeId, GameState } from '../../engine/types';
import { FOSSILS, findSet, newFindObject } from '../../minigames/findObject/logic';
import { POPUPS } from '../../minigames/popups';
import { challengeHikers } from '../../engine/challenges/resolve';
import { biomeResourceIds, floorFor, popupFor } from './minigameOnTile';

function opened(cardId: string, biome: BiomeId = 'meadow'): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  s.section.biome = biome;
  place(s, 'ash', 'L');
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L' } });
}
const popup = (s: GameState) => popupFor(s, s.challenge!)!;
const text = (parts: readonly { text: string }[] | undefined) =>
  (parts ?? []).map((p) => p.text).join(' ');

describe('47 section 9.2: Dodge’s floor follows the biome', () => {
  it('ice in the Alpine and Glacier Fields, hot in the Lava Lands, none elsewhere', () => {
    expect(popup(opened('bee-attack', 'alpine')).settings?.floor).toBe('ice');
    expect(popup(opened('bear-attack', 'glacierFields')).settings?.floor).toBe('ice');
    expect(popup(opened('bee-attack', 'lavaLands')).settings?.floor).toBe('hot');
    expect(popup(opened('bee-attack', 'meadow')).settings?.floor).toBeUndefined();
    expect(floorFor('marshland')).toBeUndefined();
    // Not for other games.
    expect(popup(opened('rock-skipping', 'alpine')).settings?.floor).toBeUndefined();
  });

  it('the pop-up says so', () => {
    const rules = POPUPS.dodge!.rules;
    expect(JSON.stringify(rules({ tier: 1, animal: 'bees', floor: 'ice' }))).toContain(
      'On ice: you slide.',
    );
    expect(JSON.stringify(rules({ tier: 1, animal: 'bees', floor: 'hot' }))).toContain(
      'Hot ground: you never stop.',
    );
  });
});

describe('47 section 9.1: the reskins', () => {
  it('each passes its skin, and the pop-ups use its words', () => {
    expect(popup(opened('rattlesnake', 'highDesert')).settings?.skin).toBe('rattlesnake');
    expect(popup(opened('mosquito-swatter', 'marshland')).settings?.skin).toBe('mosquito');
    expect(popup(opened('fossil-dig', 'paintedHills')).settings?.skin).toBe('fossils');
    expect(text(POPUPS.sleepingBear!.howToPlay({ tier: 1, skin: 'rattlesnake' }))).toContain(
      'rattlesnake',
    );
    expect(text(POPUPS.flySwatter!.howToPlay({ tier: 1, skin: 'mosquito' }))).toContain(
      'costs 1 Energy',
    );
    expect(text(POPUPS.findObject!.howToPlay({ tier: 1, skin: 'fossils' }))).toContain('fossils');
  });

  it('Fossil Dig finds fossils, not snacks', () => {
    expect(findSet('fossils')).toBe(FOSSILS);
    const game = newFindObject({ tier: 1, mode: 'auto', skin: 'fossils' }, ['a', 'b'], 5);
    for (const i of game.items) expect(FOSSILS as readonly string[]).toContain(i.snack);
  });
});

describe('47 section 5.4: an opportunity game in a run', () => {
  it('says OPPORTUNITY, keeps what you win, and gets the biome’s resources', () => {
    const p = popup(opened('pinecone-plinko', 'highDesert'));
    expect(p.kind).toBe('opportunity');
    expect(p.ifHit).toEqual([{ who: 'each', label: 'Each hiker keeps:', value: 'what they win' }]);
    const s = opened('pinecone-plinko', 'highDesert');
    expect(String(p.settings?.resources).split(',')).toEqual(biomeResourceIds(s));
    expect(biomeResourceIds(s).length).toBeGreaterThan(3);
  });
});

describe('the pop-up’s IF YOU FAIL line (52, section 4)', () => {
  it('a card’s own “If …:” is the label, not a second “If” after “Each hiker who fails:”', () => {
    const [mitten] = popup(opened('leaf-search', 'autumnHardwoods')).ifHit!;
    expect(mitten!.label).toBe('If your mitten isn’t found:');
    expect(mitten!.value).toMatch(/^Lose \d+ Appetite\.$/);
    const [lava] = popup(opened('floor-is-lava', 'lavaLands')).ifHit!;
    expect(lava!.label).toBe('If the lava catches you:');
    expect(lava!.value).toMatch(/^Go back, and gain \d+ Burning\.$/);
    // “If failed:” keeps the usual label.
    const [plain] = popup(opened('logjam')).ifHit!;
    expect(plain!.label).toBe('Each hiker who fails:');
    expect(plain!.value).toMatch(/^Lose \d+ Energy\.$/);
  });
});

describe('the pop-up gets who plays (53, section 15, after the review)', () => {
  it('passes the hikers on the tile, so numbers that grow with the party are this party’s', () => {
    const s = opened('leaf-raker', 'autumnHardwoods');
    expect(popup(s).settings?.hikers).toEqual(challengeHikers(s, s.challenge!).map((h) => h.id));
    expect(popup(s).settings?.hikers).toEqual(['ash']);
  });
});
