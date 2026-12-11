/**
 * Prepare on a phone (63-phone-patch.md, sections 6 and 19): one card per
 * row across the panel, the words a line each, the slots on the right at
 * their size, and a list that scrolls up and down with a fade at the bottom
 * while there's more below. Computers keep the cards as they were.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { GAME } from '../../minigames/screen';
import css from './ChallengePopup.module.css?raw';
import sheetSource from './PhoneSheet.tsx?raw';
import { moreBelow } from '../layout/moreBelow';
import { PhoneCards } from './PhoneSheet';

/** A rule's body, by its exact selector. */
const rule = (selector: string): string => {
  const at = css.indexOf(`\n${selector} {`);
  if (at < 0) throw new Error(`no rule ${selector}`);
  return css.slice(at, css.indexOf('}', at));
};
/** A px value in a rule's body. */
const px = (body: string, prop: string): number => {
  const m = new RegExp(`\\n\\s*${prop}: (\\d+(?:\\.\\d+)?)px`).exec(body);
  if (!m) throw new Error(`no ${prop}`);
  return Number(m[1]);
};

describe('Prepare on a phone (63, section 6)', () => {
  it('lays the cards out one per row, in a list that scrolls up and down, not sideways', () => {
    const list = rule('.phoneCards');
    expect(list).toContain('flex-direction: column;');
    expect(list).toContain('overflow-y: auto;');
    expect(list).toContain('overflow-x: hidden;');
    expect(list).toContain('touch-action: pan-y;');
    expect(css).not.toContain('touch-action: pan-x;');
    // The panel lets the list do the scrolling.
    expect(rule(".phonePanel[data-tab='prepare']")).toContain('overflow: hidden;');
    // The sheet puts the cards in that list.
    expect(sheetSource).toContain("{shown === 'prepare' && <PhoneCards>{cards}</PhoneCards>}");
  });

  it('no card is wider than the panel: the words give way (a line each, … if they must), the slots keep their size', () => {
    const card = rule('.phoneCards .card');
    expect(card).toContain('grid-template-columns: minmax(0, 1fr) auto;');
    expect(card).toContain('min-width: 0;');
    expect(card).not.toMatch(/\n\s*width:/);
    expect(rule('.phoneCards .card > div:first-child')).toContain('min-width: 0;');
    const words = rule('.phoneCards .cardTitle,\n.phoneCards .cost,\n.phoneCards .does');
    for (const p of ['overflow: hidden;', 'white-space: nowrap;', 'text-overflow: ellipsis;'])
      expect(words).toContain(p);
    expect(rule('.phoneCards .slots')).toContain('flex: none;');
    // The slots at today's size.
    expect(px(rule('.slotRing'), 'width')).toBe(54);
  });

  it('the most slots a card has still fit on the smallest phone’s panel, with room for the words', () => {
    // An iPhone SE on its side (667 × 375), no notch: the sheet's right column (PhoneSheet's math).
    const [w, h] = [667, 375];
    const gpsH = Math.round(h * BALANCE.phone.popup.demoShare);
    const gpsW = Math.round((gpsH * GAME.width) / GAME.height) + 2 * 8;
    const col = w - 2 * 12 - gpsW - 10;
    const panel = col - 2 * 2;
    const cardOuter = panel - 2 * 12; // the list's padding
    const list = rule('.phoneCards');
    expect(list).toContain('padding: 8px 12px;');
    const card = rule('.phoneCards .card');
    expect(card).toContain('padding: 8px 12px;');
    const slots = BALANCE.minigames.prepare.cardSlots;
    const slotsW = slots * 54 + (slots - 1) * px(rule('.slots'), 'gap');
    const wordsW = cardOuter - 2 * 2 - 2 * 12 - px(card, 'gap') - slotsW;
    // About 70 px for the words beside three slots: tight, but inside the panel.
    expect(wordsW).toBeGreaterThan(60);
  });

  it('fades at the bottom only while there’s more below', () => {
    const fading = rule('.phoneCards[data-more]');
    expect(fading).toContain(
      'mask-image: linear-gradient(to bottom, #000 calc(100% - var(--fade)), transparent);',
    );
    expect(moreBelow(0, 200, 500)).toBe(true);
    expect(moreBelow(298, 200, 500)).toBe(true);
    // At the bottom end (a pixel's rounding allowed), and when it all fits: no fade.
    expect(moreBelow(300, 200, 500)).toBe(false);
    expect(moreBelow(299.5, 200, 500)).toBe(false);
    expect(moreBelow(0, 200, 180)).toBe(false);
    const html = renderToStaticMarkup(
      createElement(PhoneCards, null, [
        createElement('div', { key: 'a', className: 'card' }, 'FOOD'),
        createElement('div', { key: 'b', className: 'card' }, 'QUIET STEPS'),
      ]),
    );
    // One list, the cards in it in order, the fade's height from balance.ts, and no fade until measured.
    expect(html).toMatch(/^<div class="[^"]*phoneCards[^"]*" style="--fade:28px">/);
    expect(html.indexOf('FOOD')).toBeLessThan(html.indexOf('QUIET STEPS'));
    expect(html).not.toContain('data-more');
    expect(BALANCE.phone.screens.prepareFadePx).toBe(28);
  });

  it('a computer keeps its cards as they were', () => {
    expect(rule('.card')).toContain('grid-template-columns: 1fr auto;');
    expect(rule('.cards')).toContain('display: grid;');
  });
});
