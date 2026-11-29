import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import { known } from '../../audio/testManifest';
import { ROOM_DEVICE_SETTING, setRoomDevice, toggleSound } from './stationDevices';

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

describe('the station’s radio and jukebox (36-phase-12b.md, section 6)', () => {
  it('are on when the party first arrives', () => {
    expect(ROOM_DEVICE_SETTING.radio.read(storage({}))).toBe('on');
    expect(ROOM_DEVICE_SETTING.jukebox.read(storage({}))).toBe('on');
  });

  it('play the right sound turning off and on', () => {
    expect(toggleSound('radio', false)).toBe('station.radioOff');
    expect(toggleSound('radio', true)).toBe('station.radioOn');
    expect(toggleSound('jukebox', false)).toBe('station.jukeboxOff');
    expect(toggleSound('jukebox', true)).toBe('station.jukeboxOn');
    for (const id of ['station.radio', 'station.radioOn', 'station.radioOff']) {
      expect(known(id), id).toBe(true);
    }
    expect(known('station.jukeboxOn') && known('station.jukeboxOff')).toBe(true);
    const played: string[] = [];
    setRoomDevice('radio', false, (id) => played.push(id));
    setRoomDevice('jukebox', false, (id) => played.push(id));
    setRoomDevice('jukebox', true, (id) => played.push(id));
    expect(played).toEqual(['station.radioOff', 'station.jukeboxOff', 'station.jukeboxOn']);
    expect(ROOM_DEVICE_SETTING.radio.get()).toBe('off');
    expect(ROOM_DEVICE_SETTING.jukebox.get()).toBe('on');
  });

  it('remember whether they’re on, on the device', () => {
    const values: Record<string, string> = {};
    const s = storage(values);
    ROOM_DEVICE_SETTING.radio.write(s, 'off');
    expect(values['hike-in-the-woods/station-radio']).toBe('off');
    expect(ROOM_DEVICE_SETTING.radio.read(s)).toBe('off');
    ROOM_DEVICE_SETTING.jukebox.write(s, 'off');
    expect(ROOM_DEVICE_SETTING.jukebox.read(s)).toBe('off');
    // Anything else stored reads as on.
    expect(
      ROOM_DEVICE_SETTING.jukebox.read(storage({ 'hike-in-the-woods/station-jukebox': 'x' })),
    ).toBe('on');
  });
});
