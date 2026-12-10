import * as THREE from 'three';
// Bone-local chef costume, fitted from the actual rig's head/chest matrices.
export function dressChef(root, skin, fighter) {
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
   if(/prop|headset/i.test(o.name))o.visible=false;
   const ms=Array.isArray(o.material)?o.material:[o.material];
   o.material=ms.map(m=>{
    m=m.clone();
    const equipment=/helmet|combat_knife|equipment|tools?|vest/i.test(`${m.name} ${o.name}`);
    // Rocketbox military/construction source meshes keep their equipment in
    // separate material groups.  Transparent groups remove it while retaining
    // the verified body and face skin in the same skinned mesh.
    if((fighter.id==='kebab'&&equipment)||(fighter.id==='sashimi'&&/helmet|tools?|equipment/i.test(`${m.name} ${o.name}`))){m.transparent=true;m.opacity=0;m.depthWrite=false;}
    m.roughness=/skin|face|head/i.test(m.name)?.64:.86;m.metalness=/trim|button/i.test(m.name)?.18:0;return m;
   });
   if(!Array.isArray(o.geometry.groups)||ms.length===1)o.material=o.material[0];
  }
 });
 const bones=skin.skeleton.bones;
 const bone=n=>bones.find(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase().endsWith(n.toLowerCase()));
 const cloth=new THREE.MeshStandardMaterial({color:'#fff3df',roughness:.94});
 const accent=new THREE.MeshStandardMaterial({color:fighter.color,roughness:.8});
 function piece(parent,geo,mat,worldPosition){
  const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;parent.add(m);
  // GLB bones use different local units and axes: fit in world metres once.
  parent.updateWorldMatrix(true,false);const q=new THREE.Quaternion(),s=new THREE.Vector3();parent.matrixWorld.decompose(new THREE.Vector3(),q,s);
  m.position.copy(parent.worldToLocal(worldPosition.clone()));m.quaternion.copy(q.invert());m.scale.set(1/s.x,1/s.y,1/s.z);return m;
 }
 function detailMaterial(color, roughness=.72, metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
 function detail(parent,geo,color,pos,roughness=.72,metalness=0){return piece(parent,geo,detailMaterial(color,roughness,metalness),pos);}
 const head=bone('Head'),chest=bone('Spine2');
 const p=head.getWorldPosition(new THREE.Vector3());
 // Existing hats remain part of the silhouette; the white toque makes every role culinary.
 const top=new THREE.Box3().setFromObject(root).max.y;
 const hatY=Math.max(p.y+.18,Math.min(top,1.85));
 if(fighter.id==='ramen'){
  // Ramen's indigo headband is deliberately a different silhouette from Sam.
  detail(head,new THREE.TorusGeometry(.145,.026,8,20),fighter.color,new THREE.Vector3(p.x,hatY+.03,p.z),.6);
 } else {
  detail(head,new THREE.CylinderGeometry(.13,.13,.09,12),fighter.color,new THREE.Vector3(p.x,hatY,p.z));
  detail(head,new THREE.CylinderGeometry(.19,.135,.22,10),fighter.id==='dessert'?'#fff8fb':'#fff3df',new THREE.Vector3(p.x,hatY+.145,p.z),.94);
 }
 // A short apron bib follows the upper torso; no rigid panel bridges the kicking thighs.
 const c=chest.getWorldPosition(new THREE.Vector3());
 piece(chest,new THREE.BoxGeometry(.34,.37,.025),cloth,new THREE.Vector3(c.x,c.y-.14,c.z+.135));
 piece(chest,new THREE.BoxGeometry(.36,.055,.035),accent,new THREE.Vector3(c.x,c.y-.28,c.z+.15));
 for(const side of [-1,1])piece(chest,new THREE.SphereGeometry(.018,6,4),accent,new THREE.Vector3(c.x+side*.1,c.y-.07,c.z+.16));
 // Jacket panels and role props make each Rocketbox base read as its chef.
 const jacketColor={taco:'#d9461f',ramen:'#f6f8ff',kebab:'#24242b',dessert:'#ffd6ec',sashimi:'#eef7ff',smoke:'#6e3e24'}[fighter.id]||fighter.color;
 detail(chest,new THREE.BoxGeometry(.42,.34,.04),jacketColor,new THREE.Vector3(c.x,c.y-.02,c.z+.145),.82);
 if(fighter.id==='taco'){
  detail(chest,new THREE.TorusGeometry(.11,.025,8,16),fighter.color,new THREE.Vector3(c.x,c.y-.17,c.z+.18),.65);
  detail(chest,new THREE.BoxGeometry(.1,.04,.055),'#ffe08a',new THREE.Vector3(c.x,c.y-.12,c.z+.2),.6);
 } else if(fighter.id==='ramen'){
  detail(chest,new THREE.BoxGeometry(.045,.22,.05),'#dbe8ff',new THREE.Vector3(c.x-.11,c.y-.05,c.z+.18),.7);
  detail(chest,new THREE.BoxGeometry(.045,.22,.05),'#dbe8ff',new THREE.Vector3(c.x+.11,c.y-.05,c.z+.18),.7);
 } else if(fighter.id==='kebab'){
  detail(chest,new THREE.CylinderGeometry(.025,.025,.33,8), '#e4b84f',new THREE.Vector3(c.x+.22,c.y-.05,c.z+.19),.55,.35).rotation.z=Math.PI/2;
  detail(chest,new THREE.SphereGeometry(.045,8,6),'#b36b2f',new THREE.Vector3(c.x+.38,c.y-.05,c.z+.19),.6);
 } else if(fighter.id==='dessert'){
  detail(chest,new THREE.SphereGeometry(.065,10,8),'#fff6fb',new THREE.Vector3(c.x,c.y-.15,c.z+.2),.55);
 } else if(fighter.id==='sashimi'){
  detail(chest,new THREE.BoxGeometry(.28,.035,.06),'#8bc8f5',new THREE.Vector3(c.x,c.y-.13,c.z+.2),.62);
 } else if(fighter.id==='smoke'){
  detail(head,new THREE.CylinderGeometry(.09,.12,.34,10), '#4e2b1a',new THREE.Vector3(p.x,hatY+.28,p.z),.9);
  detail(head,new THREE.TorusGeometry(.14,.025,8,20),'#d5a24e',new THREE.Vector3(p.x,hatY+.17,p.z),.6,.2);
  detail(chest,new THREE.BoxGeometry(.08,.24,.06),'#d5a24e',new THREE.Vector3(c.x+.16,c.y-.06,c.z+.2),.6,.2);
 }
 root.userData.chef=true;
}
