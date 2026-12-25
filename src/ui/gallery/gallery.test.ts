/**
 * The Gallery's rules (48-hikers-games-and-gallery.md, section 10;
 * 50-gallery-mode-fixes-and-new-looks.md, section 1): its tabs, the Minigame
 * Gallery's grid of tiles and its sections, the type chips, the tier mode,
 * the sliders, RESET, MORE SETTINGS, dev mode, and who plays.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { PARTY_COLORS } from '../../content/partyColors';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import {
  GALLERY_TILES,
  TILE_BY_KEY,
  type GalleryTile,
  type TileRecord,
} from '../../minigames/galleryTiles';
import { POPUPS } from '../../minigames/popups';
import { CATEGORIES, type MinigameInfo } from '../../minigames/types';
import { memoryStorage } from '../../store/test/memoryStorage';
import { readTileSettings, writeTestingSettings } from '../minigames/testingSettings';
import {
  atTier,
  changed,
  chips,
  GALLERY_TABS,
  galleryHikers,
  GRID_TILES,
  gridSections,
  MOST_HIKERS,
  moreSettings,
  pageSettings,
  pickedWords,
  resetSliders,
  setSlider,
  sliders,
  snap,
  START_PLACE,
  tileAtTier,
  tilePageSettings,
  togglePick,
} from './gallery';

const info = (id: string): MinigameInfo => {
  const m = MINIGAME_BY_ID.get(id);
  if (!m) throw new Error(id);
  return m;
};
const tile = (key: string): GalleryTile => {
  const t = TILE_BY_KEY.get(key);
  if (!t) throw new Error(key);
  return t;
};
const sliderOf = (id: string, settings: Record<string, unknown>, bar: string) =>
  sliders(info(id), settings as never).find((s) => s.id === bar)!;
const NEW_PASS: TileRecord = { seenCards: [], metGames: [] };
/** The tiles outside the Dodge chip (ALL and the types), and Dodge's versions (52, section 1.3). */
const MAIN = GRID_TILES.filter((t) => t.family !== 'dodge');
/** Those a hike can bring to one player (the co-op games are never locked). */
const SOLO = GALLERY_TILES.filter((t) => t.family !== 'dodge');
const DODGE_VERSIONS = GALLERY_TILES.filter((t) => t.family === 'dodge');
const flat = (
  chip: Parameters<typeof gridSections>[0],
  record: TileRecord = NEW_PASS,
  dev = false,
) => gridSections(chip, record, dev, GALLERY_TILES).flatMap((s) => s.tiles);

describe('the Gallery', () => {
  it('has STAMPS and ART along the top: the Minigames are their own mode (50, section 1)', () => {
    expect(GALLERY_TABS.map((t) => t.label)).toEqual(['STAMPS', 'ART']);
    expect(GALLERY_TABS.some((t) => t.soon)).toBe(false);
  });

  it('[5] across, a demo after [0.4 s]', () => {
    expect(BALANCE.ui.gallery).toEqual({ columns: 5, hoverSec: 0.4 });
  });
});

describe('the co-op games (88-minigames-online.md, section 8)', () => {
  const climb = MAIN[0]!;
  const coop: GalleryTile = {
    ...climb,
    key: 'a-co-op-game',
    name: 'A Co-op Game',
    info: { ...climb.info, category: 'together', players: [2, 4] },
    category: 'together',
  };
  const tiles = [climb, coop];
  const shown = (together: boolean) =>
    gridSections('together', NEW_PASS, false, tiles, together).flatMap((s) => s.tiles);

  it('have a chip of their own, and are named from the start', () => {
    expect(chips(tiles).map((c) => c.label)).toContain('TOGETHER');
    expect(shown(false).map((g) => [g.tile.name, g.unlocked])).toEqual([['A Co-op Game', true]]);
  });

  it('are greyed out until PLAY TOGETHER is on with a link up', () => {
    expect(shown(false)[0]!.needsFriends).toBe(true);
    expect(shown(true)[0]!.needsFriends).toBeUndefined();
    // Even in dev mode: there's nobody to play with.
    expect(gridSections('together', NEW_PASS, true, tiles)[0]!.tiles[0]!.needsFriends).toBe(true);
  });
});

