// Retain composited frames from public menus/real keys; no game-state writes.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/ronde-a/acceptance/intro';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8043,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);const errors=[],receipts=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 const cdp=await page.context().newCDPSession(page);let stage='boot',count=0;
 cdp.on('Page.screencastFrame',e=>{fs.writeFileSync(`${out}/${stage}-${String(count++).padStart(4,'0')}.jpg`,Buffer.from(e.data,'base64'));cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
 await page.goto('http://127.0.0.1:8043/');await page.waitForFunction(()=>window.__og?.state.loaded);

 const transitions=[];
 const captures=[];await page.exposeBinding('introObserved',(_,v)=>{transitions.push(v);if(v.text.startsWith('ROUND'))captures.push(cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:true}).then(r=>{fs.writeFileSync(`${out}/count-${v.text.slice(-1)}.jpg`,Buffer.from(r.data,'base64'));count++;}));});
 await page.evaluate(()=>new MutationObserver(()=>window.introObserved({text:document.querySelector('#status').textContent,state:window.__og.state,opacity:getComputedStyle(document.querySelector('#status')).opacity})).observe(document.querySelector('#status'),{childList:true,characterData:true,subtree:true}));
 await page.locator('[data-mode=cpu]').click();await page.locator('[data-fighter=taco]').click();
 stage='intro';await cdp.send('Page.startScreencast',{format:'jpeg',quality:90,everyNthFrame:1});
 await page.locator('[data-fighter=ramen]').click();
 await page.keyboard.press('j');
 await page.waitForFunction(()=>window.__og.state.screen==='fight');
 await cdp.send('Page.stopScreencast');await Promise.all(captures);
 const read=await page.evaluate(()=>window.__og.state);
 for(const n of [3,2,1]){const row=transitions.find(t=>t.text==='ROUND 1 · '+n);assert(row,'Missing countdown '+n);assert.equal(row.state.timerSeconds,60);assert.equal(row.state.playerHealth,110);assert.equal(row.state.rivalHealth,95);assert(!row.state.lastHit);}
 assert(transitions.some(t=>t.text==='FIGHT!'));assert(captures.length===3);assert(count>=3);assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/results.json',JSON.stringify({sourceSha:require('crypto').createHash('sha256').update(fs.readFileSync('src/main.js')).digest('hex'),transitions,frames:count,final:read,errors},null,2));console.log('INTRO PASS',count);
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
