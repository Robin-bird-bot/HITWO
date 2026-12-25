/**
 * Abundance becomes the Woods Monster's clock
 * (84-woods-monster-entrance-gift-and-song.md, section 3.2), and his Dodge
 * starts with no pop-up and no Prepare (section 2.2).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { AbundanceClock } from './AbundanceClock';
import { CLOCK_LINE, clockCues, clockFrame } from './clockIntro';
import { SurviveMeter } from './dodge/SurviveMeter';
import flowSource from './MinigameFlow.tsx?raw';
import stageSource from './PlayStage.tsx?raw';
import gameSource from '../game/GameScreen.tsx?raw';

const C = BALANCE.woodsMonster.clockIntro;

describe('84 §3.2: Abundance becomes the clock', () => {
  it('the bar drops in, its empty part glows with the line, flies to the meter, and the meter fills', () => {
    expect(clockFrame(0, false)).toMatchObject({ panel: { opacity: 0 }, fly: null, fill: 0 });
    expect(clockFrame(C.drop[1], false).panel.opacity).toBe(1);
    expect(clockFrame(C.drop[1], false).panel.scale).toBeCloseTo(1);
    const glows = clockFrame(C.glow[1], false);
    expect(glows.empty).toBeGreaterThan(0.15);
    expect(glows.line).toBe(1);
    expect(glows.fly).toBeNull();
    const flies = clockFrame((C.fly[0] + C.fly[1]) / 2, false);
    expect(flies.fly!.at).toBeCloseTo(0.5);
    expect(flies.empty).toBe(0);
    expect(clockFrame(C.fly[1], false).fly!.at).toBe(1);
    expect(clockFrame(C.fill[1], false)).toMatchObject({ fill: 1, fly: null, line: 0 });
    // The panel is gone by then, and the count-in starts.
    expect(clockFrame(C.fill[1], false).panel.opacity).toBe(0);
    expect(clockFrame(C.endSec - 0.01, false).done).toBe(false);
    expect(clockFrame(C.endSec, false).done).toBe(true);
  });

  it('Reduced Motion: the bar shows, then the meter fills, with no flight', () => {
    for (let t = 0; t <= C.endSec; t += 0.02) {
      const f = clockFrame(t, true);
      expect(f.fly).toBeNull();
      expect(f.panel.scale).toBe(1);
    }
    expect(clockFrame(C.fill[1], true).fill).toBe(1);
    expect(clockCues(true)).toHaveLength(3);
    expect(clockCues(false)).toHaveLength(4);
  });

  it('draws the bar as the hike has it, and what it means', () => {
    const html = renderToStaticMarkup(
      createElement(AbundanceClock, { intro: { abundance: 6.4, secs: 39 }, onDone() {} }),
    );
    expect(html).toMatch(/ABUNDANCE.*6(<!-- -->)?\/(<!-- -->)?20/);
    expect(html).toContain(CLOCK_LINE);
    // The meter is empty, with no seconds yet.
    expect(html).not.toContain('39S');
    expect(html).not.toContain('0S<');
  });

  it('the meter shows its seconds only when it has them', () => {
    const at = (props: { share: number; secs?: number | null }) =>
      renderToStaticMarkup(createElement(SurviveMeter, props));
    expect(at({ share: 0.5 })).not.toContain('data-secs');
    expect(at({ share: 0.5, secs: 12 })).toMatch(/width:50%.*12S/);
    expect(at({ share: 0, secs: null })).toContain('data-secs');
  });
});

describe('84 §2.2: straight into his Dodge', () => {
  it('no pop-up and no Prepare: playing from the start, and its end goes to the trail', () => {
    expect(flowSource).toContain("useState<Stage>(straight ? 'playing' : 'popup')");
    expect(flowSource).toMatch(/if \(straight\) \{\s*onFinish\?\.\(r, \[\], false\);/);
    expect(flowSource).toMatch(/\{straight \? \(\s*<div className=\{styles\.straight\} \/>/);
    expect(gameSource).toMatch(/state\.challenge\.replaced\s*\? \{\s*straight: \{/);
  });

  it('the game stands still under the clock, then counts in; there’s no Line up', () => {
    expect(stageSource).toContain('const lineUp = !intro &&');
    expect(stageSource).toContain('{begun && counting && !introOn && (');
    expect(stageSource).toMatch(/GameSpeed\.Provider value=\{counting/);
  });
});
