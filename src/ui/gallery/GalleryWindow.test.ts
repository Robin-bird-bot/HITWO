/**
 * The Gallery's window, drawn (48-hikers-games-and-gallery.md, section 10):
 * the tabs, the chips and grid with locked games, dev mode, a game's page
 * with its sliders, and the patches; and the menu's Gallery button opening it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { GALLERY_CHOICES, MENU_BUTTONS, menuStep } from '../menu/menuFlow';
import { MenuScreen } from '../menu/MenuScreen';
import { GALLERY_GAMES } from './gallery';
import { GalleryChooser } from './GalleryChooser';
import { GalleryWindow } from './GalleryWindow';
import { GamePage } from './GamePage';
import { MinigamesTab } from './MinigamesTab';
import { PatchesTab } from './PatchesTab';

const NOW = '2026-12-05T15:00:00.000Z';

function pass(metGames: string[] = []): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'gdog' },
    { now: NOW, rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, record: { ...made.pass.record, metGames } };
}

const count = (html: string, text: string) => html.split(text).length - 1;
const noop = () => undefined;

describe('the Gallery window', () => {
  it('opens on MINIGAMES, with PATCHES and ART beside it', () => {
    const html = renderToStaticMarkup(
      createElement(GalleryWindow, { pass: pass(), dev: false, onClose: noop }),
    );
    expect(html).toContain('GALLERY · WYATT');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>MINIGAMES/);
    expect(html).toContain('PATCHES');
    // Art isn't SOON any more (49, section 1.2).
    expect(html).not.toContain('coming soon');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*>ART</);
    // The tier mode, at the top.
    expect(html).toContain('aria-label="Tier"');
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
    expect(html).toContain('SEEN 0 / 55');
    expect(html).toMatch(/data-gallery-back="true"[^>]*>◀ BACK</);
  });
});

describe('the chooser (49, section 1.1)', () => {
  it('What Do You Want to See?, with Minigames, Patches and Art', () => {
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
    ]);
  });

  it('Gallery opens the chooser; a pick opens the Gallery; BACK returns', () => {
    expect(menuStep(null, 'gallery')).toBe('galleryPick');
    expect(menuStep('galleryPick', 'galleryTab')).toBe('gallery');
    expect(menuStep('gallery', 'back')).toBe('galleryPick');
    expect(menuStep('galleryPick', 'close')).toBeNull();
    expect(menuStep('gallery', 'close')).toBeNull();
    // The dev-only Minigame testing link goes straight to the Gallery.
    expect(menuStep(null, 'testing')).toBe('gallery');
  });
});

describe('the Minigames tab', () => {
  const tab = (p: TrailPass, dev: boolean, chip: 'all' | 'opportunity' = 'all') =>
    renderToStaticMarkup(
      createElement(MinigamesTab, {
        pass: p,
        dev,
        chip,
        tier: 1,
        onChip: noop,
        onPick: noop,
      }),
    );

  it('locked games are ??? ; met ones show their name', () => {
    const html = tab(pass(['snakeSlots']), false, 'opportunity');
    const opp = GALLERY_GAMES.filter((g) => g.category === 'opportunity');
    expect(count(html, 'data-locked="true"')).toBe(opp.length - 1);
    expect(html).toContain(`aria-label="${MINIGAME_BY_ID.get('snakeSlots')!.name}"`);
    expect(count(html, '>???<')).toBe(opp.length - 1);
    expect(html).not.toContain('DEV MODE');
  });

  it('shows the chips with their counts, the picked one pressed', () => {
    const html = tab(pass(), false, 'opportunity');
    expect(html).toMatch(/aria-pressed="false"[^>]*>ALL<b>\d+<\/b>/);
    expect(html).toMatch(/aria-pressed="true"[^>]*>OPPORTUNITIES<b>\d+<\/b>/);
  });

  it('dev mode: every game unlocked', () => {
    const html = tab(pass(), true, 'opportunity');
    expect(html).not.toContain('data-locked');
    expect(html).toContain('DEV MODE: EVERY GAME IS UNLOCKED');
  });
});

describe('a game’s page', () => {
  const page = (dev: boolean, tier: 1 | 2 | 3 | 4 | 5 = 2) =>
    renderToStaticMarkup(
      createElement(GamePage, {
        info: MINIGAME_BY_ID.get('rockClimb')!,
        pass: pass(['rockClimb']),
        dev,
        tier,
        onBack: noop,
        onPlay: noop,
      }),
    );

  it('the still, the name, How to play, Controls, TIER, the sliders, PLAY and RESET', () => {
    const html = page(false);
    expect(html).toContain('Rock Climb');
    expect(html).toContain('HOW TO PLAY');
    expect(html).toContain('CONTROLS');
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>II</);
    expect(count(html, 'type="range"')).toBeGreaterThan(0);
    // HOLDS drags; ARROW SPEED is the tier's.
    expect(html).toMatch(/type="range" min="8" max="16" step="1"[^>]*value="10"/);
    expect(html).toMatch(/type="range"[^>]*disabled=""[^>]*aria-label="ARROW SPEED"/);
    expect(html).toContain('▶ PLAY');
    // RESET waits until a slider moves.
    expect(html).toMatch(/disabled=""[^>]*>RESET</);
    // The pass's favorite and three more.
    expect(html).toContain('TIER II · GDOG');
    expect(html).not.toContain('MORE SETTINGS');
  });

  it('dev mode adds MORE SETTINGS', () => {
    const html = page(true);
    expect(html).toContain('MORE SETTINGS');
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
