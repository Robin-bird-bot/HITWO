// node scenes.js <page url> <out dir>: save each game's 320 x 240 scene as a PNG.
const fs = require('fs');
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const chromium = require('/tmp/pp/node_modules/@sparticuz/chromium');
(async () => {
  const [url, dir] = process.argv.slice(2);
  const b = await puppeteer.launch({ args: [...chromium.args, '--allow-file-access-from-files'], executablePath: await chromium.executablePath(), headless: true });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(url, { waitUntil: 'networkidle0' });
  await p.waitForFunction(() => document.body.dataset.done === '1', { timeout: 20000 });
  const scenes = await p.evaluate(() => window.__scenes);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, data] of Object.entries(scenes)) fs.writeFileSync(`${dir}/${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(Object.keys(scenes).join(' '));
  await b.close();
})();
