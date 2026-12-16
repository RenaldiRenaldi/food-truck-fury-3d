let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8052),OUT='shots/grounding-20261216';
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const errors=[];let page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.goto('http://127.0.0.1:'+PORT+'/?inspect',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
let cdp=await page.context().newCDPSession(page);
const shot=async n=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(OUT+'/'+n,Buffer.from(r.data,'base64'));console.log('shot',n)};
const state=()=>page.evaluate(()=>window.__og.state);
const advance=async ms=>{await cdp.send('Emulation.setVirtualTimePolicy',{policy:'advance',budget:ms});await page.waitForTimeout(30);};
const idle=[];if(!process.env.SKIP_IDLE){await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.waitForTimeout(500);
await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
for(let w=0;w<200;w++){const t=await page.evaluate(()=>document.querySelector('#timer')?.textContent);if((await state()).screen==='fight'&&t&&+t<60)break;await advance(500);}
await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
for(let i=0;i<8;i++){await advance(400);const s=await state();idle.push({t:i*.4,anim:s.currentAnimation,measures:s.measurements});}
await shot('idle.png');
fs.writeFileSync(OUT+'/idle.json',JSON.stringify({errors,idle},null,2));}
// KO fall in lab mode (key r = beginKo), sampled until the clip settles.
await page.close();const page2=await browser.newPage({viewport:{width:1024,height:576}});page2.setDefaultTimeout(120000);page2.on('pageerror',e=>errors.push(e.message));
await page2.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
// rebind helpers to the lab page
page=page2;cdp=await page.context().newCDPSession(page);
await page.goto('http://127.0.0.1:'+PORT+'/?lab&inspect'+(process.env.KO_AT?'&koAt='+process.env.KO_AT:''),{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
await advance(800);
await page.keyboard.press('r');
const fall=[];
for(let i=0;i<4;i++){await page.waitForTimeout(1000);const s=await state();fall.push({t:(i+1)*.4,anim:s.currentAnimation,animTime:s.animationTime,animDur:s.animationDuration,phase:s.phase,measures:s.measurements});console.log('ko',i,s.currentAnimation,s.animationTime,'/',s.animationDuration,JSON.stringify(s.measurements?.map(m=>[m.lowY,m.hipsY,m.headY])),JSON.stringify(s.koGround));if(i===3)await shot('ko-flat.png');}
await shot('ko-end.png');
const s=await state();
fs.writeFileSync(OUT+'/gate.json',JSON.stringify({errors,idle,fall,final:{screen:s.screen,opp:s.opponent,measures:s.measurements}},null,2));
console.log(JSON.stringify({errors,finalScreen:s.screen}));
await browser.close();server.close();if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
