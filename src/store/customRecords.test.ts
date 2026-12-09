/**
 * A Custom hike on the pass (56-custom-black-diamond-and-shop.md, sections 5
 * and 8): its slot's CUSTOM · HARDNESS tag, half golden caps (none with a
 * minigame or item off), Past Hikes' Custom mark, and the records it counts
 * in and leaves alone.
 */
import { describe, expect, it } from 'vitest';
import { STARTING_PARTY } from '../content/characters';
import { createGame, type GameState } from '../engine';
import {
  customHardness,
  customReset,
  customSummitCaps,
  shownHardness,
  type CustomRules,
} from '../engine/custom';
import { customCapsLine, howLine, noCaps } from '../ui/summit/capsWords';
import { pastCustom, pastLine } from '../ui/gallery/pastHikesWords';
import { customTag, slotHardness } from '../ui/menu/menuFlow';
import { BALANCE } from '../config/balance';
import { capsEarned, earnInputOf, readHow } from './goldenCaps';
import {
  bestByOf,
  emptyPassList,
  makePass,
  normalizePass,
  recordEnd,
  recordStart,
  summitsByOf,
  type TrailPass,
} from './passes';
import { readPastHikes } from './pastHikes';

const NOW = '2026-12-08T15:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

function freshPass(): TrailPass {
  const out = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    {
      now: NOW,
      rand,
    },
  );
  if (!out.ok) throw new Error(out.error);
  return out.pass;
}

const rules = (over: Partial<CustomRules> = {}): CustomRules => ({ ...customReset(), ...over });

function customHike(over: Partial<CustomRules> = {}, preset?: string): GameState {
  return createGame({
    seed: 11,
    hikers: STARTING_PARTY,
    custom: rules(over),
    ...(preset ? { customPreset: preset } : {}),
  });
}

/** A hike started and ended in slot 0, at the summit or not. */
function finish(pass: TrailPass, game: GameState, summit = true): TrailPass {
  const started = recordStart(pass, 0, game, NOW);
  const ended = structuredClone(game);
  if (summit) ended.summit = true;
  else for (const h of ended.hikers) h.status = 'abandoned';
  return recordEnd(started, 0, ended, NOW);
}

describe('56 §8: the trail slot', () => {
  it('a Custom hike’s slot is CUSTOM with its hardness as shown, and reads back', () => {
    const game = customHike({ helpers: ['perfectionTracker'] });
    const pass = recordStart(freshPass(), 0, game, NOW);
    const info = pass.slots[0]!;
    const h = shownHardness(customHardness(game.custom!));
    expect(info).toMatchObject({ mode: 'custom', hardness: h, difficulty: 'medium' });
    expect(normalizePass(JSON.parse(JSON.stringify(pass)))?.slots[0]).toEqual(info);
    expect(customTag(h)).toBe(`CUSTOM · HARDNESS ${h.toFixed(1)}`);
    expect(slotHardness({ info, state: null })).toBe(h);
    // A slot from before has no mode: Standard.
    expect(slotHardness({ info: null, state: null })).toBeNull();
    const standard = createGame({ seed: 11, hikers: STARTING_PARTY });
    expect(recordStart(freshPass(), 0, standard, NOW).slots[0]?.mode).toBe('standard');
  });
});

describe('56 §8: hardness below 0', () => {
  it('a hardness below 0 (easier than Easy) reads back as itself', () => {
    const pass = finish(freshPass(), customHike({}, 'Cozy'));
    const slotted = recordStart(pass, 1, customHike(), NOW);
    const raw = JSON.parse(JSON.stringify(slotted)) as TrailPass;
    raw.slots[1]!.hardness = -0.5;
    raw.record.pastHikes[0]!.custom!.hardness = -0.5;
    const back = normalizePass(raw)!;
    expect(back.slots[1]?.hardness).toBe(-0.5);
    expect(back.record.pastHikes[0]?.custom?.hardness).toBe(-0.5);
    expect(readHow({ kind: 'custom', hardness: -0.5, times: 1 })).toMatchObject({ hardness: -0.5 });
    // Past either end, it's held to the meter's.
    expect(readHow({ kind: 'custom', hardness: -9, times: 1 })).toMatchObject({
      hardness: BALANCE.custom.hardness.min,
    });
  });
});

