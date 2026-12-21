/**
 * Starting the sound (32-audio-system.md, section 2): load the manifest,
 * follow Settings → Sound, and at the title fetch the small, common sounds
 * (about 2 MB) so the first clicks are heard at once.
 */
import { COMMON_SOUNDS } from './commonSounds';
import { audio } from './engine';
import { idsStartingWith } from './manifest';
import { followSoundSettings } from './settings';
import { music } from './musicPlayer';
import { installUiSounds } from './uiSounds';

export function startAudio(): void {
  followSoundSettings();
  installUiSounds();
  music.start(import.meta.env.BASE_URL);
  void audio.start(import.meta.env.BASE_URL).then((manifest) => {
    if (manifest) void audio.preload(idsStartingWith(manifest, COMMON_SOUNDS));
  });
}
