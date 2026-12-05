/** The phone apps (48-hikers-games-and-gallery.md, section 5). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS, RENAMED_ITEMS, craftableItems, findableItems } from '../../content/items';
import { validateAction } from '../applyAction';
import { hasCondition } from '../conditions';
import { bagSlots } from '../inventory';
import { besideTileIds } from '../map';
import { deserialize, serialize } from '../save';
import { END, fixtureGame, hiker, run } from '../test/fixtures';
import type { Action, GameState } from '../types';
import { makeItem } from './make';
import { gogglesOn } from './phoneApps';

type Q = 1 | 2 | 3 | 4 | 5;

/** Puts an app in Ash's bag; returns its uid. */
function app(s: GameState, itemId: string, quality: Q = 3): string {
  const item = makeItem(s, itemId, { quality });
  hiker(s, 'ash').inventory.bag.push(item);
  return item.uid;
}

const tapApp = (itemUid: string, choice?: string): Action => ({
  type: 'useItem',
  hikerId: 'ash',
  itemUid,
  targetId: 'ash',
  ...(choice ? { choice } : {}),
});

const game = (seed = 3) => fixtureGame({ seed, challenges: true });

/** Fills Ash's bag up to `free` empty slots. */
function fillBag(s: GameState, free: number) {
  const ash = hiker(s, 'ash');
  while (bagSlots(s, ash).total - ash.inventory.bag.length > free) {
    ash.inventory.bag.push(makeItem(s, 'bandaid', { quality: 3 }));
  }
}

const usesAt = (id: string) => ITEMS[id]?.uses;

describe('the phone apps are Tier IV tools', () => {
  it('with the spec’s uses by Quality', () => {
    expect(usesAt('weatherApp')).toEqual([1, 1, 1, 2, 3]);
    expect(usesAt('goggleMaps')).toEqual([1, 1, 1, 1, 2]);
    expect(usesAt('facetome')).toEqual([1, 2, 3, 4, 5]);
    expect(usesAt('fibSocial')).toEqual([1, 1, 2, 2, 3]);
    expect(usesAt('pinteresting')).toEqual([1, 2, 3, 3, 4]);
    expect(usesAt('amazin')).toEqual([1, 1, 1, 1, 2]);
    expect(usesAt('uberTreats')).toEqual([2, 3, 3, 4, 5]);
    for (const id of [
      'weatherApp',
      'goggleMaps',
      'facetome',
      'fibSocial',
      'pinteresting',
      'amazin',
      'uberTreats',
    ]) {
      expect(ITEMS[id]?.tier, id).toBe(4);
      expect(ITEMS[id]?.type, id).toBe('tool');
      expect(
        findableItems('tool', 4).some((d) => d.id === id),
        id,
      ).toBe(true);
    }
  });

  it('the Weather App was the Weather Totem: found and sold now, crafted only by Wyatt', () => {
    expect(ITEMS.weatherTotem).toBeUndefined();
    expect(RENAMED_ITEMS.weatherTotem).toBe('weatherApp');
    const def = ITEMS.weatherApp;
    expect(def?.notFound).toBeUndefined();
    expect(def?.notSold).toBeUndefined();
    expect(def?.craftAnyTier).toBe(true);
    expect(craftableItems('tool', 4).some((d) => d.id === 'weatherApp')).toBe(false);
  });

  it('an old save’s Weather Totem becomes a Weather App (save 41)', () => {
    const s = game();
    const ash = hiker(s, 'ash');
    ash.inventory.bag.push({
      ...makeItem(s, 'weatherApp', { quality: 3 }),
      itemId: 'weatherTotem',
    });
    ash.blueprints = ['weatherTotem'];
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    old.saveVersion = 40;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const after = hiker(loaded.state, 'ash');
    expect(after.inventory.bag.some((i) => i.itemId === 'weatherApp')).toBe(true);
    expect(after.inventory.bag.some((i) => i.itemId === 'weatherTotem')).toBe(false);
    expect(after.blueprints).toEqual(['weatherApp']);
  });

  it('the Weather App still changes the weather', () => {
    let s = game();
    s = run(s, tapApp(app(s, 'weatherApp'), 'snow'));
    expect(s.weather.today).toBe('snow');
  });
});

describe('Goggle Maps', () => {
  it('every card in the biome shows for this phase, then hides again', () => {
    let s = game();
    s = run(s, tapApp(app(s, 'goggleMaps')));
    expect(gogglesOn(s)).toBe(true);
    for (const id of ['L', 'M']) {
      const card = s.section.tiles[id]?.revealedCard;
      expect(card?.cardId, id).toBeTruthy();
      // Picked, unseen: the map shows it only while Goggle Maps lasts.
      expect(card?.hidden, id).toBe(true);
    }
    const used = s.log.findLast((e) => e.kind === 'used');
    expect(used?.kind === 'used' && used.detail).toMatch(/show this morning/);
    s = run(s, END);
    expect(gogglesOn(s)).toBe(false);
  });

  it('a second one this phase would show nothing new', () => {
    let s = game();
    s = run(s, tapApp(app(s, 'goggleMaps')));
    expect(validateAction(s, tapApp(app(s, 'goggleMaps')))).toBe(
      'Every card here is already showing this phase.',
    );
  });

  it('a card it showed opens as usual when someone lands there', () => {
    let s = game();
    s = run(s, tapApp(app(s, 'goggleMaps')));
    const picked = s.section.tiles.M?.revealedCard?.cardId;
    s = run(s, { type: 'move', hikerId: 'ash', toTileId: 'M' });
    expect(s.challenge?.cardId).toBe(picked);
  });
});

