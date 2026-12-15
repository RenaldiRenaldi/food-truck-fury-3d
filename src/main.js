import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGamepadInput } from './gamepad.js';
import { roster } from './roster.js';
import { dressChef, clearChefTools } from './wardrobe.js';
import { upgradeMarket, frameMarketSign, frameMenuSign, createMarketLife, setMarketVariant, updateMarketAtmosphere, marketMoodState, reactMarketCrowd } from './market.js';
import { retargetChef } from './retarget.js';
const lab = new URLSearchParams(location.search).has('lab');
const canvas = document.querySelector('#game');
const statusLabel = document.querySelector('#status');
const loadingGate = document.querySelector('#loading-gate');
const loadProgressFill = document.querySelector('#load-progress-fill');
const loadProgress = document.querySelector('.load-progress');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const playerHealth = document.querySelector('#player-health');
const rivalHealth = document.querySelector('#rival-health');
const timerLabel = document.querySelector('#timer');
const soundButton = document.querySelector('#sound');
const clock = new THREE.Clock();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#283d3b');
scene.fog = new THREE.FogExp2('#283d3b', 0.025);
const camera = new THREE.PerspectiveCamera(39, 16 / 9, 0.1, 70);
camera.position.set(0, 2.2, 5.25);

const hemi = new THREE.HemisphereLight('#ffe7bf', '#303b61', .85);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight('#ffe0bd', 3.4);
keyLight.position.set(-3.5, 7, 4.5);
keyLight.castShadow = false;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -5; keyLight.shadow.camera.right = 5;
keyLight.shadow.camera.top = 7; keyLight.shadow.camera.bottom = -3;
keyLight.shadow.bias = -0.00025; keyLight.shadow.normalBias=.018;
keyLight.shadow.camera.near=.5;keyLight.shadow.camera.far=18;
scene.add(keyLight);
const tealLight = new THREE.PointLight('#42d8c1', 85, 8, 2);
tealLight.position.set(3, 2.8, -1.5); scene.add(tealLight);
const warmLight = new THREE.PointLight('#ff8752', 72, 8, 2);
warmLight.position.set(-3.5, 2.4, -1.3); scene.add(warmLight);

function material(color, roughness = .83, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function box(name, size, position, color, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material(color, opts.roughness ?? .82, opts.metalness ?? 0));
  mesh.name = name; mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh); return mesh;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 48), material('#343632'));
floor.name = 'night-market-asphalt'; floor.rotation.x = -Math.PI / 2; floor.position.y = -.025; floor.receiveShadow = true; scene.add(floor);
const stallLanterns=[];
const groundGlow = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: '#d28a4c', transparent: true, opacity: .095, depthWrite: false }));
const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(.48, 32), new THREE.MeshBasicMaterial({color:'#101814', transparent:true,opacity:.33,depthWrite:false}));
contactShadow.rotation.x = -Math.PI/2; contactShadow.scale.y=.55; contactShadow.position.y=.012; // Real mesh shadows replace the prototype contact ellipse.
groundGlow.rotation.x = -Math.PI / 2; groundGlow.position.y = .008; scene.add(groundGlow);

