/** A minigame on several devices, as it's drawn (88-minigames-online.md, sections 1, 4 and 5). */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { game as hikeOf } from '../../../engine/online/testing';
import { MINIGAMES, MINIGAME_BY_ID } from '../../../minigames/catalog';
import { passFailResult } from '../../../minigames/lineup';
import { hasBot } from '../../../minigames/online';
import { newFrame } from '../../../net/mg';
import { componentFiles, gameFiles, sourceOf } from '../../minigames/gameSources.testing';
import { EndScreen } from '../../minigames/EndScreen';
import { LineUp, type SharedLine } from '../../minigames/LineUp';
import type { OnlinePlayer } from '../../minigames/onlinePlay';
import { CornerStrip, WatchTag } from './CornerStrip';
import { withResults } from './seatMarks';
import { hikeMgRoom } from './mgFrame';
import { TogetherGame } from './TogetherGame';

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

describe('the Woods Monster, let in by one player before the other', () => {
  const info = MINIGAME_BY_ID.get('dodge')!;
  const people = ['finn', 'ellie'].map((id) => ({
    id,
    name: nameOf(id),
    color: mom.color,
    art: id,
  }));
  it('waits, rather than starting with nobody in it', () => {
    const html = renderToStaticMarkup(
      <TogetherGame
        room={hikeMgRoom(hikeOf())}
        frame={newFrame('m', 'each')}
        info={info}
        settings={{ tier: 'III' }}
        hikers={people}
        players={[]}
        me={0}
        host
        away={[]}
        marks={{}}
        straight={{ abundance: 12, secs: 33 }}
        unready={['Mom']}
        onUp={() => {}}
      />,
    );
    expect(words(html)).toContain('|WAITING FOR MOM|');
    expect(html).not.toContain('SURVIVE');
  });

  it('and at the end, says who hasn’t tapped yet', () => {
    const end = (waiting: string | null) =>
      words(
        renderToStaticMarkup(
          <EndScreen
            result={passFailResult(['finn', 'ellie'], () => true)}
            hikers={people}
            subtitle="WOODS MONSTER · TIER III"
            thing={{ name: 'Woods Monster' }}
            seed={1}
            waiting={waiting}
            onContinue={() => {}}
          />,
        ),
      );
    expect(end(null)).toContain('CONTINUE');
    expect(end('WAITING FOR MOM')).toContain('WAITING FOR MOM');
    expect(end('WAITING FOR MOM')).not.toContain('CONTINUE');
  });

  it('ticks each player who has pressed CONTINUE', () => {
    const html = renderToStaticMarkup(
      <EndScreen
        result={passFailResult(['finn', 'ellie'], () => true)}
        hikers={people}
        subtitle="WOODS MONSTER · TIER III"
        thing={{ name: 'Woods Monster' }}
        seed={1}
        waiting="WAITING FOR MOM"
        pressed={[
          { name: 'Wyatt', color: '#e0683a', done: true },
          { name: 'Mom', color: '#4b8fd9', done: false },
        ]}
        onContinue={() => {}}
      />,
    );
    expect(words(html)).toContain('|WAITING FOR MOM|WYATT|MOM|');
    expect(html.match(/aria-label="Ready"/g)).toHaveLength(1);
  });
});

describe('the bot that finishes for a player who’s gone', () => {
  const files = componentFiles();

  it.each(MINIGAMES.map((g) => g.id))('%s: `hasBot` says whether it has one', (id) => {
    // A game that pairs has a co-op game's bots (TLC Needed).
    const runs = gameFiles(files.get(id)!).some((f) =>
      /useDemoBot\(|useCoopGame[<(]/.test(sourceOf(f)),
    );
    expect(hasBot(id)).toBe(runs);
  });
});
