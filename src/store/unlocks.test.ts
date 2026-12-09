/**
 * Unlocks (58-hikers-unlocks-and-crafters.md, sections 13 to 17, tests in
 * section 25): what earns each, from Past Hikes at load and from a hike's
 * end, never from Custom, kept once earned, and the pass's version 4.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { readyHikerIds } from '../content/hikerLocks';
import { cardUnlockId, earnedUnlocks, type UnlockHike } from '../content/unlocks';
import { createGame, type GameState } from '../engine';
import { customReset } from '../engine/custom';
import { freshScore } from '../engine/score';
import { trailGame, trailHiker } from '../engine/test/fixtures';
import { GALLERY_TILES, tileOpen } from '../minigames/galleryTiles';
import {
  emptyPassList,
  makePass,
  normalizePass,
  PASS_VERSION,
  PASSES_KEY,
  readPasses,
  recordEnd,
  recordStart,
  type TrailPass,
} from './passes';
import { createPassStore } from './passStore';
import { ownArt } from './shop';
import { memoryStorage } from './test/memoryStorage';
import { earnUnlocks, hasUnlock, seeUnlocks, unlockRecordOf } from './unlocks';

const NOW = '2026-12-09T10:00:00.000Z';
const rand = () => 0.4;

function newPass(): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW, rand },
  );
  if (!made.ok) throw new Error(made.error);
  return made.pass;
}

/** A Past Hike as a stored pass keeps it (an older pass's, read at load). */
function storedHike(
  seed: number,
  over: {
    level?: string;
    overall?: string;
    summit?: boolean;
    party?: string[];
    custom?: boolean;
    minigameFails?: number;
    climbed?: number;
  } = {},
) {
  const party = over.party ?? ['duke', 'finn'];
  return {
    seed,
    ended: NOW,
    difficulty: 'Medium',
    level: over.level ?? 'medium',
    length: 'full',
    biomes: ['meadow'],
    reached: 1,
    day: 5,
    summit: over.summit ?? true,
    peak: 'Mount Hood',
    look: 'alpine',
    card: { rows: [], overall: over.overall ?? 'B', average: 80, partial: false },
    party: party.map((id) => ({ id, name: id, family: 'human', color: '#fff', characterId: id })),
    ...(over.custom ? { custom: { hardness: 1.2 } } : {}),
    ...(over.minigameFails !== undefined ? { minigameFails: over.minigameFails } : {}),
    ...(over.level === 'blackDiamond'
      ? { blackDiamond: { climbed: over.climbed ?? 24, beaten: 0, crafted: 0, of: 24 }, trail: 2 }
      : {}),
  };
}

/** A pass as a version 3 list stored it, with these Past Hikes. */
function storedPass(hikes: unknown[], extra: Record<string, unknown> = {}) {
  const pass = JSON.parse(JSON.stringify(newPass())) as Record<string, unknown>;
  delete pass.unlocks;
  delete pass.unlocksNew;
  const record: Record<string, unknown> = {
    ...(pass.record as Record<string, unknown>),
    pastHikes: hikes,
  };
  delete record.tierVWins;
  return { ...pass, record, ...extra };
}

const loaded = (hikes: unknown[], extra: Record<string, unknown> = {}, from = 3): TrailPass => {
  const stored = storedPass(hikes, extra);
  // A record given in `extra` is laid over the stored one.
  if (extra.record) stored.record = { ...storedPass(hikes).record, ...(extra.record as object) };
  const p = normalizePass(stored, from);
  if (!p) throw new Error('no pass');
  return p;
};

/** A hike ended in this game: started and recorded in Slot 1. */
const ended = (pass: TrailPass, start: GameState, end: GameState): TrailPass =>
  recordEnd(recordStart(pass, 0, start, NOW), 0, end, NOW);

/** A summit graded P on this level, with these hikers. */
function pSummit(hikers: string[], level: 'easy' | 'medium' | 'hard' = 'medium') {
  const start = trailGame(hikers);
  start.difficulty = level;
  const end = structuredClone(start);
  end.summit = true;
  end.day = 1;
  end.party = { xp: 0, level: 99, points: 0 };
  end.score = {
    ...freshScore(),
    faced: 99,
    attempts: 99,
    passes: 99,
    capsGained: 9999,
    crafted: 999,
  };
  return { start, end };
}

