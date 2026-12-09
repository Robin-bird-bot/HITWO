/**
 * Hikers in their party colors in minigames (58-hikers-unlocks-and-crafters.md,
 * section 19): every path gives a hiker their spot's player color (a hike's,
 * the Gallery's from the pass, the testing tab's and `#debug-minigame`'s the
 * four defaults), and an animated one moves: keyframes [6] times a second,
 * a shine color's light facet every [2.6] s, the shade under reduced motion.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { DEFAULT_PLAYER_COLORS, playerColor, type PlayerColorId } from '../../content/playerColors';
import { colorMoves, hikerColorAt, hikerColorFrames, inFlash } from '../../minigames/hikerColor';
import { minigameHiker, spotHiker } from '../../minigames/hikers';
import { HIKER_COLORS } from '../../minigames/palette';
import { emptyPassList, makePass } from '../../store/passes';
import { passColors } from '../../store/playerColors';
import { galleryHikers } from '../gallery/gallery';
import { HikerToken } from './HikerToken';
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

  it('a Fiery hiker’s color changes between frames; reduced motion holds the shade', () => {
    const fiery = spotHiker('finn', 0, ['fiery']);
    expect(colorMoves(fiery)).toBe(true);
    const frames = [0, 1, 2, 3].map((f) => hikerColorAt(fiery, f));
    expect(new Set(frames).size).toBeGreaterThan(1);
    expect(frames).toEqual(playerColor('fiery').keys!.slice(0, 4));
    // Under reduced motion: the still shade, every frame.
    for (const f of [0, 1, 2, 3, 17]) expect(hikerColorAt(fiery, f, true)).toBe('#F0602A');
    // A solid holds its shade.
    const pink = spotHiker('mom', 0, ['pink']);
    expect(colorMoves(pink)).toBe(false);
    expect(hikerColorAt(pink, 5)).toBe(playerColor('pink').shade);
  });

  it('a shine color: the shade, with a flash of its light facet every [2.6] s', () => {
    const ruby = spotHiker('ellie', 0, ['ruby']);
    const every = Math.round(K.flashEverySec * K.keysPerSec);
    expect(hikerColorAt(ruby, 0)).toBe('#ffc2cc');
    expect(hikerColorAt(ruby, K.flashFrames)).toBe(playerColor('ruby').shade);
    expect(hikerColorAt(ruby, every)).toBe('#ffc2cc');
    expect(inFlash(K.flashFrames)).toBe(false);
    // Gold flashes its own light facet; Prismatic steps the rainbow between flashes.
    expect(hikerColorAt(spotHiker('mom', 0, ['gold']), 0)).toBe(playerColor('gold').flash);
    const prism = spotHiker('mom', 0, ['prismatic']);
    const between = [3, 4, 5, 6].map((f) => hikerColorAt(prism, f));
    expect(new Set(between).size).toBe(4);
    for (const c of between) expect(playerColor('prismatic').keys).toContain(c);
  });

  it('tinted sprites: one tint per keyframe, only the shade under reduced motion', () => {
    const fiery = spotHiker('finn', 0, ['fiery']);
    expect(hikerColorFrames(fiery)).toEqual([
      '#F0602A',
      ...new Set(playerColor('fiery').keys ?? []),
    ]);
    expect(hikerColorFrames(fiery, true)).toEqual(['#F0602A']);
    expect(hikerColorFrames(spotHiker('mom', 0, ['ruby']))).toEqual(['#d6203f', '#ffc2cc']);
  });

  it('the badge in the bottom panel draws the color this frame', () => {
    const html = renderToStaticMarkup(
      createElement(HikerToken, { hiker: spotHiker('finn', 0, ['fiery']) }),
    );
    expect(html).toContain(`background:${playerColor('fiery').keys![0]}`);
  });
});
