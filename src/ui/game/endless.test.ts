/**
 * Endless on screen and on the pass (56-custom-black-diamond-and-shop.md,
 * section 15.4, with 15.3's score and caps; words in 56-game-text.md,
 * "Endless"): the corner box, the banner, the map's look and music, the
 * slot's tag, the rows by the day bar, the end board, Past Hikes and the caps.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { piecesFor } from '../../audio/music';
import { createGame, type GameState } from '../../engine';
import { nextMorning, reachTheEnd, run } from '../../engine/test/fixtures';
import { capsEarned, earnInputOf } from '../../store/goldenCaps';
import { pastHikeOf, readPastHikes } from '../../store/pastHikes';
import { emptyPassList, makePass, recordEnd, recordStart } from '../../store/passes';
import {
  areaCorner,
  areaMarks,
  areaShown,
  endlessRowsWords,
  lastBanner,
  paletteBandsFor,
} from '../map/areaLook';
import { levelTag, slotCard } from '../menu/menuFlow';
import { blackDiamondOn, summitViewOf } from '../summit/summitParty';
import { mapGeometry } from '../map/illustrated/geometry';
import { biomeOfPalette, landInput, namesFor } from '../map/illustrated/land/input';
import { EndlessRows, TrailGoesOn } from './Endless';
import { triMarks } from '../../test/tri';

const NOW = '2026-12-08T21:30:00.000Z';
const G = BALANCE.goldenCaps.blackDiamond;

const blackDiamond = (): GameState =>
  createGame({ seed: 11, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });

/** Kept going at the summit, on loop 1's trail. */
const onLoop1 = (): GameState =>
  nextMorning(run(reachTheEnd(blackDiamond()), { type: 'keepGoing' }));

/** 2 loops and 3 rows: 22 + 16 + 3 = 41, then END THE HIKE. */
function ended41(): GameState {
  let s = nextMorning(reachTheEnd(onLoop1()));
  s = nextMorning(reachTheEnd(s));
  Object.values(s.section.tiles).find((t) => t.row === 3)!.visited = true;
  return run(s, { type: 'endHike' });
}

