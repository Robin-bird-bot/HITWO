/**
 * The hiker strip (Dec 6, 50-gallery-mode-fixes-and-new-looks.md, section 2):
 * the hiker playing now leftmost, then the others in turn order, rotating as
 * the turn passes, and cut to 3 where the strip clips (Incoming Bike!).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { minigameHiker } from '../../../minigames/hikers';
import { PUZZLES } from '../runners';
import { stripIds, stripOrder, stripShown } from './strip';
import { TurnBar } from './TurnBar';

const LINE = ['finn', 'mom', 'ellie', 'wyatt'];
const HIKERS = LINE.map((id) => minigameHiker(id));

/** The names on a rendered strip, left to right. */
const namesIn = (html: string) =>
  [...html.matchAll(/class="[^"]*slotName[^"]*">([^<]+)</g)].map((m) => m[1]);

describe('the hiker strip', () => {
  it('puts the hiker playing now first, then those after them in turn order', () => {
    expect(stripIds(LINE, 'finn')).toEqual(LINE);
    expect(stripIds(LINE, 'ellie')).toEqual(['ellie', 'wyatt', 'finn', 'mom']);
    expect(stripIds(LINE, 'wyatt')).toEqual(['wyatt', 'finn', 'mom', 'ellie']);
    // Nobody playing (or someone not in the line): the line as it is.
    expect(stripIds(LINE)).toEqual(LINE);
    expect(stripIds(LINE, 'nobody')).toEqual(LINE);
    expect(stripOrder(HIKERS, 'mom').map((h) => h.id)).toEqual(['mom', 'ellie', 'wyatt', 'finn']);
  });

  it('cuts to 3 where a game says so: the one playing and the next two', () => {
    expect(stripShown(HIKERS, 'ellie', 3).map((h) => h.id)).toEqual(['ellie', 'wyatt', 'finn']);
    expect(stripShown(HIKERS, 'ellie').map((h) => h.id)).toHaveLength(4);
  });

  it('TurnBar rotates as the turn passes, and caps at max', () => {
    const bar = (active: string, max?: number) =>
      renderToStaticMarkup(
        createElement(TurnBar, { hikers: HIKERS, word: () => 'WAITING', active, max }),
      );
    expect(namesIn(bar('finn'))).toEqual(['FINN', 'MOM', 'ELLIE', 'WYATT']);
    expect(namesIn(bar('mom'))).toEqual(['MOM', 'ELLIE', 'WYATT', 'FINN']);
    expect(namesIn(bar('mom', 3))).toEqual(['MOM', 'ELLIE', 'WYATT']);
  });

  it('Incoming Bike! shows 3 hikers with 4 playing', () => {
    const html = renderToStaticMarkup(
      createElement(PUZZLES.incomingBike!, {
        settings: { tier: 5 },
        hikers: HIKERS,
        seed: 3,
        onDone: () => {},
        still: true,
      }),
    );
    expect(namesIn(html)).toEqual(['FINN', 'MOM', 'ELLIE']);
  });
});
