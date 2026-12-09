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
 */
import { openHikerIds, readyHikerIds } from '../content/hikerLocks';
import {
  earnedUnlocks,
  type Progress,
  type UnlockHike,
  type UnlockId,
  type UnlockRecord,
} from '../content/unlocks';
import { GALLERY_TILES, tileOpen } from '../minigames/galleryTiles';
import type { PastHike } from './pastHikes';
import type { PassNotice, PassRecord, TrailPass } from './passes';

/** A past hike as the rules read it: its party by roster id, who left too. */
export const unlockHikeOf = (h: PastHike): UnlockHike => ({
  level: h.level,
  overall: h.card.overall,
  summit: h.summit,
  custom: !!h.custom,
  party: h.party.map((p) => p.characterId ?? p.id),
  minigameFails: h.minigameFails,
  climbed: h.blackDiamond?.climbed,
});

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

/** What the rules look at on this pass. */
export const unlockRecordOf = (pass: {
  record: RecordPart;
  repeats: TrailPass['repeats'];
}): UnlockRecord => ({
  hikes: pass.record.pastHikes.filter((h) => !h.older).map(unlockHikeOf),
  repeats: pass.repeats,
  tierVWins: pass.record.tierVWins,
  hikers: hikersProgress(pass.record),
  minigames: minigamesProgress(pass.record),
});

type UnlockPass = Pick<TrailPass, 'record' | 'repeats' | 'unlocks' | 'unlocksNew' | 'notices'>;

/**
 * Earns everything the pass now meets that it hasn't yet: each is kept, has a
 * notice, and is NEW in the shop. The same pass when there's nothing new.
 */
export function earnUnlocks<P extends UnlockPass>(pass: P): P {
  const have = new Set<string>(pass.unlocks);
  const fresh = earnedUnlocks(unlockRecordOf(pass)).filter((u) => !have.has(u.id));
  if (!fresh.length) return pass;
  const notices: PassNotice[] = fresh.map((u) => ({
    kind: 'unlock',
    id: u.id,
    ...(u.how.level ? { level: u.how.level } : {}),
  }));
  return {
    ...pass,
    unlocks: [...pass.unlocks, ...fresh.map((u) => u.id)],
    unlocksNew: [...pass.unlocksNew, ...fresh.map((u) => u.id)],
    notices: [...(pass.notices ?? []), ...notices],
  };
}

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
