/**
 * The station's new counter (43-phase-12f.md, section 3; test 4): the shelf's
 * tabs, the tags' tilt, the sell box, the record player and the corkboard.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { biome } from '../../content/biomes';
import { applyAction, type GameState } from '../../engine';
import { nextSectionTiers } from '../../engine/challenges/pool';
import { fixtureGame, run } from '../../engine/test/fixtures';
import { aheadForecast, aheadNotes, biomeLike, challengeWords, sketchOf } from './ahead';
import { SellSlot } from './Counter';
import { goodsBelow, goodsIn, SHELF_TABS, shelfGoods, tabCounts, tagTilt } from './shelf';
import { stationTrack } from './stationDevices';

/** Everyone checked in at Finn's, the first station. */
const station = (seed = 5, weather = false): GameState =>
  run(fixtureGame({ seed, weather }), {
    type: 'debug',
    op: { kind: 'openStation', themeId: 'finn' },
  });

describe('43 test 4: the shelf', () => {
  it('the tabs count each kind, and each filters to it', () => {
    const s = station();
    const visit = s.station!;
    const goods = shelfGoods(visit);
    const counts = tabCounts(goods);
    expect(counts.all).toBe(goods.length);
    expect(counts.items).toBe(visit.items.length + (visit.special ? 1 : 0));
    expect(counts.resources).toBe(visit.bundles.length);
    expect(counts.blueprints).toBe(visit.blueprints.length);
    expect(counts.items + counts.resources + counts.blueprints).toBe(counts.all);
    for (const tab of SHELF_TABS) {
      const shown = goodsIn(goods, tab);
      expect(shown).toHaveLength(counts[tab]);
      if (tab !== 'all') expect(shown.every((g) => g.tab === tab)).toBe(true);
    }
    // Items first, then resources, then blueprints.
    const order = goods.map((g) => g.tab);
    expect(order).toEqual([...order].sort((a, b) => rank(a) - rank(b)));
  });

  it('each good has its tag: its kind, name, Quality or note, and price', () => {
    const goods = shelfGoods(station().station!);
    for (const g of goods) {
      expect(g.label.length, g.id).toBeGreaterThan(0);
      expect(g.price).toBeGreaterThanOrEqual(0);
      if (g.kind === 'bundle') expect(g.note).toBe('bundle');
      if (g.kind === 'blueprint') expect(g.note).toBe('learn it');
    }
    expect(goods.find((g) => g.kind === 'blueprint')?.label).toBe('BLUEPRINT');
    // No Scout Report on the shelf any more (44-phase-12g.md, section 9.2).
    expect(goods.some((g) => g.kind === 'special')).toBe(false);
    // Clothes say their slot.
    const clothes = goods.find((g) => g.label.startsWith('CLOTHES'));
    if (clothes) expect(clothes.label).toMatch(/^CLOTHES · (GEAR|BODY|FEET)$/);
  });

  it('a mystery good shows only "?" and its tier until bought', () => {
    const visit = structuredClone(station().station!);
    visit.items[0]!.hidden = true;
    const g = shelfGoods(visit)[0]!;
    expect(g.name).toBe('???');
    expect(g.art).toBeUndefined();
    // The tier is in the tag's corner now (51-past-hikes-pop-up-shops-and-trail-signs.md, section 5).
    expect(g.label).toBe('MYSTERY');
    expect(g.tier).toBeGreaterThan(0);
  });

  it('tags get the table’s tilt and offset by slot, repeating after 12', () => {
    expect(tagTilt(0)).toEqual({ tilt: -3, x: -5, y: 2 });
    expect(tagTilt(3)).toEqual({ tilt: 4, x: -3, y: 1 });
    expect(tagTilt(8)).toEqual({ tilt: 5, x: 6, y: 2 });
    expect(tagTilt(11)).toEqual({ tilt: -1, x: 2, y: 2 });
    expect(tagTilt(12)).toEqual(tagTilt(0));
    expect(tagTilt(25)).toEqual(tagTilt(1));
  });

  it('[6] across and [2] high, then it scrolls up and down (44-phase-12g.md, section 9.2)', () => {
    const { across, high } = BALANCE.ui.overhaul.station.shelf;
    expect(goodsBelow(12, across, high, 0)).toBe(0);
    expect(goodsBelow(18, across, high, 0)).toBe(6);
    expect(goodsBelow(22, across, high, 1)).toBe(4);
    expect(goodsBelow(22, across, high, 2)).toBe(0);
  });
});

