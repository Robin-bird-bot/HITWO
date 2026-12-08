/**
 * The golden and prismatic caps on the end board and around it
 * (55-medium-fixes-caps-and-the-shop.md, section 9.2; 55-game-text.md): the
 * strip and how it was worked out, the wallet chip (only when the hike just
 * paid), Past Hikes' `+n`, and the pass store's welcome and caps before.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame } from '../../engine/test/fixtures';
import { createGameStore } from '../../store/gameStore';
import { capsEarned, type Earned } from '../../store/goldenCaps';
import { slotKey } from '../../store/passes';
import { createPassStore } from '../../store/passStore';
import { serialize } from '../../engine';
import { memoryStorage } from '../../store/test/memoryStorage';
import { PastHikesWindow } from '../gallery/PastHikesWindow';
import { CapsStrip, CapsWallet } from './CapsEarned';
import { goldLine, howLine, pastEarned, prismLine, welcomeLine } from './capsWords';
import { SafeBoard } from './SafeBoard';

const NOW = '2026-12-08T15:00:00.000Z';
const noop = () => undefined;

const A: Earned = capsEarned({
  level: 'medium',
  length: 'normal',
  summit: true,
  grade: 'A',
  climbed: 14,
  of: 14,
  newBest: false,
});
const BD: Earned = capsEarned({
  level: 'blackDiamond',
  length: 'full',
  summit: true,
  grade: 'F',
  climbed: 24,
  of: 24,
  newBest: true,
});

describe('55 §9.2: the words', () => {
  it('the strip, how it was worked out, Past Hikes’ row and the welcome', () => {
    expect(goldLine(50)).toBe('+50 GOLDEN CAPS');
    expect(prismLine(3)).toBe('+3 PRISMATIC CAPS');
    expect(howLine(A.how)).toEqual(['MEDIUM 40 × A 1.25']);
    expect(howLine({ kind: 'summit', level: 'hard', base: 80, grade: 'B', times: 1 })).toEqual([
      'HARD 80 × B 1',
    ]);
    expect(howLine({ kind: 'abandoned', share: 0.4286 })).toEqual(['ABANDONED · 43% OF THE TRAIL']);
    expect(howLine(BD.how)).toEqual([
      'BLACK DIAMOND · 24 ROWS',
      '+3 FOR THE SUMMIT',
      '+1 NEW BEST',
    ]);
    expect(howLine({ kind: 'blackDiamond', rows: 17, summit: false, newBest: false })).toEqual([
      'BLACK DIAMOND · 17 ROWS',
    ]);
    expect(pastEarned(50)).toBe('+50');
    expect(welcomeLine(BALANCE.goldenCaps.welcome)).toBe(
      'A welcome gift: 60 golden caps for the Trading Post.',
    );
  });
});

describe('55 §9.2: the strip and the wallet', () => {
  it('a summit’s strip has its golden caps and the line, and no prismatic caps', () => {
    const html = renderToStaticMarkup(createElement(CapsStrip, { earned: A }));
    expect(html).toContain('+50 GOLDEN CAPS');
    expect(html).toContain('MEDIUM 40 × A 1.25');
    expect(html).not.toContain('PRISMATIC');
    expect(html).toContain('data-from="gold"');
  });

  it('Black Diamond’s has its prismatic caps too', () => {
    const html = renderToStaticMarkup(createElement(CapsStrip, { earned: BD }));
    expect(html).toContain(`+${BD.gold} GOLDEN CAPS`);
    expect(html).toContain(`+${BD.prism} PRISMATIC CAPS`);
    expect(html).toContain('+3 FOR THE SUMMIT');
    expect(html).toContain('+1 NEW BEST');
  });

  it('the wallet starts at the caps before, with a cap to fly for each (up to the most)', () => {
    const html = renderToStaticMarkup(
      createElement(CapsWallet, {
        before: { gold: 120, prism: 2 },
        earned: BD,
        walletRef: { current: null },
        flyRef: { current: null },
      }),
    );
    expect(html).toContain('<b data-count="gold">120</b>');
    expect(html).toContain('<b data-count="prism">2</b>');
    expect(html).toContain(
      `aria-label="${120 + BD.gold} golden caps, ${2 + BD.prism} prismatic caps"`,
    );
    const F = BALANCE.goldenCaps.flight;
    expect(html.match(/data-kind="gold"/g)).toHaveLength(F.caps);
    expect(html.match(/data-kind="prism"/g)).toHaveLength(Math.min(BD.prism, F.prismCaps));
  });

  it('the safe board shows the strip, still', () => {
    const html = renderToStaticMarkup(
      createElement(SafeBoard, {
        card: null,
        abandoned: false,
        title: 'SUMMIT REACHED',
        difficulty: 'MEDIUM',
        onTitle: noop,
        caps: { earned: A },
      }),
    );
    expect(html).toContain('+50 GOLDEN CAPS');
    expect(html).toContain('data-still=""');
  });
});

describe('55 §9.2: Past Hikes', () => {
  it('a row shows what the hike earned beside a golden cap; an older one shows nothing', () => {
    const game = fixtureGame({ seed: 5 });
    game.summit = true;
    const storage = memoryStorage();
    const passes = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const store = createGameStore({ storage, hooks: passes.gameHooks });
    const p = passes.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!p.ok) throw new Error('no pass');
    store.open(p.pass.id, 0);
    store.newGame(fixtureGame({ seed: 5 }));
    storage.data.set(slotKey(p.pass.id, 0), serialize(game));
    store.open(p.pass.id, 0);
    const pass = passes.getSnapshot().list.passes[0]!;
    const earned = pass.record.pastHikes[0]?.earned;
    expect(earned?.gold).toBeGreaterThan(0);
    const older = { ...pass.record.pastHikes[0]!, seed: 9 };
    delete older.earned;
    const shown = {
      ...pass,
      record: { ...pass.record, pastHikes: [pass.record.pastHikes[0]!, older] },
    };
    const html = renderToStaticMarkup(
      createElement(PastHikesWindow, { pass: shown, passes: [shown], onBack: noop, onClose: noop }),
    );
    expect(html).toContain(`data-past-earned="${earned!.gold}"`);
    expect(html).toContain(`+${earned!.gold}</span>`);
    expect(html.match(/data-past-earned/g)).toHaveLength(1);
  });
});

describe('55 §9: the pass store', () => {
  it('says the welcome once, for a pass made this launch', () => {
    const passes = createPassStore({ storage: memoryStorage(), now: () => NOW, rand: () => 0.3 });
    expect(passes.getSnapshot().welcome).toBeNull();
    const made = passes.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    expect(passes.getSnapshot().welcome).toBe(made.pass.id);
    passes.welcomed();
    expect(passes.getSnapshot().welcome).toBeNull();
  });

  it('keeps the caps before a hike paid, only for a hike that paid this launch', () => {
    const storage = memoryStorage();
    const passes = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    const store = createGameStore({ storage, hooks: passes.gameHooks });
    const made = passes.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('no pass');
    store.open(made.pass.id, 0);
    store.newGame(fixtureGame({ seed: 5 }));
    expect(passes.paidBefore(made.pass.id, 5)).toBeNull();
    const ended = fixtureGame({ seed: 5 });
    ended.summit = true;
    storage.data.set(slotKey(made.pass.id, 0), serialize(ended));
    store.open(made.pass.id, 0);
    expect(passes.paidBefore(made.pass.id, 5)).toEqual({ gold: 60, prism: 0 });
    // After a reload, the hike already paid: nothing flies.
    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.3 });
    expect(again.paidBefore(made.pass.id, 5)).toBeNull();
  });
});
