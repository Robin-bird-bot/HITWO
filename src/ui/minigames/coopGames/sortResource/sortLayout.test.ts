/** Sort Resource's screen: the rack, the table and what's under a finger (89-co-op-games.md, 3.8 and 3.9). */
import { describe, expect, it } from 'vitest';
import gameText from '../../../../../docs/design/87-89-game-text.md?raw';
import { BALANCE } from '../../../../config/balance';
import { newSort, sortSec } from '../../../../minigames/coopGames/sortResource/logic';
import { makeTable, TABLE_SIZES } from '../../../../minigames/coopGames/sortResource/table';
import { TOOL_WORDS, TOOLS } from '../../../../minigames/coopGames/sortResource/words';
import { TIERS } from '../../../../minigames/types';
import { SORT_RESOURCE_POPUP } from '../../../../minigames/popups/coopGames';
import { tapWith } from './hand';
import { TOOL_ART } from './sortArt';
import { onTable, sortLayout, spotAt, thingAt, thingUnder } from './sortLayout';

const SR = BALANCE.coopGames.sortResource;
const lay = (phone: boolean, tools = true, bins = 3, lines = 10) =>
  sortLayout({ phone, lines, bins, tools });
const LOOKS = [lay(false), lay(true), lay(false, false), lay(true, false), lay(true, true, 4, 9)];

describe('the rack', () => {
  it('is [128] px of the 1600-wide stage down the table’s left side, and the table starts right of it', () => {
    const l = lay(false);
    expect(l.rack!.w * 4).toBe(128);
    expect(l.table.x).toBe(l.rack!.x + l.rack!.w);
    expect(l.bins.every((b) => b.x >= l.table.x)).toBe(true);
    expect(l.rack!.y + l.rack!.h).toBe(240);
    const phone = lay(true);
    expect(phone.table.x).toBe(phone.rack!.x + phone.rack!.w);
    // A phone's bins are under it, and never touch it.
    expect(phone.rack!.y + phone.rack!.h).toBeLessThan(phone.bins[0]!.y);
  });

  it('isn’t there with no tools: the table is full width', () => {
    expect(lay(false, false).rack).toBeNull();
    expect(lay(false, false).table).toMatchObject({ x: 0, w: 320 });
  });

  it('every tool fits its shelf, 24 pixels long', () => {
    for (const tool of TOOLS) {
      const rows = TOOL_ART[tool];
      expect(new Set(rows.map((x) => x.length))).toEqual(new Set([24]));
      for (const l of [lay(false), lay(true)]) {
        expect(24 * l.rack!.toolPx).toBeLessThan(l.rack!.shelf.w - 4);
        expect(rows.length * l.rack!.toolPx + 2.5).toBeLessThan(l.rack!.shelf.h);
      }
    }
  });

  it('a phone’s shelf is big enough for a finger', () => {
    // 393 px tall at the smallest: 1.64 px a unit.
    expect(lay(true).rack!.w * 1.64).toBeGreaterThan(48);
  });
});

