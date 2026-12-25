// ===================== THE TRAILHEAD LOBBY =====================
// While players join: walk around, kick the pinecone, roast a marshmallow,
// sit by the fire, skip stones, fish, gather resources and cook or craft with
// them (lobby only), say things. Each player has a tent in their
// color (E: your color and the Trading Post), and the board holds the hike's
// settings (the host picks them). Stand under the trailhead arch when you're
// ready; when everyone is there, the hike starts.
const LOBBY = {
  W: 320, H: 240,
  speed: 62, // px a second
  // Things that block walking: [x, y, r] circles.
  trees: (() => {
    const out = [], r = rng(808);
    for (let x = 0; x <= 320; x += 20) {
      if (x < 136 || x > 184) out.push([x + (r() - 0.5) * 6, 8 + r() * 6, 12 + r() * 4]); // top edge, a gap for the trail
      if (x < 140 || x > 180) out.push([x + (r() - 0.5) * 6, 234 + r() * 4, 12 + r() * 3]); // bottom edge, a gap for arrivals
    }
    for (let y = 20; y <= 220; y += 20) { out.push([6 + r() * 4, y + (r() - 0.5) * 6, 12 + r() * 3]); out.push([314 - r() * 4, y + (r() - 0.5) * 6, 12 + r() * 3]); }
    [[30, 178, 10], [118, 214, 9], [292, 120, 9]].forEach((t) => out.push(t));
    return out;
  })(),
  // The campfire in the middle of camp (Wyatt, Dec 25), with stumps around it to sit on.
  fire: { x: 160, y: 122, r: 14 },
  stumps: [[191, 124], [177, 143], [143, 143], [129, 124], [143, 104], [177, 104]],
  // The settings board: its middle, and where you stand to read it.
  board: { x: 262, y: 44, w: 44, h: 22 },
  // One tent per player, around the pitch, by spot: Wyatt, Mom, Player 3, Player 4.
  tents: [{ x: 100, y: 82 }, { x: 218, y: 82 }, { x: 100, y: 160 }, { x: 222, y: 154 }],
  lake: { x: 254, y: 188, rx: 46, ry: 26 },
  dock: { x: 196, y: 176, w: 34, h: 8 },
  arch: { x: 160, y: 30 },
  // The pinecone pitch on the left, where the fire was. Kicks go a short way, so you can dribble.
  goals: [{ x: 27, y: 110, h: 30, dir: 1 }, { x: 91, y: 110, h: 30, dir: -1 }],
  cone: { x: 59, y: 125 }, kick: 72, coneDrag: 0.05,
  says: ['HI!', "LET'S GO!", 'WAIT UP!', 'WOO!'],
  // The marshmallow (Wyatt, Dec 25: longer, and no "perfect"): GOOEY under [2] s, GOLDEN under [4.5], TOASTY under [6.5], then BURNT!
  roast: [2, 4.5, 6.5],
  // Gathering (Wyatt, Dec 25). Each spot gives its node's resources, weighted. The room shares
  // each spot's [3] charges, and one comes back every [6] s. hold: seconds E is held. Fishing has
  // no charges: cast, wait [1.5]-[4] s for the bite, then E within [0.8] s.
  spots: [
    { id: 'fish', at: [258, 151], x: 258, y: 152, r: 12, gives: [['fish', 4], ['clay', 2], ['shell', 2], ['seaweed', 2]], fish: true, hint: 'E: FISH' },
    { id: 'bush', at: [44, 68], x: 44, y: 56, r: 13, gives: [['grass', 4], ['moss', 3], ['mushroom', 3]], hint: 'E: SEARCH THE BUSH' },
    { id: 'tree', at: [272, 141], x: 280, y: 138, r: 12, gives: [['wood', 1]], hold: 1, hint: 'HOLD E: CHOP WOOD' },
    { id: 'rock', at: [197, 57], x: 197, y: 49, r: 12, gives: [['stone', 7], ['flint', 3]], hint: 'E: CRACK THE ROCK' },
    { id: 'ore', at: [226, 55], x: 226, y: 45, r: 12, gives: [['metal', 6], ['salt', 4]], hold: 1.4, hint: 'HOLD E: MINE THE ORE' },
    { id: 'tracks', at: [78, 50], x: 78, y: 44, r: 13, gives: [['fur', 5], ['bones', 5]], hint: 'E: FOLLOW THE TRACKS' },
    { id: 'cooler', at: [88, 200], x: 88, y: 210, r: 11, gives: [['meat', 6], ['oil', 4]], hint: 'E: OPEN THE COOLER' },
  ],
  charges: 3, refill: 6, twoChance: 0.25, pouchMax: 9,
  fishBite: [1.5, 4], fishWindow: 0.8,
  // The camp kitchen (a stove on a table, the cooler beside it) and the workbench.
  kitchen: { x: 60, y: 206, w: 24 },
  bench: { x: 110, y: 48, w: 26 },
  // What else blocks walking: [x, y, r] for the spots' rocks and stumps.
  props: [[44, 56, 6], [197, 47, 5], [226, 43, 6], [281, 134, 3], [88, 210, 5], [246, 154, 3]],
};
// The 16 resources, with their nodes and how the window names them (content/resources.ts).
const LOBBY_RES = [['wood', 'forest'], ['moss', 'forest'], ['mushroom', 'forest'], ['grass', 'forest'], ['fish', 'river'], ['clay', 'river'], ['shell', 'river'], ['seaweed', 'river'],
  ['meat', 'wildlife'], ['fur', 'wildlife'], ['oil', 'wildlife'], ['bones', 'wildlife'], ['stone', 'mountain'], ['metal', 'mountain'], ['flint', 'mountain'], ['salt', 'mountain']].map(([id, node]) => ({ id, node, name: cap(id) }));
