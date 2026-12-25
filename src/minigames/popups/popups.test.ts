/**
 * Every game's pop-up content (docs/design/20-challenge-popup.md, sections
 * 1, 3, 7 and 8): How to play with its red phrase and only the rule lines
 * that apply (tier lines tagged), this run's numbers after Prepare, text
 * that fits the left column, bars as a share of the most, and Prepare
 * options grouped into cost cards of at most [3] slots.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { COOP_GAMES, defaultSettings, MINIGAMES } from '../catalog';
import {
  applyPrepare,
  cardsFor,
  effectOpen,
  expand,
  slotsFor,
  targetOpen,
  type Card,
  type Fills,
  type Slot,
} from '../prepare';
import { TIERS, type MinigameSettings } from '../types';
import { POPUPS } from './index';
import type { GamePopup } from './types';

const READY = [...MINIGAMES, ...COOP_GAMES].filter((m) => m.status === 'ready');
const HIKERS = ['finn', 'mom', 'ellie'];
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');

/** Fills every slot it can, each with the first effect (and hiker) still open. */
function fillAll(slots: readonly Slot[]): Fills {
  let fills: Fills = {};
  for (const s of slots) {
    const e = s.card.effects.find((x) => effectOpen(x, fills, HIKERS, s.key));
    if (!e) continue;
    const target = e.perHiker ? HIKERS.find((h) => targetOpen(e, h, fills, s.key)) : undefined;
    const thing = expand(s.card.accepts)[0]!;
    fills = {
      ...fills,
      [s.key]: { hiker: 'finn', thing, effect: e.id, ...(target && { target }) },
    };
  }
  return fills;
}

const cardsOf = (popup: GamePopup, s: MinigameSettings): Card[] =>
  cardsFor(popup.options(s), s, HIKERS.length);

/**
 * Whether How to play fits the left column at the window's smallest size
 * (section 1.1): the stage is fixed (1600 × 1000, scaled), so this is the
 * column's own room. Lines are estimated from DM Sans semi-bold's average
 * width (about half the font size): the main text at 21 px and the rule
 * lines at 16 px in a 430 px column (rules indented 22 px), against the
 * room between HOW TO PLAY and CONTROLS.
 */
function heightOf(main: string, rules: readonly string[]): number {
  const lines = (s: string, perLine: number) => Math.ceil(s.length / perLine);
  const mainPx = lines(main, Math.floor(430 / (21 * 0.5))) * 29;
  const rulesPx = rules.reduce((h, r) => h + lines(r, Math.floor(408 / (16 * 0.5))) * 22 + 8, 0);
  return mainPx + 12 + rulesPx;
}
/** From under HOW TO PLAY (about y 450) to the top of CONTROLS with two rows (about y 840). */
const ROOM = 390;
/**
 * Games whose words run past the room, so the left column scrolls: Cocoa
 * Counter's How to play with its added line (53-game-text.md,
 * `game:cocoaCounter:party`) and, from Tier IV, the chef's rule line; and
 * Abandoned Ranger Station's four rule lines at Tier III with the footsteps'
 * line (57-minigame-changes.md, section 1.3), by a little.
 * TODO(wyatt): shorter words, or let it scroll.
 */
const OVER: Readonly<Record<string, number>> = { cocoaCounter: 100, creepyStation: 12 };

describe('every game’s pop-up content', () => {
  it('every playable game has it, and nothing else does', () => {
    expect(Object.keys(POPUPS).sort()).toEqual(READY.map((m) => m.id).sort());
  });

  it.each(READY.map((m) => [m.name, m] as const))(
    '%s: How to play with one red phrase and tagged rule lines that fit; controls; bars; cards',
    (_, info) => {
      const popup = POPUPS[info.id]!;
      for (const tier of TIERS) {
        const s = { ...defaultSettings(info), tier, hikers: HIKERS };
        const how = popup.howToPlay(s);
        expect(how.filter((p) => p.red).length).toBeGreaterThanOrEqual(1);
        const rules = popup.rules(s);
        expect(rules.length).toBeLessThanOrEqual(BALANCE.minigames.prepare.ruleLines);
        for (const r of rules) {
          // Two tiers side by side too: Birdsong's decoys are "TIERS III AND IV" (57 §10.3).
          if (r.when)
            expect(r.when).toMatch(
              /^(TIER (I|II|III|IV|V)( AND UP)?|TIERS I AND II|TIERS III AND IV)$/,
            );
          expect(text(r.text).length).toBeGreaterThan(0);
        }
        expect(
          heightOf(
            text(how),
            rules.map((r) => text(r.text)),
          ),
        ).toBeLessThanOrEqual(ROOM + (OVER[info.id] ?? 0));
        expect(popup.controls.length).toBeGreaterThan(0);
        for (const c of popup.controls) expect(c.inputs.length).toBeGreaterThan(0);
        // Bars: the tier's value as a share of the most it can be.
        const bars = popup.bars(s);
        expect(bars.length).toBeGreaterThan(0);
        for (const b of bars) {
          expect(b.base).toBe(b.value);
          expect(Number.isFinite(b.base)).toBe(true);
          expect(b.max).toBeGreaterThanOrEqual(b.base);
          if (b.kind === 'level') expect(b.max).toBe(BALANCE.minigames.prepare.levels);
        }
        // Cards: at most 4 (Sketchy Bridge has 4; with 4 or more the pop-up's right column
        // tightens to fit), at most [3] slots, upper-case labels.
        expect(cardsOf(popup, s).length).toBeLessThanOrEqual(4);
        for (const c of cardsOf(popup, s)) {
          expect(c.slots).toBeGreaterThan(0);
          expect(c.slots).toBeLessThanOrEqual(BALANCE.minigames.prepare.cardSlots);
          expect(c.title).toBe(c.title.toUpperCase());
          for (const e of c.effects) expect(e.label).toBe(e.label.toUpperCase());
        }
      }
    },
  );

  it.each(READY.map((m) => [m.name, m] as const))(
    '%s: filling every slot changes only the values, never the bars’ tier values',
    (_, info) => {
      const popup = POPUPS[info.id]!;
      const s = { ...defaultSettings(info), tier: 3, hikers: HIKERS };
      const slots = slotsFor(cardsOf(popup, s));
      const after = applyPrepare(s, slots, fillAll(slots));
      const before = popup.bars(s);
      const changed = popup.bars(after);
      expect(changed.map((b) => b.id)).toEqual(before.map((b) => b.id));
      changed.forEach((b, k) => {
        expect(b.base).toBe(before[k]!.base);
        expect(b.max).toBeGreaterThanOrEqual(b.value);
      });
    },
  );
});

