// Public default build, real input, read-only state; fresh compositor frames.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const out=process.env.TEST_OUTPUT||'shots/ronde-c/crowd-local',base=process.env.TEST_URL||'http://127.0.0.1:8057/';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});res.end(e?'missing':b);});});
(async()=>{let browser;const report={url:base,errors:[],hashes:{},idle:[]};
 try{
  if(!process.env.TEST_URL)await new Promise(r=>server.listen(8057,'127.0.0.1',r));
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
  const context=await browser.newContext({viewport:{width:1024,height:576}}),page=await context.newPage();page.setDefaultTimeout(120000);
  if(process.env.TEST_HOSTED_CURL==='1')await context.route(base+'**',async route=>{const {execFile}=require('node:child_process'),url=route.request().url();const bytes=await new Promise((resolve,reject)=>execFile('curl',['--fail','-LsS','--retry','3','--max-time','90',url],{encoding:'buffer',maxBuffer:20000000},(e,b)=>e?reject(e):resolve(b)));await route.fulfill({body:bytes,contentType:mime[path.extname(new URL(url).pathname)]||'text/html'});});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  const pending=[];page.on('response',r=>{const f=['index.html','src/main.js','src/market.js','style.css'].find(f=>r.url().endsWith('/'+f)||(f==='index.html'&&r.request().resourceType()==='document'));if(f)pending.push(r.body().then(b=>{report.hashes[f]=crypto.createHash('sha256').update(b).digest('hex');}));});
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.addInitScript(()=>{window.__drawnText=[];const draw=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__drawnText.push(String(text));return draw.call(this,text,...args);};});
  const state=()=>page.evaluate(()=>window.__og.state),cdp=await context.newCDPSession(page);
  const wait=page.waitForFunction.bind(page);page.waitForFunction=(fn,arg,opts={})=>wait(fn,arg,{polling:50,...opts});
  async function frames(prefix,count){
   let n=0;const states=[],jobs=[];
   const receive=e=>{cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});if(n>=count)return;const i=n++;fs.writeFileSync(`${out}/${prefix}-${i}.png`,Buffer.from(e.data,'base64'));jobs.push(state().then(s=>{states[i]=s;}));};
   cdp.on('Page.screencastFrame',receive);await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
   try{const deadline=Date.now()+120000;while(n<count&&Date.now()<deadline)await page.waitForTimeout(100);assert.equal(n,count,'fresh compositor frames');}finally{await cdp.send('Page.stopScreencast');cdp.off('Page.screencastFrame',receive);}
   await Promise.all(jobs);fs.writeFileSync(`${out}/${prefix}-states.json`,JSON.stringify(states,null,2));console.log('FRAMES',prefix,count);return states;
  }
  async function start(){await page.locator('[data-mode=local]').click({force:true});await page.locator('[data-fighter=taco]').click({force:true});await page.locator('[data-fighter=ramen]').click({force:true});await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<59.9);}
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__og?.state.loaded);console.log('BOOT crowd');
  report.signs=await page.evaluate(()=>[...new Set(window.__drawnText)]);
  for(const text of ['NIGHT MARKET','CHICKEN SATAY','HOT NOODLES','GRILLED TAKO','FRESH ICE','FOOD FESTIVAL','STALL'])assert(report.signs.includes(text),text+' drawn');
  assert(!report.signs.some(t=>/PASAR MALAM|SATE AYAM|MIE PANAS|TAKO BAKAR|ES SEGAR|FESTIVAL KULINER|WARUNG/.test(t)));
  await frames('desktop-title',2);await start();const initialHealth=await state();
  report.idle=await frames('desktop-idle',6);
  for(const s of report.idle){assert.equal(s.screen,'fight');assert.equal(s.crowdCount,27);assert(!s.crowdReaction?.serial,'idle sequence precedes any hit/KO reaction');assert.equal(s.playerHealth,initialHealth.playerHealth);assert.equal(s.rivalHealth,initialHealth.rivalHealth);}
  assert(new Set(Array.from({length:6},(_,i)=>crypto.createHash('sha256').update(fs.readFileSync(`${out}/desktop-idle-${i}.png`)).digest('hex'))).size>=4,'crowd sequence changes without combat');
  await page.keyboard.press('Escape');await start();
  await page.keyboard.down('d');try{await page.waitForFunction(()=>window.__og.state.spacing<1.1);}finally{await page.keyboard.up('d');}
  // Three fast, separate physical key presses; no injected combo, meter or timer.
  for(let i=0;i<3;i++){await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');await page.keyboard.press('j');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');}
  await page.waitForFunction(()=>window.__og.state.contextEvents.some(e=>e.kind==='combo'));
  await page.waitForFunction(()=>!document.querySelector('#announcer-context').hidden&&document.querySelector('#announcer-context').textContent.startsWith('COMBO'));
  report.combo=await state();await frames('desktop-combo',6);
  await Promise.all(pending);for(const [f,h]of Object.entries(report.hashes))assert.equal(h,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),f+' loaded bytes');assert.deepEqual(report.errors,[]);
  fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log('PASS English drawn signs, idle sequence without combat, real combo, loaded hashes');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
