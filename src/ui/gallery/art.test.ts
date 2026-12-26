/**
 * The Gallery's Art wall (49-tutorial-gallery-and-rewards.md, section 1.2):
 * a poster for each real poster file, with its name, kind and tiers; the
 * chips and SEEN count; seen and unseen posters; and dev mode.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { POSTER_KEYS } from '../../content/posters';
import { emptyPassList, makePass, type TrailPass } from '../../store/passes';
import { ART_POSTERS, artChipCount, artWall, tierWords } from './art';
import { ArtTab } from './ArtTab';

const byKey = (key: string) => ART_POSTERS.find((p) => p.key === key)!;
const noop = () => undefined;
const count = (html: string, text: string) => html.split(text).length - 1;

function pass(seenCards: string[] = []): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'gdog' },
    { now: '2026-12-05T15:00:00.000Z', rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, record: { ...made.pass.record, seenCards } };
}

describe('the posters on the wall', () => {
  it('one for each real poster, no more', () => {
    expect(ART_POSTERS.map((p) => p.key).sort()).toEqual([...POSTER_KEYS].sort());
    expect(ART_POSTERS).toHaveLength(103);
  });

  it('a version poster has its version’s name', () => {
    expect(byKey('crossing--road').name).toBe('Traffic Crossing');
    expect(byKey('stay-on-the-trail--switchbacks').name).toBe('Switchbacks Trail');
    expect(byKey('eagle-attack--toupee-eagle').name).toBe('Toupee Eagle Attack!');
    // A renamed card has its new name.
    expect(byKey('whackoon').name).toBe('Whaccoon!');
  });

  it('kind and tiers: the card’s tier to V, narrowed for a version', () => {
    expect(byKey('bee-attack')).toMatchObject({ kind: 'challenge', tiers: [1, 5] });
    expect(byKey('rock-climb').tiers).toEqual([2, 5]);
    expect(byKey('eagle-attack--eagle').tiers).toEqual([1, 1]);
    expect(byKey('eagle-attack--toupee-eagle').tiers).toEqual([2, 2]);
    expect(byKey('eagle-attack--freeagle').tiers).toEqual([3, 5]);
    expect(byKey('stay-on-the-trail--switchbacks').tiers).toEqual([1, 2]);
    expect(byKey('hot-springs')).toMatchObject({ kind: 'opportunity', tiers: [1, 5] });
    expect(tierWords([1, 5])).toBe('TIER I–V');
    expect(tierWords([2, 2])).toBe('TIER II');
  });

  it('challenges first, then opportunities', () => {
    const kinds = ART_POSTERS.map((p) => p.kind);
    expect(kinds.indexOf('opportunity')).toBe(kinds.lastIndexOf('challenge') + 1);
  });

  it('each poster’s file is in public/assets/posters', () => {
    expect(byKey('crossing--river').file).toMatch(/posters\/crossing--river\.webp$/);
  });
});

describe('the wall', () => {
  it('only the pass’s seen posters show; SEEN counts the whole wall', () => {
    const wall = artWall('all', ['bee-attack', 'crossing--road', 'crossing'], false);
    expect(wall.posters.filter((p) => p.seen).map((p) => p.key)).toEqual([
      'bee-attack',
      'crossing--road',
    ]);
    expect(wall.seen).toBe(2);
    expect(wall.total).toBe(103);
    // The chips narrow the wall, not the count.
    const opp = artWall('opportunity', ['bee-attack'], false);
    expect(opp.posters.every((p) => p.kind === 'opportunity')).toBe(true);
    expect(opp.posters).toHaveLength(artChipCount('opportunity'));
    expect(opp.seen).toBe(1);
    expect(artChipCount('all')).toBe(artChipCount('challenge') + artChipCount('opportunity'));
  });

  it('dev mode sees every poster', () => {
    const wall = artWall('all', [], true);
    expect(wall.seen).toBe(103);
    expect(wall.posters.every((p) => p.seen)).toBe(true);
  });
});

describe('the Art tab, drawn', () => {
  const tab = (p: TrailPass, dev = false) =>
    renderToStaticMarkup(createElement(ArtTab, { pass: p, dev, open: null, onOpen: noop }));

  it('the chips, SEEN n / total, seen posters and blacked-out ones', () => {
    const html = tab(pass(['bee-attack', 'crossing--road']));
    expect(html).toMatch(/aria-pressed="true"[^>]*>ALL<b>103<\/b>/);
    expect(html).toContain('CHALLENGES');
    expect(html).toContain('OPPORTUNITIES');
    expect(html).toContain('SEEN 2 / 103');
    expect(count(html, 'data-locked="true"')).toBe(101);
    expect(count(html, 'title="Find this card on the trail to see its poster."')).toBe(101);
    expect(html).toContain('aria-label="Traffic Crossing"');
    expect(html).toContain('>Traffic Crossing</span>');
    expect(html).not.toContain('DEV MODE');
  });

  it('dev mode: every poster is seen', () => {
    const html = tab(pass(), true);
    expect(html).not.toContain('data-locked');
    expect(html).toContain('SEEN 103 / 103');
    expect(html).toContain('DEV MODE: EVERY POSTER IS SEEN');
  });

  it('a seen poster opens big with its name, kind and tiers', () => {
    const html = renderToStaticMarkup(
      createElement(ArtTab, {
        pass: pass(['eagle-attack--toupee-eagle']),
        dev: false,
        open: { section: 'posters', key: byKey('eagle-attack--toupee-eagle').key },
        onOpen: noop,
      }),
    );
    expect(html).toContain('data-art-big="eagle-attack--toupee-eagle"');
    expect(html).toContain('CHALLENGE · TIER II');
  });
});
