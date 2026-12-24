/**
 * The crash guard (68-hike-lag-and-crashes.md, sections 5 and 6): the busy
 * marker is set and cleared around each heavy moment, a stale one (older
 * than [10] minutes) is ignored, a fresh one is this visit's recovered moment
 * (its lightest form, with the line), the second time in a row turns the demo
 * (and the water and weather) off, and the app opens the marked slot.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { createGame, type GameState, type LoadResult } from '../../engine';
import type { StorageLike } from '../../store/autosave';
import type { SlotRef } from '../../store/gameStore';
import type { SlotPlace } from '../../store/passes';
import {
  BUSY_KEY,
  createBusyGuard,
  demoAfterCrash,
  freshMarker,
  parseMarker,
  recoveredIn,
  sameMoment,
  slotToReopen,
  twiceInARow,
  type BusyKind,
  type BusyMarker,
} from './busyMarker';
import { CLEAR_BUSY, PICKED_UP, continueLabel } from './crashWords';
import appSource from '../../App.tsx?raw';
import topBarSource from '../panels/TopBar.tsx?raw';
import flowSource from '../minigames/MinigameFlow.tsx?raw';
import packSource from '../shop/opening/PackOpening.tsx?raw';
import ripSource from '../shop/opening/PackRip.tsx?raw';
import reelSource from '../night/LevelReel.tsx?raw';
import campSource from '../night/NightCamp.tsx?raw';
import summitSource from '../summit/SummitScreen.tsx?raw';
import hikeEndSource from '../summit/HikeEnd.tsx?raw';
import pastHikesSource from '../gallery/PastHikesWindow.tsx?raw';
import revealSource from '../reveal/CardReveal.tsx?raw';

const MIN = 60_000;
const A: SlotRef = { passId: 'p_aaaaaaaaaa', slot: 1 };
const B: SlotRef = { passId: 'p_bbbbbbbbbb', slot: 0 };

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** A guard over a fake storage, clock and open slot. */
function setup(stored?: BusyMarker, now = 1_000_000_000) {
  const storage = memoryStorage();
  if (stored) storage.setItem(BUSY_KEY, JSON.stringify(stored));
  const clock = { now };
  const at: { slot: SlotRef | null } = { slot: A };
  const queued: (() => void)[] = [];
  const guard = createBusyGuard({
    storage,
    now: () => clock.now,
    where: () => at.slot,
    later: (fn) => queued.push(fn),
  });
  const flush = () => queued.splice(0).forEach((fn) => fn());
  const stored_ = () => parseMarker(storage.getItem(BUSY_KEY));
  return { storage, clock, at, guard, flush, stored: stored_ };
}

const marker = (kind: BusyKind, slot: SlotRef | null, t: number, count = 1): BusyMarker => ({
  kind,
  slot,
  t,
  count,
});

