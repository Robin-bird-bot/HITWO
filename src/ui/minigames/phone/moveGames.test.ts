/**
 * The Move games on a phone (60-phone-controls.md, sections 8, 8.7, 8.9 and
 * 14; words from 59-60-game-text.md): each game has its scheme with the
 * strips and on-game gestures §8's table lists, the pop-up's phone rows in
 * the game text's words, the component reading it, and the plain rules
 * (Train!'s hop once per push, the hold games' one hold, Crossing's tap,
 * Hailstorm's flash, the RAKE stick).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { POPUPS } from '../../../minigames/popups';
import type { PhoneRow, TouchInput } from '../../../minigames/popups/types';
import { BERRY_PATCH_PHONE } from '../berryPatch/phoneBerryPatch';
import { CAMP_CLEANUP_PHONE } from '../campCleanup/phoneCampCleanup';
import { CORRAL_PHONE } from '../corral/phoneCorral';
import { FALLING_ROCKS_PHONE } from '../fallingRocks/phoneFallingRocks';
import { FLOOR_IS_LAVA_HINT, FLOOR_IS_LAVA_PHONE } from '../floorIsLava/phoneFloorIsLava';
import { aimFlashing, HAILSTORM_PHONE } from '../hailstorm/phoneHailstorm';
import {
  CROSSING_PHONE,
  crossingHop,
  RAFTING_PHONE,
  stickHop,
  TRAIN_PHONE,
} from '../lanes/phoneLanes';
import { LEAF_RAKER_PHONE, rakePointer } from '../leafRaker/phoneLeafRaker';
import { LINE_OFF_PHONE } from '../lineOff/phoneLineOff';
import { PILE_JUMP_PHONE } from '../pileJump/phonePileJump';
import { ROPE_SWING_PHONE } from '../ropeSwing/phoneRopeSwing';
import { ROCK_CLIMB_PHONE, TRAILS_PHONE } from '../signsTrails/phoneTrailsClimb';
import { SKETCHY_BRIDGE_PHONE } from '../sketchyBridge/phoneSketchyBridge';
import { holdChange, holdFrom, holdingNow, way4 } from './playTouch';
import type { PhoneControl, PhoneScheme } from './scheme';
import berrySource from '../berryPatch/BerryPatch.tsx?raw';
import campSource from '../campCleanup/CampCleanup.tsx?raw';
import corralSource from '../corral/Corral.tsx?raw';
import rocksSource from '../fallingRocks/FallingRocks.tsx?raw';
import lavaSource from '../floorIsLava/FloorIsLava.tsx?raw';
import hailSource from '../hailstorm/Hailstorm.tsx?raw';
import crossingSource from '../lanes/Crossing.tsx?raw';
import raftingSource from '../lanes/Rafting.tsx?raw';
import trainSource from '../lanes/Train.tsx?raw';
import rakerSource from '../leafRaker/LeafRaker.tsx?raw';
import lineOffSource from '../lineOff/LineOff.tsx?raw';
import pileSource from '../pileJump/PileJump.tsx?raw';
import ropeSource from '../ropeSwing/RopeSwing.tsx?raw';
import climbSource from '../signsTrails/RockClimb.tsx?raw';
import trailsSource from '../signsTrails/Trails.tsx?raw';
import bridgeSource from '../sketchyBridge/SketchyBridge.tsx?raw';
import { unmarked } from '../../../test/tri';

/** A strip's control in short: `stick WALK x`, `button HOLD`. */
const short = (c: PhoneControl): string =>
  c.kind === 'stick'
    ? `stick ${c.label}${c.mode && c.mode !== 'eight' ? ` ${c.mode}` : ''}`
    : c.kind === 'button'
      ? `button ${unmarked(c.label)}`
      : c.kind === 'toggle'
        ? `toggle ${c.halves.join('/')}`
        : c.kind === 'pad'
          ? `pad ${unmarked(c.label)}`
          : `note ${c.text}`;

/**
 * A phone row as the pop-up reads it (PhoneSheet's TouchInputPic), in plain words: the
 * game text's ◀ and ▶, without the plain-text mark the strings carry (63, section 5.1).
 */
