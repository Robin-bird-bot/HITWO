/**
 * Making a Sort Resource table (89-co-op-games.md, section 3.6): Wyatt's
 * prototype's maker (`srGenerate` in
 * docs/mockups/dec24/coop-prototype/src/sort.js), on the game's own seeded
 * randomness. Pure, and the same on every device: nothing here depends on
 * how a browser sorts or rounds.
 *
 * - A bin's note never goes to its owner, and a fact never goes to the same
 *   player as the bin note it leads to. So nobody can sort anything alone.
 * - Every item has exactly one answer, and every tool in play matters.
 * - A table that comes out short of any of that isn't used: the next seed is.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, pick, roll, seedRng, shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Tier } from '../../types';
import {
  ADDED,
  binLabel,
  binText,
  DESCRIPTIONS,
  KINDS,
  MARKS,
  NATURE_NOUN,
  NATURES,
  PLURAL,
  PROPERTIES,
  SAFE_FOR,
  THING_COLORS,
  TOOL_WORDS,
  TOOLS,
  upperFirst,
  USELESS,
  type Kind,
  type Mark,
  type Nature,
  type ThingColor,
  type Tool,
} from './words';

const SR = BALANCE.coopGames.sortResource;

/** What a note says about some things. */
export interface Cond {
  kind?: Kind;
  color?: ThingColor;
  mark?: Mark;
  /** "Other mushrooms": not this color or marking. */
  not?: { color: ThingColor } | { mark: Mark };
  tool?: { t: Tool; v: boolean };
  /** "Things that are ever purple": purple already, or once the pipette's on them. */
  ever?: ThingColor;
}

export type Line = {
  id: number;
  /** The place whose notes it's in. */
  owner: number;
  text: string;
  /** The radio said otherwise: crossed out. */
  crossed?: true;
} & (
  | { type: 'bin'; key: string; bin: string }
  | { type: 'fact'; cond: Cond; key: string }
  | { type: 'is'; cond: Cond; a: Nature; radio?: true }
  | { type: 'adds'; cond: Cond; b: string }
  | { type: 'makes'; a: Nature; b: string; key: string }
  | { type: 'useless' }
);
type LineKind = Line extends infer L ? (L extends Line ? Omit<L, 'id' | 'owner'> : never) : never;

export interface Thing {
  id: number;
  kind: Kind;
  color: ThingColor;
  mark: Mark;
  /** What each tool finds: it changes color, has bugs, glows, is heavy. */
  shows: Readonly<Record<Tool, boolean>>;
  /** Where it lies on the table: 0 to 1 each way, the same on every screen. */
  x: number;
  y: number;
  /** The bin it goes in, and the notes that say so. */
  bin: string;
  why: readonly number[];
}

export interface Bin {
  label: string;
  owner: number;
}

export interface Table {
  tier: Tier;
  players: number;
  bins: readonly Bin[];
  lines: readonly Line[];
  /** Each player's notes: line ids, in the order they're written. */
  notes: readonly (readonly number[])[];
  /** Each player's tools. */
  hands: readonly (readonly Tool[])[];
  /** Every tool anyone has. */
  tools: readonly Tool[];
  things: readonly Thing[];
}

type Raw = Pick<Thing, 'kind' | 'color' | 'mark' | 'shows'>;

export function matches(it: Raw, c: Cond): boolean {
  if (c.kind && it.kind !== c.kind) return false;
  if (c.color && it.color !== c.color) return false;
  if (c.mark && it.mark !== c.mark) return false;
  if (c.not && ('color' in c.not ? it.color === c.not.color : it.mark === c.not.mark)) return false;
  if (c.tool && it.shows[c.tool.t] !== c.tool.v) return false;
  return !c.ever || it.color === c.ever || it.shows.pipette;
}

function condText(c: Cond): string {
  if (c.ever) return `things that are ever ${c.ever}`;
  const adjectives = [c.mark, c.color].filter(Boolean).join(' ');
  const noun = c.kind ? PLURAL[c.kind] : 'things';
  const base = c.not ? `other ${noun}` : adjectives ? `${adjectives} ${noun}` : noun;
  if (!c.tool) return base;
  const words = TOOL_WORDS[c.tool.t];
  return `${base} ${c.tool.v ? words.yes : words.no}`;
}

/** Whether these notes chain in four steps (Tiers IV and V), or two. */
const fourSteps = (lines: readonly Line[]): boolean => lines.some((l) => l.type === 'is');

