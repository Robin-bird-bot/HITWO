/**
 * What cashing out pays (95-injuries-and-cash-out.md, section 3.3): the same
 * as an abandoned hike at that point, and the number the button said.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { applyAction, isHikeOver, type GameState } from '../engine';
import { customReset } from '../engine/custom';
import { createGame } from '../engine/newGame';
import { fixtureGame } from '../engine/test/fixtures';
import { cashOutCaps } from './cashOut';
import { createGameStore } from './gameStore';
import type { PassInput } from './passes';
import { createPassStore } from './passStore';
import { pastHikeOf, readPastHikes } from './pastHikes';
import { memoryStorage } from './test/memoryStorage';

const NOW = '2026-12-25T10:00:00.000Z';

function setUp(names: string[] = ['Wyatt']) {
  let n = 0;
  const storage = memoryStorage();
  const passes = createPassStore({
    storage,
    now: () => NOW,
    rand: () => (n = (n * 9301 + 49297) % 233280) / 233280,
  });
  const game = createGameStore({ storage, hooks: passes.gameHooks });
  const ids = names.map((name) => {
    const made = passes.make({ name, color: 'blue', favorite: 'finn' } as PassInput);
    if (!made.ok) throw new Error(made.error);
    return made.pass.id;
  });
  const pass = (id = ids[0]!) => passes.getSnapshot().list.passes.find((p) => p.id === id)!;
  return { storage, passes, game, ids, pass };
}

/** Partway up: the party's trail reached this row of this biome. */
function partway(state: GameState, section: number, row: number): GameState {
  const s = structuredClone(state);
  s.sectionIndex = section;
  for (const t of Object.values(s.section.tiles)) if (t.row === row) t.visited = true;
  for (const h of s.hikers) {
    const at = Object.values(s.section.tiles).find((t) => t.row === row);
    if (at) h.tileId = at.id;
  }
  return s;
}

/** The same hike, everyone left behind where they are. */
function abandoned(state: GameState): GameState {
  const s = structuredClone(state);
  for (const h of s.hikers) h.status = 'abandoned';
  return s;
}

const hikes: Record<string, () => GameState> = {
  Medium: () =>
    partway(createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'medium' }), 1, 3),
  Hard: () => partway(createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'hard' }), 0, 2),
  'Black Diamond': () =>
    partway(createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'blackDiamond' }), 0, 6),
  Custom: () =>
    partway(
      createGame({
        seed: 3,
        hikers: STARTING_PARTY,
        difficulty: 'medium',
        custom: customReset(),
      }),
      1,
      3,
    ),
};

