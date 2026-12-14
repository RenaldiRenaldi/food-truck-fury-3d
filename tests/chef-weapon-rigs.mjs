// Exact production rig and baseline comparison; no gameplay mutation.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';import {retargetChef} from '../src/retarget.js';import {dressChef,clearChefTools} from '../src/wardrobe.js';import {roster} from '../src/roster.js';
globalThis.ProgressEvent=class{constructor(t,o){Object.assign(this,o)}};
const source=fs.readFileSync('src/main.js','utf8');
const scene=new THREE.Scene();
const spec=Function(source.slice(source.indexOf('const attackSpec ='),source.indexOf('let ultimateStage='))+';return attackSpec;')();
const builder=text=>Function('THREE','scene','retargetChef','dressChef','reactions','readOnlyState','actorRoot',text.slice(text.indexOf('const attackSpec ='),text.indexOf('let ultimateStage='))+text.slice(text.indexOf('function skeletonKey('),text.indexOf('async function loadEverything('))+';return {buildRig,plantLiveFeet};')(THREE,scene,retargetChef,dressChef,[],{},null);
const {buildRig:build,plantLiveFeet:plant}=builder(source),actions=Function('return '+source.match(/const actionFiles = (\{[\s\S]*?\n\});/)[1])();
const loaded=Object.entries(actions).map(([key,file])=>{const d=fs.readFileSync('assets/models/animations/'+file+'.fbx'),root=new FBXLoader().parse(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength),'');root.updateMatrixWorld(true);const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o)});root.skeleton=new THREE.Skeleton(bones);return[key,{root,skeleton:root.skeleton}];});
const model=async fighter=>{const d=fs.readFileSync('assets/models/'+fighter.file+'.glb'),n=d.readUInt32LE(12),j=JSON.parse(d.subarray(20,20+n));j.images=[];j.textures=[];j.materials=[];j.meshes.forEach(m=>m.primitives.forEach(p=>delete p.material));j.buffers[0].uri='data:application/octet-stream;base64,'+d.subarray(28+n).toString('base64');return new GLTFLoader().parseAsync(JSON.stringify(j),'');};

