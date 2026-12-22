/** A changed craft card shows its new type face down (47-opportunities-and-new-challenges.md, section 15.1). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content';
import type { ItemId } from '../../engine';
import { ItemBack } from '../scavenge/ItemBack';
import { dealBack } from './dealBack';

const firstOf = (test: (d: (typeof ITEMS)[string]) => boolean) =>
  Object.values(ITEMS).find((d) => d && test(d))!.id as ItemId;

describe('47 section 15.1: Chaotic Crafter’s card shows its new type before it flips', () => {
  const tool = firstOf((d) => d.type === 'tool');
  const shelter = firstOf((d) => d.type === 'shelter');
  const drink = firstOf((d) => d.type === 'food' && !!d.drink);
  const food = firstOf((d) => d.type === 'food' && !d.drink);

  it('a plain card shows the deal’s type', () => {
    expect(dealBack({ itemId: tool }, 'tool')).toEqual({ type: 'tool' });
  });

  it('a changed card (a clothes deal that dealt a tool) shows a tool’s back and CHAOS: NOW A TOOL', () => {
    expect(dealBack({ itemId: tool, changed: true }, 'clothes')).toMatchObject({
      type: 'tool',
      ribbon: { text: 'CHAOS: NOW A TOOL' },
    });
    expect(dealBack({ itemId: shelter, changed: true }, 'food').ribbon?.text).toBe(
      'CHAOS: NOW A SHELTER',
    );
  });

  it('Wine Expert’s swap shows the drink (or food) as it is now', () => {
    expect(dealBack({ itemId: drink, changed: true }, 'food')).toMatchObject({
      type: 'food',
      drink: true,
      ribbon: { text: 'NOW A DRINK' },
    });
    expect(dealBack({ itemId: food, changed: true }, 'food').ribbon?.text).toBe('NOW A FOOD');
  });

  it('the back it draws is the new type’s', () => {
    const back = dealBack({ itemId: tool, changed: true }, 'clothes');
    const drawn = renderToStaticMarkup(createElement(ItemBack, { type: back.type, width: 220 }));
    const toolBack = renderToStaticMarkup(createElement(ItemBack, { type: 'tool', width: 220 }));
    const clothesBack = renderToStaticMarkup(
      createElement(ItemBack, { type: 'clothes', width: 220 }),
    );
    expect(drawn).toBe(toolBack);
    expect(drawn).not.toBe(clothesBack);
  });
});

describe('77 section 2.3: Up to Interpretation’s card shows its type and CHANGED', () => {
  const shelter = firstOf((d) => d.type === 'shelter');
  const drink = firstOf((d) => d.type === 'food' && !!d.drink);

  it('its type’s back, with CHANGED in that type’s color', () => {
    const back = dealBack({ itemId: shelter, changed: true, interpreted: true }, 'tool');
    expect(back).toMatchObject({ type: 'shelter', ribbon: { text: 'CHANGED' } });
    expect(back.ribbon?.color).toBe(
      dealBack({ itemId: shelter, changed: true }, 'tool').ribbon?.color,
    );
    expect(dealBack({ itemId: drink, changed: true, interpreted: true }, 'tool')).toMatchObject({
      type: 'food',
      drink: true,
      ribbon: { text: 'CHANGED' },
    });
  });
});
