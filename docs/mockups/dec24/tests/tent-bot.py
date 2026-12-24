# Has a bot build the tent in 25 mazes per tier: one hiker fetches, the other holds buttons.
# Run: python3 notes/tests/tent-bot.py (needs playwright and Chrome).
import asyncio, json, os, pathlib
PAGE = (pathlib.Path(__file__).resolve().parent.parent / 'coop-prototype' / 'index.html').as_uri()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
from playwright.async_api import async_playwright
BOT = r"""(tier) => {
  const G = TentGame; const res = [];
  for (let k = 0; k < 25; k++) {
    G.opts.tier = tier; G.opts.two = true; G.seed = 300 + k * 7; G.start(false);
    cancelAnimationFrame(G.raf); G.raf = null;
    const s = G.s; s.loose = []; let steps = 0, stuck = false;
    const bfs = (p, goal) => {
      const prev = {}; const q = [[p.x, p.y]]; prev[`${p.x},${p.y}`] = null;
      while (q.length) { const [x, y] = q.shift(); if (x === goal[0] && y === goal[1]) break;
        for (const [a, b] of s.nbrs(x, y)) { const kk = `${a},${b}`; if (kk in prev) continue; if (!G.canEnter(a, b)) continue; prev[kk] = [x, y]; q.push([a, b]); } }
      if (!(`${goal[0]},${goal[1]}` in prev)) return null;
      const out = []; let c = goal; while (c && !(c[0] === p.x && c[1] === p.y)) { out.push(c); c = prev[c.join()]; } return out.reverse();
    };
    const walk = (p, goal) => { for (let n = 0; n < 2000; n++) { if (p.x === goal[0] && p.y === goal[1]) return true; const path = bfs(p, goal); if (!path) return false; const [x, y] = path[0]; p.fx = p.x; p.fy = p.y; p.x = x; p.y = y; p.t = 1; G.arrive(p); steps++; } return false; };
    const [W, M] = s.ppl;
    for (const it of s.items) {
      if (!walk(W, [it.x, it.y])) {
        // Find a gate whose button opens the way: Mom goes and stands on it.
        let ok = false;
        for (const gt of s.gates) { if (gt.bx == null) continue; if (!walk(M, [gt.bx, gt.by])) continue; if (walk(W, [it.x, it.y])) { ok = true; break; } }
        if (!ok) { stuck = true; break; }
      }
      if (W.hold !== it) { stuck = true; break; }
      if (!walk(W, [s.center.x, s.center.y])) {
        let ok = false;
        for (const gt of s.gates) { if (!walk(M, [gt.bx, gt.by])) continue; if (walk(W, [s.center.x, s.center.y])) { ok = true; break; } }
        if (!ok) { stuck = true; break; }
      }
      walk(M, [s.center.x + 1, s.center.y]);
    }
    res.push({ placed: s.items.filter((o) => o.state === 'placed').length, of: s.items.length, stuck, gates: s.gates.length, secs: Math.round(steps * TENT.stepSec), time: s.time });
  }
  return res;
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width': 1440, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('' + PAGE + '#tent'); await pg.wait_for_timeout(500)
        for tier in range(1, 6):
            r = await pg.evaluate(BOT, tier)
            done = sum(1 for x in r if x['placed'] == x['of'])
            ratio = max(x['secs'] / x['time'] for x in r)
            print(f"T{tier}: built {done}/{len(r)}  stuck {sum(x['stuck'] for x in r)}  one-walker secs/time max {ratio:.2f}  e.g. {r[0]}")
        await pg.screenshot(path='/tmp/shots/tent-won.png')
        print('errors', errs)
        await b.close()
asyncio.run(main())

