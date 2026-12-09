// Throwaway (spec 57 mock-ups): the stations' pixel art over the real game.
// #debug-minigame?…&zzart=torn|dusty[&zzdark=0.2]
import type { Furniture, Plan } from './minigames/station/plan';

type Box = { x: number; y: number; w: number; h: number };
let sheet: HTMLImageElement | null = null;
let atlas: Record<string, Box> | null = null;
const urls = new Map<string, string>();
const floors = new WeakMap<Plan, string>();

function look(): 'torn' | 'dusty' | null {
  const m = /zzart=(torn|dusty)/.exec(location.hash);
  return m ? (m[1] as 'torn' | 'dusty') : null;
}
export function zzDark(): number | null {
  const m = /zzdark=([0-9.]+)/.exec(location.hash);
  return m ? Number(m[1]) : null;
}
function load() {
  if (sheet || !look()) return;
  const im = new Image();
  im.src = `${import.meta.env.BASE_URL}zzst/station-sprites.png`;
  im.onload = () => (sheet = im);
  void fetch(`${import.meta.env.BASE_URL}zzst/station-sprites.json`).then(async (r) => (atlas = await r.json()));
}
function draw(c: CanvasRenderingContext2D, name: string, x: number, y: number) {
  const b = atlas![name];
  if (!b) return;
  c.drawImage(sheet!, b.x, b.y, b.w, b.h, x, y, b.w, b.h);
}
function spriteUrl(name: string): string {
  const hit = urls.get(name);
  if (hit) return hit;
  const b = atlas![name]!;
  const cv = document.createElement('canvas');
  cv.width = b.w;
  cv.height = b.h;
  draw(cv.getContext('2d')!, name, 0, 0);
  const u = cv.toDataURL();
  urls.set(name, u);
  return u;
}
/** A little hash for picking variants. */
const hsh = (a: number, b: number, s = 7) => (((a * 73856093) ^ (b * 19349663) ^ (s * 83492791)) >>> 0) % 1000;

function bake(plan: Plan, lk: 'torn' | 'dusty'): string {
  const cv = document.createElement('canvas');
  cv.width = plan.cols * 8;
  cv.height = plan.rows * 8;
  const c = cv.getContext('2d')!;
  const wall = (x: number, y: number) =>
    x < 0 || y < 0 || x >= plan.cols || y >= plan.rows || plan.walls[y * plan.cols + x];
  const taken = new Set<number>();
  for (const f of plan.furniture) for (let i = 0; i < f.w; i++) taken.add(f.y * plan.cols + f.x + i);
  // Floor and walls.
  for (let y = 0; y < plan.rows; y++)
    for (let x = 0; x < plan.cols; x++) {
      if (wall(x, y)) {
        const face = !wall(x, y + 1);
        const r = hsh(x, y);
        const name = !face
          ? 'wall'
          : r < 110
            ? lk === 'torn' ? 'wall.claw' : 'wall.face'
            : r < 190
              ? lk === 'torn' ? 'wall.window.broken' : 'wall.window'
              : r < 240
                ? lk === 'torn' ? 'wall.map.crooked' : 'wall.map'
                : 'wall.face';
        draw(c, name, x * 8, y * 8);
      } else {
        draw(c, hsh(x, y) < 500 ? 'floor.a' : 'floor.b', x * 8, y * 8);
        const r = hsh(x, y, 3);
        if (lk === 'torn' && r < 130) draw(c, 'floor.grime', x * 8, y * 8);
        if (lk === 'dusty' && r < 260) draw(c, 'floor.dust', x * 8, y * 8);
      }
    }
  const free = (x: number, y: number) => !wall(x, y) && !taken.has(y * plan.cols + x);
  // A rug in most rooms: 3 x 2 cells, as near the middle as fits.
  plan.rooms.forEach((rm, k) => {
    if (hsh(k, 1, 11) < 300) return;
    const runner = hsh(k, 2, 13) < 300;
    const cx = rm.x0 + 1 + (hsh(k, 3, 17) % Math.max(1, rm.x1 - rm.x0 - 4));
    const cy = rm.y0 + 1 + (hsh(k, 4, 19) % Math.max(1, rm.y1 - rm.y0 - 3));
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      const x = cx + dx!;
      const y = cy + dy!;
      const rw = runner ? 2 : 3;
      const rh = runner ? 1 : 2;
      let ok = true;
      for (let i = 0; i < rw; i++) for (let j = 0; j < rh; j++) if (!free(x + i, y + j)) ok = false;
      if (ok) {
        draw(c, runner ? 'runner' : lk === 'torn' ? 'rug.torn' : 'rug', x * 8, y * 8 + (runner ? 1 : 0));
        for (let i = 0; i < rw; i++) for (let j = 0; j < rh; j++) taken.add((y + j) * plan.cols + x + i);
        break;
      }
    }
  });
  // Things lying about, on free floor.
  const torn = ['papers', 'paws', 'paws', 'splinters', 'chair.over', 'claws', 'floor.hole', 'stuffing', 'books', 'paws', 'splinters'];
  const dusty = ['papers', 'chair', 'books', 'papers'];
  const list = lk === 'torn' ? torn : dusty;
  for (let y = 0; y < plan.rows; y++)
    for (let x = 0; x < plan.cols; x++) {
      if (!free(x, y)) continue;
      if (hsh(x, y, 5) < (lk === 'torn' ? 75 : 40)) {
        draw(c, list[hsh(x, y, 9) % list.length]!, x * 8, y * 8);
        taken.add(y * plan.cols + x);
      }
      // Cobwebs in the top-left corners of rooms (dusty).
      if (lk === 'dusty' && wall(x - 1, y) && wall(x, y - 1) && hsh(x, y, 2) < 700) draw(c, 'cobweb', x * 8, y * 8);
    }
  return cv.toDataURL();
}

export function zzArt(plan: Plan): { floor: string; piece: (f: Furniture) => string; dark: number | null } | null {
  load();
  const lk = look();
  if (!lk || !sheet || !atlas) return null;
  let floor = floors.get(plan);
  if (!floor) {
    floor = bake(plan, lk);
    floors.set(plan, floor);
  }
  return {
    floor,
    piece: (f) => spriteUrl(lk === 'torn' && hsh(f.x, f.y, 4) < 650 ? `${f.kind}.torn` : f.kind),
    dark: zzDark(),
  };
}
