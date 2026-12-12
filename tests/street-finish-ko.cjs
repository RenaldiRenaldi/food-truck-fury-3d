// Public-route natural KO; retain the first rendered finish frame without changing game state.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const out=process.env.TEST_OUTPUT||'shots/ronde-b/finish/fresh-ko';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const file=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8054,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:1024,height:576}}),errors=[];
  page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  await page.goto('http://127.0.0.1:8054/');await page.waitForFunction(()=>window.__og?.state.loaded);
  await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');
  await page.keyboard.down('d');try{await page.waitForFunction(()=>window.__og.state.spacing<1.095);}finally{await page.keyboard.up('d');}
  await page.evaluate(()=>{
   const sample=()=>{const s=window.__og.state;if(s.screen==='finish'&&s.crowdReaction?.kind==='ko'){
    const game=document.querySelector('#game'),fx=document.querySelector('#combat-fx'),canvas=document.createElement('canvas');canvas.width=game.clientWidth;canvas.height=game.clientHeight;const ctx=canvas.getContext('2d');ctx.drawImage(game,0,0,canvas.width,canvas.height);ctx.drawImage(fx,0,0,canvas.width,canvas.height);
    window.__finishEvidence={state:JSON.parse(JSON.stringify(s)),pixels:canvas.toDataURL('image/png')};
   }else requestAnimationFrame(sample);};requestAnimationFrame(sample);
  });
  let strikes=0;
  while((await page.evaluate(()=>window.__og.state.screen))==='fight'&&strikes<24){
   await page.waitForFunction(()=>window.__og.state.screen!=='fight'||window.__og.state.currentAnimation==='idle');
   if((await page.evaluate(()=>window.__og.state.screen))!=='fight')break;
   const s=await page.evaluate(()=>window.__og.state);if(s.spacing>=1.1){const key=s.position.x<s.opponent.x?'d':'a';await page.keyboard.down(key);try{await page.waitForFunction(()=>window.__og.state.spacing<1.095);}finally{await page.keyboard.up(key);}}
   await page.keyboard.press('o');strikes++;
  }
  await page.waitForFunction(()=>window.__finishEvidence);
  const frame=await page.evaluate(()=>window.__finishEvidence);assert.equal(frame.state.rivalHealth,0);assert(frame.state.timerSeconds>0);
  fs.writeFileSync(out+'/single-spark-ko.png',Buffer.from(frame.pixels.split(',')[1],'base64'));
  await page.waitForFunction(()=>window.__og.state.screen==='result');const result=await page.evaluate(()=>window.__og.state);
  assert.equal(result.result.reason,'KO');assert.equal(result.result.winner,'Taco Titan WINS');assert.equal(result.crowdCheering,true);assert.deepEqual(errors,[]);
  const hashes=Object.fromEntries(['src/main.js','src/market.js','src/wardrobe.js'].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
  fs.writeFileSync(out+'/results.json',JSON.stringify({capturedAt:new Date().toISOString(),url:'http://127.0.0.1:8054/',hashes,strikes,finish:frame.state,result,errors},null,2));
  console.log('PASS natural KO',JSON.stringify({strikes,remaining:frame.state.timerSeconds,result:result.result,errors}));
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
