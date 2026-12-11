/**
 * The injury flash's strips and the party's plate (59-injuries-slots-and-
 * black-diamond.md, sections 1 and 3; words from 59-60-game-text.md).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { STARTING_PARTY } from '../../content/characters';
import { createGame, type GameEvent, type GameState, type InjurySource } from '../../engine';
import { enterTile } from '../../engine/actions/common';
import { addInjury } from '../../engine/stats';
import { lastBanner, PARTY_HEAL_LINE } from '../map/areaLook';
import { InjuryFlash } from './InjuryFlash';
import { PartyInjuries } from './PartyInjuries';
import {
  causeWords,
  groupHoldSec,
  injuryGroup,
  injuryStrips,
  landSec,
  leftBehindWords,
  partyInjuriesTip,
  slotsShown,
  slotTagWords,
  sourceIcon,
} from './injuryStrips';

const game = (difficulty: 'medium' | 'blackDiamond' = 'medium'): GameState =>
  createGame({ seed: 11, hikers: STARTING_PARTY, difficulty });

/** The events one action wrote. */
const during = (s: GameState, act: () => void): GameEvent[] => {
  const from = s.nextEventId;
  act();
  return s.log.filter((e) => e.id >= from);
};

const ROCKS: InjurySource = { kind: 'minigame', id: 'fallingRocks' };

describe('the strips’ words (59, section 1)', () => {
  it('a hurt hiker: their name, then the cause and the count', () => {
    const s = game();
    const h = s.hikers[0]!;
    const strips = injuryStrips(
      s,
      during(s, () => addInjury(s, h, 'Falling Rocks', { source: ROCKS })),
    );
    expect(strips).toEqual([
      expect.objectContaining({
        hikerId: h.id,
        out: false,
        title: `${h.name} is hurt`,
        line: 'FALLING ROCKS · 1 OF 3',
        icon: { minigame: 'fallingRocks' },
      }),
    ]);
  });

  it('each cause in its own words', () => {
    expect(causeWords({ kind: 'night', id: 'bears' }, 'bears')).toBe('THE BEARS');
    expect(causeWords({ kind: 'stat', id: 'appetite' }, 'appetite hit 0')).toBe('APPETITE HIT 0');
    expect(causeWords({ kind: 'stat', id: 'energy' }, 'energy hit 0')).toBe('ENERGY HIT 0');
    expect(causeWords({ kind: 'condition', id: 'bleeding' }, 'Bleeding ran out')).toBe('BLEEDING');
    expect(causeWords({ kind: 'choice' }, 'their choice')).toBe('THEIR CHOICE');
    expect(causeWords({ kind: 'card', id: 'x' }, 'Wrong Turn')).toBe('WRONG TURN');
    expect(leftBehindWords(2)).toBe('LEFT BEHIND IN 2 NIGHTS');
    expect(leftBehindWords(1)).toBe('LEFT BEHIND IN 1 NIGHT');
  });

  it('each source its icon: a paw for animals, a moon for people', () => {
    expect(sourceIcon(ROCKS)).toEqual({ minigame: 'fallingRocks' });
    expect(sourceIcon({ kind: 'card', id: 'x' })).toEqual({ icon: 'alert' });
    expect(sourceIcon({ kind: 'night', id: 'bears' })).toEqual({ icon: 'paw' });
    expect(sourceIcon({ kind: 'night', id: 'robber' })).toEqual({ icon: 'moon' });
    expect(sourceIcon({ kind: 'stat', id: 'appetite' })).toEqual({ icon: 'utensils' });
    expect(sourceIcon({ kind: 'stat', id: 'energy' })).toEqual({ icon: 'battery' });
    expect(sourceIcon({ kind: 'choice' })).toEqual({ icon: 'x' });
    expect(sourceIcon({ kind: 'other' })).toEqual({ icon: 'medical' });
  });

  it('passing out: one strip, out, with the nights left', () => {
    const s = game();
    const h = s.hikers[0]!;
    h.injuries = 2;
    const strips = injuryStrips(
      s,
      during(s, () => addInjury(s, h, 'Falling Rocks', { source: ROCKS })),
    );
    expect(strips).toHaveLength(1);
    expect(strips[0]).toMatchObject({
      out: true,
      title: `${h.name} passed out`,
      line: `FALLING ROCKS · ${leftBehindWords(h.countdown!)}`,
    });
  });

  it('several at once stack, one strip a hiker', () => {
    const s = game();
    const [a, b] = s.hikers;
    const group = injuryGroup(
      s,
      during(s, () => {
        addInjury(s, a!, 'Bears', { source: { kind: 'night', id: 'bears' } });
        addInjury(s, b!, 'Bears', { source: { kind: 'night', id: 'bears' } });
      }),
    );
    expect(group?.strips.map((x) => x.hikerId)).toEqual([a!.id, b!.id]);
    expect(group?.strips.map((x) => x.line)).toEqual(['THE BEARS · 1 OF 3', 'THE BEARS · 1 OF 3']);
    expect(group?.fills).toBe(0);
    // The last strip drops in a stagger later and holds its time.
    const F = BALANCE.injuries.flash;
    expect(groupHoldSec(group!, F)).toBeCloseTo(F.staggerSec + F.holdSec);
    expect(injuryGroup(s, [])).toBeNull();
  });
});

