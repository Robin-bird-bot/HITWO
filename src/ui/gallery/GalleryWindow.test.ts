/**
 * The Gallery, drawn (48-hikers-games-and-gallery.md, section 10;
 * 50-gallery-mode-fixes-and-new-looks.md, section 1): the window's tabs, the
 * chooser, the Minigame Gallery's mode (Who's Playing?, the window with no
 * tabs, its sections and tiles, a tile's page with its poster and MORE
 * SETTINGS), the patches, and the menu's Gallery button.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { lockOf } from '../../content/hikerLocks';
import { ROSTER } from '../../content/roster';
import { GALLERY_TILES, TILE_BY_KEY } from '../../minigames/galleryTiles';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { GALLERY_CHOICES, MENU_BUTTONS, menuStep } from '../menu/menuFlow';
import { MenuScreen } from '../menu/MenuScreen';
import { galleryHikers } from './gallery';
import { GalleryChooser } from './GalleryChooser';
import { GalleryMode } from './GalleryMode';
import { GalleryWindow } from './GalleryWindow';
import { GamePage } from './GamePage';
import { MinigameGrid } from './MinigameGrid';
import { MinigamesWindow } from './MinigamesWindow';
import { PatchesTab } from './PatchesTab';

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
  it('opens on PATCHES, with ART beside it, and no Minigames tab', () => {
    const html = renderToStaticMarkup(
      createElement(GalleryWindow, { pass: pass(), dev: false, onClose: noop }),
    );
    expect(html).toContain('GALLERY · WYATT');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>PATCHES/);
    expect(html).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*>ART</);
    expect(html).not.toContain('MINIGAMES');
    expect(html).not.toContain('coming soon');
    // No chooser behind it: no BACK.
    expect(html).not.toContain('data-gallery-back');
  });

  it('opens on the tab the chooser picked, with BACK in its corner', () => {
    const html = renderToStaticMarkup(
      createElement(GalleryWindow, {
        pass: pass(),
        dev: false,
        initialTab: 'art',
        onBack: noop,
        onClose: noop,
      }),
    );
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>ART</);
    expect(html).toContain('SEEN 0 / 70');
    expect(html).toMatch(/data-gallery-back="true"[^>]*>◀ BACK</);
  });
});

describe('the chooser (49, section 1.1)', () => {
  it('What Do You Want to See?, with Minigames, Patches, Art and Past Hikes', () => {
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
      ['Patches', '#7A5AA6'],
      ['Art', '#D99A2B'],
      ['Past Hikes', '#B5533C'],
    ]);
  });

  it('Gallery opens the chooser; Patches or Art opens the Gallery; BACK returns', () => {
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
    renderToStaticMarkup(createElement(GalleryMode, { pass: p, dev, onPicks: noop, onExit: noop }));

  it('opens on Who’s Playing?: pick 1 to 4, PLAY; no Team Builder, keys or locked hikers', () => {
    const html = mode(pass());
    expect(html).toContain('Who’s Playing?');
    expect(html).toContain('Pick 1 to 4 of your hikers.');
    expect(html).toMatch(/data-gallery-play="true"[^>]*>PLAY</);
    // Nobody picked yet: PLAY waits.
    expect(html).toMatch(/disabled=""[^>]*data-gallery-play/);
    expect(html).not.toContain('TEAM BUILDER');
    expect(html).not.toContain('data-keys');
    expect(html).not.toContain('SHOW LOCKED');
    expect(html).not.toContain('START HIKE');
    // Only the pass's open hikers: no padlocks, no WIP stamps.
    expect(html).not.toContain('data-lock="locked"');
    expect(html).not.toContain('data-lock="wip"');
    expect(html).toContain(`${OPEN.length} to pick from`);
  });

  it('remembers last time’s picks, keeping only hikers the pass can pick', () => {
    const p = pass();
    const html = mode({ ...p, record: { ...p.record, galleryHikers: ['mom', 'pearl', 'finn'] } });
    expect(html).not.toContain('aria-label="Hiker 1: empty"');
    expect(html).toContain('aria-label="Hiker 2: empty"');
    expect(html).not.toContain('aria-label="Hiker 3: empty"');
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
  });

  it('dev mode: every Locked hiker can play (WIP hikers still can’t)', () => {
    const html = mode(pass(), true);
    expect(html).not.toContain('data-lock="locked"');
    expect(html).not.toContain('data-lock="wip"');
    const dev = ROSTER.filter((h) => lockOf(h.id, [], true) === 'open').length;
    expect(html).toContain(`${dev} to pick from`);
  });
});

describe('the minigames window', () => {
  const win = (p: TrailPass, dev = false) =>
    renderToStaticMarkup(
      createElement(MinigamesWindow, {
        pass: p,
        dev,
        hikerIds: ['mom', 'finn'],
        onBack: noop,
        onExit: noop,
      }),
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

  it('the families under their headers', () => {
    const html = win(pass(), true);
    for (const label of ['DODGE', 'CROSSING', 'TRAILS', 'TRAIL BLOCKED']) {
      expect(html).toContain(`data-section="${label}"`);
    }
    expect(html.indexOf('data-section="DODGE"')).toBeLessThan(
      html.indexOf('data-section="TRAIL BLOCKED"'),
    );
    // A tile for every card and version.
    expect(count(html, 'data-tile=')).toBe(GALLERY_TILES.length);
  });
});

describe('the grid', () => {
  const grid = (p: TrailPass, dev: boolean, chip: 'all' | 'opportunity' | 'move' = 'all') =>
    renderToStaticMarkup(
      createElement(MinigameGrid, {
        record: p.record,
        dev,
        chip,
        tier: 1,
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
    expect(html).toContain('/posters/snake-slots.webp');
    expect(count(html, '>???<')).toBe(opp.length - 1);
    expect(html).not.toContain('DEV MODE');
  });

  it('a Dodge animal is its own tile, named like its card', () => {
    const html = grid(pass(['bee-attack', 'eagle-attack--toupee-eagle']), false, 'move');
    expect(html).toContain('aria-label="Bee Attack!"');
    expect(html).toContain('aria-label="Toupee Eagle Attack!"');
    expect(html).toContain('data-section="DODGE"');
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
    renderToStaticMarkup(
      createElement(GamePage, {
        tile: TILE_BY_KEY.get(key)!,
        hikerIds: ['mom', 'finn'],
        dev,
        tier,
        onBack: noop,
        onPlay: noop,
      }),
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

describe('the Patches tab', () => {
  it('earned patches are sewn on; the rest say how to earn them', () => {
    const html = renderToStaticMarkup(
      createElement(PatchesTab, { pass: { patches: ['firstHike'] } }),
    );
    expect(html).toContain('First Hike: earned');
    expect(html).toContain('✓ EARNED');
    expect(html).toContain('Reach a summit.');
    expect(count(html, 'data-outline="true"')).toBe(3);
    expect(html).toContain('1 OF 4 PATCHES EARNED');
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
