/**
 * An online hike's shape (87-online-co-op.md, sections 3 and 7): up to four
 * players in `state.coop` with no turns between them, saves, a column each
 * on the board, and PLAY ON ALONE.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from './applyAction';
import { isOnline, type PlayerIndex } from './coop';
import { coopColumns } from './coopScore';
import { deserialize, SAVE_VERSION, serialize } from './save';
import { fixtureGame, run } from './test/fixtures';
import type { Action, GameState } from './types';

const NAMES = ['Ana', 'Bo', 'Cy', 'Di'];
const HIKERS = ['ash', 'birch', 'cedar', 'dot'];
const online = (owners: PlayerIndex[]): GameState => fixtureGame({ online: owners });
const sit = (hikerId: string): Action => ({ type: 'sitByFire', hikerId });

describe('87: an online hike', () => {
  it('has 2, 3 or 4 players, each with their hikers, and is online', () => {
    for (const owners of [
      [0, 0, 1, 1],
      [0, 0, 1, 2],
      [0, 1, 2, 3],
    ] as PlayerIndex[][]) {
      const s = online(owners);
      expect(isOnline(s)).toBe(true);
      expect(s.coop!.players.map((p) => p.name)).toEqual(NAMES.slice(0, Math.max(...owners) + 1));
      expect(HIKERS.map((id) => s.coop!.owner[id])).toEqual(owners);
    }
  });

  it('has no turns: anyone’s hiker may act, and END TURN and passing the device are refused', () => {
    const s = online([0, 1, 2, 3]);
    for (const id of HIKERS) expect(validateAction(s, sit(id))).toBeNull();
    expect(validateAction(s, { type: 'endTurn' })).toBe('Only in pass and play.');
    expect(validateAction(s, { type: 'passDevice', player: 1 })).toBe('Only in pass and play.');
    const acted = run(s, sit(HIKERS[3]!), sit(HIKERS[0]!));
    expect(acted.hikers.map((h) => h.acted)).toEqual([true, false, false, true]);
  });

  it('round-trips through a save, four players and all', () => {
    const s = run(online([0, 1, 2, 3]), sit(HIKERS[2]!));
    const back = deserialize(serialize(s));
    expect(back.ok && back.state).toEqual(s);
  });

  it('a save from before 75 with two players is pass and play', () => {
    const raw = JSON.parse(
      serialize(fixtureGame({ coop: { order: 'serpentine', owners: [0, 1, 0, 1] } })),
    ) as { saveVersion: number; coop: Record<string, unknown> };
    raw.saveVersion = 74;
    delete raw.coop.mode;
    const back = deserialize(JSON.stringify(raw));
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(75);
    expect(back.ok && back.state.coop).toMatchObject({ mode: 'pass', order: 'serpentine' });
    expect(back.ok && isOnline(back.state)).toBe(false);
  });

  it('three players in a pass and play save can’t be right: it isn’t read', () => {
    const raw = JSON.parse(serialize(online([0, 0, 1, 2]))) as { coop: { mode: string } };
    raw.coop.mode = 'pass';
    expect(deserialize(JSON.stringify(raw)).ok).toBe(false);
  });

  it('the board has a column per player', () => {
    const s = online([0, 1, 2, 3]);
    expect(coopColumns(s)!.map((c) => c.name)).toEqual(NAMES);
  });
});

describe('87 section 7: PLAY ON ALONE', () => {
  it('makes an online hike a single-player one, every hiker the host’s', () => {
    const s = online([0, 0, 1, 1]);
    const alone = applyAction(s, { type: 'playOnAlone' });
    expect(alone.coop).toBeUndefined();
    for (const id of HIKERS) expect(validateAction(alone, sit(id))).toBeNull();
    expect(deserialize(serialize(alone)).ok).toBe(true);
    // The state it was given stays as it was.
    expect(isOnline(s)).toBe(true);
  });

  it('is only for online hikes', () => {
    expect(validateAction(fixtureGame(), { type: 'playOnAlone' })).toBe('Only on an online hike.');
    const pass = fixtureGame({ coop: { order: 'normal', owners: [0, 0, 0, 1] } });
    expect(validateAction(pass, { type: 'playOnAlone' })).toBe('Only on an online hike.');
  });
});
