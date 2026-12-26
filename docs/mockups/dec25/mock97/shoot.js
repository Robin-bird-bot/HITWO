// node shoot.js <url> <out.png> [selector]: a screenshot of one element of a local page.
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const chromium = require('/tmp/pp/node_modules/@sparticuz/chromium');
(async () => {
  const [url, out, sel] = process.argv.slice(2);
  const b = await puppeteer.launch({ args: [...chromium.args, '--allow-file-access-from-files'], executablePath: await chromium.executablePath(), headless: true });
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 1000 });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
  await p.goto(url, { waitUntil: 'networkidle0' });
  await p.waitForFunction(() => document.body.dataset.done === '1', { timeout: 20000 });
  const el = await p.$(sel || 'canvas');
  await el.screenshot({ path: out });
  await b.close();
})();