/**
 * The table's width and height at its smallest, beside the rack: on a
 * computer and on a phone (`sortLayout.ts`, less half a thing on each side).
 */
export const TABLE_SIZES = [
  [260, 68],
  [107, 135],
] as const;
const SPREAD_TRIES = 100;

/** The bin a thing goes in, from the notes alone, and the notes that say so. */
export function solve(it: Raw, lines: readonly Line[]): { bin: string | null; why: number[] } {
  const live = lines.filter((l) => !l.crossed);
  const why: number[] = [];
  const read = <L extends Line>(l: L | undefined): L | undefined => {
    if (l) why.push(l.id);
    return l;
  };
  const binFor = (key: string) =>
    read(live.find((l): l is Line & { type: 'bin' } => l.type === 'bin' && l.key === key));
  if (!fourSteps(lines)) {
    const fact = read(
      live.find((l): l is Line & { type: 'fact' } => l.type === 'fact' && matches(it, l.cond)),
    );
    return { bin: (fact && binFor(fact.key)?.bin) ?? null, why };
  }
  const is = read(
    live.find((l): l is Line & { type: 'is' } => l.type === 'is' && matches(it, l.cond)),
  );
  const adds = read(
    live.find((l): l is Line & { type: 'adds' } => l.type === 'adds' && matches(it, l.cond)),
  );
  const b = adds?.b ?? NOTHING;
  const makes = read(
    live.find(
      (l): l is Line & { type: 'makes' } => l.type === 'makes' && l.a === is?.a && l.b === b,
    ),
  );
  return { bin: (makes && binFor(makes.key)?.bin) ?? null, why };
}

/** Nothing added: "Other poisons". */
const NOTHING = 'none';

/** Which tools each player holds (section 3.5). */
function dealTools(r: RngState, how: (typeof SR.tiers)[Tier]['tools'], players: number) {
  const order = shuffle(r, TOOLS);
  if (how === 'none') return { tools: [], hands: Array.from({ length: players }, () => []) };
  if (how === 'same')
    return { tools: [order[0]!], hands: Array.from({ length: players }, () => [order[0]!]) };
  const tools = how === 'each' ? order.slice(0, players) : order;
  return {
    tools,
    hands: Array.from({ length: players }, (_, p) => tools.filter((_, i) => i % players === p)),
  };
}

/** A bin's things: what gets them there. */
interface Group {
  bin: string;
  /** Two steps: each of these leads to it. */
  conds: Cond[];
  /** Four steps: what they are, and what's added. */
  a?: Nature;
  b?: string;
}

/** Four steps: what each kind is, whole or in two halves by a tool. */
interface Natures {
  kinds: readonly Kind[];
  is: ReadonlyMap<Kind, Nature>;
  split: ReadonlyMap<Kind, { t: Tool; yes: Nature; no: Nature }>;
  colorAdds: ReadonlyMap<ThingColor, string>;
  toolAdds: { cond: Cond; b: string } | null;
}

