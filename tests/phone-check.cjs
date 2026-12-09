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
  for(const [width,height,touch,file]of [[390,844,true,'phone-portrait.png'],[844,390,true,'phone-landscape.png'],[1024,576,false,'desktop-1024.png'],[1024,576,true,'touch-wide-1024.png']]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1,ignoreHTTPSErrors:process.env.ALLOW_PROXY_CERT==='1'});
   const page=await context.newPage(); page.setDefaultTimeout(60000);
   if(process.env.THREE_MIRROR)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.env.THREE_MIRROR,new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
   page.on('pageerror',e=>results.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'){results.errors.push(m.text());console.error('BROWSER',m.text())}});page.on('requestfailed',r=>results.errors.push(r.url()+': '+r.failure().errorText));
   await page.goto(base,{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(()=>window.__og?.state.loaded||window.__og?.state.phase==='error',null,{timeout:120000});
   assert(await page.evaluate(()=>window.__og.state.loaded),'Assets did not load');
   const stage=await page.locator('#stage').boundingBox();
   if(touch)assert(Math.abs(stage.height-height)<2 && Math.abs(stage.width-width)<2,'Touch stage must fill viewport');
   const check={width,height,touch,stage,controls:[]};
   const idle=()=>page.waitForFunction(()=>window.__og.state.currentAnimation==='idle',null,{timeout:60000});
   if(touch){
    assert(await page.evaluate(()=>document.body.classList.contains('touch')),'Touch capability was not detected');
    const cdp=await context.newCDPSession(page);
    for(const [control,animation]of [['punch','punch'],['kick','roundhouse'],['block','block'],['left','walk'],['right','walk']]){
     await idle();const rect=await page.locator(`[data-control=${control}]`).boundingBox();
     assert(rect&&rect.width>=48&&rect.height>=48&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=height,control+' must be visible, in viewport and at least 48px');
     const before=await page.evaluate(()=>window.__og.state.position.x);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1}]});
     await page.waitForFunction(n=>window.__og.state.currentAnimation===n,animation,{timeout:10000});
     if(animation==='walk')await page.waitForFunction(({x,d})=>d*(window.__og.state.position.x-x)>.1,{x:before,d:control==='left'?-1:1},{timeout:10000});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     if(animation==='walk'||animation==='block')await idle();
     check.controls.push({control,animation,target:rect,passed:true});
    }
    // Cancellation must release the held guard, too.
    await idle();const rect=await page.locator('[data-control=block]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+26,y:rect.y+26,id:2}]});
    await page.waitForFunction(()=>window.__og.state.currentAnimation==='block');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await idle();check.cancelReleased=true;
   }else{
    assert(!await page.locator('#touch-controls').isVisible(),'Non-touch desktop controls should be hidden');
    for(const[key,animation]of [['j','punch'],['k','roundhouse'],['d','walk']]){
     await idle();await page.keyboard.down(key);await page.waitForFunction(n=>window.__og.state.currentAnimation===n,animation,{timeout:10000});await page.keyboard.up(key);check.controls.push({key,animation,passed:true});
    }
    await idle();
   }
   await page.screenshot({path:path.join(out,file)});results.checks.push(check);console.log('PASS',width,height,touch?'touch':'keyboard');
   await context.close();
  }
  assert(!results.errors.length,'Browser errors: '+results.errors.join('; '));
  fs.writeFileSync(path.join(out,'phone-results.json'),JSON.stringify(results,null,2));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
