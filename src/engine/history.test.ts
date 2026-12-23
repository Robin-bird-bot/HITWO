import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { injuryLimit } from '../config/difficulty';
import { CARDS } from '../content/challenges';
import { ITEMS } from '../content/items';
import { STATION_THEME_BY_ID } from '../content/stations';
import { countChallenge, countCrafted } from './counters';
import { fitNotes, noteOf, phaseNotes } from './history';
import { isHikeOver } from './health';
import { pushEvent } from './log';
import { END, fixtureGame, hiker, place, run, toNight } from './test/fixtures';
import type { GameEvent, GameEventBody, GameState, StationVisit } from './types';

/** Logs an event as the game would (its id, day and phase), and returns it. */
function logged(s: GameState, body: GameEventBody): GameEvent {
  pushEvent(s, body);
  return s.log.at(-1)!;
}

const texts = (s: GameState, e: GameEvent) => noteOf(s, e).map((n) => `${n.hikerId}: ${n.text}`);

const food = Object.values(ITEMS).find((d) => d.type === 'food' && !d.drink)!;
const drink = Object.values(ITEMS).find((d) => d.type === 'food' && d.drink)!;

describe('the hike graph’s snapshots (54, section 9.1)', () => {
  it('takes one after every phase', () => {
    const s = run(fixtureGame(), END, END, END, END);
    expect(s.history?.map((h) => `${h.day} ${h.phase}`)).toEqual([
      '1 morning',
      '1 afternoon',
      '1 night',
      '2 morning',
    ]);
    expect(s.history?.every((h) => h.section === 0)).toBe(true);
  });

  it('keeps each hiker’s stats, injuries, resources, status and caps as the phase ends', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 6, appetite: 4, morale: 7 });
    hiker(s, 'birch').inventory.resources = { wood: 2, stone: 1 };
    hiker(s, 'cedar').injuries = 1;
    s.caps = 9;
    const after = run(s, { type: 'move', hikerId: 'dot', toTileId: 'L' }, END);
    const snap = after.history?.[0];
    expect(snap).toMatchObject({ day: 1, phase: 'morning', section: 0, caps: 9 });
    expect(snap?.hikers.ash).toMatchObject({ energy: 6, appetite: 4, morale: 7, injuries: 0 });
    expect(snap?.hikers.birch?.resources).toBe(3);
    expect(snap?.hikers.cedar?.injuries).toBe(1);
    expect(snap?.hikers.dot).toMatchObject({ status: 'active', notes: ['Moved to a new tile.'] });
    expect(snap?.hikers.ash?.notes).toEqual([]);
  });

  it('takes the night’s after the camp step, so the night event is in its notes', () => {
    const s = toNight(fixtureGame({ nightEvents: true }));
    s.debugNight = { tier: 1, hit: 'ash' };
    const after = run(s, END);
    const night = after.history?.at(-1);
    expect(night).toMatchObject({ day: 1, phase: 'night' });
    expect(night?.hikers.ash?.notes[0]).toMatch(/^Hit in the night by .+: .+\.$/);
    // The next morning has started, with no row of its own yet.
    expect(after.phase).toBe('morning');
  });

  it('takes one when the hike ends', () => {
    let s = fixtureGame();
    for (const id of ['ash', 'birch', 'cedar']) s = run(s, { type: 'abandon', hikerId: id });
    expect(s.history).toEqual([]);
    s = run(s, { type: 'abandon', hikerId: 'dot' });
    expect(isHikeOver(s)).toBe(true);
    expect(s.history).toHaveLength(1);
    const last = s.history![0]!;
    expect(last).toMatchObject({ day: 1, phase: 'morning' });
    for (const id of ['ash', 'birch', 'cedar', 'dot']) {
      expect(last.hikers[id]).toMatchObject({ status: 'abandoned', notes: ['Left the hike.'] });
    }
  });

  it('doesn’t take a second when ending the phase ended the hike', () => {
    let s = fixtureGame();
    for (const id of ['birch', 'cedar', 'dot']) s = run(s, { type: 'abandon', hikerId: id });
    s = toNight(s);
    // No sleep tonight takes Ash's last Energy: the third injury, and nobody is left.
    const ash = hiker(s, 'ash');
    ash.stats.energy = 1;
    ash.injuries = injuryLimit(s) - 1;
    const over = run(s, END);
    expect(isHikeOver(over)).toBe(true);
    expect(over.history?.map((h) => `${h.day} ${h.phase}`)).toEqual([
      '1 morning',
      '1 afternoon',
      '1 night',
    ]);
    expect(over.history?.at(-1)?.hikers.ash).toMatchObject({
      status: 'passedOut',
      injuries: injuryLimit(over),
    });
    expect(over.history?.at(-1)?.hikers.ash?.notes).toContain('Passed out.');
  });
});

