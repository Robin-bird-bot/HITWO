/**
 * The TrailMate item cards (docs/design/31-trailmate-item-cards.md, section 8):
 * the LEDs (as many as the full counter, lit for what's left; unrolled, lit
 * for the least and rings up to the most), each type's words (drinks say
 * DRINK and SIPS, shelters NO QUALITY), every item's text fitting its card,
 * and every item's art (or a fallback icon). And the walkie-talkie back.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content';
import { ADVENT_CHOCOLATE, chocolateArt } from '../../content/items/adventChocolate';
import { insideOf, presentExtras, presentLine, presentName } from '../../content/items/presents';
import { counterRange, fullCounters, itemRangeText, itemText, QUALITIES } from '../../engine';
import { ItemBack } from '../scavenge/ItemBack';
import { counterOf, type Counters } from './cardCounter';
import { CARD, cardFit, fits } from './cardFit';
import { ItemCard } from './ItemCard';
import { deviceLook } from './itemLook';
import type { PresentInside } from '../../engine/types';

const CHOCOLATE_ART = Object.keys(
  import.meta.glob('/public/assets/items/advent-chocolate/*.png'),
).map((p) => p.slice('/public/assets/items/'.length));

const card = (
  itemId: string,
  props: { item?: Counters; unrolled?: boolean; width?: number } = {},
) => renderToStaticMarkup(createElement(ItemCard, { itemId, width: 220, ...props }));

/** The LEDs' row: how many, how many lit, how many rings. */
function leds(html: string) {
  const at = html.search(/<span class="[^"]*_leds_/);
  if (at < 0) return { all: 0, on: 0, may: 0 };
  const row = html.slice(at, html.indexOf('</span>', at));
  return {
    all: (row.match(/<i /g) ?? []).length,
    on: (row.match(/data-on="true"/g) ?? []).length,
    may: (row.match(/data-may="true"/g) ?? []).length,
  };
}

const ALL = Object.values(ITEMS);

/** File names in a folder, from Vite's glob (keys only: nothing is loaded). */
const fileNames = (glob: Record<string, unknown>) =>
  Object.keys(glob).map((path) => path.slice(path.lastIndexOf('/') + 1));
const ITEM_ART = fileNames(import.meta.glob('/public/assets/items/*.png'));
const CARD_ICONS = fileNames(import.meta.glob('/public/assets/item-cards/**/*.{png,svg}'));

describe('the LEDs: what’s left', () => {
  it('one per point of the full counter, lit for what’s left (uses, bites, durability, set-ups)', () => {
    expect(leds(card('scanner', { item: { quality: 3, usesLeft: 2 } }))).toEqual({
      all: fullCounters(ITEMS.scanner!, 3).usesLeft,
      on: 2,
      may: 0,
    });
    const tent = ITEMS.tent!;
    expect(leds(card('tent', { item: { quality: 3, deploymentsLeft: 1 } }))).toMatchObject({
      all: fullCounters(tent, 3).deploymentsLeft,
      on: 1,
    });
    // A trinket with Mana counts it like durability.
    const clover = card('luckyClover', { item: { quality: 3 } });
    expect(clover).toContain('MANA<br/>');
    expect(leds(clover).all).toBe(fullCounters(ITEMS.luckyClover!, 3).durability);
    for (const def of ALL) {
      const { left, max } = counterOf(def.id, undefined, 3);
      const got = leds(card(def.id, { item: { quality: 3 } }));
      expect(got.all, def.id).toBe(def.type === 'present' ? 0 : max);
      expect(got.on, def.id).toBe(def.type === 'present' ? 0 : left);
    }
  });

  it('unrolled: lit for the least, rings up to the most', () => {
    for (const def of ALL) {
      const range = counterRange(def);
      if (!range || def.fixedQuality) continue;
      const got = leds(card(def.id, { unrolled: true }));
      expect(got, def.id).toEqual({ all: range.max, on: range.min, may: range.max - range.min });
    }
  });

  it('no counter, no LEDs (some trinkets)', () => {
    const none = ALL.find((d) => d.type === 'trinket' && !counterRange(d));
    if (none) expect(leds(card(none.id)).all).toBe(0);
  });

  it('the most fits the big card and the bag (12: Tier IV clothes; 31 says 9)', () => {
    const most = Math.max(...ALL.map((d) => counterRange(d)?.max ?? 0));
    expect(most).toBe(12);
    // Twelve 8 px LEDs 4 px apart fit under the 200 px face.
    expect(most * 8 + (most - 1) * 4).toBeLessThan(200);
    // In the bag (46 px slots, from a 48 px design): 2.5 px, 1 px apart, past 9.
    expect(((most * 2.5 + (most - 1) * 1) * 46) / 48).toBeLessThan(46 - 4);
  });
});

