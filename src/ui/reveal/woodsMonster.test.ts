/**
 * The Woods Monster on screen (84-woods-monster-entrance-gift-and-song.md):
 * his entrance step by step, the press his Dodge waits for, his tomes, how
 * long his Dodge lasts, the trail log, and his seen key for the Gallery and
 * the Art wall (53-dec-7-fixes-games-and-dodge-weather.md, section 17).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { WOODS_MONSTER_ID } from '../../content/minigameChallenges';
import { fixtureGame, run } from '../../engine/test/fixtures';
import type { GameState, MonsterGift } from '../../engine/types';
import { TILE_BY_KEY, tileOpen, WOODS_MONSTER_KEY } from '../../minigames/galleryTiles';
import { revealedKeys } from '../../store/metGames';
import { popupFor } from '../challenge/minigameOnTile';
import { describeLog } from '../log/describeLog';
import { GiftTomes } from './GiftTomes';
import { giftLine, giftLook, ITEM_TOMES, nextTome } from './monsterGifts';
import { HIS_GIFT_SONG, HIS_SONG } from './monsterSong';
import {
  MONSTER_WORDS,
  monsterCues,
  monsterCuesOnSkip,
  monsterFrame,
  monsterPress,
  resumeAt,
  skipTo,
  tomesAt,
  WORD_COLORS,
  wordColor,
  type MonsterOptions,
} from './monsterTimeline';
import { passedAsOpened, revealCardsFor } from './revealFor';
import { faceUpAt, revealFrame } from './revealTimeline';
import { WoodsMonsterEntrance } from './WoodsMonsterEntrance';

const M = BALANCE.ui.cardReveal.monster;

/** Ash and Birch land on L, whose card (not seen) the Woods Monster takes. */
function metHim(cardId = 'bee-attack', shownTier = 2): GameState {
  const s = fixtureGame({ seed: 5, challenges: true });
  s.section.tiles.L!.revealedCard = {
    cardId,
    tier: Math.min(3, shownTier) as 1 | 2 | 3,
    scale: shownTier > 3 ? BALANCE.challenges.tierScale ** (shownTier - 3) : 1,
    shownTier,
    hidden: true,
  };
  s.debugMonster = true;
  return run(s, { type: 'moveAll', hikerId: 'ash', toTileId: 'L', bring: ['birch'] });
}

/** He takes the opportunity on L instead, for his gift. */
function metHisGift(): GameState {
  const s = fixtureGame({ seed: 5, challenges: true });
  s.section.tiles.L!.revealedCard = { cardId: 'nap-time', tier: 2, scale: 1, hidden: true };
  s.debugMonster = true;
  return run(s, { type: 'moveAll', hikerId: 'ash', toTileId: 'L', bring: ['birch'] });
}

describe('84 section 2: the card his entrance deals', () => {
  it('the real card he’s about to take, at its own tier, with its own music', () => {
    const s = metHim('bee-attack', 2);
    expect(s.challenge?.cardId).toBe(WOODS_MONSTER_ID);
    const [card, ...rest] = revealCardsFor(s.challenge!);
    expect(rest).toEqual([]);
    expect(card).toMatchObject({
      cardId: 'bee-attack',
      kind: 'challenge',
      tier: 2,
      monster: 'dodge',
      music: { place: 'minigame', game: 'dodge', tier: 2 },
    });
    expect(card!.music).not.toHaveProperty('boss');
    expect(card!.poster).toMatch(/bee/);
  });

  it('an opportunity for his gift, on an opportunity’s back', () => {
    const [card] = revealCardsFor(metHisGift().challenge!);
    expect(card).toMatchObject({ cardId: 'nap-time', kind: 'opportunity', monster: 'gift' });
  });

  it('Minigame Master never passes him: he has no passed reveal', () => {
    const s = metHim('bee-attack', 4);
    const opened = s.log.findLast((e) => e.kind === 'challengeOpened')!;
    const passed = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: [...s.challenge!.hikerIds] },
      spent: [],
    });
    expect(passed.challenge).toBeUndefined();
    expect(passedAsOpened(passed, opened.id)).toEqual([]);
  });
});

