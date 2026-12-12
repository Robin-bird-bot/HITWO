/**
 * The ranger stations' TAP (64-touch-reworks.md, sections 3 and 5; words
 * from 64-game-text.md): the switch, the [1.5]-cell pick, walking to a piece
 * and hiding in it or searching it on arrival (taps and a computer's clicks
 * alike), a tap while searching or hiding, the double tap, LIGHT, and what
 * the screen shows on the way.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import {
  newAbandoned,
  steer as bountifulSteer,
  tick as bountifulTick,
  walkTo as bountifulWalkTo,
  type AbandonedState,
} from '../../../minigames/abandonedStation/logic';
import {
  areaOf,
  newCreepy,
  steer,
  tick,
  walkTo,
  type CreepyState,
} from '../../../minigames/creepyStation/logic';
import { POPUPS, type PhoneRow, type TouchInput } from '../../../minigames/popups';
import { phoneRowsFor } from '../../../minigames/popups/types';
import { distTo, type Furniture } from '../../../minigames/station/plan';
import { nearestFree } from '../../../minigames/station/walk';
import abandonedSource from '../abandonedStation/AbandonedStation.tsx?raw';
import creepySource from '../creepyStation/CreepyStation.tsx?raw';
import { phoneChoiceSetting, picksOf } from '../phone/choice';
import { controlsFor, hintFor, type PhoneControl, type PhoneScheme } from '../phone/scheme';
import {
  blinkOn,
  bountifulLight,
  bountifulTap,
  bountifulTarget,
  creepyHint,
  creepyLight,
  creepyTap,
  creepyTarget,
  PHONE_BOUNTIFUL,
  PHONE_CREEPY,
  ringOpacity,
  walkTarget,
} from './phoneStation';

const T = BALANCE.phone.touch.station;
const ST = BALANCE.minigames.station;
const G = BALANCE.phone.gesture;
const DT = 1 / 60;
const STILL = { x: 0, y: 0 };

const hides = (f: Furniture) => f.kind === 'locker' || f.kind === 'barrel';
const middleOf = (f: Furniture) => ({ x: f.x + f.w / 2, y: f.y + 0.5 });

/** Abandoned with no bears (one area at Tier III). */
function creepy(seed = 3): CreepyState {
  const s = newCreepy({ tier: 3 }, ['a'], seed);
  return { ...s, bears: [], bearStart: [] };
}

/** Bountiful with no rangers or ghosts. */
function bountiful(seed = 5): AbandonedState {
  return { ...newAbandoned({ tier: 3, pool: ['wood'] }, ['a'], seed), rangers: [], ghosts: [] };
}

/** Ticks until the walk ends (and the next tick has acted on it). */
function arrive<S extends { path: unknown[] }>(s: S, step: (s: S, dt: number) => S): S {
  for (let i = 0; i < 2400 && s.path.length; i++) s = step(s, DT);
  return s;
}

/** The middle of a free cell beside a piece. */
function beside(s: { solid: Set<number>; plan: { cols: number } }, f: Furniture) {
  const c = [
    { x: f.x - 1, y: f.y },
    { x: f.x + f.w, y: f.y },
    { x: f.x, y: f.y - 1 },
    { x: f.x, y: f.y + 1 },
  ].find((n) => !s.solid.has(n.y * s.plan.cols + n.x))!;
  return { x: c.x + 0.5, y: c.y + 0.5 };
}

/** The piece of a kind furthest from the hiker (well out of reach). */
function far(
  s: { pos: { x: number; y: number }; plan: { furniture: Furniture[] } },
  hiding: boolean,
) {
  return s.plan.furniture
    .filter((f) => hides(f) === hiding)
    .sort((a, b) => distTo(b, s.pos) - distTo(a, s.pos))[0]!;
}

/** A floor cell a few cells from the hiker, reached by walking. */
function floorNear(s: CreepyState | AbandonedState) {
  for (let r = 4; r < 12; r++)
    for (const [dx, dy] of [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ] as const) {
      const c = { x: Math.floor(s.pos.x) + dx, y: Math.floor(s.pos.y) + dy };
      if (c.x < 0 || c.y < 0 || c.x >= s.plan.cols || c.y >= s.plan.rows) continue;
      if (s.solid.has(c.y * s.plan.cols + c.x)) continue;
      const out = 'keyIn' in s ? walkTo(s, c) : bountifulWalkTo(s, c);
      if (out.path.length) return c;
    }
  throw new Error('no floor to walk to');
}

