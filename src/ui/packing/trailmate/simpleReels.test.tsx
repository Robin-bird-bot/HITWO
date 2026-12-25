/**
 * Simple reels (67-simple-reels.md, section 4): the setting (`hitwo.simpleReels`,
 * AUTO on in Phone mode), its Settings row under Packing machine with
 * TrailMate only, and the TrailMate reel that flicks through item icons
 * (or bundle sizes) instead of spinning its strip, slowing down, and lands
 * on the real symbol. The cabinet keeps its strip.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import {
  PACK_TYPES,
  canTake,
  itemsDone,
  newPacking,
  spin,
  take,
  targets,
  toResources,
  type PackingState,
  type ReelSymbol,
  type Seat,
} from '../../../packing/logic';
import type { StorageLike } from '../../../store/autosave';
import { SIMPLE_REELS_SETTING, setDevice, simpleReelsOn } from '../../app/device';
import { SettingsBody } from '../../panels/TopBar';
import { CabinetMachine } from '../cabinet/Cabinet';
import type { MachineView, ReelView, SkinProps } from '../machine';
import { PACKING_LOOK_SETTING } from '../packingSettings';
import { TYPE_COLOR, GOLD, sizeColor } from './colors';
import { flickIndex, flickMs, flickTimes, runFlicks } from './flicks';
import { FlickFace, Reel, SimpleReelCell, TrailMateMachine, TrailMateSymbol } from './TrailMate';
import css from './TrailMate.module.css?raw';

// The settings read device stores; rendered here they use the same snapshot on the "server".
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (l: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

// Counts the strips drawn, to show the simple reel never draws one.
const strips = vi.hoisted(() => ({ drawn: 0 }));
vi.mock('../parts', async (importOriginal) => {
  const parts = await importOriginal<typeof import('../parts')>();
  return {
    ...parts,
    ReelStrip: (props: Parameters<typeof parts.ReelStrip>[0]) => {
      strips.drawn++;
      return parts.ReelStrip(props);
    },
  };
});

const S = BALANCE.packing.simpleReels;
const LINE =
  '· The reels flick through item icons instead of spinning. Smoother on phones. AUTO turns it on in Phone mode.';

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

const seat = (name: string): Seat => ({
  id: name.toLowerCase(),
  name,
  color: '#E2683C',
  start: [],
  bagSlots: 4,
  resourceRoom: 10,
});

/** The items step, spun once. */
const items = (): PackingState => spin(newPacking({ seed: 3, seats: [seat('Mom'), seat('Dad')] }));

/** The bundles step, spun once (every item taken first). */
function bundles(): PackingState {
  let s = items();
  for (let guard = 0; guard < 50 && !itemsDone(s); guard++) {
    const reel = s.reels.findIndex((_, i) => canTake(s, i));
    s = reel >= 0 ? take(s, reel, targets(s).at(-1) ?? 0) : spin(s);
  }
  return spin(toResources(s));
}

const landed = (s: PackingState): ReelSymbol[] =>
  (s.last?.landed ?? []).filter((v): v is ReelSymbol => !!v);

const reelView = (over: Partial<ReelView> = {}): ReelView => ({
  shown: null,
  above: null,
  below: null,
  lit: true,
  locked: false,
  takenBy: null,
  spin: null,
  tease: false,
  stopId: 0,
  winId: 0,
  upId: 0,
  onId: 0,
  quiet: false,
  ...over,
});

/** A spin as the director makes it: the result first, then fillers, then what was showing. */
const spinOf = (list: ReelSymbol[], ms = 650, id = 1): NonNullable<ReelView['spin']> => ({
  list,
  prev: list[list.length - 1] as ReelSymbol,
  ms,
  id,
});

const handlers = {
  onPointerDown: () => undefined,
  onPointerEnter: () => undefined,
  onPointerLeave: () => undefined,
};

const drawReel = (view: ReelView, simple: boolean) =>
  renderToStaticMarkup(
    createElement(Reel, {
      view,
      i: 0,
      left: 0,
      width: 126,
      selected: false,
      hiker: null,
      handlers,
      simple,
    }),
  );