describe('84 section 2: his entrance, step by step', () => {
  const dodge: MonsterOptions = { version: 'dodge', reduced: false };
  const gift: MonsterOptions = { version: 'gift', reduced: false };
  const calm = (o: MonsterOptions): MonsterOptions => ({ ...o, reduced: true });
  const all = [dodge, gift, calm(dodge), calm(gift)];

  it('deals and flips the card as every card does, before he comes', () => {
    for (const o of all) {
      const plain = { faceUp: false, reduced: o.reduced };
      const comes = M[o.version].vhs[0];
      expect(faceUpAt(plain)).toBeLessThan(comes);
      for (let t = 0; t < comes; t += 0.05) {
        const f = monsterFrame(t, o);
        expect(f.reveal).toEqual(revealFrame(t, plain));
        expect([f.vhs, f.arms, f.him, f.covers]).toEqual([0, null, null, false]);
      }
    }
  });

  it('he comes at [2.45] s, or [2.2] s for the gift: the VHS, then the map is covered', () => {
    expect(M.dodge.vhs[0]).toBe(2.45);
    expect(M.gift.vhs[0]).toBe(2.2);
    for (const o of all) {
      const at = M[o.version];
      expect(monsterFrame(at.vhs[1] + 0.01, o)).toMatchObject({ vhs: 1, covers: true, dim: 0 });
    }
  });

  it('his arm drags the card off whole; his two hands tear the gift’s in two', () => {
    const mid = (o: MonsterOptions) => {
      const [a, b] = M[o.version].pull;
      return monsterFrame((a + b) / 2, o);
    };
    expect(mid(dodge)).toMatchObject({ halves: null, card: { whole: true }, arms: { grip: true } });
    expect(mid(dodge).card.x).toBeGreaterThan(50);
    expect(mid(gift).halves!.out).toBeGreaterThan(50);
    expect(mid(gift).scraps).toBeGreaterThan(0);
    for (const o of [dodge, gift])
      expect(monsterFrame(M[o.version].pull[1] + 0.01, o)).toMatchObject({
        halves: null,
        card: { opacity: 0 },
      });
  });

  it('he stands up in two moves with a pause and one blink, then his eyes flare', () => {
    // Each version's own times, as its mock-up has them.
    const moves = { dodge: [2.1, 0.45, 1.25], gift: [1.8, 0.4, 1.1] };
    for (const o of [dodge, gift]) {
      const at = M[o.version];
      const [first, pause, second] = moves[o.version];
      expect(at.rise1[1] - at.rise1[0]).toBeCloseTo(first!);
      expect(at.rise2[0] - at.rise1[1]).toBeCloseTo(pause!);
      expect(at.rise2[1] - at.rise2[0]).toBeCloseTo(second!);
      const up = (t: number) => monsterFrame(t, o).him?.up ?? 0;
      const paused = up(at.rise1[1] + 0.01);
      expect(paused).toBeGreaterThan(0.4);
      expect(paused).toBeLessThan(0.8);
      expect(up(at.rise2[0] - 0.01)).toBeCloseTo(paused, 3);
      expect(up(at.rise2[1])).toBeCloseTo(1);
      expect(at.blink[0]).toBeGreaterThanOrEqual(at.rise1[1]);
      expect(at.blink[1]).toBeLessThanOrEqual(at.rise2[0]);
      expect(monsterFrame((at.blink[0] + at.blink[1]) / 2, o).him).toMatchObject({
        blink: true,
        glow: 0,
      });
      const flares = (at.flare[0] + at.flare[1]) / 2;
      expect(monsterFrame(flares, o).him!.flare).toBeCloseTo(1);
    }
  });

  it('his words are Wyatt’s, and the gift’s', () => {
    expect(MONSTER_WORDS).toEqual({
      dodge: ['THOSE WHO MISTREAT THE WOODS', 'WILL FACE MY WRATH.'],
      gift: ['THOSE WHO CARE FOR THE WOODS', 'WILL SHARE IN ITS GIFTS.'],
    });
  });

  it('the words step through the colors every [0.3] s, and hold the green under Reduced Motion', () => {
    expect(M.colorSec).toBe(0.3);
    const at = M.dodge.line1;
    const seen = Array.from({ length: 12 }, (_, i) => wordColor(at + 0.15 + i * 0.3, dodge));
    expect(seen).toEqual([...WORD_COLORS, ...WORD_COLORS]);
    // Never more than about 3 changes a second.
    let changes = 0;
    for (let t = at; t < at + 1; t += 0.01)
      if (wordColor(t, dodge) !== wordColor(t + 0.01, dodge)) changes++;
    expect(changes).toBeLessThanOrEqual(4);
    for (let t = at; t < at + 4; t += 0.1) expect(wordColor(t, calm(dodge))).toBe('#BAC995');
  });

  it('his song starts as he comes, cutting the card’s; the card’s own plays from its flip', () => {
    for (const o of all) {
      const cues = monsterCues(o);
      const at = (cue: string) => cues.find((c) => c.cue === cue)!.at;
      expect(at('song')).toBe(M[o.version].vhs[0]);
      expect(at('musicStop')).toBeLessThan(at('cardMusic'));
      expect(at('cardMusic')).toBeLessThan(at('song'));
      expect(cues.some((c) => c.cue === 'reach')).toBe(!o.reduced);
    }
    expect(HIS_SONG).toEqual({
      place: 'minigame',
      game: 'dodge',
      boss: true,
      immediate: true,
      cut: true,
    });
    // His gift's comes the same way (91, section 2.2).
    expect(HIS_GIFT_SONG).toEqual({ ...HIS_SONG, gift: true });
  });
});

