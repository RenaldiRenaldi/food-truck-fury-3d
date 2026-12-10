// Real menu, touch and desktop-keyboard play. Instrumentation only reads state.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const server=http.createServer((req,res)=>{const f=path.resolve('.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':new URL(req.url,'http://local').pathname));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
const out='shots/visual-fix';const assert=(v,s)=>{if(!v)throw Error(s)};
(async()=>{await new Promise(r=>server.listen(8015,'127.0.0.1',r));fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});const receipts=[];try{
for(const [width,height,touch] of [[390,844,true],[844,390,true],[1024,576,false]].filter(v=>!process.env.TEST_VIEWPORTS||process.env.TEST_VIEWPORTS.split(',').includes(String(v[0])))){
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch});page.setDefaultTimeout(120000);const errors=[];
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const cdp=await page.context().newCDPSession(page);let motionFrames=[];cdp.on('Page.screencastFrame',e=>{motionFrames.push(e.data);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
 const record=async(label,fn)=>{motionFrames=[];await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});await fn();await cdp.send('Page.stopScreencast');const selected=motionFrames.length>24?Array.from({length:24},(_,i)=>motionFrames[Math.round(i*(motionFrames.length-1)/23)]):motionFrames;selected.forEach((data,i)=>fs.writeFileSync(`${out}/${width}-${label}-frame-${String(i).padStart(3,'0')}.png`,Buffer.from(data,'base64')));if(selected.length)fs.writeFileSync(`${out}/${width}-${label}.png`,Buffer.from(selected[Math.floor(selected.length/2)],'base64'));fs.writeFileSync(`${out}/${width}-${label}-state.json`,JSON.stringify(await state(),null,2));console.log('MOTION',width,label,motionFrames.length);};
 const state=()=>page.evaluate(()=>window.__og.state);const capture=async label=>{const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(`${out}/${width}-${label}.png`,Buffer.from(shot.data,'base64'));fs.writeFileSync(`${out}/${width}-${label}.json`,JSON.stringify(await state(),null,2));console.log('CAPTURE',width,label)};
 const hold=async(key,predicate)=>{await page.keyboard.down(key);await page.waitForFunction(predicate);await page.keyboard.up(key)};
 const idle=async()=>{if((await state()).result){await page.locator('#rematch').click();}await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle'||window.__og.state.result);if((await state()).result){await page.locator('#rematch').click();await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');}};
 await page.goto('http://127.0.0.1:8015/');await page.waitForFunction(()=>window.__og?.state.loaded);await page.locator('[data-mode=cpu]').click();
 assert(await page.locator('.fighter-card').count()===6,'six cards');assert(!await page.locator('#title-panel').isVisible(),'title hidden');await capture('select');
 await page.locator('[data-fighter=ramen]').click();assert(await page.locator('[data-fighter=ramen]').isDisabled(),'mirror disabled during rival pick');
 const touchRects=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-control]')].map(b=>{const r=b.getBoundingClientRect();return[b.dataset.control,{x:r.x+r.width/2,y:r.y+r.height/2}]})));const roundStart=Date.now();let attacks=0,sound;
 await record('cpu-round',async()=>{await page.locator('[data-fighter=taco]').click();
 
 
 
 // Fight a full natural round through genuine input. Touch presses are used on phones.
 while(!(await state()).result){const s=await state();if(s.screen!=='fight'){await page.waitForFunction(()=>window.__og.state.result);break;}
  if(Math.abs(s.opponent.x-s.position.x)>1.3){const k=s.position.x<s.opponent.x?'d':'a';await page.keyboard.down(k);await page.waitForFunction(()=>Math.abs(window.__og.state.opponent.x-window.__og.state.position.x)<1.25||window.__og.state.screen!=='fight');await page.keyboard.up(k);}
  if((await state()).screen!=='fight')continue;
  if(touch){const b=touchRects[attacks%3===0?'kick':'punch'];await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x,y:b.y,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await page.keyboard.press(attacks%3===0?'k':'j');attacks++;if(attacks%5===0)console.log('ATTACKS',width,attacks);
  
  await page.waitForFunction(()=>['idle','hit'].includes(window.__og.state.currentAnimation)||window.__og.state.screen!=='fight');
 }
 });sound=await page.locator('#sound').boundingBox();assert(sound.height===32,'sound 32px');assert(await page.locator('#status').textContent()==='','banner clears');console.log('ROUND',width,attacks);assert(attacks>=3,'full round contains repeated real attacks');const round=(await state()).result;await capture('result');assert(round.seconds>0,'natural round completed');await page.locator('#rematch').click();await page.waitForFunction(()=>window.__og.state.screen==='fight'&&!window.__og.state.result);await record('rematch',async()=>{await page.keyboard.press('j');await idle();});await capture('rematch-live');
 await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();assert(await page.locator('.fighter-card:disabled').count()===0,'all cards enabled on next match');
 for(const [a,b] of [['taco','ramen'],['kebab','dessert'],['sashimi','smoke']]){
  if(a!=='taco'){await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();}
  await page.locator(`[data-fighter=${a}]`).click();await page.locator(`[data-fighter=${b}]`).click();await page.waitForFunction(()=>window.__og.state.animationTime>.25);await capture(`${a}-${b}-stance`);
  if(a==='taco'){
   await record('idle-breath',async()=>{await page.waitForFunction(()=>window.__og.state.animationTime>1.3);});const x=(await state()).position.x;await record('walk',async()=>{await hold('d',()=>window.__og.state.position.x>-.55);});assert((await state()).position.x>x+.2,'desktop keyboard movement');
   await idle();await record('guard',async()=>{await page.keyboard.down('s');await page.waitForFunction(()=>window.__og.state.currentAnimation==='block'&&window.__og.state.animationTime>.45);await page.keyboard.up('s');});await idle();
   for(const [key,label]of [['j','jab'],['u','cross'],['k','roundhouse'],['l','front-kick'],['e','dash']]){
    await record(label,async()=>{if(key==='e')await page.keyboard.down('a');await page.keyboard.press(key);if(key==='e'){await page.waitForFunction(()=>window.__og.state.currentAnimation!=='dash');await page.keyboard.up('a');}await idle();});
   }
  }
 }
 receipts.push({width,height,touch,errors,round,attacks,realMilliseconds:Date.now()-roundStart,soundHeight:sound.height,keyboard:'CDP keys moved P1, guard and attacks played',cardsReset:true});assert(errors.length===0,'zero browser errors');await page.close();fs.writeFileSync(`${out}/play-results.json`,JSON.stringify(receipts,null,2));console.log('PLAY PASS',width,height);
}
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
