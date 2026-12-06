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
    // 55 on Dec 5 (49), 15 more on Dec 6 (50, section 11).
    expect(onDisk).toHaveLength(70);
    expect([...POSTER_KEYS].sort()).toEqual(onDisk);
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

  it('has the version posters of Stay on the Trail, Crossing and Eagle Attack!', () => {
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
    expect(posterKeyOf(card('hailstorm'))).toBeUndefined();
  });
});
