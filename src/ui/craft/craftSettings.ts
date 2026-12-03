/**
 * Skip crafting's reveal (44-phase-12g.md, section 6.3): KEEP takes the card
 * at once, and the other cards stay face down. Off at first, remembered on
 * this device.
 */
import { deviceSetting, useDeviceSetting } from '../app/deviceSetting';

export const SKIP_CRAFT_REVEAL_SETTING = deviceSetting<'on' | 'off'>(
  'hike-in-the-woods/skip-craft-reveal',
  ['on', 'off'],
  'off',
);

export const useSkipCraftReveal = (): boolean =>
  useDeviceSetting(SKIP_CRAFT_REVEAL_SETTING) === 'on';