/** One try. It may come out short: `isSound` says. */
export function tryTable(tier: Tier, players: number, seed: number): Table {
  const r = seedRng(seed);
  const T = SR.tiers[tier];
  const per = T.bins[players - 2]!;
  const count = per * players;
  const wanted = T.items + SR.perExtraPlayer.items * (players - 2);
  const colors = THING_COLORS.slice(0, T.colors);
  const marks = MARKS.slice(0, T.marks);
  const bins: Bin[] = Array.from({ length: players }, (_, owner) =>
    Array.from({ length: per }, (_, i) => ({ label: binLabel(owner, i), owner })),
  ).flat();
  const ownerOf = (label: string) => bins.find((b) => b.label === label)!.owner;
  const order = shuffle(r, bins).map((b) => b.label);
  const { tools, hands } = dealTools(r, T.tools, players);

  const written: (LineKind & { id: number; avoid?: number })[] = [];
  const write = (l: LineKind, avoid?: number): number => {
    const id = written.length;
    written.push({ ...l, id, ...(avoid === undefined ? {} : { avoid }) });
    return id;
  };
  const binNote = (key: string, bin: string, text: string) =>
    write({ type: 'bin', key, bin, text: `${text} go in ${binText(bin)}.` });

  // ── Two steps: what things are, then where those go ──
  let groups: Group[] = [];
  /** Every group gets a condition first; two halves of one kind never share a group. */
  const spread = (split: { cond: Cond; pair?: string }[]) => {
    const names = shuffle(r, PROPERTIES);
    const waiting = shuffle(r, split);
    const pairs = order.map(() => new Set<string>());
    groups = order.map((bin) => ({ bin, conds: [] }));
    const put = (i: number, x: { cond: Cond; pair?: string }) => {
      groups[i]!.conds.push(x.cond);
      if (x.pair) pairs[i]!.add(x.pair);
    };
    groups.forEach((_, i) => {
      if (waiting.length) put(i, waiting.shift()!);
    });
    for (const x of waiting) {
      const open = groups.map((_, i) => i).filter((i) => !x.pair || !pairs[i]!.has(x.pair));
      put(pick(r, open.length ? open : groups.map((_, i) => i)), x);
    }
    groups.forEach((g, i) => {
      if (!g.conds.length) return;
      const key = names[i]!;
      const bin = binNote(key, g.bin, `${upperFirst(key)} things`);
      for (const cond of g.conds)
        write({ type: 'fact', cond, key, text: `${upperFirst(condText(cond))} are ${key}.` }, bin);
    });
    groups = groups.filter((g) => g.conds.length);
  };
  const halves = (cond: Cond, t: Tool, pair: string) => [
    { cond: { ...cond, tool: { t, v: true } }, pair },
    { cond: { ...cond, tool: { t, v: false } }, pair },
  ];

  let natures: Natures | null = null;
  if (T.notes === 'plain') {
    // One way for the whole table: by kind, by color, or both at once.
    const ways: ('kind' | 'color' | 'both')[] = [];
    if (count <= KINDS.length) ways.push('kind');
    if (count <= colors.length) ways.push('color');
    if (!ways.length || roll(r, 0.25)) ways.push('both');
    if (count * marks.length < wanted && ways.length > 1 && ways.includes('both'))
      ways.splice(ways.indexOf('both'), 1);
    const way = pick(r, ways);
    const conds: Cond[] = (
      way === 'kind'
        ? shuffle(r, KINDS).map((kind): Cond => ({ kind }))
        : way === 'color'
          ? shuffle(r, colors).map((color): Cond => ({ color }))
          : shuffle(
              r,
              KINDS.flatMap((kind) => colors.map((color): Cond => ({ kind, color }))),
            )
    ).slice(0, count);
    // Tier II: the shared tool splits some of them.
    const t = tools[0];
    const splits = t
      ? shuffle(
          r,
          conds.map((_, i) => i).filter((i) => t !== 'pipette' || conds[i]!.color !== 'purple'),
        ).slice(0, SR.toolSplits)
      : [];
    spread(
      conds.flatMap((cond, i) => (t && splits.includes(i) ? halves(cond, t, `${i}`) : [{ cond }])),
    );
  } else if (T.notes === 'mixed') {
    // Kinds whole, or in two by a marking, a color or a tool. Every tool splits one.
    const split: { cond: Cond; pair?: string }[] = [];
    const left = [...tools];
    let more = Math.max(0, count - KINDS.length);
    for (const kind of shuffle(r, KINDS)) {
      if (split.length >= count + 2 && !left.length) break;
      if (!left.length && more <= 0 && !roll(r, 0.4)) {
        split.push({ cond: { kind } });
        continue;
      }
      more--;
      const t = left.shift();
      if (t) {
        split.push(...halves({ kind }, t, kind));
        continue;
      }
      const by = roll(r, 0.5) ? { mark: pick(r, marks.slice(1)) } : { color: pick(r, colors) };
      split.push({ cond: { kind, ...by }, pair: kind }, { cond: { kind, not: by }, pair: kind });
    }
    spread(split);
  } else {
    // ── Four steps: a kind's nature, what its color or a tool adds, who that's safe for, the bin ──
    const [na, nb] = SR.fourSteps[count as keyof typeof SR.fourSteps];
    const as = shuffle(r, NATURES).slice(0, na);
    const bs = [...shuffle(r, ADDED).slice(0, nb - 1), NOTHING];
    const kinds = shuffle(r, KINDS).slice(0, Math.max(na, 4));
    const left = [...tools];
    // One thing that's added comes from a tool.
    let toolAdds: Natures['toolAdds'] = null;
    const first = left.shift();
    if (first)
      toolAdds = {
        cond:
          first === 'pipette' && roll(r, 0.6)
            ? { ever: 'purple' }
            : { tool: { t: first, v: true } },
        b: bs[0]!,
      };
    const own = bs.filter((b) => b !== NOTHING && b !== toolAdds?.b);
    const cs = shuffle(
      r,
      colors.filter((c) => !(toolAdds?.cond.ever && c === toolAdds.cond.ever)),
    );
    const colorAdds = new Map<ThingColor, string>();
    own.forEach((b, i) => colorAdds.set(cs[i]!, b));
    const spare = cs.filter((c) => !colorAdds.has(c));
    if (spare.length > 3 && roll(r, 0.5) && own.length) colorAdds.set(spare.at(-1)!, own[0]!);
    // Kinds are one thing each, or two, by one of the other tools.
    const is = new Map(kinds.map((k, i) => [k, i < na ? as[i]! : pick(r, as)]));
    const split = new Map<Kind, { t: Tool; yes: Nature; no: Nature }>();
    for (const k of shuffle(r, kinds)) {
      const t = left.shift();
      if (!t) break;
      const mine = is.get(k)!;
      const other = pick(
        r,
        as.filter((a) => a !== mine),
      );
      split.set(k, roll(r, 0.5) ? { t, yes: other, no: mine } : { t, yes: mine, no: other });
    }
    const safe = DESCRIPTIONS.slice(0, Math.max(SAFE_FOR, count));
    const keys = shuffle(r, safe);
    groups = as.flatMap((a, i) => bs.map((b, j) => ({ bin: order[i * nb + j]!, conds: [], a, b })));
    natures = { kinds, is, split, colorAdds, toolAdds };
    for (const kind of kinds) {
      const s = split.get(kind);
      const note = (cond: Cond, a: Nature) =>
        write({ type: 'is', cond, a, text: `${upperFirst(condText(cond))} are ${a}.` });
      if (!s) note({ kind }, is.get(kind)!);
      else {
        note({ kind, tool: { t: s.t, v: true } }, s.yes);
        note({ kind, tool: { t: s.t, v: false } }, s.no);
      }
    }
    const adds = (cond: Cond, b: string) =>
      write({ type: 'adds', cond, b, text: `${upperFirst(condText(cond))} are ${b}.` });
    for (const [color, b] of colorAdds) adds({ color }, b);
    if (toolAdds) adds(toolAdds.cond, toolAdds.b);
    groups.forEach((g, i) => {
      const key = keys[i]!;
      const bin = binNote(key, g.bin, `Things ${key}`);
      const who = g.b === NOTHING ? 'Other' : upperFirst(g.b!);
      write(
        {
          type: 'makes',
          a: g.a!,
          b: g.b!,
          key,
          text: `${who} ${NATURE_NOUN[g.a!]} are ${key}.`,
        },
        bin,
      );
    });
  }

  // ── True, and no help ──
  const used = new Set(
    natures ? natures.kinds : groups.flatMap((g) => g.conds.flatMap((c) => c.kind ?? [])),
  );
  for (let i = 0; i < T.useless * players; i++) {
    const spare = KINDS.filter((k) => !used.has(k));
    const word = pick(r, USELESS);
    const who =
      spare.length && roll(r, 0.5)
        ? PLURAL[pick(r, spare)]
        : `${pick(r, marks)} ${PLURAL[pick(r, KINDS)]}`;
    const text = `${upperFirst(who)} are ${word}.`;
    if (!written.some((l) => l.text === text)) write({ type: 'useless', text });
  }

  // ── The things ──
  const things: Raw[] = [];
  /** Hidden results are random unless a note fixes one. Purple things never change color. */
  const showsFor = (color: ThingColor, fixed: readonly { t: Tool; v: boolean }[]) => {
    const shows = Object.fromEntries(TOOLS.map((t) => [t, roll(r, 0.5)])) as Record<Tool, boolean>;
    for (const f of fixed) shows[f.t] = f.v;
    if (color !== 'purple') return shows;
    if (fixed.some((f) => f.t === 'pipette' && f.v)) return null;
    return { ...shows, pipette: false };
  };
  /** A kind that's two things, and which of them. A kind that's one has no `v`. */
  interface Half {
    kind: Kind;
    v?: boolean;
  }
  /** Something for a group: by one of its conditions, or by what it is and what's added. */
  const something = (g: Group, cond?: Cond, half?: Half): Raw | null => {
    const fixed: { t: Tool; v: boolean }[] = [];
    if (!natures) {
      const c = cond ?? pick(r, g.conds);
      const not = c.not ?? {};
      const kind = c.kind ?? pick(r, KINDS);
      const color =
        c.color ??
        pick(
          r,
          colors.filter((x) => !('color' in not) || x !== not.color),
        );
      const mark =
        c.mark ??
        pick(
          r,
          marks.filter((x) => !('mark' in not) || x !== not.mark),
        );
      if (c.tool) fixed.push(c.tool);
      const shows = showsFor(color, fixed);
      return shows && { kind, color, mark, shows };
    }
    const { kinds, is, split, colorAdds, toolAdds } = natures;
    const from = kinds
      .flatMap((kind): { kind: Kind; half?: { t: Tool; v: boolean } }[] => {
        const s = split.get(kind);
        if (!s) return is.get(kind) === g.a ? [{ kind }] : [];
        return [
          ...(s.yes === g.a ? [{ kind, half: { t: s.t, v: true } }] : []),
          ...(s.no === g.a ? [{ kind, half: { t: s.t, v: false } }] : []),
        ];
      })
      .filter((x) => !half || (x.kind === half.kind && x.half?.v === half.v));
    if (!from.length) return null;
    const src = pick(r, from);
    if (src.half) fixed.push(src.half);
    const ever = toolAdds?.cond.ever;
    const byTool = toolAdds?.b === g.b;
    let open = colors.filter((c) =>
      byTool || g.b === NOTHING ? !colorAdds.has(c) : colorAdds.get(c) === g.b,
    );
    if (toolAdds?.cond.tool) fixed.push({ t: toolAdds.cond.tool.t, v: byTool });
    let purple = false;
    if (ever) {
      // Ever purple: purple already, or it turns purple. Anything else does neither.
      purple = byTool && open.includes(ever) && roll(r, 0.4);
      open = open.filter((c) => c !== ever);
      if (!purple) fixed.push({ t: 'pipette', v: byTool });
    }
    if (!purple && !open.length) return null;
    const color = purple ? ever! : pick(r, open);
    const shows = showsFor(color, fixed);
    return shows && { kind: src.kind, color, mark: pick(r, marks), shows };
  };
  /** Two may look the same only when a tool in play tells them apart. */
  const same = (a: Raw, b: Raw) =>
    a.kind === b.kind &&
    a.color === b.color &&
    a.mark === b.mark &&
    tools.every((t) => a.shows[t] === b.shows[t]);
  const make = (x: Wanted): Raw | null => {
    for (let i = 0; i < 80; i++) {
      const it = something(x.g, x.cond, x.half);
      if (it && !things.some((o) => same(o, it))) return it;
    }
    return null;
  };
  interface Wanted {
    g: Group;
    cond?: Cond;
    half?: Half;
  }
  // Every condition gets something first (at Tiers IV and V, both halves of a split kind too).
  const each: Wanted[] = natures
    ? groups.map((g) => ({ g }))
    : groups.flatMap((g) => g.conds.map((cond) => ({ g, cond })));
  const both: Wanted[] = [...(natures?.split ?? [])].flatMap(([kind, s]) =>
    [true, false].map((v) => ({
      g: pick(
        r,
        groups.filter((g) => g.a === (v ? s.yes : s.no)),
      ),
      half: { kind, v },
    })),
  );
  // Tier V: the radio needs something to change.
  const whole = T.radio && natures ? natures.kinds.filter((k) => !natures.split.has(k)) : [];
  const change: Wanted[] = Array.from({ length: whole.length && SR.radioThings }, () => {
    const kind = pick(r, whole);
    return {
      g: pick(
        r,
        groups.filter((g) => g.a === natures!.is.get(kind)),
      ),
      half: { kind },
    };
  });
  const first = [...shuffle(r, [...both, ...change]), ...shuffle(r, each)];
  for (let i = 0; things.length < wanted && i < wanted * 8; i++) {
    const it = make(first[i] ?? pick(r, each));
    if (it) things.push(it);
  }

  // ── Who has which note ──
  const notes: number[][] = Array.from({ length: players }, () => []);
  const all = notes.map((_, p) => p);
  const give = (id: number, to: readonly number[]) => {
    const fewest = Math.min(...to.map((p) => notes[p]!.length));
    notes[
      pick(
        r,
        to.filter((p) => notes[p]!.length === fewest),
      )
    ]!.push(id);
  };
  const holder = (id: number) => notes.findIndex((n) => n.includes(id));
  for (const l of shuffle(r, written))
    if (l.type === 'bin')
      give(
        l.id,
        all.filter((p) => p !== ownerOf(l.bin)),
      );
  for (const l of shuffle(r, written))
    if (l.type !== 'bin')
      give(l.id, l.avoid === undefined ? all : all.filter((p) => p !== holder(l.avoid!)));
  const lines = written.map((w) => {
    const l = { ...w, owner: holder(w.id) };
    delete l.avoid;
    return l as Line;
  });
  // The easy tiers list the facts first.
  const written2 = notes.map((n) => {
    const mixed = shuffle(r, n);
    const last = (id: number) => (T.factsFirst && lines[id]!.type === 'bin' ? 1 : 0);
    return [...mixed.filter((id) => !last(id)), ...mixed.filter(last)];
  });

  return {
    tier,
    players,
    bins,
    lines,
    notes: written2,
    hands,
    tools,
    things: things.map((it, id) => {
      const { bin, why } = solve(it, lines);
      return { ...it, x: 0.5, y: 0.5, id, bin: bin ?? '', why };
    }),
  };
}

