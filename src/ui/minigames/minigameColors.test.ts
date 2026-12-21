/**
 * Hikers in their party colors in minigames (58-hikers-unlocks-and-crafters.md,
 * section 19): every path gives a hiker their spot's player color (a hike's,
 * the Gallery's from the pass, the testing tab's and `#debug-minigame`'s the
 * four defaults), and an animated one moves: once through its keys every
 * [8] s in [24] steps (76, section 4), a shine color's soft fade every [5] s,
 * the shade under reduced motion.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  DEFAULT_PLAYER_COLORS,
  PLAYER_COLORS,
  playerColor,
  type PlayerColorId,
} from '../../content/playerColors';
import {
  colorMoves,
  hikerColorAt,
  hikerColorFrames,
  inFlash,
  mixHex,
  STEP_SEC,
} from '../../minigames/hikerColor';
import { minigameHiker, spotHiker } from '../../minigames/hikers';
import { HIKER_COLORS } from '../../minigames/palette';
import { emptyPassList, makePass } from '../../store/passes';
import { passColors } from '../../store/playerColors';
import { galleryHikers } from '../gallery/gallery';
import { HikerToken } from './HikerToken';
import { StillFrame } from './StillFrame';
import { testHikers } from './testPlay';

const K = BALANCE.minigames.hikerColors;

/** A pass whose four spots are Gold, Fiery, Ruby and Purple. */
function pass() {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: '2026-12-09T10:00:00.000Z', rand: () => 0.3 },
  );
  if (!made.ok) throw new Error('no pass');
  return {
    ...made.pass,
    style: { ...made.pass.style, colors: ['gold', 'fiery', 'ruby', 'purple'] as PlayerColorId[] },
  };
}

describe('58 §19 Hikers in their party colors in minigames', () => {
  it('the Gallery’s hikers take the pass’s spot colors, in spot order', () => {
    const hikers = galleryHikers(['mom', 'finn', 'gdog'], passColors(pass()));
    expect(hikers.map((h) => h.colorId)).toEqual(['gold', 'fiery', 'ruby']);
    expect(hikers.map((h) => h.color)).toEqual(
      ['gold', 'fiery', 'ruby'].map((id) => playerColor(id).shade),
    );
    // No pass: the four default colors.
    expect(galleryHikers(['mom', 'finn']).map((h) => h.colorId)).toEqual(['orange', 'blue']);
  });

  it('the testing tab and #debug-minigame: the four default colors, in order', () => {
    const ids = ['wyatt', 'gdog', 'finn', 'mom', 'ellie', 'grandpaWink'];
    const hikers = testHikers(ids, 'empty');
    expect(hikers.slice(0, 4).map((h) => h.colorId)).toEqual([...DEFAULT_PLAYER_COLORS]);
    expect(hikers.slice(0, 4).map((h) => h.color)).toEqual([
      '#E2683C',
      '#4A8FD4',
      '#EBC04A',
      '#A06CC9',
    ]);
    // A fifth and sixth spot keep their own color.
    expect(hikers[4]!.color).toBe(HIKER_COLORS.ellie);
    expect(hikers[4]!.colorId).toBeUndefined();
    expect(spotHiker('wink', 0).colorId).toBe('orange');
  });

  it('a hike’s hiker carries their color’s shade and the color itself', () => {
    const h = minigameHiker('mom', playerColor('prismatic').shade, 'prismatic');
    expect(h.color).toBe('#B48CFF');
    expect(h.colorId).toBe('prismatic');
    expect(minigameHiker('mom').colorId).toBeUndefined();
  });

  it('a Fiery hiker’s color moves slowly; reduced motion holds the shade', () => {
    const fiery = spotHiker('finn', 0, ['fiery']);
    expect(colorMoves(fiery)).toBe(true);
    const steps = Array.from({ length: K.steps }, (_, f) => hikerColorAt(fiery, f));
    expect(new Set(steps).size).toBeGreaterThan(playerColor('fiery').keys!.length);
    // One cycle, then it repeats.
    expect(hikerColorAt(fiery, K.steps)).toBe(steps[0]);
    // Under reduced motion: the still shade, every step.
    for (const f of [0, 1, 2, 3, 17]) expect(hikerColorAt(fiery, f, true)).toBe('#F0602A');
    // A solid holds its shade.
    const pink = spotHiker('mom', 0, ['pink']);
    expect(colorMoves(pink)).toBe(false);
    expect(hikerColorAt(pink, 5)).toBe(playerColor('pink').shade);
  });

  it('a shine color: the shade, with a soft fade toward its light facet every [5] s', () => {
    const ruby = spotHiker('ellie', 0, ['ruby']);
    const every = Math.round(K.shine.everySec / STEP_SEC);
    const fade = mixHex('#d6203f', '#ffc2cc', K.shine.depth);
    expect(hikerColorAt(ruby, 0)).toBe(fade);
    expect(hikerColorAt(ruby, every)).toBe(fade);
    expect(hikerColorAt(ruby, Math.ceil(K.shine.fadeSec / STEP_SEC))).toBe('#d6203f');
    expect(inFlash(Math.ceil(K.shine.fadeSec / STEP_SEC))).toBe(false);
    // Gold fades toward its own light facet; Prismatic moves through the rainbow between.
    expect(hikerColorAt(spotHiker('mom', 0, ['gold']), 0)).toBe(
      mixHex(playerColor('gold').shade, playerColor('gold').flash!, K.shine.depth),
    );
    const prism = spotHiker('mom', 0, ['prismatic']);
    const between = [3, 4, 5, 6].map((f) => hikerColorAt(prism, f));
    expect(new Set(between).size).toBe(4);
  });

  it('tinted sprites: the steps, one per key under Lighter, only the shade under reduced motion', () => {
    const fiery = spotHiker('finn', 0, ['fiery']);
    expect(hikerColorFrames(fiery)[0]).toBe('#F0602A');
    expect(hikerColorFrames(fiery).length).toBeLessThanOrEqual(K.steps + 1);
    expect(hikerColorFrames(fiery, false, true)).toHaveLength(
      1 + new Set(playerColor('fiery').keys).size,
    );
    expect(hikerColorFrames(fiery, true)).toEqual(['#F0602A']);
    expect(hikerColorFrames(spotHiker('mom', 0, ['ruby']))).toEqual([
      '#d6203f',
      mixHex('#d6203f', '#ffc2cc', K.shine.depth),
    ]);
  });

  it('the badge in the bottom panel draws the color this frame', () => {
    const html = renderToStaticMarkup(
      createElement(HikerToken, { hiker: spotHiker('finn', 0, ['fiery']) }),
    );
    expect(html).toContain(`background:${hikerColorAt(spotHiker('finn', 0, ['fiery']), 0)}`);
  });
});

