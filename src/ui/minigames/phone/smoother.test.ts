/**
 * The phone patch's controls (63-phone-patch.md, sections 9 to 14): the
 * stick's leash, four ways from [0.25] without flicker, early turns in
 * Berry Patch and Corral, Float's area, AIM: TAP · STICK, STEER: BUTTONS ·
 * STICK, Traildle's bigger signs, Sing-Along's thirds and the flashlight's
 * quick tap.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import {
  newBerryPatch,
  steer,
  tick as berryTick,
  type BerryPatchState,
  type Dir as BerryDir,
} from '../../../minigames/berryPatch/logic';
import { isPath } from '../../../minigames/berryPatch/mazes';
import {
  canStep,
  COLS,
  FENCE,
  hold,
  newCorral,
  ROWS,
  tick as corralTick,
  type CorralState,
  type Dir as CorralDir,
} from '../../../minigames/corral/logic';
import { AIM_FIELD, newEmberWatch, tick as emberTick } from '../../../minigames/emberWatch/logic';
import { HERO, newHailstorm, tick as hailTick } from '../../../minigames/hailstorm/logic';
import { POPUPS } from '../../../minigames/popups';
import {
  newSquirrelTheft,
  skipIntro,
  tick as squirrelTick,
} from '../../../minigames/squirrelTheft/logic';
import { unmarked } from '../../../test/tri';
import { berryEarly, BERRY_PATCH_PHONE } from '../berryPatch/phoneBerryPatch';
import { laneAt, padFor } from '../campfireSingAlong/phoneCampfireSingAlong';
import { CORRAL_INPUT, corralEarly, type CorralInput } from '../corral/phoneCorral';
import { EMBER_AIM_BOX, EMBER_MARK_HALF, throwAtAim } from '../emberWatch/phoneEmberWatch';
import {
  aimThrough,
  CROSS_HALF,
  HAIL_AIM_BOX,
  HAILSTORM_PHONE,
  throwThrough,
} from '../hailstorm/phoneHailstorm';
import { PILE_JUMP_PHONE } from '../pileJump/phonePileJump';
import {
  CLOCK_BOTTOM,
  SQUIRREL_AIM_BOX,
  SQUIRREL_MARK,
  throwAtMark,
} from '../squirrelTheft/phoneSquirrelTheft';
import { BAR_TOP, HUD_BOTTOM } from './layout';
import { guessPlaces, signHalf } from '../traildle/layout';
import sheetSource from '../PhoneSheet.tsx?raw';
import berrySource from '../berryPatch/BerryPatch.tsx?raw';
import corralSource from '../corral/Corral.tsx?raw';
import flashSource from './useFlashlight.ts?raw';
import { aimWay, moveMark, throwsNow } from './aim';
import { earlyWay, NO_TURN, type EarlyTurn } from './earlyTurn';
import { lightFollows, lightTap } from './light';
import { phoneChoiceSetting, picksOf } from './choice';
import { PhoneControls } from './PhoneGameLayer';
import { controlsFor, floatReachPx, hintFor } from './scheme';
import { createPhoneStore, PhoneStoreContext } from './store';
import { fourWay, leash, stickToKeys, stickVector } from './stickMath';

const S = BALANCE.phone.stick;
const FRAME = 1 / 60;

describe('the leash (63, section 9.1)', () => {
  const R = 26;

  it('within the reach the middle stays where it is', () => {
    expect(leash({ x: 0, y: 0 }, { x: 20, y: 0 }, R)).toEqual({ x: 0, y: 0 });
    expect(leash({ x: 5, y: 5 }, { x: 5, y: 5 + R }, R)).toEqual({ x: 5, y: 5 });
  });

  it('past it the middle follows the finger, one reach behind', () => {
    expect(leash({ x: 0, y: 0 }, { x: 40, y: 0 }, R)).toEqual({ x: 14, y: 0 });
    const m = leash({ x: 0, y: 0 }, { x: 30, y: 40 }, 25);
    expect(m.x).toBeCloseTo(15);
    expect(m.y).toBeCloseTo(20);
    expect(Math.hypot(30 - m.x, 40 - m.y)).toBeCloseTo(25);
  });

  it('so turning round needs only a short slide back, not a trip across the ring', () => {
    // Far to the right: the middle followed to 60 - R.
    const mid = leash({ x: 0, y: 0 }, { x: 60, y: 0 }, R);
    expect(mid.x).toBe(60 - R);
    // A slide back of a little over one reach now pushes left past the four-way line.
    const back = mid.x - R * 0.4;
    expect(fourWay(stickVector(back - mid.x, 0, R))).toBe('left');
    expect(60 - back).toBeLessThan(2 * R);
    // Without the leash (the middle at 0) the same finger still pushes right.
    expect(fourWay(stickVector(back, 0, R))).toBe('right');
  });
});

describe('four ways (63, sections 9.2 and 9.3)', () => {
  it('the numbers: four ways from [0.25], a dead zone of [0.08], [10°] past the diagonal', () => {
    expect(S.keyAxisFour).toBe(0.25);
    expect(S.deadZone).toBe(0.08);
    expect(S.turnDeg).toBe(10);
    expect(fourWay({ x: 0.24, y: 0 })).toBeNull();
    expect(fourWay({ x: 0.26, y: 0 })).toBe('right');
    expect(fourWay({ x: 0, y: -0.3 })).toBe('up');
  });

  it('no flicker: within 10° past the diagonal the way held stays', () => {
    const at = (deg: number) => ({
      x: Math.cos((deg * Math.PI) / 180),
      y: -Math.sin((deg * Math.PI) / 180),
    });
    // Holding right, the thumb wobbles round the diagonal up-right (45°).
    for (const deg of [40, 44, 46, 50, 54]) expect(fourWay(at(deg), 'right')).toBe('right');
    // More than 10° past it: up.
    expect(fourWay(at(56), 'right')).toBe('up');
    // And back from up the same: up stays until 10° past the diagonal toward right.
    for (const deg of [50, 46, 40, 36]) expect(fourWay(at(deg), 'up')).toBe('up');
    expect(fourWay(at(34), 'up')).toBe('right');
    // Straight back turns at once.
    expect(fourWay({ x: -1, y: 0 }, 'right')).toBe('left');
  });

  it('the stick’s keys carry the way held from frame to frame', () => {
    const d = { x: Math.cos(0.87), y: -Math.sin(0.87) }; // about 50°
    const right = stickToKeys({ x: 1, y: 0 }, 'four');
    expect(right.right).toBe(true);
    expect(stickToKeys(d, 'four', S, right)).toMatchObject({ right: true, up: false });
    // A fresh push at 50° holds the nearest: up.
    expect(stickToKeys(d, 'four')).toMatchObject({ right: false, up: true });
  });
});

describe('early turns (63, section 9.4)', () => {
  it('a way pushed a moment early is remembered for [0.2 s]', () => {
    expect(S.earlySec).toBe(0.2);
    // Moving right (1), up (0) pushed at 1.0 then let go.
    let t: EarlyTurn = NO_TURN;
    let f = earlyWay(t, 0, 1, 1.0);
    expect(f.way).toBe(0);
    t = f.turn;
    f = earlyWay(t, null, 1, 1.1);
    expect(f.way).toBe(0);
    f = earlyWay(t, null, 1, 1.25);
    expect(f.way).toBeNull();
  });

  it('a blocked turn keeps walking the old way for [0.2 s], never a turn straight back', () => {
    const blocked = (d: number) => d !== 2;
    let f = earlyWay(NO_TURN, 2, 1, 5, blocked);
    expect(f.way).toBe(1);
    f = earlyWay(f.turn, 2, 1, 5.15, blocked);
    expect(f.way).toBe(1);
    f = earlyWay(f.turn, 2, 1, 5.25, blocked);
    expect(f.way).toBe(2);
    // Straight back (left, 3) at once.
    expect(earlyWay(NO_TURN, 3, 1, 5, () => false).way).toBe(3);
  });

  /** A Berry Patch where the hiker walks right, half a tile short of a turn up. */
  function berryAtTurn(): BerryPatchState {
    const s = newBerryPatch({ tier: 1, bears: 1 }, ['finn'], 7);
    const m = s.maze;
    for (let y = 1; y < m.rows; y++)
      for (let x = 1; x < m.cols; x++)
        if (isPath(m, x, y) && isPath(m, x - 1, y) && isPath(m, x, y - 1))
          return {
            ...s,
            hiker: { x: x - 1, y, dir: 1, k: 0.5 },
            want: 1,
            facing: 1,
          };
    throw new Error('no turn up in the maze');
  }

  it('Berry Patch: up pushed and let go 0.07 s before the turn still turns there', () => {
    const start = berryAtTurn();
    const T = { x: start.hiker.x + 1, y: start.hiker.y };
    /** Up for two frames, then the thumb lets go. */
    const heldAt = (frame: number): BerryDir | null => (frame < 2 ? 0 : null);
    // With the keys only (as on a computer): the hiker stops on the tile.
    let keys = start;
    for (let i = 0; i < 18; i++) keys = berryTick(steer(keys, heldAt(i)), FRAME);
    expect(keys.hiker).toMatchObject({ x: T.x, y: T.y, dir: null });
    // With the early turn: up.
    let s = start;
    let turn: EarlyTurn = NO_TURN;
    for (let i = 0; i < 18; i++) {
      const e = berryEarly(s, turn, heldAt(i));
      turn = e.turn;
      s = berryTick(e.state, FRAME);
    }
    expect(s.facing).toBe(0);
    expect(s.hiker.x).toBe(T.x);
    expect(s.hiker.dir === 0 || s.hiker.y < T.y).toBe(true);
  });

  /** A Corral with a claimed block bottom-left; the hiker walks right along its top. */
  function corralAtCorner(): CorralState {
    const s = newCorral({ tier: 1 }, ['finn'], 3);
    const cells = new Uint8Array(s.cells);
    for (let y = ROWS - 6; y <= ROWS - 2; y++)
      for (let x = 1; x <= 9; x++) cells[y * COLS + x] = FENCE;
    return { ...s, cells, hiker: { x: 7, y: ROWS - 6 }, held: 1, stepT: 0 };
  }

  it('Corral: down pushed two steps before the corner turns at the corner', () => {
    const start = corralAtCorner();
    expect(canStep(start, 2)).toBe(false);
    expect(canStep({ ...start, hiker: { x: 9, y: ROWS - 6 } }, 2)).toBe(true);
    // With the keys only: down is blocked, so the hiker stops where they are.
    let keys = hold(start, 2);
    for (let i = 0; i < 24; i++) keys = corralTick(keys, FRAME);
    expect(keys.hiker).toEqual({ x: 7, y: ROWS - 6 });
    // With the early turn: on to the corner, then down.
    let s = start;
    let input: CorralInput = { ...CORRAL_INPUT, moving: 1, given: 1 };
    for (let i = 0; i < 24; i++) {
      const e = corralEarly(s, input, 2 as CorralDir);
      input = e.input;
      s = corralTick(e.state, FRAME);
    }
    expect(s.hiker.x).toBe(9);
    expect(s.hiker.y).toBeGreaterThan(ROWS - 6);
  });

  it('the games use it only on a phone, and the demo keeps its own steering', () => {
    for (const src of [berrySource, corralSource]) {
      // Not with SWIPE (64-touch-reworks.md, section 7): a swipe holds its way in the game itself.
      expect(src).toContain('const early = phone.on && !demo && !swipe;');
      expect(src).toMatch(
        // (Corral's own loop is off online: everyone's copy keeps its own time.)
        /useFixedLoop\(\s*(running|!still && !all\.over && !shared\.on),\s*setGame,\s*early \? \(s, dt\) => tick\(give\(s\), dt\) : tick,?\s*\)/,
      );
    }
  });
});

