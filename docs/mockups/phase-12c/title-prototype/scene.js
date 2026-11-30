/*
 * Hike in the Woods: the title screen's moving scene (Phase 12c, section 24).
 *
 * Everything is drawn at 320 x 200 art pixels and shown at 5x on the
 * 1600 x 1000 stage, nearest-neighbour, so every pixel is a real pixel.
 *
 * - The art is made in code from a fixed seed: the sky, clouds, far
 *   mountains, two rows of pines, the ground with the trail across it, and
 *   bare trees in front. Each layer is a map of palette slots, so the whole
 *   scene can be recoloured as the day goes by.
 * - The day loops: blue day, a golden afternoon, an orange sunset, a purple
 *   dusk, night, a pink dawn, and day again.
 * - Small hikers and dogs walk the trail across the screen and then back.
 *   The view pans with them, and the layers move at different speeds
 *   (parallax): nearer layers move faster.
 * - Now and then it rains, snows or gets windy.
 *
 * Use: const scene = TitleScene.create(canvas, { seed, reducedMotion, overCanvas });
 *      (overCanvas: an optional canvas above the logo, for the logo's puff)
 *      scene.puff(x, y)            // a puff of leaf bits (art pixels)
 *      scene.setTime(t)            // 0..1 around the day
 *      scene.setSpeed(k)           // 1 = normal, 10 = fast (testing)
 *      scene.setWeather(kind)      // 'clear' | 'rain' | 'snow' | 'wind'
 *      scene.destroy()
 */
