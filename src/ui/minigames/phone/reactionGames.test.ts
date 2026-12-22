/**
 * The Reaction and rhythm games on a phone (60-phone-controls.md, sections
 * 8, 8.4, 8.5, 8.7, 8.8 and 8.9; words from 59-60-game-text.md): each game
 * has its scheme with the strips and on-game gestures §8's table lists, the
 * pop-up's phone rows in the game text's words, the component reading it,
 * and the plain rules (Fallen Branch's strokes, Rock Skipping's and Fly
 * Block's swipes, the phone's How to play for Incoming Bike! and Rock
 * Skipping).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { POPUPS } from '../../../minigames/popups';
import type { PhoneRow, TouchInput } from '../../../minigames/popups/types';
import { BEEKOUT_PHONE } from '../beekout/phoneBeekout';
import { COASTAL_CLIFF_PHONE } from '../coastalCliff/phoneCoastalCliff';
import { EMBER_WATCH_PHONE, emberWatchPhoneHint } from '../emberWatch/phoneEmberWatch';
import { FLY_BLOCK_PHONE, swipeStep } from '../flyBlock/phoneFlyBlock';
import {
  FALLEN_BRANCH_PHONE,
  FLY_SWATTER_PHONE,
  INCOMING_BIKE_PHONE,
  sawSwipe,
  sawSwipeAt,
  SIZE_UP_PHONE,
  TRAIL_BLAZES_PHONE,
  WRONG_TURN_PHONE,
  type SawSwipe,
} from '../quick/phoneQuick';
import { ROCK_SKIPPING_PHONE, swipeKey } from '../rockSkipping/phoneRockSkipping';
import { SLEEPING_BEAR_PHONE } from '../sleepingBear/phoneSleepingBear';
import { SQUIRREL_THEFT_PHONE } from '../squirrelTheft/phoneSquirrelTheft';
import { TRAIL_BLOCKS_PHONE } from '../trailBlocks/phoneTrailBlocks';
import { WHACKOON_PHONE } from '../whackoon/phoneWhackoon';
import type { PhoneControl, PhoneScheme } from './scheme';
import beekoutSource from '../beekout/Beekout.tsx?raw';
import cliffSource from '../coastalCliff/CoastalCliff.tsx?raw';
import emberSource from '../emberWatch/EmberWatch.tsx?raw';
import flyBlockSource from '../flyBlock/FlyBlock.tsx?raw';
import branchSource from '../quick/FallenBranch.tsx?raw';
import swatterSource from '../quick/FlySwatter.tsx?raw';
import bikeSource from '../quick/IncomingBike.tsx?raw';
import sizeSource from '../quick/SizeUp.tsx?raw';
import blazesSource from '../quick/TrailBlazes.tsx?raw';
import turnSource from '../quick/WrongTurn.tsx?raw';
import skipSource from '../rockSkipping/RockSkipping.tsx?raw';
import bearSource from '../sleepingBear/SleepingBear.tsx?raw';
import squirrelSource from '../squirrelTheft/SquirrelTheft.tsx?raw';
import blocksSource from '../trailBlocks/TrailBlocks.tsx?raw';
import whackSource from '../whackoon/Whackoon.tsx?raw';
import { unmarked } from '../../../test/tri';

/** A strip's control in short; ◀ and ▶ without the plain-text mark the strings carry (63, section 5.1). */
const short = (c: PhoneControl): string =>
  c.kind === 'stick'
    ? `stick ${c.label}`
    : c.kind === 'button'
      ? `button ${unmarked(c.label)}`
      : c.kind === 'toggle'
        ? `toggle ${c.halves.join('/')}`
        : c.kind === 'pad'
          ? `pad ${unmarked(c.label)}`
          : `note ${c.text}`;

const word = (i: TouchInput): string =>
  i === 'or'
    ? 'or'
    : 'stick' in i
      ? `${i.stick === 'LEFT' ? 'Left' : 'Right'} stick`
      : 'swipe' in i
        ? `Swipe ${i.swipe}`
        : 'button' in i
          ? unmarked(i.button)
          : 'gesture' in i
            ? i.gesture
            : unmarked(i.finger);
const rowWords = (r: PhoneRow) => `${r.action}: ${r.inputs.map(word).join(' ')}`;
/** The game text's words and ours, the same but for commas, capitals and the apostrophe's shape. */
const plain = (t: string) =>
  t.replace(/,/g, '').replace(/’/g, "'").replace(/\s+/g, ' ').toLowerCase();

