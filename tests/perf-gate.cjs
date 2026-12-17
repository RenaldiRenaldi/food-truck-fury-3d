// Performance gate: load time + real-time fight frame times (SwiftShader VM).
// Real-GPU FPS cannot be proven here; this measures CPU-side frame cost and
// catches regressions (sim steps, DOM churn, draw calls, triangles).
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.fbx':'application/octet-stream','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8061),OUT='shots/perf-20261217';
const stats=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y);return{n:s.length,median:+s[Math.floor(s.length*.5)].toFixed(1),p95:+s[Math.floor(s.length*.95)].toFixed(1),max:+s.at(-1).toFixed(1),mean:+(s.reduce((x,y)=>x+y,0)/s.length).toFixed(1)}};
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const context=await browser.newContext({viewport:{width:1280,height:720}});
await context.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
const errors=[];const page=await context.newPage();page.setDefaultTimeout(240000);
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{try{localStorage.setItem('ftf-difficulty','NORMAL')}catch{}});
const bytes={};page.on('response',async r=>{try{const b=await r.body();const u=new URL(r.url()).pathname;const k=u.split('.').pop();bytes[k]=(bytes[k]||0)+b.length;}catch{}});
const t0=Date.now();
await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'domcontentloaded'});
const domMs=Date.now()-t0;
await page.waitForFunction(()=>window.__og?.state.modelsReady>=1,null,{timeout:240000});
const firstModelMs=Date.now()-t0;
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const loadMs=Date.now()-t0;
const state=()=>page.evaluate(()=>window.__og.state);
console.log('load',JSON.stringify({domMs,firstModelMs,loadMs,bytes}));
await page.locator('#play-menu').click();await page.waitForTimeout(200);
await page.locator('[data-mode=cpu]').click();await page.waitForTimeout(300);
await page.locator('[data-fighter=taco]').click();await page.waitForTimeout(300);
const rival=page.locator('[data-fighter=ramen]');if(await rival.count())await rival.click();
// Wait for fight under real time (intro countdown is render-gated).
for(let i=0;i<240&&(await state()).screen!=='fight';i++)await page.waitForTimeout(500);
console.log('screen',(await state()).screen);
// Sample rAF frame intervals while bot attacks for 10s real time.
await page.evaluate(()=>{window.__frames=[];let last=performance.now();const tick=t=>{window.__frames.push(t-last);last=t;if(window.__frames.length<4000)requestAnimationFrame(tick)};requestAnimationFrame(tick);});
const keys=['j','u','i','k','e','j','l','u'];
for(let i=0;i<20;i++){await page.keyboard.press(keys[i%keys.length]);await page.waitForTimeout(500);}
const frames=await page.evaluate(()=>window.__frames.slice(2));
const s=await state();
const cdp=await context.newCDPSession(page);
const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
fs.writeFileSync(OUT+'/fight.png',Buffer.from(shot.data,'base64'));
const gate={domMs,firstModelMs,loadMs,transferBytes:bytes,frameMs:stats(frames),renderFps:s.renderFps,pixelRatio:s.pixelRatio,triangles:s.triangles,perf:s.perf||null,drawCalls:s.drawCalls||null,screen:s.screen,playerHealth:s.playerHealth,rivalHealth:s.rivalHealth,gripAngleDeg:s.gripAngleDeg,errors};
fs.writeFileSync(OUT+'/gate.json',JSON.stringify(gate,null,2));
console.log('GATE',JSON.stringify(gate));
await browser.close();server.close();
if(errors.length||s.screen!=='fight')process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
