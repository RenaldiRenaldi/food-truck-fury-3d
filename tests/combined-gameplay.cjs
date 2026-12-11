// Public route checks for combined gameplay; no mutable game hooks.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const out=process.env.TEST_OUTPUT||'shots/combined-build/stage1/gameplay';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8031,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 const state=()=>page.evaluate(()=>window.__og.state);const start=async mode=>{await page.locator('[data-mode='+mode+']').click();assert.deepEqual(await page.locator('.fighter-card strong').allTextContents(),['Taco Titan','Ramen Ronin','Kebab Knight','Dessert Duchess','Sashimi Sensei','Smokehouse Sam']);await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');};
 await page.goto('http://127.0.0.1:8031/');await page.waitForFunction(()=>window.__og?.state.loaded);await start('local');
 await page.keyboard.press('k');await page.keyboard.press('j');await page.keyboard.press('u');
 let s=await state();assert(s.currentAnimation==='roundhouse','attack not cancelled');assert.equal(s.queueLength,1);
 await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');s=await state();const sequence=s.events.filter(e=>e.type==='start').slice(-2).map(e=>e.name);assert.deepEqual(sequence,['roundhouse','cross']);assert.equal(s.queueLength,0);
 const buffer=s.events;await page.keyboard.press('Escape');await start('cpu');const samples=[];const end=Date.now()+61000;
 while(Date.now()<end){s=await state();if(s.screen!=='fight')break;samples.push(s.spacing);await page.waitForTimeout(200);}
 assert(samples.length>100);const sorted=[...samples].sort((a,b)=>a-b);const spacing={samples:samples.length,min:sorted[0],max:sorted.at(-1),median:sorted[Math.floor(sorted.length/2)]};assert(spacing.max>=2.5,'CPU opens mid range');assert(spacing.median>=1.7,'CPU avoids permanent clinch');
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/results.json',JSON.stringify({buffer,spacing,errors},null,2));console.log('COMBINED GAMEPLAY PASS',spacing);
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
