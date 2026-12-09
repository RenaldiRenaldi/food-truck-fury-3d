import * as THREE from 'three';
// Bone-local chef costume, fitted from the actual rig's head/chest matrices.
export function dressChef(root, skin, fighter) {
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
   if(/prop|headset/i.test(o.name))o.visible=false;
   const ms=Array.isArray(o.material)?o.material:[o.material];
   o.material=ms.map(m=>{m=m.clone();m.roughness=/skin|face/i.test(m.name)?.64:.86;m.metalness=/trim|button/i.test(m.name)?.18:0;return m;});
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
 const head=bone('Head'),chest=bone('Spine2');
 const p=head.getWorldPosition(new THREE.Vector3());
 // Existing hats remain part of the silhouette; the white toque makes every role culinary.
 const top=new THREE.Box3().setFromObject(root).max.y;
 const hatY=Math.max(p.y+.18,Math.min(top,1.85));
 piece(head,new THREE.CylinderGeometry(.13,.13,.09,12),accent,new THREE.Vector3(p.x,hatY,p.z));
 piece(head,new THREE.CylinderGeometry(.19,.135,.22,10),cloth,new THREE.Vector3(p.x,hatY+.145,p.z));
 // A short apron bib follows the upper torso; no rigid panel bridges the kicking thighs.
 const c=chest.getWorldPosition(new THREE.Vector3());
 piece(chest,new THREE.BoxGeometry(.34,.37,.025),cloth,new THREE.Vector3(c.x,c.y-.14,c.z+.135));
 piece(chest,new THREE.BoxGeometry(.36,.055,.035),accent,new THREE.Vector3(c.x,c.y-.28,c.z+.15));
 for(const side of [-1,1])piece(chest,new THREE.SphereGeometry(.018,6,4),accent,new THREE.Vector3(c.x+side*.1,c.y-.07,c.z+.16));
 root.userData.chef=true;
}
