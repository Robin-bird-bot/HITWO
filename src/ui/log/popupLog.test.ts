/**
 * The trail log's pop-up lines (51-game-text.md, "The Merchant's pop-ups").
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { createGame, type GameState } from '../../engine';
import { startNewDay } from '../../engine/dayLoop';
import { fixtureHiker } from '../../engine/test/fixtures';
import { describeLog } from './describeLog';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));

describe('51: the pop-up in the trail log', () => {
  it('says when it pops up and packs up, by its name', () => {
    const s: GameState = createGame({ seed: 5, hikers: HIKERS, startingResources: false });
    const P = BALANCE.station.popup;
    while (s.day < P.stayDays + 1 + P.goneDays) startNewDay(s);
    const names = s.log.flatMap((e) =>
      e.kind === 'popupNew' || e.kind === 'popupGone' ? [e.themeId] : [],
    );
    expect(names).toHaveLength(3);
    const lines = describeLog(s, 200).map((l) => l.text);
    const popped = lines.filter((t) => t.endsWith(' popped up on the trail!'));
    const gone = lines.filter((t) =>
      t.endsWith(' packed up for the day. It’ll pop up somewhere else tomorrow.'),
    );
    expect(popped).toHaveLength(2);
    expect(gone).toHaveLength(1);
    expect(popped[0]).not.toMatch(/Merchant/);
  });
});
