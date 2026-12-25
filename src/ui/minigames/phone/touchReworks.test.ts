/**
 * The touch reworks (64-touch-reworks.md, sections 3 and 6 to 8; words from
 * 64-game-text.md): the switches and their rows, Cocoa Counter's TAP, Berry
 * Patch's and Corral's SWIPE and Leaf Raker's DRAG.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import {
  newBerryPatch,
  tick as berryTick,
  type BerryPatchState,
} from '../../../minigames/berryPatch/logic';
import { isPath } from '../../../minigames/berryPatch/mazes';
import {
  boostedBrewer,
  BREWER_AT,
  BREWER_H,
  BREWER_W,
  counterY,
  eDoes,
  KITCHEN,
  newCocoaCounter,
  spotAt,
  tick as cocoaTick,
  type CocoaCounterState,
} from '../../../minigames/cocoaCounter/logic';
import { COLS, newCorral, ROWS, tick as corralTick } from '../../../minigames/corral/logic';
import {
  dragTo,
  headOf,
  newLeafRaker,
  tick as rakerTick,
} from '../../../minigames/leafRaker/logic';
import { POPUPS, type PhoneRow, type TouchInput } from '../../../minigames/popups';
import { phoneRowsFor } from '../../../minigames/popups/types';
import { BERRY_PATCH_PHONE, berrySwipe } from '../berryPatch/phoneBerryPatch';
import berrySource from '../berryPatch/BerryPatch.tsx?raw';
import { COUNTER_H } from '../cocoaCounter/art';
import cocoaSource from '../cocoaCounter/CocoaCounter.tsx?raw';
import {
  cocoaTap,
  doKept,
  holdBrew,
  keepSwipe,
  onTheWay,
  PHONE as COCOA_PHONE,
  swipeAt,
  tapTarget,
} from '../cocoaCounter/phoneCocoaCounter';
import corralSource from '../corral/Corral.tsx?raw';
import { CORRAL_PHONE, corralSwipe } from '../corral/phoneCorral';
import rakerSource from '../leafRaker/LeafRaker.tsx?raw';
import { LEAF_RAKER_PHONE, rakeFinger } from '../leafRaker/phoneLeafRaker';
import type { Way } from './gestures';
import { phoneChoiceSetting, picksOf } from './choice';
import { controlsFor, hintFor, type PhoneControl, type PhoneScheme } from './scheme';

const T = BALANCE.phone.touch;
const LR = BALANCE.minigames.leafRaker;

/** A strip's controls in a few words: `stick WALK`, `button HONEY`. */
const said = (cs: readonly PhoneControl[]) =>
  cs.map((c) => (c.kind === 'toggle' || c.kind === 'note' ? c.kind : `${c.kind} ${c.label}`));
const strips = (p: PhoneScheme, choice: string) => ({
  left: said(controlsFor(p.left, choice)),
  right: said(controlsFor(p.right, choice)),
  game: (p.onGame ?? []).filter((g) => !g.when || g.when === choice).map((g) => g.gesture),
});

/** A phone row as the game text writes it: `STOP: Tap`. */
const word = (i: TouchInput) =>
  i === 'or'
    ? 'or'
    : 'stick' in i
      ? `${i.stick === 'LEFT' ? 'Left' : 'Right'} stick`
      : 'button' in i
        ? i.button
        : 'swipe' in i
          ? `Swipe ${i.swipe}`
          : 'gesture' in i
            ? i.gesture
            : i.finger;
/** The rows under the switch's own row for a pick (the switch's row shows the pill and the line). */
const rows = (id: string, choice: string) => {
  const action = POPUPS[id]!.phoneSwitch!.action;
  return phoneRowsFor(POPUPS[id]!.phoneControls ?? [], choice)
    .filter((r: PhoneRow) => r.action !== action || r !== firstRow(id, choice))
    .map((r: PhoneRow) => `${r.action}: ${r.inputs.map(word).join(' ')}`);
};
const firstRow = (id: string, choice: string) =>
  phoneRowsFor(POPUPS[id]!.phoneControls ?? [], choice)[0];

