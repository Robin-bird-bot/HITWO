/**
 * Posters on cards, the renamed cards and the ribbon
 * (49-tutorial-gallery-and-rewards.md, sections 8.1 to 8.3).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { cardArt } from '../../config/assets';
import { CARDS } from '../../content';
import { GUN_BEAR_ATTACK } from '../../content/minigameChallenges';
import { nameFor } from '../../engine/challenges/minigame';
import type { ChallengeDef } from '../../engine/challenges/types';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import { CardFace } from './CardReveal';
import { cardPicture, ownPoster, posterFor } from './posterPath';
import { revealCard } from './revealFor';
import { RIBBON_ROOM, ribbonFontPx, ribbonWidth } from './ribbonFit';
import { BACK_COLORS, RIBBON_OPPORTUNITY_1, ribbonTone } from './revealTimeline';

const card = (id: string) => CARDS[id] as ChallengeDef;

describe('49 section 8.1: a real poster always wins', () => {
  it('checks the version’s poster, then the card’s, then the old art, then the placeholder', () => {
    expect(posterFor(card('crossing'), 0)).toMatch(/posters\/crossing--road\.webp$/);
    expect(posterFor(card('eagle-attack'), 2)).toMatch(/posters\/eagle-attack--freeagle\.webp$/);
    // Bear Attack! has old art and one poster: the poster wins.
    expect(card('bear-attack').art).toBe(true);
    expect(posterFor(card('bear-attack'), 1)).toMatch(/posters\/bear-attack\.webp$/);
    // A card with old art and no poster keeps its art.
    const artOnly = Object.values(CARDS).find(
      (c): c is ChallengeDef => c.kind === 'challenge' && c.art && !c.minigame,
    )!;
    expect(posterFor(artOnly)).toBe(cardArt(artOnly));
    // No poster, no art: its own path, which falls back to the placeholder
    // (Ember Watch got its poster on Dec 21; Blisters still has none).
    expect(card('blisters').art).toBe(false);
    expect(posterFor(card('blisters'))).toBe(ownPoster('blisters'));
  });

  it('shows posters in the wide frames too, before old art', () => {
    expect(cardPicture(card('bear-attack'))).toMatch(/posters\/bear-attack\.webp$/);
    expect(cardPicture(card('blisters'))).toBeUndefined();
  });

  it('gives Gun Bear Attack! its rifle poster instead of Bear Country', () => {
    expect(GUN_BEAR_ATTACK.poster).toMatch(/posters\/gun-bear-attack\.webp$/);
  });
});

describe('49 section 8.2: the new names', () => {
  it('renames six cards and keeps their ids', () => {
    expect(card('line-off').name).toBe('Ants Line-Off');
    expect(card('whackoon').name).toBe('Whaccoon!');
    expect(card('size-up').name).toBe('Size-Match Challenge');
    expect(card('broken-trail-signs').name).toBe('Broken Trail Sign');
    expect(card('hot-springs').name).toBe('Hotsprings');
    expect(card('snowgirl-attack').name).toBe('Abominable Snowgirl Attack!');
  });

  it('names each version, and keeps the card’s name where no version is known', () => {
    const names = (id: string) => card(id).minigame!.versions!.map((_, i) => nameFor(card(id), i));
    expect(names('stay-on-the-trail')).toEqual([
      'Forest Trail',
      'Riverbank Trail',
      'Switchbacks Trail',
      'Ridgeline Trail',
    ]);
    expect(names('crossing')).toEqual(['Traffic Crossing', 'River Crossing', 'Critter Crossing']);
    expect(names('eagle-attack')).toEqual([
      'Eagle Attack!',
      'Toupee Eagle Attack!',
      'God Fearin’ Freeagle Attack!',
    ]);
    expect(nameFor(card('crossing'))).toBe('Crossing');
    expect(nameFor(card('bee-attack'), 0)).toBe('Bee Attack!');
  });

  it('puts the version’s name and poster on the revealed card', () => {
    const shown = revealCard(card('crossing'), 2, 0);
    expect(shown.name).toBe('Traffic Crossing');
    expect(shown.poster).toMatch(/crossing--road\.webp$/);
  });

  it('renames two games in the Gallery: Whaccoon! and Size-Match', () => {
    expect(MINIGAME_BY_ID.get('whackoon')?.name).toBe('Whaccoon!');
    expect(MINIGAME_BY_ID.get('sizeUp')?.name).toBe('Size-Match');
  });
});

/** WCAG contrast between two #RRGGBB colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('49 section 8.3: the ribbon', () => {
  const LONGEST = [
    'GOD FEARIN’ FREEAGLE ATTACK!',
    'ABOMINABLE SNOWGIRL ATTACK!',
    'ABANDONED RANGER STATION',
  ];

  it('fits every card’s name, the longest at the smallest size or larger', () => {
    for (const c of Object.values(CARDS)) {
      const names = [c.name, ...((c as ChallengeDef).minigame?.versions ?? []).map((v) => v.name)];
      for (const n of names.filter((x): x is string => !!x)) {
        const name = n.toUpperCase();
        expect(ribbonWidth(name, ribbonFontPx(name)), name).toBeLessThanOrEqual(RIBBON_ROOM);
      }
    }
    for (const name of LONGEST) {
      expect(ribbonFontPx(name)).toBeLessThan(BALANCE.ui.ribbon.maxFontPx);
      expect(ribbonFontPx(name)).toBeGreaterThanOrEqual(BALANCE.ui.ribbon.minFontPx);
    }
    expect(ribbonFontPx('STAY ON THE TRAIL')).toBe(BALANCE.ui.ribbon.maxFontPx);
  });

  it('sets the size on the face', () => {
    const shown = { ...revealCard(card('snowgirl-attack'), 3), poster: 'x.webp' };
    const html = renderToStaticMarkup(createElement(CardFace, { card: shown }));
    expect(html).toContain(`font-size:${ribbonFontPx('ABOMINABLE SNOWGIRL ATTACK!')}px`);
  });

  it('darkens the Tier I opportunity’s ribbon to 4.5:1 under cream; the back keeps its blue', () => {
    expect(contrast(BACK_COLORS.opportunity[1].bg, '#FBF4E2')).toBeLessThan(4.5);
    expect(ribbonTone('opportunity', 1)).toBe(RIBBON_OPPORTUNITY_1);
    expect(contrast(RIBBON_OPPORTUNITY_1, '#FBF4E2')).toBeGreaterThanOrEqual(4.5);
    expect(ribbonTone('opportunity', 2)).toBe(BACK_COLORS.opportunity[2].bg);
    expect(ribbonTone('challenge', 4)).toBe(BACK_COLORS.challenge[4].line);
  });
});
