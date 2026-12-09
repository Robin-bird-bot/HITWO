const puppeteer = require('puppeteer-core'); const chromium = require('@sparticuz/chromium');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const [url, prefix, n, gap, x, y, w, h] = process.argv.slice(2);
  const b = await puppeteer.launch({ headless: true, args: chromium.args, executablePath: await chromium.executablePath() });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await p.goto(url, { waitUntil: 'networkidle2' }); await sleep(2200);
  for (let i = 0; i < Number(n); i++) { await p.screenshot({ path: `${prefix}${i}.png`, clip: { x: +x, y: +y, width: +w, height: +h } }); await sleep(Number(gap)); }
  console.log('saved'); await b.close();
})();