(function (global) {
  'use strict';

  const W = 320, H = 200, S = 5;
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((r) => r.map((v) => v / 16));

  // ---- Numbers (TODO(wyatt): first guesses) ----
  const T = {
    daySeconds: 120,          // one loop of the day
    startAt: 0.08,            // the screen opens on a blue morning
    camSpeed: 5,              // art px/s the view pans while hikers walk
    walkSpeed: 16,            // art px/s hikers walk along the ground
    pauseSeconds: [3, 6],     // off screen before walking back
    weatherEvery: [40, 75],   // seconds of clear weather between spells
    weatherFor: [14, 22],     // seconds a spell lasts, plus its fade
    weatherFade: 3,
    trailY: 174,              // the trail's middle row
    feetY: 177,               // where hikers' feet land
    recolorMs: 120,           // how often layers are recoloured
  };

  // ---- RNG ----
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const between = (r, a, b) => a + (b - a) * r();
  const choose = (r, list) => list[Math.floor(r() * list.length)];

  // ---- Colour ----
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const css = (c, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
  const u32 = (c) => ((255 << 24) | ((c[2] & 255) << 16) | ((c[1] & 255) << 8) | (c[0] & 255)) >>> 0;
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const smooth = (u) => u * u * (3 - 2 * u);

  // Palette slots used by the layers.
  const SLOTS = ['none', 'sky0', 'sky1', 'sky2', 'sky3', 'sky4', 'sky5', 'sky6', 'sky7', 'cloud', 'cloudShade',
    'hill', 'hillTop', 'far', 'farTip', 'near', 'ground', 'groundSpeck', 'trail', 'trailLit', 'trailEdge', 'stone',
    'tree', 'frontGrass'];
  const I = {};
  SLOTS.forEach((n, i) => { I[n] = i; });

  // ---- Times of day ----
  const P = {
    day: {
      sky: ['#3f7fd8', '#4b8be0', '#5998e6', '#69a6ec', '#7ab4f0', '#8dc2f3', '#a3cff5', '#bcdcf6'],
      cloud: '#ffffff', cloudShade: '#cfe2f5', hill: '#86aed0', hillTop: '#a9c9e2', far: '#5b8f86', farTip: '#7aa894',
      near: '#33664f', ground: '#3e7040', groundSpeck: '#4f8549', trail: '#c8a56c', trailLit: '#ddbd86',
      trailEdge: '#8e6d45', stone: '#a8937a', tree: '#3b2c26', frontGrass: '#2f5a33',
      sun: '#fff8d8', sunGlow: '#fff0b0', moon: '#fff3c8', star: '#ffffff',
      leaf: ['#e8792e', '#f2b33d', '#c8502a'], rain: '#cfe2f7', snow: '#ffffff', wind: '#ffffff', firefly: '#e9ff9a',
      amb: [1, 1, 1], stars: 0, fireflies: 0, leaves: 1,
    },
    golden: {
      sky: ['#5a7fc4', '#6c8bc4', '#8597be', '#a3a2b4', '#c2ab9f', '#dcb38a', '#efbd7a', '#f8cc84'],
      cloud: '#fff0d0', cloudShade: '#e8b89a', hill: '#a49aac', hillTop: '#c2b0b0', far: '#6f7a5a', farTip: '#93905e',
      near: '#3f4a36', ground: '#4a5a30', groundSpeck: '#5a6a38', trail: '#d0a060', trailLit: '#e8bc78',
      trailEdge: '#8a6038', stone: '#a88a68', tree: '#3a2420', frontGrass: '#334426',
      sun: '#fff2c0', sunGlow: '#ffe08a', moon: '#fff3c8', star: '#ffffff',
      leaf: ['#e8792e', '#f2b33d', '#c8502a'], rain: '#e8d8c8', snow: '#fff6ea', wind: '#fff4dc', firefly: '#e9ff9a',
      amb: [1, 0.88, 0.76], stars: 0, fireflies: 0, leaves: 1,
    },
    sunset: {
      sky: ['#4a1830', '#6a1d32', '#8f2a2c', '#b03a22', '#d4511f', '#ef7a2e', '#fbac4e', '#ffd07a'],
      cloud: '#ffb870', cloudShade: '#d0604a', hill: '#b4503a', hillTop: '#d8703f', far: '#7a2418', farTip: '#a8401f',
      near: '#4a1210', ground: '#2e0c0e', groundSpeck: '#3c1210', trail: '#c0662f', trailLit: '#da8a45',
      trailEdge: '#8a3a22', stone: '#6a2a1c', tree: '#160406', frontGrass: '#240808',
      sun: '#fff0b0', sunGlow: '#ffc46a', moon: '#fff3c8', star: '#ffe8c8',
      leaf: ['#ff8a3a', '#ffc24a', '#e0552a'], rain: '#f0b890', snow: '#ffe8d0', wind: '#ffd8b0', firefly: '#ffe9a0',
      amb: [1, 0.6, 0.46], stars: 0, fireflies: 0.2, leaves: 1,
    },
    dusk: {
      sky: ['#24164a', '#34195a', '#4f2268', '#6e2c70', '#8e3a70', '#ad4c6c', '#c86568', '#da7f68'],
      cloud: '#b86a8a', cloudShade: '#6a3a6a', hill: '#6a3a6e', hillTop: '#8a4a7a', far: '#48245a', farTip: '#64306a',
      near: '#2a1640', ground: '#1c1028', groundSpeck: '#241534', trail: '#7a4a62', trailLit: '#94607a',
      trailEdge: '#4a2a48', stone: '#5a3a5a', tree: '#100818', frontGrass: '#160c22',
      sun: '#fff0b0', sunGlow: '#ffb070', moon: '#fff3c8', star: '#ffe8f4',
      leaf: ['#c86a6a', '#d89a6a', '#a04a5a'], rain: '#b8a0d0', snow: '#f0e0f4', wind: '#e8d0f0', firefly: '#e9ff9a',
      amb: [0.7, 0.52, 0.78], stars: 0.45, fireflies: 0.6, leaves: 0.4,
    },
    night: {
      sky: ['#090c24', '#0f143a', '#161c4c', '#20265e', '#2a2d6c', '#34357a', '#3e3c84', '#48438c'],
      cloud: '#2e3266', cloudShade: '#1e2150', hill: '#252a62', hillTop: '#33397a', far: '#3a2a6e', farTip: '#4e3a86',
      near: '#24194e', ground: '#141236', groundSpeck: '#1a1742', trail: '#3c3670', trailLit: '#4a4482',
      trailEdge: '#262256', stone: '#36306a', tree: '#0b0920', frontGrass: '#100e2a',
      sun: '#fff0b0', sunGlow: '#ffb070', moon: '#fff3c8', star: '#ffffff',
      leaf: ['#6a5a9a', '#8a6aa0', '#5a4a8a'], rain: '#8a90d0', snow: '#dce0ff', wind: '#b8bce8', firefly: '#e9ff9a',
      amb: [0.42, 0.42, 0.72], stars: 1, fireflies: 1, leaves: 0,
    },
    dawn: {
      sky: ['#2e3470', '#4a4486', '#72529a', '#9e62a0', '#c8769e', '#e6909c', '#f4ac9e', '#f8c8a8'],
      cloud: '#ffd0d0', cloudShade: '#c890a8', hill: '#8e6a9a', hillTop: '#b08aae', far: '#5a4a78', farTip: '#7a6290',
      near: '#36294e', ground: '#2a2a3e', groundSpeck: '#343448', trail: '#a8828a', trailLit: '#c09a9e',
      trailEdge: '#6a5064', stone: '#7a6478', tree: '#1a1424', frontGrass: '#22223a',
      sun: '#fff0d8', sunGlow: '#ffc8a8', moon: '#fff3c8', star: '#ffffff',
      leaf: ['#e88a6a', '#f2b07a', '#c8607a'], rain: '#d8c0d8', snow: '#fff0f4', wind: '#ffe8f0', firefly: '#e9ff9a',
      amb: [0.88, 0.72, 0.82], stars: 0.25, fireflies: 0, leaves: 0.5,
    },
  };
  // Where each time of day sits in the loop (0..1).
  const KEYS = [[0, 'day'], [0.3, 'day'], [0.4, 'golden'], [0.48, 'sunset'], [0.56, 'dusk'], [0.63, 'night'],
    [0.84, 'night'], [0.92, 'dawn'], [1, 'day']];
  // Parse once.
  const PP = {};
  for (const k in P) {
    const p = P[k], o = { amb: p.amb, stars: p.stars, fireflies: p.fireflies, leaves: p.leaves };
    for (const key in p) {
      if (key === 'sky') o.sky = p.sky.map(hex);
      else if (key === 'leaf') o.leaf = p.leaf.map(hex);
      else if (typeof p[key] === 'string') o[key] = hex(p[key]);
    }
    PP[k] = o;
  }
  function paletteAt(t) {
    let i = 0;
    while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
    const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
    const u = t1 > t0 ? smooth(Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))) : 0;
    const A = PP[a], B = PP[b], out = {};
    for (const key in A) {
      const va = A[key], vb = B[key];
      if (typeof va === 'number') out[key] = va + (vb - va) * u;
      else if (Array.isArray(va[0])) out[key] = va.map((c, j) => mix(c, vb[j], u));
      else out[key] = mix(va, vb, u);
    }
    return out;
  }
  // Weather tints the scene: rain goes grey and darker, snow goes pale.
  function weatherTint(c, kind, amt) {
    if (!amt || kind === 'wind') return c;
    const l = lum(c);
    if (kind === 'rain') return mix(c, [l * 0.66, l * 0.7, l * 0.8], 0.6 * amt);
    return mix(c, [l * 0.95 + 20, l * 0.97 + 22, l + 30], 0.3 * amt);
  }

  // ---- Layers ----
  function Layer(name, wrap, y0, y1, speed) {
    this.name = name; this.wrap = wrap; this.y0 = y0; this.y1 = y1; this.speed = speed;
    this.map = new Uint8Array(wrap * H);
    this.cv = document.createElement('canvas');
    this.cv.width = wrap; this.cv.height = H;
    this.ctx = this.cv.getContext('2d');
  }
  Layer.prototype.set = function (x, y, slot) {
    if (y < 0 || y >= H) return;
    x = ((Math.round(x) % this.wrap) + this.wrap) % this.wrap;
    this.map[(y | 0) * this.wrap + x] = slot;
  };
  Layer.prototype.get = function (x, y) {
    x = ((Math.round(x) % this.wrap) + this.wrap) % this.wrap;
    return this.map[(y | 0) * this.wrap + x];
  };
  Layer.prototype.recolor = function (pal) {
    const h = this.y1 - this.y0, img = this.ctx.createImageData(this.wrap, h);
    const out = new Uint32Array(img.data.buffer), m = this.map, off = this.y0 * this.wrap;
    for (let i = 0; i < out.length; i++) { const s = m[off + i]; out[i] = s ? pal[s] : 0; }
    this.ctx.putImageData(img, 0, this.y0);
  };
  Layer.prototype.draw = function (ctx, cam) {
    const h = this.y1 - this.y0;
    let o = (cam * this.speed) % this.wrap;
    if (o < 0) o += this.wrap;
    const dx = Math.round(-o * S);
    ctx.drawImage(this.cv, 0, this.y0, this.wrap, h, dx, this.y0 * S, this.wrap * S, h * S);
    if (dx + this.wrap * S < W * S) ctx.drawImage(this.cv, 0, this.y0, this.wrap, h, dx + this.wrap * S, this.y0 * S, this.wrap * S, h * S);
  };

  // A periodic line: sum of sines that repeats every `wrap` pixels.
  function wave(r, wrap, terms) {
    const ph = terms.map(() => r() * Math.PI * 2);
    return (x) => terms.reduce((s, [cycles, amp], k) => s + amp * Math.sin((x / wrap) * cycles * Math.PI * 2 + ph[k]), 0);
  }
  // The same tiered pine as the other title options.
  function pine(L, x, base, h, slot, w) {
    w = w || Math.max(3, h >> 1);
    const tiers = Math.max(2, Math.floor(h / 6)), step = Math.max(1, Math.floor(h / tiers));
    for (let i = 0; i < h; i++) {
      const y = base - h + i, tierPos = (i % step) / step;
      const half = Math.floor((i / h) * w / 2 * (0.65 + 0.35 * tierPos)) + (i > 1 ? 1 : 0);
      for (let d = -half; d <= half; d++) L.set(x + d, y, slot);
    }
    for (let y = base; y < base + Math.max(1, h >> 3); y++) L.set(x, y, slot);
  }

  function buildLayers(seed) {
    const r = rng(seed);
    const sky = new Layer('sky', W, 0, H, 0);
    const clouds = new Layer('clouds', 640, 8, 90, 0.18);
    const hills = new Layer('hills', 640, 80, 150, 0.3);
    const far = new Layer('far', 640, 100, 150, 0.48);
    const near = new Layer('near', 640, 110, 160, 0.7);
    const ground = new Layer('ground', 640, 146, H, 1);
    const trees = new Layer('trees', 960, 40, H, 1.5);

    // Sky: 8 bands with ordered dithering at each seam, down to the hills.
    const skyEnd = 150;
    for (let y = 0; y < H; y++) {
      const f = Math.min(7.999, (y / skyEnd) * 8), band = Math.floor(f), frac = f - band;
      for (let x = 0; x < W; x++) {
        let b = band;
        if (band < 7 && frac > 0.55 && (frac - 0.55) / 0.45 > BAYER[y & 3][x & 3]) b++;
        sky.map[y * W + x] = I.sky0 + Math.min(7, b);
      }
    }

    // Clouds: puffy blobs with a shaded underside.
    for (let k = 0; k < 7; k++) {
      const cx = k * 92 + between(r, 0, 50), cy = Math.round(between(r, 22, 70)), cw = between(r, 26, 58), ch = between(r, 7, 13);
      const puffs = 3 + Math.floor(r() * 3);
      for (let p = 0; p < puffs; p++) {
        const px = cx + (p / (puffs - 1) - 0.5) * cw * 0.8, pr = ch * between(r, 0.55, 1);
        const py = cy - pr * 0.4;
        for (let y = Math.floor(py - pr); y <= cy; y++) {
          for (let x = Math.floor(px - pr * 1.4); x <= px + pr * 1.4; x++) {
            const dx = (x - px) / (pr * 1.4), dy = (y - py) / pr;
            if (dx * dx + dy * dy <= 1) {
              const shade = y > cy - 3 && (y > cy - 2 || BAYER[y & 3][((x % 640) + 640) & 3] < 0.5);
              clouds.set(x, y, shade ? I.cloudShade : I.cloud);
            }
          }
        }
      }
    }

    // Far mountains, with a lit rim.
    const hillLine = wave(r, 640, [[2, 9], [3, 6], [5, 4], [11, 1.5]]);
    for (let x = 0; x < 640; x++) {
      const top = Math.round(116 + hillLine(x) - Math.abs(Math.sin(x * 0.045)) * 4);
      for (let y = top; y < 150; y++) hills.set(x, y, y === top ? I.hillTop : I.hill);
    }

    // Far pines on a low ridge, each tip catching the light.
    const farLine = wave(r, 640, [[3, 2], [7, 1.5]]);
    for (let x = 0; x < 640; x++) for (let y = Math.round(132 + farLine(x)); y < 150; y++) far.set(x, y, I.far);
    for (let x = 0; x < 640; x += 3) {
      const base = Math.round(134 + farLine(x)), h = Math.round(between(r, 9, 21));
      pine(far, x, base, h, I.far);
      far.set(x, base - h, I.farTip);
    }

    // Nearer pines.
    const nearLine = wave(r, 640, [[2, 2], [5, 1.5]]);
    for (let x = 0; x < 640; x++) for (let y = Math.round(146 + nearLine(x)); y < 160; y++) near.set(x, y, I.near);
    for (let x = 0; x < 640; x += 4) pine(near, x, Math.round(149 + nearLine(x)), Math.round(between(r, 13, 30)), I.near);

    // Ground and the trail across it.
    const midLine = wave(r, 640, [[2, 2.2], [5, 1.2]]), widthLine = wave(r, 640, [[3, 1.2], [8, 0.6]]);
    for (let x = 0; x < 640; x++) {
      for (let y = 150; y < H; y++) ground.set(x, y, r() < 0.07 ? I.groundSpeck : I.ground);
      const mid = T.trailY + midLine(x), half = 5.5 + widthLine(x);
      for (let y = Math.floor(mid - half); y <= Math.ceil(mid + half); y++) {
        const e = Math.abs(y - mid) / half;
        if (e > 1) continue;
        let s = e < 0.45 && y < mid + 1 ? I.trailLit : I.trail;
        if (e > 0.78 && BAYER[y & 3][x & 3] < (e - 0.78) / 0.22 + 0.1) s = I.trailEdge;
        ground.set(x, y, s);
      }
      // grass leaning over the trail's edges
      if (r() < 0.22) for (let d = 0; d < 1 + Math.floor(r() * 2); d++) ground.set(x, Math.floor(mid - half) + d, I.groundSpeck);
      if (r() < 0.22) ground.set(x, Math.ceil(mid + half), I.groundSpeck);
      if (r() < 0.035) { const sy = Math.round(mid + between(r, -half * 0.6, half * 0.6)); ground.set(x, sy, I.stone); ground.set(x + 1, sy, I.stone); }
    }
    // tufts in the field below the trail
    for (let k = 0; k < 90; k++) {
      const x = r() * 640, y = Math.round(between(r, 186, 199));
      ground.set(x, y, I.frontGrass); ground.set(x + 1, y - 1, I.frontGrass); ground.set(x - 1, y - 1, I.frontGrass);
      ground.set(x, y - 1, I.frontGrass); ground.set(x, y - 2, I.frontGrass);
    }
    for (let k = 0; k < 40; k++) {
      const x = r() * 640, y = Math.round(between(r, 153, 163));
      ground.set(x, y, I.groundSpeck); ground.set(x, y - 1, I.groundSpeck);
    }

    // Bare trees in front, as in the autumn option: three to a loop.
    function branch(x, y, ang, len, w, depth) {
      if (depth === 0 || len < 2) return;
      const x2 = x + Math.cos(ang) * len, y2 = y - Math.sin(ang) * len;
      const n = Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))) + 1;
      for (let i = 0; i <= n; i++) {
        const px = x + (x2 - x) * i / n, py = y + (y2 - y) * i / n;
        for (let d = -(w >> 1); d <= (w >> 1); d++) trees.set(Math.round(px + d), Math.round(py), I.tree);
      }
      const kids = depth > 4 ? 2 : r() < 0.7 ? 2 : 1;
      for (let k = 0; k < kids; k++) branch(x2, y2, ang + between(r, -0.75, 0.75), len * between(r, 0.6, 0.78), Math.max(1, w - 1), depth - 1);
    }
    [[60, 1.6, 44], [400, 1.5, 50], [700, 1.68, 40], [740, 1.45, 30]].forEach(([bx, a, len]) => {
      branch(bx, H + 4, a, len, 5, 6);
    });
    return [sky, clouds, hills, far, near, ground, trees];
  }

  // ---- Hikers and dogs ----
  const HUMAN = [
    ['...hh..', '..hhhh.', '...ss..', '...ss..', '.bbjj..', '.bbjjj.', '.bbjjs.', '.kbjj..', '...pp..', '..p..p.', '..p..p.', '.oo..oo'],
    ['...hh..', '..hhhh.', '...ss..', '...ss..', '.bbjj..', '.bbjjj.', '.bbjjs.', '.kbjj..', '...pp..', '...pp..', '...pp..', '...ooo.'],
  ];
  const HUMAN_HAIR = HUMAN.map((f) => ['.......', '..hhh..', ...f.slice(2)]);
  const DOG = [
    ['.......e..', '......dde.', 't.....dddn', '.tddddddd.', '..ddddddd.', '..d.d.d.d.', '..d.d.d.d.'],
    ['.......e..', '......dde.', '.t....dddn', 't.ddddddd.', '..ddddddd.', '..dd...dd.', '.d..d.d..d'],
  ];
  const JACKETS = ['#d94a3a', '#3a7bd5', '#f2b632', '#3fa35a', '#e8742a', '#8a4fc8', '#2aa3a0'];
  const PACKS = ['#7a4a2a', '#4a6a3a', '#c8603a', '#3a4a6a', '#a8402a'];
  const PANTS = ['#3a3a4a', '#4a3a2a', '#2a3a5a', '#5a4a3a'];
  const SKINS = ['#f1c7a0', '#e0aa80', '#b8784e', '#7a4a30'];
  const HATS = ['#2a6a4a', '#c83a3a', '#e8c04a', '#3a2a1a', '#7a4a2a', '#d8a85a', '#2a3a6a'];
  const DOGS = [['#8a5a2a', '#5a3a1a'], ['#2a2a2a', '#111111'], ['#d8a85a', '#a87a3a'], ['#e8e0d0', '#b8a890'], ['#a86a3a', '#6a3a1a']];

  function makeGroup(r) {
    const people = 1 + Math.floor(r() * 3), dogs = Math.floor(r() * 2.4);
    const members = [];
    for (let i = 0; i < people; i++) {
      members.push({
        kind: 'human', frames: r() < 0.5 ? HUMAN : HUMAN_HAIR, w: 7, h: 12,
        colors: { h: choose(r, HATS), s: choose(r, SKINS), j: choose(r, JACKETS), b: choose(r, PACKS), k: '#2a1a12', p: choose(r, PANTS), o: '#2a1a12' },
      });
    }
    for (let i = 0; i < dogs; i++) {
      const [d, e] = choose(r, DOGS);
      members.push({ kind: 'dog', frames: DOG, w: 10, h: 7, colors: { d, e, t: d, n: '#151010' } });
    }
    // shuffle, then space them out along the trail
    for (let i = members.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [members[i], members[j]] = [members[j], members[i]]; }
    let off = 0;
    members.forEach((m) => { m.offset = off; m.stepPhase = r(); off += m.kind === 'dog' ? between(r, 9, 13) : between(r, 11, 16); });
    return { members, length: off };
  }
  function spriteCanvas(rows, colors, amb, flip) {
    const c = document.createElement('canvas');
    c.width = rows[0].length; c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        const col = hex(colors[ch]);
        g.fillStyle = css([col[0] * amb[0], col[1] * amb[1], col[2] * amb[2]]);
        g.fillRect(flip ? row.length - 1 - x : x, y, 1, 1);
      }
    });
    return c;
  }

  // ---- The scene ----
  function create(canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    canvas.width = W * S; canvas.height = H * S;
    const fx = opts.overCanvas ? opts.overCanvas.getContext('2d') : null;
    if (fx) { opts.overCanvas.width = W * S; opts.overCanvas.height = H * S; }
    ctx.imageSmoothingEnabled = false;
    const seed = opts.seed || 20261130;
    const r = rng(seed ^ 0x9e37);
    const layers = buildLayers(seed);
    const reduced = !!opts.reducedMotion;

    const st = {
      t: T.startAt, speed: 1, cam: 0, camVel: 0, last: 0, lastRecolor: -1e9, pal: null, palKey: '',
      group: null, dir: 1, lead: 0, phase: 'pause', pauseLeft: 1.2, sprites: null, spriteAmbKey: '',
      weather: { kind: 'clear', amt: 0, target: 0, left: between(r, 25, 40), forced: false },
      rain: [], snow: [], streaks: [], leaves: [], splashes: [], bits: [],
      stars: [], fireflies: [], clock: 0,
    };
    for (let i = 0; i < 90; i++) st.stars.push({ x: Math.floor(r() * W), y: Math.floor(between(r, 2, 118)), th: r(), tw: r() * 6.28, sp: between(r, 0.6, 2.2), big: r() < 0.12, tint: r() });
    for (let i = 0; i < 18; i++) st.fireflies.push({ x: r() * W, y: between(r, 124, 196), ph: r() * 6.28, sp: between(r, 0.3, 0.9), dx: between(r, -3, 3), dy: between(r, -1.5, 1.5) });
    for (let i = 0; i < 14; i++) st.leaves.push(newLeaf(true));

    function newLeaf(anywhere) {
      return { x: anywhere ? r() * W : -4 - r() * 20, y: anywhere ? r() * 196 : between(r, 0, 150), vx: between(r, 4, 10), vy: between(r, 6, 12), ph: r() * 6.28, c: Math.floor(r() * 3), big: r() < 0.5 };
    }

    // -- palette for the layers --
    function layerPalette(p, wk, wa) {
      const pal = new Uint32Array(SLOTS.length);
      SLOTS.forEach((n, i) => {
        if (!i) return;
        const c = n.startsWith('sky') ? p.sky[+n.slice(3)] : p[n];
        pal[i] = u32(weatherTint(c, wk, wa).map(Math.round));
      });
      return pal;
    }

    // -- hikers --
    function startGroup(dir) {
      if (dir === 1 || !st.group) st.group = makeGroup(r);
      st.dir = dir;
      st.phase = 'walk';
      // the front of the group starts just off the edge it walks in from
      st.lead = dir === 1 ? st.cam - 12 : st.cam + W + 12;
      st.sprites = null;
    }
    function memberX(m) { return st.lead - st.dir * m.offset; }
    function updateHikers(dt) {
      if (reduced) return;
      if (st.phase === 'pause') {
        st.pauseLeft -= dt;
        if (st.pauseLeft <= 0) startGroup(st.group && st.dir === 1 ? -1 : 1);
        return;
      }
      st.lead += st.dir * T.walkSpeed * dt;
      const last = st.lead - st.dir * st.group.length;
      const lastScreen = last - st.cam;
      if ((st.dir === 1 && lastScreen > W + 14) || (st.dir === -1 && lastScreen < -14)) {
        st.phase = 'pause';
        st.pauseLeft = between(r, T.pauseSeconds[0], T.pauseSeconds[1]);
      }
    }
    function hikerSprites(amb) {
      const key = amb.map((v) => v.toFixed(2)).join() + st.dir;
      if (st.sprites && key === st.spriteAmbKey) return st.sprites;
      st.spriteAmbKey = key;
      st.sprites = st.group.members.map((m) => m.frames.map((f) => spriteCanvas(f, m.colors, amb, st.dir === -1)));
      return st.sprites;
    }

    // -- weather --
    function updateWeather(dt) {
      const w = st.weather;
      if (!w.forced) {
        w.left -= dt;
        if (w.left <= 0) {
          if (w.kind === 'clear' || w.target === 0) {
            if (w.amt <= 0.01) {
              const kinds = ['rain', 'snow', 'wind'].filter((k) => k !== w.lastKind);
              w.kind = choose(r, kinds); w.lastKind = w.kind; w.target = 1;
              w.left = between(r, T.weatherFor[0], T.weatherFor[1]);
            }
          } else {
            w.target = 0; w.left = between(r, T.weatherEvery[0], T.weatherEvery[1]);
          }
        }
      }
      const rate = dt / T.weatherFade;
      w.amt = w.target > w.amt ? Math.min(w.target, w.amt + rate) : Math.max(w.target, w.amt - rate);
      if (w.amt === 0 && w.target === 0) w.kind = w.forced ? w.kind : 'clear';
    }
    function setWeather(kind) {
      const w = st.weather;
      if (kind === 'clear') { w.target = 0; w.forced = false; w.left = between(r, T.weatherEvery[0], T.weatherEvery[1]); return; }
      w.kind = kind; w.lastKind = kind; w.target = 1; w.forced = true;
    }

    // -- particles --
    function updateParticles(dt, p) {
      const w = st.weather, rainN = w.kind === 'rain' ? Math.round(260 * w.amt) : 0;
      const snowN = w.kind === 'snow' ? Math.round(160 * w.amt) : 0, windN = w.kind === 'wind' ? Math.round(28 * w.amt) : 0;
      const windy = w.kind === 'wind' ? w.amt : 0;
      while (st.rain.length < rainN) st.rain.push({ x: r() * (W + 40), y: -r() * H, v: between(r, 150, 190), floor: between(r, 152, 199) });
      st.rain.length = Math.min(st.rain.length, rainN);
      st.rain.forEach((d) => {
        d.y += d.v * dt; d.x -= d.v * 0.25 * dt;
        if (d.y > d.floor) {
          if (st.splashes.length < 60) st.splashes.push({ x: d.x, y: d.floor, life: 0.12 });
          d.y = -between(r, 0, 30); d.x = r() * (W + 40); d.floor = between(r, 152, 199);
        }
      });
      st.splashes = st.splashes.filter((s) => (s.life -= dt) > 0);
      while (st.snow.length < snowN) st.snow.push({ x: r() * W, y: between(r, -20, H), v: between(r, 12, 26), ph: r() * 6.28, big: r() < 0.3 });
      st.snow.length = Math.min(st.snow.length, snowN);
      st.snow.forEach((f) => {
        f.y += f.v * dt; f.x += Math.sin(st.clock * 1.3 + f.ph) * 9 * dt - st.camVel * 0.2 * dt;
        if (f.y > 200) { f.y = -2; f.x = r() * W; }
        if (f.x < -2) f.x += W + 4; if (f.x > W + 2) f.x -= W + 4;
      });
      while (st.streaks.length < windN) st.streaks.push({ x: -r() * W, y: between(r, 10, 196), v: between(r, 150, 220), len: Math.round(between(r, 8, 22)) });
      st.streaks.length = Math.min(st.streaks.length, windN);
      st.streaks.forEach((s) => { s.x += s.v * dt; if (s.x > W + 20) { s.x = -between(r, 10, 80); s.y = between(r, 10, 196); } });
      // leaves: a few drifting by day, a lot blowing in the wind
      const leafN = Math.round(14 * p.leaves + 54 * windy);
      while (st.leaves.length < leafN) st.leaves.push(newLeaf(false));
      if (st.leaves.length > leafN) st.leaves.length = leafN;
      st.leaves.forEach((l) => {
        const gust = windy * 90;
        l.x += (l.vx + gust) * dt + Math.sin(st.clock * 2 + l.ph) * 6 * dt - st.camVel * 0.6 * dt;
        l.y += (l.vy * (1 - windy * 0.6)) * dt;
        if (l.x > W + 4 || l.y > 199) Object.assign(l, newLeaf(false));
        if (l.x < -30) l.x += W + 30;
      });
      st.bits = st.bits.filter((b) => {
        b.vy += 120 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        return (b.life -= dt) > 0;
      });
    }

    function puff(x, y) {
      const cols = ['#6fdc78', '#2f7a46', '#a6e06a', '#f6e6b8'];
      for (let i = 0; i < 44; i++) {
        const sx = x + between(r, -105, 105);
        st.bits.push({ x: sx, y: y + between(r, -6, 2), vx: (sx - x) * 0.35 + between(r, -15, 15), vy: between(r, -80, -25), life: between(r, 0.7, 1.4), c: hex(choose(r, cols)), big: r() < 0.5 });
      }
    }

    // -- drawing --
    function px(x, y, c, a) { ctx.fillStyle = css(c, a === undefined ? 1 : a); ctx.fillRect(Math.round(x) * S, Math.round(y) * S, S, S); }
    function disc(cx, cy, rad, c) {
      ctx.fillStyle = css(c);
      for (let y = -rad; y <= rad; y++) {
        const half = Math.floor(Math.sqrt(rad * rad - y * y + rad * 0.6));
        ctx.fillRect((cx - half) * S, (cy + y) * S, (half * 2 + 1) * S, S);
      }
    }
    function drawSky(p) {
      // The sun crosses the sky from dawn to sunset, the moon by night.
      const sunU = (((st.t - 0.88) % 1) + 1) % 1 / 0.65;
      if (sunU <= 1) {
        const x = Math.round(24 + 272 * sunU), y = Math.round(152 - 128 * Math.sin(Math.PI * sunU));
        for (let dy = -17; dy <= 17; dy++) {
          for (let dx = -17; dx <= 17; dx++) {
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > 9 && d < 17 && BAYER[(y + dy) & 3][(x + dx) & 3] < (17 - d) / 8 * 0.7) px(x + dx, y + dy, p.sunGlow, 0.85);
          }
        }
        disc(x, y, 9, p.sun);
      }
      const moonU = (st.t - 0.56) / 0.36;
      if (moonU >= 0 && moonU <= 1) {
        const x = Math.round(24 + 272 * moonU), y = Math.round(150 - 128 * Math.sin(Math.PI * moonU));
        const sky = p.sky[Math.min(7, Math.max(0, Math.floor(y / 150 * 8)))];
        disc(x, y, 8, p.moon);
        disc(x + 4, y - 3, 7, sky);
      }
      if (p.stars > 0.02) {
        const cols = [p.star, [255, 214, 236], [191, 244, 255]];
        st.stars.forEach((s) => {
          if (s.th > p.stars) return;
          const tw = 0.5 + 0.5 * Math.sin(st.clock * s.sp + s.tw);
          if (tw < 0.18) return;
          const c = cols[s.tint < 0.7 ? 0 : s.tint < 0.85 ? 1 : 2];
          px(s.x, s.y, c, tw > 0.6 ? 1 : 0.6);
          if (s.big && tw > 0.7) { px(s.x - 1, s.y, c, 0.6); px(s.x + 1, s.y, c, 0.6); px(s.x, s.y - 1, c, 0.6); px(s.x, s.y + 1, c, 0.6); }
        });
      }
    }
    function drawHikers(p, amb) {
      if (!st.group || st.phase !== 'walk') return;
      const sprites = hikerSprites(amb);
      const night = p.stars > 0.5;
      st.group.members.forEach((m, i) => {
        const wx = memberX(m), sx = wx - st.cam;
        if (sx < -14 || sx > W + 14) return;
        const step = Math.floor((st.clock * (m.kind === 'dog' ? 7 : 5.5) + m.stepPhase * 2)) % 2;
        const fr = sprites[i][step];
        const x = sx - m.w / 2, y = T.feetY - m.h + (m.kind === 'dog' ? 1 : 0);
        ctx.drawImage(fr, Math.round(x * S), Math.round(y * S), m.w * S, m.h * S);
        if (night && m.kind === 'human') {
          // a headlamp and a faint beam on the trail ahead
          const hx = st.dir === 1 ? x + 5 : x + 1, hy = y + 1;
          px(hx, hy, [255, 244, 190]);
          for (let k = 1; k <= 7; k++) {
            for (let j = 0; j <= Math.floor(k / 4); j++) {
              const bx = hx + st.dir * (k + 1), by = hy + Math.round(k * 0.4) + j;
              if (BAYER[by & 3][bx & 3] < 0.5) px(bx, by, [255, 244, 190], 0.13);
            }
          }
        }
      });
    }
    function drawWeather(p) {
      const w = st.weather;
      if (w.kind === 'rain' && st.rain.length) {
        ctx.fillStyle = css(p.rain, 0.75);
        st.rain.forEach((d) => { const x = Math.round(d.x), y = Math.round(d.y); ctx.fillRect(x * S, y * S, S, S * 2); ctx.fillRect((x - 1) * S, (y + 2) * S, S, S * 2); });
        ctx.fillStyle = css(p.rain, 0.8);
        st.splashes.forEach((s) => { ctx.fillRect(Math.round(s.x - 1) * S, Math.round(s.y - 1) * S, S, S); ctx.fillRect(Math.round(s.x + 1) * S, Math.round(s.y - 1) * S, S, S); });
      }
      if (st.snow.length) st.snow.forEach((f) => { px(f.x, f.y, p.snow); if (f.big) { px(f.x + 1, f.y, p.snow, 0.6); px(f.x, f.y + 1, p.snow, 0.6); } });
      if (st.streaks.length) {
        ctx.fillStyle = css(p.wind, 0.45);
        st.streaks.forEach((s) => ctx.fillRect(Math.round(s.x) * S, Math.round(s.y) * S, s.len * S, S));
      }
      st.leaves.forEach((l) => {
        const c = p.leaf[l.c];
        px(l.x, l.y, c);
        if (l.big) px(l.x + (Math.sin(st.clock * 4 + l.ph) > 0 ? 1 : -1), l.y + 1, c);
      });
      if (p.fireflies > 0.05) {
        st.fireflies.forEach((f, i) => {
          if (i / st.fireflies.length > p.fireflies) return;
          const blink = Math.sin(st.clock * f.sp * 2 + f.ph);
          if (blink < 0.1) return;
          const x = f.x + Math.sin(st.clock * 0.3 + f.ph) * 6, y = f.y + Math.cos(st.clock * 0.25 + f.ph) * 3;
          px(x, y, p.firefly, Math.min(1, blink * 1.6));
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => px(x + dx, y + dy, p.firefly, blink * 0.35));
        });
      }
      // The logo's leaf puff goes on the canvas above the logo, if there is one.
      const g = fx || ctx;
      if (fx) fx.clearRect(0, 0, W * S, H * S);
      st.bits.forEach((b) => {
        g.fillStyle = css(b.c, Math.min(1, b.life * 2));
        const n = b.big ? 2 : 1;
        g.fillRect(Math.round(b.x) * S, Math.round(b.y) * S, n * S, n * S);
      });
    }

    // -- loop --
    let raf = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0) * st.speed;
      st.last = now;
      st.clock += dt;
      if (!reduced) st.t = (st.t + dt / T.daySeconds) % 1;
      // the view pans with the walkers, and eases to a stop between walks
      const target = !reduced && st.phase === 'walk' ? st.dir * T.camSpeed : 0;
      st.camVel += (target - st.camVel) * Math.min(1, dt * 0.9);
      st.cam += st.camVel * dt;
      updateHikers(dt);
      if (!reduced) updateWeather(dt);
      const p = paletteAt(st.t);
      const w = st.weather;
      if (now - st.lastRecolor > T.recolorMs / Math.max(1, st.speed / 2)) {
        st.lastRecolor = now;
        const pal = layerPalette(p, w.kind, w.amt);
        layers.forEach((L) => L.recolor(pal));
      }
      if (!reduced) updateParticles(dt, p);
      // draw, back to front
      const [sky, clouds, hills, far, near, ground, trees] = layers;
      sky.draw(ctx, 0);
      drawSky(p);
      clouds.draw(ctx, st.cam + st.clock * 3);
      hills.draw(ctx, st.cam);
      far.draw(ctx, st.cam);
      near.draw(ctx, st.cam);
      ground.draw(ctx, st.cam);
      const dim = w.kind === 'rain' ? 1 - 0.3 * w.amt : 1;
      drawHikers(p, p.amb.map((v) => v * dim));
      trees.draw(ctx, st.cam);
      if (!reduced) drawWeather(p);
    }
    raf = requestAnimationFrame(frame);
    if (!reduced) startGroup(1);

    return {
      puff,
      setTime: (t) => { st.t = ((t % 1) + 1) % 1; st.lastRecolor = -1e9; },
      getTime: () => st.t,
      setSpeed: (k) => { st.speed = k; },
      setWeather,
      // testing: put a group of walkers on screen, `u` across (0..1), walking `dir`
      placeHikers: (u, dir) => { startGroup(dir || 1); st.lead = st.cam + u * W; st.camVel = (dir || 1) * T.camSpeed; },
      getWeather: () => st.weather.kind,
      state: () => ({ t: st.t, phase: st.phase, dir: st.dir, onScreen: st.group ? st.group.members.map((m) => Math.round(memberX(m) - st.cam)) : [], cam: Math.round(st.cam), camVel: +st.camVel.toFixed(2), weather: st.weather.kind, amt: +st.weather.amt.toFixed(2) }),
      destroy: () => cancelAnimationFrame(raf),
      numbers: T,
    };
  }

  global.TitleScene = { create, W, H, S };
})(window);