/** What's wrong with a table, or null: every rule in section 3.6. */
export function flaw(t: Table): string | null {
  const T = SR.tiers[t.tier];
  const owner = (label: string) => t.bins.find((b) => b.label === label)?.owner;
  if (t.things.length < T.items + SR.perExtraPlayer.items * (t.players - 2)) return 'short';
  if (t.lines.some((l) => l.type === 'bin' && l.owner === owner(l.bin))) return 'own bin note';
  for (const it of t.things) {
    if (!it.bin) return 'no bin';
    const how = (type: Line['type']) =>
      t.lines.filter((l) => l.type === type && 'cond' in l && matches(it, l.cond)).length;
    if (fourSteps(t.lines) ? how('is') !== 1 || how('adds') > 1 : how('fact') !== 1)
      return 'two answers';
    if (it.color === 'purple' && it.shows.pipette) return 'purple changes';
    if (it.why.every((id) => t.lines[id]!.owner === owner(it.bin))) return 'sorted alone';
  }
  const uses = (l: Line, tool: Tool) =>
    'cond' in l && (l.cond.tool?.t === tool || (!!l.cond.ever && tool === 'pipette'));
  for (const tool of t.tools)
    if (!t.things.some((it) => it.why.some((id) => uses(t.lines[id]!, tool)))) return 'idle tool';
  if (T.radio) {
    const whole = t.lines.flatMap((l) => (l.type === 'is' && !l.cond.tool ? [l.cond.kind] : []));
    if (t.things.filter((it) => whole.includes(it.kind)).length < SR.radioThings) return 'no radio';
  }
  return null;
}

