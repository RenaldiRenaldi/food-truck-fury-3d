// Public-route identity evidence: all six fighters, all requested viewports.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/combined-build/identity';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8032,'127.0.0.1',r));const receipts=[];try{
 for(const [width,height] of [[390,844],[844,390],[1024,576]]){
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<900}),errors=[];page.setDefaultTimeout(120000);
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
   const cdp=await page.context().newCDPSession(page),shot=async name=>{const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true});fs.writeFileSync(`${out}/${width}-${name}.png`,Buffer.from(r.data,'base64'));};
   await page.goto('http://127.0.0.1:8032/');await page.waitForFunction(()=>window.__og?.state.loaded);
   await page.locator('[data-mode=local]').click();const names=await page.locator('.fighter-card strong').allTextContents();
   assert.deepEqual(names,['Taco Titan','Ramen Ronin','Kebab Knight','Dessert Duchess','Sashimi Sensei','Smokehouse Sam']);await shot('select');
   for(const [first,second] of [['taco','ramen'],['kebab','dessert'],['sashimi','smoke']]){
    if(first!=='taco'){await page.keyboard.press('Escape');await page.locator('[data-mode=local]').click();}
    await page.locator(`[data-fighter=${first}]`).click();assert(await page.locator(`[data-fighter=${first}]`).isDisabled());await page.locator(`[data-fighter=${second}]`).click();
    await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<58);
    await shot(`fight-${first}-${second}`);
    await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.spacing<1.3);await page.keyboard.up('d');
    await page.keyboard.press('u');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
    await page.keyboard.press('Digit2');await page.waitForFunction(()=>window.__og.state.opponent.animation==='idle');
    await shot(`recovery-${first}-${second}`);
    const state=await page.evaluate(()=>window.__og.state);receipts.push({width,height,selection:state.selection,playerHealth:state.playerHealth,rivalHealth:state.rivalHealth,names,errors:[...errors]});
   }
   assert.deepEqual(errors,[]);fs.writeFileSync(`${out}/results.json`,JSON.stringify(receipts,null,2));console.log('IDENTITY CAPTURES',width,'all six fighters, zero browser errors');
  }finally{await browser.close();}
 }
}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