const marketEnvironment=upgradeMarket(scene,box,stallLanterns);
// Batch static stalls/pavers by material; skinned fighters remain independent.
const batches=new Map();scene.updateMatrixWorld(true);
for(const mesh of [...scene.children])if(mesh.isMesh&&mesh!==floor&&!Array.isArray(mesh.material)&&!mesh.material.map){
 const m=mesh.material,key=[m.type,m.color?.getHex(),m.roughness,m.metalness,m.emissive?.getHex(),m.emissiveIntensity,m.opacity,m.transparent].join(':');
 if(!batches.has(key))batches.set(key,{material:m,geometries:[]});const geometry=mesh.geometry.clone();geometry.applyMatrix4(mesh.matrixWorld);batches.get(key).geometries.push(geometry);scene.remove(mesh);
}
for(const b of batches.values()){const mesh=new THREE.Mesh(mergeGeometries(b.geometries),b.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='market-static-batch';scene.add(mesh);}
const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(marketEnvironment,0).texture;pmrem.dispose();
createMarketLife(scene);
const marketTargets={scene,hemi,keyLight,tealLight,warmLight,floorMaterial:floor.material,lanterns:stallLanterns};
const arenaQuery=new URLSearchParams(location.search).get('arena');
const initialMarketVariant=setMarketVariant(['senja','hujan','festival'].includes(arenaQuery)?arenaQuery:'senja',marketTargets);
const loader = new GLTFLoader();
const fbxLoader = new FBXLoader();
const actionFiles = {
  idle: 'Fighting_Idle', walk: 'Walking', punch: 'Punching', roundhouse: 'Roundhouse_Kick',
  frontKick: 'Kicking', block: 'Standing_Block_Idle', hit: 'Hit_Reaction',
  ko: 'Dying', victory: 'Victory', taunt: 'Taunt', cross: 'Back_Hand_Cross', launch: 'Uppercut', jump: 'Jumping', dash: 'Dodging_Right', ult: 'Armada', throw: 'Shoulder_Throw_Aggressor'
};
const readOnlyState = {
  loaded: false, phase: 'loading', currentAnimation: 'loading', animationTime: 0, fightersReady: 0, modelsReady: 0,
  position: { x: 0, z: 0 }, playerHealth: 100, rivalHealth: 100,
  loadedAnimations: [], boneCount: 0, renderFps: 0, audio: 'on', animationDurations: {},
  titleToUsableMs: null, vsCpuToFirstPickableCardMs: null, roundWins: { p1: 0, p2: 0 },
  arenaVariant: initialMarketVariant, crowdCount: marketMoodState().crowdCount, crowdCheering: false, rain: marketMoodState().rain
};
window.__og = Object.freeze({ get state() { return Object.freeze({ ...readOnlyState, position: Object.freeze({ ...readOnlyState.position }), loadedAnimations: Object.freeze([...readOnlyState.loadedAnimations]) }); } });

let actorRoot, mixer, clips = {}, activeAction, soundEnabled = false, audioContext, music, sounds = {}, audioUnlocked = false, soundPreference = true, crowdSource, crowdGain;
const titleShownAt = performance.now();
let walkDirection = 0, guardHeld = false, currentHealth = 100, enemyHealth = 100, audioPrepared, musicBuffer;
let animationTime = 0, stateTimer = 60, statusTimeout, statusDeadline=0, guardTimeout, fpsFrames = 0, fpsElapsed = 0;
let koHold = 0;
const tempVector = new THREE.Vector3();
const inspectRig = new URLSearchParams(location.search).has('inspect');
const sfxFiles = { punch: 'punch.ogg', kick: 'kick.ogg', block: 'shield-block.ogg', fall: 'body-fall.ogg', whoosh: 'sword-swing.ogg' };

function announce(text, ms = 800, speech = true) {
  statusLabel.classList.toggle('inferno',text.includes('NIGHT MARKET INFERNO'));
  statusLabel.classList.toggle('culinary-ult',text.startsWith('ULTIMATE · '));
  statusLabel.classList.toggle('ko-call',text==='K.O.');
  statusLabel.classList.toggle('round-call',/^(ROUND|FIGHT|K\.O\.|TIME UP)/.test(text));
  statusLabel.textContent = text.toUpperCase(); statusLabel.classList.add('show'); clearTimeout(statusTimeout);
  statusDeadline=performance.now()+ms;
  statusTimeout = setTimeout(hideAnnouncement, ms);
  if (speech) announceVoice(text);
}
// Bounded, event-driven commentary; separate from round/KO banners.
const depthRail=document.createElement('div');depthRail.id='depth-rail';
depthRail.innerHTML='<div id="cpu-read" hidden></div><div id="announcer-context" role="status" aria-live="polite" hidden></div>';
document.querySelector('#stage').append(depthRail);
let depth;
const attackNames={punch:'Jab',cross:'Cross',roundhouse:'Roundhouse',frontKick:'Front kick',launch:'Launch',throw:'Throw'};
function resetDepth(){
 depth={history:[],nextRead:0,response:null,first:false,low:[false,false],behind:[false,false],comeback:[false,false],ult:[false,false],until:{},presented:{},queue:[],log:[]};
 for(const id of ['cpu-read','announcer-context'])document.getElementById(id).hidden=true;
 readOnlyState.cpuRead=null;readOnlyState.contextEvents=[];readOnlyState.attackHistory=[];
}
function showDepthLine(id,text,voice){
 const el=document.getElementById(id);el.textContent=text;el.hidden=false;
 depth.until[id]=performance.now()+3200;depth.presented[id]=0;if(voice)speakAnnouncer(voice);
}
function depthLine(kind,text,voice=''){
 const id=kind==='cpu-read'?'cpu-read':'announcer-context';
 const event={kind,text,time:gameTime,playerHealth:currentHealth,rivalHealth:enemyHealth};
 depth.log.push(event);if(depth.log.length>40)depth.log.shift();readOnlyState.contextEvents=depth.log.map(e=>({...e}));
 if(id==='announcer-context'&&depth.until[id]&&(performance.now()<depth.until[id]||depth.presented[id]<4)){
  if(depth.queue.length<4)depth.queue.push({text,voice});
 }else showDepthLine(id,text,voice);
}
function contextualHit(by,blocked){
 if(lab||currentHealth<=0||enemyHealth<=0)return;
 const hp=[currentHealth/selected[0].hp,enemyHealth/selected[1].hp],i=by-1;
 const lines=[];
 if(!blocked&&!depth.first){depth.first=true;lines.push(['first-blood',`FIRST BLOOD · P${by} lands the opening hit!`,'First blood!']);}
 for(let n=0;n<2;n++){
  if(hp[n]<hp[1-n]-.25)depth.behind[n]=true;
  if(hp[n]<=.25&&!depth.low[n]){depth.low[n]=true;lines.push(['low-health',`LOW HEALTH · P${n+1} is on the brink!`,`Player ${n+1}, low health!`]);}
 }
 if(depth.behind[i]&&!depth.comeback[i]&&hp[i]>hp[1-i]){depth.comeback[i]=true;lines.push(['comeback',`COMEBACK · P${by} takes the lead!`,'What a comeback!']);}
 for(const line of lines)depthLine(...line);
}
function tickDepth(){
 const activeUlt=ultimateStage>=0||opponent?.stage>=0||bursts.some(b=>b.ultimate);
 document.querySelector('#stage').classList.toggle('ultimate-playing',activeUlt);
 const context=document.getElementById('announcer-context');
 if(context.textContent.startsWith('ULT READY')&&((context.textContent.includes('P1:')&&!ready)||(context.textContent.includes('P2:')&&opponent.synergy<100&&opponent.combo<10))){context.hidden=true;delete depth.until['announcer-context'];}
 depth.queue=depth.queue.filter(line=>!line.text.startsWith('ULT READY')||(line.text.includes('P1:')?ready:opponent.synergy>=100||opponent.combo>=10));
 for(const [id,until] of Object.entries(depth.until))if(performance.now()>until&&depth.presented[id]>=4){
  const next=id==='announcer-context'?depth.queue.shift():null;
  if(next)showDepthLine(id,next.text,next.voice);else{document.getElementById(id).hidden=true;delete depth.until[id];}
 }
 if(screen!=='fight'&&screen!=='intro'){depthRail.hidden=true;return;}if(depthRail.hidden)depthRail.hidden=false;
 const readyStates=[ready,opponent.synergy>=100||opponent.combo>=10];
 readyStates.forEach((value,i)=>{if(value&&!depth.ult[i])depthLine('ult-ready',`ULT READY · P${i+1}: ${selected[i].ult}`,`Player ${i+1}, ultimate ready!`);depth.ult[i]=value;});
}
function adaptCPU(gap,toward){
 if(depth.response){
  if(gameTime<depth.response.at||(depth.presented['cpu-read']||0)<1)return true;
  const response=depth.response;opponent.guard=false;
  if(gap>=1.5&&gap<3.2&&!response.approached){response.approached=true;response.at=gameTime+.36;opponent.start('dash',.32);opponent.dashDirection=toward;return true;}
  depth.response=null;
  if(gap<1.5){opponent.action('cross');record('cpu-counter',response.attack);readOnlyState.cpuRead={...readOnlyState.cpuRead,counter:'cross',counterAt:gameTime};}
  aiClock=.9;return true;
 }
 if(gameTime<depth.nextRead||gap>1.7||Math.abs(actorRoot.position.z-opponent.root.position.z)>.4)return false;
 const counts={};for(const name of depth.history)counts[name]=(counts[name]||0)+1;
 const favorite=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
 if(!favorite||counts[favorite]<4||counts[favorite]/depth.history.length<.6)return false;
 depth.nextRead=gameTime+7;depth.response={attack:favorite,at:gameTime+.7};
 opponent.move=0;opponent.retreatSteps=0;opponent.guard=true;opponent.play('block',true);aiClock=.15;
 // Throws beat guard: step out of their short reach, then punish the recovery.
 if(favorite==='throw'){opponent.start('dash',.24);opponent.dashDirection=-toward;opponent.dashGuard=true;}
 readOnlyState.cpuRead={attack:favorite,count:counts[favorite],sample:depth.history.length,at:gameTime,response:favorite==='throw'?'backdash':'guard'};
 depthLine('cpu-read','CPU READS: '+attackNames[favorite]);record('cpu-read',favorite);return true;
}
function speakAnnouncer(phrase) {
  if (!soundEnabled || !phrase || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(phrase);
  line.lang = 'en-US'; line.rate = 1.02; line.pitch = .78; line.volume = .82;
  const voice = window.speechSynthesis.getVoices().find(v => /^en(-|_)/i.test(v.lang) && /male|daniel|alex|fred|ralph/i.test(v.name));
  if (voice) line.voice = voice;
  window.speechSynthesis.speak(line);
}
function announceVoice(text) {
  if (!soundEnabled) return;
  const round = {'ROUND 1':'Round One','ROUND 2':'Round Two','ROUND 3':'Final Round'};
  const ult = text.startsWith('ULTIMATE · ') ? roster.find(f => f.ult === text.slice(11))?.ult : null;
  const phrase = round[text] || ({'FIGHT!':'Fight!','K.O.':'K.O.','TIME UP':'Time Up','YOU WIN':'You Win','YOU LOSE':'You Lose','DRAW':'Draw','Perfect!':'Perfect!','Great!':'Great!'}[text]) || (ult ? `${ult[0]}${ult.slice(1).toLowerCase()}!` : '');
  speakAnnouncer(phrase);
}
function hideAnnouncement(){if(screen==='finish'||screen==='intro')return;if(screen==='fight'&&statusLabel.classList.contains('culinary-ult')&&bursts.some(b=>b.ultimate))return;statusLabel.classList.remove('show');statusLabel.textContent='';statusDeadline=0;}
function audioReady() {
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === 'suspended') audioContext.resume();
}
async function decodeAudio(url) {
  const response = await fetch(url); if (!response.ok) throw new Error(`Audio request ${response.status}: ${url}`);
  return audioContext.decodeAudioData(await response.arrayBuffer());
}
async function prepareAudio() {
  audioContext = new AudioContext();
  const [loop, punch, kick, block, fall, whoosh] = await Promise.all([
    decodeAudio('assets/audio/fight_looped.ogg'), ...Object.values(sfxFiles).map(file => decodeAudio(`assets/audio/sfx/${file}`))
  ]);
  musicBuffer = loop; sounds = { punch, kick, block, fall, whoosh };
}
function turnSoundOn() {
  audioReady(); audioUnlocked = true; soundEnabled = true;
  readOnlyState.audio = 'on'; soundButton.textContent = 'SOUND ON'; soundButton.setAttribute('aria-label', 'Turn sound off');
  if (!music && musicBuffer) {
    music = audioContext.createBufferSource(); music.buffer = musicBuffer; music.loop = true;
    const musicGain = audioContext.createGain(); musicGain.gain.value = .2;
    music.connect(musicGain).connect(audioContext.destination); music.start();
  }
  startCrowdBed();
}
function startCrowdBed(){
 if(!audioContext||crowdSource)return;
 const length=audioContext.sampleRate*2,buffer=audioContext.createBuffer(1,length,audioContext.sampleRate),samples=buffer.getChannelData(0);
 for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*.16;
 crowdSource=audioContext.createBufferSource();crowdSource.buffer=buffer;crowdSource.loop=true;
 const filter=audioContext.createBiquadFilter();filter.type='bandpass';filter.frequency.value=620;filter.Q.value=.55;
 crowdGain=audioContext.createGain();crowdGain.gain.value=.045;
 crowdSource.connect(filter).connect(crowdGain).connect(audioContext.destination);crowdSource.start();
 readOnlyState.crowd='soft filtered crowd ambience';
}
function stopCrowdBed(){
 if(crowdSource){crowdSource.stop();crowdSource.disconnect();crowdSource=null;}
 crowdGain?.disconnect();crowdGain=null;
}
function unlockAudio() { if (soundPreference) { if (!audioUnlocked) turnSoundOn(); else audioReady(); } }
function playSound(name) {
  if (!soundEnabled || !sounds[name] || !audioContext) return;
  readOnlyState.sfxCounts={...readOnlyState.sfxCounts,[name]:(readOnlyState.sfxCounts?.[name]||0)+1};
  readOnlyState.sfxCount = (readOnlyState.sfxCount || 0) + 1; readOnlyState.lastSfx = name;
  const source = audioContext.createBufferSource(); source.buffer = sounds[name];
  source.onended=()=>{source.disconnect();gain.disconnect();};
  const gain = audioContext.createGain(); gain.gain.value = .82;
  source.connect(gain).connect(audioContext.destination); source.start();
}
function footstep(){
 if(!soundEnabled||!audioContext)return;
 const o=audioContext.createOscillator(),g=audioContext.createGain(),t=audioContext.currentTime;
 o.type='triangle';o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(40,t+.06);
 g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.001,t+.075);
 o.connect(g).connect(audioContext.destination);o.start(t);o.stop(t+.08);o.onended=()=>{o.disconnect();g.disconnect();};
}
function contactPoint(attacker,defender,limb){
 attacker.updateMatrixWorld(true);const p=findBone(attacker,limb)?.getWorldPosition(new THREE.Vector3())||attacker.position.clone().setY(1.3);
 p.x=defender.position.x+Math.sign(attacker.position.x-defender.position.x)*.23;p.z=defender.position.z;p.y=THREE.MathUtils.clamp(p.y,.4,1.75);return p;
}
// Small surface marks follow the struck skeleton and are cleared each round.
const wounds=[];
function clearWounds(){for(const mark of wounds){mark.removeFromParent();mark.geometry.dispose();mark.material.dispose();}wounds.length=0;readOnlyState.woundCount=0;}
function landedHit(attacker,defender,limb){
 const point=contactPoint(attacker,defender,limb);
 bursts.push({point:point.clone(),age:0,fresh:true,contact:true,blood:true,owner:defender});
 defender.updateMatrixWorld(true);
 const meshes=[];defender.traverse(o=>{if(o.isSkinnedMesh&&o.visible)meshes.push(o);});
 const ray=new THREE.Raycaster(camera.position,point.clone().sub(camera.position).normalize());
 const surface=ray.intersectObjects(meshes,false)[0];
 if(surface){
  const p=surface.point,keys=['Head','Spine2','Hips','LeftUpLeg','RightUpLeg','LeftArm','RightArm'];
  const bone=keys.map(k=>findBone(defender,k)).filter(Boolean).sort((a,b)=>a.getWorldPosition(new THREE.Vector3()).distanceToSquared(p)-b.getWorldPosition(new THREE.Vector3()).distanceToSquared(p))[0];
  const mark=new THREE.Mesh(new THREE.CircleGeometry(.025,9),new THREE.MeshBasicMaterial({color:'#873745',transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const toward=camera.position.clone().sub(p).normalize();mark.position.copy(bone.worldToLocal(p.clone().addScaledVector(toward,.003)));
  const normal=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),toward);
  mark.quaternion.copy(bone.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(normal));
  const scale=bone.getWorldScale(new THREE.Vector3());mark.scale.set(1/scale.x,.65/scale.y,1/scale.z);bone.add(mark);wounds.push(mark);
  if(wounds.length>16){const old=wounds.shift();old.removeFromParent();old.geometry.dispose();old.material.dispose();}
 }
 readOnlyState.woundCount=wounds.length;readOnlyState.bloodHits=(readOnlyState.bloodHits||0)+1;
}
function blockEffect(root){
 const attacker=root===actorRoot?opponent.root:actorRoot;const p=contactPoint(attacker,root,'RightHand');
 bursts.push({point:p,age:0,fresh:true,contact:true,block:true,owner:root,fighter:selected[root===actorRoot?0:1]});
}
soundButton.textContent = 'SOUND ON';
soundButton.setAttribute('aria-label', 'Turn sound on');
soundButton.addEventListener('click', () => {
  if (!audioUnlocked) { turnSoundOn(); return; }
  if (soundEnabled) {
    soundEnabled = false; soundPreference = false; readOnlyState.audio = 'off';
    soundButton.textContent = 'SOUND OFF'; soundButton.setAttribute('aria-label', 'Turn sound on');
    if (music) { music.stop(); music = null; }
    stopCrowdBed();window.speechSynthesis?.cancel();
    audioContext.suspend();
  } else { soundPreference = true; turnSoundOn(); }
});
document.addEventListener('pointerdown', () => unlockAudio(), { passive: true });

function playAnimation(name, loop = false, instant = false) {
  const next = name==='dash'&&dashMode==='sidestep'?actorRoot.userData.stepClips[-facing*stepDirection<0?0:1]:name==='dash'&&dashMode==='forward'?actorRoot.userData.forwardClip:clips[name]; if (!next || !mixer) return;
  const nextAction = mixer.clipAction(next);
  // Keep the lab's frame-zero contract; live combat blends without delaying input.
  const blend = lab ? .16 : ['hit','block'].includes(name) ? .045 : ['walk','idle'].includes(name) ? .12 : .065;
  if (instant && lab) mixer.stopAllAction();
  else if (nextAction === activeAction) nextAction.stop();
  nextAction.reset().setEffectiveWeight(1).setEffectiveTimeScale(1); nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  nextAction.clampWhenFinished = !loop; nextAction.enabled = true;
  if ((!instant || !lab) && activeAction && activeAction !== nextAction) nextAction.crossFadeFrom(activeAction, blend, false);
  if(!lab&&name==='ko')nextAction.setEffectiveTimeScale(next.duration/1.25);
  nextAction.play(); activeAction = nextAction; readOnlyState.currentAnimation = name; animationTime = 0;readOnlyState.animationTime=0;
}
// Latest press wins; only the explicitly requested ULT cinematic has automatic stages.
const attackSpec = {
 punch: {sound:'punch', damage:7, gain:12, at:.42, limb:'LeftHand'},
 cross: {sound:'punch', damage:7, gain:14, at:.5, limb:'RightHand'},
 roundhouse: {sound:'kick', damage:12, gain:16, at:.42, limb:'RightFoot', heavy:true},
 frontKick: {sound:'kick', damage:9, gain:14, at:.45, limb:'RightFoot'},
 launch: {sound:'punch', damage:7, gain:22, at:.48, limb:'LeftHand', heavy:true},
 throw: {sound:'fall', damage:0, gain:0, at:.62, limb:'RightHand', heavy:true},
 ult: {sound:'kick', damage:12, gain:0, at:.72, limb:'LeftFoot', heavy:true}
};
let ultimateStage=-1;
let ultimateSequence=[{name:"launch",seconds:.5},{name:"cross",seconds:.55},{name:"roundhouse",seconds:.65},{name:"ult",seconds:.95}];
let dashDirection=1, dashMode="forward", stepDirection=1, dashGuard=false;
const arenaLimit=4.2, contactDistance=1.08;
let pendingAttack=null;
let running=null, impacted=false, synergy=0, combo=0, lastImpact=-Infinity, ready=false;
let slowRemaining=0, comboDamage=0, readoutUntil=0;
const reactions=[];
let gameTime=0, stopRemaining=0, shake=0, cinematic=0, facing=1, turnFrom=Math.PI/2, turnElapsed=.15, flashRemaining=0;
let stepDistance=0, lastStepAt=0;
const events=[];
let eventSerial=0;
function record(type,name) { events.push({id:++eventSerial,type,name,time:+gameTime.toFixed(3),wall:performance.now()}); if(events.length>160) events.shift(); }
function recordStop(step) { const time=activeAction?.time; readOnlyState.stopSamples=(readOnlyState.stopSamples||0)+1; readOnlyState.stopTimeDrift=Math.max(readOnlyState.stopTimeDrift||0,Math.abs(time-readOnlyState.stoppedAnimationTime)); readOnlyState.stoppedSeconds=(readOnlyState.stoppedSeconds||0)+step; readOnlyState.stoppedAnimationTime=activeAction?.time; }
function updateMeter() {
 ready=ready || synergy>=100 || combo>=10;
 document.querySelector('#synergy').style.width=synergy+'%';
 document.querySelector('#combat-hud > span').textContent='P1 SYNERGY '+Math.round(synergy)+'%';
 document.querySelector('#combo').textContent='COMBO x'+combo;
 document.querySelector('#ult-ready').textContent=ready?'P1 ULT READY':'P1 ULT LOCKED';
 Object.assign(readOnlyState,{synergy,combo,ultReady:ready,queueLength:pendingAttack?1:0,ultimateStage,ultimateActive:ultimateStage>=0,gameTime,events:events.map(e=>({...e})),facing,yaw:actorRoot?.rotation.y,hitStop:stopRemaining,cinematic,shake,cameraDistance:camera.position.z});
}
function action(name) {
 advanceSimulation();
 if ((!lab && screen!=='fight') || readOnlyState.fightersReady===0 || readOnlyState.phase==='ko' || ultimateStage>=0 || (name==='ult'&&!ready)) return;
 record('input',name);
 if(!lab && running && attackSpec[running]){pendingAttack=name;record('buffer',name);updateMeter();return;}
 if(running)record('cancel',running);
 stopRemaining=0;
 if(name==='ult') {
  synergy=0;combo=0;ready=false;walkDirection=0;guardHeld=false;ultimateStage=0;
  record('ultimate-start',lab?'inferno':selected[0].ult); if(!lab){ultimateTone(selected[0]);announceVoice('ULTIMATE · '+selected[0].ult);}startUltimateStage();
 } else startAction(name==='sidestep'?'dash':name,true,undefined,name==='sidestep');
}
function startAction(name,instant=false,seconds,forceSidestep=false) {
 if(name==='dash'){
  dashDirection=ultimateStage>=0?facing:walkDirection||-facing;
  dashMode=forceSidestep||guardHeld?'sidestep':dashDirection===-facing?'backdash':'forward';
  if(dashMode==='sidestep'){stepDirection=actorRoot.position.z>0?-1:1;actorRoot.userData.stepStartZ=actorRoot.position.z;}
  record('movement',dashMode);readOnlyState.dashMode=dashMode;
 }
 if(name!=='dash')guardHeld=false;
 running=name;impacted=false;dashGuard=name==='dash'&&dashMode!=='forward';
 playAnimation(name,false,instant);
 const cadence={punch:.30,cross:.34,roundhouse:.9,frontKick:.8,launch:.85,throw:1,jump:1.15,dash:lab?.65:.28};
 const duration=seconds||cadence[name];
 if(duration)activeAction.setEffectiveTimeScale(activeAction.getClip().duration/duration);
 if(name==='dash'&&dashMode==='backdash'&&!lab){activeAction.time=clips.dash.duration-.00001;activeAction.setEffectiveTimeScale(-clips.dash.duration/duration);}
 if(!lab&&screen==='fight'&&ultimateStage<0&&attackNames[name]){depth.history.push(name);if(depth.history.length>12)depth.history.shift();readOnlyState.attackHistory=[...depth.history];}
 playSound('whoosh');record('start',name);updateMeter();
 // Apply frame zero in this input event, rather than waiting for an old fade to finish.
 if(instant){mixer.update(0);readOnlyState.instantStart={name,time:activeAction.time,wall:performance.now(),weight:activeAction.getEffectiveWeight(),playingActions:Object.values(clips).filter(c=>mixer.existingAction(c)?.isRunning()).length};}
}
function startUltimateStage() {
 const stage=ultimateSequence[ultimateStage];
 cinematic=1;startAction(stage.name,false,stage.seconds);record('ultimate-stage',stage.name);
}
function completeAction() {
 record('complete',running);
 if(running==='dash')readOnlyState.lastMovement={mode:dashMode,x:actorRoot.position.x,z:actorRoot.position.z,spacing:opponent?Math.abs(actorRoot.position.x-opponent.root.position.x):0,guard:dashGuard};
 if(ultimateStage>=0) {
  if(++ultimateStage<ultimateSequence.length){startUltimateStage();return;}
  ultimateStage=-1;record('ultimate-complete','inferno');
 }
 running=null;dashGuard=false;
 if(pendingAttack){const next=pendingAttack;pendingAttack=null;action(next);return;}
 readOnlyState.idleAt=performance.now();playAnimation(guardHeld?'block':walkDirection?'walk':'idle',true,true);
 updateMeter();
}
function impact() {
 const spec=attackSpec[running]; if(!spec)return;
 let playerConnected=false;
 playSound(spec.sound);
 const finisher=ultimateStage===ultimateSequence.length-1;
 if(finisher){slowRemaining=.25;readOnlyState.finisherSlow={scale:.35,seconds:.25};playSound('punch');playSound('fall');cinematic=1;announce('ULTIMATE · '+selected[0].ult,1300,false);}
 if(lab){enemyHealth=Math.max(0,enemyHealth-(ultimateStage>=0&&!finisher?0:spec.damage));rivalHealth.style.width=enemyHealth+'%';}
 else if(opponent && Math.abs(actorRoot.position.z-opponent.root.position.z)<.42 && Math.abs(actorRoot.position.x-opponent.root.position.x)<(finisher?2.5:running==='throw'?1.1:1.45)) {
  const blocked=(opponent.guard||opponent.dashGuard)&&running!=='throw'&&!(running==='frontKick'&&opponent.name==='dash');const damage=(finisher?32:running==='throw'?14:spec.damage)*selected[0].power*(blocked?.18:1);
  enemyHealth=Math.max(0,enemyHealth-damage);playerConnected=true;opponent.synergy=Math.min(100,opponent.synergy+5);
  if(blocked){playSound('block');opponent.root.position.x+=Math.sign(opponent.root.position.x-actorRoot.position.x)*.2;opponent.recovery=.18;opponent.move=0;blockEffect(opponent.root);}else if(opponent.stage<0){
   const counter=opponent.attacking&&attackSpec[opponent.name];
   opponent.attacking=false;opponent.move=0;opponent.play(enemyHealth<=0?'ko':'hit',false,running==='throw'?.72:.4);opponent.recovery=running==='throw'?.74:.42;
   if(enemyHealth>0)react(opponent.root,running,counter);
   showCombo(damage,counter,1);
  }
  if(!blocked)landedHit(actorRoot,opponent.root,spec.limb);
  rivalHealth.style.width=100*enemyHealth/selected[1].hp+'%';readOnlyState.lastHit={by:1,blocked,damage};contextualHit(1,blocked);
 }
 if(ultimateStage<0) { combo=gameTime-lastImpact<=1.6?combo+1:1; lastImpact=gameTime;synergy=Math.min(100,synergy+spec.gain); }
 readOnlyState.stoppedAnimationTime=activeAction.time; stopRemaining=lab?(finisher?.14:.08):playerConnected?(finisher?.14:readOnlyState.lastHit?.blocked?.035:spec.heavy?.075:.045):0; shake=playerConnected||lab?(finisher?.16:spec.heavy?.065:.032):0;
 const bone=findBone(actorRoot,spec.limb);
 actorRoot.updateMatrixWorld(true);
 readOnlyState.impactFeedback={name:running,stopSeconds:stopRemaining,shake,cinematic};
 const point=bone?bone.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(actorRoot.position.x+facing*.7,1.2,0);
  spawnBurst(point,finisher);if(playerConnected){bursts.at(-1).point.copy(contactPoint(actorRoot,opponent.root,spec.limb));bursts.at(-1).contact=true;bursts.at(-1).limb=null;flashRemaining=.18;document.querySelector('#impact-flash').style.opacity=finisher?'.08':'.45';if(!readOnlyState.lastHit?.blocked&&(finisher||spec.heavy||spec.damage>=10))triggerCrowdReaction(enemyHealth<=0?'ko':'hit');}record('impact',running);updateMeter();
 window.dispatchEvent(new CustomEvent('combat-impact',{detail:{name:running}}));
}
function doGuard(on) {
  if ((!lab&&screen!=='fight') || readOnlyState.fightersReady===0 || readOnlyState.phase === 'ko' || ultimateStage>=0) return;
  guardHeld = on;
  if (on) {
    pendingAttack=null;updateMeter();
    if(running){record('cancel',running);running=null;stopRemaining=0;}
    readOnlyState.phase = 'play'; playAnimation('block', true, true);playSound('block');
    if (!guardTimeout) guardTimeout = setTimeout(() => {
      guardTimeout = null;
      if (guardHeld) playSound('block');
    }, 570);
  } else {
    clearTimeout(guardTimeout); guardTimeout = null;
    if (!running && readOnlyState.phase === 'play' && walkDirection === 0) playAnimation('idle', true);
  }
}
function beginKo() {
  if (readOnlyState.fightersReady===0 || ultimateStage>=0) return;
  running=null; clearTimeout(guardTimeout); guardTimeout = null; guardHeld = false; walkDirection = 0;
  readOnlyState.phase = 'ko'; currentHealth = 0; playerHealth.style.width = '0%';
  playAnimation('ko'); announce('KNOCKOUT', 1600); koHold = 0;
}
function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if((key==='p'||key==='escape'&&document.querySelector('#pause-dialog').open)&&!lab){event.preventDefault();if(!event.repeat)togglePause();return;}
  if(paused)return;
  if(!lab){if(key==='escape'){const dialogs=[...document.querySelectorAll('dialog[open]')];if(dialogs.length){event.preventDefault();dialogs.at(-1).close();return;}showTitle();return;}if(screen!=='fight')return;if(p2Key(event,true))return;}
  if (['arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (event.repeat && !['a','d','arrowleft','arrowright','s'].includes(key)) return;
  unlockAudio(); if (soundEnabled) audioReady();
  if(ultimateStage>=0)return;
  switch (key) {
    case 'a': case 'arrowleft': walkDirection = -1; break;
    case 'd': case 'arrowright': walkDirection = 1; break;
    case 's': if (!event.repeat) doGuard(true); break;
    case 'j': action('punch', 'punch', 7); break;
    case 'k': action('roundhouse', 'kick', 12); break;
    case 'l': action('frontKick', 'kick', 9); break;
    case 'u': action('cross'); break;
    case 'i': action('launch'); break;
    case 'o': action('throw'); break;
    case ' ': action('jump'); break;
    case 'e': action('dash'); break;
    case 'c': action('sidestep'); break;
    case 'q': action('ult'); break;
    case 'h': if(!lab)break; action('hit', 'punch'); announce('HIT REACTION DEMO'); break;
    case 't': if(!lab)break; action('taunt', null); break;
    case 'r': if(!lab)break; beginKo(); break;
    case 'v': if(!lab)break; action('victory', null); announce('VICTORY', 1200); break;
  }
}
function handleKeyUp(event) {
  const key = event.key.toLowerCase();
  if(!lab&&p2Key(event,false))return;
  if (key === 'a' || key === 'd' || key === 'arrowleft' || key === 'arrowright') { walkDirection = 0; if (readOnlyState.currentAnimation === 'walk') playAnimation('idle', true); }
  if (key === 's') doGuard(false);
}
window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
function releaseControls() {
  pendingAttack=null;walkDirection = 0;if(opponent){opponent.move=0;opponent.guard=false;}
  if (guardHeld) doGuard(false);
  if (readOnlyState.currentAnimation === 'walk') playAnimation('idle', true);
}
window.addEventListener('blur', releaseControls);
window.addEventListener('touchcancel', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); });

