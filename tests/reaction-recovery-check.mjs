import fs from 'node:fs';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import * as THREE from 'three';
function run(text){
 const root=new THREE.Group(),hip=new THREE.Bone(),spine=new THREE.Bone(),head=new THREE.Bone();hip.name='Hips';spine.name='Spine2';head.name='Head';root.add(hip);hip.add(spine);spine.add(head);root.userData.floorY=.02;root.position.y=.02;
 const reactions=[],state={};
 const source=text.slice(text.indexOf('function react('),text.indexOf('function findBone('));
 const api=Function('THREE','reactions','readOnlyState','record','findBone','actorRoot','facing',source+';return {react,updateReactions};')(THREE,reactions,state,()=>{},(r,n)=>r.getObjectByName(n),root,1);
 api.react(root,'punch',true);spine.quaternion.identity();head.quaternion.identity();api.updateReactions(.2);const first=spine.quaternion.clone();
 api.react(root,'punch',true);spine.quaternion.identity();head.quaternion.identity();api.updateReactions(.2);const repeated=spine.quaternion.clone(),drift=first.angleTo(repeated);
 spine.quaternion.identity();head.quaternion.identity();api.updateReactions(.2);const recovered=spine.quaternion.angleTo(new THREE.Quaternion());
 api.react(root,'launch',false);api.updateReactions(.375);const launcher={height:root.position.y,pitch:root.rotation.x};api.updateReactions(.375);
 return {drift,recovered,launcher,landedY:root.position.y,landedPitch:root.rotation.x};
}
const baseline=run(execFileSync('git',['show','08e2230:src/main.js'],{encoding:'utf8'})),final=run(fs.readFileSync('src/main.js','utf8'));
assert(baseline.drift>.5,'known bad repeated-hit snapshot must fail');assert(final.drift<1e-7);assert(final.recovered<1e-7);assert(final.launcher.height>1);assert(Math.abs(final.launcher.pitch)>1.5);assert.equal(final.landedY,.02);assert.equal(final.landedPitch,0);
fs.writeFileSync('shots/sign-fix/reaction-recovery.json',JSON.stringify({baseline,final},null,2));console.log('REACTION PASS: repeated-hit drift',baseline.drift,'->',final.drift,'launcher retained');
