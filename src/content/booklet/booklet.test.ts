/**
 * The booklet's pages as content (78-the-booklet.md, section 12;
 * 81-booklet-second-edition.md, section 11): the ids, the order of the
 * sections and parts, the art, layouts and demos they name, the class lines,
 * the one secret, and the words matching 81-booklet-text.md exactly.
 * (The links, tokens and markup are checked in src/ui/booklet, where the
 * numbers live.)
 */
import { describe, expect, it } from 'vitest';
import bookText from '../../../docs/design/81-booklet-text.md?raw';
import { CLASS_NAMES } from '../classes';
import { BOOK_ART_IDS, BOOK_ART_SIZES, SPARE_ART } from './art';
import { BOOK_PAGES } from './pages';
import { BOOK_DEMO_IDS, BOOK_SECTIONS } from './sections';

const ON_DISK = new Set(
  Object.keys(import.meta.glob('/public/assets/booklet/*.webp')).map((p) =>
    p.replace('/public/assets/booklet/', '').replace('.webp', ''),
  ),
);

interface DocPage {
  num: number;
  id: string;
  title: string;
  part: string | null;
  kicker: string | null;
  demo: string | null;
  demoLines: string | null;
  text: string;
}

/**
 * 81-booklet-text.md read the way pages.ts was made from it: a page starts
 * at `## Page N · \`id\` · Title`, its notes are the `- **` bullets under it,
 * and its words run to the next `---`. The lines only for Wyatt (the kicker,
 * the contents' tab note, the live list's example, the demo lines) come out.
 */
function readDoc(md: string): DocPage[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const pages: DocPage[] = [];
  let i = 0;
  while (i < lines.length) {
    const head = /^## Page (\d+) · `([a-z-]+)` · (.+)$/.exec(lines[i]!);
    i += 1;
    if (!head) continue;
    while (i < lines.length && lines[i]!.trim() === '') i += 1;
    const meta: string[] = [];
    while (i < lines.length && lines[i]!.startsWith('- **')) meta.push(lines[i++]!);
    const body: string[] = [];
    while (i < lines.length && lines[i] !== '---') body.push(lines[i++]!);
    const metaText = meta.join(' ');
    let kicker: string | null = null;
    let demoLines: string | null = null;
    const text: string[] = [];
    for (let j = 0; j < body.length; j += 1) {
      const b = body[j]!;
      const k = /^Kicker: `(.+)`$/.exec(b);
      if (k) kicker = k[1]!;
      else if (b.startsWith('(Then the four tabs')) continue;
      else if (b === '(Live list. Today it says:)') {
        text.push('{list:blackDiamond}');
        while (body[j + 1]?.startsWith('- ')) j += 1;
      } else if (b === 'Demo lines:') {
        const dl: string[] = [];
        while (body[j + 1]?.startsWith('- ')) dl.push(body[++j]!);
        demoLines = dl.join('\n');
      } else text.push(b);
    }
    pages.push({
      num: Number(head[1]),
      id: head[2]!,
      title: head[3]!,
      part: /\*\*Part:\*\* (.+?)\. \*\*Art/.exec(metaText)?.[1] ?? null,
      kicker,
      demo: /\*\*Demo:\*\* `([a-z]+)`/.exec(metaText)?.[1] ?? null,
      demoLines,
      text: text
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
    });
  }
  return pages;
}

const DOC = readDoc(bookText);

