// Public menu evidence; no game-state writes.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/menu-redesign';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8038,'127.0.0.1',r));const results=[];try{for(const [width,height] of [[390,844],[844,390],[1024,576]]){
if(process.env.TEST_WIDTHS&&!process.env.TEST_WIDTHS.split(',').map(Number).includes(width))continue;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
const page=await browser.newPage({viewport:{width,height},hasTouch:width<900}),errors=[];page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
await page.goto('http://127.0.0.1:8038/');await page.waitForFunction(()=>window.__og?.state.loaded);await page.screenshot({path:`${out}/${width}-title.png`});
const before=await page.evaluate(()=>window.__og.state.menuAnimationTime);await page.waitForFunction(t=>window.__og.state.menuAnimationTime!==t,before);await page.screenshot({path:`${out}/${width}-title-motion.png`});
assert.equal(await page.locator('[data-mode]').count(),2);assert.equal(await page.locator('h1 sup,.corner-label').count(),0);
await page.locator('[data-mode=cpu]').click();assert.equal(await page.locator('.fighter-card').count(),6);await page.screenshot({path:`${out}/${width}-select.png`});
const cards=await page.locator('.fighter-card').evaluateAll(nodes=>nodes.map(n=>({name:n.querySelector('strong').textContent,role:n.querySelector('.card-number').textContent,stats:n.querySelector('small').textContent,ult:n.querySelector('em').textContent,rect:{width:n.offsetWidth,height:n.offsetHeight}})));
assert(cards.every(c=>c.ult.startsWith('ULT / ')&&c.stats.includes('HP')));assert.deepEqual(errors,[]);results.push({width,height,cards,errors,loading:await page.evaluate(()=>({firstModelMs:window.__og.state.firstModelVisibleMs,firstRigMs:window.__og.state.firstFighterReadyMs,firstPickMs:window.__og.state.vsCpuToFirstPickableCardMs}))});fs.writeFileSync(`${out}/results.json`,JSON.stringify(results,null,2));console.log('MENU PASS',width);
}finally{await browser.close();}}}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