describe('76 §4 Calmer animated colors', () => {
  const everyColor = PLAYER_COLORS.filter((c) => colorMoves({ color: c.shade, colorId: c.id }));

  it('every color a game can show is in its frames, with and without Lighter', () => {
    const span = Math.round(K.shine.everySec / STEP_SEC) * K.steps;
    for (const c of everyColor) {
      const h = { color: c.shade, colorId: c.id };
      for (const light of [false, true]) {
        const frames = new Set(hikerColorFrames(h, false, light));
        for (let f = 0; f < span; f++)
          expect(frames, c.id).toContain(hikerColorAt(h, f, false, light));
      }
    }
  });

  it('one cycle every [8] s in [24] steps; neighboring steps stay close', () => {
    expect(STEP_SEC * K.steps).toBeCloseTo(K.cycleSec);
    const dist = (a: string, b: string) => {
      const n = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
      const [p, q] = [n(a), n(b)];
      return Math.max(...p.map((v, i) => Math.abs(v - q[i]!)));
    };
    // Thunderstorm used to jump from near-black to white; now no step moves more than about half that.
    const storm = { color: playerColor('thunderstorm').shade, colorId: 'thunderstorm' as const };
    for (let f = 0; f < K.steps; f++)
      expect(dist(hikerColorAt(storm, f), hikerColorAt(storm, f + 1))).toBeLessThan(128);
  });

  it('the weather colors are pulled harder toward their shade', () => {
    const weather = PLAYER_COLORS.filter((c) => c.weather).map((c) => c.id);
    expect(weather.sort()).toEqual(['heatWave', 'rain', 'snow', 'thunderstorm', 'wind']);
    const storm = { color: playerColor('thunderstorm').shade, colorId: 'thunderstorm' as const };
    // Thunderstorm's white key, at its step under Lighter: 40% of the way to the shade.
    const keys = playerColor('thunderstorm').keys!;
    const at = keys.indexOf('#ffffff');
    const step = Math.ceil((at * K.steps) / keys.length);
    expect(hikerColorAt(storm, step, false, true)).toBe(
      mixHex('#ffffff', playerColor('thunderstorm').shade, K.pull.weather),
    );
  });

  it('a still frame holds the shade', () => {
    const fiery = spotHiker('finn', 0, ['fiery']);
    const html = renderToStaticMarkup(
      createElement(StillFrame, null, createElement(HikerToken, { hiker: fiery })),
    );
    expect(html).toContain(`background:${fiery.color}`);
  });
});
