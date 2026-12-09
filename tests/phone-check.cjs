// Layout/input verification only. No bone motion measurements or changes to simulation.
const {chromium}=require('playwright');
const fs=require('fs'), path=require('path'), http=require('http');
const assert=(ok,message)=>{if(!ok)throw new Error(message)};
const base=process.env.TEST_URL||'http://127.0.0.1:8012/';
const out=process.env.TEST_OUTPUT||'shots';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{const file=path.resolve('.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':new URL(req.url,'http://local').pathname));fs.readFile(file,(err,data)=>{res.writeHead(err?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(err?'Not found':data)})});
(async()=>{
 if(!process.env.TEST_URL)await new Promise(r=>server.listen(8012,'127.0.0.1',r));
 const launch={headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']};
 if(process.env.CHROME_PATH)launch.executablePath=process.env.CHROME_PATH;
 if(process.env.BROWSER_PROXY)launch.proxy={server:process.env.BROWSER_PROXY};
 const browser=await chromium.launch(launch),results={url:base,checks:[],errors:[]};
 fs.mkdirSync(out,{recursive:true});
 try{
  for(const [width,height,touch,file]of [[390,844,true,'fight-portrait.png'],[844,390,true,'fight-landscape.png'],[1024,576,false,'fight-desktop-1024.png']]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1,ignoreHTTPSErrors:process.env.ALLOW_PROXY_CERT==='1'});
   const page=await context.newPage(); page.setDefaultTimeout(60000);
   if(process.env.THREE_MIRROR)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.env.THREE_MIRROR,new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
   page.on('pageerror',e=>results.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')results.errors.push(m.text())});page.on('requestfailed',r=>results.errors.push(r.url()+': '+r.failure().errorText));
   const boot=async()=>{await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:120000});await page.waitForFunction(()=>window.__og.state.renderFrames>2);};
   await boot();
   const state=()=>page.evaluate(()=>window.__og.state);
   const idle=()=>page.waitForFunction(()=>window.__og.state.currentAnimation==='idle'&&window.__og.state.queueLength===0,null,{timeout:60000});
   const cdp=await context.newCDPSession(page);
   let film=[];cdp.on('Page.screencastFrame',e=>{film.push(e.data);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
   async function filmStart(){film=[];await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});}
   async function filmEnd(label){await cdp.send('Page.stopScreencast');const dir=path.join(out,`.capture-${width}-${label}`);fs.mkdirSync(dir,{recursive:true});film.forEach((data,i)=>fs.writeFileSync(path.join(dir,i+'.png'),Buffer.from(data,'base64')));}
   async function capture(file){const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(out,file),Buffer.from(shot.data,'base64'));}
   const keys={left:'a',right:'d',punch:'j',cross:'u',launch:'i',throw:'o',jump:' ',kick:'k',block:'s',dash:'e',ult:'q',frontKick:'l',taunt:'t',victory:'v',hit:'h'};
   async function press(control,hold=false){
    if(touch){const rect=await page.locator(`[data-control=${control}]`).boundingBox();await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]});if(!hold)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    else{await page.keyboard.down(keys[control]);if(!hold)await page.keyboard.up(keys[control]);}
   }
   const release=async(control)=>{if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(keys[control]);};
   const check={width,height,touch,controls:[],spam:[]};
   assert((await state()).loadedAnimations.length===16,'Must load all sixteen clips');
   assert(!(await state()).ultReady && (await state()).synergy===0,'ULT must start locked');
   await page.keyboard.press('q');assert(!(await state()).events.some(e=>e.name==='ult'),'Locked ULT must reject input');
   if(touch){for(const control of ['left','right','punch','cross','launch','throw','jump','kick','block','dash','ult']){const r=await page.locator(`[data-control=${control}]`).boundingBox();assert(r&&r.width>=48&&r.height>=48&&r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,control+' target must fit and be >=48px');check.controls.push({control,rect:r});}}
   for(const [control,d]of [['right',1],['left',-1]]){
    await idle();const x=(await state()).position.x;await press(control,true);
    await page.waitForFunction(({x,d})=>d*(window.__og.state.position.x-x)>.14&&Math.abs(window.__og.state.yaw-d*Math.PI/2)<.01,{x,d});
    await page.screenshot({path:path.join(out,`fight-${width}-facing-${control}.png`)});await release(control);await idle();
   }check.facing=true;
   for(const [control,name]of [['punch','punch'],['kick','roundhouse']]){
    const before=(await state()).events.filter(e=>e.type==='complete'&&e.name===name).length;
    for(let i=0;i<5;i++)await press(control);
    await idle();const after=(await state()).events.filter(e=>e.type==='complete'&&e.name===name).length;
    assert(after-before===5,control+' five taps must complete exactly five cycles');check.spam.push({control,completed:after-before});
   }
   assert((await state()).ultReady,'Attacks should fill synergy');
   assert(await page.locator('[data-control=ult]').evaluate(b=>b.classList.contains('ready')),'Ready ULT must glow');
   await filmStart();await press('ult');await page.waitForFunction(()=>window.__og.state.currentAnimation==='ult'&&window.__og.state.burstVisible);
   const ultimate=await state();assert(ultimate.impactFeedback.stopSeconds===.14&&ultimate.impactFeedback.cinematic>0&&ultimate.impactFeedback.shake===.16,'ULT must apply longer stop, push-in and strongest shake');await capture(`fight-${width}-ult.png`);
   await idle();await filmEnd('ult');assert((await state()).synergy===0&&(await state()).combo===0&&!(await state()).ultReady,'ULT must reset gates');
   for(const [control,name,gain]of [['punch','punch',12],['cross','cross',14],['launch','launch',22],['throw','throw',0],['jump','jump',0],['kick','roundhouse',16],['dash','dash',0]]){
    const before=await state();await press(control);
    await page.waitForFunction(n=>window.__og.state.currentAnimation===n&&window.__og.state.animationTime/window.__og.state.animationDuration>.3,name);
    await capture(`fight-${width}-action-${control}.png`);
    await idle();const after=await state();assert(after.sfxCount>before.sfxCount,control+' must start sound');assert(after.synergy-before.synergy===gain,control+' synergy increment incorrect');
   }
   await press('block',true);await page.waitForFunction(()=>window.__og.state.currentAnimation==='block');if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});else await release('block');await idle();
   // Capture a real impact, send another real press while the stop is visible.
   await filmStart();let stopPress;
   await page.exposeBinding('impactInput',()=>{stopPress=press('cross');});
   await page.evaluate(()=>window.addEventListener('combat-impact',()=>window.impactInput(),{once:true}));
   const during=await state();await press('punch');await page.waitForFunction(()=>window.__og.state.hitStop>0&&window.__og.state.burstVisible);
   if(stopPress)await stopPress;
   await capture(`fight-${width}-impact.png`);await idle();await filmEnd('impact');
   const afterStop=await state();assert(afterStop.inputsDuringStop>0,'A real press must reach the queue during hit-stop');assert(afterStop.stopSamples>0&&afterStop.stopTimeDrift===0,'Animation must remain still during hit-stop');assert(afterStop.events.some(e=>e.type==='complete'&&e.name==='cross'&&e.time>during.events.at(-1).time),'Press during stop must complete');check.hitStop={samples:afterStop.stopSamples,drift:afterStop.stopTimeDrift};
   if(!touch){for(const control of ['frontKick','taunt','victory','hit']){await press(control);await idle();}await page.keyboard.press('r');await page.waitForFunction(()=>window.__og.state.phase==='ko');await idle();}
   await page.screenshot({path:path.join(out,file)});
   // Independent combo route: throws carry zero synergy, so this cannot pass via 100% meter.
   await boot();for(let i=0;i<10;i++)await press('throw');await page.waitForFunction(()=>window.__og.state.ultReady,null,{timeout:60000}).catch(async e=>{console.log('GATE FAILURE',await state());throw e});
   const comboState=await state();assert(comboState.combo>=10&&comboState.synergy===0,'Combo-ten gate must unlock independently of synergy');check.comboGate={combo:comboState.combo,synergy:comboState.synergy};
   await idle();await press('ult');await idle();assert(!(await state()).ultReady&&(await state()).synergy===0,'Combo ULT resets');
   check.fps=(await state()).renderFps;results.checks.push(check);console.log('PASS',width,height,touch?'touch':'keyboard');await context.close();
  }
  assert(!results.errors.length,'Browser errors: '+results.errors.join('; '));
  fs.writeFileSync(path.join(out,'phone-results.json'),JSON.stringify(results,null,2));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
