/**
 * The hike's score (43-phase-12f.md, section 11; test 11): the five sample
 * hikes, Z, the targets scaling with the trail, caps gained, the tally's
 * hooks and an old save.
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from './applyAction';
import { deserialize, serialize } from './save';
import {
  freshScore,
  hikeScore,
  scoreHike,
  trailRowsOf,
  type ScoreInputs,
  type ScoreOptions,
} from './score';
import { addInjury } from './stats';
import { fixtureGame, run } from './test/fixtures';
import { countChallenge, countCrafted } from './counters';
import { createGame } from './newGame';
import { STARTING_PARTY } from '../content/characters';
import type { DifficultyId, HikeLength } from '../config/difficulty';

const MEDIUM: ScoreOptions = {
  trailRows: 15,
  challengeShare: 0.5,
  partySize: 4,
  reachedSummit: true,
};

/** The prototype's sample hikes (summit/index.html, RUNS). */
const RUNS: Record<string, ScoreInputs> = {
  strong: {
    attempts: 48,
    passes: 41,
    faced: 14,
    capsGained: 24,
    crafted: 14,
    partyLevel: 11,
    days: 19,
    injuries: 2,
    abandoned: 0,
  },
  perfect: {
    attempts: 52,
    passes: 44,
    faced: 15,
    capsGained: 21,
    crafted: 16,
    partyLevel: 10,
    days: 17,
    injuries: 2,
    abandoned: 0,
  },
  plus: {
    attempts: 60,
    passes: 57,
    faced: 16,
    capsGained: 29,
    crafted: 16,
    partyLevel: 10,
    days: 17,
    injuries: 1,
    abandoned: 0,
  },
  typical: {
    attempts: 40,
    passes: 30,
    faced: 11,
    capsGained: 13,
    crafted: 9,
    partyLevel: 7,
    days: 24,
    injuries: 5,
    abandoned: 0,
  },
};

const letters = (t: ScoreInputs, o = MEDIUM) => scoreHike(t, o).rows.map((r) => r.letter);

