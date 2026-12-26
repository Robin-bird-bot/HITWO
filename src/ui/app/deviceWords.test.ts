/**
 * The words in Phone mode (60-phone-controls.md, section 12): no line says
 * click, hover, right-click, Esc, Shift or a key on a phone. Three checks:
 *
 * 1. The phone versions of the swept lines (word lists, the booklet, and the
 *    `phone ? … : …` lines in the screens) have no computer words.
 * 2. Every line in the screens (src/ui, but not the minigames, which have
 *    their own phone words in spec 60's section 8) that has a computer word
 *    is switched by device (`deviceLine`, `phone ?`, `DeviceWords`…), or is on
 *    the short list below with the reason it waits.
 * 3. Constants kept in word files are switched where they're shown.
 */
import { describe, expect, it } from 'vitest';
import { BOOK_PAGES } from '../../content/booklet/pages';
import { fillNumbers } from '../booklet/numbers';
import { GRAPH_WORDS } from '../hikeGraph/graphWords';
import { CHOOSE_LINE, RIP_OR } from '../shop/opening/openingWords';
import { CLICK_TO_OPEN, STICKER } from '../shop/packs/machineWords';
import { POPUP_FOOT } from '../trail/popupLook';
import { DRAG_HINT, dragHint } from '../drag/drag';
import { computerWords, deviceLine, tapWords } from './device';

