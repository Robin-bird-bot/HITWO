/**
 * After a sudden ending (75-phone-memory-for-real.md, section 6): the hike that
 * ended suddenly reopens with its music waiting, once, until the phase ends or
 * PLAY MUSIC. Crumbs now keep the hike's slot to know which hike.
 */
import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import type { SlotRef } from '../../store/gameStore';
import type { BusyMarker } from './busyMarker';
import { CRUMBS_KEY, createCrumbs, parseCrumb, type Crumb } from './crumbs';
import { createMusicHold } from './musicHold';
import app from '../../App.tsx?raw';
import gameScreen from '../game/GameScreen.tsx?raw';
import roomDevices from '../station/RoomDevices.tsx?raw';
import useSuddenMusic from '../game/useSuddenMusic.ts?raw';
import { SUDDEN_MUSIC_TEXT } from '../game/SuddenMusicToast';

const WYATT_1: SlotRef = { passId: 'p-wyatt', slot: 1 };
const WYATT_2: SlotRef = { passId: 'p-wyatt', slot: 2 };

const crumb = (over: Partial<Crumb> = {}): Crumb => ({
  screen: 'trail',
  zoom: 1,
  x: 0,
  y: 0,
  panning: false,
  action: 'move',
  picturesMB: 10,
  canvasesMB: 20,
  t: 1,
  ...over,
});

const marker = (slot: SlotRef | null): BusyMarker => ({ kind: 'minigame', slot, t: 1, count: 1 });

function setup() {
  const calls: boolean[] = [];
  const hold = createMusicHold({ hold: (on) => calls.push(on) });
  return { hold, calls };
}

describe('75 §6: the music waits after a sudden ending', () => {
  it('a sudden crumb on the trail holds that slot’s hike, once', () => {
    const { hold, calls } = setup();
    hold.arm({ crumb: crumb({ slot: WYATT_1 }), marker: null });
    expect(hold.take(WYATT_2)).toBe(false);
    expect(hold.take(WYATT_1)).toBe(true);
    expect(hold.held).toBe(true);
    expect(calls).toEqual([true]);
    hold.release();
    expect(hold.held).toBe(false);
    expect(calls).toEqual([true, false]);
    // Opened again later this visit: the music plays as usual.
    expect(hold.take(WYATT_1)).toBe(false);
  });

  it('the busy marker’s slot (a heavy moment) wins over the crumb’s', () => {
    const { hold } = setup();
    hold.arm({ crumb: crumb({ slot: WYATT_1 }), marker: marker(WYATT_2) });
    expect(hold.take(WYATT_1)).toBe(false);
    expect(hold.take(WYATT_2)).toBe(true);
  });

  it('a crumb from before slots holds the first hike opened', () => {
    const { hold } = setup();
    hold.arm({ crumb: crumb({ screen: 'station' }), marker: null });
    expect(hold.take(WYATT_2)).toBe(true);
  });

  it('nothing held after an ending that was not sudden, or off the trail', () => {
    for (const from of [
      { crumb: crumb({ slot: WYATT_1, ended: true }), marker: null },
      { crumb: crumb({ slot: WYATT_1, screen: 'menu' }), marker: null },
      { crumb: null, marker: null },
      { crumb: null, marker: marker(null) },
    ]) {
      const { hold, calls } = setup();
      hold.arm(from);
      expect(hold.take(WYATT_1)).toBe(false);
      hold.release();
      expect(calls).toEqual([]);
    }
  });

  it('crumbs keep the open hike’s slot on the trail and in the station, and read it back', () => {
    const data = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    };
    let where: SlotRef | null = { passId: 'p-mom', slot: 'daily' };
    const c = createCrumbs({ storage, now: () => 5, where: () => where });
    c.screen('station');
    expect(parseCrumb(data.get(CRUMBS_KEY) ?? null)?.slot).toEqual({
      passId: 'p-mom',
      slot: 'daily',
    });
    where = null;
    c.screen('menu');
    expect(parseCrumb(data.get(CRUMBS_KEY) ?? null)?.slot).toBeUndefined();
    // A sudden ending is returned by recover.
    c.screen('trail');
    const fresh = createCrumbs({ storage, now: () => 6 });
    expect(fresh.recover()?.screen).toBe('trail');
    expect(fresh.recover()).toBeNull();
    expect(
      parseCrumb('{"screen":"trail","t":1,"slot":{"passId":"x","slot":7}}')?.slot,
    ).toBeUndefined();
  });

  it('the app arms it, the game screen takes it before the music starts and lets go next phase', () => {
    expect(app).toMatch(
      /useState\(\(\) => musicHold\.arm\(\{ crumb: suddenCrumb, marker: recoveredMoment \}\)\);/,
    );
    expect(gameScreen).toMatch(
      /useSuddenMusic\(`\$\{state\.day\}:\$\{state\.phase\}`, !loadingBiome\)/,
    );
    // The toast and its [8] s wait for the loading screen to go.
    expect(useSuddenMusic).toMatch(/if \(!held \|\| !showing\) return;/);
    expect(useSuddenMusic).toMatch(/toast: held && showing && !gone/);
    expect(useSuddenMusic).toMatch(
      /useLayoutEffect\(\(\) => \{\s*musicHold\.take\(gameStore\.where\(\)\);\s*return \(\) => musicHold\.release\(\);/,
    );
    expect(useSuddenMusic).toMatch(/if \(phaseKey !== openedIn\) musicHold\.release\(\);/);
    // The record player brings it back, and stays on.
    expect(roomDevices).toMatch(
      /if \(musicHold\.held\) \{\s*musicHold\.release\(\);\s*if \(on\) return;/,
    );
  });

  it('the toast says what happened', () => {
    expect(SUDDEN_MUSIC_TEXT).toBe(
      'Music is paused after the game closed suddenly. It comes back next phase.',
    );
  });
});