describe('56 §15.4: Endless on screen', () => {
  it('the summit’s window, with its two buttons', () => {
    const html = renderToStaticMarkup(
      createElement(TrailGoesOn, { onKeepGoing: () => {}, onEndHike: () => {} }),
    );
    expect(html).toContain('THE TRAIL GOES ON');
    expect(html).toContain(
      'The Nightmare Lands don’t end here. Keep going as far as you can? Everyone keeps everything they have.',
    );
    expect(triMarks(html)).toContain('KEEP GOING ▶');
    expect(html).toContain('END THE HIKE');
  });

  it('the corner box, the LOOP banner, The Blaze’s look and music, and no area lines', () => {
    const waiting = run(reachTheEnd(blackDiamond()), { type: 'keepGoing' });
    expect(areaCorner(waiting)).toBe('ENDLESS · LOOP 1');
    expect(lastBanner(waiting)).toMatchObject({ title: 'LOOP 1', line: 'The Blaze goes on.' });
    // Still on the trail to the summit tonight: its lines stay.
    expect(areaMarks(waiting)).toHaveLength(3);
    const s = onLoop1();
    expect(areaMarks(s)).toEqual([]);
    expect(paletteBandsFor(s)).toEqual([{ fromRow: 0, palette: 'nightmare-blaze' }]);
    // The one band is the land's palette, so the loop is painted as The Blaze.
    const geo = mapGeometry(s.section, {
      style: 'illustrated',
      runSeed: s.seed,
      sectionIndex: s.sectionIndex,
    });
    const land = landInput(s.section, geo, {
      runSeed: s.seed,
      sectionIndex: s.sectionIndex,
      cellUnits: 4,
      paletteBands: paletteBandsFor(s),
    });
    expect(land.palette).toBe('nightmare-blaze');
    expect(land.paletteBands).toBeUndefined();
    // And the Nightmare Lands' place names, not the default ones.
    expect(biomeOfPalette(land.palette)).toBe('nightmareLands');
    expect(namesFor(biomeOfPalette(land.palette))).toEqual(namesFor('nightmareLands'));
    expect(namesFor('nightmareLands')).not.toEqual(namesFor(undefined));
    expect(areaShown(s)).toBe(2);
    expect(piecesFor({ place: 'trail', biome: 'nightmareLands', area: areaShown(s)! })[0]).toBe(
      'nightmareBlaze',
    );
    const next = reachTheEnd(s);
    expect(areaCorner(next)).toBe('ENDLESS · LOOP 2');
    expect(lastBanner(next)).toMatchObject({ title: 'LOOP 2', line: 'The Blaze goes on.' });
  });

  it('the trail sign, the rows by the day bar, and the slot', () => {
    const s = onLoop1();
    expect(levelTag('blackDiamond', 'full', !!s.endless)).toBe('◆ BLACK DIAMOND · ENDLESS');
    expect(levelTag('blackDiamond')).toBe('◆ BLACK DIAMOND');
    expect(endlessRowsWords(22, 17)).toBe('22 ROWS · BEST 17');
    expect(endlessRowsWords(22, null)).toBe('22 ROWS · BEST —');
    const html = renderToStaticMarkup(
      createElement(EndlessRows, { state: s, best: 17, style: {} }),
    );
    expect(html).toContain('22 ROWS · BEST 17');
    expect(
      renderToStaticMarkup(
        createElement(EndlessRows, { state: blackDiamond(), best: 3, style: {} }),
      ),
    ).toBe('');
    expect(
      slotCard({ kind: 'hike', slot: 0, state: s, problem: null, info: null }).progress,
    ).toBeNull();
  });

  it('the end board: BLACK DIAMOND · ENDLESS · LOOP 3 · 41 ROWS, with the summit’s stamp', () => {
    const s = ended41();
    const bd = summitViewOf(s).blackDiamond!;
    expect(bd).toMatchObject({ climbed: 41, of: 22, loop: 3 });
    expect(blackDiamondOn(bd)).toBe('◆ BLACK DIAMOND · ENDLESS · LOOP 3 · 41 ROWS');
    expect(blackDiamondOn({ climbed: 22 })).toBe('◆ ON BLACK DIAMOND');
  });
});

describe('56 §15.3: the score, Past Hikes and the caps', () => {
  it('END THE HIKE pays 41 rows, counts the summit once, and Past Hikes keeps the loop', () => {
    const s = ended41();
    const hike = pastHikeOf(s, NOW);
    expect(hike).toMatchObject({ summit: true, trail: 2 });
    expect(hike.blackDiamond).toMatchObject({ climbed: 41, loop: 3 });
    expect(readPastHikes([hike])[0]?.blackDiamond?.loop).toBe(3);
    const earned = capsEarned(earnInputOf(s, hike));
    expect(earned.gold).toBe(41 * G.goldPerRow);
    expect(earned.prism).toBe(Math.floor(41 / G.prismEvery) * G.prismEach + G.summit + G.newBest);
    const made = makePass(
      emptyPassList(),
      { name: 'Claude', color: 'blue', favorite: 'finn' },
      { now: NOW, rand: () => 0.3 },
    );
    if (!made.ok) throw new Error(made.error);
    const pass = recordEnd(recordStart(made.pass, 0, s, NOW), 0, s, NOW);
    expect(pass.record.summits).toBe(1);
    expect(pass.record.bestBlackDiamond?.climbed).toBe(41);
  });

  it('a try where nobody is left hiking still reached the summit', () => {
    const s = onLoop1();
    for (const h of s.hikers) h.status = 'abandoned';
    expect(pastHikeOf(s, NOW)).toMatchObject({
      summit: true,
      blackDiamond: { climbed: 22, loop: 1 },
    });
  });
});
