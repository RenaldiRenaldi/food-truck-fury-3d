// Audit actual exported skins and captured motion, without a renderer or game mutation.
import fs from 'node:fs';import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';import {retargetChef} from '../src/retarget.js';
globalThis.ProgressEvent=class{constructor(t,o){Object.assign(this,o)}};
function key(n){let k=n.replace(/[^a-z0-9]/gi,'').toLowerCase().replace(/^bip01|^mixamorig/,'');return k.replace(/^l(?=finger|clavicle|upperarm|forearm|hand|thigh|calf|foot|toe)/,'left').replace(/^r(?=finger|clavicle|upperarm|forearm|hand|thigh|calf|foot|toe)/,'right').replace(/^(left|right)finger([0-4])([12]?)$/,(_,s,d,j)=>s+'hand'+['thumb','index','middle','ring','pinky'][+d]+(j?+j+1:1)).replace(/(left|right)clavicle$/,'$1shoulder').replace(/^pelvis$/,'hips').replace(/(left|right)upperarm$/,'$1arm').replace(/(left|right)thigh$/,'$1upleg').replace(/(left|right)calf$/,'$1leg').replace(/(left|right)toe0$/,'$1toebase')}
const files=['Fighting_Idle','Walking','Punching','Back_Hand_Cross','Roundhouse_Kick','Kicking','Uppercut','Standing_Block_Idle','Hit_Reaction','Dying'];
const motions=files.map(name=>{const d=fs.readFileSync(`assets/models/animations/${name}.fbx`),root=new FBXLoader().parse(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength),'');root.updateMatrixWorld(true);const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o)});root.skeleton=new THREE.Skeleton(bones);return{name,root,bones}});
const reports=[];
for(const model of fs.readdirSync('assets/models').filter(n=>n.startsWith('rocketbox-')&&n.endsWith('.glb'))){
 const data=fs.readFileSync('assets/models/'+model),length=data.readUInt32LE(12),json=JSON.parse(data.subarray(20,20+length));json.images=[];json.textures=[];json.materials=[];json.meshes.forEach(m=>m.primitives.forEach(p=>delete p.material));json.buffers[0].uri='data:application/octet-stream;base64,'+data.subarray(28+length).toString('base64');const root=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;root.updateMatrixWorld(true);const skins=[];root.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});const skin=skins.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0];
 const positions=skin.skeleton.bones.map(b=>b.position.clone()),scales=skin.skeleton.bones.map(b=>b.scale.clone());let bone=n=>skin.skeleton.bones.find(b=>key(b.name)===n);let p=n=>bone(n).getWorldPosition(new THREE.Vector3());
 const clips=[];
 for(const motion of motions){
 const names=Object.fromEntries(skin.skeleton.bones.map(b=>[b.name,motion.bones.find(s=>key(s.name)===key(b.name))?.name]).filter(x=>x[1]));
 const clip=retargetChef(skin.skeleton,motion.root,motion.root.animations[0],names,'mixamorigHips');clip.tracks=clip.tracks.filter(t=>!t.name.endsWith('.position'));const mix=new THREE.AnimationMixer(skin);mix.clipAction(clip).play();let samples=[];
 for(let frame=0;frame<Math.ceil(clip.duration*30);frame++){
  mix.setTime(frame/30);root.updateMatrixWorld(true);
  const flex=side=>{const a=p(side+'upleg'),b=p(side+'leg'),c=p(side+'foot');return 180-THREE.MathUtils.radToDeg(a.sub(b).angleTo(c.sub(b)))};
  const head=p('head');samples.push({frame,time:frame/30,knees:[flex('left'),flex('right')],hands:['left','right'].map(side=>p(side+'hand').toArray()),head:head.toArray()});
  if(skin.skeleton.bones.some((b,i)=>b.position.distanceTo(positions[i])>1e-5||b.scale.distanceTo(scales[i])>1e-5))throw Error('Bone length/scale changed '+model+' '+motion.name);
  if(model==='rocketbox-sports-male-01.glb'&&motion.name==='Fighting_Idle'&&frame===15)fs.writeFileSync('shots/visual-fix/taco-idle-pose.json',JSON.stringify(Object.fromEntries(skin.skeleton.bones.map(b=>[b.name,b.quaternion.toArray()]))));
  if(samples.at(-1).knees.some(n=>!Number.isFinite(n)))throw Error('Nonfinite joints');
 }
 clips.push({name:motion.name,duration:clip.duration,mapped:Object.keys(names).length,samples});mix.stopAllAction();
 }
 reports.push({model,bodyVertices:skin.geometry.attributes.position.count,skins:skins.length,clips});console.log('AUDIT',model,clips.length,'clips; bone lengths/scales unchanged');
}
fs.mkdirSync('shots/visual-fix',{recursive:true});fs.writeFileSync('shots/visual-fix/motion-audit.json',JSON.stringify(reports));