const said = (cs: readonly PhoneControl[]) =>
  cs.map((c) => (c.kind === 'toggle' || c.kind === 'note' ? c.kind : `${c.kind} ${c.label}`));
const strips = (p: PhoneScheme, choice: string) => ({
  left: said(controlsFor(p.left, choice)),
  right: said(controlsFor(p.right, choice)),
  game: (p.onGame ?? []).filter((g) => !g.when || g.when === choice).map((g) => g.gesture),
});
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
const rows = (id: string, choice: string) =>
  phoneRowsFor(POPUPS[id]!.phoneControls ?? [], choice).map(
    (r: PhoneRow) => `${r.action}: ${r.inputs.map(word).join(' ')}`,
  );

describe('the stations’ switch (64, sections 3 and 5)', () => {
  it('MOVE: TAP · STICKS, TAP the default, remembered per game, in the game text’s words', () => {
    const lines = {
      creepyStation:
        'Tap where to go. Tap something to search it or hide in it. The right stick points your light.',
      abandonedStation:
        'Tap where to go. Tap something to search it. The right stick points your light.',
    };
    for (const [id, tapLine] of Object.entries(lines)) {
      const sw = POPUPS[id]!.phoneSwitch!;
      expect(sw.action).toBe('MOVE');
      expect(sw.picks.map((p) => [p.id, p.word, p.line])).toEqual([
        ['tap', 'TAP', tapLine],
        ['sticks', 'STICKS', 'The left stick walks, the right stick looks.'],
      ]);
      expect(picksOf(id)).toEqual(['tap', 'sticks']);
      const setting = phoneChoiceSetting(id)!;
      expect(setting.key).toBe(`hitwo.controls.${id}`);
      const values: Record<string, string> = {};
      const store = {
        getItem: (k: string) => values[k] ?? null,
        setItem: (k: string, v: string) => void (values[k] = v),
        removeItem: (k: string) => void delete values[k],
      };
      expect(setting.read(store)).toBe('tap');
    }
  });

  it('TAP’s rows after the switch’s; STICKS keeps today’s', () => {
    expect(rows('creepyStation', 'tap')).toEqual([
      'MOVE: Tap where to go',
      'WALK: Tap where to go',
      'RUN: Tap twice',
      'SEARCH, HIDE: Tap it',
      'LIGHT: Right stick',
    ]);
    expect(rows('abandonedStation', 'tap')).toEqual([
      'MOVE: Tap where to go',
      'WALK: Tap where to go',
      'SEARCH: Tap it',
      'LIGHT: Right stick',
    ]);
    expect(rows('creepyStation', 'sticks').slice(1)).toEqual([
      'WALK: Left stick',
      'RUN: Left stick all the way',
      'LOOK: Right stick',
      'SEARCH, HIDE: SEARCH or tap it',
    ]);
  });

  it('TAP’s strips: the hint only on the left, the LIGHT stick on the right; no SEARCH', () => {
    expect(strips(PHONE_CREEPY, 'tap')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap', 'double tap'],
    });
    expect(strips(PHONE_BOUNTIFUL, 'tap')).toEqual({
      left: [],
      right: ['stick LIGHT'],
      game: ['tap'],
    });
    for (const p of [PHONE_CREEPY, PHONE_BOUNTIFUL])
      expect(controlsFor(p.right, 'tap')[0]).toMatchObject({
        id: 'look',
        sub: 'LET GO: POINTS AHEAD',
      });
  });

  it('the hints', () => {
    const s = creepy();
    expect(creepyHint(s, true)).toBe(
      `FIND ${s.keysNeeded} KEYS · TAP WHERE TO GO · TAP TWICE TO RUN · TAP A LOCKER OR BARREL TO HIDE`,
    );
    expect(creepyHint({ ...s, hidden: 4 }, true)).toBe('TAP TO GET OUT');
    expect(creepyHint({ ...s, keysFound: s.keysNeeded }, true)).toBe('THE EXIT →');
    // STICKS and a computer: today's.
    expect(creepyHint(s, false)).toBe(
      `FIND ${s.keysNeeded} KEYS. IF A BEAR SEES YOU, HIDE IN A LOCKER OR BARREL. RUNNING IS LOUD.`,
    );
    expect(creepyHint({ ...s, hidden: 4 }, false)).toBe(creepyHint(s, false));
    expect(hintFor(PHONE_BOUNTIFUL, 'tap')).toBe(
      'TAP WHERE TO GO · TAP SOMETHING TO SEARCH IT · SEARCH EVERYTHING BEFORE TIME RUNS OUT',
    );
  });
});

