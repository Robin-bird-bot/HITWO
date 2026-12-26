/**
 * The Gallery, drawn (48-hikers-games-and-gallery.md, section 10;
 * 50-gallery-mode-fixes-and-new-looks.md, section 1): the window's tabs, the
 * chooser, the Minigame Gallery's mode (Who's Playing?'s round portraits,
 * the window with no tabs, its sections and tiles, Dodge's one tile and its
 * CREATURE picker, a tile's page with its poster and MORE SETTINGS), the
 * stamps tab, and the menu's Gallery button.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lockOf } from '../../content/hikerLocks';
import { ROSTER } from '../../content/roster';
import { GALLERY_TILES, TILE_BY_KEY, WOODS_MONSTER_KEY } from '../../minigames/galleryTiles';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { GALLERY_CHOICES, MENU_BUTTONS, menuStep } from '../menu/menuFlow';
import { MenuScreen } from '../menu/MenuScreen';
import { DodgePage } from './DodgePage';
import { CREATURE_LOCKED, galleryHikers, GRID_TILES, START_PLACE } from './gallery';
import { GalleryChooser } from './GalleryChooser';
import { GalleryMode } from './GalleryMode';
import { GalleryWindow } from './GalleryWindow';
import { GamePage } from './GamePage';
import { MinigameGrid } from './MinigameGrid';
import { MinigamesWindow } from './MinigamesWindow';
import { triMarks } from '../../test/tri';

const NOW = '2026-12-05T15:00:00.000Z';

function pass(seenCards: string[] = [], metGames: string[] = []): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'gdog' },
    { now: NOW, rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, record: { ...made.pass.record, seenCards, metGames } };
}

const count = (html: string, text: string) => html.split(text).length - 1;
const noop = () => undefined;

describe('the Gallery window', () => {
  it('opens on STAMPS, with ART beside it, and no Minigames tab', () => {
    const html = renderToStaticMarkup(
      createElement(GalleryWindow, { pass: pass(), dev: false, onClose: noop }),
    );
    expect(html).toContain('GALLERY · WYATT');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>STAMPS/);
    // The pass's six slots in the bar (74, section 3.8).
    expect(html).toContain('ON YOUR PASS');
    expect(html).toContain('0 OF 6');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*>ART</);
    expect(html).not.toContain('MINIGAMES');
    expect(html).not.toContain('coming soon');
    // No chooser behind it: no BACK.
    expect(html).not.toContain('data-gallery-back');
  });

  it('opens on the tab the chooser picked, with BACK in its corner', () => {
    const html = triMarks(
      renderToStaticMarkup(
        createElement(GalleryWindow, {
          pass: pass(),
          dev: false,
          initialTab: 'art',
          onBack: noop,
          onClose: noop,
        }),
      ),
    );
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>ART</);
    expect(html).toContain('SEEN 0 / 103');
    expect(html).toMatch(/data-gallery-back="true"[^>]*>◀ BACK</);
  });
});

describe('the chooser (49, section 1.1)', () => {
  it('What Do You Want to See?, with Minigames, Stamps, Art and Past Hikes', () => {
    const html = renderToStaticMarkup(
      createElement(GalleryChooser, { passName: 'Wyatt', onPick: noop, onClose: noop }),
    );
    expect(html).toContain('GALLERY · WYATT');
    expect(html).toContain('What Do You Want to See?');
    for (const c of GALLERY_CHOICES) {
      expect(html).toContain(`data-gallery-pick="${c.id}"`);
      expect(html).toContain(c.line);
    }
    expect(GALLERY_CHOICES.map((c) => [c.name, c.color])).toEqual([
      ['Minigames', '#2E7D6B'],
      ['Stamps', '#7A5AA6'],
      ['Art', '#D99A2B'],
      ['Past Hikes', '#B5533C'],
    ]);
  });

  it('Gallery opens the chooser; Stamps or Art opens the Gallery; BACK returns', () => {
    expect(menuStep(null, 'gallery')).toBe('galleryPick');
    expect(menuStep('galleryPick', 'galleryTab')).toBe('gallery');
    expect(menuStep('gallery', 'back')).toBe('galleryPick');
    expect(menuStep('galleryPick', 'close')).toBeNull();
    expect(menuStep('gallery', 'close')).toBeNull();
    // Past Hikes (51, section 1.3): its own window, and BACK to the chooser.
    expect(menuStep('galleryPick', 'pastHikes')).toBe('pastHikes');
    expect(menuStep('pastHikes', 'back')).toBe('galleryPick');
    expect(menuStep('pastHikes', 'close')).toBeNull();
    expect(menuStep('modes', 'pastHikes')).toBe('modes');
  });
});

describe('the Minigame Gallery’s mode (50, section 1.1)', () => {
  const OPEN = ROSTER.filter((h) => lockOf(h.id, [], false) === 'open').map((h) => h.id);
  const mode = (p: TrailPass, dev = false) =>
    triMarks(
      renderToStaticMarkup(
        createElement(GalleryMode, { pass: p, dev, onPicks: noop, onExit: noop }),
      ),
    );

  it('opens on Who’s Playing? (52, section 1.1): round faces of the open hikers, PLAY waits', () => {
    const html = mode(pass());
    expect(html).toContain('MINIGAMES · WYATT');
    expect(html).toContain('Who’s Playing?');
    expect(html).toContain('Pick 1 to 4 of your hikers. They play in the order you pick them.');
    expect(html).toMatch(/data-gallery-play="true"[^>]*>PLAY ▶</);
    expect(html).toMatch(/>◀ Back</);
    // Nobody picked yet: PLAY waits.
    expect(html).toMatch(/disabled=""[^>]*data-gallery-play/);
    expect(html).toContain('NOBODY PICKED YET');
    // No traits, sorting, cards, keys or Team Builder.
    for (const gone of ['TEAM BUILDER', 'data-keys', 'SHOW LOCKED', 'START HIKE', 'ORDER']) {
      expect(html).not.toContain(gone);
    }
    // Only the pass's open hikers, in roster order: no padlocks, no WIP stamps.
    expect(html).not.toContain('data-lock=');
    const ids = [...html.matchAll(/data-hiker="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(OPEN);
    // One tab stop, on the first face.
    expect(count(html, 'tabindex="0"')).toBe(1);
  });

  it('remembers last time’s picks in order, keeping only hikers the pass can pick', () => {
    const p = pass();
    const html = mode({ ...p, record: { ...p.record, galleryHikers: ['mom', 'duke', 'finn'] } });
    // Duke is Locked (55 §12: Pearl is open from the start now).
    expect(OPEN).not.toContain('duke');
    expect(count(html, 'data-picked="true"')).toBe(2);
    expect(html).toContain('aria-label="Mom, plays 1"');
    expect(html).toContain('aria-label="Finn, plays 2"');
    expect(html).toContain('2 PICKED: MOM · FINN');
    expect(html).not.toMatch(/disabled=""[^>]*data-gallery-play/);
    // Nobody hikes: no starting trait to pick.
    expect(html).not.toContain('PICK A STARTING TRAIT');
  });

  it('the menu’s background isn’t there: no map, in the pick or the window', () => {
    const menu = renderToStaticMarkup(
      createElement(MenuScreen, {
        pass: pass(),
        intro: false,
        onContinue: noop,
        onNewHike: noop,
        onSwitchPass: noop,
      }),
    );
    expect(menu).toContain('data-menu-map');
    expect(mode(pass())).not.toContain('data-menu-map');
    const games = renderToStaticMarkup(
      createElement(GalleryMode, {
        pass: { ...pass(), record: { ...pass().record, galleryHikers: ['mom'] } },
        dev: false,
        start: 'games',
        onPicks: noop,
        onExit: noop,
      }),
    );
    expect(games).toContain('MINIGAME GALLERY');
    expect(games).not.toContain('data-menu-map');
    // Brought in by a friend's game with nobody picked: the picking, not a list with no one in it.
    const nobody = renderToStaticMarkup(
      createElement(GalleryMode, {
        pass: pass(),
        dev: false,
        start: 'games',
        onPicks: noop,
        onExit: noop,
      }),
    );
    expect(nobody).toContain('Who’s Playing?');
    expect(nobody).not.toContain('data-tile=');
  });

  it('dev mode: every Locked hiker can play (WIP hikers still can’t)', () => {
    const html = mode(pass(), true);
    expect(html).not.toContain('data-lock=');
    const dev = ROSTER.filter((h) => lockOf(h.id, [], true) === 'open').length;
    expect(count(html, 'data-hiker=')).toBe(dev);
    expect(dev).toBeGreaterThan(OPEN.length);
  });
});

describe('the minigames window', () => {
  const win = (p: TrailPass, dev = false, place = START_PLACE) =>
    triMarks(
      renderToStaticMarkup(
        createElement(MinigamesWindow, {
          pass: p,
          dev,
          hikerIds: ['mom', 'finn'],
          place,
          onPlace: noop,
          onBack: noop,
          onExit: noop,
        }),
      ),
    );

  it('its own thing: no tabs; BACK, EXIT, the chips and the tier mode', () => {
    const html = win(pass());
    expect(html).toContain('MINIGAME GALLERY · WYATT');
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain('PATCHES');
    expect(html).toMatch(/data-gallery-back="true"[^>]*>◀ BACK</);
    expect(html).toMatch(/data-gallery-exit="true"[^>]*>EXIT</);
    expect(html).toContain('aria-label="Tier"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>ALL<b>\d+<\/b>/);
  });

  it('comes back where it was: the chip and the tier mode (52, section 1.2)', () => {
    const html = win(pass(), true, { ...START_PLACE, chip: 'dodge', tier: 4 });
    expect(html).toMatch(/aria-pressed="true"[^>]*>DODGE<b>14<\/b>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>ALL</);
    expect(count(html, 'data-tile=')).toBe(14);
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>IV</);
  });

  it('the families under their headers; Dodge is one tile, its versions in its chip', () => {
    const html = win(pass(), true);
    for (const label of ['CROSSING', 'TRAILS', 'TRAIL BLOCKED']) {
      expect(html).toContain(`data-section="${label}"`);
    }
    expect(html).not.toContain('data-section="DODGE"');
    expect(html).toContain('data-tile="game:dodge"');
    expect(html).not.toContain('aria-label="Bee Attack!"');
    // A tile for every card and version but Dodge's.
    const main = GRID_TILES.filter((t) => t.family !== 'dodge');
    expect(count(html, 'data-tile=')).toBe(main.length);
    expect(html).toMatch(/aria-pressed="false"[^>]*>DODGE<b>14<\/b>/);
  });
});

describe('the grid', () => {
  const grid = (
    p: TrailPass,
    dev: boolean,
    chip: 'all' | 'opportunity' | 'move' | 'dodge' = 'all',
    creature: string | null = null,
  ) =>
    renderToStaticMarkup(
      createElement(MinigameGrid, {
        record: p.record,
        dev,
        chip,
        tier: 1,
        creature,
        // Who's Playing? always has 1 to 4.
        hikers: galleryHikers(['mom', 'finn']),
        gridPx: 1440,
        onChip: noop,
        onPick: noop,
      }),
    );

  it('locked tiles are ???; seen ones show their name and poster', () => {
    const html = grid(pass(['snake-slots']), false, 'opportunity');
    const opp = GALLERY_TILES.filter((g) => g.category === 'opportunity');
    expect(count(html, 'data-locked="true"')).toBe(opp.length - 1);
    expect(html).toContain('aria-label="Snake Slots"');
    // The tiles draw the thumbs (71-phone-select-and-audit.md, section 2).
    expect(html).toContain('/posters/thumb/snake-slots.webp');
    expect(count(html, '>???<')).toBe(opp.length - 1);
    expect(html).not.toContain('DEV MODE');
  });

  it('Movement has one Dodge tile, open once any Dodge card is seen (52, section 1.3)', () => {
    const none = grid(pass(), false, 'move');
    expect(none).toMatch(/data-locked="true" data-tile="game:dodge"/);
    const html = grid(pass(['eagle-attack--toupee-eagle']), false, 'move');
    expect(html).toContain('aria-label="Dodge"');
    expect(html).not.toContain('aria-label="Toupee Eagle Attack!"');
    expect(html).not.toContain('data-section="DODGE"');
    // Its poster is the last creature picked, else the first one met (Bee Attack! in dev mode).
    expect(html).toContain('/posters/thumb/eagle-attack--toupee-eagle.webp');
    expect(grid(pass(), true, 'move')).toContain('/posters/thumb/bee-attack.webp');
    expect(grid(pass(['snowgirl-attack']), false, 'move', 'snowgirl')).toContain(
      '/posters/thumb/snowgirl-attack.webp',
    );
  });

  it('the DODGE chip: every creature named like its card, then the Woods Monster', () => {
    const html = grid(pass(['bee-attack', 'eagle-attack--toupee-eagle']), false, 'dodge');
    expect(html).toContain('aria-label="Bee Attack!"');
    expect(html).toContain('aria-label="Toupee Eagle Attack!"');
    expect(html).toContain('aria-label="Woods Monster"');
    expect(html).not.toContain('data-tile="game:dodge"');
    expect(count(html, 'data-tile=')).toBe(14);
    expect(html.indexOf('Bee Attack!')).toBeLessThan(html.indexOf('Woods Monster'));
    // No poster yet: his head on cream.
    expect(html).toContain('data-head-poster="true"');
    expect(html).toContain('solid-red/');
  });

  it('a pass from before seenCards: a game it met opens all its tiles', () => {
    const html = grid(pass([], ['crossing']), false, 'move');
    for (const name of ['Traffic Crossing', 'River Crossing', 'Critter Crossing']) {
      expect(html).toContain(`aria-label="${name}"`);
    }
  });

  it('dev mode: every tile unlocked', () => {
    const html = grid(pass(), true, 'opportunity');
    expect(html).not.toContain('data-locked');
    expect(html).toContain('DEV MODE: EVERY GAME IS UNLOCKED');
  });
});

describe('a tile’s page', () => {
  const page = (key: string, dev: boolean, tier: 1 | 2 | 3 | 4 | 5 = 2) =>
    triMarks(
      renderToStaticMarkup(
        createElement(GamePage, {
          tile: TILE_BY_KEY.get(key)!,
          hikerIds: ['mom', 'finn'],
          dev,
          tier,
          onBack: noop,
          onPlay: noop,
        }),
      ),
    );

  it('the still and the poster, the name, How to play, Controls, TIER, the sliders, PLAY and RESET', () => {
    const html = page('rock-climb', false);
    expect(html).toContain('Rock Climb');
    expect(html).toMatch(/data-page-poster="true"/);
    expect(html).toContain('HOW TO PLAY');
    expect(html).toContain('CONTROLS');
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>II</);
    // HOLDS drags; ARROW SPEED is the tier's.
    expect(html).toMatch(/type="range" min="8" max="16" step="1"[^>]*value="10"/);
    expect(html).toMatch(/type="range"[^>]*disabled=""[^>]*aria-label="ARROW SPEED"/);
    expect(html).toContain('▶ PLAY');
    expect(html).toMatch(/disabled=""[^>]*>RESET</);
    // The picked hikers.
    expect(html).toContain('TIER II · MOM, FINN');
  });

  it('a version’s page shows its name and its poster', () => {
    const html = page('crossing--river', false);
    expect(html).toContain('River Crossing');
    expect(html).toContain('/posters/crossing--river.webp');
  });

  it('MORE SETTINGS for everyone, without the developer switches or PACKS', () => {
    const html = page('bee-attack', false);
    expect(html).toContain('MORE SETTINGS');
    expect(html).not.toContain('Show hitboxes');
    expect(html).not.toContain('Include Claude’s ideas');
    expect(html).not.toContain('PACKS');
    expect(html).not.toMatch(/>ANIMAL</i);
  });

  it('dev mode with nothing remembered plays the tile’s own variation (the Eagle, not bees)', () => {
    const html = page('eagle-attack--eagle', true);
    expect(html).toContain('Eagle Attack!');
    expect(html).not.toContain('Dodge the bees');
  });

  it('dev mode adds the switches, the tile’s setting and PACKS', () => {
    const html = page('bee-attack', true);
    expect(html).toContain('MORE SETTINGS');
    expect(html).toMatch(/SHOW HITBOXES|Show hitboxes/);
    expect(html).toContain('PACKS');
  });
});

describe('Dodge’s page (52, section 1.3)', () => {
  const dodge = (seenCards: string[], creature: string | null, dev = false) =>
    renderToStaticMarkup(
      createElement(DodgePage, {
        record: { seenCards, metGames: [] },
        creature,
        onCreature: noop,
        hikerIds: ['mom'],
        dev,
        tier: 2,
        onBack: noop,
        onPlay: noop,
      }),
    );

  it('the CREATURE picker: a head and name each; unmet ones locked, with the words', () => {
    const html = dodge(['bee-attack', 'bear-attack'], null);
    expect(html).toContain('>CREATURE<');
    expect(count(html, 'data-creature=')).toBe(14);
    expect(count(html, 'role="radio" class=')).toBeGreaterThanOrEqual(14);
    // Bees, Bear and the Woods Monster are open.
    expect(count(html, 'data-locked="true"')).toBe(11);
    expect(html).toMatch(/aria-checked="true"[^>]*data-creature="bees"/);
    expect(html).toMatch(/data-creature="bobcat" data-locked="true" title="([^"]+)"/);
    expect(html).toContain(`title="${CREATURE_LOCKED.replace(/'/g, '&#x27;')}"`);
    // The page is the creature's: its card's name and poster.
    expect(html).toContain('Bee Attack!');
    expect(html).toContain('/posters/bee-attack.webp');
  });

  it('the picked creature’s page, and its tier', () => {
    const html = dodge(['eagle-attack--freeagle'], 'freeagle');
    expect(html).toMatch(/aria-checked="true"[^>]*data-creature="freeagle"/);
    expect(html).toContain('/posters/eagle-attack--freeagle.webp');
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>II</);
  });

  it('the Woods Monster’s page shows his head; dev mode opens every creature', () => {
    const html = dodge([], 'monster', true);
    expect(html).not.toContain('data-locked');
    expect(html).toContain('Woods Monster');
    expect(TILE_BY_KEY.get(WOODS_MONSTER_KEY)!.settings).toEqual({ animal: 'monster' });
    expect(html).toMatch(/data-page-poster="true"[\s\S]*solid-red\//);
  });
});

describe('the Stamps tab (74, section 3.8)', () => {
  it('shows all 26, the count and no collect button on a new pass', () => {
    const html = triMarks(
      renderToStaticMarkup(
        createElement(GalleryWindow, { pass: pass(), dev: false, onClose: noop }),
      ),
    );
    expect(count(html, 'data-stamp-tile=')).toBe(26);
    expect(html).toContain('0 OF 26 EARNED');
    expect(html).not.toContain('COLLECT ALL');
    expect(html).toContain('NOT EARNED YET');
  });

  it('earned tiers wait with a dot on the chooser and COLLECT ALL in the tab', () => {
    const p = pass();
    const earned: TrailPass = {
      ...p,
      stamps: {
        ...p.stamps,
        tier: { challenger: 2 },
        counts: { challenger: 5 },
        uncollected: ['challenger:1', 'challenger:2'],
      },
    };
    const html = triMarks(
      renderToStaticMarkup(
        createElement(GalleryWindow, { pass: earned, dev: false, onClose: noop }),
      ),
    );
    expect(html).toContain('1 OF 26 EARNED');
    expect(html).toContain('COLLECT ALL · 2');
    const chooser = renderToStaticMarkup(
      createElement(GalleryChooser, {
        passName: 'Wyatt',
        dots: { stamps: true },
        onPick: noop,
        onClose: noop,
      }),
    );
    expect(count(chooser, 'data-gallery-dot')).toBe(1);
  });
});

describe('the menu', () => {
  it('Gallery isn’t SOON any more, and opens the chooser', () => {
    expect(MENU_BUTTONS.find((b) => b.id === 'gallery')).not.toHaveProperty('soon');
    expect(menuStep(null, 'gallery')).toBe('galleryPick');
    const html = renderToStaticMarkup(
      createElement(MenuScreen, {
        pass: pass(),
        intro: false,
        onContinue: noop,
        onNewHike: noop,
        onSwitchPass: noop,
      }),
    );
    expect(html).toContain('aria-label="Gallery"');
    expect(html).not.toContain('Gallery: coming soon');
  });
});
