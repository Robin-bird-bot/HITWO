/*
 * Hike in the Woods: painted weather over the map (Phase 12d, section 5).
 *
 * One canvas over the map's land, under the tiles, tokens and panels. It
 * draws soft, painterly weather to match the illustrated map:
 *   rain  - fine slanted streaks in two depths, a cool wet tint, rings on the land
 *   snow  - soft flakes drifting and swaying, a white veil and a dusting that builds up
 *   wind  - hand-drawn wind swirls (like an old map's) and leaves tumbling across
 *   heat  - a warm haze, a shimmer that bends the land, and rising heat lines
 *
 * Use: const fx = MapWeather.create(canvas, { source });  // source: the land's canvas or image, for the shimmer
 *      fx.set({ kind: 'rain' | 'snow' | 'wind' | 'heat' | 'clear', level: 'full' | 'light' | 'off', biome, night })
 *      fx.resize(w, h); fx.destroy();
 * Coordinates are canvas pixels; the overlay covers the map's viewport.
 */
(function (global) {
  'use strict';

  // ---- Numbers (TODO(wyatt): first guesses) ----
  const N = {
    fadeSec: 2.5,                 // weather fades in and out
    rain: { drops: 520, speed: [620, 900], len: [14, 30], slant: 0.28, tint: 'rgba(38,58,78,0.2)', rings: 14 },
    snow: { flakes: 320, speed: [26, 64], size: [1.6, 4.2], sway: 18, veil: 0.1, dustMax: 0.32, dustSec: 40 },
    wind: { swirls: 12, leaves: 64, speed: [280, 440] },
    heat: { tint: 'rgba(255,168,84,0.12)', shimmerPx: 2.4, lines: 18 },
    light: 0.5,                   // the Light setting: half the particles, no shimmer
  };
  // Leaves for the wind, per biome (the Alpine blows snow dust and needles instead).
  const LEAVES = {
    meadow: ['#6E9A5C', '#A6CB78', '#C47E47', '#E2AE6C', '#CDAA52'],
    boreal: ['#4C7A3C', '#6C9A48', '#94BB60', '#2F5B4D'],
    alpine: ['#F4F6FA', '#DCE3EF', '#3B5B56'],
  };

  const rnd = (a, b) => a + Math.random() * (b - a);

  function create(canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    let W = canvas.width, H = canvas.height;
    let source = opts.source || null;
    const st = { kind: 'clear', level: 'full', biome: 'meadow', night: false, amt: 0, shown: 'clear', t: 0, dust: 0 };
    let parts = [];
    let last = 0, raf = 0;

    // A soft round flake, drawn once.
    const flake = document.createElement('canvas');
    flake.width = flake.height = 16;
    {
      const g = flake.getContext('2d');
      const grd = g.createRadialGradient(8, 8, 0, 8, 8, 8);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.85)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 16, 16);
    }
    // The snow's dusting: soft white blotches, like paint dabbed on the map.
    let dustCanvas = null;
    function makeDust() {
      dustCanvas = document.createElement('canvas');
      dustCanvas.width = W; dustCanvas.height = H;
      const g = dustCanvas.getContext('2d');
      for (let i = 0; i < (W * H) / 900; i++) {
        const x = Math.random() * W, y = Math.random() * H, r = rnd(6, 26);
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, 'rgba(255,255,255,0.55)');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < (W * H) / 260; i++) {
        g.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.8)})`;
        g.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
      }
    }

    function count(n) { return Math.round(n * (st.level === 'light' ? N.light : 1)); }

    function spawn(kind, anywhere) {
      if (kind === 'rain') {
        const far = Math.random() < 0.45;
        return { k: 'rain', x: rnd(-200, W), y: anywhere ? rnd(-40, H) : rnd(-60, -10), v: rnd(...N.rain.speed) * (far ? 0.7 : 1),
          len: rnd(...N.rain.len) * (far ? 0.6 : 1), a: far ? rnd(0.2, 0.3) : rnd(0.34, 0.52), w: far ? 1 : 1.6 };
      }
      if (kind === 'ring') return { k: 'ring', x: rnd(0, W), y: rnd(0, H), life: 0, max: rnd(0.8, 1.4), r: rnd(6, 12) };
      if (kind === 'snow') {
        const s = rnd(...N.snow.size);
        return { k: 'snow', x: rnd(0, W), y: anywhere ? rnd(-10, H) : rnd(-30, -5), s, v: rnd(...N.snow.speed) * (0.6 + s / 4), ph: rnd(0, 6.28), a: rnd(0.65, 1) };
      }
      if (kind === 'swirl') return { k: 'swirl', x: anywhere ? rnd(-300, W) : rnd(-500, -200), y: rnd(40, H - 40), v: rnd(...N.wind.speed), len: rnd(150, 260), curl: Math.random() < 0.6, amp: rnd(6, 14), ph: rnd(0, 6.28) };
      if (kind === 'leaf') {
        const cols = LEAVES[st.biome] || LEAVES.meadow;
        return { k: 'leaf', x: anywhere ? rnd(0, W) : rnd(-80, -10), y: rnd(0, H), v: rnd(...N.wind.speed) * rnd(0.8, 1.15), vy: rnd(-30, 50), rot: rnd(0, 6.28), spin: rnd(-7, 7), s: rnd(5, 9), c: cols[Math.floor(Math.random() * cols.length)], ph: rnd(0, 6.28) };
      }
      if (kind === 'heatline') return { k: 'heatline', x: rnd(0, W), y: rnd(H * 0.2, H), h: rnd(60, 140), life: 0, max: rnd(2.5, 4.5), ph: rnd(0, 6.28) };
    }

    function refill() {
      const want = { rain: 0, ring: 0, snow: 0, swirl: 0, leaf: 0, heatline: 0 };
      if (st.shown === 'rain') { want.rain = count(N.rain.drops); want.ring = count(N.rain.rings); }
      if (st.shown === 'snow') want.snow = count(N.snow.flakes);
      if (st.shown === 'wind') { want.swirl = count(N.wind.swirls); want.leaf = count(N.wind.leaves); }
      if (st.shown === 'heat') want.heatline = count(N.heat.lines);
      const have = {};
      parts = parts.filter((p) => { have[p.k] = (have[p.k] || 0) + 1; return have[p.k] <= want[p.k]; });
      for (const k in want) for (let i = have[k] || 0; i < want[k]; i++) parts.push(spawn(k, true));
    }

    function set(o) {
      Object.assign(st, o);
      if (st.level === 'off') st.kind = st.kind; // drawn as clear below
      if (st.shown !== st.kind && st.amt < 0.02) { st.shown = st.kind; parts = []; refill(); }
      else refill();
    }

    function step(dt) {
      st.t += dt;
      const target = st.level === 'off' || st.kind === 'clear' || st.kind !== st.shown ? 0 : 1;
      st.amt += Math.sign(target - st.amt) * Math.min(Math.abs(target - st.amt), dt / N.fadeSec);
      if (st.amt < 0.02 && st.kind !== st.shown) { st.shown = st.kind; parts = []; refill(); }
      st.dust = st.shown === 'snow' ? Math.min(1, st.dust + dt / N.snow.dustSec) : Math.max(0, st.dust - dt / 8);
      for (const p of parts) {
        if (p.k === 'rain') {
          p.y += p.v * dt; p.x += p.v * N.rain.slant * dt;
          if (p.y > H + 30) Object.assign(p, spawn('rain', false));
        } else if (p.k === 'ring') {
          p.life += dt;
          if (p.life > p.max) Object.assign(p, spawn('ring'));
        } else if (p.k === 'snow') {
          p.y += p.v * dt; p.x += Math.sin(st.t * 0.9 + p.ph) * N.snow.sway * dt + 8 * dt;
          if (p.y > H + 10) Object.assign(p, spawn('snow', false));
          if (p.x > W + 10) p.x -= W + 20;
        } else if (p.k === 'swirl') {
          p.x += p.v * dt;
          if (p.x - p.len > W + 40) Object.assign(p, spawn('swirl', false));
        } else if (p.k === 'leaf') {
          p.x += p.v * dt; p.y += (p.vy + Math.sin(st.t * 3 + p.ph) * 40) * dt; p.rot += p.spin * dt;
          if (p.x > W + 20 || p.y > H + 20 || p.y < -20) Object.assign(p, spawn('leaf', false));
        } else if (p.k === 'heatline') {
          p.life += dt; p.y -= 14 * dt;
          if (p.life > p.max) Object.assign(p, spawn('heatline'));
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const a = st.amt;
      if (a <= 0.001) return;
      const k = st.shown;
      if (k === 'rain') {
        ctx.fillStyle = N.rain.tint.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * a})`);
        ctx.fillRect(0, 0, W, H);
        ctx.lineCap = 'round';
        for (const p of parts) {
          if (p.k === 'rain') {
            ctx.strokeStyle = `rgba(226,238,250,${p.a * a})`;
            ctx.lineWidth = p.w;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.len * N.rain.slant, p.y - p.len); ctx.stroke();
          } else if (p.k === 'ring') {
            const u = p.life / p.max;
            ctx.strokeStyle = `rgba(230,242,252,${0.5 * (1 - u) * a})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (0.3 + u), p.r * 0.45 * (0.3 + u), 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
      } else if (k === 'snow') {
        ctx.fillStyle = `rgba(248,250,255,${N.snow.veil * a})`;
        ctx.fillRect(0, 0, W, H);
        if (dustCanvas && st.dust > 0) {
          ctx.globalAlpha = N.snow.dustMax * st.dust * a;
          ctx.drawImage(dustCanvas, 0, 0);
          ctx.globalAlpha = 1;
        }
        for (const p of parts) {
          ctx.globalAlpha = p.a * a;
          const s = p.s * 2.2;
          ctx.drawImage(flake, p.x - s / 2, p.y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
      } else if (k === 'wind') {
        ctx.lineCap = 'round';
        for (const p of parts) {
          if (p.k === 'swirl') {
            // a hand-drawn wind line: a wavy stroke that thins toward its tail, with a curl at the head
            const steps = 26;
            for (let i = 0; i < steps; i++) {
              const u0 = i / steps, u1 = (i + 1) / steps;
              const x0 = p.x - p.len * (1 - u0), x1 = p.x - p.len * (1 - u1);
              const y0 = p.y + Math.sin(u0 * 5 + p.ph) * p.amp * u0, y1 = p.y + Math.sin(u1 * 5 + p.ph) * p.amp * u1;
              ctx.strokeStyle = `rgba(255,255,255,${0.9 * u1 * a})`;
              ctx.lineWidth = 0.8 + 2.6 * u1;
              ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            }
            if (p.curl) {
              const hx = p.x, hy = p.y + Math.sin(5 + p.ph) * p.amp;
              ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`;
              ctx.lineWidth = 3;
              ctx.beginPath(); ctx.arc(hx, hy - 9, 9, Math.PI * 0.5, Math.PI * 2.1, false); ctx.stroke();
            }
          } else if (p.k === 'leaf') {
            ctx.save();
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.globalAlpha = a;
            ctx.fillStyle = p.c;
            ctx.beginPath();
            ctx.moveTo(-p.s, 0); ctx.quadraticCurveTo(0, -p.s * 0.75, p.s, 0); ctx.quadraticCurveTo(0, p.s * 0.75, -p.s, 0);
            ctx.fill();
            ctx.globalAlpha = a * 0.5;
            ctx.strokeStyle = 'rgba(40,40,30,0.5)'; ctx.lineWidth = 0.6;
            ctx.beginPath(); ctx.moveTo(-p.s, 0); ctx.lineTo(p.s, 0); ctx.stroke();
            ctx.restore();
          }
        }
        ctx.globalAlpha = 1;
      } else if (k === 'heat') {
        // The shimmer: the land redrawn in thin strips, each nudged sideways by a slow wave.
        if (source && st.level === 'full') {
          const sw = source.width, sh = source.height;
          const sy = sh / H, sx = sw / W;
          for (let y = 0; y < H; y += 3) {
            const off = Math.sin(y * 0.045 + st.t * 2.6) * N.heat.shimmerPx * a + Math.sin(y * 0.011 - st.t * 1.3) * 0.8 * a;
            ctx.drawImage(source, 0, y * sy, sw, 3 * sy, off, y, W, 3);
          }
          void sx;
        }
        ctx.fillStyle = N.heat.tint.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * a})`);
        ctx.fillRect(0, 0, W, H);
        const grd = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
        grd.addColorStop(0, 'rgba(255,200,120,0)');
        grd.addColorStop(1, `rgba(255,170,90,${0.16 * a})`);
        ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
        ctx.lineCap = 'round';
        for (const p of parts) {
          const u = p.life / p.max, fade = Math.sin(Math.PI * u);
          ctx.strokeStyle = `rgba(255,246,228,${0.28 * fade * a})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let i = 0; i <= 12; i++) {
            const yy = p.y - (p.h * i) / 12, xx = p.x + Math.sin(i * 0.9 + st.t * 3 + p.ph) * 3.5;
            if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy);
          }
          ctx.stroke();
        }
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      step(dt);
      draw();
    }
    function resize(w, h) { W = canvas.width = w; H = canvas.height = h; makeDust(); refill(); }
    makeDust();
    raf = requestAnimationFrame(frame);
    return {
      set,
      resize,
      setSource: (s) => { source = s; },
      destroy: () => cancelAnimationFrame(raf),
      // testing: jump straight to full strength, with the snow dusting built up
      settle: () => { st.shown = st.kind; st.amt = st.level === 'off' || st.kind === 'clear' ? 0 : 1; st.dust = st.kind === 'snow' ? 1 : 0; parts = []; refill(); },
      numbers: N,
    };
  }

  global.MapWeather = { create };
})(window);
