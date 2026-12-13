// Public-route desktop review, virtual Gamepad API only; read-only game telemetry.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/polish-controller';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html'});res.end(e?'missing':b);});});
(async()=>{await new Promise(r=>server.listen(8071,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/home/hatch/.cache/ms-playwright/chromium-1169/chrome-linux/chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
const report={errors:[],screens:[],claims:'virtual standard pad; no physical-controller or listening verdict'};
try{
 const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);
 const originalWait=page.waitForFunction.bind(page);page.waitForFunction=(fn,arg,options={})=>originalWait(fn,arg,{polling:30,...options});
 await page.addInitScript(()=>{window.testPads=[];Object.defineProperty(navigator,'getGamepads',{value:()=>{window.padReads=(window.padReads||0)+1;return window.testPads;}});window.setPad=(slot,button,on)=>{if(!window.testPads[slot])window.testPads[slot]={index:slot,connected:true,mapping:'standard',id:'Virtual Standard Controller',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};if(button!==null){window.testPads[slot].buttons[button]={pressed:on,value:on?1:0};}};});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
 const state=()=>page.evaluate(()=>window.__og.state);
 const shot=async name=>{console.log('SHOT',name);const cdp=await page.context().newCDPSession(page);const capture=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(`${out}/${name}.png`,Buffer.from(capture.data,'base64'));await cdp.detach();report.screens.push({name,state:await state()});fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));};
 const set=async(button,on,slot=0)=>{const reads=await page.evaluate(({slot,button,on})=>{window.setPad(slot,button,on);return window.padReads||0;},{slot,button,on});await page.waitForFunction(reads=>window.padReads>=reads+2,reads,{polling:10});};
 const tap=async(button,slot=0)=>{await set(button,true,slot);await set(button,false,slot);console.log('TAP',button,await page.evaluate(()=>({screen:window.__og.state.screen,focus:document.activeElement?.outerHTML?.slice(0,100),label:document.querySelector('#pick-label').textContent})));};
 const focus=async selector=>{for(let i=0;i<15;i++){if(await page.locator(selector).evaluate(e=>e===document.activeElement))return;await tap(13);}throw Error('Controller could not focus '+selector);};
 await page.goto('http://127.0.0.1:8071/');await page.waitForFunction(()=>window.__og?.state.loaded);console.log('LOADED');if(!process.env.TEST_FIGHT_ONLY){await shot('title');
 await page.evaluate(()=>window.setPad(0,null,false));await tap(13);await focus('#options-menu');await tap(0);assert(await page.locator('#options-dialog').evaluate(e=>e.open));await shot('options');
 await focus('[data-arena-variant=hujan]');await tap(0);assert.equal(await page.locator('[data-arena-variant=hujan]').getAttribute('aria-pressed'),'true');
 await focus('#how-to-play');await tap(0);await shot('help');await tap(1);await tap(1);
 await focus('#quit-menu');await tap(0);await shot('quit');await tap(1);
 await focus('#play-menu');await tap(0);await shot('mode');await focus('[data-mode=local]');await tap(0);await shot('select-p1');
 await focus('[data-fighter=taco]');await tap(0);await shot('select-p2');await focus('[data-fighter=ramen]');await tap(0);
}else{await page.evaluate(()=>window.setPad(0,null,false));await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();}
 await page.waitForFunction(()=>window.__og.state.screen==='fight');
 if(process.env.TEST_MENUS_ONLY){await shot('hud-gamepad');assert.deepEqual(report.errors,[]);report.final=await state();fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log('DESKTOP CONTROLLER MENUS PASS');return;}
 const restart=async()=>{await page.keyboard.press('Escape');await page.locator('#play-menu').click();await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');};
 console.log('CHECK movement');const x=(await state()).position.x;await set(15,true);await page.waitForFunction(x=>window.__og.state.position.x>x+.1,x);await set(15,false);
 await set(14,true);await page.keyboard.press('a');const mixedX=(await state()).position.x;await page.waitForFunction(x=>window.__og.state.position.x<x-.1,mixedX);await set(14,false);
 console.log('CHECK pause');await tap(9);await page.waitForFunction(()=>window.__og.state.paused);const timer=(await state()).timerSeconds;await page.waitForTimeout(500);assert.equal((await state()).timerSeconds,timer);await tap(9);console.log('RESUME STATE',await page.evaluate(()=>({paused:window.__og.state.paused,open:document.querySelector('#pause-dialog').open,reads:window.padReads}))); await page.waitForFunction(()=>!window.__og.state.paused,null,{timeout:10000});
 console.log('CHECK p2');await restart();await page.evaluate(()=>window.setPad(1,null,false));await set(14,true,1);await page.waitForFunction(()=>window.__og.state.spacing<1.3);await set(14,false,1);
 const hp=(await state()).playerHealth;await tap(0,1);await page.waitForFunction(h=>window.__og.state.playerHealth<h,hp);report.p2Damage=hp-(await state()).playerHealth;
 await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
 await shot('fight');
 await restart();
 for(const [button,name]of [[2,'cross'],[3,'launch'],[1,'roundhouse'],[5,'throw'],[6,'frontKick'],[10,'jump'],[11,'dash'],[8,'dash']]){
  await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');const from=(await state()).events.at(-1).id;
  await tap(button);await page.waitForFunction(({from,name})=>window.__og.state.events.some(e=>e.id>from&&e.type==='start'&&e.name===name),{from,name});
 }
 await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
 await restart();
 const p2z=(await state()).opponent.z;await tap(11,1);await page.waitForFunction(z=>Math.abs(window.__og.state.opponent.z-z)>.1,p2z);
 await page.waitForFunction(()=>window.__og.state.opponent.animation==='idle');
 const p2x=(await state()).opponent.x;const away=Math.sign(p2x-(await state()).position.x);await tap(8,1);await page.waitForFunction(({x,away})=>(window.__og.state.opponent.x-x)*away>.1,{x:p2x,away});
 await page.waitForFunction(()=>window.__og.state.opponent.animation==='idle');
 await restart();
 for(let i=0;i<9;i++){await tap(0);await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');}
 assert((await state()).ultReady);await tap(7);await page.waitForFunction(()=>window.__og.state.events.some(e=>e.type==='ultimate-start'));await page.waitForFunction(()=>!window.__og.state.ultimateActive);
 await restart();await set(14,true,1);await page.waitForFunction(()=>window.__og.state.spacing<1.3);await set(14,false,1);
 await set(4,true);await tap(0,1);await page.waitForFunction(()=>window.__og.state.lastHit?.blocked);await set(4,false);
 await shot('hud-gamepad');await page.evaluate(()=>window.testPads=[]);await page.waitForFunction(()=>window.__og.state.paused);await shot('disconnect-pause');await page.keyboard.press('p');await page.waitForFunction(()=>!window.__og.state.paused);
 const from=(await state()).events.at(-1).id;await page.keyboard.press('u');await page.waitForFunction(from=>window.__og.state.events.some(e=>e.id>from&&e.type==='start'&&e.name==='cross'),from);
 assert.deepEqual(report.errors,[]);report.final=await state();fs.writeFileSync(out+'/results.json',JSON.stringify(report,null,2));console.log('DESKTOP CONTROLLER PASS',report.p2Damage);
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
