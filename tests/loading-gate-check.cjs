// Hold every model request so the loading menu can be exercised before readiness.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http');
const assert=(ok,message)=>{if(!ok)throw new Error(message)};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg','.glb':'model/gltf-binary','.fbx':'application/octet-stream'};
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname;const file=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(file,(e,data)=>{res.writeHead(e?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(e?'Not found':data)})});
(async()=>{
 await new Promise(resolve=>server.listen(8014,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
 const out='shots/loading-gate';fs.mkdirSync(out,{recursive:true});
 const results=[];
 try{
  for(const [width,height] of [[390,844],[844,390],[1024,576]]){
   let releaseAssets;const assetsHeld=new Promise(resolve=>{releaseAssets=resolve;});
   const errors=[],page=await browser.newPage({viewport:{width,height},hasTouch:width<900});page.setDefaultTimeout(180000);
   await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(route.request().url()).pathname.split('/three@0.160.0/')[1]))}));
   await page.route('**/assets/models/**',async route=>{await assetsHeld;await route.continue();});
   page.on('pageerror',error=>errors.push(error.message));
   page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
   await page.goto('http://127.0.0.1:8014/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__og?.state.loaded===false&&document.querySelector('#loading-gate'));
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const loading=await page.evaluate(()=>({loaded:window.__og.state.loaded,disabled:[...document.querySelectorAll('[data-mode]')].map(button=>button.disabled),status:document.querySelector('#loading-gate').textContent,titleVisible:!document.querySelector('#title-panel').hidden,selectVisible:!document.querySelector('#select-panel').hidden,cards:document.querySelectorAll('.fighter-card').length}));
   assert(loading.disabled.length===2&&loading.disabled.every(Boolean),'Both mode buttons stay disabled while loading');
   assert(loading.status==='LOADING FIGHTERS… 0/6','Loading status shows fighter progress');
   assert(loading.titleVisible&&!loading.selectVisible&&loading.cards===0,'Loading menu remains visible before readiness');
   const box=await page.locator('[data-mode=cpu]').boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
   assert(await page.locator('#select-panel').isHidden(),'A real tap cannot open select before readiness');
   await page.screenshot({path:path.join(out,`${width}-loading.png`)});
   let fallback=null;
   if(width===390){
    // Exercise the defensive path where a caller reaches select despite the disabled gate.
    await page.locator('[data-mode=cpu]').evaluate(button=>{button.disabled=false;button.click();});
    fallback=await page.evaluate(()=>({visible:!document.querySelector('#select-panel').hidden,cards:document.querySelectorAll('.fighter-card').length,message:document.querySelector('[data-loading-placeholder]')?.textContent}));
    assert(fallback.visible&&fallback.cards===0&&fallback.message==='LOADING FIGHTERS… 0/6','Early select must show an in-grid loading placeholder: '+JSON.stringify(fallback));
    await page.screenshot({path:path.join(out,'390-select-loading.png')});
   }
   await page.evaluate(()=>{const gate=document.querySelector('#loading-gate');window.__gateProgress=[gate.textContent];new MutationObserver(()=>window.__gateProgress.push(gate.textContent)).observe(gate,{childList:true,characterData:true,subtree:true});});
   releaseAssets();
   await page.waitForFunction(()=>window.__og?.state.loaded===true,null,{timeout:180000});
   if(width!==390)await page.locator('[data-mode=cpu]').click();
   await page.waitForFunction(()=>document.querySelectorAll('.fighter-card').length===6);
   const ready=await page.evaluate(()=>({loaded:window.__og.state.loaded,screen:window.__og.state.screen,visible:!document.querySelector('#select-panel').hidden,titleVisible:!document.querySelector('#title-panel').hidden,cards:[...document.querySelectorAll('.fighter-card')].map(card=>card.dataset.fighter),buttons:[...document.querySelectorAll('[data-mode]')].map(button=>button.disabled),progress:window.__gateProgress}));
   assert(ready.loaded&&ready.screen==='select'&&ready.visible&&!ready.titleVisible,'Loaded cards stay on the select screen without redirect');
   assert(ready.cards.length===6&&ready.buttons.every(disabled=>!disabled),'Six fighter cards appear and mode controls unlock');
   assert(ready.progress.includes('LOADING FIGHTERS… 6/6'),'Progress reaches six of six before readiness');
   const progressCount=value=>Number(value.slice(value.lastIndexOf(' ')+1).split('/')[0]);
   assert(ready.progress.every((value,index)=>index===0||progressCount(value)>=progressCount(ready.progress[index-1])),'Fighter progress never decreases');
   await page.screenshot({path:path.join(out,`${width}-select-ready.png`)});
   assert(errors.length===0,errors.join('\n'));
   results.push({width,height,loading,earlySelect:fallback,ready,errors});
   await page.close();
  }
  console.log(JSON.stringify({result:'PASS',scenario:'slow model requests; real early tap blocked; defensive early-select placeholder fills in place',viewports:results},null,2));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
