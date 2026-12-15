import * as THREE from 'three';
// Bone-local chef costume, fitted from the actual rig's head/chest matrices.
export function dressChef(root, skin, fighter) {
 root.updateMatrixWorld(true);
 const bodyBounds=new THREE.Box3();
 root.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)bodyBounds.expandByPoint(o.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(a,i)).applyMatrix4(o.matrixWorld));}});
 const bodySize=bodyBounds.getSize(new THREE.Vector3());
 // Trousers must never read as bare skin (Rey Sam screenshot 15 Dec): no
 // tan/khaki near skin #c99d79 — Sam dark denim, Taco deep rust, Kebab olive.
 const pantColors={taco:'#3a3f47',ramen:'#2e4a66',kebab:'#26324a',dessert:'#a893cc',sashimi:'#2c3550',smoke:'#1f2733'}; // ref illustrations 15 Dec
 const trouserColor=pantColors[fighter.id]||'#6b5a44';
 root.traverse(o=>{
   if(o.isMesh){o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;
   if(/prop|headset|antenna|radio/i.test(o.name))o.visible=false;
   const ms=Array.isArray(o.material)?o.material:[o.material];
   o.material=ms.map(m=>{
    m=m.clone();
    if(/m002_opacity/.test(m.name)){m.visible=false;}

    // Replace Kebab's stunt-costume camouflage trousers with clean chef whites.
    if(fighter.id==='kebab'&&/trousers/i.test(o.name)){
     m.map=null;m.color.set(/trim/i.test(m.name)?'#bd824b':'#e9e0cd');m.roughness=.9;
    }
    // Rocketbox packs Kebab's trousers and gloves into one camo body atlas,
    // not a separately named trouser mesh. The fitted chef jacket covers the
    // torso; remove the remaining camouflage from the exposed lower body.
    if(fighter.id==='kebab'&&/sm002_body/i.test(m.name)){
     m.map=null;m.color.set('#8e694e');m.roughness=.9;
    }
    const equipment=/helmet|combat_knife|equipment|tools?|vest/i.test(`${m.name} ${o.name}`);
    // Rocketbox military/construction source meshes keep their equipment in
    // separate material groups.  Transparent groups remove it while retaining
    // the verified body and face skin in the same skinned mesh.
    if((fighter.id==='kebab'&&equipment)||(fighter.id==='sashimi'&&/helmet|tools?|equipment|m111_opacity/i.test(`${m.name} ${o.name}`))){m.transparent=true;m.opacity=0;m.depthWrite=false;}
    m.roughness=/skin|face|head/i.test(m.name)?.64:.86;m.metalness=/trim|button/i.test(m.name)?.18:0;
    // Keep each chef's jacket legible in the small phone fight and portrait views.
    if(/Chef woven jacket/i.test(m.name)){
      const palette={taco:'#f4efdf',ramen:'#33506e',kebab:'#2c3a52',dessert:'#f6d7e0',sashimi:'#eef0e8',smoke:'#2e4a3a'};
      m.color.set(palette[fighter.id]||fighter.color);m.emissive.set(palette[fighter.id]||fighter.color);m.emissiveIntensity=.045;
    }
    return m;
   });
   if(!Array.isArray(o.geometry.groups)||ms.length===1)o.material=o.material[0];
   if(o.isSkinnedMesh){
    o.geometry=o.geometry.clone();
    if(fighter.id==='kebab'&&ms.some(m=>/sm002_head/.test(m.name))){
     const geometry=o.geometry,index=geometry.index,position=geometry.attributes.position;
     const key=i=>[position.getX(i),position.getY(i),position.getZ(i)].map(v=>Math.round(v*10000)).join(',');
     const adjacency=new Map();
     for(let i=0;i<index.count;i+=3){const keys=[0,1,2].map(j=>key(index.getX(i+j)));for(const k of keys){if(!adjacency.has(k))adjacency.set(k,new Set());for(const q of keys)adjacency.get(k).add(q);}}
     const seen=new Set(),keep=new Set();
     for(const k of adjacency.keys()){
      if(seen.has(k))continue;const pending=[k],component=[];
      while(pending.length){const q=pending.pop();if(seen.has(q))continue;seen.add(q);component.push(q);pending.push(...adjacency.get(q));}
      // The face/scalp is the large connected shell. Small eye shells stay;
      // separate raised goggle frame, strap and buckle shells are discarded.
      const ys=component.map(q=>Number(q.split(',')[1])/10000);
      if(component.length>600||Math.max(...ys)<1.72)for(const q of component)keep.add(q);
     }
     const kept=[];for(let i=0;i<index.count;i+=3){const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];if(ids.every(ix=>keep.has(key(ix))))kept.push(...ids);}
     geometry.setIndex(kept);
    }
    o.geometry.computeBoundingBox();
    const coords=[],cloth=[],legs=[],skinMask=[],handMask=[];const position=o.geometry.attributes.position,indices=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight;
    // Wrists let the hand skin read as bare skin through the source cuff.
    const wrists=o.skeleton.bones.filter(b=>/Hand$/i.test(b.name)).map(b=>b.getWorldPosition(new THREE.Vector3()));
    for(let i=0;i<position.count;i++){
     const world=o.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(position,i)).applyMatrix4(o.matrixWorld),v=world.clone().sub(bodyBounds.min).divide(bodySize);coords.push(v.x,v.y,v.z);
     let w=0,handWeight=0,foreWeight=0;for(let j=0;j<4;j++){const b=o.skeleton.bones[indices.getComponent(i,j)],sw=weights.getComponent(i,j);if(b&&/Spine|Arm|Shoulder|Clavicle|Hips/i.test(b.name)&&!/Hand|Finger/i.test(b.name))w+=sw;if(b&&/Hand|Finger|Thumb|Index|Middle|Ring|Pinky/i.test(b.name))handWeight+=sw;else if(b&&/ForeArm/i.test(b.name))foreWeight+=sw;}
     // Smooth rather than binary: a hard 0/1 cloth flag makes the printed
     // apron edge stair-step along triangle boundaries.
     cloth.push(THREE.MathUtils.smoothstep(w,.55,.9));let legWeight=0;for(let j=0;j<4;j++){const b=o.skeleton.bones[indices.getComponent(i,j)];if(b&&/Leg|Thigh|Calf/i.test(b.name))legWeight+=weights.getComponent(i,j);}legs.push(legWeight);
     const near=wrists.length?Math.min(...wrists.map(p=>p.distanceTo(world))):1;
     skinMask.push(Math.max(handWeight,foreWeight*(1-THREE.MathUtils.smoothstep(near,.02,.085))));handMask.push(handWeight);
    }
    o.geometry.setAttribute('chefCoords',new THREE.Float32BufferAttribute(coords,3));o.geometry.setAttribute('chefCloth',new THREE.Float32BufferAttribute(cloth,1));o.geometry.setAttribute('chefLeg',new THREE.Float32BufferAttribute(legs,1));o.geometry.setAttribute('chefSkin',new THREE.Float32BufferAttribute(skinMask,1));o.geometry.setAttribute('chefHand',new THREE.Float32BufferAttribute(handMask,1));
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const mat of mats){
     if(fighter.id==='dessert'&&/head/i.test(mat.name)){
      // Her source model wears a built-in white chef hat; Rey ordered no
      // hats. Discard the hat shell above the hairline — a hair dome below
      // covers the opening so the crown reads as hair, not a hole.
      mat.onBeforeCompile=shader=>{
       shader.vertexShader='attribute vec3 chefCoords;varying vec3 chefBind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchefBind=chefCoords;');
       shader.fragmentShader='varying vec3 chefBind;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(chefBind.y>.94)discard;');
      };mat.customProgramCacheKey=()=>fighter.id+'-no-source-hat';continue;
     }
     if(/face|head|hair|eye|opacity|helmet|equipment|knife/i.test(mat.name))continue;
     const apron={taco:'#26354d',ramen:'#f2ede2',kebab:'#5a4030',dessert:'#fff6f0',sashimi:'#2c3550',smoke:'#7a2e2e'}[fighter.id];
     // The print is evaluated in bind coordinates on the existing weighted cloth,
     // so apron, collar and buttons move with the body rather than float in front.
     mat.onBeforeCompile=shader=>{
      shader.uniforms.chefColor={value:new THREE.Color({taco:'#f4efdf',ramen:'#33506e',kebab:'#2c3a52',dessert:'#f6d7e0',sashimi:'#eef0e8',smoke:'#2e4a3a'}[fighter.id])};shader.uniforms.apronColor={value:new THREE.Color(apron)};shader.uniforms.trouserColor={value:new THREE.Color(trouserColor)};shader.uniforms.skinColor={value:new THREE.Color({taco:'#96684a',ramen:'#a67a56',kebab:'#4e3120',dessert:'#5f3a28',sashimi:'#b0865e',smoke:'#96684a'}[fighter.id]||'#c99d79')};
      shader.vertexShader='attribute vec3 chefCoords;attribute float chefCloth;attribute float chefLeg;attribute float chefSkin;attribute float chefHand;varying float legMask;varying vec3 chefBind;varying float clothMask;varying float skinMask;varying float handMask;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchefBind=chefCoords;clothMask=chefCloth;legMask=chefLeg;skinMask=chefSkin;handMask=chefHand;');
      shader.fragmentShader='varying float legMask;varying vec3 chefBind;varying float clothMask;varying float skinMask;varying float handMask;uniform vec3 chefColor;uniform vec3 apronColor;uniform vec3 skinColor;uniform vec3 trouserColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       if(handMask>.45)discard;vec3 c=chefBind;float centre=abs(c.x-.5);float front=step(.51,c.z);
       float mask=${/skin/i.test(mat.name)?'step(.35,legMask)*step(c.y,.53)':'max(clothMask*step(.25,c.y)*step(c.y,.85),step(c.y,.53))'};
       vec3 trousers=trouserColor;
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(trousers,chefColor,step(.53,c.y)),mask);
       // Colour lies on the original weighted garment: no floating apron panel.
       float waist=step(.50,c.y)*step(c.y,.56)*(1.0-smoothstep(.168,.178,centre));
       float bib=step(.55,c.y)*step(c.y,.73)*step(centre,.115);
       float straps=step(.70,c.y)*step(c.y,.82)*step(abs(centre-.105),.018);
       float belt=step(abs(c.y-.555),.014)*step(centre,.24);
       float apron=max(waist,max(belt,${['ramen','dessert'].includes(fighter.id)?'0.0':'max(bib,straps)'}))*front*mask;
       
       // Fine cloth/leather grain and seam lines, stable in bind coordinates.
       float weave=sin(c.x*900.0)*sin(c.y*1100.0)*.018;
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor*(1.0+weave),apron);${fighter.id==='smoke'?'float plaid=step(.5,mod(floor(c.x*46.0),2.0))*step(.5,mod(floor(c.y*46.0),2.0));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.08,.07),plaid*apron*.75);':''}
       float seam=step(abs(centre-.162),.004)*waist+step(abs(c.y-.505),.003)*waist;
       vec3 trim=apronColor*.72;
       diffuseColor.rgb=mix(diffuseColor.rgb,trim,min(1.0,seam)*front*mask);
       float pocket=step(centre,.09)*step(.505,c.y)*step(c.y,.545)*front*mask;
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor*.86,pocket);
       float pocketSeam=step(abs(c.y-.545),.003)*step(centre,.09)*front*mask;
       diffuseColor.rgb=mix(diffuseColor.rgb,trim,pocketSeam);
       // Dessert's source gown is a floor-length pink flare that hides both
       // legs and the tailored trousers. Drop the body surface below the hip;
       // the separate trouser legs and shoes then own the lower silhouette.
       ${fighter.id==='dessert'&&/body/i.test(mat.name)?'if(c.y<0.56)discard;':''}
       ${fighter.id==='taco'?"float stripe=mod(floor(c.y*240.0),4.0);vec3 woven=stripe<1.0?vec3(.8,.13,.08):stripe<2.0?vec3(.08,.38,.25):stripe<3.0?vec3(.95,.65,.12):vec3(.08,.28,.48);diffuseColor.rgb=mix(diffuseColor.rgb,woven,straps*front*mask);":''}
       ${fighter.id==='sashimi'?"float wrap=step(abs(centre-(.83-c.y)*.42),.018)*step(.62,c.y)*step(c.y,.83);float sash=step(abs(c.y-.62),.018);diffuseColor.rgb=mix(diffuseColor.rgb,apronColor,max(wrap,sash)*front*mask);":''}
       float buttons=step(abs(centre-.055),.007)*step(.60,c.y)*step(c.y,.79)*step(.6,cos(c.y*190.0));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15),buttons*front*mask*(1.0-apron));
       diffuseColor.rgb=mix(diffuseColor.rgb,skinColor,smoothstep(.30,.70,skinMask));