describe('Float (63, section 10)', () => {
  const html = (reach: number, side: 'left' | 'right') =>
    renderToStaticMarkup(
      createElement(
        PhoneStoreContext.Provider,
        { value: createPhoneStore() },
        createElement(PhoneControls, {
          controls: controlsFor([{ kind: 'stick', id: 'walk', label: 'WALK' }], ''),
          float: true,
          side,
          reach,
        }),
      ),
    );

  it('the resting ring lets touches through, so its usual spot starts the stick', () => {
    expect(html(0, 'left')).toMatch(/data-stick="walk"[^>]*style="pointer-events:none"/);
  });

  it('the area reaches into the game on its side', () => {
    expect(html(99, 'left')).toMatch(/data-float-area="left" style="right:-99px"/);
    expect(html(99, 'right')).toMatch(/data-float-area="right" style="left:-99px"/);
  });

  it('[20%] of the game’s width, but not where the game takes taps or drags', () => {
    expect(S.floatReach).toBe(0.2);
    expect(floatReachPx(BERRY_PATCH_PHONE, '', 496)).toBe(99);
    expect(floatReachPx(HAILSTORM_PHONE, 'stick', 496)).toBe(99);
    expect(floatReachPx(HAILSTORM_PHONE, 'tap', 496)).toBe(0);
  });
});

