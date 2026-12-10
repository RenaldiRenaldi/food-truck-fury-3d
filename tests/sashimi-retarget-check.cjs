// Actual Sashimi GLB/FBX comparison; legacy negative control reproduces the defect.
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const server=http.createServer((req,res)=>{let p=new URL(req.url,'http://local').pathname;if(p==='/probe')return res.end('<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>');const f=path.resolve('.'+(p==='/'?'/index.html':p));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8014,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{const page=await browser.newPage();await page.goto('http://127.0.0.1:8014/probe');const report=await page.evaluate(async()=>{
const THREE=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),{FBXLoader}=await import('three/addons/loaders/FBXLoader.js'),SU=await import('three/addons/utils/SkeletonUtils.js'),{retargetChef}=await import('/src/retarget.js');
function key(n){return n.replace(/[^a-z0-9]/gi,'').toLowerCase().replace(/^bip01|^mixamorig/,'').replace(/skin$/,'').replace(/^l(?=finger|upperarm|forearm|hand|shoulder|thigh|calf|foot|toe)/,'left').replace(/^r(?=finger|upperarm|forearm|hand|shoulder|thigh|calf|foot|toe)/,'right').replace(/^pelvis$/,'hips').replace(/(left|right)upperarm$/,'$1arm').replace(/(left|right)thigh$/,'$1upleg').replace(/(left|right)calf$/,'$1leg').replace(/(left|right)toe0$/,'$1toebase');}
const report=[];
for(const mode of ['bind','legacy','bind-relative']){
const actor=(await new GLTFLoader().loadAsync('/assets/models/rocketbox-construction-male-01.glb')).scene;actor.updateMatrixWorld(true);let skin;actor.traverse(o=>{if(o.isSkinnedMesh)skin??=o});
const source=await new FBXLoader().loadAsync('/assets/models/animations/Fighting_Idle.fbx');source.updateMatrixWorld(true);const bones=[];source.traverse(o=>{if(o.isBone)bones.push(o)});source.skeleton=new THREE.Skeleton(bones);const names={};for(const b of skin.skeleton.bones){const from=bones.find(s=>key(s.name)===key(b.name));if(from)names[b.name]=from.name;}
const before=skin.skeleton.bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
if(mode!=='bind'){
const clip=mode==='legacy'?SU.retargetClip({bones:skin.skeleton.bones,skeleton:skin.skeleton},source,source.animations[0],{hip:'mixamorigHips',names,fps:30,preserveMatrix:true,preservePosition:true,preserveHipPosition:true,useFirstFramePosition:false}):retargetChef(skin.skeleton,source,source.animations[0],names,'mixamorigHips');
const t=clip.tracks.find(t=>t.name.endsWith('.position'));if(t)for(let i=0;i<t.values.length;i+=3){t.values[i]=0;t.values[i+1]=0;t.values[i+2]=0;}
const mixer=new THREE.AnimationMixer(skin);mixer.clipAction(clip).play();mixer.setTime(.4);actor.updateMatrixWorld(true);
}
skin.skeleton.update();const box=new THREE.Box3(),p=new THREE.Vector3(),a=skin.geometry.attributes.position;for(let i=0;i<a.count;i++){skin.getVertexPosition(i,p);p.applyMatrix4(skin.matrixWorld);box.expandByPoint(p);}
report.push({mode,bones:skin.skeleton.bones.length,mapped:Object.keys(names).length,bounds:box.getSize(new THREE.Vector3()).toArray(),changedPositions:skin.skeleton.bones.filter((b,i)=>b.position.distanceTo(before[i].p)>1e-4).length,changedScales:skin.skeleton.bones.flatMap((b,i)=>b.scale.distanceTo(before[i].s)>1e-4?[{bone:b.name,before:before[i].s.toArray(),after:b.scale.toArray()}]:[])});
}return report;
});fs.mkdirSync('shots/tier2-sashimi-fix',{recursive:true});fs.writeFileSync('shots/tier2-sashimi-fix/retarget-diagnosis.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
const assert=require('assert');
const legacy=report.find(r=>r.mode==='legacy'),fixed=report.find(r=>r.mode==='bind-relative');
assert(legacy.bounds.some(v=>v>10)&&legacy.changedScales.some(b=>b.after.some(v=>v>90)), 'Legacy path must reproduce the expanded geometry and scale mutation');
assert(fixed.bounds.every(v=>Number.isFinite(v)&&v>0&&v<2), 'Bind-relative idle must retain human bounds');
assert.equal(fixed.changedPositions,0);assert.equal(fixed.changedScales.length,0);
console.log('PASS actual Sashimi bind/legacy/bind-relative comparison');}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