describe('84 section 2.2: nothing reaches his Dodge before the press', () => {
  const o: MonsterOptions = { version: 'dodge', reduced: false };
  const wait = M.dodge.wait;

  it('he waits as long as it takes, with PRESS ANY BUTTON blinking', () => {
    for (let t = 0; t < 90; t += 0.25) {
      const f = monsterFrame(t, o);
      expect([f.open, f.done, f.glitch, f.static]).toEqual([false, false, 0, 0]);
    }
    expect(monsterFrame(wait - 0.01, o).prompt.opacity).toBe(0);
    const cycle = M.promptOnSec + M.promptOffSec;
    expect(cycle).toBe(1);
    expect(monsterFrame(wait + 3 * cycle + 0.25, o).prompt.opacity).toBe(1);
    expect(monsterFrame(wait + 3 * cycle + 0.75, o).prompt.opacity).toBe(0);
  });

  it('the press glitches out in [0.5] s, then his Dodge opens under the static', () => {
    expect(M.glitchSec).toBe(0.5);
    const pressedAt = wait + 2;
    const at = (t: number) => monsterFrame(pressedAt + t, o, { pressedAt });
    expect(at(0.25)).toMatchObject({ open: false, done: false, glitch: 0.5 });
    expect(at(0.5)).toMatchObject({ open: true, static: 1, done: false });
    expect(at(0.5 + M.clearSec)).toMatchObject({ open: true, static: 0, done: true });
  });

  it('a skip lands on his words, and the press is still needed', () => {
    const at = M.dodge;
    for (const t of [0.2, 2, at.pull[0], at.rise2[0]]) {
      expect(monsterPress(t, o)).toBe('skip');
      expect(skipTo(t, o)).toBe(at.line1);
    }
    // One more goes to the wait; only a press there goes on, and only once.
    expect(monsterPress(at.line1, o)).toBe('skip');
    expect(skipTo(at.line1, o)).toBe(wait);
    expect(monsterPress(wait, o)).toBe('go');
    expect(monsterPress(wait + 1, o, { pressedAt: wait })).toBe('none');
    expect(monsterFrame(skipTo(1, o), o)).toMatchObject({ open: false, him: { up: 1 } });
    // His song plays on; the card's sting isn't lost.
    expect(monsterCuesOnSkip(new Set())).toEqual(['sting', 'song']);
    expect(monsterCuesOnSkip(new Set(['sting', 'song']))).toEqual([]);
  });

  it('a hike reopened on him starts at the wait, his words up', () => {
    expect(resumeAt(o)).toBe(wait);
    expect(monsterFrame(wait, o)).toMatchObject({ open: false, covers: true });
    expect(monsterFrame(wait, o).words.map((w) => w.opacity)).toEqual([1, 1]);
  });

  it('Reduced Motion: no arms, shake or glitch; the card fades, he fades in standing, then static', () => {
    for (const version of ['dodge', 'gift'] as const) {
      const r: MonsterOptions = { version, reduced: true };
      const at = M[version];
      for (let t = 0; t < at.wait + 2; t += 0.04) {
        const f = monsterFrame(t, r);
        expect([f.arms, f.scraps, f.burst, f.glitch]).toEqual([null, null, 0, 0]);
        expect(Math.hypot(f.shake.x, f.shake.y)).toBe(0);
        if (f.him) expect([f.him.up, f.him.sway]).toEqual([1, 0]);
      }
      const half = monsterFrame((at.rise1[0] + at.rise1[1]) / 2, r).him!;
      expect(half.opacity).toBeCloseTo(0.5);
    }
    const r: MonsterOptions = { version: 'dodge', reduced: true };
    const mid = monsterFrame((M.dodge.pull[0] + M.dodge.pull[1]) / 2, r).card;
    expect(mid.opacity).toBeLessThan(1);
    expect(mid.x).toBe(0);
    const f = monsterFrame(wait + 0.25, r, { pressedAt: wait });
    expect([f.glitch, f.static]).toEqual([0, 0.5]);
    // The prompt doesn't blink.
    for (let t = wait + 0.3; t < wait + 4; t += 0.1)
      expect(monsterFrame(t, r).prompt.opacity).toBe(1);
  });
});

