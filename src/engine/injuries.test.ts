/**
 * Injuries' sources and Black Diamond's party injuries
 * (59-injuries-slots-and-black-diamond.md, sections 1 and 3; tests in
 * section 23): every injury says where it came from, the party's slots fill
 * before anyone is hurt, a full party knocks a hiker out, a new area or an
 * Endless loop heals one, blocks come first, a cure wakes without emptying a
 * slot, and the save keeps it all.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DIFFICULTY } from '../config/difficulty';
import { STARTING_PARTY } from '../content/characters';
import { enterTile } from './actions/common';
import { customReset } from './custom';
import { cardSource, partyFilled, partyInjuriesFull } from './injuries';
import { createGame } from './newGame';
import { deserialize, partyInjuriesFrom, SAVE_VERSION, serialize } from './save';
import { addInjury, changeStat, cureInjuries } from './stats';
import { reachTheEnd, run } from './test/fixtures';
import type { GameEvent, GameState, Hiker, InjurySource, Tile } from './types';

const OTHER: InjurySource = { kind: 'other' };

const blackDiamond = (seed = 11): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

const active = (s: GameState): Hiker[] => s.hikers.filter((h) => h.status === 'active');

const onRow = (s: GameState, row: number): Tile =>
  Object.values(s.section.tiles).find((t) => t.row === row && t.kind === 'normal')!;

/** The first hiker walks onto a tile of this row (as a move would enter it). */
const reach = (s: GameState, row: number): void => {
  const tile = onRow(s, row);
  s.hikers[0]!.tileId = tile.id;
  enterTile(s, tile.id);
};

const kinds = (s: GameState, from: number) => s.log.filter((e) => e.id >= from).map((e) => e.kind);

/** The source of every injury, party injury and passing out in the log. */
const sources = (s: GameState): InjurySource[] =>
  s.log.flatMap((e: GameEvent) =>
    e.kind === 'injury' || e.kind === 'partyInjury' || e.kind === 'passedOut' ? [e.source] : [],
  );

describe('every injury says where it came from (59, section 1)', () => {
  /** The game's files as text (the engine's own keyed `./…`): every call hands a source. */
  const FILES = import.meta.glob<string>(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });

  /** Each call's arguments: from `addInjury(` to its closing bracket. */
  const calls = (text: string, fn: string): string[] => {
    const out: string[] = [];
    for (let i = text.indexOf(`${fn}(`); i >= 0; i = text.indexOf(`${fn}(`, i + 1)) {
      if (/function\s+$/.test(text.slice(Math.max(0, i - 12), i))) continue;
      let depth = 0;
      let j = i + fn.length;
      for (; j < text.length; j++) {
        if (text[j] === '(') depth++;
        else if (text[j] === ')' && --depth === 0) break;
      }
      out.push(text.slice(i, j + 1));
    }
    return out;
  };

  it('each caller of addInjury and passOut passes a source', () => {
    const found: string[] = [];
    for (const [path, text] of Object.entries(FILES)) {
      for (const fn of ['addInjury', 'passOut']) {
        for (const call of calls(text, fn)) {
          found.push(path);
          expect(call, `${path}: ${call}`).toMatch(/\bsource\b/);
        }
      }
    }
    // The callers the brief names are all here.
    for (const file of [
      './stats.ts',
      './conditions.ts',
      './challenges/applyEffects.ts',
      './challenges/buttons.ts',
      './actions/injure.ts',
      './actions/debug.ts',
    ]) {
      expect(found).toContain(file);
    }
  });

  it('only the debug panel uses “other”', () => {
    for (const [path, text] of Object.entries(FILES)) {
      if (path.endsWith('/debug.ts') || path.endsWith('/save.ts')) continue;
      for (const call of calls(text, 'addInjury')) {
        expect(call, path).not.toMatch(/kind:\s*'other'/);
      }
    }
  });

  it('a card’s source is its minigame’s, or the card’s own', () => {
    expect(cardSource({ id: 'rockslide', minigame: { game: 'fallingRocks' } })).toEqual({
      kind: 'minigame',
      id: 'fallingRocks',
    });
    expect(cardSource({ id: 'wrongTurn' })).toEqual({ kind: 'card', id: 'wrongTurn' });
  });

  it('a stat at 0, a chosen injury and a passing out carry theirs', () => {
    // Easy: 3 injuries, one for each cause (82, section 7).
    const s = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'easy' });
    const h = active(s)[0]!;
    changeStat(s, h, 'appetite', -99, 'test');
    expect(s.log.findLast((e) => e.kind === 'injury')).toMatchObject({
      hikerId: h.id,
      source: { kind: 'stat', id: 'appetite' },
    });
    const t = run(s, { type: 'submitToInjury', hikerId: h.id });
    expect(t.log.findLast((e) => e.kind === 'injury')).toMatchObject({
      source: { kind: 'choice' },
      cause: 'their choice',
    });
    const u = structuredClone(t);
    const k = u.hikers.find((x) => x.id === h.id)!;
    for (let i = 0; i < 9 && k.status === 'active'; i++) {
      addInjury(u, k, 'Falling Rocks', { source: { kind: 'minigame', id: 'fallingRocks' } });
    }
    expect(u.log.findLast((e) => e.kind === 'passedOut')).toMatchObject({
      cause: 'Falling Rocks',
      source: { kind: 'minigame', id: 'fallingRocks' },
    });
    expect(sources(u).every((x) => typeof x?.kind === 'string')).toBe(true);
  });
});

