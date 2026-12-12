// Street arena review: one fresh compositor frame per capture to avoid consuming a round in readback.
// Real input and original game timing; hit/KO evidence is retained on the rendered reaction frame.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const base=process.env.TEST_URL||'http://127.0.0.1:8053/';
const files=['index.html','src/main.js','src/market.js','src/wardrobe.js','style.css'];
const hashes=Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
const root=path.resolve('.'),out=path.resolve(process.env.TEST_OUTPUT||'shots/ronde-b/local');fs.mkdirSync(out,{recursive:true});
const sessions=new WeakMap();
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),pathname=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname),file=path.resolve(root,'.'+pathname);if(!file.startsWith(root)){res.writeHead(403);return res.end();}fs.readFile(file,(err,bytes)=>{res.writeHead(err?404:200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(err?'missing':bytes);});});
const state=page=>page.evaluate(()=>window.__og.state);
const capture=async(page,name)=>{
 const cdp=sessions.get(page),frames=[];
 const receive=e=>{frames.push(e);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});};
 cdp.on('Page.screencastFrame',receive);
 await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});
 try{const deadline=Date.now()+90000;while(frames.length<4&&Date.now()<deadline)await page.waitForTimeout(100);assert(frames.length>=4,'Four fresh compositor frames');fs.writeFileSync(path.join(out,name),Buffer.from(frames.at(-1).data,'base64'));}
 finally{await cdp.send('Page.stopScreencast');cdp.off('Page.screencastFrame',receive);}
 console.log('CAPTURE',name,'fresh frames',frames.length);
};
const boot=async(page)=>{await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:120000});await page.waitForFunction(()=>document.querySelector('.load-progress').hidden,null,{timeout:30000});await page.waitForFunction(()=>window.__og.state.menuRendered===true,null,{timeout:30000});};
const chooseMood=async(page,mood)=>{await page.locator(`[data-arena-variant=\"${mood}\"]`).click();await page.waitForFunction(v=>window.__og.state.arenaVariant===v&&window.__og.state.menuRendered===true,mood);};
const retainReaction=async(page,kind)=>page.evaluate(kind=>{
 window.__crowdFrames=[];let remaining=900;
 const sample=()=>{const s=window.__og.state;if(s.crowdCheering&&s.crowdReaction?.kind===kind&&performance.now()>s.crowdReaction.until-(kind==='ko'?5900:2500)){const c=document.querySelector('#game');window.__crowdFrames.push({state:JSON.parse(JSON.stringify(s)),pixels:(()=>{const f=document.querySelector('#combat-fx'),copy=document.createElement('canvas');copy.width=c.clientWidth;copy.height=c.clientHeight;const ctx=copy.getContext('2d');ctx.drawImage(c,0,0,copy.width,copy.height);ctx.drawImage(f,0,0,copy.width,copy.height);return copy.toDataURL('image/png');})()});}if(window.__crowdFrames.length<1&&--remaining)requestAnimationFrame(sample);};requestAnimationFrame(sample);
},kind);
const saveReaction=async(page,name)=>{await page.waitForFunction(()=>window.__crowdFrames.length>=1,null,{timeout:60000});const frames=await page.evaluate(()=>window.__crowdFrames);for(const [i,f]of frames.entries()){fs.writeFileSync(path.join(out,`${name}-${i}.png`),Buffer.from(f.pixels.split(',')[1],'base64'));}fs.writeFileSync(path.join(out,name+'-states.json'),JSON.stringify(frames.map(f=>f.state),null,2));};
const startLocal=async(page)=>{console.log('START LOCAL');await page.locator('[data-mode="local"]').click();await page.locator('[data-fighter="taco"]').click();await page.locator('[data-fighter="ramen"]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight',null,{timeout:60000});console.log('FIGHT STARTED');};
async function run(){
 await new Promise(r=>server.listen(8053,'127.0.0.1',r));
 const result={url:base,hashes,viewports:[],desktop:{variants:[],crowdReaction:null,naturalKO:null},errors:[]};
 try{
  const viewports=process.env.TEST_VIEWPORTS?process.env.TEST_VIEWPORTS.split(',').map(Number).map(width=>width===1024?[1024,576]:width===390?[390,844]:width===844?[844,390]:null):[[1024,576],[390,844],[844,390]];
  if(viewports.some(v=>!v))throw new Error('Unsupported TEST_VIEWPORTS entry');
  for(const [width,height] of viewports){
   const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
   try{
    const context=await browser.newContext({viewport:{width,height},hasTouch:width<900});let page;const errors=[],loaded={},responses=[];page=null;
    const observe=async next=>{page=next;page.setDefaultTimeout(30000);sessions.set(page,await page.context().newCDPSession(page));page.on('response',r=>{const pathname=new URL(r.url()).pathname;const f=files.find(f=>pathname.endsWith('/'+f)||(f==='index.html'&&r.request().resourceType()==='document'&&pathname.endsWith('/')));if(f)responses.push(r.body().then(b=>{loaded[f]=crypto.createHash('sha256').update(b).digest('hex');}));});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});};
    const openPage=async()=>{const next=await context.newPage();await observe(next);await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,'node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));return page;};
    await openPage();
    if(process.env.TEST_HOSTED_CURL==='1')await context.route(base+'**',async route=>{
     const url=route.request().url();const {execFile}=require('node:child_process');
     const bytes=await new Promise((resolve,reject)=>execFile('curl',['--fail','-LsS','--retry','3','--max-time','90',url],{maxBuffer:20000000,encoding:'buffer'},(e,stdout)=>e?reject(e):resolve(stdout)));
     const ext=path.extname(new URL(url).pathname);await route.fulfill({body:bytes,contentType:mime[ext]||(ext==='.glb'?'model/gltf-binary':'text/html')});
    });
    await boot(page);
    console.log('LIVE BOOT',width,height);
    const initial=await state(page);assert.equal(initial.crowdCount,27,'Market crowd is part of the rendered scene');
    if(width===1024){
     for(const mood of ['senja','hujan','festival']){
      console.log('MOOD',mood);await chooseMood(page,mood);await page.waitForTimeout(350);
      const variantState=await state(page);assert.equal(variantState.arenaVariant,mood);assert.equal(variantState.rain,mood==='hujan');
      await capture(page,`desktop-${mood}-title.png`);
      result.desktop.variants.push({mood,crowd:variantState.crowdCount,rain:variantState.rain});
      if(mood==='senja'){
       await startLocal(page);await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.currentAnimation==='idle',null,{timeout:30000});
       await capture(page,'desktop-senja-fight.png');
       fs.copyFileSync(path.join(out,'desktop-senja-fight.png'),path.join(out,'desktop-crowd-idle.png'));
       await page.keyboard.press('Escape');await startLocal(page);
       const spacing=(await state(page)).spacing;
       if(spacing>1.12){await page.keyboard.down('d');try{await page.waitForFunction(()=>window.__og.state.spacing<=1.12,null,{timeout:12000});}finally{await page.keyboard.up('d');}}
       const beforeReaction=(await state(page)).crowdReaction?.serial||0;await retainReaction(page,'hit');await page.keyboard.press('k');
       console.log('ROUNDHOUSE',JSON.stringify({beforeReaction,spacing:(await state(page)).spacing}));
       await page.waitForFunction(n=>window.__og.state.crowdReaction?.serial>n,beforeReaction,{timeout:60000});
       console.log('CROWD REACTED');await saveReaction(page,'desktop-hit-crowd');

       result.desktop.crowdReaction=await page.evaluate(()=>({kind:window.__crowdFrames[0].state.crowdReaction.kind,cheering:window.__crowdFrames[0].state.crowdCheering}));
       await page.keyboard.press('Escape');await startLocal(page);
       await page.keyboard.down('d');try{await page.waitForFunction(()=>window.__og.state.spacing<=1.12,null,{timeout:12000});}finally{await page.keyboard.up('d');}
       await retainReaction(page,'ko');let strikes=0;
       while((await state(page)).screen==='fight'&&strikes<24){
        await page.waitForFunction(()=>window.__og.state.screen!=='fight'||window.__og.state.currentAnimation==='idle',null,{timeout:60000});
        if((await state(page)).screen!=='fight')break;
        await page.keyboard.press('o');strikes++;
       }
       await page.waitForFunction(()=>['finish','result'].includes(window.__og.state.screen),null,{timeout:60000});

       await saveReaction(page,'desktop-ko-crowd');await capture(page,'desktop-natural-ko-reaction.png');
       await page.waitForFunction(()=>window.__og.state.screen==='result',null,{timeout:60000});
       await page.waitForTimeout(800);const ko=await state(page);assert.equal(ko.crowdCheering,true,'Victory screen sustains cheering');assert.equal(ko.crowdReaction.kind,'victory');assert.equal(ko.result.reason,'KO','Fight ended in a natural knockout');
       await capture(page,'desktop-natural-ko-both-fighters.png');result.desktop.naturalKO={reason:ko.result.reason,winner:ko.result.winner,cameraDistance:ko.cameraDistance,strikes};
       await page.locator('#result-panel [data-menu]').click();await page.waitForFunction(()=>window.__og.state.screen==='title');
      }else{
       await startLocal(page);await page.waitForFunction(()=>window.__og.state.screen==='fight',null,{timeout:60000});
       await page.waitForTimeout(500);await capture(page,`desktop-${mood}-fight.png`);
       await page.locator('#back-menu').click();await page.waitForFunction(()=>window.__og.state.screen==='title');
      }
      if(mood!=='festival'){await page.close();await openPage();await boot(page);}
     }
    }else{
     await capture(page,`viewport-${width}x${height}-title.png`);
     await startLocal(page);await page.waitForFunction(()=>window.__og.state.screen==='fight',null,{timeout:60000});
     await page.waitForTimeout(500);await capture(page,`viewport-${width}x${height}-fight.png`);
     const s=await state(page);result.viewports.push({width,height,variant:s.arenaVariant,crowd:s.crowdCount,errors});
    }
    await Promise.all(responses);assert.deepEqual(loaded,hashes,'Browser-loaded runtime matches checkout');
    assert.deepEqual(errors,[],`No browser errors at ${width}x${height}`);if(width===1024)result.desktop.errors=errors;
    await browser.close();
   }catch(e){await browser.close();throw e;}
  }
  assert.equal(result.desktop.variants.length,3);assert.equal(result.desktop.crowdReaction?.cheering,true);assert.equal(result.desktop.naturalKO?.reason,'KO');
  fs.writeFileSync(path.join(out,'live-results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }finally{server.close();}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1;});
