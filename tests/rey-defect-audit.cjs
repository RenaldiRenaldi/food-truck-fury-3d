// Script-based inspection of Rey's 13 Dec defects. Renders real production
// rigs and the real market, reads geometry/pixels, and never displays an image.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/rey-fix-20261214/audit';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname);fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8066,'127.0.0.1',r));let browser;const report={mode:'script-based geometry/pixel inspection; images written but never opened',chefs:{},market:{},errors:[]};
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  await page.goto('http://127.0.0.1:8066/tests/chef-weapon-review.html');await page.waitForFunction(()=>window.review?.ready);
  for(const id of ['taco','ramen','kebab','dessert','sashimi','smoke']){
   await page.evaluate(id=>window.review.pose(id,'idle',0.05,false,0),id);
   const row=await page.evaluate(id=>{
    const THREE=window.review.THREE,rig=window.review.rigs.get(id),bones=rig.skin.skeleton.bones;
    const hand=bones.find(b=>/RightHand$/.test(b.name)),head=bones.find(b=>/Head$/.test(b.name)).getWorldPosition(new THREE.Vector3());
    const shoes=[];rig.root.traverse(o=>{if(/^Chef shoe/.test(o.name))shoes.push(o.name);});
    const tools=(rig.root.userData.chefTools||[]).map(t=>{
     const h=t.parent,axis=t.localToWorld(new THREE.Vector3(0,1,0)).sub(t.getWorldPosition(new THREE.Vector3())).normalize(),centre=t.localToWorld(new THREE.Vector3(0,t.userData.gripCentre||0,0));
     const tips=[];
     for(const name of ['Index','Middle','Ring','Pinky','Thumb']){
      let b=h.children.find(c=>c.name.toLowerCase().includes(name.toLowerCase()));const chain=[];while(b&&chain.length<3){chain.push(b);b=b.children.find(c=>c.isBone&&c.name.toLowerCase().includes(name.toLowerCase()));}
      if(chain.length<3)continue;const d=chain[2].getWorldPosition(new THREE.Vector3()).sub(centre);d.addScaledVector(axis,-d.dot(axis));tips.push({finger:name,radius:d.length()});
     }
     const children=[];t.traverse(m=>{if(!m.isMesh||m===t)return;const box=new THREE.Box3().setFromObject(m);m.geometry.computeBoundingBox();const local=m.geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(m.getWorldScale(new THREE.Vector3()).x);children.push({type:m.geometry.type,color:m.material?.color?.getHexString?.(),size:box.getSize(new THREE.Vector3()).toArray(),localSize:local.toArray()});});
     return {name:t.name,tips,children,world:t.getWorldPosition(new THREE.Vector3()).toArray(),bowl:t.name.startsWith('Ramen')?t.localToWorld(new THREE.Vector3(0,.62,0)).toArray():null};
    });
    const headPieces=[];head.parent;const headBone=bones.find(b=>/Head$/.test(b.name));headBone.children.forEach(o=>{if(o.isMesh)headPieces.push({name:o.name||o.geometry.type,color:o.material?.color?.getHexString?.(),world:o.getWorldPosition(new THREE.Vector3()).toArray(),geo:o.geometry.type});});
    return {head:head.toArray(),hand:hand.getWorldPosition(new THREE.Vector3()).toArray(),shoes,tools,headPieces};
   },id);
   // Grip: every visible fingertip sits on the handle surface, not floating.
   for(const tool of row.tools)for(const tip of tool.tips)assert(tip.radius<=.05,`${id}/${tool.name}/${tip.finger} floats ${tip.radius}`);
   assert.equal(row.shoes.filter(n=>/upper/.test(n)).length,2,`${id} needs two shoe uppers`);
   assert.equal(row.shoes.filter(n=>/sole/.test(n)).length,2,`${id} needs two shoe soles`);
   if(id==='taco'){
    const spatula=row.tools.find(t=>t.name==='Taco spatula');const blade=spatula.children.find(c=>c.type==='ExtrudeGeometry');
    assert(blade,`spatula blade missing`);assert(blade.localSize[0]<=.15,`spatula blade width ${blade.localSize[0]}`);assert(blade.localSize[1]<=.22,`spatula blade height ${blade.localSize[1]}`);
    const rgb=parseInt(blade.color,16),brightness=((rgb>>16)+(rgb>>8&255)+(rgb&255))/3/255;assert(brightness>.70,`spatula blade dark ${blade.color}`);
   }
   if(id==='kebab'){
    const skewer=row.tools.find(t=>t.name==='Kebab flat skewer');assert(!skewer.children.some(c=>c.type==='ExtrudeGeometry'),'skewer must not be a flat sword blade');
    assert(skewer.children.filter(c=>c.type==='BoxGeometry').length>=5,'skewer needs threaded food');assert(skewer.children.some(c=>c.type==='ConeGeometry'),'skewer needs a point');
   }
   if(id==='ramen'){
    const ladle=row.tools.find(t=>t.name.startsWith('Ramen')),bowl=ladle.bowl,head=row.head;
    const horizontal=Math.hypot(bowl[0]-head[0],bowl[2]-head[2]);assert(horizontal>.25,`ladle bowl only ${horizontal} from head`);assert(bowl[2]>head[2],`ladle bowl behind head`);assert(bowl[1]>head[1],`ladle bowl below head`);
   }
   if(id==='dessert'){
    const hat=row.headPieces.filter(p=>['c96f92','f4cfdb','eeb1ca'].includes(p.color));
    assert(hat.length>=2,'dessert hat pieces missing');
    for(const piece of hat)assert(piece.world[1]>row.head[1]+.12,`dessert hat covers face at ${piece.world[1]-row.head[1]}`);
   }
   report.chefs[id]=row;console.log('CHEF PASS',id);
   await page.evaluate(id=>window.review.pose(id,'idle',0.05,true,1),id);await page.screenshot({path:`${out}/${id}-idle-close.png`});
  }
  // Real market: crowd face decal must sit outside the head sphere, and the
  // visible sky band must contain cloud/mountain contrast rather than a flat wash.
  await page.goto('http://127.0.0.1:8066/tests/market-review.html');await page.waitForFunction(()=>window.marketReview?.scene);
  const market=await page.evaluate(()=>{
   const {scene,THREE}=window.marketReview,face=scene.getObjectByName('market-crowd-smiling-face'),head=scene.getObjectByName('market-crowd-head');
   const fm=new THREE.Matrix4(),hm=new THREE.Matrix4(),fp=new THREE.Vector3(),hp=new THREE.Vector3(),gaps=[];
   for(let i=0;i<face.count;i++){face.getMatrixAt(i,fm);head.getMatrixAt(i,hm);fp.setFromMatrixPosition(fm);hp.setFromMatrixPosition(hm);gaps.push(fp.distanceTo(hp));}
   const sky=scene.getObjectByName('market-sky'),canvas=sky.material.map.image,ctx=canvas.getContext('2d');
   // Sample what the fight camera actually sees above the street: raycast the
   // sky sphere through the top of a 1024x576 view, then read the texels.
   const camera=new THREE.PerspectiveCamera(39,1024/576,.1,70);camera.position.set(0,2.15,6.2);camera.lookAt(0,.94,-1.25);camera.updateMatrixWorld(true);
   const ray=new THREE.Raycaster();ray.far=60;const lums=[],warmFlags=[];
   for(let iy=0;iy<=40;iy++)for(let ix=0;ix<=80;ix++){
    ray.setFromCamera(new THREE.Vector2(-1+2*ix/80,1-2*(iy/40)*.45),camera);
    const hit=ray.intersectObject(sky,false)[0];if(!hit||!hit.uv)continue;
    const px=Math.round((hit.uv.x%1+1)%1*(canvas.width-1)),py=Math.round((1-hit.uv.y)*(canvas.height-1));
    const d=ctx.getImageData(px,py,1,1).data,r=d[0],g=d[1],b=d[2],l=.2126*r+.7152*g+.0722*b;
    lums.push(l);warmFlags.push(r>g+8&&r>b+16&&l>70?1:0);
   }
   const sorted=[...lums].sort((a,b)=>a-b),mean=lums.reduce((a,b)=>a+b,0)/lums.length;
   const skyView={samples:lums.length,mean:+mean.toFixed(1),sd:+Math.sqrt(lums.reduce((s,l)=>s+(l-mean)**2,0)/lums.length).toFixed(1),warmFrac:+(warmFlags.reduce((a,b)=>a+b,0)/warmFlags.length).toFixed(3),p05:+sorted[Math.floor(sorted.length*.05)].toFixed(1),p95:+sorted[Math.floor(sorted.length*.95)].toFixed(1)};
   return {crowdCount:face.count,faceGapMin:Math.min(...gaps),faceGapMax:Math.max(...gaps),skyView,skyName:sky.name,hasMap:!!sky.material.map};
  });
  assert(market.crowdCount>0,'crowd missing');assert(market.faceGapMin>.134,`crowd face inside head ${market.faceGapMin}`);assert(market.hasMap,'sky texture missing');
  const view=market.skyView;
  assert(view.samples>2000,`too few sky samples ${view.samples}`);
  assert(view.sd>10,`sky fight view is a flat wash sd=${view.sd}`);
  assert(view.warmFrac>.04,`dusk clouds not warm enough ${view.warmFrac}`);
  assert(view.p95-view.p05>40,`no bright cloud / dark mountain contrast ${view.p05}..${view.p95}`);
  report.market=market;assert.deepEqual(report.errors,[]);
  fs.writeFileSync(`${out}/results.json`,JSON.stringify(report,null,2));console.log('AUDIT PASS');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
