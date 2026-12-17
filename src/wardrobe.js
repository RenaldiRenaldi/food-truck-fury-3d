import * as THREE from 'three';
// Bone-local chef costume, fitted from the actual rig's head/chest matrices.
export function dressChef(root, skin, fighter) {
 root.updateMatrixWorld(true);
 const bodyBounds=new THREE.Box3();
 root.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)bodyBounds.expandByPoint(o.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(a,i)).applyMatrix4(o.matrixWorld));}});
 const bodySize=bodyBounds.getSize(new THREE.Vector3());
 root.traverse(o=>{
   if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
   if(/prop|headset/i.test(o.name))o.visible=false;
   const ms=Array.isArray(o.material)?o.material:[o.material];
   o.material=ms.map(m=>{
    m=m.clone();
    if(/m002_opacity/.test(m.name)){m.visible=false;}
    // Taco/Ramen trousers read two-tone (dark thighs, pale shins) from the
    // source models' baked AO multiplying the trouser paint; drop it so the
    // long trousers are one even colour hip to shoe (Rey 16 Dec).
    if((fighter.id==='taco'||fighter.id==='ramen')&&/_body/i.test(m.name)){m.aoMap=null;m.lightMap=null;}

    // Replace Kebab's stunt-costume camouflage trousers with clean chef whites.
    if(fighter.id==='kebab'&&/trousers/i.test(o.name)){
     m.map=null;m.color.set(/trim/i.test(m.name)?'#bd824b':'#e9e0cd');m.roughness=.9;
    }
    // Rocketbox packs Kebab's trousers and gloves into one camo body atlas,
    // not a separately named trouser mesh. The fitted chef jacket covers the
    // torso; remove the remaining camouflage from the exposed lower body.
    if(fighter.id==='kebab'&&/sm002_body/i.test(m.name)){
     m.map=null;m.color.set('#24252a');m.roughness=.9;
    }
    const equipment=/helmet|combat_knife|equipment|tools?|vest/i.test(`${m.name} ${o.name}`);
    // Rocketbox military/construction source meshes keep their equipment in
    // separate material groups.  Transparent groups remove it while retaining
    // the verified body and face skin in the same skinned mesh.
    if((fighter.id==='kebab'&&equipment)||(fighter.id==='sashimi'&&/helmet|tools?|equipment|m111_opacity/i.test(`${m.name} ${o.name}`))){m.transparent=true;m.opacity=0;m.depthWrite=false;}
    m.roughness=/skin|face|head/i.test(m.name)?.64:.86;m.metalness=/trim|button/i.test(m.name)?.18:0;
    // Keep each chef's jacket legible in the small phone fight and portrait views.
    if(/Chef woven jacket/i.test(m.name)){
      const palette={taco:'#f4efdf',ramen:'#efede3',kebab:'#d9cdb2',dessert:'#f2b6cc',sashimi:'#eef0e8',smoke:'#252327'};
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
    const coords=[],cloth=[];const position=o.geometry.attributes.position,indices=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight;
    for(let i=0;i<position.count;i++){
     const v=o.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(position,i)).applyMatrix4(o.matrixWorld).sub(bodyBounds.min).divide(bodySize);coords.push(v.x,v.y,v.z);
     let w=0;for(let j=0;j<4;j++){const b=o.skeleton.bones[indices.getComponent(i,j)];if(b&&/Spine|Arm|Shoulder|Clavicle|Hips/i.test(b.name)&&!/Hand|Finger/i.test(b.name))w+=weights.getComponent(i,j);}
     cloth.push(w>.8?1:0);
    }
    o.geometry.setAttribute('chefCoords',new THREE.Float32BufferAttribute(coords,3));o.geometry.setAttribute('chefCloth',new THREE.Float32BufferAttribute(cloth,1));
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const mat of mats){
     // Source models wear shorts / bare shins: paint leg skin as long
     // trousers for every chef (bind-pose hands sit wide of the centre
     // column, so only the legs fall inside the mask below the waist).
     const ramenSkin=/skin/i.test(mat.name)&&!/face|head/i.test(mat.name);
     if(/skin|face|head|hair|eye|opacity|helmet|equipment|knife/i.test(mat.name)&&!ramenSkin)continue;
     const apron={taco:'#b88725',ramen:'#9f252c',kebab:'#8a6b3a',dessert:'#ca3353',sashimi:'#1c304f',smoke:'#65432d'}[fighter.id];
     // The print is evaluated in bind coordinates on the existing weighted cloth,
     // so apron, collar and buttons move with the body rather than float in front.
     mat.onBeforeCompile=shader=>{
      shader.uniforms.chefColor={value:new THREE.Color({taco:'#f4efdf',ramen:'#efede3',kebab:'#d9cdb2',dessert:'#f2b6cc',sashimi:'#eef0e8',smoke:'#252327'}[fighter.id])};shader.uniforms.apronColor={value:new THREE.Color(apron)};
      // Proper trouser colours per chef (Rey 16 Dec): never skin-toned, never
      // flat black; shoes get their own clear colour + pale sole below.
      shader.uniforms.trouserColor={value:new THREE.Color({taco:'#31594f',ramen:'#2c4a7c',kebab:'#5c4a33',dessert:'#46365e',sashimi:'#3a4c6e',smoke:'#6b5138'}[fighter.id])};
      shader.uniforms.shoeColor={value:new THREE.Color({taco:'#3a2a1c',ramen:'#22262e',kebab:'#6b4a2a',dessert:'#7a2438',sashimi:'#26262c',smoke:'#2e2118'}[fighter.id])};
      shader.vertexShader='attribute vec3 chefCoords;attribute float chefCloth;varying vec3 chefBind;varying float clothMask;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchefBind=chefCoords;clothMask=chefCloth;');
      shader.fragmentShader='varying vec3 chefBind;varying float clothMask;uniform vec3 chefColor;uniform vec3 apronColor;uniform vec3 trouserColor;uniform vec3 shoeColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec3 c=chefBind;float centre=abs(c.x-.5);float front=step(.51,c.z);
       float mask=max(clothMask*step(.25,c.y)*step(c.y,.85),step(c.y,.53));${ramenSkin?'mask=step(c.y,.53)*step(centre,.24);':''}
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(trouserColor,chefColor,step(.53,c.y)),mask);
       // Clear shoes: distinct upper below the trouser hem, pale sole at floor.
       float shoe=step(c.y,.075)*mask;
       diffuseColor.rgb=mix(diffuseColor.rgb,shoeColor,shoe);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.78,.7),step(c.y,.022)*mask);
       // Colour lies on the original weighted garment: no floating apron panel.
       float waist=step(${['ramen','dessert'].includes(fighter.id)?'.57':fighter.id==='kebab'?'.515':fighter.id==='taco'?'.455':'.36'},c.y)*step(c.y,.56)*step(centre,.175);
       float bib=step(.55,c.y)*step(c.y,.73)*step(centre,.115);
       float straps=step(.70,c.y)*step(c.y,.82)*step(abs(centre-.105),.018);
       float belt=${['ramen','dessert'].includes(fighter.id)?'0.0':'step(abs(c.y-.555),.014)*step(centre,.24)'};
       float apron=max(waist,max(belt,${['ramen','dessert'].includes(fighter.id)?'0.0':'max(bib,straps)'}))*front*mask;
       ${fighter.id==='sashimi' ? 'apron=0.0;' : ''}
       // Fine cloth/leather grain and seam lines, stable in bind coordinates.
       float weave=sin(c.x*900.0)*sin(c.y*1100.0)*.018;
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor*(1.0+weave),apron);
       float seam=step(abs(centre-.162),.004)*waist+step(abs(c.y-.375),.003)*waist;
       vec3 trim=${fighter.id==='kebab'?'vec3(.65,.48,.15)':fighter.id==='taco'?'vec3(.65,.13,.08)':'apronColor*.65'};
       diffuseColor.rgb=mix(diffuseColor.rgb,trim,min(1.0,seam)*front*mask);
       float pocket=${['ramen','dessert','kebab'].includes(fighter.id)?'0.0':`step(centre,.09)*step(${fighter.id==='taco'?'.455':'.40'},c.y)*step(c.y,.49)*front*mask`};
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor*.86,pocket);
       float pocketSeam=${['ramen','dessert','kebab'].includes(fighter.id)?'0.0':'step(abs(c.y-.49),.003)*step(centre,.09)*front*mask'};
       diffuseColor.rgb=mix(diffuseColor.rgb,trim,pocketSeam);
       ${fighter.id==='dessert'?"float legsplit=step(centre,.035)*step(c.y,.53);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.09,.18),legsplit*front*mask);":''}
       ${fighter.id==='taco'?"float stripe=mod(floor(c.y*240.0),4.0);vec3 woven=stripe<1.0?vec3(.8,.13,.08):stripe<2.0?vec3(.08,.38,.25):stripe<3.0?vec3(.95,.65,.12):vec3(.08,.28,.48);diffuseColor.rgb=mix(diffuseColor.rgb,woven,straps*front*mask);":''}
       ${fighter.id==='sashimi'?"float wrap=step(abs(centre-(.83-c.y)*.42),.018)*step(.55,c.y)*step(c.y,.83);float sash=step(abs(c.y-.55),.018);diffuseColor.rgb=mix(diffuseColor.rgb,apronColor,max(wrap,sash)*front*mask);":''}
       float buttons=step(abs(centre-.055),.007)*step(.60,c.y)*step(c.y,.79)*step(.6,cos(c.y*190.0));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15),buttons*front*mask*(1.0-apron));
