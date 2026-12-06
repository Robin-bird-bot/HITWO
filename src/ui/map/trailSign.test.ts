/**
 * The Trail Sign on the map (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 6.2): the gold icon and ring on a shown tile, its tooltip line,
 * the dotted lines and the banner's words, the legend and the sign's tip.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../content/challenges';
import { signArrival } from '../../engine/challenges/trailSign';
import { createGame } from '../../engine/newGame';
import { fixtureGame, fixtureHiker } from '../../engine/test/fixtures';
import { revealedKeys } from '../../store/metGames';
import { describeLog } from '../log/describeLog';
import { placer } from './illustrated/geometryContext';
import { Legend } from './illustrated/IllustratedOverlay';
import { SPECIAL_LOOK } from './looks';
import { MapTile } from './MapTile';
import { SignBanner, SignLines } from './TrailSignLayer';
import CSS from './MapView.module.css?raw';

const TIP =
  'Trail Sign: reveals the challenges on certain tiles, visible only while a hiker stands on it.';

function hiddenTile() {
  const s = fixtureGame();
  const tile = structuredClone(s.section.tiles.L!);
  tile.revealedCard = { cardId: 'blisters', tier: 1, scale: 1, hidden: true };
  return tile;
}

const tileHtml = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(MapTile, { tile: hiddenTile(), at: { x: 0, y: 0 }, look: 'fog', ...props }),
  );

describe('51 §6.2: a tile the sign shows', () => {
  it('shows its hidden card face up with the gold icon, the ring and SHOWN BY THE TRAIL SIGN', () => {
    const plain = tileHtml({});
    expect(plain).not.toContain('data-sign');
    expect(plain).not.toContain('SHOWN BY THE TRAIL SIGN');
    const shown = tileHtml({ signShown: 2 });
    expect(shown).toContain('data-sign');
    expect(shown).toContain('data-tip2="SHOWN BY THE TRAIL SIGN"');
    // The icon names the card, and takes its turn: the third pops 0.36 s after the first.
    expect(shown).toMatch(/Blisters/);
    const delays = [0, 2].map((turn) =>
      Number(/--pop-delay:([\d.]+)s/.exec(tileHtml({ signShown: turn }))![1]),
    );
    expect(delays[1]! - delays[0]!).toBeCloseTo(0.36);
    // The dashed cream-on-brown ring, not the gold reach ring.
    expect(shown).toMatch(/stroke="#8A6A3E"/);
    expect(shown).toMatch(/stroke-dasharray="8 6"/);
  });

  it('stays still under reduced motion: no bounce, no pulse', () => {
    const block = CSS.split('@media (prefers-reduced-motion: reduce)')
      .slice(1)
      .map((b) => b.slice(0, b.indexOf('\n}')))
      .find((b) => b.includes('.revealed[data-sign]'));
    expect(block).toMatch(/\.revealed\[data-sign\],\s*\.signRing \{\s*animation: none;/);
  });
});

describe('51 §6.2: the lines and the banner', () => {
  const s = fixtureGame();
  const place = placer(s.section, undefined);
  const ids = Object.keys(s.section.tiles);
  const sign = { signId: ids[0]!, targets: ids.slice(-3), look: 1 };

  it('a dotted line runs from the sign to each tile it shows', () => {
    const html = renderToStaticMarkup(
      createElement(SignLines, { signs: [sign], section: s.section, place }),
    );
    // Two strokes (brown, cream) per line.
    expect(html.match(/<path /g)?.length).toBe(sign.targets.length * 2);
    expect(
      renderToStaticMarkup(createElement(SignLines, { signs: [], section: s.section, place })),
    ).toBe('');
  });

  it('the banner says how many, and the tag too', () => {
    const banner = (targets: string[]) =>
      renderToStaticMarkup(
        createElement(SignBanner, {
          sign: { ...sign, targets },
          section: s.section,
          place,
          foldKey: 0,
          hovered: false,
          onHover: () => {},
        }),
      );
    const three = banner(sign.targets);
    expect(three).toContain('TRAIL SIGN');
    expect(three).toContain('3 CHALLENGES SHOWN<br/>WHILE A HIKER STANDS HERE');
    expect(three).toContain('3 SHOWN');
    expect(banner(sign.targets.slice(0, 1))).toContain('1 CHALLENGE SHOWN<br/>');
  });
});

describe('51 §6.2: the words', () => {
  it('the sign’s tooltip and the legend use the doc’s sentence', () => {
    expect(SPECIAL_LOOK.trailSign.tip).toBe(TIP);
    const legend = renderToStaticMarkup(
      createElement(Legend, { hikerColors: [], onClose: () => {} }),
    );
    expect(legend).toContain(TIP);
  });
});

describe('51 §6.1: what the sign shows counts as seen', () => {
  it('its posters count as seen on the pass, and arriving adds no trail log line', () => {
    const hikers = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
    let s = createGame({ seed: 1, hikers, startingResources: false });
    for (let seed = 2; seed < 400; seed++) {
      if (Object.values(s.section.tiles).some((t) => t.special === 'trailSign')) break;
      s = createGame({ seed, hikers, startingResources: false });
    }
    const sign = Object.values(s.section.tiles).find((t) => t.special === 'trailSign')!;
    expect(sign.signTargets?.length).toBeGreaterThan(0);
    const from = s.nextEventId;
    const lines = describeLog(s, 50).length;
    s.hikers[0]!.tileId = sign.id;
    signArrival(s, [s.hikers[0]!.id], sign.id);
    const look = s.log.find((e) => e.kind === 'signLook');
    expect(look && look.kind === 'signLook' && look.cards.length).toBeGreaterThan(0);
    const keys = revealedKeys(s, from);
    for (const id of sign.signTargets ?? []) {
      const c = s.section.tiles[id]!.revealedCard!;
      if (CARDS[c.cardId]?.kind === 'trial') continue;
      expect(keys).toContain(c.cardId);
    }
    expect(describeLog(s, 50)).toHaveLength(lines);
  });
});
