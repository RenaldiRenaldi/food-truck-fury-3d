// Each chef's ULT reached through selection and real keys; no state writes.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/combined-build/stage2/2c/ults';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{
 await new Promise(r=>server.listen(8034,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const {roster}=await import('../src/roster.js'),page=await browser.newPage({viewport:{width:844,height:390}}),errors=[],rows=[];
  page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  await page.goto('http://127.0.0.1:8034/');await page.waitForFunction(()=>window.__og?.state.loaded);
  for(const fighter of roster){
   await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();
   assert.equal(await page.locator(`[data-fighter=${fighter.id}] em`).textContent(),fighter.ult);
   await page.locator(`[data-fighter=${fighter.id}]`).click();await page.locator(`[data-fighter=${fighter.id==='taco'?'ramen':'taco'}]`).click();
   await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.currentAnimation==='idle');
   for(let i=0;i<9;i++){await page.keyboard.press('j');await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.currentAnimation==='idle');}
   const before=await page.evaluate(()=>window.__og.state);assert(before.ultReady);assert(before.playerHealth>0&&before.rivalHealth>0);
   const from=before.events.at(-1).id;await page.keyboard.press('q');
   await page.waitForFunction(fx=>window.__og.state.finisherEffects?.includes(fx),fighter.fx,{timeout:30000});
   const effect=await page.evaluate(()=>({effects:[...window.__og.state.finisherEffects]}));
   await page.waitForFunction(()=>!window.__og.state.ultimateActive);
   const after=await page.evaluate(()=>window.__og.state),stages=after.events.filter(e=>e.id>from&&e.type==='ultimate-stage').map(e=>e.name);
   assert.deepEqual(stages,fighter.sequence);assert.deepEqual(errors,[]);
   rows.push({fighter:fighter.id,name:fighter.ult,stages,effect,errors:[...errors]});
   fs.writeFileSync(`${out}/results.json`,JSON.stringify({rows,errors},null,2));console.log('ULT PASS',fighter.id,fighter.ult,stages.join(' → '),effect.effects);
  }
  assert.equal(rows.length,6);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