describe('95 §3.3: cashing out pays what an abandoned hike pays', () => {
  it.each(Object.keys(hikes))('%s', (name) => {
    const hike = hikes[name]!();
    const paid = (end: (s: GameState) => GameState) => {
      const { game, ids, pass } = setUp();
      game.open(ids[0]!, 0);
      game.newGame(hike);
      const before = pass().caps;
      const said = cashOutCaps(pass(), hike);
      game.online.replace(end(hike));
      // `replace` saves without the hooks: open it, as the menu does.
      game.open(ids[0]!, 0);
      const after = pass().caps;
      const [past] = readPastHikes(pass().record.pastHikes);
      return {
        said,
        got: { gold: after.gold - before.gold, prism: after.prism - before.prism },
        past,
      };
    };
    const out = paid((s) => applyAction(s, { type: 'cashOut' }));
    const left = paid(abandoned);
    expect(out.got).toEqual(left.got);
    // The button's number is the one that's paid.
    expect(out.said).toEqual(out.got);
    expect(out.got.gold).toBeGreaterThan(0);
    expect(out.past).toMatchObject({ summit: false, cashedOut: true });
    expect(left.past!.cashedOut).toBeUndefined();
  });

  it('from the slots window: the slot opens, cashes out and lands on its end, paid once', () => {
    const { game, ids, pass } = setUp();
    game.open(ids[0]!, 0);
    game.newGame(hikes.Medium!());
    game.close();
    const before = pass().caps.gold;
    const said = cashOutCaps(pass(), hikes.Medium!())!;
    game.open(ids[0]!, 0);
    expect(game.dispatch({ type: 'cashOut' })).toEqual({ ok: true });
    expect(isHikeOver(game.getState()!)).toBe(true);
    expect(pass().caps.gold - before).toBe(said.gold);
    expect(pass().record.hikes).toBe(1);
    expect(game.dispatch({ type: 'cashOut' })).toMatchObject({ ok: false });
    // Opened again: nothing more.
    game.open(ids[0]!, 0);
    expect(pass().caps.gold - before).toBe(said.gold);
    expect(pass().record.hikes).toBe(1);
  });

  it('there’s no button on a finished hike, or at Black Diamond’s summit', () => {
    const { pass } = setUp();
    expect(cashOutCaps(pass(), abandoned(hikes.Medium!()))).toBeNull();
    const top = hikes['Black Diamond']!();
    top.summitChoice = true;
    expect(cashOutCaps(pass(), top)).toBeNull();
  });

  it('a Custom hike with a minigame off pays nothing, and says so', () => {
    const { pass } = setUp();
    const s = hikes.Custom!();
    s.custom = { ...s.custom!, gamesOff: ['dodge'] };
    expect(cashOutCaps(pass(), s)).toEqual({ gold: 0, prism: 0 });
  });
});

describe('95 §3.2: co-op', () => {
  const pair = (mode: 'pass' | 'online', ids: string[]) => {
    const s = partway(
      fixtureGame({
        seed: 7,
        ...(mode === 'online'
          ? { online: [0, 0, 1, 1] as const }
          : { coop: { order: 'normal' as const, owners: [0, 0, 1, 1] as const } }),
      }),
      1,
      3,
    );
    s.coop!.players[0] = { ...s.coop!.players[0]!, passId: ids[0]!, name: 'Wyatt' };
    s.coop!.players[1] = { ...s.coop!.players[1]!, passId: ids[1]!, name: 'Mom' };
    return s;
  };

  it('pass and play pays both passes', () => {
    const { game, ids, pass } = setUp(['Wyatt', 'Mom']);
    game.open(ids[0]!, 0);
    game.newGame(pair('pass', ids));
    game.dispatch({ type: 'cashOut' });
    for (const id of ids) {
      expect(pass(id).caps.gold).toBeGreaterThan(BALANCE.goldenCaps.welcome);
      expect(readPastHikes(pass(id).record.pastHikes)[0]).toMatchObject({ cashedOut: true });
    }
  });

  it('an online save cashed out with no room open pays only the host', () => {
    const { game, ids, pass } = setUp(['Wyatt', 'Mom']);
    game.open(ids[0]!, 0);
    game.newGame(pair('online', ids));
    game.open(ids[0]!, 0);
    expect(game.dispatch({ type: 'cashOut' })).toEqual({ ok: true });
    expect(pass(ids[0]).caps.gold).toBeGreaterThan(BALANCE.goldenCaps.welcome);
    expect(pass(ids[1]).caps.gold).toBe(BALANCE.goldenCaps.welcome);
    expect(pass(ids[1]).record.hikes).toBe(0);
  });

  it('can’t be done while the room is open', () => {
    const { game, ids } = setUp(['Wyatt', 'Mom']);
    game.open(ids[0]!, 0);
    game.newGame(pair('online', ids));
    game.setPort({ me: 0, act: () => null });
    expect(game.dispatch({ type: 'cashOut' })).toMatchObject({ ok: false });
    expect(isHikeOver(game.getState()!)).toBe(false);
  });
});

it('Past Hikes keeps the mark', () => {
  const s = applyAction(hikes.Medium!(), { type: 'cashOut' });
  const kept = pastHikeOf(s, NOW);
  expect(readPastHikes([JSON.parse(JSON.stringify(kept))])[0]!.cashedOut).toBe(true);
});
