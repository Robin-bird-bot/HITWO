/**
 * ADD TO PARTY on the lifted card (69-hiker-select-tap-and-drag.md, sections 2
 * and 4): it adds to the first open spot with the path the card shows, TAKE
 * OUT takes the hiker out, a full party dims it, Locked and WIP cards have
 * none, and the empty spot's words in Phone mode. The landing itself (the
 * card going down onto its new spot) was checked in the browser.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { lockOf } from '../../content/hikerLocks';
import { ROSTER, ROSTER_BY_ID } from '../../content/roster';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { DEVICE_SETTING } from '../app/device';
import gameText from '../../../docs/design/68-69-game-text.md?raw';
import { HikerSelect } from './HikerSelect';
import css from './HikerSelect.module.css?raw';
import source from './HikerSelect.tsx?raw';
import {
  ADD_TO_PARTY,
  addFromLift,
  emptySpotWords,
  inWayWords,
  liftButtonFor,
  PARTY_FULL,
  TAKE_OUT,
  TAKE_SOMEONE_OUT,
} from './liftButton';
import { PartyButton } from './PartyButton';
import { remove, type Party } from './selection';
import { ONE_CARD_PER_PATH } from './sorting';

const party = (...ids: (string | null)[]): Party => [...ids, null, null, null, null].slice(0, 4);
const open = () => true;
const button = (props: Parameters<typeof PartyButton>[0]) =>
  renderToStaticMarkup(createElement(PartyButton, props));
const noop = () => undefined;
const B = BALANCE.ui.cardLift.button;

/** Two of a hiker's paths. */
function twoPaths(id: string): [string, string] {
  const trees = TREES_BY_HIKER.get(id)?.trees ?? [];
  expect(trees.length, id).toBeGreaterThanOrEqual(2);
  return [trees[0]!.id, trees[1]!.id];
}

afterEach(() => {
  DEVICE_SETTING.set('unset');
  ONE_CARD_PER_PATH.set('off');
});

describe('the words (68-69-game-text.md)', () => {
  it('are the game text’s, word for word', () => {
    for (const words of [
      ADD_TO_PARTY,
      TAKE_OUT,
      PARTY_FULL,
      TAKE_SOMEONE_OUT,
      emptySpotWords(true),
      emptySpotWords(false),
    ]) {
      expect(gameText).toContain(`\`${words}\``);
    }
    expect(PARTY_FULL).toBe('PARTY’S FULL');
    expect(emptySpotWords(true)).toBe('TAP A HIKER, OR DRAG ONE HERE');
    expect(emptySpotWords(false)).toBe('DRAG A HIKER HERE');
  });
});