describe('running totals by hiker', () => {
  it('count each hiker’s passes and crafts, and the snapshots carry them', () => {
    const s = fixtureGame();
    countChallenge(s, 'ash', true);
    countChallenge(s, 'ash', true);
    countChallenge(s, 'birch', false);
    countCrafted(s, 'birch', 'tool');
    countCrafted(s, 'birch', 'food');
    expect(s.score?.passedBy).toEqual({ ash: 2 });
    expect(s.score?.craftedBy).toEqual({ birch: 2 });
    expect(s.score).toMatchObject({ attempts: 3, passes: 2, crafted: 2 });
    const after = run(s, END);
    expect(after.history?.[0]?.hikers.ash).toMatchObject({ passed: 2, crafted: 0 });
    expect(after.history?.[0]?.hikers.birch).toMatchObject({ passed: 0, crafted: 2 });
  });

  it('a real challenge failed counts for no one, and its line says what it took', () => {
    const s = fixtureGame({ seed: 5, challenges: true });
    // The Woods Monster rests (84, section 1.4), so the tile's own card opens.
    s.woodsMonsterDay = s.day;
    s.section.tiles.L!.revealedCard = {
      cardId: 'bee-attack',
      tier: 2,
      scale: 1,
      shownTier: 2,
      hidden: true,
    };
    place(s, 'ash', 'T', { energy: 9 });
    const opened = run(s, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    expect(opened.challenge?.cardId).toBe('bee-attack');
    const failed = run(opened, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: [] },
      spent: [],
    });
    expect(failed.score?.passedBy).toEqual({});
    // What the penalty took, as the log has it.
    const lost = failed.log
      .filter((e) => e.kind === 'stat' && e.hikerId === 'ash' && e.cause === 'Bee Attack!')
      .reduce((n, e) => n + (e.kind === 'stat' ? e.from - e.to : 0), 0);
    expect(lost).toBeGreaterThan(0);
    const after = run(failed, END);
    expect(after.history?.[0]?.hikers.ash?.notes).toEqual([
      'Moved to a new tile.',
      `Failed Bee Attack: −${lost} Energy.`,
    ]);
  });
});