describe('56 §5: golden caps', () => {
  it('a Custom summit pays half its own rate, with the multiplier, and says so', () => {
    const game = customHike({ twists: { ...customReset().twists, smog: 1 } });
    const pass = finish(freshPass(), game);
    const hike = pass.record.pastHikes[0]!;
    const times = BALANCE.goldenCaps.grade[hike.card.overall] ?? 1;
    expect(hike.earned?.gold).toBe(customSummitCaps(game.custom!, times));
    expect(hike.earned?.prism).toBe(0);
    expect(hike.earned?.how).toMatchObject({ kind: 'custom', off: false, summit: true });
    const line = howLine(hike.earned!.how)[0]!;
    expect(line).toMatch(/^CUSTOM · HARDNESS \d\.\d · HALF CAPS · ×[\d.]+$/);
    // The kept how reads back.
    expect(readHow(JSON.parse(JSON.stringify(hike.earned!.how)))).toEqual(hike.earned!.how);
  });

  it('with Medium’s own rules the line has no multiplier', () => {
    const how = capsEarned(
      earnInputOf(customHike(), {
        level: 'medium',
        length: 'normal',
        summit: true,
        card: { overall: 'B' },
      }),
    ).how;
    expect(how.kind === 'custom' && customCapsLine(how)).toMatch(/HALF CAPS$/);
  });

  it('no golden caps with a minigame or an item off, and the board says why', () => {
    const off = finish(freshPass(), customHike({ itemsOff: ['granolaBar'] }));
    const earned = off.record.pastHikes[0]!.earned!;
    expect(earned.gold).toBe(0);
    expect(noCaps(earned.how)).toBe(true);
    expect(howLine(earned.how)).toEqual(['CUSTOM · NO GOLDEN CAPS (MINIGAMES OR ITEMS WERE OFF)']);
    expect(off.caps.gold).toBe(freshPass().caps.gold);
  });

  it('an abandoned Custom hike pays at least the least, halved', () => {
    const pass = finish(freshPass(), customHike(), false);
    const earned = pass.record.pastHikes[0]!.earned!;
    expect(earned.gold).toBeGreaterThanOrEqual(BALANCE.goldenCaps.abandoned.min);
    expect(earned.how).toMatchObject({ kind: 'custom', summit: false });
  });
});

describe('56 §8: Past Hikes and the records', () => {
  it('Past Hikes keeps the Custom mark with the preset’s name, and reads it back', () => {
    const pass = finish(freshPass(), customHike({}, 'Cozy'));
    const hike = pass.record.pastHikes[0]!;
    expect(hike.level).toBe('medium');
    expect(hike.difficulty).toBe('Custom');
    expect(hike.custom).toEqual({
      hardness: shownHardness(customHardness(rules())),
      preset: 'Cozy',
    });
    expect(readPastHikes(JSON.parse(JSON.stringify([hike])))).toEqual([hike]);
    expect(pastCustom(hike)).toEqual({
      chip: `CUSTOM ${hike.custom!.hardness.toFixed(1)}`,
      preset: 'Cozy',
    });
    // The chip says the level: the line doesn't repeat it.
    expect(pastLine(hike)).not.toMatch(/^CUSTOM|^MEDIUM/);
  });

  it('counts in hikes, finished, summits and biomes, but not the bests or summits by level', () => {
    const before = freshPass();
    const pass = finish(before, customHike());
    expect(pass.record.hikes).toBe(before.record.hikes + 1);
    expect(pass.record.finished).toBe(before.record.finished + 1);
    expect(pass.record.summits).toBe(before.record.summits + 1);
    expect(pass.record.biomes.length).toBeGreaterThan(0);
    expect(pass.record.best).toEqual(before.record.best);
    expect(pass.record.bestBy).toEqual(before.record.bestBy);
    expect(pass.record.summitsBy).toEqual(before.record.summitsBy);
    expect(pass.record.bestBlackDiamond).toEqual(before.record.bestBlackDiamond);
    // Rebuilt from Past Hikes (a pass from before), they still leave Custom out.
    expect(bestByOf(pass.record.pastHikes)).toEqual({});
    expect(summitsByOf(pass.record.pastHikes)).toEqual({});
  });

  it('a Standard Medium summit still counts in the bests', () => {
    const pass = finish(freshPass(), createGame({ seed: 11, hikers: STARTING_PARTY }));
    expect(pass.record.summitsBy.medium).toBe(1);
    expect(pass.record.best).not.toBeNull();
  });
});