describe('locked and unlocked', () => {
  it('a tile the pass has seen is unlocked; the rest are locked', () => {
    const grid = flat('all', { seenCards: ['bee-attack', 'crossing--road'], metGames: [] });
    const open = grid.filter((g) => g.unlocked).map((g) => g.tile.key);
    // Bee Attack! opens Dodge's one tile; its own tile is in the Dodge chip.
    expect(open.sort()).toEqual(['crossing--road', 'game:dodge']);
    expect(grid.filter((g) => !g.unlocked)).toHaveLength(SOLO.length - 2);
    // A new pass: everything locked.
    expect(flat('all').every((g) => !g.unlocked)).toBe(true);
  });

  it('dev mode shows every tile, unlocked', () => {
    const grid = flat('all', NEW_PASS, true);
    expect(grid).toHaveLength(SOLO.length);
    expect(grid.every((g) => g.unlocked)).toBe(true);
  });
});

describe('sections', () => {
  it('the single tiles first (Dodge is one of them), then CROSSING, TRAILS and TRAIL BLOCKED', () => {
    const all = gridSections('all', NEW_PASS, true);
    expect(all.map((s) => s.label)).toEqual([undefined, 'CROSSING', 'TRAILS', 'TRAIL BLOCKED']);
    expect(all[0]!.tiles.every((g) => !g.tile.family)).toBe(true);
    expect(all[0]!.tiles.map((g) => g.tile.name)).toContain('Dodge');
    expect(all[0]!.tiles.map((g) => g.tile.name)).not.toContain('Bee Attack!');
    expect(all[1]!.tiles.map((g) => g.tile.name)).toEqual([
      'Traffic Crossing',
      'River Crossing',
      'Critter Crossing',
    ]);
    expect(all[3]!.tiles.map((g) => g.tile.name)).toEqual([
      'Chop Tree',
      'Mine Rockslide',
      'River Flood',
      'Clearing Animals',
    ]);
    // Every tile but Dodge's versions, once.
    expect(all.flatMap((s) => s.tiles)).toHaveLength(MAIN.length);
  });

  it('a chip leaves out the sections it has nothing for', () => {
    const puzzle = gridSections('puzzle', NEW_PASS, true);
    expect(puzzle.map((s) => s.label)).toEqual([undefined]);
    const reaction = gridSections('reaction', NEW_PASS, true);
    expect(reaction.map((s) => s.label)).toEqual([undefined, 'TRAIL BLOCKED']);
  });
});

describe('sorting by type', () => {
  it('ALL, then each type with its count, in the chips’ order', () => {
    const row = chips();
    expect(row[0]).toEqual({ id: 'all', label: 'ALL', count: MAIN.length });
    const types = [
      'MOVEMENT',
      'PUZZLE',
      'MEMORY',
      'SEARCH',
      'REACTION',
      'RHYTHM',
      'LUCK',
      'OPPORTUNITIES',
      'TOGETHER',
    ].filter((_, i) => MAIN.some((g) => g.category === CATEGORIES[i]!.id));
    // The Dodge chip comes right after MOVEMENT.
    expect(row.slice(1).map((c) => c.label)).toEqual(
      types.flatMap((l) => (l === 'MOVEMENT' ? [l, 'DODGE'] : [l])),
    );
    // The type counts add up to ALL; the Dodge chip has every version of Dodge.
    const typeChips = row.slice(1).filter((c) => c.id !== 'dodge');
    expect(typeChips.reduce((n, c) => n + c.count, 0)).toBe(MAIN.length);
    expect(row.find((c) => c.id === 'dodge')?.count).toBe(DODGE_VERSIONS.length);
  });

  it('a chip shows only its type, locked ones too', () => {
    for (const c of chips(GALLERY_TILES).slice(1)) {
      const grid = flat(c.id);
      expect(grid).toHaveLength(c.count);
      if (c.id === 'dodge') expect(grid.every((g) => g.tile.family === 'dodge')).toBe(true);
      else expect(grid.every((g) => g.tile.category === c.id)).toBe(true);
    }
    const seen = { seenCards: ['snake-slots'], metGames: [] };
    expect(flat('opportunity', seen).find((g) => g.tile.key === 'snake-slots')?.unlocked).toBe(
      true,
    );
    expect(flat('move', seen).some((g) => g.unlocked)).toBe(false);
  });

  it('ALL keeps each type together', () => {
    const cats = GALLERY_TILES.map((t) => t.category);
    const order = CATEGORIES.map((c) => c.id).filter((id) => cats.includes(id));
    expect([...new Set(cats)]).toEqual(order);
  });
});

describe('the tier mode', () => {
  it('a game opened plays at the tier mode’s tier', () => {
    for (const t of [1, 3, 5] as const) {
      expect(pageSettings(info('rockClimb'), t).tier).toBe(t);
    }
  });

  it('the page’s TIER moves the sliders to that tier’s values', () => {
    const rock = info('rockClimb');
    const at1 = pageSettings(rock, 1);
    const dragged = setSlider(rock, at1, 'holds', 14);
    expect(sliderOf('rockClimb', dragged, 'holds').value).toBe(14);
    const at5 = atTier(rock, dragged, 5);
    expect(at5.tier).toBe(5);
    expect(sliderOf('rockClimb', at5, 'holds').value).toBe(16);
    expect(sliderOf('rockClimb', atTier(rock, dragged, 2), 'holds').value).toBe(10);
  });
});

