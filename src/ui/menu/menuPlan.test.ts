/**
 * The menu's math (46-menu-and-trail-passes.md, section 10, tests 13–16 and
 * test 20's menu half).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { BIOME_IDS } from '../../content/biomes';
import { fitStage, windowOnStage } from '../stage/fitStage';
import {
  beatAt,
  camY,
  dealHikers,
  hikerAt,
  faceScale,
  introAt,
  introEnd,
  mapView,
  planHops,
  prepScene,
  SAME_VIEW,
  sceneAt,
  seededRandom,
  stillOnStage,
  throughView,
  tileOnStage,
  type MapMeta,
} from './menuPlan';

const M = BALANCE.ui.menu;
const STILLS = Object.values(
  import.meta.glob<MapMeta>('../../../public/assets/menu/maps/*.json', {
    eager: true,
    import: 'default',
  }),
);
const BEAT = M.beat;

describe('the stills', () => {
  it('ships one for every biome in BALANCE.ui.menu.stills, each with its tiles', () => {
    expect(M.stills).toEqual(BIOME_IDS);
    expect(STILLS.map((m) => m.biome).sort()).toEqual([...M.stills].sort());
    for (const m of STILLS) {
      expect(m.width).toBeGreaterThan(2000);
      expect(m.height).toBe(2713);
      expect(m.tiles.length).toBeGreaterThanOrEqual(10);
    }
  });

  it('loops through eleven of them on the title, never the Nightmare Lands (79, section 2.2)', () => {
    for (const id of M.maps) expect(M.stills, id).toContain(id);
    expect(new Set(M.maps).size).toBe(M.maps.length);
    expect(BIOME_IDS.filter((id) => !(M.maps as readonly string[]).includes(id))).toEqual([
      'nightmareLands',
    ]);
  });
});

describe('46 test 13: the map always covers the stage (no table shows)', () => {
  it('for each still, at every moment of its scene', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      expect(scene.s * meta.width).toBeCloseTo(2100);
      for (let u = 0; u <= scene.dur + 0.01; u += 0.25) {
        const y = camY(scene, u);
        expect(scene.tx, meta.biome).toBeLessThanOrEqual(0);
        expect(scene.tx + scene.s * meta.width, meta.biome).toBeGreaterThanOrEqual(1600);
        expect(y, meta.biome).toBeLessThanOrEqual(0);
        expect(y + scene.s * meta.height, meta.biome).toBeGreaterThanOrEqual(1000);
      }
      // The camera climbs from the trailhead to the top tile.
      expect(scene.y1).toBeGreaterThan(scene.y0);
      expect(camY(scene, 0)).toBe(scene.y0);
      expect(camY(scene, scene.dur)).toBeCloseTo(scene.y1);
    }
  });
});

describe('46 test 14: the hops', () => {
  it('are the same for a seed; every hop goes to a neighbor; none lands under the panel if another neighbor exists', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      for (const seed of [1, 7, 42, 1234]) {
        const hops = planHops(scene, seed);
        expect(planHops(scene, seed)).toEqual(hops);
        expect(hops).toHaveLength(3);
        for (const list of hops) {
          expect(list.length).toBeGreaterThan(3);
          for (const h of list) {
            expect(scene.neighbors[h.from]).toContain(h.to);
            const under = (k: number) => tileOnStage(scene, k, 0).x < M.panelX;
            if (under(h.to)) {
              expect(scene.neighbors[h.from]!.every(under), meta.biome).toBe(true);
            }
          }
        }
      }
      // Another seed plans differently.
      expect(planHops(scene, 2)).not.toEqual(planHops(scene, 3));
    }
  });

  it('each hiker is on screen at least 95% of a scene', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      for (const seed of [1, 7, 42]) {
        const hops = planHops(scene, seed);
        for (let j = 0; j < 3; j++) {
          let on = 0;
          let all = 0;
          for (let u = 0; u <= scene.dur; u += 0.1) {
            const p = hikerAt(scene, hops, j, u);
            const y = p.y - p.lift;
            all++;
            // On screen: the token's middle is on the stage.
            if (p.x >= 0 && p.x <= 1600 && y >= 0 && y <= 1000) on++;
          }
          expect(on / all, `${meta.biome} hiker ${j}`).toBeGreaterThanOrEqual(0.95);
        }
      }
    }
  });

  it('a hop arcs up 80 px, stretches in the air and squashes on landing', () => {
    const scene = prepScene(STILLS[0]!);
    const hops = planHops(scene, 5);
    const h = hops[0]![0]!;
    const mid = hikerAt(scene, hops, 0, h.at + M.hopTime / 2);
    expect(mid.lift).toBeCloseTo(80);
    expect(faceScale(mid.squash)).toEqual([0.952, 1.056]);
    const landing = hikerAt(scene, hops, 0, h.at + M.hopTime + M.landSquash / 2);
    expect(landing.lift).toBe(0);
    expect(landing.squash).toBeCloseTo(1);
    // Before the first hop, everyone stands on the trailhead.
    const first = hikerAt(scene, hops, 1, 0);
    const head = tileOnStage(scene, scene.start, 0);
    expect(first).toMatchObject({ x: head.x - 26, y: head.y + 12, lift: 0 });
  });

  it('deals 3 hikers a scene, the favorite first, with no repeats until all have shown', () => {
    const pool = ['finn', 'gdog', 'wyatt', 'mom', 'ellie', 'cody', 'duke'];
    const scenes = dealHikers(pool, 'mom', 6, seededRandom(3));
    expect(scenes[0]).toContain('mom');
    expect(scenes.every((s) => s.length === 3 && new Set(s).size === 3)).toBe(true);
    // The first 7 dealt are all different.
    expect(new Set(scenes.flat().slice(0, 7)).size).toBe(7);
  });
});

describe('63 section 7: the map edge to edge', () => {
  /** The window on the stage, sideways (as MenuMap takes it). */
  const sides = (w: number, h: number) => {
    const box = windowOnStage(w, h, fitStage(w, h));
    return { left: Math.min(0, box.left), right: Math.max(1600, box.right), box };
  };
  const WINDOWS = {
    iPhone15: [852, 393],
    stage: [1600, 1000],
    hd: [1920, 1080],
    narrow43: [1024, 768],
    ultrawide: [3440, 1440],
  } as const;

  it('keeps today’s view where the window is the stage’s shape or narrower', () => {
    for (const [w, h] of [WINDOWS.stage, WINDOWS.narrow43, [1600, 1200], [390, 844]] as const) {
      for (const meta of STILLS) {
        expect(mapView(sides(w, h), stillOnStage(prepScene(meta)))).toEqual(SAME_VIEW);
      }
    }
  });

  it('on a wide window: the left edge meets the window’s, it grows just enough to reach the right, and covers top to bottom', () => {
    for (const [w, h] of [WINDOWS.iPhone15, WINDOWS.hd, WINDOWS.ultrawide, [2000, 1000]] as const) {
      const win = sides(w, h);
      for (const meta of STILLS) {
        const scene = prepScene(meta);
        const still = stillOnStage(scene);
        const v = mapView(win, still);
        const left = v.x + v.z * still.left;
        const right = v.x + v.z * (still.left + still.width);
        // A still sits on the stage's left edge, or a little past it (the Lava Lands, whose
        // trail is right of the middle): it slides left to the window's.
        expect(still.left, meta.biome).toBeLessThanOrEqual(0);
        expect(still.left, meta.biome).toBeGreaterThan(win.left);
        expect(left, meta.biome).toBeCloseTo(win.left, 6);
        expect(right, meta.biome).toBeGreaterThanOrEqual(win.right - 1e-6);
        // Never more than it needs: no growing if it reaches already, else exactly to the edge.
        if (v.z > 1) expect(right, meta.biome).toBeCloseTo(win.right, 6);
        else expect(still.width - (win.right - win.left), meta.biome).toBeGreaterThanOrEqual(0);
        // Top to bottom, at every moment of the climb.
        for (let u = 0; u <= scene.dur + 0.01; u += 0.5) {
          const y = camY(scene, u);
          expect(v.y + v.z * y, meta.biome).toBeLessThanOrEqual(win.box.top + 1e-6);
          expect(v.y + v.z * (y + scene.s * meta.height), meta.biome).toBeGreaterThanOrEqual(
            win.box.bottom - 1e-6,
          );
        }
      }
    }
  });

  it('grows about 3% on an iPhone 15 (852 × 393), and not at all on a 1920 × 1080 screen', () => {
    for (const meta of STILLS) {
      const still = stillOnStage(prepScene(meta));
      // Every still is 2100 stage px wide; the window is 852 / 0.393 ≈ 2168 of them.
      expect(still.width).toBeCloseTo(2100);
      const phone = mapView(sides(...WINDOWS.iPhone15), still);
      expect(phone.z).toBeGreaterThan(1.02);
      expect(phone.z).toBeLessThan(1.04);
      expect(phone.x + phone.z * still.left).toBeCloseTo(sides(...WINDOWS.iPhone15).left, 6);
      // 1920 × 1080: a 96 px bar each side (89 stage px), and 2100 is wide enough.
      const hd = mapView(sides(...WINDOWS.hd), still);
      expect(hd.z).toBe(1);
      expect(hd.x + still.left).toBeCloseTo(-96 / 1.08, 6);
      expect(hd.y).toBe(0);
    }
  });

  it('the hikers plan their hops through the view, so they keep out from under the panel and on the window', () => {
    const win = sides(...WINDOWS.iPhone15);
    // Hops onto a tile the panel really covers, though another neighbor was free.
    let withView = 0;
    let withoutView = 0;
    for (const meta of STILLS) {
      const scene = prepScene(meta);
      const v = mapView(win, stillOnStage(scene));
      const under = (k: number) => throughView(v, tileOnStage(scene, k, 0)).x < M.panelX;
      const avoidable = (h: { from: number; to: number }) =>
        under(h.to) && !scene.neighbors[h.from]!.every(under);
      for (const seed of [1, 7, 42]) {
        const hops = planHops(scene, seed, v);
        const all = hops.flat();
        const bad = all.filter(avoidable).length;
        // The panel's cost is a cost, not a wall: at most a few hops. On an iPhone 15 the Oregon
        // Coast has the most (over 200 seeds, 6.7% of its hops; Glacier Fields 4.7%), 3 of 34 here.
        expect(bad / all.length, meta.biome).toBeLessThanOrEqual(0.09);
        withView += bad;
        withoutView += planHops(scene, seed).flat().filter(avoidable).length;
        // And they stay on the window.
        for (let j = 0; j < 3; j++) {
          let on = 0;
          let all = 0;
          for (let u = 0; u <= scene.dur; u += 0.1) {
            const p = hikerAt(scene, hops, j, u);
            const at = throughView(v, { x: p.x, y: p.y - p.lift });
            all++;
            if (at.x >= win.left && at.x <= win.right && at.y >= 0 && at.y <= 1000) on++;
          }
          // Nearly always all of it; the rare worst (Glacier Fields, seed 7) is about 91%.
          expect(on / all, `${meta.biome} hiker ${j}`).toBeGreaterThanOrEqual(0.9);
        }
      }
    }
    // Planned as if the map hadn't moved, many more would land under it.
    expect(withView * 5).toBeLessThan(withoutView);
  });
});

