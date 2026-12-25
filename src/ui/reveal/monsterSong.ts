import type { MusicScene } from '../../audio/music';

/**
 * The Woods Monster's song, The Woods Await, from the top, cutting what's
 * playing (84-woods-monster-entrance-gift-and-song.md, section 6). Claimed
 * from his arrival through his Dodge (or his gift) and the burst after it;
 * the same piece claimed again plays on.
 */
export const HIS_SONG: MusicScene = {
  place: 'minigame',
  game: 'dodge',
  boss: true,
  immediate: true,
  cut: true,
};

/** His gift's song, The Woods Welcome, the same way (91, section 2.2); The Woods Await without its file. */
export const HIS_GIFT_SONG: MusicScene = { ...HIS_SONG, gift: true };
