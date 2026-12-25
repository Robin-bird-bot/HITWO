import { describe, expect, it } from 'vitest';
import { customReset } from '../engine/custom';
import { newBeekout } from './beekout/logic';
import { MINIGAMES } from './catalog';
import { newCocoaCounter } from './cocoaCounter/logic';
import {
  EXTRA_LIVES_KEY,
  extraLivesOf,
  LIFE_LEVERS,
  minigameModsOf,
  NO_LIVES,
  READS_EXTRA_LIVES,
  SPEED_KEY,
  withCustomMods,
} from './customMods';
import { newEmberWatch, tentsAllowed } from './emberWatch/logic';
import { newFlySwatter } from './flySwatter/logic';
import { newHailstorm, tick as hailTick } from './hailstorm/logic';
import { newPileJump } from './pileJump/logic';
import { POPUPS } from './popups';
import { newRememberPath } from './rememberPath/logic';
import { newResourceMemory } from './resourceMemory/logic';
import type { MinigameSettings } from './types';

const PARTY = ['finn', 'mom'];
const HEART = { extraHeart: true } as const;

/** What a game's pop-up shows: its text, chips, bars and per-hiker values. */
function shown(id: string, s: MinigameSettings): string {
  const p = POPUPS[id];
  if (!p) return '';
  const per = p.perHiker?.(s);
  return JSON.stringify([
    p.howToPlay(s),
    p.rules(s),
    p.chips(s),
    p.bars(s).map((b) => [b.id, b.value]),
    per ? [per.param, per.base] : null,
  ]);
}

/** How many of a per-hiker Prepare setting's picks went to `hiker`. */
const countFor = (s: MinigameSettings, param: string, hiker: string): number => {
  const v = s[param];
  return Array.isArray(v) ? v.filter((x) => x === hiker).length : 0;
};

describe('Custom’s minigame helpers (56, section 9.7)', () => {
  it('reads the hike’s helpers', () => {
    expect(minigameModsOf(undefined)).toBeUndefined();
    expect(minigameModsOf(customReset())).toBeUndefined();
    expect(minigameModsOf({ helpers: ['extraHeart', 'slowerMinigames'] })).toEqual({
      extraHeart: true,
      speed: 0.8,
    });
  });

  it('leaves the settings alone without helpers', () => {
    const s = { tier: 2, 'prep.lives': ['finn'] };
    expect(withCustomMods('dodge', s, PARTY, undefined)).toBe(s);
    expect(withCustomMods('dodge', s, PARTY, {})).toEqual(s);
  });

  it('Extra Heart gives every hiker Prepare’s +1 heart, on top of what Prepare gave', () => {
    const out = withCustomMods('dodge', { 'prep.lives': ['finn'] }, PARTY, HEART);
    expect(out['prep.lives']).toEqual(['finn', 'finn', 'mom']);
  });

  it('Extra Heart gives the party one more guess or try where it’s the party’s', () => {
    expect(withCustomMods('traildle', {}, PARTY, HEART)['prep.guesses']).toBe(1);
    expect(withCustomMods('findPath', { 'prep.tries': 1 }, PARTY, HEART)['prep.tries']).toBe(2);
  });

  it('the other games read the extra from the settings', () => {
    const out = withCustomMods('hailstorm', {}, PARTY, HEART);
    expect(out[EXTRA_LIVES_KEY]).toBe(1);
    expect(extraLivesOf(out)).toBe(1);
    expect(extraLivesOf({})).toBe(0);
    expect(extraLivesOf({ [EXTRA_LIVES_KEY]: -2 })).toBe(0);
    // A game with nothing to count leaves it unread.
    expect(withCustomMods('safari', {}, PARTY, HEART)).toEqual({ [EXTRA_LIVES_KEY]: 1 });
  });

  it('Slower Minigames puts the clock’s speed in the settings', () => {
    expect(withCustomMods('safari', {}, PARTY, { speed: 0.8 })).toEqual({ [SPEED_KEY]: 0.8 });
    // Not a slow-down: left out.
    expect(withCustomMods('safari', {}, PARTY, { speed: 1 })).toEqual({});
  });
});

