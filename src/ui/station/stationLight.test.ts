/**
 * The station on a phone (75-phone-memory-for-real.md, section 4), read from
 * its stylesheets as text (jsdom can't compute CSS modules): every rule that
 * sets a CSS `filter` or `backdrop-filter` has a light rule for each of its
 * selectors, under `html[data-lighter]` and under `[data-station-light]` (the
 * phone stage with Lighter off), that turns it off or hides the element. The
 * loops are held by the repaint checklist (lighterLoops.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { cssRules, lineAt, type CssRule } from '../../test/cssRules';
import CORKBOARD from './Corkboard.tsx?raw';
import ROOM_DEVICES from './RoomDevices.tsx?raw';
import STATION_SCREEN from './StationScreen.tsx?raw';

const SHEETS = import.meta.glob<string>('./*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const ROOTS = [':global(html[data-lighter]) ', ':global([data-station-light]) '];

/** Does this value draw anything? (`none`, or nothing.) */
const draws = (value: string) => !/^none\b/.test(value.trim());

/** The light rules for `selector`: those whose selector is a root, a space, then it. */
const lightFor = (rules: readonly CssRule[], root: string, selector: string) =>
  rules.filter((r) => r.selectors.includes(root + selector));

/** Does a light rule turn this property off (or hide the element)? */
const turnsOff = (rules: readonly CssRule[], prop: string) =>
  rules.some((r) =>
    r.declarations.some(
      (d) => (d.prop === prop && !draws(d.value)) || (d.prop === 'display' && d.value === 'none'),
    ),
  );

describe('75 §4: no CSS filter in the station on a phone or under Lighter', () => {
  const files = Object.keys(SHEETS);

  it('reads the station’s stylesheets', () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
  });

  it.each(files)('%s: each filter has a light rule that turns it off', (file) => {
    const css = SHEETS[file]!;
    const rules = cssRules(css);
    for (const rule of rules) {
      if (rule.selectors.some((s) => ROOTS.some((r) => s.startsWith(r)))) continue;
      for (const prop of ['filter', 'backdrop-filter', '-webkit-backdrop-filter']) {
        const set = rule.declarations.find((d) => d.prop === prop);
        if (!set || !draws(set.value)) continue;
        for (const selector of rule.selectors) {
          for (const root of ROOTS) {
            const where = `${file}:${lineAt(css, rule.start)} ${root}${selector} (${prop})`;
            expect(turnsOff(lightFor(rules, root, selector), prop), where).toBe(true);
          }
        }
      }
    }
  });

  it('the corkboard’s pencil filter (an SVG attribute) is turned off too', () => {
    expect(CORKBOARD).toMatch(/<g filter="url\(#pencil\)">/);
    const rules = cssRules(SHEETS['./Corkboard.module.css']!);
    for (const root of ROOTS)
      expect(turnsOff(lightFor(rules, root, '.sketch g'), 'filter')).toBe(true);
  });

  it('the station marks itself light on the phone stage or under Lighter', () => {
    expect(STATION_SCREEN).toMatch(/const light = phoneStage \|\| lighter;/);
    expect(STATION_SCREEN).toMatch(/data-station-light=\{light \|\| undefined\}/);
  });

  it('the radio and record player draw their own shadow, shown only where the drop-shadow is off', () => {
    expect(ROOM_DEVICES.match(/<ellipse\s+className=\{styles\.shadow\}/g)).toHaveLength(2);
    const rules = cssRules(SHEETS['./RoomDevices.module.css']!);
    const plain = rules.find((r) => r.selectors.includes('.shadow'));
    expect(plain?.declarations).toContainEqual({ prop: 'display', value: 'none' });
    for (const root of ROOTS) {
      expect(lightFor(rules, root, '.shadow')[0]?.declarations).toContainEqual({
        prop: 'display',
        value: 'inline',
      });
      // Hover and focus: the gold outline in place of the glow.
      expect(lightFor(rules, root, '.device:hover')[0]?.declarations).toContainEqual({
        prop: 'outline',
        value: '2px solid var(--gold)',
      });
    }
  });

  it('the waves and notes keep their stagger in the stylesheet, so a light rule can hold them', () => {
    expect(ROOM_DEVICES).not.toMatch(/animationDelay/);
  });
});
