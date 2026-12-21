/**
 * Lighter effects hold the loops still (68-hike-lag-and-crashes.md, sections
 * 3 and 6), read from the stylesheets as text against the checklist
 * (`docs/design/tools/dec14-repaint-loops.txt`): every keyframe there that
 * loops forever has a pause rule beside each rule that runs it,
 * `html[data-lighter] <that selector> { animation-play-state: paused }`, and
 * the ones that run once and stop have none. Five loops the checklist missed
 * (they animate custom properties) are held too, and so are loops added
 * since (the reveal card's bob, section 5). The Storm drifts by `transform`,
 * not `background-position`.
 */
import { describe, expect, it } from 'vitest';
import checklist from '../../../docs/design/tools/dec14-repaint-loops.txt?raw';
import {
  animationsOf,
  cssRules,
  keyframeNames,
  keyframesBody,
  lineAt,
  splitTop,
  type CssRule,
} from '../../test/cssRules';

const SHEETS = import.meta.glob<string>('/src/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const sheet = (file: string): string => {
  const css = SHEETS[`/${file}`];
  if (css === undefined) throw new Error(`no stylesheet ${file}`);
  return css;
};

interface Loop {
  file: string;
  name: string;
  infinite: boolean;
}

/** The checklist's lines: `src/…css` starts a file, then `  name [props]  (infinite)` for each keyframe. */
function parseChecklist(text: string): Loop[] {
  const out: Loop[] = [];
  let file = '';
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue;
    if (line.startsWith('src/')) {
      file = line.trim();
      continue;
    }
    const m = /^\s+([\w-]+) \[[^\]]*\]\s*(\(infinite\))?\s*$/.exec(line);
    if (!m) throw new Error(`a checklist line not understood: ${line}`);
    out.push({ file, name: m[1]!, infinite: !!m[2] });
  }
  return out;
}

const LISTED = parseChecklist(checklist);

/** Loops the checklist missed: they animate custom properties (`--pc-a`, `--cx`, `--gx`, `--spin`, `--trim-hue`). */
const MISSED: readonly Loop[] = [
  { file: 'src/ui/cosmetics/PlayerColor.module.css', name: 'spin', infinite: true },
  { file: 'src/ui/cosmetics/PlayerColor.module.css', name: 'rainClouds', infinite: true },
  { file: 'src/ui/cosmetics/PlayerColor.module.css', name: 'glare', infinite: true },
  { file: 'src/ui/minigames/ChallengePopup.module.css', name: 'spin', infinite: true },
  { file: 'src/ui/items/ItemCard.module.css', name: 'rainbow', infinite: true },
];

/** Loops added since the checklist: the settled reveal card's bob (68, section 5). */
const ADDED: readonly Loop[] = [
  { file: 'src/ui/reveal/CardReveal.module.css', name: 'revealBob', infinite: true },
];

/**
 * What a pause rule may add to the selector it holds: the exceptions that keep moving.
 * - `:not([data-keep-moving] *)`: Hiker Select's chosen spots and lifted card (the files they draw).
 * - `:not([data-crawl])`: the Storm, when Lighter effects' drift speed is set above 0.
 */
const EXCEPTIONS = [/:not\(\[data-keep-moving\] \*\)/g, /:not\(\[data-crawl\]\)/g];

/** The selector a pause rule holds, or null when the selector isn't one. */
function heldSelector(selector: string): string | null {
  const m = /^(?::global\(html\[data-lighter\]\)|html\[data-lighter\]) (.+)$/.exec(selector);
  if (!m) return null;
  return EXCEPTIONS.reduce((s, e) => s.replace(e, ''), m[1]!);
}

/** The rules that hold a loop still with Lighter effects on: each held selector and its play states. */
function pauseRules(rules: readonly CssRule[]) {
  const out: { selector: string; states: string[]; rule: CssRule }[] = [];
  for (const rule of rules) {
    const state = rule.declarations.find((d) => d.prop === 'animation-play-state');
    if (!state) continue;
    for (const s of rule.selectors) {
      const held = heldSelector(s);
      if (held !== null) {
        out.push({ selector: held, states: splitTop(state.value, ',').map((v) => v.trim()), rule });
      }
    }
  }
  return out;
}

/** The play state a list gives the animation at `i` (a short list repeats). */
const stateAt = (states: readonly string[], i: number): string => states[i % states.length]!;

/** Each rule that runs keyframe `name`, with where that animation sits in its list. */
function runners(rules: readonly CssRule[], name: string) {
  return rules.flatMap((rule) => {
    const all = animationsOf(rule);
    const at = all.findIndex((a) => a.name === name);
    return at < 0 ? [] : [{ rule, at, infinite: all[at]!.infinite }];
  });
}