const word = (i: TouchInput): string =>
  i === 'or'
    ? 'or'
    : 'stick' in i
      ? `${i.stick === 'LEFT' ? 'Left' : 'Right'} stick`
      : 'swipe' in i
        ? `Swipe ${i.swipe}`
        : 'button' in i
          ? unmarked(i.button)
          : 'gesture' in i
            ? i.gesture
            : unmarked(i.finger);
const rowWords = (r: PhoneRow) => `${r.action}: ${r.inputs.map(word).join(' ')}`;
/** The game text's row and ours, the same but for commas and capitals. */
const plain = (t: string) => t.replace(/,/g, '').replace(/\s+/g, ' ').toLowerCase();

interface Expect {
  scheme: PhoneScheme;
  source: string;
  left: string[];
  right: string[];
  onGame: string[];
  /** The game text's "Phone Controls rows". */
  rows: string[];
}

/** §8's Move table (Dodge is the kit's, tested in phoneDodge.test.ts). */
const MOVE: Record<string, Expect> = {
  crossing: {
    scheme: CROSSING_PHONE,
    source: crossingSource,
    left: [],
    right: [],
    onGame: ['swipe', 'tap'],
    rows: ['HOP: Swipe that way', 'HOP FORWARD: Tap'],
  },
  train: {
    scheme: TRAIN_PHONE,
    source: trainSource,
    left: ['stick RUN x'],
    right: [],
    onGame: ['swipe'],
    rows: ['RUN: Left stick', 'HOP TRACKS: Push up or down, or swipe'],
  },
  rafting: {
    scheme: RAFTING_PHONE,
    source: raftingSource,
    left: ['button ◀ PADDLE'],
    right: ['button PADDLE ▶'],
    onGame: ['tap'],
    rows: ['PADDLE: ◀ PADDLE or PADDLE ▶, or tap a side'],
  },
  trails: {
    scheme: TRAILS_PHONE,
    source: trailsSource,
    // STEER: BUTTONS · STICK (64, section 10): Pile Dive's buttons and rows.
    left: ['button ◀ STEER', 'stick STEER x'],
    right: ['button STEER ▶'],
    onGame: [],
    rows: ['STEER: ◀ STEER STEER ▶', 'STEER: Left stick'],
  },
  rockClimb: {
    scheme: ROCK_CLIMB_PHONE,
    source: climbSource,
    left: [],
    right: ['button HOLD'],
    onGame: ['hold', 'tap'],
    rows: ['STOP THE ARROW: Hold', 'JUMP: Let go', 'GRAB: Tap a hold'],
  },
  sketchyBridge: {
    scheme: SKETCHY_BRIDGE_PHONE,
    source: bridgeSource,
    left: [],
    right: ['button HOLD'],
    onGame: ['hold'],
    rows: ['HOLD: Hold anywhere, or HOLD'],
  },
  fallingRocks: {
    scheme: FALLING_ROCKS_PHONE,
    source: rocksSource,
    // WALK: BUTTONS · STICK (64, section 10; 64-game-text.md).
    left: ['button ◀ BACK UP', 'stick WALK x'],
    right: ['button WALK ▶'],
    onGame: [],
    rows: [
      'WALK: WALK ▶ ◀ BACK UP',
      'WALK, BACK UP: WALK ▶ ◀ BACK UP',
      'WALK: Left stick',
      'WALK, BACK UP: Left stick',
    ],
  },
  campCleanup: {
    scheme: CAMP_CLEANUP_PHONE,
    source: campSource,
    left: [],
    right: [],
    onGame: ['swipe'],
    rows: ['STEER: Swipe'],
  },
  lineOff: {
    scheme: LINE_OFF_PHONE,
    source: lineOffSource,
    left: [],
    right: [],
    onGame: ['swipe'],
    rows: ['STEER: Swipe'],
  },
  ropeSwing: {
    scheme: ROPE_SWING_PHONE,
    source: ropeSource,
    left: [],
    right: ['button HOLD'],
    onGame: ['hold'],
    rows: ['POWER UP: Hold', 'JUMP: Let go'],
  },
  floorIsLava: {
    scheme: FLOOR_IS_LAVA_PHONE,
    source: lavaSource,
    // MOVE: TOUCH · STICK (64, section 9): the pads, holds, swipes and double taps with TOUCH;
    // today's stick, JUMP and tap with STICK.
    left: ['pad ◀', 'stick RUN x'],
    right: ['pad ▶', 'button JUMP'],
    onGame: ['hold', 'swipe', 'double tap', 'tap'],
    rows: [
      'MOVE: Hold a side',
      'RUN: Hold a side',
      'JUMP: Swipe up, or up and to a side',
      'THROW: Tap twice (from Tier II)',
      'MOVE: Left stick',
      'RUN: Left stick',
      'JUMP: JUMP',
      'THROW A ROCK: Tap where',
    ],
  },
  berryPatch: {
    scheme: BERRY_PATCH_PHONE,
    source: berrySource,
    // MOVE: STICK · SWIPE (64, section 7): the stick only with STICK, the swipes and taps with SWIPE.
    left: ['stick WALK four'],
    right: ['button HONEY'],
    onGame: ['swipe', 'tap'],
    rows: [
      'MOVE: Left stick',
      'WALK: Left stick',
      'DROP HONEY: HONEY',
      'MOVE: Swipe that way',
      'WALK: Swipe that way',
      'STOP: Tap',
      'HONEY: HONEY',
    ],
  },
  hailstorm: {
    scheme: HAILSTORM_PHONE,
    source: hailSource,
    // AIM: TAP · STICK (63, section 11): the stick and THROW only with STICK, the tap only with TAP.
    left: ['stick AIM'],
    right: ['button THROW'],
    onGame: ['tap'],
    rows: ['AIM: Tap where', 'AIM: Left stick THROW'],
  },
  corral: {
    scheme: CORRAL_PHONE,
    source: corralSource,
    // MOVE: STICK · SWIPE (64, section 7).
    left: ['stick WALK four'],
    right: [],
    onGame: ['swipe', 'tap'],
    rows: [
      'MOVE: Left stick',
      'WALK: Left stick',
      'MOVE: Swipe that way',
      'WALK: Swipe that way',
      'STOP: Tap',
    ],
  },
  pileJump: {
    scheme: PILE_JUMP_PHONE,
    source: pileSource,
    // STEER: BUTTONS · STICK (63, section 12): the buttons with BUTTONS, the stick with STICK.
    left: ['button ◀ STEER', 'stick STEER x'],
    right: ['button STEER ▶'],
    onGame: [],
    rows: ['STEER: ◀ STEER STEER ▶', 'STEER: Left stick'],
  },
  leafRaker: {
    scheme: LEAF_RAKER_PHONE,
    source: rakerSource,
    // RAKE: DRAG · STICKS (64, section 8): the sticks only with STICKS; a drag either way.
    left: ['stick WALK'],
    right: ['stick RAKE'],
    onGame: ['drag', 'drag'],
    rows: [
      'RAKE: Drag on the lawn',
      'RAKE: Left stick Right stick',
      'WALK: Left stick',
      'AIM THE RAKE: Right stick, or drag',
    ],
  },
};

