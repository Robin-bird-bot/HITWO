/**
 * When the trail recap plays (80-trail-recap-icon-costs-and-tier-v.md,
 * sections 1.2 and 1.7): before the score, on SKIP to it, again from the
 * score and Past Hikes, and never for a hike with no record.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { createGame, type GameState } from '../../engine';
import { hikeScore } from '../../engine/score';
import { reachTheEnd } from '../../engine/test/fixtures';
import { addPastHike, pastHikeOf, readPastHikes, type PastHike } from '../../store/pastHikes';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { PastHikesWindow } from '../gallery/PastHikesWindow';
import { busyGuard } from '../app/busyMarker';
import { HikeEnd } from '../summit/HikeEnd';
import { SafeBoard } from '../summit/SafeBoard';
import { summitViewOf } from '../summit/summitParty';
import { SummitScreen } from '../summit/SummitScreen';
import { recapOfHike, recapOfPast } from './recapAbout';
import { RECAP_BUTTON } from './recapPlan';
import { TrailRecap } from './TrailRecap';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('../app/useReducedMotion', () => ({ useReducedMotion: () => motion.reduced }));

const ENDED = '2026-12-22T15:00:00';
const noop = () => undefined;

/** A hike that ended on its first checkpoint, with the moves that got it there. */
function ended(seed = 5): GameState {
  const s = reachTheEnd(createGame({ seed, hikers: STARTING_PARTY, difficulty: 'hard' }));
  s.summit = true;
  return s;
}
const end = (state: GameState) =>
  renderToStaticMarkup(createElement(HikeEnd, { state, onNewHike: noop, onTitle: noop }));

describe('80 §1.2: when it plays', () => {
  it('plays before the score, with SKIP', () => {
    const html = end(ended());
    expect(html).toContain('data-recap="out"');
    expect(html).toContain('THE TRAIL');
    expect(html).toContain('SKIP ›');
    expect(html).not.toContain('OVERALL');
  });

  it('a hike from before the record, or with no moves, goes straight to the score', () => {
    const old = ended();
    delete old.trail;
    const still = ended();
    still.trail!.moves = [];
    for (const s of [old, still]) {
      const html = end(s);
      expect(html).not.toContain('data-recap=');
      expect(html).not.toContain(RECAP_BUTTON);
      expect(html).toContain('OVERALL');
    }
  });

  it('a hike whose end closed the game last time opens on its score', () => {
    const spy = vi.spyOn(busyGuard, 'recovered').mockReturnValue({
      kind: 'summit',
      slot: null,
    } as unknown as ReturnType<typeof busyGuard.recovered>);
    const html = end(ended());
    spy.mockRestore();
    expect(html).not.toContain('data-recap=');
    expect(html).toContain(RECAP_BUTTON);
  });

  it('the score has TRAIL RECAP beside HOW THE HIKE WENT, the safe board too', () => {
    const s = ended();
    const board = (onRecap?: () => void) => [
      renderToStaticMarkup(
        createElement(SummitScreen, {
          view: summitViewOf(s),
          card: hikeScore(s),
          abandoned: false,
          onTitle: noop,
          onRecap,
        }),
      ),
      renderToStaticMarkup(
        createElement(SafeBoard, {
          card: hikeScore(s),
          abandoned: true,
          title: 'HIKE ABANDONED',
          difficulty: 'HARD',
          onTitle: noop,
          onRecap,
        }),
      ),
    ];
    for (const html of board(noop)) expect(html).toContain(`>${RECAP_BUTTON}</button>`);
    for (const html of board()) expect(html).not.toContain(RECAP_BUTTON);
  });

  it('with reduced motion it opens on its end: CONTINUE a first time, BACK again', () => {
    motion.reduced = true;
    const about = recapOfHike(ended())!;
    const html = (again: boolean) =>
      renderToStaticMarkup(createElement(TrailRecap, { ...about, again, onDone: noop }));
    const [first, replay] = [html(false), html(true)];
    motion.reduced = false;
    for (const h of [first, replay]) {
      expect(h).toContain('data-recap="end"');
      expect(h).toContain('WHO LED');
      expect(h).toContain('led 1 step<');
      // There's nothing to watch again.
      expect(h).not.toContain('WATCH AGAIN');
      expect(h).not.toContain('SKIP');
    }
    expect(first).toContain('CONTINUE ›');
    expect(replay).toContain('>BACK</button>');
  });
});

describe('80 §1.6: Past Hikes', () => {
  const made = makePass(
    emptyPassList(),
    { name: 'Claude', color: 'blue', favorite: 'finn' },
    { now: ENDED, rand: () => 0.3 },
  );
  if (!made.ok) throw new Error(made.error);
  const board = (hike: PastHike) => {
    const p: TrailPass = {
      ...made.pass,
      record: { ...made.pass.record, pastHikes: [hike] },
    };
    return renderToStaticMarkup(
      createElement(PastHikesWindow, { pass: p, passes: [p], onBack: noop, onClose: noop }),
    );
  };

  it('keeps the record, and shows the button only with one', () => {
    const s = ended();
    const hike = pastHikeOf(s, ENDED);
    expect(hike.route).toEqual(s.trail);
    expect(hike.route).not.toBe(s.trail);
    expect(board(hike)).toContain(RECAP_BUTTON);
    const { route: _gone, ...older } = hike;
    expect(_gone).toBeDefined();
    expect(board(older)).not.toContain(RECAP_BUTTON);
    expect(recapOfPast(older)).toBeNull();
    expect(recapOfPast(hike)).toMatchObject({ seed: 5, reached: hike.reached, day: s.day });
  });

  it('only the newest [5] keep theirs, through a save and back', () => {
    const kept = BALANCE.ui.pastHikes.keepTrails;
    expect(kept).toBe(5);
    let list: PastHike[] = [];
    for (let i = 1; i <= kept + 2; i++) {
      const at = new Date(Date.parse(ENDED) + i * 60_000).toISOString();
      list = addPastHike(list, pastHikeOf(ended(i), at));
    }
    const want = [...Array<boolean>(kept).fill(true), false, false];
    expect(list.map((h) => !!h.route)).toEqual(want);
    const back = readPastHikes(JSON.parse(JSON.stringify(list)));
    expect(back.map((h) => !!h.route)).toEqual(want);
    expect(back[0]!.route).toEqual(list[0]!.route);
  });

  it('a record that doesn’t read is dropped, never its hike', () => {
    const hike = pastHikeOf(ended(), ENDED);
    for (const spoil of [
      { ...hike.route!, moves: [{ s: 0 }] },
      { ...hike.route!, sections: [] },
      { moves: hike.route!.moves },
      { ...hike.route!, sections: [{ ...hike.route!.sections[0]!, biome: 'the-moon' }] },
      'nonsense',
    ]) {
      const [back] = readPastHikes([{ ...hike, route: spoil }]);
      expect(back!.seed).toBe(5);
      expect(back!.route).toBeUndefined();
    }
  });
});