/** Whether a thing's bin can only be known with this tool. */
export const needsTool = (t: Table, it: Thing, tool: Tool): boolean =>
  it.why.some((id) => {
    const l = t.lines[id]!;
    if (!('cond' in l)) return false;
    return l.cond.tool?.t === tool || (!!l.cond.ever && tool === 'pipette');
  });

/** Where things lie: each as far from the others as a few tries find, on a computer and a phone. */
function lay(things: number, seed: number): { x: number; y: number }[] {
  const r = seedRng(seed);
  const at: { x: number; y: number }[] = [];
  for (let i = 0; i < things; i++) {
    let best = { x: 0.5, y: 0.5 };
    let far = -1;
    for (let k = 0; k < SPREAD_TRIES; k++) {
      const p = { x: nextFloat(r), y: nextFloat(r) };
      let d = Infinity;
      for (const q of at)
        for (const [w, h] of TABLE_SIZES)
          d = Math.min(d, ((q.x - p.x) * w) ** 2 + ((q.y - p.y) * h) ** 2);
      if (d > far) [far, best] = [d, p];
    }
    at.push(best);
  }
  return at;
}

/** The table for a seed: the first with nothing wrong with it. */
export function makeTable(tier: Tier, players: number, seed: number): Table {
  let table = tryTable(tier, players, seed);
  for (let k = 1; k < SR.tries && flaw(table); k++)
    table = tryTable(tier, players, seed + k * 7919);
  const at = lay(table.things.length, seed + 1);
  return { ...table, things: table.things.map((it, i) => ({ ...it, ...at[i]! })) };
}
