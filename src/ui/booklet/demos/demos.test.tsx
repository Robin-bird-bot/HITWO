/**
 * The booklet's demos (78-the-booklet.md, section 6; 81-booklet-second-edition.md,
 * sections 6, 7 and 11): each is built with its prompt, keeps its own game,
 * never touches the app's game store, the pass or saves, and its main tap
 * does what the real rules say.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import spec78 from '../../../../docs/design/78-the-booklet.md?raw';
import spec81 from '../../../../docs/design/81-booklet-second-edition.md?raw';
import { BALANCE } from '../../../config/balance';
import { injuryRaiseTo } from '../../../config/difficulty';
import { BOOK_PAGES } from '../../../content/booklet/pages';
import {
  applyAction,
  basicKey,
  CRAFT_TYPES,
  moveCost,
  type GameState,
  type LineKind,
} from '../../../engine';
import { autoPay } from '../../../engine/items/craft';
import { resourceCount } from '../../../engine/inventory';
import { weatherDaysLeft } from '../../../engine/weather';
import { memoryStorage } from '../../../store/test/memoryStorage';
import { withoutComments } from '../../../test/sourceText';
import { craftables } from '../../craft/bench';
import { DragContext, PointerStore, type DragApi } from '../../drag/drag';
import { mapDropOptions, portraitDrop } from '../../drag/dropRules';
import { MovePopover } from '../../game/MovePopover';
import { dragCostText, popupAction } from '../../game/movePlan';
import { packClick } from '../../game/packClick';
import { wheelActions } from '../../game/wheel';
import { setPanelCollapsed, usePanelCollapsed } from '../../panels/panelState';
import { WindowMemory } from '../../windows/windowMemory';
import { Trail } from './BookBoard';
import { BookWheel } from './BookWheel';
import {
  allWithWyatt,
  craftGame,
  craftReady,
  dayGame,
  debugOp,
  demoHiker,
  moveGame,
  packGame,
  scavengeGameWith,
  stationGame,
  TRAIL_LINES,
  TRAIL_TILES,
  TRAILCAM,
  trailcamNight,
  trailGame,
  trailSection,
  withOthers,
  withoutOthers,
  workingGame,
} from './demoState';
import { barLines, nightPoints } from './demoWords';
import { scoreCard } from './exampleHikes';
import { HEADING_DEMOS } from './index';
import {
  costsNow,
  dropOn,
  fedOp,
  hungryOp,
  MOVE_WHEEL,
  pickAction,
  popupFor,
  REST,
  tapTile,
  tapWyatt,
  targetsNow,
} from './moveFlow';

/** Spec 81, section 7's prompts: `**5 · Movement: \`move\` (redo).** "Drag Wyatt to a tile, or tap him."` */
const PROMPTS = new Map(
  [...spec78.matchAll(/^\| `(\w+)` \| [^|]+ \| `([^`]+)` \|/gm)].map(
    (m) => [m[1]!, m[2]!] as const,
  ),
);
for (const m of spec81.matchAll(/^\*\*\d+ · [^`\n]+: `(\w+)`[^\n"]*\*\* "([^"\n]+)"/gm)) {
  PROMPTS.set(m[1]!, m[2]!.replaceAll("'", '’'));
}

/** The demos' own sources, comments left out. */
const SOURCES = Object.entries(
  import.meta.glob(['./*.ts', './*.tsx', '!./*.test.*'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>,
).map(([file, text]) => [file, withoutComments(text)] as const);

/** The board's box on the screen, which only a browser can measure (null: as it is). */
const screen = vi.hoisted(() => ({
  box: null as { left: number; top: number; width: number; height: number } | null,
}));
vi.mock('../../app/fromScreen', async (real) => {
  const mod = await real<typeof import('../../app/fromScreen')>();
  return { ...mod, boxOf: (el: Element | null) => mod.boxOf(el) ?? screen.box };
});

afterEach(() => {
  vi.unstubAllGlobals();
  screen.box = null;
});

/** Wyatt standing at a line's near end, by day or at night. */
function atLine(kind: LineKind, night: boolean): { s: GameState; to: string } {
  let s = trailGame();
  if (night) s = debugOp(s, { kind: 'skipToPhase', phase: 'night' });
  const line = s.section.lines.find((l) => l.kind === kind)!;
  s = structuredClone(s);
  demoHiker(s, 'wyatt').tileId = line.a;
  return { s, to: line.b };
}

describe('81 §7: the demos built', () => {
  it('every page’s demo is built, none left for later', async () => {
    const { BOOK_DEMOS } = await import('./index');
    const pages = BOOK_PAGES.filter((p) => p.demo);
    expect(pages).toHaveLength(32);
    for (const p of pages) {
      expect(!!BOOK_DEMOS[p.demo!] || HEADING_DEMOS.includes(p.demo!), p.id).toBe(true);
    }
    // And none is built that no page shows.
    const shown = new Set(pages.map((p) => p.demo));
    for (const id of Object.keys(BOOK_DEMOS)) expect(shown.has(id as never), id).toBe(true);
  });

  it('every built demo has its prompt from spec 81, or spec 78’s', async () => {
    const { BOOK_DEMOS } = await import('./index');
    for (const [id, demo] of Object.entries(BOOK_DEMOS)) {
      expect(demo!.prompt, id).toBe(PROMPTS.get(id));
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

  it('a panel shrunk in a hike is whole in the booklet, and shrinking one there changes nothing', () => {
    const seen: boolean[] = [];
    const Probe = () => {
      const [shrunk, toggle] = usePanelCollapsed('day');
      seen.push(shrunk);
      toggle();
      return null;
    };
    const inBooklet = createElement(WindowMemory.Provider, { value: false }, createElement(Probe));
    setPanelCollapsed('day', true);
    renderToStaticMarkup(inBooklet);
    setPanelCollapsed('day', false);
    renderToStaticMarkup(inBooklet);
    renderToStaticMarkup(createElement(() => (seen.push(usePanelCollapsed('day')[0]), null)));
    expect(seen).toEqual([false, false, false]);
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
    let s = trailGame();
    for (const to of ['t-a', 't-c']) {
      s = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: to });
      s = debugOp(s, { kind: 'skipToPhase', phase: s.phase });
    }
    const sc = applyAction(scavengeGameWith(['forest', 'river']), {
      type: 'scavenge',
      hikerId: 'wyatt',
    });
    expect(sc.scavenge).toBeTruthy();
    debugOp(workingGame(), { kind: 'skipToPhase', phase: 'night' });

    expect(gameStore.getState()).toBe(before);
    expect(storage.writes.slice(writes)).toEqual([]);
    expect(JSON.stringify([...storage.data])).toBe(kept);
    expect(storage.getItem('hike-in-the-woods/check')).toBe('kept');
  });
});

describe('81 §6: the booklet’s trail', () => {
  it('seven tiles from a trailhead, a fork, one line of each kind; the checkpoint joins nothing', () => {
    const s = trailGame();
    expect(s.section.trailheadId).toBe('t-head');
    expect(TRAIL_TILES).toHaveLength(7);
    expect(new Set(s.section.lines.map((l) => l.kind))).toEqual(
      new Set(['normal', 'paved', 'steep', 'muddy', 'rough']),
    );
    expect(s.section.lines.filter((l) => l.a === 't-head' || l.b === 't-head')).toHaveLength(2);
    for (const id of TRAIL_TILES) expect(s.section.tiles[id], id).toBeDefined();
    const goal = s.section.checkpointId;
    expect(s.section.lines.some((l) => l.a === goal || l.b === goal)).toBe(false);
    // It's never drawn either.
    expect(Object.keys(trailSection(s).tiles).sort()).toEqual([...TRAIL_TILES].sort());
    for (const h of s.hikers) expect(h.tileId).toBe('t-head');
    // Quiet: moving only moves.
    for (const id of TRAIL_TILES) {
      if (id !== 't-head') expect(s.section.tiles[id]!.quiet, id).toBe(true);
    }
  });

  it('its weather lasts 1 to 3 days, as the Weather page says', () => {
    const left = weatherDaysLeft(trailGame().weather);
    expect(left).toBeGreaterThanOrEqual(1);
    expect(left).toBeLessThanOrEqual(3);
  });

  it('its land is asked for beside the hike’s own, never in its place', () => {
    const land = SOURCES.find(([f]) => f === './bookLand.ts')![1];
    expect(land).toMatch(/useSideLand\(/);
    for (const [file, text] of SOURCES) expect(text, file).not.toMatch(/\buseLand\(/);
  });

  it.each(TRAIL_LINES.map((l) => l.kind))(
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
    let s = trailGame();
    s = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: 't-a' });
    expect(demoHiker(s, 'wyatt').acted).toBe(true);
    s = debugOp(s, { kind: 'skipToPhase', phase: s.phase });
    expect(demoHiker(s, 'wyatt').acted).toBe(false);
    s = applyAction(s, { type: 'move', hikerId: 'wyatt', toTileId: 't-d' });
    expect(demoHiker(s, 'wyatt').tileId).toBe('t-d');
  });
});

describe('81 §7: what the main tap does', () => {
  it('How to Play: a hiker acts; when all have, the phase can end', () => {
    let s = dayGame();
    for (const h of s.hikers) s = debugOp(s, { kind: 'act', hikerId: h.id });
    expect(s.hikers.every((h) => h.acted)).toBe(true);
    s = applyAction(s, { type: 'endPhase' });
    expect(s.phase).toBe('afternoon');
    expect(s.hikers.every((h) => !h.acted)).toBe(true);
  });

  it('Bars: Appetite to 0 is one injury, by the engine’s rule, and lifts it back', () => {
    let s = trailGame();
    expect(barLines(s)).toEqual([{ name: 'Fine', text: '' }]);
    const lower = () => {
      s = debugOp(s, { kind: 'changeStat', hikerId: 'wyatt', stat: 'appetite', delta: -1 });
      return demoHiker(s, 'wyatt');
    };
    while (demoHiker(s, 'wyatt').stats.appetite > BALANCE.thresholds.hungry) lower();
    expect(barLines(s)[0]!.name).toBe('Hungry');
    while (demoHiker(s, 'wyatt').stats.appetite > 1) lower();
    expect(barLines(s)[0]!.name).toBe('Famished');
    const hurt = lower();
    expect(hurt.injuries).toBe(1);
    expect(hurt.stats.appetite).toBe(injuryRaiseTo(s));
  });

  it('a still piece can’t be pressed or tabbed to: the day bar’s − would shrink the hike’s', async () => {
    const { BOOK_DEMOS } = await import('./index');
    const html = renderToStaticMarkup(
      createElement(BOOK_DEMOS.day!.Demo, { phone: false, onLink: () => undefined }),
    );
    expect(html).toMatch(/data-still="true" inert=""/);
  });

  it('Morale: a night event is likelier to find a low hiker', () => {
    expect(nightPoints(10)).toBe(0);
    expect(nightPoints(5)).toBeGreaterThan(0);
    expect(nightPoints(2)).toBeGreaterThan(nightPoints(5));
  });

  it('Scavenge: the window opens on whatever nodes were picked', () => {
    for (const nodes of [['forest', 'river'], ['caps']] as const) {
      const s = scavengeGameWith([...nodes]);
      const tile = s.section.tiles[demoHiker(s, 'wyatt').tileId]!;
      expect(tile.nodes.map((n) => n.type)).toEqual([...nodes]);
      const open = applyAction(s, { type: 'scavenge', hikerId: 'wyatt' });
      expect(open.scavenge?.hikerId).toBe('wyatt');
    }
  });

  it.each(CRAFT_TYPES)('Crafting: a %s from its basic recipe, dealt, flipped and kept', (type) => {
    let s = craftReady(craftGame(), type);
    const wyatt = demoHiker(s, 'wyatt');
    const made = craftables(s, wyatt).find((c) => c.key === basicKey(type, 1))!;
    // Exactly what the bench asks for: every space paid, nothing left over.
    const slots = autoPay(s, wyatt, made.recipe).map((slot) => slot!);
    expect(slots.every(Boolean)).toBe(true);
    expect(slots).toHaveLength(resourceCount(wyatt));
    s = applyAction(s, { type: 'craft', hikerId: 'wyatt', itemType: type, tier: 1, slots });
    expect(s.crafting?.options).toHaveLength(9);
    expect(s.crafting?.flips).toBe(3);
    s = applyAction(s, { type: 'craftFlip', index: 4 });
    s = applyAction(s, { type: 'craftTake', index: 4 });
    expect(demoHiker(s, 'wyatt').inventory.bag).toHaveLength(1);
    // The next one is ready to go again.
    expect(demoHiker(craftReady(s, type), 'wyatt').acted).toBe(false);
  });

  it('Your Pack: put on, eat, give and drop all go through', () => {
    const s = packGame();
    const uid = (itemId: string) =>
      demoHiker(s, 'wyatt').inventory.bag.find((i) => i.itemId === itemId)!.uid;
    expect(packClick(s, demoHiker(s, 'wyatt'), uid('rainJacket')).kind).toBe('do');
    expect(packClick(s, demoHiker(s, 'wyatt'), uid('trailMix')).kind).toBe('do');
    expect(packClick(s, demoHiker(s, 'wyatt'), uid('tent')).kind).toBe('do');
    const drag = { kind: 'item', hikerId: 'wyatt', itemUid: uid('trailMix') } as const;
    expect(portraitDrop(s, drag, 'finn')?.kind).toBe('give');
    expect(mapDropOptions(s, drag).some((o) => o.kind === 'drop')).toBe(true);
  });

  it('Day and Night: each trailcam shows what that creature is known for', () => {
    for (const cam of TRAILCAM) {
      const { state, event } = trailcamNight(cam);
      expect(event.creatureId).toBe(cam.creatureId);
      expect(event.hits[0]?.outcomeId, cam.creatureId).toBe(cam.does);
      expect(event.hits.map((h) => h.hikerId)).toEqual(['mom']);
      // Wyatt keeps watch over his tile.
      expect(event.safe.map((x) => x.hikerId).sort()).toEqual(['ellie', 'finn', 'wyatt']);
      expect(state.hikers).toHaveLength(4);
    }
  });

  it('The Summit: a good hike scores an A, a rough one a C', async () => {
    const { BOOK_DEMOS } = await import('./index');
    const html = renderToStaticMarkup(
      createElement(BOOK_DEMOS.score!.Demo, { phone: false, onLink: () => undefined }),
    );
    expect(html).toContain('A GOOD HIKE');
    expect(scoreCard('good').overall).toBe('A');
    expect(scoreCard('rough').overall).toBe('C');
  });

  it('Ranger Stations: two items, a bundle and a blueprint, each affordable; one can be bought', () => {
    let s = stationGame();
    const st = s.station!;
    expect([st.items.length, st.bundles.length, st.blueprints.length]).toEqual([2, 1, 1]);
    for (const o of [...st.items, ...st.bundles, ...st.blueprints]) {
      expect(o.price, o.id).toBeLessThanOrEqual(s.caps);
    }
    const [first] = st.items;
    const caps = s.caps;
    s = applyAction(s, { type: 'buy', hikerId: 'wyatt', offerId: first!.id });
    expect(s.caps).toBe(caps - first!.price);
    expect(demoHiker(s, 'wyatt').inventory.bag.at(-1)?.itemId).toBe(first!.item!.itemId);
  });
});

describe('83 §1: Movement moves as a hike does', () => {
  const TILE = 't-a';
  const wyattOf = (s: GameState) => demoHiker(s, 'wyatt');
  const moveAllOf = (s: GameState) => wheelActions(s, wyattOf(s)).find((a) => a.id === 'moveAll')!;
  /** The demo's wheel, as `MoveDemo` draws it. */
  const wheelHtml = (s: GameState) =>
    renderToStaticMarkup(
      createElement(BookWheel, {
        actions: wheelActions(s, wyattOf(s)),
        at: { x: 0, y: 0 },
        night: s.phase === 'night',
        only: MOVE_WHEEL,
        onPick: () => undefined,
        onClose: () => undefined,
      }),
    );
  const buttons = (html: string) =>
    [...html.matchAll(/<button[^>]*aria-label="\d+\. ([^:"]+): ([^"]*)"/g)].map((m) => m[1]);

  it('a tap on Wyatt opens the wheel, with exactly Move and Move All; another closes it', () => {
    expect(tapWyatt(REST)).toEqual({ kind: 'wheel' });
    expect(tapWyatt({ kind: 'wheel' })).toEqual(REST);
    for (const s of [moveGame(), withOthers(moveGame())]) {
      expect(buttons(wheelHtml(s))).toEqual(['Move', 'Move all']);
      const night = debugOp(s, { kind: 'skipToPhase', phase: 'night' });
      expect(buttons(wheelHtml(night)).sort()).toEqual(['Move', 'Move all']);
    }
  });

  it('Move All is off alone, on with the others on his tile, and off again once they’re gone', () => {
    const alone = moveGame();
    expect(alone.hikers.map((h) => h.id)).toEqual(['wyatt']);
    expect(moveAllOf(alone)).toMatchObject({
      ready: false,
      text: 'Nobody else on this tile can come along.',
    });
    expect(wheelHtml(alone)).toContain('Nobody else on this tile can come along.');
    const all = withOthers(alone);
    expect(allWithWyatt(all)).toBe(true);
    expect(moveAllOf(all).ready).toBe(true);
    expect(moveAllOf(withoutOthers(all)).ready).toBe(false);
  });

  it('MOVE ALL brings them to wherever he is, those he left behind too', () => {
    let s = withOthers(moveGame());
    s = applyAction(s, popupAction(wyattOf(s), TILE, ['mom']));
    expect(allWithWyatt(s)).toBe(false);
    const spent = demoHiker(s, 'mom').stats.appetite;
    s = withOthers(s);
    expect(s.hikers.map((h) => h.tileId)).toEqual([TILE, TILE, TILE, TILE]);
    // Each as they were, not fresh ones.
    expect(demoHiker(s, 'mom').stats.appetite).toBe(spent);
  });

  it('after MOVE ALL, a drop’s pop-up lists Mom, Finn and Ellie, and GO moves all four', () => {
    const s = withOthers(moveGame());
    const popup = popupFor(s, dropOn(TILE));
    expect(popup.startWithAll).toBe(false);
    expect(popup.choices.map((c) => [c.hiker.name, c.reason])).toEqual([
      ['Mom', null],
      ['Finn', null],
      ['Ellie', null],
    ]);
    const html = renderToStaticMarkup(
      createElement(MovePopover, {
        ...popup,
        startWithAll: true,
        above: { x: 500, y: 500 },
        below: { x: 500, y: 600 },
        onGo: () => undefined,
        onCancel: () => undefined,
      }),
    );
    for (const name of ['Mom', 'Finn', 'Ellie']) expect(html).toContain(name);
    const bring = popup.choices.map((c) => c.hiker.id);
    expect(popup.previewFor(bring)?.rows).toHaveLength(4);
    const moved = applyAction(s, popupAction(wyattOf(s), TILE, bring));
    expect(moved.hikers.map((h) => h.tileId)).toEqual([TILE, TILE, TILE, TILE]);
    // A drop with nobody there is a plain move, and nobody is listed.
    const alone = popupFor(moveGame(), dropOn(TILE));
    expect(alone.choices).toEqual([]);
    expect(alone.previewFor(null)?.rows).toHaveLength(1);
  });

  it('Move and Move All light the tiles with their costs; a tap on one asks, with everyone after Move All', () => {
    const s = withOthers(moveGame());
    for (const id of MOVE_WHEEL) {
      const aim = pickAction(id);
      const open = targetsNow(s, aim).filter((t) => t.reason === null);
      expect(open.map((t) => t.tileId).sort()).toEqual(['t-a', 't-b']);
      const costs = costsNow(
        s,
        aim,
        open.map((t) => t.tileId),
      );
      // Move All: Wyatt pays for everyone who comes, as the pop-up says.
      expect(costs).toEqual(
        id === 'moveAll'
          ? { 't-a': '−4 Appetite', 't-b': '−3 Appetite' }
          : { 't-a': '−1 Appetite', 't-b': 'No cost' },
      );
      const asked = tapTile(aim, TILE);
      expect(asked).toEqual({ kind: 'ask', tile: TILE, all: id === 'moveAll' });
      expect(popupFor(s, asked).startWithAll).toBe(id === 'moveAll');
    }
    // With no wheel open, a tap is a plain move, and no costs show.
    expect(tapTile(REST, TILE)).toEqual({ kind: 'ask', tile: TILE, all: false });
    expect(costsNow(s, REST, [TILE])).toBeNull();
  });

  it('HUNGRY shuts Move All off with the game’s reason, and a plain Move still works', () => {
    const line = BALANCE.thresholds.hungry;
    const s = withOthers(moveGame());
    const was = wyattOf(s).stats.appetite;
    const hungry = debugOp(s, hungryOp());
    expect(wyattOf(hungry).stats.appetite).toBe(line);
    expect(moveAllOf(hungry)).toMatchObject({
      ready: false,
      text: `Hungry: can't move the group (Appetite ${line} or less).`,
    });
    expect(wheelActions(hungry, wyattOf(hungry)).find((a) => a.id === 'move')?.ready).toBe(true);
    const moved = applyAction(hungry, popupAction(wyattOf(hungry), TILE, null));
    expect(wyattOf(moved).tileId).toBe(TILE);
    // FED puts back what he had, or what he starts with if he walked himself hungry.
    expect(wyattOf(debugOp(hungry, fedOp(7))).stats.appetite).toBe(7);
    expect(wyattOf(debugOp(hungry, fedOp(null))).stats.appetite).toBe(was);
  });

  it('while he’s dragged, the board shows the hike’s arrow and the cost on the tile under him', () => {
    const s = moveGame();
    const pointer = new PointerStore();
    const board = (hover: string | null) => {
      const api: DragApi = {
        state: {
          payload: { kind: 'hiker', hikerId: 'wyatt' },
          hover: hover ? { id: 'bookMoveTile', arg: hover } : null,
        },
        pointer,
        begin: () => undefined,
        register: () => () => undefined,
        accepts: () => true,
        justDropped: () => false,
      };
      return renderToStaticMarkup(
        createElement(
          DragContext.Provider,
          { value: api },
          createElement(Trail, {
            state: s,
            hikers: s.hikers,
            selectedId: 'wyatt',
            view: { zoom: 0.8, tile: 't-d', dy: 95 },
            size: { w: 586, h: 430 },
            dragCost: (_, tile) => dragCostText(s, wyattOf(s), tile),
          }),
        ),
      );
    };
    // The page is drawn at half size, 100 px in from the left.
    screen.box = { left: 100, top: 0, width: 293, height: 215 };
    pointer.set({ x: 110, y: 10 });
    const near = board(null);
    expect(near).toContain('data-drag-arrow');
    expect(near).not.toContain('No cost');
    expect(board('t-b')).toContain('>No cost<');
    expect(board('t-a')).toContain('>−1 Appetite<');
    // It points at the pointer through the page's own scale: 40 px on the page is 100 on the map.
    const endOf = (html: string) => {
      const m = /<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/.exec(html)!;
      const [x1, y1, x2, y2] = m.slice(1).map(Number) as [number, number, number, number];
      const len = Math.hypot(x2 - x1, y2 - y1);
      // The head stops 24 short of the pointer.
      return { x: x2 + ((x2 - x1) / len) * 24, y: y2 + ((y2 - y1) / len) * 24 };
    };
    pointer.set({ x: 150, y: 10 });
    const far = endOf(board(null));
    const first = endOf(near);
    expect(far.x - first.x).toBeCloseTo((40 * (586 / 293)) / 0.8, 3);
    expect(far.y).toBeCloseTo(first.y, 3);
    // And nothing once he's let go.
    pointer.set(null);
    expect(board(null)).not.toContain('data-drag-arrow');
  });

  it('the demo is wired to them: token and portrait open the wheel, no hint arrows left', () => {
    const demo = SOURCES.find(([f]) => f === './MoveDemo.tsx')![1];
    expect(demo).toContain('onToken={openWheel}');
    expect(demo).toContain('<PartyFrame state={state} hikerId="wyatt" onSelect={openWheel} />');
    expect(demo).toContain('only={MOVE_WHEEL}');
    expect(demo).not.toMatch(/styles\.arrow|function Arrow/);
  });
});