describe('46 test 15: the scene timing', () => {
  it('lasts the climb plus the hold; the fade starts crossfade before the end; the tag switches at the midpoint', () => {
    const scenes = STILLS.map((m) => prepScene(m));
    const scene = scenes[0]!;
    expect(scene.dur).toBeCloseTo((scene.y1 - scene.y0) / M.scrollSpeed + M.holdAtTop);
    expect(scene.dur).toBeGreaterThan(15);
    expect(scene.dur).toBeLessThan(35);
    const durs = scenes.map((s) => s.dur);
    const d = durs[0]!;
    expect(sceneAt(d - M.crossfade - 0.01, durs)).toMatchObject({ i: 0, fade: 0, tag: 0 });
    const mid = sceneAt(d - M.crossfade / 2 + 0.01, durs);
    expect(mid.fade).toBeGreaterThan(0.5);
    expect(mid).toMatchObject({ i: 0, next: 1, tag: 1 });
    expect(sceneAt(d - M.crossfade / 2 - 0.01, durs).tag).toBe(0);
    // The next scene starts at its own trailhead, crossfade before the last one ends.
    const second = sceneAt(d - M.crossfade + 0.5, durs);
    expect(second.nextU).toBeCloseTo(0.5);
    expect(sceneAt(d + 0.01, durs)).toMatchObject({ i: 1, k: 1 });
    // It loops through the stills.
    const loop = durs.reduce((a, x) => a + x - M.crossfade, 0);
    expect(sceneAt(loop + M.crossfade + 0.5, durs)).toMatchObject({ i: 0, k: durs.length });
  });
});