`);
     };mat.customProgramCacheKey=()=>fighter.id+'-chef-full-trousers-v3-nohat-fist-'+/skin/i.test(mat.name);
    }
   }
  }
 });
 const bones=skin.skeleton.bones;
 const bone=n=>bones.find(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith(n.toLowerCase()));
  function piece(parent,geo,mat,worldPosition){
  const m=new THREE.Mesh(geo,mat);m.castShadow=false;m.receiveShadow=true;parent.add(m);
  // GLB bones use different local units and axes: fit in world metres once.
  parent.updateWorldMatrix(true,false);const q=new THREE.Quaternion(),s=new THREE.Vector3();parent.matrixWorld.decompose(new THREE.Vector3(),q,s);
  m.position.copy(parent.worldToLocal(worldPosition.clone()));m.quaternion.copy(q.invert());m.scale.set(1/s.x,1/s.y,1/s.z);return m;
 }
 function detailMaterial(color, roughness=.72, metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness,flatShading:true});}
 function detail(parent,geo,color,pos,roughness=.72,metalness=0){return piece(parent,geo,detailMaterial(color,roughness,metalness),pos);}
 // Tailored trouser legs: one smooth garment per leg. Each segment is a
 // tapered elliptical tube; the thigh and calf meet at the knee with exactly
 // the same radius, and the joint sphere uses that radius, so a bent knee
 // reads as one trouser instead of two stacked tubes with a cut between.
 const bodyForward=new THREE.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));bodyForward.y=0;
 if(bodyForward.lengthSq()<1e-6)bodyForward.set(0,0,1);bodyForward.normalize();
 const trouserMat=new THREE.MeshStandardMaterial({color:trouserColor,roughness:.9,metalness:0});
 // Pre-553 trouser fit (Dec 13 long trousers): the 553 slim tubes let the
 // thigh skin poke through in the Dec 11 stance and read as shorts. Radius
 // fractions of body height: top r, knee .84r, calf .80r, hem .69r.
 const trouserR={kebab:.066,smoke:.065,taco:.060,ramen:.054,dessert:.056,sashimi:.058}[fighter.id]||.058; // sturdy ref legs
 const trouserTarget={top:trouserR,knee:trouserR*.82,calf:trouserR*.80,hem:trouserR*.69};
 const inBone=(parent,geo)=>{const m=new THREE.Mesh(geo,trouserMat);m.castShadow=false;m.receiveShadow=true;parent.updateWorldMatrix(true,false);geo.applyMatrix4(parent.matrixWorld.clone().invert());parent.add(m);return m;};
 const tube=(parent,start,end,radiusAt,stations=14,radial=20)=>{
  const axis=end.clone().sub(start),len=axis.length(),dir=axis.clone().normalize();
  const fwd=bodyForward.clone().addScaledVector(dir,-bodyForward.dot(dir));
  if(fwd.lengthSq()<1e-5)fwd.set(0,0,1).addScaledVector(dir,-dir.z);fwd.normalize();
  const side=new THREE.Vector3().crossVectors(dir,fwd).normalize();
  const pos=[],idx=[],ring=radial+1;
  for(let i=0;i<=stations;i++){
   const t=i/stations,c=start.clone().addScaledVector(dir,len*t),r=radiusAt(t);
   for(let j=0;j<=radial;j++){const a=j/radial*Math.PI*2,cs=Math.cos(a)*r,sn=Math.sin(a)*r*.82;pos.push(c.x+side.x*cs+fwd.x*sn,c.y+side.y*cs+fwd.y*sn,c.z+side.z*cs+fwd.z*sn);}
  }
  for(let i=0;i<stations;i++)for(let j=0;j<radial;j++){const a=i*ring+j,b=a+ring;idx.push(a,b,a+1,b,b+1,a+1);}
  const top=pos.length/3;pos.push(...start.toArray());const bottom=pos.length/3;pos.push(...end.toArray());
  for(let j=0;j<radial;j++){idx.push(top,j+1,j);idx.push(bottom,stations*ring+j,stations*ring+j+1);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=inBone(parent,geo);
  mesh.userData.radii={top:+radiusAt(0).toFixed(4),mid:+radiusAt(.5).toFixed(4),end:+radiusAt(1).toFixed(4),samples:Array.from({length:stations+1},(_,i)=>+radiusAt(i/stations).toFixed(4))};
  return mesh;
 };
 // One measured fit per foot, shared by the trousers (hem height) and the
 // shoes (upper/sole), so the hem always meets the shoe top it sits on.
 const footMeshes=[];root.traverse(o=>{if(o.isSkinnedMesh)footMeshes.push(o)});
 const footFits=new Map();
 const footFit=side=>{
  if(footFits.has(side))return footFits.get(side);
  const ankle=bone(side+'Foot'),toe=bone(side+'ToeBase');let fit=null;
  if(ankle){
   const points=[],v=new THREE.Vector3();
   for(const mesh of footMeshes){
    mesh.skeleton.update();const g=mesh.geometry;
    for(let i=0;i<g.attributes.position.count;i++){
     let weight=0;
     for(let k=0;k<4;k++){
      const b=mesh.skeleton.bones[g.attributes.skinIndex.getComponent(i,k)];
      if(b&&new RegExp(side+'(Foot|ToeBase)$','i').test(b.name))weight+=g.attributes.skinWeight.getComponent(i,k);
     }
     if(weight<=.4)continue;
     v.fromBufferAttribute(g.attributes.position,i);mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);points.push(v.clone());
    }
   }
   if(points.length>=8){
    const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
    const footAt=ankle.getWorldPosition(new THREE.Vector3());
    const forward=(toe?toe.getWorldPosition(new THREE.Vector3()):footAt.clone().add(new THREE.Vector3(0,0,1))).sub(footAt).setY(0);
    if(forward.lengthSq()<1e-6)forward.set(0,0,1);forward.normalize();
    const right=new THREE.Vector3(0,1,0).cross(forward).normalize(),up=new THREE.Vector3(0,1,0);
    let uMin=Infinity,uMax=-Infinity,vMin=Infinity,vMax=-Infinity;
    for(const p of points){const u=p.dot(forward),w=p.dot(right);uMin=Math.min(uMin,u);uMax=Math.max(uMax,u);vMin=Math.min(vMin,w);vMax=Math.max(vMax,w);}
    fit={ankle,toe,forward,right,up,minY,maxY,uMin,uMax,vMin,vMax,centreV:(vMin+vMax)/2,length:uMax-uMin,width:vMax-vMin};
   }
  }
  footFits.set(side,fit);return fit;
 };
 const shoeMetrics=fit=>{
  if(!fit)return null;
  const {forward,right,up,minY,maxY,uMin,uMax,centreV,length,width}=fit;
  // Thin sole tucked under the upper, and a shoe at most 15% of body height,
  // centred on the foot so the ankle stays inside it.
  const soleDepth=Math.max(.012,Math.min(.017,(maxY-minY)*.15));
  const shoeLength=Math.min(length*.97+.006,bodySize.y*.15);
  const shoeWidth=Math.min(width*.98+.004,shoeLength*.72);
  const origin=forward.clone().multiplyScalar((uMin+uMax)/2-shoeLength/2).addScaledVector(right,centreV).addScaledVector(up,minY-.004); // pre-553 seat: sole under foot skin in Dec 11 stance
  const soleTop=soleDepth+.004;
  const height=THREE.MathUtils.clamp((maxY-minY)*.92+.030,.082,.125);
  return {origin,shoeLength,shoeWidth,soleDepth,soleTop,height,top:origin.y+soleTop+height};
 };
 for(const side of ['Left','Right']){
  const hip=bone(side+'UpLeg'),knee=bone(side+'Leg'),ankle=bone(side+'Foot');
  if(!hip||!knee||!ankle)continue;
  const hp=hip.getWorldPosition(new THREE.Vector3()),kp=knee.getWorldPosition(new THREE.Vector3()),ap=ankle.getWorldPosition(new THREE.Vector3());
  const kneeR=trouserTarget.knee*bodySize.y,topR=trouserTarget.top*bodySize.y,calfR=trouserTarget.calf*bodySize.y,hemR=trouserTarget.hem*bodySize.y;
  const thighDir=hp.clone().sub(kp).normalize(),calfDir=kp.clone().sub(ap).normalize();
  // Run the thigh up under the jacket (Dessert needs it past her gown discard)
  // and the calf into the shoe, without stretching either segment.
  const thighStart=hp.clone().addScaledVector(thighDir,fighter.id==='dessert'?.125:.055);
  // Cut the hem at the shoe's top edge: the trouser meets the shoe collar
  // instead of draping over the whole upper.
  const shoeTop=shoeMetrics(footFit(side))?.top;
  const hemMargin=fighter.id==='dessert'?.040:fighter.id==='smoke'?.038:fighter.id==='ramen'?.025:fighter.id==='kebab'?.029:fighter.id==='sashimi'?.024:.030;
  const calfEnd=shoeTop!=null?ap.clone().addScaledVector(calfDir,(shoeTop+hemMargin-ap.y)/Math.max(.35,calfDir.y)):ap.clone().addScaledVector(calfDir,-.022);
  tube(hip,thighStart,kp,t=>kneeR+(topR-kneeR)*Math.pow(1-t,.8)).name='Tailored full-length trousers';
  tube(knee,kp,calfEnd,t=>t<.3?kneeR+(calfR-kneeR)*THREE.MathUtils.smoothstep(t,0,.3):calfR+(hemR-calfR)*THREE.MathUtils.smoothstep(t,.3,1)).name='Tailored full-length trousers';
  const joint=new THREE.SphereGeometry(kneeR*.80,18,12);joint.scale(1,1,.82);joint.translate(kp.x,kp.y,kp.z);
  inBone(knee,joint).name='Trouser knee';
  const cuff=new THREE.TorusGeometry(hemR*.94,.006,8,20);cuff.rotateX(Math.PI/2);cuff.scale(1,1,.82);cuff.translate(calfEnd.x,calfEnd.y,calfEnd.z);
  inBone(knee,cuff).name='Trouser hem';
 }
 // Closed shoes cover the source feet in every pose. The upper and sole are
 // authored in bind-pose world metres, then pinned to the foot bone so they
 // follow the same ankle motion as the skin underneath.
 const shoePalette={
  taco:{upper:'#5b3a25',sole:'#3a2a1c',lace:'#e8d8b4'},
  ramen:{upper:'#20242d',sole:'#2a2118',lace:'#c94a44'},
  kebab:{upper:'#6d4628',sole:'#3a2a1c',lace:'#e6d2a8'},
  dessert:{upper:'#d98aa8',sole:'#6b4a3a',lace:'#fff2f5'},
  sashimi:{upper:'#243444',sole:'#2a2118',lace:'#8fa6ba'},
  smoke:{upper:'#2b2320',sole:'#241c16',lace:'#c9a36a'}
 }[fighter.id];
 root.userData.chefShoes=[];
 const worldPiece=(parent,geo,mat)=>{
  const m=new THREE.Mesh(geo,mat);m.castShadow=false;m.receiveShadow=true;
  parent.updateWorldMatrix(true,false);
  // Geometry is already in bind-pose world metres: cancel the bone transform
  // now, then inherit exactly the bone's later motion.
  parent.matrixWorld.clone().invert().decompose(m.position,m.quaternion,m.scale);parent.add(m);return m;
 };
 for(const side of ['Left','Right']){
  const fit=footFit(side);if(!fit)continue;
  const {ankle,forward,right,up}=fit;
  const {origin,shoeLength,shoeWidth,soleDepth,soleTop,height}=shoeMetrics(fit);
  // Rounded footprint tucked just inside the upper: a thin sole under the
  // shoe, never a wide flat slipper sticking out around it.
  const soleWidth=shoeWidth*.90,soleLength=shoeLength*.84;
  const shape=new THREE.Shape(),radius=Math.min(soleWidth*.48,soleLength*.24);
  shape.moveTo(radius,0);
  shape.lineTo(soleLength-radius,0);shape.absarc(soleLength-radius,soleWidth/2-radius,radius,-Math.PI/2,Math.PI/2,false);
  shape.lineTo(radius,soleWidth);shape.absarc(radius,soleWidth/2-radius,radius,Math.PI/2,Math.PI*3/2,false);
  const soleGeo=new THREE.ExtrudeGeometry(shape,{depth:soleDepth,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2,steps:1});
  soleGeo.translate(0,0,.002);
  // Toe spring and heel bevel: a flat plate digs its corners into the floor
  // when the ankle pitches or the leg shears; a rocked sole rolls instead.
  {
   const sp=soleGeo.attributes.position;
   for(let i=0;i<sp.count;i++){
    if(sp.getZ(i)>.004)continue;
    const t=sp.getX(i)/Math.max(.001,soleLength);
    sp.setZ(i,sp.getZ(i)+.004*THREE.MathUtils.smoothstep(Math.abs(t-.5),.30,.50));
   }
   soleGeo.computeVertexNormals();
  }
  // Shape x runs heel->toe, shape y across the foot, extrusion becomes up.
  soleGeo.applyMatrix4(new THREE.Matrix4().makeBasis(forward,right,up).setPosition(origin.clone().addScaledVector(right,-soleWidth/2)));
  const soleMat=detailMaterial(shoePalette.sole,.86);
  const sole=worldPiece(ankle,soleGeo,soleMat);sole.name='Chef shoe sole '+side;
  // Swept upper: rounded last, high over the instep and low over the toe.
  const stations=16,segments=10,positions=[],indices=[];
  for(let i=0;i<=stations;i++){
   const t=i/stations,w=.5*shoeWidth*Math.pow(Math.max(0,1-Math.pow(2*t-1,6)),1/3)*Math.min(1,t/.05,(1-t)/.05)**.5;
   const h=height*(.30+.70*Math.exp(-(((t-.28)/.34)**2)));
   for(let j=0;j<=segments;j++){
    const a=j/segments*Math.PI;
    positions.push(t*shoeLength,h*Math.sin(a),w*Math.cos(a));
   }
  }
  for(let i=0;i<stations;i++)for(let j=0;j<segments;j++){
   const a=i*(segments+1)+j,b=a+segments+1;
   indices.push(a,b,a+1,b,b+1,a+1);
  }
  const upperGeo=new THREE.BufferGeometry();upperGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));upperGeo.setIndex(indices);upperGeo.computeVertexNormals();
  upperGeo.applyMatrix4(new THREE.Matrix4().makeBasis(forward,up,right).setPosition(origin.clone().addScaledVector(up,soleTop)));
  const upper=worldPiece(ankle,upperGeo,detailMaterial(shoePalette.upper,.64,.05));upper.name='Chef shoe upper '+side;
  // Two cross-straps read as laces at fight distance without a texture.
  for(const t of [.34,.48]){
   const w=.5*shoeWidth*Math.pow(Math.max(0,1-Math.pow(2*t-1,6)),1/3),h=height*(.30+.70*Math.exp(-(((t-.28)/.34)**2)));
   const laceGeo=new THREE.BoxGeometry(.012,.006,w*1.35);
   laceGeo.applyMatrix4(new THREE.Matrix4().makeBasis(forward,up,right).setPosition(origin.clone().addScaledVector(forward,t*shoeLength).addScaledVector(up,soleTop+h*.97)));
   const lace=worldPiece(ankle,laceGeo,detailMaterial(shoePalette.lace,.5));lace.name='Chef shoe lace '+side;
  }
  root.userData.chefShoes.push({mesh:sole,side});
 }
 const head=bone('Head');
 const p=head.getWorldPosition(new THREE.Vector3());
 // Rey 15 Dec night: NO hats on any chef — no toques, pillbox, bands or
 // rope. Hair and faces stay fully visible; beards below are kept.
 // Face pieces use the measured head joint and its world-space fit, then
 // inherit that bone through every captured pose. Faces remain approximations.

 function oval(x,y,z,rx,ry,rz,color){const m=detail(head,new THREE.SphereGeometry(1,16,12),color,new THREE.Vector3(p.x+x,p.y+y,p.z+z));m.scale.multiply(new THREE.Vector3(rx,ry,rz));return m;}
 function faceSurface(name,color,mask){
  const source=[];root.traverse(o=>{if(o.isSkinnedMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>/head/i.test(m.name)))source.push(o);});
  for(const o of source){
   const geometry=o.geometry.clone(),pos=geometry.attributes.position,vertices=[];
   for(let i=0;i<pos.count;i++)vertices.push(...o.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(pos,i)).applyMatrix4(o.matrixWorld).sub(p).toArray());
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
   const mat=detailMaterial(color,.96);mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 facePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacePoint=position;');
    shader.fragmentShader='varying vec3 facePoint;float sq(float v){return v*v;}\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 f=facePoint;float x=abs(f.x);if(!(${mask}))discard;
     float grain=sin(f.x*2200.0+sin(f.y*900.0))*sin(f.y*1800.0)*.06;diffuseColor.rgb*=1.0+grain;${fighter.id==='kebab'?"diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.45),smoothstep(.025,.06,grain)*.22);":''}`);
   };mat.customProgramCacheKey=()=>fighter.id+name;
   const m=piece(head,geometry,mat,p);m.name=name;m.castShadow=false;m.scale.multiplyScalar(1.015);
  }
 }
 if(fighter.id==='taco'){
  faceSurface('Taco mustache and goatee','#2c2018','f.z>.09 && (sq((x-.018)/.024)+sq((f.y-.045)/.007)<1.0 || sq(f.x/.022)+sq((f.y+.006)/.026)<1.0)');
 }
 if(fighter.id==='ramen'){
  faceSurface('Ramen small goatee','#2b211b','f.z>.09 && sq(f.x/.016)+sq((f.y+.009)/.023)<1.0');
 }
 if(fighter.id==='kebab'){
  faceSurface('Kebab salt pepper beard','#3d3c37','f.z>.04 && ((sq(f.x/.077)+sq((f.y-.012)/.063)<1.0 && f.y<.025-.20*x)||(x>.047 && x<.080 && f.y<.065-x*.18 && f.y>-.005)||(sq(f.x/.042)+sq((f.y-.048)/.009)<1.0))');
  oval(0,-.029,.091,.052,.035,.023,'#484943');
 }
 if(fighter.id==='dessert'){
  const hair=detail(head,new THREE.SphereGeometry(1,24,16),'#1d1512',new THREE.Vector3(p.x,p.y+.140,p.z-.027),.85);
  hair.scale.multiply(new THREE.Vector3(.089,.086,.099));hair.name='Dessert hair';
 }
 if(fighter.id==='sashimi'){
  faceSurface('Sashimi chin goatee','#8d8d80','f.z>.09 && sq(f.x/.016)+sq((f.y+.01)/.025)<1.0');
 }
 if(fighter.id==='smoke'){
  // Chin beard only — the old sideburn region printed a black patch on
  // Sam's cheek (Rey screenshot 15 Dec). Lighter brown, below the mouth.
  faceSurface('Sam short gray beard','#4a382a','f.z>.075 && sq(f.x/.046)+sq((f.y+.010)/.026)<1.0 && f.y<.004');
 }
 // Reference outfit signatures sit on the existing bones, preserving hit volumes.
 const chest=bone('Spine2')||bone('Spine'),hip=bone('Hips')||bone('Pelvis');
 const cp=chest.getWorldPosition(new THREE.Vector3()),hp=hip.getWorldPosition(new THREE.Vector3());
 if(fighter.id==='smoke'){
  // No floating apron straps or oversized belt box: Sam's apron is the
  // printed waist panel on the jacket, so nothing protrudes from the chest.
  detail(hip,new THREE.CylinderGeometry(.056,.056,.016,10),'#6f4a2d',new THREE.Vector3(hp.x,hp.y+.015,hp.z+.142),.52,.18).rotation.x=Math.PI/2;
 }
 if(fighter.id==='ramen'){
  detail(chest,new THREE.TorusGeometry(.034,.004,5,12),'#f7ead1',new THREE.Vector3(cp.x-.085,cp.y-.025,cp.z+.135));
  for(let i=0;i<3;i++)detail(chest,new THREE.BoxGeometry(.035,.004,.004),'#f7ead1',new THREE.Vector3(cp.x-.085,cp.y-.015+i*.012,cp.z+.14));
 }
 // Faceted expressive brows retain the original face and measured head size.
 for(const side of [-1,1]){const brow=oval(side*.038,.113,.100,.023,.005,.006,'#372923');brow.rotation.z=side*.18;}
 // Culinary tools are closed profiled meshes, with the grip at the socket.
 // Socket axes are fitted once in the native rest pose; animation owns the hand.
 const chefTools=[];root.userData.chefTools=chefTools;
 const steel=detailMaterial('#9fb0b8',.34,.55),wood=detailMaterial('#60402b',.66),dark=detailMaterial('#41484b',.48,.5);
 // Bright edge steel keeps the two small tools readable at fight distance.
 const brightSteel=detailMaterial('#f7fbfc',.20,.36);brightSteel.emissive=new THREE.Color('#5c6f78');brightSteel.emissiveIntensity=.45;
 const average=points=>points.reduce((sum,p)=>sum.add(p),new THREE.Vector3()).multiplyScalar(1/Math.max(1,points.length));
 // The actual skinned fingers, grouped into thumb/index/middle/ring/pinky chains.
 function fingerChains(hand){
  const chains={};hand.traverse(o=>{
   if(!o.isBone)return;const match=o.name.match(/(Thumb|Index|Middle|Ring|Pinky)(\d)$/i);if(!match)return;
   const key=match[1].toLowerCase();(chains[key]??=[])[+match[2]-1]=o;
  });
  for(const key of Object.keys(chains))chains[key]=chains[key].filter(Boolean);
  return chains;
 }
 // Grip channel: the closed fist's own joint ring. The handle crosses the palm
 // from the pinky heel toward the thumb web, so the existing knuckle curl wraps it.
 function gripFrame(hand){
  const chains=fingerChains(hand),points=name=>(chains[name]||[]).map(b=>b.getWorldPosition(new THREE.Vector3()));
  const fingers=['index','middle','ring','pinky'];
  const centres=fingers.map(name=>points(name)[1]).filter(Boolean),knuckles=fingers.map(name=>points(name)[0]).filter(Boolean);
  if(centres.length<3||knuckles.length<3)return null;
  const thumb=points('thumb')[0]||knuckles[0],pinky=points('pinky')[0]||knuckles[knuckles.length-1];
  const axis=thumb.clone().sub(pinky).normalize();
  const tips=fingers.map(name=>points(name)[2]).filter(Boolean);
  const palm=(tips.length?average(tips):average(centres)).sub(average(knuckles)).normalize();
  return {centre:average(centres),axis,palm};
 }
 function tool(side,name){
  const hand=bone(side+'Hand'),frame=gripFrame(hand),wrist=hand.getWorldPosition(new THREE.Vector3());
  const socket=piece(hand,new THREE.BufferGeometry(),dark,frame?.centre||wrist);socket.name=name;chefTools.push(socket);
  // Compact tools stay outside the cheek through guard/cross recovery.
  // This fit is fixed in the hand: no independent weapon animation.
  socket.scale.multiplyScalar(({taco:.80,ramen:.74,kebab:.64,dessert:.82,sashimi:.70,smoke:.84})[fighter.id]); // sturdy root scale compensation
  if(frame){
   const y=frame.axis.clone().normalize();
   const z=frame.palm.clone().addScaledVector(y,-frame.palm.dot(y));
   if(z.lengthSq()<.0001)z.set(0,0,1).addScaledVector(y,-y.z);
   z.normalize();const x=new THREE.Vector3().crossVectors(y,z).normalize();
   const world=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
   socket.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  }
  return socket;
 }
 function part(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=false;parent.add(m);return m;}
 function grip(parent,length=.16){part(parent,new THREE.CylinderGeometry(.016,.018,length,12),wood,0,length*.30,0);for(let i=0;i<3;i++)part(parent,new THREE.TorusGeometry(.0175,.002,5,12),steel,0,length*.08+i*.028,0).rotation.x=Math.PI/2;parent.userData.gripCentre=length*.30;
  return parent;}
 // Slide the socket down its own axis so the handle centre, not the butt, sits in the fist.
 function seat(parent){const centre=parent.userData.gripCentre||0;parent.position.addScaledVector(new THREE.Vector3(0,1,0).applyQuaternion(parent.quaternion),-centre*parent.scale.y);return parent;}
 function blade(parent,points,depth=.012,mat=steel){const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:1,steps:1});geo.translate(0,0,-depth/2);return part(parent,geo,mat);}
 function bowl(parent,radius,depth,y,mat){
  const profile=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI/2;profile.push(new THREE.Vector2(Math.sin(a)*radius,depth*(1-Math.cos(a))));}
  for(let i=16;i>=0;i--){const a=i/16*Math.PI/2;profile.push(new THREE.Vector2(Math.sin(a)*(radius+.008),depth*(1-Math.cos(a))-.008));}
  const m=part(parent,new THREE.LatheGeometry(profile,40),mat,0,y,0);m.rotation.x=Math.PI/2;return m;
 }
 if(fighter.id==='taco'){
  const spatula=tool('Right','Taco spatula');grip(spatula);seat(spatula);
  // One-hand turner: short neck, blade about the length of the forearm.
  // Round 3b: blade enlarged 1.4x so the turner reads in the fight silhouette.
  part(spatula,new THREE.CylinderGeometry(.009,.010,.09,10),steel,0,.20,0);
  blade(spatula,[[-.026,.22],[-.052,.30],[-.050,.40],[.050,.40],[.052,.30],[.026,.22]],.009,steel);
  // Dark spine gives the bright blade an edge against the dusk sky.
  part(spatula,new THREE.BoxGeometry(.100,.009,.015),dark,0,.395,0);
 }
 if(fighter.id==='ramen'){
  // Serving ladle: the bowl sits just past the fist so it never reads as an
  // aerial. Round 3b: bowl and handle enlarged 1.4x for fight readability.
  const spoon=tool('Right','Ramen long ladle');grip(spoon,.15);seat(spoon);
  part(spoon,new THREE.CylinderGeometry(.013,.014,.385,8),steel,0,.255,0);bowl(spoon,.108,.070,.44,steel);
  // Dark rim keeps the bowl's silhouette legible when it faces the camera.
  part(spoon,new THREE.TorusGeometry(.116,.005,6,24),dark,0,.44,.070);
 }
 if(fighter.id==='kebab'){
  const skewer=tool('Right','Kebab flat skewer');grip(skewer,.13);seat(skewer);
  // A street kebab stick: short thin shaft and tip, with the food threaded
  // close to the fist so the cubes own the silhouette instead of a blade.
  part(skewer,new THREE.CylinderGeometry(.005,.005,.34,6),steel,0,.22,0);
  part(skewer,new THREE.ConeGeometry(.0045,.045,6),steel,0,.412,0);
  part(skewer,new THREE.TorusGeometry(.013,.0035,6,14),dark,0,.065,0).rotation.x=Math.PI/2;
  const grilled=detailMaterial('#8a4a29',.78),charred=detailMaterial('#5b2f1c',.85),pepper=detailMaterial('#b23a2a',.70),onion=detailMaterial('#ddceac',.80);
  for(const [y,mat,sx,sy,sz,ry] of [[.115,grilled,.080,.070,.070,.3],[.185,pepper,.070,.074,.064,-.4],[.255,grilled,.088,.080,.076,.7],[.325,onion,.068,.068,.062,.2],[.385,charred,.074,.066,.060,-.5]]){
   part(skewer,new THREE.BoxGeometry(sx,sy,sz),mat,0,y,0).rotation.y=ry;
  }
 }
 if(fighter.id==='sashimi'){
  // Yanagiba scaled to a chef's knife, not a two-handed sword.
  const knife=tool('Right','Sashimi yanagiba');grip(knife,.15);seat(knife);blade(knife,[[-.014,.10],[-.013,.36],[-.004,.42],[.020,.37],[.022,.105]],.008);
  part(knife,new THREE.CylinderGeometry(.020,.020,.014,16),dark,0,.10,0);
 }
 if(fighter.id==='smoke')for(const side of ['Right','Left']){
  const cleaver=tool(side,'Sam '+side+' meat cleaver');grip(cleaver,.15);seat(cleaver);
  // Round 3b: the butcher blade is 1.4x taller and wider; the rivets and pin
  // move with it so the cleaver keeps a readable scale at fight distance.
  // Darker brushed steel + narrower blade: bright steel blew out to a
  // white blank slab in Rey's screenshot. Spine, edge and fuller lines
  // keep the cleaver readable as metal, not paper.
  const cleaverSteel=detailMaterial('#6f7d85',.45,.35);
  blade(cleaver,[[-.035,.09],[-.038,.52],[.185,.52],[.195,.15],[.15,.11]],.016,cleaverSteel);
  part(cleaver,new THREE.BoxGeometry(.225,.014,.020),dark,.072,.518,0);
  part(cleaver,new THREE.BoxGeometry(.014,.40,.020),dark,-.034,.32,0);
  part(cleaver,new THREE.BoxGeometry(.14,.007,.019),dark,.07,.40,0);
  part(cleaver,new THREE.CylinderGeometry(.009,.009,.022,12),dark,.145,.46,.001).rotation.x=Math.PI/2;
  for(const y of [-.04,.012,.058])part(cleaver,new THREE.SphereGeometry(.0045,8,6),steel,0,y,.016);
 }

 // Procedural fist (fresh approach, Rey 15 Dec night): the source hand is a
 // flat slab whose tiny fingers dangle below the handle, so the slab is
 // discarded in the cloth shader (chefHand) and replaced by a built fist:
 // palm mass on the palm side (-Z of the tool socket), four finger arcs
 // wrapping the front (+Z) of the handle, thumb laid across the fingers.
 // Local frame: Y = handle axis (pinky -> index), Z = finger front.
 const skinTone={taco:'#96684a',ramen:'#a67a56',kebab:'#4e3120',dessert:'#5f3a28',sashimi:'#b0865e',smoke:'#96684a'}[fighter.id]||'#c99d79';
 const fistMat=new THREE.MeshStandardMaterial({color:skinTone,roughness:.62,metalness:0});
 const fistMatDark=new THREE.MeshStandardMaterial({color:new THREE.Color(skinTone).multiplyScalar(.82),roughness:.68,metalness:0});
 function makeFist(side,gripping){
  const group=new THREE.Group();group.name='Procedural fist '+side;
  const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=false;m.receiveShadow=true;group.add(m);return m;};
  // Palm / back-of-hand mass behind the handle, heel toward the wrist.
  const palm=add(new THREE.SphereGeometry(1,20,14),fistMat,0,0,-.017);palm.scale.set(.036,.050,.033);palm.name='Fist palm';
  const heel=add(new THREE.SphereGeometry(1,16,12),fistMat,0,-.034,-.022);heel.scale.set(.032,.030,.028);
  const knucklePad=add(new THREE.SphereGeometry(1,16,12),fistMat,0,.036,-.012);knucklePad.scale.set(.035,.026,.029);
  // Four fingers wrap the handle: torus arcs in the XZ plane centred on the
  // handle axis, opening toward the palm so fingertips tuck into the palm.
  const fingers=[['index',.033,.028,.0108],['middle',.011,.029,.0112],['ring',-.011,.028,.0108],['pinky',-.032,.025,.0095]];
  for(const [name,y,R,tube] of fingers){
   const arc=gripping?4.35:4.7;
   const geo=new THREE.TorusGeometry(R,tube,10,22,arc);
   geo.rotateX(Math.PI/2); // arc now runs +X -> +Z (front)
   geo.rotateY(arc/2-Math.PI/2); // centre the arc on +Z front
   const finger=add(geo,fistMat,0,y,0);finger.name='Fist finger '+name;
   // Fingertip + knuckle spheres close the arc ends into the palm.
   for(const end of [0,1]){
    const a=(end?arc:0)+(Math.PI/2-arc/2);
    const tip=add(new THREE.SphereGeometry(tube*1.02,10,8),end?fistMatDark:fistMat,Math.cos(a)*R,y,Math.sin(a)*R);
    tip.name='Fist fingertip '+name;
   }
  }
  // Thumb laid across the front of the fingers, base mound on its own side.
  const sign=side==='Right'?-1:1;
  const mound=add(new THREE.SphereGeometry(1,14,10),fistMat,sign*.030,.023,.005);mound.scale.set(.017,.028,.022);mound.rotation.z=sign*.5;
  const thumb=add(new THREE.CapsuleGeometry(.0105,.042,4,12),fistMat,sign*.005,.017,.036);
  thumb.rotation.z=sign*.78;thumb.rotation.x=-.18;thumb.name='Fist thumb';
  const thumbTip=add(new THREE.SphereGeometry(.011,10,8),fistMatDark,sign*-.023,-.003,.038);thumbTip.name='Fist thumb tip';
  return group;
 }
 const chefFists=[];root.userData.chefFists=chefFists;
 const toolHands=new Set(chefTools.map(t=>t.parent));
 for(const side of ['Left','Right']){
  const hand=bone(side+'Hand'),forearm=bone(side+'ForeArm');if(!hand||!forearm)continue;
  const tool=chefTools.find(t=>t.parent===hand)||null;
  const group=makeFist(side,!!tool);
  if(tool){group.position.set(0,tool.userData.gripCentre||0,0);tool.add(group);}
  else{
   hand.add(group);hand.updateWorldMatrix(true,false);
   const frame=gripFrame(hand),centre=frame?.centre||hand.getWorldPosition(new THREE.Vector3());
   const q=new THREE.Quaternion(),sc=new THREE.Vector3();hand.matrixWorld.decompose(new THREE.Vector3(),q,sc);
   group.position.copy(hand.worldToLocal(centre.clone()));group.quaternion.copy(q.invert());group.scale.set(1/sc.x,1/sc.y,1/sc.z);
  }
  // Wrist bridge: skin capsule from the wrist bone into the palm, updated
  // every frame by clearChefTools so the wrist stays straight in line with
  // the forearm instead of bending down over the handle.
  const bridge=new THREE.Mesh(new THREE.CapsuleGeometry(.020,1,4,14),fistMat);
  bridge.name='Wrist bridge '+side;bridge.castShadow=false;hand.add(bridge);
  hand.updateWorldMatrix(true,false);
  const ws=hand.getWorldScale(new THREE.Vector3());
  chefFists.push({side,hand,forearm,tool,group,bridge,baseScale:new THREE.Vector3(1/ws.x,1/ws.y,1/ws.z)});
 }
 root.updateMatrixWorld(true);
 for(const entry of chefFists)updateFistEntry(root,entry,true);

 // Curl the real finger bones around each handle once, in hand-local space.
 // The result is re-applied after every animation, so the fist stays wrapped.
 const grips={};
 for(const tool of chefTools){
  const hand=tool.parent;if(!hand)continue;
  const chains=fingerChains(hand),rows=grips[hand.name]??=[];
  const centre=tool.localToWorld(new THREE.Vector3(0,tool.userData.gripCentre||0,0));
  const axis=tool.localToWorld(new THREE.Vector3(0,1,0)).sub(tool.getWorldPosition(new THREE.Vector3())).normalize();
  root.updateMatrixWorld(true);
  // The wrist sits on the palm side of the handle: fingers wrap toward it,
  // never away from it. This keeps left and right fists identical in shape.
  const wrist=hand.getWorldPosition(new THREE.Vector3());
  const palm=wrist.clone().sub(centre);palm.addScaledVector(axis,-palm.dot(axis));
  if(palm.lengthSq()<1e-8)palm.set(0,0,1);palm.normalize();
  for(const name of ['index','middle','ring','pinky','thumb']){
   // Only the three weighted phalanges are visible; the fourth joint is a
   // zero-weight leaf with a degenerate rest transform.
   const chain=(chains[name]||[]).slice(0,3);if(chain.length<3)continue;
   const tip=()=>chain[chain.length-1].getWorldPosition(new THREE.Vector3());
   // Close the fingers into a fist first: each joint turns around the handle
   // axis toward the palm, so the fingers wrap instead of reaching straight.
   const curl=name==='thumb'?[.45,.60,.40]:[1.05,1.42,1.2];
   for(let i=0;i<chain.length;i++){
    const joint=chain[i],pivot=joint.getWorldPosition(new THREE.Vector3()),lever=tip().sub(pivot);
    const turn=Math.sign(new THREE.Vector3().crossVectors(axis,lever).dot(palm))||1;
    const world=joint.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromAxisAngle(axis,turn*curl[i]));
    joint.quaternion.copy(joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    joint.updateMatrixWorld(true);
   }
   // Close the fist onto the palm side of the handle: every fingertip lands
   // in the palm, so the fingers wrap around the handle instead of reaching.
   for(let iteration=0;iteration<14;iteration++)for(let i=chain.length-2;i>=0;i--){
    const joint=chain[i],tipPoint=tip(),pivot=joint.getWorldPosition(new THREE.Vector3()),station=tipPoint.clone().sub(centre).dot(axis);
    const target=centre.clone().addScaledVector(axis,station).addScaledVector(palm,name==='thumb'?.023:.021);
    const world=joint.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(tipPoint.clone().sub(pivot).normalize(),target.clone().sub(pivot).normalize()));
    joint.quaternion.copy(joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    joint.updateMatrixWorld(true);
   }
   for(const bone of chain)rows.push({bone,quaternion:bone.quaternion.clone()});
  }
 }
 root.userData.chefGrips=grips;
 for(const rows of Object.values(grips))for(const {bone,quaternion} of rows)bone.quaternion.copy(quaternion);
 // Jackets are fitted skinned surfaces authored in Blender, sharing the body weights.
 root.userData.chef=true;
}


