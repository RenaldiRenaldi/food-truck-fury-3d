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
      const palette={taco:'#f4efdf',ramen:'#efede3',kebab:'#e9e6dc',dessert:'#f2b6cc',sashimi:'#eef0e8',smoke:'#252327'};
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
     if(/skin|face|head|hair|eye|opacity|helmet|equipment|knife/i.test(mat.name))continue;
     const apron={taco:'#b88725',ramen:'#9f252c',kebab:'#e4e1d5',dessert:'#ca3353',sashimi:'#1c304f',smoke:'#65432d'}[fighter.id];
     // The print is evaluated in bind coordinates on the existing weighted cloth,
     // so apron, collar and buttons move with the body rather than float in front.
     mat.onBeforeCompile=shader=>{
      shader.uniforms.chefColor={value:new THREE.Color({taco:'#f4efdf',ramen:'#efede3',kebab:'#e9e6dc',dessert:'#f2b6cc',sashimi:'#eef0e8',smoke:'#252327'}[fighter.id])};shader.uniforms.apronColor={value:new THREE.Color(apron)};
      shader.vertexShader='attribute vec3 chefCoords;attribute float chefCloth;varying vec3 chefBind;varying float clothMask;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchefBind=chefCoords;clothMask=chefCloth;');
      shader.fragmentShader='varying vec3 chefBind;varying float clothMask;uniform vec3 chefColor;uniform vec3 apronColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec3 c=chefBind;float centre=abs(c.x-.5);float front=step(.51,c.z);
       float mask=max(clothMask*step(.25,c.y)*step(c.y,.85),step(c.y,.53));
       vec3 trousers=vec3(.022,.026,.035);
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(trousers,chefColor,step(.53,c.y)),mask);
       // Colour lies on the original weighted garment: no floating apron panel.
       float waist=step(.36,c.y)*step(c.y,.56)*step(centre,.175);
       float bib=step(.55,c.y)*step(c.y,.73)*step(centre,.115);
       float straps=step(.70,c.y)*step(c.y,.82)*step(abs(centre-.105),.018);
       float belt=step(abs(c.y-.555),.014)*step(centre,.24);
       float apron=max(waist,max(belt,${['ramen','dessert'].includes(fighter.id)?'0.0':'max(bib,straps)'}))*front*mask;
       ${fighter.id==='sashimi' ? 'apron=0.0;' : ''}
       // Fine cloth/leather grain and seam lines, stable in bind coordinates.
       float weave=sin(c.x*900.0)*sin(c.y*1100.0)*.018;
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor*(1.0+weave),apron);
       float seam=step(abs(centre-.162),.004)*waist+step(abs(c.y-.375),.003)*waist;
       vec3 trim=${fighter.id==='kebab'?'vec3(.65,.48,.15)':fighter.id==='taco'?'vec3(.65,.13,.08)':'apronColor*.65'};
       diffuseColor.rgb=mix(diffuseColor.rgb,trim,min(1.0,seam)*front*mask);
       float pocket=step(centre,.09)*step(.40,c.y)*step(c.y,.49)*front*mask;
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor*.86,pocket);
       float pocketSeam=step(abs(c.y-.49),.003)*step(centre,.09)*front*mask;
       diffuseColor.rgb=mix(diffuseColor.rgb,trim,pocketSeam);
       ${fighter.id==='taco'?"float stripe=mod(floor(c.y*240.0),4.0);vec3 woven=stripe<1.0?vec3(.8,.13,.08):stripe<2.0?vec3(.08,.38,.25):stripe<3.0?vec3(.95,.65,.12):vec3(.08,.28,.48);diffuseColor.rgb=mix(diffuseColor.rgb,woven,straps*front*mask);":''}
       ${fighter.id==='sashimi'?"float wrap=step(abs(centre-(.83-c.y)*.42),.018)*step(.55,c.y)*step(c.y,.83);float sash=step(abs(c.y-.55),.018);diffuseColor.rgb=mix(diffuseColor.rgb,apronColor,max(wrap,sash)*front*mask);":''}
       float buttons=step(abs(centre-.055),.007)*step(.60,c.y)*step(c.y,.79)*step(.6,cos(c.y*190.0));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15),buttons*front*mask*(1.0-apron));
`);
     };mat.customProgramCacheKey=()=>fighter.id+'-chef-print-stage2a-v1';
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
  detail(head,new THREE.SphereGeometry(.085,20,10),'#262629',new THREE.Vector3(p.x,p.y+.18,p.z+.083)).scale.set(.085/.085,.012/.085,.10/.085);
 }
 // Jackets are fitted skinned surfaces authored in Blender, sharing the body weights.
 root.userData.chef=true;
}
