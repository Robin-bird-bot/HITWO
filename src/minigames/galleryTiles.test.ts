/**
 * The Minigame Gallery's tiles (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.2): one per card and per version that plays differently, their
 * names, settings and families, and when each is open.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from '../content/challenges';
import { POSTER_KEYS } from '../content/posters';
import type { ChallengeDef } from '../engine/challenges/types';
import { BALANCE } from '../config/balance';
import { defaultSettings, MINIGAMES } from './catalog';
import { POPUPS } from './popups';
import { PORTRAITS } from './dodge/animals';
import {
  CARD_TILE_KEYS,
  creatureTile,
  DODGE_CREATURES,
  DODGE_KEY,
  firstCreature,
  GALLERY_TILES,
  TILE_BY_KEY,
  tileOpen,
  WOODS_MONSTER_KEY,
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

  it('Dodge: its one tile, a tile per animal card, Eagle Attack!’s three and the Woods Monster', () => {
    expect(names('dodge')).toEqual([
      'Dodge',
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
      'Woods Monster',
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
      // A tile no card has (Dodge's one tile, the Woods Monster): `game:` and the game's id.
      if (!t.cardId) expect(t.key.startsWith(`game:${t.game}`)).toBe(true);
      else if (t.version === undefined) expect(t.key).toBe(t.cardId);
      else expect(t.key.startsWith(`${t.cardId}--`)).toBe(true);
    }
    expect(CARD_TILE_KEYS).toHaveLength(GALLERY_TILES.filter((t) => t.cardId).length);
  });

  it('the ten Dec 11 posters each key their card’s tile (62, section 1)', () => {
    const first = POSTER_KEYS.indexOf('rattlesnake');
    const dec11 = POSTER_KEYS.slice(first, first + 10);
    expect(dec11.at(-1)).toBe('fossil-dig');
    expect(dec11).toHaveLength(10);
    for (const key of dec11) expect(tile(key).cardId, key).toBe(key);
    // The looks of other games are tiles of their own, each with its poster.
    expect(tile('rattlesnake')).toMatchObject({
      game: 'sleepingBear',
      settings: { skin: 'rattlesnake' },
    });
    expect(tile('cliff-dive')).toMatchObject({ game: 'pileJump', settings: { skin: 'cliffDive' } });
    expect(tile('fossil-dig')).toMatchObject({ game: 'findObject', settings: { skin: 'fossils' } });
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

describe('52 §1.3: Dodge in the Gallery', () => {
  const dodgeCards = GALLERY_TILES.filter((t) => t.family === 'dodge' && t.cardId);

  it('one Dodge tile in Movement, not in a family; the Woods Monster is a Dodge version', () => {
    expect(tile(DODGE_KEY)).toMatchObject({ name: 'Dodge', category: 'move', settings: {} });
    expect(tile(DODGE_KEY).family).toBeUndefined();
    expect(tile(WOODS_MONSTER_KEY)).toMatchObject({
      name: 'Woods Monster',
      family: 'dodge',
      settings: { animal: 'monster' },
    });
    expect(tile(WOODS_MONSTER_KEY).cardId).toBeUndefined();
    // Neither is a card: DEV's seenCards keys stay the cards'.
    expect(CARD_TILE_KEYS).not.toContain(DODGE_KEY);
    expect(CARD_TILE_KEYS).not.toContain(WOODS_MONSTER_KEY);
  });

  it('both open once any Dodge card is open, and not before', () => {
    expect(open(DODGE_KEY, [])).toBe(false);
    expect(open(WOODS_MONSTER_KEY, [])).toBe(false);
    for (const t of dodgeCards) {
      expect(open(DODGE_KEY, [t.key])).toBe(true);
      expect(open(WOODS_MONSTER_KEY, [t.key])).toBe(true);
    }
    // Another game's card doesn't.
    expect(open(DODGE_KEY, ['rock-climb'])).toBe(false);
    // A pass from before seenCards that met Dodge.
    expect(open(DODGE_KEY, [], ['dodge'])).toBe(true);
    expect(tileOpen(tile(WOODS_MONSTER_KEY), { seenCards: [], metGames: [] }, true)).toBe(true);
  });

  it('the CREATURE picker: the spec’s fourteen, each a Dodge version with a head', () => {
    expect(DODGE_CREATURES.map((c) => c.name)).toEqual([
      'Bees',
      'Squirrels',
      'Ants',
      'Bobcat',
      'Bear',
      'Sword Bear',
      'Gun Bear',
      'Snow Leopard',
      'Snowgirl',
      'Stampede',
      'Eagle',
      'Toupee Eagle',
      'Freeagle',
      'Woods Monster',
    ]);
    for (const c of DODGE_CREATURES) {
      expect(creatureTile(c).family, c.id).toBe('dodge');
      expect(Object.keys(PORTRAITS)).toContain(c.head);
    }
    // Every Dodge version is a creature, once.
    const keys = DODGE_CREATURES.map((c) => c.tileKey).sort();
    expect(keys).toEqual(
      GALLERY_TILES.filter((t) => t.family === 'dodge')
        .map((t) => t.key)
        .sort(),
    );
    // Picking one sets the animal, and the Eagle's version.
    const freeagle = DODGE_CREATURES.find((c) => c.id === 'freeagle')!;
    expect(creatureTile(freeagle).settings).toEqual({ animal: 'eagle', eagleVersion: 'freeagle' });
  });

  it('a creature is locked until its card is seen; the first open one is picked at first', () => {
    const record = { seenCards: ['snowgirl-attack'], metGames: [] };
    const openOnes = DODGE_CREATURES.filter((c) => tileOpen(creatureTile(c), record, false));
    expect(openOnes.map((c) => c.id)).toEqual(['snowgirl', 'monster']);
    expect(firstCreature(record, false).id).toBe('snowgirl');
    expect(firstCreature({ seenCards: [], metGames: [] }, true).id).toBe('bees');
  });
});

describe('Trail Gauntlet is gone (57-minigame-changes.md, section 11)', () => {
  it('no card, catalog entry, pop-up, numbers or Gallery tile names it', () => {
    const named = (x: { name?: string; id?: string }) =>
      /gauntlet/i.test(`${x.name ?? ''} ${x.id ?? ''}`);
    expect(Object.values(CARDS).filter(named)).toEqual([]);
    expect(MINIGAMES.filter(named)).toEqual([]);
    expect(GALLERY_TILES.filter((t) => named(t) || /gauntlet/i.test(t.key + t.game))).toEqual([]);
    expect(Object.keys(POPUPS).filter((k) => /gauntlet/i.test(k))).toEqual([]);
    expect(Object.keys(BALANCE.minigames).filter((k) => /gauntlet/i.test(k))).toEqual([]);
  });
});
