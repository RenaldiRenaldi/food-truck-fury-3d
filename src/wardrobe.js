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
    // Replace Kebab's stunt-costume camouflage trousers with clean chef whites.
    if(fighter.id==='kebab'&&/trousers/i.test(o.name)){
     m.map=null;m.color.set(/trim/i.test(m.name)?'#bd824b':'#e9e0cd');m.roughness=.9;
    }
    // Rocketbox packs Kebab's trousers and gloves into one camo body atlas,
    // not a separately named trouser mesh. The fitted chef jacket covers the
    // torso; remove the remaining camouflage from the exposed lower body.
    if(fighter.id==='kebab'&&/sm002_body/i.test(m.name)){
     m.map=null;m.color.set('#e9e0cd');m.roughness=.9;
    }
    const equipment=/helmet|combat_knife|equipment|tools?|vest/i.test(`${m.name} ${o.name}`);
    // Rocketbox military/construction source meshes keep their equipment in
    // separate material groups.  Transparent groups remove it while retaining
    // the verified body and face skin in the same skinned mesh.
    if((fighter.id==='kebab'&&equipment)||(fighter.id==='sashimi'&&/helmet|tools?|equipment|m111_opacity/i.test(`${m.name} ${o.name}`))){m.transparent=true;m.opacity=0;m.depthWrite=false;}
    m.roughness=/skin|face|head/i.test(m.name)?.64:.86;m.metalness=/trim|button/i.test(m.name)?.18:0;
    // Keep each chef's jacket legible in the small phone fight and portrait views.
    if(/Chef woven jacket/i.test(m.name)){
      const palette={taco:'#d95a2b',ramen:'#f1eee5',kebab:'#e9e1c8',dessert:'#e783b4',sashimi:'#d9edf2',smoke:'#a95d31'};
      m.color.set(palette[fighter.id]||fighter.color);m.emissive.set(palette[fighter.id]||fighter.color);m.emissiveIntensity=.045;
    }
    return m;
   });
   if(!Array.isArray(o.geometry.groups)||ms.length===1)o.material=o.material[0];
   if(o.isSkinnedMesh){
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
     if(/skin|face|head|hair|eye|helmet|equipment|knife/i.test(mat.name))continue;
     const apron={taco:'#fff1d9',ramen:'#c52c31',kebab:'#ca7b38',dessert:'#fff5f4',sashimi:'#246bb4',smoke:'#eea95c'}[fighter.id];
     // The print is evaluated in bind coordinates on the existing weighted cloth,
     // so apron, collar and buttons move with the body rather than float in front.
     mat.onBeforeCompile=shader=>{
      shader.uniforms.chefColor={value:new THREE.Color({taco:'#d95a2b',ramen:'#f1eee5',kebab:'#e9e1c8',dessert:'#e783b4',sashimi:'#d9edf2',smoke:'#a95d31'}[fighter.id])};shader.uniforms.apronColor={value:new THREE.Color(apron)};
      shader.vertexShader='attribute vec3 chefCoords;attribute float chefCloth;varying vec3 chefBind;varying float clothMask;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchefBind=chefCoords;clothMask=chefCloth;');
      shader.fragmentShader='varying vec3 chefBind;varying float clothMask;uniform vec3 chefColor;uniform vec3 apronColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec3 c=chefBind;float mask=clothMask*step(.24,c.y)*step(c.y,.80);
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.045,.055,.075),chefColor,step(.52,c.y)),mask);
       float centre=abs(c.x-.5);
       float apron=step(.38,c.y)*step(c.y,.64)*step(centre,.16);
       float strap=step(.62,c.y)*step(c.y,.76)*step(centre,.065);
       diffuseColor.rgb=mix(diffuseColor.rgb,apronColor,max(apron,strap)*mask*step(.49,c.z));
       float collar=step(.79,c.y)*step(c.y,.88)*step(centre,.18);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.92,.84),collar*mask);
       float buttons=step(.82,c.y)*step(c.y,.88)*step(abs(centre-.09),.014);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12),buttons*mask);`);
     };mat.customProgramCacheKey=()=>fighter.id+'-chef-print-v5';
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
 // Existing hats remain part of the silhouette; the white toque makes every role culinary.
 const hatY=p.y+.11;
 if(fighter.id==='ramen'){
  // Ramen's indigo headband is deliberately a different silhouette from Sam.
  detail(head,new THREE.TorusGeometry(.105,.018,8,20),fighter.color,new THREE.Vector3(p.x,p.y+.12,p.z),.6).rotateX(Math.PI/2);
 } else {
  // Every hat stays close to the head scale; oversized silhouettes read as props.
  detail(head,new THREE.CylinderGeometry(.105,.105,.04,12),fighter.color,new THREE.Vector3(p.x,hatY,p.z));
  detail(head,new THREE.CylinderGeometry(.125,.105,.075,10),fighter.id==='dessert'?'#fff8fb':'#fff3df',new THREE.Vector3(p.x,hatY+.055,p.z),.94);
 }
 // Jackets are fitted skinned surfaces authored in Blender, sharing the body weights.
 root.userData.chef=true;
}