// Straight-wrist fist placement: the fist centre sits on the forearm's line
// past the wrist bone, the tool keeps its aimed world orientation, and the
// skin bridge runs wrist -> palm. This replaces the old bent-down slab hand
// draped over the top of the handle.
function updateFistEntry(root,entry,initial=false){
 const {hand,forearm,tool,group,bridge,baseScale}=entry;
 root.updateMatrixWorld(true);
 const wrist=hand.getWorldPosition(new THREE.Vector3()),elbow=forearm.getWorldPosition(new THREE.Vector3());
 const fore=wrist.clone().sub(elbow);if(fore.lengthSq()<1e-8)return;fore.normalize();
 const rootScale=root.getWorldScale(new THREE.Vector3()).y;
 const dist=(tool?.098:.090)*THREE.MathUtils.clamp(rootScale/1.11,.7,1.4);
 const centre=initial?group.getWorldPosition(new THREE.Vector3()):wrist.clone().addScaledVector(fore,dist);
 if(!initial){
  if(tool){
   const world=tool.getWorldQuaternion(new THREE.Quaternion());
   // Roll only the fist around the handle (tool/blade/bowl orientation is
   // untouched): palm faces the body, fingers wrap the outer/camera side.
   {
    const yAxis=new THREE.Vector3(0,1,0).applyQuaternion(world).normalize();
    const zAxis=new THREE.Vector3(0,0,1).applyQuaternion(world).normalize();
    const outward=new THREE.Vector3(entry.side==='Right'?-1:1,0,0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
    outward.addScaledVector(yAxis,-outward.dot(yAxis));
    if(outward.lengthSq()>.01){outward.normalize();
     group.rotation.y=Math.atan2(new THREE.Vector3().crossVectors(zAxis,outward).dot(yAxis),zAxis.dot(outward));}
   }
   const offset=tool.localToWorld(new THREE.Vector3(0,tool.userData.gripCentre||0,0)).sub(tool.getWorldPosition(new THREE.Vector3()));
   tool.position.copy(hand.worldToLocal(centre.clone().sub(offset)));
   tool.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  }else{
   const z=new THREE.Vector3(0,0,1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())).normalize();
   const y=new THREE.Vector3(0,1,0).addScaledVector(z,-z.y).normalize();
   const x=new THREE.Vector3().crossVectors(y,z).normalize();
   const basis=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
   group.position.copy(hand.worldToLocal(centre.clone()));
   group.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(basis));
  }
  root.updateMatrixWorld(true);
 }
 const palmDir=new THREE.Vector3(0,0,-1).applyQuaternion((tool||group).getWorldQuaternion(new THREE.Quaternion()));
 const a=wrist.clone().addScaledVector(fore,-.025),b=centre.clone().addScaledVector(palmDir,.015);
 const mid=a.clone().add(b).multiplyScalar(.5),dir=b.clone().sub(a),len=Math.max(.01,dir.length());dir.normalize();
 bridge.position.copy(hand.worldToLocal(mid));
 bridge.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir)));
 const ws=hand.getWorldScale(new THREE.Vector3()),wsAvg=(ws.x+ws.y+ws.z)/3;
 bridge.scale.set(1.05/wsAvg,len/wsAvg,1.05/wsAvg);
 root.updateMatrixWorld(true);
}

