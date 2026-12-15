// Numeric body-proportion audit on the exact production rig builder. Images
// are written for the parent's visual gate but never opened here.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/body-20261215/audit';fs.mkdirSync(out,{recursive:true});
const capture=process.env.CAPTURE!=='0';
const strict=process.env.STRICT!=='0';
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname,f=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8067,'127.0.0.1',r));let browser;const report={mode:'script-based proportion inspection on the exact production rig; images written but never opened',chefs:{},ranges:{head:[.13,.15],legs:[.47,.52],shoulders:[.24,.30]},errors:[],failures:[]};
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  await page.goto('http://127.0.0.1:8067/tests/body-review.html');await page.waitForFunction(()=>window.review?.ready);
  for(const id of (process.env.TEST_CHEFS||'taco,ramen,kebab,dessert,sashimi,smoke').split(',')){
   await page.evaluate(id=>window.review.pose(id,'idle',0.05,0),id);
   const row=await page.evaluate(id=>window.review.measure(id,0.05),id);
   const inRange=(v,[a,b])=>v>=a&&v<=b;
   // Head is gated on crown-above-head-joint (the head bone's own domain);
   // the chin-to-crown bbox is reported alongside as a second reading.
   const checks={head:inRange(row.head.crownFromBone,report.ranges.head),legs:inRange(row.legs.ratio,report.ranges.legs),shoulders:inRange(row.shoulders.ratio,report.ranges.shoulders)};
   for(const [k,ok]of Object.entries(checks))if(!ok)report.failures.push(`${id}: ${k} ratio ${JSON.stringify(k==='head'?row.head.crownFromBone:k==='legs'?row.legs.ratio:row.shoulders.ratio)} outside ${report.ranges[k]}`);
   row.checks=checks;
   const sil=await page.evaluate(id=>window.review.silhouette(id),id);
   row.silhouette={bodyPxHeight:sil.bodyPxHeight,bands:sil.rows.map(r=>({frac:r.frac,worldWidth:r.worldWidth,rgb:r.rgb}))};
   report.chefs[id]=row;
   console.log(id.toUpperCase(),JSON.stringify({sil:row.silhouette.bands.filter((b,i)=>i%4===0).map(b=>b.worldWidth),head:row.head.crownFromBone,chinToCrown:row.head.ratio,legs:row.legs.ratio,shoulders:row.shoulders.ratio,chest:row.chest.ratio,hips:row.hips.ratio,skin:row.skin,hem:row.hem,trousers:row.trousers.map(t=>({n:t.name,r:t.radii||[t.top,t.bottom],flat:t.flat,minY:t.minY,maxY:t.maxY})),tools:row.tools}));
   if(capture){
    await page.evaluate(id=>window.review.pose(id,'idle',0.05,0),id);await page.screenshot({path:`${out}/${id}-idle.png`});
    await page.evaluate(id=>window.review.pose(id,'idle',0.05,1),id);await page.screenshot({path:`${out}/${id}-idle-side.png`});
   }
  }
  // Real 1024x576 fight frame from the shipped game, written for the parent's
  // visual gate (never opened here).
  if(capture){
   await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
   await page.goto('http://127.0.0.1:8067/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__og?.state.loaded||window.__og?.state.phase==='error');
   assert(await page.evaluate(()=>window.__og.state.loaded),'fight boot failed');
   await page.locator('#play-menu').click();
   await page.locator('[data-mode=local]').click();
   await page.locator('[data-fighter=taco]').click();
   await page.locator('[data-fighter=ramen]').click();
   await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<57);
   const fightState=()=>page.evaluate(()=>({screen:window.__og.state.screen,selection:window.__og.state.selection,spacing:window.__og.state.spacing,cameraDistance:window.__og.state.cameraDistance,timerSeconds:window.__og.state.timerSeconds}));
   report.fightBefore=await fightState();
   // A full-page screenshot costs ~57 s on SwiftShader, long enough for the
   // match clock to expire. Read the rendered fight canvas in-frame instead.
   const png=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const game=document.querySelector('#game'),fx=document.querySelector('#combat-fx'),shot=document.createElement('canvas');
    shot.width=game.width;shot.height=game.height;const g=shot.getContext('2d');
    g.drawImage(game,0,0);g.drawImage(fx,0,0,shot.width,shot.height);
    resolve(shot.toDataURL('image/png'));
   })));
   assert(png.length>50000,'fight canvas capture looks blank');
   fs.writeFileSync(`${out}/fight-1024.png`,Buffer.from(png.split(',')[1],'base64'));
   report.fight=await fightState();
  }
  assert.deepEqual(report.errors,[]);
  fs.writeFileSync(`${out}/results.json`,JSON.stringify(report,null,2));
  if(strict&&report.failures.length)throw new Error(report.failures.join('\n'));
  console.log('BODY AUDIT',report.failures.length?'FAIL':'PASS');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
