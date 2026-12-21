/**
 * The Geocache's button and window (76-daily-paths-geocache-and-gallery.md,
 * sections 3.1 and 3.3; words in 76-game-text.md, "The Geocache").
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { validateAction } from '../../engine/applyAction';
import { bagSlots } from '../../engine/inventory';
import { makeItem } from '../../engine/items/make';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import type { Action, GameState, GeoCacheOffer, HikerId } from '../../engine';
import { encountersFor } from '../game/encounters';
import { GeoCacheScreen } from './GeoCacheScreen';
import { geoCacheLine, openerWord } from './geoCacheWords';

const OPEN: Action = { type: 'openGeoCache', tileId: 'L' };

function atCache(ids: readonly HikerId[], capsules: number): GameState {
  const s = fixtureGame({ seed: 3 });
  s.section.tiles.L!.special = 'geoCache';
  for (const id of ids) place(s, id, 'L');
  const after = run(s, OPEN);
  const offer = after.geoCache!;
  while (offer.capsules.length < capsules) offer.capsules.push({ ...offer.capsules[0]! });
  offer.capsules.length = capsules;
  return after;
}

const render = (state: GameState, phone = false) =>
  renderToStaticMarkup(createElement(GeoCacheScreen, { state, phone, onAction: () => undefined }));
const count = (html: string, s: string) => html.split(s).length - 1;
const offerOf = (n: number, m: number): GeoCacheOffer =>
  atCache(['ash', 'birch', 'cedar', 'dot'].slice(0, m), n).geoCache!;

describe('the button (3.1)', () => {
  it('OPEN THE GEOCACHE on an unopened Geocache; gone once it’s opened', () => {
    const s = fixtureGame({ seed: 3 });
    s.section.tiles.L!.special = 'geoCache';
    place(s, 'ash', 'L');
    expect(encountersFor(s, hiker(s, 'ash'))).toContainEqual({
      kind: 'geoCache',
      label: 'OPEN THE GEOCACHE',
      icon: 'package',
    });
    expect(encountersFor(s, hiker(s, 'birch')).some((e) => e.kind === 'geoCache')).toBe(false);
    const after = run(run(s, OPEN), { type: 'pickCapsule', hikerId: 'ash', index: 0 });
    expect(encountersFor(after, hiker(after, 'ash')).some((e) => e.kind === 'geoCache')).toBe(
      false,
    );
  });
});

describe('the words', () => {
  it('the line under the title, by capsules and hikers', () => {
    expect(geoCacheLine(offerOf(3, 4))).toBe(
      '3 capsules for 4 hikers here. Each one opens one. Fewer hikers, better finds.',
    );
    expect(geoCacheLine(offerOf(1, 3))).toBe(
      '1 capsule for 3 hikers here. The first in line opens it. Fewer hikers, better finds.',
    );
    expect(geoCacheLine(offerOf(2, 1))).toBe(
      '2 capsules, and you’re alone here: you open one. Fewer hikers, better finds.',
    );
    expect(geoCacheLine(offerOf(1, 1))).toBe(
      '1 capsule, and you’re alone here. Fewer hikers, better finds.',
    );
  });

  it('PICKING, NEXT, DONE and NONE LEFT', () => {
    let s = atCache(['ash', 'birch', 'cedar'], 2);
    const words = () => s.geoCache!.openers.map((id) => openerWord(s.geoCache!, id));
    expect(words()).toEqual(['PICKING', 'NEXT', 'NONE LEFT']);
    s = run(s, { type: 'pickCapsule', hikerId: 'ash', index: 0 });
    expect(words()).toEqual(['PICKING', 'NEXT', 'NONE LEFT']);
    s = run(s, { type: 'giveCapsule', index: 0, to: 'ash' });
    expect(words()).toEqual(['DONE', 'PICKING', 'NONE LEFT']);
    s = run(s, { type: 'pickCapsule', hikerId: 'birch', index: 1 });
    s = run(s, { type: 'giveCapsule', index: 1, to: 'cedar' });
    expect(words()).toEqual(['DONE', 'DONE', 'NONE LEFT']);
    expect(geoCacheLine(s.geoCache!)).toBe('Every capsule is open.');
  });
});

describe('the window (3.3)', () => {
  it('the title, the line, the chip, a capsule each and the openers’ row', () => {
    const s = atCache(['ash', 'birch', 'cedar'], 2);
    const html = render(s);
    expect(html).toContain('GEOCACHE FOUND!');
    expect(html).toContain('2 capsules for 3 hikers here.');
    expect(html).toContain('ASH: PICK A CAPSULE');
    expect(count(html, 'data-capsule=')).toBe(2);
    expect(html).toContain('NONE LEFT');
    expect(html).not.toContain('CONTINUE');
  });

  it('giving: the item’s chip, and a button per hiker, the opener first; a full bag says so', () => {
    const s = run(atCache(['ash', 'birch', 'cedar'], 2), {
      type: 'pickCapsule',
      hikerId: 'ash',
      index: 1,
    });
    const birch = hiker(s, 'birch');
    while (birch.inventory.bag.length < bagSlots(s, birch).total) {
      birch.inventory.bag.push(makeItem(s, 'trailMix'));
    }
    const html = render(s);
    expect(html).toMatch(/[A-Z’' ]+: WHO GETS IT\?/);
    expect(html).toContain('GIVE IT TO A HIKER ON THIS TILE');
    expect(html.indexOf('data-taker="ash"')).toBeLessThan(html.indexOf('data-taker="birch"'));
    expect(html).toContain('Bag full');
    expect(html).toMatch(/Bag \d\/\d/);
    expect(validateAction(s, { type: 'giveCapsule', index: 1, to: 'birch' })).toBe(
      'Birch’s bag is full.',
    );
  });

  it('every bag full: No room in any bag here, and LEAVE IT', () => {
    const s = run(atCache(['ash'], 1), { type: 'pickCapsule', hikerId: 'ash', index: 0 });
    const ash = hiker(s, 'ash');
    while (ash.inventory.bag.length < bagSlots(s, ash).total) {
      ash.inventory.bag.push(makeItem(s, 'trailMix'));
    }
    const html = render(s);
    expect(html).toContain('No room in any bag here.');
    expect(html).toContain('LEAVE IT');
  });

  it('done: Every capsule is open, and CONTINUE', () => {
    const s = run(
      atCache(['ash'], 1),
      { type: 'pickCapsule', hikerId: 'ash', index: 0 },
      { type: 'giveCapsule', index: 0, to: 'ash' },
    );
    const html = render(s);
    expect(html).toContain('Every capsule is open.');
    expect(html).toContain('CONTINUE');
    expect(html).toContain('DONE');
  });

  it('the phone: the same window, marked for its layout', () => {
    const html = render(atCache(['ash', 'birch'], 2), true);
    expect(html).toContain('data-phone');
    expect(html).toContain('--scale:0.62');
  });
});