describe('Black Diamond’s party injuries (59, section 3)', () => {
  const R = BALANCE.injuries.party;

  it('only Black Diamond has them: not Medium, not Custom', () => {
    expect(DIFFICULTY.blackDiamond.partyInjuries).toEqual(R);
    expect(blackDiamond().partyInjuries).toEqual({ filled: 0 });
    for (const level of ['easy', 'medium', 'hard'] as const) {
      expect(DIFFICULTY[level].partyInjuries).toBeNull();
      const s = createGame({ seed: 4, hikers: STARTING_PARTY, difficulty: level });
      expect(s.partyInjuries).toBeUndefined();
      addInjury(s, active(s)[0]!, 'x', { source: OTHER });
      expect(s.log.some((e) => e.kind === 'partyInjury')).toBe(false);
    }
    const custom = createGame({ seed: 4, hikers: STARTING_PARTY, custom: customReset() });
    expect(custom.partyInjuries).toBeUndefined();
    addInjury(custom, active(custom)[0]!, 'x', { source: OTHER });
    expect(custom.log.some((e) => e.kind === 'partyInjury')).toBe(false);
  });

  it('fills the slots first: the hiker’s injuries don’t change and their low stats rise', () => {
    const s = blackDiamond();
    const h = active(s)[0]!;
    h.stats.energy = 0;
    const from = s.nextEventId;
    addInjury(s, h, 'Falling Rocks', { source: { kind: 'minigame', id: 'fallingRocks' } });
    expect(h.injuries).toBe(0);
    expect(h.status).toBe('active');
    expect(h.stats.energy).toBe(DIFFICULTY.blackDiamond.injuryRaiseTo);
    expect(partyFilled(s)).toBe(1);
    expect(s.log.find((e) => e.id >= from && e.kind === 'partyInjury')).toMatchObject({
      hikerId: h.id,
      filled: 1,
      slots: R.slots,
      cause: 'Falling Rocks',
      source: { kind: 'minigame', id: 'fallingRocks' },
    });
    expect(kinds(s, from)).not.toContain('injury');
    // The score still counts it as an injury.
    expect(s.score?.injuries).toBe(1);
  });

  it('three fill and nobody passes out; the fourth knocks its hiker out', () => {
    const s = blackDiamond();
    const [a, b, c, d] = active(s);
    for (const h of [a!, b!, c!]) addInjury(s, h, 'x', { source: OTHER });
    expect(partyFilled(s)).toBe(R.slots);
    expect(partyInjuriesFull(s)).toBe(true);
    expect(active(s)).toHaveLength(4);
    const from = s.nextEventId;
    addInjury(s, d!, 'Bears', { source: { kind: 'night', id: 'bears' } });
    expect(d!.status).toBe('passedOut');
    expect(s.log.find((e) => e.id >= from && e.kind === 'injury')).toMatchObject({
      hikerId: d!.id,
      partyFull: true,
      source: { kind: 'night', id: 'bears' },
    });
    expect(s.log.find((e) => e.id >= from && e.kind === 'passedOut')).toMatchObject({
      hikerId: d!.id,
      source: { kind: 'night', id: 'bears' },
    });
    expect(partyFilled(s)).toBe(R.slots);
  });

  it('blocks come first: a Star keeps the slot empty', () => {
    const s = blackDiamond();
    const h = active(s)[0]!;
    h.boosts = [{ itemId: 'star', remaining: 2, unit: 'phases' }];
    addInjury(s, h, 'x', { source: OTHER });
    expect(partyFilled(s)).toBe(0);
    expect(s.log.some((e) => e.kind === 'partyInjury')).toBe(false);
  });

  it('Submit to injury fills a slot (a Star doesn’t stop it)', () => {
    let s = blackDiamond();
    const h = active(s)[0]!;
    h.boosts = [{ itemId: 'star', remaining: 2, unit: 'phases' }];
    s = run(s, { type: 'submitToInjury', hikerId: h.id });
    expect(partyFilled(s)).toBe(1);
    expect(s.log.findLast((e) => e.kind === 'partyInjury')).toMatchObject({
      source: { kind: 'choice' },
    });
  });

  it('a cure wakes a knocked-out hiker but doesn’t empty a slot', () => {
    const s = blackDiamond();
    const hs = active(s);
    for (const h of hs.slice(0, R.slots)) addInjury(s, h, 'x', { source: OTHER });
    const out = hs[R.slots]!;
    addInjury(s, out, 'x', { source: OTHER });
    expect(out.status).toBe('passedOut');
    cureInjuries(s, out, 1, 'First Aid Kit');
    expect(out.status).toBe('active');
    expect(partyFilled(s)).toBe(R.slots);
  });

  it('each new area heals one, logged after the banner’s event', () => {
    const s = blackDiamond();
    const [a, b] = active(s);
    addInjury(s, a!, 'x', { source: OTHER });
    addInjury(s, b!, 'x', { source: OTHER });
    expect(partyFilled(s)).toBe(2);
    const from = s.nextEventId;
    reach(s, 8);
    expect(kinds(s, from).slice(-2)).toEqual(['areaReached', 'partyInjuryHealed']);
    expect(s.log.at(-1)).toMatchObject({ kind: 'partyInjuryHealed', filled: 1, slots: R.slots });
    expect(partyFilled(s)).toBe(1);
    reach(s, 15);
    expect(partyFilled(s)).toBe(0);
    // Nothing to heal: no event.
    const s2 = blackDiamond();
    reach(s2, 8);
    expect(s2.log.some((e) => e.kind === 'partyInjuryHealed')).toBe(false);
  });

  it('each Endless loop heals one', () => {
    let s = reachTheEnd(blackDiamond());
    s.partyInjuries = { filled: 2 };
    s = run(s, { type: 'keepGoing' });
    expect(s.endless?.loop).toBe(1);
    expect(partyFilled(s)).toBe(1);
    const i = s.log.findLastIndex((e) => e.kind === 'loopReached');
    expect(s.log[i + 1]).toMatchObject({ kind: 'partyInjuryHealed', filled: 1 });
  });
});

