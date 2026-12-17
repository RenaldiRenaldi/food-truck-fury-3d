let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8051),OUT='shots/fix-ab-20261217';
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
await page.locator('#play-menu').click();await page.locator('[data-mode=cpu]').click();await page.waitForTimeout(800);await shot('select.png');console.log('done');await browser.close();server.close();})().catch(e=>{console.error(e);process.exit(1)});
