/** The December 26 pop-ups say what docs/design/98-game-text.md says, word for word. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import doc from '../../../docs/design/98-game-text.md?raw';
import { TIERS, type MinigameSettings } from '../types';
import { POPUPS } from '.';

const DOC = doc.replace(/'/g, '’');
/** Its section on a game, with every number as {}. */
const section = (heading: string) => {
  const from = DOC.indexOf(`\n## ${heading}`);
  expect(from).toBeGreaterThan(0);
  return plain(DOC.slice(from, DOC.indexOf('\n## ', from + 5)));
};
const plain = (s: string) =>
  s
    .replace(/\*\*/g, '')
    .replace(/\{[a-z]+\}/g, '{}')
    .replace(/\d+(\.\d+)?/g, '{}')
    .toLowerCase();

const GAMES: readonly (readonly [string, string])[] = [
  ['sunSpark', '1. Sun Spark'],
  ['tumbleBox', '2. Tumble Box'],
  ['waterFilter', '3. Water Filter'],
  ['clearTrail', '4. Clear the Trail'],
  ['tlcNeeded', '5. TLC Needed'],
  ['bearBreakfast', '8. Bear Breakfast'],
];

describe('98: the pop-ups’ words', () => {
  it.each(GAMES)('%s', (id, heading) => {
    const doc = section(heading);
    const popup = POPUPS[id]!;
    const said = (words: string) => expect(doc, words).toContain(plain(words));
    for (const tier of TIERS) {
      const s: MinigameSettings = { tier, hikers: ['finn', 'mom'] };
      said(
        popup
          .howToPlay(s)
          .map((p) => p.text)
          .join(''),
      );
      const rules = popup.rules(s);
      for (const r of rules) said(r.text.map((p) => p.text).join(''));
      expect(rules.length).toBeLessThanOrEqual(BALANCE.minigames.prepare.ruleLines);
      for (const b of popup.bars(s)) said(b.label);
      for (const chip of popup.chips(s)) said(chip);
      for (const o of popup.options(s)) said(o.title);
    }
    for (const row of popup.controls) said(row.action);
    for (const row of popup.phoneControls ?? []) said(row.action);
    for (const f of popup.ifFail) said(f.label);
  });

  it('every rule a tier brings is there from that tier on', () => {
    // TLC Needed's manual says its own on each page, so they make way for the crank's.
    for (const [id] of GAMES.filter(([id]) => id !== 'tlcNeeded'))
      for (const tier of TIERS) {
        const now = POPUPS[id]!.rules({ tier }).flatMap((r) => (r.when ? [r.when] : []));
        const next =
          tier < 5
            ? POPUPS[id]!.rules({ tier: tier + 1 }).flatMap((r) => (r.when ? [r.when] : []))
            : now;
        for (const w of now) expect(next).toContain(w);
      }
  });
});