/** A whole machine (either look) with every reel spinning. */
function drawMachine(look: (p: SkinProps) => ReactNode, s: PackingState): string {
  const symbols = landed(s);
  const view: MachineView = {
    reels: s.reels.map((_, i) =>
      reelView({
        spin: spinOf([...symbols.slice(i), ...symbols.slice(0, i)], 650 + i * 300, i + 1),
      }),
    ),
    respins: 0,
    arriving: false,
    gainedId: 0,
    stamp: null,
    hit: null,
    pingId: 0,
    bounce: null,
    pop: null,
    opened: [],
    opening: null,
    next: null,
    busy: true,
    leaving: false,
    spun: 0,
    first: null,
  };
  const props: SkinProps = {
    fxRef: { current: null },
    kit: {
      rectOf: () => ({ x: 0, y: 0, w: 0, h: 0 }),
      find: () => null,
      shake: () => undefined,
      burst: () => undefined,
      reduced: false,
    },
    state: s,
    view,
    selected: null,
    plate: { picked: null, full: null },
    leverOff: false,
    onPull: () => undefined,
    reel: () => handlers,
  };
  return renderToStaticMarkup(createElement(look as (p: SkinProps) => ReactNode, props));
}

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

beforeEach(() => {
  strips.drawn = 0;
});

afterEach(() => {
  vi.useRealTimers();
  SIMPLE_REELS_SETTING.set('auto');
  PACKING_LOOK_SETTING.set('trailmate');
  setDevice('computer');
});

describe('67 §2: the setting', () => {
  it('is kept on this browser as hitwo.simpleReels, AUTO by default', () => {
    expect(SIMPLE_REELS_SETTING.key).toBe('hitwo.simpleReels');
    const values: Record<string, string> = {};
    const s = storage(values);
    expect(SIMPLE_REELS_SETTING.read(s)).toBe('auto');
    SIMPLE_REELS_SETTING.write(s, 'on');
    expect(values['hitwo.simpleReels']).toBe('on');
    expect(SIMPLE_REELS_SETTING.read(s)).toBe('on');
    values['hitwo.simpleReels'] = 'sometimes';
    expect(SIMPLE_REELS_SETTING.read(s)).toBe('auto');
  });

  it('AUTO is on in Phone mode and off on a computer; ON and OFF hold either way', () => {
    expect(simpleReelsOn('auto', 'phone')).toBe(true);
    expect(simpleReelsOn('auto', 'computer')).toBe(false);
    expect(simpleReelsOn('on', 'computer')).toBe(true);
    expect(simpleReelsOn('on', 'phone')).toBe(true);
    expect(simpleReelsOn('off', 'phone')).toBe(false);
    expect(simpleReelsOn('off', 'computer')).toBe(false);
  });

  it('its row sits under Packing machine, with its words, only while TrailMate is the machine', () => {
    const settings = (list: 'all' | 'hike') =>
      renderToStaticMarkup(createElement(SettingsBody, { list }));
    PACKING_LOOK_SETTING.set('trailmate');
    const html = settings('all');
    expect(html).toContain('>Simple reels<');
    expect(html).toContain('aria-label="Simple reels"');
    expect(html).toContain(LINE);
    const row = html.slice(html.indexOf('aria-label="Simple reels"'));
    expect(row.indexOf('>AUTO<')).toBeLessThan(row.indexOf('>ON<'));
    expect(row.indexOf('>ON<')).toBeLessThan(row.indexOf('>OFF<'));
    expect(html.indexOf('Packing machine')).toBeLessThan(html.indexOf('Simple reels'));
    // Nowhere else: not with the cabinet, not in a hike's shorter list.
    PACKING_LOOK_SETTING.set('cabinet');
    expect(settings('all')).not.toContain('Simple reels');
    PACKING_LOOK_SETTING.set('trailmate');
    expect(settings('hike')).not.toContain('Simple reels');
  });

  it('its numbers are the spec’s, in BALANCE', () => {
    expect(S).toEqual({
      flickMs: { start: 60, end: 160 },
      iconPx: 44,
      landing: { upPx: 10, pastPx: 4, ms: 160 },
      staticOpacity: 0.35,
      targetFps: 20,
    });
  });
});

