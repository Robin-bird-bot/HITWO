/**
 * The looks the picked pass has on (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1), for the places that wear them: the map's tokens and the
 * minigame GPS. No pass: the defaults.
 */
import type { DeviceColor } from '../../content/deviceColors';
import type { TokenRing } from '../../content/tokenRings';
import { usePasses } from '../app/gameStore';
import { equippedDevice } from './deviceLook';
import { ringOf } from './ringLook';

/** The ring round the party's tokens, or none. */
export function useTokenRing(): TokenRing | undefined {
  return ringOf(usePasses().active);
}

/** The minigame GPS's color. */
export function useDeviceColor(): DeviceColor {
  return equippedDevice(usePasses().active);
}
