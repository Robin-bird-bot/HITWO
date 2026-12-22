/**
 * The booklet's words, numbers, flip and window (78-the-booklet.md, section
 * 12). The content checks that need no numbers are in
 * src/content/booklet/booklet.test.ts.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { BOOK_PAGES } from '../../content/booklet/pages';
import { withoutComments } from '../../test/sourceText';
import { nth } from '../app/ordinal';
import { BackCover, SectionPage } from './BookPage';
import { contentsList, pageColor, pageIndex } from './bookPages';
import { linksIn, parseBook, parseInline, type Block } from './bookText';
import {
  bookletView,
  closeBooklet,
  openBooklet,
  resetBooklet,
  setBookletPage,
  subscribeBooklet,
} from './bookletStore';
import { ContentsPage } from './ContentsPage';
import { bookKey, flipAt, flipMs, navAt, navStep, settle, sheetDir, turnTo } from './flip';
import { BOOK_NUMBERS, fillNumbers, tokensIn } from './numbers';

const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const LAST = BOOK_PAGES.length - 1;
const page = (id: string) => BOOK_PAGES.find((p) => p.id === id)!;
const STAGE = { width: 1600, height: 1000 };

describe('the booklet’s words (78, section 5)', () => {
  it('link only to pages it has', () => {
    const ids = new Set(BOOK_PAGES.map((p) => p.id));
    const links = BOOK_PAGES.flatMap((p) => linksIn(parseBook(p.text)).map((to) => [p.id, to]));
    expect(links.length).toBeGreaterThan(5);
    for (const [from, to] of links) expect(ids.has(to!), `${from} → ${to}`).toBe(true);
  });

  it('quote only numbers the game has', () => {
    const tokens = BOOK_PAGES.flatMap((p) => tokensIn(p.text + (p.demoLines ?? '')));
    expect(tokens.length).toBeGreaterThan(20);
    for (const t of tokens) expect(BOOK_NUMBERS[t], t).toBeTypeOf('number');
    for (const p of BOOK_PAGES) expect(() => fillNumbers(p.text), p.id).not.toThrow();
  });

  it('read the numbers from the game’s settings', () => {
    expect(fillNumbers('{move.appetite}')).toBe(String(BALANCE.lines.baseAppetite.normal));
    expect(fillNumbers('{scavenge.energy} and {scavenge.cards}')).toBe(
      `${BALANCE.scavenge.energy} and ${BALANCE.scavenge.cards}`,
    );
  });

  it('throw on a number the game doesn’t have, in tests', () => {
    expect(() => fillNumbers('{no.such.number}')).toThrow(/no number "no.such.number"/);
  });

  it('write |nth as an ordinal', () => {
    expect(fillNumbers('{passOut.easy|nth}')).toBe(nth(BOOK_NUMBERS['passOut.easy']!));
    const cases: [number, string][] = [
      [1, '1st'],
      [2, '2nd'],
      [3, '3rd'],
      [4, '4th'],
      [11, '11th'],
      [12, '12th'],
      [13, '13th'],
      [21, '21st'],
      [22, '22nd'],
      [101, '101st'],
    ];
    for (const [n, said] of cases) expect(nth(n)).toBe(said);
  });

  it('parse each row of the markup table (5.3)', () => {
    const blocks = parseBook(
      [
        '#### A heading',
        'A paragraph with **bold**, *italic* and a [[movement|link]].',
        'It runs on.',
        '',
        '- One',
        '- Two',
        '',
        '1. First',
        '2. Second',
        '',
        '> SECRET: a *secret* line',
        '{list:blackDiamond}',
        '(A note.)',
        'Costs {move.appetite} Appetite.',
      ].join('\n'),
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'para',
      'list',
      'steps',
      'secret',
      'live',
      'note',
      'para',
    ]);
    const para = blocks[1] as Extract<Block, { kind: 'para' }>;
    expect(para.inline.map((x) => x.t)).toEqual([
      'text',
      'bold',
      'text',
      'italic',
      'text',
      'link',
      'text',
    ]);
    expect(para.inline.at(-1)).toEqual({ t: 'text', s: '. It runs on.' });
    expect((blocks[2] as Extract<Block, { kind: 'list' }>).items).toHaveLength(2);
    expect((blocks[3] as Extract<Block, { kind: 'steps' }>).items).toHaveLength(2);
    expect(blocks[7]).toEqual({
      kind: 'para',
      inline: [{ t: 'text', s: `Costs ${BALANCE.lines.baseAppetite.normal} Appetite.` }],
    });
  });

  it('mark what it can’t read as unknown, and no page has any', () => {
    expect(parseInline('**open')).toBeNull();
    expect(parseInline('[[nowhere')).toBeNull();
    expect(parseBook('{list:nope}')[0]!.kind).toBe('unknown');
    expect(parseBook('A **broken line')[0]!.kind).toBe('unknown');
    for (const p of BOOK_PAGES) {
      const unknown = parseBook(p.text).filter((b) => b.kind === 'unknown');
      expect(unknown, p.id).toEqual([]);
    }
  });
});

describe('the booklet’s flip (78, section 3)', () => {
  it('turns forward or back from the page showing', () => {
    expect(turnTo(flipAt(3), 7)).toEqual({ phase: 'turning-forward', page: 7, from: 3, n: 1 });
    expect(turnTo(flipAt(7), 2)).toEqual({ phase: 'turning-back', page: 2, from: 7, n: 1 });
    expect(turnTo(flipAt(4), 4)).toEqual(flipAt(4));
    expect(settle(turnTo(flipAt(3), 7))).toEqual({ phase: 'idle', page: 7, from: 7, n: 1 });
  });

  it('finishes a flip at once when another starts, and goes on from its page', () => {
    const first = turnTo(flipAt(1), 2);
    const second = turnTo(first, 3);
    expect(second).toEqual({ phase: 'turning-forward', page: 3, from: 2, n: 2 });
    expect(turnTo(second, 1)).toMatchObject({ phase: 'turning-back', from: 3, page: 1 });
  });

  it('remembers a link’s page for the BACK chip, and any other move forgets it', () => {
    let nav = navAt(4);
    nav = navStep(nav, { kind: 'link', to: 13 }, LAST);
    expect(nav.back).toBe(4);
    expect(nav.flip.page).toBe(13);
    const back = navStep(nav, { kind: 'back' }, LAST);
    expect(back.flip.page).toBe(4);
    expect(back.back).toBeNull();
    expect(navStep(nav, { kind: 'go', to: 14 }, LAST).back).toBeNull();
    // BACK with nowhere to go does nothing.
    const still = navAt(5);
    expect(navStep(still, { kind: 'back' }, LAST)).toBe(still);
  });

  it('keeps to the book’s pages, and ignores an old flip’s end', () => {
    expect(navStep(navAt(2), { kind: 'go', to: 99 }, LAST).flip.page).toBe(LAST);
    expect(navStep(navAt(2), { kind: 'go', to: -4 }, LAST).flip.page).toBe(0);
    const turning = navStep(navAt(2), { kind: 'go', to: 3 }, LAST);
    expect(navStep(turning, { kind: 'settle', n: turning.flip.n - 1 }, LAST)).toBe(turning);
    expect(navStep(turning, { kind: 'settle', n: turning.flip.n }, LAST).flip.phase).toBe('idle');
  });

  it('reads the keys: arrows and Page keys one page, Home and End, Esc', () => {
    expect(bookKey({ key: 'ArrowRight' })).toBe('next');
    expect(bookKey({ key: 'PageDown' })).toBe('next');
    expect(bookKey({ key: 'ArrowLeft' })).toBe('prev');
    expect(bookKey({ key: 'PageUp' })).toBe('prev');
    expect(bookKey({ key: 'Home' })).toBe('first');
    expect(bookKey({ key: 'End' })).toBe('last');
    expect(bookKey({ key: 'Escape' })).toBe('close');
    expect(bookKey({ key: 'a' })).toBeNull();
    // Holding an arrow turns one page.
    expect(bookKey({ key: 'ArrowRight', repeat: true })).toBeNull();
  });

  it('crossfades with reduced motion, and takes the right time', () => {
    expect(sheetDir(true, 'turning-back')).toBe('fade');
    expect(sheetDir(false, 'turning-back')).toBe('back');
    expect(sheetDir(false, 'turning-forward')).toBe('forward');
    expect(flipMs(false, false)).toBe(BALANCE.booklet.flipMs.computer);
    expect(flipMs(true, false)).toBe(BALANCE.booklet.flipMs.phone);
    expect(flipMs(true, true)).toBe(BALANCE.booklet.fadeMs);
  });
});

describe('the booklet’s place (78, section 2.1)', () => {
  afterEach(resetBooklet);

  it('opens on the contents the first time', () => {
    openBooklet();
    expect(bookletView()).toEqual({ open: true, page: 'contents' });
  });

  it('reopens on the page it was closed on, in the same session', () => {
    openBooklet();
    setBookletPage('weather');
    closeBooklet();
    expect(bookletView()).toEqual({ open: false, page: 'weather' });
    openBooklet();
    expect(bookletView().page).toBe('weather');
    closeBooklet();
    openBooklet('contents');
    expect(bookletView().page).toBe('contents');
  });

  it('tells its listeners only when something changes', () => {
    let calls = 0;
    const off = subscribeBooklet(() => (calls += 1));
    openBooklet();
    openBooklet();
    closeBooklet();
    off();
    openBooklet();
    expect(calls).toBe(2);
  });
});

describe('the booklet’s pages on screen (78, sections 2 and 7)', () => {
  const props = (id: string) => ({
    page: page(id),
    index: pageIndex(id),
    phone: false,
    stage: STAGE,
    live: false,
    onLink: () => {},
  });

  it('list every section and part on the contents, from the pages', () => {
    const html = renderToStaticMarkup(
      createElement(ContentsPage, { ...props('contents'), onJump: () => {} }),
    );
    const list = contentsList();
    expect(list.map((s) => s.id)).toEqual(['gameplay', 'hikers', 'start', 'advanced']);
    for (const s of list) {
      expect(html).toContain(`data-section="${s.id}"`);
      for (const part of s.parts) {
        expect(BOOK_PAGES[part.index]!.part).toBe(part.name);
        expect(html).toContain(part.name.replace('&', '&amp;'));
      }
    }
    expect(html).toContain('aria-label="Gameplay, page 2"');
  });

  it('hide the secret line until its acorn is tapped', () => {
    const html = renderToStaticMarkup(createElement(SectionPage, props('settings')));
    expect(html).toContain('data-acorn');
    expect(html.toLowerCase()).not.toContain('syllabus');
    const other = renderToStaticMarkup(createElement(SectionPage, props('movement')));
    expect(other).not.toContain('data-acorn');
  });

  it('show a section page’s tabs and page number', () => {
    const html = renderToStaticMarkup(createElement(SectionPage, props('movement')));
    // Capitals by CSS.
    expect(html).toContain('>Gameplay</span>');
    expect(html).toContain('>How to Play &amp; Movement</span>');
    expect(html).toContain('aria-label="Movement, page 4 of 34"');
    expect(html).toContain(`${pageIndex('movement') + 1} / ${BOOK_PAGES.length}`);
  });

  it('end on the back cover’s two buttons', () => {
    const html = renderToStaticMarkup(
      createElement(BackCover, {
        ...props('happy-trails'),
        onContents: () => {},
        onClose: () => {},
      }),
    );
    expect(html).toContain('BACK TO CONTENTS');
    expect(html).toContain('CLOSE THE BOOKLET');
  });

  it('color a link by the section of the page it goes to', () => {
    expect(pageColor('movement')).toBe('#4F7A4E');
    expect(pageColor('settings')).toBe('#3E4668');
    expect(pageIndex('no-such-page')).toBe(0);
  });
});

describe('the booklet’s window and where it opens (78, sections 2 and 8)', () => {
  const src = (path: string) => withoutComments(SOURCES[path]!);

  it('opens from the Tutorial row and from Settings', () => {
    expect(src('/src/ui/menu/MenuScreen.tsx')).toContain('onTutorial={() => openBooklet()}');
    const top = src('/src/ui/panels/TopBar.tsx');
    expect(top).toContain('THE BOOKLET');
    expect(top).toContain("openBooklet(menu ? undefined : 'contents')");
  });

  it('takes its keys before the screen under it does', () => {
    const win = src('/src/ui/booklet/BookletWindow.tsx');
    expect(win).toContain("window.addEventListener('keydown', onKey, true)");
    expect(win).toContain('stopImmediatePropagation');
    expect(win).toContain('aria-modal');
  });

  it('is drawn once, over every screen', () => {
    expect(src('/src/main.tsx')).toContain('<BookletLayer />');
  });
});

describe('the old tutorial (78, section 9)', () => {
  it('is gone: nothing imports it', () => {
    const old = /from '[^']*(?:\/tutorial\/|\/tutorial')/;
    const offenders = Object.entries(SOURCES)
      .filter(([, text]) => old.test(withoutComments(text)))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
    const paths = Object.keys(SOURCES);
    for (const dir of ['/src/tutorial/', '/src/ui/tutorial/', '/src/content/tutorial/']) {
      expect(
        paths.some((p) => p.startsWith(dir)),
        dir,
      ).toBe(false);
    }
  });
});