describe('84 section 4: his tomes on screen', () => {
  const o: MonsterOptions = { version: 'gift', reduced: false };

  it('a press never opens anything: a tome has to be picked', () => {
    for (let t = 0; t < 60; t += 0.5) expect(monsterPress(t, o)).not.toBe('go');
    expect(monsterFrame(60, o)).toMatchObject({ tomes: true, done: false });
    expect(tomesAt()).toBeGreaterThan(M.gift.wait);
  });

  it('after the pick he sinks, the screen clears, and it’s over', () => {
    const pickedAt = tomesAt() + 1;
    const at = (t: number) => monsterFrame(pickedAt + t, o, { pickedAt });
    expect(at(1)).toMatchObject({ vhs: 1, covers: true, done: false, him: { up: 1 } });
    expect(at(M.gifts.vhsOut[0] + 0.1).covers).toBe(false);
    const end = Math.max(M.gifts.sink[0] + M.gifts.sink[1], M.gifts.vhsOut[0] + M.gifts.vhsOut[1]);
    expect(at(end + 0.01)).toMatchObject({ vhs: 0, him: null, done: true });
  });

  it('the arrows go from tome to tome, as far as the ends', () => {
    expect(nextTome(null, 'ArrowRight', 3)).toBe(0);
    expect(nextTome(null, 'ArrowLeft', 3)).toBe(2);
    expect(nextTome(0, 'ArrowRight', 3)).toBe(1);
    expect(nextTome(2, 'ArrowRight', 3)).toBe(2);
    expect(nextTome(0, 'ArrowLeft', 3)).toBe(0);
  });

  it('every gift has its tomes’ art, a label, what it does, its line and its log line', () => {
    const gifts: MonsterGift[] = [
      { kind: 'appetite' },
      { kind: 'energy' },
      { kind: 'morale' },
      { kind: 'heal' },
      { kind: 'item' },
      ...BALANCE.woodsMonster.gifts.conditions.map((condition): MonsterGift => ({
        kind: 'condition',
        condition,
      })),
    ];
    const files = Object.keys(import.meta.glob('/public/assets/woods-monster/*.png')).map((f) =>
      f.split('/').at(-1),
    );
    for (const g of gifts) {
      const look = giftLook(g);
      for (const file of [look.tome, look.open]) expect(files).toContain(file.split('/').at(-1));
      for (const words of [look.label, look.sub, look.result, giftLine(g)]) {
        expect(words.length).toBeGreaterThan(5);
        expect(words).not.toMatch(/undefined|\[|\]/);
      }
    }
    for (const t of ITEM_TOMES) expect(files).toContain(t.tome.split('/').at(-1));
    expect(giftLook({ kind: 'item' }).sub).toBe('A RANDOM TIER IV ITEM');
    expect(giftLook({ kind: 'condition', condition: 'inspired' }).label).toBe('INSPIRED · 3 DAYS');
  });

  it('draws the replaced card’s back, his words, and one button a tome', () => {
    const draw = (s: GameState) =>
      renderToStaticMarkup(
        createElement(WoodsMonsterEntrance, {
          card: revealCardsFor(s.challenge!)[0]!,
          version: s.challenge!.gifts ? 'gift' : 'dodge',
          ...(s.challenge!.gifts ? { gifts: s.challenge!.gifts } : {}),
          biome: 'meadow',
          landDelaySec: 1,
          onOpen() {},
          onPick() {},
          onDone() {},
        }),
      );
    const his = draw(metHim('bee-attack', 2));
    expect(his).toContain('cards/backs/challenge-2.webp');
    expect(his).toContain('data-full-window');
    for (const line of [...MONSTER_WORDS.dodge, 'PRESS ANY BUTTON']) expect(his).toContain(line);
    const held = draw(metHisGift());
    expect(held).toContain('cards/backs/opportunity-2.webp');
    expect(held).toContain(MONSTER_WORDS.gift[0]);
    expect(held).not.toContain('PRESS ANY BUTTON');
    const s = metHisGift();
    const tomes = renderToStaticMarkup(
      createElement(GiftTomes, {
        gifts: s.challenge!.gifts!,
        reduced: false,
        picked: null,
        onPick() {},
      }),
    );
    expect(tomes.match(/<button/g)).toHaveLength(3);
    expect(tomes).toContain('PICK ONE GIFT FOR THE WHOLE PARTY');
  });
});

