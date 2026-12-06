/**
 * The Minigame Gallery's tiles (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.2): one per card and per version that plays differently, their
 * names, settings and families, and when each is open.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from '../content/challenges';
import { POSTER_KEYS } from '../content/posters';
import type { ChallengeDef } from '../engine/challenges/types';
import { defaultSettings, MINIGAMES } from './catalog';
import {
  CARD_TILE_KEYS,
  GALLERY_TILES,
  TILE_BY_KEY,
  tileOpen,
  tileSettings,
  tileVersion,
  type GalleryTile,
} from './galleryTiles';

const tile = (key: string): GalleryTile => {
  const t = TILE_BY_KEY.get(key);
  if (!t) throw new Error(key);
  return t;
};
const names = (game: string) => GALLERY_TILES.filter((t) => t.game === game).map((t) => t.name);
const open = (key: string, seenCards: string[], metGames: string[] = []) =>
  tileOpen(tile(key), { seenCards, metGames }, false);

describe('one tile per variation', () => {
  it('each key once', () => {
    expect(new Set(GALLERY_TILES.map((t) => t.key)).size).toBe(GALLERY_TILES.length);
  });

  it('Dodge: a tile per animal card, and Eagle Attack!’s three', () => {
    expect(names('dodge')).toEqual([
      'Bee Attack!',
      'Squirrel Attack!',
      'Ant Attack!',
      'Eagle Attack!',
      'Toupee Eagle Attack!',
      'God Fearin’ Freeagle Attack!',
      'Bobcat Attack!',
      'Bear Attack!',
      'Sword Bear Attack!',
      'Gun Bear Attack!',
      'Stampede!',
      'Snow Leopard Attack!',
      'Abominable Snowgirl Attack!',
    ]);
    expect(tile('bee-attack').settings).toEqual({ animal: 'bees' });
    expect(tile('eagle-attack--freeagle').settings).toEqual({
      animal: 'eagle',
      eagleVersion: 'freeagle',
    });
  });

  it('Crossing, the trails and Trail Blocked! split by version', () => {
    expect(names('crossing')).toEqual(['Traffic Crossing', 'River Crossing', 'Critter Crossing']);
    expect(names('trails')).toEqual([
      'Forest Trail',
      'Riverbank Trail',
      'Switchbacks Trail',
      'Ridgeline Trail',
    ]);
    expect(names('trailBlocks')).toEqual([
      'Chop Tree',
      'Mine Rockslide',
      'River Flood',
      'Clearing Animals',
    ]);
    expect(tile('crossing--critter').settings).toEqual({ version: 'critter' });
    expect(tile('trail-blocked--rockslide').settings).toEqual({ version: 'rockslide' });
  });

  it('versions that only change the art or follow the tier stay one tile (Bear, Lost Trail)', () => {
    expect(names('dodge').filter((n) => n.startsWith('Bear'))).toEqual(['Bear Attack!']);
    expect(GALLERY_TILES.filter((t) => t.cardId === 'lost-trail')).toHaveLength(1);
  });

  it('every other card is one tile, opportunities included; every playable game has tiles', () => {
    expect(tile('snake-slots')).toMatchObject({ name: 'Snake Slots', kind: 'opportunity' });
    expect(tile('rock-climb')).toMatchObject({ name: 'Rock Climb', kind: 'challenge' });
    for (const m of MINIGAMES.filter((g) => g.status === 'ready')) {
      expect(GALLERY_TILES.some((t) => t.game === m.id)).toBe(true);
    }
    // Only cards that play a minigame.
    for (const t of GALLERY_TILES.filter((x) => x.cardId)) {
      expect((CARDS[t.cardId!] as ChallengeDef | undefined)?.minigame?.game).toBe(t.game);
    }
  });

  it('the families: Dodge, Crossing, the trails and Trail Blocked!', () => {
    expect(tile('bee-attack').family).toBe('dodge');
    expect(tile('crossing--road').family).toBe('crossing');
    expect(tile('stay-on-the-trail--forest').family).toBe('trails');
    expect(tile('trail-blocked--chop').family).toBe('trailBlocked');
    expect(tile('rock-climb').family).toBeUndefined();
  });

  it('a tile’s key is its poster’s, or its card’s plus its version', () => {
    expect(POSTER_KEYS).toContain('crossing--road');
    for (const t of GALLERY_TILES) {
      if (t.version === undefined) expect(t.key).toBe(t.cardId);
      else expect(t.key.startsWith(`${t.cardId}--`)).toBe(true);
    }
    expect(CARD_TILE_KEYS).toHaveLength(GALLERY_TILES.filter((t) => t.cardId).length);
  });
});

describe('a tile’s settings', () => {
  it('the game’s defaults, the tile’s own, and the tier', () => {
    const t = tile('crossing--river');
    const s = tileSettings(t, 3, defaultSettings(t.info));
    expect(s).toMatchObject({ version: 'river', tier: 3 });
  });

  it('a one-tile card plays the version its tier plays (Lost Trail’s fog from Tier III)', () => {
    const lost = tile('lost-trail');
    const at = (tier: 1 | 2 | 3 | 4 | 5) => tileSettings(lost, tier, defaultSettings(lost.info));
    expect(at(1).fog).toBe('off');
    expect(at(2).fog).toBe('off');
    expect(at(3).fog).toBe('on');
    expect(at(5).fog).toBe('on');
    expect(tileVersion(lost, 1)).toBe(0);
    expect(tileVersion(lost, 4)).toBe(1);
    // The Bear's armor from Tier IV (art only).
    expect(tileVersion(tile('bear-attack'), 4)).toBe(0);
    expect(tileVersion(tile('bear-attack'), 2)).toBe(1);
  });

  it('dev mode’s remembered settings sit on the tile’s; the tier’s version wins', () => {
    const bees = tile('bee-attack');
    const s = tileSettings(bees, 2, defaultSettings(bees.info), { animal: 'monster' });
    expect(s.animal).toBe('monster');
    const lost = tile('lost-trail');
    expect(tileSettings(lost, 1, defaultSettings(lost.info), { fog: 'on' }).fog).toBe('off');
  });
});

describe('unlocking', () => {
  it('a tile opens once its card (or version) is seen on the pass', () => {
    expect(open('bee-attack', [])).toBe(false);
    expect(open('bee-attack', ['bee-attack'])).toBe(true);
    expect(open('crossing--river', ['crossing--road'])).toBe(false);
    expect(open('crossing--river', ['crossing--river'])).toBe(true);
  });

  it('a card seen before its version was known opens its versions', () => {
    expect(open('crossing--river', ['crossing'])).toBe(true);
    // Once one version is seen, the others wait to be seen.
    expect(open('crossing--river', ['crossing', 'crossing--road'])).toBe(false);
  });

  it('a pass from before seenCards: a game it met opens all its tiles', () => {
    expect(open('crossing--river', [], ['crossing'])).toBe(true);
    expect(open('bee-attack', [], ['dodge'])).toBe(true);
    expect(open('bee-attack', [], ['rockClimb'])).toBe(false);
    // Once any of the game's tiles is seen, it goes by seenCards.
    expect(open('bee-attack', ['ant-attack'], ['dodge'])).toBe(false);
  });

  it('dev mode opens every tile', () => {
    for (const t of GALLERY_TILES) {
      expect(tileOpen(t, { seenCards: [], metGames: [] }, true)).toBe(true);
    }
  });
});
