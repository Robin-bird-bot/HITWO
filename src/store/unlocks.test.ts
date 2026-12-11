/**
 * Unlocks (58-hikers-unlocks-and-crafters.md, sections 13 to 17, tests in
 * section 25): what earns each, from Past Hikes at load and from a hike's
 * end, never from Custom, kept once earned, and the pass's version 4. And
 * 59-injuries-slots-and-black-diamond.md (sections 12, 13 and 21): the
 * Nightmare card and the Black Diamond flags by area, and version 5.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { readyHikerIds } from '../content/hikerLocks';
import {
  areaFromRows,
  cardUnlockId,
  earnedUnlocks,
  nightmareStepOf,
  nightmareStepOn,
  type UnlockHike,
} from '../content/unlocks';
import { createGame, type GameState } from '../engine';
import { customReset } from '../engine/custom';
import { abandonHike } from '../engine/health';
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
    /** Black Diamond's area as kept (none: an older record). */
    area?: number;
    /** Each hiker's own area as kept. */
    areas?: Record<string, number>;
    /** Who left the hike. */
    left?: string[];
  } = {},
) {
  const party = over.party ?? ['duke', 'finn'];
  const hiker = (id: string) => ({
    id,
    name: id,
    family: 'human',
    color: '#fff',
    characterId: id,
    ...(over.left?.includes(id) ? { left: true } : {}),
    ...(over.areas?.[id] !== undefined ? { area: over.areas[id] } : {}),
  });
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
    party: party.map(hiker),
    ...(over.area !== undefined ? { area: over.area } : {}),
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

  it('the Nightmare card (59 §12): The Embers earns it, The Blaze lowers it, a summit gives it', () => {
    const at = (area: number) =>
      loaded([storedHike(1, { level: 'blackDiamond', summit: false, area, party: ['duke'] })]);
    const card = cardUnlockId('nightmare', 'duke');
    expect(hasUnlock(at(0), card)).toBe(false);
    expect(at(0).nightmareSteps).toEqual({});
    expect(hasUnlock(at(1), card)).toBe(true);
    expect(at(1).nightmareSteps).toEqual({ duke: 'embers' });
    expect(at(1).art.owned.duke).toBeUndefined();
    expect(at(2).nightmareSteps).toEqual({ duke: 'blaze' });
    expect(at(2).art.owned.duke).toBeUndefined();
    const top = loaded([storedHike(1, { level: 'blackDiamond', party: ['duke'] })]);
    expect(top.nightmareSteps).toEqual({ duke: 'summit' });
    // Given: owned, dated by the summit, NEW, with its notice.
    expect(top.art.owned.duke).toEqual(['nightmare']);
    expect(top.art.bought.duke?.nightmare).toBe(NOW);
    expect(top.unlocksNew).toContain(card);
    expect(top.notices).toContainEqual({
      kind: 'unlock',
      id: card,
      level: 'blackDiamond',
      step: 'summit',
    });
  });

  it('the best step any hike earned counts, and a step is kept once earned', () => {
    const p = loaded([
      storedHike(1, { level: 'blackDiamond', summit: false, area: 2, party: ['duke'] }),
      storedHike(2, { level: 'blackDiamond', summit: false, area: 1, party: ['duke'] }),
    ]);
    expect(p.nightmareSteps).toEqual({ duke: 'blaze' });
    // Its hikes gone from Past Hikes: still The Blaze's price.
    const gone = normalizePass({
      ...JSON.parse(JSON.stringify(p)),
      record: { ...p.record, pastHikes: [] },
    })!;
    expect(gone.nightmareSteps).toEqual({ duke: 'blaze' });
    // A summit later gives it, NEW again with a notice, though it was earned before.
    const seen = { ...p, unlocksNew: [] };
    const summit = earnUnlocks({
      ...seen,
      record: {
        ...seen.record,
        pastHikes: [
          ...seen.record.pastHikes,
          ...loaded([storedHike(3, { level: 'blackDiamond', party: ['duke'] })]).record.pastHikes,
        ],
      },
    });
    expect(summit.nightmareSteps).toEqual({ duke: 'summit' });
    expect(summit.art.owned.duke).toEqual(['nightmare']);
    expect(summit.unlocksNew).toEqual([
      'nightmareConquerorFlag',
      cardUnlockId('nightmare', 'duke'),
    ]);
    expect(summit.notices?.at(-1)).toEqual({
      kind: 'unlock',
      id: cardUnlockId('nightmare', 'duke'),
      level: 'blackDiamond',
      step: 'summit',
    });
    expect(earnUnlocks(summit)).toBe(summit);
  });

  it('a hiker who left counts only to the area where they left, and never shares the summit', () => {
    const hike: UnlockHike = {
      level: 'blackDiamond',
      overall: 'F',
      summit: true,
      custom: false,
      party: ['duke', 'finn', 'kai'],
      area: 2,
      areas: { duke: 1, finn: 2, kai: 0 },
      left: ['duke', 'finn', 'kai'],
    };
    expect(nightmareStepOn(hike, 'duke')).toBe('embers');
    expect(nightmareStepOn(hike, 'finn')).toBe('blaze');
    expect(nightmareStepOn(hike, 'kai')).toBeNull();
    expect(nightmareStepOn({ ...hike, left: [] }, 'kai')).toBe('summit');
    // Not in the party, or Custom: nothing.
    expect(nightmareStepOn(hike, 'wink')).toBeNull();
    expect(nightmareStepOn({ ...hike, custom: true, left: [] }, 'duke')).toBeNull();
    const record = { ...unlockRecordOf(newPass()), hikes: [hike] };
    expect(nightmareStepOf(record, 'finn')).toBe('blaze');
    expect(earnedUnlocks(record).map((u) => u.id)).not.toContain(cardUnlockId('nightmare', 'kai'));
  });

  it('an older record without areas works its area out from rows climbed (8 and 15)', () => {
    expect(BALANCE.unlocks.areaRows).toEqual([8, 15]);
    expect([0, 7, 8, 14, 15, 24].map(areaFromRows)).toEqual([0, 0, 1, 1, 2, 2]);
    const rows = (climbed: number) =>
      loaded([storedHike(1, { level: 'blackDiamond', summit: false, climbed, party: ['duke'] })]);
    expect(rows(7).nightmareSteps).toEqual({});
    expect(rows(8).nightmareSteps).toEqual({ duke: 'embers' });
    expect(rows(15).nightmareSteps).toEqual({ duke: 'blaze' });
    expect(rows(15).record.pastHikes[0]?.area).toBe(2);
    expect(rows(15).record.pastHikes[0]?.party[0]?.area).toBe(2);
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

  it('the Black Diamond flags by area (59 §13): The Embers, The Blaze, the summit', () => {
    const at = (area: number) =>
      loaded([storedHike(1, { level: 'blackDiamond', summit: false, area })]).unlocks;
    const flags = ['blackDiamondFlag', 'doubleBlackDiamondFlag', 'nightmareConquerorFlag'];
    expect(at(0).filter((id) => flags.includes(id))).toEqual([]);
    expect(at(1).filter((id) => flags.includes(id))).toEqual(['blackDiamondFlag']);
    expect(at(2).filter((id) => flags.includes(id))).toEqual([
      'blackDiamondFlag',
      'doubleBlackDiamondFlag',
    ]);
    expect(
      loaded([storedHike(1, { level: 'blackDiamond' })]).unlocks.filter((id) => flags.includes(id)),
    ).toEqual(flags);
    // Older records: from rows climbed. Custom: never.
    expect(
      loaded([storedHike(1, { level: 'blackDiamond', summit: false, climbed: 23 })]).unlocks,
    ).toEqual(expect.arrayContaining(['blackDiamondFlag', 'doubleBlackDiamondFlag']));
    expect(
      loaded([storedHike(1, { level: 'blackDiamond', summit: false, area: 2, custom: true })])
        .unlocks,
    ).toEqual([]);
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

  it('a Black Diamond summit earns the three flags and gives its party’s Nightmare cards', () => {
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
        'doubleBlackDiamondFlag',
        'nightmareConquerorFlag',
        cardUnlockId('nightmare', 'duke'),
        cardUnlockId('nightmare', 'finn'),
      ]),
    );
    expect(pass.record.pastHikes[0]?.area).toBe(2);
    expect(pass.nightmareSteps).toEqual({ duke: 'summit', finn: 'summit' });
    expect(pass.art.owned).toEqual({ duke: ['nightmare'], finn: ['nightmare'] });
  });

  it('a hike that reached The Embers, with a hiker who left in The Ashes: only those who stayed', () => {
    const start = createGame({
      seed: 5,
      hikers: [trailHiker('duke'), trailHiker('finn')],
      difficulty: 'blackDiamond',
    });
    const end = structuredClone(start);
    const [duke, finn] = end.hikers;
    // Finn leaves in The Ashes; then the party reaches The Embers.
    abandonHike(end, finn!, 'choice');
    expect(finn!.leftAtStage).toBe(0);
    end.stage = 1;
    abandonHike(end, duke!, 'choice');
    expect(duke!.leftAtStage).toBe(1);
    const pass = ended(newPass(), start, end);
    const hike = pass.record.pastHikes[0]!;
    expect(hike.area).toBe(1);
    expect(hike.party.map((h) => [h.characterId, h.area, h.left])).toEqual([
      ['duke', 1, true],
      ['finn', 0, true],
    ]);
    expect(pass.unlocks).toContain('blackDiamondFlag');
    expect(pass.unlocks).not.toContain('doubleBlackDiamondFlag');
    expect(pass.nightmareSteps).toEqual({ duke: 'embers' });
    expect(hasUnlock(pass, cardUnlockId('nightmare', 'finn'))).toBe(false);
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
    expect(PASS_VERSION).toBe(5);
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

describe('59 §21: the pass’s version 5', () => {
  it('round-trips the Nightmare steps, the new flags, and the areas on Past Hikes', () => {
    const p = loaded(
      [
        storedHike(1, {
          level: 'blackDiamond',
          summit: false,
          area: 2,
          areas: { finn: 1 },
          left: ['finn'],
          party: ['duke', 'finn'],
        }),
      ],
      {},
      PASS_VERSION,
    );
    expect(p.unlocks).toEqual(
      expect.arrayContaining(['blackDiamondFlag', 'doubleBlackDiamondFlag']),
    );
    expect(p.nightmareSteps).toEqual({ duke: 'blaze', finn: 'embers' });
    const hike = p.record.pastHikes[0]!;
    expect(hike.area).toBe(2);
    expect(hike.party.map((h) => h.area)).toEqual([2, 1]);
    expect(normalizePass(JSON.parse(JSON.stringify(p)))).toEqual(p);
    // Notices keep their step.
    const notice = { kind: 'unlock', id: cardUnlockId('nightmare', 'duke'), step: 'blaze' };
    expect(normalizePass(JSON.parse(JSON.stringify({ ...p, notices: [notice] })))?.notices).toEqual(
      [notice],
    );
  });

  it('reads steps leniently: unknown steps go, and a hiker’s area is never past the hike’s', () => {
    const p = loaded(
      [
        storedHike(1, {
          level: 'blackDiamond',
          summit: false,
          area: 1,
          areas: { duke: 2 },
          party: ['duke'],
        }),
      ],
      { nightmareSteps: { finn: 'nope', wink: 3, duke: 'embers' } },
      PASS_VERSION,
    );
    expect(p.nightmareSteps).toEqual({ duke: 'embers' });
    expect(p.record.pastHikes[0]?.party[0]?.area).toBe(1);
  });

  it('a version 4 pass: a kept Nightmare card came from a summit, so it’s given', () => {
    const id = cardUnlockId('nightmare', 'duke');
    const v4 = storedPass([], { unlocks: [id], unlocksNew: [] });
    const storage = memoryStorage({
      [PASSES_KEY]: JSON.stringify({ passVersion: 4, passes: [v4], last: null }),
    });
    const p = readPasses(storage, NOW).list.passes[0]!;
    expect(p.nightmareSteps).toEqual({ duke: 'summit' });
    expect(p.art.owned.duke).toEqual(['nightmare']);
    expect(p.unlocksNew).toEqual([id]);
    expect(earnUnlocks(p)).toBe(p);
    // Already bought: kept as it was, no second copy.
    const bought = ownArt(storedPass([]) as unknown as TrailPass, 'duke', 'nightmare', NOW);
    const both = normalizePass({ ...bought, unlocks: [id], unlocksNew: [] }, 4)!;
    expect(both.art.owned.duke).toEqual(['nightmare']);
    expect(both.art.bought.duke?.nightmare).toBe(NOW);
  });
});
