/**
 * The touch reworks, part 2 (64-touch-reworks.md, sections 9 to 13; tests from
 * section 15): Floor Is Lava's TOUCH, Trails' and Falling Rocks' two buttons,
 * the bigger, lifted pieces (Pack It Up, Cracked Pots, Picture Puzzle, Snagged
 * Pack), Pack It Up's second-finger turn, and the pop-up demo's marks.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { newCrackedPots } from '../../../minigames/crackedPots/logic';
import {
  jump,
  newFloorIsLava,
  steer,
  tick as lavaTick,
  type FloorIsLavaState,
} from '../../../minigames/floorIsLava/logic';
import { newPackItUp, tick as packTick, turn, turned } from '../../../minigames/packItUp/logic';
import { playing } from '../../../minigames/quick/turns';
import { POPUPS } from '../../../minigames/popups';
import { TIERS, type Tier } from '../../../minigames/types';
import { blanketLayout, overlapOf, pickShard } from '../crackedPots/phoneCrackedPots';
import {
  FALLING_ROCKS_PHONE,
  pressWay,
  releaseWay,
  wayOf,
} from '../fallingRocks/phoneFallingRocks';
import {
  fingerDown,
  fingerMove,
  fingerUp,
  FLOOR_IS_LAVA_PHONE,
  landed,
  lavaHint,
  NO_TOUCH,
  sideOf,
  swipeJump,
  touchDir,
  touchThrows,
} from '../floorIsLava/phoneFloorIsLava';
import { heldTopLeft, landingAt, turnBy } from '../packItUp/held';
import { PACK_TRAY, packCell, trayCellOf, trayLayout, trayRoom } from '../packItUp/tray';
import { BOARD, cellNear, pairsMoved, phoneBoard } from '../quick/phoneSnaggedPack';
import { TRAILS_BUTTONS_HINT, TRAILS_PHONE, trailsLit } from '../signsTrails/phoneTrailsClimb';
import { DemoMarks } from './DemoMarks';
import { arrowOf, DIR_WAY } from './markShapes';
import { liftOf, pickPiece, pickReachOf, unitPxOf } from './pieces';
import { createPhoneStore, PhoneStoreContext } from './store';
import { usePhoneInput } from './usePhoneInput';
import { PHONE_BOUNTIFUL } from '../station/phoneStation';
import { abandonedBot } from '../../../minigames/abandonedStation/bot';
import { newAbandoned, tick as abandonedTick } from '../../../minigames/abandonedStation/logic';
import { VIEW } from '../station/coords';
import { demoTapAt } from '../station/demoTaps';
import cocoaSource from '../cocoaCounter/CocoaCounter.tsx?raw';
import creepySource from '../creepyStation/CreepyStation.tsx?raw';
import bountifulSource from '../abandonedStation/AbandonedStation.tsx?raw';
import berrySource from '../berryPatch/BerryPatch.tsx?raw';
import corralSource from '../corral/Corral.tsx?raw';
import rakerSource from '../leafRaker/LeafRaker.tsx?raw';
import lavaSource from '../floorIsLava/FloorIsLava.tsx?raw';
import trailsSource from '../signsTrails/Trails.tsx?raw';
import rocksSource from '../fallingRocks/FallingRocks.tsx?raw';
import packSource from '../packItUp/PackItUp.tsx?raw';

const P = BALANCE.phone.touch.pieces;
/** px a scene unit on an iPhone 15 from the Home Screen (60, section 5). */
const IPHONE_15 = unitPxOf({
  width: 852,
  height: 393,
  safe: { top: 0, left: 59, right: 59, bottom: 21 },
});

