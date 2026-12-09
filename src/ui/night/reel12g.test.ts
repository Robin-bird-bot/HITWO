/** The level-up reel's words, colors, sounds and layout (44-phase-12g.md, section 14.3). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { rollOutcomes, type LevelRollEvent } from '../../engine';
import { fixtureGame, hiker, run } from '../../engine/test/fixtures';
import { gainXp, xpForLevel } from '../../engine/xp';
import { PartyLevel } from '../trails/PartyLevel';
import { LevelReel } from './LevelReel';
import {
  bandWords,
  landedOutcome,
  landingSound,
  oddsChips,
  outcomeColor,
  RARITY,
  reelStrip,
  resultWords,
  stripAt,
  tileAt,
} from './reel';

const RC = BALANCE.ui.overhaul.camp.reel;
const ev = (e: Partial<LevelRollEvent>): LevelRollEvent =>
  ({
    kind: 'levelRoll',
    id: 1,
    day: 1,
    phase: 'night',
    level: 3,
    outcome: 'points',
    ...e,
  }) as LevelRollEvent;

describe('the reel’s words and colors', () => {
  it('the heading: the level and what its points roll gives (at least the level, up to 5)', () => {
    expect(bandWords(3)).toBe('LEVEL 3 · 3 TO 4 POINTS');
    expect(bandWords(1)).toBe('LEVEL 1 · 1 TO 3 POINTS');
    expect(bandWords(2)).toBe('LEVEL 2 · 2 TO 3 POINTS');
    expect(bandWords(9)).toBe('LEVEL 9 · 5 POINTS');
  });

  it('a chip for each outcome, with its chance', () => {
    expect(oddsChips(3).map((c) => `${c.label} ${c.chance}`)).toEqual([
      '+1 POINT 32%',
      '+2 POINTS 42%',
      '+3 POINTS 16%',
      '+4 POINTS 2.8%',
      'BONUS XP + ROLL AGAIN 6%',
      'FREE TRINKET + ROLL AGAIN 1.5%',
    ]);
  });

  it('rarity colors by chance; Bonus XP is Epic, the trinket Mythic', () => {
    const color = (points: number) =>
      outcomeColor(rollOutcomes(3).find((o) => o.points === points)!);
    expect(color(1)).toBe(RARITY.common);
    expect(color(2)).toBe(RARITY.common);
    expect(color(3)).toBe(RARITY.uncommon);
    expect(color(4)).toBe(RARITY.legendary);
    expect(outcomeColor({ kind: 'xp', chance: 0.06 })).toBe(RARITY.epic);
    expect(outcomeColor({ kind: 'trinket', chance: 0.015 })).toBe(RARITY.mythic);
  });

  it('the stamp and the line under it', () => {
    expect(resultWords(ev({ points: 3 }))).toMatchObject({
      stamp: '+3 SKILL POINTS!',
      line: '3 points to spend in the Skill Trails',
      tone: 'points',
    });
    expect(resultWords(ev({ points: 1, wise: 1 }))).toMatchObject({
      stamp: '+1 SKILL POINT!',
      line: '2 points to spend in the Skill Trails',
      wise: '+1 WISE',
    });
    expect(resultWords(ev({ outcome: 'xp', xp: 10 }))).toMatchObject({
      stamp: 'BONUS XP +10! ROLL AGAIN',
      tone: 'xp',
    });
    expect(
      resultWords(ev({ outcome: 'trinket', itemId: 'luckyClover' }), { item: 'Lucky Clover' }),
    ).toMatchObject({
      stamp: 'FREE TRINKET! ROLL AGAIN',
      line: 'Lucky Clover: pick who carries it',
    });
    expect(resultWords(ev({ outcome: 'trinket', caps: 5 })).line).toBe(
      'Every bag is full: +5 caps instead',
    );
  });

  it('a roll below the level’s least: 2 → 4, and the rule under it (58, section 12.1)', () => {
    const raised = ev({ level: 4, points: 4, landed: 2 });
    expect(resultWords(raised)).toMatchObject({
      stamp: '+4 SKILL POINTS!',
      raised: { from: 2, to: 4 },
      least: 'Level 4 gives at least 4 points.',
      line: '4 points to spend in the Skill Trails',
    });
    // The reel lands on the tile it rolled (2), and sounds like it.
    expect(landedOutcome(raised)).toMatchObject({ kind: 'points', points: 2 });
    expect(landingSound(raised)).toBe(landingSound(ev({ level: 4, points: 2 })));
    // A roll as it landed has neither.
    expect(resultWords(ev({ points: 3 }))).not.toHaveProperty('raised');
    expect(resultWords(ev({ points: 3 }))).not.toHaveProperty('least');
  });

  it('landing sounds: card.rare, then the reveals for rarer points and the specials', () => {
    expect(landingSound(ev({ points: 2 }))).toBe('card.rare');
    expect(landingSound(ev({ points: 3 }))).toBe('card.reveal.rare');
    expect(landingSound(ev({ points: 4 }))).toBe('card.reveal.veryRare');
    expect(landingSound(ev({ outcome: 'xp', xp: 10 }))).toBe('card.reveal.rare');
    expect(landingSound(ev({ outcome: 'trinket' }))).toBe('card.reveal.veryRare');
  });
});

describe('the strip', () => {
  it('is drawn from the roll’s own odds: rare tiles go by rarely', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const tiles = reelStrip(3, 4000, random, ['luckyClover']);
    const share = (pred: (t: (typeof tiles)[number]) => boolean) =>
      tiles.filter(pred).length / tiles.length;
    expect(share((t) => t.kind === 'points' && t.points === 2)).toBeCloseTo(0.42, 1);
    expect(share((t) => t.kind === 'trinket')).toBeLessThan(0.04);
    expect(tiles.find((t) => t.kind === 'xp')?.xp).toBe(10);
    expect(tiles.find((t) => t.kind === 'trinket')?.itemId).toBe('luckyClover');
  });

  it('the marker sits over the tile it lands on, wherever on the tile it stops', () => {
    for (const k of [0, 5, 26, 77]) {
      expect(tileAt(stripAt(k))).toBe(k);
      expect(tileAt(stripAt(k, RC.tileW * 0.35))).toBe(k);
      expect(tileAt(stripAt(k, -RC.tileW * 0.35))).toBe(k);
    }
  });
});

describe('the reel in the recap', () => {
  it('shows its heading, the window, the chips and STOP!', () => {
    const s = fixtureGame();
    gainXp(s, hiker(s, 'ash'), xpForLevel(3), 'checkpoint', 'test');
    const html = renderToStaticMarkup(
      createElement(LevelReel, {
        state: s,
        level: 3,
        reduced: false,
        onRoll: () => {},
        onGive: () => {},
        onLanded: () => {},
        onContinue: () => {},
      }),
    );
    expect(html).toContain('ROLL FOR SKILL POINTS');
    expect(html).toContain('LEVEL 3 · 3 TO 4 POINTS');
    expect(html).toContain('STOP!');
    expect(html).toContain('CLICK THE REEL, PRESS SPACE, OR PRESS STOP');
    expect(html).toContain('FREE TRINKET + ROLL AGAIN');
    // The strip: three times the repeating 40.
    expect(html.match(/data-kind="/g)?.length).toBe(120);
  });

  it('the Party LV pill says ROLL WAITING while a level waits for its roll', () => {
    const s = fixtureGame();
    gainXp(s, hiker(s, 'ash'), xpForLevel(1), 'checkpoint', 'test');
    const pill = (state: typeof s) =>
      renderToStaticMarkup(createElement(PartyLevel, { state, onOpen: () => {}, style: {} }));
    expect(pill(s)).toContain('ROLL WAITING');
    const rolled = run(
      s,
      { type: 'debug', op: { kind: 'forceRoll', outcome: 2 } },
      { type: 'rollLevel' },
    );
    expect(pill(rolled)).not.toContain('ROLL WAITING');
    expect(pill(rolled)).toContain('2 POINTS');
  });
});