describe('Black Diamond’s strips and plate (59, section 3)', () => {
  it('a slot filling says the party’s count, and its chip lands after the flight', () => {
    const s = game('blackDiamond');
    const h = s.hikers[0]!;
    const group = injuryGroup(
      s,
      during(s, () => addInjury(s, h, 'Falling Rocks', { source: ROCKS })),
    )!;
    expect(group.fills).toBe(1);
    expect(group.strips[0]).toMatchObject({
      title: `${h.name} is hurt`,
      line: 'FALLING ROCKS · PARTY 1 OF 3',
      party: { filled: 1, slots: 3 },
      out: false,
    });
    expect(landSec(group, { staggerSec: 0.15, flySec: 0.7 })).toBeCloseTo(0.7);
  });

  it('with the slots full: knocked out, and the party’s injuries are full', () => {
    const s = game('blackDiamond');
    const [a, b, c, d] = s.hikers;
    for (const h of [a!, b!, c!]) addInjury(s, h, 'x', { source: { kind: 'other' } });
    const strips = injuryStrips(
      s,
      during(s, () => addInjury(s, d!, 'Bears', { source: { kind: 'night', id: 'bears' } })),
    );
    expect(strips).toEqual([
      expect.objectContaining({
        hikerId: d!.id,
        out: true,
        title: `${d!.name} is knocked out`,
        line: 'THE PARTY’S INJURIES ARE FULL',
      }),
    ]);
  });

  it('the plate’s words: the tag, the tooltip and the slots still flying', () => {
    expect(slotTagWords('Wyatt', 2)).toBe('WYATT HURT · 2 SLOTS LEFT');
    expect(slotTagWords('Wyatt', 1)).toBe('WYATT HURT · 1 SLOT LEFT');
    expect(slotTagWords('Wyatt', 0)).toBe('WYATT HURT · NO SLOTS LEFT');
    expect(partyInjuriesTip(3, 1)).toBe(
      'The party can take 3 injuries. After that, an injured hiker is knocked out. Each new area heals one.',
    );
    expect(slotsShown(2, 3, 0, 0)).toBe(2);
    expect(slotsShown(2, 3, 1, 0)).toBe(1);
    expect(slotsShown(2, 3, 0, 1)).toBe(1);
    expect(slotsShown(2, 3, 2, 1)).toBe(0);
  });

  it('the area banner says a slot came back', () => {
    const s = game('blackDiamond');
    addInjury(s, s.hikers[0]!, 'x', { source: { kind: 'other' } });
    const tile = Object.values(s.section.tiles).find((t) => t.row === 8 && t.kind === 'normal')!;
    s.hikers[0]!.tileId = tile.id;
    enterTile(s, tile.id);
    expect(lastBanner(s)?.heal).toBe(PARTY_HEAL_LINE);
    expect(PARTY_HEAL_LINE).toBe('The party heals: an injury slot is back.');
    // Nothing healed: no second line.
    const t = game('blackDiamond');
    const tile2 = Object.values(t.section.tiles).find((x) => x.row === 8 && x.kind === 'normal')!;
    t.hikers[0]!.tileId = tile2.id;
    enterTile(t, tile2.id);
    expect(lastBanner(t)?.heal).toBeUndefined();
  });
});

describe('on screen', () => {
  it('the flash shows each strip’s name and line, the glow, and nothing without a group', () => {
    const s = game();
    const [a, b] = s.hikers;
    const group = injuryGroup(
      s,
      during(s, () => {
        addInjury(s, a!, 'Falling Rocks', { source: ROCKS });
        addInjury(s, b!, 'Their choice', { source: { kind: 'choice' }, chosen: true });
      }),
    );
    const html = renderToStaticMarkup(
      createElement(InjuryFlash, { state: s, group, onEnd: () => {} }),
    );
    expect(html).toContain(`${a!.name} is hurt`);
    expect(html).toContain('FALLING ROCKS · 1 OF 3');
    expect(html).toContain('THEIR CHOICE · 1 OF 3');
    expect(html).toContain('role="status"');
    expect(
      renderToStaticMarkup(createElement(InjuryFlash, { state: s, group: null, onEnd: () => {} })),
    ).toBe('');
  });

  it('the plate shows on Black Diamond only, with its slots filled', () => {
    const s = game('blackDiamond');
    addInjury(s, s.hikers[0]!, 'x', { source: { kind: 'other' } });
    const props = { group: null, queuedFills: 0, hold: false };
    const html = renderToStaticMarkup(createElement(PartyInjuries, { state: s, ...props }));
    expect(html).toContain('PARTY');
    expect(html).toContain('INJURIES');
    expect(html).toContain('Party injuries: 1 of 3');
    expect(html.match(/data-on="true"/g)).toHaveLength(1);
    expect(renderToStaticMarkup(createElement(PartyInjuries, { state: game(), ...props }))).toBe(
      '',
    );
  });
});
