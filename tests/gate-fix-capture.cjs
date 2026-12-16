// Gate-fix capture 2026-12-16: per-chef idle+action (full + hands zoom),
// menu, desktop 1024 fight, and ULT frame. Checklist written before capture:
// /tmp/food-truck-fury-gate-fix-20261216-checklist.md
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const out=process.env.TEST_OUTPUT||'shots/gate-fix-20261216';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname,f=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8077,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1024,height:700}});page.setDefaultTimeout(240000);
  page.on('pageerror',e=>console.log('PAGEERROR',e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  await page.goto('http://127.0.0.1:8077/tests/chef-weapon-review.html');await page.waitForFunction(()=>window.review?.ready);
  await page.evaluate(()=>{document.querySelector('#label').style.display='none';});
  const report={};
  for(const id of ['smoke','taco','ramen','kebab','dessert','sashimi']){
   for(const [pose,clip,frac] of [['idle','idle',0.03],['action','cross',0.45]]){
    const dur=await page.evaluate(async([id,clip,frac])=>{
     // First pose call builds the rig; read duration, then pose at fraction.
     await window.review.pose(id,clip,0.01,false,1);
     const d=window.review.rigs.get(id).clips[clip].duration;
     await window.review.pose(id,clip,Math.max(0.01,d*frac),false,1);
     return d;
    },[id,clip,frac]);
    const info=await page.evaluate(id=>{
     const THREE=window.review.THREE,rig=window.review.rigs.get(id),root=rig.root,bones=rig.skin.skeleton.bones;
     const find=n=>bones.find(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith(n.toLowerCase()));
     const w=b=>b.getWorldPosition(new THREE.Vector3());
     const hands={};for(const side of ['left','right']){
      const entry=(root.userData.chefFists||[]).find(e=>e.side.toLowerCase()===side);
      hands[side]={centre:(entry?entry.group.getWorldPosition(new THREE.Vector3()):w(find(side+'hand'))).toArray(),
       fistScale:entry?entry.group.getWorldScale(new THREE.Vector3()).toArray().map(v=>+v.toFixed(3)):null};
     }
     const tools=(root.userData.chefTools||[]).map(t=>{
      const q=t.getWorldQuaternion(new THREE.Quaternion());
      return {name:t.name,centre:t.localToWorld(new THREE.Vector3(0,t.userData.gripCentre||0,0)).toArray(),
       up:new THREE.Vector3(0,1,0).applyQuaternion(q).toArray().map(v=>+v.toFixed(2)),
       flatZ:+new THREE.Vector3(0,0,1).applyQuaternion(q).z.toFixed(2)};
     });
     return {hands,tools,head:w(find('head')).toArray()};
    },id);
    (report[id]??={})[pose]={duration:dur,...info};
    const frame=async(name,target,dist,dir)=>{
     await page.evaluate(([target,dist,dir])=>{
      const THREE=window.review.THREE,cam=window.review.camera;
      const t=new THREE.Vector3(...target),d=new THREE.Vector3(...dir).normalize();
      cam.position.copy(t).addScaledVector(d,dist);cam.lookAt(t);cam.updateMatrixWorld(true);
      window.review.renderer.render(window.review.scene,cam);
     },[target,dist,dir]);
     await page.screenshot({path:`${out}/${id}-${pose}-${name}.png`});
    };
    const bothMid=[0,1,2].map(i=>(info.hands.left.centre[i]+info.hands.right.centre[i])/2);
    await frame('full',[0.1,0.95,0.1],4.2,[0,0.08,1]);
    await frame('hands',bothMid,1.05,[0.45,0.30,1]);
   }
   console.log(id,'done');
  }
  if(process.env.CHEFS_ONLY){fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));console.log('GATE CAPTURE DONE chefs only',out);return;}
  // Menu + real fight at desktop 1024x576.
  await page.setViewportSize({width:1024,height:576});
  await page.goto('http://127.0.0.1:8077/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__og?.state.loaded||window.__og?.state.phase==='error');
  await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/menu-1024.png`});
  report.menuText=await page.evaluate(()=>[...document.querySelectorAll('#title-panel button')].map(b=>b.textContent.trim()));
  await page.locator('#play-menu').click();
  await page.locator('[data-mode=local]').click();
  await page.locator('[data-fighter=smoke]').click();
  await page.locator('[data-fighter=taco]').click();
  await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<57);
  await page.waitForTimeout(900);
  await page.screenshot({path:`${out}/fight-1024.png`});
  await page.screenshot({path:`${out}/fight-1024-b.png`});
  // Charge ULT with real punches, then capture the ULT frame + origin state.
  // Charge fast before the 60s round timer expires under SwiftShader:
  // launch gains 22 synergy per impact, five launches unlock the ULT.
  for(let i=0;i<14;i++){
   const st=await page.evaluate(()=>({ready:window.__og.state.ultReady,synergy:window.__og.state.synergy,combo:window.__og.state.combo,screen:window.__og.state.screen,timer:window.__og.state.timerSeconds}));
   report.ultCharge=st;
   if(st.ready)break;
   await page.keyboard.press('i');
   await page.waitForTimeout(900);
  }
  report.ultReady=await page.evaluate(()=>window.__og.state.ultReady);
  if(report.ultReady){
   await page.keyboard.press('q');
   await page.waitForTimeout(1400);
   await page.screenshot({path:`${out}/ult-1024.png`});
   report.ultState=await page.evaluate(()=>({ultimateOrigin:window.__og.state.ultimateOrigin||null,fireVisible:window.__og.state.fireVisible,finisherEffects:window.__og.state.finisherEffects||null,burst:window.__og.state.burst||null}));
   await page.waitForTimeout(1600);
   await page.screenshot({path:`${out}/ult-1024-b.png`});
  }
  fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));
  console.log('GATE CAPTURE DONE',out,JSON.stringify({menu:report.menuText,ultReady:report.ultReady,ult:report.ultState||null}));
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
