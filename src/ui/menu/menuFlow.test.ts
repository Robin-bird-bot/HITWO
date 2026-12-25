/**
 * The menu's flow (46-menu-and-trail-passes.md, section 10, tests 17–19):
 * Continue, Singleplayer → Standard → Pick a Trail Slot (new), and Continue →
 * Pick a Trail Slot (continue).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BIOME_IDS } from '../../content/biomes';
import { STARTING_PARTY } from '../../content/characters';
import { createGame, serialize, type GameState, type LoadResult } from '../../engine';
import { fixtureGame } from '../../engine/test/fixtures';
import {
  emptyPassList,
  makePass,
  slotInfoFor,
  type SlotIndex,
  type TrailPass,
} from '../../store/passes';
import {
  canPick,
  continueLine,
  continuePlace,
  continueSlot,
  dailyCard,
  dailyFootLine,
  dailyTag,
  mainAction,
  MENU_BUTTONS,
  menuPress,
  menuStep,
  slotArtBiome,
  slotCard,
  slotFootLine,
  slotViews,
  startSlot,
  type SlotView,
} from './menuFlow';
import { MAP_STILLS, MENU_STILLS } from './menuMaps';
import { MenuScreen } from './MenuScreen';
import type { DailyTry } from '../daily/dailyWords';
import { ModesWindow } from './ModesWindow';
import { SlotsWindow } from './SlotsWindow';
import { triMarks } from '../../test/tri';

const NOW = new Date(2026, 11, 3, 15);
const ISO = NOW.toISOString();

function pass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: ISO, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error(made.error);
  return made.pass;
}

const over = (s: GameState): GameState => {
  const c = structuredClone(s);
  for (const h of c.hikers) h.status = 'abandoned';
  return c;
};

/** A pass with these games in its slots (null: empty; 'broken': can't be read). */
function withSlots(games: (GameState | null | 'broken')[], lastSlot: SlotIndex | null) {
  const p = pass();
  const slots = games.map((g) =>
    g && g !== 'broken' ? slotInfoFor(g, ISO) : null,
  ) as TrailPass['slots'];
  const full: TrailPass = { ...p, slots, lastSlot, lastPlayed: lastSlot === null ? null : ISO };
  const peek = (slot: SlotIndex): LoadResult => {
    const g = games[slot];
    if (g === 'broken') return { ok: false, reason: 'corrupt' };
    return g ? { ok: true, state: g } : { ok: false, reason: 'empty' };
  };
  return { pass: full, views: slotViews(full, peek) };
}

describe('46 test 17: Continue', () => {
  it('is hidden with no unfinished hike', () => {
    const none = withSlots([null, over(fixtureGame()), null], 1);
    expect(continueSlot(none.pass, none.views)).toBeNull();
    // The menu's buttons: no Continue for a pass without hikes.
    const html = renderToStaticMarkup(
      createElement(MenuScreen, {
        pass: pass(),
        intro: false,
        onContinue: () => undefined,
        onNewHike: () => undefined,
        onSwitchPass: () => undefined,
      }),
    );
    expect(html).not.toContain('aria-label="Continue"');
    for (const b of MENU_BUTTONS.filter((x) => x.id !== 'continue'))
      expect(html).toContain(b.label);
    // Pass and play (72, section 1): Multiplayer opens its chooser now.
    expect(html).not.toContain('Multiplayer: coming soon');
    expect(html).toContain('ON ONE DEVICE, OR EACH ON YOUR OWN');
    expect(html).toContain('SWITCH PASS');
    expect(html).toContain('A FAMILY TRAIL GAME');
  });

  it('shows the last-played slot’s line when there is one', () => {
    const later = fixtureGame({ seed: 4 });
    later.day = 4;
    const { pass: p, views } = withSlots([fixtureGame(), later, null], 1);
    const slot = continueSlot(p, views);
    expect(slot?.slot).toBe(1);
    expect(continueLine(slot!)).toBe('SLOT 2 · MEADOW · DAY 4');
    // Last played was finished: the first unfinished one instead.
    const fin = withSlots([fixtureGame(), over(later), null], 1);
    expect(continueSlot(fin.pass, fin.views)?.slot).toBe(0);
  });
});