describe('noteOf', () => {
  it('says what was scavenged', () => {
    const s = fixtureGame();
    const base = { hikerId: 'ash', tileId: 'L', card: 'resource' } as const;
    expect(
      texts(s, logged(s, { kind: 'scavenge', ...base, resources: ['wood', 'wood', 'stone'] })),
    ).toEqual(['ash: Scavenged Wood ×2 and Stone.']);
    expect(
      texts(s, logged(s, { kind: 'scavenge', ...base, resources: [], caps: 3, items: [food.id] })),
    ).toEqual([`ash: Scavenged 3 caps and ${food.name}.`]);
    expect(texts(s, logged(s, { kind: 'scavenge', ...base, resources: [], empty: true }))).toEqual([
      'ash: Scavenged nothing.',
    ]);
  });

  it('says who passed and failed a challenge, with its tier and what it gave and took', () => {
    const s = fixtureGame();
    const card = CARDS['bobcat-attack']!;
    expect(card.name).toBe('Bobcat Attack!');
    logged(s, { kind: 'challengeOpened', cardId: card.id, tileId: 'L', tier: 2 });
    const e = logged(s, {
      kind: 'challenge',
      cardId: card.id,
      tileId: 'L',
      party: false,
      results: [
        { hikerId: 'ash', passed: true },
        { hikerId: 'birch', passed: false },
      ],
    });
    logged(s, { kind: 'stat', hikerId: 'birch', stat: 'energy', from: 7, to: 5, cause: card.name });
    logged(s, {
      kind: 'injury',
      hikerId: 'birch',
      injuries: 1,
      cause: card.name,
      source: { kind: 'other' },
    });
    logged(s, {
      kind: 'gained',
      resources: [],
      items: [],
      caps: 3,
      cause: `${card.name}: crate`,
    });
    // Someone else's cause isn't the challenge's.
    logged(s, { kind: 'stat', hikerId: 'ash', stat: 'energy', from: 7, to: 6, cause: 'Move' });
    expect(texts(s, e)).toEqual([
      'ash: Passed Bobcat Attack (Tier II): +3 caps.',
      'birch: Failed Bobcat Attack: −2 Energy, 1 injury.',
    ]);
  });

  it('counts what a cost card took, and leaves out opportunities and the party’s lines', () => {
    const s = fixtureGame();
    const cost = Object.values(CARDS).find(
      (c) => c.kind === 'challenge' && !c.minigame && c.scope === 'each',
    )!;
    const e = logged(s, {
      kind: 'challenge',
      cardId: cost.id,
      tileId: 'M',
      party: false,
      results: [
        {
          hikerId: 'cedar',
          passed: true,
          paid: { resources: ['wood', 'wood'], items: [], caps: 0, stats: { energy: 1 } },
        },
      ],
    });
    logged(s, {
      kind: 'stat',
      hikerId: 'cedar',
      stat: 'energy',
      from: 7,
      to: 6,
      cause: `${cost.name}: paid`,
    });
    expect(texts(s, e)).toEqual([
      `cedar: Passed ${cost.name.replace(/!$/, '')}: −1 Energy, −2 Wood.`,
    ]);
    const opportunity = logged(s, {
      kind: 'challenge',
      cardId: 'hot-springs',
      tileId: 'R',
      party: false,
      results: [{ hikerId: 'ash', passed: true }],
    });
    expect(noteOf(s, opportunity)).toEqual([]);
    const party = logged(s, {
      kind: 'challenge',
      cardId: cost.id,
      tileId: 'M',
      party: true,
      results: [{ passed: true }],
    });
    expect(noteOf(s, party)).toEqual([]);
  });

  it('says what was crafted, eaten and drunk', () => {
    const s = fixtureGame();
    expect(
      texts(
        s,
        logged(s, {
          kind: 'crafted',
          hikerId: 'ash',
          itemId: food.id,
          quality: 3,
          blueprint: false,
          paid: [],
        }),
      ),
    ).toEqual([`ash: Crafted ${food.name} (Quality 3).`]);
    expect(
      texts(s, logged(s, { kind: 'ate', hikerId: 'birch', itemId: food.id, bitesLeft: 1 })),
    ).toEqual([`birch: Ate ${food.name}.`]);
    expect(
      texts(s, logged(s, { kind: 'ate', hikerId: 'birch', itemId: drink.id, bitesLeft: 0 })),
    ).toEqual([`birch: Drank ${drink.name}.`]);
  });

  it('says who moved, checked in, got hurt, passed out, woke and left', () => {
    const s = fixtureGame();
    const move = logged(s, { kind: 'move', hikerId: 'ash', from: 'T', to: 'M', brought: ['dot'] });
    expect(texts(s, move)).toEqual(['ash: Moved to a new tile.', 'dot: Moved to a new tile.']);
    const checked = logged(s, { kind: 'checkedIn', hikerIds: ['ash', 'birch'], xp: 2 });
    expect(texts(s, checked)).toEqual([
      'ash: Checked in at the ranger station.',
      'birch: Checked in at the ranger station.',
    ]);
    const [themeId, theme] = Object.entries(STATION_THEME_BY_ID)[0]!;
    s.station = { themeId } as StationVisit;
    expect(texts(s, checked)[0]).toBe(`ash: Checked in at ${theme.name}.`);
    expect(
      texts(
        s,
        logged(s, {
          kind: 'injury',
          hikerId: 'cedar',
          injuries: 1,
          cause: 'x',
          source: { kind: 'other' },
        }),
      ),
    ).toEqual(['cedar: Took an injury.']);
    expect(
      texts(
        s,
        logged(s, {
          kind: 'passedOut',
          hikerId: 'cedar',
          countdown: 2,
          cause: 'x',
          source: { kind: 'other' },
        }),
      ),
    ).toEqual(['cedar: Passed out.']);
    expect(texts(s, logged(s, { kind: 'woke', hikerId: 'cedar', cause: 'x' }))).toEqual([
      'cedar: Woke up.',
    ]);
    expect(texts(s, logged(s, { kind: 'abandoned', hikerId: 'cedar', why: 'choice' }))).toEqual([
      'cedar: Left the hike.',
    ]);
  });

  it('says who the night event hit, and what they gave and got', () => {
    const s = fixtureGame();
    const night = logged(s, {
      kind: 'nightEvent',
      tier: 1,
      creatureId: 'raccoons',
      hits: [{ hikerId: 'birch', outcomeId: 'stealResources', text: '…', chip: '−2 resources' }],
      safe: [],
      from: s.nextEventId,
    });
    expect(texts(s, night)).toEqual(['birch: Hit in the night by the raccoons: −2 resources.']);
    const give = logged(s, { kind: 'give', fromId: 'ash', toId: 'birch', itemId: food.id });
    expect(texts(s, give)).toEqual([`ash: Gave ${food.name} to Birch.`]);
    // Resources handed over, and things taken from a passed-out hiker, aren't noted.
    expect(
      noteOf(s, logged(s, { kind: 'give', fromId: 'ash', toId: 'birch', resource: 'wood' })),
    ).toEqual([]);
    expect(
      noteOf(
        s,
        logged(s, { kind: 'give', fromId: 'ash', toId: 'birch', itemId: food.id, taken: true }),
      ),
    ).toEqual([]);
    const caught = logged(s, { kind: 'stormCaught', hikerId: 'cedar', lost: 4 });
    expect(texts(s, caught)).toEqual(['cedar: Caught in the storm: Lost 4.']);
    // The storm moving up is the party's, not a hiker's.
    expect(noteOf(s, logged(s, { kind: 'stormMoved', rows: 1, row: 2 }))).toEqual([]);
  });

  it('gives nothing for kinds it doesn’t know', () => {
    const s = fixtureGame();
    expect(noteOf(s, logged(s, { kind: 'sleep', hikerId: 'ash' }))).toEqual([]);
    expect(noteOf(s, logged(s, { kind: 'phase', day: 1, phase: 'morning' }))).toEqual([]);
    expect(noteOf(s, logged(s, { kind: 'debug', note: 'x' }))).toEqual([]);
  });
});

