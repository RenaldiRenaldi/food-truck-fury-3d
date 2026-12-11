// Keep five character rigs on the wire while the first chef becomes pickable.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http');
const assert=(ok,message)=>{if(!ok)throw new Error(message)};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.glb':'model/gltf-binary','.fbx':'application/octet-stream'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
(async()=>{
 await new Promise(resolve=>server.listen(8014,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
 const out=process.env.TEST_OUTPUT||'shots/loading-progressive';fs.mkdirSync(out,{recursive:true});
 const results=[];
 try{
  for(const [width,height] of [[390,844],[844,390],[1024,576]]){
   const held=[];let releaseOthers=false;
   const errors=[],page=await browser.newPage({viewport:{width,height},hasTouch:width<900});page.setDefaultTimeout(180000);
   await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(route.request().url()).pathname.split('/three@0.160.0/')[1]))}));
   await page.route('**/assets/models/**',async route=>{
    const url=route.request().url();
    if(!releaseOthers&&!url.includes('/animations/')&&!url.includes('rocketbox-sports-male-01.glb')&&!url.includes('rocketbox-sports-male-01-mixamo.fbx')){
     held.push(route);return;
    }
    await route.continue();
   });
   page.on('pageerror',error=>errors.push(error.message));
   page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
   await page.goto('http://127.0.0.1:8014/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__og?.state.loaded===false&&document.querySelector('#loading-gate'));
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const title=await page.evaluate(()=>({text:document.querySelector('#loading-gate').textContent,buttons:[...document.querySelectorAll('[data-mode]')].map(b=>b.disabled),progress:Number(document.querySelector('.load-progress').getAttribute('aria-valuenow'))}));
   assert(title.text==='LOADING FIGHTERS… 0/6'&&title.buttons.every(b=>!b)&&title.progress===0,'Title renders immediately with truthful progress while rigs are pending');
   await page.screenshot({path:path.join(out,`${width}-title-loading.png`)});
   await page.locator('[data-mode=cpu]').click();
   await page.waitForFunction(()=>window.__og.state.modelsReady===1,null,{timeout:180000});
   const usable=await page.evaluate(()=>window.__og.state.titleToUsableMs);
   assert(Number.isFinite(usable)&&usable>=0,'Title-to-usable time is measured');
   assert(await page.locator('[data-mode=cpu]').isEnabled(),'Mode selection is usable before the roster finishes');
   await page.waitForFunction(()=>document.querySelector('[data-fighter=taco] img')?.getAttribute('src')?.startsWith('data:image/png'));
   const progressive=await page.evaluate(()=>({ready:window.__og.state.fightersReady,loaded:window.__og.state.loaded,cards:[...document.querySelectorAll('.fighter-card')].map(b=>({id:b.dataset.fighter,disabled:b.disabled,loading:b.classList.contains('is-loading')})),progress:document.querySelector('.load-progress').getAttribute('aria-valuenow')}));
   assert(!progressive.loaded&&progressive.ready<6&&progressive.cards.length===6&&progressive.cards.filter(card=>!card.loading).length===1,'One model is selectable while the other five remain skeletons: '+JSON.stringify(progressive));
   assert(!progressive.cards[0].disabled&&progressive.cards.slice(1).every(card=>card.disabled&&card.loading),'Only the completed model is pickable and five have visible skeleton cards');
   const firstPick=await page.evaluate(()=>window.__og.state.vsCpuToFirstPickableCardMs);
   assert(Number.isFinite(firstPick)&&firstPick>=0,'VS CPU-to-first-pickable-card time is measured');
   await page.screenshot({path:path.join(out,`${width}-select-progressive.png`)});
   await page.locator('[data-fighter=taco]').click();
   assert(await page.locator('[data-fighter=taco]').isDisabled(),'First pick is retained across later card updates');
   for(const route of held)await route.continue();releaseOthers=true;
   await page.waitForFunction(()=>window.__og.state.loaded===true,null,{timeout:180000});
   await page.waitForFunction(()=>document.querySelector('[data-fighter=smoke] img')?.getAttribute('src')?.startsWith('data:image/png'));
   assert(await page.locator('[data-fighter=taco]').isDisabled(),'First selection stays locked after all remaining cards arrive');
   const progress=await page.evaluate(()=>({labels:[...document.querySelectorAll('.fighter-card')].map(b=>b.dataset.fighter),allReady:window.__og.state.fightersReady,progress:Number(document.querySelector('.load-progress').getAttribute('aria-valuenow'))}));
   assert(progress.allReady===6&&progress.progress===6&&progress.labels.length===6,'All six individual cards eventually become ready');
   assert(await page.locator('.load-progress').isHidden()&&await page.locator('#loading-gate').isHidden(),'Completed loading bar and label must be hidden');
   await page.screenshot({path:path.join(out,`${width}-select-ready.png`)});
   await page.locator('[data-fighter=ramen]').click();
   await page.waitForFunction(()=>window.__og.state.screen==='fight');
   await page.screenshot({path:path.join(out,`${width}-fight.png`)});
   assert(errors.length===0,errors.join('\n'));
   results.push({width,height,titleToUsableMs:usable,vsCpuToFirstPickableCardMs:firstPick,loading:title,progressive,complete:progress,errors});
   await page.close();
  }
  const receipt={result:'PASS',scenario:'five model and all character rig requests held; first model enables card and first pick; shared animation rigging continues in background',viewports:results};
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
