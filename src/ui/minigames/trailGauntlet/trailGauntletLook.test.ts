/**
 * Trail Gauntlet's new look (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; words from 50-game-text.md): the forest trail layer, the ribbon
 * banner with the big word and its timer, and the games' row.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { minigameHiker } from '../../../minigames/hikers';
import { MISTAKE_RED } from '../../../minigames/palette';
import { newGauntlet, PROMPT } from '../../../minigames/trailGauntlet/logic';
import { LAYER, ROW_WORD, rowPanels, timerLeft, wordFontSize } from './art';
import { GauntletBanner } from './GauntletScene';
import { TrailGauntlet } from './TrailGauntlet';

const HIKERS = ['finn', 'mom'].map((id) => minigameHiker(id));
const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));

/** The folder's PNGs as data URLs, by file name. */
const PNGS = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('/public/assets/minigames/trail-gauntlet/*.png', {
      eager: true,
      query: '?inline',
      import: 'default',
    }),
  ).map(([path, url]) => [path.split('/').pop()!, url]),
);

/** A PNG's width and height, from its header. */
function pngSize(url: string): [number, number] {
  const bytes = atob(url.split(',')[1]!);
  const at = (i: number) =>
    ((bytes.charCodeAt(i) << 24) |
      (bytes.charCodeAt(i + 1) << 16) |
      (bytes.charCodeAt(i + 2) << 8) |
      bytes.charCodeAt(i + 3)) >>>
    0;
  return [at(16), at(20)];
}
const sizeOf = (href: string) => pngSize(PNGS[href.split('/').pop()!]!);

describe('Trail Gauntlet’s look (50, section 10)', () => {
  it('the banner shows the big word, and its timer runs down under it', () => {
    const html = svg(createElement(GauntletBanner, { word: 'JUMP!', left: 0.6 }));
    expect(html).toContain('>JUMP!</text>');
    expect(html).toContain('font-size="14"');
    expect(html).toContain(`href="${LAYER.banner.href}"`);
    // 96 pixels at full, in whole pixels.
    expect(html).toContain('data-timer="58"');
    expect(html).toContain('width="58"');
    expect(svg(createElement(GauntletBanner, { word: 'JUMP!', left: 1 }))).toContain(
      'data-timer="96"',
    );
    expect(svg(createElement(GauntletBanner, { word: 'MISSED!', left: 0 }))).not.toContain(
      'data-timer',
    );
    expect(
      svg(createElement(GauntletBanner, { word: 'MISSED!', left: 0, color: MISTAKE_RED })),
    ).toContain(`fill="${MISTAKE_RED}"`);
  });

  it('a long word gets smaller to fit the banner', () => {
    expect(wordFontSize('JUMP!')).toBe(14);
    const long = wordFontSize(PROMPT.pick);
    expect(long).toBeLessThan(14);
    expect(long * 0.504 * PROMPT.pick.length).toBeLessThanOrEqual(104);
  });

  it('the timer is full while the word shows, runs down in play, and is empty after', () => {
    expect(timerLeft('prompt', 0.3, 4, true)).toBe(1);
    expect(timerLeft('play', 1, 4, true)).toBe(0.75);
    expect(timerLeft('play', 9, 4, true)).toBe(0);
    expect(timerLeft('result', 0.1, 4, true)).toBe(0);
    // Between hikers: full.
    expect(timerLeft('result', 0.1, 4, false)).toBe(1);
  });

  it('the games’ row: the run’s games centered as in the mock-up (6 from x 88)', () => {
    expect(rowPanels(6, 2)).toEqual([
      { x: 88, kind: 'done' },
      { x: 112, kind: 'done' },
      { x: 136, kind: 'now' },
      { x: 160, kind: 'next' },
      { x: 184, kind: 'next' },
      { x: 208, kind: 'next' },
    ]);
    expect(Object.values(ROW_WORD)).toEqual([
      'SWAT',
      'CATCH',
      'JUMP',
      'DUCK',
      'STOP',
      'MASH',
      'PICK',
      'DODGE',
    ]);
  });

  it('a still: the forest layer, the first game’s word in the banner, and the row', () => {
    const settings = { tier: 3 };
    const html = renderToStaticMarkup(
      createElement(TrailGauntlet, {
        settings,
        hikers: HIKERS,
        seed: 7,
        onDone: () => {},
        still: true,
      }),
    );
    const run = newGauntlet({ tier: 3 }, ['finn', 'mom'], 7);
    expect(html).toContain(`href="${LAYER.forest}"`);
    expect(html).toContain(`data-banner="${PROMPT[run.order[0]!]}"`);
    expect(html).toContain('data-timer="96"');
    expect((html.match(/data-panel="/g) ?? []).length).toBe(run.order.length);
    expect(html).toContain('data-panel="now"');
    for (const kind of run.order) expect(html).toContain(`>${ROW_WORD[kind]}</text>`);
    // The old full-screen word and fuse are gone.
    expect(html).not.toContain('font-size="16"');
  });

  it('the layers are 1 pixel a scene unit, the sizes the game draws them at', () => {
    expect(sizeOf(LAYER.forest)).toEqual([320, 240]);
    expect(sizeOf(LAYER.banner.href)).toEqual([LAYER.banner.w, LAYER.banner.h]);
    for (const f of LAYER.log.frames) expect(sizeOf(f)).toEqual([LAYER.log.w, LAYER.log.h]);
    for (const p of [LAYER.panel.done, LAYER.panel.now, LAYER.panel.next])
      expect(sizeOf(p)).toEqual([LAYER.panel.w, LAYER.panel.h]);
    for (const l of [LAYER.compass, LAYER.bush, LAYER.rope, LAYER.branch])
      expect(sizeOf(l.href)).toEqual([l.w, l.h]);
  });
});
