// Sample the exact production buildRig on actual meshes, independently of rendering.
import fs from 'node:fs';import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';import {retargetChef} from '../src/retarget.js';import {dressChef} from '../src/wardrobe.js';import {roster} from '../src/roster.js';
globalThis.ProgressEvent=class{constructor(t,o){Object.assign(this,o)}};
const source=fs.readFileSync('src/main.js','utf8');
const actions=Function('return '+source.match(/const actionFiles = (\{[\s\S]*?\n\});/)[1])();
const specs=source.slice(source.indexOf('const attackSpec ='),source.indexOf('let ultimateStage='));
const builder=source.slice(source.indexOf('function skeletonKey('),source.indexOf('async function loadEverything('));
const build=Function('THREE','scene','retargetChef','dressChef',specs+builder+';return buildRig;')(THREE,new THREE.Scene(),retargetChef,dressChef);
const loaded=Object.entries(actions).map(([key,file])=>{const d=fs.readFileSync('assets/models/animations/'+file+'.fbx'),root=new FBXLoader().parse(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength),'');root.updateMatrixWorld(true);const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o)});root.skeleton=new THREE.Skeleton(bones);return[key,{root,skeleton:root.skeleton}];});
const reports=[];
for(const fighter of roster.filter(f=>!process.env.AUDIT_FIGHTERS||process.env.AUDIT_FIGHTERS.split(',').includes(f.id))){
 const data=fs.readFileSync('assets/models/'+fighter.file+'.glb'),length=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+length));json.images=[];json.textures=[];json.materials=[];json.meshes.forEach(m=>m.primitives.forEach(p=>delete p.material));json.buffers[0].uri='data:application/octet-stream;base64,'+data.subarray(28+length).toString('base64');
 const rig=build(await new GLTFLoader().parseAsync(JSON.stringify(json),''),loaded,fighter,null);
 const bone=n=>rig.skin.skeleton.bones.find(b=>b.name.toLowerCase().endsWith(n.toLowerCase())),pos=n=>bone(n).getWorldPosition(new THREE.Vector3());
 const clips=[];
 for(const name of ['idle','walk','block','dash','punch','cross','launch','hit']){
  rig.mixer.stopAllAction();const clip=rig.clips[name];rig.mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce,1).play();const samples=[];
  for(let i=0;i<=30;i++){
   const t=Math.min(clip.duration-1e-5,clip.duration*i/30);rig.mixer.setTime(t);rig.root.updateMatrixWorld(true);
   const hip=pos('Hips'),head=pos('Head'),torso=head.clone().sub(hip);const hands=['Left','Right'].map(side=>pos(side+'Hand'));
   const flex=side=>{const a=pos(side+'UpLeg'),b=pos(side+'Leg'),c=pos(side+'Foot');return 180-THREE.MathUtils.radToDeg(a.sub(b).angleTo(c.sub(b)))};
   const extension=side=>{const a=pos(side+'Arm'),b=pos(side+'ForeArm'),c=pos(side+'Hand');return THREE.MathUtils.radToDeg(a.sub(b).angleTo(c.sub(b)))};
   samples.push({t,lean:THREE.MathUtils.radToDeg(torso.angleTo(new THREE.Vector3(0,1,0))),hip:hip.toArray(),head:head.toArray(),handBelowHead:hands.map(p=>head.y-p.y),knees:['Left','Right'].map(flex),elbows:['Left','Right'].map(extension),hands:hands.map(p=>p.toArray()),arms:['Left','Right'].map(side=>pos(side+'Arm').toArray()),shoulders:pos('RightArm').sub(pos('LeftArm')).toArray()});
  }
  clips.push({name,duration:clip.duration,samples});
 }
 reports.push({fighter:fighter.id,clips});console.log(fighter.id,clips.map(c=>({name:c.name,leanMax:Math.max(...c.samples.map(s=>s.lean)).toFixed(1),hipMin:Math.min(...c.samples.map(s=>s.hip[1])).toFixed(2),handDrop:Math.max(...c.samples.flatMap(s=>s.handBelowHead)).toFixed(2)})));
}
fs.mkdirSync(process.env.AUDIT_OUTPUT||'shots/sign-fix',{recursive:true});fs.writeFileSync((process.env.AUDIT_OUTPUT||'shots/sign-fix')+'/combat-poses.json',JSON.stringify(reports,null,2));