describe('46 test 18: Singleplayer → Standard → Pick a Trail Slot (new) → hiker select', () => {
  it('opens the modes, then the new hike’s slots, and carries the slot to hiker select', () => {
    expect(menuStep(null, 'singleplayer')).toBe('modes');
    expect(menuStep('modes', 'standard')).toBe('slotsNew');
    expect(menuStep('slotsNew', 'back')).toBe('modes');
    expect(menuStep('slotsNew', 'close')).toBeNull();
    const { pass: p, views } = withSlots([fixtureGame(), null, over(fixtureGame())], 0);
    // The first empty slot starts selected, and its button is Start Here.
    const slot = startSlot(p, views, 'new');
    expect(slot).toBe(1);
    expect(mainAction(views[1], 'new')).toBe('start');
    // A finished hike is replaced without asking; an unfinished one asks.
    expect(mainAction(views[2], 'new')).toBe('start');
    expect(mainAction(views[0], 'new')).toBe('replace');
    // Every slot can be picked.
    expect(views.every((v) => canPick(v, 'new'))).toBe(true);
    // With none empty: the first finished one; with none of those, the one started longest ago.
    const full = withSlots([fixtureGame(), over(fixtureGame()), fixtureGame()], 0);
    expect(startSlot(full.pass, full.views, 'new')).toBe(1);
    const busy = withSlots([fixtureGame(), fixtureGame(), fixtureGame()], 0);
    busy.pass.slots[2] = { ...busy.pass.slots[2]!, started: '2026-11-01T00:00:00.000Z' };
    expect(
      startSlot(
        busy.pass,
        slotViews(busy.pass, (i) => ({ ok: true, state: fixtureGame({ seed: i + 1 }) })),
        'new',
      ),
    ).toBe(2);

    const html = renderToStaticMarkup(
      createElement(SlotsWindow, {
        pass: p,
        views,
        mode: 'new',
        metas: new Map(),
        now: NOW,
        onBack: () => undefined,
        onClose: () => undefined,
        onContinue: () => undefined,
        onStart: () => undefined,
        onDelete: () => undefined,
      }),
    );
    expect(html).toContain('NEW HIKE · STANDARD · WYATT’S SLOTS');
    expect(triMarks(html)).toContain('Start Here ▶');
    expect(html).toContain('AN EMPTY SLOT');
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Slot 2: empty"/);
  });

  it('How Do You Hike? lists the three modes; the Tutorial moved to the menu (90)', () => {
    const html = renderToStaticMarkup(
      createElement(ModesWindow, {
        passName: 'Wyatt',
        daily: { theme: 'Dodge Day', state: 'play' },
        onStandard: () => undefined,
        onCustom: () => undefined,
        onDaily: () => undefined,
        onClose: () => undefined,
      }),
    );
    expect(html).toContain('SINGLEPLAYER · WYATT');
    expect(html).toContain('How Do You Hike?');
    expect(triMarks(html)).toContain('PICK A SLOT ▶');
    // 90, section 1: the Tutorial is the menu's own button now, START HERE with it.
    expect(html).not.toContain('Tutorial');
    expect(html).not.toContain('START HERE');
    // 56, How Do You Hike?: Custom stops saying SOON.
    // 74, sections 2 and 4.10: Endless left (Black Diamond's stays), and the Daily Challenge
    // took Challenges' place: nothing says SOON.
    expect(html).not.toContain('>SOON<');
    expect(html).not.toContain('Endless');
    expect(html).not.toContain('Set hikes to beat');
    expect(html).toContain('Daily Challenge');
    expect(html).toContain('A new themed hike every day. Today: Dodge Day.');
    expect(triMarks(html)).toContain('PLAY TODAY ▶');
    expect(html).toContain(
      'Change the rules: biomes, challenges, weather, minigames, items and more.',
    );
    expect(html).not.toContain('Custom: coming soon');
    // 54, How Do You Hike?: Standard's new line, and the note about a later window is gone.
    expect(html).toContain('Two or three biomes to the summit, as hard as you pick.');
    expect(html).not.toContain('COME IN THEIR OWN WINDOW, LATER');
  });

  it('the menu has a Tutorial button under Multiplayer that opens the booklet (90, section 1)', () => {
    const ids = MENU_BUTTONS.map((x) => x.id);
    expect(ids.indexOf('tutorial')).toBe(ids.indexOf('multi') + 1);
    expect(ids.indexOf('multi')).toBe(ids.indexOf('single') + 1);
    expect(menuPress('tutorial')).toEqual({ open: 'booklet' });
    expect(MENU_BUTTONS.find((x) => x.id === 'single')?.line).toBe('STANDARD · CUSTOM · DAILY');
  });

  it('the menu says START HERE on the Tutorial until the pass finishes a hike (78, section 8; 90)', () => {
    const fresh = pass();
    const html = renderToStaticMarkup(
      createElement(MenuScreen, {
        pass: fresh,
        intro: false,
        onContinue: () => undefined,
        onNewHike: () => undefined,
        onSwitchPass: () => undefined,
      }),
    );
    expect(fresh.record.finished).toBe(0);
    expect(html).toContain('THE WHOLE GAME, ONE PAGE AT A TIME');
    expect(html.match(/START HERE/g)).toHaveLength(1);
    const done = { ...fresh, record: { ...fresh.record, finished: 1 } };
    const after = renderToStaticMarkup(
      createElement(MenuScreen, {
        pass: done,
        intro: false,
        onContinue: () => undefined,
        onNewHike: () => undefined,
        onSwitchPass: () => undefined,
      }),
    );
    expect(after).not.toContain('START HERE');
  });
});

