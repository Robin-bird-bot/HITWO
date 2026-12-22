/**
 * The trail log for Dec 21's steps (77-game-text.md): We’ll Split It's own
 * lines in place of the plain stat lines, and the save's points-back line.
 */
import { describe, expect, it } from 'vitest';
import { makeItem } from '../../engine/items/make';
import { hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { GameState } from '../../engine/types';
import { DEC21 } from '../../content/trails/treesDec21';
import { describeLog } from './describeLog';

const texts = (s: GameState) => describeLog(s, 50).map((l) => l.text);

describe('77: Showqueen Gdog’s lines', () => {
  it('a shared bite is one line, with no second stat line for it', () => {
    const s = trailGame([['showqueenGdog', 'showqueenGdog-chef'], 'mom']);
    for (let i = 0; i < 2; i++) learnStep(s, hiker(s, 'showqueenGdog'), DEC21.splitIt);
    for (const id of ['showqueenGdog', 'mom']) place(s, id, 'L', { appetite: 4, energy: 6 });
    const item = makeItem(s, 'trailMix', { quality: 3 });
    hiker(s, 'showqueenGdog').inventory.bag.push(item);
    const after = run(s, { type: 'eat', hikerId: 'showqueenGdog', itemUid: item.uid });
    const lines = texts(after);
    expect(lines).toContain('Showqueen Gdog shared a bite with Mom: +1 Appetite.');
    expect(lines.filter((l) => l.startsWith('Mom'))).toEqual([]);
    expect(lines.some((l) => l.startsWith('We’ll Split It:'))).toBe(false);
  });

  it('Table Dancer names its step, in one line for everyone it lifted', () => {
    const s = trailGame([['showqueenGdog', 'showqueenGdog-entertainer'], 'mom']);
    for (const id of ['showqueenGdog', 'mom']) place(s, id, 'L', { morale: 3, energy: 4 });
    const item = makeItem(s, 'citroDrink', { quality: 3 });
    hiker(s, 'showqueenGdog').inventory.bag.push(item);
    const after = run(s, { type: 'eat', hikerId: 'showqueenGdog', itemUid: item.uid });
    expect(texts(after)).toContain('Table Dancer: +2 Morale for Showqueen Gdog and Mom.');
    expect(texts(after).filter((l) => l.includes('Morale')).length).toBe(1);
  });
});
