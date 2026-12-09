import assert from 'node:assert/strict';
import * as THREE from 'three';
import {retargetChef} from '../src/retarget.js';

// Source legs point along +Y, chef legs along -Y. The same names must not
// transfer the source's 180-degree bind rotation onto the chef.
function rig(sourceAxes,reverse=false){
 const root=new THREE.Group(),hip=new THREE.Bone(),leg=new THREE.Bone(),foot=new THREE.Bone();
 hip.name='Hips';leg.name='Leg';foot.name='Foot';hip.position.y=1;
 root.add(hip);hip.add(leg);leg.add(foot);
 if(sourceAxes)leg.rotation.z=Math.PI;
 foot.position.y=sourceAxes?.8:-.8;
 root.updateMatrixWorld(true);
 root.skeleton=new THREE.Skeleton(reverse?[foot,leg,hip]:[hip,leg,foot]);
 return {root,hip,leg,foot};
}
for(const reverse of [false,true]){
 const source=rig(true),target=rig(false,reverse);
 const start=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI);
 const end=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI+.2);
 const clip=new THREE.AnimationClip('leg',1,[new THREE.QuaternionKeyframeTrack('Leg.quaternion',[0,1],[...start.toArray(),...end.toArray()])]);
 const result=retargetChef(target.root.skeleton,source.root,clip,{Hips:'Hips',Leg:'Leg',Foot:'Foot'},'Hips');
 const mixer=new THREE.AnimationMixer(target.root);mixer.clipAction(result).play();mixer.update(.5);target.root.updateMatrixWorld(true);
 const foot=target.foot.getWorldPosition(new THREE.Vector3()),hip=target.hip.getWorldPosition(new THREE.Vector3());
 assert(foot.y<hip.y-.7,'Foot stays below hips with either skeleton ordering');
 assert(Math.abs(foot.x)>.04,'Animated leg motion survives bind correction');
 assert(target.leg.quaternion.angleTo(new THREE.Quaternion())<.21,'No inverted bind rotation');
}
console.log('PASS bind-axis retargeting: ordinary and reversed bone order; feet down, motion retained');