describe('a tap’s pick (64, section 5)', () => {
  it('the thing nearest the tap within [1.5] cells counts as tapped; past it, the floor', () => {
    expect(T.pick).toBe(1.5);
    const s = creepy();
    const f = s.plan.furniture.find(
      (x) => x.x >= 3 && s.doors.every((d) => distTo(x, d) > 4) && distTo(x, s.plan.backDoor!) > 4,
    )!;
    const only = { ...s, plan: { ...s.plan, furniture: [f] } };
    const left = { x: f.x - 1.4, y: f.y + 0.5 };
    expect(creepyTarget(only, left)).toEqual({ what: 'piece', id: f.id, cell: { x: f.x, y: f.y } });
    const past = { x: f.x - 1.6, y: f.y + 0.5 };
    expect(creepyTarget(only, past)).toEqual({
      what: 'floor',
      cell: { x: Math.floor(past.x), y: Math.floor(past.y) },
    });
    // The nearest of two.
    const both = creepyTarget(s, middleOf(f));
    expect(both).toMatchObject({ what: 'piece', id: f.id });
  });

  it('a door or stairs to another area, and the open back door, count too', () => {
    const s = { ...newCreepy({ tier: 5 }, ['a'], 3), bears: [] };
    const i = s.doors.findIndex((d) => d.area === areaOf(s, s.pos));
    const d = s.doors[i]!;
    const at = { x: d.inside.x + 0.5, y: d.inside.y + 0.5 };
    expect(creepyTarget({ ...s, plan: { ...s.plan, furniture: [] } }, at)).toEqual({
      what: 'door',
      door: i,
      cell: { x: d.x, y: d.y },
    });
    const one = creepy();
    const back = one.plan.backDoor!;
    const below = { x: back.x + 0.5, y: back.y + 1.2 };
    const bare = { ...one, plan: { ...one.plan, furniture: [] } };
    // Locked, it's a wall: the floor. Open, the way out.
    expect(creepyTarget(bare, below)).toMatchObject({ what: 'floor' });
    expect(creepyTarget({ ...bare, keysFound: bare.keysNeeded }, below)).toEqual({
      what: 'exit',
      cell: { x: back.x, y: back.y },
    });
  });

  it('a searched box no longer counts (Bountiful: every searched piece); off the station, nothing', () => {
    const s = creepy();
    const box = s.plan.furniture.find((f) => !hides(f))!;
    expect(creepyTarget({ ...s, searched: [box.id] }, middleOf(box))).not.toMatchObject({
      what: 'piece',
      id: box.id,
    });
    const b = bountiful();
    const piece = b.plan.furniture[0]!;
    expect(bountifulTarget(b, middleOf(piece))).toMatchObject({ what: 'piece', id: piece.id });
    expect(bountifulTarget({ ...b, searched: [piece.id] }, middleOf(piece))).not.toMatchObject({
      what: 'piece',
      id: piece.id,
    });
    expect(creepyTarget(s, { x: -0.5, y: 3 })).toBeNull();
    expect(creepyTarget(s, { x: 3, y: ST.rows + 0.5 })).toBeNull();
    expect(bountifulTarget(b, { x: b.plan.cols + 1, y: 3 })).toBeNull();
    expect(creepyTap(s, { x: -0.5, y: 3 })).toBe(s);
  });

  it('a wall: the free cell nearest it', () => {
    const s = creepy();
    const wall = { x: Math.floor(s.pos.x), y: 0 };
    expect(s.solid.has(wall.x)).toBe(true);
    const walked = walkTo(s, wall);
    expect(walked.path.at(-1)).toEqual(nearestFree(s.plan, s.solid, wall));
    const b = bountiful();
    const bw = bountifulWalkTo(b, { x: Math.floor(b.pos.x), y: 0 });
    expect(bw.path.at(-1)).toEqual(nearestFree(b.plan, b.solid, { x: Math.floor(b.pos.x), y: 0 }));
  });
});