/** A browser's storage, for the remembered pick. */
function storage() {
  const values: Record<string, string> = {};
  return {
    values,
    getItem: (k: string) => values[k] ?? null,
    setItem: (k: string, v: string) => void (values[k] = v),
    removeItem: (k: string) => void delete values[k],
  };
}

describe('the switches (64, section 3)', () => {
  const SWITCHES = {
    cocoaCounter: {
      action: 'MOVE',
      picks: [
        [
          'tap',
          'TAP',
          'Tap a brewer or a counter to go there. Swipe down for a mug, swipe left to slide it.',
        ],
        ['stick', 'STICK', 'The stick walks. MUG pours and slides.'],
      ],
    },
    berryPatch: {
      action: 'MOVE',
      picks: [
        ['stick', 'STICK', 'The stick walks.'],
        ['swipe', 'SWIPE', 'Swipe to walk that way. Tap to stop.'],
      ],
    },
    corral: {
      action: 'MOVE',
      picks: [
        ['stick', 'STICK', 'The stick walks the fence.'],
        ['swipe', 'SWIPE', 'Swipe to walk that way. Tap to stop.'],
      ],
    },
    leafRaker: {
      action: 'RAKE',
      picks: [
        ['drag', 'DRAG', 'Drag the leaves where they go. The rake follows your finger.'],
        ['sticks', 'STICKS', 'The left stick walks, the right stick points the rake.'],
      ],
    },
  } as const;

  it('each switch’s words and lines, the first pick the default, remembered per game', () => {
    for (const [id, want] of Object.entries(SWITCHES)) {
      const sw = POPUPS[id]!.phoneSwitch!;
      expect(sw.action).toBe(want.action);
      expect(sw.picks.map((p) => [p.id, p.word, p.line])).toEqual(want.picks);
      expect(picksOf(id)).toEqual(want.picks.map((p) => p[0]));
      const setting = phoneChoiceSetting(id)!;
      expect(setting.key).toBe(`hitwo.controls.${id}`);
      const store = storage();
      expect(setting.read(store)).toBe(want.picks[0][0]);
      setting.write(store, want.picks[1][0]);
      expect(store.values).toEqual({ [`hitwo.controls.${id}`]: want.picks[1][0] });
      expect(setting.read(store)).toBe(want.picks[1][0]);
    }
  });

  it('each pick starts with the switch’s row, then its own rows; the old pick keeps today’s', () => {
    for (const id of Object.keys(SWITCHES))
      for (const pick of picksOf(id))
        expect(firstRow(id, pick)!.action).toBe(POPUPS[id]!.phoneSwitch!.action);
    expect(rows('cocoaCounter', 'tap')).toEqual([
      'GO: Tap a brewer or a counter',
      'TAKE A MUG: Swipe down at a brewer',
      'SLIDE A MUG: Swipe left at a counter',
      'BREW FASTER: Hold at an empty brewer',
    ]);
    expect(rows('cocoaCounter', 'stick')).toEqual(['WALK: Left stick', 'MUG: MUG']);
    expect(rows('berryPatch', 'swipe')).toEqual([
      'WALK: Swipe that way',
      'STOP: Tap',
      'HONEY: HONEY',
    ]);
    expect(rows('berryPatch', 'stick')).toEqual(['WALK: Left stick', 'DROP HONEY: HONEY']);
    expect(rows('corral', 'swipe')).toEqual(['WALK: Swipe that way', 'STOP: Tap']);
    expect(rows('corral', 'stick')).toEqual(['WALK: Left stick']);
    // DRAG's one row, RAKE: Drag on the lawn, is the switch's.
    expect(firstRow('leafRaker', 'drag')!.inputs).toEqual([{ finger: 'Drag on the lawn' }]);
    expect(rows('leafRaker', 'drag')).toEqual([]);
    expect(rows('leafRaker', 'sticks')).toEqual([
      'WALK: Left stick',
      'AIM THE RAKE: Right stick or Drag',
    ]);
  });

  it('the strips: the hint only, but HONEY in Berry Patch; the old picks as today', () => {
    expect(strips(COCOA_PHONE, 'tap')).toEqual({
      left: [],
      right: [],
      game: ['tap', 'swipe', 'hold'],
    });
    expect(strips(BERRY_PATCH_PHONE, 'swipe')).toEqual({
      left: [],
      right: ['button HONEY'],
      game: ['swipe', 'tap'],
    });
    expect(strips(CORRAL_PHONE, 'swipe')).toEqual({ left: [], right: [], game: ['swipe', 'tap'] });
    expect(strips(LEAF_RAKER_PHONE, 'drag')).toEqual({ left: [], right: [], game: ['drag'] });
    expect(strips(COCOA_PHONE, 'stick')).toEqual({
      left: ['stick WALK'],
      right: ['button MUG'],
      game: [],
    });
    expect(strips(BERRY_PATCH_PHONE, 'stick').left).toEqual(['stick WALK']);
    expect(strips(CORRAL_PHONE, 'stick').left).toEqual(['stick WALK']);
    expect(strips(LEAF_RAKER_PHONE, 'sticks')).toEqual({
      left: ['stick WALK'],
      right: ['stick RAKE'],
      game: ['drag'],
    });
  });

  it('the hints, at the top of the left strip', () => {
    expect(hintFor(COCOA_PHONE, 'tap')).toBe(
      'TAP A BREWER OR A COUNTER · SWIPE DOWN FOR A MUG · SWIPE LEFT TO SLIDE IT',
    );
    expect(hintFor(BERRY_PATCH_PHONE, 'swipe')).toBe(
      'SWIPE TO WALK · TAP TO STOP · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS',
    );
    expect(hintFor(CORRAL_PHONE, 'swipe')).toBe(
      'SWIPE TO WALK THE FENCE · TAP TO STOP · STEP OFF TO LAY ROPE',
    );
    expect(hintFor(LEAF_RAKER_PHONE, 'drag')).toBe(
      'DRAG THE LEAVES WHERE THEY GO · YOUR RAKE FOLLOWS YOUR FINGER',
    );
    // The old picks keep today's.
    expect(hintFor(COCOA_PHONE, 'stick')).toBe('STICK WALKS · MUG POURS AND SLIDES');
    expect(hintFor(LEAF_RAKER_PHONE, 'sticks')).toBe(
      'LEFT STICK WALKS · RIGHT STICK POINTS THE RAKE',
    );
  });
});

