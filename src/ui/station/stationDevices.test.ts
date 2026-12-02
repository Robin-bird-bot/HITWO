import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import { known } from '../../audio/testManifest';
import {
  carryJukebox,
  OLD_JUKEBOX_KEY,
  ROOM_DEVICE_SETTING,
  setRoomDevice,
  toggleSound,
} from './stationDevices';

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

describe('the station’s radio and record player (36-phase-12b.md, section 6; 43-phase-12f.md, section 3)', () => {
  it('are on when the party first arrives', () => {
    expect(ROOM_DEVICE_SETTING.radio.read(storage({}))).toBe('on');
    expect(ROOM_DEVICE_SETTING.recordPlayer.read(storage({}))).toBe('on');
  });

  it('play the right sound turning off and on', () => {
    expect(toggleSound('radio', false)).toBe('station.radioOff');
    expect(toggleSound('radio', true)).toBe('station.radioOn');
    expect(toggleSound('recordPlayer', false)).toBe('station.jukeboxOff');
    expect(toggleSound('recordPlayer', true)).toBe('station.jukeboxOn');
    for (const id of ['station.radio', 'station.radioOn', 'station.radioOff']) {
      expect(known(id), id).toBe(true);
    }
    expect(known('station.jukeboxOn') && known('station.jukeboxOff')).toBe(true);
    const played: string[] = [];
    setRoomDevice('radio', false, (id) => played.push(id));
    setRoomDevice('recordPlayer', false, (id) => played.push(id));
    setRoomDevice('recordPlayer', true, (id) => played.push(id));
    expect(played).toEqual(['station.radioOff', 'station.jukeboxOff', 'station.jukeboxOn']);
    expect(ROOM_DEVICE_SETTING.radio.get()).toBe('off');
    expect(ROOM_DEVICE_SETTING.recordPlayer.get()).toBe('on');
  });

  it('remember whether they’re on, on the device', () => {
    const values: Record<string, string> = {};
    const s = storage(values);
    ROOM_DEVICE_SETTING.radio.write(s, 'off');
    expect(values['hike-in-the-woods/station-radio']).toBe('off');
    expect(ROOM_DEVICE_SETTING.radio.read(s)).toBe('off');
    ROOM_DEVICE_SETTING.recordPlayer.write(s, 'off');
    expect(ROOM_DEVICE_SETTING.recordPlayer.read(s)).toBe('off');
    // Anything else stored reads as on.
    expect(
      ROOM_DEVICE_SETTING.recordPlayer.read(
        storage({ 'hike-in-the-woods/station-record-player': 'x' }),
      ),
    ).toBe('on');
  });

  it('43 test 4: the record player reads an old jukebox setting, once', () => {
    const values: Record<string, string> = { [OLD_JUKEBOX_KEY]: 'off' };
    const s = storage(values);
    carryJukebox(s);
    expect(ROOM_DEVICE_SETTING.recordPlayer.read(s)).toBe('off');
    expect(values[OLD_JUKEBOX_KEY]).toBeUndefined();
    // Its own choice wins over an old one, and nothing stored stays on.
    const both: Record<string, string> = {
      [OLD_JUKEBOX_KEY]: 'off',
      'hike-in-the-woods/station-record-player': 'on',
    };
    carryJukebox(storage(both));
    expect(both['hike-in-the-woods/station-record-player']).toBe('on');
    expect(both[OLD_JUKEBOX_KEY]).toBeUndefined();
    const none: Record<string, string> = {};
    carryJukebox(storage(none));
    expect(none).toEqual({});
    carryJukebox(undefined);
  });
});
