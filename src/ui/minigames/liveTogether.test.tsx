/**
 * Five more games with every player in them at once, as they're drawn on one
 * of several devices (88-minigames-online.md, sections 2 and 3): Leaf Raker,
 * Fallen Branch, Ember Watch, Campfire Sing-Along and Corral, with everyone
 * in the panel. On one device nothing of it shows.
 */
import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MinigameHiker } from '../../minigames/types';
import { CampfireSingAlong } from './campfireSingAlong/CampfireSingAlong';
import { Corral } from './corral/Corral';
import { EmberWatch } from './emberWatch/EmberWatch';
import { LeafRaker } from './leafRaker/LeafRaker';
import { OnlinePlay, SEE_THROUGH, type OnlinePlayContext } from './onlinePlay';
import type { PuzzleRunProps } from './puzzleProps';
import { FallenBranch } from './quick/FallenBranch';

const COLORS = ['#4a8fd8', '#d8623a', '#7fc29b', '#cda6ee'];
const NAMES = ['Ana', 'Bo', 'Cy', 'Di'];

/** `n` players share four hikers; `me` can be one more, with no hikers in it. */
function draw(Game: ComponentType<PuzzleRunProps>, n: number, me = 0): string {
  const hikers: MinigameHiker[] = NAMES.map((name, k) => ({
    id: name.toLowerCase(),
    name,
    color: COLORS[k % n]!,
    art: 'x',
  }));
  const context: OnlinePlayContext = {
    mode: 'one',
    me,
    host: me === 0,
    players: Array.from({ length: Math.max(n, me + 1) }, (_, seat) => ({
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
      <Game settings={{ tier: 3 }} hikers={hikers} seed={7} onDone={() => {}} />
    </OnlinePlay.Provider>,
  );
}
/** Who's in the panel, by their name or their token. */
const names = (html: string) =>
  NAMES.filter((n) => new RegExp(`>${n}\\b|data-token="${n}"`, 'i').test(html));
const seeThrough = (html: string) =>
  html.replaceAll('opacity="', 'opacity:').split(`opacity:${SEE_THROUGH}`).length - 1;

const GAMES: [string, ComponentType<PuzzleRunProps>][] = [
  ['Leaf Raker', LeafRaker],
  ['Fallen Branch', FallenBranch],
  ['Ember Watch', EmberWatch],
  ['Campfire Sing-Along', CampfireSingAlong],
  ['Corral', Corral],
];

describe.each(GAMES)('%s on several devices', (_, Game) => {
  it('draws for 2, 3 and 4 players, whoever’s looking, with everyone in the panel', () => {
    for (const n of [2, 3, 4])
      for (let me = 0; me < n; me++) expect(names(draw(Game, n, me))).toEqual(NAMES);
  });

  it('draws for a player with no hikers in it', () => {
    expect(names(draw(Game, 2, 2))).toEqual(NAMES);
  });
});

describe('the others', () => {
  it('Leaf Raker: a see-through raker for each', () => {
    expect([1, 2, 3, 4].map((n) => seeThrough(draw(LeafRaker, n)))).toEqual([0, 1, 2, 3]);
  });

  it('nobody’s see-through on one device', () => {
    for (const [, Game] of GAMES) expect(seeThrough(draw(Game, 1))).toBe(0);
  });
});
