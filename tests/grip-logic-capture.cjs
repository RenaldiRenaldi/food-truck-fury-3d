let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const chefs=(process.argv[2]||'taco,ramen,kebab,dessert,sashimi,smoke').split(',');
const PORT=+(process.env.PORT||8032),OUT=process.env.OUTDIR||'shots/grip-logic-20261216';
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
const errors=[],page=await browser.newPage({viewport:{width:768,height:432}});page.setDefaultTimeout(90000);
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:180000});
const cdp=await page.context().newCDPSession(page);
const shot=async n=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(OUT+'/'+n,Buffer.from(r.data,'base64'));console.log('shot',n,JSON.stringify(await page.evaluate(()=>({grip:window.__og.state.gripAngleDeg,anim:window.__og.state.currentAnimation}))))};
for(const chef of chefs){
 if(chef!==chefs[0]){await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'commit',timeout:0});await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:180000});}
 await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.waitForTimeout(600);
 if(chef==='taco')await shot('select-all.png');
 const opponent=chef==='taco'?'ramen':'taco';
 await page.locator(`[data-fighter=${chef}]`).click();await page.locator(`[data-fighter=${opponent}]`).click();
 await page.waitForFunction(()=>window.__og?.state.screen==='fight',null,{timeout:180000});await page.waitForTimeout(400);
 await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
 const advance=async ms=>{await cdp.send('Emulation.setVirtualTimePolicy',{policy:'advance',budget:ms});await page.waitForTimeout(50);};
 await page.keyboard.down('d');await advance(650);await page.keyboard.up('d');await advance(120);
 await shot(chef+'-guard.png');
 await page.keyboard.press('j');await advance(240);await shot(chef+'-slash-contact.png');await advance(700);
 await page.keyboard.press('u');await advance(290);await advance(800);
 await page.keyboard.press('i');await advance(410);await shot(chef+'-chop-contact.png');await advance(700);
 await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pauseAndNotifyApplication'});
 console.log(chef,'done');
}
console.log('errors',errors);await browser.close();server.close();if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