describe('the words', () => {
  it('each type shows its counter word and its name in the strip', () => {
    const words: [string, string, string][] = [
      ['scanner', 'TOOL', 'USES'],
      ['trailMix', 'FOOD', 'BITES'],
      ['rainJacket', 'CLOTHES', 'DURABILITY'],
      ['tent', 'SHELTER', 'SET UPS'],
      ['coffee', 'DRINK', 'SIPS'],
    ];
    for (const [id, label, count] of words) {
      const html = card(id, { item: { quality: 3 } });
      expect(html, id).toContain(`>${label}`);
      expect(html, id).toContain(`${count}<br/>`);
    }
    expect(card('rainJacket')).toContain('· BODY');
  });

  it('drinks look like drinks; shelters say NO QUALITY; unrolled says QUALITY ?', () => {
    expect(deviceLook(ITEMS.coffee!)).toMatchObject({
      kind: 'drink',
      label: 'Drink',
      count: 'SIPS',
    });
    expect(card('coffee')).toContain('--l:#8BE6DD');
    // Shelters and trinkets have a Quality since Phase 12c.
    expect(card('tent', { item: { quality: 4 } })).toContain('QUALITY 4');
    expect(card('scanner', { unrolled: true })).toContain('QUALITY ?');
  });

  it('a tier chip from Tier II (silver), III and IV', () => {
    const two = ALL.find((d) => d.tier === 2 && d.type !== 'present')!;
    expect(card(two.id)).toContain('data-tier="2"');
    expect(card(two.id)).toContain('>II</span>');
    const one = ALL.find((d) => d.tier === 1 && d.type !== 'present')!;
    expect(card(one.id)).not.toContain('data-tier');
  });
});

describe('fit', () => {
  it('every item’s text fits its card, at every Quality and unrolled, at 10 px or more', () => {
    for (const def of ALL) {
      for (const text of [...QUALITIES.map((q) => itemText(def, q)), itemRangeText(def)]) {
        const f = cardFit(def.name, text);
        expect(f.textSize, def.id).toBeGreaterThanOrEqual(CARD.text.min);
        expect(f.art, def.id).toBeGreaterThanOrEqual(CARD.artMin);
        expect(fits(f), `${def.id}: ${text}`).toBe(true);
      }
    }
  });

  it('short text keeps the full size and the full art; long text shrinks first, then the art', () => {
    expect(cardFit('Tent', 'A basic shelter.')).toMatchObject({ textSize: 12.5, art: CARD.art });
    const mid = cardFit('Scanner', 'x'.repeat(80));
    expect(mid.textSize).toBeLessThan(12.5);
    expect(mid.art).toBe(CARD.art);
    expect(cardFit('Costco Sample', 'x'.repeat(170)).art).toBeLessThan(CARD.art);
  });

  it('long names shrink to their line', () => {
    expect(cardFit('Tent', '').nameSize).toBe(15);
    expect(cardFit('A Very Long Item Name Here', '').nameSize).toBeLessThan(15);
  });
});

describe('art', () => {
  it('every item has its art (turned green on the card), or the type’s icon instead', () => {
    for (const def of ALL) {
      const look = deviceLook(def);
      if (def.id === ADVENT_CHOCOLATE) {
        // Its wrappers, in their own folder, in full color (85, section 4.4).
        for (let w = 1; w <= 6; w++)
          expect(CHOCOLATE_ART).toContain(`${chocolateArt({ colorway: w })}.png`);
      } else if (def.art && def.type !== 'present') {
        expect(ITEM_ART, def.id).toContain(`${def.art}.png`);
      } else if (def.type !== 'present') {
        expect(look.icon, def.id).toBeTruthy();
      }
    }
    // Until the green art is made (and in tests), the type's icon stands in.
    expect(card('scanner')).toContain('_fallback_');
  });

  it('the type icons and the drink’s cup are there', () => {
    for (const type of ['tool', 'food', 'clothes', 'shelter', 'trinket'] as const) {
      expect(CARD_ICONS, type).toContain(`${type}.png`);
    }
    expect(CARD_ICONS).toContain('drink-cup.svg');
  });
});