interface Expect {
  scheme: PhoneScheme;
  source: string;
  left: string[];
  right: string[];
  onGame: string[];
  /** The game text's "Phone Controls rows". */
  rows: string[];
}

/** §8's Reaction and rhythm table. */
const REACTION: Record<string, Expect> = {
  beekout: {
    scheme: BEEKOUT_PHONE,
    source: beekoutSource,
    left: [],
    right: ['button LAUNCH'],
    onGame: ['drag', 'tap'],
    rows: ['MOVE: Drag', 'LAUNCH: LAUNCH, or tap'],
  },
  coastalCliff: {
    scheme: COASTAL_CLIFF_PHONE,
    source: cliffSource,
    left: ['button ◀ RUN'],
    right: ['button JUMP', 'button RUN ▶'],
    onGame: [],
    rows: ['RUN: ◀ RUN and RUN ▶ in turn', 'JUMP: JUMP'],
  },
  emberWatch: {
    scheme: EMBER_WATCH_PHONE,
    source: emberSource,
    // AIM: TAP · STICK (63, section 11).
    left: ['stick AIM'],
    right: ['button THROW'],
    onGame: ['tap'],
    rows: ['AIM: Tap where', 'AIM: Left stick THROW'],
  },
  flyBlock: {
    scheme: FLY_BLOCK_PHONE,
    source: flyBlockSource,
    // The swat (76, section 8.2): SWAT under ◀, or a tap on the game.
    left: ['button ◀', 'button SWAT'],
    right: ['button ▶'],
    onGame: ['swipe', 'tap'],
    rows: ['MOVE: Hold ◀ or ▶, or swipe', 'SWAT: Tap the game, or SWAT'],
  },
  flySwatter: {
    scheme: FLY_SWATTER_PHONE,
    source: swatterSource,
    left: [],
    right: [],
    onGame: ['tap'],
    rows: ['SWAT: Tap'],
  },
  incomingBike: {
    scheme: INCOMING_BIKE_PHONE,
    source: bikeSource,
    left: [],
    right: [],
    onGame: ['swipe', 'double tap'],
    rows: ['HOP ASIDE: Do what the bubble shows: a swipe, a double tap, or swipes in a row'],
  },
  rockSkipping: {
    scheme: ROCK_SKIPPING_PHONE,
    source: skipSource,
    left: [],
    right: [],
    onGame: ['swipe'],
    rows: ["SKIP: Swipe the arrow's way"],
  },
  sizeUp: {
    scheme: SIZE_UP_PHONE,
    source: sizeSource,
    left: [],
    right: [],
    onGame: ['tap'],
    rows: ['GROW: Tap +', 'SHRINK: Tap −', 'LOCK IN: Tap LOCK IN'],
  },
  sleepingBear: {
    scheme: SLEEPING_BEAR_PHONE,
    source: bearSource,
    left: [],
    right: ['button SNEAK'],
    onGame: ['hold'],
    rows: ['SNEAK: Hold', 'FREEZE: Let go'],
  },
  squirrelTheft: {
    scheme: SQUIRREL_THEFT_PHONE,
    source: squirrelSource,
    // AIM: TAP · STICK (63, section 11).
    left: ['stick AIM'],
    right: ['button THROW'],
    onGame: ['tap'],
    rows: ['AIM: Tap where', 'AIM: Left stick THROW'],
  },
  trailBlazes: {
    scheme: TRAIL_BLAZES_PHONE,
    source: blazesSource,
    left: [],
    right: ['button TAP'],
    onGame: ['tap'],
    rows: ['TAP: Tap anywhere'],
  },
  trailBlocks: {
    scheme: TRAIL_BLOCKS_PHONE,
    source: blocksSource,
    left: [],
    right: ['button TAP'],
    onGame: ['tap'],
    rows: ['TAP: Tap anywhere'],
  },
  whackoon: {
    scheme: WHACKOON_PHONE,
    source: whackSource,
    left: [],
    right: [],
    onGame: ['tap'],
    rows: ['WHACK: Tap'],
  },
  wrongTurn: {
    scheme: WRONG_TURN_PHONE,
    source: turnSource,
    left: ['button ◀ TURN'],
    right: ['button TURN ▶'],
    onGame: ['tap'],
    rows: ['TURN: ◀ TURN or TURN ▶'],
  },
  fallenBranch: {
    scheme: FALLEN_BRANCH_PHONE,
    source: branchSource,
    left: ['button ◀ SAW'],
    right: ['button SAW ▶'],
    onGame: ['swipe'],
    rows: ['SAW: Swipe back and forth, or ◀ SAW and SAW ▶ in turn'],
  },
};