describe('a phase’s notes', () => {
  it('keep at most 4 a hiker, the last “…and {n} more.”', () => {
    const lines = ['a.', 'b.', 'c.', 'd.', 'e.', 'f.'];
    expect(fitNotes(lines)).toEqual(['a.', 'b.', 'c.', '…and 3 more.']);
    expect(fitNotes(lines.slice(0, 4))).toEqual(['a.', 'b.', 'c.', 'd.']);
    expect(BALANCE.hikeGraph.notes).toBe(4);
  });

  it('cut a line past 70 characters', () => {
    const long = `Gave ${'x'.repeat(100)} to Birch.`;
    const [cut] = fitNotes([long]);
    expect(cut).toHaveLength(BALANCE.hikeGraph.noteChars);
    expect(cut!.endsWith('…')).toBe(true);
  });

  it('fold what a challenge or a night event did into its own line', () => {
    const s = fixtureGame();
    const card = CARDS['bobcat-attack']!;
    logged(s, {
      kind: 'challenge',
      cardId: card.id,
      tileId: 'L',
      party: false,
      results: [{ hikerId: 'ash', passed: false }],
    });
    logged(s, {
      kind: 'injury',
      hikerId: 'ash',
      injuries: 1,
      cause: card.name,
      source: { kind: 'other' },
    });
    const from = s.nextEventId;
    logged(s, {
      kind: 'injury',
      hikerId: 'birch',
      injuries: 1,
      cause: 'Raccoons',
      source: { kind: 'other' },
    });
    logged(s, {
      kind: 'nightEvent',
      tier: 1,
      creatureId: 'raccoons',
      hits: [{ hikerId: 'birch', outcomeId: 'injury', text: '…', chip: '+1 injury' }],
      safe: [],
      from,
    });
    logged(s, {
      kind: 'injury',
      hikerId: 'cedar',
      injuries: 1,
      cause: 'energy hit 0',
      source: { kind: 'other' },
    });
    for (let i = 0; i < 6; i++) logged(s, { kind: 'woke', hikerId: 'dot', cause: 'x' });
    const notes = phaseNotes(s, 1, 'morning');
    expect(notes.ash).toEqual(['Failed Bobcat Attack: 1 injury.']);
    expect(notes.birch).toEqual(['Hit in the night by the raccoons: +1 injury.']);
    expect(notes.cedar).toEqual(['Took an injury.']);
    expect(notes.dot).toEqual(['Woke up.', 'Woke up.', 'Woke up.', '…and 3 more.']);
    // Another phase's events aren't this one's.
    expect(phaseNotes(s, 1, 'afternoon')).toEqual({});
  });
});
