// Focused public-route HUD, dedicated timer phase and natural KO via real keys.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const out=process.env.TEST_OUTPUT||'shots/gap-round2-finish/ko';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8024,'127.0.0.1',r));const receipts=process.env.TEST_WIDTHS&&fs.existsSync(`${out}/results.json`)?JSON.parse(fs.readFileSync(`${out}/results.json`)):[];try{
for(const [width,height,touch] of [[390,844,true],[844,390,true],[1024,576,false]]){
 if(process.env.TEST_WIDTHS&&!process.env.TEST_WIDTHS.split(',').map(Number).includes(width))continue;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
 try{
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1}),errors=[];
 page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>errors.push(r.url()+': '+r.failure().errorText));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 const cdp=await page.context().newCDPSession(page);
 const shot=async name=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true});fs.writeFileSync(`${out}/${width}-${name}.png`,Buffer.from(r.data,'base64'));};
 await page.goto('http://127.0.0.1:8024/');await page.waitForFunction(()=>window.__og?.state.loaded);
 await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();
 const names=await page.locator('.fighter-card strong').allTextContents();
 assert.deepEqual(names,['Taco Titan','Ramen Ronin','Kebab Knight','Dessert Duchess','Sashimi Sensei','Smokehouse Sam']);await shot('select');
 await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
 await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<58.5);
 const hud=await page.locator('.fighter-name').evaluateAll(els=>els.map(el=>({text:el.textContent,nameVisible:getComputedStyle(el.querySelector('span')).display!=='none',portraitLoaded:el.querySelector('img').naturalWidth>0})));
 assert(hud.every(h=>h.nameVisible&&h.portraitLoaded));await shot('fight');console.log('HUD',width,JSON.stringify(hud));
 // Readback can spend most of a round on SwiftShader; time a separate bare round.
 await page.keyboard.press('Escape');await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
 await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<58.5);
 const sample=()=>page.evaluate(()=>({wall:performance.now(),timer:window.__og.state.timerSeconds,screen:window.__og.state.screen}));
 const before=await sample();await page.waitForFunction(t=>performance.now()-t>10000,before.wall);const after=await sample(),ratio=(before.timer-after.timer)/((after.wall-before.wall)/1000),timerText=await page.locator('#timer').textContent();
 fs.writeFileSync(`${out}/${width}-timer-attempt.json`,JSON.stringify({before,after,ratio,timerText},null,2));
 assert.equal(before.screen,'fight');assert.equal(after.screen,'fight');assert(ratio>.94&&ratio<1.06,'unchanged 6% timer gate');assert(/^\d+$/.test(timerText)&&Number(timerText)<=Math.ceil(before.timer)&&Number(timerText)>=Math.floor(after.timer)-1);
 await shot('timer-1to1');const timer={before,after,ratio,timerText};fs.writeFileSync(`${out}/${width}-timer.json`,JSON.stringify(timer,null,2));console.log('TIMER',width,ratio);
 // Restart after the measurement: no combat or screenshots in its timed interval.
 await page.keyboard.press('Escape');await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');
 const attacksLog=[];let ko=null;const deadline=Date.now()+100000;
 const film=[];
 cdp.on('Page.screencastFrame',frame=>{film.push(frame.data);if(width===1024){fs.mkdirSync(`${out}/1024-film`,{recursive:true});fs.writeFileSync(`${out}/1024-film/${String(film.length).padStart(3,'0')}.png`,Buffer.from(frame.data,'base64'));}cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});});
 if(width===1024)await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
 while(Date.now()<deadline){
  const s=await page.evaluate(()=>({screen:window.__og.state.screen,result:window.__og.state.result,spacing:window.__og.state.spacing,x:window.__og.state.position.x,other:window.__og.state.opponent.x,hp:window.__og.state.rivalHealth,animation:window.__og.state.currentAnimation}));
  if(s.screen==='finish'){
   await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('#status')).opacity)>.9,null,{timeout:15000,polling:20}).catch(async e=>{console.error('KO VISIBILITY',await page.evaluate(()=>({state:window.__og.state.screen,status:document.querySelector('#status').outerHTML,opacity:getComputedStyle(document.querySelector('#status')).opacity})));throw e;});
   ko=await page.locator('#status').evaluate(el=>({text:el.textContent,classes:el.className,fontPx:parseFloat(getComputedStyle(el).fontSize),opacity:getComputedStyle(el).opacity}));await shot('ko');break;
  }
  assert(!s.result,'round ended before KO capture');
  if(s.spacing>1.09){const key=s.x<s.other?'d':'a';await page.keyboard.down(key);await page.waitForFunction(()=>window.__og.state.spacing<1.09,null,{timeout:10000});await page.keyboard.up(key);}
  else{
   const id=await page.evaluate(()=>window.__og.state.events.at(-1)?.id||0);await page.keyboard.press('o');
   await page.waitForFunction(id=>window.__og.state.screen==='finish'||window.__og.state.events.some(e=>e.id>id&&e.type==='impact'&&e.name==='throw'),id,{timeout:10000});
   attacksLog.push(await page.evaluate(()=>({wall:performance.now(),hp:window.__og.state.rivalHealth,spacing:window.__og.state.spacing})));
   // Wait for recovery, retaining the finish phase immediately on the lethal hit.
   await page.waitForFunction(()=>window.__og.state.screen==='finish'||window.__og.state.currentAnimation==='idle',null,{timeout:10000});
  }
 }
 if(width===1024){await cdp.send('Page.stopScreencast');fs.mkdirSync(`${out}/1024-film`,{recursive:true});film.forEach((frame,i)=>fs.writeFileSync(`${out}/1024-film/${String(i).padStart(3,'0')}.png`,Buffer.from(frame,'base64')));}
 assert(ko,'KO deadline');assert.equal(ko.text,'K.O.');assert(ko.classes.includes('ko-call')&&ko.classes.includes('show')&&ko.fontPx>=56);assert(Number(ko.opacity)>.9,'KO visibly opaque');
 await page.waitForFunction(()=>window.__og.state.result);const result=await page.evaluate(()=>window.__og.state.result);assert.equal(result.reason,'KO');assert.equal(result.winner,'Taco Titan WINS');assert.equal(await page.locator('#result-title').textContent(),'YOU WIN');await shot('you-win');assert.deepEqual(errors,[]);
 const previous=receipts.findIndex(r=>r.width===width);if(previous>=0)receipts.splice(previous,1);
 receipts.push({width,height,touch,hud,timer,ko,result,attacksLog,errors});fs.writeFileSync(`${out}/results.json`,JSON.stringify(receipts,null,2));console.log('KO PASS',width,JSON.stringify({ko,result}));
 }finally{await browser.close();}
}
}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