describe('the booklet’s pages (78, section 5.1)', () => {
  it('are 35, each with its own id, the contents first and the back cover last', () => {
    expect(BOOK_PAGES).toHaveLength(35);
    expect(new Set(BOOK_PAGES.map((p) => p.id)).size).toBe(35);
    expect(BOOK_PAGES[0]!.id).toBe('contents');
    expect(BOOK_PAGES[34]!.id).toBe('happy-trails');
    expect(BOOK_PAGES[0]!.section).toBeNull();
    expect(BOOK_PAGES[34]!.section).toBeNull();
  });

  it('have Morale fourth, after the bars (81, section 2)', () => {
    expect(BOOK_PAGES[3]!.id).toBe('morale');
    expect(BOOK_PAGES[3]!.part).toBe(BOOK_PAGES[2]!.part);
  });

  it('are laid out as 81’s section 5.1 says', () => {
    const laid = (layout: string) =>
      BOOK_PAGES.filter((p) => (p.layout ?? 'split') === layout).map((p) => p.id);
    expect(laid('cover')).toEqual(['contents']);
    expect(laid('words')).toEqual(['rest', 'black-diamond', 'special-modes']);
    expect(laid('wide')).toEqual([
      'movement',
      'action-wheel',
      'crafting',
      'items',
      'skill-trails',
      'hiker-select',
    ]);
  });

  it('come in Wyatt’s sections, in order, with no section split up', () => {
    const order = BOOK_PAGES.slice(1, -1).map((p) => p.section);
    expect(order.every((s) => s !== null)).toBe(true);
    const runs = order.filter((s, i) => s !== order[i - 1]);
    expect(runs).toEqual(BOOK_SECTIONS.map((s) => s.id));
  });

  it('have Gameplay’s parts in Wyatt’s order, then Hikers, Getting Started and Advanced', () => {
    const partsOf = (section: string) => [
      ...new Set(BOOK_PAGES.filter((p) => p.section === section).map((p) => p.part)),
    ];
    expect(partsOf('gameplay')).toEqual([
      'How to Play & Movement',
      'Special Tiles & Nodes',
      'Actions',
      'Items & Types',
      'Day & Night',
      'Objective & How to Win',
      'Challenges & Opportunities',
      'Weather & Biomes',
    ]);
    expect(partsOf('hikers')).toEqual([
      'The Hikers',
      'Traits',
      'Classes',
      'Leveling Up',
      'Unlocking Hikers',
    ]);
    expect(partsOf('start')).toEqual([
      'Your Trail Pass',
      'Difficulties',
      'Hiker Select',
      'Resource Slots',
      'Black Diamond',
      'Special Modes',
    ]);
    expect(partsOf('advanced')).toEqual(['Party Builder', 'Settings']);
    // A part's pages sit together.
    for (const s of BOOK_SECTIONS) {
      const parts = BOOK_PAGES.filter((p) => p.section === s.id).map((p) => p.part);
      expect(parts.filter((p, i) => p !== parts[i - 1])).toEqual([...new Set(parts)]);
    }
  });

  it('match 81-booklet-text.md word for word', () => {
    expect(DOC.map((d) => d.num)).toEqual(BOOK_PAGES.map((_, i) => i + 1));
    BOOK_PAGES.forEach((page, i) => {
      const doc = DOC[i]!;
      expect({ id: page.id, title: page.title, part: page.part }).toEqual({
        id: doc.id,
        title: doc.title,
        part: doc.part,
      });
      expect(page.text, page.id).toBe(doc.text);
      expect(page.kicker ?? null, page.id).toBe(doc.kicker);
      expect(page.demo ?? null, page.id).toBe(doc.demo);
      expect(page.demoLines ?? null, page.id).toBe(doc.demoLines);
    });
  });

  it('name only demos from the list (section 6.1), each on one page', () => {
    const demos = BOOK_PAGES.flatMap((p) => (p.demo ? [p.demo] : []));
    expect(demos.every((d) => (BOOK_DEMO_IDS as readonly string[]).includes(d))).toBe(true);
    expect(new Set(demos).size).toBe(demos.length);
    expect([...demos].sort()).toEqual([...BOOK_DEMO_IDS].sort());
  });

  it('give every class a line on the Classes page', () => {
    const classes = BOOK_PAGES.find((p) => p.demo === 'classes')!;
    const named = [...(classes.demoLines ?? '').matchAll(/^- \*\*(.+?):\*\* .+$/gm)].map(
      (m) => m[1],
    );
    expect([...named].sort()).toEqual(Object.values(CLASS_NAMES).sort());
  });

  it('have one secret line, on Settings, and it mentions the syllabus (section 7)', () => {
    const secrets = BOOK_PAGES.flatMap((p) =>
      p.text
        .split('\n')
        .filter((l) => l.startsWith('> SECRET:'))
        .map((l) => ({ id: p.id, l })),
    );
    expect(secrets).toHaveLength(1);
    expect(secrets[0]!.id).toBe('settings');
    expect(secrets[0]!.l.toLowerCase()).toContain('syllabus');
  });
});

describe('the booklet’s cut-outs (78, section 10)', () => {
  it('are the files in public/assets/booklet/, no more and no fewer', () => {
    expect([...ON_DISK].sort()).toEqual([...BOOK_ART_IDS].sort());
    expect(BOOK_ART_IDS).toHaveLength(76);
  });

  it('are each placed on a page or kept as a spare, never both', () => {
    const placed = new Set(BOOK_PAGES.flatMap((p) => p.art.map((a) => a.art)));
    for (const id of BOOK_ART_IDS) {
      expect(placed.has(id) !== SPARE_ART.includes(id), id).toBe(true);
    }
  });

  it('give every page a picture but Classes (its Art line: none), at a sensible size', () => {
    for (const p of BOOK_PAGES) {
      if (p.id === 'classes') expect(p.art).toEqual([]);
      else expect(p.art.length, p.id).toBeGreaterThan(0);
      for (const a of p.art) {
        expect(BOOK_ART_SIZES[a.art], `${p.id}: ${a.art}`).toBeDefined();
        expect(a.size).toBeGreaterThanOrEqual(80);
        expect(a.size).toBeLessThanOrEqual(700);
      }
    }
  });

  it('say where they stand: `on` its x and y, `edge` its side and how far along (81, section 4.2)', () => {
    for (const p of BOOK_PAGES) {
      for (const a of p.art) {
        const where = `${p.id}: ${a.art}`;
        if (a.at === 'on') {
          expect(a.x, where).toBeTypeOf('number');
          expect(a.y, where).toBeTypeOf('number');
        } else if (a.at === 'edge') {
          expect(a.side, where).toBeDefined();
          expect(a.along, where).toBeTypeOf('number');
        } else {
          expect([a.x, a.y, a.side, a.along], where).toEqual([
            undefined,
            undefined,
            undefined,
            undefined,
          ]);
        }
      }
    }
    // The hand with the water bottle is the first from behind the page.
    expect(BOOK_PAGES[2]!.art[0]).toMatchObject({ art: 'water-bottle', at: 'edge', side: 'right' });
  });

  it('use every piece of Wyatt’s fourth sheet (81, section 4.5)', () => {
    const placed = new Set(BOOK_PAGES.flatMap((p) => p.art.map((a) => a.art)));
    for (const id of [
      'injured-kid',
      'smug-dog',
      'grumpy-dog',
      'forager',
      'produce-bag',
      'woodworker',
      'seamstress',
      'chef',
      'sleeping-woman',
      'campfire-friends',
      'cat-thumbs-up',
      'cat-in-box',
      'doge-shades',
      'cat-shades',
    ] as const)
      expect(placed.has(id), id).toBe(true);
  });
});
