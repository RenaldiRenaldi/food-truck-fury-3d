let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8058),OUT='shots/ladder-20261217';
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const errors=[];const context=await browser.newContext({viewport:{width:1024,height:576}});let page=await context.newPage();page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
await context.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.addInitScript(()=>{try{if(!sessionStorage.getItem('ftf-quick-seeded')){localStorage.removeItem('ftf-records-v1');localStorage.removeItem('ftf-tutorial-seen');sessionStorage.setItem('ftf-quick-seeded','1')}}catch{}});
const t0=Date.now();await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const loadMs=Date.now()-t0;
const cdp=await page.context().newCDPSession(page);
const state=()=>page.evaluate(()=>window.__og.state);
const advance=async ms=>{await cdp.send('Emulation.setVirtualTimePolicy',{policy:'advance',budget:ms});await page.waitForTimeout(20);};
await page.locator('#play-menu').click();await page.locator('[data-mode=ladder]').click();await page.waitForTimeout(400);
await page.locator('[data-fighter=taco]').click();
for(let w=0;w<160&&(await state()).screen!=='fight';w++)await advance(500);
await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
const before=await page.evaluate(()=>({tutorial:!document.querySelector('#tutorial-prompt').hidden,text:document.querySelector('#tutorial-prompt').innerText,controls:getComputedStyle(document.querySelector('#controls-hint')).display,state:window.__og.state}));
const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(OUT+'/tutorial.png',Buffer.from(r.data,'base64'));
await page.keyboard.press('j');await advance(300);
const after=await page.evaluate(()=>({tutorial:!document.querySelector('#tutorial-prompt').hidden,seen:localStorage.getItem('ftf-tutorial-seen')}));
await page.evaluate(()=>localStorage.setItem('ftf-records-v1',JSON.stringify({wins:6,losses:1,kos:6,bestCombo:8,ladderBestStage:6,ladderClears:1,fastestClearMs:420000})));
// Virtual time freezes navigation on reload; a fresh page in the same
// context shares localStorage and loads under real time.
const page2=await page.context().newPage();await page2.goto(page.url(),{waitUntil:'domcontentloaded',timeout:240000});await page.close();page=page2;
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const reloaded=await state();
const recordsLine=await page.evaluate(()=>{document.querySelector('#play-menu').click();return document.querySelector('#records-line').textContent});
const out={loadMs,firstModelVisibleMs:before.state.firstModelVisibleMs,firstFighterReadyMs:before.state.firstFighterReadyMs,tutorialBefore:before.tutorial,tutorialText:before.text,controls:before.controls,ladder:before.state.ladder,tutorialAfterAttack:after,recordsAfterReload:reloaded.records,recordsLine,renderFps:reloaded.renderFps,pixelRatio:reloaded.pixelRatio,triangles:reloaded.triangles,errors};
fs.writeFileSync(OUT+'/quick-check.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out));
await browser.close();server.close();
if(errors.length||!before.tutorial||after.tutorial||before.controls!=='none'||reloaded.records?.ladderClears!==1)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
