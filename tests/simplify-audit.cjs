// Script-based inspection of Rey's round-2 simplification order. Renders the
// real production rigs and the real market, reads geometry/pixels, and writes
// screenshots without ever displaying an image.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const out=process.env.TEST_OUTPUT||'shots/ronde3-20261215/audit';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname,f=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8066,'127.0.0.1',r));let browser;const report={mode:'script-based geometry/pixel inspection; images written but never opened',chefs:{},market:{},errors:[]};
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(180000);
  if(process.env.THREE_MIRROR)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(process.env.THREE_MIRROR,new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  await page.goto('http://127.0.0.1:8066/tests/chef-weapon-review.html');await page.waitForFunction(()=>window.review?.ready);
  const measure=id=>page.evaluate(id=>{
   const THREE=window.review.THREE,rig=window.review.rigs.get(id),bones=rig.skin.skeleton.bones,root=rig.root;
   const find=n=>bones.find(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith(n.toLowerCase()));
   const w=b=>b.getWorldPosition(new THREE.Vector3());
   const angle=(a,b,c)=>a.clone().sub(b).angleTo(c.clone().sub(b))*180/Math.PI;
   const head=w(find('head'));
   const row={head:head.toArray(),tools:[],shoes:[],hats:[],knees:{},elbows:{},forearm:0,hands:{},hips:w(find('hips')).toArray(),facePatch:false};
   row.forearm=+w(find('leftforearm')).distanceTo(w(find('lefthand'))).toFixed(3);
   row.fistBends={};
   for(const side of ['left','right']){const hand=find(side+'hand'),bends=[];
    for(const name of ['Index','Middle','Ring','Pinky','Thumb']){let b=hand.children.find(c=>c.name.toLowerCase().includes(name.toLowerCase()));const chain=[];while(b&&chain.length<3){chain.push(b);b=b.children.find(c=>c.isBone&&c.name.toLowerCase().includes(name.toLowerCase()));}
     if(chain.length<3)continue;const a=w(chain[0]),m=w(chain[1]),e=w(chain[2]);bends.push(+(m.clone().sub(a).angleTo(e.clone().sub(m))*180/Math.PI).toFixed(1));}
    row.fistBends[side]=bends;}
   for(const side of ['left','right']){
    row.knees[side]=+angle(w(find(side+'upleg')),w(find(side+'leg')),w(find(side+'foot'))).toFixed(1);
    row.elbows[side]=+angle(w(find(side+'arm')),w(find(side+'forearm')),w(find(side+'hand'))).toFixed(1);
    row.hands[side]=w(find(side+'hand')).toArray();
   }
   rig.root.traverse(o=>{if(/^Chef shoe/.test(o.name)){const b=new THREE.Box3().setFromObject(o);row.shoes.push({name:o.name,minY:+b.min.y.toFixed(4),maxY:+b.max.y.toFixed(4)});}});
   let footSkinMin=Infinity;
   root.traverse(m=>{if(!m.isSkinnedMesh)return;const g=m.geometry;m.skeleton.update();for(let i=0;i<g.attributes.position.count;i+=2){let wt=0;for(let k=0;k<4;k++){const b=m.skeleton.bones[g.attributes.skinIndex.getComponent(i,k)];if(b&&/(foot|toe)/i.test(b.name))wt+=g.attributes.skinWeight.getComponent(i,k);}if(wt<.5)continue;const v=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld);footSkinMin=Math.min(footSkinMin,v.y);}});
   row.footSkinMin=+footSkinMin.toFixed(4);
   for(const t of (root.userData.chefTools||[])){
    const points=[],children=[];t.traverse(m=>{if(!m.isMesh||/^Fist/.test(m.name))return;const a=m.geometry?.attributes.position;if(a)for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/160)))points.push(new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld));if(m!==t){m.geometry.computeBoundingBox();const ls=m.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(m.getWorldScale(new THREE.Vector3()));children.push({type:m.geometry.type,ls:ls.toArray().map(v=>+v.toFixed(4))});}});
    const box=new THREE.Box3().setFromObject(t),size=box.getSize(new THREE.Vector3());
    let faceGap=Infinity;for(const p of points){const d=p.clone().sub(head);faceGap=Math.min(faceGap,Math.sqrt((d.x/.20)**2+(d.y/.24)**2+(d.z/.20)**2));}
    const hand=t.parent,toolUp=new THREE.Vector3(0,1,0).applyQuaternion(t.getWorldQuaternion(new THREE.Quaternion())),forearm=w(find('righthand')).sub(w(find('rightforearm'))).normalize();
    const tips=[],bends=[];
    for(const name of ['Index','Middle','Ring','Pinky','Thumb']){
     let b=hand.children.find(c=>c.name.toLowerCase().includes(name.toLowerCase()));const chain=[];while(b&&chain.length<3){chain.push(b);b=b.children.find(c=>c.isBone&&c.name.toLowerCase().includes(name.toLowerCase()));}
     if(chain.length<3)continue;const centre=t.localToWorld(new THREE.Vector3(0,t.userData.gripCentre||0,0)),axis=t.localToWorld(new THREE.Vector3(0,1,0)).sub(t.getWorldPosition(new THREE.Vector3())).normalize(),d=chain[2].getWorldPosition(new THREE.Vector3()).sub(centre);d.addScaledVector(axis,-d.dot(axis));tips.push(+d.length().toFixed(4));
     const a=chain[0].getWorldPosition(new THREE.Vector3()),m=chain[1].getWorldPosition(new THREE.Vector3()),e=chain[2].getWorldPosition(new THREE.Vector3());bends.push(+(m.clone().sub(a).angleTo(e.clone().sub(m))*180/Math.PI).toFixed(1));
    }
    let cubes=0,cubeVolume=0,largestCube=0,coneHeight=0,shaftVolume=0;
    t.children.forEach(c=>{if(!c.isMesh)return;const s=c.geometry.boundingBox?.getSize(new THREE.Vector3()).multiply(c.getWorldScale(new THREE.Vector3()))||new THREE.Vector3();if(c.geometry.type==='BoxGeometry'){cubes++;cubeVolume+=s.x*s.y*s.z;largestCube=Math.max(largestCube,s.x,s.y,s.z);}if(c.geometry.type==='ConeGeometry')coneHeight=Math.max(coneHeight,s.y);if(c.geometry.type==='CylinderGeometry'&&s.y>s.x*4)shaftVolume+=Math.PI*(s.x/2)**2*s.y;});
    const bowlMesh=t.children.find(c=>c.isMesh&&c.geometry.type==='LatheGeometry');
    row.tools.push({name:t.name,bends,axis:toolUp.toArray().map(v=>+v.toFixed(3)),size:size.toArray().map(v=>+v.toFixed(3)),maxY:+box.max.y.toFixed(3),minY:+box.min.y.toFixed(3),faceGap:+faceGap.toFixed(3),axisAngleToForearm:+(toolUp.angleTo(forearm)*180/Math.PI).toFixed(1),upY:+toolUp.y.toFixed(3),tips,cubes,cubeVolume:+cubeVolume.toFixed(6),largestCube:+largestCube.toFixed(3),coneHeight:+coneHeight.toFixed(3),shaftVolume:+shaftVolume.toFixed(6),bowl:bowlMesh?bowlMesh.getWorldPosition(new THREE.Vector3()).toArray().map(v=>+v.toFixed(3)):null,hand:hand.getWorldPosition(new THREE.Vector3()).toArray().map(v=>+v.toFixed(3))});
   }
   const hb=find('head');hb.children.forEach(o=>{if(o.isMesh)row.hats.push({name:o.name||o.geometry.type,color:o.material?.color?.getHexString?.(),y:+o.getWorldPosition(new THREE.Vector3()).y.toFixed(3),z:+o.getWorldPosition(new THREE.Vector3()).z.toFixed(3)});});
   // Round 3: no protruding orange straps/belt box, fist shape, hand skin.
   row.orangeStraps=[];root.traverse(o=>{if(!o.isMesh)return;const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){const hex=m.color?.getHexString?.();if(['f7a04a','bd8930','ffd66c'].includes(hex))row.orangeStraps.push(hex+':'+(o.name||o.geometry.type));}});
   row.skinHandVerts=0;row.skinMaskMax=0;row.skinShader=false;
   root.traverse(m=>{if(m.isSkinnedMesh){const a=m.geometry.attributes.chefSkin;if(a)for(let i=0;i<a.count;i++){const v=a.getX(i);row.skinMaskMax=Math.max(row.skinMaskMax,v);if(v>.5)row.skinHandVerts++;}}const ms=Array.isArray(m.material)?m.material:[m.material];for(const mat of ms)if(mat?.onBeforeCompile&&/skinColor/.test(mat.onBeforeCompile.toString()))row.skinShader=true;});
   const cam=window.review.camera;cam.updateMatrixWorld(true);
   const headTop=head.clone();headTop.y+=.34;
   const ph=headTop.clone().project(cam),pf=new THREE.Vector3(0,.01,0).project(cam);
   row.framing={head:[+ph.x.toFixed(3),+ph.y.toFixed(3)],foot:[+pf.x.toFixed(3),+pf.y.toFixed(3)]};
   row.facePatch=!!hb.children.find(o=>o.name==='Dessert clear forehead');
   row.fists={};for(const side of ['left','right']){
    const entry=(root.userData.chefFists||[]).find(e=>e.side.toLowerCase()===side);
    if(!entry){row.fists[side]=null;continue;}
    const wrist=w(find(side+'hand')),elbow=w(find(side+'forearm')),centre=entry.group.getWorldPosition(new THREE.Vector3());
    row.fists[side]={fingers:entry.group.children.filter(c=>/^Fist finger (index|middle|ring|pinky)$/.test(c.name)).length,
     thumb:!!entry.group.children.find(c=>c.name==='Fist thumb merged'),
     wristAngle:+(wrist.clone().sub(elbow).normalize().angleTo(centre.clone().sub(wrist).normalize())*180/Math.PI).toFixed(1),
     centre:centre.toArray()};}
   let foreheadMaskCount=0;root.traverse(m=>{if(!m.isSkinnedMesh)return;const mats=Array.isArray(m.material)?m.material:[m.material];if(!mats.some(x=>/head/i.test(x.name)))return;const g=m.geometry;m.skeleton.update();for(let i=0;i<g.attributes.position.count;i+=2){const v=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld).sub(head);if(v.z>.045&&v.y>.088&&v.y<.165&&Math.abs(v.x)<.165)foreheadMaskCount++;}});
   row.foreheadMaskCount=foreheadMaskCount;
   return row;
  },id);
  for(const id of ['taco','ramen','kebab','dessert','sashimi','smoke']){
  const poseAt=async(id,clip,time)=>{await page.evaluate(([id,clip,time])=>window.review.pose(id,clip,time,false,0),[id,clip,time]);return time;};
  await poseAt(id,'idle',.05);
  const row=await measure(id);
  const duration=(await page.evaluate(id=>window.review.rigs.get(id).clips.idle.duration,id));
  const sway=[],bob=[];
  for(const f of [0,.28,.55,.82]){await poseAt(id,'idle',f*duration);const sample=await measure(id);sway.push(sample.head[0]);bob.push(sample.head[1]);}
  row.swayX=+(Math.max(...sway)-Math.min(...sway)).toFixed(4);
  row.bobY=+(Math.max(...bob)-Math.min(...bob)).toFixed(4);
  const head=row.head,headY=head[1];
  const tool=name=>row.tools.find(t=>t.name.startsWith(name));
  // Shoes: two uppers and two soles, flat and level, skin covered.
  assert.equal(row.shoes.filter(n=>/upper/.test(n.name)).length,2,`${id}: two shoe uppers`);
  assert.equal(row.shoes.filter(n=>/sole/.test(n.name)).length,2,`${id}: two shoe soles`);
  const soles=row.shoes.filter(n=>/sole/.test(n.name)).map(s=>s.minY);
  assert(soles.every(y=>y>=-.001&&y<=.01),`${id}: soles on ground ${soles}`);
  assert(Math.max(...soles)-Math.min(...soles)<=.002,`${id}: soles level ${soles}`);
  assert(row.footSkinMin>=Math.min(...soles)+.002,`${id}: foot skin not covered (${row.footSkinMin} vs ${Math.min(...soles)})`);
  // Dec 11 idle stance (Rey-approved body): original captured guard, no
  // pelvis rock / breathing / hip lift / spine blend / feet-IK reshaping.
  for(const side of ['left','right']){
   assert(row.knees[side]>=90&&row.knees[side]<=175,`${id}/${side}: knee ${row.knees[side]}`);
   assert(row.elbows[side]>=30&&row.elbows[side]<=170,`${id}/${side}: elbow ${row.elbows[side]}`);
  }
  for(const t of row.tools)assert(t.faceGap>=1.0,`${id}/${t.name}: tool in face ${t.faceGap}`);
  // Round 3: every tool hand is a closed fist, not a claw.
  for(const t of row.tools)assert(Math.min(...t.bends)>=84,`${id}/${t.name}: fingers not in a fist ${t.bends}`);
  // Rey 15 Dec night: procedural fist wraps every handle, wrist straight,
  // and NO hats/toques/bands/rope on any chef (hair visible instead).
  for(const side of ['left','right']){
   const f=row.fists[side];assert(f,`${id}/${side}: procedural fist missing`);
   assert.equal(f.fingers,0,`${id}/${side}: plain fist must have no finger detail ${f.fingers}`); // Rey 16 Dec plain fist
   assert(f.thumb,`${id}/${side}: merged thumb missing`);
   assert(f.wristAngle<=20,`${id}/${side}: wrist bent ${f.wristAngle}deg`);
  }
  const hatColors=['fff6e8','fffaf0','c96f92','f4cfdb','eeb1ca','f5f0e2','eee8dd','293d56','eee8d4'];
  assert.deepEqual(row.hats.filter(h=>hatColors.includes(h.color)),[],`${id}: hat pieces remain ${JSON.stringify(row.hats)}`);
  assert.deepEqual(row.orangeStraps,[],`${id}: orange strap/belt pieces ${row.orangeStraps}`);
  assert(row.framing.head[1]<.95&&Math.abs(row.framing.foot[1])<.95&&row.framing.head[1]>row.framing.foot[1],`${id}: not framed head-to-toe ${JSON.stringify(row.framing)}`);
  if(id==='sashimi'){assert(row.skinHandVerts>100,`sashimi hand skin vertices ${row.skinHandVerts}`);assert(row.skinShader,'sashimi hand skin shader missing');}
  if(id==='ramen'){
   const ladle=tool('Ramen');
   assert(ladle.size[1]<=.42,`ladle too tall ${ladle.size[1]}`);
   assert(ladle.maxY<=headY-.12,`ladle reaches head ${ladle.maxY}`);
   assert(ladle.bowl[1]<=ladle.hand[1]+.005,`ladle bowl not low ${ladle.bowl[1]} vs hand ${ladle.hand[1]}`); // straight-wrist fist sits forward of the wrist bone
   assert(ladle.bowl[2]>=ladle.hand[2]+.03,`ladle bowl not forward ${ladle.bowl[2]} vs hand ${ladle.hand[2]}`);
   assert(Math.hypot(ladle.bowl[0]-head[0],ladle.bowl[1]-head[1],ladle.bowl[2]-head[2])>=.30,`ladle bowl near head`);
   assert(ladle.bowl[1]<=headY-.30,`ladle bowl at head height ${ladle.bowl[1]}`);
  }
  if(id==='taco'){
   const spatula=tool('Taco'),blade=spatula.size;
   const extrude=(await page.evaluate(id=>{const THREE=window.review.THREE,t=window.review.rigs.get(id).root.userData.chefTools[0];const m=t.children.find(c=>c.isMesh&&c.geometry.type==='ExtrudeGeometry');m.geometry.computeBoundingBox();return m.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(m.getWorldScale(new THREE.Vector3())).toArray();},id));
   // Round 3b deliberately enlarged the turner 1.4x for fight readability;
   // the blade still stays narrower than the forearm.
   assert(extrude[0]<=.16,`spatula blade width ${extrude[0]}`);
   assert(extrude[1]<=row.forearm,`spatula blade ${extrude[1]} longer than forearm ${row.forearm}`);
   assert(Math.hypot(...spatula.size)<=.72,`spatula overall ${spatula.size}`); // bbox includes the normalized fist; blade enlarged for steel readability (Rey 16 Dec)
   
   assert(spatula.axisAngleToForearm>=20&&spatula.axisAngleToForearm<=120,`spatula grip angle ${spatula.axisAngleToForearm}`);assert(spatula.upY>=.40,`spatula not upright out of fist ${spatula.upY}`);
  }
  if(id==='kebab'){
   const skewer=tool('Kebab');
   assert(skewer.cubes>=4,`skewer food cubes ${skewer.cubes}`); // Rey ref: four meat cubes, hand visible below
   assert(skewer.largestCube>=.062,`kebab cubes too small ${skewer.largestCube}`);
   assert(skewer.cubeVolume>skewer.shaftVolume*3,`cubes do not dominate ${skewer.cubeVolume}/${skewer.shaftVolume}`);
   assert(skewer.coneHeight<=.06,`kebab tip too long ${skewer.coneHeight}`);
   assert(skewer.size[1]<=.50,`kebab too long ${skewer.size[1]}`);
   assert(skewer.axisAngleToForearm>=20,`kebab reads as blade ${skewer.axisAngleToForearm}`);assert(skewer.upY>=.70,`kebab skewer not upright from fist ${skewer.axis}`); // Rey ref: upright skewer
   
  }
  if(id==='sashimi'){
   const knife=tool('Sashimi');
   assert(knife.size[1]<=.44,`yanagiba too long ${knife.size[1]}`);
   assert(knife.upY>=.45,`yanagiba not raised from fist ${knife.axis}`); // wide blade diagonal-up, flat to camera (Rey 16 Dec)
  }
  if(id==='smoke'){
   for(const side of ['Right','Left']){const cleaver=tool('Sam '+side);assert(cleaver,'missing '+side+' cleaver');assert(cleaver.size[1]<=.58,`cleaver too big ${cleaver.size[1]}`);assert(cleaver.upY>=.55,`cleaver not carried upright ${cleaver.upY}`);} // rear cleaver diagonal, both wide + flat to camera
  }
  if(id==='dessert'){
   assert.equal(row.tools.length,0,'dessert must stay unarmed');for(const side of ['left','right'])assert(row.fistBends[side].length===5&&Math.min(...row.fistBends[side])>=40,`dessert ${side} fist open ${row.fistBends[side]}`);
   assert(!row.facePatch,'dessert forehead patch should be gone with the hat');
   assert(row.hats.some(h=>h.name==='Dessert hair'),'dessert hair dome missing');
  }
  // Ramen attack sweep: the ladle must never enter the face envelope.
  if(id==='ramen')for(const clip of ['punch','cross','launch','ult'])for(const f of [.25,.5,.75]){
   await page.evaluate(([id,clip,f])=>{const rig=window.review.rigs.get(id);return window.review.pose(id,clip,rig.clips[clip].duration*f,false,0);},[id,clip,f]);
   const atk=await measure(id);
   for(const t of atk.tools)assert(t.faceGap>=1.10,`${id}/${clip}/${f}: ladle enters face ${t.faceGap}`);
  }
  report.chefs[id]=row;console.log('CHEF PASS',id,JSON.stringify({knees:row.knees,elbows:row.elbows,swayX:row.swayX,tools:row.tools.map(t=>({name:t.name,size:t.size,faceGap:t.faceGap,upY:t.upY,axis:t.axisAngleToForearm,cubes:t.cubes,largest:t.largestCube,bowl:t.bowl}))}));
  // Full-body head-to-toe audit still, not a hand close-up.
  await page.evaluate(id=>window.review.pose(id,'idle',0.05,false,1),id);await page.screenshot({path:`${out}/${id}-idle.png`});
  }
  // Real market: crowd face decal outside the head sphere, and the fight-view
  // sky band must be orange-pink dusk (not purple) with visible cloud and ridge.
  await page.goto('http://127.0.0.1:8066/tests/market-review.html');await page.waitForFunction(()=>window.marketReview?.scene);
  const market=await page.evaluate(async()=>{
   const {scene,THREE}=window.marketReview,face=scene.getObjectByName('market-crowd-smiling-face'),head=scene.getObjectByName('market-crowd-head');
   const fm=new THREE.Matrix4(),hm=new THREE.Matrix4(),fp=new THREE.Vector3(),hp=new THREE.Vector3(),gaps=[];
   for(let i=0;i<face.count;i++){face.getMatrixAt(i,fm);head.getMatrixAt(i,hm);fp.setFromMatrixPosition(fm);hp.setFromMatrixPosition(hm);gaps.push(fp.distanceTo(hp));}
   const sky=scene.getObjectByName('market-sky'),canvas=sky.material.map.image,ctx=canvas.getContext('2d');
   const camera=new THREE.PerspectiveCamera(39,1024/576,.1,70);camera.position.set(0,2.15,6.2);camera.lookAt(0,.94,-1.25);camera.updateMatrixWorld(true);
   const ray=new THREE.Raycaster();ray.far=60;const rs=[],gs=[],bs=[],ls=[],vs=[];
   for(let iy=0;iy<=40;iy++)for(let ix=0;ix<=80;ix++){
    ray.setFromCamera(new THREE.Vector2(-1+2*ix/80,1-2*(iy/40)*.45),camera);
    const hit=ray.intersectObject(sky,false)[0];if(!hit||!hit.uv)continue;
    const v=hit.uv.y,px=Math.round((hit.uv.x%1+1)%1*(canvas.width-1)),py=Math.round((1-v)*(canvas.height-1));
    const d=ctx.getImageData(px,py,1,1).data,r=d[0],g=d[1],b=d[2];
    rs.push(r);gs.push(g);bs.push(b);ls.push(.2126*r+.7152*g+.0722*b);vs.push(v);
   }
   const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,pct=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length*p)];};
   const warm=rs.filter((r,i)=>r>bs[i]+20&&r>gs[i]+8&&ls[i]>60).length;
   const purple=rs.filter((r,i)=>bs[i]>r+8&&bs[i]>gs[i]+15).length;
   // Crowd arms sampled over several beats: no stiff sideways T-pose, and the
   // painted smile/eyes must carry real ink at arena distance.
   const armMeshes=['market-crowd-left-arm','market-crowd-right-arm'].map(n=>scene.getObjectByName(n)).filter(Boolean);
   const tmpM=new THREE.Matrix4(),tmpP=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),tmpS=new THREE.Vector3();
   let armSamples=0,tPose=0;const dir=new THREE.Vector3();
   for(const t of [.4,1.3,2.6,3.9,5.2,6.8]){window.marketReview.updateMarketAtmosphere(t);await new Promise(r=>setTimeout(r,40));for(const mesh of armMeshes)for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,tmpM);tmpM.decompose(tmpP,tmpQ,tmpS);dir.set(0,1,0).applyQuaternion(tmpQ);armSamples++;if(Math.abs(dir.y)<.32&&Math.abs(dir.z)<.45)tPose++;}}
   const fc=face.material.map.image,fctx=fc.getContext('2d');
   const ink=(y,h)=>{const a=fctx.getImageData(0,y,128,h).data;let n=0;for(let i=0;i<a.length;i+=4)if(a[i]<90&&a[i+1]<80&&a[i+2]<80)n++;return n/(a.length/4);};
   const crowd={armSamples,tPoseFrac:+(tPose/armSamples).toFixed(3),eyeInk:+ink(20,45).toFixed(3),smileInk:+ink(60,55).toFixed(3)};
   return {crowd,crowdCount:face.count,faceGapMin:Math.min(...gaps),skyView:{samples:ls.length,vMin:+Math.min(...vs).toFixed(3),vMax:+Math.max(...vs).toFixed(3),meanR:+mean(rs).toFixed(1),meanG:+mean(gs).toFixed(1),meanB:+mean(bs).toFixed(1),meanL:+mean(ls).toFixed(1),sd:+Math.sqrt(ls.reduce((s,l)=>s+(l-mean(ls))**2,0)/ls.length).toFixed(1),warmFrac:+(warm/ls.length).toFixed(3),purpleFrac:+(purple/ls.length).toFixed(3),p05:+pct(ls,.05).toFixed(1),p95:+pct(ls,.95).toFixed(1),cloudFrac:+(ls.filter(l=>l>105).length/ls.length).toFixed(3),ridgeFrac:+(ls.filter(l=>l<58).length/ls.length).toFixed(3)},skyName:sky.name,hasMap:!!sky.material.map};
  });
  assert(market.crowdCount>0,'crowd missing');assert(market.faceGapMin>.134,`crowd face inside head ${market.faceGapMin}`);assert(market.hasMap,'sky texture missing');
  const view=market.skyView;
  assert(view.samples>2000,`too few sky samples ${view.samples}`);
  assert(view.meanR>view.meanB+20,`fight sky not orange-pink: R${view.meanR} B${view.meanB}`);
  assert(view.meanR>view.meanG+12,`fight sky not warm: R${view.meanR} G${view.meanG}`);
  assert(view.warmFrac>.30,`warm dusk fraction low ${view.warmFrac}`);
  assert(view.purpleFrac<.08,`fight sky reads purple ${view.purpleFrac}`);
  assert(view.sd>12,`sky fight view is a flat wash sd=${view.sd}`);
  assert(view.p95-view.p05>40,`no cloud/ridge contrast ${view.p05}..${view.p95}`);
  assert(view.cloudFrac>.10,`clouds not visible ${view.cloudFrac}`);
  assert(view.ridgeFrac>.04,`mountains not visible ${view.ridgeFrac}`);
  assert(market.crowd.tPoseFrac<.12,`crowd arms too stiff ${market.crowd.tPoseFrac}`);
  assert(market.crowd.eyeInk>.01&&market.crowd.smileInk>.02,`crowd face not readable ${JSON.stringify(market.crowd)}`);
  report.market=market;
  // Real 1024x576 fight frame: write the screenshot, then read its top strip
  // back through a canvas so the sky claim is checked on the shipped view.
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  await page.goto('http://127.0.0.1:8066/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__og?.state.loaded||window.__og?.state.phase==='error');
  assert(await page.evaluate(()=>window.__og.state.loaded),'fight boot failed');
  await page.locator('#play-menu').click();
  await page.locator('[data-mode=local]').click();
  await page.locator('[data-fighter=taco]').click();
  await page.locator('[data-fighter=ramen]').click();
  await page.waitForFunction(()=>window.__og.state.screen==='fight'&&window.__og.state.timerSeconds<57);
  await page.waitForTimeout(900);
  const shot=await page.screenshot({path:`${out}/fight-1024.png`});await page.goto('about:blank'); // decode off the SwiftShader-saturated game page
  const fightView=await page.evaluate(async src=>{
   const img=new Image();img.src=src;await img.decode();
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);
   const rows=Math.floor(img.height*.42),d=g.getImageData(0,0,img.width,rows).data,rs=[],gs=[],bs=[],ls=[];
   for(let i=0;i<d.length;i+=4){rs.push(d[i]);gs.push(d[i+1]);bs.push(d[i+2]);ls.push(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);}
   const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
   return {width:img.width,height:img.height,skyRows:rows,meanR:+mean(rs).toFixed(1),meanG:+mean(gs).toFixed(1),meanB:+mean(bs).toFixed(1),warmFrac:+(rs.filter((r,i)=>r>bs[i]+20&&r>gs[i]+8&&ls[i]>60).length/ls.length).toFixed(3),purpleFrac:+(rs.filter((r,i)=>bs[i]>r+8&&bs[i]>gs[i]+15).length/ls.length).toFixed(3),sd:+Math.sqrt(ls.reduce((s,l)=>s+(l-mean(ls))**2,0)/ls.length).toFixed(1),darkFrac:+(ls.filter(l=>l<62).length/ls.length).toFixed(3),brightFrac:+(ls.filter(l=>l>105).length/ls.length).toFixed(3)};
  },'data:image/png;base64,'+shot.toString('base64'));
  assert.equal(fightView.width,1024,'fight capture width');assert.equal(fightView.height,576,'fight capture height');
  assert(fightView.meanR>fightView.meanB+8,`fight frame not warm R${fightView.meanR} B${fightView.meanB}`);
  assert(fightView.purpleFrac<.15,`fight frame reads purple ${fightView.purpleFrac}`);
  assert(fightView.sd>15,`fight frame sky flat ${fightView.sd}`);
  assert(fightView.darkFrac>.02&&fightView.brightFrac>.05,`fight frame lacks ridge/cloud separation ${fightView.darkFrac}/${fightView.brightFrac}`);
  report.fight=fightView;
  assert.deepEqual(report.errors,[]);
  fs.writeFileSync(`${out}/results.json`,JSON.stringify(report,null,2));console.log('AUDIT PASS');
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
