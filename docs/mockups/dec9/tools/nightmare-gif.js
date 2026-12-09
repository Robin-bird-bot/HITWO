const puppeteer = require('puppeteer-core'); const chromium = require('@sparticuz/chromium');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ headless: true, args: chromium.args, executablePath: await chromium.executablePath() });
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 1010, deviceScaleFactor: 1 });
  await p.goto('http://localhost:5199/HITWO/#zz-unlocks?hiker=duke', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' }); await sleep(7000);
  await p.screenshot({ path: '/tmp/unl3.png' });
  for (let i = 0; i < 20; i++) { await p.screenshot({ path: `/tmp/ng${i}.png`, clip: { x: 790, y: 8, width: 370, height: 720 } }); await sleep(220); }
  console.log('saved'); await b.close();
})();