function resize() {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  renderer.setSize(bounds.width, bounds.height, false);
  camera.aspect = bounds.width / bounds.height;
  camera.fov = bounds.height > bounds.width ? 43 : 39; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(document.querySelector('#stage'));
resize();

const rigs=[];
const modelPortraits=[];
let pendingMatch=false;
let menuLineup=[];
let introRemaining=0, winnerRoot=null, finishFrames=0;
let screen='loading',mode='cpu',picking=0,selected=[roster[0],roster[1]],opponent,aiClock=0,roundEnded=false,finishRemaining=0;
const roundWins={p1:0,p2:0};
function updateRoundPips(){
 readOnlyState.roundWins={p1:roundWins.p1,p2:roundWins.p2};
 for(const [id,count] of [['p1-round-pips',roundWins.p1],['p2-round-pips',roundWins.p2]])document.querySelectorAll(`#${id} i`).forEach((pip,i)=>pip.classList.toggle('won',i<count));
}
function setHudPortraits(){
 for(const [id,f] of [['p1-portrait',selected[0]],['p2-portrait',selected[1]]]){
  const image=document.querySelector(`#${id}`);if(image){image.alt=f.name;image.src=portraitCache.get(f.id)||'';}
 }
 updateRoundPips();
}
function skeletonKey(name){
 // Rocketbox uses Bip01 while Mixamo clips use mixamorig.  Both describe the
 // same body chain; compare the semantic tail so all 25 gameplay bones map.
 let key=name.replace(/[^a-z0-9]/gi,'').toLowerCase().replace(/^bip01|^mixamorig/,'').replace(/skin$/,'');
 key=key.replace(/^l(?=finger|clavicle|upperarm|forearm|hand|shoulder|thigh|calf|foot|toe)/,'left').replace(/^r(?=finger|clavicle|upperarm|forearm|hand|shoulder|thigh|calf|foot|toe)/,'right');
 key=key.replace(/^(left|right)finger([0-4])([12]?)$/,(_,side,digit,joint)=>side+'hand'+['thumb','index','middle','ring','pinky'][+digit]+(joint?+joint+1:1)).replace(/(left|right)clavicle$/,'$1shoulder');
 key=key.replace(/^pelvis$/,'hips').replace(/(left|right)upperarm$/,'$1arm').replace(/(left|right)thigh$/,'$1upleg').replace(/(left|right)calf$/,'$1leg').replace(/(left|right)toe0$/,'$1toebase');
 return key;
}
// Per-chef body build: lateral width at the actor root (x/z only, never y)
// and a head-bone lift where the head reads under 1/7.5 of standing height.
const chefBuild={taco:{width:1.16,head:1.08},ramen:{width:1.10,head:1.07},kebab:{width:1.10,head:1},dessert:{width:1.22,head:1.14},sashimi:{width:1.08,head:1},smoke:{width:1.20,head:1.03}};
function buildRig(gltf,loadedFbx,fighter,riggedSource){
 const actorRoot=gltf.scene;scene.add(actorRoot);actorRoot.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(actorRoot),height=bounds.max.y-bounds.min.y;
 actorRoot.scale.setScalar(1.78/height);actorRoot.position.y=-bounds.min.y*actorRoot.scale.y;actorRoot.updateMatrixWorld(true);
 const skins=[];actorRoot.traverse(o=>{if(o.isSkinnedMesh)skins.push(o);});
 const mainSkin=skins.reduce((largest,o)=>!largest||o.geometry.attributes.position.count>largest.geometry.attributes.position.count?o:largest,null);
 if(!mainSkin)throw new Error(fighter.name+' has no skin');
 const clips={};
 actorRoot.userData.neutralSoles=['left','right'].map(side=>{const foot=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'foot'),toe=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'toebase');return {rotation:actorRoot.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(foot.getWorldQuaternion(new THREE.Quaternion())).toArray(),toe:toe?.quaternion.toArray()};});
    const sourceBones = new Map();
    const riggedBones=[];riggedSource?.traverse(o=>{if(o.isBone)riggedBones.push(o);});
    for (const bone of riggedBones) sourceBones.set(skeletonKey(bone.name),bone.name);
    for (const [, loaded] of loadedFbx) loaded.skeleton.bones.forEach(bone => sourceBones.set(skeletonKey(bone.name), bone.name));
    const nameMap = {};
    for (const bone of mainSkin.skeleton.bones) {
      const sourceName = sourceBones.get(skeletonKey(bone.name));
      if (sourceName) nameMap[bone.name] = sourceName;
    }
    const hipTarget = mainSkin.skeleton.bones.find(bone => /(hips|pelvis)$/i.test(bone.name.replace(/[^a-z0-9]/gi, '')));
    const sourceHip = hipTarget ? nameMap[hipTarget.name] : null;
    if (Object.keys(nameMap).length < 20 || !sourceHip) throw new Error(`Retarget skeleton mismatch: mapped ${Object.keys(nameMap).length}/25 bones, hip ${sourceHip ?? 'missing'}; target ${mainSkin.skeleton.bones.map(b=>skeletonKey(b.name)).join(',')}; source ${[...sourceBones.keys()].join(',')}.`);

    const bindHipHeight = hipTarget.position.y;
    for (const [key, loaded] of loadedFbx) {
      const { root, skeleton } = loaded;
      const sourceClip = root.animations[0];
      if (!sourceClip) throw new Error(`Animation file ${key} contains no motion clip.`);
      sourceClip.name = key;
      // GLTFLoader has already restored the Rocketbox bind matrices.  Calling
      // Skeleton.pose() here rewrites its 80-bone hierarchy using a 25-bone
      // Mixamo assumption and collapses the skinned body into detached pieces.
      // Sashimi's Rocketbox rig needs the same bind-relative rotation transfer.
      // The legacy prototype path overwrites Rocketbox axes and mutates bone scale.
      const clip = retargetChef(mainSkin.skeleton, root, sourceClip, nameMap, sourceHip);
      // Preserve target bone lengths; scale only captured hip travel from cm to metres.
      const hipTrack = clip.tracks.find(track => track.name.endsWith('.position'));
      const capturedHip = sourceClip.tracks.find(track => track.name === `${sourceHip}.position`);
      const sourceRestHeight = skeleton.bones.find(bone => bone.name === sourceHip).position.y;
      if (hipTrack && capturedHip) {
        const sample = capturedHip.createInterpolant();
        const first = Array.from(sample.evaluate(0));
        const parentScale=hipTarget.parent.getWorldScale(new THREE.Vector3()).y;
        const scale=hipTarget.getWorldPosition(new THREE.Vector3()).y/((sourceRestHeight||Math.abs(first[1])||100)*parentScale);
        for (let i = 0; i < hipTrack.times.length; i++) {
          const value = sample.evaluate(hipTrack.times[i]);
          const inPlace = ['punch', 'walk', 'idle', 'block', 'cross', 'launch', 'jump', 'dash', 'ult', 'throw'].includes(key);
          hipTrack.values[i * 3] = inPlace ? 0 : (value[0] - first[0]) * scale;
          hipTrack.values[i * 3 + 1] = bindHipHeight + (value[1] - sourceRestHeight) * scale;
          hipTrack.values[i * 3 + 2] = inPlace ? 0 : (value[2] - first[2]) * scale;
        }
      }
      if(key==='throw') {
        const trimmed=THREE.AnimationUtils.subclip(clip,key,35,100,30);
        clip.tracks=trimmed.tracks;clip.duration=trimmed.duration;
      }
      clip.name = key; clips[key] = clip;
    }

 // Align the captured extension with the existing impact clock. The cross
 // take includes a long recovery after its single strike; do not hit in that tail.
 for(const [name,peak] of [['punch',.55],['cross',.3]]){
  const clip=clips[name],at=attackSpec[name].at;
  for(const track of clip.tracks){
   const sample=track.clone().createInterpolant(),size=track.getValueSize();
   for(let i=0;i<track.times.length;i++){
    const phase=track.times[i]/clip.duration;
    const from=phase<=at?phase/at*peak:peak+(phase-at)/(1-at)*(1-peak);
    track.values.set(sample.evaluate(from*clip.duration),i*size);
   }
  }
 }

 // Raise the captured low lead fist to chin level. Rotate the upper-arm chain
 // as a unit, retaining the captured elbow bend and the fist's world orientation.
 // Bake this small pose correction once; the original breathing/weight shift stays.
 const head=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)==='head');
 const rest=mainSkin.skeleton.bones.map(b=>({b,q:b.quaternion.clone(),p:b.position.clone()}));
 const guardMixer=new THREE.AnimationMixer(mainSkin);
 guardMixer.clipAction(clips.idle).play();
 const guardTracks=new Map();
 for(const side of ['left','right']){
  const arm=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'arm');
  const hand=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'hand');
  if(!arm||!hand||!head)continue;
  const armTrack=clips.idle.tracks.find(t=>t.name===`.bones[${arm.name}].quaternion`);
  const handTrack=clips.idle.tracks.find(t=>t.name===`.bones[${hand.name}].quaternion`);
  const av=[],hv=[];
  for(const t of armTrack.times){
   guardMixer.setTime(t);actorRoot.updateMatrixWorld(true);
   const shoulder=arm.getWorldPosition(new THREE.Vector3());
   const fist=hand.getWorldPosition(new THREE.Vector3());
   const reach=fist.distanceTo(shoulder),goal=fist.clone();
   goal.y=Math.max(goal.y,head.getWorldPosition(new THREE.Vector3()).y-.07);
   const rise=THREE.MathUtils.clamp(goal.y-shoulder.y,-reach*.9,reach*.9);
   const horizontal=new THREE.Vector3(fist.x-shoulder.x,0,fist.z-shoulder.z).normalize().multiplyScalar(Math.sqrt(reach*reach-rise*rise));
   goal.copy(shoulder).add(horizontal);goal.y=shoulder.y+rise;
   const wrist=hand.getWorldQuaternion(new THREE.Quaternion());
   const lift=new THREE.Quaternion().setFromUnitVectors(fist.sub(shoulder).normalize(),goal.sub(shoulder).normalize());
   const world=arm.getWorldQuaternion(new THREE.Quaternion()).premultiply(lift);
   arm.quaternion.copy(arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
   actorRoot.updateMatrixWorld(true);
   hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wrist));
   av.push(...arm.quaternion.toArray());hv.push(...hand.quaternion.toArray());
  }
  guardTracks.set(armTrack,av);guardTracks.set(handTrack,hv);
 }
 guardMixer.stopAllAction();guardMixer.uncacheRoot(mainSkin);
 for(const [track,values]of guardTracks)track.values.set(values);
 for(const {b,q,p}of rest){b.quaternion.copy(q);b.position.copy(p);}
 actorRoot.updateMatrixWorld(true);
 // The supplied block take reaches with open palms. Keep its defensive accent
 // over the captured fighting stance, including the closed fingers and planted feet.
 for(const track of clips.block.tracks){
  const idle=clips.idle.tracks.find(t=>t.name===track.name);if(!idle)continue;
  const sample=idle.createInterpolant();
  for(let i=0;i<track.times.length;i++){
   const value=sample.evaluate(track.times[i]%clips.idle.duration);
   if(track.name.endsWith('.position'))track.values.set(value,i*3);
   else if(/(Shoulder|Clavicle|Arm|Forearm)/i.test(track.name))new THREE.Quaternion().fromArray(track.values,i*4).slerp(new THREE.Quaternion().fromArray(value),.85).toArray(track.values,i*4);
   else track.values.set(value,i*4);
  }
 }
 // Combat steps and defensive dodges retain the standing fighter's guard.
 for(const track of [...clips.walk.tracks,...clips.dash.tracks]){
  if(!/(Shoulder|Clavicle|Arm|Forearm|Hand|Finger|Spine).*quaternion/i.test(track.name))continue;
  const guard=clips.idle.tracks.find(t=>t.name===track.name);if(!guard)continue;
  const sample=guard.createInterpolant();for(let i=0;i<track.times.length;i++)track.values.set(sample.evaluate(track.times[i]%clips.idle.duration),i*4);
 }
 for(const track of clips.dash.tracks){
  if(!/(Leg|Foot|Toe).*quaternion/.test(track.name))continue;
  const gait=clips.walk.tracks.find(t=>t.name===track.name);if(!gait)continue;
  const sample=gait.createInterpolant();for(let i=0;i<track.times.length;i++)track.values.set(sample.evaluate(track.times[i]/clips.dash.duration*clips.walk.duration),i*4);
 }
 // Bake a wider, lowered fighting stance once, keeping the captured gait.
 for(const name of ['idle','walk','block']){
  const clip=clips[name];
  for(const [key,axis,angle] of [
   ['leftupleg',new THREE.Vector3(1,0,0),-.27],['rightupleg',new THREE.Vector3(1,0,0),-.46],
   ['leftleg',new THREE.Vector3(1,0,0),.48],['rightleg',new THREE.Vector3(1,0,0),.62],
   ['spine',new THREE.Vector3(1,0,0),.15],['spine1',new THREE.Vector3(1,0,0),.12]]){
   const b=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===key);if(!b)continue;
   const track=clip.tracks.find(t=>t.name===`.bones[${b.name}].quaternion`);if(!track)continue;
   const localAxis=axis.clone().applyQuaternion(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
   for(let i=0;i<track.values.length;i+=4)new THREE.Quaternion().fromArray(track.values,i).premultiply(new THREE.Quaternion().setFromAxisAngle(localAxis,angle)).toArray(track.values,i);
  }
  const hip=clip.tracks.find(t=>t.name.endsWith('.position'));
  if(hip)for(let i=1;i<hip.values.length;i+=3)hip.values[i]-=.07/(hipTarget.parent.getWorldScale(new THREE.Vector3()).y||1);
 }
 // Return every strike to its own rig's raised guard; preserve the contact pose.
 for(const name of ['punch','cross','launch','roundhouse','frontKick','throw']){
  const clip=clips[name],at=attackSpec[name].at;
  for(const track of clip.tracks){
   if(!track.name.endsWith('quaternion'))continue;
   const guard=clips.idle.tracks.find(t=>t.name===track.name);if(!guard)continue;
   const sample=guard.createInterpolant();
   const arm=/(Arm|ForeArm|Hand|Finger|Shoulder)/i.test(track.name);
   const opposite=['punch','launch'].includes(name)?/Right/.test(track.name):name==='cross'?/Left/.test(track.name):false;
   for(let i=0;i<track.times.length;i++){
    const phase=track.times[i]/clip.duration;
    const recovery=THREE.MathUtils.smoothstep(phase,Math.max(at+.1,.62),.92);
    const preparation=name==='launch'&&arm?1-THREE.MathUtils.smoothstep(phase,0,.28):0;
    const blend=opposite&&arm?.96:Math.max(recovery,preparation);
    if(blend)new THREE.Quaternion().fromArray(track.values,i*4).slerp(new THREE.Quaternion().fromArray(sample.evaluate(0)),blend).toArray(track.values,i*4);
   }
  }
 }
 // The dodge pelvis belongs to a deep duck, whereas its legs have already been
 // replaced with a walking step. Keep the complete captured walking lower body.
 for(const track of clips.dash.tracks){
  if(!/Hips/.test(track.name))continue;
  const gait=clips.walk.tracks.find(t=>t.name===track.name);if(!gait)continue;
  const sample=gait.createInterpolant(),size=track.getValueSize();
  for(let i=0;i<track.times.length;i++)track.values.set(sample.evaluate(track.times[i]/clips.dash.duration*clips.walk.duration),i*size);
 }
 // Plant strikes on the standing guard's legs instead of the source take's
 // sitting pelvis. Keep captured upper-body motion, torque and breathing.
 for(const name of ['punch','cross','launch']){
  const clip=clips[name];
  for(const track of clip.tracks){
   if(!/(Hips|UpLeg|Leg|Foot|Toe)/.test(track.name))continue;
   const guard=clips.idle.tracks.find(t=>t.name===track.name);if(!guard)continue;
   const value=guard.createInterpolant().evaluate(0),size=track.getValueSize();
   for(let i=0;i<track.times.length;i++){
    track.values.set(value,i*size);
    if(/Hips.*quaternion/.test(track.name)){
     const phase=track.times[i]/clip.duration,at=attackSpec[name].at;
     const wave=phase<at?THREE.MathUtils.smoothstep(phase,0,at):1-THREE.MathUtils.smoothstep(phase,at,.86);
     const axis=new THREE.Vector3(0,1,0).applyQuaternion(hipTarget.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
     new THREE.Quaternion().fromArray(track.values,i*4).premultiply(new THREE.Quaternion().setFromAxisAngle(axis,(name==='punch'?-1:1)*.28*wave)).toArray(track.values,i*4);
    }
   }
  }
 }
 // Bake a bounded torso correction on each rig. A strike may lean, but its
 // head-to-hips axis stays within 20 degrees; hit/launcher/KO clips are untouched.
 const spine=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)==='spine');
 for(const name of ['punch','cross','launch']){
  const clip=clips[name],track=clip.tracks.find(t=>t.name===`.bones[${spine.name}].quaternion`),values=[];
  const poseMixer=new THREE.AnimationMixer(mainSkin);const poseAction=poseMixer.clipAction(clip);poseAction.setLoop(THREE.LoopOnce,1);poseAction.clampWhenFinished=true;poseAction.play();
  for(const t of track.times){
   poseMixer.setTime(t);actorRoot.updateMatrixWorld(true);
   for(let correctionPass=0;correctionPass<3;correctionPass++){
   const axis=head.getWorldPosition(new THREE.Vector3()).sub(hipTarget.getWorldPosition(new THREE.Vector3())).normalize();
   const angle=axis.angleTo(new THREE.Vector3(0,1,0)),limit=THREE.MathUtils.degToRad(20);
   if(angle>limit){
    const goal=axis.clone().setY(0).normalize().multiplyScalar(Math.sin(limit));goal.y=Math.cos(limit);
    const correction=new THREE.Quaternion().setFromUnitVectors(axis,goal);
    const world=spine.getWorldQuaternion(new THREE.Quaternion()).premultiply(correction);
    spine.quaternion.copy(spine.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
   }
   actorRoot.updateMatrixWorld(true);
   }
   values.push(...spine.quaternion.toArray());
  }
  poseMixer.stopAllAction();poseMixer.uncacheRoot(mainSkin);track.values.set(values);
 }
 for(const {b,q,p}of rest){b.quaternion.copy(q);b.position.copy(p);}
 // Finish the captured jab/cross extension at contact without replacing the
 // shoulder's recorded path. Retain wrist orientation and the returning guard.
 for(const [name,side,strength]of [['punch','left',.72],['cross','right',.35]]){
  const clip=clips[name],at=attackSpec[name].at;
  const arm=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'arm');
  const elbow=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'forearm');
  const hand=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===side+'hand');
  const elbowTrack=clip.tracks.find(t=>t.name===`.bones[${elbow.name}].quaternion`),handTrack=clip.tracks.find(t=>t.name===`.bones[${hand.name}].quaternion`);
  const armTrack=clip.tracks.find(t=>t.name===`.bones[${arm.name}].quaternion`);
  const av=[],ev=[],hv=[],poseMixer=new THREE.AnimationMixer(mainSkin);const poseAction=poseMixer.clipAction(clip);poseAction.setLoop(THREE.LoopOnce,1);poseAction.clampWhenFinished=true;poseAction.play();
  for(const t of elbowTrack.times){
   poseMixer.setTime(t);actorRoot.updateMatrixWorld(true);
   const phase=t/clip.duration;
   const weight=strength*(phase<at?THREE.MathUtils.smoothstep(phase,at-.14,at):1-THREE.MathUtils.smoothstep(phase,at,at+.18));
   const wrist=hand.getWorldQuaternion(new THREE.Quaternion());
   if(name==='cross'){
    const shoulder=arm.getWorldPosition(new THREE.Vector3()),fist=hand.getWorldPosition(new THREE.Vector3());
    const target=new THREE.Vector3(0,head.getWorldPosition(new THREE.Vector3()).y-.08,shoulder.z+fist.distanceTo(shoulder));
    const aim=new THREE.Quaternion().setFromUnitVectors(fist.sub(shoulder).normalize(),target.sub(shoulder).normalize());
    const envelope=phase<at?THREE.MathUtils.smoothstep(phase,at-.22,at):1-THREE.MathUtils.smoothstep(phase,at,at+.2);
    aim.slerp(new THREE.Quaternion(),1-envelope);
    const aimed=arm.getWorldQuaternion(new THREE.Quaternion()).premultiply(aim);
    arm.quaternion.copy(arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(aimed));actorRoot.updateMatrixWorld(true);
   }
   av.push(...arm.quaternion.toArray());
   const shoulder=arm.getWorldPosition(new THREE.Vector3()),joint=elbow.getWorldPosition(new THREE.Vector3()),fist=hand.getWorldPosition(new THREE.Vector3());
   const correction=new THREE.Quaternion().setFromUnitVectors(fist.sub(joint).normalize(),joint.clone().sub(shoulder).normalize());
   correction.slerp(new THREE.Quaternion(),1-weight);
   const world=elbow.getWorldQuaternion(new THREE.Quaternion()).premultiply(correction);
   elbow.quaternion.copy(elbow.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));actorRoot.updateMatrixWorld(true);
   hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wrist));
   ev.push(...elbow.quaternion.toArray());hv.push(...hand.quaternion.toArray());
  }
  poseMixer.stopAllAction();poseMixer.uncacheRoot(mainSkin);armTrack.values.set(av);elbowTrack.values.set(ev);handTrack.values.set(hv);
 }
 for(const {b,q,p}of rest){b.quaternion.copy(q);b.position.copy(p);}
 // Distribute the striking turn across hips and chest in the clip's own space.
 // The envelope is zero at both guard poses and peaks at the contact clock.
 for(const name of ['punch','cross','launch','roundhouse','frontKick']){
  const clip=clips[name],at=attackSpec[name].at;
  for(const [bone,angle] of [[hipTarget,.5],[spine,.35]]){
   const track=clip.tracks.find(t=>t.name===`.bones[${bone.name}].quaternion`);if(!track)continue;
   const axis=new THREE.Vector3(0,1,0).applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
   for(let i=0;i<track.times.length;i++){
    const phase=track.times[i]/clip.duration,wave=phase<at?THREE.MathUtils.smoothstep(phase,0,at):1-THREE.MathUtils.smoothstep(phase,at,.86);
    new THREE.Quaternion().fromArray(track.values,i*4).premultiply(new THREE.Quaternion().setFromAxisAngle(axis,(name==='punch'?-1:1)*angle*wave)).toArray(track.values,i*4);
   }
  }
 }
 // Finish the recorded kick at contact: straighten the knee without stretching
 // bones, then retain the recorded retraction and the returning raised guard.
 for(const name of ['roundhouse','frontKick']){
  const clip=clips[name],at=attackSpec[name].at;
  const thigh=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)==='rightupleg'),knee=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)==='rightleg'),foot=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)==='rightfoot');
  const track=clip.tracks.find(t=>t.name===`.bones[${knee.name}].quaternion`),values=[];
  const poseMixer=new THREE.AnimationMixer(mainSkin),a=poseMixer.clipAction(clip);a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.play();
  for(const t of track.times){
   poseMixer.setTime(t);actorRoot.updateMatrixWorld(true);
   const phase=t/clip.duration,weight=.96*(phase<at?THREE.MathUtils.smoothstep(phase,at-.2,at):1-THREE.MathUtils.smoothstep(phase,at+.08,at+.28));
   const hip=thigh.getWorldPosition(new THREE.Vector3()),joint=knee.getWorldPosition(new THREE.Vector3()),toe=foot.getWorldPosition(new THREE.Vector3());
   const correction=new THREE.Quaternion().setFromUnitVectors(toe.sub(joint).normalize(),joint.clone().sub(hip).normalize()).slerp(new THREE.Quaternion(),1-weight);
   const world=knee.getWorldQuaternion(new THREE.Quaternion()).premultiply(correction);
   knee.quaternion.copy(knee.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));values.push(...knee.quaternion.toArray());
  }
  poseMixer.stopAllAction();poseMixer.uncacheRoot(mainSkin);track.values.set(values);
 }
 for(const {b,q,p}of rest){b.quaternion.copy(q);b.position.copy(p);}
 // Exaggerate the captured spinal recoil, retaining its timing and direction.
 for(const track of clips.hit.tracks){
  if(!/Spine[12]?.*quaternion/.test(track.name))continue;
  const b=mainSkin.skeleton.bones.find(b=>track.name.includes('['+b.name+']'));if(!b)continue;
  for(let i=0;i<track.values.length;i+=4){const q=new THREE.Quaternion().fromArray(track.values,i);b.quaternion.clone().slerp(q,1.4).toArray(track.values,i);}
 }
 if(Object.keys(clips).length!==16)throw new Error('Missing clips: '+fighter.name);
 const build=chefBuild[fighter.id]||{width:1,head:1};
 const headBone=mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)==='head');
 if(headBone&&build.head!==1)headBone.scale.multiplyScalar(build.head);
 actorRoot.updateMatrixWorld(true);dressChef(actorRoot,mainSkin,fighter,build.head);
 // Equipment keeps the fitted hand socket but must not change body scale/floor.
 const chefTools=actorRoot.userData.chefTools.map(object=>({object,parent:object.parent}));
 for(const {object,parent}of chefTools)parent.remove(object);
 const mixer=new THREE.AnimationMixer(mainSkin);
 mixer.clipAction(clips.idle).play();mixer.update(.25);actorRoot.updateMatrixWorld(true);
 for(const mesh of skins)mesh.computeBoundingBox();
 const posed=new THREE.Box3();for(const mesh of skins)posed.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));const posedHeight=posed.max.y-posed.min.y;
 actorRoot.scale.multiplyScalar(1.88/posedHeight);actorRoot.scale.x*=build.width;actorRoot.scale.z*=build.width;actorRoot.updateMatrixWorld(true);
 for(const mesh of skins)mesh.computeBoundingBox();
 const bodyFloor=new THREE.Box3();for(const mesh of skins)bodyFloor.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));const floorY=-bodyFloor.min.y;
 actorRoot.position.y+=floorY;actorRoot.userData.floorY=actorRoot.position.y;
 for(const {object,parent}of chefTools)parent.add(object);
 mixer.stopAllAction();
 // Ronde A: contact corrections baked on each actual skeleton. The accepted
 // idle and jab remain read-only; live contact later adjusts ankles/root only.
 const joint=key=>mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===key);
 const world=b=>b.getWorldPosition(new THREE.Vector3());
 const turnBone=(b,from,to)=>{
  const q=b.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));
  b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));actorRoot.updateMatrixWorld(true);
 };
 const reach=(a,b,c,target,poleHint)=>{
  const A=world(a),B=world(b),C=world(c),l1=A.distanceTo(B),l2=B.distanceTo(C);
  const dir=target.clone().sub(A),d=THREE.MathUtils.clamp(dir.length(),Math.abs(l1-l2)+.001,(l1+l2)*.995);dir.normalize();
  let pole=poleHint?poleHint.clone().addScaledVector(dir,-poleHint.dot(dir)):B.clone().sub(A).addScaledVector(dir,-B.clone().sub(A).dot(dir));
  if(pole.length()<.001)pole.set(0,0,1).addScaledVector(dir,-dir.z);
  pole.normalize();const along=(l1*l1-l2*l2+d*d)/(2*d);
  const elbow=A.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  turnBone(a,B.sub(A),elbow.sub(A));
  turnBone(b,world(c).sub(world(b)),target.clone().sub(world(b)));
 };
 const bake=(name,base,duration,correct)=>{
  const source=base.clone(),pm=new THREE.AnimationMixer(mainSkin),pa=pm.clipAction(source);pa.setLoop(THREE.LoopOnce,1);pa.clampWhenFinished=true;pa.play();
  const times=[],data=source.tracks.map(()=>[]),n=Math.ceil(duration*60);
  for(let frame=0;frame<=n;frame++){
   const phase=frame/n;pm.setTime(Math.min(source.duration-.00001,phase*source.duration));actorRoot.updateMatrixWorld(true);correct(phase);
   times.push(phase*duration);
   source.tracks.forEach((track,k)=>{const b=mainSkin.skeleton.bones.find(b=>track.name.includes('['+b.name+']'));data[k].push(...(track.name.endsWith('.position')?b.position.toArray():b.quaternion.toArray()));});
  }
  pm.stopAllAction();pm.uncacheRoot(mainSkin);
  clips[name]=new THREE.AnimationClip(name,duration,source.tracks.map((t,k)=>t.name.endsWith('.position')?new THREE.VectorKeyframeTrack(t.name,times,data[k]):new THREE.QuaternionKeyframeTrack(t.name,times,data[k])));
  for(const {b,q,p}of rest){b.quaternion.copy(q);b.position.copy(p);}actorRoot.updateMatrixWorld(true);
 };
  // Turn a held tool (or both of Sam's cleavers) in the fist without moving
  // the socket or the arm.
  const aimTool=(name,desired)=>{
   const tools=actorRoot.userData.chefTools.filter(t=>t.name.startsWith(name));if(!tools.length)return;
   for(const tool of tools){
    const hand=tool.parent,base=hand.getWorldQuaternion(new THREE.Quaternion());
    const axis=new THREE.Vector3(0,1,0).applyQuaternion(tool.quaternion).applyQuaternion(base);
    hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(base.premultiply(new THREE.Quaternion().setFromUnitVectors(axis,desired.clone().normalize()))));
    actorRoot.updateMatrixWorld(true);
   }
  };
 const footVertices=skins.map(mesh=>({mesh,indices:Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>i).filter(i=>{let weight=0;for(let k=0;k<4;k++){const index=mesh.geometry.attributes.skinIndex.getComponent(i,k);if(/(foot|toe)/i.test(mesh.skeleton.bones[index]?.name||''))weight+=mesh.geometry.attributes.skinWeight.getComponent(i,k);}return weight>.5;})}));
 const footFloor=()=>{let low=Infinity;for(const {mesh,indices} of footVertices){mesh.skeleton.update();for(const index of indices){const v=new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,index);mesh.applyBoneTransform(index,v);v.applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);}}return low;};
 let referenceFloor;
 const ground=()=>{actorRoot.updateMatrixWorld(true);const floor=footFloor();if(Number.isFinite(floor)&&Number.isFinite(referenceFloor)){hipTarget.position.y+=(referenceFloor-floor)/(hipTarget.parent.getWorldScale(new THREE.Vector3()).y||1);actorRoot.updateMatrixWorld(true);}};
 const referenceMixer=new THREE.AnimationMixer(mainSkin);referenceMixer.clipAction(clips.idle).play();referenceMixer.setTime(0);actorRoot.updateMatrixWorld(true);
 referenceFloor=footFloor();
 const soles=['left','right'].map(side=>{
  const foot=joint(side+'foot'),toe=joint(side+'toebase'),p=world(foot),q=foot.getWorldQuaternion(new THREE.Quaternion());
  if(toe){const direction=world(toe).sub(p),flat=direction.clone().setY(0);q.premultiply(new THREE.Quaternion().setFromUnitVectors(direction.normalize(),flat.normalize()));}
  return {p,q};
 });
 const ankleY=Math.min(...soles.map(s=>s.p.y))-.035;
 for(const [k,sole]of soles.entries()){sole.p.y=ankleY;sole.p.z+=k===0?.13:-.13;}
 referenceMixer.stopAllAction();referenceMixer.uncacheRoot(mainSkin);
 const setFeet=(phase,hop=false,stride=.18)=>{
  ['left','right'].forEach((side,k)=>{
   const foot=joint(side+'foot'),target=soles[k].p.clone(),u=(phase+k*.5)%1;
   if(hop){target.z+=Math.sin(Math.PI*phase)*.08;target.y+=Math.sin(Math.PI*phase)*.15;}
   else {target.z+=u<.5?stride-4*stride*u:-stride+2*stride*THREE.MathUtils.smoothstep(u,.5,1);target.y+=u<.5?0:Math.sin((u-.5)*Math.PI*2)*.12;}
   reach(joint(side+'upleg'),joint(side+'leg'),foot,target);
   foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(soles[k].q));actorRoot.updateMatrixWorld(true);
  });
 };
 bake('walk',clips.idle,.72,p=>{setFeet(p);ground();});
 bake('dash',clips.idle,.72,p=>{setFeet(p,false,.245);ground();});
 bake('forward',clips.idle,.72,p=>{setFeet(p,false,.14);ground();});actorRoot.userData.forwardClip=clips.forward;delete clips.forward;
 const stepClips=[];
 for(const direction of [-1,1]){
  bake('step',clips.idle,.28,p=>{
   ['left','right'].forEach((side,k)=>{
    const u=(p+k*.5)%1,target=soles[k].p.clone(),foot=joint(side+'foot');
    target.x+=direction*(u<.5?.1375-.55*u:-.1375+.275*THREE.MathUtils.smoothstep(u,.5,1));
    target.y+=u<.5?0:Math.sin((u-.5)*Math.PI*2)*.09;
    reach(joint(side+'upleg'),joint(side+'leg'),foot,target);foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(soles[k].q));actorRoot.updateMatrixWorld(true);
   });ground();
  });stepClips.push(clips.step);
 }
 delete clips.step;actorRoot.userData.stepClips=stepClips;
 actorRoot.userData.walkSpeed=1;
 // Jump has an explicit take-off / flight / landing arc in the controller;
 // legs tuck in flight instead of playing a tiny retargeted idle-like hop.
 bake('jump',clips.idle,1.15,p=>setFeet(p,true));
 const crest=(p,at,width=.2)=>p<at?THREE.MathUtils.smoothstep(p,at-width,at):1-THREE.MathUtils.smoothstep(p,at+.07,at+width);
 for(const name of ['cross','launch','block','throw'])bake(name,clips[name],clips[name].duration,p=>{
  const weight=name==='block'?1:name==='throw'?(p<.38?THREE.MathUtils.smoothstep(p,0,.16):1-THREE.MathUtils.smoothstep(p,.38,.55)):crest(p,attackSpec[name].at,.28);
  if(name==='cross'){
   // More rear-side hip drive than the lead jab, shared across the chest.
   for(const [b,angle] of [[hipTarget,.22],[spine,.17]])turnBone(b,new THREE.Vector3(0,0,1).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())),new THREE.Vector3(0,0,1).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())).applyAxisAngle(new THREE.Vector3(0,1,0),angle*weight));
  }
  if(name==='cross'||name==='launch')for(const [k,side] of ['left','right'].entries()){const foot=joint(side+'foot');reach(joint(side+'upleg'),joint(side+'leg'),foot,soles[k].p.clone());foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(soles[k].q));actorRoot.updateMatrixWorld(true);}
  for(const side of name==='block'||name==='throw'?['left','right']:[name==='cross'?'right':'left']){
   const arm=joint(side+'arm'),elbow=joint(side+'forearm'),hand=joint(side+'hand'),shoulder=world(arm),fist=world(hand),headP=world(head);
   const length=shoulder.distanceTo(world(elbow))+world(elbow).distanceTo(fist);
   const target=name==='throw'?new THREE.Vector3(shoulder.x,headP.y-.28,shoulder.z+length*.94):name==='block'?new THREE.Vector3(headP.x+(side==='left'?.10:-.10),headP.y-(side==='left'?.16:.28),headP.z+.30):name==='cross'?new THREE.Vector3(shoulder.x,headP.y-.1,shoulder.z+length*1.04):new THREE.Vector3(shoulder.x,headP.y+.24,shoulder.z+.27);
   const wrist=hand.getWorldQuaternion(new THREE.Quaternion());
   reach(arm,elbow,hand,fist.lerp(target,weight));
   hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wrist));actorRoot.updateMatrixWorld(true);
  }
 });
 if(fighter.id==='smoke')bake('idle',clips.idle,clips.idle.duration,p=>{
  for(const side of ['left','right']){
   const shoulder=world(joint(side+'arm')),headP=world(head);
   reach(joint(side+'arm'),joint(side+'forearm'),joint(side+'hand'),new THREE.Vector3(shoulder.x+(side==='left'?.22:-.22),headP.y-.43,shoulder.z+.40));
  }
 });
 if(fighter.id==='taco')bake('idle',clips.idle,clips.idle.duration,p=>{
  const shoulder=world(joint('rightarm')),headP=world(head);
  reach(joint('rightarm'),joint('rightforearm'),joint('righthand'),new THREE.Vector3(shoulder.x-.30,headP.y-.42,shoulder.z+.40));
 });
 if(fighter.id==='ramen')bake('idle',clips.idle,clips.idle.duration,p=>{
  const hand=joint('righthand'),shoulder=world(joint('rightarm'));
  reach(joint('rightarm'),joint('rightforearm'),hand,shoulder.clone().add(new THREE.Vector3(-.10,.02,.22)));
  const tool=actorRoot.userData.chefTools[0];
  const localAxis=new THREE.Vector3(0,1,0).applyQuaternion(tool.quaternion);
  const axis=localAxis.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
  const desired=new THREE.Vector3(-.45,.78,.43).normalize();
  const q=hand.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(axis,desired));
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
 });
  // Rey round 2: one relaxed idle pass on every chef. The stance opens out of
  // the deep ready crouch (knees retain a slight bend), the pelvis rocks a few
  // degrees for weight shift, and both arms settle into natural low positions
  // instead of the shared stiff guard. The existing idle track is rebaked; no
  // clip is added and the attack/block/hit clips are untouched.
  bake('idle',clips.idle,clips.idle.duration,p=>{
   const sway=Math.sin(p*Math.PI*2);
   const feet=['left','right'].map(side=>world(joint(side+'foot')));
   // Rock the pelvis around the forward axis, countering at the chest so the
   // head stays level; this is the visible weight shift.
   const up=new THREE.Vector3(0,1,0);
   turnBone(hipTarget,up,up.clone().applyAxisAngle(new THREE.Vector3(0,0,1),sway*.018));
   turnBone(spine,up,up.clone().applyAxisAngle(new THREE.Vector3(0,0,1),-sway*.011));
   // Soft breathing bob through the chest, cancelled at the neck so the face
   // stays level. It reads as a slight bounce without moving the planted feet.
   const breathe=Math.sin(p*Math.PI*4);
   turnBone(spine,new THREE.Vector3(1,0,0),new THREE.Vector3(1,breathe*.007,0).normalize());
   turnBone(head,new THREE.Vector3(1,0,0),new THREE.Vector3(1,-breathe*.004,0).normalize());
   // Stand taller out of the captured crouch before the feet are re-solved:
   // the knees straighten onto the planted soles instead of staying folded.
   hipTarget.position.y+=.068/(hipTarget.parent.getWorldScale(new THREE.Vector3()).y||1);
   // Ease the captured hunch only part-way upright: full verticalisation
   // throws the head back (parent gate 15 Dec), so blend 35% toward vertical
   // and leave the neck/head track alone so the face stays level.
   const neckB=joint('neck')||head,hipP=hipTarget.getWorldPosition(new THREE.Vector3());
   const neckP=world(neckB),lean=neckP.clone().sub(hipP);
   turnBone(spine,lean,lean.clone().lerp(new THREE.Vector3(0,Math.max(.05,lean.y),0),.35));
   // A symmetric fighting stance on the floor: feet shoulder-width apart,
   // lead foot forward and rear foot back, knees tracking out over the toes.
   const floorY=Math.min(...feet.map(f=>f.y));
   ['left','right'].forEach((side,k)=>{
    const sign=k===0?1:-1,foot=joint(side+'foot');
    const target=new THREE.Vector3(hipP.x+sign*.115,floorY,hipP.z+(k===0?.115:-.10));
    reach(joint(side+'upleg'),joint(side+'leg'),foot,target,new THREE.Vector3(sign*.25,0,1));
    const q=new THREE.Quaternion().fromArray(actorRoot.userData.neutralSoles[k].rotation).premultiply(actorRoot.getWorldQuaternion(new THREE.Quaternion()));
    foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
    const toe=joint(side+'toebase');
    if(toe){
      const from=world(toe).sub(world(foot));from.y=0;
      if(from.lengthSq()>1e-6){
        const yaw=foot.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(from.normalize(),new THREE.Vector3(sign*.10,0,1).normalize()));
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(yaw));
      }
    }
    actorRoot.updateMatrixWorld(true);
   });
   const hip=hipTarget.getWorldPosition(new THREE.Vector3());
   // Round 3b: the weapon hand is carried at chest height, in front of the
   // body, so the tool silhouette clears the torso in the fight profile. The
   // empty hand keeps its relaxed waist-height swing.
   const arms={taco:{right:[-.22,.40,.24],left:[.20,.16,.20]},ramen:{right:[-.22,.40,.24],left:[.20,.16,.20]},kebab:{right:[-.22,.40,.24],left:[.20,.16,.20]},dessert:{right:[-.25,.22,.16],left:[.17,.24,.22]},sashimi:{right:[-.22,.40,.24],left:[.20,.16,.20]},smoke:{right:[-.30,.30,.28],left:[.32,.18,.14]}}[fighter.id];
   for(const [side,offset] of Object.entries(arms))reach(joint(side+'arm'),joint(side+'forearm'),joint(side+'hand'),hip.clone().add(new THREE.Vector3(...offset)));
   // Casual carrying angles. Ramen's bowl leads forward and slightly down
   // (never near the head); Kebab holds a stick; Taco's turner rests
   // diagonally; Sam's cleavers angle up and out.
   aimTool('Ramen',new THREE.Vector3(-.10,-.28,.95));
   aimTool('Kebab',new THREE.Vector3(0,.52,.85));
   aimTool('Taco',new THREE.Vector3(.05,.62,.78));
   aimTool('Sashimi',new THREE.Vector3(0,-.30,.95));
   aimTool('Sam Right',new THREE.Vector3(-.48,.60,.60));
   // Left cleaver sits a little lower and less forward than the right so
   // both blades separate in profile without a contorted stagger.
   aimTool('Sam Left',new THREE.Vector3(.36,.52,.72));
  });
  // Ramen's ladle also stays out of his face while he strikes: the attacking
  // arm keeps its animation and only the wrist turns the bowl away from the head.
  if(fighter.id==='ramen')for(const name of ['punch','cross','launch']){
   bake(name,clips[name],clips[name].duration,p=>{
    const headP=world(head),hand=joint('righthand'),handP=world(hand);
    const near=handP.distanceTo(headP)<.60;
    if(near){const away=handP.clone().sub(headP);away.y=0;away.normalize();reach(joint('rightarm'),joint('rightforearm'),hand,handP.clone().addScaledVector(away,.06).add(new THREE.Vector3(0,-.16,.03)));}
    const aimed=world(hand);
    const desired=near?aimed.clone().sub(headP).setY(Math.min(aimed.y-headP.y,-.10)).normalize():new THREE.Vector3(-.18,-.60,.78);
    aimTool('Ramen',desired);
   });
  }
 const rig={root:actorRoot,skin:mainSkin,clips,mixer,bones:25,fighter,retargetMap:nameMap};
 actorRoot.visible=false;return rig;
}
// Finish contact on the actual displayed pose, after every controller/mixer update.
// Keep accepted idle/jab tracks intact; ankles and root only close floor contact.
const liveContacts=new WeakMap(),liveContactShadows=[];
function plantLiveFeet(root,name){
 let data=liveContacts.get(root);
 if(!data){
  root.updateMatrixWorld(true);
  const feet=['left','right'].map(side=>{let bone;root.traverse(o=>{if(o.isBone&&skeletonKey(o.name)===side+'foot')bone=o;});return bone;});
  const surfaces=[];root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;const g=mesh.geometry;
   const indices=[[],[]];for(let i=0;i<g.attributes.position.count;i++)for(let side=0;side<2;side++){let weight=0;for(let k=0;k<4;k++){const b=mesh.skeleton.bones[g.attributes.skinIndex.getComponent(i,k)];if(b&&new RegExp('^'+['left','right'][side]+'(foot|toebase)$').test(skeletonKey(b.name)))weight+=g.attributes.skinWeight.getComponent(i,k);}if(weight>.5)indices[side].push(i);}
   // Keep the lowest surface vertex in each small sole cell. This preserves
   // the sole outline without skinning the entire boot at every render.
   for(let side=0;side<2;side++){
    const cells=new Map(),v=new THREE.Vector3();mesh.skeleton.update();
    for(const i of indices[side]){v.fromBufferAttribute(g.attributes.position,i);mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);const key=Math.round(v.x/.025)+','+Math.round(v.z/.025),old=cells.get(key);if(!old||v.y<old.y)cells.set(key,{i,y:v.y});}
    indices[side]=[...cells.values()].map(v=>v.i);
   }
   surfaces.push({mesh,indices});});
  const shadows=feet.map(()=>{const shadow=new THREE.Mesh(new THREE.CircleGeometry(.22,32),new THREE.MeshBasicMaterial({color:'#111326',transparent:true,opacity:.76,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));shadow.rotation.x=-Math.PI/2;shadow.scale.y=.8;scene.add(shadow);liveContactShadows.push(shadow);return shadow;});
  data={feet,surfaces,shadows};liveContacts.set(root,data);
 }
 const airborne=name==='jump'||name==='ko'||reactions.some(r=>r.root===root&&['launcher','slam'].includes(r.kind));
 for(const shadow of data.shadows)shadow.visible=false;
 if(!root.visible||!root.userData.neutralSoles)return;
 root.updateMatrixWorld(true);
 const standing=['idle','block','victory'].includes(name);
 const heights=data.feet.map(b=>b.getWorldPosition(new THREE.Vector3()).y),low=Math.min(...heights);
 for(let k=0;k<2;k++)if(!['roundhouse','frontKick','ult'].includes(name)||heights[k]<low+.10){
  const foot=data.feet[k],q=new THREE.Quaternion().fromArray(root.userData.neutralSoles[k].rotation).premultiply(root.getWorldQuaternion(new THREE.Quaternion()));
  foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
  const toe=foot.children.find(b=>b.isBone&&skeletonKey(b.name).endsWith('toebase'));if(toe&&root.userData.neutralSoles[k].toe)toe.quaternion.fromArray(root.userData.neutralSoles[k].toe);
 }
 root.updateMatrixWorld(true);
 // Relax airborne ankles too, without cancelling the body's launch/knockdown arc.
 if(airborne)return;
 const measure=()=>{const minima=[Infinity,Infinity],v=new THREE.Vector3();
  for(const {mesh,indices}of data.surfaces){mesh.skeleton.update();for(let k=0;k<2;k++)for(const i of indices[k]){v.fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,v).applyMatrix4(mesh.matrixWorld);minima[k]=Math.min(minima[k],v.y);}}return minima;};
 let minima=measure();
 if(standing&&Math.min(...minima)<.05){
  const bottom=Math.min(...minima);
  for(let k=0;k<2;k++){
   if(minima[k]-bottom<.002)continue;
   const foot=data.feet[k],knee=foot.parent,hip=knee.parent;
   const A=hip.getWorldPosition(new THREE.Vector3()),B=knee.getWorldPosition(new THREE.Vector3()),C=foot.getWorldPosition(new THREE.Vector3()),target=C.clone();
   target.y-=minima[k]-bottom;
   const ankleRotation=foot.getWorldQuaternion(new THREE.Quaternion());
   const l1=A.distanceTo(B),l2=B.distanceTo(C),dir=target.clone().sub(A),d=THREE.MathUtils.clamp(dir.length(),Math.abs(l1-l2)+.001,l1+l2-.001);dir.normalize();
   const pole=B.clone().sub(A).addScaledVector(dir,-B.clone().sub(A).dot(dir)).normalize();
   const along=(l1*l1-l2*l2+d*d)/(2*d),joint=A.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   const turn=(bone,from,to)=>{const q=bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));root.updateMatrixWorld(true);};
   turn(hip,B.clone().sub(A),joint.sub(A));turn(knee,foot.getWorldPosition(new THREE.Vector3()).sub(knee.getWorldPosition(new THREE.Vector3())),target.sub(knee.getWorldPosition(new THREE.Vector3())));
   foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(ankleRotation));root.updateMatrixWorld(true);
  }
  minima=measure();
 }
 const correction=.006-Math.min(...minima);if(!Number.isFinite(correction))return;
 root.position.y+=correction;root.updateMatrixWorld(true);
 for(let k=0;k<2;k++){const p=data.feet[k].getWorldPosition(new THREE.Vector3()),gap=minima[k]+correction;const shadow=data.shadows[k];shadow.visible=false;shadow.position.set(p.x,.016,p.z);}
 readOnlyState.liveGrounding??={};readOnlyState.liveGrounding[root===actorRoot?'p1':'p2']={animation:name,soleHeights:minima.map(y=>y+correction),correction};
}
async function loadEverything(){
 try{
  audioPrepared=prepareAudio().then(()=>{if(soundEnabled&&!music)turnSoundOn();}).catch(error=>{console.warn('Audio preparation deferred',error);return null;});
  const activeRoster=lab?[roster[4]]:roster;
  const modelJobs=activeRoster.map(f=>loader.loadAsync('assets/models/'+f.file+'.glb'));
  const riggedJobs=activeRoster.map(f=>fbxLoader.loadAsync('assets/models/rigged/'+f.rig+'.fbx'));
  const actionJobs=Promise.all(Object.entries(actionFiles).map(async([key,file])=>{
    const root=await fbxLoader.loadAsync('assets/models/animations/'+file+'.fbx');root.updateMatrixWorld(true);
    const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});root.skeleton=new THREE.Skeleton(bones);return[key,{root,skeleton:root.skeleton}];
  }));
  const jobs=activeRoster.map(async(f,i)=>{
    const model=await modelJobs[i];
    modelPortraits[i]=renderStaticPortrait(model.scene,f);
    readOnlyState.modelsReady+=1;updateLoadingGate();
    if(readOnlyState.modelsReady===1){readOnlyState.firstModelVisibleMs=Math.round(performance.now()-titleShownAt);modeButtons.forEach(button=>{button.disabled=false;});}
    if(screen==='select')makeCards();
    const [loadedFbx,riggedSource]=await Promise.all([actionJobs,riggedJobs[i]]);
    const rig=buildRig(model,loadedFbx,f,riggedSource);
    const slot=lab?0:i;rigs[slot]=rig;console.info('Rig ready',f.name);
    readOnlyState.fightersReady+=1;readOnlyState.loadedAnimations=Object.keys(actionFiles);readOnlyState.boneCount=25;updateLoadingGate();
    if(readOnlyState.fightersReady===1){
      readOnlyState.firstFighterReadyMs=Math.round(performance.now()-titleShownAt);
    }
    rig.mixer.addEventListener('finished',({action:done})=>{if(rig.mixer===mixer&&done===activeAction){if(readOnlyState.phase==='ko'){koHold=lab?.9:0;playSound('fall');return;}readOnlyState.clipFinished=true;}});
    if(pendingMatch&&selected.every(fighter=>rigs[roster.indexOf(fighter)])){pendingMatch=false;startMatch();}
    await new Promise(requestAnimationFrame);
  });
  await Promise.all(jobs);
  await audioPrepared;

  readOnlyState.loaded=true;
  readOnlyState.roster=rigs.filter(Boolean).map(r=>({id:r.fighter.id,bones:r.bones,clips:Object.keys(r.clips).length,chef:r.root.userData.chef}));
  if(lab){usePlayer(rigs[0]);readOnlyState.phase='play';screen='fight';actorRoot.position.x=0;ultimateSequence=[{name:'launch',seconds:.5},{name:'cross',seconds:.55},{name:'roundhouse',seconds:.65},{name:'ult',seconds:.95}];document.querySelector('#menu').hidden=true;}
  else if(['loading','title','select'].includes(screen)){
   usePlayer(rigs[0]);
   if(screen==='select'){readOnlyState.phase='menu';makeCards();}
   else{makeCards();if(screen==='loading'||screen==='title')showTitle();}
  }
  if(lab||['title','select'].includes(screen))playAnimation('idle',true);updateMeter();
 }catch(e){console.error('Game loading error',e);loadingGate.textContent='FIGHTER LOAD ERROR · CHECK NETWORK';statusLabel.textContent='LOAD ERROR · CHECK NETWORK';statusLabel.classList.add('show');readOnlyState.phase='error';}
}
function updateLoadingGate(){
 const message=`LOADING FIGHTERS… ${readOnlyState.modelsReady}/${roster.length}`;
 loadingGate.textContent=message;
 loadingGate.hidden=loadProgress.hidden=readOnlyState.modelsReady===roster.length;
 loadProgressFill.style.width=`${Math.round(readOnlyState.modelsReady/roster.length*100)}%`;
 loadProgress.setAttribute('aria-valuenow',String(readOnlyState.modelsReady));
 const placeholder=document.querySelector('#fighter-cards [data-loading-placeholder]');
 if(placeholder)placeholder.textContent=message;
 if(screen==='select'&&readOnlyState.modelsReady>0)makeCards();
}
function renderStaticPortrait(sourceRoot,fighter){
 const portraitScene=new THREE.Scene();portraitScene.background=new THREE.Color('#484458');
 portraitScene.add(new THREE.HemisphereLight('#fff1d1','#9692ab',1.8));const light=new THREE.DirectionalLight('#fff3df',2.6);light.position.set(-2,3,4);portraitScene.add(light);
 const clone=SkeletonUtils.clone(sourceRoot);clone.visible=true;clone.rotation.set(0,0,0);
 // Cloned skins retain stale pose bounds until their bone matrices are updated.
 clone.updateMatrixWorld(true);clone.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});
 const bounds=new THREE.Box3().setFromObject(clone),height=Math.max(.01,bounds.max.y-bounds.min.y);clone.scale.multiplyScalar(1.88/height);const portraitWidth=(chefBuild[fighter.id]||{width:1}).width;clone.scale.x*=portraitWidth;clone.scale.z*=portraitWidth;clone.updateMatrixWorld(true);
 const fitted=new THREE.Box3().setFromObject(clone),center=fitted.getCenter(new THREE.Vector3());
 clone.position.add(new THREE.Vector3(-center.x,-fitted.min.y,-center.z));portraitScene.add(clone);
 const skins=[];clone.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});
 const skin=skins.reduce((a,b)=>!a||b.geometry.attributes.position.count>a.geometry.attributes.position.count?b:a,null);
 const portraitBuild=chefBuild[fighter.id]||{width:1,head:1};
 if(portraitBuild.head!==1)clone.traverse(o=>{if(o.isBone&&skeletonKey(o.name)==='head')o.scale.multiplyScalar(portraitBuild.head);});
 dressChef(clone,skin,fighter,portraitBuild.head);
 // Present the carried tools beside the torso instead of cropping them below
 // a headshot. These arm turns belong only to the static select portrait.
 const portraitBone=suffix=>{let found;clone.traverse(o=>{if(o.isBone&&o.name.endsWith(suffix))found=o;});return found;};
 const aimBone=(joint,child,direction)=>{
  clone.updateMatrixWorld(true);
  const from=child.getWorldPosition(new THREE.Vector3()).sub(joint.getWorldPosition(new THREE.Vector3())).normalize();
  const world=joint.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(from,direction.clone().normalize()));
  joint.quaternion.copy(joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  clone.updateMatrixWorld(true);
 };
 for(const side of ['Right','Left']){
  const arm=portraitBone(side+'Arm'),forearm=portraitBone(side+'ForeArm'),hand=portraitBone(side+'Hand'),sign=side==='Right'?-1:1;
  if(!arm||!forearm||!hand)continue;
  aimBone(arm,forearm,new THREE.Vector3(sign*.8,-.6,0));
  aimBone(forearm,hand,new THREE.Vector3(sign*.15,.9,.4));
 }
 clone.rotation.y=-.20;clone.updateMatrixWorld(true);
 // Turn each wrist so the tool's long axis is upright and its blade faces
 // the viewer; keep the grip attached to the palm.
 for(const tool of clone.userData.chefTools){
  const hand=tool.parent,world=new THREE.Quaternion().setFromEuler(new THREE.Euler(.10,0,tool.name.startsWith('Sam Left')?.25:-.18));
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world).multiply(tool.quaternion.clone().invert()));
  clone.updateMatrixWorld(true);
 }
 const cam=new THREE.PerspectiveCamera(32,1,.1,20);cam.position.set(0,1.45,3.45);cam.lookAt(0,1.36,0);
 const shadows=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;renderer.setSize(220,220,false);renderer.render(portraitScene,cam);
 const image=canvas.toDataURL('image/png');resize();renderer.shadowMap.enabled=shadows;portraitScene.clear();return image;
}
function usePlayer(rig){actorRoot=rig.root;mixer=rig.mixer;clips=rig.clips;actorRoot.visible=true;actorRoot.rotation.y=Math.PI/2;activeAction=null;}
loadEverything();