describe('the back: a walkie-talkie', () => {
  it('the type’s colors, the embossed logo, TRAILMATE and the type, the grille; no sticker', () => {
    const html = renderToStaticMarkup(createElement(ItemBack, { type: 'food', width: 220 }));
    expect(html).toContain('--l:#86D594');
    expect(html).toContain('TRAILMATE');
    expect(html).toContain('FOOD · SUPPLY');
    expect((html.match(/_screw_/g) ?? []).length).toBe(4);
    expect((html.match(/_grip_/g) ?? []).length).toBe(2);
    expect(html).toContain('type-icons/food.png');
  });
});

describe('59 §16: changed numbers on the card', () => {
  const k = ITEMS.khachapuri!;
  const base = Number(itemText(k, 3).match(/\d+/)?.[0]);
  const numbers = (value: number, why: { n: number; source: string }[]) => ({
    appetite: { value, base, why },
  });
  const withNumbers = (n: ReturnType<typeof numbers>) =>
    renderToStaticMarkup(
      createElement(ItemCard, {
        itemId: 'khachapuri',
        item: { quality: 3 },
        width: 220,
        numbers: n,
      }),
    );
  const changed = (html: string) =>
    html.match(/<span class="[^"]*_changed_[^"]*"[^>]*>[^<]*<\/span>/g);

  it('a raised number is green (data-up) and says why on hover', () => {
    const html = withNumbers(numbers(base + 1, [{ n: 1, source: 'Meatball Soup' }]));
    const spans = changed(html) ?? [];
    expect(spans).toHaveLength(1);
    expect(spans[0]).toContain('data-up="true"');
    expect(spans[0]).toContain('title="+1 from Meatball Soup"');
    expect(spans[0]).toContain(`>${base + 1}</span>`);
  });

  it('a lowered one is red (no data-up), with every reason', () => {
    const html = withNumbers(
      numbers(base - 2, [
        { n: 1, source: 'Meatball Soup' },
        { n: -1, source: 'a challenge' },
        { n: -2, source: 'Food Poisoning' },
      ]),
    );
    const spans = changed(html) ?? [];
    expect(spans).toHaveLength(1);
    expect(spans[0]).not.toContain('data-up');
    expect(spans[0]).toContain(
      '+1 from Meatball Soup\n−1 from a challenge\n−2 from Food Poisoning',
    );
  });

  it('no holder, or nothing changed: plain numbers', () => {
    expect(changed(card('khachapuri', { item: { quality: 3 } }))).toBeNull();
    expect(changed(withNumbers(numbers(base, [])))).toBeNull();
  });

  it('the colors: green #0b7a2a raised, red #b3261e lowered, with a glow', async () => {
    const css = (await import('./ItemCard.module.css?raw')).default;
    const rule = (sel: string) =>
      css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)));
    expect(rule('.changed')).toContain('#b3261e');
    expect(rule('.changed')).toContain('text-shadow');
    expect(rule('.changed[data-up]')).toContain('#0b7a2a');
  });
});

describe('every Present’s words fit its card (85, section 2)', () => {
  it('at every tier, with the most its maker can put in it', () => {
    const higher = [8, 10].map((morale) => ({ chance: 0.25, morale }));
    const long: Partial<PresentInside>[] = [
      { color: 'red', kept: { rows: 1 } },
      { color: 'red', kept: { rows: 2 } },
      ...(['food', 'clothes', 'tool', 'shelter'] as const).map((type) => ({
        color: 'green' as const,
        type,
      })),
      ...higher.map((h) => ({ color: 'yellow' as const, kept: { higher: h, extras: [8, 10] } })),
      ...(['one', 'rows'] as const).map((grid) => ({
        color: 'yellow' as const,
        kept: { higher: higher[0]!, extras: [8, 8], grid },
      })),
      { color: 'purple', kept: { steady: [2, 3], good: { n: 2, unit: 'phases' } } },
      { color: 'black' },
    ];
    for (const kind of long) {
      for (const tier of [1, 2, 3] as const) {
        const inside = insideOf({ present: { color: 'red', quality: 3, ...kind, tier } });
        const text = [presentLine(inside), ...presentExtras(inside)].join(' ');
        expect(fits(cardFit(presentName(inside), text)), text).toBe(true);
      }
    }
  });
});
