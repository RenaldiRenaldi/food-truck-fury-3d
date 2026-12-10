// Capture the final Kebab chef material in the normal select and fight routes.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');

const out = 'shots/deep-fix/finish3-kebab';
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://local').pathname;
  const file = path.resolve('.' + (pathname === '/' ? '/index.html' : pathname));
  fs.readFile(file, (error, data) => {
    res.writeHead(error ? 404 : 200, {
      'content-type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream',
      'cache-control': 'no-store'
    });
    res.end(error ? 'missing' : data);
  });
});

(async () => {
  await new Promise(resolve => server.listen(8018, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', route => route.fulfill({
      contentType: 'text/javascript',
      body: fs.readFileSync(path.join('node_modules/three', new URL(route.request().url()).pathname.split('/three@0.160.0/')[1]))
    }));
    const state = () => page.evaluate(() => window.__og.state);
    const capture = async name => {
      const result = await page.screenshot({ type: 'png' });
      fs.writeFileSync(`${out}/390-kebab-${name}.png`, result);
      fs.writeFileSync(`${out}/390-kebab-${name}.json`, JSON.stringify({ state: await state(), errors }, null, 2));
    };
    await page.goto('http://127.0.0.1:8018/');
    await page.waitForFunction(() => window.__og?.state.loaded);
    await page.locator('[data-mode=cpu]').click();
    await page.waitForFunction(() => window.__og.state.screen === 'select');
    await capture('select');
    await page.locator('[data-fighter=kebab]').click();
    await page.locator('[data-fighter=ramen]').click();
    await page.waitForFunction(() => window.__og.state.screen === 'fight' && window.__og.state.timerSeconds < 58);
    await capture('fight');
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('Kebab fight capture passed; errors:', errors.length);
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