describe('walking to a piece, then hiding or searching (64, section 5)', () => {
  it('a far locker or barrel: walk there, then hide as soon as it’s in reach', () => {
    const s = creepy();
    const spot = far(s, true);
    expect(distTo(spot, s.pos)).toBeGreaterThan(ST.reachCells);
    let t = creepyTap(s, middleOf(spot));
    expect(t.path.length).toBeGreaterThan(0);
    expect(t.then).toEqual({ act: 'hide', id: spot.id });
    expect(t.hidden).toBeNull();
    t = arrive(t, tick);
    expect(t.hidden).toBe(spot.id);
    expect(t.then).toBeNull();
  });

  it('a far desk or box: walk there, then search it', () => {
    const s = creepy();
    const box = far(s, false);
    let t = arrive(creepyTap(s, middleOf(box)), tick);
    expect(t.searching?.id).toBe(box.id);
    for (let i = 0; i < Math.ceil(ST.searchSec / DT) + 2; i++) t = tick(t, DT);
    expect(t.searched).toContain(box.id);
    // Bountiful too.
    const b = bountiful();
    const piece = far(b, false);
    const bt = arrive(bountifulTap(b, middleOf(piece)), bountifulTick);
    expect(bt.searching?.id).toBe(piece.id);
  });

  it('already in reach: at once, as today', () => {
    const s0 = creepy();
    const box = far(s0, false);
    const s = { ...s0, pos: beside(s0, box) };
    expect(creepyTap(s, middleOf(box)).searching?.id).toBe(box.id);
  });

  it('the same click on a computer walks there and then acts; a held key or a new walk clears it', () => {
    const s = creepy();
    const box = far(s, false);
    const clicked = walkTo(s, { x: box.x, y: box.y });
    expect(clicked.then).toEqual({ act: 'search', id: box.id });
    expect(arrive(clicked, tick).searching?.id).toBe(box.id);
    expect(steer(clicked, 1, 0, false).then).toBeNull();
    expect(walkTo(clicked, floorNear(s)).then).toBeNull();
    const b = bountiful();
    const piece = far(b, false);
    const bClicked = bountifulWalkTo(b, { x: piece.x, y: piece.y });
    expect(bClicked.then).toEqual({ act: 'search', id: piece.id });
    expect(arrive(bClicked, bountifulTick).searching?.id).toBe(piece.id);
    expect(bountifulSteer(bClicked, 0, 1).then).toBeNull();
  });

  it('a tap while searching stops the search (the piece stays unsearched) and walks there', () => {
    const s0 = creepy();
    const box = far(s0, false);
    const s = creepyTap({ ...s0, pos: beside(s0, box) }, middleOf(box));
    expect(s.searching?.id).toBe(box.id);
    // A tap on the piece being searched: it carries on.
    expect(creepyTap(s, middleOf(box))).toBe(s);
    const to = floorNear(s);
    const t = creepyTap(s, { x: to.x + 0.5, y: to.y + 0.5 });
    expect(t.searching).toBeNull();
    expect(t.path.length).toBeGreaterThan(0);
    expect(arrive(t, tick).searched).not.toContain(box.id);
    // Bountiful too.
    const b0 = bountiful();
    const piece = far(b0, false);
    const b = bountifulTap({ ...b0, pos: beside(b0, piece) }, middleOf(piece));
    expect(b.searching?.id).toBe(piece.id);
    const bto = floorNear(b);
    const bt = bountifulTap(b, { x: bto.x + 0.5, y: bto.y + 0.5 });
    expect(bt.searching).toBeNull();
    expect(bt.path.length).toBeGreaterThan(0);
  });

  it('a tap while hiding only gets out; the hiker stays beside the locker, and the next tap walks', () => {
    const s0 = creepy();
    const spot = far(s0, true);
    const at = { ...s0, pos: beside(s0, spot) };
    const hidden = creepyTap(at, middleOf(spot));
    expect(hidden.hidden).toBe(spot.id);
    const to = floorNear(at);
    const out = creepyTap(hidden, { x: to.x + 0.5, y: to.y + 0.5 });
    expect(out.hidden).toBeNull();
    expect(out.path).toEqual([]);
    expect(out.pos).toEqual(hidden.pos);
    expect(creepyTap(out, { x: to.x + 0.5, y: to.y + 0.5 }).path.length).toBeGreaterThan(0);
  });
});

