/**
 * The pop-up's switch in Phone mode (60-phone-controls.md, section 7): the
 * pick is remembered per game on this browser (`hitwo.controls.<gameId>`),
 * and the game reads it with `usePhoneChoice(gameId)`. A game without a
 * switch reads ''.
 */
import { POPUPS } from '../../../minigames/popups';
import { deviceSetting, useDeviceSetting, type DeviceSetting } from '../../app/deviceSetting';

/** The switch's picks for a game (the first is the default), or none. */
export function picksOf(gameId: string): readonly string[] {
  return POPUPS[gameId]?.phoneSwitch?.picks.map((p) => p.id) ?? [];
}

const settings = new Map<string, DeviceSetting<string>>();
const NONE = deviceSetting<string>('hitwo.controls', [''], '');

/** The game's remembered pick, as a browser setting (null for a game without a switch). */
export function phoneChoiceSetting(gameId: string): DeviceSetting<string> | null {
  const picks = picksOf(gameId);
  if (!picks.length) return null;
  let s = settings.get(gameId);
  if (!s) {
    s = deviceSetting(`hitwo.controls.${gameId}`, picks, picks[0]!);
    settings.set(gameId, s);
  }
  return s;
}

/** The game's pick now ('' without a switch), and a way to change it. */
export function usePhoneChoice(gameId: string): readonly [string, (pick: string) => void] {
  const setting = phoneChoiceSetting(gameId);
  const pick = useDeviceSetting(setting ?? NONE);
  return [pick, (next: string) => setting?.set(next)] as const;
}
