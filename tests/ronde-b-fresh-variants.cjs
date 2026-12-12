// Hosted bytes, public menu path, read-only effects inspection and fresh compositor frames.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out='shots/ronde-b/live',results=[];
(async()=>{for(const mood of ['hujan','festival']){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1024,height:576}}),errors=[];page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  await page.goto('https://renaldirenaldi.github.io/food-truck-fury-3d/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__og?.state.loaded);
  await page.locator(`[data-arena-variant="${mood}"]`).click();await page.locator('[data-mode="local"]').click();await page.locator('[data-fighter="taco"]').click();await page.locator('[data-fighter="ramen"]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');
  const inspect=()=>page.evaluate(()=>{const f=document.querySelector('#combat-fx'),d=f.getContext('2d').getImageData(0,0,f.width,f.height).data;let alphaPixels=0;for(let i=3;i<d.length;i+=4)if(d[i])alphaPixels++;return{alphaPixels,state:JSON.parse(JSON.stringify(window.__og.state))};});
  const before=await inspect(),cdp=await page.context().newCDPSession(page),frames=[];
  cdp.on('Page.screencastFrame',e=>{frames.push(e);cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'png',everyNthFrame:1});const deadline=Date.now()+90000;
  while(frames.length<4&&Date.now()<deadline)await page.waitForTimeout(250);
  assert(frames.length>=4,'four fresh compositor frames');await cdp.send('Page.stopScreencast');
  const after=await inspect();assert.equal(before.alphaPixels,0);assert.equal(after.alphaPixels,0);assert.equal(after.state.burstVisible,false);assert.deepEqual(errors,[]);
  fs.writeFileSync(`${out}/desktop-${mood}-fight-fresh.png`,Buffer.from(frames.at(-1).data,'base64'));results.push({mood,frames:frames.length,before,after,errors});console.log('FRESH PASS',mood);
 }finally{await browser.close();}
}fs.writeFileSync(`${out}/fresh-variants.json`,JSON.stringify(results,null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
