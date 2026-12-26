/** Where a press lands on the open TrailMate, and what it does (docs/design/98-new-games.md, section 6). */
import { describe, expect, it } from 'vitest';
import { TLC_RULES, newTlc, unfixed, type TlcState } from '../../../minigames/tlcNeeded/logic';
import { DIAL, PART_IDS, WORDS, type Part } from '../../../minigames/tlcNeeded/parts';
import { TIERS, type Tier } from '../../../minigames/types';
import {
  actOf,
  BAY,
  bayAt,
  BEZEL,
  bodyX,
  BUTTON,
  cellBox,
  CRANK,
  dialAngle,
  KNOB,
  keyBox,
  LAMP,
  LESS,
  MORE,
  nudge,
  spotAt,
  turnTo,
  wireY,
  type At,
  type Rect,
} from './board';

const ALL = [0, 1, 2, 3, 4, 5];
const middle = (r: Rect): At => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
/** A point of a bay, in the scene. */
const at = (s: TlcState, bay: number, p: At): At => {
  const b = bayAt(s.tier, bay);
  return { x: b.x + p.x, y: b.y + p.y };
};
/** Every TrailMate of a few seeds, at every tier. */
const some = TIERS.flatMap((tier) =>
  Array.from({ length: 12 }, (_, seed) => newTlc(tier, 1, seed + 1)),
);
/** Every part of a kind there, with its game and its bay. */
const each = <K extends Part['id']>(id: K) =>
  some.flatMap((s) =>
    s.bays.flatMap((part, bay) =>
      part?.id === id ? [{ s, bay, part: part as Extract<Part, { id: K }> }] : [],
    ),
  );

describe('the bays', () => {
  it('six, none over another, all on the TrailMate and clear of the crank', () => {
    for (const tier of TIERS as readonly Tier[]) {
      const boxes = ALL.map((b) => bayAt(tier, b));
      for (const [i, a] of boxes.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(bodyX(tier));
        for (const b of boxes.slice(i + 1))
          expect(Math.abs(a.x - b.x) >= BAY.w || Math.abs(a.y - b.y) >= BAY.h).toBe(true);
      }
    }
    expect(bayAt(5, 2).x + BAY.w).toBeLessThan(CRANK.hold.x);
    // All of the crank is on the screen, wherever its arm is.
    expect(CRANK.x + CRANK.arm + 6).toBeLessThanOrEqual(320);
  });
});

describe('what a press is on', () => {
  it('each wire, by its middle; a cut one is no longer there', () => {
    const found = each('wires');
    expect(found.length).toBeGreaterThan(10);
    for (const { s, bay, part } of found) {
      const n = part.wires.length;
      for (let i = 0; i < n; i++)
        expect(spotAt(s, ALL, at(s, bay, { x: 44, y: wireY(n, i) }))).toEqual({
          k: 'wire',
          bay,
          i,
        });
      const cut = { ...s, bays: s.bays.map((b, k) => (k === bay ? { ...part, cut: [1] } : b)) };
      expect(spotAt(cut, ALL, at(s, bay, { x: 44, y: wireY(n, 1) }))).toBeNull();
    }
  });

  it('each button, battery, bezel and dial', () => {
    for (const { s, bay } of each('keys'))
      for (let i = 0; i < 4; i++)
        expect(spotAt(s, ALL, at(s, bay, middle(keyBox(i))))).toEqual({ k: 'key', bay, i });
    for (const { s, bay, part } of each('power')) {
      for (let i = 0; i < part.cells.length; i++)
        expect(spotAt(s, ALL, at(s, bay, middle(cellBox(part.cells.length, i))))).toEqual({
          k: 'cell',
          bay,
          i,
        });
      expect(spotAt(s, ALL, at(s, bay, middle(BUTTON)))).toEqual({ k: 'button', bay });
    }
    for (const { s, bay } of each('north'))
      expect(spotAt(s, ALL, at(s, bay, BEZEL))).toEqual({ k: 'round', bay });
    for (const { s, bay } of each('dial'))
      expect(spotAt(s, ALL, at(s, bay, KNOB))).toEqual({ k: 'round', bay });
    for (const { s, bay } of each('light')) {
      expect(spotAt(s, ALL, at(s, bay, middle(LESS)))).toEqual({ k: 'less', bay });
      expect(spotAt(s, ALL, at(s, bay, middle(MORE)))).toEqual({ k: 'more', bay });
      expect(spotAt(s, ALL, at(s, bay, LAMP))).toBeNull();
    }
  });

  it('nothing on a cover, a part that’s fixed, or a bay that’s someone else’s', () => {
    for (const s of some)
      s.bays.forEach((part, bay) => {
        const p = at(s, bay, middle(BUTTON));
        if (!part) expect(spotAt(s, ALL, p)).toBeNull();
        else {
          const others = ALL.filter((b) => b !== bay);
          expect(spotAt(s, others, p)).toBeNull();
          const done = { ...part, fixed: true } as Part;
          const fixed = { ...s, bays: s.bays.map((b, k) => (k === bay ? done : b)) };
          expect(spotAt(fixed, ALL, p)).toBeNull();
        }
      });
  });

  it('the crank only at Tier V', () => {
    for (const s of some)
      expect(spotAt(s, ALL, CRANK)).toEqual(s.tier === 5 ? { k: 'crank' } : null);
  });
});