describe('Extra Heart reaches every game in the catalog (56, section 9.7)', () => {
  const ids = MINIGAMES.map((m) => m.id);

  it('every game is on one list: a Prepare lever, reads the extra, or has none (and why)', () => {
    for (const id of ids) {
      const on = [LIFE_LEVERS, READS_EXTRA_LIVES, NO_LIVES].filter((list) => id in list);
      expect(on.length, id).toBe(1);
    }
    for (const reason of [...Object.values(READS_EXTRA_LIVES), ...Object.values(NO_LIVES)]) {
      expect(reason.length).toBeGreaterThan(0);
    }
  });

  it.each(Object.entries(LIFE_LEVERS).filter(([id]) => ids.includes(id)))(
    '%s: one more through Prepare’s own lever, and the pop-up shows it',
    (id, lever) => {
      const base: MinigameSettings = { tier: 3 };
      const out = withCustomMods(id, base, PARTY, HEART);
      if (lever.perHiker) {
        // The pop-up's per-hiker hearts read this setting.
        expect(POPUPS[id]?.perHiker?.(base)?.param).toBe(lever.param);
        for (const h of PARTY) expect(countFor(out, lever.param, h)).toBe(1);
      } else {
        // A party bar grows by one.
        const before = new Map(POPUPS[id]!.bars(base).map((b) => [b.id, b.value]));
        const changes = POPUPS[id]!.bars(out)
          .map((b) => b.value - (before.get(b.id) ?? 0))
          .filter((d) => d !== 0);
        expect(changes).toEqual([1]);
      }
    },
  );

  /** Each game that reads the extra: the count it adds to, without and with it. */
  const READS: Readonly<Record<string, (extra: number) => number>> = {
    rememberPath: (x) => newRememberPath(3, PARTY, 7, 0, 0, x).strikesLeft,
    flySwatter: (x) => {
      const s = newFlySwatter({ tier: 3, extraLives: x }, PARTY, 7);
      return s.strikesAllowed + s.fliesAllowed;
    },
    resourceMemory: (x) => newResourceMemory({ tier: 3, pool: [], extraLives: x }, PARTY, 7).wrong,
    cocoaCounter: (x) => newCocoaCounter({ tier: 3, extraLives: x }, PARTY, 7).missesMax,
    emberWatch: (x) => tentsAllowed(newEmberWatch({ tier: 3, extraLives: x }, PARTY, 7)),
    hailstorm: (x) => newHailstorm({ tier: 3, extraLives: x }, PARTY, 7).throwers[0]!.hearts,
    pileJump: (x) => newPileJump({ tier: 3, extraLives: x }, PARTY, 7).hearts,
    beekout: (x) => newBeekout({ tier: 3, extraLives: x }, PARTY, 7).chances.mom ?? 0,
  };

  it.each(Object.keys(READS_EXTRA_LIVES).filter((id) => ids.includes(id)))(
    '%s: the game counts one more, and the pop-up shows it',
    (id) => {
      const count = READS[id];
      expect(count, `${id} has no check here`).toBeDefined();
      // Fly Swatter adds to its strikes and the flies it lets through.
      expect(count!(1) - count!(0)).toBe(id === 'flySwatter' ? 2 : 1);
      const base: MinigameSettings = { tier: 3 };
      expect(shown(id, withCustomMods(id, base, PARTY, HEART))).not.toBe(shown(id, base));
    },
  );

  it('Hailstorm’s next hiker starts with the extra heart too', () => {
    let s = newHailstorm({ tier: 1, extraLives: 1 }, PARTY, 7);
    // Run the first hiker's turn out.
    for (let k = 0; k < 4000 && s.turns.at === 0 && !s.over; k++) s = hailTick(s, 0.1);
    expect(s.turns.at).toBe(1);
    expect(s.throwers[0]!.hearts).toBe(newHailstorm({ tier: 1 }, PARTY, 7).throwers[0]!.hearts + 1);
  });
});