describe('the switches (64, section 3): the new picks are the defaults', () => {
  it.each([
    ['floorIsLava', 'MOVE', ['touch', 'stick']],
    ['trails', 'STEER', ['buttons', 'stick']],
    ['fallingRocks', 'WALK', ['buttons', 'stick']],
  ])('%s: %s with %j', (id, action, picks) => {
    const sw = POPUPS[id]!.phoneSwitch!;
    expect(sw.action).toBe(action);
    expect(sw.picks.map((p) => p.id)).toEqual(picks);
  });

  it('the lines under each choice are the game text’s (◀ and ▶ with the plain-text mark)', () => {
    const lines = (id: string) => POPUPS[id]!.phoneSwitch!.picks.map((p) => p.line);
    expect(lines('floorIsLava')).toEqual([
      'Hold a side to run. Swipe up to jump that way. Tap twice to throw.',
      'The stick runs. JUMP jumps. Tap to throw.',
    ]);
    expect(lines('trails')).toEqual(['Hold ◀︎ STEER or STEER ▶︎.', 'Lean the stick left or right.']);
    expect(lines('fallingRocks')).toEqual([
      'Hold WALK ▶︎ to walk, ◀︎ BACK UP to back up.',
      'Lean the stick to walk or back up.',
    ]);
  });
});

describe('Floor Is Lava: TOUCH (section 9)', () => {
  it('the halves are the whole screen’s, split at its middle, the strips included', () => {
    expect(sideOf(10)).toBe(-1);
    expect(sideOf(159)).toBe(-1);
    expect(sideOf(160)).toBe(1);
    // A strip's finger (screen) is below 0 or past 320.
    expect(sideOf(-40)).toBe(-1);
    expect(sideOf(370)).toBe(1);
    expect(FLOOR_IS_LAVA_PHONE.screen).toEqual(['touch']);
  });

  it('a finger runs its way from the moment it lands; the newest wins; lifting all stops', () => {
    let t = fingerDown(NO_TOUCH, 1, 60);
    expect(touchDir(t)).toBe(-1);
    t = fingerDown(t, 2, 250);
    expect(touchDir(t)).toBe(1);
    t = fingerMove(t, 2, 100);
    expect(touchDir(t)).toBe(-1);
    t = fingerMove(t, 2, 300);
    t = fingerUp(t, 2);
    expect(touchDir(t)).toBe(-1);
    t = fingerUp(t, 1);
    expect(touchDir(t)).toBe(0);
  });

  it('swipes up jump with a lean; down and sideways do nothing and a hold carries on', () => {
    const held = fingerDown(NO_TOUCH, 1, 250);
    const left = swipeJump(held, 'up-left');
    expect(left.jump).toBe(true);
    expect(touchDir(left.touch)).toBe(-1);
    expect(touchDir(swipeJump(held, 'up-right').touch)).toBe(1);
    // Straight up: whatever side a finger holds, or none.
    expect(touchDir(swipeJump(held, 'up').touch)).toBe(1);
    expect(touchDir(swipeJump(NO_TOUCH, 'up').touch)).toBe(0);
    for (const way of ['down', 'left', 'right', 'down-left', 'down-right'] as const) {
      const r = swipeJump(held, way);
      expect(r.jump).toBe(false);
      expect(touchDir(r.touch)).toBe(1);
    }
  });

  it('up-left holds ← until the hiker lands, then the finger still down runs by its side', () => {
    let s: FloorIsLavaState = newFloorIsLava({ tier: 1 }, ['a'], 7);
    for (let k = 0; k < 600 && !playing(s.turns); k++) s = lavaTick(s, 1 / 60);
    expect(s.on).toBeGreaterThanOrEqual(0);
    // A finger on the right half, then a swipe up-left.
    let t = fingerDown(NO_TOUCH, 1, 250);
    const r = swipeJump(t, 'up-left');
    t = r.touch;
    s = jump(steer(s, touchDir(t)));
    let wasUp = false;
    let landedAt = -1;
    for (let k = 0; k < 600; k++) {
      s = lavaTick(s, 1 / 60);
      t = landed(t, s);
      s = steer(s, touchDir(t));
      if (s.on < 0) {
        wasUp = true;
        expect(touchDir(t)).toBe(-1);
      } else if (wasUp) {
        landedAt = k;
        break;
      }
    }
    expect(wasUp).toBe(true);
    expect(landedAt).toBeGreaterThan(0);
    // Down again: the lean is over, and the finger on the right runs right.
    expect(t.lean).toBeNull();
    expect(touchDir(t)).toBe(1);
  });

  it('a swipe on a ledge keeps its lean while the jump waits (the early press)', () => {
    const t = swipeJump(NO_TOUCH, 'up-right').touch;
    const s = { on: 2, turnTime: 5, jumpAt: 5, stage: 'climb' as const };
    expect(landed(t, s).lean).toBe(1);
    expect(landed(t, { ...s, jumpAt: 4 }).lean).toBeNull();
    expect(landed(t, { ...s, on: -1, jumpAt: 1 }).lean).toBe(1);
    expect(landed(t, { ...s, on: -1, stage: 'rim' }).lean).toBeNull();
  });

  it('a double tap throws from Tier II, never on a strip', () => {
    const mid = { x: 160, y: 120 };
    expect(touchThrows(1, mid)).toBe(false);
    expect(touchThrows(2, mid)).toBe(true);
    expect(touchThrows(5, mid)).toBe(true);
    expect(touchThrows(2, { x: -30, y: 120 })).toBe(false);
    expect(touchThrows(2, { x: 350, y: 120 })).toBe(false);
    expect(lavaSource).toContain('onDoubleTap(at)');
    expect(lavaSource).toContain('touchThrows(tier, at)');
  });

  it('the strips: a tall faint pad each side, ◀ and ▶; the hints by pick and tier', () => {
    expect(FLOOR_IS_LAVA_PHONE.left?.[0]).toEqual({
      kind: 'pad',
      id: 'padLeft',
      label: '◀︎',
      when: 'touch',
    });
    expect(FLOOR_IS_LAVA_PHONE.right?.[0]).toEqual({
      kind: 'pad',
      id: 'padRight',
      label: '▶︎',
      when: 'touch',
    });
    expect(lavaHint('touch', true)).toBe(
      'HOLD A SIDE TO RUN · SWIPE UP TO JUMP THAT WAY · TAP TWICE TO THROW',
    );
    expect(lavaHint('touch', false)).toBe(
      'HOLD A SIDE TO RUN · SWIPE UP TO JUMP THAT WAY · REACH THE RIM BEFORE THE LAVA CATCHES YOU',
    );
    expect(lavaHint('stick', true)).toBe('STICK RUNS · JUMP · TAP TO THROW A ROCK');
  });
});