describe('rule lines show only when they apply', () => {
  it('Trail Map: the sign line only when there are signs', () => {
    const tm = POPUPS.trailMap!;
    const signs = (n: number) =>
      tm.rules({ tier: 3, signs: n }).some((r) => text(r.text).includes('every sign'));
    expect(signs(2)).toBe(true);
    expect(signs(0)).toBe(false);
  });

  it('Dodge: an animal’s lines only at the tiers they come, tagged', () => {
    const d = POPUPS.dodge!;
    const lines = (animal: string, tier: number) =>
      d.rules({ animal, tier, level: 'auto' }).map((r) => [text(r.text), r.when ?? '']);
    expect(lines('bees', 1)).toEqual([
      ['A hiker who loses every heart is out. The others keep going.', ''],
    ]);
    expect(lines('bees', 3)).toContainEqual([
      'Bees can come in waves from both sides.',
      'TIER III AND UP',
    ]);
    // Bullet Ring from Tier IV only; the gray traps always.
    expect(lines('gunBear', 3).map(([t]) => t)).not.toContain(
      'Bullet rings fly out from the top. Find the gaps.',
    );
    expect(lines('gunBear', 4)).toContainEqual([
      'Bullet rings fly out from the top. Find the gaps.',
      'TIER IV AND UP',
    ]);
    expect(lines('swordBear', 3)).toContainEqual(['The box can shrink.', 'TIER III AND UP']);
  });

  it('Dodge: the Woods Monster’s fire and rune circles by tier, ahead of the shrink (76 §9)', () => {
    const d = POPUPS.dodge!;
    const lines = (tier: number, floor = 'none') =>
      d.rules({ animal: 'monster', tier, level: 'auto', floor }).map((r) => text(r.text));
    // The words as of 82 (the top wave first, the pull and the orange circle).
    const fire =
      'Fire comes from the top, then the bottom. Find a column with no "!" at either end.';
    expect(lines(1)).toEqual([
      'A hiker who loses every heart is out. The others keep going.',
      fire,
      'Rune circles pull you in and slow you.',
      'At half time the box shrinks, and the lights can go out.',
    ]);
    expect(lines(2)).toContain('Rune circles: purple pulls you in and slows you, red hurts.');
    for (const tier of [3, 4, 5]) {
      expect(lines(tier)).toContain(
        'Rune circles: purple pulls you in, red hurts, yellow throws stars out but speeds you up, orange draws stars in, blue means get inside.',
      );
    }
    // With a floor line too, the four-line cap keeps the fire and the circles.
    const hot = lines(3, 'hot');
    expect(hot).toHaveLength(BALANCE.minigames.prepare.ruleLines);
    expect(hot).toContain(fire);
    expect(hot.some((l) => l.startsWith('Rune circles'))).toBe(true);
  });

  it('Abandoned Ranger Station: hiding keeps you safe; the areas’ line only at Tiers IV and V', () => {
    const p = POPUPS.creepyStation!;
    const how = text(p.howToPlay({ tier: 1 }));
    expect(how).toContain('Hiding in a barrel or locker always keeps you safe.');
    expect(how).not.toContain('before it catches you');
    const lines = (tier: number) => p.rules({ tier }).map((r) => [text(r.text), r.when ?? '']);
    expect(lines(3).some(([t]) => t!.includes('lead'))).toBe(false);
    expect(lines(4)).toContainEqual(['A door leads to the next area.', 'TIER IV']);
    expect(lines(5)).toContainEqual(['A door and stairs lead on. One bear follows you.', 'TIER V']);
    // The tier comes from the table: the lowest tier with that many areas.
    const tiers = BALANCE.minigames.creepyStation.tiers as Record<number, { areas: number }>;
    const was = [3, 4, 5].map((k) => tiers[k]!.areas);
    try {
      tiers[3]!.areas = 2;
      tiers[4]!.areas = 3;
      expect(lines(3)).toContainEqual(['A door leads to the next area.', 'TIER III']);
      expect(lines(5)).toContainEqual([
        'A door and stairs lead on. One bear follows you.',
        'TIER IV AND UP',
      ]);
    } finally {
      [3, 4, 5].forEach((k, i) => (tiers[k]!.areas = was[i]!));
    }
    expect(lines(4)).toContainEqual(['A door leads to the next area.', 'TIER IV']);
  });

  it('Raccoon Shuffle: the take-away line only from Tier III', () => {
    const rs = POPUPS.raccoonShuffle!;
    const takes = (tier: number) => rs.rules({ tier }).some((r) => text(r.text).includes('takes'));
    expect(takes(2)).toBe(false);
    expect(takes(3)).toBe(true);
  });
});

