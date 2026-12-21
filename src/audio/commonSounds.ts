/**
 * The title's common sounds (32-audio-system.md, section 2): the groups
 * fetched at the title so the first clicks are heard at once. The short ones
 * are pinned: the sound budget never lets them go
 * (75-phone-memory-for-real.md, section 3).
 */
export const COMMON_SOUNDS = [
  'ui.',
  'select.',
  'card.',
  'res.',
  'item.',
  'stat.',
  'cond.',
  'map.',
  'foot.',
  'act.',
  'day.',
  'chal.',
  'mg.',
  'book.',
  'craft.',
  'scav.',
  'trans.',
  'load.',
  'title.',
] as const;

/** Is this sound id in one of the common groups? */
export const isCommonSound = (id: string): boolean => COMMON_SOUNDS.some((p) => id.startsWith(p));