describe('the table', () => {
  it('a thing never hangs over its edge, under the rack or over a bin', () => {
    for (const l of LOOKS)
      for (const x of [0, 1])
        for (const y of [0, 1]) {
          const p = thingAt(l, { x, y });
          const r = l.thing / 2;
          expect(p.x - r).toBeGreaterThanOrEqual(l.table.x);
          expect(p.x + r).toBeLessThanOrEqual(320);
          expect(p.y - r).toBeGreaterThanOrEqual(l.table.y);
          expect(p.y + r).toBeLessThan(l.bins[0]!.y);
        }
  });

  it('a spot is the same share of the table there and back', () => {
    for (const l of LOOKS) {
      const at = { x: 0.25, y: 0.75 };
      expect(spotAt(l, thingAt(l, at))).toEqual(at);
      // Past an edge, it's the edge.
      expect(spotAt(l, { x: -50, y: 900 })).toEqual({ x: 0, y: 1 });
    }
  });

  it('let go over the notes or the rack, it isn’t on the table', () => {
    const l = lay(false);
    expect(onTable(l, { x: 200, y: 40 })).toBe(false);
    expect(onTable(l, { x: 10, y: l.table.y + 30 })).toBe(false);
    expect(onTable(l, { x: 200, y: l.table.y + 30 })).toBe(true);
    // Beside a bin still is.
    expect(onTable(l, { x: l.table.x + 2, y: 230 })).toBe(true);
  });

  it('things are spread for the smallest table there is', () => {
    let [computer, phone] = [Infinity, Infinity];
    let wide = Infinity;
    for (const tier of TIERS)
      for (const players of [2, 3, 4])
        for (let seed = 1; seed <= 4; seed++) {
          const t = makeTable(tier, players, seed);
          const lines = Math.max(...t.notes.map((n) => n.length)) + (SR.tiers[tier].radio ? 1 : 0);
          const bins = Math.max(
            ...t.notes.map((_, p) => t.bins.filter((b) => b.owner === p).length),
          );
          const tools = t.tools.length > 0;
          const a = sortLayout({ phone: false, lines, bins, tools });
          const b = sortLayout({ phone: true, lines, bins, tools });
          computer = Math.min(computer, a.table.h - a.thing - 4);
          wide = Math.min(wide, a.table.w - a.thing - 4);
          phone = Math.min(phone, b.table.w - b.thing - 4);
        }
    expect(wide).toBeGreaterThanOrEqual(TABLE_SIZES[0][0]);
    expect(computer).toBeGreaterThanOrEqual(TABLE_SIZES[0][1] - 1);
    expect(phone).toBeGreaterThanOrEqual(TABLE_SIZES[1][0]);
  });

  it('a press takes the thing on top, or the nearest one a finger could mean', () => {
    const l = lay(true);
    const things = [
      { id: 0, x: 0.5, y: 0.5, move: 0 },
      { id: 1, x: 0.52, y: 0.5, move: 3 },
      { id: 2, x: 0, y: 0, move: 0 },
    ];
    expect(thingUnder(l, thingAt(l, things[0]!), things, 6)?.id).toBe(1);
    const corner = thingAt(l, things[2]!);
    const near = { x: corner.x + l.thing / 2 + 4, y: corner.y };
    expect(thingUnder(l, near, things, 6)?.id).toBe(2);
    expect(thingUnder(l, near, things, 0)).toBeNull();
  });
});

describe('the tool in your hand', () => {
  it('goes back on a tap of the rack, the empty table or Esc', () => {
    for (const on of ['rack', 'table', 'esc'] as const)
      expect(tapWith('lamp', { on })).toEqual({ held: null, does: null });
    expect(tapWith('lamp', { on: 'tool', tool: 'lamp', cooling: false }).held).toBeNull();
  });

  it('one that’s cooling down can’t be picked up', () => {
    expect(tapWith(null, { on: 'tool', tool: 'lamp', cooling: true })).toEqual({
      held: null,
      does: 'cooling',
    });
    // Another one in hand stays there.
    expect(tapWith('scale', { on: 'tool', tool: 'lamp', cooling: true }).held).toBe('scale');
  });

  it('a tap on an item uses it, and it’s out of the hand; with none, it points', () => {
    expect(tapWith('scale', { on: 'thing' })).toEqual({ held: null, does: 'use' });
    expect(tapWith(null, { on: 'thing' })).toEqual({ held: null, does: 'point' });
    expect(tapWith('scale', { on: 'tool', tool: 'lamp', cooling: false }).held).toBe('lamp');
  });
});

describe('its words', () => {
  const RACKS = gameText.slice(gameText.indexOf('Sort Resource’s racks'));
  const plain = (s: string) => s.replaceAll('’', "'");

  it('are the game text’s', () => {
    const table = plain(RACKS.length > 100 ? RACKS : gameText);
    for (const tool of TOOLS) {
      const { name, tagYes, tagNo } = TOOL_WORDS[tool];
      expect(table).toContain(`\`${name.toUpperCase()}\``);
      expect(table).toContain(`\`${tagYes}\``);
      expect(table).toContain(`\`${tagNo}\``);
    }
    const rules = SORT_RESOURCE_POPUP.rules!({ tier: 2 }).map((r) =>
      typeof r === 'string' ? r : JSON.stringify(r),
    );
    for (const said of [
      'Pick up a tool from your rack and tap an item: everyone sees what it shows.',
      'Drag items anywhere on the table to sort them out before they go in a bin.',
    ]) {
      expect(table).toContain(said);
      expect(rules.some((r) => r.includes(said))).toBe(true);
    }
  });

  it('Tier I has no tools to speak of', () => {
    expect(JSON.stringify(SORT_RESOURCE_POPUP.rules!({ tier: 1 }))).not.toContain('tool');
    expect(newSort(1, 2, 3, sortSec(1, 2)).table.hands).toEqual([[], []]);
  });
});
