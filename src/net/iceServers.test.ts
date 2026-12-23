/**
 * The ICE servers (65-play-together-fix.md, sections 2 and 6): STUN always,
 * the relay from a pasted array (JSON, or the dashboard's snippet) or an
 * address, and what's wrong told without the setting's own text. Every
 * address and credential here is made up.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import {
  askOnce,
  loadIceServers,
  parseIceServers,
  relayCount,
  snippetToJson,
  type IceSetup,
} from './iceServers';

const STUN = { urls: [...BALANCE.together.stun] };

const ARRAY = [
  { urls: 'stun:stun.relay.example:80' },
  {
    urls: ['turn:relay.example:80', 'turns:relay.example:443?transport=tcp'],
    username: 'made-up',
    credential: 'not: a, "real" one];',
  },
];

/** The dashboard's snippet: bare keys, trailing commas, a comment-like address. */
const SNIPPET = `const iceServers = [
      {
        urls: "stun:stun.relay.example:80",
      },
      {
        urls: ["turn:relay.example:80", "turns:relay.example:443?transport=tcp"],
        username: "made-up",
        credential: "not: a, \\"real\\" one];",
      },
  ];
`;

/** An answer like `fetch` gives. */
const answer = (body: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const never = vi.fn(async () => new Response('[]')) as unknown as typeof fetch;

const NONE: IceSetup = { iceServers: [STUN], relayServers: [], relay: 'none' };

describe('the relay from a pasted array', () => {
  it('no settings, or empty ones: STUN only', async () => {
    expect(await loadIceServers({}, never)).toEqual(NONE);
    expect(await loadIceServers({ VITE_ICE_SERVERS: '', VITE_TURN_URL: '' }, never)).toEqual(NONE);
    expect(never).not.toHaveBeenCalled();
  });

  it('a good array: STUN, then it', async () => {
    const setup = await loadIceServers({ VITE_ICE_SERVERS: JSON.stringify(ARRAY) }, never);
    expect(setup).toEqual({ iceServers: [STUN, ...ARRAY], relayServers: ARRAY, relay: 'set' });
    expect(relayCount(setup.relayServers)).toBe(2);
  });

  it('the dashboard’s snippet as copied: the same servers as its JSON', () => {
    expect(parseIceServers(SNIPPET)).toEqual(parseIceServers(JSON.stringify(ARRAY)));
    expect(JSON.parse(snippetToJson(SNIPPET))).toEqual(ARRAY);
    for (const word of ['let', 'var']) {
      expect(parseIceServers(SNIPPET.replace('const', word)).relay).toBe('set');
    }
  });

  it('the pasted array wins over the address', async () => {
    const env = { VITE_ICE_SERVERS: JSON.stringify(ARRAY), VITE_TURN_URL: 'https://a.example' };
    expect((await loadIceServers(env, never)).relay).toBe('set');
    expect(never).not.toHaveBeenCalled();
  });

  it('bad JSON, entries without urls, or no relay in it: STUN only, and it failed', () => {
    const bad = [
      '[{"urls": "turn:relay.example"',
      'hunter2',
      '{}',
      '[]',
      '[{"username": "made-up"}]',
      '[{"urls": []}]',
      '[{"urls": [1]}]',
      `[{"urls": "turn:relay.example"}, null]`,
      '[{"urls": "stun:only.example"}]',
    ];
    for (const text of bad) {
      const setup = parseIceServers(text);
      expect(setup, text).toMatchObject({ iceServers: [STUN], relayServers: [], relay: 'failed' });
      // Why, in fixed words: nothing of the setting itself.
      expect(setup.why, text).toMatch(/^[A-Z ]+$/);
    }
    expect(parseIceServers('hunter2').why).not.toMatch(/hunter/i);
  });

  it('is never PeerJS’s old relay', async () => {
    for (const env of [{}, { VITE_ICE_SERVERS: SNIPPET }, { VITE_ICE_SERVERS: 'x' }]) {
      expect(JSON.stringify(await loadIceServers(env, never))).not.toContain('peerjs.com');
    }
  });
});

describe('the relay from an address', () => {
  const env = { VITE_TURN_URL: 'https://relay.example/credentials?apiKey=made-up' };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('one that works', async () => {
    expect(await loadIceServers(env, answer(ARRAY))).toMatchObject({
      iceServers: [STUN, ...ARRAY],
      relay: 'set',
    });
  });

  it('one that says no, or can’t be reached', async () => {
    const no = await loadIceServers(env, answer({ error: 'made-up' }, 401));
    expect(no).toMatchObject({ iceServers: [STUN], relay: 'failed', why: 'ERROR 401' });
    const offline = (async () => {
      throw new TypeError(`Failed to fetch ${env.VITE_TURN_URL}`);
    }) as unknown as typeof fetch;
    const gone = await loadIceServers(env, offline);
    expect(gone).toMatchObject({ iceServers: [STUN], relay: 'failed', why: 'NO ANSWER' });
  });

  it('one that takes too long', async () => {
    let done: IceSetup | null = null;
    const hang = (() => new Promise(() => {})) as unknown as typeof fetch;
    void loadIceServers(env, hang).then((s) => (done = s));
    await vi.advanceTimersByTimeAsync(BALANCE.together.turnFetchSec * 1000 - 100);
    expect(done).toBeNull();
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toMatchObject({ iceServers: [STUN], relay: 'failed', why: 'TOO SLOW' });
  });

  it('is asked once, and again after it failed', async () => {
    const failed: IceSetup = { ...NONE, relay: 'failed', why: 'NO ANSWER' };
    const load = vi
      .fn<() => Promise<IceSetup>>()
      .mockResolvedValueOnce(failed)
      .mockResolvedValue({ ...NONE, relay: 'set' });
    const get = askOnce(load);
    expect((await get()).relay).toBe('failed');
    expect((await get()).relay).toBe('set');
    expect((await get()).relay).toBe('set');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
