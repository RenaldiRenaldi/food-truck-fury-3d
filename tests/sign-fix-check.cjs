// Public menu/input only. Bare timing phase has no captures or profiling.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const out=process.env.TEST_OUTPUT||'shots/sign-fix/acceptance';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':new URL(req.url,'http://local').pathname));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream','Cache-Control':'no-store'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8018,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});const receipts=process.env.TEST_KEEP_EXISTING==='1'&&fs.existsSync(`${out}/results.json`)?JSON.parse(fs.readFileSync(`${out}/results.json`)).filter(r=>!(process.env.TEST_VIEWPORTS||'').split(',').includes(String(r.width))):[];
try{for(const [width,height,touch]of [[390,844,true],[844,390,true],[1024,576,false]].filter(v=>!process.env.TEST_VIEWPORTS||process.env.TEST_VIEWPORTS.split(',').includes(String(v[0])))){
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1});page.setDefaultTimeout(90000);const errors=[];
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()+': '+r.failure().errorText));
 console.log('BOOT',width);
 const state=()=>page.evaluate(()=>window.__og.state);
 const cdp=await page.context().newCDPSession(page);
 const capture=async name=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true});fs.writeFileSync(`${out}/${width}-${name}.png`,Buffer.from(r.data,'base64'));};
 const start=async mode=>{await page.locator('[data-mode='+mode+']').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');};
 await page.goto('http://127.0.0.1:8018/');await page.waitForFunction(()=>window.__og?.state.loaded);await start('local');
 await page.waitForFunction(()=>window.__og.state.timerSeconds<58.5);
 await capture('fight');console.log('FIGHT',width);
 const movement=[];
 if(!process.env.BASELINE){
  await page.keyboard.press('Escape');await start('local');
  await page.keyboard.down('s');await page.waitForFunction(()=>window.__og.state.currentAnimation==='block');movement.push(await state());await page.keyboard.up('s');
  for(const key of ['j','u','i']){await page.keyboard.press(key);await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');movement.push(await state());}
  await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.spacing<1.4);await page.keyboard.up('d');movement.push(await state());
  await page.keyboard.down('a');await page.keyboard.press('e');await page.keyboard.up('a');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');movement.push(await state());
  await capture('backdash-guard');fs.writeFileSync(`${out}/${width}-movement.json`,JSON.stringify(movement,null,2));
  await page.keyboard.press('Escape');await start('local');console.log('MOVEMENT',width);
 }
 if(process.env.BASELINE){await page.close();continue;}
 // Independent host monotonic clock and browser wall clock; no image readback.
 const sample=()=>page.evaluate(()=>({wall:performance.now(),date:Date.now(),timer:window.__og.state.timerSeconds,screen:window.__og.state.screen,hidden:document.hidden}));
 const host0=process.hrtime.bigint(),before=await sample();
 await page.waitForFunction(t=>performance.now()-t>=20000,before.wall,{timeout:35000});
 const after=await sample(),hostSeconds=Number(process.hrtime.bigint()-host0)/1e9;
 const wallSeconds=(after.wall-before.wall)/1000,timerSeconds=before.timer-after.timer,ratio=timerSeconds/wallSeconds;
 assert.equal(before.screen,'fight');assert.equal(after.screen,'fight');assert(!before.hidden&&!after.hidden);assert(ratio>.94&&ratio<1.06,'timer 1:1 '+ratio);
 fs.writeFileSync(`${out}/${width}-timer.json`,JSON.stringify({before,after,hostSeconds,wallSeconds,timerSeconds,ratio},null,2));console.log('TIMER',width,ratio);
 await page.keyboard.press('Escape');await start('cpu');
 const samples=[],events=new Map();let result;const deadline=Date.now()+100000;
 // Guard keeps a complete CPU round observable. Brief approaches invite decisions.
 await page.keyboard.down('s');
 while(Date.now()<deadline){const s=await state();samples.push({wall:Date.now(),timer:s.timerSeconds,gap:s.spacing,x:s.position.x,cpuX:s.opponent.x,cpuAnimation:s.opponent.animation});for(const e of s.events)if(e.type==='cpu')events.set(e.id,e);if(s.result){result=s.result;break;}if(s.screen==='fight'&&s.spacing>1.45){await page.keyboard.down('d');}else await page.keyboard.up('d');await page.waitForFunction(t=>performance.now()>t+150,await page.evaluate(()=>performance.now()));}
 await page.keyboard.up('s');await page.keyboard.up('d');assert(result,'full natural CPU round');
 await capture('cpu-result');
 await page.locator('#rematch').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');await capture('rematch');
 const backdashes=[...events.values()].filter(e=>e.name==='backdash');assert(backdashes.length>0,'CPU backdash exercised');assert.equal(errors.length,0,errors.join('\n'));
 receipts.push({width,height,touch,timer:{before,after,hostSeconds,wallSeconds,timerSeconds,ratio},cpu:{result,events:[...events.values()],backdashes:backdashes.length,samples},errors});fs.writeFileSync(`${out}/results.json`,JSON.stringify(receipts,null,2));console.log('PASS',width,'timer',ratio,'CPU backdashes',backdashes.length,result);await page.close();
}}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