describe('68 §3: the checklist of loops that repaint', () => {
  it('reads all 106 keyframes, 81 of them looping forever in 29 files (the station’s 7 from spec 75)', () => {
    expect(LISTED).toHaveLength(106);
    const loops = LISTED.filter((l) => l.infinite);
    expect(loops).toHaveLength(81);
    expect(new Set(loops.map((l) => l.file)).size).toBe(29);
  });

  it('every keyframe it lists (and the five it missed, and the ones added) is still in its file, run as listed', () => {
    for (const loop of [...LISTED, ...MISSED, ...ADDED]) {
      const css = sheet(loop.file);
      expect(keyframeNames(css), `${loop.file}: ${loop.name}`).toContain(loop.name);
      const runs = runners(cssRules(css), loop.name);
      expect(runs.length, `${loop.file}: nothing runs ${loop.name}`).toBeGreaterThan(0);
      for (const r of runs) expect(r.infinite, `${loop.file}: ${loop.name}`).toBe(loop.infinite);
    }
  });
});

describe('68 §3: with Lighter effects on, every loop holds still', () => {
  const loops = [...LISTED.filter((l) => l.infinite), ...MISSED, ...ADDED];

  it.each(loops.map((l) => [`${l.file.replace('src/ui/', '')}: ${l.name}`, l] as const))(
    '%s has a pause rule beside each rule that runs it',
    (_, loop) => {
      const css = sheet(loop.file);
      const rules = cssRules(css);
      const pauses = pauseRules(rules);
      for (const { rule, at } of runners(rules, loop.name)) {
        for (const selector of rule.selectors) {
          const where = `${loop.file}:${lineAt(css, rule.start)} ${selector}`;
          const pause = pauses.find((p) => p.selector === selector);
          expect(pause, `${where}: no html[data-lighter] pause rule`).toBeDefined();
          expect(stateAt(pause!.states, at), where).toBe('paused');
        }
      }
    },
  );

  it('the ones that run once and stop are kept (no pause rule)', () => {
    const once = LISTED.filter((l) => !l.infinite);
    expect(once).toHaveLength(25);
    for (const loop of once) {
      const css = sheet(loop.file);
      const rules = cssRules(css);
      const pauses = pauseRules(rules);
      for (const { rule, at } of runners(rules, loop.name)) {
        for (const selector of rule.selectors) {
          const pause = pauses.find((p) => p.selector === selector);
          if (pause)
            expect(stateAt(pause.states, at), `${loop.file}: ${selector}`).not.toBe('paused');
        }
      }
    }
  });

  it('pause rules hold, never stop: no animation: none under data-lighter', () => {
    for (const [file, css] of Object.entries(SHEETS)) {
      for (const rule of cssRules(css)) {
        if (!rule.selectors.some((s) => heldSelector(s) !== null)) continue;
        const animation = rule.declarations.find((d) => d.prop === 'animation');
        expect(animation, `${file}: ${rule.selectors.join(', ')}`).toBeUndefined();
      }
    }
  });

  it('the Next-step button still pops in, then glows without pulsing', () => {
    const rules = cssRules(sheet('src/ui/game/NextStepButton.module.css'));
    const pause = pauseRules(rules).find((p) => p.selector === '.next');
    // popIn runs; pulse holds at its middle, the full glow.
    expect(pause?.states).toEqual(['running', 'paused']);
    const delay = pause?.rule.declarations.find((d) => d.prop === 'animation-delay');
    expect(delay?.value).toBe('0s, -0.9s');
  });

  it('the chosen spots and the lifted card keep moving in Hiker Select', () => {
    // The pause rules in the files they draw skip whatever is inside [data-keep-moving].
    for (const file of [
      'src/ui/cosmetics/PlayerColor.module.css',
      'src/ui/hikers/HikerCard.module.css',
    ]) {
      const rules = cssRules(sheet(file));
      const held = rules.flatMap((r) => r.selectors.filter((s) => heldSelector(s) !== null));
      expect(held.length, file).toBeGreaterThan(0);
      for (const s of held) expect(s, file).toContain(':not([data-keep-moving] *)');
    }
  });
});

describe('68 §3: the Storm drifts by transform', () => {
  const css = sheet('src/ui/map/StormLayer.module.css');

  it('its keyframes move the box, not its picture', () => {
    const body = keyframesBody(css, 'stormDrift');
    expect(body).not.toBeNull();
    expect(body).toMatch(/transform:/);
    expect(body).not.toMatch(/background-position/);
  });

  it('the moving box is its own layer, inside a box that clips it', () => {
    const rules = cssRules(css);
    const decl = (selector: string, prop: string) =>
      rules.find((r) => r.selectors.includes(selector))?.declarations.find((d) => d.prop === prop)
        ?.value;
    expect(decl('.field', 'overflow')).toBe('hidden');
    expect(decl('.drift[data-drift]', 'will-change')).toBe('transform');
    expect(decl('.drift[data-drift]', 'animation')).toBe('stormDrift linear infinite');
  });
});