describe('46 test 16: the intro on the song’s beat', () => {
  const at = (m: number) => introAt(m, BEAT, 6);
  it('matches the table at a few music times', () => {
    expect(beatAt(BEAT, 6)).toBeCloseTo(3.9, 2);
    expect(beatAt(BEAT, 7)).toBeCloseTo(4.51, 2);
    expect(beatAt(BEAT, 8)).toBeCloseTo(5.13, 2);
    const start = at(0);
    expect(start.shade).toBe(0);
    expect(start.title.show).toBe(false);
    expect(start.buttons.every((x) => x === -700)).toBe(true);
    expect(start.chipsY).toBe(-140);
    // The shade fades in from beat 4 over 2 s.
    expect(at(beatAt(BEAT, 4) + 1).shade).toBeCloseTo(0.5);
    // The title drops in at beat 6.
    expect(at(3.89).title.show).toBe(false);
    expect(at(beatAt(BEAT, 6)).title).toMatchObject({ show: true, y: -260 });
    expect(at(beatAt(BEAT, 6) + 0.5).title.y).toBeCloseTo(0);
    // The kicker writes on at 6.5; Woods flashes and the card pulses at 6.6.
    expect(at(beatAt(BEAT, 6.5) + 0.3).kicker).toBeCloseTo(0.5);
    const flash = at(beatAt(BEAT, 6.6) + 0.1);
    expect(flash.woods).toBe(true);
    expect(flash.title.scale).toBeCloseTo(1.04);
    expect(at(beatAt(BEAT, 6.6) + 0.7).woods).toBe(false);
    // The buttons, one every 0.06 s, each over 0.28 s: all in by about 5.09.
    const b = at(beatAt(BEAT, 7) + 0.1).buttons;
    expect(b[0]).toBeGreaterThan(-700);
    expect(b[0]).toBeGreaterThan(b[5]!);
    expect(at(5.1).buttons.every((x) => Math.abs(x) < 1)).toBe(true);
    // The chips drop in at beat 8.
    expect(at(beatAt(BEAT, 8)).chipsY).toBe(-140);
    expect(at(introEnd(BEAT)).chipsY).toBeCloseTo(0);
    expect(at(introEnd(BEAT)).done).toBe(true);
  });

  it('a skip gives the end state', () => {
    const skipped = introAt(1, BEAT, 6, true);
    expect(skipped).toEqual(at(30));
    expect(skipped.done).toBe(true);
  });
});

describe('46 test 20 (the menu): reduced motion', () => {
  it('no climb: each map sits on its trailhead view, the hikers stand, and the biome changes every 20 s with a plain crossfade', () => {
    for (const meta of STILLS) {
      const scene = prepScene(meta, { reduced: true });
      expect(scene.climb).toBe(0);
      expect(scene.dur).toBe(M.reducedMotionScene);
      expect(camY(scene, 15)).toBe(scene.y0);
      expect(planHops(scene, 1).every((l) => l.length === 0)).toBe(true);
      const head = tileOnStage(scene, scene.start, 0);
      expect(hikerAt(scene, planHops(scene, 1), 0, 12)).toMatchObject({ x: head.x, lift: 0 });
    }
    const durs = STILLS.map((m) => prepScene(m, { reduced: true }).dur);
    // A plain (linear) crossfade: halfway through it, halfway faded.
    expect(sceneAt(20 - M.crossfade / 2, durs, { reduced: true }).fade).toBeCloseTo(0.5);
    expect(sceneAt(20 - M.crossfade / 4, durs, { reduced: true }).fade).toBeCloseTo(0.75);
  });
});
