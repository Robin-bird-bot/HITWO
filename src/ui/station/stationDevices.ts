/**
 * The station's radio and record player (36-phase-12b.md, section 6; the
 * record player replaced the jukebox in 43-phase-12f.md, section 3): both on
 * when the party arrives, a click turns each off and on, and the choice is
 * remembered on the device (Claude's idea).
 */
import { piecesFor } from '../../audio/music';
import type { StorageLike } from '../../store/autosave';
import { deviceSetting } from '../app/deviceSetting';

export type RoomDevice = 'radio' | 'recordPlayer';

const RECORD_PLAYER_KEY = 'hike-in-the-woods/station-record-player';
/** The jukebox's setting, before it became the record player. */
export const OLD_JUKEBOX_KEY = 'hike-in-the-woods/station-jukebox';

export const ROOM_DEVICE_SETTING = {
  radio: deviceSetting('hike-in-the-woods/station-radio', ['on', 'off'] as const, 'on'),
  recordPlayer: deviceSetting(RECORD_PLAYER_KEY, ['on', 'off'] as const, 'on'),
};

/**
 * The jukebox became the record player: a choice made for the jukebox
 * carries over once, unless the record player has its own already.
 */
export function carryJukebox(storage: StorageLike | undefined): void {
  try {
    const old = storage?.getItem(OLD_JUKEBOX_KEY);
    if (!storage || old === null || old === undefined) return;
    if (storage.getItem(RECORD_PLAYER_KEY) === null) storage.setItem(RECORD_PLAYER_KEY, old);
    storage.removeItem(OLD_JUKEBOX_KEY);
  } catch {
    // Storage is off: the record player starts on.
  }
}

carryJukebox(
  (() => {
    try {
      return typeof window === 'undefined' ? undefined : window.localStorage;
    } catch {
      return undefined;
    }
  })(),
);

/** The click's sound: turning it on or off (the record player keeps the jukebox's sounds). */
export const toggleSound = (device: RoomDevice, on: boolean): string =>
  device === 'radio'
    ? on
      ? 'station.radioOn'
      : 'station.radioOff'
    : on
      ? 'station.jukeboxOn'
      : 'station.jukeboxOff';

/** Turns a device on or off, with its sound, and remembers it. */
export function setRoomDevice(device: RoomDevice, on: boolean, play: (id: string) => void): void {
  play(toggleSound(device, on));
  ROOM_DEVICE_SETTING[device].set(on ? 'on' : 'off');
}

/**
 * The record player's track name ("ANDANTE"): the station's own song once
 * the music has one, else what plays in its place.
 */
export function stationTrack(has: (piece: string) => boolean): string {
  return trackName(stationPiece(has));
}

/** The piece the station plays: its own song once the music has one, else the Andante. */
export function stationPiece(has: (piece: string) => boolean): string {
  const pieces = piecesFor({ place: 'station' });
  return pieces.find(has) ?? pieces[pieces.length - 1] ?? '';
}

/** A piece's name on the record's label: "ANDANTE", "BIRD THAT CARRIES YOU". */
export const trackName = (piece: string): string =>
  piece.replace(/^ut-/, '').replace(/-/g, ' ').toUpperCase();

/**
 * The label (44-phase-12g.md, section 12): the song only when it can play;
 * with no file (the live site before the Andante was in the repo) it says NO
 * RECORD and the record doesn't spin. While it's still being checked it
 * names the song.
 */
export function recordLabel(piece: string, canPlay: boolean | undefined): string {
  return canPlay === false ? 'NO RECORD' : trackName(piece);
}