describe('turning', () => {
  it('the bezel follows the pointer, in fives', () => {
    const { s, bay } = each('north')[0]!;
    const to = (x: number, y: number) =>
      turnTo(s, bay, at(s, bay, { x: BEZEL.x + x, y: BEZEL.y + y }));
    expect([to(0, -20), to(20, 0), to(0, 20), to(-20, 0)]).toEqual([0, 90, 180, 270]);
    expect(to(1, 1)).toBeNull();
    for (let d = 0; d < 360; d += 7) {
      const r = (d * Math.PI) / 180;
      expect(to(Math.sin(r) * 20, -Math.cos(r) * 20)! % 5).toBe(0);
    }
  });

  it('the dial gets to every one of its numbers, and stops at its ends', () => {
    const { s, bay, part } = each('dial')[0]!;
    const to = (deg: number, from = 0) => {
      const r = (deg * Math.PI) / 180;
      const now = { ...s, bays: s.bays.map((b, k) => (k === bay ? { ...part, at: from } : b)) };
      return turnTo(
        now,
        bay,
        at(s, bay, { x: KNOB.x + Math.sin(r) * 40, y: KNOB.y - Math.cos(r) * 40 }),
      );
    };
    const all = Array.from({ length: DIAL.steps }, (_, i) => i);
    expect(all.map((i) => to(dialAngle(i)))).toEqual(all);
    // Dragged on past an end, it stays there.
    const last = DIAL.steps - 1;
    for (const deg of [-140, -170, 170, 140]) {
      expect(to(deg, 1)).toBe(0);
      expect(to(deg, last - 1)).toBe(last);
    }
  });

  it('one at a time: the bezel and the light go round, the dial stops', () => {
    const north = each('north')[0]!;
    const set = (s: TlcState, bay: number, n: number): TlcState => ({
      ...s,
      bays: s.bays.map((b, k) => (k === bay ? ({ ...b, at: n } as Part) : b)),
    });
    expect(nudge(set(north.s, north.bay, 0), north.bay, -1)).toBe(355);
    expect(nudge(set(north.s, north.bay, 355), north.bay, 1)).toBe(0);
    const light = each('light')[0]!;
    expect(nudge(set(light.s, light.bay, WORDS.length), light.bay, 1)).toBe(1);
    expect(nudge(set(light.s, light.bay, 1), light.bay, -1)).toBe(WORDS.length);
    const dial = each('dial')[0]!;
    expect(nudge(set(dial.s, dial.bay, 0), dial.bay, -1)).toBeNull();
    expect(nudge(set(dial.s, dial.bay, 0), dial.bay, 1)).toBe(1);
  });
});

describe('letting go', () => {
  it('does what it’s on, and the game takes it', () => {
    const s = newTlc(5, 1, 8);
    expect(unfixed(s, ALL).length).toBe(PART_IDS.length);
    for (const bay of unfixed(s, ALL)) {
      const part = s.bays[bay]!;
      const spot =
        part.id === 'wires'
          ? { x: 44, y: wireY(part.wires.length, 0) }
          : part.id === 'keys'
            ? middle(keyBox(0))
            : middle(BUTTON);
      const act = actOf(s, spotAt(s, ALL, at(s, bay, spot))!);
      expect(act).not.toBeNull();
      expect(TLC_RULES.act(s, act!, 0)).not.toBe(s);
    }
    // The round ones and the crank turn as they're dragged instead.
    expect(actOf(s, { k: 'crank' })).toBeNull();
    expect(actOf(s, { k: 'round', bay: 0 })).toBeNull();
  });
});
