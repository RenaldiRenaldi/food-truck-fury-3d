// Fresh public-route acceptance: real input, no writes to game state or clocks.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const out=process.env.TEST_OUTPUT||'shots/deep-fix/finish';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':new URL(req.url,'http://local').pathname));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream','Cache-Control':'no-store'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8016,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});const receipts=[];
try{for(const [width,height,touch]of [[390,844,true],[844,390,true],[1024,576,false]].filter(v=>!process.env.TEST_VIEWPORTS||process.env.TEST_VIEWPORTS.split(',').includes(String(v[0])))){
const page=await browser.newPage({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1});page.setDefaultTimeout(90000);const errors=[];
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()+': '+r.failure().errorText));
const state=()=>page.evaluate(()=>window.__og.state),cdp=await page.context().newCDPSession(page);
let koCaptured=false;const pendingCaptures=[];
const capture=async label=>{const before=await state();const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true});fs.writeFileSync(`${out}/${width}-${label}.png`,Buffer.from(r.data,'base64'));fs.writeFileSync(`${out}/${width}-${label}.json`,JSON.stringify({before,after:await state()},null,2));console.log('CAPTURE',width,label);};
const hold=async(key,predicate)=>{await page.keyboard.down(key);await page.waitForFunction(predicate);await page.keyboard.up(key);};
await page.exposeBinding('savePhase',async(_,label)=>{if(label==='ko'){koCaptured=true;const p=capture(label);pendingCaptures.push(p);await p;}});
await page.addInitScript(()=>{let old;setInterval(()=>{const s=window.__og?.state;if(s?.screen==='finish'&&old!=='finish')window.savePhase('ko');old=s?.screen;},20);});
await page.goto('http://127.0.0.1:8016/');await page.waitForFunction(()=>window.__og?.state.loaded);
await page.locator('[data-mode=local]').click();assert.equal(await page.locator('.fighter-card').count(),6);await capture('select');
await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');
// Open space with backward + DASH, then close it using normal movement.
await page.keyboard.down('a');await page.keyboard.press('e');await page.waitForFunction(()=>window.__og.state.dashMode==='backdash');await page.keyboard.up('a');
await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');const opened=await state();await capture('backdash');
assert(opened.spacingRange.max>2.4,'backdash opens distance');
await hold('d',()=>window.__og.state.spacing<1.35||window.__og.state.screen!=='fight');const closed=await state();await capture('closed');assert(closed.spacing<1.5,'approach closes distance');
await page.keyboard.down('s');await page.keyboard.press('e');await page.waitForFunction(()=>window.__og.state.position.z>.2||window.__og.state.screen!=='fight');const stepPeak=await state();await page.keyboard.up('s');await page.keyboard.press('s');await page.keyboard.up('s');await page.waitForFunction(()=>Math.abs(window.__og.state.position.z)<.22&&window.__og.state.currentAnimation==='idle');const stepped=await state();await capture('sidestep-recovered');assert(stepPeak.position.z>.2,'sidestep moves in depth');assert(Math.abs(stepped.position.z)<.22,'sidestep returns to the shared lane');

const timerBefore=await page.evaluate(()=>({wall:performance.now(),timer:window.__og.state.timerSeconds}));await page.waitForFunction(t=>performance.now()-t>3000,timerBefore.wall);const timerAfter=await page.evaluate(()=>({wall:performance.now(),timer:window.__og.state.timerSeconds}));const ratio=(timerBefore.timer-timerAfter.timer)/((timerAfter.wall-timerBefore.wall)/1000);assert(ratio>.94&&ratio<1.06,'timer 1:1: '+ratio);
await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');await capture('fight');
// Start a fresh round after movement/camera diagnostics so capture overhead does not spend combat time.
await page.keyboard.press('Escape');await page.locator('[data-mode=cpu]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');
let attacks=0;koCaptured=false;const samples=[];const deadline=Date.now()+120000;
// Keep input moving while the compositor captures. Keyboard events are real browser input;
// phones also receive touch attacks, separately from this sustained combat sequence.
let driving=true,busy=false;const driver=setInterval(async()=>{if(!driving||busy)return;busy=true;try{
const s=await state();samples.push({wall:Date.now(),gap:s.spacing,hp:s.rivalHealth,guard:s.guard,cpu:s.opponent?.animation});
if(s.screen!=='fight'){await page.keyboard.up('d');await page.keyboard.up('a');return;}
if(s.spacing>1.32){await page.keyboard.down(s.position.x<s.opponent.x?'d':'a');}else{await page.keyboard.up('d');await page.keyboard.up('a');}
if(touch){const r=await page.locator('[data-control=punch]').boundingBox();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await page.keyboard.press('j');attacks++;
}catch(e){errors.push(e.message)}finally{busy=false}},650);
try{await page.waitForFunction(()=>window.__og.state.result,null,{timeout:100000});}finally{driving=false;clearInterval(driver);await page.keyboard.up('d');await page.keyboard.up('a');}
await Promise.all(pendingCaptures);assert(koCaptured,'KO frame requested');assert((await state()).result,'natural full round');await capture('you-win');const round=(await state()).result;assert(attacks>=3,'repeated real attacks');assert.equal(round.reason,'KO','natural knockout required');assert.equal(round.winner,'Taco Titan WINS','YOU WIN required');
await page.locator('#rematch').click();await page.waitForFunction(()=>window.__og.state.screen==='fight'&&!window.__og.state.result);await capture('rematch');await page.keyboard.press('j');
assert.equal(errors.length,0,errors.join('\n'));receipts.push({width,height,touch,opened:opened.spacingRange.max,closed:closed.spacing,sidestepZ:{peak:stepPeak.position.z,recovered:stepped.position.z},timer:{before:timerBefore,after:timerAfter,ratio},round,attacks,koCaptured,samples,errors,sfx:(await state()).sfxCounts});fs.writeFileSync(`${out}/play-results.json`,JSON.stringify(receipts,null,2));console.log('PLAY PASS',width,attacks,round);await page.close();
}}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
