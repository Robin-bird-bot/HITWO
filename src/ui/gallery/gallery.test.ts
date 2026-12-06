/**
 * The Gallery's rules (48-hikers-games-and-gallery.md, section 10): locked and
 * unlocked games, the type chips, the tier mode, the sliders, RESET, dev
 * mode, and who plays.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { PARTY_COLORS } from '../../content/partyColors';
import { MINIGAME_BY_ID, MINIGAMES } from '../../minigames/catalog';
import { POPUPS } from '../../minigames/popups';
import { CATEGORIES, type MinigameInfo } from '../../minigames/types';
import {
  atTier,
  changed,
  chips,
  GALLERY_GAMES,
  GALLERY_TABS,
  gridGames,
  pageSettings,
  partyHikers,
  playHikerIds,
  resetSliders,
  setSlider,
  sliders,
  snap,
} from './gallery';

const info = (id: string): MinigameInfo => {
  const m = MINIGAME_BY_ID.get(id);
  if (!m) throw new Error(id);
  return m;
};
const sliderOf = (id: string, settings: Record<string, unknown>, bar: string) =>
  sliders(info(id), settings as never).find((s) => s.id === bar)!;

describe('the Gallery', () => {
  it('has MINIGAMES, PATCHES and ART along the top (Art is the poster wall now: 49, section 1.2)', () => {
    expect(GALLERY_TABS.map((t) => t.label)).toEqual(['MINIGAMES', 'PATCHES', 'ART']);
    expect(GALLERY_TABS.some((t) => t.soon)).toBe(false);
  });

  it('[5] across, a demo after [0.4 s]', () => {
    expect(BALANCE.ui.gallery).toEqual({ columns: 5, hoverSec: 0.4 });
  });
});

describe('locked and unlocked', () => {
  it('lists every playable game, each once', () => {
    expect(GALLERY_GAMES.length).toBe(MINIGAMES.filter((m) => m.status === 'ready').length);
    expect(new Set(GALLERY_GAMES.map((g) => g.id)).size).toBe(GALLERY_GAMES.length);
  });

  it('a game the pass has met is unlocked; the rest are locked', () => {
    const grid = gridGames('all', ['dodge', 'traildle'], false);
    const open = grid.filter((g) => g.unlocked).map((g) => g.info.id);
    expect(open.sort()).toEqual(['dodge', 'traildle']);
    expect(grid.filter((g) => !g.unlocked)).toHaveLength(GALLERY_GAMES.length - 2);
    // A new pass: everything locked.
    expect(gridGames('all', [], false).every((g) => !g.unlocked)).toBe(true);
  });

  it('dev mode shows every game, unlocked', () => {
    const grid = gridGames('all', [], true);
    expect(grid).toHaveLength(GALLERY_GAMES.length);
    expect(grid.every((g) => g.unlocked)).toBe(true);
  });
});

describe('sorting by type', () => {
  it('ALL, then each type with its count, in the chips’ order', () => {
    const row = chips();
    expect(row[0]).toEqual({ id: 'all', label: 'ALL', count: GALLERY_GAMES.length });
    expect(row.slice(1).map((c) => c.label)).toEqual(
      [
        'MOVEMENT',
        'PUZZLE',
        'MEMORY',
        'SEARCH',
        'REACTION',
        'RHYTHM',
        'LUCK',
        'OPPORTUNITIES',
      ].filter((_, i) => GALLERY_GAMES.some((g) => g.category === CATEGORIES[i]!.id)),
    );
    // The type counts add up to ALL.
    expect(row.slice(1).reduce((n, c) => n + c.count, 0)).toBe(GALLERY_GAMES.length);
  });

  it('a chip shows only its type, locked ones too', () => {
    for (const c of chips().slice(1)) {
      const grid = gridGames(c.id, [], false);
      expect(grid).toHaveLength(c.count);
      expect(grid.every((g) => g.info.category === c.id)).toBe(true);
    }
    const opp = gridGames('opportunity', ['snakeSlots'], false);
    expect(opp.find((g) => g.info.id === 'snakeSlots')?.unlocked).toBe(true);
    expect(gridGames('move', ['snakeSlots'], false).some((g) => g.unlocked)).toBe(false);
  });

  it('ALL keeps each type together', () => {
    const cats = gridGames('all', [], true).map((g) => g.info.category);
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

  it('every game’s sliders stay in range at every tier', () => {
    for (const g of GALLERY_GAMES) {
      for (const t of [1, 2, 3, 4, 5] as const) {
        for (const s of sliders(g, pageSettings(g, t))) {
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

describe('who plays', () => {
  it('the pass’s favorite and three more, in the party’s colors', () => {
    const ids = playHikerIds({
      dev: false,
      testing: ['finn'],
      favorite: 'gdog',
      pool: ['finn', 'ellie', 'mom', 'gdog', 'wyatt'],
    });
    expect(ids).toEqual(['gdog', 'finn', 'ellie', 'mom']);
    const party = partyHikers({ favorite: 'mom', record: { unlocked: [] } });
    expect(party).toHaveLength(4);
    expect(party[0]!.id).toBe('mom');
    expect(party.map((h) => h.color)).toEqual(PARTY_COLORS.slice(0, 4));
  });

  it('dev mode plays with the testing tab’s hikers', () => {
    expect(
      playHikerIds({
        dev: true,
        testing: ['wyatt', 'ellie'],
        favorite: 'gdog',
        pool: ['finn', 'gdog'],
      }),
    ).toEqual(['wyatt', 'ellie']);
  });
});
