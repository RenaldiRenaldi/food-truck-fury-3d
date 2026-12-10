// Plain public page: three host-timed real CDP keyboard retreat/guard cycles.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const out='shots/visual-fix';
const server=http.createServer((req,res)=>{const f=path.resolve('.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8019,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 await page.goto('http://127.0.0.1:8019/');await page.waitForFunction(()=>window.__og?.state.loaded);
 await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
 await page.waitForFunction(()=>window.__og.state.animationTime>.5);
 const cdp=await page.context().newCDPSession(page),before=await page.evaluate(()=>window.__og.state),jobs=[],sent=[];
 const frames=[];cdp.on('Page.screencastFrame',e=>{frames.push(e.data);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
 const key=(key,type)=>{sent.push({key,type,wall:Date.now()});jobs.push(cdp.send('Input.dispatchKeyEvent',{type,key,code:'Key'+key.toUpperCase(),windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)}));};
 const schedule=(ms,fn)=>new Promise(r=>setTimeout(()=>{fn();r()},ms));
 const tasks=[];for(let i=0;i<3;i++){
  const t=i*1000;tasks.push(schedule(t,()=>{key('a','keyDown');key('e','keyDown');key('e','keyUp');}));
  tasks.push(schedule(t+100,()=>{key('s','keyDown');key('a','keyUp');}));
  tasks.push(schedule(t+700,()=>key('s','keyUp')));
 }
 await Promise.all(tasks);await Promise.all(jobs);await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
 const after=await page.evaluate(()=>window.__og.state);await cdp.send('Page.stopScreencast');
 const events=after.events.filter(e=>e.id>(before.events.at(-1)?.id||0));
 if(events.filter(e=>e.type==='cancel'&&e.name==='dash').length!==3)throw Error('Need three interrupted dash→guard cycles');
 if(after.position.x>=before.position.x-.3||after.facing!==1)throw Error('Retreat/facing failed');
 if(errors.length)throw Error(errors.join('\n'));
 const shot=await cdp.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`${out}/defense-final.png`,Buffer.from(shot.data,'base64'));
 frames.forEach((b,i)=>fs.writeFileSync(`${out}/defense-frame-${i}.png`,Buffer.from(b,'base64')));
 fs.writeFileSync(`${out}/defense-results.json`,JSON.stringify({errors,before,after,events,sent,frames:frames.length},null,2));console.log('PASS three real dash→guard cancels',before.position,after.position);
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
