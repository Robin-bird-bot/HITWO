/**
 * A pass's unlocks (58-hikers-unlocks-and-crafters.md, section 13): the
 * record the rules in `content/unlocks.ts` read, built from the pass, and
 * earning what it now meets. Pure, like `passes.ts`.
 *
 * - **Earned once, kept** (`pass.unlocks`): nothing is ever taken away.
 * - **A notice** for each new one ("Unlocked in the shop: …"), shown on the
 *   menu and in the Trading Post, and a `NEW` tag in the shop
 *   (`pass.unlocksNew`) until it's looked at.
 * - **Idempotent:** a pass that has earned everything it meets comes back as
 *   it was, so it can run on every load and every change.
 * - **The Nightmare card's step** (59-injuries-slots-and-black-diamond.md,
 *   section 12): the best any hike earned is kept (`pass.nightmareSteps`),
 *   setting its price. A summit gives the card: it's owned, dated by the
 *   summit, and NEW in Card Art.
 */
import { BIOME_IDS } from '../content/biomes';
import { openHikerIds, readyHikerIds } from '../content/hikerLocks';
import {
  betterStep,
  cardOfUnlock,
  earnedUnlocks,
  nightmareGivenOn,
  type Earned,
  type NightmareStep,
  type Progress,
  type UnlockHike,
  type UnlockId,
  type UnlockRecord,
} from '../content/unlocks';
import { GALLERY_TILES, tileOpen } from '../minigames/galleryTiles';
import type { PastHike } from './pastHikes';
import type { PassNotice, PassRecord, TrailPass } from './passes';
import { ownArt } from './shop';

/**
 * A past hike as the rules read it: its party by roster id, who left too,
 * on Black Diamond, the areas reached (59, section 12), and the biomes it
 * reached (62, section 4.3).
 */
export function unlockHikeOf(h: PastHike): UnlockHike {
  const rosterId = (p: PastHike['party'][number]) => p.characterId ?? p.id;
  const areas = Object.fromEntries(
    h.party.flatMap((p) => (p.area !== undefined ? [[rosterId(p), p.area]] : [])),
  );
  const left = h.party.filter((p) => p.left).map(rosterId);
  return {
    level: h.level,
    overall: h.card.overall,
    summit: h.summit,
    custom: !!h.custom,
    party: h.party.map(rosterId),
    minigameFails: h.minigameFails,
    climbed: h.blackDiamond?.climbed,
    ...(h.area !== undefined ? { area: h.area } : {}),
    ...(Object.keys(areas).length ? { areas } : {}),
    ...(left.length ? { left } : {}),
    ended: h.ended,
    biomes: h.biomes.slice(0, h.reached),
  };
}

type RecordPart = Pick<
  PassRecord,
  'pastHikes' | 'tierVWins' | 'unlocked' | 'seenCards' | 'metGames'
>;

/** HIKERS n OF m (the Prismatic flag): hikers the pass can pick, of every one who isn't WIP. */
export const hikersProgress = (record: Pick<PassRecord, 'unlocked'>): Progress => ({
  n: openHikerIds(record.unlocked, false).length,
  of: readyHikerIds().length,
});

/** MINIGAMES n OF m (the Prismatic TrailMate): the Gallery's tiles open, of all of them. */
export const minigamesProgress = (
  record: Pick<PassRecord, 'seenCards' | 'metGames'>,
): Progress => ({
  n: GALLERY_TILES.filter((t) => tileOpen(t, record, false)).length,
  of: GALLERY_TILES.length,
});

/**
 * BIOMES n OF m (the Prismatic cover, 62 section 4.3): the biomes reached on
 * hikes that aren't Custom, of every biome on the pass's BIOMES VISITED list
 * (`BIOME_IDS`, as the trail pass's hexes).
 */
export function biomesProgress(hikes: readonly UnlockHike[]): Progress {
  const seen = new Set(hikes.filter((h) => !h.custom).flatMap((h) => h.biomes ?? []));
  return { n: BIOME_IDS.filter((id) => seen.has(id)).length, of: BIOME_IDS.length };
}

/** What the rules look at on this pass. */
export function unlockRecordOf(pass: {
  record: RecordPart;
  repeats: TrailPass['repeats'];
}): UnlockRecord {
  const hikes = pass.record.pastHikes.filter((h) => !h.older).map(unlockHikeOf);
  return {
    hikes,
    repeats: pass.repeats,
    tierVWins: pass.record.tierVWins,
    hikers: hikersProgress(pass.record),
    minigames: minigamesProgress(pass.record),
    biomes: biomesProgress(hikes),
  };
}

type UnlockPass = Pick<
  TrailPass,
  'record' | 'repeats' | 'unlocks' | 'unlocksNew' | 'notices' | 'art' | 'nightmareSteps'
>;

/** An unlock's notice: what, and the level and step that earned it, where they did. */
const noticeOf = (id: UnlockId, how: Earned): PassNotice => ({
  kind: 'unlock',
  id,
  ...(how.level ? { level: how.level } : {}),
  ...(how.step ? { step: how.step } : {}),
});

