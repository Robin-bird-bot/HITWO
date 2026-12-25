/**
 * The games with one world for everyone, as they're drawn on one of several
 * devices (88-minigames-online.md, section 3): Berry Patch, Cocoa Counter,
 * Floor Is Lava, Spooky Ghost! and the two stations, with this player's own on top. On one
 * device nothing of it shows.
 */
import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MinigameHiker, MinigameSettings } from '../../minigames/types';
import type { MgFrame } from '../../net/mg';
import { AbandonedStation } from './abandonedStation/AbandonedStation';
import { BerryPatch } from './berryPatch/BerryPatch';
import { CocoaCounter } from './cocoaCounter/CocoaCounter';
import { CreepyStation } from './creepyStation/CreepyStation';
import { FloorIsLava } from './floorIsLava/FloorIsLava';
import { OnlinePlay, SEE_THROUGH, type OnlinePlayContext } from './onlinePlay';
import type { PuzzleRunProps } from './puzzleProps';
import { SpookyGhost } from './spookyGhost/SpookyGhost';

const COLORS = ['#4a8fd8', '#d8623a', '#7fc29b', '#cda6ee'];
const NAMES = ['Ana', 'Bo', 'Cy', 'Di'];
/** Four hikers, dealt round `n` players, in their players' colors. */
const people = (n: number): MinigameHiker[] =>
  NAMES.map((name, k) => ({ id: name.toLowerCase(), name, color: COLORS[k % n]!, art: 'x' }));

function draw(
  Game: ComponentType<PuzzleRunProps>,
  n: number,
  {
    me = 0,
    settings = {},
    roles,
  }: { me?: number; settings?: Partial<MinigameSettings>; roles?: MgFrame['roles'] } = {},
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
    ...(roles ? { roles } : {}),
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
const seen = (html: string) =>
  html.replaceAll('opacity="', 'opacity:').split(`opacity:${SEE_THROUGH}`).length - 1;

const GAMES: [string, ComponentType<PuzzleRunProps>][] = [
  ['Berry Patch', BerryPatch],
  ['Cocoa Counter', CocoaCounter],
  ['Floor Is Lava', FloorIsLava],
  ['Spooky Ghost!', SpookyGhost],
  ['Bountiful Ranger Station', AbandonedStation],
  ['Abandoned Ranger Station', CreepyStation],
];

describe.each(GAMES)('%s on several devices', (_, Game) => {
  it('draws for 2, 3 and 4 players, whoever’s looking, one who only looks on too', () => {
    for (const n of [2, 3, 4])
      for (let me = 0; me <= n; me++) expect(draw(Game, n, { me }).length).toBeGreaterThan(2000);
  });
});

describe('the stations', () => {
  it('Bountiful: a see-through hiker for each of the others', () => {
    expect([1, 2, 3, 4].map((n) => seen(draw(AbandonedStation, n)))).toEqual([0, 1, 2, 3]);
  });

  it('Abandoned: everyone in the station, each seeing the others see-through', () => {
    for (const n of [1, 2, 3, 4])
      for (let me = 0; me < n; me++) {
        const html = draw(CreepyStation, n, { me });
        expect(html).not.toContain('data-cameras');
        expect(seen(html)).toBe(n - 1);
      }
  });

  it('Abandoned: the one on the cameras has them, with the honey’s and the sound’s buttons', () => {
    for (const n of [2, 3, 4]) {
      const on = n - 1;
      const roles = { [on]: 'cameras' as const };
      const each = Array.from({ length: n }, (_, me) => draw(CreepyStation, n, { me, roles }));
      expect(each.map((html) => html.includes('data-cameras'))).toEqual(
        each.map((_, me) => me === on),
      );
      expect(each[on]).toContain('data-honey-button');
      expect(each[on]).toContain('data-sound-button');
      expect(each[on]).toContain('S: SOUND');
      // Their own hikers are on the cameras too; the rest see one another.
      expect(each[on]!.split('>CAMERAS<')).toHaveLength(n === 2 ? 3 : 2);
      expect(seen(each[0]!)).toBe(n - 2);
      // Someone who only looks on has no buttons.
      const looking = draw(CreepyStation, n, { me: n, roles });
      expect(looking).toContain('data-cameras');
      expect(looking).not.toContain('data-honey-button');
      expect(looking).not.toContain('data-sound-button');
    }
  });
});

describe('the others', () => {
  it('Berry Patch and Floor Is Lava: one see-through hiker for each', () => {
    for (const Game of [BerryPatch, FloorIsLava])
      expect([1, 2, 3, 4].map((n) => seen(draw(Game, n)))).toEqual([0, 1, 2, 3]);
  });

  it('Cocoa Counter: a see-through hiker and tray for each', () => {
    const one = seen(draw(CocoaCounter, 1));
    const each = seen(draw(CocoaCounter, 2)) - one;
    expect(one).toBe(0);
    expect(each).toBeGreaterThan(0);
    expect(seen(draw(CocoaCounter, 4))).toBe(3 * each);
  });

  it('Spooky Ghost!: each player’s own sanity bar, by name', () => {
    expect(draw(SpookyGhost, 1)).not.toContain('’S SANITY');
    for (let me = 0; me < 3; me++) {
      const html = draw(SpookyGhost, 3, { me });
      expect(html).toContain(`P${me}’S SANITY`);
    }
  });
});
