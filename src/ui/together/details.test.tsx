/**
 * The Details panel (65-play-together-fix.md, section 5; words in
 * 65-game-text.md): its rows for each thing that can happen, what COPY
 * DETAILS copies, and that the relay's own settings never reach either.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import fixText from '../../../docs/design/65-game-text.md?raw';
import { parseIceServers, type IceSetup } from '../../net/iceServers';
import type { PlayerCard } from '../../net/protocol';
import type { SessionState } from '../../net/session';
import { CANNED_DETAILS, cannedState, type Canned } from './canned';
import {
  browserWords,
  DETAILS_WORDS,
  detailsRows,
  detailsText,
  type DetailsFacts,
  type DetailsRow,
} from './detailsWords';
import { TogetherScreens } from './TogetherScreens';
import { CannedTrailhead } from './trailhead/CannedTrailhead';

vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: <T,>(
      sub: (l: () => void) => () => void,
      get: () => T,
      server?: () => T,
    ) => react.useSyncExternalStore(sub, get, server ?? get),
  };
});

const WYATT: PlayerCard = { name: 'Wyatt', portrait: 'finn', colorId: 'orange' };
const canned = (s: Canned) => cannedState(s, WYATT, ['orange', 'blue', 'yellow', 'purple']);

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const SECRET = 'made-up-secret';
const SETUP = parseIceServers(
  `const iceServers = [{ urls: ["turn:relay.example:80", "turn:relay.example:443"], username: "made-up-name", credential: "${SECRET}" }];`,
);

const facts = (state: SessionState, extra: Partial<DetailsFacts> = {}): DetailsFacts => ({
  state,
  setup: SETUP,
  check: 'idle',
  device: { kind: 'phone', agent: IPHONE, touchPoints: 5 },
  build: 'b05bed6',
  protocol: 1,
  ...extra,
});
const value = (id: DetailsRow['id'], state: SessionState, extra: Partial<DetailsFacts> = {}) =>
  detailsRows(facts(state, extra)).find((r) => r.id === id)!.value;

describe('the rows', () => {
  it('has the seven, in order, with the game text’s names', () => {
    const rows = detailsRows(facts(canned('hosting')));
    expect(rows.map((r) => r.id)).toEqual([
      'server',
      'relay',
      'check',
      'ways',
      'link',
      'device',
      'game',
    ]);
    for (const { label } of rows) expect(fixText).toContain(`\`${label}\``);
    for (const words of Object.values(DETAILS_WORDS)) expect(fixText).toContain(`\`${words}\``);
  });

  it('ROOM SERVER', () => {
    expect(value('server', canned('hosting'))).toBe('CONNECTED');
    expect(value('server', canned('hostStarting'))).toBe('CONNECTING…');
    expect(value('server', canned('hostRetrying'))).toBe('CAN’T REACH IT (SOCKET CLOSED)');
    expect(value('server', { ...canned('hostRetrying'), roomError: null })).toBe('CAN’T REACH IT');
    expect(value('server', canned('joining'))).toBe('—');
  });

  it('RELAY: how many servers, none, or why not', () => {
    const at = (setup: IceSetup | null) => value('relay', canned('hosting'), { setup });
    expect(at(SETUP)).toBe('SET UP (2 SERVERS)');
    expect(at(parseIceServers('[{"urls":"turn:relay.example"}]'))).toBe('SET UP (1 SERVER)');
    expect(at({ iceServers: [], relayServers: [], relay: 'none' })).toBe('NOT SET UP');
    expect(at(parseIceServers(`oops ${SECRET}`))).toBe('COULDN’T GET IT (NOT A LIST)');
    expect(at(null)).toBe('—');
  });

  it('RELAY CHECK', () => {
    const at = (check: DetailsFacts['check']) => value('check', canned('hosting'), { check });
    expect([at('idle'), at('testing'), at('works'), at('noAnswer')]).toEqual([
      '—',
      'TESTING…',
      'WORKS',
      'NO ANSWER',
    ]);
  });

  it('WAYS FOUND and LINK', () => {
    expect(value('ways', canned('hosting'))).toBe('—');
    expect(value('link', canned('hosting'))).toBe('—');
    expect(value('ways', canned('connectingFound'))).toBe('WI-FI 2 · INTERNET 1 · RELAY 4');
    expect(value('link', canned('connectingFound'))).toBe('CHECKING');
    expect(value('link', canned('lobby'))).toBe('CONNECTED · DIRECT ON YOUR WI-FI');
    expect(value('link', canned('noPath'))).toBe('FAILED');
    const done = { relay: 'set' as const, ice: 'completed', ways: null };
    expect(value('link', { ...canned('lobby'), kind: 'relay', details: done })).toBe(
      'CONNECTED · THROUGH A RELAY',
    );
  });

  it('THIS DEVICE and GAME', () => {
    expect(value('device', canned('hosting'))).toBe('PHONE · IPHONE SAFARI');
    const mac = { kind: 'computer' as const, agent: MAC, touchPoints: 0 };
    expect(value('device', canned('hosting'), { device: mac })).toBe('COMPUTER · MAC CHROME');
    expect(value('game', canned('hosting'))).toBe('B05BED6 · PROTOCOL 1');
  });
});

describe('the browser’s short name', () => {
  it.each([
    [IPHONE, 5, 'IPHONE SAFARI'],
    [IPHONE.replace('Version/18.1', 'CriOS/143.0'), 5, 'IPHONE CHROME'],
    [MAC, 0, 'MAC CHROME'],
    [MAC.replace('Chrome/143.0.0.0 ', 'Version/18.1 '), 0, 'MAC SAFARI'],
    [MAC.replace('Chrome/143.0.0.0 ', 'Version/18.1 '), 5, 'IPAD SAFARI'],
    [`${MAC} Edg/143.0`, 0, 'MAC EDGE'],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0',
      0,
      'WINDOWS FIREFOX',
    ],
    [
      'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36',
      5,
      'ANDROID CHROME',
    ],
    ['', 0, 'UNKNOWN BROWSER'],
  ])('%s', (agent, touch, words) => {
    expect(browserWords(agent, touch)).toBe(words);
  });
});

describe('COPY DETAILS', () => {
  it('copies the rows as lines, and never the relay’s own settings', () => {
    const text = detailsText(detailsRows(facts(canned('lobby'), { check: 'works' })));
    expect(text.split('\n')).toEqual([
      'ROOM SERVER: CONNECTED',
      'RELAY: SET UP (2 SERVERS)',
      'RELAY CHECK: WORKS',
      'WAYS FOUND: WI-FI 2 · INTERNET 1 · RELAY 4',
      'LINK: CONNECTED · DIRECT ON YOUR WI-FI',
      'THIS DEVICE: PHONE · IPHONE SAFARI',
      'GAME: B05BED6 · PROTOCOL 1',
    ]);
    for (const own of [SECRET, 'made-up-name', 'relay.example', 'turn:']) {
      expect(text.toLowerCase()).not.toContain(own);
    }
  });
});

describe('the panel on the screens', () => {
  const show = (s: Canned, open: boolean) =>
    renderToStaticMarkup(
      createElement(TogetherScreens, {
        state: canned(s),
        debug: false,
        address: null,
        act: () => undefined,
        type: () => undefined,
        onClose: () => undefined,
        cannedDetails: { ...CANNED_DETAILS, open },
        trailhead: (box) => createElement(CannedTrailhead, { state: canned(s), box }),
      }),
    );

  it('its button is on every screen after HOST or JOIN, and not before', () => {
    expect(show('pick', false)).not.toContain('>DETAILS<');
    for (const s of [
      'hosting',
      'joining',
      'joinError',
      'connecting',
      'lobby',
      'lobbyJoiner',
      'lost',
      'hostLeft',
    ] as const) {
      expect(show(s, false), s).toMatch(/type="button"[^>]*aria-expanded="false"[^>]*>DETAILS</);
      expect(show(s, false), s).not.toContain('COPY DETAILS');
    }
  });

  it('open: the rows, TEST and COPY DETAILS', () => {
    const html = show('lobby', true);
    expect(html).toMatch(/aria-expanded="true"[^>]*>HIDE DETAILS</);
    expect(html).toContain('SET UP (4 SERVERS)');
    expect(html).toMatch(/role="status">WORKS<\/span><button type="button"[^>]*>TEST</);
    expect(html).toContain('>COPY DETAILS<');
  });

  it('the line under the host’s code', () => {
    expect(show('hostStarting', false)).toContain('>GETTING THE ROOM READY…<');
    expect(show('hosting', false)).toContain('>READY. TYPE THIS CODE ON THE OTHER DEVICE.<');
    expect(show('hostRetrying', false)).toContain('>CAN’T REACH THE ROOM SERVER. TRYING AGAIN…<');
  });

  it('why joining failed says whether there’s a relay', () => {
    expect(show('serverDown', false)).toContain('Couldn’t reach the room server.');
    expect(show('noPath', false)).toContain('Try again, or try another network.');
    expect(show('noPathNoRelay', false)).toContain('the relay isn’t set up yet.');
  });
});
