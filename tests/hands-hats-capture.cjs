// Zoom gate for Rey 15 Dec night: natural grip + no hats, all six chefs.
// Renders idle pose, then frames tool hand, both hands, head, and full body.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const out=process.env.TEST_OUTPUT||'shots/hands-hats-20261215';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname,f=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8073,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:900,height:700}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>console.log('PAGEERROR',e.message));
  await page.goto('http://127.0.0.1:8073/tests/chef-weapon-review.html');await page.waitForFunction(()=>window.review?.ready);
  await page.evaluate(()=>{document.querySelector('#label').style.display='none';});
  const report={};
  for(const id of ['taco','ramen','kebab','dessert','sashimi','smoke']){
   await page.evaluate(id=>window.review.pose(id,'idle',.05,false,1),id);
   const info=await page.evaluate(id=>{
    const THREE=window.review.THREE,rig=window.review.rigs.get(id),root=rig.root,bones=rig.skin.skeleton.bones;
    const find=n=>bones.find(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith(n.toLowerCase()));
    const w=b=>b.getWorldPosition(new THREE.Vector3());
    const hands={};for(const side of ['left','right']){
     const hand=find(side+'hand'),elbow=w(find(side+'forearm')),wrist=w(hand);
     const entry=(root.userData.chefFists||[]).find(e=>e.side.toLowerCase()===side);
     const centre=entry?entry.group.getWorldPosition(new THREE.Vector3()):wrist;
     const fore=wrist.clone().sub(elbow).normalize(),bridge=centre.clone().sub(wrist).normalize();
     hands[side]={wrist:wrist.toArray(),centre:centre.toArray(),wristAngle:+(fore.angleTo(bridge)*180/Math.PI).toFixed(1),
       fingers:entry?entry.group.children.filter(c=>/^Fist finger (index|middle|ring|pinky)$/.test(c.name)).length:0,
       thumb:entry?!!entry.group.children.find(c=>c.name==='Fist thumb'):false};
    }
    const head=w(find('head'));
    const headKids=find('head').children.filter(o=>o.isMesh).map(o=>o.name||o.geometry.type+':'+(o.material?.color?.getHexString()||''));
    const tools=(root.userData.chefTools||[]).map(t=>({name:t.name,centre:t.localToWorld(new THREE.Vector3(0,t.userData.gripCentre||0,0)).toArray()}));
    return {hands,head:head.toArray(),headKids,tools};
   },id);
   report[id]=info;console.log(id,JSON.stringify(info));
   const frame=async(name,target,dist,dir)=>{
    await page.evaluate(([target,dist,dir])=>{
     const THREE=window.review.THREE,cam=window.review.camera;
     const t=new THREE.Vector3(...target),d=new THREE.Vector3(...dir).normalize();
     cam.position.copy(t).addScaledVector(d,dist);cam.lookAt(t);cam.updateMatrixWorld(true);
     window.review.renderer.render(window.review.scene,cam);
    },[target,dist,dir]);
    await page.screenshot({path:`${out}/${id}-${name}.png`});
   };
   const toolCentre=info.tools.length?info.tools[0].centre:info.hands.right.centre;
   const bothMid=[0,1,2].map(i=>(info.hands.left.centre[i]+info.hands.right.centre[i])/2);
   await frame('full',[0.1,0.95,0.1],4.2,[0,0.08,1]);
   await frame('hands',bothMid,1.05,[0.45,0.30,1]);
   await frame('toolhand',toolCentre,0.52,[0.45,0.30,1]);
   await frame('head',[info.head[0],info.head[1]+0.10,info.head[2]],0.78,[0.55,0.22,1]);
  }
  fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));
  console.log('CAPTURE DONE',out);
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
