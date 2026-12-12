// Public menu + real keyboard input only; state is read-only, no lab/health/clock overrides.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const out=process.env.TEST_OUTPUT||'shots/ronde-c/local',base=process.env.TEST_URL||'http://127.0.0.1:8056/';fs.mkdirSync(out,{recursive:true});
const mime={'.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(f)]||'text/html'});res.end(e?'missing':b);});});
(async()=>{
 if(!process.env.TEST_URL)await new Promise(r=>server.listen(8056,'127.0.0.1',r));let browser;
 const report={url:base,hostedCurl:process.env.TEST_HOSTED_CURL==='1',errors:[],events:[],hashes:{},loading:[]};
 try{
 browser=await chromium.launch({headless:process.env.HEADED!=='1',...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
 const context=await browser.newContext({viewport:{width:1024,height:576}});
 if(process.env.TEST_HOSTED_CURL==='1')await context.route(base+'**',async route=>{const url=route.request().url();const {execFile}=require('node:child_process');const bytes=await new Promise((resolve,reject)=>execFile('curl',['--fail','-LsS','--retry','3','--max-time','90',url],{maxBuffer:20000000,encoding:'buffer'},(e,b)=>e?reject(e):resolve(b)));await route.fulfill({body:bytes,contentType:mime[path.extname(new URL(url).pathname)]||'text/html'});});
 const page=await context.newPage();page.setDefaultTimeout(120000);
 // Simulation is intentionally independent of rendering. Poll telemetry on a timer so a slow software-GPU frame cannot hide a short-lived event from the observer.
 const waitForState=page.waitForFunction.bind(page);page.waitForFunction=(fn,arg,options={})=>waitForState(fn,arg,{polling:50,...options});
 const responses=[];page.on('response',r=>{const f=['src/main.js','src/market.js','style.css'].find(f=>r.url().endsWith('/'+f));if(f)responses.push(r.body().then(b=>{report.hashes[f]=crypto.createHash('sha256').update(b).digest('hex');}));});
 page.on('pageerror',e=>{report.errors.push(e.message);console.log('PAGE ERROR',e.message);});page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 const state=()=>page.evaluate(()=>window.__og.state),cdp=await context.newCDPSession(page);
 const heartbeat=setInterval(()=>state().then(s=>console.log('STATE',s.screen,s.loaded,s.currentAnimation,s.spacing,s.timerSeconds,s.cpuRead,s.contextEvents?.map(e=>e.kind))).catch(()=>{}),10000);heartbeat.unref();
 async function shot(name){
  const before=await state();
  const captionsAtRequest=await page.evaluate(()=>Object.fromEntries(['cpu-read','announcer-context'].map(id=>{const el=document.getElementById(id);return[id,{text:el.textContent,hidden:el.hidden,rect:el.getBoundingClientRect().toJSON()}];})));
  const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
  fs.writeFileSync(out+'/'+name+'.png',Buffer.from(r.data,'base64'));
  fs.writeFileSync(out+'/'+name+'.json',JSON.stringify({before,captionsAtRequest,after:await state()},null,2));
  console.log('SHOT',name);
 }
 async function boot(mode){if(await page.evaluate(()=>!!window.__og?.state.loaded)){await page.keyboard.press('Escape');}else{await page.goto(base);await page.waitForFunction(()=>window.__og?.state.loaded);}console.log('BOOT',mode);report.loading.push({titleToUsableMs:(await state()).titleToUsableMs,firstModelVisibleMs:(await state()).firstModelVisibleMs,vsCpuToFirstPickableCardMs:(await state()).vsCpuToFirstPickableCardMs});await page.locator(`[data-mode=${mode}]`).click({force:true});await page.locator('[data-fighter=taco]').click({force:true});await page.locator('[data-fighter=ramen]').click({force:true});await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<59.9);}
 async function close(){await page.keyboard.down('d');try{await page.waitForFunction(()=>window.__og.state.screen!=='fight'||window.__og.state.spacing<1.1);}finally{await page.keyboard.up('d');}}
 async function strike(key,p2=false){await page.waitForFunction(p2=>window.__og.state.screen!=='fight'||(p2?window.__og.state.opponent?.animation==='idle':window.__og.state.currentAnimation==='idle'),p2);await page.keyboard.press(key);await page.waitForFunction(p2=>window.__og.state.screen!=='fight'||(p2?window.__og.state.opponent?.animation==='idle':window.__og.state.currentAnimation==='idle'),p2);}
 // Repeated jabs establish an actual favorite; no read on fewer than four starts.
 await boot('cpu');
 for(let i=0;i<24;i++){if((await state()).cpuRead)break;await page.keyboard.down('d');await page.waitForTimeout(180);await page.keyboard.up('d');await page.keyboard.press('j');await page.waitForTimeout(360);}
 await page.waitForFunction(()=>window.__og.state.cpuRead);await page.waitForFunction(()=>!document.querySelector('#cpu-read').hidden&&document.querySelector('#cpu-read').textContent==='CPU membaca: Jab');await shot('desktop-cpu-read');
 await page.waitForFunction(()=>window.__og.state.cpuRead?.counter==='cross');
 report.cpu=await state();assert(report.cpu.cpuRead.count>=4);assert.equal(report.cpu.cpuRead.attack,'punch');assert.equal(report.cpu.cpuRead.counter,'cross');
 console.log('CPU READ + COUNTER',JSON.stringify(report.cpu.cpuRead));
 // Local round establishes a genuine deficit, comeback, low health and natural KO.
 await boot('local');await close();
 // P2 state exposes name, not animation; wait for its real action clock.
 async function p2Throw(){const hp=(await state()).playerHealth;await page.keyboard.press('Digit5');await page.waitForFunction(hp=>window.__og.state.playerHealth<hp,hp);await page.waitForFunction(()=>window.__og.state.opponent?.animation==='idle');}
 for(let i=0;i<3;i++)await p2Throw();
 report.deficit=await state();assert(report.deficit.playerHealth<75);
 // Ensure hit recovery completes before attacking.
 await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
 for(let i=0;i<6;i++){
  if((await state()).screen!=='fight')break;
  await close();await strike('o');const s=await state();
  if(s.contextEvents.some(e=>e.kind==='comeback')&&!report.comeback){report.comeback=s;await page.waitForFunction(()=>!document.querySelector('#announcer-context').hidden&&document.querySelector('#announcer-context').textContent.startsWith('COMEBACK'));await shot('desktop-comeback');}
  if(s.contextEvents.some(e=>e.kind==='low-health')&&!report.low){report.low=s;}
 }
 // A dedicated caption round keeps the low-health screenshot separate from the KO clock.
 await boot('local');await close();for(let i=0;i<5;i++)await strike('o');
 await page.waitForFunction(()=>!document.querySelector('#announcer-context').hidden&&document.querySelector('#announcer-context').textContent.startsWith('LOW HEALTH'));
 await shot('desktop-low-health');report.lowVisual=await state();
 // Screenshot readbacks can consume wall time on SwiftShader. Prove KO in a fresh round without any readbacks during combat.
 await boot('local');await close();
 for(let i=0;i<6;i++){await strike('o');}
 await page.waitForFunction(()=>window.__og.state.screen==='result');report.ko=await state();assert.equal(report.ko.result.reason,'KO');assert.equal(report.ko.rivalHealth,0);assert(report.ko.result.seconds<60);await shot('desktop-natural-ko');
 assert(report.comeback&&report.low);assert(report.ko.contextEvents.some(e=>e.kind==='first-blood'));
 await page.locator('#rematch').click({force:true});await page.waitForFunction(()=>window.__og.state.screen==='intro');await shot('desktop-round-point');assert((await state()).contextEvents.some(e=>e.kind==='round-point'));
 await page.waitForFunction(()=>window.__og.state.screen==='fight');
 // Whiffs still earn the existing meter: nine distinct real jab presses unlock ULT.
 for(let i=0;i<9;i++){await strike('j');if((await state()).ultReady)break;}
 await page.waitForFunction(()=>document.querySelector('#announcer-context').textContent.startsWith('ULT READY')&&!document.querySelector('#announcer-context').hidden);await shot('desktop-ult-ready');report.ult=await state();
 await Promise.all(responses);for(const [f,h]of Object.entries(report.hashes))assert.equal(h,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),f+' loaded bytes');assert.deepEqual(report.errors,[]);
 fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log('PASS Ronde C real inputs, context, natural KO, loaded hashes');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