describe('43 test 4: the sell box', () => {
  it('says only "DRAG HERE TO SELL"', () => {
    const out = renderToStaticMarkup(
      createElement(SellSlot, { target: { accepts: () => false, onDrop: () => {} } }),
    );
    const words = out
      .replace(/<[^>]+>/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
    expect(words).toBe('DRAG HERE TO SELL');
  });
});

describe('43 test 4: the record player', () => {
  it('names the track the station plays (the Andante until it has its own)', () => {
    expect(stationTrack(() => false)).toBe('ANDANTE');
    expect(stationTrack((p) => p === 'andante')).toBe('ANDANTE');
    expect(stationTrack(() => true)).toBe('STATION');
  });
});

describe('43 test 4: the corkboard', () => {
  it('the forecast is the next biome’s: check-in redrew it with its odds', () => {
    const s = station();
    const notes = aheadNotes(s)!;
    expect(notes.biome).toBe(biome(s.station!.next.biome).the);
    expect(notes.forecast).toEqual(
      s.weather.ahead.slice(0, 3).map((weather, i) => ({ day: s.day + 1 + i, weather })),
    );
    expect(aheadForecast(s, 2)).toHaveLength(2);
    // Over many seeds, a next Alpine's forecast has snow; a next Meadow's never would.
    let snow = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const at = run(station(seed, true), {
        type: 'debug',
        op: { kind: 'setRunBiome', slot: 1, biome: 'alpine' },
      });
      if (aheadNotes(at)!.forecast.some((f) => f.weather === 'snow')) snow++;
    }
    expect(snow).toBeGreaterThan(0);
  });

  it('the challenges ahead are the tiers the pool will place there', () => {
    const s = station();
    const predicted = nextSectionTiers(s);
    const notes = aheadNotes(s)!;
    expect(notes.tiers.reduce((n, t) => n + t.count, 0)).toBe(
      [...predicted.values()].reduce((a, b) => a + b, 0),
    );
    // Moving on places them: the same tiers.
    const after = applyAction(s, { type: 'restAndGo' });
    const placed = new Map<number, number>();
    for (const t of Object.values(after.section.tiles)) {
      const shown = t.revealedCard?.shownTier;
      if (shown) placed.set(shown, (placed.get(shown) ?? 0) + 1);
    }
    expect(placed).toEqual(predicted);
  });

  it('says the mix in words', () => {
    expect(
      challengeWords([
        { tier: 1, count: 4 },
        { tier: 2, count: 9 },
        { tier: 3, count: 3 },
      ]),
    ).toBe('Mostly Tier II, a few Tier I and Tier III.');
    expect(
      challengeWords([
        { tier: 2, count: 6 },
        { tier: 3, count: 4 },
      ]),
    ).toBe('Mostly Tier II, some Tier III.');
    expect(challengeWords([{ tier: 3, count: 5 }])).toBe('All Tier III.');
  });

  it('what it’s like, from section 5’s tables', () => {
    expect(biomeLike('borealForest')).toEqual(['Lots of Forest and River nodes.', 'Rain often.']);
    expect(biomeLike('paintedHills')).toEqual([
      'Lots of Mountain and Wildlife nodes.',
      'Wind often.',
      'Bones and Clay turn up a lot.',
      'More steep and rough lines.',
    ]);
    // A second node only when it's ahead of the rest.
    expect(biomeLike('alpine')[0]).toBe('Lots of Mountain nodes.');
    expect(biomeLike('autumnHardwoods')).toContain('Mushroom turns up a lot.');
    expect(biomeLike('marshland')).toContain('More muddy and paved lines.');
  });

  it('the tip is the biome’s, and the sketch runs from here to the checkpoint', () => {
    const s = station();
    expect(aheadNotes(s)!.tip).toBe(biome(s.station!.next.biome).tip);
    const sketch = sketchOf(s.station!.next, 860, 104, 14);
    expect(sketch.start.x).toBeLessThan(sketch.end.x);
    expect(sketch.lines).toHaveLength(s.station!.next.lines.length);
    for (const t of sketch.tiles) {
      expect(t.x).toBeGreaterThanOrEqual(14 - 0.001);
      expect(t.x).toBeLessThanOrEqual(860 - 14 + 0.001);
      expect(t.y).toBeGreaterThanOrEqual(14 - 0.001);
      expect(t.y).toBeLessThanOrEqual(104 - 14 + 0.001);
    }
  });
});

function rank(tab: string): number {
  return ['items', 'resources', 'blueprints'].indexOf(tab);
}
