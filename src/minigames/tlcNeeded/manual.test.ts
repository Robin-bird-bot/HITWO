import { describe, expect, it } from 'vitest';
import DOC from '../../../docs/design/98-game-text.md?raw';
import { BALANCE } from '../../config/balance';
import { TIERS, type Tier } from '../types';
import {
  cellsUp,
  CODE,
  headingOf,
  keysToPress,
  MANUAL,
  numberOf,
  printed,
  stepOf,
  TAB_NAMES,
  tabsFor,
  WIRE_COUNTS,
  WIRE_RULES,
  wireCountsFor,
  wireToCut,
  type ManualLine,
  type Tab,
} from './manual';
import {
  COLUMNS,
  DIAL,
  HEADINGS,
  makeSerial,
  SIGNS,
  SQUIGGLES,
  WORDS,
  type Part,
  type Sign,
  type TrailMate,
  type Wire,
} from './parts';
import { brokenTrailMate } from './logic';
import { seedRng } from '../../engine/rng';

const SEEDS = 5000;
const plain = (t: string) => t.replace(/’/g, "'");

/** The game text's section 6, page by page: every line in backticks, with its (III) or (IV). */
const pages = (() => {
  const from = DOC.indexOf('## 6. The Repair Manual');
  const section = DOC.slice(from, DOC.indexOf('\n## 7.', from));
  return Object.fromEntries(
    section
      .split(/\n### 6\.\d /)
      .slice(1)
      .map((text) => [text.split(/[\n:]/)[0]!.trim(), text]),
  );
})();
const lines = (page: string) =>
  [...pages[page]!.matchAll(/^(?:- )?(?:\((III|IV|Tiers I and II)\) )?`([^`]+)`\.?$/gm)].map(
    ([, when, text]) => ({ text: text!, when: when ?? '' }),
  );
const when = (l: ManualLine) =>
  l.upTo ? 'Tiers I and II' : l.from === 3 ? 'III' : l.from === 4 ? 'IV' : '';
const ours = (all: readonly ManualLine[]) =>
  all.map((l) => ({ text: plain(l.text), when: when(l) }));

describe('the manual’s words are the game text’s', () => {
  it('has every page', () => {
    expect(Object.keys(pages)).toEqual(['The first page', ...Object.values(TAB_NAMES)]);
  });

  it('the first page', () => {
    expect(lines('The first page').map((l) => l.text)).toEqual([
      MANUAL.front.title,
      'TIER {n} EDITION',
      ...MANUAL.front.lines.map((l) => l.text),
    ]);
  });

  it('the wires, list by list', () => {
    const [title, first, ...rest] = lines('WIRES');
    expect([title!.text, first!.text]).toEqual([MANUAL.wires.title, MANUAL.wires.lines[0]!.text]);
    expect(rest).toEqual(
      ours([...WIRE_COUNTS.flatMap((n) => WIRE_RULES[n]), MANUAL.wires.side[0]!]),
    );
    expect(pages.WIRES).toContain(MANUAL.wires.side[1]!.text);
  });

  it.each(['keys', 'power', 'north', 'dial', 'light', 'crank'] as Tab[])('%s', (tab) => {
    const page = MANUAL[tab];
    expect(lines(TAB_NAMES[tab])).toEqual([{ text: page.title, when: '' }, ...ours(page.lines)]);
    for (const l of page.side) expect(pages[TAB_NAMES[tab]]).toContain(plain(l.text));
  });

  it('the signs, the squiggles’ numbers, the words and the headings', () => {
    const rows = pages
      .KEYS!.split('\n')
      .filter((l) => l.startsWith('| ') && !/Column|---/.test(l))
      .map((l) =>
        l
          .split('|')
          .slice(1, -1)
          .map((x) => x.trim()),
      );
    expect(COLUMNS.map((_, c) => rows.map((r) => r[c]))).toEqual(COLUMNS);
    expect([...pages.DIAL!.matchAll(/`(3\.\d\d)`/g)].map((m) => Number(m[1]) * 100)).toEqual(
      SQUIGGLES.map((n) => expect.closeTo(n, 5)),
    );
    expect([...pages.LIGHT!.matchAll(/^\| ([A-Z]+) \| (\d+) \|$/gm)].map((m) => m[1])).toEqual(
      WORDS,
    );
    const said = [...MANUAL.north.lines[1]!.text.matchAll(/([NESW]{1,2}) (\d+)°/g)];
    expect(Object.fromEntries(said.map((m) => [m[1], Number(m[2])]))).toEqual(HEADINGS);
  });
});

describe('a tier’s manual', () => {
  it('prints only its tier’s parts and lines', () => {
    expect(TIERS.map((t) => tabsFor(t).length)).toEqual([3, 4, 6, 6, 7]);
    const all = (tier: Tier) =>
      [
        ...Object.values(MANUAL).flatMap((p) => [...p.lines, ...p.side]),
        ...Object.values(WIRE_RULES).flat(),
      ].filter((l) => printed([l], tier).length);
    for (const tier of [1, 2] as const)
      for (const l of all(tier)) {
        // The six-wire list isn't printed there at all.
        if (WIRE_RULES[6].some((r) => r.text === l.text)) continue;
        expect(l.text).not.toMatch(/serial number/);
      }
    expect(all(3).some((l) => l.from === 4)).toBe(false);
    expect(wireCountsFor(1)).toEqual([3, 4]);
    expect(wireCountsFor(2)).toEqual([3, 4, 5]);
    expect(wireCountsFor(3)).toEqual([3, 4, 5, 6]);
  });

  it('starts each list with If', () => {
    for (const tier of TIERS)
      for (const n of wireCountsFor(tier)) {
        const list = printed(WIRE_RULES[n], tier);
        expect(list[0]!.text).toMatch(/^If /);
        for (const l of list.slice(1)) expect(l.text).toMatch(/^Otherwise, /);
      }
    expect(printed(WIRE_RULES[4], 1)[0]!.text).toBe(
      'If the last wire is striped and there’s no red wire, cut the first wire.',
    );
  });

  it('has wires, cells and parts in the tier’s range', () => {
    for (const tier of TIERS) {
      const T = BALANCE.minigames.tlcNeeded.tiers[tier];
      for (let seed = 0; seed < 300; seed++) {
        const tm = brokenTrailMate(seed, tier, T.parts);
        const parts = tm.bays.filter((p) => p !== null);
        expect(parts).toHaveLength(T.parts);
        expect(new Set(parts.map((p) => p.id)).size).toBe(T.parts);
        for (const p of parts) {
          expect(T.from).toContain(p.id);
          if (p.id === 'wires') expect(wireCountsFor(tier)).toContain(p.wires.length);
          if (p.id === 'power') {
            expect(p.cells.length).toBeGreaterThanOrEqual(T.cells[0]);
            expect(p.cells.length).toBeLessThanOrEqual(T.cells[1]);
            expect(new Set(p.cells.map((c) => c.letter)).size).toBe(p.cells.length);
          }
        }
      }
    }
  });
});

/** Every order of four keys. */
const ORDERS = [0, 1, 2, 3].flatMap((a) =>
  [0, 1, 2, 3].flatMap((b) =>
    [0, 1, 2, 3].flatMap((c) =>
      [0, 1, 2, 3].flatMap((d) => (new Set([a, b, c, d]).size === 4 ? [[a, b, c, d]] : [])),
    ),
  ),
);

/**
 * The page read by hand, without the game's rules: every answer a person could
 * give that the manual says is right.
 */
function rightAnswers(part: Part, tm: TrailMate, tier: Tier): unknown[] {
  const has = <K extends Part['id']>(id: K) =>
    tm.bays.find((p) => p?.id === id) as Extract<Part, { id: K }> | undefined;
  const serialEnd = Number(tm.serial.at(-1));
  if (part.id === 'wires') {
    const bottom = tier >= 4 && (has('power')?.cells.length ?? 0) > 2;
    const w = bottom ? [...part.wires].reverse() : part.wires;
    const n = (c: Wire) => w.filter((x) => x === c).length;
    const odd = serialEnd % 2 === 1;
    const end = w.at(-1);
    const answer = (): number => {
      if (w.length === 3) {
        if (!n('red')) return 1;
        if (end === 'pale') return 2;
        return n('red') > 1 ? w.lastIndexOf('red') : 2;
      }
      if (w.length === 4) {
        if (tier >= 3 && n('red') > 1 && odd) return w.lastIndexOf('red');
        if (end === 'striped' && !n('red')) return 0;
        if (n('pale') === 1) return 0;
        return n('striped') > 1 ? 3 : 1;
      }
      if (w.length === 5) {
        if (tier >= 3 && end === 'dark' && odd) return 3;
        if (n('red') === 1 && n('pale') > 1) return 0;
        return n('dark') ? 0 : 1;
      }
      if (!n('striped') && odd) return 2;
      if (n('striped') === 1 && n('pale') > 1) return 3;
      return n('red') ? 3 : 5;
    };
    const at = bottom ? w.length - 1 - answer() : answer();
    return part.wires.flatMap((_, i) => (i === at ? [i] : []));
  }
  if (part.id === 'keys') {
    const up = tier >= 4 && WORDS[has('light')?.word ?? 0]!.includes('R') && !!has('light');
    return COLUMNS.flatMap((c) =>
      ORDERS.filter((o) => {
        const rows = o.map((k) => (c as readonly Sign[]).indexOf(part.signs[k]!));
        return rows.every((r, i) => r >= 0 && (!i || (up ? r < rows[i - 1]! : r > rows[i - 1]!)));
      }),
    );
  }
  if (part.id === 'power') {
    const paw = tier >= 4 && !!has('keys')?.signs.includes('paw');
    return Array.from({ length: 2 ** part.cells.length }, (_, bits) =>
      part.cells.map((_, i) => !!(bits & (1 << i))),
    ).filter((ups) =>
      ups.every((isUp, i) => {
        const { letter } = part.cells[i]!;
        const down = /[AEIOU]/.test(letter) || (tier >= 3 && tm.serial.includes(letter));
        return isUp === (paw && i === 0 ? down : !down);
      }),
    );
  }
  if (part.id === 'north') {
    let to = HEADINGS[part.sign];
    if (tier >= 3) to += Number(tm.serial[0]) * 10;
    const dial = has('dial');
    if (tier >= 4 && dial && SQUIGGLES[dial.squiggle]! / 100 > 3.5) to += 90;
    return Array.from({ length: 72 }, (_, i) => i * 5).filter((d) => d === to % 360);
  }
  if (part.id === 'dial') {
    const red = has('wires')?.wires.filter((x) => x === 'red').length ?? 0;
    const to = SQUIGGLES[part.squiggle]! - (tier >= 4 && red > 1 ? 5 : 0);
    return Array.from({ length: DIAL.steps }, (_, i) => i).filter((i) => 300 + i * 5 === to);
  }
  const one = tier >= 4 && /^.$/.test(has('north')?.sign ?? '');
  const to = part.word + 1 + (one ? 1 : 0);
  return WORDS.map((_, i) => i + 1).filter((n) => n === (to > 16 ? 1 : to));
}
const answer = (part: Part, tm: TrailMate, tier: Tier): unknown => {
  if (part.id === 'wires') return wireToCut(part, tm, tier);
  if (part.id === 'keys') return keysToPress(part, tm, tier);
  if (part.id === 'power') return cellsUp(part, tm, tier);
  if (part.id === 'north') return headingOf(part, tm, tier);
  if (part.id === 'dial') return stepOf(part, tm, tier);
  return numberOf(part, tm, tier);
};

describe('every TrailMate the seed makes', () => {
  it.each(TIERS)(
    `has exactly one right answer for each part, over ${SEEDS} seeds: tier %i`,
    (tier) => {
      const { parts } = BALANCE.minigames.tlcNeeded.tiers[tier];
      let wrong = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const tm = brokenTrailMate(seed, tier, parts, seed % 2 ? 4 : 1);
        for (const part of tm.bays) {
          if (!part) continue;
          const right = rightAnswers(part, tm, tier);
          if (
            right.length !== 1 ||
            JSON.stringify(right[0]) !== JSON.stringify(answer(part, tm, tier))
          )
            wrong++;
        }
      }
      expect(wrong).toBe(0);
    },
  );

  it('uses every line of the wires’ lists', () => {
    const met = new Set<string>();
    for (const tier of TIERS)
      for (let seed = 0; seed < 1500; seed++) {
        const tm = brokenTrailMate(seed, tier, 6);
        const part = tm.bays.find((p) => p?.id === 'wires');
        if (part?.id !== 'wires') continue;
        const flip = tier >= 4 && tm.bays.some((p) => p?.id === 'power' && p.cells.length > 2);
        const w = flip ? [...part.wires].reverse() : part.wires;
        const rules = WIRE_RULES[w.length as 3].filter((r) => (r.from ?? 1) <= tier);
        met.add(rules.find((r) => r.when(w, tm.serial))!.text);
      }
    expect(met.size).toBe(Object.values(WIRE_RULES).flat().length);
  });
});

describe('the keypad', () => {
  it('has no two columns that share more than two signs', () => {
    COLUMNS.forEach((a, i) =>
      COLUMNS.slice(i + 1).forEach((b) =>
        expect(a.filter((s) => (b as readonly Sign[]).includes(s)).length).toBeLessThanOrEqual(2),
      ),
    );
    expect(SIGNS).toHaveLength(27);
  });
});

describe('the serial number and the code', () => {
  it('is a digit and a letter, then a digit, a letter and a digit', () => {
    for (let seed = 0; seed < 500; seed++)
      expect(makeSerial(seedRng(seed))).toMatch(/^\d[A-Z]-\d[A-Z]\d$/);
  });

  it('has a code of its own for every letter', () => {
    expect(new Set(Object.values(CODE)).size).toBe(26);
    for (const w of WORDS) for (const l of w) expect(CODE[l]).toBeTruthy();
  });
});
