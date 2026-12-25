/** Supply Line on a phone (89-co-op-games.md, section 6.4): big buttons, for that player's directions only. They hold the arrows. */
import { waysFor } from '../../../../minigames/coopGames/supplyLine/logic';
import type { Way } from '../../../../minigames/coopGames/walk';
import type { ButtonControl, PhoneScheme } from '../../phone/scheme';

const BUTTONS: Readonly<Record<Way, Omit<ButtonControl, 'size'>>> = {
  0: { kind: 'button', id: 'up', label: '▲ UP', key: 'ArrowUp' },
  1: { kind: 'button', id: 'right', label: 'RIGHT ▶\uFE0E', key: 'ArrowRight' },
  2: { kind: 'button', id: 'down', label: '▼ DOWN', key: 'ArrowDown' },
  3: { kind: 'button', id: 'left', label: '◀\uFE0E LEFT', key: 'ArrowLeft' },
};
export const buttonOf = (way: Way): string => BUTTONS[way].id;

const JOB: Readonly<Record<string, string>> = {
  '0,2': 'UP AND DOWN',
  '3,1': 'LEFT AND RIGHT',
  '0': 'UP',
  '1': 'RIGHT',
  '2': 'DOWN',
  '3': 'LEFT',
};
/** What a player steers, for the names along the bottom. */
export const jobName = (players: number, place: number): string =>
  JOB[waysFor(players, place).join()] ?? '';

const row = (ways: readonly Way[], size: ButtonControl['size']) =>
  ways.map((w) => ({ ...BUTTONS[w], size }));

/** The first job's: up and down. */
export const SUPPLY_PHONE: PhoneScheme = {
  game: 'supplyLine',
  left: [],
  right: row([0, 2], 'catch'),
  hint: 'YOU STEER UP AND DOWN · HOLD TO SPEED UP',
};
const only = (way: Way, word: string): PhoneScheme => ({
  ...SUPPLY_PHONE,
  right: row([way], 'tall'),
  hint: `YOU STEER ${word} · HOLD TO SPEED UP`,
});

/** One for each job (`waysFor`), by its ways. */
export const SUPPLY_PHONES: Readonly<Record<string, PhoneScheme>> = {
  '0,2': SUPPLY_PHONE,
  '3,1': {
    ...SUPPLY_PHONE,
    left: row([3], 'tall'),
    right: row([1], 'tall'),
    hint: 'YOU STEER LEFT AND RIGHT · HOLD TO SPEED UP',
  },
  '0': only(0, 'UP'),
  '1': only(1, 'RIGHT'),
  '2': only(2, 'DOWN'),
  '3': only(3, 'LEFT'),
};
