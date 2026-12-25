/** Whose game the host's bot finishes (88-minigames-online.md, section 1). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { passFailResult } from '../../../minigames/lineup';
import { newFrame, type MgFrame } from '../../../net/mg';
import { goneSeats, lateTurn } from './late';

const LATE = BALANCE.online.minigames.lateSec * 1000;
const ok = passFailResult(['ash'], () => true);
const frame = (...results: MgFrame['results']): MgFrame => ({
  ...newFrame('L:bee-attack:4', 'each'),
  turns: [
    { seat: 0, hikers: ['ash'] },
    { seat: 1, hikers: ['cedar'] },
    { seat: 2, hikers: ['dot'] },
  ],
  results,
});

describe('a result that hasn’t come', () => {
  it('waits [10] s after the first one is in, then the bot plays the next', () => {
    const clock = { goneAt: {}, firstAt: 1000 };
    expect(lateTurn(frame(ok, null, ok), clock, 1000 + LATE - 1)).toBe(-1);
    expect(lateTurn(frame(ok, null, ok), clock, 1000 + LATE)).toBe(1);
    expect(lateTurn(frame(ok, ok, ok), clock, 1000 + LATE)).toBe(-1);
  });

  it('or after a player has gone, only theirs', () => {
    const clock = { goneAt: { 2: 500 }, firstAt: null };
    expect(goneSeats(clock, 500 + LATE - 1)).toEqual([]);
    expect(lateTurn(frame(null, null, null), clock, 500 + LATE - 1)).toBe(-1);
    expect(goneSeats(clock, 500 + LATE)).toEqual([2]);
    expect(lateTurn(frame(null, null, null), clock, 500 + LATE)).toBe(2);
  });

  it('never plays for the host, nor before it has started', () => {
    const clock = { goneAt: {}, firstAt: 0 };
    expect(lateTurn(frame(null, ok, ok), clock, LATE * 5)).toBe(-1);
    expect(lateTurn({ ...frame(null), turns: null }, clock, LATE * 5)).toBe(-1);
  });
});
