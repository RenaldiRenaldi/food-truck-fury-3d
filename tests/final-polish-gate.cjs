let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const fs=require('fs'),path=require('path'),http=require('http');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
const PORT=+(process.env.PORT||8047),OUT='shots/final-polish-20261216';
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));fs.mkdirSync(OUT,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const errors=[],page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>{const f=path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]);r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)})});
await page.goto('http://127.0.0.1:'+PORT+'/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:240000});
const cdp=await page.context().newCDPSession(page);
const shot=async n=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(OUT+'/'+n,Buffer.from(r.data,'base64'));console.log('shot',n)};
const state=()=>page.evaluate(()=>window.__og.state);
const advance=async ms=>{await cdp.send('Emulation.setVirtualTimePolicy',{policy:'advance',budget:ms});await page.waitForTimeout(30);};
await page.locator('#options-menu').click();await page.waitForTimeout(400);await shot('options.png');
const optState=await page.evaluate(()=>({volume:document.querySelector('#volume').value,difficulty:document.querySelector('#options-difficulty').textContent,state:window.__og.state}));
await page.locator('#volume').fill('40');await page.waitForTimeout(200);
const volState=await page.evaluate(()=>window.__og.state.masterVolume);
await page.locator('#options-difficulty').click();await page.waitForTimeout(200);
const diffState=await page.evaluate(()=>window.__og.state.cpuDifficulty);
await page.locator('#options-difficulty').click();await page.locator('#options-difficulty').click(); // back to NORMAL
await page.locator('#options-dialog [data-close-dialog]').click();await page.waitForTimeout(300);
console.log('options',JSON.stringify({optState:{volume:optState.volume,difficulty:optState.difficulty},volState,diffState}));
const matches=[['taco','ramen'],['kebab','dessert'],['sashimi','smoke'],['dessert','taco'],['smoke','sashimi']];
const results=[];let whiffTest=null;
for(let m=0;m<matches.length;m++){
 const [me,opp]=matches[m];
 if(m>0){await page.locator('#result-panel [data-menu]').click();await page.waitForTimeout(400);}
 await page.locator('#play-menu').click();await page.locator('[data-mode=cpu]').click();await page.waitForTimeout(500);
 if(m===0)await shot('select.png');
 await page.locator(`[data-fighter=${me}]`).click();await page.locator(`[data-fighter=${opp}]`).click();
 for(let w=0;w<120&&(await state()).screen!=='fight';w++)await advance(500);
 await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
 if(m===0){ // whiff farm test at starting spacing
   for(let i=0;i<3;i++){await page.keyboard.press('j');await advance(700);}
   const s=await state();whiffTest={combo:s.combo,synergy:s.synergy,spacing:s.spacing};
   console.log('whiff',JSON.stringify(whiffTest));
 }
 let dealt=0,lastEnemy=null,rounds=[],guard=0,atk=0;
 const keys=['j','u','j','i','k','j','l','u'];
 while(guard++<900){
   const s=await state();
   if(s.screen==='result'){
     rounds.push({reason:s.result?.reason,winner:s.result?.winner,wins:s.roundWins});
     if(m===0&&rounds.length===1)await shot('result.png');
     if(s.matchComplete)break;
     await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pauseAndNotifyApplication'});
     await page.locator('#rematch').click();
     for(let w=0;w<120&&(await state()).screen!=='fight';w++)await advance(500);
     await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pause'});
     lastEnemy=null;continue;
   }
   if(s.screen!=='fight'){await advance(400);continue;}
   if(lastEnemy!==null&&s.rivalHealth<lastEnemy)dealt+=lastEnemy-s.rivalHealth;
   lastEnemy=s.rivalHealth;
   const dx=(s.opponent?.x??0)-(s.position?.x??0),gap=Math.abs(dx),toward=dx>=0?'d':'a';
   if(s.ultReady){await page.keyboard.press('q');await advance(600);continue;}
   if(gap>1.55){await page.keyboard.press('e');await advance(350);}
   else if(gap>1.15){await page.keyboard.down(toward);await advance(300);await page.keyboard.up(toward);}
   else{await page.keyboard.press(keys[atk++%keys.length]);await advance(420);
     if(m===0&&atk===3)await shot('fight.png');}
 }
 const s=await state();
 results.push({match:`${me} vs ${opp}`,rounds,dealt:Math.round(dealt),sfx:s.sfxCounts,gripAngleDeg:s.gripAngleDeg});
 console.log(JSON.stringify(results[results.length-1]));
 await cdp.send('Emulation.setVirtualTimePolicy',{policy:'pauseAndNotifyApplication'});
}
const finalState=await state();fs.writeFileSync(OUT+'/gate.json',JSON.stringify({whiffTest,results,errors,options:{volume:optState.volume,difficulty:optState.difficulty,volState,diffState},audio:finalState.audio,announcerVoice:finalState.announcerVoice,pixelRatio:finalState.pixelRatio,renderFps:finalState.renderFps,cpuDifficulty:finalState.cpuDifficulty,masterVolume:finalState.masterVolume},null,2));
console.log('errors',errors);await browser.close();server.close();if(errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
