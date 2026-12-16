let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8051),OUT='shots/clean-fx-20261216';
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const errors=[],page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const cdp=await page.context().newCDPSession(page);
const shot=async n=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(OUT+'/'+n,Buffer.from(r.data,'base64'));console.log('shot',n)};
const state=()=>page.evaluate(()=>window.__og.state);
const advance=async ms=>{await cdp.send('Emulation.setVirtualTimePolicy',{policy:'advance',budget:ms});await page.waitForTimeout(30);};
// Local 2P so P2 guard is deterministic for the block shot.
await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.waitForTimeout(500);
await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
for(let w=0;w<200;w++){const t=await page.evaluate(()=>document.querySelector('#timer')?.textContent);if((await state()).screen==='fight'&&t&&+t<60)break;await advance(500);}
await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
await page.keyboard.press('e');await advance(500);await page.keyboard.down('d');await advance(700);await page.keyboard.up('d');console.log('opp',JSON.stringify((await state()).opponent));
// 1) Slash mid-swing: no white trail lines.
await page.keyboard.press('j');await advance(180);await shot('fight-slash.png');await advance(600);
// 2) Clean contact spark.
await page.keyboard.press('j');await advance(330);await shot('fight-contact.png');const hit1=await state();await advance(700);
// 3) Block: P2 holds guard, P1 slashes -> small blue spark, no shield/BLOCK text.
await page.keyboard.down('ArrowDown');await advance(200);await shot('fight-guard.png');
await page.keyboard.press('j');await advance(330);await shot('fight-block.png');const hit2=await state();
await page.keyboard.up('ArrowDown');await advance(700);await shot('fight-clean.png');
const s=await state();
fs.writeFileSync(OUT+'/gate.json',JSON.stringify({errors,hit1:hit1.lastHit,hit2:hit2.lastHit,opp:s.opponent,screen:s.screen},null,2));
console.log(JSON.stringify({errors,hit1:hit1.lastHit,hit2:hit2.lastHit}));
await browser.close();server.close();if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
