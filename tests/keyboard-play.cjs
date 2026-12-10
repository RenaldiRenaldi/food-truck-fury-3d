// Desktop public build, real browser keys; no lab, state writes or animation hooks.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
const out='shots/visual-fix';
const server=http.createServer((req,res)=>{const f=path.resolve('.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8016,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);const errors=[],receipt=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 await page.goto('http://127.0.0.1:8016/');await page.waitForFunction(()=>window.__og?.state.loaded);
 await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();
 const cdp=await page.context().newCDPSession(page);let frames=[];
 cdp.on('Page.screencastFrame',e=>{frames.push(e.data);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
 const state=()=>page.evaluate(()=>window.__og.state);
 const idle=()=>page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
 async function record(label,fn){const before=await state();await fn();const after=await state();receipt.push({label,before,after,frames:frames.length});fs.writeFileSync(`${out}/keyboard-progress.json`,JSON.stringify(receipt,null,2));console.log('KEYBOARD',label,frames.length);}
 await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});await page.locator('[data-fighter=ramen]').click();
 await record('walk',async()=>{await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.position.x>-.3);await page.keyboard.up('d');await idle();});
 for(const [key,label]of [['j','jab'],['u','cross'],['k','roundhouse'],['l','front-kick'],['i','launch']])await record(label,async()=>{await page.keyboard.press(key);await idle();});
 await record('guard',async()=>{await page.keyboard.down('s');await page.waitForFunction(()=>window.__og.state.currentAnimation==='block'&&window.__og.state.animationTime>.5);await page.keyboard.up('s');await idle();});
 await record('hit',async()=>{const hp=(await state()).playerHealth;await page.keyboard.press('Digit1');await page.waitForFunction(h=>window.__og.state.playerHealth<h,hp);await idle();});
 await record('defense-setup',async()=>{await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.position.x>1.5);await page.keyboard.up('d');await idle();});
 for(let cycle=0;cycle<3;cycle++)await record('retreat-guard-'+cycle,async()=>{
  await page.keyboard.down('a');const x=(await state()).position.x;
  await page.keyboard.press('e');
  await page.waitForFunction(x=>window.__og.state.position.x<x-.12,x);
  await page.keyboard.down('s');await page.keyboard.up('a');
  await page.waitForFunction(()=>window.__og.state.currentAnimation==='block'&&window.__og.state.animationTime>.3);
  const guarded=await state();if(guarded.position.x>=x-.1)throw Error('retreat did not move');
  if(guarded.facing!==1)throw Error('retreat lost opponent facing');
  await page.keyboard.up('s');await idle();
 });
 await cdp.send('Page.stopScreencast');frames.forEach((b,i)=>fs.writeFileSync(`${out}/keyboard-motion-${String(i).padStart(3,'0')}.png`,Buffer.from(b,'base64')));
 for(const name of ['punch','cross','roundhouse','frontKick','launch','dash'])if(!receipt.some(r=>r.after.events.some(e=>e.type==='start'&&e.name===name)))throw Error('Missing real key start '+name);
 if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync(`${out}/keyboard-results.json`,JSON.stringify({viewport:[1024,576],errors,receipt},null,2));
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