describe('the save (59, section 3)', () => {
  it('round-trips the party’s slots and the injury events’ sources', () => {
    const s = blackDiamond();
    addInjury(s, active(s)[0]!, 'Falling Rocks', {
      source: { kind: 'minigame', id: 'fallingRocks' },
    });
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(65);
    const loaded = deserialize(serialize(s));
    expect(loaded).toEqual({ ok: true, state: s });
  });

  it('a v64 Black Diamond save starts at 0 filled; others get none; old events get a source', () => {
    const raw = JSON.parse(serialize(blackDiamond())) as Record<string, unknown>;
    delete raw.partyInjuries;
    raw.log = [
      ...(raw.log as unknown[]),
      { id: 9001, day: 1, phase: 'morning', kind: 'injury', hikerId: 'x', injuries: 1, cause: 'y' },
      { id: 9002, day: 1, phase: 'morning', kind: 'passedOut', hikerId: 'x', countdown: 2 },
    ];
    const loaded = deserialize(JSON.stringify({ ...raw, saveVersion: 64 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(loaded.state.partyInjuries).toEqual({ filled: 0 });
    expect(loaded.state.log.at(-2)).toMatchObject({ kind: 'injury', source: { kind: 'other' } });
    expect(loaded.state.log.at(-1)).toMatchObject({
      kind: 'passedOut',
      cause: '',
      source: { kind: 'other' },
    });

    const medium = JSON.parse(
      serialize(createGame({ seed: 2, hikers: STARTING_PARTY, difficulty: 'medium' })),
    ) as Record<string, unknown>;
    expect(partyInjuriesFrom(medium).partyInjuries).toBeUndefined();
    const custom = JSON.parse(
      serialize(createGame({ seed: 2, hikers: STARTING_PARTY, custom: customReset() })),
    ) as Record<string, unknown>;
    expect(partyInjuriesFrom(custom).partyInjuries).toBeUndefined();
  });
});
