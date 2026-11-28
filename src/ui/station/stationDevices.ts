/**
 * The station's radio and jukebox (36-phase-12b.md, section 6): both on
 * when the party arrives, a click turns each off and on, and the choice is
 * remembered on the device (Claude's idea).
 */
import { deviceSetting } from '../app/deviceSetting';

export type RoomDevice = 'radio' | 'jukebox';

export const ROOM_DEVICE_SETTING = {
  radio: deviceSetting('hike-in-the-woods/station-radio', ['on', 'off'] as const, 'on'),
  jukebox: deviceSetting('hike-in-the-woods/station-jukebox', ['on', 'off'] as const, 'on'),
};

/** The click's sound: turning it on or off. */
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
