/**
 * The words in Phone mode (60-phone-controls.md, section 12): no line says
 * click, hover, right-click, Esc, Shift or a key on a phone. Three checks:
 *
 * 1. The phone versions of the swept lines (word lists, the tutorial, and the
 *    `phone ? … : …` lines in the screens) have no computer words.
 * 2. Every line in the screens (src/ui, but not the minigames, which have
 *    their own phone words in spec 60's section 8) that has a computer word
 *    is switched by device (`deviceLine`, `phone ?`, `DeviceWords`…), or is on
 *    the short list below with the reason it waits.
 * 3. Constants kept in word files are switched where they're shown.
 */
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../content/tutorial';
import { fillNumbers } from '../../tutorial/numbers';
import { GRAPH_WORDS } from '../hikeGraph/graphWords';
import { CHOOSE_LINE, RIP_OR } from '../shop/opening/openingWords';
import { CLICK_TO_OPEN, STICKER } from '../shop/packs/machineWords';
import { POPUP_FOOT } from '../trail/popupLook';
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
 * Lines that keep their computer words for now, and why. The ✕ CANCEL button
 * and the stack handle come with the phone-trail branch (60, sections 10–11):
 * their lines change there (`Tap ✕ to cancel`, `Tap ✕ to stop`).
 */
const WAITING: readonly { file: string; text: string; why: string }[] = [
  {
    file: '/src/ui/game/GameScreen.tsx',
    text: 'Click a glowing tile to walk there. Esc cancels.',
    why: 'Tap ✕ to cancel: the ✕ CANCEL button (phone-trail, section 10)',
  },
  {
    file: '/src/ui/game/GameScreen.tsx',
    text: 'Click a tile with a gold ring to use the',
    why: 'Tap ✕ to stop: the ✕ CANCEL button (phone-trail, section 10)',
  },
  {
    file: '/src/ui/drag/drag.ts',
    text: 'Drag to move 1. Hold Shift to move them all.',
    why: 'the stack handle (phone-trail, section 11)',
  },
];

/** Lines for both devices: How are you playing? names how each one plays. */
const BOTH: readonly { file: string; text: string }[] = [
  { file: '/src/ui/device/DevicePick.tsx', text: 'MOUSE AND KEYBOARD' },
];

/** Constants in word files, and where each is shown switched by device. */
const WRAPPED: readonly { file: string; text: string; shown: string; use: RegExp }[] = [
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

  it('Ranger Finn says Tap on a phone, in every lesson', () => {
    const boxes = LESSONS.flatMap((l) => l.subsections.flatMap((s) => s.steps.flat()));
    expect(boxes.length).toBeGreaterThan(50);
    const said = boxes.map((b) => deviceLine(fillNumbers(b.text), true));
    expect(said.filter((t) => computerWords(t).length)).toEqual([]);
    // And still Click on a computer.
    expect(boxes.some((b) => /\bClick\b/.test(b.text))).toBe(true);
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

  it('the lines that wait for the ✕ button and the stack handle are still where they were', () => {
    for (const w of WAITING) expect(SOURCES[w.file], w.why).toContain(w.text);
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