const RES_BY = Object.fromEntries(LOBBY_RES.map((r) => [r.id, r]));
const aOrAn = (w) => (/^[AEIOU]/i.test(w) ? 'AN ' : 'A ') + w;
// The game's player colors (content/playerColors.ts). Wyatt's pass owns the
// first eight here; the rest come from the Trading Post.
const LOBBY_COLORS = [
  ['Orange', '#E2683C'], ['Blue', '#4A8FD4'], ['Yellow', '#EBC04A'], ['Purple', '#A06CC9'],
  ['Light Blue', '#8CCBF2'], ['Pink', '#F08DB8'], ['Red', '#D64545'], ['Green', '#4FA35A'],
  ['Teal', '#2A9D9A'], ['Coral', '#F48A6E'], ['Navy', '#2E4A8C'], ['Lavender', '#C3A8EE'],
].map(([name, hex], i) => ({ name, hex, owned: i < 8 }));
// Darker (amt < 0) or lighter (amt > 0) of a #RRGGBB color.
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16), to = amt < 0 ? 0 : 255, k = Math.abs(amt);
  const ch = (v) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0');
  return `#${ch(n >> 16)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
};
const LOBBY_LEVELS = ['EASY', 'MEDIUM', 'HARD', 'BLACK DIAMOND', 'CUSTOM'];
const LOBBY_PRESETS = ['LAST RULES', 'PRESET 1', 'PRESET 2'];
// How Hard?'s four levels, as the game's window shows them (config/difficulty.ts).
const LOBBY_HH = [
  { name: 'Easy', shape: 'circle', color: '#2E7D6B', button: '#2E7D6B', line: 'Grandpa might even let Grandma do this one on her own.', tiles: ['5 TILES A BIOME', '5 TILES A BIOME'],
    cards: [['INJURIES ALLOWED', '2', 'The 3rd passes them out'], ['CHALLENGES', '4 in 10 tiles'], ['STARTING TIER', 'Tier I', 'and gentle after that']] },
  { name: 'Medium', shape: 'square', color: '#2F6FA8', button: '#2F6FA8', line: 'The standard family hike.', tiles: ['7 TILES A BIOME', '7 TILES A BIOME'],
    cards: [['INJURIES ALLOWED', '1', 'The 2nd passes them out'], ['CHALLENGES', '5 in 10 tiles'], ['STARTING TIER', 'Tier I', 'rising each biome']] },
  { name: 'Hard', shape: 'triangle', color: '#C1502E', button: '#C1502E', line: 'For the more dedicated families.', tiles: ['6 TILES A BIOME', '6 TILES A BIOME'],
    cards: [['INJURIES ALLOWED', '1', 'The 2nd passes them out'], ['CHALLENGES', '7 in 10 tiles'], ['STARTING TIER', 'Tier II', 'a tier above Medium']],
    added: ['A storm in Biome 3, up a row each morning', 'More night events', 'The Woods Monster shows up more', 'Rare finds are a little rarer'] },
  { name: 'Black Diamond', shape: 'diamond', color: '#1F1F24', button: '#55545A', line: 'For only the most dedicated. How far can you get?', tiles: ['21 TILES · 3 AREAS', '21 TILES · 3 AREAS'],
    cards: [['INJURIES ALLOWED', 'None', 'The 1st passes them out'], ['CHALLENGES', 'Every tile'], ['STARTING TIER', 'Tier III', 'then IV, then V, an area each']],
    added: ['A storm the whole way', 'Scavenging drains Abundance twice as fast', 'No ranger station until the summit', 'Smog in the last area', 'The party shares 3 injuries', 'At most 3 items to start'] },
  // Online only: Custom as a fifth level, with the host's presets (the Custom Hike window's rules).
  { name: 'Custom', shape: 'gear', color: '#53636F', button: '#53636F', custom: true },
];
const LOBBY_LENGTHS = [['NORMAL', '2 BIOMES'], ['FULL', '3 BIOMES']];

const LobbyGame = {
  opts: { joiners: 2, view: 'host' },
  mount(root) {
    this.root = root;
    root.innerHTML = `
      <div class="g-bar">
        <div><div class="g-title">THE TRAILHEAD</div><div class="g-sub">The lobby, while players join (spec 87, section 2). Here the others are bots that join over time.</div></div>
        <div class="seg" data-k="joiners"><span class="lbl">OTHERS JOINING</span>${[1, 2, 3].map((n) => `<button data-v="${n}" class="${n === this.opts.joiners ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="seg" data-k="view"><span class="lbl">YOU ARE</span>${[['host', 'THE HOST'], ['join', 'JOINING']].map(([v, t]) => `<button data-v="${v}" class="${v === this.opts.view ? 'on' : ''}">${t}</button>`).join('')}</div>
        <button class="go" data-act="new">NEW ROOM</button>
      </div>
      <div class="lb-wrap">
        <div class="lb-stage"><canvas></canvas><div class="lb-tags"></div><button class="lb-pouch" data-act="pouch"></button><div class="lb-win hidden"></div></div>
        <div class="lb-side">
          <div class="lb-code"><span>ROOM CODE</span><b>K7Q2</b></div>
          <div class="lb-spots"></div>
          <div class="lb-best"></div>
          <button class="lb-start" disabled>START HIKE</button>
          <div class="lb-help">
            <p><b>WASD</b> or the arrow keys to walk, or click where to go.</p>
            <p><b>E</b> near something to use it. <b>E</b> at a stump to sit by the fire, then hold <b>E</b> to roast a marshmallow and let go when it's how you like it.</p>
            <p><b>Gather</b> at the bush, the woodpile, the rock, the ore vein, the game trail and the cooler, and <b>fish</b> at the top of the pond: E to cast, E again when it bites.</p>
            <p><b>E</b> at the <b>camp kitchen</b> or the <b>workbench</b>: recipes for what you've seen in the Gallery, made from your finds. <b>P</b> or the pouch: eat, show or give what you made. It all stays in the lobby.</p>
            <p><b>E</b> at your <b>tent</b>: your color and the Trading Post. <b>E</b> at the <b>board</b>: the hike's settings (the host picks them).</p>
            <p><b>1–4</b> to say something.</p>
            <p>Dribble the pinecone between the stumps on the pitch.</p>
            <p>Stand under the <b>trailhead</b> arch when you're ready. When everyone's there, the hike starts.</p>
          </div>
        </div>
      </div>
      <div class="g-overlay hidden"></div>`;
    this.canvas = root.querySelector('canvas');
    this.low = lowRes(LOBBY.W, LOBBY.H);
    this.canvas.width = LOBBY.W * 3; this.canvas.height = LOBBY.H * 3;
    root.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
      const k = b.parentElement.dataset.k; this.opts[k] = k === 'joiners' ? +b.dataset.v : b.dataset.v; this.mount(root);
    }));
    this.win = root.querySelector('.lb-win');
    this.win.addEventListener('click', (e) => this.winClick(e));
    root.querySelector('.lb-pouch').addEventListener('click', () => { if (this.s && !this.s.open) this.openWin('pouch'); });
    root.querySelector('[data-act="new"]').addEventListener('click', () => this.start());
    root.querySelector('.lb-start').addEventListener('click', () => this.go('THE HOST STARTED THE HIKE'));
    this.keys = {};
    this.onKey = (e) => {
      if (!this.s || !this.root.isConnected) return;
      const down = e.type === 'keydown';
      const k = e.key.toLowerCase();
      if (this.s.open) {
        // A window is open: E or Esc closes it, and nothing else moves you.
        if (down && !e.repeat && (k === 'e' || k === 'escape')) { this.closeWin(); e.preventDefault(); }
        return;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'e'].includes(k)) { this.keys[k] = down; e.preventDefault(); }
      if (down && !e.repeat && k === 'e') this.useStart(this.s.ppl[0]);
      if (!down && k === 'e') this.useEnd(this.s.ppl[0]);
      if (down && '1234'.includes(k)) this.say(this.s.ppl[0], LOBBY.says[+k - 1], +k === 4);
      if (down && !e.repeat && k === 'p') this.openWin('pouch');
    };
    if (this.boundKey) { window.removeEventListener('keydown', this.boundKey); window.removeEventListener('keyup', this.boundKey); }
    this.boundKey = this.onKey;
    window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey);
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.s.open) return;
      const r = this.canvas.getBoundingClientRect();
      this.s.ppl[0].target = { x: ((e.clientX - r.left) / r.width) * LOBBY.W, y: ((e.clientY - r.top) / r.height) * LOBBY.H };
    });
    this.start();
  },
  unmount() { cancelAnimationFrame(this.raf); window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); this.s = null; },
  start() {
    cancelAnimationFrame(this.raf);
    this.root.querySelector('.g-overlay').classList.add('hidden');
    this.closeWin(true);
    // Joining: Mom is the host, here from the start, and Wyatt joined her room.
    const join = this.opts.view === 'join';
    this.host = join ? 1 : 0;
    const ppl = [{ i: 0, x: 160, y: 200, sit: null, face: 1, here: true, bot: false, color: PLAYERS[0].color, pop: 0, pouch: { res: {}, made: [] } }];
    for (let k = 1; k <= this.opts.joiners; k++) {
      const early = join && k === 1;
      ppl.push({ i: k, sit: null, x: early ? 190 : 160, y: early ? 120 : 262, face: -1, here: early, pop: early ? 0 : null, bot: true, color: PLAYERS[k].color, joinAt: early ? 0 : 2 + k * 5 + Math.random() * 2, plan: null, mood: 40 + Math.random() * 20, pouch: { res: {}, made: [] } });
    }
    this.s = { t: 0, ppl, cone: { x: LOBBY.cone.x, y: LOBBY.cone.y, vx: 0, vy: 0 }, goals: 0, score: [0, 0], best: 0, bubbles: [], rings: [], skips: [], toasts: [], readyFor: 0, countdown: null, done: false, open: null,
      spots: Object.fromEntries(LOBBY.spots.map((o) => [o.id, { left: LOBBY.charges, at: 0 }])), pops: [], shows: [], tab: 'tool', embers: [], pick: {}, quality: 3,
      set: { level: 1, length: 0, boxes: null, preset: 0 }, hostTouched: false };
    this.s.set.boxes = this.defaultBoxes();
    this.last = performance.now();
    const loop = (now) => { const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (this.s) { this.step(dt); this.draw(); } this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  },
  // ---------- rules ----------
  blocked(x, y, r) {
    if (x < 4 || x > 316 || y < 4 || y > 252) return true;
    if (LOBBY.trees.some(([tx, ty, tr]) => Math.hypot(x - tx, y - ty) < tr * 0.7 + r)) return true;
    if (Math.hypot(x - LOBBY.fire.x, (y - LOBBY.fire.y) * 1.2) < LOBBY.fire.r + r) return true;
    if (LOBBY.stumps.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 3 + r)) return true;
    for (const p of this.s ? this.s.ppl : []) {
      if (p.pop === null || p.pop === undefined) continue;
      const T = LOBBY.tents[p.i], k = Math.min(1, Math.max(0, (y - (T.y - 15)) / 15));
      if (y > T.y - 16 - r && y < T.y - 1 && Math.abs(x - T.x) < 4 + 8 * k + r) return true;
    }
    const B = LOBBY.board; if (x > B.x - B.w / 2 - r && x < B.x + B.w / 2 + r && y > B.y - 4 && y < B.y + 14) return true;
    const L = LOBBY.lake; if (((x - L.x) / (L.rx + r)) ** 2 + ((y - L.y) / (L.ry + r)) ** 2 < 1 && !this.onDock(x, y)) return true;
    if (LOBBY.goals.some((g) => [g.y, g.y + g.h].some((sy) => Math.hypot(x - g.x, y - sy) < 4 + r))) return true;
    if (LOBBY.props.some(([px, py, pr]) => Math.hypot(x - px, y - py) < pr + r)) return true;
    for (const K of [LOBBY.kitchen, LOBBY.bench]) if (Math.abs(x - K.x) < K.w / 2 + r && y > K.y - 6 - r && y < K.y + 3 + r) return true;
    return false;
  },
  onDock(x, y) { const d = LOBBY.dock; return x > d.x - 2 && x < d.x + d.w && y > d.y - 4 && y < d.y + d.h + 2; },
  near(p) {
    const T = LOBBY.tents[p.i];
    if (p.pop !== null && Math.hypot(p.x - T.x, p.y - (T.y + 4)) < 12) return 'tent';
    const other = this.s.ppl.find((q) => q !== p && q.pop !== null && Math.hypot(p.x - LOBBY.tents[q.i].x, p.y - (LOBBY.tents[q.i].y + 4)) < 12);
    if (other) return { other };
    if (Math.abs(p.x - LOBBY.board.x) < LOBBY.board.w / 2 + 4 && p.y > LOBBY.board.y + 12 && p.y < LOBBY.board.y + 30) return 'board';
    if (p.sit !== undefined && p.sit !== null) return 'fire';
    const st = LOBBY.stumps.findIndex(([sx, sy]) => Math.hypot(p.x - sx, p.y - sy) < 9);
    if (st >= 0 && !this.s.ppl.some((q) => q !== p && q.sit === st)) return { stump: st };
    if (Math.hypot(p.x - LOBBY.fire.x, p.y - LOBBY.fire.y) < 24) return 'fire';
    if (this.onDock(p.x, p.y) || Math.hypot(p.x - (LOBBY.dock.x - 4), p.y - LOBBY.dock.y) < 12) return 'dock';
    const sp = LOBBY.spots.find((o) => Math.hypot(p.x - o.x, p.y - o.y) < o.r);
    if (sp) return { spot: sp };
    const K = LOBBY.kitchen; if (Math.abs(p.x - K.x) < 16 && p.y > K.y - 16 && p.y < K.y + 14) return 'kitchen';
    const W = LOBBY.bench; if (Math.abs(p.x - W.x) < 17 && p.y > W.y - 4 && p.y < W.y + 16) return 'bench';
    return null;
  },
  atTrailhead(p) { return p.here && !p.inTent && Math.abs(p.x - LOBBY.arch.x) < 18 && p.y < 44; },
  say(p, text, hop) { this.s.bubbles = this.s.bubbles.filter((b) => b.p !== p); this.s.bubbles.push({ p, text, until: this.s.t + 2.2 }); if (hop) p.hop = this.s.t; },
  useStart(p) {
    const n = this.near(p);
    if (n === 'tent') { p.inTent = true; p.x = LOBBY.tents[p.i].x; p.y = LOBBY.tents[p.i].y + 5; if (p === this.s.ppl[0]) this.openWin('tent'); return; }
    if (n === 'board') { if (p === this.s.ppl[0]) this.openWin('settings'); return; }
    if (n === 'kitchen' || n === 'bench') { if (p === this.s.ppl[0]) this.openWin(n); return; }
    if (n && n.spot) { this.gatherStart(p, n.spot); return; }
    if (n && n.stump !== undefined) { this.sitDown(p, n.stump); return; }
    if (n === 'fire') p.roast = { from: this.s.t };
    if (n === 'dock') {
      const skips = 1 + Math.floor(Math.random() * Math.random() * 8);
      this.s.skips.push({ x: LOBBY.dock.x + LOBBY.dock.w, y: LOBBY.dock.y + 4, n: skips, t: this.s.t });
      this.s.best = Math.max(this.s.best, skips);
      setTimeout(() => this.s && this.say(p, `${skips} SKIP${skips === 1 ? '' : 'S'}!`), 300 + skips * 160);
    }
  },
  useEnd(p) {
    // A hold let go early: chopping or mining stops, with nothing.
    if (p.act && !p.act.done) p.act = null;
    if (!p.roast) return;
    const k = this.s.t - p.roast.from; // seconds over the fire
    p.roast = null;
    const [a, b, c] = LOBBY.roast;
    this.say(p, k < a ? 'GOOEY' : k < b ? 'GOLDEN' : k < c ? 'TOASTY' : 'BURNT!');
  },
  // Sitting on a stump by the fire: you face the fire, and E (held) roasts a marshmallow. Moving stands you up.
  sitDown(p, k) {
    const [sx, sy] = LOBBY.stumps[k];
    p.sit = k; p.x = sx; p.y = sy - 1; p.target = null; p.face = sx < LOBBY.fire.x ? 1 : -1;
  },
  standUp(p) {
    if (p.sit === null || p.sit === undefined) return;
    const [sx, sy] = LOBBY.stumps[p.sit], dx = sx - LOBBY.fire.x, dy = sy - LOBBY.fire.y, d = Math.hypot(dx, dy) || 1;
    p.sit = null; p.roast = null;
    p.x = sx + (dx / d) * 9; p.y = sy + (dy / d) * 9;
  },
  // ---------- gathering, fishing, the pouch ----------
  gatherStart(p, sp) {
    const s = this.s;
    if (sp.fish) { this.fishE(p); return; }
    if (s.spots[sp.id].left <= 0) { this.say(p, 'NOTHING LEFT YET'); return; }
    if (sp.hold) { p.act = { spot: sp, from: s.t }; return; }
    this.gather(p, sp);
  },
  // One find from a spot: a resource by its weights, 1 (or [25%] of the time 2), into the pouch.
  gather(p, sp) {
    const s = this.s, st = s.spots[sp.id];
    if (!sp.fish) {
      if (st.left <= 0) { this.say(p, 'NOTHING LEFT YET'); return; }
      st.left--; if (!st.at) st.at = s.t;
    }
    const total = sp.gives.reduce((a, g) => a + g[1], 0); let roll = Math.random() * total, res = sp.gives[0][0];
    for (const [id, w] of sp.gives) { if (roll < w) { res = id; break; } roll -= w; }
    const have = p.pouch.res[res] || 0, got = Math.min(Math.random() < LOBBY.twoChance ? 2 : 1, LOBBY.pouchMax - have);
    if (got <= 0) { this.say(p, `NO ROOM FOR MORE ${RES_BY[res].name.toUpperCase()}`); return; }
    p.pouch.res[res] = have + got;
    s.pops.push({ p, img: `img/res/${res}.webp`, text: `+${got}`, t: s.t });
    if (s.open === 'pouch' || s.open === 'kitchen' || s.open === 'bench') this.renderWin();
  },
  // E at the fishing spot: cast; E again after the bite to catch; too soon or too late and it's gone.
  fishE(p) {
    const s = this.s, f = p.fish;
    if (!f) { p.fish = { biteAt: s.t + LOBBY.fishBite[0] + Math.random() * (LOBBY.fishBite[1] - LOBBY.fishBite[0]), from: s.t }; return; }
    p.fish = null;
    if (s.t < f.biteAt) this.say(p, 'TOO SOON');
    else this.gather(p, LOBBY.spots.find((o) => o.fish));
  },
  // Paying a recipe from the pouch: named resources first, then a part that wants one kind of a node,
  // then "any" from what's left most of. Returns what it would take, or null if the pouch is short.
  payFor(pouch, recipe) {
    const left = { ...pouch.res }, take = {};
    const use = (id, n) => { left[id] -= n; take[id] = (take[id] || 0) + n; };
    for (const part of recipe.filter((q) => q.ids)) {
      const id = part.ids.reduce((m, x) => ((left[x] || 0) > (left[m] || 0) ? x : m), part.ids[0]);
      if ((left[id] || 0) < part.n) return null; use(id, part.n);
    }
    for (const part of recipe.filter((q) => q.nodes)) {
      const pool = LOBBY_RES.filter((r) => part.nodes.includes(r.node));
      if (part.sameNode) {
        const node = part.nodes.find((nd) => pool.filter((r) => r.node === nd).reduce((a, r) => a + (left[r.id] || 0), 0) >= part.n);
        if (!node) return null;
        let need = part.n; for (const r of pool.filter((q) => q.node === node).sort((a, b) => (left[b.id] || 0) - (left[a.id] || 0))) { const k = Math.min(need, left[r.id] || 0); if (k) use(r.id, k); need -= k; }
      } else {
        let need = part.n; for (const r of pool.sort((a, b) => (left[b.id] || 0) - (left[a.id] || 0))) { const k = Math.min(need, left[r.id] || 0); if (k) use(r.id, k); need -= k; }
        if (need > 0) return null;
      }
    }
    for (const part of recipe.filter((q) => q.any)) {
      let need = part.n;
      while (need > 0) { const id = Object.keys(left).filter((x) => left[x] > 0).sort((a, b) => left[b] - left[a])[0]; if (!id) return null; use(id, 1); need--; }
    }
    return take;
  },
  make(p, item, q) {
    const s = this.s, take = this.payFor(p.pouch, item.recipe);
    if (!take) return false;
    for (const [id, n] of Object.entries(take)) p.pouch.res[id] -= n;
    const fixed = (LOBBY_ITEM_Q[item.id] || {}).fixed;
    p.pouch.made.push({ id: item.id, q: fixed || q || 3 });
    if (item.type === 'food') s.cookedAt = s.t;
    this.say(p, `${item.type === 'food' ? 'COOKED' : 'MADE'} ${aOrAn(item.name.toUpperCase())}!`);
    s.shows.push({ p, img: `img/items/${item.art}.webp`, t: s.t });
    return true;
  },
  // Who you can hand something to: the nearest other player within [28] px.
  giveTo(p) {
    const q = this.s.ppl.filter((o) => o !== p && o.here && !o.inTent).map((o) => [o, Math.hypot(o.x - p.x, o.y - p.y)]).filter(([, d]) => d < 28).sort((a, b) => a[1] - b[1])[0];
    return q ? q[0] : null;
  },
  useMade(p, k, how) {
    const s = this.s, m = p.pouch.made[k], item = m && LOBBY_ITEMS.find((x) => x.id === m.id);
    if (!item) return;
    if (how === 'eat') { p.pouch.made.splice(k, 1); this.say(p, 'YUM!', true); }
    if (how === 'show') s.shows.push({ p, img: `img/items/${item.art}.webp`, t: s.t });
    if (how === 'give') {
      const q = this.giveTo(p); if (!q) return;
      p.pouch.made.splice(k, 1); q.pouch.made.push(m);
      this.say(p, `FOR YOU, ${PLAYERS[q.i].name.toUpperCase()}!`);
      s.shows.push({ p: q, img: `img/items/${item.art}.webp`, t: s.t });
    }
  },
  move(p, dx, dy, dt) {
    const len = Math.hypot(dx, dy); if (!len) return false;
    if (p.sit !== null && p.sit !== undefined) this.standUp(p);
    const v = LOBBY.speed * dt, nx = p.x + (dx / len) * v, ny = p.y + (dy / len) * v;
    let moved = false;
    if (!this.blocked(nx, p.y, 4)) { p.x = nx; moved = true; }
    if (!this.blocked(p.x, ny, 4)) { p.y = ny; moved = true; }
    if (dx) p.face = dx > 0 ? 1 : -1;
    p.walk = (p.walk || 0) + dt;
    // Kick the pinecone.
    const c = this.s.cone, d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 7) { const k = LOBBY.kick; c.vx = ((c.x - p.x) / (d || 1)) * k; c.vy = ((c.y - p.y) / (d || 1)) * k; }
    return moved;
  },
  step(dt) {
    const s = this.s; s.t += dt;
    const me = s.ppl[0];
    let dx = (this.keys.d || this.keys.arrowright ? 1 : 0) - (this.keys.a || this.keys.arrowleft ? 1 : 0);
    let dy = (this.keys.s || this.keys.arrowdown ? 1 : 0) - (this.keys.w || this.keys.arrowup ? 1 : 0);
    if (dx || dy) me.target = null;
    else if (me.target) { dx = me.target.x - me.x; dy = me.target.y - me.y; if (Math.hypot(dx, dy) < 2) { me.target = null; dx = dy = 0; } }
    if (me.inTent || s.open) { dx = dy = 0; me.target = null; }
    else if (!this.move(me, dx, dy, dt) && me.target && (dx || dy)) me.target = null;
    // The others: bots here, players on their own devices in the game.
    for (const p of s.ppl.slice(1)) {
      if (!p.here) {
        if (s.t > p.joinAt) { p.here = true; p.pop = s.t; p.y = 250; p.plan = { kind: 'go', x: 150 + Math.random() * 20, y: 196 }; s.toasts.push({ text: `${PLAYERS[p.i].name.toUpperCase()} JOINED`, t: s.t }); p.here = false; const old = this.defaultBoxes(); p.here = true; this.fixHikers(old); }
        continue;
      }
      this.bot(p, dt);
    }
    // The spots' charges come back, one every [6] s.
    for (const st of Object.values(s.spots)) {
      if (st.left < LOBBY.charges && st.at && s.t - st.at > LOBBY.refill) { st.left++; st.at = st.left < LOBBY.charges ? s.t : 0; }
    }
    for (const p of s.ppl.filter((q) => q.here)) {
      // A hold that lasts long enough finds something.
      if (p.act && !p.act.done && s.t - p.act.from >= p.act.spot.hold) { p.act.done = true; this.gather(p, p.act.spot); p.act = null; }
      if (p.act && (this.near(p) || {}).spot !== p.act.spot) p.act = null;
      // A fish that bit and wasn't caught gets away; walking off reels in.
      if (p.fish && s.t > p.fish.biteAt + LOBBY.fishWindow) { p.fish = null; this.say(p, 'IT GOT AWAY'); }
      if (p.fish && !((this.near(p) || {}).spot || {}).fish) p.fish = null;
    }
    // A player with more than one hiker has the others following in a line.
    for (const p of s.ppl.filter((q) => q.here)) {
      p.trail = p.trail || [{ x: p.x, y: p.y }];
      const last = p.trail[0];
      if (Math.hypot(p.x - last.x, p.y - last.y) > 1.5) { p.trail.unshift({ x: p.x, y: p.y }); if (p.trail.length > 120) p.trail.pop(); }
      p.followers = this.followersOf(p);
      if (!p.inTent) for (const f of p.followers) {
        const cn = s.cone, d = Math.hypot(cn.x - f.x, cn.y - f.y);
        if (d < 6 && f.moving) { cn.vx = ((cn.x - f.x) / (d || 1)) * LOBBY.kick * 0.8; cn.vy = ((cn.y - f.y) / (d || 1)) * LOBBY.kick * 0.8; }
      }
    }
    // The pinecone rolls, bounces, and scores between the stumps.
    const c = s.cone;
    const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
    if (this.blocked(nx, c.y, 3)) c.vx *= -0.6; else c.x = nx;
    if (this.blocked(c.x, ny, 3)) c.vy *= -0.6; else c.y = ny;
    const f = Math.pow(LOBBY.coneDrag, dt); c.vx *= f; c.vy *= f;
    for (const [gi, g] of LOBBY.goals.entries()) {
      if (Math.abs(c.x - g.x) < 3 && c.y > g.y + 3 && c.y < g.y + g.h - 3 && Math.sign(c.vx) === -g.dir && !s.scoredAt) {
        s.goals++; s.score[gi] = (s.score[gi] + 1) % 10; s.scoredAt = s.t; s.goalAt = { gi, t: s.t };
        setTimeout(() => { if (this.s === s) { c.x = LOBBY.cone.x; c.y = LOBBY.cone.y; c.vx = c.vy = 0; s.scoredAt = 0; } }, 900);
      }
    }
    // Ready: everyone here, and everyone under the arch for 3 s.
    const here = s.ppl.filter((p) => p.here);
    const allReady = here.length >= 2 && here.every((p) => this.atTrailhead(p)) && !this.missing().length;
    s.readyFor = allReady ? s.readyFor + dt : 0;
    if (s.readyFor > 3 && !s.done) this.go("EVERYONE'S AT THE TRAILHEAD");
    this.side();
  },
  bot(p, dt) {
    const s = this.s;
    // Head for the trailhead after a while, or once Wyatt is waiting there.
    if (p.inTent) { if (s.t > p.inTent) { p.inTent = false; p.y += 2; p.plan = { kind: 'idle', until: s.t + 0.6 }; } return; }
    if (!p.plan || p.plan.kind === 'idle' && s.t > p.plan.until) {
      const ready = s.t - p.joinAt > p.mood || this.atTrailhead(s.ppl[0]) && s.t - p.joinAt > 6;
      const hostTurn = p.i === this.host && !s.hostTouched && s.t > 7;
      let pickOne = hostTurn ? 'board' : ready ? 'trail' : pick(Math.random, ['cone', 'cone', 'fire', 'fire', 'dock', 'tent', 'wander', 'say', 'gather', 'gather', 'gather', 'fish', 'make', 'eat']);
      const canMake = LOBBY_ITEMS.filter((it) => LOBBY_SEEN.has(it.id) && this.payFor(p.pouch, it.recipe));
      const food = p.pouch.made.findIndex((m) => (LOBBY_ITEMS.find((x) => x.id === m.id) || {}).type === 'food');
      if (pickOne === 'make' && !canMake.length) pickOne = 'gather';
      if (pickOne === 'eat' && food < 0) pickOne = 'gather';
      if (pickOne === 'gather') {
        const sp = pick(Math.random, LOBBY.spots.filter((o) => !o.fish && s.spots[o.id].left > 0));
        if (sp) p.plan = { kind: 'go', x: sp.at[0], y: sp.at[1], then: 'gather', spot: sp }; else pickOne = 'fish';
      }
      if (pickOne === 'fish') { const sp = LOBBY.spots.find((o) => o.fish); p.plan = { kind: 'go', x: sp.at[0], y: sp.at[1], then: 'fish' }; }
      if (pickOne === 'make') {
        const it = pick(Math.random, canMake), K = it.type === 'food' ? LOBBY.kitchen : LOBBY.bench;
        p.plan = { kind: 'go', x: K.x, y: it.type === 'food' ? K.y + 9 : K.y + 10, then: 'make', item: it };
      }
      if (pickOne === 'eat') { this.useMade(p, food, 'eat'); p.plan = { kind: 'idle', until: s.t + 1.5 }; }
      if (pickOne === 'board') p.plan = { kind: 'go', x: LOBBY.board.x - 4, y: LOBBY.board.y + 20, then: 'settings' };
      if (pickOne === 'tent') p.plan = { kind: 'go', x: LOBBY.tents[p.i].x, y: LOBBY.tents[p.i].y + 5, then: 'tent' };
      if (pickOne === 'trail') p.plan = { kind: 'go', x: 152 + p.i * 6, y: 34, then: 'stay' };
      if (pickOne === 'cone') p.plan = { kind: 'cone', until: s.t + 4 };
      if (pickOne === 'fire') {
        const free = LOBBY.stumps.map((st, k) => k).filter((k) => !s.ppl.some((q) => q.sit === k));
        if (free.length) {
          const k = pick(Math.random, free), [sx, sy] = LOBBY.stumps[k], dx = sx - LOBBY.fire.x, dy = sy - LOBBY.fire.y, d = Math.hypot(dx, dy);
          p.plan = { kind: 'go', x: sx + (dx / d) * 8, y: sy + (dy / d) * 8, then: 'roast', stump: k };
        } else p.plan = { kind: 'idle', until: s.t + 1 };
      }
      if (pickOne === 'dock') p.plan = { kind: 'go', x: LOBBY.dock.x + 14, y: LOBBY.dock.y + 4, then: 'dock' };
      if (pickOne === 'wander') p.plan = { kind: 'go', x: 60 + Math.random() * 200, y: 90 + Math.random() * 100 };
      if (pickOne === 'say') { this.say(p, pick(Math.random, LOBBY.says), Math.random() < 0.3); p.plan = { kind: 'idle', until: s.t + 1.5 }; }
    }
    const pl = p.plan;
    // Stuck on something: step aside for a moment, then try again.
    if (p.detour && s.t < p.detour.until) { this.move(p, p.detour.dx, p.detour.dy, dt); return; }
    p.track = p.track || { x: p.x, y: p.y, t: s.t };
    if (s.t - p.track.t > 0.6) {
      const went = Math.hypot(p.x - p.track.x, p.y - p.track.y);
      if (went < 3 && (pl.kind === 'go' || pl.kind === 'cone')) { const a = Math.random() * 6.28; p.detour = { dx: Math.cos(a), dy: Math.sin(a), until: s.t + 0.7 }; }
      p.track = { x: p.x, y: p.y, t: s.t };
    }
    if (pl.kind === 'go') {
      const dx = pl.x - p.x, dy = pl.y - p.y;
      const stuck = !this.move(p, dx, dy, dt);
      if (Math.hypot(dx, dy) < 3 || stuck && Math.random() < 0.02) {
        if (pl.then === 'roast') {
          if (!s.ppl.some((q) => q !== p && q.sit === pl.stump)) { this.sitDown(p, pl.stump); this.useStart(p); p.plan = { kind: 'roast', until: s.t + 0.8 + Math.random() * 7.5 }; }
          else p.plan = { kind: 'idle', until: s.t + 0.5 };
        }
        else if (pl.then === 'gather') { this.useStart(p); p.plan = pl.spot.hold ? { kind: 'hold', until: s.t + pl.spot.hold + 0.15 } : { kind: 'idle', until: s.t + 0.9 }; }
        else if (pl.then === 'fish') { if (!p.fish) this.fishE(p); p.plan = { kind: 'fishing', react: 0.15 + Math.random() * 0.9 }; }
        else if (pl.then === 'make') { p.plan = { kind: 'idle', until: s.t + 1.8 }; setTimeout(() => { if (this.s === s) this.make(p, pl.item, 1 + Math.floor(Math.random() * 5)); }, 1400); }
        else if (pl.then === 'dock') { this.useStart(p); p.plan = { kind: 'idle', until: s.t + 1.6 }; }
        else if (pl.then === 'stay') p.plan = { kind: 'stay' };
        else if (pl.then === 'tent') { p.inTent = s.t + 3 + Math.random() * 3; p.x = LOBBY.tents[p.i].x; p.y = LOBBY.tents[p.i].y + 5; }
        else if (pl.then === 'settings') {
          s.hostTouched = true; p.plan = { kind: 'idle', until: s.t + 1.5 };
          setTimeout(() => { if (this.s === s) this.setSetting('length', 1, p); }, 1200);
        }
        else p.plan = { kind: 'idle', until: s.t + 0.5 + Math.random() };
      }
    } else if (pl.kind === 'roast' && s.t > pl.until) { this.useEnd(p); p.plan = { kind: 'idle', until: s.t + 1.5 + Math.random() * 3 }; }
    else if (pl.kind === 'hold' && s.t > pl.until) { this.useEnd(p); p.plan = { kind: 'idle', until: s.t + 0.6 }; }
    else if (pl.kind === 'fishing') {
      if (!p.fish) p.plan = { kind: 'idle', until: s.t + 1 };
      else if (s.t > p.fish.biteAt + pl.react) { this.fishE(p); p.plan = { kind: 'idle', until: s.t + 1 }; }
    }
    else if (pl.kind === 'cone') {
      const c = s.cone, goal = LOBBY.goals[p.i % 2];
      // Get behind the pinecone and push it toward a goal.
      const bx = c.x + (c.x - goal.x > 0 ? 6 : -6), by = c.y + (c.y - (goal.y + goal.h / 2)) * 0.2;
      this.move(p, bx - p.x, by - p.y, dt);
      if (s.t > pl.until) p.plan = { kind: 'idle', until: s.t + 0.5 };
    } else if (pl.kind === 'stay') {
      if (!this.atTrailhead(s.ppl[0]) && s.t % 7 < dt) this.say(p, 'WAITING AT THE TRAILHEAD');
    }
  },
  go(why) {
    const s = this.s; s.done = true;
    const ov = this.root.querySelector('.g-overlay');
    ov.innerHTML = `<div class="g-card"><div class="big">TO HIKER SELECT!</div><p>${why}. In the game, every device now opens Hiker Select (spec 87, section 3), with the board's settings: ${this.boardWords().join(' · ')}.</p><p class="mute">Pinecone goals: ${s.goals} · Best skip: ${s.best}</p><button class="go" data-act="again">BACK TO THE TRAILHEAD</button></div>`;
    this.closeWin(true);
    ov.classList.remove('hidden');
    ov.querySelector('[data-act="again"]').onclick = () => this.start();
  },
  side() {
    const s = this.s;
    const spots = this.root.querySelector('.lb-spots');
    const rows = [0, 1, 2, 3].map((i) => {
      const p = s.ppl[i];
      if (!p) return `<div class="lb-spot empty">WAITING FOR A PLAYER…</div>`;
      const state = !p.here ? 'JOINING…' : p.inTent ? 'IN THE TENT' : this.atTrailhead(p) ? 'AT THE TRAILHEAD' : 'HERE';
      const links = this.host === 0 ? ['HOST', 'LOCAL · 38 MS', 'INTERNET · 92 MS', 'RELAY · 140 MS'] : ['INTERNET · 92 MS', 'HOST', 'LOCAL · 38 MS', 'RELAY · 140 MS'];
      return `<div class="lb-spot ${p.here ? '' : 'dim'}"><i style="background:${p.color}"></i><b>${PLAYERS[i].name.toUpperCase()}</b><span class="st ${state === 'AT THE TRAILHEAD' ? 'ready' : ''}">${state}</span><span class="ln">${links[i]}</span></div>`;
    }).join('');
    if (spots.dataset.v !== rows) { spots.innerHTML = rows; spots.dataset.v = rows; }
    const best = this.root.querySelector('.lb-best'), bt = [s.goals ? `GOALS ${s.score[0]} · ${s.score[1]}` : '', s.best ? `BEST SKIP ${s.best}` : ''].filter(Boolean).join('   ');
    if (best.textContent !== bt) best.textContent = bt;
    const start = this.root.querySelector('.lb-start');
    const st = this.host === 0 ? 'START HIKE' : 'MOM STARTS THE HIKE';
    if (start.textContent !== st) start.textContent = st;
    start.disabled = this.host !== 0 || s.ppl.filter((p) => p.here).length < 2 || s.done || this.missing().length > 0;
  },
  // ---------- drawing (320 x 240, in the greens) ----------
  draw() {
    const s = this.s, c = this.low.c;
    PX.grass(c, 0, 0, 320, 240, G[7], 41);
    // Dirt paths: arrivals from the bottom, the trail out the top, and the clearing.
    PX.blob(c, 160, 128, 104, 64, { o: G[6], f: G[7] });
    for (let y = 0; y < 240; y++) { const w = y < 60 ? 12 : y > 190 ? 11 : 0; if (w) PX.r(c, 160 - w, y, w * 2, 1, (y % 7 === 0) ? G[6] : G[8]); }
    for (let k = 0; k < 70; k++) PX.r(c, 80 + ((k * 37) % 160), 80 + ((k * 23) % 96), 1, 1, G[6]);
    // The pinecone pitch on the left: mown grass, a halfway line, and stump goals.
    { const [a, b] = LOBBY.goals; PX.r(c, a.x, a.y - 4, b.x - a.x, a.h + 8, G[8]); PX.r(c, a.x + 1, a.y - 3, b.x - a.x - 2, a.h + 6, G[7]);
      for (let y = a.y - 2; y < a.y + a.h + 4; y += 3) PX.r(c, Math.round((a.x + b.x) / 2), y, 1, 1, G[8]);
      for (let k = 0; k < 16; k++) PX.r(c, a.x + 3 + ((k * 13) % (b.x - a.x - 6)), a.y + ((k * 7) % a.h), 1, 1, G[6]); }
    for (const g of LOBBY.goals) {
      [g.y, g.y + g.h].forEach((sy) => { PX.blob(c, g.x, sy, 4, 3, { o: G[1], f: G[5], s: G[4] }); PX.blob(c, g.x, sy - 1, 2, 1, { o: G[4], f: G[8] }); });
      for (let y = g.y + 4; y < g.y + g.h - 3; y += 3) PX.r(c, g.x, y, 1, 1, G[6]);
    }
    // The lake and the dock.
    const L = LOBBY.lake;
    PX.blob(c, L.x, L.y, L.rx, L.ry, { o: G[3], f: G[5], s: G[4] });
    for (let k = 0; k < 9; k++) PX.r(c, L.x - 30 + ((k * 19) % 60), L.y - 14 + ((k * 11) % 26), 5, 1, G[6]);
    const D = LOBBY.dock; PX.r(c, D.x - 1, D.y - 1, D.w + 2, D.h + 2, G[1]); PX.r(c, D.x, D.y, D.w, D.h, G[6]); for (let x = D.x + 3; x < D.x + D.w; x += 4) PX.r(c, x, D.y, 1, D.h, G[5]);
    // The settings board and the trailhead arch.
    const B = LOBBY.board, bl = B.x - B.w / 2, bt = B.y - B.h / 2;
    PX.r(c, bl + 4, bt + B.h - 2, 2, 14, G[1]); PX.r(c, bl + B.w - 6, bt + B.h - 2, 2, 14, G[1]);
    PX.r(c, bl, bt, B.w, B.h, G[1]); PX.r(c, bl + 1, bt + 1, B.w - 2, B.h - 2, G[5]);
    for (let y = bt + 4; y < bt + B.h - 1; y += 5) PX.r(c, bl + 1, y, B.w - 2, 1, G[4]);
    // Three notes pinned on it: the level, the length, the hikers.
    [[bl + 4, bt + 3, 11, 14], [bl + 17, bt + 4, 11, 13], [bl + 30, bt + 3, 10, 14]].forEach(([x, y, w, hh], k) => {
      PX.r(c, x, y, w, hh, G[9]); PX.r(c, x + Math.floor(w / 2), y + 1, 1, 1, G[1]);
      for (let ln = 0; ln < 3; ln++) PX.r(c, x + 2, y + 4 + ln * 3, w - 4 - ((ln + k) % 2) * 2, 1, G[5]);
    });
    if (s.setAt && s.t - s.setAt < 1) PX.r(c, bl - 1, bt - 1, B.w + 2, 1, G[9]);
    const A = LOBBY.arch; PX.r(c, A.x - 18, A.y - 14, 3, 30, G[1]); PX.r(c, A.x + 15, A.y - 14, 3, 30, G[1]); PX.r(c, A.x - 22, A.y - 18, 44, 7, G[1]); PX.r(c, A.x - 21, A.y - 17, 42, 5, G[5]); PX.r(c, A.x - 14, A.y - 15, 28, 1, G[8]);
    if (s.readyFor > 0) { const k = Math.min(1, s.readyFor / 3); PX.r(c, A.x - 16, A.y + 18, Math.round(32 * k), 2, G[9]); }
    // The campfire's glow on the ground, breathing with the flames.
    { const F = LOBBY.fire, k = Math.sin(s.t * 3.1) * Math.sin(s.t * 1.7 + 1), rx = 21 + k, ry = 13 + k * 0.6;
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        const d = (x / rx) ** 2 + (y / ry) ** 2;
        if (d < 0.45 || (d < 1 && (Math.round(x) + Math.round(y)) % 2 === 0 && d < 0.75 + 0.25 * ((x * 7 + y * 3) % 3) / 2)) PX.r(c, F.x + x, F.y + 3 + y, 1, 1, G[8]);
      } }
    // Trees, back to front, with everyone and the tents in between.
    const things = [...LOBBY.trees.map((t) => ({ y: t[1], draw: () => PX.tree(c, Math.round(t[0]), Math.round(t[1]), Math.round(t[2])) })),
      ...s.ppl.filter((p) => p.pop !== null).map((p) => ({ y: LOBBY.tents[p.i].y, draw: () => this.drawTent(c, p) })),
      ...s.ppl.filter((p) => p.here && !p.inTent).map((p) => ({ y: p.y, draw: () => this.drawHiker(c, p) })),
      ...s.ppl.filter((p) => p.here && !p.inTent).flatMap((p) => (p.followers || []).map((f) => ({ y: f.y, draw: () => this.drawHiker(c, { ...f, color: p.color, hop: null, roast: null }) }))),
      ...this.props(c),
      ...LOBBY.stumps.map(([sx, sy]) => ({ y: sy + 0.5, draw: () => { PX.blob(c, sx, sy + 1, 4, 3, { o: G[1], f: G[5], s: G[4] }); PX.blob(c, sx, sy, 3, 1, { o: G[4], f: G[8] }); PX.r(c, sx, sy, 1, 1, G[6]); } })),
      { y: LOBBY.fire.y, draw: () => this.drawFire(c) },
      { y: s.cone.y, draw: () => { PX.blob(c, Math.round(s.cone.x), Math.round(s.cone.y), 3, 2, { o: G[1], f: G[4], s: G[3] }); PX.r(c, Math.round(s.cone.x) - 1, Math.round(s.cone.y) - 1, 1, 1, G[6]); } }];
    things.sort((a, b2) => a.y - b2.y).forEach((t) => t.draw());
    // Fishing lines and bobbers, and the bar over a hold (chopping, mining).
    for (const p of s.ppl.filter((q) => q.here && !q.inTent)) {
      if (p.fish) {
        const bite = s.t >= p.fish.biteAt, bx = 262, by = 172 + (bite ? 2 : Math.round(Math.sin(s.t * 3)));
        PX.line(c, Math.round(p.x) + 4, Math.round(p.y) - 7, bx, by, G[8]);
        PX.r(c, bx - 1, by - 1, 3, 3, G[1]); PX.r(c, bx, by - 1, 1, 1, G[9]); PX.r(c, bx, by, 1, 1, RED);
        if (bite) for (let a = 0; a < 18; a++) PX.r(c, bx + Math.cos(a / 18 * 6.28) * 6, by + 1 + Math.sin(a / 18 * 6.28) * 2.5, 1, 1, G[8]);
      }
      if (p.act && !p.act.done) {
        const k = Math.min(1, (s.t - p.act.from) / p.act.spot.hold), x = Math.round(p.x) - 7, y = Math.round(p.y) - 25;
        PX.r(c, x - 1, y - 1, 16, 4, G[0]); PX.r(c, x, y, Math.round(14 * k), 2, G[9]);
      }
    }
    // Skipping stones.
    for (const r0 of s.rings) { const k = s.t - r0.t; if (k > 1.2) continue; for (let a = 0; a < 40; a++) PX.r(c, r0.x + Math.cos(a / 40 * 6.28) * (6 + k * 22), r0.y + Math.sin(a / 40 * 6.28) * (4 + k * 14), 1, 1, G[9]); }
    for (const sk of s.skips) {
      const k = (s.t - sk.t) / 0.16;
      for (let j = 0; j < sk.n; j++) { if (k < j || k > j + 4) continue; const x = sk.x + 8 + j * 10, y = sk.y - 2 + j * 1.5, rr = 1 + (k - j); for (let a = 0; a < 16; a++) PX.r(c, x + Math.cos(a / 16 * 6.28) * rr * 1.6, y + Math.sin(a / 16 * 6.28) * rr * 0.7, 1, 1, G[8]); }
    }
    s.rings = s.rings.filter((r0) => s.t - r0.t < 1.2); s.skips = s.skips.filter((sk) => s.t - sk.t < 2.5);
    // To the screen, 3 px a pixel.
    const d = this.canvas.getContext('2d');
    d.imageSmoothingEnabled = false;
    d.drawImage(this.low.cv, 0, 0, this.canvas.width, this.canvas.height);
    this.drawTags();
  },
  // Where each follower stands: back along the leader's trail, a step apart.
  followersOf(p) {
    const n = Math.max(0, this.boxesOf(p.i) - 1), out = [], gap = 11, tr = p.trail || [];
    for (let j = 1; j <= n; j++) {
      let want = gap * j, at = tr[tr.length - 1] || p, prev = { x: p.x, y: p.y };
      for (const pt of tr) { const d = Math.hypot(pt.x - prev.x, pt.y - prev.y); if (want <= d) { const k = want / (d || 1); at = { x: prev.x + (pt.x - prev.x) * k, y: prev.y + (pt.y - prev.y) * k }; break; } want -= d; prev = pt; at = pt; }
      const old = p.followers && p.followers[j - 1];
      out.push({ x: at.x, y: at.y, moving: !!old && Math.hypot(old.x - at.x, old.y - at.y) > 0.2, walk: (old && old.walk || 0) + (old && Math.hypot(old.x - at.x, old.y - at.y) > 0.2 ? 0.016 : 0), face: old && at.x !== old.x ? (at.x > old.x ? 1 : -1) : (old ? old.face : p.face) });
    }
    return out;
  },
  // The gathering spots, the camp kitchen and the workbench, in the greens. Each is a thing
  // drawn back to front with the trees and hikers. A spot shows how many finds it has left.
  props(c) {
    const s = this.s, left = (id) => s.spots[id].left, out = [];
    const add = (y, draw) => out.push({ y, draw });
    const box = (x, y, w, h, o, f) => { PX.r(c, x, y, w, h, o); PX.r(c, x + 1, y + 1, w - 2, h - 2, f); };
    add(96, () => { // the bush, with mushrooms and grass at its foot, one per find left
      [[34, 93, 6, 5], [46, 93, 6, 5], [40, 88, 7, 5]].forEach(([x, y, rx, ry]) => PX.blob(c, x, y, rx, ry, { o: G[1], f: G[5], s: G[4] }));
      [[35, 85], [41, 84], [44, 88], [33, 90], [38, 91], [47, 90], [42, 94], [30, 94], [49, 95]].forEach(([x, y]) => { PX.r(c, x, y, 1, 1, G[7]); PX.r(c, x + 1, y, 1, 1, G[6]); });
      for (let k = 0; k < left('bush'); k++) {
        const x = 33 + k * 6;
        if (k % 2) { PX.r(c, x, 98, 1, 2, G[6]); PX.r(c, x + 2, 97, 1, 3, G[6]); PX.r(c, x + 1, 98, 1, 2, G[7]); }
        else { PX.r(c, x, 97, 3, 1, G[1]); PX.r(c, x, 96, 3, 1, G[8]); PX.r(c, x + 1, 98, 1, 2, G[9]); }
      }
    });
    add(49, () => { // the rock (pale), with chips at its foot
      const X = 197, Y = 46;
      PX.blob(c, X, Y, 7, 5, { o: G[1], f: G[8], s: G[7] }); PX.line(c, X - 4, Y - 2, X, Y + 1, G[4]); PX.line(c, X, Y + 1, X + 3, Y - 3, G[4]);
      for (let k = 0; k < left('rock'); k++) { PX.r(c, X - 8 + k * 7, Y + 6, 3, 2, G[1]); PX.r(c, X - 7 + k * 7, Y + 6, 1, 1, G[8]); }
    });
    add(45, () => { // the ore vein: a darker boulder with veins and a glint for each find left
      const X = 226, Y = 43;
      PX.blob(c, X, Y, 9, 6, { o: G[1], f: G[5], s: G[3] });
      PX.line(c, X - 8, Y - 2, X - 2, Y + 2, G[2]); PX.line(c, X - 2, Y + 2, X + 7, Y - 3, G[2]); PX.line(c, X, Y - 4, X + 2, Y + 4, G[2]);
      [[X - 5, Y - 2], [X + 4, Y - 1], [X - 1, Y + 3]].slice(0, left('ore')).forEach(([x, y]) => { PX.r(c, x, y, 2, 2, G[9]); PX.r(c, x - 1, y, 1, 1, G[8]); PX.r(c, x + 2, y + 1, 1, 1, G[8]); PX.r(c, x, y - 1, 1, 1, G[8]); });
    });
    add(136, () => { // the chopping stump with its axe, and split logs stacked end-on, one per find left
      PX.blob(c, 281, 134, 5, 3, { o: G[1], f: G[5], s: G[4] }); PX.blob(c, 281, 133, 3, 1, { o: G[4], f: G[8] });
      PX.line(c, 279, 132, 275, 126, G[1], 2); PX.r(c, 271, 123, 5, 4, G[1]); PX.r(c, 272, 124, 3, 2, G[8]);
      [[264, 141], [269, 141], [266, 137]].slice(0, left('tree')).forEach(([x, y]) => { PX.blob(c, x, y, 2, 2, { o: G[1], f: G[7], s: G[6] }); PX.r(c, x, y, 1, 1, G[4]); });
    });
    add(44, () => { // the game trail: a fallen log, paw prints, and tufts of fur or old bones, one per find left
      box(69, 38, 18, 5, G[1], G[4]); PX.r(c, 70, 39, 16, 1, G[5]); PX.r(c, 86, 39, 1, 3, G[8]); PX.r(c, 72, 41, 3, 1, G[3]);
      for (let k = 0; k < 6; k++) { const x = 56 + k * 6, y = 50 + (k % 2) * 3; PX.r(c, x, y + 1, 2, 2, G[4]); PX.r(c, x - 1, y, 1, 1, G[4]); PX.r(c, x + 2, y, 1, 1, G[4]); }
      for (let k = 0; k < left('tracks'); k++) {
        const x = 72 + k * 5;
        if (k % 2) { PX.r(c, x, 46, 4, 1, G[9]); PX.r(c, x - 1, 45, 1, 3, G[9]); PX.r(c, x + 4, 45, 1, 3, G[9]); }
        else { PX.r(c, x, 45, 3, 2, G[8]); PX.r(c, x + 1, 44, 1, 1, G[9]); }
      }
    });
    add(213, () => { // the cooler
      box(82, 205, 13, 9, G[1], G[9]); PX.r(c, 83, 206, 11, 2, G[7]); PX.r(c, 83, 210, 11, 1, G[6]); PX.r(c, 86, 203, 5, 2, G[1]); PX.r(c, 87, 204, 3, 1, G[6]);
      if (left('cooler') === 0) PX.r(c, 84, 208, 9, 1, G[5]);
    });
    add(208, () => { // the camp kitchen: a table, a stove with a pot on, a cutting board; steam after cooking
      const K = LOBBY.kitchen, x = K.x - K.w / 2;
      PX.r(c, x + 2, K.y - 4, 2, 9, G[1]); PX.r(c, x + K.w - 4, K.y - 4, 2, 9, G[1]);
      box(x, K.y - 7, K.w, 4, G[1], G[7]); PX.r(c, x + 1, K.y - 5, K.w - 2, 1, G[5]);
      box(x + 3, K.y - 13, 11, 6, G[1], G[3]); PX.r(c, x + 5, K.y - 9, 1, 1, G[8]); PX.r(c, x + 8, K.y - 9, 1, 1, G[8]);
      const fl = Math.floor(s.t * 6) % 2; PX.r(c, x + 5, K.y - 14, 7, 1, G[1]); PX.r(c, x + 6 + fl, K.y - 15, 1, 1, G[9]); PX.r(c, x + 9 - fl, K.y - 15, 1, 1, G[9]);
      box(x + 4, K.y - 21, 9, 6, G[1], G[5]); PX.r(c, x + 3, K.y - 21, 11, 1, G[1]); PX.r(c, x + 8, K.y - 22, 1, 1, G[1]); PX.r(c, x + 5, K.y - 19, 2, 1, G[7]);
      box(x + 15, K.y - 10, 8, 3, G[1], G[8]); PX.r(c, x + 16, K.y - 11, 5, 1, G[9]);
      if (s.cookedAt && s.t - s.cookedAt < 3) for (let k = 0; k < 3; k++) PX.r(c, x + 6 + k * 2, K.y - 25 - ((s.t * 8 + k * 3) % 6), 1, 1, G[9]);
    });
    add(50, () => { // the workbench: a saw, a hammer and a vise on top, planks underneath
      const W = LOBBY.bench, x = W.x - W.w / 2;
      PX.r(c, x + 2, W.y - 4, 2, 9, G[1]); PX.r(c, x + W.w - 4, W.y - 4, 2, 9, G[1]); PX.r(c, x + 3, W.y + 1, W.w - 6, 2, G[1]); PX.r(c, x + 4, W.y + 1, W.w - 8, 1, G[6]);
      box(x, W.y - 7, W.w, 4, G[1], G[7]); PX.r(c, x + 1, W.y - 5, W.w - 2, 1, G[5]);
      box(x + 3, W.y - 11, 10, 4, G[1], G[8]); for (let k = 0; k < 4; k++) PX.r(c, x + 4 + k * 2, W.y - 8, 1, 1, G[1]); box(x + 1, W.y - 12, 3, 5, G[1], G[4]);
      PX.r(c, x + 16, W.y - 12, 1, 5, G[2]); box(x + 14, W.y - 13, 5, 3, G[1], G[6]);
      box(x + 20, W.y - 11, 5, 4, G[1], G[3]); PX.r(c, x + 21, W.y - 12, 3, 1, G[1]);
    });
    add(158, () => { // the fishing rock on the pond's top shore, a bucket, and a rod leaning on it
      PX.blob(c, 258, 158, 7, 2, { o: G[1], f: G[7] });
      box(243, 151, 7, 6, G[1], G[5]); PX.r(c, 244, 152, 5, 1, G[7]);
      if (!s.ppl.some((q) => q.fish)) PX.line(c, 245, 151, 238, 139, G[2]);
    });
    return out;
  },
  // The campfire: a ring of stones, crossed logs, three flickering tongues and rising embers.
  drawFire(c) {
    const s = this.s, F = LOBBY.fire, t = s.t;
    // Back stones, logs, embers bed, flames, then the front stones over their feet.
    const stone = (a) => { const ang = (a / 14) * Math.PI * 2; PX.blob(c, F.x + Math.cos(ang) * 13, F.y + 3 + Math.sin(ang) * 7, 3, 2, { o: G[1], f: a % 2 ? G[6] : G[5], s: G[4] }); };
    for (let a = 7; a < 14; a++) stone(a);
    PX.blob(c, F.x, F.y + 3, 10, 5, { o: G[2], f: G[3] });
    PX.line(c, F.x - 9, F.y + 6, F.x + 8, F.y - 1, G[1], 3); PX.line(c, F.x - 8, F.y + 5, F.x + 7, F.y - 1, G[5], 1);
    PX.line(c, F.x - 8, F.y - 1, F.x + 9, F.y + 6, G[1], 3); PX.line(c, F.x - 7, F.y - 1, F.x + 8, F.y + 5, G[4], 1);
    PX.blob(c, F.x, F.y + 3, 6, 2, { o: G[8], f: G[9] });
    // The flames as one shape: five tongues, each flickering on its own, outlined dark so they read on the grass.
    const px = new Map();
    [[-7, 0.9, 9, 2], [7, 1.3, 8, 2], [-3, 2.1, 14, 3], [4, 0.4, 13, 3], [0, 1.7, 20, 3]].forEach(([dx, ph, h0, w0], k) => {
      const h = Math.round(h0 + Math.sin(t * 9 + ph * 3) * 2.5 + Math.sin(t * 13 + k) * 1.5), sway = Math.sin(t * 5 + ph * 2) * 1.8;
      for (let y = 0; y < h; y++) {
        const f = y / h, w = Math.max(0, Math.round((1 - f) * w0)), x0 = F.x + dx + Math.round(sway * f * f * 2);
        for (let x = x0 - w; x <= x0 + w; x++) {
          const key = `${x},${F.y + 2 - y}`, core = f < 0.4 && Math.abs(x - x0) < w * 0.6 ? 2 : f < 0.75 ? 1 : 0;
          px.set(key, Math.max(px.get(key) ?? -1, core));
        }
      }
    });
    for (const key of px.keys()) { const [x, y] = key.split(',').map(Number); for (const [ax, ay] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) if (!px.has(`${x + ax},${y + ay}`)) PX.r(c, x + ax, y + ay, 1, 1, G[2]); }
    for (const [key, v] of px) { const [x, y] = key.split(',').map(Number); PX.r(c, x, y, 1, 1, [G[6], G[8], G[9]][v]); }
    for (let a = 0; a < 7; a++) stone(a);
    if (!s.lastEmber || t - s.lastEmber > 0.12) { s.lastEmber = t; s.embers.push({ x: F.x + (Math.random() - 0.5) * 8, y: F.y - 10, vx: (Math.random() - 0.5) * 6, vy: -14 - Math.random() * 10, t }); }
    s.embers = s.embers.filter((e) => t - e.t < 1.3);
    for (const e of s.embers) { const k = t - e.t; PX.r(c, e.x + e.vx * k + Math.sin(k * 6 + e.x) * 1.5, e.y + e.vy * k, 1, 1, k < 0.7 ? G[9] : G[7]); }
  },
  drawTent(c, p) {
    // A pup tent in the player's color, popping up when they join.
    const T = LOBBY.tents[p.i], k = Math.min(1, (this.s.t - p.pop) / 0.35);
    const h = Math.max(2, Math.round(15 * k)), w = 11 * (0.4 + 0.6 * k), x = T.x, y = T.y;
    PX.r(c, x - 13, y, 26, 2, 'rgba(17,26,16,0.35)');
    const dark = shade(p.color, -0.35);
    for (let r = 0; r <= h; r++) {
      const half = Math.round((w * r) / h), yy = y - h + r;
      PX.r(c, x - half - 1, yy, half * 2 + 3, 1, G[0]);
      if (half > 0) { PX.r(c, x - half, yy, half + 1, 1, p.color); PX.r(c, x + 1, yy, half, 1, dark); }
    }
    PX.r(c, x - w - 2, y, w * 2 + 5, 1, G[0]);
    // The door: open and dark, or lit when someone is inside.
    const dh = Math.round(h * 0.6);
    for (let r = 0; r < dh; r++) { const half = Math.round((4 * r) / dh); PX.r(c, x - half, y - dh + r, half * 2 + 1, 1, p.inTent ? shade(p.color, 0.45) : G[0]); }
    if (p.inTent) PX.r(c, x, y - 3, 1, 1, G[9]);
    // A pennant on top, and pegs.
    if (k === 1) { PX.r(c, x, y - h - 4, 1, 4, G[0]); PX.r(c, x + 1, y - h - 4, 3, 2, p.color); }
    PX.r(c, x - w - 4, y - 1, 1, 2, G[1]); PX.r(c, x + w + 4, y - 1, 1, 2, G[1]);
    if (k < 1) for (let d = 0; d < 6; d++) PX.r(c, x - 12 + d * 5, y - 1 - (d % 2) * 2, 1, 1, G[9]);
  },
  drawHiker(c, p) {
    const hop = p.hop && this.s.t - p.hop < 0.4 ? Math.round(Math.sin(((this.s.t - p.hop) / 0.4) * Math.PI) * 5) : 0;
    const bob = (p.walk || 0) % 0.3 < 0.15 ? 0 : 1;
    const sit = p.sit !== null && p.sit !== undefined;
    if (!sit) PX.r(c, Math.round(p.x) - 4, Math.round(p.y) + 4, 8, 2, 'rgba(17,26,16,0.35)');
    PX.hiker(c, Math.round(p.x) - 6, Math.round(p.y) - 8 - hop - (sit ? -1 : bob), p.color);
    if (p.roast) {
      // A stick with a marshmallow: white, then golden, then burnt.
      const k = this.s.t - p.roast.from;
      const [ra, rb, rc] = LOBBY.roast;
      const col = k < ra ? G[9] : k < rb ? '#E6C13D' : k < rc ? '#9a6a3a' : G[0];
      const sx = Math.round(p.x) + (p.x > LOBBY.fire.x ? -6 : 6), dir = p.x > LOBBY.fire.x ? -1 : 1;
      PX.line(c, Math.round(p.x), Math.round(p.y) - 3, sx + dir * 6, Math.round(p.y) - 7, G[1]);
      PX.r(c, sx + dir * 6 - 1, Math.round(p.y) - 9, 3, 3, col);
    }
  },
  drawTags() {
    const s = this.s, k = this.canvas.getBoundingClientRect().width / LOBBY.W;
    const tags = [];
    const T = (text, x, y, cls) => tags.push(`<span class="${cls || ''}" style="left:${x * k}px;top:${y * k}px">${text}</span>`);
    T('TRAILHEAD', LOBBY.arch.x, LOBBY.arch.y - 26, 'sign');
    T('SETTINGS', LOBBY.board.x, LOBBY.board.y - LOBBY.board.h / 2 - 7, 'sign');
    T(this.boardWords().join('<br>'), LOBBY.board.x, LOBBY.board.y + LOBBY.board.h / 2 + 22, 'board');
    for (const p of s.ppl.filter((q) => q.here && !q.inTent)) T(PLAYERS[p.i].name.toUpperCase(), p.x, p.y - 20, 'name');
    s.bubbles = s.bubbles.filter((b) => b.until > s.t);
    for (const b of s.bubbles) T(b.text, b.p.x, b.p.y - 30, 'bubble');
    const me = s.ppl[0], n = s.open || me.inTent ? null : this.near(me);
    const spotHint = n && n.spot ? (n.spot.fish ? (me.fish ? (s.t >= me.fish.biteAt ? 'E: CATCH IT!' : 'E WHEN IT BITES') : n.spot.hint) : s.spots[n.spot.id].left > 0 ? n.spot.hint : 'NOTHING LEFT · BACK SOON') : null;
    const sitting = me.sit !== null && me.sit !== undefined;
    const hint = spotHint || (n && n.stump !== undefined ? 'E: SIT BY THE FIRE' : n && n.other ? `${PLAYERS[n.other.i].name.toUpperCase()}'S TENT` : { tent: 'E: YOUR TENT', board: this.host === 0 ? 'E: SETTINGS' : 'E: SEE THE SETTINGS', fire: sitting ? 'HOLD E: ROAST A MARSHMALLOW · MOVE TO STAND' : 'HOLD E: ROAST A MARSHMALLOW', dock: 'E: SKIP A STONE', kitchen: 'E: CAMP KITCHEN', bench: 'E: WORKBENCH' }[n]);
    if (hint && !me.roast) T(hint, me.x, me.y + 12, 'hint');
    if (me.roast) T('LET GO WHEN IT\u2019S HOW YOU LIKE IT', me.x, me.y + 12, 'hint');
    // A bite: a "!" over the bobber, for whoever is fishing.
    for (const p of s.ppl.filter((q) => q.fish && s.t >= q.fish.biteAt)) T('!', 262, 162, 'bang');
    // Finds float up from the hiker; something made or shown is held up over their head.
    s.pops = s.pops.filter((q) => s.t - q.t < 1.2);
    for (const q of s.pops) T(`<img src="${q.img}" alt="">${q.text}`, q.p.x + 14, q.p.y - 30 - (s.t - q.t) * 14, 'pop');
    s.shows = s.shows.filter((q) => s.t - q.t < 2.5);
    for (const q of s.shows) if (q.p.here && !q.p.inTent) T(`<img src="${q.img}" alt="">`, q.p.x, q.p.y - 40, 'show');
    // A goal shows at its stumps, not as a toast.
    if (s.goalAt && s.t - s.goalAt.t < 1.4) { const g = LOBBY.goals[s.goalAt.gi]; T('GOAL!', g.x + g.dir * 14, g.y + g.h / 2, 'bubble'); }
    // The top line only for what everyone should know: who's at the trailhead, joins and leaves, the host's settings.
    const here = s.ppl.filter((q) => q.here), waiting = here.filter((q) => this.atTrailhead(q)).length;
    const top = [];
    if (s.readyFor > 0) top.push(`STARTING IN ${Math.max(1, Math.ceil(3 - s.readyFor))}`);
    else if (waiting) top.push(`${waiting} OF ${here.length} AT THE TRAILHEAD`);
    s.toasts = s.toasts.filter((t) => s.t - t.t < 2.4);
    top.push(...s.toasts.map((t) => t.text));
    // Toasts sit above an open window.
    top.forEach((text, i) => T(text, 160, (s.open ? 8 : 62) + i * 12, 'toast'));
    const html = tags.join('');
    const box = this.root.querySelector('.lb-tags');
    if (box.dataset.v !== html) { box.innerHTML = html; box.dataset.v = html; }
    // Your pouch, top left: what you've found, and how many things you've made.
    const res = LOBBY_RES.filter((r) => me.pouch.res[r.id] > 0);
    const ph = `<span class="lbl">POUCH</span>${res.length ? res.map((r) => `<span class="it"><img src="img/res/${r.id}.webp" alt="${r.name}">${me.pouch.res[r.id]}</span>`).join('') : '<span class="none">NOTHING YET</span>'}${me.pouch.made.length ? `<span class="made">MADE ${me.pouch.made.length}</span>` : ''}`;
    const pb = this.root.querySelector('.lb-pouch');
    if (pb.dataset.v !== ph) { pb.innerHTML = ph; pb.dataset.v = ph; }
  },
  // ---------- the settings ----------
  // The four hiker boxes, in party order: each holds the player who controls
  // that hiker, or null for no hiker there. The host clicks a box to cycle it.
  hereIds() { return this.s.ppl.filter((p) => p.here).map((p) => p.i); },
  defaultBoxes() {
    const ids = this.hereIds(), host = this.host;
    if (ids.length <= 1) return [host, host, null, null];
    // One each, and the hikers left over go to the host (2 players: 2 each).
    const n = Object.fromEntries(ids.map((i) => [i, 1]));
    let left = 4 - ids.length;
    if (ids.length === 2) { n[ids[0]]++; n[ids[1]]++; left = 0; }
    if (left > 0) n[host] += left;
    return ids.flatMap((i) => Array(n[i]).fill(i));
  },
  boxesOf(i) { return this.s.set.boxes.filter((b) => b === i).length; },
  missing() { return this.hereIds().filter((i) => !this.boxesOf(i)); },
  fixHikers(before) {
    const s = this.s, ids = this.hereIds();
    const wasDefault = before && JSON.stringify(s.set.boxes) === JSON.stringify(before);
    if (wasDefault) s.set.boxes = this.defaultBoxes();
    else for (const i of ids) {
      if (this.boxesOf(i)) continue;
      // A new player takes an empty box, or the last box of whoever has the most.
      const empty = s.set.boxes.indexOf(null);
      if (empty >= 0) { s.set.boxes[empty] = i; continue; }
      const most = ids.reduce((m, j) => (this.boxesOf(j) > this.boxesOf(m) ? j : m), ids[0]);
      if (this.boxesOf(most) > 1) s.set.boxes[s.set.boxes.lastIndexOf(most)] = i;
    }
    if (s.open === 'settings') this.renderWin();
  },
  cycleBox(k, who) {
    const s = this.s, order = [...this.hereIds(), null], cur = s.set.boxes[k];
    const next = order[(order.indexOf(cur) + 1) % order.length];
    s.set.boxes[k] = next; s.setAt = s.t;
    const by = PLAYERS[who.i].name.toUpperCase();
    s.toasts.push({ text: next === null ? `${by} LEFT HIKER ${k + 1} EMPTY` : `${by} GAVE HIKER ${k + 1} TO ${PLAYERS[next].name.toUpperCase()}`, t: s.t });
    if (s.open === 'settings') this.renderWin();
  },
  boardWords() {
    const set = this.s.set, ids = this.hereIds(), miss = this.missing();
    const who = ids.length < 2 ? 'WAITING FOR PLAYERS' : miss.length ? `${PLAYERS[miss[0]].name.toUpperCase()} HAS NO HIKER` : ids.map((i) => `${PLAYERS[i].name.toUpperCase()} ${this.boxesOf(i)}`).join(' · ');
    return [set.level === 4 ? `CUSTOM · ${LOBBY_PRESETS[set.preset]}` : `${LOBBY_LEVELS[set.level]} · ${LOBBY_LENGTHS[set.length][0]}`, who];
  },
  setSetting(key, value, who) {
    const s = this.s; if (s.set[key] === value) return;
    s.set[key] = value; s.setAt = s.t;
    const words = { level: () => `THE LEVEL TO ${LOBBY_LEVELS[value]}`, length: () => `THE LENGTH TO ${LOBBY_LENGTHS[value][0]}`, preset: () => `THE PRESET TO ${LOBBY_PRESETS[value]}` }[key]();
    s.toasts.push({ text: `${PLAYERS[who.i].name.toUpperCase()} SET ${words}`, t: s.t });
    if (s.open === 'settings') this.renderWin();
  },
  // ---------- windows: your tent, and the board ----------
  openWin(kind) { this.s.open = kind; this.s.page = null; this.renderWin(); this.win.classList.remove('hidden'); },
  closeWin(quiet) {
    if (this.win) { this.win.classList.add('hidden'); this.win.innerHTML = ''; }
    if (!this.s) return;
    const me = this.s.ppl[0];
    if (me.inTent) { me.inTent = false; me.y = LOBBY.tents[0].y + 6; }
    this.s.open = null;
  },
  renderWin() {
    const s = this.s, me = s.ppl[0], name = PLAYERS[0].name.toUpperCase();
    const btn = (attrs, text, on, off) => `<button ${attrs} class="${on ? 'on' : ''}" ${off ? 'disabled' : ''}>${text}</button>`;
    let html = '';
    if (s.open === 'tent' && s.page === 'shop') {
      html = `<div class="lb-wh"><b>TRADING POST · ${name}</b><button data-w="back">BACK</button></div>
        <div class="lb-row">${['PACKS', 'CARD ART', 'COSMETICS'].map((t, i) => btn('data-w="noop"', t, i === 0)).join('')}</div>
        <div class="lb-stub">The game's own Trading Post opens here, over the Trailhead: the wallet, packs to open, card art and cosmetics, all from your own pass. The room stays open underneath: the others keep playing, and your hiker waits in your tent. A color you buy here shows up in YOUR COLOR.</div>`;
    } else if (s.open === 'tent') {
      const takenBy = (hex) => s.ppl.find((p) => p !== me && p.pop !== null && p.color === hex);
      const sw = LOBBY_COLORS.map((col, i) => {
        const by = takenBy(col.hex), mine = me.color === col.hex;
        const sub = mine ? 'YOURS' : by ? PLAYERS[by.i].name.toUpperCase() : col.owned ? col.name.toUpperCase() : 'TRADING POST';
        return `<button data-w="color" data-v="${i}" class="lb-sw ${mine ? 'on' : ''} ${by || !col.owned ? 'off' : ''}" ${by || !col.owned ? 'disabled' : ''}><i style="background:${col.hex}"></i><span>${sub}</span></button>`;
      }).join('');
      html = `<div class="lb-wh"><b>${name}'S TENT</b><button data-w="close">CLOSE</button></div>
        <div class="lb-lbl">YOUR COLOR</div><div class="lb-sws">${sw}</div>
        <div class="lb-lbl">TRADING POST</div>
        <div class="lb-note">Packs, card art and cosmetics, from your own pass. The room stays open while you shop.</div>
        <div class="lb-row">${btn('data-w="shop"', 'OPEN THE TRADING POST', false)}</div>`;
    } else if (s.open === 'settings') html = this.howHard();
    else if (s.open === 'kitchen' || s.open === 'bench') html = this.recipes(s.open);
    else if (s.open === 'pouch') html = this.pouchWin();
    this.win.classList.toggle('hh-on', s.open === 'settings');
    this.win.classList.toggle('wide', s.open === 'pouch');
    this.win.classList.toggle('craft', s.open === 'kitchen' || s.open === 'bench');
    this.win.innerHTML = html;
  },
  // The camp kitchen (food) and the workbench (tools, clothes, shelters), Wyatt, Dec 25: a grid of
  // the items you can make on the left, and the picked one on the right: its name, its art big, its
  // tier, what it does at the Quality you pick, its recipe, and COOK or MAKE.
  recipes(kind) {
    const s = this.s, me = s.ppl[0], food = kind === 'kitchen';
    const types = food ? [['food', 'FOOD']] : [['tool', 'TOOLS'], ['clothes', 'CLOTHES'], ['shelter', 'SHELTERS']];
    const type = food ? 'food' : s.tab;
    const all = LOBBY_ITEMS.filter((it) => it.type === type).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
    const seen = all.filter((it) => LOBBY_SEEN.has(it.id)), hidden = all.length - seen.length;
    const can = (it) => !!this.payFor(me.pouch, it.recipe);
    let sel = seen.find((it) => it.id === s.pick[type]);
    if (!sel) { sel = seen.find(can) || seen[0]; if (sel) s.pick[type] = sel.id; }
    const grid = seen.map((it) => `<button data-w="pick" data-v="${it.id}" class="lb-sq ${it === sel ? 'on' : ''} ${can(it) ? 'can' : ''}" title="${it.name}"><img src="img/items/${it.art}.webp" alt="${it.name}"><i>${ROMAN[it.tier]}</i></button>`).join('')
      + Array.from({ length: hidden }, () => '<span class="lb-sq locked">?</span>').join('');
    let pane = '<div class="lb-note">No recipes here yet. An item shows up once you\'ve seen it on a hike (it\'s in the Gallery).</div>';
    if (sel) {
      const Q = LOBBY_ITEM_Q[sel.id], fixed = Q.fixed, q = fixed || s.quality, at = Q.q.find((x) => x.q === q) || Q.q[0];
      const take = this.payFor(me.pouch, sel.recipe);
      const chip = (part) => {
        if (part.ids) { const id = part.ids[0], have = me.pouch.res[id] || 0; return `<span class="chip ${have < part.n ? 'short' : ''}"><img src="img/res/${id}.webp" alt="">${Math.min(have, part.n)}/${part.n}<small>${RES_BY[id].name.toUpperCase()}</small></span>`; }
        if (part.nodes) return `<span class="chip any ${take ? '' : 'short'}">${part.n} OF ONE KIND</span>`;
        return `<span class="chip any ${take ? '' : 'short'}">ANY ${part.n}</span>`;
      };
      const qBtns = [1, 2, 3, 4, 5].map((n) => `<button data-w="quality" data-v="${n}" class="${n === q ? 'on' : ''}" ${fixed ? 'disabled' : ''}>${'\u25C6'.repeat(n)}${'\u25C7'.repeat(5 - n)}</button>`).join('');
      const word = { food: 'FOOD', tool: 'TOOL', clothes: 'CLOTHES', shelter: 'SHELTER' }[sel.type];
      pane = `<div class="lb-dtop"><div class="lb-big"><img src="img/items/${sel.art}.webp" alt=""></div><div><div class="lb-dname">${sel.name.toUpperCase()}</div><div class="lb-dsub">TIER ${ROMAN[sel.tier]} ${word}</div>
          ${at.counter ? `<div class="lb-dsub">${at.counter[1]} ${at.counter[1] === 1 ? at.counter[0].replace(/S$/, '') : at.counter[0]}</div>` : ''}</div></div>
        <div class="lb-lbl">QUALITY ${fixed ? `<span class="mute">ALWAYS ${fixed}</span>` : ''}</div><div class="lb-qs">${qBtns}</div>
        <div class="lb-dtext">${at.text}</div>
        <div class="lb-lbl">RECIPE</div><div class="lb-dcost">${sel.recipe.map(chip).join('')}</div>
        <button data-w="make" data-v="${sel.id}" class="lb-make" ${take ? '' : 'disabled'}>${take ? `${food ? 'COOK' : 'MAKE'} AT QUALITY ${q}` : 'NOT ENOUGH IN YOUR POUCH'}</button>`;
    }
    const res = LOBBY_RES.filter((r) => me.pouch.res[r.id] > 0);
    return `<div class="lb-wh"><b>${food ? 'CAMP KITCHEN' : 'WORKBENCH'}</b><button data-w="close">CLOSE</button></div>
      ${food ? '' : `<div class="lb-row">${types.map(([t, l]) => `<button data-w="tab" data-v="${t}" class="${t === type ? 'on' : ''}">${l}</button>`).join('')}</div>`}
      <div class="lb-pouchline"><span class="lbl">YOUR POUCH</span>${res.length ? res.map((r) => `<span class="it"><img src="img/res/${r.id}.webp" alt="">${me.pouch.res[r.id]}</span>`).join('') : '<span class="none">NOTHING YET: GATHER AROUND THE CLEARING</span>'}</div>
      <div class="lb-craft"><div class="lb-grid">${grid}</div><div class="lb-detail">${pane}</div></div>
      <div class="lb-note">${hidden ? `${hidden} more to find: an item you've seen on a hike (it's in the Gallery) shows up here. ` : ''}<span class="lock">Lobby only: what you ${food ? 'cook' : 'make'} here stays at the Trailhead.</span></div>`;
  },
  // Your pouch: every resource, and what you've made, to eat, show or give.
  pouchWin() {
    const s = this.s, me = s.ppl[0], to = this.giveTo(me);
    const finds = LOBBY_RES.map((r) => `<span class="lb-find ${me.pouch.res[r.id] ? '' : 'off'}"><img src="img/res/${r.id}.webp" alt=""><b>${me.pouch.res[r.id] || 0}</b><small>${r.name.toUpperCase()}</small></span>`).join('');
    const made = me.pouch.made.map((m, k) => {
      const it = LOBBY_ITEMS.find((x) => x.id === m.id);
      return `<div class="lb-rec can"><img src="img/items/${it.art}.webp" alt=""><div class="nm"><b>${it.name.toUpperCase()}</b><small>TIER ${ROMAN[it.tier]} \u00B7 ${'\u25C6'.repeat(m.q)}${'\u25C7'.repeat(5 - m.q)}</small></div><div class="cost"></div>
        <span class="lb-acts">${it.type === 'food' ? `<button data-w="eat" data-v="${k}">EAT</button>` : `<button data-w="show" data-v="${k}">SHOW</button>`}<button data-w="give" data-v="${k}" ${to ? '' : 'disabled'}>${to ? `GIVE TO ${PLAYERS[to.i].name.toUpperCase()}` : 'GIVE'}</button></span></div>`;
    }).join('');
    return `<div class="lb-wh"><b>YOUR POUCH</b><button data-w="close">CLOSE</button></div>
      <div class="lb-lbl">FINDS</div><div class="lb-finds">${finds}</div>
      <div class="lb-lbl">MADE</div>${made ? `<div class="lb-recs">${made}</div>` : '<div class="lb-note">Nothing yet. Cook at the camp kitchen, or make things at the workbench.</div>'}
      ${made && !to ? '<div class="lb-note">Stand next to someone to give them something.</div>' : ''}
      <div class="lb-note lock">Lobby only: your finds and what you make stay at the Trailhead.</div>`;
  },
  // The board opens the game's own How Hard? window (src/ui/levels/HowHardWindow.tsx),
  // with the online rows added. Only the host can change it.
  howHard() {
    const s = this.s, set = s.set, host = this.host === 0, ro = !host;
    const hostName = PLAYERS[this.host].name, L = LOBBY_HH[set.level];
    const gear = (() => {
      const pts = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2 - Math.PI / 2, r = i % 4 < 2 ? 17 : 12.4; pts.push(`${(20 + r * Math.cos(a)).toFixed(1)},${(20 + r * Math.sin(a)).toFixed(1)}`); }
      return `<svg viewBox="0 0 40 40"><path fill-rule="evenodd" fill="#FFF6E4" d="M${pts.join('L')}ZM25.9,20a5.9,5.9 0 1 0 -11.8,0a5.9,5.9 0 1 0 11.8,0Z"/></svg>`;
    })();
    const shapes = {
      circle: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#FFF6E4"/></svg>',
      square: '<svg viewBox="0 0 40 40"><rect x="5" y="5" width="30" height="30" fill="#FFF6E4"/></svg>',
      triangle: '<svg viewBox="0 0 40 40"><polygon points="20,3 38,36 2,36" fill="#FFF6E4"/></svg>',
      diamond: '<svg viewBox="0 0 40 40"><polygon points="20,2 38,20 20,38 2,20" fill="#E6DCCB"/></svg>',
      gear,
    };
    const levels = LOBBY_HH.map((lv, i) => `<button data-w="set" data-k="level" data-v="${i}" class="hh-lv ${set.level === i ? 'on' : ''}" style="--c:${lv.button}" ${ro ? 'disabled' : ''}>${shapes[lv.shape]}<span>${lv.name.replace(' ', '<br>')}</span></button>`).join('');
    const seg = (k, items) => `<span class="hh-seg">${items.map(([v, t, off]) => `<button data-w="${off ? 'noop' : 'set'}" data-k="${k}" data-v="${v}" class="${!off && set[k] === v ? 'on' : ''} ${off ? 'later' : ''}" ${ro || off ? 'disabled' : ''}>${t}</button>`).join('')}</span>`;
    const card = ([small, big, sub]) => `<div class="hh-card"><div><small>${small}</small><b>${big}</b>${sub ? `<i>${sub}</i>` : ''}</div></div>`;
    let pane;
    if (L.custom) {
      pane = `<h3>Custom</h3><p class="hh-line">Your own rules, from ${host ? 'your' : `${hostName}\u2019s`} presets.</p>
        <div class="hh-row"><span class="hh-lbl">PRESETS</span><span class="hh-chips">${LOBBY_PRESETS.map((t, i) => `<button data-w="set" data-k="preset" data-v="${i}" class="hh-chip ${set.preset === i ? 'on' : ''}" ${ro ? 'disabled' : ''}>${t}</button>`).join('')}</span></div>
        <div class="hh-cards">${[['BIOMES', '2', 'Random, then Random'], ['TILES A BIOME', '7'], ['CHALLENGES', '5 in 10 tiles', 'Tier I, rising each biome']].map(card).join('')}</div>
        <div class="hh-meter"><div class="hh-mtop"><span class="hh-lbl">HARDNESS</span><b>1.2</b><span>ABOUT MEDIUM</span></div>
          <div class="hh-bar"><i style="left:20%;background:#2E7D6B;border-radius:50%"></i><i style="left:42%;background:#2F6FA8"></i><i style="left:64%;background:#C1502E;clip-path:polygon(50% 0,100% 100%,0 100%)"></i><i style="left:86%;background:#1F1F24;transform:rotate(45deg) scale(.8)"></i><em style="left:46%"></em></div>
          <div class="hh-caps">HALF GOLDEN CAPS · ABOUT <b>21</b> FOR A B, <b>27</b> FOR AN A</div></div>
        ${host ? '<div class="hh-row"><button data-w="noop" class="hh-back">Edit the rules \u25B6</button><span class="hh-cnote">In the game: the Custom Hike window, then back here.</span></div>' : ''}`;
    } else {
      const added = L.added ? `<div class="hh-added"><h4>ADDED CHALLENGES</h4><ul>${L.added.map((t) => `<li>${t}</li>`).join('')}</ul></div>` : '';
      pane = `<h3>${L.name}</h3><p class="hh-line">${L.line}</p>
        <div class="hh-row"><span class="hh-lbl">LENGTH</span>${seg('length', [[0, 'NORMAL · 2 BIOMES'], [1, 'FULL · 3 BIOMES']])}<span class="hh-tiles">${L.tiles[set.length]}</span></div>
        <div class="hh-cards">${L.cards.map(card).join('')}</div>${added}`;
    }
    const miss = this.missing();
    const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.4" cy="4.4" r="2.4" fill="currentColor"/><path d="M10.4 8.4 9.2 14.6l2.8 2.4 1 4.8M9.2 14.6 7 21.2M10.8 9.6l3.2 2.4M7.2 11.2l3-2.8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="12.1" y="7.4" width="4.4" height="6.2" rx="1.3" fill="currentColor"/><path d="M18 9.4 19.4 21.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
    const light = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 165; };
    const boxes = set.boxes.map((who, k) => {
      if (who === null) return `<button data-w="box" data-v="${k}" class="hh-box empty" ${ro ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><b>NO HIKER</b><small>HIKER ${k + 1}</small></button>`;
      const p = s.ppl.find((q) => q.i === who);
      return `<button data-w="box" data-v="${k}" class="hh-box ${light(p.color) ? 'light' : ''}" style="--p:${p.color}" ${ro ? 'disabled' : ''}>${icon}<b>${PLAYERS[who].name.toUpperCase()}</b><small>HIKER ${k + 1}</small></button>`;
    }).join('');
    const help = miss.length ? `<span class="hh-warn">EVERY PLAYER NEEDS A HIKER: ${miss.map((i) => PLAYERS[i].name.toUpperCase()).join(' AND ')} HAS NONE</span>`
      : host ? 'Click a box to give that hiker to the next player, or leave it empty.' : `${hostName} hands out the hikers.`;
    return `<div class="hh-main">
        <div class="hh-top"><div><div class="hh-kick">ONLINE · ROOM K7Q2 · ${hostName.toUpperCase()}'S SLOT 2</div><div class="hh-title">How Hard?</div></div><button data-w="close" class="hh-x" aria-label="Close">\u2715</button></div>
        <div class="hh-body">
          <div class="hh-levels ${ro ? 'ro' : ''}">${levels}</div>
          <section class="hh-pane" style="--c:${L.color}">${pane}
            <div class="hh-foot">${ro ? '<span></span>' : '<button data-w="close" class="hh-back">\u25C0 Back</button>'}<span class="hh-note ${ro ? 'ro' : ''}">${ro ? `ONLY THE HOST, ${hostName.toUpperCase()}, CAN CHANGE THESE` : 'EVERYONE SEES THESE ON THE BOARD'}</span><button data-w="close" class="hh-go" style="--c:${L.color}">${ro ? 'CLOSE' : 'DONE'} \u25B6</button></div>
          </section>
        </div>
      </div>
      <div class="hh-coop" style="--c:#2E7D6B">
        <div class="hh-ctitle"><div class="hh-kick">ONLINE · ROOM K7Q2</div><div>Playing<br>Together</div></div>
        <div class="hh-crows">
          <div class="hh-row"><span class="hh-lbl">MODE</span>${seg('mode', [['coop', 'CO-OP', true], ['versus', 'VERSUS · LATER', true]]).replace('data-v="coop" class=" later"', 'data-v="coop" class="on"')}</div>
          <div class="hh-chelp">${help}</div>
        </div>
        <div class="hh-hikers"><span class="hh-lbl">HIKERS</span><div class="hh-boxes ${ro ? 'ro' : ''}">${boxes}</div></div>
      </div>`;
  },
  winClick(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const s = this.s, w = b.dataset.w;
    if (w === 'close') this.closeWin();
    if (w === 'shop') { s.page = 'shop'; this.renderWin(); }
    if (w === 'back') { s.page = null; this.renderWin(); }
    if (w === 'box') this.cycleBox(+b.dataset.v, s.ppl[0]);
    if (w === 'tab') { s.tab = b.dataset.v; this.renderWin(); }
    if (w === 'make') { this.make(s.ppl[0], LOBBY_ITEMS.find((x) => x.id === b.dataset.v), s.quality); this.renderWin(); }
    if (w === 'pick') { s.pick[s.open === 'kitchen' ? 'food' : s.tab] = b.dataset.v; this.renderWin(); }
    if (w === 'quality') { s.quality = +b.dataset.v; this.renderWin(); }
    if (w === 'eat' || w === 'show' || w === 'give') { this.useMade(s.ppl[0], +b.dataset.v, w); this.renderWin(); }
    if (w === 'color') { s.ppl[0].color = LOBBY_COLORS[+b.dataset.v].hex; this.renderWin(); }
    if (w === 'set') {
      const k = b.dataset.k, v = +b.dataset.v;
      this.setSetting(k, v, s.ppl[0]);
    }
  },
};