// ── Cocoa Counter: TAP (64, section 6) ──────────────────────────────────────

const DT = 1 / 120;

/** A shift with nobody coming in (and no chef). */
const quiet = (tier: 1 | 2 | 3 | 4 | 5 = 1): CocoaCounterState => ({
  ...newCocoaCounter({ tier }, ['a'], 1),
  nextIn: 999,
  chef: null,
});

/** Ticks until the hiker gets where they were going. */
const arrive = (s: CocoaCounterState) => {
  for (let i = 0; i < 1200 && onTheWay(s); i++) s = cocoaTick(s, DT);
  return s;
};

/** The middle of counter i, where it's drawn (its top is one above `counterY`). */
const counterMid = (i: number, counters: number) => counterY(i, counters) - 1 + COUNTER_H / 2;

describe('Cocoa Counter: TAP (64, section 6)', () => {
  it('the numbers: taps within [10] units, up to [3] swipes kept', () => {
    expect(T.cocoa.reach).toBe(10);
    expect(T.cocoa.keep).toBe(3);
  });

  it('a tap on a counter, anywhere along it, walks to its end', () => {
    const s = quiet(2);
    for (let i = 0; i < s.counters; i++)
      for (const x of [40, 110, 195])
        for (const dy of [-COUNTER_H / 2 - 9, 0, COUNTER_H / 2 + 9]) {
          const t = tapTarget(s, x, counterMid(i, s.counters) + dy);
          expect(t).toEqual({ what: 'counter', spot: s.kinds + i });
        }
    let walked = cocoaTap(s, { x: 80, y: counterMid(1, s.counters) });
    expect(onTheWay(walked)).toBe(true);
    walked = arrive(walked);
    expect(spotAt(walked)).toMatchObject({ what: 'counter', index: 1 });
  });

  it('where the counters’ bands overlap (Tiers III–V), the nearest counter', () => {
    for (const tier of [3, 4, 5] as const) {
      const s = quiet(tier);
      let overlap = false;
      for (let y = 0; y <= 240; y++) {
        const near = Array.from({ length: s.counters }, (_, i) => i).filter((i) => {
          const top = counterY(i, s.counters) - 1;
          return Math.max(top - y, 0, y - (top + COUNTER_H)) <= T.cocoa.reach;
        });
        if (near.length > 1) overlap = true;
        if (!near.length) continue;
        const nearest = near.reduce((a, b) =>
          Math.abs(y - counterMid(b, s.counters)) < Math.abs(y - counterMid(a, s.counters)) ? b : a,
        );
        expect(tapTarget(s, 100, y)).toEqual({ what: 'counter', spot: s.kinds + nearest });
      }
      expect(overlap).toBe(true);
    }
  });

  it('a tap on a brewer (or within [10] of it) walks to its front; the floor walks there', () => {
    const s = quiet(5);
    BREWER_AT.slice(0, s.kinds).forEach((b, kind) => {
      const spot = s.spots.findIndex((p) => p.what === 'brewer' && p.index === kind);
      expect(tapTarget(s, b.x + BREWER_W / 2, b.y + BREWER_H / 2)).toEqual({
        what: 'brewer',
        spot,
      });
      // Within [10] of its outer side (between two brewers, the nearer).
      const outside = kind % 2 === 0 ? b.x - 9 : b.x + BREWER_W + 9;
      expect(tapTarget(s, outside, b.y + 2)).toEqual({ what: 'brewer', spot });
      expect(tapTarget(s, kind % 2 === 0 ? b.x - 11 : b.x + BREWER_W + 11, b.y + 2)).not.toEqual({
        what: 'brewer',
        spot,
      });
    });
    const floor = { x: 262, y: 120 };
    expect(tapTarget(s, floor.x, floor.y)).toEqual({ what: 'floor', ...floor });
    const walked = cocoaTap(quiet(1), floor);
    expect(walked.goal).toEqual(floor);
  });

  it('a tap off the scene (a strip) picks nothing', () => {
    const s = quiet(2);
    const y = counterMid(0, s.counters);
    expect(tapTarget(s, -12, y)).toBeNull();
    expect(tapTarget(s, 330, 120)).toBeNull();
    expect(cocoaTap(s, { x: -12, y })).toBe(s);
    // Nor the HUD above the kitchen.
    expect(tapTarget(s, 262, KITCHEN.top - 12)).toBeNull();
  });

  it('swipe down at a brewer takes a mug (several, up to the tray); left at a counter slides', () => {
    let s = quiet();
    expect(eDoes(s)).toBe('take');
    s = swipeAt(s, 'down');
    expect(s.tray).toEqual([0]);
    expect(s.holding).toBe(false);
    for (let i = 0; i < 9; i++) s = swipeAt(s, 'down');
    expect(s.tray).toHaveLength(s.trayMax);
    s = arrive(cocoaTap(s, { x: 100, y: counterMid(2, s.counters) }));
    expect(eDoes(s)).toBe('slide');
    s = swipeAt(s, 'left');
    expect(s.tray).toHaveLength(s.trayMax - 1);
    expect(s.mugs.map((m) => [m.counter, m.kind])).toEqual([[2, 0]]);
  });

  it('a swipe the wrong way, or with nothing to do, does nothing', () => {
    const atBrewer = quiet();
    for (const way of ['left', 'right', 'up'] as Way[])
      expect(swipeAt(atBrewer, way)).toBe(atBrewer);
    const full = { ...atBrewer, tray: Array.from({ length: atBrewer.trayMax }, () => 0) };
    expect(swipeAt(full, 'down')).toBe(full);
    const atCounter = arrive(cocoaTap({ ...atBrewer, tray: [1] }, { x: 100, y: counterMid(0, 3) }));
    for (const way of ['down', 'right', 'up'] as Way[])
      expect(swipeAt(atCounter, way)).toBe(atCounter);
    const empty = { ...atCounter, tray: [] };
    expect(swipeAt(empty, 'left')).toBe(empty);
  });

  it('swipes on the way are kept, up to [3], and done on arrival, in order', () => {
    let s: CocoaCounterState = { ...quiet(), trayMax: 6, tray: [0, 1, 0, 1, 1] };
    s = cocoaTap(s, { x: 100, y: counterMid(1, s.counters) });
    expect(onTheWay(s)).toBe(true);
    let kept: readonly Way[] = [];
    for (const way of ['left', 'left', 'left', 'left'] as Way[]) kept = keepSwipe(kept, way);
    expect(kept).toEqual(['left', 'left', 'left']);
    // Not yet there: nothing happens.
    expect(doKept(s, kept)).toBe(s);
    s = doKept(arrive(s), kept);
    expect(s.tray).toEqual([1, 1]);
    expect(s.mugs.map((m) => m.kind)).toEqual([0, 1, 0]);
    expect(s.mugs.every((m) => m.counter === 1)).toBe(true);
  });

  it('a new tap clears the swipes kept; swipes and holds count from the strips too', () => {
    expect(cocoaSource).toMatch(
      /onTap\(at\) \{\s*if \(!tapTarget\(game, at\.x, at\.y\)\) return;\s*kept\.current = \[\];/,
    );
    expect(cocoaSource).toMatch(
      /onSwipe\(way\) \{\s*if \(onTheWay\(game\)\) \{\s*kept\.current = keepSwipe/,
    );
    expect(cocoaSource).toMatch(/running && tapPick,[\s\S]*?\},\s*4,\s*true,\s*\);/);
    expect(COCOA_PHONE.screen).toEqual(['tap']);
  });

  it('a hold at a dry brewer brews faster while it’s held', () => {
    const q = quiet();
    const dry: CocoaCounterState = { ...q, brewers: q.brewers.map((b) => ({ ...b, fill: 0 })) };
    let held = dry;
    let plain = dry;
    for (let i = 0; i < 30; i++) {
      held = cocoaTick(holdBrew(held), DT);
      plain = cocoaTick(plain, DT);
    }
    expect(held.holding).toBe(true);
    expect(boostedBrewer(held)).toBe(0);
    expect(held.brewers[0]!.brew).toBeGreaterThan(plain.brewers[0]!.brew);
    // With cocoa in it again, E comes up; nor does a hold anywhere else hold E.
    const refilled = { ...held, brewers: held.brewers.map((b) => ({ ...b, fill: 2 })) };
    expect(holdBrew(refilled).holding).toBe(false);
    const atCounter = arrive(cocoaTap(q, { x: 100, y: counterMid(0, q.counters) }));
    expect(holdBrew(atCounter)).toBe(atCounter);
    // Lifted, E comes up.
    expect(cocoaSource).toMatch(/holder\.current = null;\s*act\('release'\);/);
  });
});

// ── Berry Patch and Corral: SWIPE (64, section 7) ───────────────────────────

const FRAME = 1 / 60;

/**
 * A Berry Patch where the hiker walks right through a tile with a hedge
 * above it, toward one with an opening above.
 */
function berryBeforeOpening(): BerryPatchState {
  const s = newBerryPatch({ tier: 1, bears: 1 }, ['finn'], 7);
  const m = s.maze;
  for (let y = 1; y < m.rows; y++)
    for (let x = 2; x < m.cols; x++)
      if (
        isPath(m, x, y) &&
        isPath(m, x - 1, y) &&
        isPath(m, x - 2, y) &&
        isPath(m, x, y - 1) &&
        !isPath(m, x - 1, y - 1) &&
        !isPath(m, x - 2, y - 1)
      )
        return { ...s, hiker: { x: x - 2, y, dir: 1, k: 0.5 }, want: 1, facing: 1 };
  throw new Error('no opening up in the maze');
}

describe('SWIPE (64, section 7)', () => {
  it('Berry Patch: a swipe holds its way, as a held key does; a tap lets go', () => {
    const s = berryBeforeOpening();
    expect(berrySwipe(s, 'up').want).toBe(0);
    expect(berrySwipe(s, 'right').want).toBe(1);
    expect(berrySwipe(s, 'down').want).toBe(2);
    expect(berrySwipe(s, 'left').want).toBe(3);
    expect(berrySwipe(s, 'tap').want).toBeNull();
    // A slant (eight ways only) does nothing.
    expect(berrySwipe(s, 'up-left' as Way)).toBe(s);
  });

  it('Berry Patch: a swipe keeps walking, and a tap stops at the next tile', () => {
    const start = berryBeforeOpening();
    let s = berrySwipe(
      { ...start, want: null, hiker: { ...start.hiker, dir: null, k: 0 } },
      'right',
    );
    const x0 = s.hiker.x;
    for (let i = 0; i < 60 && s.hiker.x < x0 + 1; i++) s = berryTick(s, FRAME);
    expect(s.hiker.x).toBeGreaterThanOrEqual(x0 + 1);
    // Still walking, with nothing held.
    s = berryTick(s, FRAME);
    expect(s.hiker.dir).not.toBeNull();
    // A tap: they stop on the next tile.
    s = berrySwipe(s, 'tap');
    for (let i = 0; i < 60; i++) s = berryTick(s, FRAME);
    expect(s.hiker.dir).toBeNull();
    expect(s.hiker.k).toBe(0);
  });

  it('Berry Patch: a swipe into a hedge is kept, and the hiker turns at the next opening', () => {
    const start = berryBeforeOpening();
    const opening = { x: start.hiker.x + 2, y: start.hiker.y };
    let s = berrySwipe(start, 'up');
    // They carry on as they were, past the hedge...
    for (let i = 0; i < 6; i++) s = berryTick(s, FRAME);
    expect(s.hiker.y).toBe(opening.y);
    // ...and turn up at the opening.
    for (let i = 0; i < 90 && s.hiker.y === opening.y; i++) s = berryTick(s, FRAME);
    expect(s.facing).toBe(0);
    expect(s.hiker.x).toBe(opening.x);
  });

  it('Corral: a swipe keeps walking, into a corner of the fence it stops with the way held', () => {
    let s = { ...newCorral({ tier: 1 }, ['finn'], 3), grace: 99 };
    s = { ...s, hiker: { x: COLS - 4, y: ROWS - 1 } };
    s = corralSwipe(s, 'right');
    for (let i = 0; i < 120; i++) s = corralTick(s, FRAME);
    expect(s.hiker).toEqual({ x: COLS - 1, y: ROWS - 1 });
    expect(s.held).toBe(1);
    // A new swipe moves on.
    s = corralSwipe(s, 'up');
    for (let i = 0; i < 30; i++) s = corralTick(s, FRAME);
    expect(s.hiker.x).toBe(COLS - 1);
    expect(s.hiker.y).toBeLessThan(ROWS - 1);
  });

  it('Corral: a tap stops at once', () => {
    let s = { ...newCorral({ tier: 1 }, ['finn'], 3), grace: 99 };
    s = corralSwipe({ ...s, hiker: { x: 2, y: ROWS - 1 } }, 'right');
    for (let i = 0; i < 20; i++) s = corralTick(s, FRAME);
    s = corralSwipe(s, 'tap');
    expect(s.held).toBeNull();
    const at = s.hiker;
    for (let i = 0; i < 60; i++) s = corralTick(s, FRAME);
    expect(s.hiker).toEqual(at);
  });

  it('the games take swipes and taps from the strips too, only with SWIPE', () => {
    // (Online a swipe goes to everyone, so both go through `swiped`.)
    for (const src of [berrySource, corralSource]) {
      expect(src).toContain("const swipe = phone.on && phone.choice === 'swipe';");
      expect(src).toMatch(/running && swipe,[\s\S]*?onSwipe: swiped,[\s\S]*?4,\s*true,/);
    }
    expect(berrySource).toMatch(/const swiped = [^;]*?swipeMove\(way\);/);
    expect(corralSource).toMatch(/const swiped = [^;]*?corralSwipe\(game, way\);/);
    expect(BERRY_PATCH_PHONE.screen).toEqual(['swipe']);
    expect(CORRAL_PHONE.screen).toEqual(['swipe']);
  });
});

// ── Leaf Raker: DRAG (64, section 8) ────────────────────────────────────────

describe('Leaf Raker: DRAG (64, section 8)', () => {
  const fresh = () => newLeafRaker({ tier: 1 }, ['finn'], 5);
  const run = (s: ReturnType<typeof fresh>, sec: number) => {
    for (let i = 0; i < Math.round(sec / FRAME); i++) s = rakerTick(s, FRAME);
    return s;
  };

  it('the numbers: walk [70], reach [26]', () => {
    expect(LR.walk).toBe(70);
    expect(LR.reach).toBe(26);
  });

  it('the rake points at the finger and the hiker follows to stand [26] behind it', () => {
    let s = fresh();
    const finger = { x: s.x + 100, y: s.y + 20 };
    s = dragTo(s, finger);
    // At [70] a second.
    const step = run(s, 0.5);
    expect(Math.hypot(step.x - s.x, step.y - s.y)).toBeCloseTo(35, 0);
    s = run(s, 3);
    expect(Math.hypot(finger.x - s.x, finger.y - s.y)).toBeCloseTo(LR.reach, 1);
    expect(s.angle).toBeCloseTo(Math.atan2(finger.y - s.y, finger.x - s.x), 3);
    // So the head ends up under the finger.
    const head = headOf(s);
    expect(Math.hypot(head.cx - finger.x, head.cy - finger.y)).toBeLessThan(1);
  });

  it('within the reach, they stand and only the rake turns (at the game’s turn speed)', () => {
    let s = fresh();
    const finger = { x: s.x - 12, y: s.y + 10 };
    s = dragTo(s, finger);
    const one = rakerTick(s, FRAME);
    expect([one.x, one.y]).toEqual([s.x, s.y]);
    expect(Math.abs(one.angle - s.angle)).toBeLessThanOrEqual(LR.turnRate * FRAME + 1e-9);
    const later = run(s, 1);
    expect([later.x, later.y]).toEqual([s.x, s.y]);
    expect(later.angle).toBeCloseTo(Math.atan2(10, -12), 3);
  });

  it('let go: the hiker stops where they are, and the rake stays', () => {
    let s = run(dragTo(fresh(), { x: 280, y: 60 }), 0.4);
    s = dragTo(s, null);
    expect(s.drag).toBeNull();
    const after = run(s, 1);
    expect([after.x, after.y, after.angle]).toEqual([s.x, s.y, s.angle]);
  });

  it('a second finger does nothing', () => {
    let r = rakeFinger(null, 1, 'down');
    expect(r).toEqual({ raking: 1, mine: true });
    r = rakeFinger(r.raking, 2, 'down');
    expect(r).toEqual({ raking: 1, mine: false });
    r = rakeFinger(r.raking, 2, 'up');
    expect(r).toEqual({ raking: 1, mine: false });
    r = rakeFinger(r.raking, 1, 'up');
    expect(r).toEqual({ raking: null, mine: true });
    // In the game: only the raking finger's drags move it.
    expect(rakerSource).toContain('if (finger === raking.current) setGame((s) => dragTo(s, p));');
  });

  it('only with DRAG; STICKS keeps today’s pointer', () => {
    expect(rakerSource).toContain("const dragPick = phone.on && phone.choice === 'drag';");
    expect(rakerSource).toMatch(/\{\.\.\.\(dragPick\s*\? touch\s*: \{/);
  });
});
