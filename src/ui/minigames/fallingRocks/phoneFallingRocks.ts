/**
 * Falling Rocks on a phone (60-phone-controls.md, section 8): WALK: BUTTONS ·
 * STICK (64-touch-reworks.md, section 10). BUTTONS, the default, is exactly
 * Rafting's and Pile Dive's: a tall `◀ BACK UP` in the left strip (it holds
 * ←) and `WALK ▶` in the right (it holds →). STICK is today's WALK stick,
 * left and right only (it holds → and ←: walk and back up). The game itself
 * takes no finger. Its hint names no key, so it keeps its words, moved to
 * the left strip.
 *
 * Both held, the newer one walks; letting one go keeps the other walking
 * (`heldWays`: today a release of either stopped the hiker, on a computer
 * too).
 */
import type { PhoneScheme } from '../phone/scheme';

export const FALLING_ROCKS_PHONE: PhoneScheme = {
  game: 'fallingRocks',
  left: [
    {
      kind: 'button',
      id: 'backUp',
      label: '◀︎ BACK UP',
      size: 'tall',
      key: 'ArrowLeft',
      when: 'buttons',
    },
    { kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'x', when: 'stick' },
  ],
  right: [
    {
      kind: 'button',
      id: 'walkOn',
      label: 'WALK ▶︎',
      size: 'tall',
      key: 'ArrowRight',
      when: 'buttons',
    },
  ],
};

/** The ways held now (← −1, → 1), oldest first: the newest walks. */
export type HeldWays = readonly (-1 | 1)[];

/** A way's key goes down (a repeat changes nothing). */
export const pressWay = (held: HeldWays, way: -1 | 1): HeldWays =>
  held.includes(way) ? held : [...held.filter((w) => w !== way), way];

/** A way's key comes up: the other, if still held, walks on. */
export const releaseWay = (held: HeldWays, way: -1 | 1): HeldWays =>
  held.includes(way) ? held.filter((w) => w !== way) : held;

/** The way the hiker walks: the newest held, or none. */
export const wayOf = (held: HeldWays): -1 | 0 | 1 => held[held.length - 1] ?? 0;
