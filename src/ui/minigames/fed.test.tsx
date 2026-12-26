/** A practice on another player's TrailMate (97-co-op-changes.md, section 4.2): what the screens show, and who can act. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createFeedIn, createFeedOut, type FeedIn } from '../../minigames/practiceFeed';
import { defaultSettings, MINIGAME_BY_ID } from '../../minigames/catalog';
import { spotHiker } from '../../minigames/hikers';
import { passFailResult } from '../../minigames/lineup';
import { PracticeFeed, useFed, type Feed } from './fed';
import { componentFiles, sourceOf } from './gameSources.testing';
import { PlayStage, type PlayPractice } from './PlayStage';
import { PracticePeers } from './PracticePeers';
import { PracticeStrip } from './PracticeStrip';
import { othersReady, type PracticePeer } from './practiceWords';

const words = (html: string) => html.replace(/<[^>]+>/g, '|').replace(/\s*\|[\s|]*/g, '|');
const WYATT = { name: 'Wyatt', color: '#e2683c' };
const hikers = ['finn', 'ellie'].map((id, i) => spotHiker(id, i));

/** Someone's practice, as it has come over. */
function theirs(pieces: Record<string, unknown>): FeedIn {
  const out = createFeedOut(1, { seed: 1, settings: {}, hikers: [] });
  for (const [name, v] of Object.entries(pieces)) out.put(name, v);
  const seen = createFeedIn();
  for (const p of out.tell(true)) seen.hear(p);
  return seen;
}

describe('a piece of the screen', () => {
  let set: unknown;
  const Piece = () => {
    const [n, setN] = useFed('n', () => 1);
    set = setN;
    return <>{n}</>;
  };
  const draw = (feed: Feed | null) =>
    renderToStaticMarkup(
      <PracticeFeed.Provider value={feed}>
        <Piece />
      </PracticeFeed.Provider>,
    );

  it('is this device’s own, unless it watches: then it’s theirs', () => {
    expect(draw(null)).toBe('1');
    expect(draw({ out: createFeedOut(1, { seed: 1, settings: {}, hikers: [] }) })).toBe('1');
    expect(draw({ seen: theirs({ n: 5 }) })).toBe('5');
    // Until it comes, as it starts.
    expect(draw({ seen: theirs({}) })).toBe('1');
  });

  it('can’t be changed by the one who watches', () => {
    const seen = theirs({ n: 5 });
    draw({ seen });
    (set as (n: number) => void)(9);
    expect(seen.get('n')).toBe(5);
    expect(draw({ seen })).toBe('5');
  });
});

describe('every game’s screen', () => {
  it('keeps the game itself in pieces that can be watched', () => {
    const plain = [...componentFiles().values()].filter((f) =>
      /const \[(game|all|one|sent), \w+\] = useState/.test(sourceOf(f)),
    );
    expect(plain).toEqual([]);
  });
});

describe('watching a practice', () => {
  const practice: PlayPractice = {
    left: null,
    order: null,
    sitting: [],
    onLined: () => {},
    onBegan: () => {},
    onOver: () => {},
    onAgain: null,
    onBack: () => {},
    says: { watching: WYATT },
  };
  const info = MINIGAME_BY_ID.get('trailBlazes')!;
  const draw = (pieces: Record<string, unknown>) =>
    words(
      renderToStaticMarkup(
        <PracticeFeed.Provider value={{ seen: theirs(pieces) }}>
          <PlayStage
            info={info}
            settings={defaultSettings(info)}
            hikers={hikers}
            seed={3}
            practice={practice}
            onDone={() => {}}
          />
        </PracticeFeed.Provider>,
      ),
    );

  it('is where they are: their Line up, then their game', () => {
    const line = draw({ 'stage.step': 'lineup', 'lineUp.own': ['ellie', 'finn'] });
    expect(line).toContain('LINE UP');
    expect(line.indexOf('|Ellie|')).toBeLessThan(line.indexOf('|Finn|'));
    expect(draw({ 'stage.step': 'game', 'stage.counted': true })).not.toContain('LINE UP');
  });

  it('says whose it is, to the end, which has no buttons', () => {
    const end = draw({
      'stage.step': 'game',
      'stage.counted': true,
      'stage.result': passFailResult(['finn', 'ellie'], () => true),
    });
    expect(end).toContain('|PRACTICE PASSED|');
    expect(end).toContain('|WATCHING|WYATT|’S PRACTICE|');
    expect(end).not.toContain('PRACTICE AGAIN');
    expect(end).not.toContain('BACK TO PREPARE');
  });
});

describe('the strips', () => {
  const strip = (says: Parameters<typeof PracticeStrip>[0]['says'], left: number | null = null) =>
    words(renderToStaticMarkup(<PracticeStrip left={left} says={says} />));

  it('say who’s watching', () => {
    expect(strip({})).toBe('|PRACTICE|· NOTHING COUNTS|');
    expect(strip({ watchers: [WYATT] })).toBe('|PRACTICE|· NOTHING COUNTS|·|WYATT IS WATCHING|');
    expect(strip({ watchers: [WYATT, { name: 'Mom', color: '#4a8fd4' }] }, 2)).toContain(
      '2 PLAYERS ARE WATCHING',
    );
  });

  it('say when the game starts while someone watches', () => {
    expect(strip({ watching: WYATT, starting: true })).toBe('|THE GAME IS STARTING|');
  });

  const peer = (name: string, state: PracticePeer['state']): PracticePeer => ({
    name,
    color: '#4a8fd4',
    state,
  });
  const peers = (list: PracticePeer[]) =>
    words(renderToStaticMarkup(<PracticePeers peers={list} />));

  it('have every other player, READY, PRACTICING or CHOOSING', () => {
    const list = [peer('Mom', 'ready'), peer('Dad', 'practicing'), peer('Sis', 'choosing')];
    expect(peers(list)).toBe('|MOM|READY|DAD|PRACTICING|SIS|CHOOSING|');
    expect(othersReady(list)).toBe(false);
    expect(peers([])).toBe('');
    expect(othersReady([])).toBe(false);
  });

  it('say once everyone else is READY', () => {
    const list = [peer('Mom', 'ready'), peer('Dad', 'ready')];
    expect(othersReady(list)).toBe(true);
    expect(peers(list)).toContain('|EVERYONE ELSE IS READY|');
  });
});
