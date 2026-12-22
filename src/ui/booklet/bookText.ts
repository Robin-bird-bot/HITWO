/**
 * The booklet's words to blocks (78-the-booklet.md, section 5.3). The words
 * use a small, fixed markup and nothing else:
 *
 * - `#### Words`: a small heading;
 * - `- ` at the start: a bullet (lines in a row make one list);
 * - `1. ` at the start: a numbered step;
 * - `> SECRET: words`: the secret line (section 7);
 * - `{list:blackDiamond}`: a live list (section 5.1);
 * - a blank line: ends a paragraph or list;
 * - `**words**` bold, `*words*` italic, `[[page-id|words]]` a link;
 * - `{token}` and `{token|nth}`: a number (`numbers.ts`);
 * - a line in `(...)`: a small note in italics.
 *
 * `parseBook` is pure. `BookText` draws the blocks as React elements, never
 * as HTML strings.
 */
import { fillNumbers } from './numbers';

export type Inline =
  | { t: 'text'; s: string }
  | { t: 'bold'; children: Inline[] }
  | { t: 'italic'; children: Inline[] }
  | { t: 'link'; page: string; words: string };

/** The lists the game writes itself. */
export const LIVE_LISTS = ['blackDiamond'] as const;
export type LiveList = (typeof LIVE_LISTS)[number];

export type Block =
  | { kind: 'heading'; inline: Inline[] }
  | { kind: 'para'; inline: Inline[] }
  | { kind: 'list'; items: Inline[][] }
  | { kind: 'steps'; items: Inline[][] }
  | { kind: 'note'; inline: Inline[] }
  | { kind: 'secret'; inline: Inline[] }
  | { kind: 'live'; list: LiveList }
  /** Anything the markup doesn't know: a test makes sure no page has one. */
  | { kind: 'unknown'; line: string };

/** Marks a line can't hold once it's read (a `**` or `[[` without its end). */
const LEFTOVER = /\*\*|\[\[|\]\]/;

/** One line's words to inline pieces. Returns null if its marks don't close. */
export function parseInline(s: string): Inline[] | null {
  const out: Inline[] = [];
  let text = '';
  const flush = () => {
    if (text) out.push({ t: 'text', s: text });
    text = '';
  };
  let i = 0;
  while (i < s.length) {
    if (s.startsWith('[[', i)) {
      const end = s.indexOf(']]', i + 2);
      if (end < 0) return null;
      const inner = s.slice(i + 2, end);
      const bar = inner.indexOf('|');
      if (bar <= 0) return null;
      flush();
      out.push({ t: 'link', page: inner.slice(0, bar), words: inner.slice(bar + 1) });
      i = end + 2;
    } else if (s.startsWith('**', i)) {
      const end = s.indexOf('**', i + 2);
      if (end < 0) return null;
      const inner = parseInline(s.slice(i + 2, end));
      if (!inner) return null;
      flush();
      out.push({ t: 'bold', children: inner });
      i = end + 2;
    } else if (s[i] === '*') {
      // A single star: italic, up to the next single star.
      let end = i + 1;
      while (end < s.length && !(s[end] === '*' && s[end + 1] !== '*' && s[end - 1] !== '*')) {
        end += 1;
      }
      if (end >= s.length) return null;
      const inner = parseInline(s.slice(i + 1, end));
      if (!inner) return null;
      flush();
      out.push({ t: 'italic', children: inner });
      i = end + 1;
    } else {
      text += s[i];
      i += 1;
    }
  }
  flush();
  return out;
}

/** The words to blocks, with their numbers filled in. */
export function parseBook(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { kind: 'list' | 'steps'; items: string[] } | null = null;
  const inline = (s: string): Inline[] | null => {
    const parsed = parseInline(s);
    return parsed && !parsed.some((p) => p.t === 'text' && LEFTOVER.test(p.s)) ? parsed : null;
  };
  const push = (kind: 'heading' | 'para' | 'note' | 'secret', words: string, line: string) => {
    const parsed = inline(words);
    blocks.push(parsed ? { kind, inline: parsed } : { kind: 'unknown', line });
  };
  const endPara = () => {
    if (para.length) push('para', para.join(' '), para.join('\n'));
    para = [];
  };
  const endList = () => {
    if (!list) return;
    const items = list.items.map(inline);
    if (items.every((x): x is Inline[] => x !== null)) blocks.push({ kind: list.kind, items });
    else blocks.push({ kind: 'unknown', line: list.items.join('\n') });
    list = null;
  };
  for (const raw of fillNumbers(source).split('\n')) {
    const line = raw.trimEnd();
    const bullet = /^- (.*)$/.exec(line);
    const step = /^\d+\. (.*)$/.exec(line);
    if (bullet || step) {
      endPara();
      const kind = bullet ? 'list' : 'steps';
      if (list && list.kind !== kind) endList();
      list ??= { kind, items: [] };
      list.items.push((bullet ?? step)![1]!);
      continue;
    }
    endList();
    if (line === '') {
      endPara();
      continue;
    }
    const heading = /^#### (.+)$/.exec(line);
    const secret = /^> SECRET: (.+)$/.exec(line);
    const live = /^\{list:([a-zA-Z]+)\}$/.exec(line);
    if (heading || secret || live || /^\(.*\)$/.test(line) || /^[#>{]/.test(line)) {
      endPara();
      if (heading) push('heading', heading[1]!, line);
      else if (secret) push('secret', secret[1]!, line);
      else if (live && (LIVE_LISTS as readonly string[]).includes(live[1]!)) {
        blocks.push({ kind: 'live', list: live[1] as LiveList });
      } else if (/^\(.*\)$/.test(line)) push('note', line, line);
      else blocks.push({ kind: 'unknown', line });
      continue;
    }
    para.push(line);
  }
  endList();
  endPara();
  return blocks;
}

/** Every link a page's words make: the page ids they go to. */
export function linksIn(blocks: readonly Block[]): string[] {
  const out: string[] = [];
  const walk = (pieces: readonly Inline[]) => {
    for (const p of pieces) {
      if (p.t === 'link') out.push(p.page);
      else if (p.t === 'bold' || p.t === 'italic') walk(p.children);
    }
  };
  for (const b of blocks) {
    if (b.kind === 'list' || b.kind === 'steps') b.items.forEach(walk);
    else if ('inline' in b) walk(b.inline);
  }
  return out;
}