describe('58 §14: card art you unlock', () => {
  it('a P on Easy with Duke in the party earns Duke’s Golden card; without one, it isn’t', () => {
    const withP = loaded([storedHike(1, { level: 'easy', overall: 'P', party: ['duke'] })]);
    expect(hasUnlock(withP, cardUnlockId('gold', 'duke'))).toBe(true);
    // Finn wasn't there.
    expect(hasUnlock(withP, cardUnlockId('gold', 'finn'))).toBe(false);
    const withA = loaded([storedHike(1, { level: 'easy', overall: 'A+', party: ['duke'] })]);
    expect(hasUnlock(withA, cardUnlockId('gold', 'duke'))).toBe(false);
    // P+ counts as a P.
    const plus = loaded([storedHike(1, { level: 'hard', overall: 'P+', party: ['duke'] })]);
    expect(hasUnlock(plus, cardUnlockId('gold', 'duke'))).toBe(true);
  });

  it('a hiker who left the hike still counts as in the party', () => {
    const hike = storedHike(1, { level: 'easy', overall: 'P', party: ['duke'] });
    hike.party[0] = { ...hike.party[0]!, ...{ left: true } };
    expect(hasUnlock(loaded([hike]), cardUnlockId('gold', 'duke'))).toBe(true);
  });

  it('a Custom P earns nothing', () => {
    const p = loaded([
      storedHike(1, { level: 'hard', overall: 'P+', party: ['duke'], custom: true }),
      storedHike(2, { level: 'blackDiamond', party: ['duke'], custom: true }),
    ]);
    expect(p.unlocks).toEqual([]);
  });

  it('Prismatic opens at Duke’s 3rd repeat', () => {
    const two = earnUnlocks({ ...newPass(), repeats: { duke: 2 } });
    expect(hasUnlock(two, cardUnlockId('prism', 'duke'))).toBe(false);
    const three = earnUnlocks({ ...two, repeats: { duke: 3 } });
    expect(hasUnlock(three, cardUnlockId('prism', 'duke'))).toBe(true);
  });

  it('the pass store earns it as the repeat is collected', () => {
    const storage = memoryStorage();
    const store = createPassStore({ storage, now: () => NOW, rand });
    const made = store.make({ name: 'Wyatt', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    const id = made.pass.id;
    // Duke on his 2nd repeat, then a pack with him in it.
    store.spend(id, { kind: 'gold', n: 1 }, (p) => ({
      ...p,
      repeats: { duke: 2 },
      record: { ...p.record, unlocked: ['duke'] },
      unopened: [{ pack: 'randomHiker', draw: { cards: ['duke'] } }],
    }));
    expect(store.collectRepeat(id, 0, 'duke')).not.toBeNull();
    const pass = store.getSnapshot().list.passes[0]!;
    expect(pass.repeats.duke).toBe(3);
    expect(hasUnlock(pass, cardUnlockId('prism', 'duke'))).toBe(true);
    expect(pass.notices).toContainEqual({ kind: 'unlock', id: cardUnlockId('prism', 'duke') });
  });

  it('the Nightmare card: a Black Diamond summit with them; the rows fallback is off', () => {
    expect(BALANCE.unlocks.nightmareCard.rows).toBeNull();
    const top = loaded([storedHike(1, { level: 'blackDiamond', party: ['duke'] })]);
    expect(hasUnlock(top, cardUnlockId('nightmare', 'duke'))).toBe(true);
    const short = loaded([
      storedHike(1, { level: 'blackDiamond', summit: false, climbed: 20, party: ['duke'] }),
    ]);
    expect(hasUnlock(short, cardUnlockId('nightmare', 'duke'))).toBe(false);
  });

  it('with the rows fallback set, climbing that many rows also earns it', () => {
    const hikes: UnlockHike[] = [
      {
        level: 'blackDiamond',
        overall: 'F',
        summit: false,
        custom: false,
        party: ['duke'],
        climbed: 18,
      },
    ];
    const record = { ...unlockRecordOf(newPass()), hikes };
    const was = BALANCE.unlocks.nightmareCard.rows;
    try {
      (BALANCE.unlocks.nightmareCard as { rows: number | null }).rows = 18;
      expect(earnedUnlocks(record).map((u) => u.id)).toContain(cardUnlockId('nightmare', 'duke'));
      (BALANCE.unlocks.nightmareCard as { rows: number | null }).rows = 19;
      expect(earnedUnlocks(record).map((u) => u.id)).not.toContain(
        cardUnlockId('nightmare', 'duke'),
      );
    } finally {
      (BALANCE.unlocks.nightmareCard as { rows: number | null }).rows = was;
    }
  });

  it('a bought card stays owned after the update even if not earned', () => {
    const bought = ownArt(newPass(), 'duke', 'gold', NOW);
    const raw = JSON.parse(JSON.stringify(bought)) as Record<string, unknown>;
    delete raw.unlocks;
    const p = normalizePass(raw, 3)!;
    expect(hasUnlock(p, cardUnlockId('gold', 'duke'))).toBe(false);
    expect(p.art.owned.duke).toEqual(['gold']);
  });
});

describe('58 §16–17: flags and TrailMates open on their conditions, from Past Hikes at load', () => {
  it('Golden flag: a P on Medium or harder', () => {
    expect(loaded([storedHike(1, { level: 'easy', overall: 'P+' })]).unlocks).not.toContain(
      'goldenFlag',
    );
    expect(loaded([storedHike(1, { level: 'medium', overall: 'P' })]).unlocks).toContain(
      'goldenFlag',
    );
  });

  it('Diamond flag: a P on Hard or harder (a P on Hard earns both)', () => {
    expect(loaded([storedHike(1, { level: 'medium', overall: 'P+' })]).unlocks).not.toContain(
      'diamondFlag',
    );
    const hard = loaded([storedHike(1, { level: 'hard', overall: 'P' })]);
    expect(hard.unlocks).toContain('diamondFlag');
    expect(hard.unlocks).toContain('goldenFlag');
  });

  it('Black Diamond is scored in rows: its hidden letter is never a P', () => {
    const p = loaded([storedHike(1, { level: 'blackDiamond', overall: 'P+', party: ['duke'] })]);
    expect(p.unlocks).not.toContain('goldenFlag');
    expect(p.unlocks).not.toContain(cardUnlockId('gold', 'duke'));
  });

  it('Black Diamond flag: a Black Diamond summit', () => {
    expect(
      loaded([storedHike(1, { level: 'blackDiamond', summit: false, climbed: 23 })]).unlocks,
    ).not.toContain('blackDiamondFlag');
    expect(loaded([storedHike(1, { level: 'blackDiamond' })]).unlocks).toContain(
      'blackDiamondFlag',
    );
  });

  it('Prismatic flag: every hiker who isn’t WIP unlocked', () => {
    const all = readyHikerIds();
    const short = loaded([], {}, 3);
    expect(short.unlocks).not.toContain('prismaticFlag');
    const p = earnUnlocks({ ...short, record: { ...short.record, unlocked: all } });
    expect(p.unlocks).toContain('prismaticFlag');
  });

  it('Prismatic TrailMate: every minigame tile in the Gallery open', () => {
    const fresh = newPass();
    const seen = GALLERY_TILES.map((t) => t.key);
    // One card's tile not seen yet (a card with one tile).
    const one = GALLERY_TILES.find(
      (t) => t.cardId === t.key && GALLERY_TILES.filter((x) => x.cardId === t.cardId).length === 1,
    )!;
    const rest = seen.filter((k) => k !== one.key);
    expect(tileOpen(one, { seenCards: rest, metGames: [] }, false)).toBe(false);
    const most = earnUnlocks({ ...fresh, record: { ...fresh.record, seenCards: rest } });
    expect(unlockRecordOf(most).minigames).toEqual({
      n: GALLERY_TILES.length - 1,
      of: GALLERY_TILES.length,
    });
    expect(most.unlocks).not.toContain('prismaticDevice');
    const every = earnUnlocks({ ...fresh, record: { ...fresh.record, seenCards: seen } });
    expect(unlockRecordOf(every).minigames).toEqual({
      n: GALLERY_TILES.length,
      of: GALLERY_TILES.length,
    });
    expect(every.unlocks).toContain('prismaticDevice');
  });

  it('Golden TrailMate: a summit on Medium or harder with no minigame failed, counted from now', () => {
    expect(loaded([storedHike(1, { level: 'easy', minigameFails: 0 })]).unlocks).not.toContain(
      'goldenDevice',
    );
    expect(loaded([storedHike(1, { level: 'medium', minigameFails: 1 })]).unlocks).not.toContain(
      'goldenDevice',
    );
    expect(
      loaded([storedHike(1, { level: 'medium', summit: false, minigameFails: 0 })]).unlocks,
    ).not.toContain('goldenDevice');
    // An older hike counted no failures: it doesn't count (Claude's reading of 13 and 27).
    expect(loaded([storedHike(1, { level: 'hard' })]).unlocks).not.toContain('goldenDevice');
    expect(loaded([storedHike(1, { level: 'hard', minigameFails: 0 })]).unlocks).toContain(
      'goldenDevice',
    );
    expect(loaded([storedHike(1, { level: 'blackDiamond', minigameFails: 0 })]).unlocks).toContain(
      'goldenDevice',
    );
  });

  it('Nightmare TrailMate: 20 Tier V wins; an older pass starts at 0', () => {
    const goal = BALANCE.unlocks.tierVWins.goal;
    expect(goal).toBe(20);
    // A version 3 pass's count isn't trusted: it starts at 0.
    expect(loaded([], { record: { tierVWins: 99 } }, 3).record.tierVWins).toBe(0);
    const near = loaded([], {}, 4);
    expect(
      earnUnlocks({ ...near, record: { ...near.record, tierVWins: goal - 1 } }).unlocks,
    ).toEqual([]);
    expect(earnUnlocks({ ...near, record: { ...near.record, tierVWins: goal } }).unlocks).toContain(
      'nightmareDevice',
    );
  });
});

describe('58 §13: from a hike’s end', () => {
  it('a P on Medium earns the Golden flag and its party’s Golden cards', () => {
    const { start, end } = pSummit(['duke', 'finn']);
    const pass = ended(newPass(), start, end);
    expect(['P', 'P+']).toContain(pass.record.pastHikes[0]?.card.overall);
    expect(pass.unlocks).toEqual(
      expect.arrayContaining([
        'goldenFlag',
        cardUnlockId('gold', 'duke'),
        cardUnlockId('gold', 'finn'),
      ]),
    );
    expect(pass.unlocks).not.toContain('diamondFlag');
    expect(pass.notices).toContainEqual({ kind: 'unlock', id: 'goldenFlag', level: 'medium' });
    expect(pass.unlocksNew).toEqual(pass.unlocks);
  });

  it('a Custom P earns nothing, and its Tier V wins don’t count', () => {
    const { start, end } = pSummit(['duke']);
    start.custom = customReset();
    end.custom = customReset();
    end.counters.tierVWins = 5;
    const pass = ended(newPass(), start, end);
    expect(pass.record.pastHikes[0]?.custom).toBeDefined();
    expect(pass.unlocks).toEqual([]);
    expect(pass.record.tierVWins).toBe(0);
  });

  it('a Black Diamond summit earns the Black Diamond flag and its party’s Nightmare cards', () => {
    const start = createGame({
      seed: 4,
      hikers: [trailHiker('duke'), trailHiker('finn')],
      difficulty: 'blackDiamond',
    });
    const end = { ...structuredClone(start), summit: true as const };
    const pass = ended(newPass(), start, end);
    expect(pass.unlocks).toEqual(
      expect.arrayContaining([
        'blackDiamondFlag',
        cardUnlockId('nightmare', 'duke'),
        cardUnlockId('nightmare', 'finn'),
      ]),
    );
  });

  it('a summit on Medium with no minigame failed earns the Golden TrailMate; one failure doesn’t', () => {
    const start = trailGame(['duke']);
    const clean = { ...structuredClone(start), summit: true as const };
    expect(clean.counters.minigameFails).toBe(0);
    expect(ended(newPass(), start, clean).unlocks).toContain('goldenDevice');
    const failed = structuredClone(clean);
    failed.counters.minigameFails = 1;
    expect(ended(newPass(), start, failed).unlocks).not.toContain('goldenDevice');
    expect(ended(newPass(), start, failed).record.pastHikes[0]?.minigameFails).toBe(1);
  });

  it('Tier V wins add up across hikes, and the 20th earns the Nightmare TrailMate', () => {
    const start = trailGame(['duke']);
    const end = { ...structuredClone(start), summit: true as const };
    end.counters.tierVWins = 12;
    let pass = ended(newPass(), start, end);
    expect(pass.record.tierVWins).toBe(12);
    expect(pass.unlocks).not.toContain('nightmareDevice');
    const again = { ...structuredClone(end), seed: end.seed + 1 };
    again.counters.tierVWins = 8;
    pass = ended(pass, { ...start, seed: start.seed + 1 }, again);
    expect(pass.record.tierVWins).toBe(20);
    expect(pass.unlocks).toContain('nightmareDevice');
  });
});

describe('58 §13: earned once, kept', () => {
  it('an unlock stays when its condition stops being true', () => {
    const p = loaded([storedHike(1, { level: 'hard', overall: 'P' })]);
    expect(p.unlocks).toContain('diamondFlag');
    // Its hike is gone from Past Hikes (only the newest are kept).
    const gone = normalizePass({
      ...JSON.parse(JSON.stringify(p)),
      record: { ...p.record, pastHikes: [] },
    })!;
    expect(gone.unlocks).toContain('diamondFlag');
    // A new hiker in the game doesn't take the Prismatic flag away.
    const all = earnUnlocks({ ...p, record: { ...p.record, unlocked: readyHikerIds() } });
    expect(all.unlocks).toContain('prismaticFlag');
    const fewer = earnUnlocks({ ...all, record: { ...all.record, unlocked: [] } });
    expect(fewer.unlocks).toContain('prismaticFlag');
  });

  it('earning is idempotent: a pass that has it all comes back as it was, with one notice each', () => {
    const p = loaded([storedHike(1, { level: 'hard', overall: 'P' })]);
    expect(earnUnlocks(p)).toBe(p);
    const notices = p.notices?.filter((n) => n.kind === 'unlock') ?? [];
    expect(notices.map((n) => n.kind === 'unlock' && n.id)).toEqual(p.unlocks);
    // Stored with its unlocks, it loads with no new notice.
    const stored = JSON.parse(JSON.stringify({ ...p, notices: [] })) as unknown;
    expect(normalizePass(stored)?.notices).toBeUndefined();
  });

  it('NEW until it’s looked at', () => {
    const p = loaded([storedHike(1, { level: 'hard', overall: 'P', party: [] })]);
    expect(p.unlocksNew).toEqual(['goldenFlag', 'diamondFlag']);
    const seen = seeUnlocks(p, ['diamondFlag']);
    expect(seen.unlocksNew).toEqual(['goldenFlag']);
    expect(seeUnlocks(seen, ['diamondFlag'])).toBe(seen);
    // Stored, it stays looked at.
    expect(normalizePass(JSON.parse(JSON.stringify(seen)))?.unlocksNew).toEqual(['goldenFlag']);
  });
});

describe('58 §23: the pass’s version 4', () => {
  it('a version 3 list loads with no unlocks or Tier V wins, then earns what its Past Hikes meet', () => {
    const v3 = storedPass([storedHike(1, { level: 'hard', overall: 'P', party: ['duke'] })]);
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: 3, passes: [v3], last: null }),
    });
    const read = readPasses(storage, NOW);
    expect(read.broken).toBe(false);
    expect(read.list.passVersion).toBe(PASS_VERSION);
    expect(PASS_VERSION).toBe(4);
    const p = read.list.passes[0]!;
    expect(p.record.tierVWins).toBe(0);
    expect(p.unlocks).toEqual(['goldenFlag', 'diamondFlag', cardUnlockId('gold', 'duke')]);
    expect(p.notices).toHaveLength(3);
  });

  it('round-trips a version 4 pass with its unlocks, NEW tags and Tier V wins', () => {
    const p = loaded([storedHike(1, { level: 'hard', overall: 'P' })]);
    const v4 = {
      ...p,
      record: { ...p.record, tierVWins: 7 },
      unlocksNew: ['diamondFlag' as const],
    };
    expect(normalizePass(JSON.parse(JSON.stringify(v4)))).toEqual(v4);
  });

  it('reads stored unlocks leniently: unknown ids go, NEW only for kept ones', () => {
    const p = normalizePass(
      storedPass([], {
        unlocks: ['goldenFlag', 'nope', 7, 'card:gold:duke', 'goldenFlag'],
        unlocksNew: ['goldenFlag', 'diamondFlag'],
      }),
      4,
    )!;
    expect(p.unlocks).toEqual(['goldenFlag', 'card:gold:duke']);
    expect(p.unlocksNew).toEqual(['goldenFlag']);
  });
});
