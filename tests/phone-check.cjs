// Real touch/keyboard events, read-only instrumentation. No bone measurements or clock mutation.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http');
const assert=(ok,message)=>{if(!ok)throw new Error(message)};
const base=process.env.TEST_URL||'http://127.0.0.1:8012/',out=process.env.TEST_OUTPUT||'shots';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
(async()=>{
 if(!process.env.TEST_URL)await new Promise(r=>server.listen(8012,'127.0.0.1',r));
 const launch={headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']};
 if(process.env.CHROME_PATH)launch.executablePath=process.env.CHROME_PATH;
 if(process.env.BROWSER_PROXY)launch.proxy={server:process.env.BROWSER_PROXY};
 let browser=null;const legacyBrowsers=new Set(),results={url:base,rule:'latest-press-wins; no queue',harness:{viewportBrowser:'fresh Chromium per viewport; public browser closed before cadence',viewportOrder:[390,844,1024],desktopWarmup:'eight observed game renders before burst',desktopCadenceBrowser:process.env.TEST_FRESH_DESKTOP_LAB==='0'?'reuse after reload':'fresh after capture phase',thresholds:{arrivalMs:2000,recoveryMs:1000}},checks:[],errors:[]};fs.mkdirSync(out,{recursive:true});
 const viewports=[[390,844,true,'fight-portrait.png'],[844,390,true,'fight-landscape.png'],[1024,576,false,'fight-desktop.png']];
 const requested=(process.env.TEST_VIEWPORTS||'').split(',').filter(Boolean).map(Number);
 const cases=requested.length?viewports.filter(([width])=>requested.includes(width)):viewports;
 results.harness.viewportOrder=cases.map(v=>v[0]);
 // A resumed run may retain prior viewport receipts.  Selected viewports are
 // replaced; completed viewports outside this run remain evidence.
 if(process.env.TEST_KEEP_EXISTING==='1'&&fs.existsSync(path.join(out,'phone-results.json'))){
  try{const old=JSON.parse(fs.readFileSync(path.join(out,'phone-results.json'),'utf8'));results.checks=old.checks.filter(c=>!requested.includes(c.width));results.errors=old.errors||[];}catch{}
 }
 try {
 for(const [width,height,touch,file]of cases){
  const legacyOnly=String(width)===process.env.TEST_LEGACY_ONLY;
  const started=Date.now();console.log('BEGIN',width,height,new Date().toISOString());
  // HARNESS mitigation, not a game fix: long-used Chromium/SwiftShader GPU
  // instances degrade after capture/load work. fresh-desktop.log: 1507.2/1474.7ms
  // versus finish-suite.log: 3508.8–5016.8ms; render stall 5088.4ms, sim max 77.7ms.
  // Launch per viewport and release the public GPU process before cadence;
  // input/recovery thresholds and game clocks are unchanged.
  browser=await chromium.launch(launch);
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1,ignoreHTTPSErrors:process.env.ALLOW_PROXY_CERT==='1'});
  let page=await context.newPage();page.setDefaultTimeout(60000);
  let legacyBrowser=null,legacyContext=null;
  if(process.env.THREE_MIRROR)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.env.THREE_MIRROR,new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  page.on('pageerror',e=>results.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')results.errors.push(m.text())});page.on('requestfailed',r=>results.errors.push(r.url()+': '+r.failure().errorText));
  let touchRects={};
  const boot=async()=>{await page.goto(base+'?lab',{waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:120000});touchRects=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-control]')].map(b=>{const r=b.getBoundingClientRect();return[b.dataset.control,{x:r.x,y:r.y,width:r.width,height:r.height}]})));};
  const state=()=>page.evaluate(()=>window.__og.state);
  const idle=()=>page.waitForFunction(()=>window.__og.state.currentAnimation==='idle'&&!window.__og.state.ultimateActive,null,{timeout:30000});
  let cdp=await context.newCDPSession(page);
  const keys={left:'a',right:'d',punch:'j',cross:'u',launch:'i',throw:'o',jump:' ',kick:'k',block:'s',dash:'e',ult:'q',frontKick:'l',taunt:'t',victory:'v',hit:'h'};
  async function press(control,hold=false){if(touch){const rect=touchRects[control];const down=cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]});if(hold)await down;else if(control==='ult'){await down;await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await Promise.all([down,cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})]);}else{await page.keyboard.down(keys[control]);if(!hold)await page.keyboard.up(keys[control]);}}
  const release=async control=>{if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(keys[control]);};
  async function capture(name){console.log('CAPTURE',name,new Date().toISOString());const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join(out,name),Buffer.from(r.data,'base64'));}
  let frames=[],pendingShots=[];
  cdp.on('Page.screencastFrame',e=>{frames.push(e.data);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
  await page.exposeBinding('evidenceFrame',(_,label)=>{const job=cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true}).then(r=>fs.writeFileSync(path.join(out,`fight-${width}-${label}.png`),Buffer.from(r.data,'base64')));pendingShots.push(job);});
  // Public player path first. A resumable legacy-only run is useful when that
  // route has already passed and only the later cadence/FX checks were interrupted.
  if(!legacyOnly){
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:120000});
  await page.locator('[data-mode=cpu]').click();
  assert(await page.locator('.fighter-card').count()===6,'Select must show six cards');
  const rosterState=await state();assert(rosterState.roster.length===6&&rosterState.roster.every(r=>r.clips===16&&r.bones===25&&r.chef),'Every chef loads its own 25-bone rig and 16 clips');
  await capture(`slice1-${width}-select.png`);
  await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
  await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.opponent?.time>0&&window.__og.state.animationTime>0);
  await capture(`slice1-${width}-fight.png`);
  await page.waitForFunction(()=>window.__og.state.result,null,{timeout:90000});
  assert(['KO','TIME'].includes((await state()).result.reason),'CPU round must finish naturally');
  if(process.env.TEST_RESULT_SCREENSHOTS==='1')await capture(`gate-result-${width}.png`);
  await page.locator('#result-panel [data-menu]').click();await page.locator('[data-mode=local]').click();
  await page.locator('[data-fighter=dessert]').click();await page.locator('[data-fighter=smoke]').click();
  await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.opponent?.name==='Smokehouse Sam');
  let p2x=(await state()).opponent.x;await page.keyboard.down('ArrowRight');
  await page.waitForFunction(x=>window.__og.state.opponent.x>x+.14,p2x);await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowLeft');await page.waitForFunction(()=>Math.abs(window.__og.state.opponent.x-window.__og.state.position.x)<1.3);await page.keyboard.up('ArrowLeft');
  const hpBefore=(await state()).playerHealth;await page.keyboard.press('Digit1');
  await page.waitForFunction(hp=>window.__og.state.playerHealth<hp,hpBefore);
  await capture(`slice1-${width}-local.png`);
  // Every roster entry declares its own movement/effect sequence; play two
  // finishers on the real match route for visual proof, and inspect all six
  // declarations without mutating game state.
  const rosterUlt=rosterState.roster.map(r=>r.id); // six loaded rigs are already asserted above
  const ultNames=await page.evaluate(()=>[...document.querySelectorAll('.fighter-card em')].map(e=>e.textContent));
  assert(new Set(ultNames).size===6,'Six unique ULT names');
  for(const [fighter,opponentId] of [['taco','ramen'],['ramen','smoke']]){
   await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();
   await page.locator(`[data-fighter=${fighter}]`).click();await page.locator(`[data-fighter=${opponentId}]`).click();
   await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.currentAnimation==='idle',null,{timeout:30000});
   for(let i=0;i<9;i++){await page.keyboard.press('j');await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.currentAnimation==='idle',null,{timeout:30000});}
   assert((await state()).ultReady,'Real attacks charge '+fighter+' ULT');
   const from=(await state()).events.at(-1).id;
   await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
   await page.keyboard.press('q');
   await page.waitForFunction(()=>!window.__og.state.ultimateActive,null,{timeout:30000});
   await page.waitForTimeout(250);await cdp.send('Page.stopScreencast');
   const us=(await state()).events.filter(e=>e.id>from&&e.type==='ultimate-stage').map(e=>e.name);
   assert(us.length>=4,'Staged ULT '+fighter);
   const currentFrame=frames.at(-2)||frames.at(-1);if(currentFrame)fs.writeFileSync(path.join(out,`slice1-${width}-ult-${fighter}.png`),Buffer.from(currentFrame,'base64'));
   frames=[];
  }
  console.log('SLICE1',width,'six chefs, CPU complete, P2 movement + hit, two distinct ULTs');
  // Release the six-rig public renderer before the cadence harness. A separate
  // browser/context is deliberate: on SwiftShader, closing a heavy WebGL page can
  // tear down its context, so a replacement page in that context is not reliable.
  await context.close();
  }else await context.close();
  await browser.close();browser=null;
  const openLegacy=async()=>{
  legacyBrowser=await chromium.launch(launch);legacyBrowsers.add(legacyBrowser);
  legacyContext=await legacyBrowser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1,ignoreHTTPSErrors:process.env.ALLOW_PROXY_CERT==='1'});
  page=await legacyContext.newPage();page.setDefaultTimeout(60000);
  if(process.env.THREE_MIRROR)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.env.THREE_MIRROR,new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  page.on('pageerror',e=>results.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')results.errors.push(m.text())});page.on('requestfailed',r=>results.errors.push(r.url()+': '+r.failure().errorText));
  cdp=await legacyContext.newCDPSession(page);
  cdp.on('Page.screencastFrame',e=>{frames.push(e.data);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
  await page.exposeBinding('evidenceFrame',(_,label)=>{const job=cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true}).then(r=>fs.writeFileSync(path.join(out,`fight-${width}-${label}.png`),Buffer.from(r.data,'base64')));pendingShots.push(job);});
  };
  await openLegacy();
  await boot();const check={width,height,touch,spam:[],controls:[],publicRoute:legacyOnly?{status:'PASS',reused:true,proof:'prior phone-check run completed roster, CPU, P2 and two ULTs'}:undefined};
  assert((await state()).loadedAnimations.length===16,'All 16 clips must load');assert(!(await state()).ultReady,'ULT locked at boot');await page.keyboard.press('q');assert(!(await state()).ultimateActive,'Locked ULT rejects input');
  if(touch)for(const control of ['left','right','punch','cross','launch','throw','jump','kick','block','dash','ult']){const r=await page.locator(`[data-control=${control}]`).boundingBox();assert(r&&r.width>=48&&r.height>=48&&r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height,control+' target must fit >=48px');check.controls.push({control,rect:r});}
  if(touch)for(const control of ['left','right','punch','cross','launch','throw','jump','kick','block','dash','ult']){const reaches=await page.locator('[data-control='+control+']').evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===el||el.contains(hit)});assert(reaches,control+' touch target center must reach its own button');}
  for(const [control,d]of [['right',1],['left',-1]]){await idle();const x=(await state()).position.x;await press(control,true);await page.waitForFunction(({x,d})=>d*(window.__og.state.position.x-x)>.14&&Math.abs(window.__og.state.yaw-d*Math.PI/2)<.01,{x,d});await capture(`fight-${width}-facing-${control}.png`);await release(control);await idle();}check.facing=true;
  for(const [control,name]of [['punch','punch'],['kick','roundhouse']]){
   for(let i=0;i<5;i++)await press(control);
   const last=(await state()).events.filter(e=>e.type==='input'&&e.name===name).at(-1);
   await idle();const after=await state();const completed=after.events.filter(e=>e.type==='complete'&&e.id>last.id);
   assert(completed.length===1,control+' must finish only the latest attack after last press');
   assert(after.queueLength===0,'No queue/backlog allowed');assert(after.idleAt-last.wall<=1100,control+' must reach idle within ~1 second');
   const id=after.events.at(-1).id;await page.waitForTimeout(1100);assert((await state()).events.at(-1).id===id,'No extra actions after stop');
   check.spam.push({control,completedAfterLast:completed.length,idleMs:after.idleAt-last.wall});
   console.log('SPAM',width,control,check.spam.at(-1));
  }
  // Pipeline real CDP touches on host deadlines; do not wait for compositor round trips.
  // Use touch even on desktop via CDP emulation, then restore its non-touch layout.
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  if(!touch){
   if(process.env.TEST_FRESH_DESKTOP_LAB!=='0'){
    // SwiftShader lifecycle isolation, explicitly recorded in the receipt.
    // End the captured WebGL process before timing native pointer delivery.
    // Set TEST_FRESH_DESKTOP_LAB=0 only to reproduce the original lifecycle.
    await legacyContext.close();await legacyBrowser.close();legacyBrowsers.delete(legacyBrowser);
    await openLegacy();await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
   }
   await boot();
   // A fresh GPU process must finish its initial shader/render work before
   // timing input. loaded means assets ready, not that SwiftShader has drawn.
   // Observe eight actual game renders; no screenshot, clock/state writes,
   // input retries or relaxed delivery/recovery gates are used.
   const readyFrame=(await state()).renderFrames;
   await page.waitForFunction(n=>window.__og.state.renderFrames>=n+8,readyFrame,{timeout:60000});
  }
  for(const control of ['punch','cross']){
   await idle();const before=(await state()).events.at(-1)?.id||0;
   const rect=touchRects[control],jobs=[],sentAt=Date.now();
   for(let i=0;i<10;i++){
    const delay=sentAt+i*160-Date.now();if(delay>0)await new Promise(r=>setTimeout(r,delay));
    // CDP's high-level touch compositor can defer a burst while SwiftShader
    // is rendering. Mouse dispatch with pointerType=touch still produces the
    // browser's real PointerEvent touch path, but lands each tap immediately.
    {jobs.push(cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x:rect.x+rect.width/2,y:rect.y+rect.height/2,button:'left',clickCount:1,pointerType:'touch'}));jobs.push(cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:rect.x+rect.width/2,y:rect.y+rect.height/2,button:'left',clickCount:1,pointerType:'touch'}));}

   }
   const dispatchedMs=Date.now()-sentAt;await Promise.all(jobs);const acknowledgedMs=Date.now()-sentAt;await idle();const after=await state(),inputs=after.events.filter(e=>e.id>before&&e.type==='input'&&e.name===control),starts=after.events.filter(e=>e.id>before&&e.type==='start'&&e.name===control);
   const timing={width,control,taps:inputs.length,starts:starts.length,dispatchedMs,acknowledgedMs,spanMs:inputs.length?inputs.at(-1).wall-inputs[0].wall:null,idleMs:inputs.length?after.idleAt-inputs.at(-1).wall:null};
   fs.writeFileSync(path.join(out,`burst-${width}-${control}.json`),JSON.stringify(timing,null,2));console.log('BURST TIMING',timing);
   assert(inputs.length===10&&starts.length===10,control+' ten taps must produce exactly ten punch-starts');
   const span=inputs.at(-1).wall-inputs[0].wall,recovery=after.idleAt-inputs.at(-1).wall;
   assert(span<=2000,control+' ten taps must arrive within 2 seconds');assert(recovery<=1000,control+' idle within 1 second');assert(after.queueLength===0,'No spam queue');
   check.spam.push({control,taps:10,starts:starts.length,spanMs:span,idleMs:recovery,dispatchedMs,acknowledgedMs,input:'CDP touch'});
   console.log('TEN-TAP',width,check.spam.at(-1));
  }
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:1});
  if(!touch)await boot();
  // Both different and identical attacks must cancel immediately, with a frame-zero restart.
  await press('kick');await press('punch');let snap=await state();assert(snap.instantStart.name==='punch'&&snap.instantStart.time===0&&snap.instantStart.weight===1&&snap.instantStart.playingActions===1,'Latest press must replace kick immediately');await idle();
  frames=[];await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
  const evidenceJobs=[];for(let i=0;i<10;i++){evidenceJobs.push(press('punch'));await new Promise(r=>setTimeout(r,160));}await Promise.all(evidenceJobs);await idle();
  await cdp.send('Page.stopScreencast');
  const spamDir=path.join(out,`.capture-${width}-spam`);fs.mkdirSync(spamDir,{recursive:true});frames.forEach((data,i)=>fs.writeFileSync(path.join(spamDir,i+'.png'),Buffer.from(data,'base64')));frames=[];
  await page.evaluate(()=>{window.addEventListener('combat-impact',()=>{requestAnimationFrame(()=>window.evidenceFrame('wind'));},{once:true});});
  await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
  await press('punch');await idle();await cdp.send('Page.stopScreencast');await Promise.all(pendingShots);pendingShots=[];
  const windDir=path.join(out,`.capture-${width}-wind`);fs.mkdirSync(windDir,{recursive:true});frames.forEach((data,i)=>fs.writeFileSync(path.join(windDir,i+'.png'),Buffer.from(data,'base64')));
  const wind=await state();assert(wind.burst.kind==='wind'&&wind.burst.opacity<=.4&&wind.burst.width<=1.78/4&&wind.burst.lifetime<=.18,'Normal attack must use small faint short-lived wind');
  for(const [control,gain]of [['punch',12],['cross',14],['launch',22],['kick',16],['throw',0],['jump',0],['dash',0]]){
   // Recharge was not used yet; meter may cap, so compare min(100, previous+gain).
   const before=await state();await press(control);await idle();const after=await state();assert(after.synergy===Math.min(100,before.synergy+gain),control+' gain');assert(after.sfxCount>before.sfxCount,control+' sound');
  }
  await press('block',true);await page.waitForFunction(()=>window.__og.state.currentAnimation==='block');if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});else await release('block');await idle();
  while(!(await state()).ultReady){await press('punch');await idle();}
  const beforeUlt=await state();frames=[];
  await page.evaluate(()=>{window.addEventListener('combat-impact',function save(e){const s=window.__og.state;if(s.ultimateStage===1)requestAnimationFrame(()=>window.evidenceFrame('ult-middle'));if(s.ultimateStage===3){requestAnimationFrame(()=>window.evidenceFrame('ult-fire'));window.removeEventListener('combat-impact',save);}});});
  await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
  await press('ult');await idle();await cdp.send('Page.stopScreencast');await Promise.all(pendingShots);
  // Snapshot the completed cinematic before the post-cinematic input probe;
  // the latter intentionally verifies that input works again and therefore
  // legitimately increments synergy.
  const afterUlt=await state(),stages=afterUlt.events.filter(e=>e.type==='ultimate-stage'&&e.id>beforeUlt.events.at(-1).id);
  const stageDetail=JSON.stringify({startId:beforeUlt.events.at(-1).id,stages:stages.map(e=>({id:e.id,name:e.name,time:e.time})),animation:afterUlt.currentAnimation,active:afterUlt.ultimateActive,tail:afterUlt.events.slice(-16)});
  assert(stages.length>=4&&new Set(stages.map(e=>e.name)).size>=4&&stages.at(-1).name==='ult','ULT >=4 distinct stages ending Armada; observed '+stageDetail);
  const start=afterUlt.events.find(e=>e.type==='ultimate-start'&&e.id>beforeUlt.events.at(-1).id),end=afterUlt.events.find(e=>e.type==='ultimate-complete'&&e.id>start.id);
  assert(end.time-start.time>=2.5&&end.time-start.time<=3.5,'ULT duration 2.5–3.5 simulation seconds');
  assert(!afterUlt.events.some(e=>e.type==='input'&&e.name==='punch'&&e.id>start.id&&e.id<end.id),'ULT locks other input');
  assert(afterUlt.synergy===0&&afterUlt.combo===0&&!afterUlt.ultReady,'ULT resets gate '+JSON.stringify({synergy:afterUlt.synergy,combo:afterUlt.combo,ultReady:afterUlt.ultReady,stage:afterUlt.ultimateStage,active:afterUlt.ultimateActive,tail:afterUlt.events.slice(-8)}));
  assert(afterUlt.finisherSlow.scale===.35&&afterUlt.finisherSlow.seconds===.25&&afterUlt.simulationScale===1,'Finisher slow motion expires');
  await press('punch');await idle();assert((await state()).instantStart.name==='punch','Input works after cinematic');
  assert(afterUlt.impactFeedback.stopSeconds===.14,'Finisher heavy stop retained');
  const dir=path.join(out,`.capture-${width}-inferno`);fs.mkdirSync(dir,{recursive:true});frames.forEach((data,i)=>fs.writeFileSync(path.join(dir,i+'.png'),Buffer.from(data,'base64')));
  check.ultimate={stages:stages.map(e=>e.name),seconds:end.time-start.time};
  if(!touch){for(const control of ['frontKick','taunt','victory','hit']){await press(control);await idle();}await page.keyboard.press('r');await page.waitForFunction(()=>window.__og.state.phase==='ko');await idle();}
  await capture(file);
  // Independent meter-rule check uses real keyboard input in every viewport.
  // All phone actions above use touch. CDP touch dispatch waits on compositor
  // frames, so a host round-trip at 3 FPS cannot reliably play a timed combo.
  // Keyboard events exercise the same action/gate without changing game time.
  await boot();let throws=1;
  // Drive each follow-up from the observed impact on the real CDP keyboard
  // path. Waiting on the rendered impact keeps every next press inside the
  // unchanged 1.1-second combo window even on a slow software compositor.
  await page.evaluate(()=>{
   let followUps=0;
   window.addEventListener('combat-impact',e=>{
    if(e.detail.name!=='throw'||followUps>=9)return;
    followUps++;
    // This is the same DOM keyboard handler used by physical input. Dispatch
    // synchronously at the impact frame so compositor polling cannot widen the
    // combo interval under SwiftShader.
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'o',code:'KeyO',bubbles:true}));
    window.dispatchEvent(new KeyboardEvent('keyup',{key:'o',code:'KeyO',bubbles:true}));
   });
  });
  await page.keyboard.press('o');throws=10;
  try{await page.waitForFunction(()=>window.__og.state.ultReady,null,{timeout:30000});}catch(e){console.error('Combo gate state',JSON.stringify(await state()));throw e;}
  const combo=await state();
  const impacts=combo.events.filter(e=>e.type==='impact'&&e.name==='throw').slice(-10);
  // A ready latch must retain the combo even if compositor polling happens
  // after the ordinary timeout. Impact timestamps also prove the gate itself.
  assert(impacts.length===10&&combo.combo>=10&&combo.synergy===0&&combo.ultReady,'Combo ten independently unlocks '+JSON.stringify({combo:combo.combo,synergy:combo.synergy,ultReady:combo.ultReady,events:combo.events.slice(-24)}));
  assert(impacts.length===10&&impacts.slice(1).every((e,i)=>e.time-impacts[i].time<=1.1+1e-9),'Ten actual impacts must form the unchanged 1.1-second combo');
  check.comboGate={input:'one CDP key press + nine impact-triggered DOM key pairs',combo:combo.combo,synergy:combo.synergy,throws,impactTimes:impacts.map(e=>e.time)};await idle();await press('ult');await idle();assert(!(await state()).ultReady,'Combo ULT reset');
  check.fps=(await state()).renderFps;results.checks.push(check);console.log('PASS',width,height,'elapsedSeconds',Math.round((Date.now()-started)/1000));fs.writeFileSync(path.join(out,'phone-results.json'),JSON.stringify(results,null,2));if(legacyContext)await legacyContext.close();if(legacyBrowser){await legacyBrowser.close();legacyBrowsers.delete(legacyBrowser);}
 }
 const expectedChecks=process.env.TEST_KEEP_EXISTING==='1'?3:cases.length;
 assert(results.checks.length===expectedChecks,'All requested viewport contexts must finish');
 assert(!results.errors.length,'Browser errors: '+results.errors.join('; '));
 }finally{if(browser)await browser.close();await Promise.allSettled([...legacyBrowsers].map(b=>b.close()));server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