describe('Trails and Falling Rocks: two buttons (section 10)', () => {
  it('two tall buttons, exactly like Rafting’s, holding ← and →', () => {
    expect(TRAILS_PHONE.left?.[0]).toMatchObject({
      kind: 'button',
      label: '◀︎ STEER',
      size: 'tall',
      key: 'ArrowLeft',
      when: 'buttons',
    });
    expect(TRAILS_PHONE.right?.[0]).toMatchObject({
      kind: 'button',
      label: 'STEER ▶︎',
      size: 'tall',
      key: 'ArrowRight',
      when: 'buttons',
    });
    expect(FALLING_ROCKS_PHONE.left?.[0]).toMatchObject({
      kind: 'button',
      label: '◀︎ BACK UP',
      size: 'tall',
      key: 'ArrowLeft',
      when: 'buttons',
    });
    expect(FALLING_ROCKS_PHONE.right?.[0]).toMatchObject({
      kind: 'button',
      label: 'WALK ▶︎',
      size: 'tall',
      key: 'ArrowRight',
      when: 'buttons',
    });
    expect(TRAILS_BUTTONS_HINT).toBe('HOLD A SIDE TO STEER · STAY ON THE TRAIL');
    expect(trailsSource).toContain('TRAILS_BUTTONS_HINT');
  });

  it('Falling Rocks keeps the key still held when the other is let go', () => {
    let held = pressWay([], 1);
    held = pressWay(held, -1);
    expect(wayOf(held)).toBe(-1);
    held = releaseWay(held, -1);
    expect(wayOf(held)).toBe(1);
    held = releaseWay(held, 1);
    expect(wayOf(held)).toBe(0);
    // The other order; a repeat changes nothing.
    held = pressWay(pressWay(pressWay([], -1), 1), 1);
    expect(wayOf(releaseWay(held, 1))).toBe(-1);
    expect(rocksSource).toContain('releaseWay(held.current, way)');
  });

  it('Trails’ demo lights the side the bot aims at', () => {
    expect(trailsLit(null, 100, 3)).toBe(0);
    expect(trailsLit(90, 100, 3)).toBe(-1);
    expect(trailsLit(99, 100, 3)).toBe(0);
    expect(trailsLit(110, 100, 3)).toBe(1);
  });
});