/**
 * Earns everything the pass now meets that it hasn't yet: each is kept, has a
 * notice, and is NEW in the shop. A Nightmare card's step only gets better
 * (59, section 12); reaching the summit gives the card (owned, NEW, with a
 * notice), even one earned before. The same pass when there's nothing new.
 */
export function earnUnlocks<P extends UnlockPass>(pass: P): P {
  const record = unlockRecordOf(pass);
  const have = new Set<string>(pass.unlocks);
  const earned = earnedUnlocks(record);
  const fresh = earned.filter((u) => !have.has(u.id));
  // The Nightmare cards' steps: the best kept, and the summits that give a card now.
  const steps = { ...pass.nightmareSteps };
  const given: { id: UnlockId; older: boolean }[] = [];
  // A card kept with no step was earned before steps (pass version 4): only a summit did then.
  for (const id of pass.unlocks) {
    const card = cardOfUnlock(id);
    if (card?.foil === 'nightmare' && !steps[card.hikerId]) {
      steps[card.hikerId] = 'summit';
      given.push({ id, older: true });
    }
  }
  for (const u of earned) {
    const card = cardOfUnlock(u.id);
    if (card?.foil !== 'nightmare' || !u.how.step) continue;
    const was = steps[card.hikerId];
    const best = betterStep(was, u.how.step)!;
    if (best === was) continue;
    steps[card.hikerId] = best;
    if (best === 'summit') given.push({ id: u.id, older: false });
  }
  if (!fresh.length && !given.length && sameSteps(steps, pass.nightmareSteps)) return pass;

  // Given: owned, dated by the summit (one no longer in Past Hikes: no date). One
  // bought before stays as it was, with no NEW or notice (Claude's call).
  let art = pass.art;
  const gave: { id: UnlockId; older: boolean }[] = [];
  for (const g of given) {
    const hikerId = cardOfUnlock(g.id)!.hikerId;
    const owned = art.owned[hikerId] ?? [];
    if (owned.includes('nightmare')) continue;
    const on = nightmareGivenOn(record, hikerId);
    art = on
      ? ownArt({ art }, hikerId, 'nightmare', on).art
      : { ...art, owned: { ...art.owned, [hikerId]: [...owned, 'nightmare'] } };
    gave.push(g);
  }
  const isFresh = (id: UnlockId) => fresh.some((u) => u.id === id);
  // A card earned before (at The Embers or The Blaze) and given now: NEW again, and a notice.
  const regiven = gave.filter((g) => !isFresh(g.id));
  const notices: PassNotice[] = [
    ...fresh.map((u) => noticeOf(u.id, u.how)),
    ...regiven
      .filter((g) => !g.older)
      .map((g) => noticeOf(g.id, { level: 'blackDiamond', step: 'summit' })),
  ];
  const newIds = [...fresh.map((u) => u.id), ...regiven.map((g) => g.id)].filter(
    (id) => !pass.unlocksNew.includes(id),
  );
  return {
    ...pass,
    unlocks: [...pass.unlocks, ...fresh.map((u) => u.id)],
    unlocksNew: [...pass.unlocksNew, ...newIds],
    ...(notices.length ? { notices: [...(pass.notices ?? []), ...notices] } : {}),
    art,
    nightmareSteps: steps,
  };
}

const sameSteps = (
  a: Readonly<Record<string, NightmareStep>>,
  b: Readonly<Record<string, NightmareStep>>,
): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);

/** A hiker's Nightmare card's step on this pass (the best a hike earned), or null. */
export const nightmareStepFor = (
  pass: Pick<TrailPass, 'nightmareSteps'>,
  hikerId: string,
): NightmareStep | null => pass.nightmareSteps[hikerId] ?? null;

/** The Nightmare card a summit gave (owned through the summit, not bought). */
export const nightmareGiven = (pass: Pick<TrailPass, 'nightmareSteps'>, hikerId: string): boolean =>
  pass.nightmareSteps[hikerId] === 'summit';

/** Has the pass earned this? */
export const hasUnlock = (pass: Pick<TrailPass, 'unlocks'>, id: UnlockId): boolean =>
  pass.unlocks.includes(id);

/** Is this unlock still NEW (earned, and not looked at in the shop yet)? */
export const isNewUnlock = (pass: Pick<TrailPass, 'unlocksNew'>, id: UnlockId): boolean =>
  pass.unlocksNew.includes(id);

/** These were looked at in the shop: no longer NEW. The same pass when none were. */
export function seeUnlocks<P extends Pick<TrailPass, 'unlocksNew'>>(
  pass: P,
  ids: readonly UnlockId[],
): P {
  const left = pass.unlocksNew.filter((id) => !ids.includes(id));
  return left.length === pass.unlocksNew.length ? pass : { ...pass, unlocksNew: left };
}
