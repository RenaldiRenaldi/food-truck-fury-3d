import * as THREE from 'three';

// Transfer motion relative to each skeleton's own bind pose. Matching bone
// names alone is insufficient: the supplied chefs use different bone axes.
export function retargetChef(target, source, sourceClip, names, hip) {
 const bindRotation = (skeleton, i) => new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().extractRotation(new THREE.Matrix4().copy(skeleton.boneInverses[i]).invert()));
 const sourceIndex = new Map(source.skeleton.bones.map((bone, i) => [bone.name, i]));
 const bindings = target.bones.map((bone, i) => {
  const index = sourceIndex.get(names[bone.name]);
  if(index===undefined)return null;
  return {bone, source:source.skeleton.bones[index],
   sourceInverse:bindRotation(source.skeleton,index).invert(), targetBind:bindRotation(target,i), values:[]};
 }).filter(Boolean);
 // Rest silhouettes differ (Rocketbox A-pose versus captured Mixamo T-pose).
 // Align the actual shoulder/elbow/wrist chains before applying captured motion;
 // transferring rotations alone preserves the downward A-pose in every guard.
 const bindPosition=(skeleton,i)=>new THREE.Vector3().setFromMatrixPosition(
  new THREE.Matrix4().copy(skeleton.boneInverses[i]).invert());
 const targetIndex=new Map(target.bones.map((b,i)=>[b,i]));
 for(const b of bindings){
  const children=bindings.filter(c=>c.bone.parent===b.bone&&c.source.parent===b.source);
  const child=children.find(c=>/HandMiddle1$/.test(c.source.name))||children[0];
  if(!child||!/Arm|Forearm|Hand|Finger|Thigh|Calf|UpLeg|Leg/i.test(b.bone.name))continue;
  const td=bindPosition(target,targetIndex.get(child.bone)).sub(bindPosition(target,targetIndex.get(b.bone))).normalize();
  const sd=bindPosition(source.skeleton,sourceIndex.get(child.source.name)).sub(bindPosition(source.skeleton,sourceIndex.get(b.source.name))).normalize();
  b.targetBind.premultiply(new THREE.Quaternion().setFromUnitVectors(td,sd));
 }
 const mixer = new THREE.AnimationMixer(source);
 mixer.clipAction(sourceClip).play();
 const times = [], frames = Math.round(sourceClip.duration * 30);
 for(let frame=0;frame<frames;frame++) {
  const time=frame/30;times.push(time);mixer.setTime(time);source.updateMatrixWorld(true);
  const world = new Map(bindings.map(b => [b.bone,
   b.source.getWorldQuaternion(new THREE.Quaternion()).multiply(b.sourceInverse).multiply(b.targetBind)]));
  for(const b of bindings) {
   const parent = world.get(b.bone.parent) || b.bone.parent.getWorldQuaternion(new THREE.Quaternion());
   const local=parent.clone().invert().multiply(world.get(b.bone));
   b.values.push(local.x,local.y,local.z,local.w);
  }
 }
 mixer.stopAllAction();mixer.uncacheRoot(source);
 const tracks=bindings.map(b=>new THREE.QuaternionKeyframeTrack(`.bones[${b.bone.name}].quaternion`,times,b.values));
 const position=sourceClip.tracks.find(t=>t.name===`${hip}.position`);
 const targetHip=bindings.find(b=>names[b.bone.name]===hip)?.bone;
 if(position){const sample=position.createInterpolant();tracks.push(new THREE.VectorKeyframeTrack(`.bones[${targetHip.name}].position`,times,times.flatMap(t=>Array.from(sample.evaluate(t)))));}
 return new THREE.AnimationClip(sourceClip.name,-1,tracks);
}