describe('How to play uses this run’s numbers after Prepare', () => {
  it('Dodge: Bear Spray shortens “Survive for” and the SURVIVE bar', () => {
    const d = POPUPS.dodge!;
    const s = { animal: 'bear', tier: 3, hikers: HIKERS };
    const slots = slotsFor(cardsOf(d, s));
    const spray = slots.find((x) => x.card.id === 'bearSpray')!;
    const fills: Fills = {
      [spray.key]: { hiker: 'mom', thing: { kind: 'item', id: 'bearSpray' }, effect: 'bearSpray' },
    };
    const after = applyPrepare(s, slots, fills);
    const before = d.bars(s).find((b) => b.id === 'survive')!;
    const bar = d.bars(after).find((b) => b.id === 'survive')!;
    expect(bar.value).toBe(Math.round(before.base * 0.75));
    expect(text(d.howToPlay(after))).toContain(`Survive for ${bar.value} seconds.`);
    expect(text(d.howToPlay(s))).toContain(`Survive for ${before.base} seconds.`);
  });
});

describe('Dodge’s cards', () => {
  const titles = (animal: string) =>
    cardsOf(POPUPS.dodge!, { animal, tier: 2 }).map((c) => `${c.title}:${c.color}:${c.slots}`);

  it('match 24-challenges-reset.md, section 5, by animal; the Woods Monster allows +1 heart only', () => {
    // SMOKE for every animal (Nov 26 evening): longer warnings; bees also lose 1 a wave.
    expect(titles('bees')).toEqual(['BANDAGES:green:3', 'FOOD:green:2', 'SMOKE:red:1']);
    expect(titles('gunBear')).toEqual([
      'BANDAGES:green:3',
      'FOOD:green:2',
      'SMOKE:red:1',
      'BEAR SPRAY:red:1',
      'SANDBAGS:red:1',
    ]);
    expect(titles('ants')).toEqual([
      'BANDAGES:green:3',
      'FOOD:green:2',
      'SMOKE:red:1',
      'SALT LINE:red:2',
    ]);
    const monster = cardsOf(POPUPS.dodge!, { animal: 'monster', tier: 5 });
    expect(monster.map((c) => c.effects.map((e) => e.id))).toEqual([['lives']]);
  });

  it('SLOWER takes a level off ATTACK SPEED; SMOKE takes a bee off each wave', () => {
    const s = { animal: 'bees', tier: 2, hikers: HIKERS };
    const slots = slotsFor(cardsOf(POPUPS.dodge!, s));
    const fills: Fills = {
      'slower:0': {
        hiker: 'mom',
        thing: { kind: 'resource', id: 'fish' },
        effect: 'slower',
      },
      'smoke:0': { hiker: 'mom', thing: { kind: 'resource', id: 'oil' }, effect: 'smoke' },
    };
    const bars = POPUPS.dodge!.bars(applyPrepare(s, slots, fills));
    expect(bars.find((b) => b.id === 'speed')).toMatchObject({ base: 5, value: 4, max: 10 });
    const bees = bars.find((b) => b.id === 'bees')!;
    expect(bees.value).toBe(bees.base - 1);
  });
});

describe('Floor Is Lava’s pop-up names every foe in play (52, section 6)', () => {
  const rules = (tier: number) =>
    POPUPS.floorIsLava!.rules({ tier } as MinigameSettings)
      .map((r) => text(r.text))
      .join(' ');
  it('bats from Tier II, embers from III, crows and more hits from IV, all still there at V', () => {
    expect(rules(1)).not.toContain('Bats');
    expect(rules(2)).toContain('Bats flap back and forth.');
    for (const tier of [3, 4, 5]) {
      expect(rules(tier)).toContain('Bats flap back and forth.');
      expect(rules(tier)).toContain('Embers float up from the lava.');
    }
    for (const tier of [4, 5]) {
      expect(rules(tier)).toContain('Crows dive from the rim.');
      expect(rules(tier)).toContain('They take more hits.');
    }
  });
});