describe('every Move game has its phone scheme (section 8)', () => {
  it.each(Object.entries(MOVE))('%s: the strips and the gestures the table lists', (id, e) => {
    expect(e.scheme.game).toBe(id);
    expect((e.scheme.left ?? []).map(short)).toEqual(e.left);
    expect((e.scheme.right ?? []).map(short)).toEqual(e.right);
    expect((e.scheme.onGame ?? []).map((g) => g.gesture)).toEqual(e.onGame);
  });

  it.each(Object.entries(MOVE))(
    '%s: the pop-up’s phone rows, in the game text’s words',
    (id, e) => {
      const rows = POPUPS[id]?.phoneControls ?? [];
      expect(rows.map(rowWords).map(plain)).toEqual(e.rows.map(plain));
    },
  );

  it.each(Object.entries(MOVE))('%s: the computer’s rows name no finger (by device)', (id) => {
    const computer = POPUPS[id]!.controls.flatMap((c) => c.inputs);
    // Hailstorm's THROW is the shared tapRow (Click or Tap): left as it is.
    const fingers = computer.filter((i) => i !== 'or' && 'finger' in i);
    expect(
      fingers.filter((i) => id !== 'hailstorm' || !('finger' in i && i.finger === 'Tap')),
    ).toEqual([]);
  });

  it.each(Object.entries(MOVE))('%s: the game reads its scheme', (_id, e) => {
    expect(e.source).toMatch(/usePhoneInput\(\s*[A-Z_]+_PHONE/);
    // The old in-scene Pad is gone: the strips have the controls now.
    expect(e.source).not.toContain('<Pad');
    expect(e.source).not.toContain('isPhone');
  });

  it('the phone hints are the game text’s', () => {
    expect(TRAIN_PHONE.hint).toBe('STICK RUNS · PUSH UP OR DOWN TO HOP · GRAB THE GLOWING GEAR');
    expect(RAFTING_PHONE.hint).toBe('TAP A PADDLE · THE RAFT KEEPS DRIFTING');
    expect(BERRY_PATCH_PHONE.hint).toBe(
      'STICK WALKS · ANY BERRY COUNTS FOR ITS COLOR · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS',
    );
    expect(LEAF_RAKER_PHONE.hint).toBe('LEFT STICK WALKS · RIGHT STICK POINTS THE RAKE');
    expect(FLOOR_IS_LAVA_HINT.rocks).toBe('STICK RUNS · JUMP · TAP TO THROW A ROCK');
    expect(ROPE_SWING_PHONE.hint).toBe('HOLD TO POWER UP · LET GO TO JUMP');
    expect(HAILSTORM_PHONE.hint).toBe('TAP TO THROW A SNOWBALL THERE');
    expect(HAILSTORM_PHONE.hints?.stick).toBe('AIM WITH THE STICK · HOLD THROW');
    expect(PILE_JUMP_PHONE.hints?.buttons).toBe('HOLD A SIDE TO STEER');
    expect(CORRAL_PHONE.hint).toBe('STICK WALKS THE FENCE · STEP OFF TO LAY ROPE');
    expect(pileSource).toContain("phone: 'STICK STEERS · LAND IN THE PILE'");
    expect(pileSource).toContain("phone: 'STICK STEERS · LAND IN THE DEEP WATER'");
    expect(trailsSource).toContain('TRAILS_PHONE_HINT');
  });

  it('the sticks built on keys: Berry Patch and Corral four ways, the left-right games x only', () => {
    for (const s of [BERRY_PATCH_PHONE, CORRAL_PHONE])
      expect(s.left?.[0]).toMatchObject({ mode: 'four', keys: true });
    for (const s of [
      TRAILS_PHONE,
      PILE_JUMP_PHONE,
      FALLING_ROCKS_PHONE,
      TRAIN_PHONE,
      FLOOR_IS_LAVA_PHONE,
    ])
      expect(s.left?.find((c) => c.kind === 'stick')).toMatchObject({ mode: 'x', keys: true });
    // STEER: BUTTONS (63, section 12): tall like Rafting's paddles, holding ← and →.
    expect(PILE_JUMP_PHONE.left?.[0]).toMatchObject({
      key: 'ArrowLeft',
      size: 'tall',
      when: 'buttons',
    });
    expect(PILE_JUMP_PHONE.right?.[0]).toMatchObject({
      key: 'ArrowRight',
      size: 'tall',
      when: 'buttons',
    });
    // Buttons that are keys: JUMP is Space, HONEY is E, the paddles the arrows.
    expect(FLOOR_IS_LAVA_PHONE.right?.find((c) => c.kind === 'button')).toMatchObject({
      key: ' ',
      size: 'jump',
    });
    expect(BERRY_PATCH_PHONE.right?.[0]).toMatchObject({ key: 'e' });
    expect(RAFTING_PHONE.left?.[0]).toMatchObject({ key: 'ArrowLeft', size: 'tall' });
    expect(RAFTING_PHONE.right?.[0]).toMatchObject({ key: 'ArrowRight', size: 'tall' });
  });
});

describe('Crossing: a swipe hops that way, a tap hops forward', () => {
  it('maps each gesture', () => {
    expect(crossingHop({ kind: 'tap' })).toBe('up');
    for (const w of ['up', 'down', 'left', 'right'] as const)
      expect(crossingHop({ kind: 'swipe', way: w })).toBe(w);
    expect(way4('up-left')).toBeNull();
  });
});

describe('Train!: the RUN stick hops a track once per push', () => {
  const T = BALANCE.phone.move.train;
  it('past [0.6] up or down hops, then waits for the stick to come back', () => {
    let armed = true;
    const hops: number[] = [];
    // Push up and hold it there: one hop.
    for (const y of [0, -0.3, -0.7, -0.9, -1, -0.8, -0.65]) {
      const r = stickHop(armed, y);
      armed = r.armed;
      if (r.hop) hops.push(r.hop);
    }
    expect(hops).toEqual([-1]);
    // Back to the middle, then down: a second hop.
    for (const y of [-0.4, -0.1, 0.2, 0.7, 1]) {
      const r = stickHop(armed, y);
      armed = r.armed;
      if (r.hop) hops.push(r.hop);
    }
    expect(hops).toEqual([-1, 1]);
  });

  it('a push short of [0.6] never hops; it re-arms under [0.3]', () => {
    expect(stickHop(true, T.hopPush - 0.01)).toEqual({ hop: 0, armed: true });
    expect(stickHop(false, T.rearm + 0.01)).toEqual({ hop: 0, armed: false });
    expect(stickHop(false, T.rearm - 0.01)).toEqual({ hop: 0, armed: true });
  });
});

describe('the hold games: anywhere on the game or the strip’s button is one hold (section 8.9)', () => {
  it('held while either holds; a press with the first holder, a release with the last', () => {
    expect(holdingNow(false, 0)).toBe(false);
    expect(holdingNow(true, 0)).toBe(true);
    expect(holdingNow(false, 2)).toBe(true);
    // A finger lands, the button too, the finger lifts (still held), the button lifts.
    const steps: [boolean, number][] = [
      [false, 1],
      [true, 1],
      [true, 0],
      [false, 0],
    ];
    let was = false;
    const changes = steps.map(([b, f]) => {
      const now = holdingNow(b, f);
      const c = holdChange(was, now);
      was = now;
      return c;
    });
    expect(changes).toEqual(['press', null, null, 'release']);
  });

  it('who started it: the button alone, or a finger on the game', () => {
    expect(holdFrom(true, 0)).toBe('button');
    expect(holdFrom(false, 1)).toBe('finger');
    expect(holdFrom(true, 1)).toBe('finger');
  });
});

describe('Hailstorm and Leaf Raker', () => {
  it('Hailstorm: the aim line flashes for [0.2 s] after a tap’s throw', () => {
    const sec = BALANCE.phone.move.hailstorm.flashSec;
    expect(aimFlashing(null, 3)).toBe(false);
    expect(aimFlashing(3, 3)).toBe(true);
    expect(aimFlashing(3, 3 + sec / 2)).toBe(true);
    expect(aimFlashing(3, 3 + sec)).toBe(false);
  });

  it('Leaf Raker: the RAKE stick points the rake its way, and let go it stays', () => {
    const far = BALANCE.phone.move.leafRaker.rakeFar;
    const mid = BALANCE.minigames.leafRaker.middle;
    expect(rakePointer({ x: 0, y: 0, push: 0 })).toBeNull();
    const right = rakePointer({ x: 0.5, y: 0, push: 0.5 })!;
    expect(right.x).toBeCloseTo(mid.x + far);
    expect(right.y).toBeCloseTo(mid.y);
    const up = rakePointer({ x: 0, y: -1, push: 1 })!;
    expect(up.y).toBeCloseTo(mid.y - far);
    expect(far).toBeGreaterThan(BALANCE.minigames.leafRaker.minAim);
  });
});
