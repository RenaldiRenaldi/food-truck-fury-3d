// Fresh public-route captures via real selection and attack inputs.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const server=http.createServer((req,res)=>{const f=path.resolve('.'+(new URL(req.url,'http://local').pathname==='/'?'/index.html':new URL(req.url,'http://local').pathname));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8014,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});const errors=[];fs.mkdirSync('shots/tier2-sashimi-fix',{recursive:true});try{for(const [width,height] of [[390,844],[844,390],[1024,576]]){
const page=await browser.newPage({viewport:{width,height}});
await page.exposeBinding('saveUlt',(_,id,data)=>{fs.writeFileSync(`shots/tier2-sashimi-fix/${width}-ult-${id}.png`,Buffer.from(data.png.split(',')[1],'base64'));fs.writeFileSync(`shots/tier2-sashimi-fix/${width}-ult-${id}.json`,JSON.stringify(data.state,null,2));});page.setDefaultTimeout(90000);await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.cwd(),'node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto('http://127.0.0.1:8014/');await page.waitForFunction(()=>window.__og?.state.loaded);for(const id of ['taco','ramen']){
 await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();
 await page.locator(`[data-fighter=${id}]`).click();await page.locator('[data-fighter=smoke]').click();
 await page.keyboard.down('a');await page.waitForFunction(()=>window.__og.state.position.x< -1.6);await page.keyboard.up('a');
 for(let i=0;i<9;i++){await page.keyboard.press('j');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');}
 if(!await page.evaluate(()=>window.__og.state.ultReady))throw Error('ULT not charged');
 await page.evaluate(id=>{
  const listener=e=>{if(e.detail.name!=='ult')return;window.removeEventListener('combat-impact',listener);requestAnimationFrame(()=>{
   const game=document.querySelector('#game'),fx=document.querySelector('#combat-fx'),shot=document.createElement('canvas');shot.width=game.width;shot.height=game.height;const g=shot.getContext('2d');g.drawImage(game,0,0);g.drawImage(fx,0,0,shot.width,shot.height);
   const s=window.__og.state;if(!s.fireVisible)throw Error('ULT impact fire absent');window.saveUlt(id,{png:shot.toDataURL('image/png'),state:{selection:s.selection,ultimateStage:s.ultimateStage,fireVisible:s.fireVisible,finisherEffects:s.finisherEffects,events:s.events.slice(-12)}}).then(()=>{window.__ultCaptured=id});
  });};window.addEventListener('combat-impact',listener);
 },id);
 await page.keyboard.press('q');await page.waitForFunction(id=>window.__ultCaptured===id,id);await page.waitForFunction(()=>!window.__og.state.ultimateActive);console.log('CAPTURE',width,'ULT',id);
}
await page.close();console.log('VISUAL',width,'complete');}
fs.writeFileSync('shots/tier2-sashimi-fix/visual-errors.json',JSON.stringify(errors));console.log('visual captures complete',errors);if(errors.length)process.exitCode=1;}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
