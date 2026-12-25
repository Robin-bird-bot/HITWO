/** Every word of the online hike is the one in the word list (87-89-game-text.md). */
import { describe, expect, it } from 'vitest';
import {
  canStillAct,
  CHIP_STATE,
  doneButton,
  DROP,
  gave,
  HERE_WE_GO,
  isPlaying,
  LEAVE,
  LEFT_EARLY,
  nudgeLine,
  REOPEN,
  REQUEST,
  SOLD_OUT,
  soldOutTo,
  stillWaitingFor,
  TIMER,
  VOTE,
  WAITING_TAG,
  waitingFor,
  YOUR_MOVE_TITLE,
} from './onlineWords';

const docs = import.meta.glob('../../../docs/design/87-89-game-text.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
/** The list writes straight apostrophes; the game's are curly. */
const list = (Object.values(docs)[0] ?? '').replaceAll('’', "'");
const N = '{NAME}';

describe('the words are the list’s', () => {
  const shown: [string, string][] = [
    ['title', YOUR_MOVE_TITLE],
    ['left early', LEFT_EARLY],
    ...Object.entries(CHIP_STATE),
    ['waiting tag', WAITING_TAG],
    ['here we go', HERE_WE_GO],
    ['waiting for one', waitingFor(['MOM'])],
    ['waiting for two', waitingFor(['Mom', 'Finn'])],
    ['done and waiting', doneButton({ done: true, waiting: ['Mom'], answer: null })],
    ['requested', REQUEST.requested('{HIKER}')],
    // The list: "`{HIKER} · REQUESTED`, then `COMING` or `STAYING`".
    ['coming', REQUEST.coming('{HIKER}').replace('{HIKER} · ', '')],
    ['staying', REQUEST.staying('{HIKER}').replace('{HIKER} · ', '')],
    ['asks', REQUEST.asks(N, '{HIKER}', '{PLACE}')],
    ['acted', REQUEST.acted('{HIKER}')],
    ['cancel', REQUEST.cancel],
    ['agree', VOTE.agree],
    ['not yet', VOTE.notYet],
    ['wants to end', VOTE.wants(N, 'end')],
    ['gift', VOTE.gift],
    ['sold out', SOLD_OUT],
    ['lost', DROP.lost(N)],
    ['wait', DROP.wait],
    ['play', DROP.play(N)],
    ['host gone', DROP.hostGone(N)],
    ['host safe', DROP.hostSafe],
    ['leave', LEAVE.button],
    ['reopen wait', REOPEN.wait],
    ['reopen alone', REOPEN.alone],
    ['timer', TIMER.label],
    ['playing', isPlaying(N)],
  ];
  it.each(shown)('%s', (_what, text) => {
    const plain = text.replaceAll('’', "'");
    // The list names Mom, or writes {NAME}.
    const ways = [plain, plain.replaceAll('MOM', N), plain.replaceAll('2 PLAYERS', '{N} PLAYERS')];
    expect(
      ways.some((w) => list.includes(w)),
      text,
    ).toBe(true);
  });

  it('has no emojis or straight apostrophes', () => {
    const all = [
      ...shown.map(([, t]) => t),
      canStillAct(['Ellie', 'Loki']),
      stillWaitingFor(['Mom', 'Finn']),
      soldOutTo('Mom'),
      gave('Mom', 'Ellie', 'Trail Mix'),
      DROP.back('Mom'),
      nudgeLine('Mom'),
      LEAVE.title('Wyatt'),
      VOTE.refused('Mom', 'end'),
    ];
    for (const t of all) {
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(t).not.toContain("'");
    }
  });
});

describe('who it waits for', () => {
  it('names one player and counts more', () => {
    expect(waitingFor(['Mom'])).toBe('WAITING FOR MOM');
    expect(waitingFor(['Mom', 'Finn'])).toBe('WAITING FOR 2 PLAYERS');
    expect(stillWaitingFor(['Mom', 'Finn'])).toBe('Waiting for Mom and Finn.');
    expect(canStillAct(['Ellie'])).toBe('(Ellie can still act)');
  });
  it('DONE says who’s left, and who to answer first', () => {
    expect(doneButton({ done: false, waiting: ['Mom'], answer: null })).toBe('DONE');
    expect(doneButton({ done: true, waiting: [], answer: null })).toBe('DONE');
    expect(doneButton({ done: false, waiting: [], answer: 'Wyatt' })).toBe('ANSWER WYATT FIRST');
  });
});
