// Public menu route and explicit ULT captures; no game-state or clock writes.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const server=http.createServer((req,res)=>{
 const file=path.resolve('.'+(req.url==='/'?'/index.html':req.url));
 fs.readFile(file,(error,data)=>{res.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(error?'Missing':data);});
});
(async()=>{
 await new Promise(r=>server.listen(8013,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
 const errors=[],receipt={errors,shots:[],ultimates:[]};
 try{
  const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(90000);
  if(process.env.THREE_MIRROR)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.env.THREE_MIRROR,new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('requestfailed',r=>errors.push(r.url()));
  const cdp=await page.context().newCDPSession(page);
  async function capture(name){const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});fs.writeFileSync(path.join('shots',name),Buffer.from(r.data,'base64'));receipt.shots.push(name);console.log('CAPTURE',name);}
  await page.exposeBinding('saveUlt',(_,id,data)=>{
   // Synchronous canvas readback in the rendered impact frame avoids a CDP
   // round trip advancing a slow software renderer past the transient effect.
   const name=`slice1-ult-${id}.png`;fs.writeFileSync(path.join('shots',name),Buffer.from(data.png.split(',')[1],'base64'));
   receipt.shots.push(name);receipt.ultimates.push({id,capture:'game canvas + FX canvas; DOM HUD excluded',state:data.state});console.log('CAPTURE',name);
  });
  await page.goto('http://127.0.0.1:8013/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__og?.state.loaded);
  if(!process.env.EVIDENCE_ULT_ONLY){
  await capture('slice1-title.png');await page.locator('[data-mode=local]').click();await capture('slice1-select.png');
  for(const [p1,p2]of [['taco','ramen'],['kebab','dessert'],['sashimi','smoke']]){
   if(p1!=='taco'){await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();}
   await page.locator(`[data-fighter=${p1}]`).click();await page.locator(`[data-fighter=${p2}]`).click();
   await page.waitForFunction(()=>window.__og.state.animationTime>.15&&window.__og.state.opponent.time>.15);
   await capture(`slice1-pose-${p1}-${p2}.png`);
  }
  }
  for(const id of ['taco','ramen']){
   await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();
   await page.locator(`[data-fighter=${id}]`).click();await page.locator('[data-fighter=smoke]').click();
   await page.keyboard.down('a');await page.waitForFunction(()=>window.__og.state.position.x< -1.6);await page.keyboard.up('a');
   for(let i=0;i<9;i++){await page.keyboard.press('j');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');}
   assert((await page.evaluate(()=>window.__og.state)).ultReady,'ULT charged through inputs');
   await page.evaluate(id=>{
    const listener=e=>{if(e.detail.name!=='ult')return;window.removeEventListener('combat-impact',listener);requestAnimationFrame(()=>{
     const game=document.querySelector('#game'),fx=document.querySelector('#combat-fx'),shot=document.createElement('canvas');shot.width=game.width;shot.height=game.height;
     const g=shot.getContext('2d');g.drawImage(game,0,0);g.drawImage(fx,0,0,shot.width,shot.height);
     const s=window.__og.state;window.saveUlt(id,{png:shot.toDataURL('image/png'),state:{selection:s.selection,ultimateStage:s.ultimateStage,fireVisible:s.fireVisible,finisherEffects:s.finisherEffects,events:s.events.slice(-12)}}).then(()=>{window.__ultCaptured=id;});
    });};
    window.addEventListener('combat-impact',listener);
   },id);
   const before=await page.evaluate(()=>window.__og.state.events.at(-1).id);
   await page.keyboard.press('q');await page.waitForFunction(before=>window.__og.state.events.some(e=>e.id>before&&e.type==='ultimate-complete'),before);
   await page.waitForFunction(id=>window.__ultCaptured===id,id);
   const proof=receipt.ultimates.find(u=>u.id===id);assert(proof&&proof.state.fireVisible,'Explicit fire-frame ULT capture required');
   proof.events=await page.evaluate(before=>window.__og.state.events.filter(e=>e.id>before&&e.type.startsWith('ultimate-')),before);
  }
  assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync('shots/slice1-evidence.json',JSON.stringify(receipt,null,2));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