// Close wrist articulation on the displayed pose. The socket and palm grip never
// move apart; only the hand rotates, as it does when carrying a tool past a face.
const clearanceCache=new WeakMap();
export function clearChefTools(root,camera){
 if(!root.visible||(!root.userData.chefTools?.length&&!root.userData.chefFists?.length))return;
 root.updateMatrixWorld(true);
 let data=clearanceCache.get(root);
 if(!data){
  let head,chest,hips;root.traverse(o=>{if(!o.isBone)return;if(/head$/i.test(o.name))head=o;if(/spine2$/i.test(o.name))chest=o;if(/hips$/i.test(o.name))hips=o;});
  data={head,chest,hips,tools:root.userData.chefTools.map(tool=>{
   const hand=tool.parent,inverse=hand.matrixWorld.clone().invert(),points=[];
   tool.traverse(m=>{const a=m.geometry?.attributes.position;if(!a)return;for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/100)))points.push(new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).applyMatrix4(inverse));});
   const useAxis=/Kebab flat skewer|Sashimi yanagiba|Dessert piping bag/.test(tool.name)?new THREE.Vector3(0,tool.name==='Dessert piping bag'?-1:1,0).applyQuaternion(tool.quaternion).normalize():null;
   return {hand,points,useAxis,axisLocal:new THREE.Vector3(0,1,0).applyQuaternion(tool.quaternion).normalize(),wok:tool.name==='Taco wok',sam:tool.name.startsWith('Sam '),ladle:tool.name.startsWith('Ramen'),spatula:tool.name==='Taco spatula',silhouette:tool.name.startsWith('Taco ')||tool.name.startsWith('Sam ')};
  })};clearanceCache.set(root,data);
 }
 const head=data.head?.getWorldPosition(new THREE.Vector3());if(!head)return;head.y+=.07;
 const chest=data.chest.getWorldPosition(new THREE.Vector3()),hips=data.hips.getWorldPosition(new THREE.Vector3()),axis=chest.clone().sub(hips);
 // Sam's rear blade must clear the projected cheek in either facing, including
 // the camera's downward pitch and perspective (world X/Y alone misses the jaw).
 const view=camera?.matrixWorldInverse,headView=view?head.clone().applyMatrix4(view):null;
 for(const {hand,points,useAxis,axisLocal,wok,ladle,silhouette,sam,spatula}of data.tools){
  const origin=hand.getWorldPosition(new THREE.Vector3()),base=hand.getWorldQuaternion(new THREE.Quaternion()),scale=hand.getWorldScale(new THREE.Vector3());
  const forward=origin.clone().sub(hand.parent.getWorldPosition(new THREE.Vector3())).normalize();
  const tool=hand.children.find(o=>root.userData.chefTools.includes(o));
  const resting=['idle','block','walk'].includes(root.userData.toolPose);
  // A stick or knife is carried casually at rest; only a strike lines it up.
  const activeAxis=useAxis&&(!/Kebab flat skewer|Sashimi yanagiba|Sam /.test(tool.name)||!resting)?useAxis:null;
  const toolUp=tool.localToWorld(new THREE.Vector3(0,.35,0)).sub(tool.getWorldPosition(new THREE.Vector3())).normalize().applyQuaternion(base.clone().invert());
  // At rest the aimed wrist owns the carry angle; the upright rule only
  // applies while a cleaver is actually being used.
  const upright=sam;
  // At rest, a flat blade or bowl should face the camera rather than edge-on.
  const faceTool=spatula; // ladle bowl is round: baked grip aim owns it, camera-facing flip put it at the head
  const toolLocal=faceTool?base.clone().invert().multiply(tool.getWorldQuaternion(new THREE.Quaternion())):null;
  const viewDir=faceTool&&camera?camera.position.clone().sub(origin).normalize():null;
  const cost=q=>{let score=(resting?Math.max(0,-.15-axisLocal.clone().applyQuaternion(q).y)**2*30:0)+(upright?Math.max(0,.95-toolUp.clone().applyQuaternion(q).y)**2*(sam?320:20):0)+(activeAxis?(1-activeAxis.clone().applyQuaternion(q).dot(forward))*(tool.name==='Kebab flat skewer'?.5:.04):0);if(faceTool&&viewDir&&resting){const flat=new THREE.Vector3(0,0,1).applyQuaternion(q.clone().multiply(toolLocal)).dot(viewDir);score+=(1-Math.abs(flat))**2*.18;const gripUp=new THREE.Vector3(0,1,0).applyQuaternion(q.clone().multiply(toolLocal)),limit=Math.cos(85*Math.PI/180);score+=Math.max(0,limit-gripUp.dot(forward))**2*2.0;}
   for(const v of points){const p=v.clone().multiply(scale).applyQuaternion(q).add(origin),d=p.clone().sub(head);const face=1-Math.sqrt((d.x/.23)**2+(d.y/.29)**2+(d.z/.23)**2);const u=THREE.MathUtils.clamp(p.clone().sub(hips).dot(axis)/axis.lengthSq(),0,1),body=.14-p.distanceTo(hips.clone().addScaledVector(axis,u));const crown=0;const outline=silhouette&&p.distanceTo(origin)>.045?1-Math.sqrt((d.x/.32)**2+(d.y/.36)**2):0;const projected=silhouette&&view?p.clone().applyMatrix4(view):null;if(projected)projected.multiplyScalar(headView.z/projected.z).sub(headView);const cheek=projected&&p.distanceTo(origin)>.045?1-Math.sqrt((projected.x/.32)**2+(projected.y/.36)**2):0;const hanging=wok&&p.distanceTo(origin)>.12?Math.max(0,origin.y-.035-p.y):0;const high=ladle?Math.max(0,p.y-(origin.y+.14)):0;score+=hanging*hanging*8+high*high*40+Math.max(0,cheek)**2*2+Math.max(0,outline)**2*2+Math.max(0,crown)**2*.05+Math.max(0,face)**2*(ladle?8:sam?6:1)+Math.max(0,body)**2*20+Math.max(0,.014-p.y)**2*500;}return score;};
  let best=base,bestCost=cost(base);
  // A carried cleaver that already clears the face keeps the aimed wrist:
  // otherwise the projected-cheek term flattens the rear blade in idle.
  if(resting&&sam){
   let clear=true;
   for(const v of points){const p=v.clone().multiply(scale).applyQuaternion(base).add(origin),d=p.clone().sub(head);if(Math.sqrt((d.x/.23)**2+(d.y/.29)**2+(d.z/.23)**2)<1.1){clear=false;break;}}
   if(clear)continue;
  }
  // Thrusting blades and the piping nozzle continue the forearm's line. The
  // palm/socket stays fixed; clearance may still turn the wrist off that line.
  if(activeAxis){const aligned=base.clone().premultiply(new THREE.Quaternion().setFromUnitVectors(activeAxis.clone().applyQuaternion(base),forward)),score=cost(aligned);if(score<bestCost){best=aligned;bestCost=score;}}
  if(bestCost<.00001){if(best!==base){hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(best));root.updateMatrixWorld(true);}continue;}
  for(const angle of [.4,-.4,.8,-.8,1.2,-1.2,1.6,-1.6,2,-2,2.6,-2.6,Math.PI])for(const axis of [new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,1,0)]){
   const q=base.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(axis,angle)),c=cost(q)+Math.abs(angle)*.000001;
   if(c<bestCost){best=q;bestCost=c;}if(c<.00001)break;
  }
  // Test compound wrist turns so long tools clear both a face and the floor.
  const tip=activeAxis?activeAxis.clone().applyQuaternion(base):points.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b).clone().multiply(scale).applyQuaternion(base).normalize();
  const directions=[...(upright?[new THREE.Vector3(0,1,0)]:[]),...(activeAxis?[forward]:[]),origin.clone().sub(head).normalize()];
  for(const x of [-1,0,1])for(const y of [0,.7,1.5])for(const z of [-1,0,1])if(x||y||z)directions.push(new THREE.Vector3(x,y,z).normalize());
  // A Fibonacci sphere gives the wrist enough choices to clear a face during a
  // tight punch, where a few axis-aligned candidates can all graze the cheek.
  for(let i=0;i<48;i++){const z=1-2*(i+.5)/48,r=Math.sqrt(1-z*z),a=i*Math.PI*(3-Math.sqrt(5));directions.push(new THREE.Vector3(Math.cos(a)*r,z,Math.sin(a)*r));}
  for(const direction of directions){const turn=new THREE.Quaternion().setFromUnitVectors(tip,direction),q=base.clone().premultiply(turn),c=cost(q)+base.angleTo(q)*.000001;if(c<bestCost){best=q;bestCost=c;}}
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(best));root.updateMatrixWorld(true);
 }
 // Animation owns the arm; the fitted grip owns the fingers.
 for(const rows of Object.values(root.userData.chefGrips||{}))for(const {bone,quaternion} of rows)bone.quaternion.copy(quaternion);
 // Straighten every wrist last: fist on the forearm line, tool orientation
 // preserved, bridge rebuilt wrist -> palm.
 for(const entry of root.userData.chefFists||[])updateFistEntry(root,entry);
}
