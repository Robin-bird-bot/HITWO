/**
 * Floor Is Lava on a phone (60-phone-controls.md, sections 8 and 8.7; mock-up
 * phone-lava.png): the RUN stick (left and right: it holds ← and →), JUMP
 * (Space), and from Tier II a tap on the game throws a rock there at once.
 */
import type { PhoneScheme } from '../phone/scheme';

export const FLOOR_IS_LAVA_PHONE: PhoneScheme = {
  game: 'floorIsLava',
  left: [{ kind: 'stick', id: 'run', label: 'RUN', keys: true, mode: 'x' }],
  right: [{ kind: 'button', id: 'jump', label: 'JUMP', size: 'jump', key: ' ' }],
  onGame: [{ gesture: 'tap', does: 'throw a rock there (from Tier II)' }],
};

/** The hint on a phone (the game text's); Tier I has no rocks (Claude's call). */
export const FLOOR_IS_LAVA_HINT = {
  rocks: 'STICK RUNS · JUMP · TAP TO THROW A ROCK',
  noRocks: 'STICK RUNS · JUMP · REACH THE RIM BEFORE THE LAVA CATCHES YOU',
} as const;