describe('AIM: TAP · STICK (63, section 11)', () => {
  const GAMES = ['hailstorm', 'emberWatch', 'squirrelTheft'] as const;

  it('the switch’s words, TAP first, remembered per game', () => {
    for (const id of GAMES) {
      const sw = POPUPS[id]!.phoneSwitch!;
      expect(sw.action).toBe('AIM');
      // Squirrel Theft throws once per press (Wyatt, Dec 11), so its STICK line says Press.
      const press = id === 'squirrelTheft' ? 'Press' : 'Hold';
      expect(sw.picks.map((p) => [p.word, p.line])).toEqual([
        ['TAP', 'Tap where to throw.'],
        ['STICK', `Move the aim with the stick. ${press} THROW to throw.`],
      ]);
      expect(picksOf(id)).toEqual(['tap', 'stick']);
      const setting = phoneChoiceSetting(id)!;
      expect(setting.key).toBe(`hitwo.controls.${id}`);
      const values: Record<string, string> = {};
      const store = {
        getItem: (k: string) => values[k] ?? null,
        setItem: (k: string, v: string) => void (values[k] = v),
        removeItem: (k: string) => void delete values[k],
      };
      expect(setting.read(store)).toBe('tap');
      setting.write(store, 'stick');
      expect(values).toEqual({ [`hitwo.controls.${id}`]: 'stick' });
    }
    expect(aimWay('')).toBe('tap');
    expect(aimWay('stick')).toBe('stick');
  });

  it('the hints at the top of the left strip with STICK', () => {
    expect(hintFor(HAILSTORM_PHONE, 'stick')).toBe('AIM WITH THE STICK · HOLD THROW');
    expect(hintFor(HAILSTORM_PHONE, 'tap')).toBe('TAP TO THROW A SNOWBALL THERE');
  });

  it('the stick moves the mark at up to [180] scene units a second, inside its box', () => {
    expect(BALANCE.phone.aim.speed).toBe(180);
    expect(moveMark({ x: 100, y: 100 }, { x: 1, y: 0 }, 0.5, HAIL_AIM_BOX)).toEqual({
      x: 190,
      y: 100,
    });
    expect(moveMark({ x: 100, y: 100 }, { x: 0.5, y: -0.5 }, 0.2, HAIL_AIM_BOX)).toEqual({
      x: 118,
      y: 82,
    });
    expect(moveMark({ x: 300, y: 100 }, { x: 1, y: 0 }, 1, HAIL_AIM_BOX).x).toBe(HAIL_AIM_BOX.x1);
    expect(moveMark({ x: 160, y: 60 }, { x: 0, y: -1 }, 1, EMBER_AIM_BOX).y).toBe(
      HUD_BOTTOM + EMBER_MARK_HALF,
    );
    expect(moveMark({ x: 160, y: 60 }, { x: 0, y: 1 }, 1, SQUIRREL_AIM_BOX).y).toBe(194);
    // Still: it stays.
    expect(moveMark({ x: 1, y: 2 }, { x: 0, y: 0 }, 1, HAIL_AIM_BOX)).toEqual({ x: 1, y: 2 });
  });

  it("Hailstorm's mark stays between the top bar and the hikers' bar (none of it under them)", () => {
    const up = moveMark({ x: 160, y: 60 }, { x: 0, y: -1 }, 1, HAIL_AIM_BOX);
    const down = moveMark({ x: 160, y: 150 }, { x: 0, y: 1 }, 1, HAIL_AIM_BOX);
    expect(up.y - CROSS_HALF).toBe(HUD_BOTTOM);
    expect(down.y + CROSS_HALF).toBe(BAR_TOP);
    expect([HUD_BOTTOM, BAR_TOP]).toEqual([24, 203]);
  });

  it("Ember Watch's and Squirrel Theft's marks stay clear of the bars over them", () => {
    const ember = moveMark({ x: 160, y: 60 }, { x: 0, y: -1 }, 1, EMBER_AIM_BOX);
    expect(ember.y - EMBER_MARK_HALF).toBe(HUD_BOTTOM);
    expect(EMBER_AIM_BOX.y0).toBeGreaterThan(AIM_FIELD.y0);
    expect({ ...EMBER_AIM_BOX, y0: AIM_FIELD.y0 }).toEqual(AIM_FIELD);
    const nut = moveMark({ x: 160, y: 60 }, { x: 0, y: -1 }, 1, SQUIRREL_AIM_BOX);
    expect(nut.y - SQUIRREL_MARK / 2).toBe(CLOCK_BOTTOM);
  });

  it('THROW: held keeps throwing (Hailstorm, Ember Watch) or once per press (Squirrel Theft)', () => {
    expect(throwsNow(true, false, true)).toBe(true);
    expect(throwsNow(true, true, true)).toBe(true);
    expect(throwsNow(true, false, false)).toBe(true);
    expect(throwsNow(true, true, false)).toBe(false);
    expect(throwsNow(false, true, true)).toBe(false);
  });

  /** THROW held for `sec`: how many throws the game took. */
  function holdThrow<T>(
    s0: T,
    sec: number,
    repeat: boolean,
    fire: (s: T) => T,
    tick: (s: T, dt: number) => T,
    count: (s: T) => number,
  ): { s: T; throws: number } {
    let s = s0;
    let was = false;
    const before = count(s0);
    for (let t = 0; t < sec - 1e-9; t += FRAME) {
      if (throwsNow(true, was, repeat)) s = fire(s);
      was = true;
      s = tick(s, FRAME);
    }
    return { s, throws: count(s) - before };
  }

  it('Hailstorm: the snowball flies through the mark, as often as the game’s wait allows', () => {
    const mark = { x: 260, y: 60 };
    let n = 0;
    const { s, throws } = holdThrow(
      newHailstorm({ tier: 1 }, ['finn'], 2),
      1,
      true,
      (x) => {
        const next = throwThrough(x, mark);
        if (next.throwers[0]!.lastThrow !== x.throwers[0]!.lastThrow) n++;
        return next;
      },
      hailTick,
      () => n,
    );
    const cool = BALANCE.minigames.hailstorm.coolSec;
    expect(throws).toBe(Math.ceil(1 / (Math.ceil(cool / FRAME - 1e-9) * FRAME)));
    const { aim } = s.throwers[0]!;
    expect(aim).toBeCloseTo((Math.atan2(mark.y - HERO.y, mark.x - HERO.x) * 180) / Math.PI);
    // Right by the hiker the aim stays as it was.
    expect(aimThrough(s, { x: HERO.x + 2, y: HERO.y }).throwers[0]!.aim).toBe(aim);
  });

  it('Ember Watch: water at the aim, as often as the game’s wait allows', () => {
    const start = { ...newEmberWatch({ tier: 1 }, ['finn'], 2), aim: { x: 80, y: 120 } };
    let n = 0;
    const { throws } = holdThrow(
      start,
      1,
      true,
      (x) => {
        const next = throwAtAim(x);
        if (next.lastThrow !== x.lastThrow) n++;
        return next;
      },
      emberTick,
      () => n,
    );
    const cool = BALANCE.minigames.emberWatch.coolSec;
    expect(throws).toBe(Math.ceil(1 / (Math.ceil(cool / FRAME - 1e-9) * FRAME)));
    expect(throwAtAim(start).splashes.at(-1)).toMatchObject({ x: 80, y: 120 });
  });

  it('Squirrel Theft: one nut per press, at the mark', () => {
    const PACKS = { finn: { wood: 2 }, mom: { fish: 1 } };
    const start = skipIntro(newSquirrelTheft({ tier: 1, packs: PACKS }, ['finn', 'mom'], 4));
    const mark = { x: 120, y: 90 };
    /** Nuts thrown so far: the nuts the hikers no longer have. */
    const thrown = (x: typeof start) => -Object.values(x.nutsLeft).reduce((a, b) => a + b, 0);
    const throwIt = (x: typeof start) => throwAtMark(x, mark);
    const held = holdThrow(start, 1, false, throwIt, squirrelTick, thrown);
    expect(held.throws).toBe(1);
    // Let go and press again: one more.
    const again = holdThrow(held.s, 0.1, false, throwIt, squirrelTick, thrown);
    expect(again.throws).toBe(1);
    expect(start.nuts).toHaveLength(0);
    expect(throwAtMark(start, mark).nuts[0]).toMatchObject({ to: mark });
  });
});

