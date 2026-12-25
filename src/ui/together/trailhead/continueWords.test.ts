/** Continue a Hike's words, as 93-game-text.md has them. */
import { describe, expect, it } from 'vitest';
import gameText from '../../../../docs/design/93-game-text.md?raw';
import { savedHikeOf, type SavedHike } from '../../../net/continueHike';
import { game } from '../../../engine/online/testing';
import { DEFAULT_SETUP, newSettings, type BoardSave } from '../../../net/roomSettings';
import {
  continueKicker,
  lastPlayed,
  lengthBox,
  mapCorner,
  ONLY_ONLINE,
  onlyTheirs,
  pickedNew,
  pickedSaved,
  saveLine,
  saveTags,
  tooMany,
  whereLine,
  yoursWith,
} from './continueWords';
import { boardLines } from './trailheadWords';

const TEXT = gameText.replace(/'/g, '’');
const n = (s: string) => s as unknown as number;
const save: SavedHike = {
  ...savedHikeOf(game([0, 0, 1, 2]), 0, '2026-12-24T12:00:00')!,
  level: 'hard',
  day: 4,
  phase: 'afternoon',
  biome: 'borealForest',
  at: { n: 2, of: 3 },
  length: 'full',
  biomes: 3,
};
const boardSave = (by: BoardSave['by']): BoardSave => ({ ...save, by });

describe('Continue a Hike', () => {
  it('the lines with names and numbers are the game text’s', () => {
    for (const line of [
      onlyTheirs('{HOST}'),
      ONLY_ONLINE,
      pickedNew('{HOST}'),
      tooMany('{NAME}', n('{N}')),
    ]) {
      expect(TEXT).toContain(line);
    }
    expect(continueKicker('{CODE}', '{HOST}', 1).replace('SLOT 2', 'SLOT {N}')).toBe(
      'ONLINE · ROOM {CODE} · {HOST}’S SLOT {N} · CONTINUING',
    );
    expect(yoursWith('{HOST}', 1).replace('Slot 2', 'Slot {N}')).toBe(
      'You have an online hike with {HOST} in your **Slot {N}**. To play it, host a room and pick it here.',
    );
    expect(TEXT).toContain(yoursWith('{HOST}', 1).replace('Slot 2', 'Slot {N}'));
    expect(pickedSaved('Wyatt', 'hard', 4)).toBe('WYATT PICKED A SAVED HIKE · HARD · DAY 4');
  });

  it('a save’s button and pane', () => {
    expect(saveLine(save)).toBe('HARD · DAY 4 · AFTERNOON');
    expect(lastPlayed(save)).toBe('SLOT 1 · LAST PLAYED DEC 24');
    expect(lastPlayed({ slot: 1, played: null })).toBe('SLOT 2');
    expect(whereLine(save)).toBe('Day 4, Afternoon, in the Boreal Forest (biome 2 of 3).');
    expect(mapCorner(save)).toBe('BOREAL FOREST · BIOME 2');
    expect(lengthBox(save)).toEqual({ value: 'Full', note: '3 biomes' });
    expect(lengthBox({ ...save, length: 'normal', biomes: 2 })).toEqual({
      value: 'Normal',
      note: '2 biomes',
    });
  });

  it('Black Diamond is in areas', () => {
    const bd = {
      ...save,
      level: 'blackDiamond' as const,
      biome: 'nightmareLands' as const,
      at: { n: 2, of: 3, area: true as const },
    };
    expect(whereLine(bd)).toBe('Day 4, Afternoon, in The Embers, area 2 of 3.');
    expect(lengthBox(bd)).toEqual({ value: 'One biome', note: '3 areas' });
    expect(mapCorner(bd)).toBe('NIGHTMARE LANDS · AREA 2');
    // Past the summit there's nothing to count to.
    expect(whereLine({ ...bd, at: null })).toBe('Day 4, Afternoon, in the Nightmare Lands.');
  });

  it('the tags: who isn’t here, who plays for them, and too many', () => {
    expect(saveTags(boardSave([0, 1, null]), ['Ana', 'Bo'])).toEqual(['CY ISN’T HERE']);
    expect(saveTags(boardSave([0, 1, 2]), ['Ana', 'Mom', 'Cy'])).toEqual(['MOM PLAYS FOR BO']);
    expect(saveTags(boardSave([0, 1, 2]), ['Ana', 'Bo', 'Cy'])).toEqual([]);
    expect(saveTags(boardSave(null), ['A', 'B', 'C', 'D'])).toEqual(['FOR 3 PLAYERS · 4 ARE HERE']);
  });

  it('the board’s label in the clearing', () => {
    const board = {
      ...newSettings(DEFAULT_SETUP, 2),
      saves: [boardSave([0, 1, null])],
      resume: 0,
    };
    expect(boardLines(board, ['Wyatt', 'Mom'])).toEqual([
      'CONTINUING',
      'HARD · DAY 4',
      'WYATT 2 · MOM 1 · CY 1',
    ]);
    expect(boardLines(board, ['Wyatt'])[2]).toBe('WAITING FOR PLAYERS');
  });
});
