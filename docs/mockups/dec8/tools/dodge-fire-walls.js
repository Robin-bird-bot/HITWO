const puppeteer = require('puppeteer-core'); const chromium = require('@sparticuz/chromium');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ headless: true, args: chromium.args, executablePath: await chromium.executablePath() });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 960, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:5199/HITWO/#debug-minigame?game=dodge&tier=3&demo=1&hikers=3&seed=4', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(4000);
  const r = await p.evaluate(() => {
    const box = [...document.querySelectorAll('div')].find((d) => /_box_/.test(d.className) && d.getBoundingClientRect().width > 300 && d.getBoundingClientRect().height > 300);
    if (!box) return null;
    const rect = box.getBoundingClientRect();
    box.style.boxShadow = '0 0 0 1px #ffb347, 0 0 0 2px #e04a1e, 0 0 18px 2px rgba(255,110,30,.55)';
    const c = document.createElement('canvas');
    const sw = box.offsetWidth, sh = box.offsetHeight; const scale = rect.width / sw;
    const P = Math.max(1, Math.round(4 / scale)); // one art pixel, in the box's own units
    c.width = Math.round(sw / P); c.height = Math.round(sh / P);
    Object.assign(c.style, { position: 'absolute', left: 0, top: 0, width: sw + 'px', height: sh + 'px', imageRendering: 'pixelated', zIndex: 50, pointerEvents: 'none' });
    box.appendChild(c);
    const g = c.getContext('2d');
    const COLS = ['#7a1a0e', '#c2341a', '#ee6324', '#ffa53a', '#ffd86a', '#fff2b0'];
    let t = 0;
    const edge = (len, depth, put) => {
      for (let i = 0; i < len; i++) {
        const h = Math.max(1, Math.round(3 + 2.2 * Math.sin(i * 0.9 + t * 1.7) + 1.6 * Math.sin(i * 2.3 - t * 2.9) + (Math.random() < 0.15 ? 1 : 0)));
        for (let d = 0; d < Math.min(depth, h); d++) {
          const k = Math.min(COLS.length - 1, Math.floor((d / h) * COLS.length + (d === h - 1 ? 1 : 0)));
          put(i, d, COLS[k]);
        }
        if (Math.random() < 0.05) put(i, h + 1 + Math.floor(Math.random() * 3), '#ffd86a');
      }
    };
    const draw = () => {
      t += 1;
      g.clearRect(0, 0, c.width, c.height);
      // a soft glow inward
      for (let d = 0; d < 9; d++) {
        g.fillStyle = `rgba(255,110,30,${0.12 * (1 - d / 9)})`;
        g.fillRect(d, d, c.width - 2 * d, 1); g.fillRect(d, c.height - 1 - d, c.width - 2 * d, 1);
        g.fillRect(d, d, 1, c.height - 2 * d); g.fillRect(c.width - 1 - d, d, 1, c.height - 2 * d);
      }
      const W = c.width, H = c.height;
      edge(W, 7, (i, d, col) => { g.fillStyle = col; g.fillRect(i, H - 1 - d, 1, 1); }); // floor flames rise up
      edge(W, 7, (i, d, col) => { g.fillStyle = col; g.fillRect(i, d, 1, 1); });          // top: flames hang
      edge(H, 7, (i, d, col) => { g.fillStyle = col; g.fillRect(d, i, 1, 1); });          // left
      edge(H, 7, (i, d, col) => { g.fillStyle = col; g.fillRect(W - 1 - d, i, 1, 1); });  // right
    };
    draw(); window.__fw = setInterval(draw, 110);
    return { x: rect.left, y: rect.top, w: rect.width, h: rect.height, sw, sh, scale, P };
  });
  console.log('box', JSON.stringify(r));
  if (!r) { await b.close(); return; }
  const clip = { x: Math.max(0, r.x - 60), y: Math.max(0, r.y - 180), width: r.w + 120, height: r.h + 300 };
  for (let i = 0; i < 10; i++) { await p.screenshot({ path: `/tmp/fw${i}.png`, clip }); await sleep(110); }
  await p.screenshot({ path: '/tmp/fw-full.png' });
  console.log('saved');
  await b.close();
})();
