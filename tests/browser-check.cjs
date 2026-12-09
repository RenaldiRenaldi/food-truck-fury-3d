// Browser test: `node tests/browser-check.cjs`. Three.js remains CDN-hosted in the game.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.glb':'model/gltf-binary', '.fbx':'application/octet-stream', '.ogg':'audio/ogg', '.md':'text/markdown', '.png':'image/png' };
const root = path.resolve('.');
const output = path.resolve(process.env.TEST_OUTPUT || 'shots');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (!file.startsWith(root + path.sep) && file !== root) { response.writeHead(403).end(); return; }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { response.writeHead(404).end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(response);
  });
});
const dirs = process.env.CHROME_PATH ? path.resolve(process.env.CHROME_PATH) : undefined;
const launch = { headless: true, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] };
if (dirs) launch.executablePath = dirs;
if (process.env.BROWSER_PROXY) launch.proxy = { server: process.env.BROWSER_PROXY, bypass: '127.0.0.1,localhost' };
(async () => {
  await new Promise((resolve, reject) => server.listen(8011, '127.0.0.1', error => error ? reject(error) : resolve()));
  const browser = await chromium.launch(launch);
  try {
    fs.mkdirSync(output, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1024, height: 576 }, deviceScaleFactor: 1, hasTouch: true });
    if (process.env.THREE_MIRROR) await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', async route => {
      const relative = new URL(route.request().url()).pathname.split('/three@0.160.0/')[1];
      await route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(process.env.THREE_MIRROR, relative), 'utf8') });
    });
    const errors = [];
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => errors.push(`${request.url()}: ${request.failure()?.errorText}`));
    page.on('response', response => { if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`); });
    await page.addInitScript(() => {
      window.__audioEvidence = { starts: [], rms: [] };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...args) {
        const analyser = this.context.createAnalyser(); analyser.fftSize = 256; this.connect(analyser);
        const data = { duration: this.buffer?.duration, loop: this.loop, maxRms: 0 };
        window.__audioEvidence.starts.push(data);
        const startedAt = performance.now(); const timer = setInterval(() => {
          const wave = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(wave);
          data.maxRms = Math.max(data.maxRms, Math.sqrt(wave.reduce((sum, n) => sum+n*n, 0)/wave.length));
          if (performance.now() - startedAt > 700) { clearInterval(timer); analyser.disconnect(); }
        }, 60);
        return start.apply(this, args);
      };
    });
    await page.goto((process.env.TEST_URL || 'http://127.0.0.1:8011/') + '?inspect', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__og?.state.loaded || window.__og?.state.phase === 'error', { timeout: 120000 });
    let state = await page.evaluate(() => window.__og.state);
    assert(state.loaded, 'Game assets did not load');
    assert(state.boneCount === 25 && state.loadedAnimations.length === 10, 'Not all model bones and clips loaded');
    await page.keyboard.press('x');
    await sleep(1500);
    state = await page.evaluate(() => window.__og.state);
    assert(state.audio === 'on', 'Audio did not unlock from keyboard input');
    const results = { browser: browser.version(), renderer: 'Chromium / ANGLE SwiftShader software (VM has no GPU device)', totalTriangles: state.triangles, clips: {}, movement: {}, touch: {}, audio: null, viewport: [], errors };
    const getState = () => page.evaluate(() => window.__og.state);
    const bones = snapshot => snapshot.bones || {};
    function motion(baseline, current, names) {
      return names.reduce((sum, name) => {
        const find = snapshot => Object.entries(bones(snapshot)).find(([key]) => key.replace(/[^a-z0-9]/gi,'').toLowerCase() === name.replace(/[^a-z0-9]/gi,'').toLowerCase())?.[1];
        const a=find(baseline), b=find(current);
        return sum + (a && b ? Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]) : 0);
      },0);
    }
    async function trigger(key, expected, fraction=.32) {
      await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle',{timeout:30000});
      const before = await getState();
      await page.keyboard.down(key);
      await page.waitForFunction(name => window.__og.state.currentAnimation === name, expected, { timeout: 12000 });
      const started = await getState(), duration = started.animationDurations[expected];
      await page.waitForFunction(({name, time}) => window.__og.state.currentAnimation === name && window.__og.state.animationTime >= time, { name: expected, time: duration*fraction }, { timeout: 30000 });
      const active = await getState(); console.log('CLIP',expected,duration,active.animationTime);
      await page.keyboard.up(key);

      results.clips[expected] = { duration, sampleTime: active.animationTime, bodyMovement: Number(motion(before,active,['mixamorig:Hips','mixamorig:Head','mixamorig:Spine2']).toFixed(3)), armMovement: Number(motion(before,active,['mixamorig:LeftArm','mixamorig:LeftForeArm','mixamorig:LeftHand','mixamorig:RightArm','mixamorig:RightForeArm','mixamorig:RightHand']).toFixed(3)), legMovement: Number(motion(before,active,['mixamorig:LeftUpLeg','mixamorig:LeftLeg','mixamorig:LeftFoot','mixamorig:RightUpLeg','mixamorig:RightLeg','mixamorig:RightFoot']).toFixed(3)), sampledBones: {leftArm: active.bones?.mixamorigLeftArm, rightArm: active.bones?.mixamorigRightArm, leftHand: active.bones?.mixamorigLeftHand, rightHand: active.bones?.mixamorigRightHand, hips: active.bones?.mixamorigHips} };
      return active;
    }
    // Hit reaction, taunt, KO and victory must be independently triggerable, too.
    await trigger('j','punch',.35);
    console.log('MOTION',results.clips.punch);
    assert(results.clips.punch.armMovement > results.clips.punch.legMovement*.6, 'Punch did not chiefly move the arms');
    await trigger('k','roundhouse',.35);
    console.log('MOTION',results.clips.roundhouse);
    assert(results.clips.roundhouse.legMovement > results.clips.roundhouse.armMovement*.5, 'Roundhouse kick did not move the legs');
    await trigger('l','frontKick',.35);
    console.log('MOTION',results.clips.frontKick);
    assert(results.clips.frontKick.legMovement > results.clips.frontKick.armMovement*.45, 'Front kick did not move the leg chain');
    await page.keyboard.down('s'); await sleep(700); state=await getState(); assert(state.currentAnimation==='block','Hold S did not guard'); results.clips.block={held:true}; await page.keyboard.up('s'); await sleep(500);
    await page.keyboard.press('h'); results.clips.hit={triggered:(await getState()).currentAnimation==='hit'};
    await trigger('t','taunt',.35);
    await page.keyboard.press('r'); await page.waitForFunction(()=>window.__og.state.phase==='ko',{timeout:8000});
    await page.waitForFunction(()=>window.__og.state.phase==='play' && window.__og.state.currentAnimation==='idle',{timeout:30000}); results.clips.ko={fellAndRecovered:true};
    await trigger('v','victory',.35);
    await sleep(1400);
    const audio=await page.evaluate(()=>window.__audioEvidence); results.audio=audio;
    assert(audio.starts.some(source=>source.loop && source.maxRms>0.0001),'Looping music had no audible digital signal');
    assert(audio.starts.filter(source=>!source.loop && source.maxRms>0.0001).length >= 4,'Attack and KO SFX produced no audio signal');
    await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle',{timeout:12000});
    const x0=(await getState()).position.x;
    await page.keyboard.down('d'); await page.waitForFunction(x=>window.__og.state.position.x > x+.55,x0,{timeout:15000});
    state=await getState(); results.movement.keyboard={from:x0,to:state.position.x,animation:state.currentAnimation}; assert(state.currentAnimation==='walk','D should play Walking'); await page.keyboard.up('d');
    for(const key of ['a','d','ArrowLeft','ArrowRight']) { const x=(await getState()).position.x; await page.keyboard.down(key); await page.waitForFunction(({x})=>Math.abs(window.__og.state.position.x-x)>.16,{x},{timeout:12000}); await page.keyboard.up(key); }
    await page.setViewportSize({width:512,height:768}); await sleep(600);
    for(const [control,expected] of [['punch','punch'],['kick','roundhouse'],['block','block']]) {
      const button=page.locator(`[data-control=${control}]`), rect=await button.boundingBox(); assert(rect,'Touch controls are hidden');
      await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2); await page.mouse.down();
      await page.waitForFunction(n=>window.__og.state.currentAnimation===n,expected,{timeout:10000});
      results.touch[control]='pass'; await page.waitForTimeout(control==='block'?650:250); await page.mouse.up();
    }
    const toggle=page.locator('#sound'); await toggle.click(); assert((await getState()).audio==='off','Mute button failed'); await toggle.click(); assert((await getState()).audio==='on','Unmute button failed');
    await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle',{timeout:12000});
    for(const [width,height] of [[1024,576],[512,768]]) {
      await page.setViewportSize({width,height}); await sleep(800); await page.screenshot({path:path.join(output,`prototype-${width}.png`)});
      const first=await getState(); await sleep(5000); const last=await getState();
      results.viewport.push({width,height,observedFps:Number(((last.renderFrames-first.renderFrames)/5).toFixed(1)),triangles:last.triangles});
    }
    const transfer=await page.evaluate(()=>performance.getEntriesByType('resource').map(entry=>({url:new URL(entry.name).pathname,bytes:entry.decodedBodySize,transferBytes:entry.transferSize})).filter(entry=>entry.bytes));
    results.totalKB=Math.round(transfer.reduce((sum,item)=>sum+item.bytes,0)/1024);results.resources=transfer;
    assert(errors.length===0, errors.join('\n'));
    console.log('MOTION',results.clips.roundhouse);
    assert(results.clips.roundhouse.legMovement>0 && results.clips.block.held && results.clips.ko.fellAndRecovered,'One or more clip gates were skipped');
    fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify(results,null,2));
    console.log('BROWSER PASS',JSON.stringify({clips:Object.keys(results.clips),movement:results.movement,audioStarts:audio.starts.length,viewports:results.viewport,totalKB:results.totalKB,errors:errors.length}));
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
