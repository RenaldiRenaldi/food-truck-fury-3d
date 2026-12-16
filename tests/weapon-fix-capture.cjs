const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
(async()=>{await new Promise(r=>server.listen(8023,'127.0.0.1',r));
fs.mkdirSync('shots/weapon-fix-20261216',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(90000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.goto('http://127.0.0.1:8023/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:120000});
const cdp=await page.context().newCDPSession(page);const shot=async n=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync('shots/weapon-fix-20261216/'+n,Buffer.from(r.data,'base64'))};
await page.waitForTimeout(800);await shot('menu.png');
await page.locator('#play-menu').click();await page.locator('[data-mode=cpu]').click();
await page.waitForTimeout(1200);await shot('select.png');
// Taco (spatula only) vs Ramen (long trousers): close distance, weapon slash.
await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
await page.waitForFunction(()=>window.__og?.state.screen==='fight',null,{timeout:150000});await page.waitForTimeout(600);
for(let i=0;i<5;i++){await page.keyboard.press('d');await page.waitForTimeout(250);}
await page.keyboard.down('d');await page.waitForTimeout(700);await page.keyboard.up('d');
await page.keyboard.press('j');await page.waitForTimeout(170);await shot('fight-taco-slash.png');
await page.waitForTimeout(900);await shot('fight-idle.png');
console.log('state',JSON.stringify(await page.evaluate(()=>({loaded:window.__og.state.loaded,phase:window.__og.state.phase,anim:window.__og.state.currentAnimation}))));
console.log('errors',errors);await browser.close();server.close();
if(errors.length)process.exit(1);})().catch(e=>{console.error(e);process.exit(1)});