describe('the sliders', () => {
  it('are the bars the pop-up shows, in its order', () => {
    const rock = info('rockClimb');
    const s = pageSettings(rock, 1);
    expect(sliders(rock, s).map((x) => x.id)).toEqual(POPUPS.rockClimb!.bars(s).map((b) => b.id));
  });

  it('a slider changes its setting, between its lowest and highest at any tier', () => {
    const rock = info('rockClimb');
    const s = pageSettings(rock, 2);
    const holds = sliderOf('rockClimb', s, 'holds');
    expect(holds).toMatchObject({ moves: true, min: 8, max: 16, step: 1, value: 10 });
    const more = setSlider(rock, s, 'holds', 13);
    expect(more.holds).toBe(13);
    expect(POPUPS.rockClimb!.bars(more).find((b) => b.id === 'holds')?.value).toBe(13);
    // Past either end: held at the end.
    expect(setSlider(rock, s, 'holds', 40).holds).toBe(16);
    expect(setSlider(rock, s, 'holds', 1).holds).toBe(8);
  });

  it('steps with its setting (Camp Cleanup’s time: 5 s)', () => {
    const camp = info('campCleanup');
    const s = pageSettings(camp, 1);
    const time = sliderOf('campCleanup', s, 'time');
    expect(time).toMatchObject({ moves: true, min: 30, max: 45, step: 5 });
    expect(setSlider(camp, s, 'time', 38).time).toBe(40);
    expect(snap(time, 31)).toBe(30);
  });

  it('a bar whose id isn’t a setting shows but doesn’t move', () => {
    const dodge = info('dodge');
    const s = pageSettings(dodge, 1);
    const speed = sliderOf('dodge', s, 'speed');
    expect(dodge.settings.some((x) => x.id === 'speed')).toBe(false);
    expect(speed.moves).toBe(false);
    expect(setSlider(dodge, s, 'speed', 9)).toBe(s);
  });

  it('a level bar whose setting is something else doesn’t move (Camp Cleanup’s SPEED)', () => {
    const camp = info('campCleanup');
    const s = pageSettings(camp, 1);
    expect(camp.settings.some((x) => x.id === 'speed')).toBe(true);
    expect(sliderOf('campCleanup', s, 'speed').moves).toBe(false);
  });

  it('a bar that’s the same at every tier drags over its setting’s range (Snake Slots’ spins)', () => {
    const spins = sliderOf('snakeSlots', pageSettings(info('snakeSlots'), 1), 'spins');
    expect(spins).toMatchObject({ moves: true, min: 1, max: 9 });
  });

  it('RESET puts every slider back to the tier’s value', () => {
    const rock = info('rockClimb');
    const s = pageSettings(rock, 3);
    expect(changed(rock, s)).toBe(false);
    const dragged = setSlider(rock, s, 'holds', 9);
    expect(changed(rock, dragged)).toBe(true);
    const back = resetSliders(rock, dragged);
    expect(back.holds).toBe('auto');
    expect(sliderOf('rockClimb', back, 'holds').value).toBe(12);
    expect(changed(rock, back)).toBe(false);
  });

  it('every tile’s sliders stay in range at every tier', () => {
    for (const g of GALLERY_TILES) {
      for (const t of [1, 2, 3, 4, 5] as const) {
        for (const s of sliders(g.info, tilePageSettings(g, t))) {
          expect(s.min).toBeLessThanOrEqual(s.max);
          if (s.moves) {
            expect(s.value).toBeGreaterThanOrEqual(s.min);
            expect(s.value).toBeLessThanOrEqual(s.max);
          }
        }
      }
    }
  });
});