describe('43 test 11: the score', () => {
  it('the sample hikes give their rows and overall', () => {
    const typical = scoreHike(RUNS.typical!, MEDIUM);
    expect(typical.rows.map((r) => r.letter)).toEqual(['C', 'C', 'C', 'B', 'B', 'B', 'P']);
    expect(typical.overall).toBe('B');
    expect(Math.round(typical.average)).toBe(73);

    const strong = scoreHike(RUNS.strong!, MEDIUM);
    expect(strong.rows.map((r) => r.letter)).toEqual(['A+', 'P', 'A+', 'P', 'A+', 'P', 'P']);
    expect(strong.overall).toBe('A+');
    expect(Math.round(strong.average)).toBe(98);

    expect(letters(RUNS.perfect!).every((l) => l === 'P' || l === 'P+')).toBe(true);
    expect(scoreHike(RUNS.perfect!, MEDIUM).overall).toBe('P');

    const plus = scoreHike(RUNS.plus!, MEDIUM);
    expect(plus.rows.slice(0, 2).map((r) => r.letter)).toEqual(['P+', 'P+']);
    expect(plus.overall).toBe('P+');

    // P+ in two rows can't make up for an A in another: A+ at most.
    const mixed = { ...RUNS.plus!, crafted: 13 };
    expect(letters(mixed)[2]).toBe('A');
    expect(scoreHike(mixed, MEDIUM).overall).toBe('A+');
  });

  it('shows each row as the board does', () => {
    const rows = scoreHike(RUNS.strong!, MEDIUM).rows;
    expect(rows.map((r) => r.shown)).toEqual([
      '41/48 ×1.9',
      '24 / 20',
      '14 / 15',
      '11 / 10',
      '19 / 18',
      '−2',
      '0',
    ]);
    expect(rows.map((r) => r.name)).toEqual([
      'Challenges passed',
      'Caps collected',
      'Items crafted',
      'Party level',
      'Days',
      'Injuries sustained',
      'Hikers abandoned',
    ]);
    expect(rows.filter((r) => r.penalty).map((r) => r.id)).toEqual(['injuries', 'abandoned']);
  });

  it('Z is ×2 at 15 faced on Medium and ×1 at 7.5', () => {
    const z = (faced: number) =>
      scoreHike({ ...RUNS.strong!, faced }, MEDIUM).rows[0]!.shown.split('×')[1];
    expect(z(15)).toBe('2.0');
    expect(z(30)).toBe('2.0');
    expect(z(7.5)).toBe('1.0');
    expect(Number(z(5))).toBeLessThan(1);
  });

  it('targets scale with the hike’s own rows (54, section 3.2)', () => {
    // A hike made without a level (and an old save): 3 biomes of 5 rows.
    expect(trailRowsOf(fixtureGame(), true)).toBe(15);
    const rows = (difficulty: DifficultyId, length?: HikeLength) =>
      trailRowsOf(createGame({ seed: 4, hikers: STARTING_PARTY, difficulty, length }), true);
    expect(rows('easy', 'normal')).toBe(10);
    expect(rows('easy', 'full')).toBe(15);
    expect(rows('medium', 'normal')).toBe(14);
    expect(rows('medium', 'full')).toBe(21);
    expect(rows('hard')).toBe(18);
    expect(rows('blackDiamond')).toBe(21);
    // A level switched later doesn't change the rows a hike saved.
    const switched = fixtureGame();
    switched.difficulty = 'easy';
    expect(trailRowsOf(switched, true)).toBe(15);
    const shown = scoreHike(RUNS.strong!, { ...MEDIUM, trailRows: 12 }).rows.map((r) => r.shown);
    expect(shown[1]).toBe('24 / 16');
    expect(shown[2]).toBe('14 / 12');
  });

  it('spending caps doesn’t lower capsGained; gaining raises it', () => {
    let s = fixtureGame();
    expect(s.score).toEqual(freshScore());
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    // A debug gift doesn't count.
    s = run(s, { type: 'debug', op: { kind: 'giveCaps', caps: 20 } });
    expect(s.score?.capsGained).toBe(0);
    const h = s.hikers[0]!;
    s = run(s, { type: 'debug', op: { kind: 'giveItem', hikerId: h.id, itemId: 'fieldNotebook' } });
    const item = s.hikers[0]!.inventory.bag.at(-1)!;
    // Selling gains caps: they count.
    const purse = s.caps;
    s = applyAction(s, { type: 'sell', hikerId: h.id, itemUid: item.uid });
    const gained = s.caps - purse;
    expect(gained).toBeGreaterThan(0);
    expect(s.score?.capsGained).toBe(gained);
    // Buying spends them: the tally stays.
    const offer = s.station!.items.find((o) => !o.sold && o.price > 0 && o.price <= s.caps)!;
    s = applyAction(s, { type: 'buy', offerId: offer.id, hikerId: h.id });
    expect(s.caps).toBeLessThan(purse + gained);
    expect(s.score?.capsGained).toBe(gained);
  });

  it('the tally: each try, each pass, a challenge faced once, crafting and injuries', () => {
    const s = fixtureGame();
    const h = s.hikers[0]!;
    s.challenge = {
      cardId: 'x',
      tileId: 't1',
      tier: 1,
      scale: 1,
      hikerIds: [h.id],
      rolls: {} as never,
    };
    countChallenge(s, h.id, true);
    countChallenge(s, s.hikers[1]!.id, false);
    countChallenge(s, h.id, true);
    expect(s.score).toMatchObject({ attempts: 3, passes: 2, faced: 1 });
    s.challenge = { ...s.challenge, tileId: 't2' };
    countChallenge(s, h.id, false);
    expect(s.score?.faced).toBe(2);
    countCrafted(s, h.id, 'tool');
    expect(s.score?.crafted).toBe(1);
    addInjury(s, h, 'test', { chosen: true });
    expect(s.score?.injuries).toBe(1);
  });

  it('an old save scores with partial: true', () => {
    const s = fixtureGame();
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    old.saveVersion = 32;
    delete old.score;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.score).toEqual({ ...freshScore(), partial: true });
    expect(hikeScore(loaded.state).partial).toBe(true);
  });
});

describe('43 test 13: a hike that ends early', () => {
  it('is F− to F++ by the average, and Days on the trail has no letter', () => {
    const early = { ...MEDIUM, reachedSummit: false, trailRows: 7 };
    const failed: ScoreInputs = {
      attempts: 20,
      passes: 16,
      faced: 6,
      capsGained: 8,
      crafted: 5,
      partyLevel: 4,
      days: 9,
      injuries: 4,
      abandoned: 2,
    };
    const card = scoreHike(failed, early);
    const days = card.rows.find((r) => r.id === 'days')!;
    expect(days).toMatchObject({ name: 'Days on the trail', shown: '9', letter: null, pts: null });
    expect(['F++', 'F+', 'F', 'F−']).toContain(card.overall);
    // A great run that ended early is still F, at best F++.
    expect(scoreHike(RUNS.plus!, { ...early, trailRows: 15 }).overall).toBe('F++');
    expect(
      scoreHike(
        {
          ...failed,
          attempts: 10,
          passes: 0,
          capsGained: 0,
          crafted: 0,
          partyLevel: 1,
          abandoned: 4,
        },
        early,
      ).overall,
    ).toBe('F−');
  });

  it('scores against the rows crossed', () => {
    const s = fixtureGame();
    // Nobody has moved on the fixture's first section: no rows crossed yet.
    expect(trailRowsOf(s, false)).toBe(0);
    const t = Object.values(s.section.tiles).find((x) => x.row === 2)!;
    t.visited = true;
    expect(trailRowsOf(s, false)).toBe(2);
  });
});