describe('Facetome', () => {
  it('another turn this phase, once the hiker has had one', () => {
    let s = game();
    const uid = app(s, 'facetome', 2);
    expect(validateAction(s, tapApp(uid))).toBe('Ash hasn’t taken a turn yet this morning.');
    hiker(s, 'ash').acted = true;
    s = run(s, tapApp(uid));
    expect(hiker(s, 'ash').acted).toBe(false);
    expect(s.log.findLast((e) => e.kind === 'freeAction')).toMatchObject({
      hikerId: 'ash',
      cause: 'Facetome',
      extra: true,
    });
  });
});

describe('Fib Social', () => {
  it('a tile next to you becomes a challenge space', () => {
    let s = game();
    const [next] = besideTileIds(s.section, 'T').filter(
      (id) => s.section.tiles[id]?.special === null,
    );
    expect(next).toBeTruthy();
    const tile = s.section.tiles[next!]!;
    tile.quiet = true;
    tile.scan = { has: false };
    s = run(s, tapApp(app(s, 'fibSocial'), next));
    const after = s.section.tiles[next!]!;
    expect(after.special).toBe('challenge');
    expect(after.quiet).toBeUndefined();
    expect(after.scan?.has).toBe(true);
  });

  it('never a tile someone has reached, or one that’s already a challenge space', () => {
    const s = game();
    const [next] = besideTileIds(s.section, 'T');
    s.section.tiles[next!]!.visited = true;
    expect(validateAction(s, tapApp(app(s, 'fibSocial'), next))).toBe(
      'Someone has already been there.',
    );
    delete s.section.tiles[next!]!.visited;
    s.section.tiles[next!]!.special = 'challenge';
    expect(validateAction(s, tapApp(app(s, 'fibSocial'), next))).toBe(
      'That’s a challenge space already.',
    );
  });

  it('only a tile right next to this one', () => {
    const s = game();
    expect(validateAction(s, tapApp(app(s, 'fibSocial'), 'C'))).toBe(
      'Pick a tile right next to this one.',
    );
  });
});

describe('Pinteresting', () => {
  it('Motivated for a phase; Lucky too from Quality 4', () => {
    let s = game();
    s = run(s, tapApp(app(s, 'pinteresting', 3)));
    expect(hasCondition(hiker(s, 'ash'), 'motivated')).toBe(true);
    expect(hasCondition(hiker(s, 'ash'), 'lucky')).toBe(false);

    let t = game();
    expect(BALANCE.items.phoneApps.pinterestingLucky).toBe(4);
    t = run(t, tapApp(app(t, 'pinteresting', 4)));
    expect(hasCondition(hiker(t, 'ash'), 'motivated')).toBe(true);
    expect(hasCondition(hiker(t, 'ash'), 'lucky')).toBe(true);
  });
});

describe('deliveries', () => {
  it('Amazin’: 3 random items arrive', () => {
    let s = game();
    fillBag(s, 4);
    const before = hiker(s, 'ash').inventory.bag.length;
    s = run(s, tapApp(app(s, 'amazin', 3)));
    // The app's last use is gone (Quality 3 has 1), and 3 items came.
    expect(hiker(s, 'ash').inventory.bag.length).toBe(before + 3);
    const gained = s.log.findLast((e) => e.kind === 'gained');
    expect(gained?.kind === 'gained' && gained.items.length).toBe(3);
  });

  it('as far as there’s room, and not at all with a full bag', () => {
    let s = game();
    fillBag(s, 1);
    // The app takes the last free slot; its last use frees it again.
    const uid = app(s, 'amazin', 3);
    s = run(s, tapApp(uid));
    const gained = s.log.findLast((e) => e.kind === 'gained');
    expect(gained?.kind === 'gained' && gained.items.length).toBe(1);
    const used = s.log.findLast((e) => e.kind === 'used');
    expect(used?.kind === 'used' && used.detail).toMatch(/only 1 fit in the bag/);

    const t = game();
    fillBag(t, 1);
    // Quality 5 has 2 uses: this one isn't its last, so the bag stays full.
    const two = app(t, 'amazin', 5);
    expect(validateAction(t, tapApp(two))).toBe('Ash’s bag is full.');
  });

  it('Uber Treats: a food of Tier II or more and Quality 2 or more', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = game(seed);
      fillBag(s, 3);
      s = run(s, tapApp(app(s, 'uberTreats', 1)));
      const got = hiker(s, 'ash').inventory.bag.at(-1)!;
      const def = ITEMS[got.itemId]!;
      expect(def.type, got.itemId).toBe('food');
      expect(def.tier).toBeGreaterThanOrEqual(2);
      expect(got.quality ?? 0).toBeGreaterThanOrEqual(2);
    }
  });

  it('a better app brings better items, on the whole', () => {
    const avgTier = (q: Q) => {
      let sum = 0;
      let n = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let s = game(seed);
        fillBag(s, 4);
        s = run(s, tapApp(app(s, 'amazin', q)));
        const gained = s.log.findLast((e) => e.kind === 'gained');
        for (const id of gained?.kind === 'gained' ? gained.items : []) {
          sum += ITEMS[id]?.tier ?? 0;
          n += 1;
        }
      }
      return sum / n;
    };
    expect(avgTier(5)).toBeGreaterThan(avgTier(1));
  });

  it('the same seed brings the same items', () => {
    const items = () => {
      let s = game(7);
      fillBag(s, 4);
      s = run(s, tapApp(app(s, 'amazin', 3)));
      const gained = s.log.findLast((e) => e.kind === 'gained');
      return gained?.kind === 'gained' ? gained.items : [];
    };
    expect(items()).toEqual(items());
  });
});
