/**
 * What the pass records for the Art gallery (76-daily-paths-geocache-and-
 * gallery.md, section 5.6): `seenItems` from the bags and worn items as the
 * hike changes, `metRangers` from a station and the pop-up windows, and the
 * DEV code adding them all.
 */
import { describe, expect, it } from 'vitest';
import { ART_ITEMS, ART_RANGER_IDS } from '../content/artGallery';
import type { GameState } from '../engine';
import { fixtureGame } from '../engine/test/fixtures';
import { applyCode } from './codes';
import { createGameStore } from './gameStore';
import { heldItemIds, meetRangers, seeItems } from './passes';
import { createPassStore } from './passStore';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-21T15:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

function hikeWith(state: GameState) {
  const storage = memoryStorage();
  const passes = createPassStore({ storage, now: () => NOW, rand });
  const game = createGameStore({ storage, hooks: passes.gameHooks });
  const made = passes.make({ name: 'Wyatt', color: 'blue', favorite: 'finn' });
  if (!made.ok) throw new Error(made.error);
  game.open(made.pass.id, 0);
  game.newGame(state);
  const record = () => passes.getSnapshot().active!.record;
  return { passes, game, record, passId: made.pass.id };
}

describe('seenItems', () => {
  it('fills from a bag as the hike changes, each item once', () => {
    const { game, record } = hikeWith(fixtureGame({ seed: 4 }));
    expect(record().seenItems).toEqual([]);
    game.dispatch({
      type: 'debug',
      op: { kind: 'giveItem', hikerId: 'ash', itemId: 'binoculars' },
    });
    expect(record().seenItems).toEqual(['binoculars']);
    game.dispatch({
      type: 'debug',
      op: { kind: 'giveItem', hikerId: 'birch', itemId: 'binoculars' },
    });
    game.dispatch({
      type: 'debug',
      op: { kind: 'giveItem', hikerId: 'birch', itemId: 'trailMix' },
    });
    expect(record().seenItems).toEqual(['binoculars', 'trailMix']);
  });

  it('reads bags and worn items', () => {
    const s = fixtureGame({ seed: 4 });
    s.hikers[0]!.inventory.bag.push({ uid: 'a', itemId: 'trailMix', quality: 3 } as never);
    s.hikers[1]!.inventory.equipped.feet = { uid: 'b', itemId: 'hikingBoots', quality: 3 } as never;
    expect(heldItemIds(s).sort()).toEqual(['hikingBoots', 'trailMix']);
  });

  it('the same pass back when nothing is new', () => {
    const { passes } = hikeWith(fixtureGame({ seed: 4 }));
    const p = seeItems(passes.getSnapshot().active!, ['trailMix']);
    expect(seeItems(p, ['trailMix'])).toBe(p);
  });
});

describe('metRangers', () => {
  it('fills on a station: its theme', () => {
    const { game, record } = hikeWith(fixtureGame({ seed: 4 }));
    game.dispatch({ type: 'debug', op: { kind: 'openStation', themeId: 'wink' } });
    expect(game.getState()!.station?.themeId).toBe('wink');
    expect(record().metRangers).toEqual(['wink']);
  });

  it('a pop-up window or the Trader: meetRanger, once each', () => {
    const { passes, record, passId } = hikeWith(fixtureGame({ seed: 4 }));
    passes.meetRanger(passId, 'trader');
    passes.meetRanger(passId, 'finn');
    passes.meetRanger(passId, 'trader');
    expect(record().metRangers).toEqual(['trader', 'finn']);
    const p = passes.getSnapshot().active!;
    expect(meetRangers(p, ['finn'])).toBe(p);
  });
});

describe('the DEV code', () => {
  it('adds every item and every ranger', () => {
    const { passes } = hikeWith(fixtureGame({ seed: 4 }));
    const { pass } = applyCode(passes.getSnapshot().active!, 'dev');
    expect(pass.record.seenItems).toEqual(expect.arrayContaining(ART_ITEMS.map((d) => d.id)));
    expect(pass.record.metRangers).toEqual(expect.arrayContaining([...ART_RANGER_IDS]));
  });
});
