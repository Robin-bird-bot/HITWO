/**
 * Held upright (60-phone-controls.md, section 3): in Phone mode, while the
 * screen is taller than wide, the turn screen covers everything and a running
 * minigame stops (game speed 0) until the phone turns back.
 */
import { useSyncExternalStore } from 'react';
import { useIsPhone } from '../app/device';

/** Is a screen this size held upright (taller than wide)? */
export const isUpright = (width: number, height: number): boolean => height > width;

/** Does the game stop for the turn screen: Phone mode, held upright? */
export const stopsForTurn = (phone: boolean, width: number, height: number): boolean =>
  phone && isUpright(width, height);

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

/** Phone mode, held upright: the turn screen is up and minigames stop. */
export function useHeldUpright(): boolean {
  const phone = useIsPhone();
  const upright = useUpright();
  return phone && upright;
}
