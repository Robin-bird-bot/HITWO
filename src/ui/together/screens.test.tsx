/**
 * Play Together's screens (61-play-together-test.md, sections 6 and 8),
 * one per session state (canned.ts), and where it lives: the main menu's
 * Multiplayer and `#play-together`.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import appSource from '../../App.tsx?raw';
import menuSource from '../menu/MenuScreen.tsx?raw';
import type { PlayerCard } from '../../net/protocol';
import { PRETEND_NAME } from '../../net/pretend';
import type { SessionState } from '../../net/session';
import type { TrailPass } from '../../store/passes';
import { cannedState, CANNED, type Canned } from './canned';
import { PlayTogether } from './PlayTogether';
import { MultiWindow } from '../menu/MultiWindow';
import { paintHiker, paintTent, walkerOf } from './pixelArt';
import { fitGame, isNumbersKey, PHONE_TEST } from './testLook';
import { isTogetherHash, openAddress, togetherParams } from './togetherRoute';
import { TogetherScreens } from './TogetherScreens';
import { PlayTogetherRow } from './PlayTogetherRow';
import { SettingsBody } from '../panels/TopBar';
import topBarSource from '../panels/TopBar.tsx?raw';
import { CannedTrailhead } from './trailhead/CannedTrailhead';
import { cardOf, PRETEND_COLORS, showsTest } from './togetherState';
import { startPlace, walk } from './walk';
import { testBox } from '../../net/testBox';
import { BALANCE } from '../../config/balance';

// The settings read device stores; rendered here they use the same snapshot on the "server".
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
const COLORS = ['orange', 'blue', 'yellow', 'purple'];

const render = (
  state: SessionState,
  extra: Partial<Parameters<typeof TogetherScreens>[0]> = {},
): string =>
  renderToStaticMarkup(
    createElement(TogetherScreens, {
      state,
      debug: false,
      address: null,
      act: () => undefined,
      type: () => undefined,
      onClose: () => undefined,
      trailhead: (box) => createElement(CannedTrailhead, { state, box }),
      ...extra,
    }),
  );

const show = (s: Canned, card = WYATT, extra = {}) => render(cannedState(s, card, COLORS), extra);

/** The text with tags dropped, entities read. */
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

