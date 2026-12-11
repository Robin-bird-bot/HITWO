/**
 * No blank moments (63-phone-patch.md, sections 8 and 19): what can take a
 * moment to show fades in over [0.2 s], and the loading mark (three pixel
 * dots, no words) shows only once it's been not ready for [0.4 s].
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { g } from '../../minigames/greens';
import css from './FadeIn.module.css?raw';
import { fadeStyle, lateTimer } from './fade';
import { FadeIn, LoadingMark } from './FadeIn';

const S = BALANCE.phone.screens;

afterEach(() => {
  vi.useRealTimers();
});

describe('the loading mark’s wait', () => {
  it('shows after [0.4 s] and not before', () => {
    vi.useFakeTimers();
    expect(S.markAfterSec).toBe(0.4);
    let late = false;
    lateTimer(S.markAfterSec * 1000, () => (late = true));
    vi.advanceTimersByTime(399);
    expect(late).toBe(false);
    vi.advanceTimersByTime(1);
    expect(late).toBe(true);
  });

  it('never shows if it got ready first', () => {
    vi.useFakeTimers();
    let late = false;
    const stop = lateTimer(S.markAfterSec * 1000, () => (late = true));
    vi.advanceTimersByTime(300);
    stop();
    vi.advanceTimersByTime(1000);
    expect(late).toBe(false);
  });
});

describe('the fade and the mark', () => {
  it('fades in over [0.2 s] as it mounts, holding nothing back', () => {
    expect(S.fadeSec).toBe(0.2);
    expect(fadeStyle()).toEqual({ '--fade-sec': '0.2s' });
    expect(fadeStyle(0.18)).toEqual({ '--fade-sec': '0.18s' });
    // Opacity only, and `backwards`: nothing of it stays once done.
    expect(css).toMatch(
      /\.fade \{\s*animation: fadeIn var\(--fade-sec, 0\.2s\) ease-out backwards;/,
    );
    expect(css).toMatch(/@keyframes fadeIn \{\s*from \{\s*opacity: 0;\s*\}\s*\}/);
  });

  it('a box: its content at once, no mark before the wait (even when not ready)', () => {
    const html = renderToStaticMarkup(
      createElement(FadeIn, { ready: false, className: 'layer', 'data-x': '' }, 'GAME'),
    );
    expect(html).toContain('GAME');
    expect(html).toMatch(/class="[^"]*fade[^"]* layer"/);
    expect(html).toContain('data-x=""');
    expect(html).toContain('--fade-sec:0.2s');
    expect(html).not.toContain('data-loading-mark');
  });

  it('the mark: three pixel dots in the TrailMate’s light green, lit in turn, with no words', () => {
    const html = renderToStaticMarkup(createElement(LoadingMark, { scale: 1 }));
    expect(html.match(/<i /g)).toHaveLength(3);
    expect(html.replace(/<[^>]*>/g, '')).toBe('');
    expect(html).toContain(`--lit:${g(9)}`);
    expect(g(9)).toBe('#D3DFAF');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(`--dot-sec:${S.mark.dotSec}s`);
    // The same size on the screen whatever the stage's scale.
    expect(html).toContain(`--dot:${S.mark.dotPx}px`);
    const small = renderToStaticMarkup(createElement(LoadingMark, { scale: 0.5 }));
    expect(small).toContain(`--dot:${S.mark.dotPx * 2}px`);
    // In the middle, each lit in turn; lit when motion is off (the blink only dims them).
    expect(css).toMatch(/\.mark \{[^}]*left: 50%;[^}]*top: 50%;[^}]*translate\(-50%, -50%\)/);
    expect(css).toMatch(/animation-delay: calc\(var\(--dot-sec\) \* \(var\(--i\) - 3\)\);/);
    expect(css).toMatch(/@keyframes dot \{\s*0% \{\s*opacity: 1;/);
  });
});

describe('where it’s used (63, section 8)', () => {
  const sources = import.meta.glob<string>(
    [
      '../minigames/phone/PhoneGameLayer.tsx',
      '../reveal/CardReveal.tsx',
      '../packing/PackingScreen.tsx',
      '../shop/TradingPost.tsx',
      '../shop/opening/PackOpening.tsx',
      '../gallery/MinigameGrid.tsx',
      '../menu/MenuMap.tsx',
    ],
    { eager: true, query: '?raw', import: 'default' },
  );
  it('the phone layer, the card reveal, packing, the Trading Post, a pack opening, the Gallery and the menu’s map', () => {
    expect(Object.keys(sources)).toHaveLength(7);
    for (const [file, source] of Object.entries(sources)) {
      expect(source, file).toMatch(/from '\.\.\/(\.\.\/)?loading\/(FadeIn|fade)'/);
      expect(source, file).toMatch(/<FadeIn\b|FADE_IN/);
    }
  });
});
