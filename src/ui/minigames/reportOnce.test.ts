/**
 * A game that's over gives its result, however often its screen redraws
 * (93-co-op-continue-and-resume.md, section 1.5). Online, the link's ping and
 * its answer redraw every screen each second: a pause that a redraw starts
 * over never runs out, and no co-op game reached its end screen.
 */
import { describe, expect, it } from 'vitest';
import { COOP_GAMES } from '../../minigames/catalog';
import debugPage from '../debug/DebugMinigame.tsx?raw';
import { componentFiles, gameFiles, sourceOf } from './gameSources.testing';

/** The source of one exported function, up to the brace that closes it at the line's start. */
function functionText(src: string, name: string): string {
  const start = src.indexOf(`export function ${name}`);
  expect(start, name).toBeGreaterThan(-1);
  return src.slice(start, src.indexOf('\n}', start) + 2);
}

/** Each `useEffect` in some source: its body, and what it depends on (none: every redraw). */
function effectsOf(src: string): { body: string; deps: string[] | null }[] {
  return src
    .split('useEffect(')
    .slice(1)
    .map((rest) => {
      const end = rest.search(/\n {2}\}(?:, \[[^\]]*\])?\);/);
      const list = rest.slice(end).match(/^\n {2}\}, \[([^\]]*)\]\);/);
      return {
        body: rest.slice(0, end),
        deps: list
          ? list[1]!
              .split(',')
              .map((d) => d.trim())
              .filter(Boolean)
          : null,
      };
    });
}

describe('useReportOnce', () => {
  const hook = functionText(sourceOf('./quick/useQuick.ts'), 'useReportOnce');
  const pauses = effectsOf(hook).filter((e) => e.body.includes('setTimeout('));

  it('starts its pause once, as the game ends: only `over` and `still` can start it over', () => {
    expect(pauses).toHaveLength(1);
    expect(pauses[0]!.deps?.toSorted()).toEqual(['over', 'still']);
  });

  it('reports the newest game, with the newest `onDone` and `result`', () => {
    // Kept on every redraw, by an effect that depends on nothing.
    const keeps = effectsOf(hook).find((e) => e.body.includes('latest.current ='));
    expect(keeps?.deps).toBeNull();
    expect(keeps?.body).toContain('{ game, onDone, result }');
    expect(pauses[0]!.body).toContain('now.onDone(now.result(now.game))');
    expect(pauses[0]!.body).not.toMatch(/(?<!\.)\bonDone\(|(?<!\.)\bresult\(/);
  });
});

describe('the co-op games', () => {
  const components = componentFiles();

  it('covers all nine', () => {
    expect(COOP_GAMES).toHaveLength(10);
  });

  it.each(COOP_GAMES.map((g) => g.id))('%s reports through useCoopGame alone', (id) => {
    const component = components.get(id);
    expect(component, id).toBeDefined();
    const own = gameFiles(component!).filter((f) => !f.endsWith('/useCoopGame.ts'));
    expect(own.map(sourceOf).join('\n')).toMatch(/= useCoopGame(<[^(]*>)?\(/);
    for (const file of own) {
      const src = sourceOf(file);
      expect(src, `${file} gives a result of its own`).not.toMatch(/\bonDone\s*\(/);
      expect(src, `${file} times its own end`).not.toContain('useReportOnce');
    }
  });

  it('useCoopGame gives its result through useReportOnce', () => {
    const src = sourceOf('./coopGames/useCoopGame.ts');
    expect(src).toMatch(/useReportOnce\(game, still, onDone,/);
    expect(src).not.toMatch(/\bonDone\s*\(/);
  });
});

describe('#debug-minigame&redraw=1', () => {
  it('redraws the page on a timer, and never reaches the game as a setting', () => {
    expect(debugPage).toMatch(/const NOT_SETTINGS = \[[^\]]*'redraw'[^\]]*\]/);
    expect(debugPage).toContain('window.setInterval(redraw, REDRAW_MS)');
  });
});