describe('a tile’s page', () => {
  it('opens with the tile’s settings at the tier mode’s tier', () => {
    expect(tilePageSettings(tile('bee-attack'), 2)).toMatchObject({ animal: 'bees', tier: 2 });
    expect(tilePageSettings(tile('eagle-attack--freeagle'), 1)).toMatchObject({
      animal: 'eagle',
      eagleVersion: 'freeagle',
      tier: 1,
    });
    expect(tilePageSettings(tile('trail-blocked--river'), 4)).toMatchObject({ version: 'river' });
  });

  it('TIER brings the tier’s version along (Lost Trail’s fog from Tier III)', () => {
    const lost = tile('lost-trail');
    const at1 = tilePageSettings(lost, 1);
    expect(at1.fog).toBe('off');
    expect(tileAtTier(lost, at1, 3)).toMatchObject({ fog: 'on', tier: 3 });
    expect(tileAtTier(lost, tileAtTier(lost, at1, 3), 2).fog).toBe('off');
  });

  it('MORE SETTINGS for everyone: no developer switches, no tile setting, no tier or hikers', () => {
    const bees = moreSettings(tile('bee-attack'), false).map((s) => s.id);
    expect(bees).not.toContain('hitboxes');
    expect(bees).not.toContain('animal');
    expect(bees).not.toContain('tier');
    expect(bees).not.toContain('hikers');
    // The Eagle's versions are tiles of their own: no picker on the bees' page.
    expect(bees).not.toContain('eagleVersion');
    expect(bees.length).toBeGreaterThan(0);
    // Tuning helpers (False Trail Signs' answers) are dev mode's too.
    expect(moreSettings(tile('false-trail-signs'), false).map((s) => s.id)).not.toContain(
      'answers',
    );
    for (const t of GALLERY_TILES) {
      for (const s of moreSettings(t, false)) expect(s.dev).toBeUndefined();
    }
  });

  it('dev mode adds the switches and the tile’s own setting (Woods Monster is a click away)', () => {
    const bees = moreSettings(tile('bee-attack'), true).map((s) => s.id);
    expect(bees).toEqual(expect.arrayContaining(['hitboxes', 'animal']));
    expect(bees).not.toContain('ideas');
    expect(bees).not.toContain('tier');
    expect(bees).not.toContain('hikers');
  });
});

describe('dev mode remembers a tile’s page', () => {
  it('nothing remembered: nothing on top of the tile’s settings', () => {
    const storage = memoryStorage();
    expect(readTileSettings(storage, 'dodge', 'eagle-attack--eagle')).toBeUndefined();
    const eagle = tile('eagle-attack--eagle');
    const s = tilePageSettings(eagle, 1, readTileSettings(storage, 'dodge', eagle.key));
    expect(s.animal).toBe('eagle');
  });

  it('kept per tile: a change on one tile stays on that tile', () => {
    const storage = memoryStorage();
    const bees = tile('bee-attack');
    const changed = { ...tilePageSettings(bees, 1), animal: 'monster' };
    writeTestingSettings(storage, 'dodge', changed, bees.key);
    expect(readTileSettings(storage, 'dodge', bees.key)?.animal).toBe('monster');
    expect(readTileSettings(storage, 'dodge', 'ant-attack')).toBeUndefined();
  });
});

describe('who plays', () => {
  it('the hikers picked on Who’s Playing?, each once, up to 4, in the party’s colors', () => {
    const party = galleryHikers(['mom', 'finn', 'mom', 'gdog', 'ellie', 'wyatt']);
    expect(party.map((h) => h.id)).toEqual(['mom', 'finn', 'gdog', 'ellie']);
    expect(party.map((h) => h.color)).toEqual(PARTY_COLORS.slice(0, 4));
    expect(galleryHikers(['finn'])).toHaveLength(1);
  });
});

describe('Who’s Playing?’s picks (52, section 1.1)', () => {
  it('a click picks, another unpicks and the rest renumber', () => {
    let picks: string[] = [];
    for (const id of ['finn', 'ellie', 'mom']) picks = togglePick(picks, id).picks;
    expect(picks).toEqual(['finn', 'ellie', 'mom']);
    picks = togglePick(picks, 'finn').picks;
    // Ellie plays 1 now.
    expect(picks).toEqual(['ellie', 'mom']);
  });

  it('a 5th click does nothing, and says so', () => {
    expect(MOST_HIKERS).toBe(4);
    const four = ['finn', 'ellie', 'mom', 'gdog'];
    expect(togglePick(four, 'wink')).toEqual({ picks: four, full: true });
    // Unpicking at 4 still works.
    expect(togglePick(four, 'mom')).toEqual({ picks: ['finn', 'ellie', 'gdog'], full: false });
  });

  it('the footer’s words', () => {
    expect(pickedWords([])).toBe('NOBODY PICKED YET');
    expect(pickedWords(['Finn', 'Ellie', 'Mom'])).toBe('3 PICKED: FINN · ELLIE · MOM');
  });
});

describe('the grid keeps its place (52, section 1.2)', () => {
  it('starts at ALL, the top, nothing focused, any tier', () => {
    expect(START_PLACE).toMatchObject({
      chip: 'all',
      scrollTop: 0,
      focusKey: null,
      creature: null,
    });
  });
});