const SOURCES = import.meta.glob<string>('/src/ui/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The screens swept here: the minigames' phone words are spec 60's section 8 (phone-games). */
const SWEPT = Object.keys(SOURCES).filter(
  (path) =>
    !path.includes('.test.') &&
    !path.startsWith('/src/ui/minigames/') &&
    !path.startsWith('/src/ui/debug/') &&
    !path.startsWith('/src/ui/mockup/') &&
    path !== '/src/ui/app/device.ts',
);

/**
 * Lines that keep their computer words for now, and why. None now: the ✕
 * CANCEL button and the stack handle (60, sections 10–11) gave the last
 * three their phone words.
 */
const WAITING: readonly { file: string; text: string; why: string }[] = [];

/**
 * Lines for both devices: How are you playing? comes before either is
 * picked, names how each one plays, and says to click or tap
 * (62-posters-covers-and-colors.md, section 3).
 */
const BOTH: readonly { file: string; text: string }[] = [
  { file: '/src/ui/device/pickHalves.ts', text: 'MOUSE AND KEYBOARD' },
  { file: '/src/ui/device/pickHalves.ts', text: 'Computer: mouse and keyboard' },
  {
    file: '/src/ui/device/pickHalves.ts',
    text: 'CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS',
  },
];

/** Constants in word files, and where each is shown switched by device. */
const WRAPPED: readonly { file: string; text: string; shown: string; use: RegExp }[] = [
  {
    file: '/src/ui/trade/tradeWords.ts',
    text: 'Nothing yet. Drag or click things in.',
    shown: '/src/ui/trade/TradeWindow.tsx',
    use: /deviceLine\(TRADE\.empty, touch\)/,
  },
  {
    file: '/src/ui/trade/tradeWords.ts',
    text: 'Drag or click things in. Click a number',
    shown: '/src/ui/trade/TradeWindow.tsx',
    use: /deviceLine\(TRADE\.hint\(them\.name\), touch\)/,
  },
  {
    file: '/src/ui/app/lookSettings.ts',
    text: "'Cards are dealt face down. Click to flip.'",
    shown: '/src/ui/panels/TopBar.tsx',
    use: /deviceLine\(look\.choices/,
  },
  {
    file: '/src/ui/together/trailhead/trailheadWords.ts',
    text: 'Click a box to give that hiker',
    shown: '/src/ui/together/trailhead/SettingsBoard.tsx',
    use: /deviceLine\(P\.help, phone\)/,
  },
  {
    file: '/src/ui/together/trailhead/trailheadWords.ts',
    text: 'or the arrow keys to walk, or click where to go.',
    shown: '/src/ui/together/trailhead/Trailhead.tsx',
    use: /\(phone \? PHONE_HELP : HELP_LINES\)/,
  },
  {
    // E is USE on a phone, in every hint.
    file: '/src/ui/together/trailhead/trailheadWords.ts',
    text: 'HOLD E: ',
    shown: '/src/ui/together/trailhead/Scene.tsx',
    use: /phone \? phoneHint\(hint\) : hint/,
  },
  {
    file: '/src/ui/hikeGraph/graphWords.ts',
    text: 'Click a hiker to hide or show them.',
    shown: '/src/ui/hikeGraph/HikeGraphWindow.tsx',
    use: /deviceLine\(GRAPH_WORDS\.hint, phone\)/,
  },
  {
    file: '/src/ui/hikeGraph/graphWords.ts',
    text: 'Click a number to see it turn by turn.',
    shown: '/src/ui/hikeGraph/ResultsTable.tsx',
    use: /deviceLine\(GRAPH_WORDS\.crownNote, phone\)/,
  },
  {
    file: '/src/ui/trail/popupLook.ts',
    text: 'Click a tag to buy.',
    shown: '/src/ui/trail/TrailShopWindow.tsx',
    use: /deviceLine\(POPUP_FOOT, phone\)/,
  },
  {
    file: '/src/ui/hikers/cardData.ts',
    text: 'CLICK TO UNPICK',
    shown: '/src/ui/hikers/HikerCard.tsx',
    use: /deviceLine\(tip\.how, phone\)/,
  },
  {
    file: '/src/ui/hikers/cardData.ts',
    text: 'CLICK TO PICK THIS PATH',
    shown: '/src/ui/hikers/HikerCard.tsx',
    use: /deviceLine\(tip\.how, phone\)/,
  },
  {
    file: '/src/ui/shop/opening/openingWords.ts',
    text: 'OR CLICK THE PACK',
    shown: '/src/ui/shop/opening/PackRip.tsx',
    use: /deviceLine\(RIP_OR, phone\)/,
  },
  {
    file: '/src/ui/shop/opening/openingWords.ts',
    text: 'CLICK 1 TO KEEP IT',
    shown: '/src/ui/shop/opening/PackRip.tsx',
    use: /deviceLine\(words\?\.sub \?\? '', phone\)/,
  },
  {
    file: '/src/ui/shop/packs/machineWords.ts',
    text: 'Click a pack, check it on the screen',
    shown: '/src/ui/shop/packs/VendingMachine.tsx',
    use: /deviceLine\(STICKER, phone\)/,
  },
  {
    file: '/src/ui/shop/packs/machineWords.ts',
    text: "'CLICK TO OPEN'",
    shown: '/src/ui/shop/packs/VendingMachine.tsx',
    use: /deviceLine\(CLICK_TO_OPEN, phone\)/,
  },
  {
    file: '/src/ui/panels/TopBar.tsx',
    text: 'Click a hiker or your bag for details.',
    shown: '/src/ui/panels/TopBar.tsx',
    use: /deviceLine\(MODES\.find\(\(m\) => m\.id === mode\)\?\.text \?\? '', phone\)/,
  },
  {
    file: '/src/ui/drag/drag.ts',
    text: 'Hold Shift to move them all.',
    shown: '/src/ui/drag/drag.ts',
    use: /deviceLine\(DRAG_HINT, phone,/,
  },
  {
    file: '/src/ui/traits/badges.ts',
    text: 'Click to switch it',
    shown: '/src/ui/traits/badges.ts',
    use: /text: deviceLine\(\s*on \? 'On now\. Click to switch it off\.' : 'Off now\. Click to switch it on\.',\s*isPhone\(\),\s*\)/,
  },
];

/** What switches a line by device, near it. */
const SWITCHED =
  /deviceLine\(|DeviceWords|computer=|phone \?|phone\s*\n\s*\?|!phone|phone &&|touch \?|press\(/;

/** A comment line (or the inside of a block comment). */
const COMMENT = /^\s*(\/\/|\*|\/\*|\{\/\*)/;

/**
 * Text the player reads: string literals with a space (a template's `${…}`
 * left out), and JSX text lines (not an object's or a type's `key: value,`).
 */
function playerText(line: string): string[] {
  const strings = [...line.matchAll(/'([^'\\]|\\.)*'|"([^"\\]|\\.)*"|`([^`\\]|\\.)*`/g)]
    .map((m) => m[0].replace(/\$\{[^}]*\}/g, ''))
    .filter((s) => / /.test(s));
  const jsx =
    /^\s*[A-Za-z][A-Za-z0-9 ,.'’·:!?×+\-–—()]*$/.test(line) && !/^\s*\w+\??:\s/.test(line);
  return [...strings, ...(jsx ? [line.trim()] : [])];
}

describe('no computer words in Phone mode (60-phone-controls.md, section 12)', () => {
  it('the word lists’ phone versions say Tap', () => {
    for (const line of [
      GRAPH_WORDS.hint,
      GRAPH_WORDS.crownNote,
      POPUP_FOOT,
      RIP_OR,
      CHOOSE_LINE,
      STICKER,
      CLICK_TO_OPEN,
      'PICKED · CLICK TO UNPICK',
      'CLICK TO PICK THIS PATH',
      'On now. Click to switch it off.',
      'Off now. Click to switch it on.',
      'Just what you need to play. Click a hiker or your bag for details.',
    ]) {
      expect(computerWords(deviceLine(line, true)), line).toEqual([]);
    }
    expect(deviceLine(RIP_OR, true)).toBe('OR TAP THE PACK');
    expect(deviceLine(CHOOSE_LINE, true)).toBe('ALL TURNED OVER · TAP 1 TO KEEP IT');
    expect(deviceLine(GRAPH_WORDS.hint, true)).toBe(
      'Open up to 4 to compare them. Tap a hiker to hide or show them.',
    );
  });

  it('the booklet’s words fit both: no computer words on any page (78, section 5)', () => {
    const said = BOOK_PAGES.flatMap((p) => [p.title, fillNumbers(p.text), p.demoLines ?? '']);
    expect(said.length).toBeGreaterThan(30);
    expect(said.filter((t) => computerWords(t).length)).toEqual([]);
  });

  it('the screens’ own phone lines have no computer words', () => {
    const phoneLines = SWEPT.flatMap((path) => {
      const src = SOURCES[path]!;
      const ternaries = [
        ...src.matchAll(
          /(?<![!\w.])phone\s*\?\s*('([^'\\]|\\.)*'|"([^"\\]|\\.)*"|`([^`\\]|\\.)*`)/g,
        ),
      ].map((m) => m[1]!);
      const attrs = [...src.matchAll(/\bphone="([^"]*)"/g)].map((m) => m[1]!);
      return [...ternaries, ...attrs].map((line) => ({ path, line }));
    });
    expect(phoneLines.length).toBeGreaterThan(10);
    expect(phoneLines.filter(({ line }) => computerWords(line).length)).toEqual([]);
  });

  it('every line on the screens with a computer word is switched by device', () => {
    const unswitched: string[] = [];
    for (const path of SWEPT) {
      const lines = SOURCES[path]!.split('\n');
      lines.forEach((line, i) => {
        if (COMMENT.test(line)) return;
        for (const text of playerText(line)) {
          if (!computerWords(text).length) continue;
          const near = lines.slice(Math.max(0, i - 4), i + 1).join('\n');
          if (SWITCHED.test(near)) continue;
          if (WAITING.some((w) => w.file === path && text.includes(w.text))) continue;
          if (BOTH.some((w) => w.file === path && text.includes(w.text))) continue;
          if (WRAPPED.some((w) => w.file === path && text.includes(w.text))) continue;
          unswitched.push(`${path}:${i + 1} ${text}`);
        }
      });
    }
    expect(unswitched).toEqual([]);
  });

  it.each(WRAPPED.map((w) => [w.text, w] as const))('%s is switched where it shows', (_, w) => {
    expect(SOURCES[w.file], w.file).toContain(w.text.replace(/^'|'$/g, ''));
    expect(SOURCES[w.shown], w.shown).toMatch(w.use);
  });

  it('the lines that wait for their phone words are still where they were', () => {
    for (const w of WAITING) expect(SOURCES[w.file], w.why).toContain(w.text);
  });

  it('the lines for both devices are still where they were', () => {
    for (const w of BOTH) expect(SOURCES[w.file], w.text).toContain(w.text);
  });

  it('the trail’s modes say Tap ✕, and the bag’s stacks the corner tab (60, sections 10–11)', () => {
    const game = SOURCES['/src/ui/game/GameScreen.tsx']!;
    const walk = 'Tap a glowing tile to walk there. Tap ✕ to cancel.';
    const tool = "Tap a tile with a gold ring to use the ${name ?? 'tool'}. Tap ✕ to stop.";
    expect(game).toContain(walk);
    expect(game).toContain(tool);
    expect(game).toContain('<CancelButton');
    expect(computerWords(walk)).toEqual([]);
    expect(computerWords(tool)).toEqual([]);
    expect(dragHint(false)).toBe(DRAG_HINT);
    expect(dragHint(true)).toBe('Drag to move 1. Drag the corner tab to move them all.');
    expect(computerWords(dragHint(true))).toEqual([]);
    // The bag and the station show it switched, never the computer's line alone.
    for (const file of ['/src/ui/panels/TurnPanel.tsx', '/src/ui/station/Packs.tsx']) {
      expect(SOURCES[file], file).toMatch(/dragHint\(phone\)/);
      expect(SOURCES[file], file).not.toMatch(/\bDRAG_HINT\b/);
    }
  });

  it('the passes are on this phone in Phone mode (Who’s Hiking?, Manage passes)', () => {
    for (const file of ['/src/ui/who/WhosHiking.tsx', '/src/ui/who/ManagePasses.tsx']) {
      expect(SOURCES[file], file).toMatch(
        /deviceLine\('ON THIS COMPUTER', phone, 'ON THIS PHONE'\)/,
      );
    }
    const unswitched: string[] = [];
    for (const path of SWEPT.filter((p) => p.startsWith('/src/ui/who/'))) {
      const lines = SOURCES[path]!.split('\n');
      lines.forEach((line, i) => {
        if (COMMENT.test(line)) return;
        if (!playerText(line).some((t) => /this computer/i.test(t))) return;
        const near = lines.slice(Math.max(0, i - 4), i + 1).join('\n');
        if (!SWITCHED.test(near)) unswitched.push(`${path}:${i + 1}`);
      });
    }
    expect(unswitched).toEqual([]);
  });

  it('tapWords() leaves no click behind in the lines it turns', () => {
    expect(computerWords(tapWords('Click a card to lift it. Then click its left side.'))).toEqual(
      [],
    );
    expect(computerWords('Pick an action, or press 1 to 7.')).toEqual(['or press 1']);
    expect(computerWords('Drag to move 1. Hold Shift to move them all.')).toEqual(['Shift']);
    expect(computerWords('CLICK THE REEL, PRESS SPACE, OR PRESS STOP')).toEqual([
      'CLICK',
      'PRESS SPACE',
    ]);
    // A challenge SPACE, Character Keys and a card's tabs are game words.
    expect(computerWords('WHAT GOES IN THIS SPACE? Keys are free. Tap a tab.')).toEqual([]);
  });
});