const fxCanvas=document.createElement('canvas');fxCanvas.id='combat-fx';
fxCanvas.setAttribute('aria-hidden','true');document.querySelector('#stage').append(fxCanvas);
const fx=fxCanvas.getContext('2d'),bursts=[];
function spawnBurst(point,ultimate) {
 bursts.push({point:point.clone(),limb:attackSpec[running]?.limb,age:0,ultimate,fresh:true,owner:actorRoot,fighter:selected[0]});
 if(ultimate)document.querySelector('#impact-flash').style.opacity=lab?'.8':'.08';
 readOnlyState.burst={ult:ultimate,kind:ultimate?'weapon-trail':'wind',point:point.toArray(),opacity:ultimate?1:.32,width:ultimate?1.1:.36,lifetime:ultimate?1.1:.16};
}
function screenPoint(point) {
 const v=point.clone().project(camera);return {x:(v.x+1)*fxCanvas.width/2,y:(1-v.y)*fxCanvas.height/2};
}
function updateBursts(dt) {
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(fxCanvas.width!==w||fxCanvas.height!==h){fxCanvas.width=w;fxCanvas.height=h;}
 fx.clearRect(0,0,w,h);
 const unit=h/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.max(1,Math.abs(camera.position.z)));
 if(!lab&&screen==='fight')for(const [root,held]of [[actorRoot,guardHeld],[opponent.root,opponent.guard]]){
  if(!held)continue;
  const p=screenPoint(new THREE.Vector3(root.position.x,1.35,root.position.z+.12));
  fx.save();fx.translate(p.x,p.y);fx.strokeStyle='#9beaff';fx.fillStyle='#68cbff28';fx.lineWidth=4;
  fx.beginPath();fx.moveTo(-unit*.23,-unit*.24);fx.lineTo(unit*.23,-unit*.24);fx.lineTo(unit*.21,unit*.12);fx.lineTo(0,unit*.30);fx.lineTo(-unit*.21,unit*.12);fx.closePath();fx.fill();fx.stroke();
  fx.font='900 '+Math.max(20,unit*.14)+'px sans-serif';fx.textAlign='center';fx.fillStyle='#d5f7ff';fx.strokeStyle='#101b32';fx.lineWidth=4;fx.strokeText('BLOCK',0,-unit*.32);fx.fillText('BLOCK',0,-unit*.32);fx.restore();
 }
 for(let i=bursts.length-1;i>=0;i--) {
  const b=bursts[i];if(b.fresh)b.fresh=false;else b.age+=b.contact?Math.min(dt,.08):dt;
  const life=b.ultimate?1.1:b.contact?.65:.16;if(b.age>life){bursts.splice(i,1);continue;}
  if(!b.ultimate&&!b.contact&&b.limb){b.owner.updateMatrixWorld(true);findBone(b.owner,b.limb)?.getWorldPosition(b.point);}
  if(b.ultimate){const source=ultimateEmitter(b.owner,b.fighter);b.point.copy(source.point);b.source=source;b.trail??=[];b.trail.push(source.point.clone());if(b.trail.length>9)b.trail.shift();readOnlyState.ultimateOrigin={chef:b.fighter.id,part:source.name,point:source.point.toArray(),samples:b.trail.length};}
  const p=screenPoint(b.point),q=b.contact?Math.min(1,(life-b.age)/.25):1-b.age/life;
  fx.save();fx.translate(p.x,p.y);
  if(b.blood){fx.globalAlpha=q;for(let j=0;j<9;j++){const a=j*2.399,travel=unit*(.025+b.age*.25)*(1+j%3*.25);fx.fillStyle=j%2?'#a63143':'#692737';fx.beginPath();fx.ellipse(Math.cos(a)*travel,Math.sin(a)*travel+b.age*b.age*unit*.16,Math.max(1.4,unit*.014*q),Math.max(1,unit*.009*q),a,0,Math.PI*2);fx.fill();}}
  else if(b.block){fx.strokeStyle=`rgba(125,220,255,${q})`;fx.lineWidth=3;fx.beginPath();fx.arc(0,0,unit*.2,0,Math.PI*2);fx.stroke();}
  else if(!b.ultimate&&!b.contact) {
   // Two narrow, low-opacity curves, <=.36 world units wide vs a 1.78m cook.
   fx.strokeStyle=`rgba(225,235,235,${.32*q})`;fx.lineWidth=1.3;

   for(let j=0;j<2;j++){fx.beginPath();fx.ellipse(0,j*unit*.025,unit*.18,unit*.065,-facing*.5,Math.PI*.15,Math.PI*1.15);fx.stroke();}
  } else if(b.ultimate) {drawUltimateFX(fx,b,unit,q,w,h,p);}
  fx.restore();
 }
 if(ultimateStage>=0||bursts.some(b=>b.ultimate)){fx.fillStyle='#050504';fx.fillRect(0,0,w,h*.065);fx.fillRect(0,h*.935,w,h*.065);}
 const flash=document.querySelector('#impact-flash');flashRemaining=Math.max(0,flashRemaining-dt);if(flashRemaining===0&&!bursts.some(b=>b.ultimate&&b.age===0))flash.style.opacity='0';
 readOnlyState.burstVisible=bursts.length>0;readOnlyState.ultimateBurstVisible=bursts.some(b=>b.ultimate);readOnlyState.fireVisible=false;
 readOnlyState.finisherEffects=readOnlyState.ultimateBurstVisible?['weapon-trail','impact-sparks','banner','crowd','letterbox']:[];
}
// The simulation runs on elapsed wall time independently of expensive software rendering.
// Input and recovery cannot accrue a renderer-dependent backlog.
function updateSimulation(delta) {
 if(!mixer || document.hidden || paused)return;
 for(const root of [actorRoot,opponent?.root].filter(Boolean))if(!reactions.some(r=>r.root===root))root.rotation.x=0;
 if(!lab&&screen==='intro'){
  mixer.update(delta);opponent.mixer.update(delta);
  // Count only after this number has actually been drawn. Slow first frames
  // cannot spend the whole introduction while the arena is still unseen.
  if(readOnlyState.introRenderedCount===readOnlyState.countdown)introRemaining-=delta;
  if(introRemaining<=0){
   if(readOnlyState.countdown>1){readOnlyState.countdown--;introRemaining=1;announce('ROUND '+Math.min(3,roundWins.p1+roundWins.p2+1)+' · '+readOnlyState.countdown,1200,false);}
   else{screen='fight';readOnlyState.screen=screen;announce('FIGHT!',1000);simulationWall=performance.now();}
  }return;
 }
 if(!lab&&screen==='finish'){mixer.update(delta);opponent.mixer.update(delta);finishRemaining-=delta;if(finishRemaining<=0&&finishFrames>=3)endRound();return;}
 if(!lab&&screen!=='fight'){if(['title','select'].includes(screen)){if(screen==='select')for(const rig of menuLineup)rig.mixer.update(Math.min(delta,.05));readOnlyState.menuAnimationTime=(readOnlyState.menuAnimationTime||0)+delta;return;}mixer.update(Math.min(delta,.05));if(screen==='title'||screen==='select')readOnlyState.menuAnimationTime=activeAction?.time||0;if((screen==='result'||screen==='title'||screen==='select')&&opponent)opponent.mixer.update(Math.min(delta,.05));return;}
 if(!lab&&roundEnded)return;
    if (koHold > 0) { koHold -= delta; if (koHold <= 0) { currentHealth = 100; playerHealth.style.width = '100%'; readOnlyState.phase = 'play'; playAnimation('idle', true); announce('STANCE RESET'); } }
    let simDelta=0;
    let remaining=delta;
    for(;remaining>0;) {
      const wallStep=Math.min(1/120,remaining);remaining-=wallStep;
      const step=wallStep*(slowRemaining>0?.35:1);
      readOnlyState.simulationScale=slowRemaining>0?.35:1;
      if(stopRemaining>0) {
        recordStop(step);stopRemaining=Math.max(0,stopRemaining-wallStep);continue;
      }
      slowRemaining=Math.max(0,slowRemaining-wallStep);
      simDelta+=step;gameTime+=step;
      readOnlyState.clipFinished=false;
      mixer.update(step);animationTime+=step;
      if(!running && (readOnlyState.currentAnimation==='idle'||readOnlyState.currentAnimation==='block')){
       const bob=0;actorRoot.position.y=(actorRoot.userData.floorY||0)+bob;
       readOnlyState.idleBobAmplitude=0;readOnlyState.idleBob=Number(bob.toFixed(4));
      }else if(actorRoot.userData.floorY!==undefined)actorRoot.position.y=actorRoot.userData.floorY;
      if(running==='jump'){const p=activeAction.time/clips.jump.duration;actorRoot.position.y+=(p>.14&&p<.86?Math.sin((p-.14)/.72*Math.PI)*.72:0);}
      if(walkDirection&&!guardHeld&&!running){
       stepDistance+=Math.abs(step*(selected[0]?.speed||1));
       if(stepDistance-lastStepAt>.62){lastStepAt=stepDistance;readOnlyState.walkSteps=(readOnlyState.walkSteps||0)+1;readOnlyState.lastStepAt=gameTime;footstep();}
      }
      if(!lab)updateOpponent(step);updateReactions(step);
      if(running && !impacted && attackSpec[running] && activeAction.time/activeAction.getClip().duration>=attackSpec[running].at) {impacted=true;impact();}
      if(running && readOnlyState.clipFinished) {completeAction();}
    }
    for (const clip of Object.values(clips)) { const old = mixer.existingAction(clip); if (old && old !== activeAction && old.getEffectiveWeight() < .001) old.stop(); }
    // A charged ULT stays latched until use, including on slow renderers.
    if(performance.now()>readoutUntil)document.querySelector('#combat-readout').textContent='';
    if(combo && !ready && ultimateStage<0 && gameTime-lastImpact>1.6) combo=0;
    updateMeter();
    readOnlyState.animationTime = Number((activeAction ? activeAction.time : 0).toFixed(3));
    readOnlyState.animationDuration = activeAction ? activeAction.getClip().duration : 0;
    readOnlyState.renderFrames = renderer.info.render.frame;
    readOnlyState.triangles = renderer.info.render.triangles;
    if (walkDirection && readOnlyState.phase === 'play' && !guardHeld && ['walk', 'idle'].includes(readOnlyState.currentAnimation)) {
      actorRoot.position.x = THREE.MathUtils.clamp(actorRoot.position.x + walkDirection * simDelta * (lab?1.38:selected[0].speed*1.28), -arenaLimit, arenaLimit);
      if (readOnlyState.currentAnimation !== 'walk') playAnimation('walk', true);
      activeAction.setEffectiveTimeScale((walkDirection===-facing?-1:1)*(lab?1.38:selected[0].speed*1.28)/(actorRoot.userData.walkSpeed||1));
    }
    const desiredFacing=lab?walkDirection:Math.sign(opponent.root.position.x-actorRoot.position.x)||facing;
    if(desiredFacing && facing!==desiredFacing){facing=desiredFacing;turnFrom=actorRoot.rotation.y;turnElapsed=0;}
    turnElapsed=Math.min(.13,turnElapsed+simDelta);
    actorRoot.rotation.y=THREE.MathUtils.lerp(turnFrom,facing*Math.PI/2,turnElapsed/.13);
    contactShadow.position.x = actorRoot.position.x;
    readOnlyState.position = { x: Number(actorRoot.position.x.toFixed(3)), z: Number(actorRoot.position.z.toFixed(3)) };
    if (inspectRig) {
      const poses = {};
      actorRoot.updateMatrixWorld(true);
      actorRoot.traverse(bone => { if (bone.isBone) poses[bone.name] = bone.getWorldPosition(new THREE.Vector3()).toArray(); });
      readOnlyState.bones = poses;
      const measures=[];
      for(const root of [actorRoot,...(!lab&&opponent?[opponent.root]:[])]){
       root.updateMatrixWorld(true);const points=[];root.traverse(o=>{if(o.isBone)points.push(o.getWorldPosition(new THREE.Vector3()));});
       const head=findBone(root,'Head'),headP=head?.getWorldPosition(new THREE.Vector3());
       const projected=points.map(p=>p.clone().project(camera).y),top=Math.max(...projected),bottom=Math.min(...projected);
       measures.push({name:root===actorRoot?selected[0].id:selected[1].id,boneHeightPixels:(top-bottom)*canvas.clientHeight/2,headY:headP?.y,root:root.position.toArray()});
      }readOnlyState.measurements=measures;

    }
    if(!lab){
     const dx=opponent.root.position.x-actorRoot.position.x;if(Math.abs(dx)<contactDistance){const shift=(contactDistance-Math.abs(dx))*.5*(Math.sign(dx)||1);actorRoot.position.x-=shift;opponent.root.position.x+=shift;}
     actorRoot.position.x=THREE.MathUtils.clamp(actorRoot.position.x,-arenaLimit,arenaLimit);opponent.root.position.x=THREE.MathUtils.clamp(opponent.root.position.x,-arenaLimit,arenaLimit);
     stateTimer=Math.max(0,stateTimer-delta);timerLabel.textContent=String(Math.ceil(stateTimer)).padStart(2,'0');
     readOnlyState.opponent={name:selected[1].name,x:opponent.root.position.x,z:opponent.root.position.z,guard:opponent.guard,animation:opponent.name,time:opponent.active.time,hp:enemyHealth,synergy:opponent.synergy,combo:opponent.combo,ultReady:opponent.synergy>=100||opponent.combo>=10};
     readOnlyState.mode=mode;readOnlyState.screen=screen;
     document.querySelector('#p2-meter').textContent=`P2 SYNERGY ${Math.round(opponent.synergy)}% · COMBO x${opponent.combo} · ${opponent.synergy>=100||opponent.combo>=10?'ULT READY':'ULT LOCKED'}`;
     if((currentHealth<=0||enemyHealth<=0||stateTimer<=0)&&ultimateStage<0&&opponent.stage<0){screen='finish';depthRail.hidden=true;readOnlyState.screen=screen;finishFrames=0;finishRemaining=4.2;releaseControls();announce(stateTimer<=0?'TIME UP':'K.O.',4100);record('round','ko');triggerCrowdReaction('ko');const loser=currentHealth<=0?actorRoot:opponent.root;bursts.length=0;const point=new THREE.Vector3(loser.position.x,.3,loser.position.z);bursts.push({point,age:0,fresh:true,contact:true,knockout:true,owner:loser,fighter:loser===actorRoot?selected[0]:selected[1]});playSound('punch');playSound('fall');if(currentHealth<=0)playAnimation('ko');if(enemyHealth<=0)opponent.play('ko');}
    }
    readOnlyState.playerHealth = currentHealth; readOnlyState.rivalHealth = enemyHealth;
}
let paused=false;
function togglePause(){
 const dialog=document.querySelector('#pause-dialog');
 if(paused){dialog.close();return;}
 if(!['fight','intro'].includes(screen))return;
 releaseControls();paused=true;readOnlyState.paused=true;dialog.showModal();
}
const padInput=createGamepadInput({
 fight:()=>screen==='fight'&&!paused,
 move:(slot,direction)=>{if(slot===0)walkDirection=direction;else if(mode==='local'&&opponent)opponent.move=direction;},
 guard:(slot,on)=>{if(slot===0){if(on===guardHeld)return;doGuard(on);}else if(mode==='local'&&opponent){if(opponent.guard===on)return;opponent.guard=on;if(!opponent.attacking)opponent.play(on?'block':'idle',true);}},
 attack:(slot,name)=>{unlockAudio();if(slot===0)action(name);else if(mode==='local')opponent?.action(name);},
 pause:togglePause,
 back:()=>{const dialogs=[...document.querySelectorAll('dialog[open]')];if(dialogs.length)dialogs.at(-1).close();else if(screen==='fight')togglePause();else showTitle();},
 changed:id=>{document.body.classList.add('using-gamepad');readOnlyState.inputDevice='gamepad';readOnlyState.gamepad=id;},
 disconnected:()=>{releaseControls();togglePauseIfPlaying();}
});
function togglePauseIfPlaying(){if(!paused&&['fight','intro'].includes(screen))togglePause();}
for(const event of ['keydown','pointerdown'])document.addEventListener(event,()=>{document.body.classList.remove('using-gamepad');readOnlyState.inputDevice='keyboard';});
document.querySelector('#pause-dialog').addEventListener('close',()=>{paused=false;readOnlyState.paused=false;releaseControls();simulationWall=performance.now();});
document.querySelector('#resume-game').addEventListener('click',()=>document.querySelector('#pause-dialog').close());
document.querySelector('#pause-menu').addEventListener('click',()=>{document.querySelector('#pause-dialog').close();showTitle();});
let simulationWall=performance.now();
function advanceSimulation() {
 const now=performance.now(),dt=(now-simulationWall)/1000;
 simulationWall=now;
 updateSimulation(dt);
}
// Keep elapsed time even when a slow render delays a timer. Flush the old action
// before an input restart so pre-press time is never applied to the new clip.
setInterval(()=>{advanceSimulation();if(!document.hidden)padInput.poll();},1000/120);
const fpsWindow = [];let labRenderAge=1;
function animate() {
  requestAnimationFrame(animate);
  if(statusDeadline&&performance.now()>=statusDeadline)hideAnnouncement();
  const rawDelta = clock.getDelta();
  const delta = document.hidden ? 0 : Math.min(rawDelta, .5);
  updateMarketAtmosphere(performance.now()/1000,screen==='result');
  readOnlyState.crowdCheering=marketMoodState().crowdCheering;
  if (mixer) {
    tempVector.set(actorRoot.position.x * .17, 1.04, 0);
    tempVector.x = actorRoot.position.x * (canvas.clientHeight > canvas.clientWidth ? 1 : .65);
    camera.position.y += ((canvas.clientHeight > canvas.clientWidth ? 2.25 : 2.15) - camera.position.y) * (1 - Math.exp(-delta * 2));
    if(!lab&&opponent)tempVector.x=(actorRoot.position.x+opponent.root.position.x)/2;
    camera.position.x += (tempVector.x - camera.position.x) * (1 - Math.exp(-delta * 2.1));
    const separation=!lab&&opponent?Math.abs(actorRoot.position.x-opponent.root.position.x):0;
    const portrait=canvas.clientHeight>canvas.clientWidth;
    const portraitDistance=Math.max(5.5,(separation*.5+.55)/(Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))*camera.aspect));
    const finishDistance=Math.max(portrait?portraitDistance:5.3,(separation/2+1.65)/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect)*1.12);
    const targetDistance = !lab&&screen==='finish'?finishDistance:(lab?THREE.MathUtils.clamp(5.25+Math.abs(actorRoot.position.x)*.34,5.25,6.1):portrait?portraitDistance:Math.max(6.2,5.5+separation*.3))-cinematic*.35;
    camera.position.z += (targetDistance - camera.position.z) * (1 - Math.exp(-delta * 1.75));
    cinematic=Math.max(0,cinematic-rawDelta*.65);

    shake=Math.max(0,shake-rawDelta*.22);
    camera.position.x+=Math.sin(gameTime*131)*shake;camera.position.y+=Math.cos(gameTime*107)*shake*.5;
    if(!lab&&screen==='intro'){
     camera.position.set((actorRoot.position.x+opponent.root.position.x)/2,2.15,portrait?portraitDistance:6.2);
     camera.lookAt((actorRoot.position.x+opponent.root.position.x)/2,.94,-1.25);
    }else if(!lab&&screen==='result'&&winnerRoot){
     const portrait=canvas.clientHeight>canvas.clientWidth;
     // Frame the complete pair, including the fallen body's reach, at any spacing.
     const center=(actorRoot.position.x+opponent.root.position.x)/2;
     const short=canvas.clientHeight<500&&!portrait;
     const distance=Math.max(portrait?5.6:short?8.5:7.2,(separation/2+1.65)/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect)*1.12);
     // Reserve the top result panel's space, including a raised victory tool.
     camera.position.set(center,portrait?2.65:3.3,distance);
     camera.lookAt(center,portrait?.95:short?2.2:2.0,0);
    }else camera.lookAt(tempVector.x, .94, -1.25);
    if(!lab&&['title','select'].includes(screen)){
     const tall=canvas.clientHeight>canvas.clientWidth;
     camera.position.set(0,tall?2.5:2.15,tall?10:5.7);camera.lookAt(0,tall?1.05:1.12,0);
     frameMenuSign(camera,tall);
    }else frameMarketSign(camera);
  }
  fpsFrames++; fpsElapsed += rawDelta;
  if (fpsElapsed >= .55) {
    fpsWindow.push(fpsFrames / fpsElapsed); if (fpsWindow.length > 8) fpsWindow.shift();
    readOnlyState.renderFps = Number((fpsWindow.reduce((a, b) => a + b, 0) / fpsWindow.length).toFixed(1));
    fpsFrames = 0; fpsElapsed = 0;
  }
  if (lab&&readOnlyState.loaded){stateTimer=stateTimer<=0?60:Math.max(0,stateTimer-delta);timerLabel.textContent=String(Math.ceil(stateTimer)).padStart(2,'0');}
  labRenderAge+=rawDelta;
  readOnlyState.cameraDistance=camera.position.z;
  for(const shadow of liveContactShadows)shadow.visible=false;
  if(!lab&&screen==='select')for(const rig of menuLineup){rig.root.userData.toolPose='idle';plantLiveFeet(rig.root,'idle');clearChefTools(rig.root,camera);}
  if(mixer&&screen!=='title'){actorRoot.userData.toolPose=readOnlyState.currentAnimation;plantLiveFeet(actorRoot,readOnlyState.currentAnimation);clearChefTools(actorRoot,camera);if(!lab&&opponent){opponent.root.userData.toolPose=opponent.name;plantLiveFeet(opponent.root,opponent.name);clearChefTools(opponent.root,camera);}}
  if((lab&&labRenderAge>=.12)||(!lab&&(screen==='intro'||screen==='fight'||screen==='finish'||screen==='result'||screen==='select'||!readOnlyState.menuRendered))){renderer.render(scene,camera);if(screen==='intro'){readOnlyState.introFrames++;readOnlyState.introRenderedCount=readOnlyState.countdown;}if(screen==='finish')finishFrames++;labRenderAge=0;if(screen==='title'||screen==='select')readOnlyState.menuRendered=true;}
  // Keep a short caption on screen for actual game frames, even when a slow
  // renderer spends its wall-clock lifetime before the next visible frame.
  if(depth&&!depthRail.hidden)for(const id of Object.keys(depth.until)){
   if(!document.getElementById(id).hidden)depth.presented[id]++;
  }
  updateBursts(rawDelta);
}
animate();

