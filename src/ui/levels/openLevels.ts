/**
 * The debug panel's Open every level (54-game-text.md, "The debug panel"):
 * Black Diamond opens without a summit on Hard, for testing. Dev builds only,
 * remembered on this device.
 */
import { deviceSetting, useDeviceSetting } from '../app/deviceSetting';
import { debugEnabled } from '../debug/debugEnabled';

export const OPEN_LEVELS_SETTING = deviceSetting<'off' | 'on'>(
  'hike-in-the-woods/dev-open-levels',
  ['off', 'on'],
  'off',
);

/** Every level is open (a dev build with Open every level on). */
export function useOpenLevels(): boolean {
  const on = useDeviceSetting(OPEN_LEVELS_SETTING) === 'on';
  return on && debugEnabled();
}

/** The same, outside React. */
export const openLevelsNow = (): boolean => debugEnabled() && OPEN_LEVELS_SETTING.get() === 'on';