describe('bigger pieces, lifted (section 11)', () => {
  it('the lift and the pick in scene units: [30 px] and [12 px] ÷ px a unit', () => {
    expect(IPHONE_15).toBeCloseTo(1.55, 2);
    expect(liftOf(IPHONE_15)).toBeCloseTo(P.liftPx / IPHONE_15);
    expect(liftOf(IPHONE_15)).toBeGreaterThan(19);
    expect(liftOf(IPHONE_15)).toBeLessThan(20);
    expect(pickReachOf(IPHONE_15)).toBeCloseTo(12 / IPHONE_15);
    expect(liftOf(0)).toBe(0);
  });

  it('a finger picks the piece it lands on (the topmost), else the nearest within reach', () => {
    const pieces = [
      { id: 'a', boxes: [{ x: 0, y: 0, w: 10, h: 10 }] },
      {
        id: 'b',
        boxes: [
          { x: 5, y: 5, w: 10, h: 10 },
          { x: 30, y: 5, w: 10, h: 10 },
        ],
      },
    ];
    expect(pickPiece({ x: 7, y: 7 }, pieces, 8)).toEqual({ id: 'b', box: 0, far: 0 });
    expect(pickPiece({ x: 2, y: 2 }, pieces, 8)?.id).toBe('a');
    // Between them, off both: the nearest, and which of its cells.
    expect(pickPiece({ x: 24, y: 10 }, pieces, 8)).toMatchObject({ id: 'b', box: 1 });
    expect(pickPiece({ x: 60, y: 10 }, pieces, 8)).toBeNull();
    expect(pickPiece({ x: 47, y: 10 }, pieces, 8)?.id).toBe('b');
  });

  it('Pack It Up: the tray’s pieces at ¾ of the pack’s cell, inside the tray at every tier', () => {
    const room = trayRoom(PACK_TRAY);
    for (const tier of TIERS as readonly Tier[]) {
      for (const seed of [1, 2, 3, 11, 29]) {
        const s = newPackItUp({ tier }, ['a'], seed);
        const cell = packCell(s.cols, s.rows);
        const shapes = s.pieces.map((p) => {
          const c = turned(p.cells, p.rot);
          return {
            id: p.id,
            cols: Math.max(...c.map((x) => x.col)) + 1,
            rows: Math.max(...c.map((x) => x.row)) + 1,
          };
        });
        const L = trayLayout(shapes, cell, room);
        expect(L.size).toBe(trayCellOf(cell));
        expect(L.size).toBe(Math.floor(cell * 0.75));
        expect(L.fits).toBe(true);
        const boxes = shapes.map((sh) => {
          const at = L.at.get(sh.id)!;
          return { x: at.x, y: at.y, w: sh.cols * L.size, h: sh.rows * L.size };
        });
        for (const b of boxes) {
          expect(b.x).toBeGreaterThanOrEqual(PACK_TRAY.x);
          expect(b.x + b.w).toBeLessThanOrEqual(PACK_TRAY.x + PACK_TRAY.w);
          // Under the title on top.
          expect(b.y).toBeGreaterThanOrEqual(PACK_TRAY.y + P.packItUp.titleRoom);
          expect(b.y + b.h).toBeLessThanOrEqual(PACK_TRAY.y + PACK_TRAY.h);
        }
        // Rows [6] apart: no two pieces closer than that.
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i]!;
            const b = boxes[j]!;
            const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
            const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
            expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(P.packItUp.gap);
          }
      }
    }
  });

  it('Pack It Up: the held piece is drawn above the finger and lands where it’s drawn', () => {
    const cells = [
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 1, row: 1 },
    ];
    const finger = { x: 100, y: 120 };
    const top = heldTopLeft(cells, 0, 2, finger, 18, 19);
    // Cell 2 (col 1, row 1) centered at the finger, 19 above it.
    expect(top).toEqual({ x: 100 - 1.5 * 18, y: 120 - 19 - 1.5 * 18 });
    const at = landingAt(cells, 0, 2, finger, 18, 19, { x: 10, y: 30 });
    expect(at).toEqual({
      col: Math.round((top.x - 10) / 18),
      row: Math.round((top.y - 30) / 18),
    });
    // On a computer (no lift) it's today's rule.
    const flat = landingAt(cells, 0, 0, { x: 46, y: 66 }, 18, 0, { x: 10, y: 30 });
    expect(flat).toEqual({ col: 2, row: 2 });
  });

  it('Pack It Up: a second finger’s swipe turns both ways, about the held cell', () => {
    expect(turnBy('right')).toBe(1);
    expect(turnBy('down')).toBe(1);
    expect(turnBy('left')).toBe(3);
    expect(turnBy('up')).toBe(3);
    expect(turnBy('up-left')).toBeNull();
    const cells = [
      { col: 0, row: 0 },
      { col: 0, row: 1 },
      { col: 0, row: 2 },
      { col: 1, row: 2 },
    ];
    const finger = { x: 200, y: 100 };
    const cell = 12;
    const lift = 19;
    for (const k of [0, 2, 3])
      for (const rot of [0, 1, 2, 3]) {
        const c = turned(cells, rot)[k]!;
        const top = heldTopLeft(cells, rot, k, finger, cell, lift);
        // The held cell's middle stays under the finger (lifted), whatever the turn.
        expect(top.x + (c.col + 0.5) * cell).toBeCloseTo(finger.x);
        expect(top.y + (c.row + 0.5) * cell).toBeCloseTo(finger.y - lift);
      }
    // The logic: a quarter back is rot + 3, and back and forth comes home.
    let s = newPackItUp({ tier: 2 }, ['a'], 5);
    for (let k = 0; k < 600 && !playing(s.turns); k++) s = packTick(s, 1 / 60);
    const id = s.pieces[0]!.id;
    const rot = s.pieces[0]!.rot;
    const back = turn(s, id, 3);
    expect(back.pieces[0]!.rot).toBe((rot + 3) % 4);
    expect(turn(back, id, 1).pieces[0]!.rot).toBe(rot);
    expect(turn(s, id).pieces[0]!.rot).toBe((rot + 1) % 4);
    expect(packSource).toContain('turnPiece(drag.id, by)');
    expect(packSource).toContain('finger === drag.finger');
  });

  it('Cracked Pots: the shards laid out in the box between the pots, overlapping as little as they can', () => {
    const box = {
      x: P.crackedPots.box.left,
      y: P.crackedPots.box.top,
      w: P.crackedPots.box.right - P.crackedPots.box.left,
      h: P.crackedPots.box.bottom - P.crackedPots.box.top,
    };
    // The box takes the room between the pots (the left one ends at 98, the right starts at 222).
    expect(box.x).toBeGreaterThan(98);
    expect(box.x + box.w).toBeLessThan(222);
    // A few shards: none overlap, biggest first at the top left, a gap apart.
    const few = newCrackedPots({ tier: 1 }, ['a'], 3);
    const laid = blanketLayout(few, box, P.crackedPots.gap);
    expect(overlapOf(few, laid)).toBe(0);
    const biggest = [...few.shards].sort((a, b) => b.cells - a.cells)[0]!;
    expect(laid.get(biggest.id)).toEqual({ x: box.x, y: box.y });
    for (const tier of TIERS as readonly Tier[])
      for (const seed of [1, 2, 3]) {
        const s = newCrackedPots({ tier }, ['a', 'b'], seed);
        const at = blanketLayout(s, box, P.crackedPots.gap);
        for (const x of s.shards) {
          const p = at.get(x.id)!;
          // Every shard whole and inside the box, at its own size.
          expect(p.x).toBeGreaterThanOrEqual(box.x);
          expect(p.y).toBeGreaterThanOrEqual(box.y);
          expect(p.x + x.w).toBeLessThanOrEqual(box.x + box.w);
          expect(p.y + x.h).toBeLessThanOrEqual(box.y + box.h);
        }
        // Two pots' shards don't all fit, so a few pixels may overlap: a few percent at most.
        const pixels = s.shards.reduce((t, x) => t + x.cells, 0);
        expect(overlapOf(s, at)).toBeLessThan(pixels * 0.04);
      }
  });

  it('Cracked Pots: picked by the shard’s own pixels, else the nearest within reach', () => {
    const s = newCrackedPots({ tier: 1 }, ['a'], 4);
    const shard = s.shards[0]!;
    const pot = s.pots[shard.pot]!;
    const posOf = () => ({ x: 0, y: 0 });
    const only = { ...s, shards: [shard] };
    // A point on one of its pixels, and one in its box but off its pixels.
    let on: { x: number; y: number } | null = null;
    let off: { x: number; y: number } | null = null;
    for (let y = 0; y < shard.h && (!on || !off); y++)
      for (let x = 0; x < shard.w; x++) {
        const mine = pot.map[(shard.y0 + y) * pot.width + shard.x0 + x] === shard.id;
        if (mine && !on) on = { x: x + 0.5, y: y + 0.5 };
        if (!mine && !off) off = { x: x + 0.5, y: y + 0.5 };
      }
    expect(pickShard(only, posOf, on!, 0)?.id).toBe(shard.id);
    if (off) {
      // Its box isn't enough (today's pick was by box): reach 0 misses, a little reach finds it.
      expect(pickShard(only, posOf, off, 0)).toBeNull();
      expect(pickShard(only, posOf, off, Math.max(shard.w, shard.h))?.id).toBe(shard.id);
    }
    expect(pickShard(only, posOf, { x: -50, y: -50 }, 5)).toBeNull();
  });

  it('Snagged Pack: the board as big as the scene allows, aiming for [40 px] cells', () => {
    // Never smaller than a computer's board.
    expect(phoneBoard(5, IPHONE_15, false).size).toBe(BOARD.size);
    const big = phoneBoard(8, IPHONE_15, false);
    expect(big.size).toBeGreaterThan(BOARD.size);
    // It stops above the line under it and the hikers' bar.
    expect(big.top + big.size).toBeLessThanOrEqual(203 - P.snaggedPack.under);
    expect(phoneBoard(8, IPHONE_15, true).size).toBeLessThan(big.size);
    // Centered; PAIRS moves only if they'd meet.
    expect(big.left + big.size / 2).toBe(160);
    expect(pairsMoved(BOARD)).toBe(false);
    expect(pairsMoved({ left: 60, top: 23, size: 200, pad: 4 })).toBe(true);
    // Cells aim for 40 px: a smaller phone gets more units a cell, up to the room.
    const pitch = (b: { size: number; pad: number }, n: number) => (b.size - 2 * b.pad) / n;
    expect(pitch(phoneBoard(7, 1.9, false), 7) * 1.9).toBeCloseTo(40);
  });

  it('Snagged Pack: a finger just off the board takes the nearest edge cell; the ring', () => {
    const B = BOARD;
    const n = 5;
    const pitch = (B.size - 2 * B.pad) / n;
    const x0 = B.left + B.pad;
    const y0 = B.top + B.pad;
    expect(cellNear(B, n, { x: x0 + pitch * 1.5, y: y0 + pitch * 2.5 })).toBe(2 * n + 1);
    expect(cellNear(B, n, { x: x0 - 3, y: y0 + pitch * 0.5 })).toBeNull();
    expect(cellNear(B, n, { x: x0 - 3, y: y0 + pitch * 0.5 }, 5)).toBe(0);
    expect(cellNear(B, n, { x: x0 + pitch * n + 4, y: y0 + pitch * n + 1 }, 5)).toBe(n * n - 1);
    expect(cellNear(B, n, { x: x0 - 9, y: y0 }, 5)).toBeNull();
    expect(P.snaggedPack.ringCells).toBe(1.5);
  });
});