describe('67 §3: the flicks', () => {
  it('last 60 ms at first, slowing to 160 ms at the end: 60 + 100 × t²', () => {
    expect(flickMs(0, 650)).toBe(60);
    expect(flickMs(325, 650)).toBe(85);
    expect(flickMs(650, 650)).toBe(160);
    for (const ms of [650, 950, 2050, 3500]) {
      const times = flickTimes(ms);
      expect(times[0]).toBe(0);
      expect(times[1]).toBe(60);
      const gaps = times.slice(1).map((t, k) => t - (times[k] ?? 0));
      for (let k = 1; k < gaps.length; k++) {
        expect(gaps[k]).toBeGreaterThanOrEqual(gaps[k - 1] ?? 0);
      }
      expect(times.at(-1)).toBeLessThan(ms);
      // A teased reel spins longer, so it flicks longer.
      if (ms > 650) expect(times.length).toBeGreaterThan(flickTimes(650).length);
    }
  });

  it('run on timers, slowing down, and stop before the reel lands', () => {
    vi.useFakeTimers();
    const ms = 950;
    const seen: [number, number][] = [];
    const start = Date.now();
    const stop = runFlicks(ms, (k) => seen.push([k, Date.now() - start]));
    vi.advanceTimersByTime(59);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual([[1, 60]]);
    vi.advanceTimersByTime(ms);
    const times = flickTimes(ms);
    expect(seen.map(([k]) => k)).toEqual(times.map((_, k) => k).slice(1));
    expect(seen.map(([, at]) => at)).toEqual(times.slice(1).map((t) => Math.ceil(t)));
    const gaps = seen.map(([, at], k) => at - (k ? (seen[k - 1]?.[1] ?? 0) : 0));
    expect(gaps[0]).toBe(60);
    expect(gaps.at(-1)).toBeGreaterThan(100);
    stop();
  });

  it('stop when the spin ends or the reel goes away', () => {
    vi.useFakeTimers();
    let shown = 0;
    const stop = runFlicks(950, () => shown++);
    vi.advanceTimersByTime(200);
    const before = shown;
    stop();
    vi.advanceTimersByTime(2000);
    expect(shown).toBe(before);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('follow spin.list the way the strip passes it, ending just before the result', () => {
    // 10 symbols (the result first), 7 flicks: 7, 6, … 1; the result shows when it lands.
    expect(Array.from({ length: 7 }, (_, k) => flickIndex(k, 7, 10))).toEqual([
      7, 6, 5, 4, 3, 2, 1,
    ]);
    // A list too short for every flick goes round again, never on the result.
    expect(Array.from({ length: 6 }, (_, k) => flickIndex(k, 6, 4))).toEqual([3, 2, 1, 3, 2, 1]);
    // The director's lists are long enough for every flick (a cell each 72 ms).
    for (const ms of [650, 950, 1250, 2050, 2350, 3450]) {
      const cells = Math.max(4, Math.round(ms / 72));
      expect(flickTimes(ms).length).toBeLessThanOrEqual(cells);
    }
  });
});

describe('67 §3: the simple reel', () => {
  it('with the setting on and a spin, draws one flicking cell and never the strip', () => {
    const list = landed(items());
    const html = drawReel(reelView({ spin: spinOf(list) }), true);
    expect(count(html, /data-flicking/g)).toBe(1);
    expect(count(html, /data-flick="/g)).toBe(1);
    expect(strips.drawn).toBe(0);
    expect(html).not.toMatch(/_strip_/);
    // No pictures (so no color fringes), no type badge, no tier mark.
    expect(html).not.toContain('<img');
    expect(html).not.toMatch(/_px_|_tb_|_t2c_/);
    // The plain static at [0.35].
    expect(html).toMatch(/class="[^"]*_simple_/);
    expect(html).toContain('--static-op:0.35');
  });

  it('shows the flick for the spin’s symbol the strip would show', () => {
    const list = landed(items());
    const spin = spinOf(list, 950);
    const first = list[flickIndex(0, flickTimes(950).length, list.length)];
    expect(first?.kind).toBe('item');
    if (first?.kind !== 'item') return;
    const html = renderToStaticMarkup(createElement(SimpleReelCell, { spin }));
    expect(html).toContain(`data-flick="${first.type}"`);
  });

  it('an item flick: its type’s icon, [44] px, dark ink, in brackets of the type’s color', () => {
    const symbols = landed(items());
    for (const type of PACK_TYPES) {
      const v = symbols.find((s) => s.kind === 'item') as ReelSymbol;
      const html = renderToStaticMarkup(
        createElement(FlickFace, { value: { ...v, type } as ReelSymbol }),
      );
      expect(html).toContain(`data-flick="${type}"`);
      expect(html).toContain(`--tc:${TYPE_COLOR[type]}`);
      expect(html).toMatch(/<svg[^>]*width="44"/);
      expect(html.toLowerCase()).toContain('stroke="#111a10"');
      expect(count(html, /_br_/g)).toBe(4);
      expect(html).not.toMatch(/<img|_px_|_tb_|_t2c_/);
    }
  });

  it('a bundle flick: its size, or CAPS in gold, in the size’s color', () => {
    const v = landed(bundles())[0];
    expect(v?.kind).toBe('bundle');
    if (v?.kind !== 'bundle') return;
    const sized = (n: number) =>
      renderToStaticMarkup(
        createElement(FlickFace, {
          value: {
            ...v,
            resources: Array.from({ length: n }, () => 'wood'),
            caps: 0,
            capsOnly: false,
          },
        }),
      );
    for (const n of [1, 2, 3, 4, 5]) {
      const html = sized(n);
      expect(html).toContain(`data-flick="×${n}"`);
      expect(html).toContain(`>×${n}<`);
      expect(html).toContain(`--tc:${sizeColor(n)}`);
      expect(html).not.toContain('<img');
    }
    const caps = renderToStaticMarkup(
      createElement(FlickFace, { value: { ...v, resources: [], caps: 3, capsOnly: true } }),
    );
    expect(caps).toContain('>CAPS<');
    expect(caps).toContain(`--tc:${GOLD}`);
  });

  it('flick pictures are made once and reused', () => {
    const v = landed(items())[0] as ReelSymbol;
    expect(FlickFace({ value: v })).toBe(FlickFace({ value: v }));
  });

  it('at spin.ms, lands on the result’s TrailMateSymbol with its neighbors', () => {
    const list = landed(items());
    const result = list[0] as ReelSymbol;
    // What the director leaves when the spin's time is up.
    const html = drawReel(
      reelView({ shown: result, above: list[2] ?? null, below: list[1] ?? null, stopId: 4 }),
      true,
    );
    expect(html).not.toContain('data-flicking');
    expect(html).toMatch(/class="[^"]*_land_/);
    expect(html).toContain('data-sym="mid"');
    expect(html).toContain(renderToStaticMarkup(createElement(TrailMateSymbol, { value: result })));
    expect(count(html, /_cell_/g)).toBe(3);
  });

  it('lands with a bounce up [10] px and past by [4] px over [160] ms, by transform only', () => {
    const source = import.meta.glob<string>('./TrailMate.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    })['./TrailMate.tsx'];
    const land = source?.slice(
      source.indexOf('Simple reels land'),
      source.indexOf('}, [view.stopId'),
    );
    expect(land).toContain('if (!simple || reduced) return;');
    expect(land).toContain('translateY(${-L.upPx}px)');
    expect(land).toContain('translateY(${L.pastPx}px)');
    expect(land).toContain('duration: L.ms');
    expect(land).not.toMatch(/filter|top:|opacity/);
    // The static plain (no blend) while simple; the flick's box only moves by transform.
    expect(css).toMatch(/\.simple \.static \{\s*mix-blend-mode: normal;\s*\}/);
    expect(css).toMatch(/\.simple\.spinning \.static \{\s*opacity: var\(--static-op\);\s*\}/);
  });

  it('with the setting off: the strip, as today', () => {
    const list = landed(items());
    const html = drawReel(reelView({ spin: spinOf(list) }), false);
    expect(strips.drawn).toBe(1);
    expect(html).toMatch(/_strip_/);
    expect(count(html, /_cell_/g)).toBe(list.length + 1);
    expect(html).not.toMatch(/data-flick|_land_|_simple_|--static-op/);
  });
});

describe('67 §3: TrailMate only', () => {
  it('TrailMate follows the setting', () => {
    setDevice('computer');
    SIMPLE_REELS_SETTING.set('on');
    let html = drawMachine(TrailMateMachine, items());
    expect(count(html, /data-flicking/g)).toBe(5);
    expect(strips.drawn).toBe(0);
    SIMPLE_REELS_SETTING.set('off');
    html = drawMachine(TrailMateMachine, items());
    expect(html).not.toContain('data-flicking');
    expect(strips.drawn).toBe(5);
    // AUTO: on in Phone mode, off on a computer.
    SIMPLE_REELS_SETTING.set('auto');
    strips.drawn = 0;
    drawMachine(TrailMateMachine, bundles());
    expect(strips.drawn).toBe(3);
    setDevice('phone');
    expect(count(drawMachine(TrailMateMachine, bundles()), /data-flicking/g)).toBe(3);
  });

  it('the cabinet spins its strips with the setting on', () => {
    SIMPLE_REELS_SETTING.set('on');
    setDevice('phone');
    const html = drawMachine(CabinetMachine, items());
    expect(html).not.toContain('data-flick');
    expect(strips.drawn).toBe(5);
  });
});
