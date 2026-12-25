/**
 * Endless, past Black Diamond's summit (56-custom-black-diamond-and-shop.md,
 * section 15; tests in section 27): the summit's choice, the loops, what
 * carries over, the storm and smog, and the score.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { validateAction } from './applyAction';
import { tileTier } from './challenges/pick';
import type { CoopMode } from './coop';
import { isHikeOver } from './health';
import { createGame } from './newGame';
import { partyWindow } from './online/party';
import { end, plan, play } from './online/testing';
import { deserialize, serialize } from './save';
import { blackDiamondScore } from './score';
import { smogHere, smogIn } from './smog';
import { stormFast } from './storm';
import { beforeTheEnd, END, fixtureHiker, nextMorning, reachTheEnd, run } from './test/fixtures';
import type { Action, GameState, Tile } from './types';

const blackDiamond = (seed = 11): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

const middle = (s: GameState): Tile[] =>
  Object.values(s.section.tiles).filter((t) => t.kind === 'normal');

const KEEP_GOING: Action = { type: 'keepGoing' };
const END_HIKE: Action = { type: 'endHike' };

describe('56 §15.1: the choice at the summit', () => {
  it('a Black Diamond summit waits for KEEP GOING or END THE HIKE', () => {
    const s = reachTheEnd(blackDiamond());
    expect(s.summitChoice).toBe(true);
    expect(s.summit).toBeUndefined();
    expect(isHikeOver(s)).toBe(false);
    expect(validateAction(s, END)).toBe('Keep going, or end the hike, first.');
    expect(validateAction(s, KEEP_GOING)).toBeNull();
    expect(validateAction(s, END_HIKE)).toBeNull();
  });

  it('ending at the summit is as before: 22 rows', () => {
    const s = run(reachTheEnd(blackDiamond()), END_HIKE);
    expect(s.summit).toBe(true);
    expect(s.summitChoice).toBeUndefined();
    expect(s.endless).toBeUndefined();
    expect(isHikeOver(s)).toBe(true);
    expect(blackDiamondScore(s).climbed).toBe(22);
  });

  it('an older three-biome try’s summit, and any other level’s, has no choice', () => {
    const old = blackDiamond();
    old.runBiomes = ['meadow', 'borealForest', 'alpine'];
    old.sectionRows = 7;
    old.sectionIndex = 2;
    expect(reachTheEnd(old).summit).toBe(true);
    const hard = createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'hard' });
    hard.sectionIndex = hard.runBiomes.length - 1;
    expect(reachTheEnd(hard).summit).toBe(true);
    expect(validateAction(hard, KEEP_GOING)).toBe('There’s no summit to go on from.');
  });
});

describe('87 §4.7: online, the choice is a vote', () => {
  const together = (mode: CoopMode): GameState => {
    const s = createGame({
      seed: 11,
      hikers: STARTING_PARTY.map((h, i) => ({ ...h, player: i < 1 ? 0 : 1 })),
      difficulty: 'blackDiamond',
      coop: {
        mode,
        players: [
          { name: 'Wyatt', colorId: 'orange', passId: 'p_w' },
          { name: 'Mom', colorId: 'blue', passId: 'p_m' },
        ],
        order: 'normal',
      },
    });
    beforeTheEnd(s);
    return s;
  };
  const [first, ...rest] = STARTING_PARTY.map((h) => h.id) as [string, ...string[]];

  it('everyone keeps going into Endless, and its first loop starts in the morning', () => {
    const at = together('online');
    const [own, ...more] = rest;
    const top = at.section.checkpointId;
    const up = play(at, [0, plan(first, top)], [1, plan(own!, top, more)], end(0), end(1));
    expect(up.summitChoice).toBe(true);
    expect(up.summit).toBeUndefined();

    const asked = play(up, [1, KEEP_GOING]);
    expect(asked.summitChoice).toBe(true);
    expect(asked.coop!.vote).toBeDefined();
    let s = play(asked, [0, KEEP_GOING]);
    expect(s.summitChoice).toBeUndefined();
    expect(s.endless).toMatchObject({ loop: 1, waiting: true });
    // The rest of the day at the summit, and the night's recap.
    for (let i = 0; i < 6 && s.day === at.day; i++) {
      const window = partyWindow(s);
      s = window
        ? play(
            s,
            [0, { type: 'partyContinue', player: 0, window }],
            [1, { type: 'partyContinue', player: 1, window }],
          )
        : play(s, end(0), end(1));
    }
    expect(s.sectionIndex).toBe(at.sectionIndex + 1);
    expect(s.endless?.waiting).toBeFalsy();
  });

  it('pass and play still ends at the summit', () => {
    const s = together('pass');
    const done = run(s, {
      type: 'moveAll',
      hikerId: first,
      toTileId: s.section.checkpointId,
      bring: rest,
    });
    expect(done.summit).toBe(true);
    expect(done.summitChoice).toBeUndefined();
  });
});

describe('56 §15.2: a new trail, and another', () => {
  it('keeping going spends the night at the summit, then starts a 7-row loop, all Tier V, with smog', () => {
    let s = reachTheEnd(blackDiamond());
    s = run(s, KEEP_GOING);
    expect(s.endless).toEqual({ loop: 1, rowsBefore: 22, waiting: true });
    expect(s.log.at(-1)).toMatchObject({ kind: 'loopReached', loop: 1 });
    // The night is spent where they are: on their feet at the summit, going nowhere.
    expect(s.hikers.every((h) => h.status === 'active')).toBe(true);
    const fresh = structuredClone(s);
    fresh.hikers[0]!.acted = false;
    const at = s.section.checkpointId;
    const line = s.section.lines.find((l) => l.a === at || l.b === at)!;
    expect(
      validateAction(fresh, {
        type: 'move',
        hikerId: s.hikers[0]!.id,
        toTileId: line.a === at ? line.b : line.a,
      }),
    ).toBe('The next loop starts in the morning.');
    expect(s.storm).toBeUndefined();

    s.abundance = 5;
    const before = structuredClone(s);
    s = nextMorning(s);
    expect(s.phase).toBe('morning');
    expect(s.endless).toEqual({ loop: 1, rowsBefore: 22 });
    expect(s.sectionIndex).toBe(1);
    expect(s.section.biome).toBe('nightmareLands');
    expect(Math.max(...Object.values(s.section.tiles).map((t) => t.row))).toBe(
      BALANCE.endless.loopRows + 1,
    );
    for (const h of s.hikers) expect(h.tileId).toBe(s.section.trailheadId);
    // Every tile a Tier V challenge.
    for (const t of middle(s)) {
      if (t.special) continue;
      expect(t.quiet || t.opportunity).toBeFalsy();
      expect(tileTier(s, t)).toBe(5);
    }
    // The Blaze: smog each afternoon and night, no area lines.
    expect(s.stage).toBe(2);
    expect(smogHere(s)).toBe(true);
    expect(smogIn(s, 'morning')).toBe(false);
    expect(smogIn(s, 'afternoon')).toBe(true);
    // Everything carries over: items, injuries, the party's level, caps; Abundance isn't refilled.
    expect(s.hikers.map((h) => h.slots)).toEqual(before.hikers.map((h) => h.slots));
    expect(s.hikers.map((h) => h.injuries)).toEqual(before.hikers.map((h) => h.injuries));
    expect(s.party?.level).toBe(before.party?.level);
    expect(s.party?.points).toBe(before.party?.points);
    expect(s.caps).toBe(before.caps);
    expect(s.abundance).toBe(5 + BALANCE.abundance.nightRecovery);
  });

  it('the storm waits behind the trailhead a day, then moves 2 rows a morning', () => {
    const summit = reachTheEnd(blackDiamond());
    summit.stormNoticed = true;
    let s = nextMorning(run(summit, KEEP_GOING));
    expect(s.storm?.row).toBe(-1);
    expect(stormFast(s)).toBe(true);
    // No speed-up notice again: it was fast already.
    expect(s.stormNoticed).toBe(true);
    s = nextMorning(s);
    expect(s.storm?.row).toBe(-1 + BALANCE.storm.fastRowsPerDay);
  });

  it('reaching a loop’s end starts another the next morning; 2 loops and 3 rows score 41', () => {
    let s = nextMorning(run(reachTheEnd(blackDiamond()), KEEP_GOING));
    expect(blackDiamondScore(s).climbed).toBe(22);
    s = reachTheEnd(s);
    expect(s.endless).toEqual({ loop: 2, rowsBefore: 30, waiting: true });
    expect(s.station).toBeUndefined();
    expect(blackDiamondScore(s).climbed).toBe(30);
    s = nextMorning(s);
    expect(s.sectionIndex).toBe(2);
    s = nextMorning(reachTheEnd(s));
    expect(s.endless).toEqual({ loop: 3, rowsBefore: 38 });
    // 3 rows into the third loop.
    const row3 = Object.values(s.section.tiles).find((t) => t.row === 3)!;
    row3.visited = true;
    expect(blackDiamondScore(s).climbed).toBe(22 + 16 + 3);
    // END THE HIKE ends it there, and it counts 41 rows.
    expect(validateAction(s, END_HIKE)).toBeNull();
    s = run(s, END_HIKE);
    expect(isHikeOver(s)).toBe(true);
    expect(blackDiamondScore(s).climbed).toBe(41);
    expect(s.log.find((e) => e.kind === 'endlessEnded')).toMatchObject({ loop: 3, rows: 41 });
    expect(s.log.some((e) => e.kind === 'summit')).toBe(false);
  });

  it('nothing shown on a new loop (Prepared’s tile too) is forgotten at its first morning', () => {
    const loopWith = (seed: number) =>
      nextMorning(
        run(
          reachTheEnd(
            createGame({
              seed,
              hikers: [
                fixtureHiker('ash', ['prepared']),
                fixtureHiker('birch'),
                fixtureHiker('cedar'),
                fixtureHiker('dot'),
              ],
              difficulty: 'blackDiamond',
            }),
          ),
          KEEP_GOING,
        ),
      );
    const shownOn = (s: GameState) =>
      middle(s).filter(
        (t) => t.nodes.some((n) => n.revealed) || (t.revealedCard && !t.revealedCard.hidden),
      ).length;
    for (const seed of [1, 2, 3]) {
      const s = loopWith(seed);
      expect(shownOn(s)).toBeGreaterThan(0);
      expect(middle(s).some((t) => t.fogged)).toBe(false);
    }
  });

  it('a hike with nobody left hiking ends with its rows', () => {
    let s = nextMorning(run(reachTheEnd(blackDiamond()), KEEP_GOING));
    for (const h of s.hikers) h.status = 'abandoned';
    expect(isHikeOver(s)).toBe(true);
    expect(blackDiamondScore(s).climbed).toBe(22);
    s = blackDiamond();
    expect(validateAction(s, END_HIKE)).toBe('Only an Endless hike can be ended here.');
  });

  it('round-trips through a save, waiting and on a loop', () => {
    const waiting = run(reachTheEnd(blackDiamond()), KEEP_GOING);
    const choice = reachTheEnd(blackDiamond());
    const loop = nextMorning(waiting);
    for (const s of [choice, waiting, loop]) {
      const back = deserialize(serialize(s));
      expect(back.ok && back.state).toEqual(s);
    }
  });
});