describe('ADD TO PARTY (69, section 2)', () => {
  it('adds to the first open spot', () => {
    const q = party('finn', null, 'mom');
    expect(liftButtonFor(q, 'wyatt', 'open', open)).toEqual({ kind: 'add', spot: 1 });
    const next = addFromLift(q, {}, 'wyatt', undefined, false, open);
    expect(next.spot).toBe(1);
    expect(next.party).toEqual(['finn', 'wyatt', 'mom', null]);
  });

  it('with ONE CARD PER PATH on, adds with the card’s own path', () => {
    const [first, second] = twoPaths('finn');
    const next = addFromLift(party('mom'), { finn: first }, 'finn', second, true, open);
    expect(next.party).toEqual(['mom', 'finn', null, null]);
    expect(next.starts.finn).toBe(second);
  });

  it('with it off, adds with the path tab that’s open (the hiker’s pick), or none yet', () => {
    const [, second] = twoPaths('finn');
    // The lifted card's tabs set the pick; adding keeps it.
    expect(addFromLift(party(), { finn: second }, 'finn', undefined, false, open).starts).toEqual({
      finn: second,
    });
    // No path picked yet: none is set, and the spot asks (PICK A STARTING TRAIT, as now).
    expect(addFromLift(party(), {}, 'finn', undefined, false, open).starts).toEqual({});
    expect(source).toContain('PICK A STARTING TRAIT');
  });

  it('TAKE OUT takes the hiker out of their spot, as the spot’s × does', () => {
    const q = party('finn', 'wyatt', 'mom');
    const b = liftButtonFor(q, 'wyatt', 'open', open);
    expect(b).toEqual({ kind: 'out', spot: 1 });
    const after = remove(q, b?.kind === 'out' ? b.spot : -1);
    expect(after).toEqual(['finn', null, 'mom', null]);
    // Out again, the button adds them back.
    expect(liftButtonFor(after, 'wyatt', 'open', open)).toEqual({ kind: 'add', spot: 1 });
    // The handler does what the × does: the same sound and the same remove.
    expect(source).toMatch(
      /takeOutLifted[\s\S]*?sfx\('select\.remove'\);\s*setParty\(\(q\) => remove\(q,/,
    );
  });

  it('with the party full, the button is PARTY’S FULL, dimmed, with its small line', () => {
    const full = party('finn', 'mom', 'wyatt', 'ellie');
    const b = liftButtonFor(full, 'gdog', 'open', open);
    expect(b).toEqual({ kind: 'full' });
    const html = button({ button: b, minWidth: B.minWidthPx, onAdd: noop, onTakeOut: noop });
    expect(html).toContain(`<b>${PARTY_FULL}</b>`);
    expect(html).toContain('disabled=""');
    expect(html).toContain(`<small>${TAKE_SOMEONE_OUT}</small>`);
    // DM Sans for the small line.
    expect(css).toMatch(/\.turnButtons \.partyButton small \{[^}]*var\(--font-body\)/);
  });

  it('a variant kept out by no cloning dims it with the list card’s own words', () => {
    const b = liftButtonFor(party('finn'), 'followerFinn', 'open', open);
    expect(b).toEqual({ kind: 'blocked', by: 'finn' });
    const html = button({ button: b, minWidth: B.minWidthPx, onAdd: noop, onTakeOut: noop });
    expect(html).toContain(inWayWords(ROSTER_BY_ID.get('finn')!.name));
    expect(html).toContain('disabled=""');
    // The list card says the same.
    expect(source).toContain('{inWayWords(nameOf(inWay))}');
  });

  it('ADD TO PARTY and TAKE OUT are real buttons, not dimmed, at least 56 × 260', () => {
    for (const [b, words] of [
      [{ kind: 'add', spot: 0 }, ADD_TO_PARTY],
      [{ kind: 'out', spot: 2 }, TAKE_OUT],
    ] as const) {
      const html = button({ button: b, minWidth: B.minWidthPx, onAdd: noop, onTakeOut: noop });
      expect(html).toMatch(/^<button type="button"/);
      expect(html).toContain(`<b>${words}</b>`);
      expect(html).not.toContain('disabled');
      expect(html).toContain(`min-width:${B.minWidthPx}px`);
    }
    expect(B.rowPx).toBeGreaterThanOrEqual(56);
    expect(B.minWidthPx).toBeGreaterThanOrEqual(260);
    // The row is that tall, the button fills it, and it's the menu's button.
    expect(css).toMatch(/\.turnButtons \{[^}]*height: var\(--row\)/);
    expect(css).toMatch(/\.turnButtons \.partyButton \{[^}]*height: 100%/);
    expect(css).toMatch(
      /\.partyButton \{\s*composes: btn from '\.\.\/menu\/MenuScreen\.module\.css';/,
    );
  });

  it('one row: ◂ TURN · ADD TO PARTY · TURN ▸, part of the tutorial’s lifted card', () => {
    const row = source.slice(source.indexOf('className={styles.turnButtons}'));
    const order = ['◂ TURN', '<PartyButton', 'TURN ▸'].map((s) => row.indexOf(s));
    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(row.slice(0, row.indexOf('◂ TURN'))).toContain('data-tut="lifted-card"');
  });

  it('Locked and WIP cards have no button', () => {
    const locked = ROSTER.find((h) => !h.wip && lockOf(h.id, [], false) === 'locked');
    const wip = ROSTER.find((h) => h.wip);
    expect(locked && wip).toBeTruthy();
    expect(liftButtonFor(party(), locked!.id, 'locked', open)).toBeNull();
    expect(liftButtonFor(party(), wip!.id, 'wip', open)).toBeNull();
    expect(button({ button: null, minWidth: B.minWidthPx, onAdd: noop, onTakeOut: noop })).toBe('');
  });
});

describe('the empty spot’s words', () => {
  const screen = () =>
    renderToStaticMarkup(createElement(HikerSelect, { onStart: () => {}, onBack: () => {} }));

  it('in Phone mode: TAP A HIKER, OR DRAG ONE HERE', () => {
    DEVICE_SETTING.set('phone');
    const html = screen();
    expect(html.split('TAP A HIKER, OR DRAG ONE HERE')).toHaveLength(5);
    expect(html).not.toContain('DRAG A HIKER HERE');
  });

  it('on a computer: DRAG A HIKER HERE, as today', () => {
    DEVICE_SETTING.set('computer');
    const html = screen();
    expect(html.split('DRAG A HIKER HERE')).toHaveLength(5);
    expect(html).not.toContain('TAP A HIKER');
  });
});
