/**
 * Who's Hiking? (46-menu-and-trail-passes.md, section 2): the pass's words,
 * the launch, the pick and the white flash, and test 20's Who's Hiking half
 * (reduced motion: no stamp or flight, and a 0.6 s fade).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { BIOME_IDS, BIOMES } from '../../content/biomes';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import {
  biomeHexes,
  footerWords,
  inkDate,
  passNumber,
  portraitSrc,
  sealColor,
  whenWords,
} from './passWords';
import { favoriteHikerIds, readyHikerIds } from '../../content/hikerLocks';
import { HikerGrid, NewPassCard, TrailPassCard } from './TrailPassCard';
import {
  adjustFilter,
  flashDoneAt,
  launchAt,
  pickAt,
  pickSounds,
  switchAt,
  whiteAt,
} from './whoTimeline';

const W = BALANCE.ui.who;
const NOW = new Date(2026, 11, 3, 15, 0);

function pass(over: Partial<TrailPass> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: NOW.toISOString(), rand: () => 0.5 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, ...over };
}

describe('46 section 2.4: the favorite hiker', () => {
  const grid = (unlocked: string[], picked = 'finn') =>
    renderToStaticMarkup(
      createElement(HikerGrid, {
        ids: favoriteHikerIds(unlocked),
        picked,
        color: '#2B6CB0',
        onPick: () => {},
        onClose: () => {},
      }),
    );
  const LOCKED = readyHikerIds().filter((id) => !BALANCE.keys.openFromStart.includes(id));

  it('is one of the hikers this pass has: the ten from the start, and any unlocked', () => {
    expect([...favoriteHikerIds()].sort()).toEqual([...BALANCE.keys.openFromStart].sort());
    const [one, two] = LOCKED as [string, string];
    expect(favoriteHikerIds([one])).toContain(one);
    expect(favoriteHikerIds([one])).not.toContain(two);
    expect(grid([]).match(/role="radio"/g)).toHaveLength(BALANCE.keys.openFromStart.length);
  });

  it('shows nobody the pass hasn’t unlocked, and says they’ll come', () => {
    const html = grid([]);
    for (const id of LOCKED) expect(html).not.toContain(`src="${portraitSrc(id)}"`);
    expect(html).toContain('Hikers you unlock show up here.');
    // An older pass’s photo of a Locked hiker stays on the pass, not in the picker.
    expect(grid([], LOCKED[0])).not.toContain('aria-checked="true"');
  });

  it('with everyone unlocked, everyone’s there and the line is gone', () => {
    expect(favoriteHikerIds(LOCKED)).toEqual(readyHikerIds());
    expect(grid(LOCKED)).not.toContain('Hikers you unlock');
  });
});

describe('46 section 2.3: a trail pass’s words', () => {
  it('says when it was last hiked', () => {
    const at = (d: number, h = 9) => new Date(2026, 11, 3 - d, h).toISOString();
    expect(whenWords(at(0), NOW)).toBe('TODAY');
    expect(whenWords(at(1, 23), NOW)).toBe('YESTERDAY');
    expect(whenWords(at(3), NOW)).toBe('3 DAYS AGO');
    expect(whenWords(new Date(2026, 10, 30).toISOString(), NOW)).toBe('3 DAYS AGO');
    expect(whenWords(new Date(2026, 10, 20).toISOString(), NOW)).toBe('NOV 20');
    expect(whenWords(new Date(2025, 6, 4).toISOString(), NOW)).toBe('JUL 4, 2025');
    expect(inkDate(NOW)).toBe('DEC 3 · 2026');
    expect(passNumber(1)).toBe('NO. 001');
  });

  it('the footer: NO HIKES YET, then the last biome and when', () => {
    expect(footerWords(pass(), NOW)).toEqual({ left: 'NO HIKES YET', right: '' });
    const hiked = pass({
      lastPlayed: new Date(2026, 11, 2).toISOString(),
      record: { ...pass().record, lastBiome: 'meadow' },
    });
    expect(footerWords(hiked, NOW)).toEqual({
      left: 'LAST HIKED · THE MEADOW',
      right: 'YESTERDAY',
    });
    const boreal = pass({
      lastPlayed: NOW.toISOString(),
      record: { ...pass().record, lastBiome: 'borealForest' },
    });
    expect(footerWords(boreal, NOW).left).toBe('LAST HIKED · BOREAL FOREST');
  });

  it('12 hexes in slot order (the Nightmare Lands last), colored once visited', () => {
    const p = pass({ record: { ...pass().record, biomes: ['alpine', 'meadow'] } });
    const hexes = biomeHexes(p);
    expect(hexes.map((h) => h.id)).toEqual(BIOME_IDS);
    expect(hexes[0]).toEqual({ id: 'meadow', color: '#7FA66A' });
    expect(hexes[8]).toEqual({ id: 'alpine', color: '#BFD3E6' });
    expect(hexes.filter((h) => h.color)).toHaveLength(2);
    expect(hexes.at(-1)?.id).toBe('nightmareLands');
    expect(Object.values(BIOMES).every((b) => /^#[0-9A-F]{6}$/.test(b.passColor))).toBe(true);
  });

  it('the summits seal stands out from the pass', () => {
    expect(sealColor({ color: 'blue' })).toBe('#C1502E');
    expect(sealColor({ color: 'orange' })).toBe('#2E7D6B');
  });

  it('draws the pass and the blank New Pass card', () => {
    const html = renderToStaticMarkup(
      createElement(TrailPassCard, { pass: pass(), now: NOW, inkDate: inkDate(NOW) }),
    );
    for (const words of [
      'TRAIL PASS',
      'Wyatt',
      'NO. 001',
      'HIKERS',
      'BEST SCORE',
      'BIOMES VISITED · 0 OF 12',
    ]) {
      expect(html).toContain(words);
    }
    expect(html).toContain('CHECKED IN');
    expect(html).toContain('DEC 3 · 2026');
    expect(html).toContain('NO HIKES YET');
    const blank = renderToStaticMarkup(createElement(NewPassCard, { no: 3 }));
    expect(blank).toContain('New Pass');
    expect(blank).toContain('NO. 003');
    expect(blank).toContain('CLICK TO FILL IT OUT');
  });
});

describe('46 section 2.6: the launch and the pick', () => {
  it('fades up from black, drops the banner and deals the passes in', () => {
    const start = launchAt(0, { count: 3, reduced: false, fadeIn: true });
    expect(start.black).toBe(1);
    expect(start.bannerY).toBe(-260);
    expect(start.cards.map((c) => c.y)).toEqual([1000, 1000, 1000]);
    expect(start.deals).toEqual([1, 1.2, 1.4]);
    const end = launchAt(3, { count: 3, reduced: false, fadeIn: true });
    expect(end.black).toBe(0);
    expect(end.bannerY).toBeCloseTo(0);
    expect(end.cards.every((c) => Math.abs(c.y) < 1e-9 && Math.abs(c.r) < 1e-9)).toBe(true);
    // From the menu (SWITCH PASS): no black.
    expect(launchAt(0, { count: 3, reduced: false, fadeIn: false }).black).toBe(0);
  });

  it('presses, stamps, shakes, then flies the pass off up and to the right', () => {
    expect(pickAt(0.04, { others: 2, reduced: false }).picked.y).toBe(5);
    const falling = pickAt(0.2, { others: 2, reduced: false });
    expect(falling.stamp.show).toBe(true);
    expect(falling.stamp.y).toBeLessThan(0);
    expect(falling.ink.opacity).toBe(0);
    const landed = pickAt(W.stampFall[1], { others: 2, reduced: false });
    expect(landed.stamp.y).toBeCloseTo(0);
    expect(landed.ink).toEqual({ opacity: 0.9, scale: 1.25 });
    expect(pickAt(0.6, { others: 2, reduced: false }).ink.scale).toBe(1);
    expect(pickAt(0.9, { others: 2, reduced: false }).stamp.show).toBe(false);
    const gone = pickAt(W.flyOff[1], { others: 2, reduced: false });
    expect(gone.picked).toEqual({ x: 1100, y: -1300, r: 38, s: 1.35 });
    expect(gone.others.map((o) => o.y)).toEqual([1100, 1100]);
    expect(gone.bannerY).toBe(-300);
    expect(gone.bottomY).toBe(200);
    expect(pickSounds(false)).toEqual([
      { at: 0.35, id: 'score.stamp' },
      { at: 0.8, id: 'dodge.whoosh' },
    ]);
  });

  it('the slow white flash: up as the pass flies, the switch at 1.9 s, down, and the eyes adjust', () => {
    expect(whiteAt(1.0, { reduced: false }).white).toBe(0);
    expect(whiteAt(1.55, { reduced: false }).white).toBeCloseTo(0.5);
    expect(whiteAt(1.89, { reduced: false })).toMatchObject({ adjust: null });
    expect(switchAt(false)).toBe(1.9);
    const switched = whiteAt(1.91, { reduced: false });
    expect(switched.adjust).toBeGreaterThan(0.99);
    expect(whiteAt(2.3, { reduced: false }).white).toBe(1);
    expect(whiteAt(5.6, { reduced: false }).white).toBe(0);
    expect(whiteAt(6.9, { reduced: false }).adjust).toBe(0);
    expect(flashDoneAt(false)).toBe(6.9);
    // Waiting for the menu at full white shifts the rest.
    expect(whiteAt(2.3, { reduced: false, hold: 0.5 })).toEqual({ white: 1, adjust: null });
    expect(whiteAt(2.41, { reduced: false, hold: 0.5 }).adjust).toBeGreaterThan(0.99);
    expect(flashDoneAt(false, 0.5)).toBe(7.4);
    expect(adjustFilter(1)).toBe('brightness(2.400) saturate(0.350) contrast(0.700) blur(7.00px)');
    expect(adjustFilter(0)).toBe('none');
  });
});

describe('46 test 20 (Who’s Hiking): reduced motion', () => {
  it('the cards are simply there', () => {
    const l = launchAt(0, { count: 3, reduced: true, fadeIn: true });
    expect(l.black).toBe(0);
    expect(l.cards.every((c) => c.y === 0 && c.r === 0)).toBe(true);
    expect(l.deals).toEqual([]);
  });

  it('no stamp or flight: the ink mark, then a 0.6 s fade through white', () => {
    for (const t of [0, 0.4, 1, 2]) {
      const p = pickAt(t, { others: 2, reduced: true });
      expect(p.stamp.show).toBe(false);
      expect(p.picked).toEqual({ x: 0, y: 0, r: 0, s: 1 });
      expect(p.ink).toEqual({ opacity: 0.9, scale: 1 });
    }
    expect(pickSounds(true)).toEqual([{ at: 0, id: 'score.stamp' }]);
    const fadeStart = W.reducedInk;
    expect(whiteAt(fadeStart, { reduced: true }).white).toBe(0);
    expect(switchAt(true)).toBeCloseTo(fadeStart + 0.3);
    expect(whiteAt(fadeStart + 0.29, { reduced: true }).white).toBeGreaterThan(0.9);
    expect(whiteAt(fadeStart + 0.6, { reduced: true }).white).toBe(0);
    expect(flashDoneAt(true) - fadeStart).toBeCloseTo(0.6);
    // No eyes adjusting.
    for (const t of [0.5, 0.8, 1.0]) expect(whiteAt(t, { reduced: true }).adjust).toBeNull();
  });
});

describe("the passes' portraits (71 §2)", () => {
  it('draw the 400 px copy, not the full PNG', () => {
    expect(portraitSrc('wyatt')).toMatch(/\/assets\/portraits\/list\/wyatt\.webp$/);
  });
});
