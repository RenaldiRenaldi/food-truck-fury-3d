// Exact production rig and baseline comparison; no gameplay mutation.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';import {retargetChef} from '../src/retarget.js';import {dressChef} from '../src/wardrobe.js';import {roster} from '../src/roster.js';
globalThis.ProgressEvent=class{constructor(t,o){Object.assign(this,o)}};
const source=fs.readFileSync(process.env.RIG_SOURCE||'src/main.js','utf8'),baseline=fs.readFileSync('shots/ronde-a/baseline-main.txt','utf8');
const scene=new THREE.Scene();
const spec=Function(source.slice(source.indexOf('const attackSpec ='),source.indexOf('let ultimateStage='))+';return attackSpec;')();
const builder=text=>Function('THREE','scene','retargetChef','dressChef',text.slice(text.indexOf('const attackSpec ='),text.indexOf('let ultimateStage='))+text.slice(text.indexOf('function skeletonKey('),text.indexOf('async function loadEverything('))+';return buildRig;')(THREE,scene,retargetChef,dressChef);
const build=builder(source),oldBuild=builder(baseline),actions=Function('return '+source.match(/const actionFiles = (\{[\s\S]*?\n\});/)[1])();
const loaded=Object.entries(actions).map(([key,file])=>{const d=fs.readFileSync('assets/models/animations/'+file+'.fbx'),root=new FBXLoader().parse(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength),'');root.updateMatrixWorld(true);const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o)});root.skeleton=new THREE.Skeleton(bones);return[key,{root,skeleton:root.skeleton}];});
const model=async fighter=>{const d=fs.readFileSync('assets/models/'+fighter.file+'.glb'),n=d.readUInt32LE(12),j=JSON.parse(d.subarray(20,20+n));j.images=[];j.textures=[];j.materials=[];j.meshes.forEach(m=>m.primitives.forEach(p=>delete p.material));j.buffers[0].uri='data:application/octet-stream;base64,'+d.subarray(28+n).toString('base64');return new GLTFLoader().parseAsync(JSON.stringify(j),'');};
const hash=clip=>crypto.createHash('sha256').update(JSON.stringify(THREE.AnimationClip.toJSON(clip),(k,v)=>k==='uuid'?undefined:v)).digest('hex');
const results=[];
for(const fighter of roster){
 const old=oldBuild(await model(fighter),loaded,fighter,null),rig=build(await model(fighter),loaded,fighter,null);
 const preserved=['idle','punch'].map(name=>({name,baseline:hash(old.clips[name]),final:hash(rig.clips[name])}));for(const p of preserved)assert.equal(p.final,p.baseline,`${fighter.id}/${p.name} changed`);
 const bone=n=>rig.skin.skeleton.bones.find(b=>b.name.toLowerCase().endsWith(n.toLowerCase())),pos=n=>bone(n).getWorldPosition(new THREE.Vector3());
 const rows=[];
 const surfaceMin=()=>{let low=Infinity;rig.root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;mesh.skeleton.update();const g=mesh.geometry;for(let i=0;i<g.attributes.position.count;i++){let w=0;for(let k=0;k<4;k++)if(/foot|toe/i.test(mesh.skeleton.bones[g.attributes.skinIndex.getComponent(i,k)]?.name||''))w+=g.attributes.skinWeight.getComponent(i,k);if(w<=.5)continue;const v=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);}});return low;};
 for(const name of ['idle','walk','dash','jump','punch','cross','launch','block','roundhouse','frontKick','throw']){
  rig.mixer.stopAllAction();const clip=rig.clips[name],a=rig.mixer.clipAction(clip);a.reset().setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.play();const frames=[];
  for(let frame=0;frame<=60;frame++){
   rig.mixer.setTime(Math.min(clip.duration-.00001,frame/60*clip.duration));rig.root.updateMatrixWorld(true);
   const supportMin=name==='walk'&&frame%15===0?surfaceMin():undefined;
   const hip=pos('Hips'),head=pos('Head'),hands=['Left','Right'].map(side=>pos(side+'Hand'));
   const angle=(a,b,c)=>THREE.MathUtils.radToDeg(a.sub(b).angleTo(c.sub(b)));
   frames.push({supportMin,phase:frame/60,hip:hip.toArray(),head:head.toArray(),hands:hands.map(p=>p.toArray()),feet:['Left','Right'].map(side=>pos(side+'Foot').toArray()),toes:['Left','Right'].map(side=>pos(side+'ToeBase').toArray()),knees:['Left','Right'].map(side=>angle(pos(side+'UpLeg'),pos(side+'Leg'),pos(side+'Foot'))),elbows:['Left','Right'].map(side=>angle(pos(side+'Arm'),pos(side+'ForeArm'),pos(side+'Hand'))),forwardReach:hands.map(p=>p.z-hip.z),shoulders:pos('RightArm').sub(pos('LeftArm')).toArray()});
  }
  rows.push({name,duration:clip.duration,frames});
 }
 const get=n=>rows.find(r=>r.name===n),at=(n,p)=>get(n).frames[Math.round(p*60)];
 const jab=at('punch',spec.punch.at),cross=at('cross',spec.cross.at),launch=at('launch',spec.launch.at);
 const metrics={supportHeights:get('walk').frames.filter(f=>f.supportMin!==undefined).map(f=>f.supportMin),jabReach:jab.forwardReach[0],crossReach:cross.forwardReach[1],launchFistAboveHead:launch.hands[0][1]-launch.head[1],roundhouseKnee:at('roundhouse',spec.roundhouse.at).knees[1],frontKickKnee:at('frontKick',spec.frontKick.at).knees[1],walkFootYRanges:[0,1].map(k=>{const ys=get('walk').frames.map(f=>f.feet[k][1]);return Math.max(...ys)-Math.min(...ys);})};
 assert(metrics.crossReach>metrics.jabReach,`${fighter.id}: cross should reach beyond jab`);assert(metrics.launchFistAboveHead>.15,`${fighter.id}: uppercut ends below head`);assert(metrics.roundhouseKnee>155&&metrics.frontKickKnee>155,`${fighter.id}: knee extension weak`);
 results.push({fighter:fighter.id,preserved,metrics,clips:rows});console.log('RIG PASS',fighter.id,metrics);
 scene.remove(old.root,rig.root);globalThis.gc?.();
}
const out=process.env.RIG_OUTPUT||'shots/ronde-a/rigs';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/results.json',JSON.stringify({sourceSha:crypto.createHash('sha256').update(source).digest('hex'),results},null,2));
