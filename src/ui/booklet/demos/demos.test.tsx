/**
 * The booklet's demos (78-the-booklet.md, section 6): the must-haves are
 * built with 6.1's prompts, each keeps its own game and never touches the
 * app's game store, the pass or saves, and the movement demo's lines cost
 * what the real move rules say.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import spec from '../../../../docs/design/78-the-booklet.md?raw';
import { BALANCE } from '../../../config/balance';
import { applyAction, moveCost, type GameState, type LineKind } from '../../../engine';
import { memoryStorage } from '../../../store/test/memoryStorage';
import { withoutComments } from '../../../test/sourceText';
import {
  debugOp,
  demoHiker,
  MOVE_LINES,
  MOVE_TILES,
  moveGame,
  scavengeGame,
  workingGame,
} from './demoState';

/** Section 6.1's must-haves for the first demos PR. */
const MUST_HAVE = [
  'move',
  'wheel',
  'tiles',
  'scavenge',
  'items',
  'challenge',
  'card',
  'classes',
  'levels',
  'builder',
  'settings',
] as const;

/** 6.1's table: each demo's prompt. */
const PROMPTS = new Map(
  [...spec.matchAll(/^\| `(\w+)` \| [^|]+ \| `([^`]+)` \|/gm)].map((m) => [m[1]!, m[2]!] as const),
);

/** The demos' own sources, comments left out. */
const SOURCES = Object.entries(
  import.meta.glob(['./*.ts', './*.tsx', '!./*.test.*'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>,
).map(([file, text]) => [file, withoutComments(text)] as const);

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Wyatt standing at a line's near end, by day or at night. */
function atLine(kind: LineKind, night: boolean): { s: GameState; to: string } {
  let s = moveGame();
  if (night) s = debugOp(s, { kind: 'skipToPhase', phase: 'night' });
  const line = s.section.lines.find((l) => l.kind === kind)!;
  s = structuredClone(s);
  demoHiker(s, 'wyatt').tileId = line.a;
  return { s, to: line.b };
}

describe('78 §6.1: the demos built', () => {
  it('every must-have is built, with its prompt from 6.1', async () => {
    const { BOOK_DEMOS } = await import('./index');
    for (const id of MUST_HAVE) {
      expect(BOOK_DEMOS[id], id).toBeDefined();
      expect(BOOK_DEMOS[id]!.prompt, id).toBe(PROMPTS.get(id));
    }
  });

  it('every built demo is one of 6.1’s, with its prompt', async () => {
    const { BOOK_DEMOS } = await import('./index');
    for (const [id, demo] of Object.entries(BOOK_DEMOS)) {
      expect(PROMPTS.get(id), id).toBe(demo!.prompt);
    }
  });
});

describe('78 §6: each demo keeps its own game', () => {
  it('no demo reads or writes storage, or reaches the game store or the pass store', () => {
    for (const [file, text] of SOURCES) {
      expect(text, file).not.toMatch(/localStorage|sessionStorage|passStore|gameStore\.|useGame\(/);
      expect(text, file).not.toMatch(/store\/autosave|store\/passStore|saveSlot|writePacks/);
    }
  });

  it('the app’s store module gives them only usePasses, to read the pass', () => {
    for (const [file, text] of SOURCES) {
      for (const m of text.matchAll(/import \{([^}]+)\} from '\.\.\/\.\.\/app\/gameStore'/g)) {
        expect(
          m[1]!.split(',').map((s) => s.trim()),
          file,
        ).toEqual(['usePasses']);
      }
    }
  });

  it('only the kit applies actions; the demos dispatch to their own game', () => {
    for (const [file, text] of SOURCES) {
      if (file === './kit.ts' || file === './demoState.ts') continue;
      expect(text, file).not.toMatch(/applyAction\(/);
    }
    const kit = SOURCES.find(([f]) => f === './kit.ts')![1];
    expect(kit).toMatch(/applyAction\(/);
    expect(kit).toMatch(/useState/);
  });

  it('rendering every demo, and playing their games, leaves storage and the game store alone', async () => {
    const storage = memoryStorage({ 'hike-in-the-woods/check': 'kept' });
    // Just enough of a browser window for the stores to load and use this storage.
    const quiet = () => undefined;
    vi.stubGlobal('window', {
      localStorage: storage,
      location: { search: '', hash: '' },
      addEventListener: quiet,
      removeEventListener: quiet,
      matchMedia: () => ({ matches: false, addEventListener: quiet, removeEventListener: quiet }),
      innerWidth: 1600,
      innerHeight: 1000,
      setTimeout,
      clearTimeout,
      // The crash breadcrumbs' timer never fires here.
      setInterval: () => 0,
      clearInterval: quiet,
    });
    vi.stubGlobal('document', {
      addEventListener: quiet,
      removeEventListener: quiet,
      visibilityState: 'visible',
      documentElement: { dataset: {}, style: {} },
    });
    vi.resetModules();
    const { gameStore } = await import('../../app/gameStore');
    const { BOOK_DEMOS } = await import('./index');
    const before = gameStore.getState();
    // Whatever the stores did as they loaded, before any demo.
    const writes = storage.writes.length;
    const kept = JSON.stringify([...storage.data]);

    for (const [id, demo] of Object.entries(BOOK_DEMOS)) {
      for (const phone of [false, true]) {
        const html = renderToStaticMarkup(
          createElement(demo!.Demo, { phone, onLink: () => undefined }),
        );
        expect(html.length, id).toBeGreaterThan(0);
      }
    }
    // The games the demos play, through the engine only.
    let s = moveGame();
    for (const to of ['m-a', 'm-c']) {
      s = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: to });
      s = debugOp(s, { kind: 'skipToPhase', phase: s.phase });
    }
    const sc = applyAction(scavengeGame(), { type: 'scavenge', hikerId: 'wyatt' });
    expect(sc.scavenge).toBeTruthy();
    debugOp(workingGame(), { kind: 'skipToPhase', phase: 'night' });

    expect(gameStore.getState()).toBe(before);
    expect(storage.writes.slice(writes)).toEqual([]);
    expect(JSON.stringify([...storage.data])).toBe(kept);
    expect(storage.getItem('hike-in-the-woods/check')).toBe('kept');
  });
});

describe('78 §6.1 `move`: the little trail', () => {
  it('six tiles from a trailhead, a fork, one line of each kind; the checkpoint joins nothing', () => {
    const s = moveGame();
    expect(s.section.trailheadId).toBe('m-head');
    expect(new Set(s.section.lines.map((l) => l.kind))).toEqual(
      new Set(['normal', 'paved', 'steep', 'muddy', 'rough']),
    );
    expect(s.section.lines.filter((l) => l.a === 'm-head' || l.b === 'm-head')).toHaveLength(2);
    for (const id of MOVE_TILES) expect(s.section.tiles[id], id).toBeDefined();
    const goal = s.section.checkpointId;
    expect(s.section.lines.some((l) => l.a === goal || l.b === goal)).toBe(false);
    for (const h of s.hikers) expect(h.tileId).toBe('m-head');
    // Quiet: moving only moves.
    for (const id of MOVE_TILES) expect(s.section.tiles[id]!.special ?? null, id).toBeNull();
  });

  it.each(MOVE_LINES.map((l) => l.kind))(
    '%s: Wyatt pays the line’s cost by day, and 1 more Appetite at night',
    (kind) => {
      for (const night of [false, true]) {
        const { s, to } = atLine(kind, night);
        const cost = moveCost(s, 'wyatt', to)!;
        const extra = BALANCE.lines.extra[kind];
        expect(cost.appetite, `${kind} night=${night}`).toBe(
          BALANCE.lines.baseAppetite[kind] +
            (extra.appetite ?? 0) +
            (night ? BALANCE.night.moveExtraAppetite : 0),
        );
        expect(cost.energy ?? 0).toBe(extra.energy ?? 0);
        expect(cost.morale ?? 0).toBe(extra.morale ?? 0);
        const was = demoHiker(s, 'wyatt').stats;
        const after = demoHiker(
          applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: to }),
          'wyatt',
        );
        expect(after.tileId).toBe(to);
        expect(was.appetite - after.stats.appetite).toBe(cost.appetite);
        expect(was.energy - after.stats.energy).toBe(cost.energy ?? 0);
        expect(was.morale - after.stats.morale).toBe(cost.morale ?? 0);
      }
    },
  );

  it('after a move, skipping to the same phase lets him move again', () => {
    let s = moveGame();
    s = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: 'm-a' });
    expect(demoHiker(s, 'wyatt').acted).toBe(true);
    s = debugOp(s, { kind: 'skipToPhase', phase: s.phase });
    expect(demoHiker(s, 'wyatt').acted).toBe(false);
    s = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: 'm-d' });
    expect(demoHiker(s, 'wyatt').tileId).toBe('m-d');
  });
});

describe('78 §6.1 `scavenge`', () => {
  it('Wyatt stands on a tile with Forest and River nodes, and a scavenge opens the window', () => {
    const s = scavengeGame();
    const tile = s.section.tiles[demoHiker(s, 'wyatt').tileId]!;
    const kinds = tile.nodes.map((n) => n.type);
    expect(kinds).toContain('forest');
    expect(kinds).toContain('river');
    const open = applyAction(s, { type: 'scavenge', hikerId: 'wyatt' });
    expect(open.scavenge?.hikerId).toBe('wyatt');
  });
});
