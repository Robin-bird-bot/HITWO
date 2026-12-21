/**
 * Crash breadcrumbs (74-stamps-daily-and-pass-and-play.md, section 5.3): where
 * the game was, kept every [1] s in a hike and on every screen change, marked
 * ended when the page hides or closes, and read back as the last sudden ending.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import type { StorageLike } from '../../store/autosave';
import { SUDDEN_NONE, suddenLine } from './crashWords';
import { CRUMBS_KEY, createCrumbs, crumbText, parseCrumb, type Crumb } from './crumbs';
import topBar from '../panels/TopBar.tsx?raw';
import debugPanel from '../debug/DebugPanel.tsx?raw';
import gameScreen from '../game/GameScreen.tsx?raw';
import app from '../../App.tsx?raw';
import mapView from '../map/MapView.tsx?raw';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/** Breadcrumbs with a pretend clock and timer: `fire()` runs the timer once. */
function setup(storage: StorageLike | undefined = memoryStorage()) {
  let t = 1_000_000;
  let timer: { fn: () => void; ms: number } | null = null;
  const c = createCrumbs({
    storage,
    now: () => t,
    memory: () => ({ picturesMB: 12.5, canvasesMB: 26 }),
    every: (fn, ms) => {
      timer = { fn, ms };
      return () => {
        timer = null;
      };
    },
  });
  return {
    c,
    storage,
    tick: (ms: number) => (t += ms),
    fire: () => timer?.fn(),
    timer: () => timer,
  };
}

const stored = (s: StorageLike, key = CRUMBS_KEY) => parseCrumb(s.getItem(key));

describe('crash breadcrumbs', () => {
  it('written on every screen change; every [1] s only on the trail or in the station', () => {
    const { c, storage, tick, fire, timer } = setup();
    c.screen('menu');
    expect(stored(storage)?.screen).toBe('menu');
    expect(timer()).toBeNull();
    c.screen('trail');
    expect(timer()?.ms).toBe(BALANCE.ui.crumbs.everySec * 1000);
    c.camera(() => ({ zoom: 2.4, x: 10, y: -20, panning: true }));
    c.action('moveAll');
    tick(1000);
    fire();
    expect(stored(storage)).toEqual({
      screen: 'trail',
      zoom: 2.4,
      x: 10,
      y: -20,
      panning: true,
      action: 'moveAll',
      picturesMB: 12.5,
      canvasesMB: 26,
      t: 1_001_000,
    });
    c.screen('station');
    expect(stored(storage)?.zoom).toBeNull();
    expect(timer()).not.toBeNull();
    c.screen('select');
    expect(timer()).toBeNull();
  });

  it('a pan starting is written at once', () => {
    const { c, storage } = setup();
    c.screen('trail');
    let panning = false;
    c.camera(() => ({ zoom: 1, x: 0, y: 0, panning }));
    expect(stored(storage)?.panning).toBe(false);
    panning = true;
    c.note();
    expect(stored(storage)?.panning).toBe(true);
    // Not while the page is hidden.
    c.hide();
    c.note();
    expect(stored(storage)?.ended).toBe(true);
  });

  it('a page that hid or closed ended cleanly; a crumb without that ended suddenly', () => {
    const a = setup();
    a.c.screen('trail');
    a.c.hide();
    expect(stored(a.storage)?.ended).toBe(true);
    expect(a.timer()).toBeNull();
    // The next visit: nothing sudden.
    const b = setup(a.storage);
    b.c.recover();
    expect(b.c.last()).toBeNull();

    // Shown again, then the page dies without hiding.
    a.c.show();
    expect(stored(a.storage)?.ended).toBeUndefined();
    expect(a.timer()).not.toBeNull();
    const next = setup(a.storage);
    next.c.recover();
    expect(next.c.last()?.screen).toBe('trail');
    expect(a.storage.getItem(CRUMBS_KEY)).toBeNull();
    // It stays until the next sudden ending.
    const later = setup(a.storage);
    later.c.recover();
    expect(later.c.last()?.screen).toBe('trail');
  });

  it('reads back only what it wrote', () => {
    expect(parseCrumb(null)).toBeNull();
    expect(parseCrumb('nope')).toBeNull();
    expect(parseCrumb('{"screen":"trail"}')).toBeNull();
    expect(parseCrumb('{"screen":"trail","t":5,"zoom":"x","panning":1}')).toEqual({
      screen: 'trail',
      zoom: null,
      x: null,
      y: null,
      panning: false,
      action: null,
      picturesMB: null,
      canvasesMB: null,
      t: 5,
    });
  });

  it('storage that throws never breaks the game', () => {
    const angry: StorageLike = {
      getItem: () => {
        throw new Error('no');
      },
      setItem: () => {
        throw new Error('no');
      },
      removeItem: () => {
        throw new Error('no');
      },
    };
    const { c } = setup(angry);
    expect(() => {
      c.recover();
      c.screen('trail');
      c.hide();
      c.show();
    }).not.toThrow();
    expect(c.last()).toBeNull();
    const none = setup(undefined);
    expect(() => none.c.screen('trail')).not.toThrow();
  });

  it('the line and what COPY gives (74-game-text)', () => {
    const t = new Date(2026, 11, 20, 12, 41).getTime();
    const crumb: Crumb = {
      screen: 'trail',
      zoom: 2.43,
      x: 120.4,
      y: -33,
      panning: true,
      action: 'scavenge',
      picturesMB: 2,
      canvasesMB: 26,
      t,
    };
    expect(suddenLine(crumb)).toMatch(
      /^The last session ended suddenly: TRAIL · zoom 2\.4 · panning · 12:41/,
    );
    expect(suddenLine({ ...crumb, screen: 'station', zoom: null, panning: false })).toMatch(
      /^The last session ended suddenly: STATION · not panning · /,
    );
    const text = crumbText(crumb);
    expect(text).toContain('camera 120, -33');
    expect(text).toContain('last action scavenge');
    expect(text).toContain('pictures 2 MB, canvases 26 MB');
  });

  it('shows in Settings → Testing and the debug panel; the screens tell it where they are', async () => {
    expect(topBar).toMatch(/<SuddenEnding lineClass=\{styles\.small\}/);
    expect(debugPanel).toMatch(/<SuddenEnding lineClass=\{styles\.note\}/);
    expect(app).toMatch(/const \[suddenCrumb\] = useState\(\(\) => crumbs\.recover\(\)\);/);
    expect(app).toMatch(/if \(screen !== 'game'\) crumbs\.screen\(screen\);/);
    expect(gameScreen).toMatch(/crumbs\.screen\(crumbPlace\)/);
    expect(mapView).toMatch(/if \(on\) crumbs\.note\(\);/);
    const { SuddenEnding } = await import('../debug/SuddenEnding');
    expect(renderToStaticMarkup(createElement(SuddenEnding))).toContain(SUDDEN_NONE);
  });
});
