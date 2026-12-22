/**
 * The booklet's Hikers and Getting Started demos, and its demos on a phone
 * (81-booklet-second-edition.md, sections 7, 9 and 11): what each one's main
 * tap does, by the real rules, and which open full screen.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import spec81 from '../../../../docs/design/81-booklet-second-edition.md?raw';
import { lockOf } from '../../../content/hikerLocks';
import { PACKS } from '../../../content/packs';
import type { BookDemoId } from '../../../content/booklet/sections';
import { BOOK_PAGES } from '../../../content/booklet/pages';
import { ROSTER_BY_ID } from '../../../content/roster';
import { applyAction, validateAction } from '../../../engine';
import { seedRng } from '../../../engine/rng';
import { rollBundle, rollItem, type BundleSymbol, type ItemSymbol } from '../../../packing/logic';
import { SectionPage } from '../BookPage';
import { pageIndex } from '../bookPages';
import { calloutPath, sideSpot } from './callouts';
import { madeUpPass, packTable } from './demoPass';
import { demoHiker, levelUpGame, trailsGame } from './demoState';
import { gotWords } from './demoWords';
import { BOOK_DEMOS } from './index';

const STAGE = { width: 1600, height: 1000 };
const PHONE = { width: 820, height: 440 };
const pageHtml = (id: string, phone: boolean) =>
  renderToStaticMarkup(
    createElement(SectionPage, {
      page: BOOK_PAGES.find((p) => p.id === id)!,
      index: pageIndex(id),
      phone,
      stage: phone ? PHONE : STAGE,
      live: true,
      onLink: () => undefined,
    }),
  );

describe('81 §9: the demos on a phone', () => {
  const full = (Object.keys(BOOK_DEMOS) as BookDemoId[]).filter((id) => BOOK_DEMOS[id]!.full);

  it('the eight the spec names open full screen', () => {
    expect(spec81).toContain('**TRY IT ⤢**');
    for (const id of ['move', 'wheel', 'craft', 'bag', 'trails', 'select', 'card', 'score'])
      expect(full, id).toContain(id);
  });

  it('those are a still with TRY IT ⤢ on a phone, and play in place on a computer', () => {
    for (const p of BOOK_PAGES) {
      if (!p.demo || !BOOK_DEMOS[p.demo]) continue;
      const opens = full.includes(p.demo);
      expect(pageHtml(p.id, true).includes('TRY IT ⤢'), p.id).toBe(opens);
      expect(pageHtml(p.id, false).includes('TRY IT ⤢'), p.id).toBe(false);
    }
  });
});

describe('81 §7: what the main tap does, Hikers and Getting Started', () => {
  it('Skill Trails: Finn’s points are spent by the engine’s own cost', () => {
    let s = trailsGame();
    expect(s.party).toMatchObject({ level: 6, points: 6 });
    const learn = { type: 'learnStep', hikerId: 'finn', stepId: 'finn-scavenger-t1' } as const;
    expect(validateAction(s, learn)).toBeNull();
    s = applyAction(s, learn);
    // Another path's first step: 2 points, as the page says.
    expect(s.party?.points).toBe(4);
    expect(demoHiker(s, 'finn').trails?.learned).toContain('finn-scavenger-t1');
  });

  it('Leveling Up: every level’s roll is waiting, and the engine lands it', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      const s = levelUpGame(level, 7 + level);
      expect(s.party?.rolls).toEqual([level]);
      const next = applyAction(s, { type: 'rollLevel' });
      expect(next, `level ${level}`).not.toBe(s);
      expect(next.party!.points).toBeGreaterThanOrEqual(0);
    }
  });

  it('Unlocking Hikers: the pack opens on a made-up pass, by the shop’s own rules', () => {
    const before = JSON.stringify(madeUpPass());
    let keptId: string | undefined;
    const rng = [0.11, 0.42, 0.73, 0.27, 0.64, 0.93];
    let n = 0;
    const { passId, keeper, shop } = packTable(
      () => rng[n++ % rng.length]!,
      (out) => (keptId = out.kept[0]?.id),
    );
    const ripped = keeper.ripPack(passId, 0);
    if (!ripped || !('draw' in ripped)) throw new Error('The pack didn’t open.');
    const { cards } = ripped.draw;
    expect(cards).toHaveLength(PACKS.randomHiker.draws!);
    for (const id of cards) expect(ROSTER_BY_ID.has(id), id).toBe(true);
    // A new hiker, picked: the demo hears who.
    const fresh = cards.find((id) => lockOf(id, [], false) === 'locked')!;
    expect(fresh).toBeDefined();
    const out = keeper.keepHikers(passId, 0, [fresh]);
    expect(out!.kept.map((c) => c.id)).toEqual([fresh]);
    expect(keptId).toBe(fresh);
    // The next pass, and the shop's one, are as they were.
    expect(JSON.stringify(madeUpPass())).toBe(before);
    expect(shop.pass.unopened).toHaveLength(1);
  });

  it('The Resource Slots: the line names what the reels landed on', () => {
    const rng = seedRng(3);
    const item = rollItem(rng);
    const bundle: BundleSymbol = { kind: 'bundle', resources: ['wood', 'wood'], caps: 1 };
    expect(gotWords([bundle])).toBe('You got 2 Wood and 1 cap.');
    expect(gotWords([{ kind: 'bundle', resources: [], caps: 3, capsOnly: true }])).toBe(
      'You got 3 caps.',
    );
    const words = gotWords([item as ItemSymbol, rollBundle(rng)]);
    expect(words).toMatch(/^You got .+ and .+\.$/);
  });
});

describe('the callout lines (81, section 7: `card` and `trails`)', () => {
  const box = { left: 100, top: 50, width: 40, height: 20, midX: 120, midY: 60 };

  it('leave a label and meet a part in the middle of its side', () => {
    expect(sideSpot(box, 'left', 9)).toEqual({ x: 91, y: 60 });
    expect(sideSpot(box, 'right')).toEqual({ x: 140, y: 60 });
    expect(sideSpot(box, 'top', 9)).toEqual({ x: 120, y: 41 });
    expect(sideSpot(box, 'bottom')).toEqual({ x: 120, y: 70 });
  });

  it('go straight out of one side and into the other, then level to the part', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 200, y: 100 };
    expect(calloutPath({ id: 'a', from, to })).toBe('M0.0 0.0 C100.0 0.0 100.0 100.0 200.0 100.0');
    expect(calloutPath({ id: 'a', from, to, level: 120 })).toBe(
      'M0.0 0.0 C60.0 0.0 60.0 100.0 120.0 100.0 L200.0 100.0',
    );
    expect(calloutPath({ id: 'a', from, to, out: 'top', into: 'bottom' })).toBe(
      'M0.0 0.0 C0.0 -50.0 200.0 150.0 200.0 100.0',
    );
  });
});
