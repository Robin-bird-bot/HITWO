/**
 * Held upright (60-phone-controls.md, section 3): in Phone mode, while the
 * screen is taller than wide, the turn screen covers everything and a running
 * minigame stops (game speed 0) until the phone turns back. With PLAY
 * SIDEWAYS ANYWAY on (63-phone-patch.md, section 16) the game turns itself
 * instead (`sideways.ts`): no turn screen, and nothing stops.
 */
import { useSyncExternalStore } from 'react';
import { SIDEWAYS_SETTING, useIsPhone } from '../app/device';
import { useDeviceSetting } from '../app/deviceSetting';

/** Is a screen this size held upright (taller than wide)? */
export const isUpright = (width: number, height: number): boolean => height > width;

/** Does the game stop for the turn screen: Phone mode, held upright, and not playing sideways? */
export const stopsForTurn = (
  phone: boolean,
  width: number,
  height: number,
  sideways = false,
): boolean => phone && isUpright(width, height) && !sideways;

function subscribe(onChange: () => void) {
  window.addEventListener('resize', onChange);
  window.addEventListener('orientationchange', onChange);
  return () => {
    window.removeEventListener('resize', onChange);
    window.removeEventListener('orientationchange', onChange);
  };
}

const uprightNow = () => isUpright(window.innerWidth, window.innerHeight);

/** Is the window taller than wide? Re-renders when it turns. */
export function useUpright(): boolean {
  return useSyncExternalStore(subscribe, uprightNow, () => false);
}

/** Phone mode, held upright, not playing sideways: the turn screen is up and minigames stop. */
export function useHeldUpright(): boolean {
  const phone = useIsPhone();
  const upright = useUpright();
  const sideways = useDeviceSetting(SIDEWAYS_SETTING) === 'on';
  return phone && upright && !sideways;
}