describe('68 §5: the marker is set and cleared around each moment', () => {
  it.each(['reveal', 'minigame', 'levelReel', 'summit'] as const)(
    '%s: hitwo.busy = {kind, slot, t, count} while it’s up, gone after',
    (kind) => {
      const { guard, stored, clock } = setup();
      guard.recover();
      const id = guard.set(kind);
      expect(stored()).toEqual({ kind, slot: A, t: clock.now, count: 1 });
      guard.clear(id);
      expect(stored()).toBeNull();
    },
  );

  it('a pack opening is outside a hike: no slot', () => {
    const { guard, stored } = setup();
    const id = guard.set('pack');
    expect(stored()?.slot).toBeNull();
    guard.clear(id);
    expect(stored()).toBeNull();
  });

  it('moments overlap (the reveal lifts into the pop-up): the marker is the latest still up', () => {
    const { guard, stored } = setup();
    const reveal = guard.set('reveal');
    const popup = guard.set('minigame');
    expect(stored()?.kind).toBe('minigame');
    guard.clear(reveal);
    expect(stored()?.kind).toBe('minigame');
    guard.clear(popup);
    expect(stored()).toBeNull();
  });

  it('a new stage stamps the time anew; pagehide takes it away and pageshow puts it back', () => {
    const { guard, stored, clock } = setup();
    const id = guard.set('minigame');
    clock.now += 5 * MIN;
    guard.stamp(id);
    expect(stored()?.t).toBe(clock.now);
    guard.hide();
    expect(stored()).toBeNull();
    guard.show();
    expect(stored()?.kind).toBe('minigame');
  });

  it('the stored one is read before a moment writes over it', () => {
    const { guard, clock } = setup(marker('reveal', A, 1_000_000_000 - MIN));
    guard.set('pack');
    expect(guard.recovered()).toEqual(marker('reveal', A, clock.now - MIN));
  });

  it('pagehide clears it: the app installs the listeners, and every moment keeps the marker', () => {
    const source = (name: string, text: string, re: RegExp) => expect(text, name).toMatch(re);
    source('reveal', revealSource, /useBusy\('reveal', !resumed \|\| lifting\)/);
    source('minigame', flowSource, /useBusy\('minigame', !testMode, \{ again: stage \}\)/);
    source('pack', packSource, /useBusy\('pack', !!first, \{ finishes: true \}\)/);
    // Every reel but the booklet's demo of it (81, section 7), which the night never asks for.
    source('reel', reelSource, /useBusy\('levelReel', !demo, \{ finishes: true \}\)/);
    expect(campSource).toMatch(/<LevelReel\s/);
    expect(campSource.split('<LevelReel')[1]!.split('/>')[0]).not.toMatch(/\bdemo\b/);
    source('summit', summitSource, /useBusy\('summit', guarded, \{ finishes: true \}\)/);
    // The summit from a hike's own end, not a Past Hike's replay.
    expect(hikeEndSource).toMatch(/<SummitScreen\s+guarded\s+pickedUp=\{pickedUp\}/);
    expect(pastHikesSource).not.toMatch(/guarded/);
  });
});

describe('68 §5: on the next load', () => {
  it('a stale marker (10 minutes or more) is ignored, and removed', () => {
    const now = 1_000_000_000;
    const { guard, storage } = setup(marker('reveal', A, now - 10 * MIN), now);
    expect(BALANCE.ui.crashGuard.freshMin).toBe(10);
    expect(guard.recover()).toBeNull();
    expect(storage.getItem(BUSY_KEY)).toBeNull();
    expect(guard.takeReopen()).toBeNull();
    expect(freshMarker(marker('reveal', A, now - 10 * MIN + 1), now)).toBe(true);
    expect(freshMarker(marker('reveal', A, now - 10 * MIN), now)).toBe(false);
  });

  it('a fresh one is this visit’s recovered moment, read once; the stored one goes', () => {
    const now = 1_000_000_000;
    const left = marker('minigame', A, now - 2 * MIN);
    const { guard, storage } = setup(left, now);
    expect(guard.recover()).toEqual(left);
    expect(storage.getItem(BUSY_KEY)).toBeNull();
    // Read once: a later marker isn't taken for it.
    storage.setItem(BUSY_KEY, JSON.stringify(marker('pack', null, now)));
    expect(guard.recover()).toEqual(left);
    // Its slot opens by itself, once a visit.
    expect(guard.takeReopen()).toEqual(left);
    expect(guard.takeReopen()).toBeNull();
  });

  it('a broken marker is no marker', () => {
    expect(parseMarker(null)).toBeNull();
    expect(parseMarker('{')).toBeNull();
    expect(parseMarker(JSON.stringify({ kind: 'dance', t: 1 }))).toBeNull();
    expect(parseMarker(JSON.stringify({ kind: 'reveal' }))).toBeNull();
    expect(
      parseMarker(JSON.stringify({ kind: 'reveal', t: 5, slot: { passId: 'x', slot: 7 } })),
    ).toEqual({ kind: 'reveal', slot: null, t: 5, count: 1 });
  });
});

