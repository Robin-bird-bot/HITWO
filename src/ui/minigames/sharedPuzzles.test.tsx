/** The puzzles everyone plays on one board, as each device draws them at the start (88-minigames-online.md, section 6). */
import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MinigameSettings } from '../../minigames/types';
import { CrackedPots } from './crackedPots/CrackedPots';
import { FindObject } from './findObject/FindObject';
import { LeafSearch } from './leafSearch/LeafSearch';
import { MemoryPuzzle } from './memory/MemoryPuzzle';
import { Minefield } from './minefield/Minefield';
import { OnlinePlay, type OnlinePlayContext } from './onlinePlay';
import { PackItUp } from './packItUp/PackItUp';
import { PicturePuzzle } from './picturePuzzle/PicturePuzzle';
import type { PuzzleRunProps } from './puzzleProps';
import { SunSpark } from './sunSpark/SunSpark';
import { TumbleBox } from './tumbleBox/TumbleBox';
import { WaterFilter } from './waterFilter/WaterFilter';
import { Safari } from './quick/Safari';
import { RememberPath } from './rememberPath/RememberPath';
import { FakeSigns } from './signsTrails/FakeSigns';
import { TrailMap } from './trailMap/TrailMap';

const HIKERS = [
  { id: 'wyatt', name: 'Wyatt', color: '#d8623a' },
  { id: 'finn', name: 'Finn', color: '#4a8fd8' },
  { id: 'ellie', name: 'Ellie', color: '#4a8fd8' },
].map((h) => ({ ...h, art: h.id }));
const play = (me: number): OnlinePlayContext => ({
  mode: 'one',
  me,
  host: me === 0,
  players: [
    { seat: 0, name: 'Wyatt', color: '#d8623a', hikers: ['wyatt'] },
    { seat: 1, name: 'Mom', color: '#4a8fd8', hikers: ['finn', 'ellie'] },
  ],
  plays: (id) => (id === 'wyatt') === (me === 0),
  gone: [],
  late: false,
  runsAt: 0,
  send() {},
  hear: () => () => {},
  up() {},
});
const GAMES: [string, ComponentType<PuzzleRunProps>, MinigameSettings][] = [
  ['minefield', Minefield, {}],
  ['safari', Safari, {}],
  ['memory', MemoryPuzzle, {}],
  ['findObject', FindObject, {}],
  ['findObject (Fossil Dig)', FindObject, { skin: 'fossils' }],
  ['leafSearch', LeafSearch, {}],
  ['leafSearch (Beach Glass)', LeafSearch, { skin: 'beachGlass' }],
  ['rememberPath', RememberPath, {}],
  ['picturePuzzle', PicturePuzzle, {}],
  ['crackedPots', CrackedPots, {}],
  ['packItUp', PackItUp, {}],
  ['sunSpark', SunSpark, {}],
  ['tumbleBox', TumbleBox, {}],
  ['waterFilter', WaterFilter, {}],
];

describe('a puzzle on every screen', () => {
  for (const [name, Game, more] of GAMES) {
    it(`${name}: both players start with the same picture`, () => {
      const html = (me: number | null) =>
        renderToStaticMarkup(
          <OnlinePlay.Provider value={me === null ? null : play(me)}>
            <Game settings={{ tier: 'II', ...more }} hikers={HIKERS} seed={7} onDone={() => {}} />
          </OnlinePlay.Provider>,
          // (Whose turn it is says YOUR on their own device.)
        ).replace(/(YOUR|Wyatt’S|Mom’S) TURN/, 'A TURN');
      const mine = html(0);
      expect(mine.length).toBeGreaterThan(500);
      expect(html(1)).toBe(mine);
      // One device still draws it as it did.
      expect(html(null).length).toBeGreaterThan(500);
    });
  }
});

describe('a puzzle with something of each player’s own', () => {
  const html = (Game: ComponentType<PuzzleRunProps>, me: number | null) =>
    renderToStaticMarkup(
      <OnlinePlay.Provider value={me === null ? null : play(me)}>
        <Game settings={{ tier: 'II' }} hikers={HIKERS} seed={7} onDone={() => {}} />
      </OnlinePlay.Provider>,
    );

  it('trailMap: the same board, and whoever isn’t up is told who is', () => {
    const [up, watching] = [html(TrailMap, 0), html(TrailMap, 1)];
    expect(up).not.toContain('IS PLAYING');
    expect(watching).toContain('WYATT IS PLAYING');
    const board = (h: string) => h.slice(h.indexOf('EXIT</span>'));
    expect(board(up).length).toBeGreaterThan(500);
    expect(board(watching)).toBe(board(up));
  });

  it('fakeSigns: each player reads their own rule, and only that the other has one', () => {
    const rules = (h: string) => [...h.matchAll(/IF [^<]+\./g)].map((m) => m[0]);
    const [mine, theirs] = [html(FakeSigns, 0), html(FakeSigns, 1)];
    expect(rules(mine)).toHaveLength(1);
    expect(rules(theirs)).toHaveLength(1);
    expect(rules(mine)).not.toEqual(rules(theirs));
    expect(mine).toMatch(/MOM<\/span>.*RULE (<!-- -->)?2/);
    expect(theirs).toMatch(/WYATT<\/span>.*RULE (<!-- -->)?1/);
    // One device has the one rule, as it did.
    expect(rules(html(FakeSigns, null))).toHaveLength(1);
  });
});
