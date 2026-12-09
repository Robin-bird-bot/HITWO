/**
 * The looks the picked pass has on (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1), for the places that wear them: the minigame GPS. No pass:
 * the defaults.
 */
import type { DeviceColor } from '../../content/deviceColors';
import { usePasses } from '../app/gameStore';
import { equippedDevice } from './deviceLook';

/** The minigame GPS's color. */
export function useDeviceColor(): DeviceColor {
  return equippedDevice(usePasses().active);
}
