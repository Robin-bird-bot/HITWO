// ===================== BUILD-A-TENT =====================
// The camp is in the middle of a hedge maze, and the tent's pieces are out at
// the edges. Fetch them all before time runs out. One piece in your hands at
// a time; walking into camp drops it at the tent.

const TENT = {
  tiers: {
    1: { cw: 11, ch: 7, items: 4, gates: 0, dark: false, raccoon: false, walk: [10, 18] },
    2: { cw: 13, ch: 8, items: 5, gates: 1, dark: false, raccoon: false, walk: [16, 28] },
    3: { cw: 13, ch: 8, items: 5, gates: 1, dark: true, raccoon: false, walk: [16, 28] },
    4: { cw: 15, ch: 9, items: 6, gates: 2, dark: true, raccoon: false, walk: [26, 42] },
    5: { cw: 17, ch: 10, items: 7, gates: 3, dark: true, raccoon: true, forget: true, walk: [36, 58] },
  },
  pieces: ['groundcloth', 'poles', 'tarp', 'stakes', 'mallet', 'rope', 'rainfly'],
  names: { groundcloth: 'Ground cloth', poles: 'Poles', tarp: 'Tarp', stakes: 'Stakes', mallet: 'Mallet', rope: 'Rope', rainfly: 'Rain fly', flashlight: 'Flashlight' },
  // Each gate and its button share a color (Wyatt, Dec 24): one of the few colors outside the greens.
  gateColors: [['red', '#D0463B'], ['blue', '#4C7CC4'], ['gold', '#E3B43C']],
  stepSec: 0.13,
  tilePx: 12,
  pal: { K: G[1], B: G[4], b: G[3], T: G[7], t: G[5], G: G[5], g: G[3], R: G[8], r: G[6], M: G[9], m: G[6], W: G[9], Y: G[9], y: G[7], N: G[2] },
  hiker: ['....KKKK....', '...KHHHHK...', '..KKKKKKKK..', '...KSSSSK...', '...KSKKSK...', '..KCCCCCCK..', '.KCCCCCCCCK.', '.KCDCCCCDCK.', '..KCCCCCCK..', '...KPKKPK...', '...KPK.KPK..', '...KK...KK..'],
  raccoon: ['............', '..K......K..', '.KHK....KHK.', '.KHHKKKKHHK.', '.KWWWWWWWWK.', '.KKKWWWWKKK.', '..KWWKKWWK..', '...KHHHHK...', '..KHHHHHHKKK', '..KHHHHHHKHK', '..KHKKKKHKKK', '...K....K...'],
  icons: {
    tarp: ['..........', '.KKKKKKKK.', '.KBBBBBBK.', '.KBbBBbBK.', '.KBBBBBBK.', '.KbBBbBBK.', '.KBBBBBBK.', '.KBBBBBBK.', '.KKKKKKKK.', '..........'],
    poles: ['........K.', '.......KTK', '......KTK.', '.....KTK..', 'K...KTK...', 'KK.KTK....', '.KKTK.....', '.KTK......', 'KTK.......', '.K........'],
    stakes: ['..........', '.KK.KK.KK.', '.KM.KM.KM.', '.KM.KM.KM.', '.KM.KM.KM.', '.Km.Km.Km.', '..K..K..K.', '..K..K..K.', '..........', '..........'],
    mallet: ['..........', '.KKKKKK...', '.KttttK...', '.KttttK...', '.KKKKKK...', '...KTK....', '...KTK....', '...KTK....', '...KTK....', '...KKK....'],
    rope: ['..........', '..KKKKKK..', '.KRRRRRRK.', 'KRrKKKKrRK', 'KRK....KRK', 'KRK....KRK', 'KRrKKKKrRK', '.KRRRRRRK.', '..KKKKKKr.', '.......rr.'],
    rainfly: ['....KK....', '...KGGK...', '..KGGgGK..', '..KGgGGK..', '.KGGGGgGK.', '.KGgGGGGK.', 'KGGGGgGGGK', 'KKKKKKKKKK', '..........', '..........'],
    groundcloth: ['..........', '..........', 'KKKKKKKKK.', 'KtTTTTTTTK', 'KTTTTTTTKt', 'KtTTTTTTKt', 'KKKKKKKKtK', '.KtttttttK', '..KKKKKKK.', '..........'],
    flashlight: ['..........', '......KKK.', '.....KYYYK', 'KKKKKKYYYK', 'KNNNNKYYYK', 'KNmNNKYYYK', 'KKKKKKYYYK', '.....KYYYK', '......KKK.', '..........'],
  },
};

