import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createGamepadInput } from './gamepad.js';
import { roster } from './roster.js';
import { dressChef } from './wardrobe.js';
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
const playerGhost=document.querySelector('#player-ghost'),rivalGhost=document.querySelector('#rival-ghost');
function setHealth(bar,ghost,pct){bar.style.width=pct+'%';if(ghost)ghost.style.width=pct+'%';}
const timerLabel = document.querySelector('#timer');
const soundButton = document.querySelector('#sound');
const clock = new THREE.Clock();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // adaptive scaler raises it only when FPS proves headroom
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
const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(.52, 32), new THREE.MeshBasicMaterial({color:'#0c120e', transparent:true,opacity:.45,depthWrite:false}));
contactShadow.rotation.x = -Math.PI/2; contactShadow.scale.y=.55; contactShadow.position.y=.012; contactShadow.name='contact-shadow'; contactShadow.renderOrder=2; scene.add(contactShadow);
const rivalShadow=contactShadow.clone();rivalShadow.name='rival-shadow';scene.add(rivalShadow);
groundGlow.rotation.x = -Math.PI / 2; groundGlow.position.y = .008; groundGlow.name='ground-glow'; groundGlow.renderOrder=1; scene.add(groundGlow);

const marketEnvironment=upgradeMarket(scene,box,stallLanterns);
// Batch static stalls/pavers by material; skinned fighters remain independent.
const batches=new Map();scene.updateMatrixWorld(true);
// Dynamic ground ellipses must stay live meshes: batching baked the contact
// shadows at arena centre and removed them, so fighters had no shadow under
// their feet and looked like they were floating (Rey, 16 Dec).
for(const mesh of [...scene.children])if(mesh.isMesh&&mesh!==floor&&!['contact-shadow','rival-shadow','ground-glow'].includes(mesh.name)&&!Array.isArray(mesh.material)&&!mesh.material.map){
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
  loadedAnimations: [], boneCount: 0, renderFps: 0, audio: 'off', animationDurations: {},
  titleToUsableMs: null, vsCpuToFirstPickableCardMs: null, roundWins: { p1: 0, p2: 0 },
  arenaVariant: initialMarketVariant, crowdCount: marketMoodState().crowdCount, crowdCheering: false, rain: marketMoodState().rain
};
window.__og = Object.freeze({ get state() { return Object.freeze({ ...readOnlyState, position: Object.freeze({ ...readOnlyState.position }), loadedAnimations: Object.freeze([...readOnlyState.loadedAnimations]) }); } });

let actorRoot, mixer, clips = {}, clipList = [], activeAction, soundEnabled = false, audioContext, music, musicGainNode, masterGain, masterVolume=.8, sounds = {}, audioUnlocked = false, soundPreference = true, crowdSource, crowdGain;
const DIFFICULTY={EASY:{clock:1.05,guard:.18,react:.15,damage:.45,pool:['punch','punch','launch','roundhouse']},NORMAL:{clock:.40,guard:.47,react:.58,damage:.92,pool:['cross','punch','launch','frontKick','throw','cross','roundhouse']},HARD:{clock:.31,guard:.56,react:.72,damage:1.0,pool:['cross','launch','frontKick','roundhouse','throw','punch','cross']}};
let cpuDifficulty=localStorage.getItem('ftf-difficulty')||'NORMAL';if(!DIFFICULTY[cpuDifficulty])cpuDifficulty='NORMAL';
// Ladder: five chefs in rising difficulty, then Boss Smokehouse Sam (mirror
// match if the player picked Sam). Stage scaling overrides the menu CPU level.
const LADDER_STAGES=[
 {clock:.78,guard:.24,react:.28,damage:.58,pool:['punch','punch','launch','roundhouse']},
 {clock:.64,guard:.32,react:.38,damage:.68,pool:['punch','cross','launch','frontKick']},
 {clock:.52,guard:.40,react:.48,damage:.78,pool:['cross','punch','launch','frontKick','roundhouse']},
 {clock:.44,guard:.46,react:.56,damage:.88,pool:['cross','launch','frontKick','throw','roundhouse','punch']},
 {clock:.37,guard:.52,react:.65,damage:.96,pool:['cross','launch','frontKick','roundhouse','throw','cross']},
 {clock:.29,guard:.60,react:.76,damage:1.08,pool:['cross','launch','frontKick','roundhouse','throw','cross','launch']}];
let ladder=null; // {player,opponents:[fighter...],stage,startedAt,stageWins}
const isBossStage=()=>mode==='ladder'&&ladder&&ladder.stage===ladder.opponents.length-1;
const cpuCfg=()=>(mode==='ladder'&&ladder)?LADDER_STAGES[Math.min(ladder.stage,LADDER_STAGES.length-1)]:DIFFICULTY[cpuDifficulty];
const RECORDS_KEY='ftf-records-v1';
let records={wins:0,losses:0,kos:0,bestCombo:0,ladderBestStage:0,ladderClears:0,fastestClearMs:null};
try{records={...records,...JSON.parse(localStorage.getItem(RECORDS_KEY)||'{}')};}catch{}
function saveRecords(){try{localStorage.setItem(RECORDS_KEY,JSON.stringify(records));}catch{}readOnlyState.records={...records};renderRecords();}
function recordsText(){
 const bits=[`W ${records.wins} · L ${records.losses} · KO ${records.kos}`,`BEST COMBO x${records.bestCombo}`];
 bits.push(records.ladderClears?`LADDER CLEARED x${records.ladderClears}`:`LADDER BEST STAGE ${records.ladderBestStage}/6`);
 if(records.fastestClearMs)bits.push('FASTEST CLEAR '+Math.round(records.fastestClearMs/1000)+'s');
 return bits.join(' · ');
}
function renderRecords(){for(const id of ['records-line','result-records']){const el=document.getElementById(id);if(el)el.textContent=recordsText();}}
let tutorialTimer=0;
function showTutorial(){
 if(lab||localStorage.getItem('ftf-tutorial-seen'))return;
 const el=document.getElementById('tutorial-prompt');el.hidden=false;readOnlyState.tutorialVisible=true;
 clearTimeout(tutorialTimer);tutorialTimer=setTimeout(dismissTutorial,12000);
}
function dismissTutorial(){
 const el=document.getElementById('tutorial-prompt');if(!el||el.hidden)return;
 el.hidden=true;readOnlyState.tutorialVisible=false;clearTimeout(tutorialTimer);
 try{localStorage.setItem('ftf-tutorial-seen','1');}catch{}
}
const titleShownAt = performance.now();
let walkDirection = 0, guardHeld = false, currentHealth = 100, enemyHealth = 100, enemyMaxHp = 100, audioPrepared, musicBuffer;
let animationTime = 0, stateTimer = 60, statusTimeout, statusDeadline=0, guardTimeout, fpsFrames = 0, fpsElapsed = 0;
let koHold = 0;
const tempVector = new THREE.Vector3();
const inspectRig = new URLSearchParams(location.search).has('inspect');
const sfxFiles = { punch: 'punch.ogg', kick: 'kick.ogg', block: 'shield-block.ogg', fall: 'body-fall.ogg', whoosh: 'sword-swing.ogg' };