describe('the pop-up’s demo (section 13)', () => {
  it('the store keeps the last few marks, each with its own id; the finger mark', () => {
    const store = createPhoneStore(true);
    for (let k = 0; k < 6; k++) store.addMark({ kind: 'tap', x: k, y: 0 });
    const marks = store.marks();
    expect(marks).toHaveLength(BALANCE.phone.touch.demo.marks);
    expect(marks.map((m) => m.mark.kind === 'tap' && m.mark.x)).toEqual([2, 3, 4, 5]);
    expect(new Set(marks.map((m) => m.id)).size).toBe(marks.length);
    store.setFinger({ x: 4, y: 5 });
    expect(store.finger()).toEqual({ x: 4, y: 5 });
    store.setFinger(null);
    expect(store.finger()).toBeNull();
  });

  it('draws a tap ring, a swipe arrow and a finger over the demo', () => {
    const store = createPhoneStore(true);
    expect(renderToStaticMarkup(createElement(DemoMarks, { store, unit: 1 }))).toBe('');
    store.addMark({ kind: 'tap', x: 40, y: 50 });
    store.addMark({ kind: 'swipe', x: 100, y: 120, way: 'up-left' });
    store.setFinger({ x: 200, y: 90 });
    const html = renderToStaticMarkup(createElement(DemoMarks, { store, unit: 1.5 }));
    expect(html).toContain('data-mark="tap"');
    expect(html).toContain('data-mark="swipe"');
    expect(html).toContain('data-mark="finger"');
    expect(html).toContain('width="480"');
    // A swipe up: the arrow goes up its length from where the finger landed.
    const up = arrowOf({ kind: 'swipe', x: 10, y: 50, way: 'up' });
    expect(up.end.x).toBeCloseTo(10);
    expect(up.end.y).toBeCloseTo(50 - BALANCE.phone.touch.demo.arrow);
    expect(DIR_WAY).toEqual(['up', 'right', 'down', 'left']);
  });

  it('the stations’ TAP: a tap ring where the bot walks to or clicks (the demo only)', () => {
    const ST = BALANCE.minigames.station;
    const furniture = [
      { id: 4, x: 6, y: 3, w: 2, kind: 'desk', room: 0 },
      { id: 7, x: 10, y: 5, w: 1, kind: 'locker', room: 1 },
    ] as const;
    const pos = { x: 2.5, y: 8.5 };
    // A walk: the cell's middle; a search or a hide: the piece's middle; getting out: the hiker.
    expect(demoTapAt({ walk: { x: 3, y: 4 } }, furniture, pos)).toEqual({
      x: ST.left + 3.5 * ST.cell,
      y: ST.top + 4.5 * ST.cell,
    });
    expect(demoTapAt({ search: 4 }, furniture, pos)).toEqual({
      x: ST.left + 7 * ST.cell,
      y: ST.top + 3.5 * ST.cell,
    });
    expect(demoTapAt({ hide: 7 }, furniture, pos)).toEqual({
      x: ST.left + 10.5 * ST.cell,
      y: ST.top + 5.5 * ST.cell,
    });
    expect(demoTapAt('unhide', furniture, pos)).toEqual({
      x: ST.left + 2.5 * ST.cell,
      y: ST.top + 8.5 * ST.cell,
    });
    expect(demoTapAt({ search: 99 }, furniture, pos)).toBeNull();
    // A big station's camera moves the ring with the picture.
    expect(demoTapAt({ walk: { x: 3, y: 4 } }, furniture, pos, { x: -40, y: 12 })).toEqual({
      x: ST.left + 3.5 * ST.cell - 40,
      y: ST.top + 4.5 * ST.cell + 12,
    });
    // Bountiful's bot: its first walk's ring lands on the station, where a player would tap.
    let st = newAbandoned({ tier: 2, pool: ['wood', 'metal'] }, ['a'], 3);
    for (let k = 0; k < 600 && !playing(st.turns); k++) st = abandonedTick(st, 1 / 60);
    const a = abandonedBot(st, {});
    expect(a).not.toBeNull();
    const at = demoTapAt(a!, st.plan.furniture, st.pos)!;
    expect(at.x).toBeGreaterThanOrEqual(VIEW.x);
    expect(at.x).toBeLessThanOrEqual(VIEW.x + VIEW.w);
    expect(at.y).toBeGreaterThanOrEqual(VIEW.y);
    expect(at.y).toBeLessThanOrEqual(VIEW.y + VIEW.h);
    // Both stations mark only in TAP, through the demo's `phone.mark` (a no-op in play).
    expect(creepySource).toMatch(
      /if \(tapPick\) \{\s+const at = demoTapAt\(a, game\.plan\.furniture, game\.pos, cameraShift\(camera\)\);\s+if \(at\) phone\.mark\(\{ kind: 'tap', \.\.\.at \}\);/,
    );
    expect(bountifulSource).toMatch(
      /if \(tapPick\) \{\s+const at = demoTapAt\(a, game\.plan\.furniture, game\.pos\);\s+if \(at\) phone\.mark\(\{ kind: 'tap', \.\.\.at \}\);/,
    );
    // `phone.mark` shows only in the pop-up's demo: on the phone layer (play) it adds nothing.
    const Marks = () => {
      usePhoneInput(PHONE_BOUNTIFUL).mark({ kind: 'tap', x: 1, y: 2 });
      return null;
    };
    const marksIn = (store: ReturnType<typeof createPhoneStore>) => {
      renderToStaticMarkup(
        createElement(PhoneStoreContext.Provider, { value: store }, createElement(Marks)),
      );
      return store.marks().length;
    };
    expect(marksIn(createPhoneStore(false))).toBe(0);
    expect(marksIn(createPhoneStore(true))).toBe(1);
  });

  it('each new pick shows the bot’s input', () => {
    // TAP: rings where it taps (and swipes as it takes or slides).
    expect(cocoaSource).toContain("phone.mark({ kind: 'tap', x: spot.x, y: spot.y })");
    expect(cocoaSource).toMatch(/way: does === 'take' \? 'down' : 'left'/);
    // SWIPE: an arrow as it turns, a ring as it stops.
    for (const src of [berrySource, corralSource]) {
      expect(src).toMatch(/kind: 'swipe', x, y, way: DIR_WAY\[/);
      expect(src).toContain("{ kind: 'tap', x, y }");
    }
    // DRAG: a finger at the rake's head.
    expect(rakerSource).toContain('phone.finger(');
    expect(rakerSource).toContain('headOf(game)');
    // TOUCH: the pad on the side it runs, and an arrow on a jump.
    expect(lavaSource).toContain("phone.mirror('padLeft', a.dir < 0)");
    expect(lavaSource).toContain("phone.mirror('padRight', a.dir > 0)");
    expect(lavaSource).toContain("phone.mark({ kind: 'swipe', way");
    // Two buttons: the held one lit.
    expect(trailsSource).toContain("phone.mirror('steerLeft', demoLit < 0)");
    expect(rocksSource).toContain("phone.mirror('backUp', d < 0)");
    expect(rocksSource).toContain("phone.mirror('walkOn', d > 0)");
  });
});