const TentGame = {
  opts: { tier: 1, two: true },
  mount(root) {
    this.root = root;
    root.innerHTML = `
      <div class="g-bar">
        <div class="g-title"><span class="eu">BUILD-A-TENT</span><span class="g-sub">2&ndash;4 players &middot; inspired by Fetch Quest</span></div>
        <div class="g-controls">
          <div class="seg" data-k="tier">${[1, 2, 3, 4, 5].map((t) => `<button data-v="${t}">TIER ${ROMAN[t]}</button>`).join('')}</div>
          <button class="btn" data-act="new">NEW MAZE</button>
          <label class="chk"><input type="checkbox" data-k="two" checked> two players</label>
        </div>
      </div>
      <div class="bt-hud"><div class="bt-clock"><div class="bt-clock-fill"></div></div><div class="bt-left"></div><div class="bt-pieces"></div></div>
      <div class="bt-stage"><canvas></canvas><div class="g-overlay hidden"></div></div>
      <div class="bt-keys">
        <span><i class="dot" style="background:${PLAYERS[0].color}"></i><b>Wyatt</b> W A S D to walk &middot; Q to drop or hand over</span>
        <span><i class="dot" style="background:${PLAYERS[1].color}"></i><b>Mom</b> arrow keys &middot; Enter to drop or hand over</span>
        <span class="mute">Walk onto a piece to pick it up (one at a time). Walk into camp to drop it at the tent. Stand on a colored button to open the gate of the same color while your partner goes through. (Alone, a button holds its gate open for 8 seconds.) From Tier III it's dark: the flashlight in camp points at the mouse and shines over hedges, but only shows faint outlines. Paths are only really seen once a lantern has been down them.</span>
      </div>`;
    root.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => { this.opts.tier = Number(b.dataset.v); this.start(true); }));
    root.querySelector('[data-act=new]').addEventListener('click', () => this.start(true));
    root.querySelector('[data-k=two]').addEventListener('change', (e) => { this.opts.two = e.target.checked; this.start(); });
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    // The flashlight points at the mouse (or a finger), whoever holds it.
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.s) return;
      const r = this.canvas.getBoundingClientRect();
      this.s.aim = { x: ((e.clientX - r.left) / r.width) * this.s.W, y: ((e.clientY - r.top) / r.height) * this.s.H };
    });
    this.dark = document.createElement('canvas');
    this.keys = {};
    this.onKey = (e) => {
      const code = e.code;
      const watched = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter', 'Slash'];
      if (!watched.includes(code)) return;
      e.preventDefault();
      const down = e.type === 'keydown';
      if (down && !this.keys[code]) {
        if (code === 'KeyQ') this.action(0);
        if (code === 'Enter' || code === 'NumpadEnter' || code === 'Slash') this.action(1);
      }
      this.keys[code] = down;
      if (down) this.lastKey[code] = performance.now();
    };
    this.lastKey = {};
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    this.start(true);
    const loop = (t) => {
      if (!this.root.isConnected) return;
      const dt = Math.min(0.05, (t - (this.lastT || t)) / 1000);
      this.lastT = t;
      this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  },
  unmount() { cancelAnimationFrame(this.raf); window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); },

  start(fresh) {
    if (fresh || !this.seed) this.seed = Math.floor(Math.random() * 1e9);
    const T = TENT.tiers[this.opts.tier];
    const r = rng(this.seed);
    const W = 2 * T.cw + 1, H = 2 * T.ch + 1;
    // A maze dug from the middle (each wall cut once, so it's a tree).
    const g = Array.from({ length: H }, () => Array(W).fill(1));
    const cx = Math.floor(T.cw / 2), cy = Math.floor(T.ch / 2);
    const seen = new Set([`${cx},${cy}`]);
    const stack = [[cx, cy]];
    g[2 * cy + 1][2 * cx + 1] = 0;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const nb = shuffle(r, [[1, 0], [-1, 0], [0, 1], [0, -1]]).map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < T.cw && ny < T.ch && !seen.has(`${nx},${ny}`));
      if (!nb.length) { stack.pop(); continue; }
      const [nx, ny, dx, dy] = nb[0];
      seen.add(`${nx},${ny}`);
      g[2 * y + 1 + dy][2 * x + 1 + dx] = 0;
      g[2 * ny + 1][2 * nx + 1] = 0;
      stack.push([nx, ny]);
    }
    // The camp: a 5 x 5 clearing in the middle.
    const room = [];
    for (let y = 2 * cy - 1; y <= 2 * cy + 3; y++) for (let x = 2 * cx - 1; x <= 2 * cx + 3; x++) { g[y][x] = 0; room.push([x, y]); }
    const inRoom = (x, y) => x >= 2 * cx - 1 && x <= 2 * cx + 3 && y >= 2 * cy - 1 && y <= 2 * cy + 3;
    const floor = (x, y) => y >= 0 && x >= 0 && y < H && x < W && g[y][x] === 0;
    const nbrs = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => floor(a, b));
    const bfs = (blocked) => {
      const dist = Array.from({ length: H }, () => Array(W).fill(-1));
      const par = Array.from({ length: H }, () => Array(W).fill(null));
      const q = room.map(([x, y]) => (dist[y][x] = 0, [x, y]));
      while (q.length) {
        const [x, y] = q.shift();
        for (const [a, b] of nbrs(x, y)) if (dist[b][a] < 0 && !(blocked && blocked.has(`${a},${b}`))) { dist[b][a] = dist[y][x] + 1; par[b][a] = [x, y]; q.push([a, b]); }
      }
      return { dist, par };
    };
    const { dist, par } = bfs();
    const deadEnds = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (floor(x, y) && !inRoom(x, y) && nbrs(x, y).length === 1) deadEnds.push([x, y]);
    // How far in from the outside of the maze (0 = the outermost path).
    const edge = ([x, y]) => Math.min(x - 1, y - 1, W - 2 - x, H - 2 - y);
    deadEnds.sort((a, b) => (Math.min(edge(a), 3) - Math.min(edge(b), 3)) || (dist[b[1]][b[0]] - dist[a[1]][a[0]]));
    // The pieces: dead ends out at the edges, far from camp and spread out.
    const items = [];
    const spread = (W + H) / 7;
    for (let relax = 1; items.length < T.items && relax > 0.2; relax -= 0.2) {
      for (const [x, y] of deadEnds) {
        if (items.length >= T.items) break;
        if (items.some((it) => it.x === x && it.y === y)) continue;
        if (items.every((it) => Math.hypot(it.x - x, it.y - y) >= spread * relax)) items.push({ x, y });
      }
    }
    const pieces = TENT.pieces.slice(0, items.length);
    items.forEach((it, i) => Object.assign(it, { kind: pieces[i], state: 'ground', id: i }));
    // Gates: a fence on the way to a piece, with its button somewhere the
    // others can still reach, far from the fence.
    const gates = [];
    const blocked = new Set();
    const behind = new Set();
    const order = [...items].sort((a, b) => dist[b.y][b.x] - dist[a.y][a.x]);
    for (const it of order) {
      if (gates.length >= T.gates) break;
      if (behind.has(it.id)) continue;
      const path = [];
      let cur = [it.x, it.y];
      while (cur && !inRoom(cur[0], cur[1])) { path.push(cur); cur = par[cur[1]][cur[0]]; }
      // Never two gates on the way to one piece: two players can't open both and walk through.
      const wayTo = (o) => { const out = new Set(); let c = [o.x, o.y]; while (c && !inRoom(c[0], c[1])) { out.add(`${c[0]},${c[1]}`); c = par[c[1]][c[0]]; } return out; };
      const ways = items.map(wayTo);
      const cands = path.filter(([x, y], i) => i >= 2 && i <= path.length - 3 && nbrs(x, y).length === 2 &&
        ways.every((w) => !w.has(`${x},${y}`) || ![...blocked].some((b) => w.has(b))));
      if (!cands.length) continue;
      const [gx, gy] = cands[Math.floor(cands.length * 0.45)];
      const [name, color] = TENT.gateColors[gates.length];
      gates.push({ x: gx, y: gy, name, color });
      blocked.add(`${gx},${gy}`);
      const cut = bfs(blocked).dist;
      items.forEach((o) => { if (cut[o.y][o.x] < 0) behind.add(o.id); });
    }
    const free = bfs(blocked).dist;
    for (const gt of gates) {
      const fromGate = (() => {
        const d = Array.from({ length: H }, () => Array(W).fill(-1));
        const q = [[gt.x, gt.y]]; d[gt.y][gt.x] = 0;
        while (q.length) { const [x, y] = q.shift(); for (const [a, b] of nbrs(x, y)) if (d[b][a] < 0) { d[b][a] = d[y][x] + 1; q.push([a, b]); } }
        return d;
      })();
      const spots = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!floor(x, y) || inRoom(x, y) || free[y][x] < 0 || blocked.has(`${x},${y}`)) continue;
        if (items.some((o) => o.x === x && o.y === y) || gates.some((o) => o.bx === x && o.by === y)) continue;
        spots.push({ x, y, d: fromGate[y][x], dead: nbrs(x, y).length === 1 });
      }
      spots.sort((a, b) => (b.dead - a.dead) || (Math.abs(b.d - 9) < Math.abs(a.d - 9) ? 1 : -1));
      const s = spots.find((o) => o.d >= 6) || spots[0];
      if (s) { gt.bx = s.x; gt.by = s.y; }
    }
    // Time: every piece's trip there and back, shared out, with room to look.
    const players = this.opts.two ? 2 : 1;
    const trip = items.reduce((a, it) => a + 2 * dist[it.y][it.x], 0) * TENT.stepSec;
    const walk = trip / 2; // seconds of walking each, for two players
    // Keep the game short: a maze that needs too much walking is swapped for another.
    this._tries = (this._tries || 0) + 1;
    if ((walk < T.walk[0] || walk > T.walk[1]) && this._tries < 40) { this.seed += 1; return this.start(false); }
    this._tries = 0;
    const time = Math.max(45, Math.round(((trip / players) * (T.dark ? 2.2 : 1.7) + 10 + gates.length * 6) / 5) * 5);
    const center = { x: 2 * cx + 1, y: 2 * cy + 1 };
    const ppl = [0, 1].slice(0, players).map((i) => ({ i, x: center.x - 1 + 2 * i, y: center.y + 1, fx: center.x - 1 + 2 * i, fy: center.y + 1, tx: 0, ty: 0, t: 1, moving: false, face: [0, 1], hold: null, noPick: null }));
    const loose = [];
    if (T.dark) loose.push({ kind: 'flashlight', x: center.x, y: center.y + 2, state: 'ground', id: 'f' });
    let raccoon = null;
    if (T.raccoon) { const d = deadEnds.find((o) => !items.some((it) => it.x === o[0] && it.y === o[1]) && free[o[1]][o[0]] >= 0); if (d) raccoon = { x: d[0], y: d[1], fx: d[0], fy: d[1], t: 1, wait: 0, prev: null }; }
    this.s = { walk, T, g, W, H, room, inRoom, floor, nbrs, center, items, gates, ppl, loose, raccoon, time, left: time, done: false, seen: new Map(), placed: [], aim: null };
    this.root.querySelector('.g-overlay').classList.add('hidden');
    this.root.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === this.opts.tier));
    this.resize();
    this.hud();
  },
  resize() {
    const s = this.s, t = TENT.tilePx;
    this.tile = t;
    this.canvas.width = s.W * t; this.canvas.height = s.H * t;
    this.dark.width = this.canvas.width; this.dark.height = this.canvas.height;
    const stage = this.root.querySelector('.bt-stage');
    const maxW = Math.min((stage.clientWidth || 1000) - 24, 1180);
    const k = Math.min(maxW / this.canvas.width, 620 / this.canvas.height);
    this.canvas.style.width = `${Math.floor(this.canvas.width * k)}px`;
  },
  gateOpen(gt) {
    const on = this.s.ppl.some((p) => p.x === gt.bx && p.y === gt.by);
    // Trying it alone on this page: a button holds its gate open for 8 s.
    if (this.s.ppl.length === 1) { if (on) gt.until = this.s.left - 8; return on || (gt.until != null && this.s.left > gt.until); }
    return on;
  },
  canEnter(x, y) {
    const s = this.s;
    if (!s.floor(x, y)) return false;
    const gt = s.gates.find((o) => o.x === x && o.y === y);
    return !gt || this.gateOpen(gt);
  },
  thingAt(x, y) {
    const s = this.s;
    return s.items.find((o) => o.state === 'ground' && o.x === x && o.y === y) || s.loose.find((o) => o.state === 'ground' && o.x === x && o.y === y);
  },
  action(i) {
    const s = this.s;
    if (!s || s.done) return;
    const p = s.ppl[i];
    if (!p || !p.hold) return;
    const other = s.ppl.find((o) => o !== p && o.x === p.x && o.y === p.y && !o.hold);
    const thing = p.hold;
    p.hold = null;
    if (other) { other.hold = thing; return; } // handed over
    if (thing.kind !== 'flashlight' && s.inRoom(p.x, p.y)) { this.place(thing); return; }
    if (this.thingAt(p.x, p.y)) { p.hold = thing; return; } // no room here
    Object.assign(thing, { state: 'ground', x: p.x, y: p.y });
    p.noPick = `${p.x},${p.y}`;
  },
  place(it) {
    const s = this.s;
    it.state = 'placed';
    s.placed.push(it.kind);
    if (s.items.every((o) => o.state === 'placed')) this.end(true);
  },
  arrive(p) {
    const s = this.s;
    if (p.noPick && p.noPick !== `${p.x},${p.y}`) p.noPick = null;
    if (p.hold && p.hold.kind !== 'flashlight' && s.inRoom(p.x, p.y)) { const it = p.hold; p.hold = null; this.place(it); }
    if (!p.hold && p.noPick !== `${p.x},${p.y}`) {
      const t = this.thingAt(p.x, p.y);
      if (t) { t.state = 'held'; p.hold = t; }
    }
  },
  update(dt) {
    const s = this.s;
    if (!s || s.done) return;
    s.left -= dt;
    if (s.left <= 0) { s.left = 0; this.end(false); }
    const binds = [{ up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }, { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }];
    for (const p of s.ppl) {
      if (p.moving) {
        p.t += dt / TENT.stepSec;
        if (p.t >= 1) { p.t = 1; p.moving = false; p.fx = p.x; p.fy = p.y; this.arrive(p); }
      }
      if (!p.moving) {
        const b = binds[p.i];
        const held = Object.entries({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }).filter(([k]) => this.keys[b[k]]);
        held.sort((a, z) => (this.lastKey[b[z[0]]] || 0) - (this.lastKey[b[a[0]]] || 0));
        for (const [, [dx, dy]] of held) {
          p.face = [dx, dy];
          if (this.canEnter(p.x + dx, p.y + dy)) { p.fx = p.x; p.fy = p.y; p.x += dx; p.y += dy; p.t = 0; p.moving = true; break; }
        }
      }
    }
    const rc = s.raccoon;
    if (rc) {
      if (rc.t < 1) { rc.t = Math.min(1, rc.t + dt / 0.34); if (rc.t >= 1) { rc.fx = rc.x; rc.fy = rc.y; } }
      else if (rc.wait > 0) rc.wait -= dt;
      else {
        let opts = s.nbrs(rc.x, rc.y).filter(([x, y]) => !s.inRoom(x, y) && this.canEnter(x, y));
        if (opts.length > 1 && rc.prev) opts = opts.filter(([x, y]) => !(x === rc.prev[0] && y === rc.prev[1]));
        if (opts.length) { const [x, y] = pick(Math.random, opts); rc.prev = [rc.x, rc.y]; rc.fx = rc.x; rc.fy = rc.y; rc.x = x; rc.y = y; rc.t = 0; }
      }
      for (const p of s.ppl) {
        if (p.hold && p.hold.kind !== 'flashlight' && p.x === rc.x && p.y === rc.y && rc.wait <= 0) {
          const it = p.hold; p.hold = null;
          Object.assign(it, { state: 'ground', x: p.x, y: p.y });
          p.noPick = `${p.x},${p.y}`;
          rc.wait = 1.6;
          this.toast('A raccoon made you drop it!');
        }
      }
    }
    this.hudTick = (this.hudTick || 0) + dt;
    if (this.hudTick > 0.1) { this.hudTick = 0; this.hud(); }
  },
  hud() {
    const s = this.s;
    const q = (c) => this.root.querySelector(c);
    q('.bt-clock-fill').style.width = `${(100 * s.left) / s.time}%`;
    q('.bt-clock-fill').classList.toggle('low', s.left < 12);
    q('.bt-left').textContent = `${Math.ceil(s.left)} S`;
    const sig = s.items.map((o) => o.state).join() + s.ppl.map((p) => (p.hold ? p.hold.kind : '-')).join();
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    q('.bt-pieces').innerHTML = s.items.map((o) => `<span class="bt-piece ${o.state}">${pixelSvg(TENT.icons[o.kind], TENT.pal, 22)}${TENT.names[o.kind]}</span>`).join('') +
      s.ppl.map((p) => `<span class="bt-hands"><i class="dot" style="background:${PLAYERS[p.i].color}"></i>${p.hold ? TENT.names[p.hold.kind] : 'empty hands'}</span>`).join('');
  },
  toast(text) {
    const t = el('div', 'toast', text);
    this.root.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  },
  end(win) {
    const s = this.s;
    s.done = true;
    this.hud();
    const ov = this.root.querySelector('.g-overlay');
    const missing = s.items.filter((o) => o.state !== 'placed').map((o) => TENT.names[o.kind]);
    ov.innerHTML = `<div class="g-card small"><div class="eu big ${win ? 'win' : 'lose'}">${win ? "TENT'S UP!" : "TIME'S UP"}</div>
      <p>${win ? `Pitched with ${Math.ceil(s.left)} s to spare.` : `Still out in the maze: ${missing.join(', ')}.`}</p>
      <div class="row"><button class="btn" data-act="again">SAME MAZE</button><button class="btn" data-act="newm">NEW MAZE</button></div></div>`;
    ov.classList.remove('hidden');
    ov.querySelector('[data-act=again]').onclick = () => this.start();
    ov.querySelector('[data-act=newm]').onclick = () => this.start(true);
  },

  // ---------- drawing (12 px a tile, in the greens) ----------
  pos(o) { const k = o.t == null ? 1 : o.t; return [(o.fx + (o.x - o.fx) * k), (o.fy + (o.y - o.fy) * k)]; },
  wallAt(x, y) { const s = this.s; return !(s.g[y] && s.g[y][x] === 0); },
  draw() {
    const s = this.s, c = this.ctx, t = this.tile;
    if (!s) return;
    c.imageSmoothingEnabled = false;
    const wall = (x, y) => this.wallAt(x, y);
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const X = x * t, Y = y * t, h = (x * 73 + y * 151) % 13;
      if (!wall(x, y)) {
        px(X, Y, t, t, s.inRoom(x, y) ? G[8] : G[7]);
        if (h === 0) { px(X + 4, Y + 5, 1, 1, G[9]); px(X + 3, Y + 6, 3, 1, G[9]); px(X + 4, Y + 7, 1, 1, G[9]); px(X + 4, Y + 6, 1, 1, G[5]); }
        else if (h === 3 || h === 8) { px(X + 7, Y + 3 + (h % 4), 1, 2, G[6]); px(X + 6, Y + 4 + (h % 4), 1, 1, G[6]); px(X + 8, Y + 4 + (h % 4), 1, 1, G[6]); }
        if (wall(x, y - 1)) px(X, Y, t, 2, s.inRoom(x, y) ? G[7] : G[6]);
      } else {
        const front = y + 1 < s.H && !wall(x, y + 1);
        px(X, Y, t, t, G[3]);
        // Leaves on top.
        for (let k = 0; k < 5; k++) { const lx = (x * 5 + k * 7 + y * 3) % 10, ly = (y * 7 + k * 5) % (front ? 6 : 10); px(X + 1 + lx, Y + 1 + ly, 2, 1, G[4]); px(X + 1 + lx, Y + ly, 1, 1, G[4]); }
        if (front) {
          px(X, Y + 7, t, 5, G[2]);
          px(X, Y + 7, t, 1, G[4]);
          for (let k = 0; k < t; k += 3) px(X + k + (y % 2), Y + 9, 1, 2, G[1]);
          px(X, Y + t - 1, t, 1, G[1]);
        }
        if (!wall(x - 1, y)) px(X, Y, 1, t, G[1]);
        if (!wall(x + 1, y)) px(X + t - 1, Y, 1, t, G[1]);
        if (!wall(x, y - 1)) px(X, Y, t, 1, G[1]);
      }
    }
    // Camp: a dirt patch, the tent so far and the fire ring.
    const cx = s.center.x * t + t / 2, cy = s.center.y * t + t / 2;
    px(Math.round(cx - t * 2.2), Math.round(cy - t * 1.8), Math.round(t * 4.4), Math.round(t * 3.2), G[6]);
    for (let k = 0; k < 18; k++) px(Math.round(cx - t * 2 + ((k * 13) % 48)), Math.round(cy - t * 1.6 + ((k * 7) % 34)), 1, 1, G[5]);
    this.drawTent(Math.round(cx), Math.round(cy - t * 0.6), t);
    const fx = Math.round(cx + t * 1.6), fy = Math.round(cy + t * 1.4);
    [[-4, 0], [4, 0], [0, -3], [0, 3], [-3, -2], [3, 2], [-3, 2], [3, -2]].forEach(([dx, dy]) => px(fx + dx - 1, fy + dy - 1, 2, 2, G[4]));
    const fl = Math.floor(performance.now() / 160) % 2;
    px(fx - 2, fy - 2 - fl, 4, 4, G[9]); px(fx - 1, fy - 4, 2, 2 + fl, G[9]); px(fx - 1, fy - 1, 2, 2, G[8]);
    // Gates (a fence with a symbol sign) and buttons.
    for (const gt of s.gates) {
      const open = this.gateOpen(gt);
      const X = gt.x * t, Y = gt.y * t;
      const dark = mix(gt.color, '#000000', 0.4), light = mix(gt.color, '#ffffff', 0.35);
      if (!open) {
        for (let k = 0; k < 4; k++) { px(X + 1 + k * 3, Y + 1, 2, 10, G[1]); px(X + 1 + k * 3, Y + 2, 1, 8, gt.color); }
        px(X, Y + 3, t, 2, G[1]); px(X, Y + 3, t, 1, light); px(X, Y + 8, t, 2, G[1]); px(X, Y + 8, t, 1, light);
      } else {
        px(X + 1, Y + 1, 2, 10, dark); px(X + 9, Y + 1, 2, 10, dark);
      }
      if (gt.bx != null) {
        const BX = gt.bx * t, BY = gt.by * t;
        px(BX + 1, BY + 2, 10, 9, G[1]); px(BX + 2, BY + 3, 8, 7, open ? dark : gt.color);
        if (!open) { px(BX + 2, BY + 3, 8, 1, light); px(BX + 2, BY + 9, 8, 1, dark); }
      }
    }
    // Pieces on the ground (the dark hides what no lantern has seen).
    for (const o of [...s.items, ...s.loose]) {
      if (o.state !== 'ground') continue;
      const bob = Math.floor(performance.now() / 400 + o.x) % 2;
      pixelCanvas(c, TENT.icons[o.kind], TENT.pal, o.x * t + 1, o.y * t + 1 - bob, 1);
    }
    if (s.raccoon) {
      const [rx, ry] = this.pos(s.raccoon);
      pixelCanvas(c, TENT.raccoon, { K: G[1], H: G[4], W: G[8] }, Math.round(rx * t), Math.round(ry * t), 1);
    }
    for (const p of s.ppl) {
      const [x, y] = this.pos(p);
      const col = PLAYERS[p.i].color;
      const X = Math.round(x * t), Y = Math.round(y * t);
      px(X + 3, Y + 11, 6, 1, 'rgba(17,26,16,0.35)');
      pixelCanvas(c, TENT.hiker, { K: G[1], H: mix(col, '#000000', 0.35), C: col, D: mix(col, '#000000', 0.2), S: '#E8C39E', P: G[2] }, X, Y, 1);
      if (p.hold) { px(X + 1, Y - 11, 11, 11, G[1]); pixelCanvas(c, TENT.icons[p.hold.kind], TENT.pal, X + 1.5, Y - 10.5, 1); }
    }
    if (s.T.dark) this.drawDark();
  },
  drawTent(x, y, t) {
    const c = this.ctx, s = this.s;
    const has = (k) => s.placed.includes(k);
    const px = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(a), Math.round(b), w, h); };
    const W = 16, H = 13; // the tent's half width and height, in pixels
    // The outline of the tent still to build, as dots.
    for (let k = 0; k <= H; k += 2) { px(x - (W * k) / H, y - H + k, 1, 1, G[4]); px(x + (W * k) / H, y - H + k, 1, 1, G[4]); }
    for (let k = -W; k <= W; k += 2) px(x + k, y, 1, 1, G[4]);
    if (has('groundcloth')) px(x - W - 3, y, W * 2 + 7, 3, G[4]);
    if (has('tarp')) for (let k = 0; k <= H; k++) { const w = Math.round((W * k) / H); px(x - w, y - H + k, w * 2 + 1, 1, k === 0 ? G[1] : G[5]); px(x - w, y - H + k, 1, 1, G[1]); px(x + w, y - H + k, 1, 1, G[1]); }
    if (has('tarp')) for (let k = 5; k <= H; k++) { const w = Math.round((3 * (k - 5)) / (H - 5)); px(x - w, y - H + k, w * 2 + 1, 1, G[2]); }
    if (has('poles')) { px(x, y - H - 4, 1, 5, G[1]); px(x - 1, y - H - 4, 1, 1, G[1]); }
    if (has('rainfly')) for (let k = 0; k <= 6; k++) { const w = Math.round(((W - 2) * k) / 6); px(x - w, y - H + k, w * 2 + 1, 1, G[3]); }
    if (has('rope')) for (let k = 0; k < 8; k++) { px(x - W - 2 - k * 0.6, y - H + 5 + k, 1, 1, G[9]); px(x + W + 2 + k * 0.6, y - H + 5 + k, 1, 1, G[9]); }
    if (has('stakes')) [-W - 6, -W + 1, W - 1, W + 6].forEach((k) => { px(x + k, y + 1, 1, 3, G[1]); px(x + k, y + 1, 1, 1, G[9]); });
    if (has('mallet')) pixelCanvas(c, TENT.icons.mallet, TENT.pal, x + W + 4, y - 3, 1);
  },
  drawDark() {
    const s = this.s, t = this.tile, d = this.dark.getContext('2d');
    const now = performance.now() / 1000;
    const lit = new Set();
    const lights = [];
    // Lanterns: about 2 tiles around each hiker, stopped by hedges. What they
    // light is really seen, and stays on screen dimly (Tier V: it fades).
    const ray = (x0, y0, ang, len) => {
      let x = x0, y = y0;
      const st = 0.2, dx = Math.cos(ang) * st, dy = Math.sin(ang) * st;
      for (let k = 0; k < len / st; k++) {
        const nx = x + dx, ny = y + dy, tx = Math.floor(nx), ty = Math.floor(ny);
        lit.add(`${tx},${ty}`);
        if (!s.floor(tx, ty)) break;
        x = nx; y = ny;
      }
    };
    let beam = null;
    for (const p of s.ppl) {
      const [x, y] = this.pos(p);
      const ox = x + 0.5, oy = y + 0.5;
      lights.push({ x: ox, y: oy, r: 2.4 });
      for (let k = 0; k < 28; k++) ray(ox, oy, (k / 28) * Math.PI * 2, 2.2);
      if (p.hold && p.hold.kind === 'flashlight') {
        const aim = s.aim || { x: ox + p.face[0] * 4, y: oy + p.face[1] * 4 };
        beam = { x: ox, y: oy, a: Math.atan2(aim.y - oy, aim.x - ox), r: 9, half: 0.42 };
      }
    }
    lights.push({ x: s.center.x + 0.5, y: s.center.y + 0.5, r: 3.4 });
    for (let y = s.center.y - 2; y <= s.center.y + 2; y++) for (let x = s.center.x - 2; x <= s.center.x + 2; x++) lit.add(`${x},${y}`);
    lit.forEach((k) => s.seen.set(k, now));
    // The dark, with remembered tiles thinned and lit tiles cleared.
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, this.dark.width, this.dark.height);
    d.fillStyle = G[0];
    d.fillRect(0, 0, this.dark.width, this.dark.height);
    d.globalCompositeOperation = 'destination-out';
    const fade = s.T.forget ? 4 : 0; // Tier V: seen paths fade back to dark after 4 s
    s.seen.forEach((when, k) => {
      let a = 0.42;
      if (fade) { const age = now - when; if (age > fade) { s.seen.delete(k); return; } a *= 1 - age / fade; }
      const [x, y] = k.split(',').map(Number);
      d.fillStyle = `rgba(0,0,0,${a})`;
      d.fillRect(x * t, y * t, t, t);
    });
    for (const L of lights) {
      const gr = d.createRadialGradient(L.x * t, L.y * t, 0, L.x * t, L.y * t, L.r * t);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr;
      d.beginPath(); d.arc(L.x * t, L.y * t, L.r * t, 0, 7); d.fill();
    }
    this.ctx.drawImage(this.dark, 0, 0);
    // The flashlight: over hedges, a faint beam that only shows the outlines
    // of the hedges, never the pieces on the paths.
    if (beam) {
      const c = this.ctx;
      const inBeam = (x, y) => {
        const dx = x + 0.5 - beam.x, dy = y + 0.5 - beam.y, dist = Math.hypot(dx, dy);
        if (dist > beam.r || dist < 0.5) return 0;
        let da = Math.atan2(dy, dx) - beam.a;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > beam.half) return 0;
        return (1 - dist / beam.r) * (1 - Math.abs(da) / beam.half);
      };
      for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
        const k = inBeam(x, y);
        if (!k) continue;
        const X = x * t, Y = y * t;
        c.fillStyle = `rgba(211,223,175,${0.05 + 0.08 * k})`;
        c.fillRect(X, Y, t, t);
        if (!this.wallAt(x, y)) continue;
        c.fillStyle = `rgba(160,179,125,${0.25 + 0.6 * k})`;
        if (!this.wallAt(x - 1, y)) c.fillRect(X, Y, 1, t);
        if (!this.wallAt(x + 1, y)) c.fillRect(X + t - 1, Y, 1, t);
        if (!this.wallAt(x, y - 1)) c.fillRect(X, Y, t, 1);
        if (!this.wallAt(x, y + 1)) c.fillRect(X, Y + t - 1, t, 1);
      }
    }
  },
};
