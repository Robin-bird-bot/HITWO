/**
 * A practice, shown live on another player's TrailMate
 * (97-co-op-changes.md, section 4.2): what the practicing device sends, and
 * what the watching one makes of it. The game's screen keeps everything it
 * shows in named pieces (`useFed`); a feed is those pieces as they change.
 *
 * - **A run** is one practice: its layout, settings and hikers (`FeedOpen`).
 *   RESTART and PRACTICE AGAIN start another, with everything new.
 * - **News** has what changed since the last, down to the one bee that moved:
 *   a map that stays as it is goes over once.
 * - **All of it** goes to someone who has just started watching, or who
 *   missed some: news is numbered, so a gap shows.
 *
 * Pure: no React, no DOM, and nobody's clock.
 */
import { BALANCE } from '../config/balance';
import type { MinigameSettings } from './types';

/** What the watching device needs to put the same game up. */
export interface FeedOpen {
  seed: number;
  settings: MinigameSettings;
  /** The hikers in it, in the challenge's order. */
  hikers: readonly string[];
}

/**
 * What changed in one value: all of it (`[value]`), only some of an object's
 * parts (`k`, and `x`: the ones that are gone), or only some of a list's
 * places (`i`, and `n`: how long it is now, if that changed).
 */
export type Change =
  | [unknown]
  | { k: Record<string, Change>; x?: string[] }
  | { i: Record<string, Change>; n?: number };

export interface FeedNews {
  /** The first of a run, and whenever someone needs all of it. */
  open?: FeedOpen;
  pieces: Record<string, Change>;
  /** Pieces that are gone. */
  gone?: string[];
}

type Pieces = ReadonlyMap<string, unknown>;

const isPlain = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype;

/** What changed from `was` to `now`, or null. Games never change a state in place, so the same object is the same. */
export function changeOf(was: unknown, now: unknown): Change | null {
  if (Object.is(was, now)) return null;
  if (Array.isArray(was) && Array.isArray(now)) {
    const i: Record<string, Change> = {};
    let changed = 0;
    now.forEach((v: unknown, at) => {
      const c = at < was.length ? changeOf(was[at], v) : ([v] satisfies Change);
      if (!c) return;
      i[at] = c;
      changed += 1;
    });
    if (was.length === now.length) return changed ? { i } : null;
    // One gone from the front moves all the others up: that's shorter whole.
    return changed * 2 > now.length ? [now] : { i, n: now.length };
  }
  if (isPlain(was) && isPlain(now)) {
    const k: Record<string, Change> = {};
    for (const [key, v] of Object.entries(now)) {
      const c = v === undefined ? null : changeOf(was[key], v);
      if (c) k[key] = c;
    }
    const x = Object.keys(was).filter((key) => was[key] !== undefined && now[key] === undefined);
    if (x.length) return { k, x };
    return Object.keys(k).length ? { k } : null;
  }
  return [now];
}

/** A value with a change in it. What didn't change stays the same object. */
export function withChange(had: unknown, c: Change): unknown {
  if (Array.isArray(c)) return c[0];
  if ('i' in c) {
    const list: unknown[] = Array.isArray(had) ? [...(had as unknown[])] : [];
    if (c.n !== undefined) list.length = c.n;
    for (const [at, v] of Object.entries(c.i)) list[+at] = withChange(list[+at], v);
    return list;
  }
  const next: Record<string, unknown> = isPlain(had) ? { ...had } : {};
  for (const [key, v] of Object.entries(c.k)) next[key] = withChange(next[key], v);
  for (const key of c.x ?? []) delete next[key];
  return next;
}

/** What changed from `was` to `now` (none: `null`). */
export function newsOf(was: Pieces, now: Pieces): FeedNews | null {
  const pieces: Record<string, Change> = {};
  for (const [name, v] of now) {
    const c: Change | null = was.has(name) ? changeOf(was.get(name), v) : [v];
    if (c) pieces[name] = c;
  }
  const gone = [...was.keys()].filter((name) => !now.has(name));
  if (!gone.length && !Object.keys(pieces).length) return null;
  return gone.length ? { pieces, gone } : { pieces };
}

/** The pieces with news in them. */
export function withNews(had: Pieces, news: FeedNews): Map<string, unknown> {
  const out = new Map(news.open ? [] : had);
  for (const [name, c] of Object.entries(news.pieces)) out.set(name, withChange(out.get(name), c));
  for (const name of news.gone ?? []) out.delete(name);
  return out;
}

// ---------------------------------------------------------------- As text

/** What JSON has no way to say: marked, and put back on the other side. */
const MARK = '$feed';
const ROUND = 10_000;

/** News as text: numbers to four places, and what JSON would drop kept. */
export const feedText = (news: FeedNews): string =>
  JSON.stringify(news, function (this: unknown, _key, v: unknown) {
    if (typeof v === 'number') {
      if (Number.isInteger(v)) return v;
      if (Number.isFinite(v)) return Math.round(v * ROUND) / ROUND;
      return { [MARK]: Number.isNaN(v) ? 'nan' : v > 0 ? 'inf' : '-inf' };
    }
    if (v === undefined && Array.isArray(this)) return { [MARK]: 'none' };
    if (v instanceof Set) return { [MARK]: 'set', of: [...v] };
    if (v instanceof Map) return { [MARK]: 'map', of: [...v] };
    if (ArrayBuffer.isView(v) && !(v instanceof DataView))
      return { [MARK]: v.constructor.name, of: Array.from(v as unknown as ArrayLike<number>) };
    return v;
  });