function announce(text, ms = 800, speech = true) {
  if(soundEnabled&&crowdGain&&audioContext&&(text==='K.O.'||text==='YOU WIN')){const t=audioContext.currentTime;crowdGain.gain.cancelScheduledValues(t);crowdGain.gain.setValueAtTime(.16,t);crowdGain.gain.exponentialRampToValueAtTime(.045,t+2.2);readOnlyState.crowdSwell=text;}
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
const attackNames={punch:'Diagonal slash',cross:'Weapon thrust',roundhouse:'Roundhouse',frontKick:'Front kick',launch:'Overhead chop',throw:'Throw'};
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
 const hp=[currentHealth/selected[0].hp,enemyHealth/enemyMaxHp],i=by-1;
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
let announcerVoice=null;
function pickAnnouncerVoice(){const voices=window.speechSynthesis?.getVoices()||[];announcerVoice=voices.find(v=>/^en(-|_)/i.test(v.lang)&&/male|daniel|alex|fred|ralph|david|george/i.test(v.name))||voices.find(v=>/^en(-|_)/i.test(v.lang))||voices[0]||null;readOnlyState.announcerVoice=announcerVoice?.name||'synth-fallback';}
if('speechSynthesis' in window){pickAnnouncerVoice();window.speechSynthesis.addEventListener?.('voiceschanged',pickAnnouncerVoice);}
function announcerTone(phrase){if(!audioContext||!masterGain)return;const base=phrase.includes('K.O')?196:phrase.includes('Fight')?523:392;for(let i=0;i<2;i++){const o=audioContext.createOscillator(),g=audioContext.createGain(),t=audioContext.currentTime+i*.14;o.type='square';o.frequency.value=base*(i?1.5:1);g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g).connect(masterGain);o.start(t);o.stop(t+.17);}}
function speakAnnouncer(phrase) {
  if (!soundEnabled || !phrase) return;
  if(!('speechSynthesis' in window)){announcerTone(phrase);return;}
  if(!announcerVoice)pickAnnouncerVoice();
  window.speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(phrase);
  line.lang = announcerVoice?.lang||'en-US'; line.rate = 1.02; line.pitch = .78; line.volume = Math.max(.05,masterVolume);
  if (announcerVoice) line.voice = announcerVoice;
  line.onerror=()=>announcerTone(phrase);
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
  if(!masterGain){masterGain=audioContext.createGain();masterGain.gain.value=masterVolume;masterGain.connect(audioContext.destination);}
  if (audioContext.state === 'suspended') audioContext.resume();
}
function uiClick(){if(!soundEnabled||!audioContext||!masterGain)return;const o=audioContext.createOscillator(),g=audioContext.createGain(),t=audioContext.currentTime;o.type='triangle';o.frequency.setValueAtTime(880,t);o.frequency.exponentialRampToValueAtTime(660,t+.05);g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g).connect(masterGain);o.start(t);o.stop(t+.07);}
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
  readOnlyState.audio = 'on'; soundButton.textContent = 'SOUND ON'; soundButton.setAttribute('aria-label', 'Turn sound off');document.querySelector('#options-sound').textContent='SOUND: ON';
  if (!music && musicBuffer) {
    music = audioContext.createBufferSource(); music.buffer = musicBuffer; music.loop = true;
    musicGainNode = audioContext.createGain(); musicGainNode.gain.value = screen==='fight'?.065:.11;
    music.connect(musicGainNode).connect(masterGain); music.start();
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
 crowdSource.connect(filter).connect(crowdGain).connect(masterGain);crowdSource.start();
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
  const gain = audioContext.createGain(); gain.gain.value = {punch:1.15,kick:1.05,fall:1.25,block:.8,whoosh:.45}[name]||.82;
  source.connect(gain).connect(masterGain); source.start();
}
function footstep(){
 if(!soundEnabled||!audioContext)return;
 const o=audioContext.createOscillator(),g=audioContext.createGain(),t=audioContext.currentTime;
 o.type='triangle';o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(40,t+.06);
 g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.001,t+.075);
 o.connect(g).connect(masterGain);o.start(t);o.stop(t+.08);o.onended=()=>{o.disconnect();g.disconnect();};
}
function toolTip(root,limb){
 const tool=(root.userData.chefTools||[]).find(t=>skeletonKey(t.parent?.name||'')===skeletonKey(limb));
 if(!tool)return null;root.updateMatrixWorld(true);
 return tool.localToWorld(new THREE.Vector3(0,tool.userData.tipY||.5,0));
}
function spawnSwing(root,name){
 const spec=attackSpec[name];if(!spec||!/Hand/.test(spec.limb))return;
 // Sam thrusts with the right cleaver; everyone else's weapon hand is left.
 const limb=name==='cross'&&(root.userData.chefTools||[]).some(t=>/Right/.test(t.name))?'RightHand':spec.limb;
 const tip=toolTip(root,limb);if(!tip)return; // bare-handed Dessert: no trail
 bursts.push({point:tip,limb,age:0,fresh:true,swing:true,trail:[tip.clone()],owner:root});
 readOnlyState.weaponSwing=name;
}
function contactPoint(attacker,defender,limb){
 attacker.updateMatrixWorld(true);const p=toolTip(attacker,limb)||findBone(attacker,limb)?.getWorldPosition(new THREE.Vector3())||attacker.position.clone().setY(1.3);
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
soundButton.textContent = 'SOUND OFF';
soundButton.setAttribute('aria-label', 'Turn sound on');document.querySelector('#options-sound').textContent='SOUND: OFF';
soundButton.addEventListener('click', () => {
  if (!audioUnlocked) { turnSoundOn(); return; }
  if (soundEnabled) {
    soundEnabled = false; soundPreference = false; readOnlyState.audio = 'off';
    soundButton.textContent = 'SOUND OFF'; soundButton.setAttribute('aria-label', 'Turn sound on');document.querySelector('#options-sound').textContent='SOUND: OFF';
    if (music) { music.stop(); music = null; musicGainNode=null; }
    stopCrowdBed();window.speechSynthesis?.cancel();
    audioContext.suspend();
  } else { soundPreference = true; turnSoundOn(); }
});
document.addEventListener('pointerdown', () => unlockAudio(), { passive: true });

function playAnimation(name, loop = false, instant = false) {
  const next = name==='dash'&&dashMode==='sidestep'?(actorRoot.userData.stepClips?.[-facing*stepDirection<0?0:1]||clips.dash):name==='dash'&&dashMode==='forward'?(actorRoot.userData.forwardClip||clips.dash):clips[name]; if (!next || !mixer) return;
  const nextAction = mixer.clipAction(next);
  // Keep the lab's frame-zero contract; live combat blends without delaying input.
  const blend = lab ? .16 : ['hit','block'].includes(name) ? .07 : ['walk','idle'].includes(name) ? .16 : .10;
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
 cross: {sound:'punch', damage:8, gain:14, at:.5, limb:'LeftHand'},
 roundhouse: {sound:'kick', damage:12, gain:16, at:.42, limb:'RightFoot', heavy:true},
 frontKick: {sound:'kick', damage:9, gain:14, at:.45, limb:'RightFoot'},
 launch: {sound:'punch', damage:7, gain:22, at:.48, limb:'LeftHand', heavy:true},
 throw: {sound:'fall', damage:0, gain:0, at:.62, limb:'RightHand', heavy:true},
 ult: {sound:'kick', damage:12, gain:0, at:.72, limb:'LeftFoot', heavy:true}
};
let ultimateStage=-1;
let ultimateSequence=[{name:"launch",seconds:.5},{name:"cross",seconds:.55},{name:"roundhouse",seconds:.65},{name:"ult",seconds:.95}];
let dashDirection=1, dashMode="forward", stepDirection=1, dashGuard=false;
const arenaLimit=4.2, contactDistance=.92;
let pendingAttack=null;
let running=null, impacted=false, synergy=0, combo=0, lastImpact=-Infinity, ready=false;
let slowRemaining=0, comboDamage=0, readoutUntil=0;
const reactions=[];
let gameTime=0, stopRemaining=0, shake=0, cinematic=0, facing=1, turnFrom=Math.PI/2, turnElapsed=.15, flashRemaining=0;
let stepDistance=0, lastStepAt=0;
const events=[];
let eventSerial=0;
function record(type,name) { events.push({id:++eventSerial,type,name,time:+gameTime.toFixed(3),wall:performance.now()}); if(events.length>160) events.shift(); readOnlyState.events=events.map(e=>({...e})); }
function recordStop(step) { const time=activeAction?.time; readOnlyState.stopSamples=(readOnlyState.stopSamples||0)+1; readOnlyState.stopTimeDrift=Math.max(readOnlyState.stopTimeDrift||0,Math.abs(time-readOnlyState.stoppedAnimationTime)); readOnlyState.stoppedSeconds=(readOnlyState.stoppedSeconds||0)+step; readOnlyState.stoppedAnimationTime=activeAction?.time; }
const meterEls={synergy:document.querySelector('#synergy'),label:document.querySelector('#combat-hud > span'),combo:document.querySelector('#combo'),ult:document.querySelector('#ult-ready'),p2:document.querySelector('#p2-meter'),readout:document.querySelector('#combat-readout'),flash:document.querySelector('#impact-flash')};
const meterCache={};
function setText(el,key,text){if(meterCache[key]!==text){meterCache[key]=text;el.textContent=text;}}
function updateMeter() {
 if(combo>records.bestCombo){records.bestCombo=combo;saveRecords();}
 ready=ready || synergy>=100 || combo>=10;
 const syn=Math.round(synergy);
 if(meterCache.synergy!==syn){meterCache.synergy=syn;meterEls.synergy.style.width=syn+'%';setText(meterEls.label,'label','P1 SYNERGY '+syn+'%');}
 setText(meterEls.combo,'combo','COMBO x'+combo);
 setText(meterEls.ult,'ult',ready?'P1 ULT READY':'P1 ULT LOCKED');
 Object.assign(readOnlyState,{synergy,combo,ultReady:ready,queueLength:pendingAttack?1:0,ultimateStage,ultimateActive:ultimateStage>=0,gameTime,facing,yaw:actorRoot?.rotation.y,hitStop:stopRemaining,cinematic,shake,cameraDistance:camera.position.z});
}
function action(name) {
 dismissTutorial();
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
  dashDirection=ultimateStage>=0?facing:walkDirection||facing;
  dashMode=forceSidestep||guardHeld?'sidestep':dashDirection===-facing?'backdash':'forward';
  if(dashMode==='sidestep'){stepDirection=actorRoot.position.z>0?-1:1;actorRoot.userData.stepStartZ=actorRoot.position.z;}
  record('movement',dashMode);readOnlyState.dashMode=dashMode;
 }
 if(name!=='dash')guardHeld=false;
 running=name;impacted=false;dashGuard=name==='dash'&&dashMode!=='forward';
 playAnimation(name,false,instant);
 const cadence={punch:.48,cross:.5,roundhouse:.9,frontKick:.8,launch:.8,throw:1,jump:1.15,dash:lab?.65:.28};
 const duration=seconds||cadence[name];
 if(duration)activeAction.setEffectiveTimeScale(activeAction.getClip().duration/duration);
 if(name==='dash'&&dashMode==='backdash'&&!lab){activeAction.time=clips.dash.duration-.00001;activeAction.setEffectiveTimeScale(-clips.dash.duration/duration);}
 if(!lab&&screen==='fight'&&ultimateStage<0&&attackNames[name]){depth.history.push(name);if(depth.history.length>12)depth.history.shift();readOnlyState.attackHistory=[...depth.history];}
 if(['punch','cross','launch'].includes(name)&&(actorRoot.userData.chefTools||[]).length)playSound('whoosh');spawnSwing(actorRoot,name);record('start',name);updateMeter();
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
 if(lab){enemyHealth=Math.max(0,enemyHealth-(ultimateStage>=0&&!finisher?0:spec.damage));setHealth(rivalHealth,rivalGhost,enemyHealth);}
 else if(opponent && Math.abs(actorRoot.position.z-opponent.root.position.z)<.42 && Math.abs(actorRoot.position.x-opponent.root.position.x)<(finisher?2.5:running==='throw'?1.15:1.62)) {
  const blocked=(opponent.guard||opponent.dashGuard)&&running!=='throw'&&!(running==='frontKick'&&opponent.name==='dash');const damage=(finisher?16:running==='throw'?12:spec.damage*(ultimateStage>=0?.5:1))*selected[0].power*(blocked?.15:1);
  enemyHealth=Math.max(0,enemyHealth-damage);playerConnected=true;opponent.synergy=Math.min(100,opponent.synergy+5);
  if(blocked){playSound('block');opponent.root.position.x+=Math.sign(opponent.root.position.x-actorRoot.position.x)*.2;opponent.recovery=.18;opponent.move=0;blockEffect(opponent.root);}else if(opponent.stage<0){
   const counter=opponent.attacking&&attackSpec[opponent.name];
   opponent.attacking=false;opponent.move=0;opponent.play(enemyHealth<=0?'ko':'hit',false,running==='throw'?.72:.4);opponent.recovery=running==='throw'?.74:.42;
   if(enemyHealth>0)react(opponent.root,running,counter);
   showCombo(damage,counter,1);
  }
  if(!blocked)landedHit(actorRoot,opponent.root,spec.limb);
  setHealth(rivalHealth,rivalGhost,100*enemyHealth/enemyMaxHp);readOnlyState.lastHit={by:1,blocked,damage};contextualHit(1,blocked);
 }
 if(ultimateStage<0&&playerConnected&&!readOnlyState.lastHit?.blocked) { combo=gameTime-lastImpact<=1.6?combo+1:1; lastImpact=gameTime;synergy=Math.min(100,synergy+spec.gain); }else if(ultimateStage<0&&playerConnected){synergy=Math.min(100,synergy+2);}
 readOnlyState.stoppedAnimationTime=activeAction.time; stopRemaining=lab?(finisher?.14:.08):playerConnected?(finisher?.14:readOnlyState.lastHit?.blocked?.04:spec.heavy?.09:.055):0; shake=playerConnected||lab?(finisher?.16:spec.heavy?.065:.032):0;
 const bone=findBone(actorRoot,spec.limb);
 actorRoot.updateMatrixWorld(true);
 readOnlyState.impactFeedback={name:running,stopSeconds:stopRemaining,shake,cinematic};
 const point=bone?bone.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(actorRoot.position.x+facing*.7,1.2,0);
  spawnBurst(point,finisher);if(playerConnected){bursts.at(-1).point.copy(contactPoint(actorRoot,opponent.root,spec.limb));bursts.at(-1).contact=true;bursts.at(-1).limb=null;flashRemaining=.18;document.querySelector('#impact-flash').style.opacity=finisher?'.08':'.16';if(!readOnlyState.lastHit?.blocked&&(finisher||spec.heavy||spec.damage>=10))triggerCrowdReaction(enemyHealth<=0?'ko':'hit');}record('impact',running);updateMeter();
 window.dispatchEvent(new CustomEvent('combat-impact',{detail:{name:running}}));
}
function doGuard(on) {
  if ((!lab&&screen!=='fight') || readOnlyState.fightersReady===0 || readOnlyState.phase === 'ko' || ultimateStage>=0) return;
  if(on&&running&&attackSpec[running])return; // guard cannot cancel own attack
  guardHeld = on;
  if (on) {
    pendingAttack=null;updateMeter();
    readOnlyState.phase = 'play'; playAnimation('block', true, true);
  } else {
    clearTimeout(guardTimeout); guardTimeout = null;
    if (!running && readOnlyState.phase === 'play' && walkDirection === 0) playAnimation('idle', true);
  }
}
function beginKo() {
  if (readOnlyState.fightersReady===0 || ultimateStage>=0) return;
  running=null; clearTimeout(guardTimeout); guardTimeout = null; guardHeld = false; walkDirection = 0;
  readOnlyState.phase = 'ko'; currentHealth = 0; setHealth(playerHealth,playerGhost,0);
  playAnimation('ko'); announce('KNOCKOUT', 1600); koHold = 0;
  const koAt=new URLSearchParams(location.search).get('koAt');
  if(inspectRig&&koAt&&activeAction)activeAction.time=Math.min(+koAt,activeAction.getClip().duration-.01);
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
    case 'a': case 'arrowleft': dismissTutorial(); walkDirection = -1; break;
    case 'd': case 'arrowright': dismissTutorial(); walkDirection = 1; break;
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
// Sturdy illustration bodies (Rey 15 Dec): wardrobe morphs bind geometry wide/upright.
function buildRig(gltf,loadedFbx,fighter,riggedSource){
 const actorRoot=gltf.scene;scene.add(actorRoot);actorRoot.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(actorRoot),height=bounds.max.y-bounds.min.y;
 actorRoot.scale.setScalar(1.78/height);actorRoot.position.y=-bounds.min.y*actorRoot.scale.y;actorRoot.updateMatrixWorld(true);
 const skins=[];actorRoot.traverse(o=>{if(o.isSkinnedMesh)skins.push(o);});
 const mainSkin=skins.reduce((largest,o)=>!largest||o.geometry.attributes.position.count>largest.geometry.attributes.position.count?o:largest,null);
 if(!mainSkin)throw new Error(fighter.name+' has no skin');
 const clips={};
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
 actorRoot.updateMatrixWorld(true);dressChef(actorRoot,mainSkin,fighter);
 // Equipment keeps the fitted hand socket but must not change body scale/floor.
 const chefTools=actorRoot.userData.chefTools.map(object=>({object,parent:object.parent}));
 for(const {object,parent}of chefTools)parent.remove(object);
 const mixer=new THREE.AnimationMixer(mainSkin);
 mixer.clipAction(clips.idle).play();mixer.update(.25);actorRoot.updateMatrixWorld(true);
 for(const mesh of skins)mesh.computeBoundingBox();
 const posed=new THREE.Box3().setFromObject(actorRoot),posedHeight=posed.max.y-posed.min.y;
 actorRoot.scale.multiplyScalar(1.88/posedHeight);actorRoot.updateMatrixWorld(true);
 for(const mesh of skins)mesh.computeBoundingBox();
 const floorY=-new THREE.Box3().setFromObject(actorRoot).min.y;
 actorRoot.position.y+=floorY-.015;actorRoot.userData.floorY=actorRoot.position.y;
 for(const {object,parent}of chefTools)parent.add(object);
 mixer.stopAllAction();
 // Weapon fighting, baked per chef (Rey 16 Dec): the captured punch/cross/
 // uppercut read as boxing, so the striking arm is re-aimed along real weapon
 // paths — diagonal slash, straight thrust, overhead chop — each with a
 // windup, a contact point at the impact clock, and a follow-through past the
 // target before recovering to guard. Rey 16 Dec: the body stays upright and
 // fixed — hips/legs/head never turn or lean; only a slight Tekken-style
 // shoulder turn (spine, ~9 degrees peak) plus the striking arm and weapon
 // move. Bodies/models untouched. Dessert is bare-handed: same
 // paths, palm instead of a blade. Sam alternates cleavers (slash left,
 // thrust right, chop left).
 {
  const style={taco:{amp:1.05,arc:.16},ramen:{amp:.95,arc:.22},kebab:{amp:.9,arc:.08},dessert:{amp:.85,arc:.12},sashimi:{amp:.92,arc:.06},smoke:{amp:1.18,arc:.14}}[fighter.id]||{amp:1,arc:.12};
  const boneOf=k=>mainSkin.skeleton.bones.find(b=>skeletonKey(b.name)===k);
  const up=new THREE.Vector3(0,1,0);
  const fwd=new THREE.Vector3(0,0,1).applyQuaternion(actorRoot.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  const side=new THREE.Vector3().crossVectors(up,fwd).normalize(); // character's left
  const swings={
   punch:{hand:fighter.id==='smoke'?'left':'left',keys:[ // diagonal slash, high-left to low-across
    {p:0,off:[.28,.18,.34],dir:[.2,.9,.3],shy:.02},
    {p:.24,off:[.52,.52,-.12],dir:[.45,.95,-.2],shy:.13},
    {p:.42,off:[-.18,.02,.58],dir:[-.55,-.45,.75],shy:-.11},
    {p:.66,off:[-.55,-.48,.34],dir:[-.7,-.6,.25],shy:-.15},
    {p:1,off:[.28,.18,.34],dir:[.2,.9,.3],shy:.02}]},
   cross:{hand:fighter.id==='smoke'?'right':'left',keys:[ // thrust, point first
    {p:0,off:[.24,.14,.3],dir:[0,.75,.65],shy:.02},
    {p:.3,off:[.3,-.08,-.34],dir:[.1,.35,-.4],shy:.12},
    {p:.5,off:[-.02,.06,.8],dir:[-.05,.02,1],shy:-.09},
    {p:.68,off:[-.08,-.02,.86],dir:[-.08,-.1,1],shy:-.11},
    {p:1,off:[.24,.14,.3],dir:[0,.75,.65],shy:.02}]},
   launch:{hand:'left',keys:[ // overhead chop
    {p:0,off:[.28,.18,.34],dir:[.2,.9,.3],shy:.02},
    // Sashimi's long yanagiba hid behind his head on the generic chop
    // windup (Rey 16 Dec): raise it out to his left and forward instead,
    // blade up-forward beside the head, never behind it.
    fighter.id==='sashimi'
     ?{p:.28,off:[.42,.72,.22],dir:[.38,1,.5],shy:.1}
     :{p:.28,off:[.18,.78,-.16],dir:[-.1,1,-.35],shy:.1},
    {p:.48,off:[.02,.12,.66],dir:[0,-.25,.95],shy:-.07},
    {p:.7,off:[-.12,-.58,.42],dir:[-.15,-.85,.4],shy:-.1},
    {p:1,off:[.28,.18,.34],dir:[.2,.9,.3],shy:.02}]}
  };
  const sampleKeys=(keys,phase)=>{
   let a=keys[0],b=keys[keys.length-1];
   for(let i=1;i<keys.length;i++)if(phase<=keys[i].p){a=keys[i-1];b=keys[i];break;}
   const span=Math.max(1e-5,b.p-a.p),raw=THREE.MathUtils.clamp((phase-a.p)/span,0,1);
   // Ease into the windup, accelerate through contact, settle on recovery.
   const t=b.p<=.5?raw*raw*(3-2*raw):1-Math.pow(1-raw,2.2);
   const mix=(x,y)=>x+(y-x)*t;
   const off=[mix(a.off[0],b.off[0]),mix(a.off[1],b.off[1]),mix(a.off[2],b.off[2])];
   // Arc bulge so the hand travels a curve, not a straight punch line.
   off[1]+=Math.sin(raw*Math.PI)*style.arc*(b.p<=.7?1:.4);
   return{off,dir:[mix(a.dir[0],b.dir[0]),mix(a.dir[1],b.dir[1]),mix(a.dir[2],b.dir[2])],shy:mix(a.shy,b.shy)};
  };
  const rotateWorld=(bone,q)=>{const world=bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(q);bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));actorRoot.updateMatrixWorld(true);};
  for(const [name,swing] of Object.entries(swings)){
   const clip=clips[name],handSide=swing.hand,otherSide=handSide==='left'?'right':'left';
   const arm=boneOf(handSide+'arm'),elbow=boneOf(handSide+'forearm'),hand=boneOf(handSide+'hand');
   const tool=(actorRoot.userData.chefTools||[]).find(t=>skeletonKey(t.parent?.name||'')===handSide+'hand');
   // Freeze the body at the idle guard for this attack: hips, spine, neck,
   // head and legs keep the guard pose, as does the non-striking arm. Below,
   // only a slight shoulder turn is added back on spine/spine1 (Tekken-style),
   // plus the striking arm/forearm/hand aim.
   const otherCap=otherSide[0].toUpperCase()+otherSide.slice(1);
   for(const track of clip.tracks){
    const body=/(Hips|Spine|Neck|Head|UpLeg|Leg|Foot|Toe)/.test(track.name);
    const freeArm=new RegExp(otherCap+'(Shoulder|Clavicle|Arm|ForeArm|Hand|Finger)').test(track.name);
    const strikingShoulder=new RegExp((handSide[0].toUpperCase()+handSide.slice(1))+'(Shoulder|Clavicle)').test(track.name);
    if(!body&&!freeArm&&!strikingShoulder)continue;
    const guard=clips.idle.tracks.find(t=>t.name===track.name);if(!guard)continue;
    const value=guard.createInterpolant().evaluate(0),size=track.getValueSize();
    for(let i=0;i<track.times.length;i++)track.values.set(value,i*size);
   }
   const spine1=boneOf('spine1');
   const tracks={};
   for(const b of [arm,elbow,hand,spine,spine1]){
    if(!b)continue;const track=clip.tracks.find(t=>t.name===`.bones[${b.name}].quaternion`);
    if(track)tracks[b.name]={bone:b,track,values:[]};
   }
   const times=clip.tracks.find(t=>t.name.endsWith('quaternion'))?.times||[];
   const poseMixer=new THREE.AnimationMixer(mainSkin),poseAction=poseMixer.clipAction(clip);
   poseAction.setLoop(THREE.LoopOnce,1);poseAction.clampWhenFinished=true;poseAction.play();
   for(const time of times){
    poseMixer.setTime(time);actorRoot.updateMatrixWorld(true);
    const phase=time/clip.duration,key=sampleKeys(swing.keys,phase);
    // Slight Tekken shoulder turn only: hips/head/legs stay fixed upright.
    const shy=key.shy*(handSide==='right'?-1:1);
    for(const [b,share] of [[spine,.55],[spine1,.45]])if(b)rotateWorld(b,new THREE.Quaternion().setFromAxisAngle(up,shy*share));
    // Aim the striking arm at the weapon-path hand target (two-bone).
    const shoulder=arm.getWorldPosition(new THREE.Vector3());
    const mirror=handSide==='right'?-1:1;
    const target=shoulder.clone()
     .addScaledVector(side,key.off[0]*mirror*style.amp)
     .addScaledVector(up,key.off[1]*style.amp)
     .addScaledVector(fwd,key.off[2]);
    const reach=arm.getWorldPosition(new THREE.Vector3()).distanceTo(elbow.getWorldPosition(new THREE.Vector3()))
     +elbow.getWorldPosition(new THREE.Vector3()).distanceTo(hand.getWorldPosition(new THREE.Vector3()));
    const toTarget=target.clone().sub(shoulder),dist=THREE.MathUtils.clamp(toTarget.length(),reach*.35,reach*.985);
    target.copy(shoulder).addScaledVector(toTarget.normalize(),dist);
    for(let pass=0;pass<3;pass++){
     const handPos=hand.getWorldPosition(new THREE.Vector3());
     const aim=new THREE.Quaternion().setFromUnitVectors(handPos.sub(shoulder).normalize(),target.clone().sub(shoulder).normalize());
     rotateWorld(arm,aim);
     const elbowPos=elbow.getWorldPosition(new THREE.Vector3()),handPos2=hand.getWorldPosition(new THREE.Vector3());
     const bend=new THREE.Quaternion().setFromUnitVectors(handPos2.sub(elbowPos).normalize(),target.clone().sub(elbowPos).normalize());
     bend.slerp(new THREE.Quaternion(),.25);rotateWorld(elbow,bend);
    }
    // Grip logic (Rey 16 Dec): a held weapon continues the forearm line
    // (elbow -> hand) with a straight wrist — never pointing up while the
    // hand points down. Allow only a slight lead toward the swing tangent.
    const swingDir=side.clone().multiplyScalar(key.dir[0]*mirror).addScaledVector(up,key.dir[1]).addScaledVector(fwd,key.dir[2]).normalize();
    const forearmDir=hand.getWorldPosition(new THREE.Vector3()).sub(elbow.getWorldPosition(new THREE.Vector3())).normalize();
    const wantDir=forearmDir.lerp(swingDir,.18).normalize();
    let haveDir;
    if(tool){actorRoot.updateMatrixWorld(true);haveDir=tool.localToWorld(new THREE.Vector3(0,tool.userData.tipY||.5,0)).sub(hand.getWorldPosition(new THREE.Vector3())).normalize();}
    else haveDir=new THREE.Vector3(0,1,0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const orient=new THREE.Quaternion().setFromUnitVectors(haveDir,wantDir);
    rotateWorld(hand,orient);
    for(const entry of Object.values(tracks))entry.values.push(...entry.bone.quaternion.toArray());
   }
   poseMixer.stopAllAction();poseMixer.uncacheRoot(mainSkin);
   // Track times may differ per bone; only write when counts line up.
   for(const entry of Object.values(tracks))
    if(entry.values.length===entry.track.values.length)entry.track.values.set(entry.values);
  }
  for(const {b,q,p}of rest){b.quaternion.copy(q);b.position.copy(p);}
  actorRoot.updateMatrixWorld(true);
 }
 const rig={root:actorRoot,skin:mainSkin,clips,mixer,bones:25,fighter,retargetMap:nameMap};
 actorRoot.visible=false;return rig;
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
  const yieldFrame=()=>new Promise(r=>setTimeout(r,0));
  for(let i=0;i<activeRoster.length;i++){const f=activeRoster[i];
    const model=await modelJobs[i];
    await yieldFrame();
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
    await yieldFrame();
  }
  // audio keeps decoding in background; never blocks fighters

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
// Straight-wrist grip correction: rotate each weapon hand so the tool's long
// axis continues the forearm direction (elbow -> hand). Applied to the select
// portrait (arms hang down, so tools point down-forward beside the leg, not
// up) and every rendered fight frame (guard, attacks, block, hit, ult), so a
// weapon can never point opposite to the hand holding it.
const _grip={handPos:new THREE.Vector3(),elbowPos:new THREE.Vector3(),forearm:new THREE.Vector3(),toolDir:new THREE.Vector3(),tip:new THREE.Vector3(),q:new THREE.Quaternion(),world:new THREE.Quaternion(),elbowQ:new THREE.Quaternion()};
function alignWeaponGrips(root){
 const tools=root?.userData?.chefTools;if(!tools?.length)return 0;
 let worst=0;
 for(const tool of tools){
  const hand=tool.parent,elbow=hand?.parent;if(!hand||!elbow)continue;
  hand.updateWorldMatrix(true,true);
  hand.getWorldPosition(_grip.handPos);elbow.getWorldPosition(_grip.elbowPos);
  _grip.forearm.copy(_grip.handPos).sub(_grip.elbowPos).normalize();
  _grip.tip.set(0,tool.userData.tipY||.5,0);tool.localToWorld(_grip.tip);
  _grip.toolDir.copy(_grip.tip).sub(_grip.handPos).normalize();
  _grip.q.setFromUnitVectors(_grip.toolDir,_grip.forearm);
  hand.getWorldQuaternion(_grip.world);_grip.world.premultiply(_grip.q);
  elbow.getWorldQuaternion(_grip.elbowQ);
  hand.quaternion.copy(_grip.elbowQ.invert().multiply(_grip.world));
  hand.updateWorldMatrix(false,true);
  hand.getWorldPosition(_grip.handPos);elbow.getWorldPosition(_grip.elbowPos);
  _grip.forearm.copy(_grip.handPos).sub(_grip.elbowPos).normalize();
  _grip.tip.set(0,tool.userData.tipY||.5,0);tool.localToWorld(_grip.tip);
  _grip.toolDir.copy(_grip.tip).sub(_grip.handPos).normalize();
  worst=Math.max(worst,THREE.MathUtils.radToDeg(_grip.forearm.angleTo(_grip.toolDir)));
 }
 return worst;
}
function renderStaticPortrait(sourceRoot,fighter){
 const portraitScene=new THREE.Scene();portraitScene.background=new THREE.Color('#484458');
 portraitScene.add(new THREE.HemisphereLight('#fff1d1','#9692ab',1.8));const light=new THREE.DirectionalLight('#fff3df',2.6);light.position.set(-2,3,4);portraitScene.add(light);
 const clone=SkeletonUtils.clone(sourceRoot);clone.visible=true;clone.rotation.set(0,0,0);
 // Cloned skins retain stale pose bounds until their bone matrices are updated.
 clone.updateMatrixWorld(true);clone.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();}});
 const bounds=new THREE.Box3().setFromObject(clone),height=Math.max(.01,bounds.max.y-bounds.min.y);clone.scale.multiplyScalar(1.88/height);clone.updateMatrixWorld(true);
 const fitted=new THREE.Box3().setFromObject(clone),center=fitted.getCenter(new THREE.Vector3());
 clone.position.add(new THREE.Vector3(-center.x,-fitted.min.y,-center.z));portraitScene.add(clone);
 const skins=[];clone.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});
 const skin=skins.reduce((a,b)=>!a||b.geometry.attributes.position.count>a.geometry.attributes.position.count?b:a,null);
 dressChef(clone,skin,fighter);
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
 // Simple distinct select pose per chef (Rey 16 Dec): still normal standing,
 // hands at waist height, never raised — only arm angles/yaw differ so the
 // six cards do not all look the same. [arm, forearm] per side, x mirrored
 // by sign (Right -, Left +). Weapon keeps following the forearm below.
 const poses={
  taco:{yaw:-.30,Right:[[.52,-.80,.15],[.15,-.20,.95]],Left:[[.45,-.88,.05],[.25,-.62,.55]]},
  ramen:{yaw:-.10,Right:[[.30,-.92,.25],[-.45,-.35,.85]],Left:[[.30,-.92,.25],[.45,-.35,.85]]},
  kebab:{yaw:-.38,Right:[[.70,-.70,.10],[-.95,-.15,.45]],Left:[[.42,-.90,.05],[.20,-.68,.48]]},
  dessert:{yaw:-.18,Right:[[.85,-.65,.05],[.55,-.45,.55]],Left:[[.55,-.82,.15],[-.55,-.30,.85]]},
  sashimi:{yaw:-.06,Right:[[.28,-.94,.18],[-.25,-.55,.80]],Left:[[.28,-.94,.18],[.05,-.60,.80]]},
  smoke:{yaw:-.20,Right:[[.30,-.92,.05],[.02,-.85,.35]],Left:[[.30,-.92,.05],[.02,-.85,.35]]},
 };
 const pose=poses[fighter.id]||poses.taco;
 for(const side of ['Right','Left']){
  const arm=portraitBone(side+'Arm'),forearm=portraitBone(side+'ForeArm'),hand=portraitBone(side+'Hand'),sign=side==='Right'?-1:1;
  if(!arm||!forearm||!hand)continue;
  const [a,f]=pose[side];
  aimBone(arm,forearm,new THREE.Vector3(sign*a[0],a[1],a[2]));
  aimBone(forearm,hand,new THREE.Vector3(sign*f[0],f[1],f[2]));
 }
 clone.rotation.y=pose.yaw;clone.updateMatrixWorld(true);
 // Arms hang down in the select pose, so each tool continues the forearm
 // downward beside the leg (straight wrist) — never forced upright against
 // a downward hand (Rey 16 Dec grip logic).
 alignWeaponGrips(clone);
 // Half-body portrait (Rey 16 Dec): waist up only.
 const cam=new THREE.PerspectiveCamera(34,1,.1,20);cam.position.set(0,1.40,2.22);cam.lookAt(0,1.34,0);
 const shadows=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;renderer.setSize(176,176,false);renderer.render(portraitScene,cam);
 const image=canvas.toDataURL('image/png');resize();renderer.shadowMap.enabled=shadows;portraitScene.clear();return image;
}
function usePlayer(rig){actorRoot=rig.root;mixer=rig.mixer;clips=rig.clips;clipList=Object.values(clips);actorRoot.visible=true;actorRoot.rotation.y=Math.PI/2;activeAction=null;}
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
let fxDirty=false;
function updateBursts(dt) {
 if(!bursts.length&&flashRemaining<=0&&ultimateStage<0){if(fxDirty){fx.clearRect(0,0,fxCanvas.width,fxCanvas.height);fxDirty=false;readOnlyState.burstVisible=false;}return;}
 fxDirty=true;
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(fxCanvas.width!==w||fxCanvas.height!==h){fxCanvas.width=w;fxCanvas.height=h;}
 fx.clearRect(0,0,w,h);
 const unit=h/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*Math.max(1,Math.abs(camera.position.z)));
 // Guard reads from the block pose itself; no shield outline or BLOCK text (Rey 16 Dec: clutter).
 for(let i=bursts.length-1;i>=0;i--) {
  const b=bursts[i];if(b.fresh)b.fresh=false;else b.age+=b.contact?Math.min(dt,.08):dt;
  const life=b.swing?.22:b.ultimate?1.1:b.contact?.65:.16;if(b.age>life){bursts.splice(i,1);continue;}
  if(b.swing){const tip=toolTip(b.owner,b.limb);if(tip){b.point.copy(tip);b.trail.push(tip);if(b.trail.length>8)b.trail.shift();}}
  if(!b.ultimate&&!b.contact&&b.limb){b.owner.updateMatrixWorld(true);findBone(b.owner,b.limb)?.getWorldPosition(b.point);}
  if(b.ultimate){const source=ultimateEmitter(b.owner,b.fighter);b.point.copy(source.point);b.source=source;b.trail??=[];b.trail.push(source.point.clone());if(b.trail.length>9)b.trail.shift();readOnlyState.ultimateOrigin={chef:b.fighter.id,part:source.name,point:source.point.toArray(),samples:b.trail.length};}
  const p=screenPoint(b.point),q=b.contact?Math.min(1,(life-b.age)/.25):1-b.age/life;
  fx.save();fx.translate(p.x,p.y);
  if(b.swing){
   // No white trail lines (Rey 16 Dec: messy). Only a faint warm glint at
   // the weapon tip; the readable feedback is the contact spark below.
   const r=unit*.035*q;fx.fillStyle=`rgba(255,214,140,${.35*q})`;
   fx.beginPath();fx.arc(0,0,Math.max(1,r),0,Math.PI*2);fx.fill();
  }
  else if(b.blood||b.block){
   // Subtle Tekken-like contact spark only: a few short rays + core flash
   // at the exact contact point, gone in ~0.25s. Block spark is cool
   // blue-white, clean hit spark is warm gold. No ring, shield or text.
   const sparkQ=Math.max(0,1-b.age/.3);
   if(sparkQ>0){
    fx.lineCap='round';
    for(let j=0;j<6;j++){
     const a=j*Math.PI/3+.4,len=unit*(.07+.13*(1-sparkQ))*(j%2?.7:1);
     fx.strokeStyle=b.block?`rgba(170,225,255,${.8*sparkQ})`:`rgba(255,205,110,${.85*sparkQ})`;
     fx.lineWidth=Math.max(1,unit*.012*sparkQ);
     fx.beginPath();fx.moveTo(Math.cos(a)*unit*.015,Math.sin(a)*unit*.015);
     fx.lineTo(Math.cos(a)*len,Math.sin(a)*len);fx.stroke();
    }
    fx.fillStyle=b.block?`rgba(230,248,255,${.7*sparkQ})`:`rgba(255,240,200,${.75*sparkQ})`;
    fx.beginPath();fx.arc(0,0,Math.max(1,unit*.03*sparkQ),0,Math.PI*2);fx.fill();
   }
   if(b.blood){fx.globalAlpha=q*.8;for(let j=0;j<6;j++){const a=j*2.399,travel=unit*(.02+b.age*.18)*(1+j%3*.25);fx.fillStyle=j%2?'#a63143':'#692737';fx.beginPath();fx.ellipse(Math.cos(a)*travel,Math.sin(a)*travel+b.age*b.age*unit*.12,Math.max(1.2,unit*.011*q),Math.max(1,unit*.007*q),a,0,Math.PI*2);fx.fill();}fx.globalAlpha=1;}
  }
  else if(!b.ultimate&&!b.contact) {
   // Plain whiff: nothing drawn. Motion + whoosh carry it; no wind curves.
  } else if(b.ultimate) {drawUltimateFX(fx,b,unit,q,w,h,p);}
  fx.restore();
 }
 if(ultimateStage>=0||bursts.some(b=>b.ultimate)){fx.fillStyle='#050504';fx.fillRect(0,0,w,h*.065);fx.fillRect(0,h*.935,w,h*.065);}
 const flash=meterEls.flash;flashRemaining=Math.max(0,flashRemaining-dt);if(flashRemaining===0&&!bursts.some(b=>b.ultimate&&b.age===0))flash.style.opacity='0';
 readOnlyState.burstVisible=bursts.length>0;readOnlyState.ultimateBurstVisible=bursts.some(b=>b.ultimate);readOnlyState.fireVisible=false;
 readOnlyState.finisherEffects=readOnlyState.ultimateBurstVisible?['impact-sparks','banner','crowd','letterbox']:[];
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
   else{screen='fight';readOnlyState.screen=screen;announce('FIGHT!',1000);showTutorial();simulationWall=performance.now();}
  }return;
 }
 if(!lab&&screen==='finish'){mixer.update(delta);opponent.mixer.update(delta);finishRemaining-=delta;if(finishRemaining<=0&&finishFrames>=3)endRound();return;}
 if(!lab&&screen!=='fight'){if(['title','select'].includes(screen)){if(screen==='select')for(const rig of menuLineup)rig.mixer.update(Math.min(delta,.05));readOnlyState.menuAnimationTime=(readOnlyState.menuAnimationTime||0)+delta;return;}mixer.update(Math.min(delta,.05));if(screen==='title'||screen==='select')readOnlyState.menuAnimationTime=activeAction?.time||0;if((screen==='result'||screen==='title'||screen==='select')&&opponent)opponent.mixer.update(Math.min(delta,.05));return;}
 if(!lab&&roundEnded)return;
    if (koHold > 0) { koHold -= delta; if (koHold <= 0) { currentHealth = 100; setHealth(playerHealth,playerGhost,100); readOnlyState.phase = 'play'; playAnimation('idle', true); announce('STANCE RESET'); } }
    let simDelta=0;
    let remaining=delta;
    for(;remaining>0;) {
      const wallStep=Math.min(1/60,remaining);remaining-=wallStep;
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
    for (const clip of clipList) { const old = mixer.existingAction(clip); if (old && old !== activeAction && old.getEffectiveWeight() < .001) old.stop(); }
    // A charged ULT stays latched until use, including on slow renderers.
    if(performance.now()>readoutUntil&&meterEls.readout.textContent)meterEls.readout.textContent='';
    if(combo && !ready && ultimateStage<0 && gameTime-lastImpact>1.6) combo=0;
    updateMeter();
    readOnlyState.animationTime = Number((activeAction ? activeAction.time : 0).toFixed(3));
    readOnlyState.animationDuration = activeAction ? activeAction.getClip().duration : 0;
    readOnlyState.renderFrames = renderer.info.render.frame;
    readOnlyState.triangles = renderer.info.render.triangles;readOnlyState.drawCalls = renderer.info.render.calls;
    if (walkDirection && readOnlyState.phase === 'play' && !guardHeld && ['walk', 'idle'].includes(readOnlyState.currentAnimation)) {
      actorRoot.position.x = THREE.MathUtils.clamp(actorRoot.position.x + walkDirection * simDelta * (lab?1.38:selected[0].speed*1.45), -arenaLimit, arenaLimit);
      if (readOnlyState.currentAnimation !== 'walk') playAnimation('walk', true);
      activeAction.setEffectiveTimeScale((walkDirection===-facing?-1:1)*(lab?1.38:selected[0].speed*1.45)/(actorRoot.userData.walkSpeed||1));
    }
    const desiredFacing=lab?walkDirection:Math.sign(opponent.root.position.x-actorRoot.position.x)||facing;
    if(desiredFacing && facing!==desiredFacing){facing=desiredFacing;turnFrom=actorRoot.rotation.y;turnElapsed=0;}
    turnElapsed=Math.min(.13,turnElapsed+simDelta);
    actorRoot.rotation.y=THREE.MathUtils.lerp(turnFrom,facing*Math.PI/2,turnElapsed/.13);
    contactShadow.position.x = actorRoot.position.x;contactShadow.position.z=actorRoot.position.z;if(opponent){rivalShadow.position.x=opponent.root.position.x;rivalShadow.position.z=opponent.root.position.z;}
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
       // Grounding diagnostics (Rey 16 Dec: fighters looked like floating):
       // posed-vertex lowest point vs the floor plane (y=-.025), foot/hip
       // bone heights, and where the contact ellipse actually sits.
       let lowY=Infinity,lowXZ=null;const vertex=new THREE.Vector3();
       root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;mesh.skeleton.update();const count=mesh.geometry.attributes.position.count;for(let v=0;v<count;v+=3){mesh.getVertexPosition(v,vertex);vertex.applyMatrix4(mesh.matrixWorld);if(vertex.y<lowY){lowY=vertex.y;lowXZ=[vertex.x,vertex.z];}}});
       const boneY=n=>findBone(root,n)?.getWorldPosition(new THREE.Vector3()).y;
       const shadow=root===actorRoot?contactShadow:rivalShadow;
       measures.push({name:root===actorRoot?selected[0].id:selected[1].id,boneHeightPixels:(top-bottom)*canvas.clientHeight/2,headY:headP?.y,root:root.position.toArray(),rotationX:root.rotation.x,lowY,lowXZ,hipsY:boneY('Hips'),leftFootY:boneY('LeftFoot'),rightFootY:boneY('RightFoot'),shadow:[shadow.position.x,shadow.position.y,shadow.position.z]});
      }readOnlyState.measurements=measures;

    }
    if(!lab){
     const dx=opponent.root.position.x-actorRoot.position.x;if(Math.abs(dx)<contactDistance){const shift=(contactDistance-Math.abs(dx))*.5*(Math.sign(dx)||1);actorRoot.position.x-=shift;opponent.root.position.x+=shift;}
     actorRoot.position.x=THREE.MathUtils.clamp(actorRoot.position.x,-arenaLimit,arenaLimit);opponent.root.position.x=THREE.MathUtils.clamp(opponent.root.position.x,-arenaLimit,arenaLimit);
     stateTimer=Math.max(0,stateTimer-delta);setText(timerLabel,'timer',String(Math.ceil(stateTimer)).padStart(2,'0'));
     readOnlyState.opponent={name:selected[1].name,x:opponent.root.position.x,z:opponent.root.position.z,guard:opponent.guard,animation:opponent.name,time:opponent.active.time,hp:enemyHealth,synergy:opponent.synergy,combo:opponent.combo,ultReady:opponent.synergy>=100||opponent.combo>=10};
     readOnlyState.mode=mode;readOnlyState.screen=screen;
     setText(meterEls.p2,'p2',`P2 SYNERGY ${Math.round(opponent.synergy)}% · COMBO x${opponent.combo} · ${opponent.synergy>=100||opponent.combo>=10?'ULT READY':'ULT LOCKED'}`);
     if((currentHealth<=0||enemyHealth<=0||stateTimer<=0)&&ultimateStage<0&&opponent.stage<0){screen='finish';depthRail.hidden=true;readOnlyState.screen=screen;finishFrames=0;finishRemaining=4.2;releaseControls();const timeUp=stateTimer<=0&&currentHealth>0&&enemyHealth>0;announce(timeUp?'TIME UP':'K.O.',4100);record('round',timeUp?'time':'ko');triggerCrowdReaction('ko');const loser=currentHealth<=0?actorRoot:opponent.root;bursts.length=0;if(!timeUp){const point=new THREE.Vector3(loser.position.x,.3,loser.position.z);bursts.push({point,age:0,fresh:true,contact:true,knockout:true,owner:loser,fighter:loser===actorRoot?selected[0]:selected[1]});playSound('punch');playSound('fall');}if(currentHealth<=0)playAnimation('ko');else if(timeUp)playAnimation('idle',true);if(enemyHealth<=0)opponent.play('ko');else if(timeUp)opponent.play('idle',true);}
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
let simulationWall=performance.now(),simAccumulator=0;const perfEma={simMs:0,renderMs:0,simSteps:0};
const SIM_STEP=1/60;
function advanceSimulation() {
 const now=performance.now(),dt=Math.min((now-simulationWall)/1000,.2);
 simulationWall=now;
 if(document.hidden||paused){simAccumulator=0;return;}
 simAccumulator+=dt;
 let steps=0;
 const simStart=performance.now();while(simAccumulator>=SIM_STEP&&steps<12){updateSimulation(SIM_STEP);simAccumulator-=SIM_STEP;steps++;}if(steps){perfEma.simMs=perfEma.simMs*.9+(performance.now()-simStart)*.1;perfEma.simSteps=steps;readOnlyState.perf={simMs:+perfEma.simMs.toFixed(2),renderMs:+perfEma.renderMs.toFixed(2),simSteps:steps};}
 if(steps===12)simAccumulator=0; // drop backlog: slow frames never queue input delay
 if(steps)followGroundShadows();
}
// Fixed 60Hz simulation on its own timer (was 120Hz): game speed stays
// wall-clock true even when rendering drops frames, and the accumulator
// drops backlog instead of queueing input delay. Input handlers flush via
// advanceSimulation() so pre-press time is never applied to a new clip.
setInterval(()=>{advanceSimulation();if(!document.hidden)padInput.poll();},1000/60);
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
  if (fpsElapsed >= .4) {
    fpsWindow.push(fpsFrames / fpsElapsed); if (fpsWindow.length > 8) fpsWindow.shift();
    readOnlyState.renderFps = Number((fpsWindow.reduce((a, b) => a + b, 0) / fpsWindow.length).toFixed(1));
    const targetRatio=readOnlyState.renderFps<18?.6:readOnlyState.renderFps<30?.7:readOnlyState.renderFps<45?.85:readOnlyState.renderFps<55?1:Math.min(window.devicePixelRatio||1,1.25);
    if(Math.abs(renderer.getPixelRatio()-targetRatio)>.01){renderer.setPixelRatio(targetRatio);resize();readOnlyState.pixelRatio=targetRatio;}
    if(musicGainNode&&audioContext)musicGainNode.gain.setTargetAtTime(screen==='fight'?.065:.11,audioContext.currentTime,.4);
    fpsFrames = 0; fpsElapsed = 0;
  }
  if (lab&&readOnlyState.loaded){stateTimer=stateTimer<=0?60:Math.max(0,stateTimer-delta);timerLabel.textContent=String(Math.ceil(stateTimer)).padStart(2,'0');}
  labRenderAge+=rawDelta;
  readOnlyState.cameraDistance=camera.position.z;
  if(!lab&&screen==='select')for(const rig of menuLineup)alignWeaponGrips(rig.root);
  if(mixer&&screen!=='title'){readOnlyState.gripAngleDeg=Math.max(alignWeaponGrips(actorRoot),opponent?alignWeaponGrips(opponent.root):0);}
  if((lab&&labRenderAge>=.12)||(!lab&&(screen==='intro'||screen==='fight'||screen==='finish'||screen==='result'||screen==='select'||!readOnlyState.menuRendered))){const renderStart=performance.now();renderer.render(scene,camera);perfEma.renderMs=perfEma.renderMs*.9+(performance.now()-renderStart)*.1;readOnlyState.drawCalls=renderer.info.render.calls;readOnlyState.triangles=renderer.info.render.triangles;if(screen==='intro'){readOnlyState.introFrames++;readOnlyState.introRenderedCount=readOnlyState.countdown;}if(screen==='finish')finishFrames++;labRenderAge=0;if(screen==='title'||screen==='select')readOnlyState.menuRendered=true;}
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
   r.root.position.y=(r.root.userData.floorY||0)+wave*.72;r.root.rotation.x=-wave*Math.PI*.34;
   readOnlyState.launchHeight=wave*.72;readOnlyState.launchPitchDeg=wave*61.2;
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
// KO grounding (Rey 16 Dec): the Dying clip's lowest point rides ~5cm above
// the floor through the fall, so the loser looked like floating and never
// settled flat. Sample the posed vertices and shift the root so the body's
// lowest point rests on the floor plane; the contact ellipse follows the
// feet every frame and stretches under the fallen body.
const groundVertex=new THREE.Vector3();
function groundKoBody(root){
 root.updateMatrixWorld(true);
 if(!root.userData.skins){root.userData.skins=[];root.traverse(mesh=>{if(mesh.isSkinnedMesh)root.userData.skins.push(mesh);});}
 let low=Infinity;
 for(const mesh of root.userData.skins){mesh.skeleton.update();const count=mesh.geometry.attributes.position.count;for(let v=0;v<count;v+=9){mesh.getVertexPosition(v,groundVertex);groundVertex.applyMatrix4(mesh.matrixWorld);if(groundVertex.y<low)low=groundVertex.y;}}
 if(!Number.isFinite(low))return;
 const shift=THREE.MathUtils.clamp(-.015-low,-.12,.05);
 root.position.y+=shift;
 readOnlyState.koGround={lowY:Number((low+shift).toFixed(3)),shift:Number(shift.toFixed(3))};
}
let lastKoGround=0;
function followGroundShadows(){
 if(!actorRoot)return;
 const playerKo=readOnlyState.currentAnimation==='ko',rivalKo=opponent?.name==='ko';
 contactShadow.position.x=actorRoot.position.x;contactShadow.position.z=actorRoot.position.z;
 contactShadow.scale.x=playerKo?1.8:1;
 if(opponent){rivalShadow.position.x=opponent.root.position.x;rivalShadow.position.z=opponent.root.position.z;rivalShadow.scale.x=rivalKo?1.8:1;}
 // Vertex sampling at 120Hz sim rate is wasteful; 25Hz grounding is smooth.
 const now=performance.now();
 if(now-lastKoGround<40)return;
 lastKoGround=now;
 if(playerKo)groundKoBody(actorRoot);
 if(rivalKo)groundKoBody(opponent.root);
}
function sequenceFor(f){return f.sequence.map((name,i)=>({name,seconds:f.seconds[i]}));}
function ultimateTone(f){
 if(!soundEnabled)return;
 // Each culinary finisher has its own pitch contour and timbre over recorded impacts.
 const index=roster.indexOf(f),types=['triangle','sawtooth','square','sine','sine','triangle'];
 for(let i=0;i<4;i++){const o=audioContext.createOscillator(),g=audioContext.createGain(),at=audioContext.currentTime+i*.08;
 o.type=types[index];o.frequency.setValueAtTime([110,330,220,660,880,65][index]*(1+i*.25),at);o.frequency.exponentialRampToValueAtTime([55,880,110,1320,220,32][index],at+.32);
 g.gain.setValueAtTime(.035,at);g.gain.exponentialRampToValueAtTime(.001,at+.35);o.connect(g).connect(masterGain);o.start(at);o.stop(at+.36);
 }
}
class Rival {
 constructor(rig){Object.assign(this,{root:rig.root,mixer:rig.mixer,clips:rig.clips,move:0,guard:false,synergy:0,combo:0,lastImpact:-99,stage:-1,elapsed:0,duration:0,impacted:false,recovery:0,actions:0});this.root.visible=true;this.root.position.set(1.05,this.root.userData.floorY||0,0);this.root.rotation.x=0;this.root.rotation.z=0;this.root.rotation.y=-Math.PI/2;this.play('idle',true);}
 play(name,loop=false,seconds){const previous=this.active;this.name=name;this.active=this.mixer.clipAction(name==='dash'&&this.stepMode?(this.root.userData.stepClips?.[-Math.sign(actorRoot.position.x-this.root.position.x)*this.stepDirection<0?0:1]||this.clips.dash):this.clips[name]);if(previous===this.active)this.active.stop();this.active.reset().setEffectiveWeight(1).setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);this.active.clampWhenFinished=!loop;this.active.setEffectiveTimeScale(seconds?this.active.getClip().duration/seconds:name==='ko'?this.clips[name].duration/1.25:1);if(previous&&previous!==this.active)this.active.crossFadeFrom(previous,['hit','block'].includes(name)?.045:['idle','walk'].includes(name)?.12:.065,false);this.active.play();this.mixer.update(0);}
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
 start(name,seconds){this.stepMode=false;this.dashGuard=false;this.dashDirection=0;this.elapsed=0;this.impacted=false;this.duration=seconds||({punch:.48,cross:.5,roundhouse:.9,frontKick:.8,launch:.8,throw:1,jump:1.15,dash:.65}[name]||.4);this.play(name,false,this.duration);this.dashReversed=false;this.attacking=true;this.actions++;if(['punch','cross','launch'].includes(name)&&(this.root.userData.chefTools||[]).length)playSound('whoosh');spawnSwing(this.root,name);}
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
  let rivalConnected=false,rivalBlocked=false;
  this.root.updateMatrixWorld(true);const point=findBone(this.root,spec.limb)?.getWorldPosition(new THREE.Vector3())||new THREE.Vector3(this.root.position.x,1,0);
  bursts.push({point,age:0,fresh:true,ultimate:final,contact:false,owner:this.root,fighter:selected[1]});
  if(final){announce('ULTIMATE · '+selected[1].ult,1400,false);cinematic=1;}
  if(Math.abs(actorRoot.position.z-this.root.position.z)<.42&&Math.abs(actorRoot.position.x-this.root.position.x)<(final?2.5:this.name==='throw'?1.15:1.62)){
   const blocked=((guardHeld&&!attackSpec[running])||dashGuard)&&this.name!=='throw'&&!(this.name==='frontKick'&&running==='dash');rivalConnected=true;rivalBlocked=blocked;const damage=(final?16:this.name==='throw'?12:spec.damage*(this.stage>=0?.5:1))*selected[1].power*((mode==='cpu'||mode==='ladder')?cpuCfg().damage:1)*(blocked?.15:1);
   currentHealth=Math.max(0,currentHealth-damage);setHealth(playerHealth,playerGhost,100*currentHealth/selected[0].hp);flashRemaining=.18;document.querySelector('#impact-flash').style.opacity=final?'.08':'.16';shake=Math.max(shake,blocked?.025:spec.heavy?.06:.035);
   bursts.at(-1).point.copy(contactPoint(this.root,actorRoot,spec.limb));bursts.at(-1).contact=true;bursts.at(-1).limb=null;readOnlyState.lastHit={by:2,blocked,damage};contextualHit(2,blocked);stopRemaining=Math.max(stopRemaining,final?.14:blocked?.04:spec.heavy?.09:.055);readOnlyState.stoppedAnimationTime=activeAction.time;
   if(!blocked)landedHit(this.root,actorRoot,spec.limb);
   if(!blocked&&(final||spec.heavy||spec.damage>=10))triggerCrowdReaction(currentHealth<=0?'ko':'hit');
   if(blocked){playSound('block');actorRoot.position.x+=Math.sign(actorRoot.position.x-this.root.position.x)*.2;pendingAttack=null;running='hit';impacted=true;playAnimation('block');activeAction.setLoop(THREE.LoopOnce,1).setEffectiveTimeScale(clips.block.duration/.18);blockEffect(actorRoot);}else if(ultimateStage<0){
    const counter=!!attackSpec[running];
    if(currentHealth>0)react(actorRoot,this.name,counter);
    showCombo(damage,counter,2);running=currentHealth<=0?null:'hit';impacted=true;playAnimation(currentHealth<=0?'ko':'hit');
    if(currentHealth>0)activeAction.setEffectiveTimeScale(clips.hit.duration/(this.name==='throw'?.72:.4));koHold=0;
   }
  }
  if(this.stage<0&&rivalConnected&&!rivalBlocked){this.synergy=Math.min(100,this.synergy+spec.gain);this.combo=gameTime-this.lastImpact<=1.6?this.combo+1:1;this.lastImpact=gameTime;}else if(this.stage<0&&rivalConnected)this.synergy=Math.min(100,this.synergy+2);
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
  else actorRoot.position.x=THREE.MathUtils.clamp(actorRoot.position.x+dashDirection*dt*(dashMode==='backdash'?2.8:3.4),-arenaLimit,arenaLimit);
 }
 // Keep the sidestep lane until another real step; no idle slide back to centre.
 readOnlyState.spacing=Math.abs(actorRoot.position.x-opponent.root.position.x);
 readOnlyState.spacingRange={min:Math.min(readOnlyState.spacingRange?.min??Infinity,readOnlyState.spacing),max:Math.max(readOnlyState.spacingRange?.max??0,readOnlyState.spacing)};
 readOnlyState.timerSeconds=stateTimer;readOnlyState.audioContextState=audioContext?.state;readOnlyState.guard=guardHeld||dashGuard;

 if(mode==='cpu'||mode==='ladder'){
  aiClock-=dt;opponent.reactClock=Math.max(0,(opponent.reactClock||0)-dt);
  if(running&&attackSpec[running]&&!impacted&&opponent.reactClock<=0&&Math.abs(actorRoot.position.x-opponent.root.position.x)<1.85&&!opponent.attacking&&opponent.recovery<=0){opponent.reactClock=.85;if(Math.random()<cpuCfg().react){opponent.guard=true;opponent.play('block',true);aiClock=Math.max(aiClock,.22);record('cpu','react-block');}}
  if(!opponent.attacking&&opponent.recovery<=0&&adaptCPU(Math.abs(actorRoot.position.x-opponent.root.position.x),Math.sign(actorRoot.position.x-opponent.root.position.x)||-1))return;
  const dx=actorRoot.position.x-opponent.root.position.x, gap=Math.abs(dx);
  // Stop approach at striking distance; never walk through an opponent's body.
  if(gap<1.65||running==='dash')opponent.move=0;
  if(aiClock<=0&&!opponent.attacking&&opponent.recovery<=0){
   aiClock=cpuCfg().clock+Math.random()*.35;opponent.guard=false;
   const toward=Math.sign(dx)||-1;
   // Retreat in two distinct steps, then hold mid-range before committing.
   if(Math.abs(actorRoot.position.z-opponent.root.position.z)>.4){
    opponent.move=0;opponent.guard=true;opponent.action('dash');aiClock=.7;record('cpu','sidestep-align');
   }else if(opponent.retreatSteps>0 && gap<2.9 && Math.abs(opponent.root.position.x)<3.6){
    opponent.retreatSteps--;opponent.start('dash',.24);opponent.dashDirection=-toward;opponent.dashGuard=true;opponent.move=0;aiClock=.28;record('cpu','backdash');
   }else if(running&&attackSpec[running]&&impacted&&gap>1.45&&gap<3.1){
    opponent.move=0;opponent.start('dash',Math.min(.42,(gap-1.25)/3.8));opponent.dashDirection=toward;opponent.punish=true;aiClock=.3;record('cpu','whiff-punish');
   }else if(opponent.punish&&gap<1.5){opponent.punish=false;opponent.move=0;opponent.action('cross');}
   else if(gameTime<(opponent.spacingUntil||0)&&gap>2.4&&gap<3.2){opponent.move=toward;aiClock=.18;}
   else if(gap<1.55&&Math.random()<.16&&Math.abs(opponent.root.position.x)<3.2){
    opponent.retreatSteps=1;opponent.spacingUntil=gameTime+.9;opponent.move=0;opponent.start('dash',.24);opponent.dashDirection=-toward;opponent.dashGuard=true;aiClock=.28;record('cpu','backdash');
   }else if(gap>1.7){opponent.move=toward;aiClock=.25;}
   else if(gap>1.45){
    if(Math.random()<.15){opponent.move=toward;aiClock=.3;}
    else{opponent.move=0;opponent.start('dash',Math.min(.36,(gap-1.25)/3.8));opponent.dashDirection=toward;aiClock=.4;}
   }else{
    opponent.move=0;const roll=Math.random();
    if(roll<cpuCfg().guard){opponent.guard=true;opponent.play('block',true);aiClock=cpuCfg().clock*.55;}
    else if(opponent.synergy>=100||opponent.combo>=10)opponent.action('ult');
    else{const pool=cpuCfg().pool;opponent.action(pool[Math.floor(Math.random()*pool.length)]);}
   }
  }
 }
}
const p2Actions={Numpad1:'punch',Numpad2:'cross',Numpad3:'roundhouse',Numpad4:'launch',Numpad5:'throw',Numpad6:'jump',Numpad7:'dash',Numpad8:'frontKick',Numpad9:'ult',NumpadDecimal:'sidestep',Digit1:'punch',Digit2:'cross',Digit3:'roundhouse',Digit4:'launch',Digit5:'throw',Digit6:'jump',Digit7:'dash',Digit8:'frontKick',Digit9:'ult',Period:'sidestep'};
function p2Key(e,down){
 const code=e.code||({arrowleft:'ArrowLeft',arrowright:'ArrowRight',arrowdown:'ArrowDown'}[e.key.toLowerCase()]);
 if(!['ArrowLeft','ArrowRight','ArrowDown','Numpad0','Digit0',...Object.keys(p2Actions)].includes(code))return false;
 e.preventDefault();if(mode!=='local'||!opponent||screen!=='fight')return true;
 if(code==='ArrowLeft'||code==='ArrowRight'){opponent.move=down?(code==='ArrowLeft'?-1:1):0;}
 else if(['ArrowDown','Numpad0','Digit0'].includes(code)){if(down&&opponent.attacking&&attackSpec[opponent.name])return true;opponent.guard=down;if(!opponent.attacking)opponent.play(down?'block':'idle',true);}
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
 ladder=null;document.getElementById('ladder-hud').hidden=true;dismissTutorial();renderRecords();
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
 document.body.classList.add('in-menu');document.querySelector('#title-panel').hidden=true;document.querySelector('#select-panel').hidden=false;document.querySelector('#result-panel').hidden=true;document.querySelector('#pick-label').textContent=nextMode==='ladder'?'LADDER · CHOOSE YOUR CHEF':'PLAYER 1 · CHOOSE YOUR CHEF';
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
  b.innerHTML=`<span class="card-number">0${i+1} / ${f.role}</span><img alt="${f.name} chef portrait"><strong>${f.name}</strong><small>HP ${f.hp} · POWER ${Math.round(f.power*100)} · SPEED ${Math.round(f.speed*10)}</small><em>ULT / ${f.ult}</em>`;
  if(picking===1&&selected[0]===f){b.disabled=true;b.setAttribute('aria-disabled','true');}
  grid.append(b);b.addEventListener('click',()=>{
   if(b.disabled)return;
   selected[picking]=f;
    speakAnnouncer(`${f.name}!`);
   if(mode==='ladder'&&picking===0){startLadder(f);return;}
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
function startLadder(player){
 const boss=roster.find(f=>f.id==='smoke');
 const five=roster.filter(f=>f!==player).sort((a,b)=>a.power-b.power);
 ladder={player,opponents:[...five,boss],stage:0,startedAt:performance.now(),stageWins:0};readOnlyState.ladderCleared=false;
 roundWins.p1=0;roundWins.p2=0;roundEnded=true; // force fresh best-of-three
 selected=[player,ladder.opponents[0]];
 readOnlyState.ladder={stage:1,stages:ladder.opponents.length,opponent:selected[1].id,boss:false};
 startMatch();
}
function updateLadderHud(){
 const el=document.getElementById('ladder-hud');
 if(mode!=='ladder'||!ladder){el.hidden=true;return;}
 const boss=isBossStage();
 el.hidden=false;
 el.textContent=(boss?'BOSS FIGHT':'LADDER STAGE '+(ladder.stage+1)+' / '+ladder.opponents.length)+' · '+selected[1].name.toUpperCase()+' · '+'●'.repeat(ladder.stageWins)+'○'.repeat(Math.max(0,ladder.opponents.length-ladder.stageWins));
 readOnlyState.ladder={stage:ladder.stage+1,stages:ladder.opponents.length,opponent:selected[1].id,boss,stageWins:ladder.stageWins};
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
 delete readOnlyState.result;delete readOnlyState.spacingRange;currentHealth=selected[0].hp;enemyMaxHp=Math.round(selected[1].hp*(mode==='ladder'&&ladder?(isBossStage()?1.3:1+ladder.stage*.04):1));enemyHealth=enemyMaxHp;stateTimer=60;roundEnded=false;aiClock=.8;
 pendingAttack=null;synergy=0;combo=0;comboDamage=0;readoutUntil=0;document.querySelector('#combat-readout').textContent='';ready=false;ultimateStage=-1;running=null;stopRemaining=0;slowRemaining=0;guardHeld=false;dashGuard=false;walkDirection=0;koHold=0;
 reactions.length=0;bursts.length=0;playAnimation('idle',true,true);winnerRoot=null;introRemaining=1;readOnlyState.countdown=3;readOnlyState.introRenderedCount=null;readOnlyState.introFrames=0;screen='intro';readOnlyState.phase='play';readOnlyState.screen=screen;readOnlyState.selection=selected.map(f=>f.id);
 if(Math.max(roundWins.p1,roundWins.p2)===1)depthLine('round-point',`ROUND POINT · ${roundWins.p1===1&&roundWins.p2===1?'BOTH CHEFS':roundWins.p1===1?'P1':'P2'} needs one more win!`,'Round point!');
 document.querySelector('#menu').hidden=true;document.querySelector('#result-panel').hidden=true;document.body.classList.remove('in-menu');
 document.querySelector('.fighter-left .fighter-name').innerHTML=`<img id="p1-portrait" alt=""><span>${selected[0].name} · PLAYER 1</span>`;
 document.querySelector('.fighter-right .fighter-name').innerHTML=`<span>${selected[1].name} · ${mode==='ladder'?(isBossStage()?'BOSS':'LADDER '+(ladder.stage+1)+'/'+ladder.opponents.length):mode==='cpu'?'CPU / P2':'PLAYER 2'}</span><img id="p2-portrait" alt="">`;
 setHudPortraits();
 setHealth(playerHealth,playerGhost,100);setHealth(rivalHealth,rivalGhost,100);playerHealth.style.background=selected[0].color;rivalHealth.style.background=selected[1].color;
 document.querySelector('.round span').textContent='ROUND '+roundNumber;

 document.querySelector('#local-note').hidden=mode!=='local';
 updateLadderHud();if(mode==='ladder'&&ladder){records.ladderBestStage=Math.max(records.ladderBestStage,ladder.stage+1);saveRecords();}simulationWall=performance.now();readOnlyState.timerSeconds=60;readOnlyState.playerHealth=currentHealth;readOnlyState.rivalHealth=enemyHealth;delete readOnlyState.lastHit;camera.position.set(0,2.15,canvas.clientHeight>canvas.clientWidth?7.5:5);updateMeter();unlockAudio();announce('ROUND '+roundNumber+' · 3',1200,false);
}
function endRound(){
 depthRail.hidden=true;roundEnded=true;screen='result';triggerCrowdReaction('victory');hideAnnouncement();readOnlyState.screen=screen;readOnlyState.phase='result';releaseControls();
 const p=currentHealth/selected[0].hp,e=enemyHealth/enemyMaxHp;
 const winner=p===e?'DRAW':p>e?selected[0].name+' WINS':selected[1].name+' WINS';
 if(p>e)roundWins.p1++;else if(e>p)roundWins.p2++;updateRoundPips();
 readOnlyState.result={winner,reason:currentHealth<=0||enemyHealth<=0?'KO':'TIME',seconds:60-stateTimer};
 const timeDecision=currentHealth>0&&enemyHealth>0;if(p>e){playAnimation('victory');if(enemyHealth<=0){if(opponent.name!=='ko')opponent.play('ko');}else opponent.play('idle',true);}else if(e>p){if(currentHealth<=0){if(readOnlyState.currentAnimation!=='ko')playAnimation('ko');}else playAnimation('idle',true);opponent.play('victory');}
 document.querySelector('#menu').hidden=false;document.querySelector('#title-panel').hidden=true;document.querySelector('#select-panel').hidden=true;document.querySelector('#result-panel').hidden=false;
 winnerRoot=p>=e?actorRoot:opponent.root;
 winnerRoot.rotation.y=0;
 document.querySelector('#result-title').textContent=p===e?'DRAW':p>e?'YOU WIN':'YOU LOSE';
 readOnlyState.matchComplete=Math.max(roundWins.p1,roundWins.p2)>=2;
 const rematchButton=document.querySelector('#rematch');
 rematchButton.textContent=readOnlyState.matchComplete?'REMATCH':'NEXT ROUND';
 if(readOnlyState.matchComplete&&mode!=='local'){
  const playerWon=roundWins.p1>=2;
  if(playerWon){records.wins++;if(readOnlyState.result.reason==='KO')records.kos++;}else records.losses++;
  if(mode==='ladder'&&ladder){
   if(playerWon){
    ladder.stageWins++;
    if(isBossStage()){
     records.ladderClears++;const clearMs=performance.now()-ladder.startedAt;
     if(!records.fastestClearMs||clearMs<records.fastestClearMs)records.fastestClearMs=Math.round(clearMs);
     document.querySelector('#result-title').textContent='LADDER CHAMPION!';
     document.querySelector('#result-reason').textContent='BOSS SAM DEFEATED · PRIME STALL SPOT IS YOURS';
     rematchButton.textContent='PLAY LADDER AGAIN';readOnlyState.ladderCleared=true;
    }else{
     rematchButton.textContent=ladder.stage+1===ladder.opponents.length-1?'BOSS FIGHT':'NEXT CHEF';
     document.querySelector('#result-reason').textContent='STAGE '+(ladder.stage+1)+' CLEAR · NEXT: '+ladder.opponents[ladder.stage+1].name.toUpperCase();
    }
   }else{
    rematchButton.textContent='RETRY STAGE';
    document.querySelector('#result-reason').textContent='LADDER RUN ENDED AT STAGE '+(ladder.stage+1)+' / '+ladder.opponents.length;
   }
  }
  saveRecords();
 }
 renderRecords();updateLadderHud();
 const winningHealth=p>e?currentHealth/selected[0].hp:enemyHealth/enemyMaxHp;
 const resultCall=p===e?'DRAW':p>e?(winningHealth>=.999?'Perfect!':winningHealth<=.15?'Great!':'YOU WIN'):'YOU LOSE';
 announceVoice(resultCall);
 document.querySelector('#result-panel').dataset.winner=winner;if(!(mode==='ladder'&&readOnlyState.matchComplete))document.querySelector('#result-reason').textContent=readOnlyState.result.reason+' · '+winner;if(readOnlyState.result.reason==='KO')playSound('fall');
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
const volumeInput=document.querySelector('#volume'),difficultyButton=document.querySelector('#options-difficulty');
const syncOptions=()=>{volumeInput.value=Math.round(masterVolume*100);document.querySelector('#volume-value').textContent=Math.round(masterVolume*100)+'%';difficultyButton.textContent='CPU: '+cpuDifficulty;readOnlyState.cpuDifficulty=cpuDifficulty;readOnlyState.masterVolume=masterVolume;};
volumeInput.addEventListener('input',()=>{masterVolume=volumeInput.value/100;if(masterGain&&audioContext)masterGain.gain.setTargetAtTime(masterVolume,audioContext.currentTime,.03);syncOptions();});
difficultyButton.addEventListener('click',()=>{cpuDifficulty=cpuDifficulty==='EASY'?'NORMAL':cpuDifficulty==='NORMAL'?'HARD':'EASY';localStorage.setItem('ftf-difficulty',cpuDifficulty);syncOptions();uiClick();});
document.addEventListener('click',e=>{if(e.target.closest('button'))uiClick();});
syncOptions();
document.querySelectorAll('[data-close-dialog]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelector('#how-to-play').addEventListener('click',()=>document.querySelector('#help-dialog').showModal());
document.querySelector('#close-help').addEventListener('click',()=>document.querySelector('#help-dialog').close());
document.querySelector('#rematch').addEventListener('click',()=>{
 if(mode==='ladder'&&ladder&&readOnlyState.matchComplete){
  if(roundWins.p1>=2){
   if(isBossStage()){startLadder(ladder.player);return;}
   ladder.stage++;selected=[ladder.player,ladder.opponents[ladder.stage]];
   roundWins.p1=0;roundWins.p2=0;roundEnded=true;startMatch();return;
  }
  roundWins.p1=0;roundWins.p2=0;roundEnded=true;startMatch();return; // retry same stage
 }
 startMatch();
});
renderRecords();readOnlyState.records={...records};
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
 g.shadowColor=color;g.shadowBlur=4;g.strokeStyle=color;
 for(let j=1;j<trail.length;j++){
  const a=screenPoint(trail[j-1]),z=screenPoint(trail[j]);
  g.globalAlpha=q*j/trail.length*.28;g.lineWidth=u*.016*j/trail.length;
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
