/** What the online screens read from a minigame's shared frame (88-minigames-online.md, section 1). */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../engine';
import { viewFor } from '../../../engine/online';
import { game, play } from '../../../engine/online/testing';
import { place } from '../../../engine/test/fixtures';
import { MINIGAMES } from '../../../minigames/catalog';
import { passFailResult } from '../../../minigames/lineup';
import { mgHikeOf, mgStep, newFrame, type MgFrame } from '../../../net/mg';
import { botInfo, frameChips, hikeMgRoom, mgSeed, myGo, oneTeam } from './mgFrame';
import minigame from './OnlineMinigame.tsx?raw';
import { parsePractice } from './practicing';

/** Everyone's in a minigame challenge on L. */
function inChallenge(): GameState {
  const s = game();
  for (const id of ['ash', 'birch', 'cedar', 'dot']) place(s, id, 'L');
  return play(s, [
    0,
    { type: 'debug', op: { kind: 'openChallenge', cardId: 'trail-blazes', tileId: 'L' } },
  ]);
}
const chips = (s: GameState, f: MgFrame, me: 0 | 1 = 0) =>
  frameChips(hikeMgRoom(viewFor(s, me)), f);

describe('practicing before the game (94, section 2.5)', () => {
  it('the chips say who is', () => {
    const s = inChallenge();
    const f = newFrame(mgHikeOf(s)!.id);
    const chips = frameChips(hikeMgRoom(viewFor(s, 0)), f, [1])!;
    expect(chips.map((c) => c.practicing)).toEqual([undefined, true]);
  });

  it('a message says a minigame and whether they are, or it’s nothing', () => {
    expect(parsePractice({ id: 'L:x:1', on: true })).toEqual({ id: 'L:x:1', on: true });
    for (const bad of [null, 1, {}, { id: 'x' }, { on: true }, { id: 2, on: true }])
      expect(parsePractice(bad)).toBeNull();
  });

  it('opening one takes READY back first, and the game starting closes it', () => {
    expect(minigame).toMatch(
      /const startPractice = \(\) => \{[\s\S]*?if \(amReady\) onlineStore\.mg\(\{ k: 'ready', on: false \}\);/,
    );
    expect(minigame).toContain('const cutShort = practicing && !!frame.turns;');
  });
});

describe('the frame’s chips', () => {
  it('say who’s READY, then nothing while it’s played, then who has pressed CONTINUE', () => {
    const s = inChallenge();
    const hike = mgHikeOf(s)!;
    expect(hike.turns).toEqual([
      { seat: 0, hikers: ['ash', 'birch'] },
      { seat: 1, hikers: ['cedar', 'dot'] },
    ]);
    let f = mgStep(newFrame(hike.id), { k: 'ready', on: true }, 1, hike)!;
    expect(chips(s, f)).toMatchObject([
      { name: 'Ana', ready: false, me: true },
      { name: 'Bo', ready: true, me: false },
    ]);
    f = mgStep(f, { k: 'ready', on: true }, 0, hike)!;
    expect(chips(s, f)).toBeNull();
    expect(myGo(0, f)).toBe(true);
    expect(myGo(1, f)).toBe(false);
    f = mgStep(
      f,
      { k: 'result', turn: 0, result: passFailResult(['ash', 'birch'], () => true) },
      0,
      hike,
    )!;
    expect(myGo(1, f)).toBe(true);
    f = mgStep(
      f,
      { k: 'result', turn: 1, result: passFailResult(['cedar', 'dot'], () => false) },
      1,
      hike,
    )!;
    f = mgStep(f, { k: 'seen' }, 1, hike)!;
    expect(chips(s, f)!.map((c) => c.ready)).toEqual([false, true]);
  });
});

describe('one player’s go', () => {
  it('has a seed of its own, the same everywhere', () => {
    expect(mgSeed('L:x:4', 9, 1)).toBe(mgSeed('L:x:4', 9, 1));
    expect(new Set([0, 1, 2].map((t) => mgSeed('L:x:4', 9, t))).size).toBe(3);
  });

  it('is one team in the player’s color, so nothing is handed over', () => {
    const team = oneTeam(hikeMgRoom(viewFor(inChallenge(), 0)), 1, ['cedar', 'dot']);
    expect(team.owners).toEqual({ cedar: 0, dot: 0 });
    expect(team.players[0]).toEqual(team.players[1]);
    expect(team.players[0].name).toBe('Bo');
  });

  it('a bot’s starts at once, and the game’s own info is left alone', () => {
    const info = MINIGAMES.find((m) => m.countIn || m.lineUp)!;
    const bot = botInfo(info);
    expect([bot.countIn, bot.lineUp]).toEqual([undefined, undefined]);
    expect(bot.id).toBe(info.id);
    expect(info.countIn || info.lineUp).toBeTruthy();
  });
});