const ARRAYS: Readonly<Record<string, new (of: number[]) => unknown>> = {
  Uint8Array,
  Uint8ClampedArray,
  Int8Array,
  Uint16Array,
  Int16Array,
  Uint32Array,
  Int32Array,
  Float32Array,
  Float64Array,
};

/** The news a text says, or null if it isn't any. */
export function readFeed(text: string): FeedNews | null {
  try {
    const news = JSON.parse(text, (_key, v: unknown) => {
      if (!isPlain(v) || typeof v[MARK] !== 'string') return v;
      const of = v.of as unknown[];
      switch (v[MARK]) {
        case 'nan':
          return NaN;
        case 'inf':
          return Infinity;
        case '-inf':
          return -Infinity;
        case 'none':
          // (JSON.parse leaves a hole for undefined: reading it gives undefined, as it was.)
          return undefined;
        case 'set':
          return new Set(of);
        case 'map':
          return new Map(of as [unknown, unknown][]);
        default: {
          const Of = ARRAYS[v[MARK]];
          return Of ? new Of(of as number[]) : null;
        }
      }
    }) as unknown;
    return isPlain(news) && isPlain(news.pieces) ? (news as unknown as FeedNews) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------- Over a link, in parts

/** A `practiceFeed` message: part `i` of `of` of the `n`th news of a run. */
export interface FeedPart {
  run: number;
  n: number;
  i: number;
  of: number;
  part: string;
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

export function parseFeedPart(v: unknown): FeedPart | null {
  if (!isPlain(v)) return null;
  const { run, n, i, of, part } = v;
  return isCount(run) && isCount(n) && isCount(i) && isCount(of) && typeof part === 'string'
    ? { run, n, i, of, part }
    : null;
}

// ------------------------------------------------- The practicing device's

export interface FeedOut {
  /** A piece of what's on the screen, as it is now. */
  put(name: string, value: unknown): void;
  /** That piece isn't on the screen any more. */
  drop(name: string): void;
  /** What to send now: only what changed, or all of it. Nothing when nothing did. */
  tell(all: boolean): FeedPart[];
}

/** One run's feed: made as its practice opens, and kept up whether or not anyone's watching. */
export function createFeedOut(run: number, open: FeedOpen): FeedOut {
  const now = new Map<string, unknown>();
  let told = new Map<string, unknown>();
  let n = 0;
  return {
    put: (name, value) => void now.set(name, value),
    drop: (name) => void now.delete(name),
    tell(all) {
      // Its screen is gone: whoever watches keeps the last of it until they're sent back.
      if (!now.size) return [];
      const news: FeedNews | null = all
        ? { open, pieces: Object.fromEntries([...now].map(([name, v]) => [name, [v]])) }
        : newsOf(told, now);
      if (!news) return [];
      told = new Map(now);
      const text = feedText(news);
      const size = BALANCE.online.partChars;
      const of = Math.max(1, Math.ceil(text.length / size));
      const parts = Array.from({ length: of }, (_, i) => ({
        run,
        n,
        i,
        of,
        part: text.slice(i * size, (i + 1) * size),
      }));
      n += 1;
      return parts;
    },
  };
}

// --------------------------------------------------- The watching device's

export interface FeedIn {
  /** The run that's up, once all of it has come. */
  run(): { run: number; open: FeedOpen } | null;
  get(name: string): unknown;
  subscribe(fn: () => void): () => void;
  hear(part: FeedPart): void;
  /** It has nothing yet, or missed some: it needs all of it. */
  behind(): boolean;
}

export function createFeedIn(): FeedIn {
  let up: { run: number; open: FeedOpen } | null = null;
  let pieces = new Map<string, unknown>();
  let last = -1;
  let behind = true;
  let parts: FeedPart[] = [];
  const fns = new Set<() => void>();
  return {
    run: () => up,
    get: (name) => pieces.get(name),
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
    behind: () => behind,
    hear(part) {
      parts =
        part.i === 0
          ? [part]
          : parts.length === part.i && parts[0]!.run === part.run && parts[0]!.n === part.n
            ? [...parts, part]
            : [];
      if (part.i > 0 && !parts.length) behind = true;
      if (!parts.length || parts.length < part.of) return;
      const news = readFeed(parts.map((p) => p.part).join(''));
      parts = [];
      if (!news) {
        behind = true;
        return;
      }
      if (news.open) {
        up = up?.run === part.run ? up : { run: part.run, open: news.open };
      } else if (behind || up?.run !== part.run || part.n !== last + 1) {
        // Some of it never came: this alone isn't what they see.
        behind = true;
        return;
      }
      last = part.n;
      behind = false;
      pieces = withNews(pieces, news);
      for (const fn of [...fns]) fn();
    },
  };
}
