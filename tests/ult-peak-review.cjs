// Public selection + real keys. A presentation-only clone retains the actual
// canvases and HUD after the peak render; gameplay clocks continue unchanged.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const out=process.env.TEST_OUTPUT||'shots/ult-check/baseline';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{if(process.env.TEST_REVISION&&['src/main.js','style.css'].includes(path.relative('.',f)))b=require('node:child_process').execFileSync('git',['show',process.env.TEST_REVISION+':'+path.relative('.',f)]);res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8060,'127.0.0.1',r));let browser;
 const report={capturedAt:new Date().toISOString(),revision:process.env.TEST_REVISION||'working-tree',capture:'presentation-only raster clone; no gameplay state or clock writes; not a timing run',rows:[],errors:[],hashes:{}};
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);
  const originalWait=page.waitForFunction.bind(page);page.waitForFunction=(fn,arg,options={})=>originalWait(fn,arg,{polling:30,...options});
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  const cdp=await page.context().newCDPSession(page);
  const {roster}=await import('../src/roster.js');
  await page.goto('http://127.0.0.1:8060/');await page.waitForFunction(()=>window.__og?.state.loaded);
  for(const f of roster.filter(f=>!process.env.TEST_KO_ONLY&&(!process.env.TEST_CHEFS||process.env.TEST_CHEFS.split(',').includes(f.id)))){
   console.log('BEGIN',f.id);
   await page.keyboard.press('Escape');await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();
   assert.equal(await page.locator(`[data-fighter=${f.id}] em`).textContent(),'ULT / '+f.ult);
   await page.locator(`[data-fighter=${f.id}]`).click();await page.locator(`[data-fighter=${f.id==='taco'?'ramen':'taco'}]`).click();
   await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<59.9);
   console.log('FIGHT',f.id);for(let i=0;i<9;i++){console.log('CHARGE',f.id,i);
    await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');await page.keyboard.press('j');
    await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
   }
   console.log('CHARGED',f.id);const before=await page.evaluate(()=>window.__og.state);assert(before.ultReady);assert(before.playerHealth>0&&before.rivalHealth>0);
   // Move into actual contact range; ULT must connect with the opponent.
   const approach=await page.evaluate(()=>window.__og.state.position.x<window.__og.state.opponent.x?'d':'a');await page.keyboard.down(approach);try{await page.waitForFunction(()=>window.__og.state.spacing<1.3);}finally{await page.keyboard.up(approach);}
   await page.evaluate(()=>{const observe=()=>{if(window.__og.state.ultimateBurstVisible){
    const stage=document.querySelector('#stage'),clone=stage.cloneNode(true);
    for(const original of stage.querySelectorAll('canvas')){
     const copy=clone.querySelector('#'+original.id),img=document.createElement('img');
     img.src=original.toDataURL('image/png');img.id=copy.id;img.style.cssText=copy.style.cssText;copy.replaceWith(img);
    }
    clone.id='peak-evidence';Object.assign(clone.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',zIndex:'100',pointerEvents:'none'});
    document.body.append(clone);window.__peakEvidence=JSON.parse(JSON.stringify(window.__og.state));
   }else requestAnimationFrame(observe);};requestAnimationFrame(observe);});
   console.log('ULT INPUT',f.id);await page.keyboard.press('q');
   await page.waitForFunction(()=>window.__peakEvidence);
   const peak=await page.evaluate(()=>window.__peakEvidence);assert.equal(peak.fireVisible,false);assert(!peak.finisherEffects.includes('fire'));
   const screenshot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
   fs.writeFileSync(`${out}/1024-${f.id}-peak.png`,Buffer.from(screenshot.data,'base64'));
   await page.evaluate(()=>{document.querySelector('#peak-evidence').remove();delete window.__peakEvidence;});
   await page.waitForFunction(()=>!window.__og.state.ultimateActive);
   await page.waitForFunction(()=>!window.__og.state.ultimateBurstVisible);await page.waitForTimeout(200);
   const after=await page.evaluate(()=>window.__og.state),stages=after.events.filter(e=>e.id>before.events.at(-1).id&&e.type==='ultimate-stage').map(e=>e.name);
   assert.deepEqual(stages,f.sequence);if(!process.env.TEST_REVISION){assert(after.rivalHealth<before.rivalHealth);assert(after.bloodHits>0,'Landed hits produce blood');assert(after.woundCount>0,'Landed hits retain visible wound marks');}assert.deepEqual(report.errors,[]);
   report.rows.push({chef:f.id,ult:f.ult,before,peak,after,stages});
   fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log('PASS',f.id,stages.join(' → '));
  }
  for(const file of ['src/main.js','src/roster.js','src/market.js','src/wardrobe.js','style.css'])report.hashes[file]=crypto.createHash('sha256').update(process.env.TEST_REVISION?require('node:child_process').execFileSync('git',['show',process.env.TEST_REVISION+':'+file]):fs.readFileSync(file)).digest('hex');
  if(!process.env.TEST_REVISION&&(!process.env.TEST_CHEFS||process.env.TEST_KO_ONLY)){
   await page.keyboard.press('Escape');await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
   await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<59.9);
   const approach=await page.evaluate(()=>window.__og.state.position.x<window.__og.state.opponent.x?'d':'a');await page.keyboard.down(approach);try{await page.waitForFunction(()=>window.__og.state.spacing<1.3);}finally{await page.keyboard.up(approach);}
   for(let i=0;i<12;i++){
    await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle'||window.__og.state.screen!=='fight');
    if(await page.evaluate(()=>window.__og.state.screen!=='fight'))break;
    const s=await page.evaluate(()=>window.__og.state);
    if(s.spacing>=1.1){const key=s.position.x<s.opponent.x?'d':'a';await page.keyboard.down(key);try{await page.waitForFunction(()=>window.__og.state.spacing<1.095);}finally{await page.keyboard.up(key);}}
    await page.keyboard.press('o');
   }
   await page.waitForFunction(()=>window.__og.state.screen==='result');report.naturalKO=await page.evaluate(()=>window.__og.state);
   assert.equal(report.naturalKO.result.reason,'KO');assert.equal(report.naturalKO.rivalHealth,0);assert(report.naturalKO.result.seconds<60);
   const result=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(out+'/1024-natural-ko.png',Buffer.from(result.data,'base64'));console.log('PASS natural KO',report.naturalKO.result.seconds);
   await page.locator('#rematch').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');report.rematch=await page.evaluate(()=>window.__og.state);assert(report.rematch.playerHealth>0&&report.rematch.rivalHealth>0);const rematch=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(out+'/1024-rematch.png',Buffer.from(rematch.data,'base64'));
  }
  fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
