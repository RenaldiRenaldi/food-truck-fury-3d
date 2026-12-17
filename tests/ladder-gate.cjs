let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.fbx':'application/octet-stream','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8057),OUT='shots/ladder-20261217';
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const errors=[];let page=await browser.newPage({viewport:{width:1280,height:720}});page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
await context.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.addInitScript(()=>{try{localStorage.removeItem('ftf-records-v1');localStorage.removeItem('ftf-tutorial-seen');localStorage.setItem('ftf-difficulty','NORMAL')}catch{}});
const t0=Date.now();
await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const loadMs=Date.now()-t0;
const cdp=await page.context().newCDPSession(page);
const shot=async n=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(OUT+'/'+n,Buffer.from(r.data,'base64'));console.log('shot',n)};
const state=()=>page.evaluate(()=>window.__og.state);
const advance=async ms=>{await cdp.send('Emulation.setVirtualTimePolicy',{policy:'advance',budget:ms});await page.waitForTimeout(20);};
const waitFight=async()=>{for(let w=0;w<160&&(await state()).screen!=='fight';w++)await advance(500);await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});};
await shot('menu.png');
await page.locator('#play-menu').click();await page.waitForTimeout(300);
const modeText=await page.locator('#mode-dialog').innerText();
await page.locator('[data-mode=ladder]').click();await page.waitForTimeout(500);
await shot('ladder-select.png');
const pickLabel=await page.locator('#pick-label').innerText();
await page.locator('[data-fighter=taco]').click();
await waitFight();
const hud=await page.evaluate(()=>({tutorial:!document.querySelector('#tutorial-prompt').hidden,controls:getComputedStyle(document.querySelector('#controls-hint')).display,gamepad:getComputedStyle(document.querySelector('#gamepad-hint')).display,ladderHud:document.querySelector('#ladder-hud').textContent,state:window.__og.state}));
console.log('hud',JSON.stringify({tutorial:hud.tutorial,controls:hud.controls,ladderHud:hud.ladderHud,ladder:hud.state.ladder}));
const stages=[];let bossShot=false,fightShot=false,retries=0;
async function playMatch(){
 let rounds=[],guard=0,atk=0;const keys=['j','u','j','i','k','j','l','u'];
 while(guard++<1400){
  const s=await state();
  if(s.screen==='result'){
   rounds.push({reason:s.result?.reason,winner:s.result?.winner,wins:s.roundWins});
   if(s.matchComplete)break;
   await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pauseAndNotifyApplication'});
   await page.locator('#rematch').click();await waitFight();continue;
  }
  if(s.screen!=='fight'){await advance(400);continue;}
  const dx=(s.opponent?.x??0)-(s.position?.x??0),gap=Math.abs(dx),toward=dx>=0?'d':'a';
  if(s.ultReady){await page.keyboard.press('q');await advance(600);continue;}
  if(gap>1.55){await page.keyboard.press('e');await advance(350);}
  else if(gap>1.15){await page.keyboard.down(toward);await advance(300);await page.keyboard.up(toward);}
  else{await page.keyboard.press(keys[atk++%keys.length]);await advance(420);
   if(!fightShot&&atk===4){await shot('fight-action.png');fightShot=true;}
   if(!bossShot&&s.ladder?.boss&&atk===4){await shot('boss-fight.png');bossShot=true;}}
 }
 return rounds;
}
for(let stage=0;stage<8;stage++){
 const before=await state();
 const rounds=await playMatch();
 const s=await state();
 const rematchText=await page.locator('#rematch').innerText();
 const reasonText=await page.locator('#result-reason').innerText();
 const titleText=await page.locator('#result-title').innerText();
 stages.push({stage:before.ladder?.stage,opponent:before.ladder?.opponent,boss:before.ladder?.boss,rounds,rematchText,reasonText,titleText,records:s.records,gripAngleDeg:s.gripAngleDeg});
 console.log(JSON.stringify(stages[stages.length-1]));
 if(s.ladderCleared){await shot('ladder-champion.png');break;}
 await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pauseAndNotifyApplication'});
 if(rematchText==='RETRY STAGE'){if(++retries>3)break;}
 await page.locator('#rematch').click();await waitFight();
 const ns=await state();console.log('advanced to',JSON.stringify(ns.ladder));
}
const finalState=await state();
const stored=await page.evaluate(()=>({records:localStorage.getItem('ftf-records-v1'),tutorialSeen:localStorage.getItem('ftf-tutorial-seen')}));
// Virtual time freezes navigation on reload; a fresh page in the same
// context shares localStorage and loads under real time.
const page2=await page.context().newPage();await page2.goto(page.url(),{waitUntil:'domcontentloaded',timeout:240000});await page.close();page=page2;
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const afterReload=await state();
const gate={loadMs,firstModelVisibleMs:finalState.firstModelVisibleMs,firstFighterReadyMs:finalState.firstFighterReadyMs,modeText,pickLabel,hud:{tutorial:hud.tutorial,controls:hud.controls,gamepad:hud.gamepad,ladderHud:hud.ladderHud},stages,retries,records:finalState.records,stored,recordsAfterReload:afterReload.records,renderFps:finalState.renderFps,pixelRatio:finalState.pixelRatio,triangles:finalState.triangles,errors};
fs.writeFileSync(OUT+'/gate.json',JSON.stringify(gate,null,2));
console.log('GATE',JSON.stringify({loadMs,stages:stages.length,cleared:!!finalState.ladderCleared,records:finalState.records,renderFps:finalState.renderFps,pixelRatio:finalState.pixelRatio,errors}));
await browser.close();server.close();
if(errors.length||!hud.tutorial||hud.controls!=='none'||!finalState.ladderCleared)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
