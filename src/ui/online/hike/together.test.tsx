/** A minigame on several devices, as it's drawn (88-minigames-online.md, sections 1, 4 and 5). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MINIGAMES } from '../../../minigames/catalog';
import { passFailResult } from '../../../minigames/lineup';
import { hasBot } from '../../../minigames/online';
import { newFrame } from '../../../net/mg';
import { componentFiles, gameFiles, sourceOf } from '../../minigames/gameSources.testing';
import { LineUp, type SharedLine } from '../../minigames/LineUp';
import type { OnlinePlayer } from '../../minigames/onlinePlay';
import { CornerStrip, WatchTag } from './CornerStrip';
import { withResults } from './seatMarks';

const words = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const mom: OnlinePlayer = { seat: 1, name: 'Mom', color: '#4a8fd8', hikers: ['finn', 'ellie'] };
const nameOf = (id: string) => (id === 'finn' ? 'Finn' : 'Ellie');

describe('the corner strip', () => {
  const strip = (marks: Parameters<typeof CornerStrip>[0]['marks']) =>
    renderToStaticMarkup(<CornerStrip players={[mom]} marks={marks} nameOf={nameOf} />);

  it('is each hiker’s face with how they’re doing, and no words', () => {
    const html = strip({ 1: { finn: { mark: 'failed' }, ellie: { mark: null, now: true } } });
    expect(html).toContain('aria-label="Finn, failed"');
    expect(html).toContain('aria-label="Ellie, playing"');
    expect(words(html)).toBe('|');
    expect(words(strip({ 1: { finn: { mark: null, score: 4 } } }))).toBe('|4|');
  });

  it('isn’t there with nobody else in the game', () => {
    expect(renderToStaticMarkup(<CornerStrip players={[]} marks={{}} nameOf={nameOf} />)).toBe('');
  });

  it('a result that’s in says who passed, and keeps the score', () => {
    const frame = {
      ...newFrame('x', 'each'),
      turns: [{ seat: 1, hikers: ['finn', 'ellie'] }],
      results: [passFailResult(['finn', 'ellie'], (id) => id === 'finn')],
    };
    expect(withResults({ 1: { finn: { mark: null, score: 6 } } }, frame)).toEqual({
      1: { finn: { mark: 'passed', score: 6 }, ellie: { mark: 'failed' } },
    });
  });
});

describe('watching', () => {
  it('says who’s playing', () => {
    expect(words(renderToStaticMarkup(<WatchTag player={mom} />))).toBe('|MOM IS PLAYING|');
  });
});

describe('a Line up everyone shares', () => {
  const hikers = [
    { id: 'wyatt', name: 'Wyatt' },
    { id: 'finn', name: 'Finn' },
  ].map((h) => ({ ...h, color: '#d8623a', art: h.id }));
  const line = (more: Partial<SharedLine> = {}) =>
    renderToStaticMarkup(
      <LineUp
        hikers={hikers}
        shared={{
          order: ['finn', 'wyatt'],
          mine: new Set(['wyatt']),
          onPlace() {},
          waiting: null,
          ...more,
        }}
        onGo={() => {}}
      />,
    );

  it('shows the host’s order, and which cards aren’t this player’s', () => {
    const html = line();
    expect(html.indexOf('Finn')).toBeLessThan(html.indexOf('Wyatt'));
    expect(html.match(/data-theirs/g)).toHaveLength(1);
  });

  it('then says who it waits for', () => {
    expect(line({ waiting: 'WAITING FOR MOM' })).toContain('WAITING FOR MOM');
  });
});

describe('the bot that finishes for a player who’s gone', () => {
  const files = componentFiles();

  it.each(MINIGAMES.map((g) => g.id))('%s: `hasBot` says whether it has one', (id) => {
    const runs = gameFiles(files.get(id)!).some((f) => sourceOf(f).includes('useDemoBot('));
    expect(hasBot(id)).toBe(runs);
  });
});
