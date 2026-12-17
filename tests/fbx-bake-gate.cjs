// Baked-animation gate: no FBX downloads, fighters load, fight plays.
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('playwright-core')); }
const fs = require('fs'), path = require('path'), http = require('http');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ogg': 'audio/ogg', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream' };
const server = http.createServer((req, res) => { const name = new URL(req.url, 'http://local').pathname; const file = path.resolve('.' + (name === '/' ? '/index.html' : name)); fs.readFile(file, (e, data) => { res.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(e ? 'Not found' : data); }); });
const PORT = +(process.env.PORT || 8071), OUT = 'shots/fbx-bake-20261217';
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r)); fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join('node_modules/three', new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]); r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(f) }); });
  const errors = [], requests = [];
  const page = await context.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => requests.push(new URL(r.url()).pathname));
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__og?.state.loaded, null, { timeout: 240000 });
  const loadMs = Date.now() - t0;
  const cdp = await context.newCDPSession(page);
  const shot = async (n) => { const r = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true }); fs.writeFileSync(OUT + '/' + n, Buffer.from(r.data, 'base64')); };
  const state = () => page.evaluate(() => window.__og.state);
  await page.locator('#play-menu').click(); await page.waitForTimeout(200);
  await page.locator('[data-mode=cpu]').click(); await page.waitForTimeout(500);
  await shot('select.png');
  await page.locator('[data-fighter=taco]').click(); await page.waitForTimeout(300);
  await page.locator('[data-fighter=ramen]').click();
  for (let i = 0; i < 240 && (await state()).screen !== 'fight'; i++) await page.waitForTimeout(500);
  const keys = ['e', 'j', 'u', 'i', 'k', 'j', 'l', 'u'];
  for (let i = 0; i < 24; i++) { await page.keyboard.press(keys[i % keys.length]); await page.waitForTimeout(450); }
  await shot('fight.png');
  const s = await state();
  const gate = {
    loadMs, screen: s.screen, fightersReady: s.fightersReady,
    loadedAnimations: s.loadedAnimations, playerHealth: s.playerHealth, rivalHealth: s.rivalHealth,
    gripAngleDeg: s.gripAngleDeg, renderFps: s.renderFps,
    fbxRequests: requests.filter((u) => u.endsWith('.fbx')),
    binRequests: requests.filter((u) => u.endsWith('.bin')),
    binBytes: fs.statSync('assets/animations.bin').size, errors
  };
  fs.writeFileSync(OUT + '/gate.json', JSON.stringify(gate, null, 2));
  console.log('GATE', JSON.stringify(gate));
  await browser.close(); server.close();
  if (errors.length || gate.fbxRequests.length || gate.binRequests.length !== 1 || !['fight','result'].includes(s.screen) || s.fightersReady !== 6) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
