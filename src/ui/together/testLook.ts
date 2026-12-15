/**
 * The test's frame (61-play-together-test.md, section 8): the game screen
 * scaled to fit the window on a computer, and the phone's controls.
 */
import { GAME } from '../../minigames/screen';
import { MOVE_STICK } from '../minigames/dodge/phoneDodge';
import type { PhoneScheme } from '../minigames/phone';
import type { StageFit } from '../stage/fitStage';
import { TOGETHER_WORDS as W } from './togetherWords';

/** On a phone: Dodge's MOVE stick (always, whatever Dodge's STICK / DRAG pick), and LEAVE. */
export const PHONE_TEST: PhoneScheme = {
  game: 'playTogether',
  left: [MOVE_STICK],
  right: [{ kind: 'button', id: 'leave', label: W.lobby.leave }],
};

/**
 * `N` opens and closes the numbers: each press, not its repeats. Not `D`,
 * which is also WASD's right (Wyatt's pick, Dec 11).
 */
export const isNumbersKey = (e: Pick<KeyboardEvent, 'key' | 'repeat'>): boolean =>
  (e.key === 'n' || e.key === 'N') && !e.repeat;

/** Where the game screen goes: its scale and offsets (the stage's size is the game's). */
export type GameFit = Pick<StageFit, 'scale' | 'left' | 'top'>;

/** The 1280 × 960 game screen, as big as fits the window, centered. */
export function fitGame(w: number, h: number): GameFit {
  if (!(w > 0) || !(h > 0)) return { scale: 1, left: 0, top: 0 };
  const scale = Math.min(w / GAME.width, h / GAME.height);
  return {
    scale,
    left: Math.round((w - GAME.width * scale) / 2),
    top: Math.round((h - GAME.height * scale) / 2),
  };
}
