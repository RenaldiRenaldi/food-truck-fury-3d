// A split three-round match won entirely by public keyboard input.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/combined-build/stage1/rounds';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8033,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1024,height:576}}),errors=[],rounds=[];page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 const state=()=>page.evaluate(()=>window.__og.state);
 await page.goto('http://127.0.0.1:8033/');await page.waitForFunction(()=>window.__og?.state.loaded);await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
 for(const [index,winner] of [1,2,1].entries()){
  await page.waitForFunction(()=>window.__og.state.screen==='fight');assert.equal(await page.locator('.round span').textContent(),'ROUND '+(index+1));
  await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.spacing<1.09);await page.keyboard.up('d');
  const until=Date.now()+90000;let strikes=0;
  while(Date.now()<until){
   const s=await state();if(s.screen==='finish'||s.screen==='result')break;
   await page.keyboard.press(winner===1?'o':'Digit5');strikes++;
   await page.waitForFunction(w=>window.__og.state.screen!=='fight'||(w===1?window.__og.state.currentAnimation==='idle':window.__og.state.opponent.animation==='idle'),winner);
  }
  await page.waitForFunction(()=>window.__og.state.screen==='result');const s=await state();
  assert.equal(s.result.reason,'KO');assert.deepEqual(s.roundWins,index===0?{p1:1,p2:0}:index===1?{p1:1,p2:1}:{p1:2,p2:1});assert.equal(s.matchComplete,index===2);
  assert.equal(await page.locator('#rematch').textContent(),index===2?'REMATCH':'NEXT ROUND');
  await page.screenshot({path:`${out}/round-${index+1}.png`});assert((await state()).cameraDistance>=4.5,'Winner camera must stay pulled back');rounds.push({round:index+1,winner,strikes,result:s.result,roundWins:s.roundWins,matchComplete:s.matchComplete});
  console.log('ROUND PASS',index+1,s.roundWins);await page.locator('#rematch').click();
 }
 await page.waitForFunction(()=>window.__og.state.screen==='fight');assert.deepEqual((await state()).roundWins,{p1:0,p2:0});assert.deepEqual(errors,[]);
 fs.writeFileSync(`${out}/results.json`,JSON.stringify({rounds,rematchReset:true,errors},null,2));console.log('BEST OF THREE PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