describe('84 section 3: his Dodge', () => {
  it('Dodge with the monster, one tier up, and the replaced card’s punishment', () => {
    const s = metHim('bear-attack', 2);
    const pop = popupFor(s, s.challenge!)!;
    expect(pop).toMatchObject({
      id: WOODS_MONSTER_ID,
      name: 'The Woods Monster',
      tier: 3,
      minigame: 'dodge',
      flavor: 'Something big was waiting where the challenge should have been.',
    });
    expect(pop.settings).toMatchObject({ animal: 'monster', tier: 3 });
    expect(pop.ifHit).toEqual([
      {
        who: 'each',
        label: 'Each hiker who fails:',
        value: expect.stringMatching(
          /^Bleeding for \d+ phases; at Tier III and up, 1 injury too\.$/,
        ),
      },
    ]);
  });

  it('lasts Dodge’s length at his tier, longer the less Abundance there is (section 3.2)', () => {
    const lengthAt = (abundance: number, shownTier: number) => {
      const s = { ...metHim('bee-attack', shownTier), abundance };
      return popupFor(s, s.challenge!)!.settings!.length;
    };
    const sec = BALANCE.minigames.dodge.tiers;
    expect(lengthAt(0, 2)).toBe(sec[3].lengthSec * 1.5);
    expect(lengthAt(15, 2)).toBe(sec[3].lengthSec);
    // The mock-up's: Tier III at Abundance 6 is 39 seconds.
    expect(lengthAt(6, 2)).toBe(39);
    expect(lengthAt(0, 4)).toBe(Math.round(sec[5].lengthSec * 1.5));
    // Any other Dodge keeps its own.
    const bees = metHim();
    delete bees.challenge!.replaced;
    bees.challenge!.cardId = 'bee-attack';
    expect(popupFor(bees, bees.challenge!)!.settings).not.toHaveProperty('length');
  });

  it('a card’s own fail words become plain ones', () => {
    const s = metHim('leaf-search', 1);
    expect(popupFor(s, s.challenge!)!.ifHit[0]).toMatchObject({
      label: 'Each hiker who fails:',
      value: expect.stringMatching(/^Lose \d+ Appetite\.$/),
    });
  });
});

describe('53 section 17: the log, the Gallery and the Art wall', () => {
  it('the trail log says what he replaced', () => {
    const lines = describeLog(metHim('bee-attack', 2), 20).map((l) => l.text);
    expect(lines).toContain('The Woods Monster was waiting where Bee Attack! should have been.');
  });

  it('says who failed and what the Abundance got, or that everyone passed (84, section 3.3)', () => {
    const end = (cardId: string, fail: number) => {
      const s = metHim(cardId, 2);
      s.abundance = 6;
      const ids = s.challenge!.hikerIds;
      const after = run(s, {
        type: 'resolveMinigameChallenge',
        outcome: { passed: ids.slice(fail) },
        spent: [],
      });
      return describeLog(after, 30).map((l) => l.text);
    };
    expect(end('bee-attack', 2)).toContain(
      'The Woods Monster took Bee Attack! Ash and Birch failed: +8 Abundance.',
    );
    expect(end('bee-attack', 0)).toContain('The Woods Monster took Bee Attack! Everyone passed.');
  });

  it('says what his gift was', () => {
    const s = metHisGift();
    const line = giftLine(s.challenge!.gifts![0]!);
    const after = run(s, { type: 'takeMonsterGift', pick: 0 });
    expect(describeLog(after, 30).map((l) => l.text)).toContain(line);
  });

  it('his key counts as seen once met; the card he replaced doesn’t', () => {
    const s = metHim('bee-attack', 2);
    const keys = revealedKeys(s, 0);
    expect(keys).toContain(WOODS_MONSTER_ID);
    expect(keys).not.toContain('bee-attack');
  });

  it('his Gallery tile opens once he’s been met', () => {
    const tile = TILE_BY_KEY.get(WOODS_MONSTER_KEY)!;
    expect(tileOpen(tile, { seenCards: [], metGames: [] }, false)).toBe(false);
    expect(tileOpen(tile, { seenCards: [WOODS_MONSTER_ID], metGames: [] }, false)).toBe(true);
    // His card has no tile of its own: Dodge's Woods Monster tile is his.
    expect(TILE_BY_KEY.get(WOODS_MONSTER_ID)).toBeUndefined();
  });
});
