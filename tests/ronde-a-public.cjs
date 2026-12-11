// Public menus and real keyboard input only. No health/clock/pose mutations.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/ronde-a/public';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Cache-Control':'no-store','Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8041,'127.0.0.1',r));const results=fs.existsSync(out+'/results.json')?JSON.parse(fs.readFileSync(out+'/results.json')):[];try{for(const [width,height] of [[1024,576],[390,844],[844,390]]){
if(process.env.TEST_WIDTHS&&!process.env.TEST_WIDTHS.split(',').map(Number).includes(width))continue;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{
const page=await browser.newPage({viewport:{width,height},hasTouch:width<900}),errors=[],shots=[];page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
const state=()=>page.evaluate(()=>window.__og.state),capture=async name=>{const before=await state();console.log('CAPTURE',width,name);await page.screenshot({path:`${out}/${width}-${name}.jpg`,type:'jpeg',quality:88});shots.push({name,before,after:await state()});};
await page.goto('http://127.0.0.1:8041/');await page.waitForFunction(()=>window.__og?.state.loaded);assert(await page.locator('.load-progress').isHidden());assert(await page.locator('#loading-gate').isHidden());await capture('title-ready');
await page.locator('[data-mode=cpu]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();
await page.waitForFunction(()=>window.__og.state.screen==='intro');const intro=await state();await page.keyboard.press('j');const afterIntro=await state();await capture('countdown');
assert(intro.countdown>=1&&intro.countdown<=3);assert.equal(intro.timerSeconds,60);assert(!afterIntro.lastHit);assert.equal(afterIntro.playerHealth,110);assert.equal(afterIntro.rivalHealth,95);
await page.waitForFunction(()=>window.__og.state.screen==='fight');await page.keyboard.press('Escape');
const start=async()=>{await page.locator('[data-mode=local]').click();await page.locator('[data-fighter=taco]').click();await page.locator('[data-fighter=ramen]').click();await page.waitForFunction(()=>window.__og.state.screen==='fight');};
await start();await capture('stance');
await page.keyboard.press('Escape');await start();
let x=(await state()).position.x;await page.keyboard.down('d');await page.waitForFunction(x=>window.__og.state.position.x>x+.3,x);await capture('walk');await page.keyboard.up('d');
await page.keyboard.press('Escape');await start();
await page.keyboard.press('e');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');assert.equal((await state()).dashMode,'backdash');
await page.keyboard.press('c');await capture('sidestep');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
await page.keyboard.press('Escape');await start();
const jumpBefore=await state();
await page.evaluate(()=>{window.jumpEvidence=null;let remaining=240;const sample=()=>{const s=window.__og.state;if(s.currentAnimation==='jump'&&s.animationTime>.3&&s.animationTime<.8){window.jumpEvidence={state:s,pixels:document.querySelector('#game').toDataURL('image/png')};return;}if(--remaining>0)requestAnimationFrame(sample);};requestAnimationFrame(sample);});
await page.keyboard.press(' ');await page.waitForFunction(()=>window.jumpEvidence);const jump=await page.evaluate(()=>window.jumpEvidence);fs.writeFileSync(`${out}/${width}-jump-flight.png`,Buffer.from(jump.pixels.split(',')[1],'base64'));await capture('jump');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
// New round for the contact checks; screenshots never buy extra match time.
await page.keyboard.press('Escape');await start();await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.spacing<1.09);await page.keyboard.up('d');
await page.keyboard.down('s');const bx=(await state()).position.x;await page.keyboard.press('Digit1');await page.waitForFunction(()=>window.__og.state.lastHit?.by===2);const blocked=await state();assert(blocked.lastHit.blocked);assert(blocked.position.x<bx-.12);await capture('block-push');await page.keyboard.up('s');
await page.keyboard.press('Escape');await start();await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.spacing<1.09);await page.keyboard.up('d');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
await page.keyboard.press('j');await page.waitForFunction(()=>window.__og.state.lastHit?.by===1);const contact=await state();assert(!contact.lastHit.blocked);assert(contact.impactFeedback.stopSeconds>=.06);await capture('contact');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');
await page.keyboard.press('Escape');await start();await page.keyboard.down('d');await page.waitForFunction(()=>window.__og.state.spacing<1.09);await page.keyboard.up('d');await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');await page.keyboard.press('o');await page.waitForFunction(()=>window.__og.state.reaction?.kind==='slam');await capture('throw-slam');
assert.deepEqual(errors,[]);for(let i=results.length-1;i>=0;i--)if(results[i].width===width)results.splice(i,1);results.push({width,height,intro,afterIntro,jumpBefore,jumpState:jump.state,blocked,contact,shots,errors});fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));console.log('PUBLIC PASS',width);
}finally{await browser.close();}}}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
