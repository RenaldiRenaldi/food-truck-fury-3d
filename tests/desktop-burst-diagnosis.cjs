// Same-host sequential A/B. Route HEAD modules without touching the working tree.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process'),assert=require('assert'),crypto=require('crypto');
const out='shots/desktop-burst';fs.mkdirSync(out,{recursive:true});
const baseline=Object.fromEntries(['src/main.js','src/market.js'].map(f=>[f,cp.execFileSync('git',['show','08e2230:'+f],{encoding:'utf8'})]));
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname.replace(/^\/$/,'/index.html'));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream','Cache-Control':'no-store'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8021,'127.0.0.1',r));const rows=[];
try{for(const [tree,profile] of (process.env.DIAG_PROFILE?[['head',true],['dirty',true]]:[['head',false],['dirty',false],['dirty',false],['head',false]])){
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
try{const page=await browser.newPage({viewport:{width:1024,height:576},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
await page.route('**/src/*.js',async r=>{const f=new URL(r.request().url()).pathname.slice(1);let source=tree==='head'&&baseline[f]||fs.readFileSync(f,'utf8');if(profile&&f==='src/main.js'){
source=source.replace('function buildRig(gltf,loadedFbx,fighter,riggedSource){','function buildRig(gltf,loadedFbx,fighter,riggedSource){const diagBuild=performance.now();').replace('actorRoot.visible=false;return rig;','window.__diag.buildMs=performance.now()-diagBuild;window.__diag.tracks=Object.fromEntries(Object.entries(clips).map(([k,c])=>[k,{tracks:c.tracks.length,keys:c.tracks.reduce((n,t)=>n+t.times.length,0)}]));actorRoot.visible=false;return rig;');
source=source.replace('function updateSimulation(delta) {','function updateSimulation(delta) {\n const diagStart=performance.now();try{').replace('let simulationWall=performance.now();','finally{window.__diag.sim.push(performance.now()-diagStart);}}\nlet simulationWall=performance.now();');
// Close the original function before finally by moving its last brace into try.
source=source.replace('renderer.render(scene,camera);','{const begin=performance.now();renderer.render(scene,camera);window.__diag.render.push(performance.now()-begin);window.__diag.counts={...renderer.info.render};}');
source='window.__diag={sim:[],render:[]};\n'+source;
}await r.fulfill({contentType:'text/javascript',body:source});});
console.log('BOOT',tree,profile);const load0=Date.now();await page.goto('http://127.0.0.1:8021/?lab');await page.waitForFunction(()=>window.__og?.state.loaded,null,{timeout:120000});
const loadMs=Date.now()-load0,cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
await page.locator('[data-control=punch]').waitFor({state:'visible'});const rect=await page.locator('[data-control=punch]').boundingBox();const gpu=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)});
if(profile)await page.evaluate(()=>{window.__diag.sim=[];window.__diag.render=[];});
const row={tree,profile,source: Object.fromEntries(['src/main.js','src/market.js'].map(f=>[f,crypto.createHash('sha256').update(tree==='head'?baseline[f]:fs.readFileSync(f)).digest('hex')])),processes:cp.execFileSync('ps',['-eo','pid,ppid,pcpu,rss,comm','--sort=-pcpu'],{encoding:'utf8'}).split('\n').slice(0,16),loadMs,browser:browser.version(),gpu,loadavg:fs.readFileSync('/proc/loadavg','utf8').trim(),errors,bursts:[]};
for(let n=0;n<4;n++){
await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');const before=await page.evaluate(()=>(window.__og.state.events.at(-1)?.id||0)),jobs=[],sent=Date.now();
for(let i=0;i<10;i++){const delay=sent+i*160-Date.now();if(delay>0)await new Promise(r=>setTimeout(r,delay));for(const type of ['mousePressed','mouseReleased'])jobs.push(cdp.send('Input.dispatchMouseEvent',{type,x:rect.x+rect.width/2,y:rect.y+rect.height/2,button:'left',clickCount:1,pointerType:'touch'}));}
const dispatchedMs=Date.now()-sent;await Promise.all(jobs);const acknowledgedMs=Date.now()-sent;await page.waitForFunction(()=>window.__og.state.currentAnimation==='idle');const s=await page.evaluate(()=>window.__og.state),events=s.events.filter(e=>e.id>before&&e.type==='input'&&e.name==='punch');row.bursts.push({dispatchedMs,acknowledgedMs,taps:events.length,starts:s.events.filter(e=>e.id>before&&e.type==='start'&&e.name==='punch').length,spanMs:events.at(-1).wall-events[0].wall,idleMs:s.idleAt-events.at(-1).wall,renderFps:s.renderFps});
}
assert.equal(errors.length,0);assert(row.bursts.every(b=>b.taps===10&&b.starts===10&&b.spanMs<=2000&&b.idleMs<=1000),'unchanged delivery and recovery gates');
if(profile)row.costs=await page.evaluate(()=>window.__diag);rows.push(row);fs.writeFileSync(`${out}/${profile?'profile':'bare'}.json`,JSON.stringify(rows,null,2));console.log(JSON.stringify({...row,costs:row.costs?Object.fromEntries(Object.entries(row.costs).map(([k,v])=>[k,Array.isArray(v)?{n:v.length,mean:v.reduce((a,b)=>a+b,0)/v.length,p95:v.sort((a,b)=>a-b)[Math.floor(v.length*.95)],max:Math.max(...v)}:v])):undefined}));
}finally{await browser.close();}
}}finally{server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
