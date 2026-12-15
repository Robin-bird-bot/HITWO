/**
 * Reopening a hike, and the reveal's lighter cards (68-hike-lag-and-crashes.md,
 * sections 5 and 6): a saved hike waiting on a challenge opens with no reveal
 * animation and a CONTINUE button; the reveal draws frames only while
 * something moves (the settled bob is CSS); the cards' shadows are
 * box-shadows, and the "!" moves by transform.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { fixtureGame, place, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { cssRules, keyframesBody } from '../../test/cssRules';
import { PICKED_UP } from '../app/crashWords';
import { CardReveal } from './CardReveal';
import { revealCardsFor } from './revealFor';
import { faceUpAt, revealCues, revealFrame, stillAt } from './revealTimeline';
import revealSource from './CardReveal.tsx?raw';
import revealCss from './CardReveal.module.css?raw';
import gameScreenSource from '../game/GameScreen.tsx?raw';

const R = BALANCE.ui.cardReveal;

function opened(cardId: string, tier = 2): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  place(s, 'ash', 'L');
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L', tier } });
}

function split(): GameState {
  const s = fixtureGame({ seed: 2, challenges: true });
  place(s, 'ash', 'L');
  return run(s, { type: 'debug', op: { kind: 'openSpace', tileId: 'L', space: 'choice' } });
}

const render = (state: GameState, more: { resumed?: boolean; pickedUp?: boolean } = {}) =>
  renderToStaticMarkup(
    createElement(CardReveal, {
      cards: revealCardsFor(state.challenge!),
      faceUp: false,
      landDelaySec: 1,
      onOpen() {},
      onDone() {},
      ...more,
    }),
  );

describe('68 §5: a reopened hike never replays the reveal', () => {
  it('the card is face up where the reveal leaves it, with CONTINUE: {name} and no tap hint', () => {
    const state = opened('bee-attack', 3);
    const name = revealCardsFor(state.challenge!)[0]!.name;
    const html = render(state, { resumed: true });
    expect(html).toContain(`CONTINUE: ${name.toUpperCase()}`);
    expect(html).not.toContain('CLICK TO OPEN');
    expect(html).not.toContain('TAP TO OPEN');
    // Face up (its ribbon), not its back; settled; no bob, no loop.
    expect(html).toContain('data-settled="true"');
    expect(html).not.toContain('cards/backs/challenge-3.webp"');
    expect(html).not.toContain('data-bob');
    // No crash: no line.
    expect(html).not.toContain(PICKED_UP);
  });

  it('after a crash, the line under the button', () => {
    const html = render(opened('bee-attack', 3), { resumed: true, pickedUp: true });
    expect(html).toContain(PICKED_UP);
    expect(html.indexOf('CONTINUE: ')).toBeLessThan(html.indexOf(PICKED_UP));
  });

  it('a Split Path: both cards face up and still under PICK ONE, a tap on one opens it', () => {
    const html = render(split(), { resumed: true, pickedUp: true });
    expect(html).toContain('PICK ONE');
    expect(html).not.toContain('CONTINUE:');
    expect(html.match(/data-settled="true"/g)).toHaveLength(2);
    expect(html).not.toMatch(/cards\/backs\//);
    expect(html).toContain(PICKED_UP);
  });

  it('as usual otherwise: the back first, and CLICK TO OPEN', () => {
    const html = render(opened('bee-attack', 3));
    expect(html).toContain('cards/backs/challenge-3.webp');
    expect(html).toContain('CLICK TO OPEN');
    expect(html).not.toContain('CONTINUE:');
  });

  it('no loop until the tap: the clock starts where the reveal leaves it, and nothing plays', () => {
    expect(revealSource).toContain('const [looping, setLooping] = useState(!resumed);');
    expect(revealSource).toMatch(/useEffect\(\(\) => \{\s*if \(!looping\) return;/);
    expect(revealSource).toMatch(
      /if \(resumed && start\.current === null\) \{[^}]*skipBy\.current = stillAt\(opts, split\);\s*for \(const c of revealCues\(opts\)\) fired\.current\.add\(c\.cue\);/,
    );
  });

  it('the game screen: a hike opened with a card waiting resumes that opening (not in the tutorial)', () => {
    expect(gameScreenSource).toContain(
      'const [resumedKey] = useState(() => (!sandbox && state.challenge ? revealKey : null));',
    );
    expect(gameScreenSource).toContain('resumed={revealKey === resumedKey || !!crashed}');
    expect(gameScreenSource).toContain('pickedUp={!!crashed}');
    // The pop-up isn't there until the card opens.
    expect(gameScreenSource).toMatch(
      /state\.challenge && minigame && !autoPass && windowShows && \(/,
    );
  });
});

describe('68 §5: the reveal rests once it’s still', () => {
  const plain = { faceUp: false, reduced: false };

  it('still: face up, every cue played, the hint in', () => {
    for (const o of [plain, { ...plain, faceUp: true }, { ...plain, reduced: true }]) {
      const t = stillAt(o, false);
      expect(t).toBeGreaterThanOrEqual(faceUpAt(o));
      for (const c of revealCues(o)) expect(c.at).toBeLessThanOrEqual(t);
      const f = revealFrame(t, o);
      expect(f.settled).toBe(true);
      expect(f.hint).toBeCloseTo(1, 9);
      expect(f.bang).toBeNull();
    }
    // The Woods Monster's music comes after his card turns.
    const monster = { ...plain, monster: true };
    expect(stillAt(monster, false)).toBeGreaterThanOrEqual(
      faceUpAt(monster) + R.monster.musicAfterSec,
    );
    // A Split Path's second card is face up too.
    expect(revealFrame(stillAt(plain, true) - R.splitGapSec, plain).settled).toBe(true);
  });

  it('the loop stops there, and the settled card bobs in CSS (held still with Lighter effects)', () => {
    expect(revealSource).toMatch(/\} else if \(t >= still\) \{[^}]*setLooping\(false\);\s*return;/);
    expect(revealSource).not.toContain('y += f.bob');
    const body = keyframesBody(revealCss, 'revealBob');
    expect(body).toMatch(/transform: translateY/);
    const rules = cssRules(revealCss);
    const decl = (selector: string, prop: string) =>
      rules.find((r) => r.selectors.includes(selector))?.declarations.find((d) => d.prop === prop)
        ?.value;
    expect(decl('.card[data-bob] .bob', 'animation')).toMatch(/^revealBob .* infinite alternate$/);
    expect(decl(':global(html[data-lighter]) .card[data-bob] .bob', 'animation-play-state')).toBe(
      'paused',
    );
    expect(decl('.bob', 'will-change')).toBe('transform');
  });
});

describe('68 §5: the reveal’s cards get lighter', () => {
  const rules = cssRules(revealCss);
  const decls = (selector: string) =>
    rules.filter((r) => r.selectors.includes(selector)).flatMap((r) => r.declarations);

  it('no drop-shadow filters on the cards: box-shadows with the card’s corners', () => {
    for (const s of ['.card', '.card[data-settled]', '.card[data-chosen]', '.card[data-other]']) {
      expect(
        decls(s).find((d) => d.prop === 'filter'),
        s,
      ).toBeUndefined();
    }
    expect(decls('.flipper')).toEqual(
      expect.arrayContaining([
        { prop: 'border-radius', value: '14px' },
        { prop: 'box-shadow', value: '0 18px 26px rgba(0, 0, 0, 0.5)' },
      ]),
    );
    expect(
      decls('.card[data-settled] .flipper').find((d) => d.prop === 'box-shadow')?.value,
    ).toContain('var(--glow)');
    expect(
      decls('.card[data-chosen] .flipper').find((d) => d.prop === 'box-shadow')?.value,
    ).toContain('#fbf4e2');
    // The other card's dimming: a still filter on the box that bobs.
    expect(decls('.card[data-other] .bob')).toContainEqual({
      prop: 'filter',
      value: 'brightness(0.72)',
    });
    // The tag and the ribbon keep a shadow of their own.
    expect(decls('.tag').find((d) => d.prop === 'box-shadow')?.value).toMatch(/0 6px 12px/);
    expect(decls('.ribbonShadow').find((d) => d.prop === 'background')?.value).toMatch(
      /rgba\(0, 0, 0/,
    );
  });

  it('the "!" keeps its outline, moved by transform only', () => {
    expect(decls('.bangGlyph').find((d) => d.prop === 'filter')?.value).toMatch(/drop-shadow/);
    expect(decls('.bang')).toContainEqual({ prop: 'will-change', value: 'transform, opacity' });
    const at = revealSource.indexOf('className={styles.bang}');
    const bang = revealSource.slice(at, revealSource.indexOf('<Bang ', at));
    expect(bang).toContain('transform: `translate(');
    expect(bang).not.toMatch(/\bleft:|\btop:/);
  });
});
