/**
 * The Gallery's STOP (49-tutorial-gallery-and-rewards.md, section 2): in the
 * Gallery, while a game plays, the TrailMate's side buttons are real buttons
 * that stop it; in a hike they stay decoration.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { gpsTurned } from './gpsLayout';
import { stopFor } from './gpsStop';
import { PartyGps } from './PartyGps';

const noop = () => undefined;
const gps = (onStop?: () => void) =>
  renderToStaticMarkup(
    createElement(PartyGps, {
      turned: true,
      slot: { left: 100, top: 100, width: 300, height: 400 },
      layout: gpsTurned(false),
      mode: 'game',
      showContent: true,
      moved: true,
      playing: true,
      content: null,
      ...(onStop ? { onStop } : {}),
    }),
  );

describe('the TrailMate’s side buttons', () => {
  it('with STOP: two buttons, each with a STOP tag', () => {
    const html = gps(noop);
    expect(html.split('data-gps-stop').length - 1).toBe(2);
    expect(html.split('>STOP<').length - 1).toBe(2);
    expect(html).toContain('aria-label="Stop the game"');
  });

  it('without: decoration, no buttons', () => {
    const html = gps();
    expect(html).not.toContain('data-gps-stop');
    expect(html).not.toContain('STOP');
  });

  it('STOP only in the Gallery (test mode), only while a game plays', () => {
    expect(stopFor(true, 'playing', noop)).toEqual({ onStop: noop });
    expect(stopFor(true, 'popup', noop)).toEqual({});
    expect(stopFor(true, 'turning', noop)).toEqual({});
    expect(stopFor(true, 'returning', noop)).toEqual({});
    // A hike: never.
    expect(stopFor(false, 'playing', noop)).toEqual({});
    expect(stopFor(true, 'playing', undefined)).toEqual({});
  });
});
