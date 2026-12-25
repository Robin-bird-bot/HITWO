/**
 * The Gallery's Who's Playing? over Hiker Select's swirl (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 6): the swirl shows bare behind it, as on Hiker Select, not under a dark dim.
 * Reduced Motion's still swirl is SelectBackground's own (data-state="still").
 */
import { describe, expect, it } from 'vitest';
import appSource from '../../App.tsx?raw';
import pickSource from './GalleryHikerPick.tsx?raw';
import windowSource from '../parchment/ParchWindow.tsx?raw';
import parchCss from '../parchment/parchment.module.css?raw';

describe('53 section 6: Who’s Playing? shows the moving background', () => {
  it('the Gallery’s own mode sits on Hiker Select’s background', () => {
    const at = appSource.indexOf("if (screen === 'minigames')");
    expect(appSource.slice(at, at + 200)).toContain('<Stage backdrop={<SelectBackground />}>');
  });

  it('its window has no dim or blur over it, and a click on the swirl doesn’t leave', () => {
    expect(pickSource).toMatch(/<ParchWindow[\s\S]*?\bclear\b[\s\S]*?dimCloses=\{false\}/);
    expect(windowSource).toContain('data-clear={clear || undefined}');
    expect(parchCss).toMatch(
      /\.dim\[data-clear\] \{\s*background: none;\s*box-shadow: none;\s*backdrop-filter: none;/,
    );
  });
});
