/**
 * Five live games as they're drawn on one of several devices
 * (88-minigames-online.md, section 2): Trail Blocks, Train!, Rafting,
 * Line-Off and Camp Cleanup, with this player's own on top and everyone in
 * the panel. On one device nothing of it shows.
 */
import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MinigameHiker, MinigameSettings } from '../../../minigames/types';
import { CampCleanup } from '../campCleanup/CampCleanup';
import { LineOff } from '../lineOff/LineOff';
import { OnlinePlay, SEE_THROUGH, type OnlinePlayContext } from '../onlinePlay';
import type { PuzzleRunProps } from '../puzzleProps';
import { TrailBlocks } from '../trailBlocks/TrailBlocks';
import { Rafting } from './Rafting';
import { Train } from './Train';

const COLORS = ['#4a8fd8', '#d8623a', '#7fc29b', '#cda6ee'];
const NAMES = ['Ana', 'Bo', 'Cy', 'Di'];
/** Four hikers, dealt round `n` players, in their players' colors. */
const people = (n: number): MinigameHiker[] =>
  NAMES.map((name, k) => ({ id: name.toLowerCase(), name, color: COLORS[k % n]!, art: 'x' }));

function draw(
  Game: ComponentType<PuzzleRunProps>,
  n: number,
  { me = 0, settings = {} }: { me?: number; settings?: Partial<MinigameSettings> } = {},
): string {
  const hikers = people(n);
  const context: OnlinePlayContext = {
    mode: 'one',
    me,
    host: me === 0,
    players: Array.from({ length: n }, (_, seat) => ({
      seat,
      name: `P${seat}`,
      color: COLORS[seat]!,
      hikers: hikers.filter((_, k) => k % n === seat).map((h) => h.id),
    })),
    plays: (id) => hikers.findIndex((h) => h.id === id) % n === me,
    gone: [],
    late: false,
    runsAt: 0,
    send() {},
    hear: () => () => {},
    up() {},
  };
  return renderToStaticMarkup(
    <OnlinePlay.Provider value={n > 1 ? context : null}>
      <Game settings={{ tier: 2, ...settings }} hikers={hikers} seed={7} onDone={() => {}} />
    </OnlinePlay.Provider>,
  );
}
const count = (html: string, what: string) => html.split(what).length - 1;
/** Who's in the panel, by their name or their token. */
const names = (html: string) =>
  NAMES.filter((n) => new RegExp(`>${n}\\b|data-token="${n}"`, 'i').test(html));

const GAMES: [string, ComponentType<PuzzleRunProps>][] = [
  ['Trail Blocks', TrailBlocks],
  ['Train!', Train],
  ['Rafting', Rafting],
  ['Line-Off', LineOff],
  ['Camp Cleanup', CampCleanup],
];

describe.each(GAMES)('%s on several devices', (_, Game) => {
  it('draws for 2, 3 and 4 players, whoever’s looking, with everyone in the panel', () => {
    for (const n of [2, 3, 4])
      for (let me = 0; me < n; me++) expect(names(draw(Game, n, { me }))).toEqual(NAMES);
  });
});

describe('the others', () => {
  it('Trail Blocks: a small live board for each, framed in their color', () => {
    expect(count(draw(TrailBlocks, 1), 'scale(')).toBe(0);
    for (const n of [2, 3, 4]) {
      const html = draw(TrailBlocks, n);
      expect(count(html, 'transform:scale(')).toBe(n - 1);
      for (const c of COLORS.slice(1, n)) expect(html).toContain(`outline-color:${c}`);
    }
  });

  it('Train!, Line-Off and Camp Cleanup: one see-through runner or line for each', () => {
    for (const Game of [Train, LineOff, CampCleanup]) {
      const seen = (n: number) =>
        count(draw(Game, n).replaceAll('opacity="', 'opacity:'), `opacity:${SEE_THROUGH}`);
      expect([1, 2, 3, 4].map(seen)).toEqual([0, 1, 2, 3]);
    }
  });
});
