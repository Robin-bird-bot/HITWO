/**
 * The posters (49-tutorial-gallery-and-rewards.md, section 8.1): the list
 * matches the folder, and every file belongs to a card or one of its versions.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from './challenges';
import type { ChallengeDef } from '../engine/challenges/types';
import { POSTER_KEYS, posterKeyOf, versionKey } from './posters';

const onDisk = Object.keys(import.meta.glob('../../public/assets/posters/*.webp'))
  .map((p) => p.replace(/^.*\/posters\//, '').replace(/\.webp$/, ''))
  .sort();

const card = (id: string) => CARDS[id] as ChallengeDef;

describe('49 section 8.1: the posters', () => {
  it('lists every file in posters/, and only those', () => {
    // 55 on Dec 5 (49), 15 more on Dec 6 (50, section 11), 10 more on Dec 11 (62, section 1),
    // 15 more on Dec 21 (77, section 8), the Woods Monster's 2 stand-ins on Dec 25 (91, section 4.2),
    // 6 stand-ins for the new games on Dec 26 (98, section 9).
    expect(onDisk).toHaveLength(103);
    expect([...POSTER_KEYS].sort()).toEqual(onDisk);
  });

  it('has a 400 × 600 thumb for every poster, and nothing else in thumb/ (71, section 2)', () => {
    const thumbs = Object.keys(import.meta.glob('../../public/assets/posters/thumb/*.webp'))
      .map((p) => p.replace(/^.*\/thumb\//, '').replace(/\.webp$/, ''))
      .sort();
    expect(thumbs).toEqual([...POSTER_KEYS].sort());
  });

  it('names every file by a card id, or a card id and one of its versions', () => {
    for (const key of POSTER_KEYS) {
      const [id, version] = key.split('--');
      const c = card(id!);
      expect(c, key).toBeDefined();
      if (version === undefined) continue;
      const keys = (c.minigame?.versions ?? []).map((_, i) => versionKey(c, i));
      expect(keys, key).toContain(key);
    }
  });

  it('has the version posters of Stay on the Trail, Crossing, Eagle Attack! and Trail Blocked!', () => {
    const versions = POSTER_KEYS.filter((k) => k.includes('--')).sort();
    expect(versions).toEqual(
      [
        'crossing--critter',
        'crossing--river',
        'crossing--road',
        'eagle-attack--eagle',
        'eagle-attack--freeagle',
        'eagle-attack--toupee-eagle',
        'stay-on-the-trail--forest',
        'stay-on-the-trail--ridgeline',
        'stay-on-the-trail--riverbank',
        'stay-on-the-trail--switchbacks',
        'trail-blocked--animals',
        'trail-blocked--chop',
        'trail-blocked--river',
        'trail-blocked--rockslide',
      ].sort(),
    );
  });

  it('keys a version by its setting in kebab case (toupeeEagle → toupee-eagle)', () => {
    expect(versionKey(card('eagle-attack'), 1)).toBe('eagle-attack--toupee-eagle');
    expect(versionKey(card('crossing'), 2)).toBe('crossing--critter');
    expect(versionKey(card('stay-on-the-trail'), 3)).toBe('stay-on-the-trail--ridgeline');
    expect(versionKey(card('bee-attack'), 0)).toBeUndefined();
  });

  it('picks the version’s poster, else the card’s, else none', () => {
    expect(posterKeyOf(card('crossing'), 1)).toBe('crossing--river');
    // An unknown version reads as the first, as the card's art does.
    expect(posterKeyOf(card('crossing'))).toBe('crossing--road');
    expect(posterKeyOf(card('honey-beekout'))).toBe('honey-beekout');
    // Bear Attack! has versions but one poster for all of them.
    expect(posterKeyOf(card('bear-attack'), 1)).toBe('bear-attack');
    // Still none (77, section 8): Blisters shows POSTER COMING SOON.
    expect(posterKeyOf(card('blisters'))).toBeUndefined();
  });
});

describe('62 section 1: the ten Dec 11 posters', () => {
  const DEC11 = [
    'rattlesnake',
    'berry-patch',
    'hailstorm',
    'corral',
    'pile-jump',
    'cliff-dive',
    'leaf-raker',
    'snagged-pack',
    'logjam',
    'fossil-dig',
  ];

  it('come before Dec 21’s, in the spec’s order, each with its file', () => {
    expect(POSTER_KEYS.slice(-33, -23)).toEqual(DEC11);
    for (const key of DEC11) expect(onDisk, key).toContain(key);
  });

  it('each shows on its own card', () => {
    for (const key of DEC11) expect(posterKeyOf(card(key)), key).toBe(key);
    // Rattlesnake is Sleeping Bear's game in its rattlesnake look, with a poster of its own.
    expect(card('rattlesnake').minigame?.settings).toEqual({ skin: 'rattlesnake' });
    expect(posterKeyOf(card('sleeping-bear'))).toBe('sleeping-bear');
    // Cliff Dive is Pile Dive's game in its coast look; each card has its own poster.
    expect(card('cliff-dive').minigame?.game).toBe(card('pile-jump').minigame?.game);
    expect(posterKeyOf(card('cliff-dive'))).toBe('cliff-dive');
    // Fossil Dig is Find the Object in its fossil look.
    expect(card('fossil-dig').minigame?.settings).toEqual({ skin: 'fossils' });
  });

  it('Pile Dive’s poster is pile-jump, its kept id', () => {
    expect(posterKeyOf(card('pile-jump'))).toBe('pile-jump');
  });
});

describe('77 section 8: the fifteen Dec 21 posters', () => {
  const DEC21 = [
    'leaf-search',
    'beach-glass',
    'trail-blazes',
    'mosquito-swatter',
    'wrong-turn',
    'ember-watch',
    'roccos-shell-game',
    'bountiful-ranger-station',
    'cocoa-counter',
    'raccoon-cards',
    'trail-blocked--chop',
    'trail-blocked--rockslide',
    'trail-blocked--river',
    'trail-blocked--animals',
    'sketchy-bridge',
  ];

  it('are listed in the spec’s order, each with its file', () => {
    expect(POSTER_KEYS.slice(-23, -8)).toEqual(DEC21);
    for (const key of DEC21) expect(onDisk, key).toContain(key);
  });

  it('each shows on its own card, and Trail Blocked! has one per version', () => {
    for (const key of DEC21.filter((k) => !k.includes('--'))) {
      expect(posterKeyOf(card(key)), key).toBe(key);
    }
    expect([0, 1, 2, 3].map((v) => posterKeyOf(card('trail-blocked'), v))).toEqual([
      'trail-blocked--chop',
      'trail-blocked--rockslide',
      'trail-blocked--river',
      'trail-blocked--animals',
    ]);
    // Bountiful keeps its artFile for anything that reads it; its poster is its own.
    expect(card('bountiful-ranger-station').artFile).toBe('abandoned-ranger-station');
    expect(posterKeyOf(card('bountiful-ranger-station'))).toBe('bountiful-ranger-station');
  });
});

describe('91 section 4.2: the Woods Monster’s two stand-ins', () => {
  it('his challenge and his gift each have their own, after Dec 21’s', () => {
    expect(POSTER_KEYS.slice(-8, -6)).toEqual(['woods-monster', 'woods-monster-gift']);
    for (const key of ['woods-monster', 'woods-monster-gift'])
      expect(posterKeyOf(card(key)), key).toBe(key);
  });
});

describe('98 section 9: the six new games’ stand-ins', () => {
  const DEC26 = [
    'sun-spark',
    'tumble-box',
    'water-filter',
    'clear-the-trail',
    'tlc-needed',
    'bear-breakfast',
  ];

  it('are listed last, in the spec’s order, each with its file', () => {
    expect(POSTER_KEYS.slice(-6)).toEqual(DEC26);
    for (const key of DEC26) expect(onDisk, key).toContain(key);
  });

  it('each shows on its own card, the co-op one too', () => {
    for (const key of DEC26) expect(posterKeyOf(card(key)), key).toBe(key);
    expect(card('bear-breakfast').minigame?.game).toBe('bearBreakfast');
  });
});