describe('every Reaction and rhythm game has its phone scheme (section 8)', () => {
  it.each(Object.entries(REACTION))('%s: the strips and the gestures the table lists', (id, e) => {
    expect(e.scheme.game).toBe(id);
    expect((e.scheme.left ?? []).map(short)).toEqual(e.left);
    expect((e.scheme.right ?? []).map(short)).toEqual(e.right);
    expect((e.scheme.onGame ?? []).map((g) => g.gesture)).toEqual(e.onGame);
  });

  it.each(Object.entries(REACTION))(
    '%s: the pop-up’s phone rows, in the game text’s words',
    (id, e) => {
      const rows = POPUPS[id]?.phoneControls ?? [];
      expect(rows.map(rowWords).map(plain)).toEqual(e.rows.map(plain));
    },
  );

  it.each(Object.entries(REACTION))('%s: the computer’s rows name no finger (by device)', (id) => {
    const computer = POPUPS[id]!.controls.flatMap((c) => c.inputs);
    // The shared tapRow's "Click or Tap" stays as it is.
    const fingers = computer.filter((i) => i !== 'or' && 'finger' in i && i.finger !== 'Tap');
    expect(fingers).toEqual([]);
  });

  it.each(Object.entries(REACTION))('%s: the game reads its scheme', (_id, e) => {
    expect(e.source).toMatch(/usePhoneInput\(\s*[A-Z_]+_PHONE/);
    expect(e.source).not.toContain('<Pad');
    expect(e.source).not.toContain('isPhone');
  });

  it('the phone hints are the game text’s', () => {
    expect(BEEKOUT_PHONE.hint).toBe('DRAG THE PADDLE · LAUNCH THE BEE');
    expect(unmarked(COASTAL_CLIFF_PHONE.hint!)).toBe(
      'TAP ◀ AND ▶ IN TURN TO RUN · JUMP BEFORE THE EDGE',
    );
    expect(unmarked(FLY_BLOCK_PHONE.hint!)).toBe(
      'HOLD ◀ OR ▶ TO MOVE ROUND THE RING. TAP TO SWAT.',
    );
    expect(INCOMING_BIKE_PHONE.hint).toBe('DO WHAT THE BUBBLE SHOWS BEFORE ITS RING CLOSES');
    expect(ROCK_SKIPPING_PHONE.hint).toBe("SWIPE THE ARROW'S WAY BEFORE EACH RING CLOSES");
    expect(unmarked(WRONG_TURN_PHONE.hint!)).toBe('TURN WITH ◀ AND ▶');
    expect(FALLEN_BRANCH_PHONE.hint).toBe("SWIPE BACK AND FORTH IN TIME. CUT EVERYONE'S LOG.");
    expect(emberWatchPhoneHint(1)).toBe('TAP WHERE TO THROW WATER · LOSE NO MORE THAN 1 TENT');
    expect(EMBER_WATCH_PHONE.hints?.stick).toBe('AIM WITH THE STICK · HOLD THROW TO SPLASH');
    expect(SQUIRREL_THEFT_PHONE.hints?.stick).toBe('AIM WITH THE STICK · PRESS THROW');
  });

  it('the strips’ buttons hold the games’ own keys', () => {
    expect(TRAIL_BLAZES_PHONE.right?.[0]).toMatchObject({ key: ' ' });
    expect(TRAIL_BLOCKS_PHONE.right?.[0]).toMatchObject({ key: ' ' });
    expect(BEEKOUT_PHONE.right?.[0]).toMatchObject({ key: ' ' });
    expect(COASTAL_CLIFF_PHONE.right?.[0]).toMatchObject({ label: 'JUMP', key: ' ' });
    for (const s of [FLY_BLOCK_PHONE, WRONG_TURN_PHONE, FALLEN_BRANCH_PHONE, COASTAL_CLIFF_PHONE]) {
      expect(s.left?.[0]).toMatchObject({ key: 'a' });
      expect(s.right?.at(-1)).toMatchObject({ key: 'd' });
    }
    // SNEAK is a hold on the game's own (section 8.9), not a key.
    expect(SLEEPING_BEAR_PHONE.right?.[0]).not.toHaveProperty('key');
    expect(bearSource).toContain("useHoldAnywhere(phone, 'sneak'");
  });
});

describe('a phone’s How to play and rule lines (sections 8.4 and 8.5)', () => {
  const at = (tier: number) => ({ tier, hikers: 2 });
  const text = (id: string, tier: number) =>
    unmarked(
      POPUPS[id]!.phoneHowToPlay!(at(tier))
        .map((p) => p.text)
        .join(''),
    );
  const rules = (id: string, tier: number) =>
    POPUPS[id]!.phoneRules!(at(tier)).map((r) => r.text.map((p) => p.text).join(''));

  it('Incoming Bike!: the game text’s words; the combos and the crossed-out bubble by tier', () => {
    expect(text('incomingBike', 1)).toBe(
      'Bikers ride down the trail at you. Before each one’s ring closes, do what its bubble shows: a swipe, a double tap, or a few swipes in a row. Get it wrong and you stumble.',
    );
    expect(rules('incomingBike', 2)).toEqual([]);
    expect(rules('incomingBike', 3)).toEqual(['Two swipes in a row.']);
    expect(rules('incomingBike', 5)).toEqual([
      'Two swipes in a row.',
      'Three swipes in a row.',
      'A crossed-out bubble: do nothing.',
    ]);
    // The computer's keep their keys.
    expect(POPUPS.incomingBike!.rules(at(3)).map((r) => r.text[0]!.text)).toContain(
      'Two bikes can come at once.',
    );
  });

  it('Rock Skipping: “key” becomes “arrow” and “press” becomes “swipe”; no letters', () => {
    expect(plain(text('rockSkipping', 3))).toContain(
      plain("Swipe the arrow's way in each ring before it closes."),
    );
    expect(text('rockSkipping', 3)).not.toMatch(/\bkey\b|\bPress\b/);
    expect(rules('rockSkipping', 3)).toEqual(['Each ring is a little quicker than the last.']);
  });

  it('Wrong Turn and Ember Watch say the phone’s way (Claude’s call)', () => {
    expect(text('wrongTurn', 1)).toContain('◀ TURN and TURN ▶');
    // Ember Watch names no way to aim: the AIM switch's line (TAP or STICK) says it.
    expect(text('emberWatch', 1)).toContain('Throw water where you aim');
    expect(text('emberWatch', 1)).not.toMatch(/\b[Tt]ap\b|\b[Cc]lick\b/);
  });
});

describe('Fallen Branch: each change of direction is a stroke (section 8.8)', () => {
  const far = BALANCE.phone.reaction.fallenBranch.strokeTravel;
  /** Strokes along a path of x positions. */
  function strokes(xs: number[]): string[] {
    let sw: SawSwipe = sawSwipeAt(xs[0]!);
    const out: string[] = [];
    for (const x of xs.slice(1)) {
      const r = sawSwipe(sw, x);
      sw = r.swipe;
      if (r.stroke) out.push(r.stroke);
    }
    return out;
  }

  it('back and forth without lifting: a stroke each turn, alternating', () => {
    const path = [100, 110, 125, 140, 128, 115, 100, 112, 130, 118, 104];
    expect(strokes(path)).toEqual(['d', 'a', 'd', 'a']);
  });

  it('a shake under [10] is no stroke; the first stroke comes either way', () => {
    expect(strokes([100, 100 + far - 1, 100 + 2, 100 + far - 2])).toEqual([]);
    expect(strokes([100, 100 - far])).toEqual(['a']);
    // Going on the same way after a stroke moves the turning point, not a new stroke.
    expect(strokes([100, 100 + far, 150, 160, 160 - far + 1])).toEqual(['d']);
    expect(strokes([100, 100 + far, 160, 160 - far])).toEqual(['d', 'a']);
  });
});

describe('the swipes', () => {
  it('Rock Skipping: a swipe is its arrow key; diagonals are none', () => {
    expect(swipeKey('up')).toBe('ArrowUp');
    expect(swipeKey('left')).toBe('ArrowLeft');
    expect(swipeKey('up-left')).toBeNull();
  });

  it('Fly Block: right is clockwise, left back, up and down nothing', () => {
    expect(swipeStep('right')).toBe(1);
    expect(swipeStep('left')).toBe(-1);
    expect(swipeStep('up')).toBe(0);
  });

  it('Incoming Bike!: a single tap isn’t a sign; swipes and the double tap reach the game', () => {
    expect(bikeSource).toContain('onDoubleTap');
    expect(bikeSource).toContain('onSwipe');
    expect(bikeSource).not.toContain('onTap');
  });
});
