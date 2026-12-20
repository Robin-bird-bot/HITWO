/**
 * Posters drawn small use the thumbs (71-phone-select-and-audit.md, section
 * 2): `size` 'thumb' gives `posters/thumb/`, else the full file; a poster
 * without a thumb falls back to its full file.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../content/challenges';
import type { ChallengeDef } from '../../engine/challenges/types';
import { POSTER_KEYS } from '../../content/posters';
import { posterFile, realPoster } from './posterPath';

describe('71 section 2: poster sizes', () => {
  it('a thumb for every poster key, the full file by default', () => {
    for (const key of POSTER_KEYS) {
      expect(posterFile(key, 'thumb'), key).toMatch(new RegExp(`/posters/thumb/${key}\\.webp$`));
      expect(posterFile(key), key).toMatch(new RegExp(`/posters/${key}\\.webp$`));
    }
  });

  it('a card’s poster at either size', () => {
    const card = CARDS['snake-slots'] as ChallengeDef;
    expect(realPoster(card, undefined, 'thumb')).toMatch(/\/posters\/thumb\/snake-slots\.webp$/);
    expect(realPoster(card)).toMatch(/\/posters\/snake-slots\.webp$/);
  });

  it('a key without a thumb falls back to the full file', () => {
    expect(posterFile('not-a-poster', 'thumb')).toBe(posterFile('not-a-poster'));
  });
});
