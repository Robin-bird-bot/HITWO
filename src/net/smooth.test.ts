/**
 * Smoothing the other hiker (61-play-together-test.md, sections 8 and 10):
 * halfway between two places at the right time, the last place held when
 * nothing new comes, and a late `seq` dropped.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { addPlace, emptySmooth, placeAt, type Smooth } from './smooth';

const T = BALANCE.together;
const behind = T.smoothBehindMs;

const at = (s: Smooth, seq: number, x: number, y: number, when: number, moving = true) =>
  addPlace(s, { seq, x, y, moving }, when);

describe('smoothing', () => {
  it('draws 100 ms behind, halfway between two places at the right time', () => {
    expect(behind).toBe(100);
    let s = emptySmooth();
    s = at(s, 1, 0, 0, 1000);
    s = at(s, 2, 10, 20, 1100);
    expect(placeAt(s, 1150)).toEqual({ x: 5, y: 10, moving: true });
    expect(placeAt(s, 1125)).toEqual({ x: 2.5, y: 5, moving: true });
    // Right on a place's arrival (plus the delay): that place.
    expect(placeAt(s, 1100)).toMatchObject({ x: 0, y: 0 });
    expect(placeAt(s, 1200)).toMatchObject({ x: 10, y: 20 });
  });

  it('holds the last place when nothing new comes', () => {
    let s = emptySmooth();
    s = at(s, 1, 0, 0, 1000);
    s = at(s, 2, 10, 20, 1100, false);
    expect(placeAt(s, 5000)).toEqual({ x: 10, y: 20, moving: false });
    expect(placeAt(s, 1_000_000)).toEqual({ x: 10, y: 20, moving: false });
  });

  it('before the first place, shows the first; with none, nothing', () => {
    expect(placeAt(emptySmooth(), 1000)).toBeNull();
    const s = at(emptySmooth(), 4, 7, 8, 1000);
    expect(placeAt(s, 900)).toMatchObject({ x: 7, y: 8 });
    expect(placeAt(s, 1050)).toMatchObject({ x: 7, y: 8 });
  });

  it('drops a place older than the newest (a late seq), and a repeat', () => {
    let s = emptySmooth();
    s = at(s, 1, 0, 0, 1000);
    s = at(s, 3, 30, 30, 1100);
    const before = s;
    s = at(s, 2, 99, 99, 1110);
    expect(s).toBe(before);
    s = at(s, 3, 99, 99, 1120);
    expect(s).toBe(before);
    expect(placeAt(s, 2000)).toMatchObject({ x: 30, y: 30 });
  });

  it('keeps the last 10 places', () => {
    let s = emptySmooth();
    for (let i = 1; i <= 25; i++) s = at(s, i, i, i, i * 33);
    expect(s.samples).toHaveLength(T.smoothKeep);
    expect(s.samples[0]!.seq).toBe(16);
  });
});