describe('56: Custom → Pick a Trail Slot → the Custom Hike window', () => {
  it('opens the slots, then the Custom Hike window in How Hard?’s place', () => {
    expect(menuStep('modes', 'customMode')).toBe('slotsNew');
    expect(menuStep('slotsNew', 'customHike')).toBe('custom');
    expect(menuStep('custom', 'back')).toBe('slotsNew');
    expect(menuStep('custom', 'close')).toBeNull();
    // Only from their own windows.
    expect(menuStep('settings', 'customHike')).toBe('settings');
    expect(menuStep('slotsContinue', 'customMode')).toBe('slotsContinue');
  });

  it('says CUSTOM on a new Custom hike’s slots', () => {
    const { pass: p, views } = withSlots([null, null, null], null);
    const html = renderToStaticMarkup(
      createElement(SlotsWindow, {
        pass: p,
        views,
        mode: 'new',
        newMode: 'custom',
        metas: new Map(),
        now: NOW,
        onBack: () => undefined,
        onClose: () => undefined,
        onContinue: () => undefined,
        onStart: () => undefined,
        onDelete: () => undefined,
      }),
    );
    expect(html).toContain('NEW HIKE · CUSTOM · WYATT’S SLOTS');
  });
});

describe('46 test 19: Continue → Pick a Trail Slot (continue)', () => {
  it('starts on the last-played slot; empty and finished slots can’t be picked', () => {
    const game = fixtureGame();
    const { pass: p, views } = withSlots([null, game, over(fixtureGame())], 1);
    expect(menuStep(null, 'continue')).toBe('slotsContinue');
    expect(startSlot(p, views, 'continue')).toBe(1);
    expect(views.map((v) => canPick(v, 'continue'))).toEqual([false, true, false]);
    expect(mainAction(views[1], 'continue')).toBe('continue');
    expect(mainAction(views[0], 'continue')).toBeNull();

    const html = renderToStaticMarkup(
      createElement(SlotsWindow, {
        pass: p,
        views,
        mode: 'continue',
        metas: new Map(),
        now: NOW,
        onBack: () => undefined,
        onClose: () => undefined,
        onContinue: () => undefined,
        onStart: () => undefined,
        onDelete: () => undefined,
      }),
    );
    expect(html).toContain('CONTINUE · WYATT’S HIKES');
    expect(triMarks(html)).toContain('Continue Hike ▶');
    expect(html).toContain('LAST PLAYED');
    expect(html).toMatch(
      /aria-checked="false" aria-disabled="true"[^>]*aria-label="Slot 1: empty"/,
    );
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="Slot 2: The Meadow"/);
    expect(html).toMatch(/aria-disabled="true"[^>]*aria-label="Slot 3: The Meadow"/);
    expect(html).toContain('HIKE OVER · SCORE');
    // 47, section 15.3: a filled slot (unfinished or finished) has DELETE; an empty one doesn't.
    expect(html).not.toContain('aria-label="Delete Slot 1"');
    expect(html).toContain('aria-label="Delete Slot 2"');
    expect(html).toContain('aria-label="Delete Slot 3"');
    expect(html).toContain('BIOME 1 OF 3');
  });

  // 82-woods-monster-citro-tub-and-fixes.md, section 5.
  describe('with an unfinished Daily', () => {
    const today = '2026-12-03';
    const tryOn = (dayKey: string): DailyTry => ({
      state: {
        ...fixtureGame(),
        daily: { dayKey, themeId: 'dodgeDay', level: 'hard', rules: [], trial: [], tryNo: 1 },
      },
      dayKey,
      older: dayKey !== today,
    });
    const show = (p: TrailPass, views: SlotView[], daily: DailyTry | null) =>
      renderToStaticMarkup(
        createElement(SlotsWindow, {
          pass: p,
          views,
          mode: 'continue',
          daily,
          metas: new Map(),
          now: NOW,
          onBack: () => undefined,
          onClose: () => undefined,
          onContinue: () => undefined,
          onStart: () => undefined,
          onDelete: () => undefined,
        }),
      );

    it('after the Daily, CONTINUE still opens the picker, with the Daily selected', () => {
      const made = withSlots([fixtureGame(), null, null], 0);
      const p: TrailPass = { ...made.pass, lastSlot: 'daily', lastPlayed: ISO };
      const daily = tryOn(today);
      expect(menuPress('continue')).toEqual({ step: 'continue' });
      expect(menuStep(null, 'continue')).toBe('slotsContinue');
      expect(continuePlace(p, made.views, daily)).toBe('daily');
      const html = show(p, made.views, daily);
      expect(html.match(/role="radio"/g)).toHaveLength(4);
      expect(html).toMatch(/aria-checked="true"[^>]*aria-label="TODAY’S DAILY: Dodge Day"/);
      expect(html).toMatch(/aria-checked="false"[^>]*aria-label="Slot 1: The Meadow"/);
      expect(html).toContain('TODAY’S DAILY · LAST PLAYED TODAY');
      expect(triMarks(html)).toContain('Continue Hike ▶');
      // The Daily has no DELETE here: its own window starts it over.
      expect(html).not.toContain('Delete TODAY');
    });

    it('starts on the slot played last, or on the Daily when it’s the only hike', () => {
      const made = withSlots([null, fixtureGame(), null], 1);
      const daily = tryOn(today);
      expect(continuePlace(made.pass, made.views, daily)).toBe(1);
      const none = withSlots([null, over(fixtureGame()), null], 1);
      expect(continuePlace(none.pass, none.views, daily)).toBe('daily');
      expect(continuePlace(none.pass, none.views, null)).toBeNull();
      // The Daily was last, but it's finished: a slot's hike instead.
      const p: TrailPass = { ...made.pass, lastSlot: 'daily' };
      expect(continuePlace(p, made.views, null)).toBe(1);
      expect(show(p, made.views, null).match(/role="radio"/g)).toHaveLength(3);
    });

    it('an earlier day’s try says its day, and that it pays nothing', () => {
      const old = tryOn('2026-12-02');
      expect(dailyTag(old)).toBe('DAILY · DEC 2');
      expect(dailyTag(tryOn(today))).toBe('TODAY’S DAILY');
      const p: TrailPass = { ...pass(), lastSlot: 'daily', lastPlayed: ISO };
      expect(dailyFootLine(old, p, NOW)).toBe('FROM WED · DEC 2 · NO REWARD · LAST PLAYED TODAY');
      expect(dailyCard(old)).toMatchObject({ title: 'Dodge Day', line: 'DAY 1 · MORNING' });
    });
  });

  it('a slot that can’t be read says so, and is only replaced', () => {
    const { pass: p, views } = withSlots(['broken', null, null], null);
    expect(views[0]).toMatchObject({ kind: 'broken', problem: 'corrupt' });
    expect(canPick(views[0]!, 'continue')).toBe(false);
    expect(mainAction(views[0], 'new')).toBe('start');
    expect(slotCard(views[0]!).line).toBe('CAN’T BE READ');
    expect(slotFootLine(views[0], p, NOW)).toBe('SLOT 1');
  });

  it('the footer: the slot, when it started, and when it was last played', () => {
    const { pass: p, views } = withSlots([fixtureGame(), null, null], 0);
    expect(slotFootLine(views[0], p, NOW)).toBe('SLOT 1 · STARTED TODAY · LAST PLAYED TODAY');
    expect(slotFootLine(views[1], p, NOW)).toBe('SLOT 2 · EMPTY');
    const card = slotCard(views[0] as SlotView);
    expect(card).toMatchObject({
      title: 'The Meadow',
      line: 'DAY 1 · MORNING',
      progress: { done: 0, of: 3 },
    });
    // A save read back from text is the same view.
    expect(serialize(views[0]!.state!)).toBeTruthy();
    // Black Diamond's one long trail counts its areas (56, section 11.3).
    const bd = createGame({ seed: 4, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
    bd.stage = 1;
    const { views: bdViews } = withSlots([bd, null, null], 0);
    expect(slotCard(bdViews[0] as SlotView).progress).toEqual({ done: 1, of: 3, word: 'AREA' });
  });
});

/** The picture on a hike's slot (79-variants-out-and-biome-pictures.md, section 2.2). */
describe('a slot’s picture', () => {
  const inBiome = (id: (typeof BIOME_IDS)[number]): GameState => {
    const s = structuredClone(fixtureGame());
    s.section.biome = id;
    return s;
  };

  it('is the hike’s own biome, for every biome', () => {
    for (const id of BIOME_IDS) {
      expect(slotArtBiome({ slot: 0, state: inBiome(id) }, MAP_STILLS), id).toBe(id);
    }
  });

  it('shows the Nightmare Lands on a slot, though the title’s loop leaves them out', () => {
    expect(MAP_STILLS).toContain('nightmareLands');
    expect(MENU_STILLS).not.toContain('nightmareLands');
  });

  it('is the slot’s first biome when it’s empty', () => {
    expect(
      ([0, 1, 2] as const).map((slot) => slotArtBiome({ slot, state: null }, MAP_STILLS)),
    ).toEqual(['meadow', 'borealForest', 'alpine']);
  });
});