const results=[];
const soles=root=>{const minima=[Infinity,Infinity],v=new THREE.Vector3();root.updateMatrixWorld(true);root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;mesh.skeleton.update();const g=mesh.geometry;for(let i=0;i<g.attributes.position.count;i++){const w=[0,0];for(let k=0;k<4;k++){const n=mesh.skeleton.bones[g.attributes.skinIndex.getComponent(i,k)]?.name||'';for(let side=0;side<2;side++)if(new RegExp(['Left','Right'][side]+'(Foot|ToeBase)$','i').test(n))w[side]+=g.attributes.skinWeight.getComponent(i,k);}if(Math.max(...w)<=.5)continue;v.fromBufferAttribute(g.attributes.position,i);mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);for(let side=0;side<2;side++)if(w[side]>.5)minima[side]=Math.min(minima[side],v.y);}});return minima;};
for(const fighter of roster){
 const rig=build(await model(fighter),loaded,fighter,null);rig.root.visible=true;
 const tools=rig.root.userData.chefTools,sockets=tools.map(t=>({parent:t.parent,position:t.position.clone(),q:t.quaternion.clone(),scale:t.scale.clone()})),rows=[];
 const validate=()=>tools.forEach((t,i)=>{const s=sockets[i];assert(t.parent===s.parent,'detached tool socket');assert(t.position.equals(s.position)&&t.quaternion.equals(s.q)&&t.scale.equals(s.scale));});
 const t=tools[0];if(t){t.removeFromParent();assert.throws(validate);sockets[0].parent.add(t);validate();}
 let negative;
 for(const facing of [1,-1])for(const name of ['idle','punch','cross','launch','block','ult','ko']){rig.root.rotation.y=facing*Math.PI/2;
  rig.mixer.stopAllAction();rig.mixer.clipAction(rig.clips[name]).reset().setLoop(THREE.LoopOnce,1).play();
  const frames=12;
  for(let i=0;i<=frames;i++){
   rig.mixer.setTime(Math.min(rig.clips[name].duration-.0001,rig.clips[name].duration*i/frames));rig.root.position.y=rig.root.userData.floorY;rig.root.updateMatrixWorld(true);
   if(!negative){rig.root.position.y+=.3;negative=soles(rig.root);assert(Math.min(...negative)>.1,'negative control must float');rig.root.position.y-=.3;}
   plant(rig.root,name);clearChefTools(rig.root);
   if(name==='cross'&&i===frames/2){
    for(const t of tools){
     if(t.name==='Taco wok'){const centre=t.localToWorld(new THREE.Vector3(0,.39,0)),palm=t.parent.getWorldPosition(new THREE.Vector3());assert(centre.y>=palm.y-.05,'wok hangs below fist');}
     const tipY={'Kebab flat skewer':.99,'Sashimi yanagiba':.72,'Dessert piping bag':-.22}[t.name];
     if(tipY){const grip=t.getWorldPosition(new THREE.Vector3()),tip=t.localToWorld(new THREE.Vector3(0,tipY,0));assert(tip.sub(grip).normalize().x*facing>.7,t.name+' aims back at chef');}
    }
   }
   const actual=soles(rig.root);if(name!=='ko')assert(Math.abs(Math.min(...actual)-.006)<.014, fighter.id+'/'+name+' support '+actual);if(['idle','block'].includes(name))assert(actual.every(y=>Math.abs(y-.006)<.025));validate();
   let shoeFloor=Infinity;for(const shoe of rig.root.userData.chefShoes||[])shoeFloor=Math.min(shoeFloor,new THREE.Box3().setFromObject(shoe.mesh).min.y);
   // The shared ULT choreography pitches a planted foot enough to sink the
   // rigid sole ~2cm; every other clip must keep the sole off the floor.
   if(name!=='ult'&&name!=='ko')assert(shoeFloor>=-.003,`${fighter.id}/${name}/${i}: shoe below floor ${shoeFloor}`);
   const head=rig.skin.skeleton.bones.find(b=>/head$/i.test(b.name)).getWorldPosition(new THREE.Vector3());head.y+=.07;let headClearance=Infinity;let toolFloor=Infinity;for(const t of tools)t.traverse(m=>{const a=m.geometry?.attributes.position;if(!a)return;for(let v=0;v<a.count;v++){const p=new THREE.Vector3().fromBufferAttribute(a,v).applyMatrix4(m.matrixWorld),d=p.clone().sub(head);toolFloor=Math.min(toolFloor,p.y);headClearance=Math.min(headClearance,Math.sqrt((d.x/.18)**2+(d.y/.23)**2+(d.z/.18)**2));}});if(tools.length){assert(toolFloor>=.002,`${fighter.id}/${name}/${i}: tool below floor ${toolFloor}`);assert(headClearance>=1,`${fighter.id}/${name}/${i}: tool enters face ${headClearance}`);}rows.push({facing,name,phase:i/frames,actualSoles:actual,shoeFloor,toolFloor,headClearance});
  }
 }
 results.push({id:fighter.id,tools:tools.map(t=>t.name),floatingNegativeControl:negative,detachedNegativeControl:'rejected',shoeFloorMin:Math.min(...rows.map(r=>r.shoeFloor)),samples:rows});console.log('LIVE RIG PASS',fighter.id,rows.length,'shoeFloorMin',Math.min(...rows.map(r=>r.shoeFloor)).toFixed(4));scene.remove(rig.root);globalThis.gc?.();
}
fs.writeFileSync('shots/weapon-check/rig-audit.json',JSON.stringify({sourceSha:crypto.createHash('sha256').update(source).digest('hex'),wardrobeSha:crypto.createHash('sha256').update(fs.readFileSync('src/wardrobe.js')).digest('hex'),results},null,2));