describe('a double tap runs (Abandoned only)', () => {
  it('runs there, loud as running is; on a piece, runs to it and then acts', () => {
    const s = creepy();
    const to = floorNear(s);
    const ran = creepyTap(s, { x: to.x + 0.5, y: to.y + 0.5 }, true);
    expect(ran.running).toBe(true);
    expect(creepyTap(s, { x: to.x + 0.5, y: to.y + 0.5 }).running).toBe(false);
    const spot = far(s, true);
    const toSpot = creepyTap(s, middleOf(spot), true);
    expect(toSpot.running).toBe(true);
    expect(arrive(toSpot, tick).hidden).toBe(spot.id);
  });

  it('a double tap on the locker its first tap hid in leaves the hiker in it', () => {
    const s0 = creepy();
    const spot = far(s0, true);
    const hidden = creepyTap({ ...s0, pos: beside(s0, spot) }, middleOf(spot));
    expect(creepyTap(hidden, middleOf(spot), true)).toBe(hidden);
  });

  it('the stations’ own double tap, [350] ms, in BALANCE.phone.gesture; Bountiful’s second tap walks', () => {
    expect(G.stationDoubleMs).toBe(350);
    expect(G.stationDoubleCells).toBe(1);
    expect(creepySource).not.toContain('< 350');
    expect(creepySource).toContain('t - lastTap.current.at < G.stationDoubleMs');
    for (const src of [creepySource, abandonedSource]) {
      expect(src).toMatch(/running && tapPick,[\s\S]*?4,\s*false,\s*G\.stationDoubleMs,/);
      expect(src).toContain(
        '{...(tapPick ? touch : { onPointerDown: onDown, onPointerMove: onMove })}',
      );
    }
    expect(creepySource).toContain(
      'onDoubleTap: (p) => setGame((s) => creepyTap(s, cellAt(s, p), true)),',
    );
    expect(abandonedSource).toContain('{ onTap: tapAt, onDoubleTap: tapAt },');
  });
});

describe('LIGHT (64, section 5)', () => {
  it('pushed, it points the headlamp; let go, the lamp follows the walk again; standing, it stays', () => {
    const s = creepy();
    const lit = creepyLight(s, { x: 0, y: -1 });
    expect(lit.aimed).toBe(true);
    expect(lit.facing).toBeCloseTo(-Math.PI / 2);
    // Still held while walking: it keeps pointing that way.
    const to = floorNear(s);
    let w = creepyTap(lit, { x: to.x + 0.5, y: to.y + 0.5 });
    w = tick(creepyLight(w, { x: 0, y: -1 }), DT);
    expect(w.facing).toBeCloseTo(-Math.PI / 2);
    // Let go: `aimed` clears and the lamp points where the hiker walks.
    w = creepyLight(w, STILL);
    expect(w.aimed).toBe(false);
    const head = w.path[0]!;
    const want = Math.atan2(head.y + 0.5 - w.pos.y, head.x + 0.5 - w.pos.x);
    w = tick(w, DT);
    expect(w.facing).toBeCloseTo(want, 1);
    // Standing still, it stays where it last pointed.
    const stood = arrive(w, (x, dt) => tick(creepyLight(x, STILL), dt));
    expect(tick(creepyLight(stood, STILL), 0.5).facing).toBe(stood.facing);
    // Bountiful too.
    const b = bountifulLight(bountiful(), { x: 1, y: 0 });
    expect(b.aimed).toBe(true);
    expect(bountifulLight(b, STILL).aimed).toBe(false);
  });
});

describe('on the way (64, section 5)', () => {
  it('the piece headed for blinks [2] times a second (steady under reduced motion)', () => {
    expect(T.blinkHz).toBe(2);
    expect([0, 0.1, 0.26, 0.4, 0.51].map((t) => blinkOn(t, false))).toEqual([
      true,
      true,
      false,
      false,
      true,
    ]);
    expect(blinkOn(0.3, true)).toBe(true);
    const s = creepy();
    const spot = far(s, true);
    expect(walkTarget(creepyTap(s, middleOf(spot)))).toEqual({ piece: spot.id });
  });

  it('a floor target gets a ring that fades as the hiker arrives; a door, nothing', () => {
    const s = creepy();
    const to = floorNear(s);
    let t = creepyTap(s, { x: to.x + 0.5, y: to.y + 0.5 });
    const target = walkTarget(t);
    expect(target).toMatchObject({ floor: to });
    expect(ringOpacity(5)).toBe(1);
    expect(ringOpacity(T.ringFadeCells / 2)).toBeCloseTo(0.5);
    expect(ringOpacity(0)).toBe(0);
    t = arrive(t, tick);
    expect(walkTarget(t)).toBeNull();
    expect(walkTarget({ ...t, path: [to], toDoor: 0 })).toBeNull();
  });
});