function showCombo(damage,counter,by){
 const continuing=readOnlyState.comboOwner===by&&performance.now()<readoutUntil;
 comboDamage=(continuing?comboDamage:0)+damage;
 const hits=continuing?(readOnlyState.comboHits||0)+1:1;
 readOnlyState.comboOwner=by;readOnlyState.comboHits=hits;readOnlyState.comboDamage=comboDamage;
 if(!lab&&depth&&hits===3)depthLine('combo',`COMBO · P${by}: 3 hits!`,'Three hit combo!');
 readoutUntil=performance.now()+1600;
 document.querySelector('#combat-readout').textContent=(counter?'COUNTER · ':'')+(by===1?'P1':'P2')+' · '+hits+' Hit Combo / '+Math.round(comboDamage)+' Damage';
}
function triggerCrowdReaction(kind){
 const event=reactMarketCrowd(kind);
 if(event)readOnlyState.crowdReaction={...event};
}
function throwLanding(root){
 const point=root.position.clone();point.y=.1;
 bursts.push({point,age:0,fresh:true,contact:true,owner:root,fighter:selected[root===actorRoot?0:1]});
 stopRemaining=Math.max(stopRemaining,.06);playSound('fall');
 readOnlyState.throwFloorContacts=(readOnlyState.throwFloorContacts||0)+1;
}
function react(root,attack,counter){
 const kind=attack==='launch'?'launcher':attack==='throw'?'slam':counter?'counter':'face';
 const old=reactions.find(r=>r.root===root);if(old){root.rotation.x=0;root.position.y=root.userData.floorY||0;reactions.splice(reactions.indexOf(old),1);}
 const hip=findBone(root,'Hips');
 const spine=findBone(root,'Spine2')||findBone(root,'Spine'),head=findBone(root,'Head');
 const skins=[];if(kind==='slam')root.traverse(mesh=>{if(mesh.isSkinnedMesh)skins.push(mesh);});
 reactions.push({root,hip,spine,head,skins,kind,age:0,seconds:kind==='launcher'?.92:kind==='slam'?.72:.4});
 readOnlyState.reaction={kind,attack,wall:performance.now()};record('reaction',kind);
}
function updateReactions(dt){
 for(let i=reactions.length-1;i>=0;i--){const r=reactions[i];r.age+=dt;
  const t=Math.min(1,r.age/r.seconds),wave=Math.sin(t*Math.PI);
  // Root yaw is always the opponent-facing yaw; local pitch bends along that axis.
  const side=r.root===actorRoot?facing:Math.sign(actorRoot.position.x-r.root.position.x)||-1;
  if(r.kind==='slam'){
   const rise=THREE.MathUtils.smoothstep(t,0,.24),fall=THREE.MathUtils.clamp((t-.24)/.28,0,1),getUp=THREE.MathUtils.smoothstep(t,.72,1);
   const lift=t<.24?rise*.55:t<.52?(1-fall*fall)*.55:0;
   const pitch=1.6*rise*(1-getUp);
   r.root.rotation.x=-pitch;r.root.position.y=r.root.userData.floorY||0;r.root.updateMatrixWorld(true);
   // Place the drawn body, not its feet-origin pivot, on the floor after the drop.
   let low=Infinity;const vertex=new THREE.Vector3();
   for(const mesh of r.skins){mesh.skeleton.update();for(let v=0;v<mesh.geometry.attributes.position.count;v++){mesh.getVertexPosition(v,vertex);vertex.applyMatrix4(mesh.matrixWorld);low=Math.min(low,vertex.y);}}
   if(Number.isFinite(low))r.root.position.y+=(.015+lift-low)*(1-getUp);
   if(t>=.52&&!r.landed){r.landed=true;throwLanding(r.root);}
   readOnlyState.throwSlam={height:lift,pitch,grounded:t>=.52&&t<=.72};
  }else if(r.kind==='launcher'){
   r.root.position.y=(r.root.userData.floorY||0)+wave*1.12;r.root.rotation.x=-wave*Math.PI*.56;
   readOnlyState.launchHeight=wave*1.12;readOnlyState.launchPitchDeg=wave*100.8;
  }else{
   // The mixer has just sampled the current hit clip. Add this reaction to
   // that pose, never to a snapshot that may already contain the previous hit.
   if(r.spine)r.spine.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),wave*(r.kind==='counter'?.78:-.4)));
   if(r.kind==='face'&&r.head)r.head.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.4*wave));
  }
  if(t===1){r.root.position.y=r.root.userData.floorY||0;r.root.rotation.x=0;reactions.splice(i,1);}
 }
}
function findBone(root,name){let found;root.traverse(o=>{if(o.isBone&&skeletonKey(o.name)===skeletonKey(name))found=o;});return found;}
function sequenceFor(f){return f.sequence.map((name,i)=>({name,seconds:f.seconds[i]}));}
function ultimateTone(f){
 if(!soundEnabled)return;
 // Each culinary finisher has its own pitch contour and timbre over recorded impacts.
 const index=roster.indexOf(f),types=['triangle','sawtooth','square','sine','sine','triangle'];
 for(let i=0;i<4;i++){const o=audioContext.createOscillator(),g=audioContext.createGain(),at=audioContext.currentTime+i*.08;
 o.type=types[index];o.frequency.setValueAtTime([110,330,220,660,880,65][index]*(1+i*.25),at);o.frequency.exponentialRampToValueAtTime([55,880,110,1320,220,32][index],at+.32);
 g.gain.setValueAtTime(.035,at);g.gain.exponentialRampToValueAtTime(.001,at+.35);o.connect(g).connect(audioContext.destination);o.start(at);o.stop(at+.36);
 }
}
class Rival {
 constructor(rig){Object.assign(this,{root:rig.root,mixer:rig.mixer,clips:rig.clips,move:0,guard:false,synergy:0,combo:0,lastImpact:-99,stage:-1,elapsed:0,duration:0,impacted:false,recovery:0,actions:0});this.root.visible=true;this.root.position.set(1.05,this.root.userData.floorY||0,0);this.root.rotation.x=0;this.root.rotation.z=0;this.root.rotation.y=-Math.PI/2;this.play('idle',true);}
 play(name,loop=false,seconds){const previous=this.active;this.name=name;this.active=this.mixer.clipAction(name==='dash'&&this.stepMode?this.root.userData.stepClips[-Math.sign(actorRoot.position.x-this.root.position.x)*this.stepDirection<0?0:1]:this.clips[name]);if(previous===this.active)this.active.stop();this.active.reset().setEffectiveWeight(1).setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);this.active.clampWhenFinished=!loop;this.active.setEffectiveTimeScale(seconds?this.active.getClip().duration/seconds:name==='ko'?this.clips[name].duration/1.25:1);if(previous&&previous!==this.active)this.active.crossFadeFrom(previous,['hit','block'].includes(name)?.045:['idle','walk'].includes(name)?.12:.065,false);this.active.play();this.mixer.update(0);}
 action(name){
  if(screen!=='fight'||roundEnded||this.stage>=0)return;
  const requestedSidestep=name==='sidestep';
  if(requestedSidestep)name='dash';
  if(name!=='dash')this.guard=false;
  if(name==='ult'){
   if(this.synergy<100&&this.combo<10)return;this.synergy=0;this.combo=0;this.stage=0;ultimateTone(selected[1]);announceVoice('ULTIMATE · '+selected[1].ult);this.startStage();
  }else {
   const toward=Math.sign(actorRoot.position.x-this.root.position.x)||-1;
   const direction=this.move||-toward, sidestep=name==='dash'&&(requestedSidestep||this.guard);
   this.start(name);
   if(name==='dash'){this.dashDirection=direction;this.stepMode=sidestep;this.stepDirection=this.root.position.z>0?-1:1;this.root.userData.stepStartZ=this.root.position.z;if(sidestep)this.play('dash',false,this.duration);this.dashGuard=sidestep||direction===-toward;}
  }
 }
 start(name,seconds){this.stepMode=false;this.dashGuard=false;this.dashDirection=0;this.elapsed=0;this.impacted=false;this.duration=seconds||({punch:.3,cross:.34,roundhouse:.9,frontKick:.8,launch:.85,throw:1,jump:1.15,dash:.65}[name]||.4);this.play(name,false,this.duration);this.dashReversed=false;this.attacking=true;this.actions++;playSound('whoosh');}
 startStage(){const q=sequenceFor(selected[1])[this.stage];this.start(q.name,q.seconds);}
 tick(dt){
  if(this.attacking&&this.name==='dash'&&!this.stepMode&&!this.dashReversed&&this.dashDirection===-Math.sign(actorRoot.position.x-this.root.position.x)){this.active.time=this.clips.dash.duration-.00001;this.active.setEffectiveTimeScale(-this.clips.dash.duration/this.duration);this.dashReversed=true;}
  this.mixer.update(dt);
  for(const clip of Object.values(this.clips)){const old=this.mixer.existingAction(clip);if(old&&old!==this.active&&old.getEffectiveWeight()<.001)old.stop();}
  const targetYaw=(actorRoot.position.x>this.root.position.x?1:-1)*Math.PI/2;
  this.root.rotation.y=THREE.MathUtils.lerp(this.root.rotation.y,targetYaw,1-Math.exp(-dt*24));
  if(!this.attacking&&!this.guard&&this.recovery<=0){this.root.position.y=(this.root.userData.floorY||0);readOnlyState.cpuIdleBobAmplitude=0;}
  else if(this.root.userData.floorY!==undefined)this.root.position.y=this.root.userData.floorY;
  if(this.recovery>0){this.recovery-=dt;if(this.recovery<=0&&!this.attacking)this.play(this.guard?'block':'idle',true);}
  if(this.attacking){
   this.elapsed+=dt;if(this.name==='jump'){const p=this.elapsed/this.duration;this.root.position.y+=(p>.14&&p<.86?Math.sin((p-.14)/.72*Math.PI)*.72:0);}const spec=attackSpec[this.name];
   if(spec&&!this.impacted&&this.elapsed/this.duration>=spec.at){this.impacted=true;this.impact(spec);}
   if(this.name==='dash'&&this.stepMode)this.root.position.z=THREE.MathUtils.clamp(this.root.userData.stepStartZ+this.stepDirection*.55*Math.min(1,this.elapsed/this.duration),-.55,.55);
   else if(this.name==='dash')this.root.position.x=THREE.MathUtils.clamp(this.root.position.x+(this.dashDirection||Math.sign(actorRoot.position.x-this.root.position.x))*dt*.98/this.duration,-arenaLimit,arenaLimit);
   if(this.elapsed>=this.duration){
    if(this.stage>=0&&++this.stage<selected[1].sequence.length)this.startStage();
    else{this.stage=-1;this.attacking=false;this.dashGuard=false;this.play(this.guard?'block':'idle',true);}
   }
  }else if(!this.guard&&this.recovery<=0){
   if(this.move){this.root.position.x=THREE.MathUtils.clamp(this.root.position.x+this.move*dt*selected[1].speed*1.28,-arenaLimit,arenaLimit);if(this.name!=='walk')this.play('walk',true);this.active.setEffectiveTimeScale((this.move===-Math.sign(actorRoot.position.x-this.root.position.x)?-1:1)*selected[1].speed*1.28/(this.root.userData.walkSpeed||1));}
   else if(this.name==='walk')this.play('idle',true);
  }
  if(this.synergy<100&&this.combo<10&&this.stage<0&&gameTime-this.lastImpact>1.6)this.combo=0;
 }
 impact(spec){
  const final=this.stage===selected[1].sequence.length-1;playSound(spec.sound);
  if(this.stage<0){this.synergy=Math.min(100,this.synergy+spec.gain);this.combo=gameTime-this.lastImpact<=1.6?this.combo+1:1;this.lastImpact=gameTime;}
  this.root.updateMatrixWorld(true);const point=findBone(this.root,spec.limb)?.getWorldPosition(new THREE.Vector3())||new THREE.Vector3(this.root.position.x,1,0);
  bursts.push({point,age:0,fresh:true,ultimate:final,contact:false,owner:this.root,fighter:selected[1]});
  if(final){announce('ULTIMATE · '+selected[1].ult,1400,false);cinematic=1;}
  if(Math.abs(actorRoot.position.z-this.root.position.z)<.42&&Math.abs(actorRoot.position.x-this.root.position.x)<(final?2.5:this.name==='throw'?1.1:1.45)){
   const blocked=((guardHeld&&!attackSpec[running])||dashGuard)&&this.name!=='throw'&&!(this.name==='frontKick'&&running==='dash');const damage=(final?32:this.name==='throw'?14:spec.damage)*selected[1].power*(mode==='cpu'?.5:1)*(blocked?.18:1);
   currentHealth=Math.max(0,currentHealth-damage);playerHealth.style.width=100*currentHealth/selected[0].hp+'%';flashRemaining=.18;document.querySelector('#impact-flash').style.opacity=final?'.08':'.45';shake=Math.max(shake,blocked?.025:spec.heavy?.06:.035);
   bursts.at(-1).point.copy(contactPoint(this.root,actorRoot,spec.limb));bursts.at(-1).contact=true;bursts.at(-1).limb=null;readOnlyState.lastHit={by:2,blocked,damage};contextualHit(2,blocked);stopRemaining=Math.max(stopRemaining,final?.14:blocked?.035:spec.heavy?.075:.045);readOnlyState.stoppedAnimationTime=activeAction.time;
   if(!blocked)landedHit(this.root,actorRoot,spec.limb);
   if(!blocked&&(final||spec.heavy||spec.damage>=10))triggerCrowdReaction(currentHealth<=0?'ko':'hit');
   if(blocked){playSound('block');actorRoot.position.x+=Math.sign(actorRoot.position.x-this.root.position.x)*.2;pendingAttack=null;running='hit';impacted=true;playAnimation('block');activeAction.setLoop(THREE.LoopOnce,1).setEffectiveTimeScale(clips.block.duration/.18);blockEffect(actorRoot);}else if(ultimateStage<0){
    const counter=!!attackSpec[running];
    if(currentHealth>0)react(actorRoot,this.name,counter);
    showCombo(damage,counter,2);running=currentHealth<=0?null:'hit';impacted=true;playAnimation(currentHealth<=0?'ko':'hit');
    if(currentHealth>0)activeAction.setEffectiveTimeScale(clips.hit.duration/(this.name==='throw'?.72:.4));koHold=0;
   }
  }
 }
}
function updateOpponent(dt){
 if(!opponent)return;
 tickDepth();
 opponent.tick(dt);
 const contactGap=opponent.root.position.x-actorRoot.position.x;
 if(Math.abs(contactGap)<contactDistance){const push=(contactDistance-Math.abs(contactGap))*.5*(Math.sign(contactGap)||facing);actorRoot.position.x-=push;opponent.root.position.x+=push;}
 if(running==='dash'){
  if(dashMode==='sidestep')actorRoot.position.z=THREE.MathUtils.clamp(actorRoot.userData.stepStartZ+stepDirection*.55*Math.min(1,activeAction.time/activeAction.getClip().duration),-.55,.55);
  else actorRoot.position.x=THREE.MathUtils.clamp(actorRoot.position.x+dashDirection*dt*(dashMode==='backdash'?3.5:2),-arenaLimit,arenaLimit);
 }
 // Keep the sidestep lane until another real step; no idle slide back to centre.
 readOnlyState.spacing=Math.abs(actorRoot.position.x-opponent.root.position.x);
 readOnlyState.spacingRange={min:Math.min(readOnlyState.spacingRange?.min??Infinity,readOnlyState.spacing),max:Math.max(readOnlyState.spacingRange?.max??0,readOnlyState.spacing)};
 readOnlyState.timerSeconds=stateTimer;readOnlyState.audioContextState=audioContext?.state;readOnlyState.guard=guardHeld||dashGuard;

 if(mode==='cpu'){
  aiClock-=dt;
  if(!opponent.attacking&&opponent.recovery<=0&&adaptCPU(Math.abs(actorRoot.position.x-opponent.root.position.x),Math.sign(actorRoot.position.x-opponent.root.position.x)||-1))return;
  const dx=actorRoot.position.x-opponent.root.position.x, gap=Math.abs(dx);
  // Stop approach at striking distance; never walk through an opponent's body.
  if(gap<1.65||running==='dash')opponent.move=0;
  if(aiClock<=0&&!opponent.attacking&&opponent.recovery<=0){
   aiClock=.7+Math.random()*.45;opponent.guard=false;
   const toward=Math.sign(dx)||-1;
   // Retreat in two distinct steps, then hold mid-range before committing.
   if(Math.abs(actorRoot.position.z-opponent.root.position.z)>.4){
    opponent.move=0;opponent.guard=true;opponent.action('dash');aiClock=.7;record('cpu','sidestep-align');
   }else if(opponent.retreatSteps>0 && gap<2.9 && Math.abs(opponent.root.position.x)<3.6){
    opponent.retreatSteps--;opponent.start('dash',.24);opponent.dashDirection=-toward;opponent.dashGuard=true;opponent.move=0;aiClock=.28;record('cpu','backdash');
   }else if(running&&attackSpec[running]&&impacted&&gap>1.45&&gap<3.1){
    opponent.move=0;opponent.start('dash',Math.min(.42,(gap-1.25)/3.8));opponent.dashDirection=toward;opponent.punish=true;aiClock=.3;record('cpu','whiff-punish');
   }else if(opponent.punish&&gap<1.5){opponent.punish=false;opponent.move=0;opponent.action('cross');}
   else if(gameTime<(opponent.spacingUntil||0)&&gap>2.4&&gap<3.2){opponent.move=0;aiClock=.18;}
   else if(gap<1.7&&Math.random()<.55&&Math.abs(opponent.root.position.x)<3.2){
    opponent.retreatSteps=1;opponent.spacingUntil=gameTime+2.6;opponent.move=0;opponent.start('dash',.24);opponent.dashDirection=-toward;opponent.dashGuard=true;aiClock=.28;record('cpu','backdash');
   }else if(gap>2.6){opponent.move=toward;aiClock=.3;}
   else if(gap>1.45){
    if(Math.random()<.4){opponent.move=0;opponent.spacingUntil=gameTime+1.2;aiClock=.3;}
    else{opponent.move=0;opponent.start('dash',Math.min(.36,(gap-1.25)/3.8));opponent.dashDirection=toward;aiClock=.4;}
   }else{
    opponent.move=0;const roll=Math.random();
    if(roll<.25){opponent.guard=true;opponent.play('block',true);}
    else if(opponent.synergy>=100||opponent.combo>=10)opponent.action('ult');
    else opponent.action(['punch','cross','roundhouse','launch','throw'][Math.floor(Math.random()*5)]);
   }
  }
 }
}
const p2Actions={Numpad1:'punch',Numpad2:'cross',Numpad3:'roundhouse',Numpad4:'launch',Numpad5:'throw',Numpad6:'jump',Numpad7:'dash',Numpad9:'ult',Digit1:'punch',Digit2:'cross',Digit3:'roundhouse',Digit4:'launch',Digit5:'throw',Digit6:'jump',Digit7:'dash',Digit9:'ult'};
function p2Key(e,down){
 const code=e.code||({arrowleft:'ArrowLeft',arrowright:'ArrowRight',arrowdown:'ArrowDown'}[e.key.toLowerCase()]);
 if(!['ArrowLeft','ArrowRight','ArrowDown','Numpad0','Digit0',...Object.keys(p2Actions)].includes(code))return false;
 e.preventDefault();if(mode!=='local'||!opponent||screen!=='fight')return true;
 if(code==='ArrowLeft'||code==='ArrowRight'){opponent.move=down?(code==='ArrowLeft'?-1:1):0;}
 else if(['ArrowDown','Numpad0','Digit0'].includes(code)){opponent.guard=down;if(!opponent.attacking)opponent.play(down?'block':'idle',true);}
 else if(down&&!e.repeat)opponent.action(p2Actions[code]);return true;
}
function stageMenuFighters(){
 depthRail.hidden=true;
 if(lab||!rigs[0]||!rigs[1])return;
 rigs.filter(Boolean).forEach(r=>{r.root.visible=false;r.mixer.stopAllAction();});
 usePlayer(rigs[0]);opponent=new Rival(rigs[1]);
 const order=[5,0,1,2,3,4];
 menuLineup=order.map((slot,i)=>{const rig=rigs[slot];rig.root.visible=true;rig.root.position.set((i-2.5)*.69,rig.root.userData.floorY||0,(i===0||i===5)?.12:0);rig.root.rotation.set(0,(2.5-i)*.065,0);rig.mixer.stopAllAction();rig.mixer.clipAction(rig.clips.idle).reset().play();return rig;});
 readOnlyState.menuLineup=menuLineup.map(r=>r.fighter.id);
 readOnlyState.menuDiorama=true;
}
function showTitle(){
 clearWounds();
 stageMenuFighters();
 readOnlyState.menuRendered=false;
 rigs.filter(Boolean).forEach(r=>r.root.visible=false);releaseControls();screen='title';readOnlyState.screen=screen;readOnlyState.phase='menu';
 document.querySelector('#menu').hidden=false;document.querySelector('#title-panel').hidden=false;document.querySelector('#select-panel').hidden=true;document.querySelector('#result-panel').hidden=true;
 document.body.classList.add('in-menu');clearTimeout(statusTimeout);hideAnnouncement();
 document.querySelectorAll('.fighter-card').forEach(card=>{card.disabled=false;card.setAttribute('aria-disabled','false');});
 roundWins.p1=0;roundWins.p2=0;updateRoundPips();
}
function showSelect(nextMode){
 hideAnnouncement();stageMenuFighters();readOnlyState.menuRendered=false;mode=nextMode;picking=0;screen='select';readOnlyState.screen=screen;readOnlyState.phase='menu';
 readOnlyState.modeRequestedAt=performance.now();
 document.body.classList.add('in-menu');document.querySelector('#title-panel').hidden=true;document.querySelector('#select-panel').hidden=false;document.querySelector('#result-panel').hidden=true;document.querySelector('#pick-label').textContent='PLAYER 1 · CHOOSE YOUR CHEF';
 makeCards();
 if(readOnlyState.modelsReady&&readOnlyState.modeRequestedAt&&readOnlyState.vsCpuToFirstPickableCardMs===null)readOnlyState.vsCpuToFirstPickableCardMs=Math.round(performance.now()-readOnlyState.modeRequestedAt);
}
function showLoadingPlaceholder(){
 const grid=document.querySelector('#fighter-cards');grid.replaceChildren();
 const placeholder=document.createElement('p');placeholder.dataset.loadingPlaceholder='';placeholder.className='loading-placeholder';placeholder.setAttribute('role','status');placeholder.textContent=`LOADING FIGHTERS… ${readOnlyState.fightersReady||0}/${roster.length}`;grid.append(placeholder);
}
const portraitCache=new Map();
function makeCards(){
 const grid=document.querySelector('#fighter-cards');
 grid.replaceChildren();
 for(const [i,f]of roster.entries()){
  const b=document.createElement('button');b.className='fighter-card';b.dataset.fighter=f.id;b.style.setProperty('--accent',f.color);
  if(!modelPortraits[i]){
   b.classList.add('is-loading');b.disabled=true;b.setAttribute('aria-disabled','true');b.innerHTML=`<span class="card-number">0${i+1} / ${f.role}</span><strong>${f.name}</strong><small>Preparing chef model…</small>`;grid.append(b);continue;
  }
  b.innerHTML=`<span class="card-number">0${i+1} / ${f.role}</span><img alt="${f.name} chef portrait"><strong>${f.name}</strong><small>HP ${f.hp} · POWER ${Math.round(f.power*100)} · SPEED ${f.speed.toFixed(2)}</small><em>ULT / ${f.ult}</em>`;
  if(picking===1&&selected[0]===f){b.disabled=true;b.setAttribute('aria-disabled','true');}
  grid.append(b);b.addEventListener('click',()=>{
   if(b.disabled)return;
   selected[picking]=f;
    speakAnnouncer(`${f.name}!`);
   if(picking===0){
    picking=1;document.querySelector('#pick-label').textContent=mode==='cpu'?'CPU · CHOOSE YOUR RIVAL':'PLAYER 2 · CHOOSE YOUR CHEF';
    grid.querySelectorAll('.fighter-card:not(.is-loading)').forEach(card=>{card.disabled=card.dataset.fighter===f.id;card.setAttribute('aria-disabled',String(card.disabled));});
    b.blur();
   }else startMatch();
  });
  if(!portraitCache.has(f.id))portraitCache.set(f.id,modelPortraits[i]);
  b.querySelector('img').src=portraitCache.get(f.id);
 }
 resize();renderer.render(scene,camera);
 if(readOnlyState.modelsReady>0&&readOnlyState.modeRequestedAt&&readOnlyState.vsCpuToFirstPickableCardMs===null)readOnlyState.vsCpuToFirstPickableCardMs=Math.round(performance.now()-readOnlyState.modeRequestedAt);
}
function startMatch(){
 clearWounds();
 if(!roundEnded || Math.max(roundWins.p1,roundWins.p2)>=2){roundWins.p1=0;roundWins.p2=0;}
 updateRoundPips();readOnlyState.matchComplete=false;
 const roundNumber=Math.min(3,roundWins.p1+roundWins.p2+1);
 const firstIndex=roster.indexOf(selected[0]),secondIndex=roster.indexOf(selected[1]);
 if(!rigs[firstIndex]||!rigs[secondIndex]){
  pendingMatch=true;readOnlyState.phase='loading';document.querySelector('#pick-label').textContent='MATCH READY · PREPARING FIGHTERS';return;
 }
 rigs.filter(Boolean).forEach(r=>{r.root.visible=false;r.mixer.stopAllAction();});
 // Mirror matches need a separate skeleton, never two mixers fighting over one rig.
 let enemyRig=rigs[roster.indexOf(selected[1])];
 if(selected[0]===selected[1]){const root=SkeletonUtils.clone(enemyRig.root);scene.add(root);let skin;root.traverse(o=>{if(o.isSkinnedMesh&&!skin)skin=o;});enemyRig={...enemyRig,root,mixer:new THREE.AnimationMixer(skin)};}
 if(opponent&&!rigs.some(r=>r?.root===opponent.root))scene.remove(opponent.root);
 usePlayer(rigs[roster.indexOf(selected[0])]);actorRoot.position.set(-1.05,actorRoot.userData.floorY||0,0);actorRoot.rotation.x=0;actorRoot.rotation.z=0;facing=1;turnFrom=Math.PI/2;turnElapsed=.15;
 opponent=new Rival(enemyRig);ultimateSequence=sequenceFor(selected[0]);resetDepth();depthRail.hidden=false;
 delete readOnlyState.result;delete readOnlyState.spacingRange;currentHealth=selected[0].hp;enemyHealth=selected[1].hp;stateTimer=60;roundEnded=false;aiClock=.8;
 pendingAttack=null;synergy=0;combo=0;comboDamage=0;readoutUntil=0;document.querySelector('#combat-readout').textContent='';ready=false;ultimateStage=-1;running=null;stopRemaining=0;slowRemaining=0;guardHeld=false;dashGuard=false;walkDirection=0;koHold=0;
 reactions.length=0;bursts.length=0;playAnimation('idle',true,true);winnerRoot=null;introRemaining=1;readOnlyState.countdown=3;readOnlyState.introRenderedCount=null;readOnlyState.introFrames=0;screen='intro';readOnlyState.phase='play';readOnlyState.screen=screen;readOnlyState.selection=selected.map(f=>f.id);
 if(Math.max(roundWins.p1,roundWins.p2)===1)depthLine('round-point',`ROUND POINT · ${roundWins.p1===1&&roundWins.p2===1?'BOTH CHEFS':roundWins.p1===1?'P1':'P2'} needs one more win!`,'Round point!');
 document.querySelector('#menu').hidden=true;document.querySelector('#result-panel').hidden=true;document.body.classList.remove('in-menu');
 document.querySelector('.fighter-left .fighter-name').innerHTML=`<img id="p1-portrait" alt=""><span>${selected[0].name} · PLAYER 1</span>`;
 document.querySelector('.fighter-right .fighter-name').innerHTML=`<span>${selected[1].name} · ${mode==='cpu'?'CPU / P2':'PLAYER 2'}</span><img id="p2-portrait" alt="">`;
 setHudPortraits();
 playerHealth.style.width=rivalHealth.style.width='100%';playerHealth.style.background=selected[0].color;rivalHealth.style.background=selected[1].color;
 document.querySelector('.round span').textContent='ROUND '+roundNumber;

 document.querySelector('#local-note').hidden=mode!=='local';
 simulationWall=performance.now();readOnlyState.timerSeconds=60;readOnlyState.playerHealth=currentHealth;readOnlyState.rivalHealth=enemyHealth;delete readOnlyState.lastHit;camera.position.set(0,2.15,canvas.clientHeight>canvas.clientWidth?7.5:5);updateMeter();unlockAudio();announce('ROUND '+roundNumber+' · 3',1200,false);
}
function endRound(){
 depthRail.hidden=true;roundEnded=true;screen='result';triggerCrowdReaction('victory');hideAnnouncement();readOnlyState.screen=screen;readOnlyState.phase='result';releaseControls();
 const p=currentHealth/selected[0].hp,e=enemyHealth/selected[1].hp;
 const winner=p===e?'DRAW':p>e?selected[0].name+' WINS':selected[1].name+' WINS';
 if(p>e)roundWins.p1++;else if(e>p)roundWins.p2++;updateRoundPips();
 readOnlyState.result={winner,reason:currentHealth<=0||enemyHealth<=0?'KO':'TIME',seconds:60-stateTimer};
 if(p>e){playAnimation('victory');if(enemyHealth>0)opponent.play('ko');}else if(e>p){if(currentHealth>0)playAnimation('ko');opponent.play('victory');}
 document.querySelector('#menu').hidden=false;document.querySelector('#title-panel').hidden=true;document.querySelector('#select-panel').hidden=true;document.querySelector('#result-panel').hidden=false;
 winnerRoot=p>=e?actorRoot:opponent.root;
 winnerRoot.rotation.y=0;
 document.querySelector('#result-title').textContent=p===e?'DRAW':p>e?'YOU WIN':'YOU LOSE';
 document.querySelector('#rematch').textContent=Math.max(roundWins.p1,roundWins.p2)<2?'NEXT ROUND':'REMATCH';
 readOnlyState.matchComplete=Math.max(roundWins.p1,roundWins.p2)>=2;
 const winningHealth=p>e?currentHealth/selected[0].hp:enemyHealth/selected[1].hp;
 const resultCall=p===e?'DRAW':p>e?(winningHealth>=.999?'Perfect!':winningHealth<=.15?'Great!':'YOU WIN'):'YOU LOSE';
 announceVoice(resultCall);
 document.querySelector('#result-panel').dataset.winner=winner;document.querySelector('#result-reason').textContent=readOnlyState.result.reason+' · '+winner;playSound('fall');
}
document.querySelectorAll('[data-mode]').forEach(b=>{b.disabled=false;b.addEventListener('click',()=>{document.querySelector('#mode-dialog').close();unlockAudio();showSelect(b.dataset.mode);});});
for(const item of document.querySelectorAll('[data-arena-variant]'))item.setAttribute('aria-pressed',String(item.dataset.arenaVariant===initialMarketVariant));
for(const button of document.querySelectorAll('[data-arena-variant]'))button.addEventListener('click',()=>{
 const variant=setMarketVariant(button.dataset.arenaVariant);
 readOnlyState.arenaVariant=variant;readOnlyState.rain=marketMoodState().rain;
 for(const item of document.querySelectorAll('[data-arena-variant]'))item.setAttribute('aria-pressed',String(item===button));
 readOnlyState.menuRendered=false;
});
readOnlyState.titleToUsableMs=Math.round(performance.now()-titleShownAt);
readOnlyState.titleUsableAt=performance.now();
document.querySelectorAll('[data-menu]').forEach(b=>b.addEventListener('click',showTitle));
document.querySelector('#play-menu').addEventListener('click',()=>document.querySelector('#mode-dialog').showModal());
document.querySelector('#options-menu').addEventListener('click',()=>document.querySelector('#options-dialog').showModal());
document.querySelector('#quit-menu').addEventListener('click',()=>document.querySelector('#quit-dialog').showModal());
document.querySelector('#options-sound').addEventListener('click',()=>soundButton.click());
document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelector('#how-to-play').addEventListener('click',()=>document.querySelector('#help-dialog').showModal());
document.querySelector('#close-help').addEventListener('click',()=>document.querySelector('#help-dialog').close());
document.querySelector('#rematch').addEventListener('click',startMatch);
// Read actual displayed sockets after foot planting and wrist clearance. Both players
// use this path, so every burst follows its own performing limb, in either facing.
function ultimateEmitter(root,fighter){
 root.updateMatrixWorld(true);
 if(fighter.id==='taco'){const hand=findBone(root,'LeftHand');return {point:hand.getWorldPosition(new THREE.Vector3()),name:'LeftHand'};}
 if(fighter.fx==='smoke'){
  const foot=findBone(root,'LeftFoot');
  return {point:foot.getWorldPosition(new THREE.Vector3()),name:'LeftFoot'};
 }
 const tool=root.userData.chefTools[0];
 if(!tool){const hand=findBone(root,'RightHand');return {point:hand.getWorldPosition(new THREE.Vector3()),name:'RightHand'};}
 // Tips follow the simplified tools: short ladle bowl, kebab point, yanagiba tip.
 const tip={feast:.39,noodles:.38,skewers:.42,sugar:-.2575,water:.43}[fighter.fx];
 return {point:tool.localToWorld(new THREE.Vector3(0,tip,0)),name:tool.name};
}
function drawUltimateFX(g,b,u,q,w,h,p){
 const kind=b.fighter.fx,source=b.source;
 if(!source)return;
 const origin=screenPoint(source.point),trail=b.trail||[];
 const direction=b.owner===actorRoot?facing:Math.sign(actorRoot.position.x-b.owner.position.x)||-1;
 const color={feast:'#ffc852',noodles:'#ffad32',skewers:'#ffb448',sugar:'#fff0e6',water:'#91efff',smoke:'#e4efff'}[kind];
 g.globalAlpha=q;g.lineCap='round';g.lineJoin='round';
 // A visible connected stroke starts exactly at the weapon tip or kicking foot.
 g.shadowColor=color;g.shadowBlur=10;g.strokeStyle=color;
 for(let j=1;j<trail.length;j++){
  const a=screenPoint(trail[j-1]),z=screenPoint(trail[j]);
  g.globalAlpha=q*j/trail.length*.65;g.lineWidth=u*.035*j/trail.length;
  g.beginPath();g.moveTo(a.x-p.x,a.y-p.y);g.lineTo(z.x-p.x,z.y-p.y);g.stroke();
 }
 g.globalAlpha=q;g.translate(origin.x-p.x,origin.y-p.y);
 const reach=u*(.32+Math.min(b.age,.65)*.75);
 if(kind==='smoke'){
  // Clean speed arcs follow the kicking boot; no combustion or glow plume.
  g.shadowBlur=0;
  for(let j=0;j<3;j++){
   g.strokeStyle=j===1?'#ffffff':'#9cc9ec';g.lineWidth=2+j;
   g.beginPath();g.moveTo(0,0);
   g.quadraticCurveTo(-direction*reach*.5,-u*(.10+j*.07),-direction*reach,u*(.14-j*.06));g.stroke();
  }
 }else if(kind==='sugar'){
  // Short speed arcs remain attached to the striking bare fist.
  g.shadowBlur=0;g.strokeStyle='#ffd5e8';g.lineWidth=2;
  for(let j=0;j<3;j++){g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-direction*reach*.4,-u*(.06+j*.04),-direction*reach*.65,u*(j-1)*.08);g.stroke();}
 }else if(kind==='water'){
  // Yanagiba edge glints fan out from the blade, with no floating food props.
  for(let j=0;j<3;j++){g.strokeStyle=j===1?'#f2ffff':'#63d5ef';g.lineWidth=2+j;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-direction*reach*.45,-u*(.16+j*.10),-direction*reach,u*(.1-j*.09));g.stroke();}
 }else if(kind==='noodles'){
  for(let j=0;j<5;j++){g.beginPath();g.moveTo(0,0);g.bezierCurveTo(direction*reach*.3,-u*.18,direction*reach*.8,u*(.13+j*.05),direction*reach,u*(j-2)*.10);g.strokeStyle='#bca266';g.lineWidth=5;g.stroke();g.strokeStyle='#ffda70';g.lineWidth=3;g.stroke();}
 }else if(kind==='skewers'){
  for(let j=0;j<5;j++){g.strokeStyle=j%2?'#fff0a4':'#f89432';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(-direction*reach,u*(j-2)*.085);g.stroke();}
 }else{
  // Spatula combo ends with a bare-fist speed trail.
  g.strokeStyle='#ffe1a0';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-direction*reach*.4,-u*.12,-direction*reach,u*.06);g.stroke();
 }
 g.shadowBlur=0;g.globalAlpha=1;
}
