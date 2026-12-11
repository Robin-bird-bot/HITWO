/**
 * Room codes (61-play-together-test.md, sections 3 and 10): a listed word
 * and a number in range; every way of typing one reads back the same; bad
 * ones don't read; the PeerJS id and the channel's name.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import {
  channelOf,
  formatRoomCode,
  makeRoomCode,
  peerIdOf,
  readRoomCode,
  ROOM_WORDS,
  type RoomCode,
} from './roomCode';

const C = BALANCE.together.code;

/** A seeded stream of numbers in [0, 1). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('the words', () => {
  it('are the listed 48, each 3–6 capital letters, none twice', () => {
    expect(ROOM_WORDS).toHaveLength(C.words);
    expect(new Set(ROOM_WORDS).size).toBe(ROOM_WORDS.length);
    for (const w of ROOM_WORDS) expect(w).toMatch(/^[A-Z]{3,6}$/);
  });
});

describe('making a code', () => {
  it('is a listed word and a number in range', () => {
    const random = seeded(7);
    for (let i = 0; i < 500; i++) {
      const c = makeRoomCode(random);
      expect(ROOM_WORDS).toContain(c.word);
      expect(Number.isInteger(c.n)).toBe(true);
      expect(c.n).toBeGreaterThanOrEqual(C.min);
      expect(c.n).toBeLessThanOrEqual(C.max);
    }
  });

  it('reaches both ends of the list and the range', () => {
    expect(makeRoomCode(() => 0)).toEqual({ word: 'ACORN', n: C.min });
    expect(makeRoomCode(() => 0.999999999)).toEqual({ word: 'MEADOW', n: C.max });
  });

  it('is shown as the word, a space and the number', () => {
    expect(formatRoomCode({ word: 'MAPLE', n: 42 })).toBe('MAPLE 42');
  });
});

describe('reading what someone typed', () => {
  const maple42: RoomCode = { word: 'MAPLE', n: 42 };

  it('ignores case, spaces and dashes', () => {
    for (const typed of [
      'maple42',
      'Maple 42',
      'MAPLE-42',
      'MAPLE 42',
      '  maple   42 ',
      'mAplE--42',
      'maple - 4 2',
    ]) {
      expect(readRoomCode(typed), typed).toEqual(maple42);
    }
  });

  it('reads every code back the same', () => {
    for (const word of ROOM_WORDS) {
      for (const n of [C.min, 42, C.max]) {
        const c = { word, n };
        expect(readRoomCode(formatRoomCode(c))).toEqual(c);
        expect(readRoomCode(`${word.toLowerCase()}-${n}`)).toEqual(c);
      }
    }
  });

  it("doesn't read a word not on the list, no number, or a number out of range", () => {
    for (const typed of [
      '',
      'PLUM 42',
      'MAPLE',
      '42',
      'MAPLE 4',
      `MAPLE ${C.min - 1}`,
      `MAPLE ${C.max + 1}`,
      'MAPLE 42X',
      'MAPLE.42',
      'MAPLE_42',
      '42 MAPLE',
      'MAPLE 4.2',
    ]) {
      expect(readRoomCode(typed), typed).toBeNull();
    }
  });
});

describe('ids', () => {
  it('names the PeerJS id and the channel from the code, in lowercase', () => {
    expect(peerIdOf({ word: 'MAPLE', n: 42 })).toBe('hitwo-maple42');
    expect(channelOf({ word: 'MAPLE', n: 42 })).toBe('hitwo-room-maple42');
    expect(peerIdOf({ word: 'SPRUCE', n: 10 })).toBe('hitwo-spruce10');
  });
});
