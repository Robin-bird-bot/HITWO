/** Practice on the screen (94-practice-postcards-and-version.md, sections 2.1 to 2.4 and 2.7). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MINIGAME_BY_ID, defaultSettings } from '../../minigames/catalog';
import { spotHiker } from '../../minigames/hikers';
import { passFailResult } from '../../minigames/lineup';
import type { MinigameResult } from '../../minigames/types';
import { EndScreen } from './EndScreen';
import flowSource from './MinigameFlow.tsx?raw';
import { PartyGps } from './PartyGps';
import { PlayStage, type PlayPractice } from './PlayStage';
import { keepPractices, PRACTICE_KEY, readPractices } from './practiceCount';

const words = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const hikers = ['finn', 'ellie'].map((id, i) => spotHiker(id, i));
const ids = hikers.map((h) => h.id);

describe('a practice’s end screen', () => {
  const end = (result: MinigameResult, onAgain: (() => void) | null = () => {}) =>
    renderToStaticMarkup(
      <EndScreen
        result={result}
        hikers={hikers}
        subtitle="CHOP TREE · TIER II"
        thing={{ name: 'the tree' }}
        seed={1}
        practice={{ onAgain, onBack: () => {} }}
        onContinue={() => {}}
      />,
    );
  const failed: MinigameResult = {
    ...passFailResult(ids, () => false),
    passing: { moveOn: [], goBack: ids, stays: true },
    pays: { finn: { energy: 2 } },
  };

  it('says PRACTICE FAILED and that nothing counts, with its two buttons and no tap', () => {
    const said = words(end(failed));
    expect(said).toContain('|PRACTICE FAILED|');
    expect(said).toContain('|PRACTICE · NOTHING COUNTS|');
    expect(said).toContain('|PRACTICE AGAIN|BACK TO PREPARE|');
    expect(said).not.toContain('TAP TO CONTINUE');
    expect(said).not.toContain('CHALLENGE');
    expect(said).not.toContain('CHOP TREE');
  });

  it('has each hiker’s line, but not what it would have cost, nor the tile', () => {
    const said = words(end(failed));
    expect(said).toContain('|FINN|FAILED|');
    expect(said).not.toContain('ENERGY');
    expect(said).not.toContain('ON THE TILE');
  });

  it('passes as the challenge would', () => {
    const said = words(end(passFailResult(ids, (id) => id === 'finn')));
    expect(said).toContain('|PRACTICE PASSED|');
    expect(said).toMatch(/FINN\|PASSED\|.*ELLIE\|FAILED\|/);
  });

  it('in an opportunity, says who would have won something, and not what', () => {
    const won = {
      ...passFailResult(ids, () => true),
      wins: { finn: { energy: 2 }, ellie: {} },
    } as MinigameResult;
    const said = words(end(won));
    expect(said).toContain('|PRACTICE PASSED|');
    expect(said).toMatch(/FINN\|PASSED\|.*ELLIE\|FAILED\|/);
    expect(said).not.toContain('NOTHING|');
    expect(said).not.toContain('WINNINGS');
    const none = { ...won, wins: { finn: {}, ellie: {} } } as MinigameResult;
    expect(words(end(none))).toContain('|PRACTICE FAILED|');
  });

  it('with none left, only the way back, and it says so', () => {
    const said = words(end(failed, null));
    expect(said).toContain('|NO PRACTICES LEFT|BACK TO PREPARE|');
    expect(said).not.toContain('PRACTICE AGAIN');
  });

  it('a real end is as it was', () => {
    const said = words(
      renderToStaticMarkup(
        <EndScreen
          result={failed}
          hikers={hikers}
          subtitle="CHOP TREE · TIER II"
          thing={{ name: 'the tree' }}
          seed={1}
          onContinue={() => {}}
        />,
      ),
    );
    expect(said).toContain('|CHALLENGE FAILED|CHOP TREE · TIER II|');
    expect(said).toContain('TAP TO CONTINUE');
    expect(said).not.toContain('PRACTICE');
  });
});

describe('the TrailMate', () => {
  const gps = (more: Partial<Parameters<typeof PartyGps>[0]>) =>
    renderToStaticMarkup(
      <PartyGps
        turned={false}
        slot={{ x: 0, y: 0, w: 320, h: 560 } as never}
        layout={{ unit: 1, center: { x: 800, y: 500 } } as never}
        mode="demo"
        showContent
        moved={false}
        content={null}
        {...more}
      />,
    );
  const demo = (left: number | null) => ({
    label: 'Practice Chop Tree',
    left,
    onStart: () => {},
  });

  it('its demo is a button that says CLICK TO PRACTICE, and how many are left with a limit', () => {
    const easy = gps({ practice: demo(null) });
    expect(easy).toContain('aria-label="Practice Chop Tree"');
    expect(words(easy)).toContain('|CLICK TO PRACTICE|');
    expect(words(easy)).not.toContain('LEFT');
    expect(words(gps({ practice: demo(2) }))).toContain('|CLICK TO PRACTICE|2 LEFT|');
  });

  it('with none left it says so, and can’t be pressed', () => {
    const html = gps({ practice: demo(0) });
    expect(words(html)).toContain('|NO PRACTICES LEFT|');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-practice/);
  });

  it('a skipped challenge, and one with no practice, stay a demo', () => {
    expect(gps({ practice: demo(3), skipped: true })).not.toContain('data-practice');
    expect(gps({})).not.toContain('data-practice');
  });

  it('while one plays, its side buttons are RESTART and EXIT; RESTART goes dark with none left', () => {
    const html = gps({
      turned: true,
      mode: 'game',
      sides: {
        top: { label: 'RESTART', onPress: null },
        bottom: { label: 'EXIT', onPress: () => {} },
        left: 0,
      },
    });
    expect(words(html)).toContain('|RESTART|EXIT|');
    expect(html).toMatch(/aria-label="RESTART" disabled=""/);
    expect(html).not.toMatch(/aria-label="EXIT" disabled=""/);
    expect(html).not.toContain('Stop the game');
  });
});

describe('a practice’s game', () => {
  const info = MINIGAME_BY_ID.get('trailBlazes')!;
  const practice = (more: Partial<PlayPractice> = {}): PlayPractice => ({
    left: null,
    order: null,
    sitting: [],
    onLined: vi.fn(),
    onBegan: vi.fn(),
    onOver: vi.fn(),
    onAgain: vi.fn(),
    onBack: vi.fn(),
    ...more,
  });
  const stage = (p?: PlayPractice) =>
    renderToStaticMarkup(
      <PlayStage
        info={{ ...info, lineUp: true }}
        settings={{ ...defaultSettings(info), tier: 1, hikers: ids }}
        hikers={hikers}
        seed={3}
        {...(p ? { practice: p } : {})}
        onDone={() => {}}
      />,
    );

  it('lines up first, under the strip; with an order it goes straight to the game', () => {
    const first = stage(practice());
    expect(words(first)).toContain('|PRACTICE| · NOTHING COUNTS|');
    const again = stage(practice({ order: ['ellie', 'finn'], left: 1 }));
    expect(words(again)).toContain('|PRACTICE| · 1 LEFT|');
    expect(again).not.toBe(first);
    expect(words(stage())).not.toContain('PRACTICE');
  });

  it('never tells the hike: its game has no result to give, and no handoffs', () => {
    const at = flowSource.indexOf('key={`practice-');
    const its = flowSource.slice(at, flowSource.indexOf('/>', at));
    expect(its).toContain('onDone={() => {}}');
    expect(its).toContain('seed={practice.seed}');
    expect(its).not.toMatch(/onFinish|spentRef|changesFor|coop/);
    // The real START still plays the run's seed.
    expect(flowSource).toMatch(/<PlayStage\s+key=\{seed\}/);
  });

  it('isn’t offered in test mode, for the Woods Monster, with SKIP IT, or once it’s been played', () => {
    expect(flowSource).toContain('usePractice(testMode || straight ? undefined : practices, seed)');
    expect(flowSource).toContain('practice.has && info && demo && !skip && !result');
  });
});

describe('the count, kept in this browser', () => {
  const storage = () => {
    const kept = new Map<string, string>();
    return {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    };
  };

  it('lasts through a reload on the same challenge, and starts again on the next', () => {
    const s = storage();
    keepPractices('7:b2:sleepy-bear:31', { used: 2, opened: 4 }, s);
    expect(readPractices('7:b2:sleepy-bear:31', s)).toEqual({ used: 2, opened: 4 });
    expect(readPractices('7:c3:sleepy-bear:40', s)).toEqual({ used: 0, opened: 0 });
  });

  it('keeps the newest few, and reads nothing from nonsense', () => {
    const s = storage();
    for (let i = 0; i < 30; i++) keepPractices(`c${i}`, { used: 1, opened: 1 }, s);
    expect(readPractices('c29', s).used).toBe(1);
    expect(readPractices('c0', s).used).toBe(0);
    s.setItem(PRACTICE_KEY, '{"no":1}');
    expect(readPractices('c29', s).used).toBe(0);
    s.setItem(PRACTICE_KEY, '[["c1",-4,"x"]]');
    expect(readPractices('c1', s).used).toBe(0);
    expect(readPractices('c1', undefined).used).toBe(0);
  });
});