describe('HOST or JOIN (§6.2)', () => {
  it('two halves with their icons and words, OR, the chip, BACK and the bottom line', () => {
    const html = show('pick');
    for (const w of [
      'HOST',
      'START A ROOM ON THIS COMPUTER',
      'JOIN',
      'TYPE IN A FRIEND’S ROOM CODE',
      '>OR<',
      'PLAY TOGETHER',
      '‹ BACK',
      'BOTH COMPUTERS NEED THE INTERNET · THE SAME WI-FI IS BEST',
    ]) {
      expect(html).toContain(w);
    }
    expect(html.match(/<svg/g)?.length).toBe(2);
    expect(html).not.toContain('data-has-hover');
    expect(html).not.toContain('PRETEND');
  });

  it('a lit half dims the other', () => {
    const html = show('pick', WYATT, { hover: 'join' });
    expect(html).toContain('data-has-hover');
    expect(html.match(/data-hover=""/g)?.length).toBe(1);
    expect(html.indexOf('data-hover=""')).toBeGreaterThan(html.indexOf('>HOST<'));
  });

  it('where debug is on: TRY IT WITH A PRETEND PLAYER, under the bottom line', () => {
    const html = show('pick', WYATT, { debug: true });
    expect(html).toContain('TRY IT WITH A PRETEND PLAYER');
    expect(html.indexOf('TRY IT WITH')).toBeGreaterThan(html.indexOf('THE SAME WI-FI IS BEST'));
  });

  it('the tent and the hiker are painted on a grid, the walker from the hiker', () => {
    const tent = paintTent();
    const hiker = paintHiker();
    expect(tent.length).toBe(30);
    expect(tent.every((r) => r.length === 60)).toBe(true);
    expect(hiker.join('')).toMatch(/#/);
    expect(walkerOf(hiker).every((r) => r.length === 24)).toBe(true);
  });
});

describe('Hosting (§6.3)', () => {
  it('the code in tiles with a gap, the steps, waiting, CANCEL and the note', () => {
    const html = show('hosting');
    expect(html).toContain('PLAY TOGETHER · YOU’RE HOSTING');
    expect(html).toContain('Your room code');
    const tiles = [...html.matchAll(/<i( data-gap="")?>([^<]*)<\/i>/g)].map((m) =>
      m[1] ? ' ' : m[2],
    );
    expect(tiles.join('')).toContain('MAPLE 42');
    expect(html).toContain('<b>MULTIPLAYER → PLAY TOGETHER → JOIN</b>');
    expect(text(html)).toContain('WAITING FOR PLAYER 2 . . .');
    expect(html).toContain('CANCEL');
    expect(html).toContain('TWO WINDOWS ON THIS COMPUTER WORK TOO');
    expect(html).not.toContain('OPEN ');
  });

  it('off localhost, where the other computer opens it', () => {
    const address = openAddress({
      hostname: 'robin-bird-bot.github.io',
      host: 'robin-bird-bot.github.io',
      pathname: '/HITWO/',
    });
    expect(address).toBe('robin-bird-bot.github.io/HITWO/');
    expect(show('hosting', WYATT, { address })).toContain('OPEN robin-bird-bot.github.io/HITWO/');
    for (const hostname of ['localhost', '127.0.0.1']) {
      expect(openAddress({ hostname, host: `${hostname}:5173`, pathname: '/HITWO/' })).toBeNull();
    }
  });
});

describe('Joining (§6.4)', () => {
  it('the box, BACK and a dim JOIN until it reads as a code', () => {
    const html = show('joining');
    expect(html).toContain('PLAY TOGETHER · JOIN A ROOM');
    expect(html).toContain('Type the room code');
    expect(html).toContain('It’s on the host’s screen: a word and a number.');
    expect(html).toContain('<input');
    expect(html).toMatch(/<button type="submit"[^>]*disabled=""/);
    expect(show('joinTyped')).toMatch(/<button type="submit"[^>]*disabled=""/);
    const ready = render({ ...cannedState('joining', WYATT, COLORS), typed: 'maple-42' });
    expect(ready).not.toMatch(/<button type="submit"[^>]*disabled=""/);
  });

  it('a wrong code: the box red, and why after a red !', () => {
    const html = show('joinError');
    expect(html).toContain('data-bad=""');
    expect(html).toContain('<b>!</b>');
    expect(html).toContain(
      'No room called MAPLE 24. Check the code on the host’s screen, and that the host is still waiting.',
    );
    expect(html).toContain('value="MAPLE 24"');
  });

  it('joining: the code, a spinner, a line and CANCEL', () => {
    const html = show('connecting');
    expect(html).toContain('Joining MAPLE 42');
    expect(html).toMatch(/role="status"[^>]*>FINDING THE ROOM…</);
    expect(show('connectingFound')).toMatch(/role="status"[^>]*>FOUND IT. CONNECTING…</);
    expect(show('connectingStill')).toMatch(/role="status"[^>]*>STILL CONNECTING…</);
    expect(html).toContain('CANCEL');
    expect(html).not.toContain('<input');
  });
});

describe('The Trailhead (87, section 2.3)', () => {
  it('the host’s: the code, a card each, START HIKE and the test', () => {
    const html = show('lobby');
    const t = text(html);
    expect(t).toContain('ROOM CODE MAPLE 42');
    expect(t).toMatch(/WYATT (JOINING…|HERE) HOST/);
    expect(t).toContain(`${PRETEND_NAME.toUpperCase()} HERE`);
    expect(t).toContain('DIRECT ON YOUR WI-FI · 9 MS');
    // Two spots left (87-online-co-op.md, section 2).
    expect(t.match(/WAITING FOR A PLAYER…/g)).toHaveLength(2);
    expect(html).toMatch(/<button type="button"[^>]*>START HIKE</);
    expect(html).toMatch(/>START TEST</);
    expect(html).toContain('In the test, you each move your own hiker in Dodge’s box');
    expect(html).toContain('>LEAVE<');
    expect(html).not.toMatch(/disabled=""[^>]*>START/);
    expect(html).not.toContain('Needs at least one more player.');
    expect(t).toContain('MEDIUM · NORMAL');
  });

  it('the joiner’s: the host first, and a greyed {NAME} STARTS THE HIKE', () => {
    const html = show('lobbyJoiner');
    const t = text(html);
    expect(t.indexOf(PRETEND_NAME.toUpperCase())).toBeLessThan(t.indexOf('WYATT HERE'));
    expect(html).toMatch(/disabled=""[^>]*>PRETEND STARTS THE HIKE</);
    expect(t).not.toContain('START TEST');
    expect(t).not.toContain('START HIKE');
  });

  it('everyone’s dot in their color', () => {
    const html = show('lobby');
    expect(html).toContain('data-swatch="orange"');
    expect(html).toContain('data-swatch="blue"');
    expect(show('lobby', { ...WYATT, colorId: 'lavaLamp' })).toContain('data-swatch="lavaLamp"');
  });

  it('full: four cards, and nobody waited for', () => {
    const t = text(show('lobbyFull'));
    expect(t).toContain('PLAYER 4 HERE');
    expect(t).not.toContain('WAITING FOR A PLAYER…');
  });

  it('the joiner left: their spot empty, waiting, and no START HIKE yet', () => {
    const html = show('lobbyEmpty');
    expect(text(html).match(/WAITING FOR A PLAYER…/g)).toHaveLength(3);
    expect(html).toMatch(/disabled=""[^>]*>START HIKE/);
    expect(html).toContain('Needs at least one more player.');
    expect(html).toMatch(/disabled=""[^>]*>START TEST/);
    expect(html).not.toContain('DIRECT ON');
    expect(text(html)).toContain('WAITING FOR PLAYERS');
  });

  it('no pass: Player 1 and Player 2, Finn and the first default color', () => {
    const { card, colors } = cardOf(null);
    expect(card).toEqual({ name: '', portrait: 'finn', colorId: 'orange' });
    expect(colors).toEqual(COLORS);
    expect(text(show('lobby', card))).toContain('PLAYER 1 HERE');
    const pass = {
      name: 'Mom',
      favorite: 'coco',
      style: { colors: ['purple', 'blue', 'yellow', 'orange'] },
    } as unknown as TrailPass;
    expect(cardOf(pass).card).toEqual({ name: 'Mom', portrait: 'coco', colorId: 'purple' });
    // The color picked in the tent last time comes first (87, section 2.3).
    const picked = { ...pass, style: { ...pass.style, roomColor: 'yellow' } } as TrailPass;
    expect(cardOf(picked).card.colorId).toBe('yellow');
  });

  it('the pretend player brings the next free color', () => {
    expect(PRETEND_COLORS[0]).toBe('blue');
    expect(PRETEND_COLORS).toHaveLength(4);
  });
});

describe('Lost the connection, The host left (§6.6)', () => {
  it('Lost: their name, TRY AGAIN and LEAVE', () => {
    const html = show('lost');
    expect(html).toContain('Lost the connection');
    expect(html).toContain(
      `${PRETEND_NAME}’s computer stopped answering. It may have gone to sleep, closed the game or lost the Wi-Fi.`,
    );
    expect(html).toMatch(/data-go=""[^>]*>TRY AGAIN</);
    expect(html).toContain('>LEAVE<');
  });

  it('The host left: who closed it, and OK', () => {
    const html = show('hostLeft');
    expect(html).toContain('The host left');
    expect(html).toContain(`${PRETEND_NAME} closed the room.`);
    expect(html).toContain('>OK<');
  });

  it('over the test when it was lost there; the test alone while it plays', () => {
    const lostInTest: SessionState = {
      ...cannedState('lost', WYATT, COLORS),
      lostOver: 'test',
    };
    expect(showsTest(lostInTest)).toBe(true);
    const html = render(lostInTest, { test: createElement('i', { 'data-the-test': '' }) });
    expect(html).toContain('data-the-test');
    expect(html).toContain('Lost the connection');
    const playing = render(
      { ...cannedState('lobby', WYATT, COLORS), screen: 'test' },
      { test: createElement('i', { 'data-the-test': '' }) },
    );
    expect(playing).toContain('data-the-test');
    expect(playing).not.toContain('You’re connected!');
    expect(showsTest(cannedState('lostLobby', WYATT, COLORS))).toBe(false);
  });

  it('every canned screen renders', () => {
    for (const s of CANNED) expect(show(s), s).toContain(`data-together="`);
  });
});

describe('The test (§8)', () => {
  const box = testBox();

  it('moves like Dodge: its speed, kept inside the box', () => {
    const D = BALANCE.minigames.dodge;
    const from = { x: box.cx, y: box.cy };
    expect(walk(from, { x: 1, y: 0 }, 0.1, box).x).toBeCloseTo(box.cx + D.moveSpeed * 0.1);
    const far = walk(from, { x: 1, y: 1 }, 100, box);
    expect(far.x).toBe(box.cx + box.w / 2 - 5);
    expect(far.y).toBe(box.cy + box.h / 2 - 6);
    expect(walk(from, { x: 0, y: 0 }, 1, box)).toEqual(from);
  });

  it('the host starts left of the middle, the joiner right', () => {
    expect(startPlace(0, box).x).toBeLessThan(box.cx);
    expect(startPlace(1, box).x).toBeGreaterThan(box.cx);
  });

  it('on a phone: Dodge’s MOVE stick, always, and LEAVE', () => {
    expect(PHONE_TEST.left).toEqual([{ kind: 'stick', id: 'move', label: 'MOVE' }]);
    expect(PHONE_TEST.right).toEqual([{ kind: 'button', id: 'leave', label: 'LEAVE' }]);
  });

  it('N opens and closes the numbers, once a press; D is only WASD’s right', () => {
    expect(isNumbersKey({ key: 'n', repeat: false })).toBe(true);
    expect(isNumbersKey({ key: 'N', repeat: false })).toBe(true);
    expect(isNumbersKey({ key: 'n', repeat: true })).toBe(false);
    expect(isNumbersKey({ key: 'd', repeat: false })).toBe(false);
    expect(isNumbersKey({ key: 'D', repeat: false })).toBe(false);
  });

  it('scales the game screen to fit the window', () => {
    expect(fitGame(1280, 960)).toEqual({ scale: 1, left: 0, top: 0 });
    expect(fitGame(1440, 900)).toEqual({ scale: 900 / 960, left: 120, top: 0 });
  });
});

describe('Where it lives (§6.1)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('Multiplayer: Pass and Play, and Play Together on its own device each', () => {
    const html = renderToStaticMarkup(
      createElement(MultiWindow, {
        passName: 'Wyatt',
        onPassAndPlay: () => undefined,
        onTogether: () => undefined,
        onClose: () => undefined,
      }),
    );
    expect(html).toContain('<b>Pass and Play</b>');
    expect(html).toContain('<b>Play Together</b>');
    expect(html).toContain('2 to 4 players, each on their own device.');
    expect(html).not.toContain('COMING LATER');
    expect(menuSource).toMatch(/<MultiWindow[^]*?onTogether=\{openTogether\}/);
  });

  it('Settings → TESTING: Play Together and its small line, where debug is on', () => {
    const settings = () =>
      renderToStaticMarkup(
        createElement(SettingsBody, {
          list: 'all',
          moreTesting: createElement(PlayTogetherRow, { onOpen: () => undefined }),
        }),
      );
    const html = settings();
    expect(html).toContain('>Play Together<');
    expect(html).toContain('· Test the connection between two devices.');
    expect(html.indexOf('Play Together')).toBeGreaterThan(html.indexOf('TESTING'));
    vi.stubEnv('DEV', false);
    expect(settings()).not.toContain('Play Together');
    // Only the main menu's Settings, not a hike's.
    expect(menuSource).toMatch(/<SettingsWindow[^]*?moreTesting=\{<PlayTogetherRow/);
    expect(topBarSource).toMatch(/<SettingsBody moreTesting=\{moreTesting\} \/>/);
  });

  it('#play-together, once a pass is picked; #debug-together still opens it', () => {
    expect(isTogetherHash('#play-together')).toBe(true);
    expect(isTogetherHash('#debug-together')).toBe(true);
    expect(isTogetherHash('#debug-together?pretend=1')).toBe(true);
    expect(isTogetherHash('#play-togetherness')).toBe(false);
    expect(isTogetherHash('#debug-minigame')).toBe(false);
    expect(appSource).toMatch(
      /isTogetherHash\(hash\) && \(debugEnabled\(\) \|\| \(devicePicked && active\)\)/,
    );
  });

  it('#debug-together opens on HOST or JOIN; show=… shows one screen as it looks', () => {
    const open = (hash: string) =>
      renderToStaticMarkup(
        createElement(PlayTogether, {
          hash,
          onClose: () => undefined,
          onHike: () => undefined,
          onGallery: () => undefined,
        }),
      );
    const pick = open('#debug-together');
    expect(pick).toContain('data-together="pick"');
    // npm run dev (and the tests) have the debug tools on: the pretend player is there.
    expect(pick).toContain('TRY IT WITH A PRETEND PLAYER');
    expect(open('#debug-together?show=lobbyJoiner')).toContain('data-together="lobby"');
    expect(open('#debug-together?show=hostLeft')).toContain('The host left');
  });

  it('the testing switches in the address', () => {
    expect(togetherParams('#debug-together?pretend=1&test=1&numbers=1&quiet=3')).toEqual({
      pretend: true,
      test: true,
      numbers: true,
      quiet: 3,
      show: null,
      hover: null,
      details: false,
    });
    expect(togetherParams('#debug-together?show=lobbyJoiner&hover=host&details=1')).toMatchObject({
      pretend: false,
      quiet: null,
      show: 'lobbyJoiner',
      hover: 'host',
      details: true,
    });
  });
});