describe('STEER: BUTTONS · STICK (63, section 12)', () => {
  it('BUTTONS first; the switch’s words; Pile Dive and Cliff Dive share it', () => {
    const sw = POPUPS.pileJump!.phoneSwitch!;
    expect(sw.action).toBe('STEER');
    expect(sw.picks.map((p) => [p.word, unmarked(p.line)])).toEqual([
      ['BUTTONS', 'Hold ◀ STEER or STEER ▶.'],
      ['STICK', 'Lean the stick left or right.'],
    ]);
    expect(phoneChoiceSetting('pileJump')!.key).toBe('hitwo.controls.pileJump');
    expect(picksOf('pileJump')[0]).toBe('buttons');
    // Cliff Dive is a skin of the same game: its pop-up is the same one.
    expect(POPUPS.pileJump!.phoneSwitch).toBe(sw);
  });

  it('BUTTONS: tall ◀ STEER holds ←, tall STEER ▶ holds →; STICK: the stick only', () => {
    const buttons = [
      ...controlsFor(PILE_JUMP_PHONE.left ?? [], 'buttons'),
      ...controlsFor(PILE_JUMP_PHONE.right ?? [], 'buttons'),
    ];
    expect(buttons.map((c) => [c.kind, 'key' in c && c.key, 'size' in c && c.size])).toEqual([
      ['button', 'ArrowLeft', 'tall'],
      ['button', 'ArrowRight', 'tall'],
    ]);
    expect(controlsFor(PILE_JUMP_PHONE.left ?? [], 'stick')).toEqual([
      expect.objectContaining({ kind: 'stick', id: 'steer', mode: 'x' }),
    ]);
    expect(controlsFor(PILE_JUMP_PHONE.right ?? [], 'stick')).toEqual([]);
    expect(hintFor(PILE_JUMP_PHONE, 'buttons')).toBe('HOLD A SIDE TO STEER');
  });

  it('the pop-up draws the switch’s line with the game’s triangles', () => {
    expect(sheetSource).toContain('<TriText text={lit.line} />');
  });
});

