/**
 * The app's music hold (75-phone-memory-for-real.md, section 6): holding it
 * holds the music and keeps only the pinned sounds.
 */
import { audio } from '../../audio/engine';
import { music } from '../../audio/musicPlayer';
import { createMusicHold } from './musicHold';

export const musicHold = createMusicHold({
  hold(on) {
    music.hold(on);
    audio.setLean(on);
  },
});