`);
     };mat.customProgramCacheKey=()=>fighter.id+'-chef-print-trousers-v5';
    }
   }
  }
 });
 const bones=skin.skeleton.bones;
 const bone=n=>bones.find(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith(n.toLowerCase()));
  function piece(parent,geo,mat,worldPosition){
  const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;parent.add(m);
  // GLB bones use different local units and axes: fit in world metres once.
  parent.updateWorldMatrix(true,false);const q=new THREE.Quaternion(),s=new THREE.Vector3();parent.matrixWorld.decompose(new THREE.Vector3(),q,s);
  m.position.copy(parent.worldToLocal(worldPosition.clone()));m.quaternion.copy(q.invert());m.scale.set(1/s.x,1/s.y,1/s.z);return m;
 }
 function detailMaterial(color, roughness=.72, metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
 function detail(parent,geo,color,pos,roughness=.72,metalness=0){return piece(parent,geo,detailMaterial(color,roughness,metalness),pos);}
 const head=bone('Head');
 const p=head.getWorldPosition(new THREE.Vector3());
 // Only Dessert retains a chef hat. Taco and Kebab are bareheaded in the canon.
 if(fighter.id==='dessert'){
  detail(head,new THREE.CylinderGeometry(.092,.096,.035,24),'#eda6c1',new THREE.Vector3(p.x,p.y+.16,p.z));
  detail(head,new THREE.SphereGeometry(.115,20,12),'#f1bfd1',new THREE.Vector3(p.x,p.y+.18,p.z)).scale.y*=.65;
 }
 if(fighter.id==='smoke'){
  const crown=detail(head,new THREE.SphereGeometry(.103,24,14,0,Math.PI*2,0,Math.PI/2),'#262629',new THREE.Vector3(p.x,p.y+.18,p.z));
  crown.scale.y*=.75;
  detail(head,new THREE.SphereGeometry(.085,20,10),'#262629',new THREE.Vector3(p.x,p.y+.18,p.z+.083)).scale.multiply(new THREE.Vector3(1,.012/.085,.10/.085));
 }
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
  const band=detail(head,new THREE.CylinderGeometry(.101,.101,.028,32,1,true),'#f5f0e2',new THREE.Vector3(p.x,p.y+.153,p.z+.006));band.scale.z*=1.04;
  for(const side of [-1,1])oval(side*.075,.11,-.08,.016,.058,.008,'#eee8dd').rotation.z=side*.35;
  // Uneven swept spikes rather than a second cap silhouette.
  for(let i=0;i<9;i++){
   const x=(i%3-1)*.045,z=(Math.floor(i/3)-1)*.04;
   const spike=detail(head,new THREE.ConeGeometry(.028,.075+(i%3)*.012,5),'#231f1d',new THREE.Vector3(p.x+x,p.y+.222,p.z+z));spike.rotation.z=-x*3;
  }
 }
 if(fighter.id==='kebab'){
  faceSurface('Kebab salt pepper beard','#3d3c37','f.z>.04 && ((sq(f.x/.077)+sq((f.y-.012)/.063)<1.0 && f.y<.025-.20*x)||(x>.047 && x<.080 && f.y<.065-x*.18 && f.y>-.005)||(sq(f.x/.042)+sq((f.y-.048)/.009)<1.0))');
  oval(0,-.029,.091,.052,.035,.023,'#484943');
 }
 if(fighter.id==='dessert'){
  // Soft pleated fabric, with a continuous scalloped rim rather than beads.
  const ruffle=new THREE.CylinderGeometry(.117,.093,.065,96,4,true),rp=ruffle.attributes.position;
  for(let i=0;i<rp.count;i++){const a=Math.atan2(rp.getZ(i),rp.getX(i)),t=(rp.getY(i)+.0325)/.065,k=1+Math.sin(a*16)*.075*t;rp.setXYZ(i,rp.getX(i)*k,rp.getY(i)+Math.cos(a*16)*.006*t,rp.getZ(i)*k);}
  ruffle.computeVertexNormals();detail(head,ruffle,'#eeb1ca',new THREE.Vector3(p.x,p.y+.215,p.z));
 }
 if(fighter.id==='sashimi'){
  // Close scalp shell covers source hair without changing the source face.
  faceSurface('Sashimi shaved scalp','#bba088','f.y>.135 || (f.y>.085 && f.z<.065)');
  const rope=detail(head,new THREE.TorusGeometry(.092,.012,8,36),'#293d56',new THREE.Vector3(p.x,p.y+.155,p.z));rope.rotateX(Math.PI/2);rope.scale.y*=1.05;
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2;oval(Math.cos(a)*.098,.155,Math.sin(a)*.10,.0038,.004,.0038,'#eee8d4');}
  oval(0,.225,-.035,.012,.022,.013,'#b9b6ac');faceSurface('Sashimi chin goatee','#8d8d80','f.z>.09 && sq(f.x/.016)+sq((f.y+.01)/.025)<1.0');
 }
 if(fighter.id==='smoke'){
  faceSurface('Sam short gray beard','#8b8f88','f.z>.05 && ((sq(f.x/.075)+sq((f.y-.009)/.044)<1.0 && f.y<.019-.14*x)||(x>.050 && x<.079 && f.y<.055-x*.15 && f.y>-.002)||(sq(f.x/.040)+sq((f.y-.045)/.007)<1.0))');
  oval(0,-.021,.092,.043,.021,.020,'#8a8e87');
 }
 // Culinary tools are closed profiled meshes, with the grip at the socket.
 // Socket axes are fitted once in the native rest pose; animation owns the hand.
 const chefTools=[];root.userData.chefTools=chefTools;
 const steel=detailMaterial('#c7d3da',.24,.85),wood=detailMaterial('#7a4a28',.6),dark=detailMaterial('#41484b',.48,.5);
 function tool(side,name){
  const hand=bone(side+'Hand'),wrist=hand.getWorldPosition(new THREE.Vector3());
  const socket=piece(hand,new THREE.BufferGeometry(),dark,wrist);socket.name=name;chefTools.push(socket);
  // Grip lies across the palm, beyond the wrist rather than through the forearm.
  socket.position.copy(hand.worldToLocal(wrist.clone().add(new THREE.Vector3(side==='Right'?-.036:.036,-.014,.028))));
  if(side==='Right')socket.rotateZ(Math.PI);
  return socket;
 }
 function part(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
 function grip(parent,length=.17){part(parent,new THREE.CylinderGeometry(.026,.029,length,14),wood,0,0,0);for(const y of[-length*.42,length*.42])part(parent,new THREE.TorusGeometry(.029,.004,6,14),dark,0,y,0).rotation.x=Math.PI/2;part(parent,new THREE.SphereGeometry(.031,12,10),dark,0,-length/2-.008,0);part(parent,new THREE.CylinderGeometry(.042,.042,.016,18),steel,0,length/2+.006,0);}
 function blade(parent,points,depth=.012,mat=steel){const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:1,steps:1});geo.translate(0,0,-depth/2);return part(parent,geo,mat);}
 function bowl(parent,radius,depth,y,mat){
  const profile=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI/2;profile.push(new THREE.Vector2(Math.sin(a)*radius,depth*(1-Math.cos(a))));}
  for(let i=16;i>=0;i--){const a=i/16*Math.PI/2;profile.push(new THREE.Vector2(Math.sin(a)*(radius+.008),depth*(1-Math.cos(a))-.008));}
  const m=part(parent,new THREE.LatheGeometry(profile,40),mat,0,y,0);m.rotation.x=Math.PI/2;return m;
 }
 if(fighter.id==='taco'){
  // Spatula only, in the striking (left jab/launch) hand — no wok.
  const spatula=tool('Left','Taco spatula');spatula.userData.tipY=.685;grip(spatula);part(spatula,new THREE.CylinderGeometry(.013,.013,.20,10),steel,0,.20,0);
  blade(spatula,[[-.04,.315],[-.10,.565],[-.09,.685],[.09,.685],[.10,.565],[.04,.315]],.014);
  for(const sx of [-.045,0,.045])part(spatula,new THREE.BoxGeometry(.016,.20,.004),dark,sx,.505,.009);
 }
 if(fighter.id==='ramen'){
  const spoon=tool('Left','Ramen ladle');spoon.userData.tipY=.625;grip(spoon);part(spoon,new THREE.CylinderGeometry(.014,.017,.30,12),steel,0,.245,0);bowl(spoon,.068,.045,.605,steel).scale.z=1.35;
 }
 if(fighter.id==='kebab'){
  const skewer=tool('Left','Kebab skewer');skewer.userData.tipY=.865;grip(skewer);blade(skewer,[[-.011,.095],[-.011,.765],[0,.865],[.011,.765],[.011,.095]],.008);
  for(let i=0;i<4;i++){const cube=part(skewer,new THREE.BoxGeometry(.075,.075,.075),detailMaterial(i%2?'#8a4b26':'#a85f30',.75),0,.325+i*.13,0);cube.rotation.y=i*.5;cube.rotation.z=.12;}
 }
 // Dessert fights bare-handed: no piping bag, no tool socket.
 if(fighter.id==='sashimi'){
  const knife=tool('Left','Sashimi yanagiba');knife.userData.tipY=.725;grip(knife);blade(knife,[[-.018,.105],[-.017,.605],[-.006,.725],[.026,.625],[.029,.115]],.009);
 }
 if(fighter.id==='smoke')for(const side of ['Right','Left']){
  const cleaver=tool(side,'Sam '+side+' meat cleaver');cleaver.userData.tipY=.445;grip(cleaver);
  blade(cleaver,[[-.023,.115],[-.028,.425],[.17,.425],[.18,.155],[.13,.125]],.018);
  // Dark pin and brass rivets give the broad butcher blade a visible scale.
  part(cleaver,new THREE.CylinderGeometry(.009,.009,.022,12),dark,.13,.375,.001).rotation.x=Math.PI/2;
  for(const y of [-.07,.07])part(cleaver,new THREE.SphereGeometry(.005,8,6),steel,0,y,.019);
 }
 // Jackets are fitted skinned surfaces authored in Blender, sharing the body weights.
 root.userData.chef=true;
}