describe('bigger buttons (63, section 13)', () => {
  it('Traildle on a phone: the signs [1.5×], the digit strip under them, all inside the screen', () => {
    expect(BALANCE.phone.bigger.traildleSigns).toBe(1.5);
    for (let n = 3; n <= 8; n++) {
      const p = guessPlaces(n, true);
      const c = guessPlaces(n, false);
      expect(p.big.scale).toBeCloseTo(c.big.scale * 1.5);
      expect(p.big.left).toBeGreaterThanOrEqual(0);
      expect(p.big.left + n * p.big.pitch - (p.big.pitch - p.big.w)).toBeLessThanOrEqual(320);
      // The strip starts under the signs, and BACK and the legend end inside the 240.
      expect(p.stripTop).toBeGreaterThanOrEqual(p.slotTop + 38 * p.big.scale);
      expect(p.backTop + 15).toBeLessThanOrEqual(240);
      expect(p.smallTop + 4).toBeLessThanOrEqual(240);
    }
    // A computer's stays where it was.
    expect(guessPlaces(5, false)).toMatchObject({
      slotTop: 139,
      stripTop: 190,
      enterTop: 191,
      backTop: 211,
      legendTop: 214,
      smallTop: 224,
    });
  });

  it('Traildle: a tap on a sign’s top half is ▲, its bottom half ▼', () => {
    for (const n of [3, 8]) {
      const p = guessPlaces(n, true);
      const top = p.slotTop + 9 * p.big.scale;
      const h = 20 * p.big.scale;
      expect(signHalf(top + 1, p)).toBe(1);
      expect(signHalf(top + h / 2 - 0.5, p)).toBe(1);
      expect(signHalf(top + h / 2 + 0.5, p)).toBe(-1);
      expect(signHalf(top + h - 1, p)).toBe(-1);
    }
  });

  it('Sing-Along on a phone: three equal thirds, each with a pad along the bottom [30%]', () => {
    expect(BALANCE.phone.bigger.singAlongPad).toBe(0.3);
    expect([0, 100, 106].map((x) => laneAt(x, true))).toEqual([0, 0, 0]);
    expect([107, 160, 213].map((x) => laneAt(x, true))).toEqual([1, 1, 1]);
    expect([214, 319, 400].map((x) => laneAt(x, true))).toEqual([2, 2, 2]);
    // A computer's: split at 142 and 178, as before.
    expect([141, 142, 177, 178].map((x) => laneAt(x, false))).toEqual([0, 1, 1, 2]);
    for (const k of [0, 1, 2]) {
      const pad = padFor(k);
      expect(pad.w).toBeCloseTo(320 / 3);
      expect(pad.x).toBeCloseTo((k * 320) / 3);
      expect(pad.h).toBeCloseTo(72);
      expect(pad.y + pad.h).toBeCloseTo(240);
    }
  });
});

describe('the flashlight: a tap doesn’t move the light (63, section 14)', () => {
  it('the light follows only once the finger is held [0.15 s] or moves [8 px]', () => {
    const L = BALANCE.phone.search.light;
    expect([L.holdSec, L.movePx]).toEqual([0.15, 8]);
    expect(lightFollows(0.1, 0)).toBe(false);
    expect(lightFollows(0.1, 7)).toBe(false);
    expect(lightFollows(0.15, 0)).toBe(true);
    expect(lightFollows(0, 8)).toBe(true);
  });

  it('a quick tap picks what’s in the light, and the dark does nothing', () => {
    const light = { x: 100, y: 100 };
    expect(lightTap('finger', { x: 104, y: 96 }, light, 20)).toBe('pick');
    expect(lightTap('finger', { x: 200, y: 96 }, light, 20)).toBe('none');
    // The finger coming down no longer sets where the light goes.
    const down = flashSource.slice(
      flashSource.indexOf('onDown(at)'),
      flashSource.indexOf('onDrag('),
    );
    expect(down).not.toContain('target.current');
    expect(flashSource).toContain('lightFollows(');
  });
});