describe('68 §5: the lightest form, and twice in a row', () => {
  const now = 1_000_000_000;

  it('the same moment again counts one more crash in a row; anything else starts at 1', () => {
    const { guard, stored, at } = setup(marker('reveal', A, now - MIN), now);
    guard.recover();
    // The challenge's reveal and its pop-up are one moment.
    guard.clear(guard.set('minigame'));
    const popup = guard.set('minigame');
    expect(stored()?.count).toBe(2);
    guard.clear(popup);
    guard.clear(guard.set('reveal'));
    at.slot = B;
    guard.set('reveal');
    expect(stored()?.count).toBe(1);
    expect(sameMoment(marker('reveal', A, 0), marker('minigame', A, 0))).toBe(true);
    expect(sameMoment(marker('reveal', A, 0), marker('reveal', B, 0))).toBe(false);
    expect(sameMoment(marker('pack', null, 0), marker('levelReel', null, 0))).toBe(false);
  });

  it('a fresh one: the reveal is resumed with the line, and the demo holds still until PLAY', () => {
    const { guard } = setup(marker('reveal', A, now - MIN), now);
    const rec = guard.recover();
    const crashed = recoveredIn(rec, ['reveal', 'minigame'], A);
    expect(crashed).not.toBeNull();
    expect(twiceInARow(crashed)).toBe(false);
    expect(demoAfterCrash(crashed)).toBe('still');
    // Not this hike, or not this kind: as usual.
    expect(recoveredIn(rec, ['reveal', 'minigame'], B)).toBeNull();
    expect(recoveredIn(rec, ['summit'], A)).toBeNull();
    expect(demoAfterCrash(null)).toBeUndefined();
    expect(PICKED_UP).toBe('The game closed unexpectedly last time, so it picked up here.');
    expect(continueLabel('Whackoon')).toBe('CONTINUE: WHACKOON');
  });

  it('the second time in a row: no demo, and the map’s water and weather off', () => {
    const { guard } = setup(marker('minigame', A, now - MIN, 2), now);
    const crashed = recoveredIn(guard.recover(), ['reveal', 'minigame'], A);
    expect(twiceInARow(crashed)).toBe(true);
    expect(demoAfterCrash(crashed)).toBe('off');
    // MinigameFlow: no demo at all when off, a still frame otherwise.
    expect(flowSource).toMatch(/const demo =\s*lightDemo === 'off' \? null : \(/);
    expect(flowSource).toContain("still={skip || lightDemo === 'still'}");
    expect(flowSource).toContain(
      "showContent={(stage === 'popup' && !!demo) || stage === 'playing'}",
    );
  });

  it('the reel, the summit and a pack opening: their reduced or Lighter form, with the note', () => {
    expect(campSource).toMatch(
      /recoveredIn\(busyGuard\.recovered\(\), \['levelReel'\], gameStore\.where\(\)\)/,
    );
    expect(campSource).toContain('reduced={reduced || crashLight}');
    expect(campSource).toContain('pickedUp={crashLight}');
    expect(reelSource).toContain('<PickedUpNote timed className={styles.pickedUp} />');
    expect(hikeEndSource).toMatch(
      /recoveredIn\(busyGuard\.recovered\(\), \['summit'\], gameStore\.where\(\)\)/,
    );
    expect(summitSource).toContain('const reduced = useReducedMotion() || pickedUp;');
    expect(summitSource).toContain('<PickedUpNote timed className={styles.pickedUp} />');
    expect(packSource).toMatch(/recoveredIn\(busyGuard\.recovered\(\), \['pack'\], null\)/);
    expect(packSource).toContain('useState(() => lighter() || forceLighter)');
    expect(ripSource).toContain('useState(() => lighter() || forceLighter)');
    expect(packSource).toContain('<PickedUpNote timed className={styles.pickedUp} />');
  });

  it('it ends once it has played: later moments play as usual (not on Strict Mode’s re-run)', () => {
    const { guard, flush } = setup(marker('levelReel', A, now - MIN), now);
    guard.recover();
    // Strict Mode: set, clear, set again at once. Still the recovered reel.
    const first = guard.set('levelReel');
    guard.clear(first, true);
    const again = guard.set('levelReel');
    flush();
    expect(guard.recovered()?.kind).toBe('levelReel');
    // The reel finished.
    guard.clear(again, true);
    flush();
    expect(guard.recovered()).toBeNull();
    // A challenge's ends when it resolves (the game screen), not when a moment clears.
    const g2 = setup(marker('reveal', A, now - MIN), now);
    g2.guard.recover();
    g2.guard.clear(g2.guard.set('reveal'));
    g2.flush();
    expect(g2.guard.recovered()?.kind).toBe('reveal');
    g2.guard.end();
    expect(g2.guard.recovered()).toBeNull();
  });
});

describe('68 §5: Testing → Clear the busy marker', () => {
  it('clears the stored marker and the recovered one', () => {
    const now = 1_000_000_000;
    const { guard, storage } = setup(marker('reveal', A, now - MIN), now);
    guard.recover();
    guard.set('minigame');
    guard.clearAll();
    expect(storage.getItem(BUSY_KEY)).toBeNull();
    expect(guard.recovered()).toBeNull();
    expect(guard.takeReopen()).toBeNull();
    expect(CLEAR_BUSY).toBe('Clear the busy marker');
    expect(topBarSource).toMatch(/onClick=\{\(\) => busyGuard\.clearAll\(\)\}>\s*\{CLEAR_BUSY\}/);
  });
});

describe('68 §5: the app opens the marked slot (Wyatt, Dec 14)', () => {
  const live = createGame({ seed: 5, hikers: STARTING_PARTY });
  const over: GameState = {
    ...live,
    hikers: live.hikers.map((h) => ({ ...h, status: 'abandoned' as const })),
  };
  const list = { passes: [{ id: A.passId }] };
  const peekOf =
    (saves: Partial<Record<SlotPlace, GameState>>) =>
    (_: string, slot: SlotPlace): LoadResult => {
      const state = saves[slot];
      return state ? { ok: true, state } : { ok: false, reason: 'empty' };
    };
  const m = marker('reveal', A, 0);

  it('its pass is here and its hike isn’t over: that slot', () => {
    expect(slotToReopen(m, list, peekOf({ 1: live }))).toEqual(A);
  });

  it('anything that doesn’t check out: the usual start', () => {
    expect(slotToReopen(null, list, peekOf({ 1: live }))).toBeNull();
    expect(slotToReopen(marker('pack', null, 0), list, peekOf({ 1: live }))).toBeNull();
    expect(slotToReopen(m, { passes: [] }, peekOf({ 1: live }))).toBeNull();
    expect(slotToReopen(m, list, peekOf({}))).toBeNull();
    expect(slotToReopen(m, list, peekOf({ 1: over }))).toBeNull();
  });

  it('after the device pick, once, as Continue opens it; the marker is read first thing', () => {
    expect(appSource).toContain('useState(() => busyGuard.recover());');
    expect(appSource).toMatch(
      /slotToReopen\(busyGuard\.takeReopen\(\), passStore\.getSnapshot\(\)\.list,/,
    );
    expect(appSource).toMatch(
      /passStore\.pick\(at\.passId\);\s*gameStore\.open\(at\.passId, at\.slot\);[^;]*openRoomAgain\(passStore\.getSnapshot\(\)\.active\);\s*setEntering\(true\);\s*setMenuStart\(null\);\s*setScreen\('game'\);/,
    );
    expect(appSource).toMatch(
      /const pickedDevice = \(\) => \{\s*onDevicePicked\(\);\s*reopenAfterCrash/,
    );
    expect(appSource).toContain(
      'if (!devicePicked) return <DevicePick onPicked={pickedDevice} />;',
    );
  });
});
