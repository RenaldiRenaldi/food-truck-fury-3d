import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const coarsePointer = matchMedia('(pointer: coarse)');
function detectTouch() {
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || coarsePointer.matches;
  document.body.classList.toggle('touch', touch);
}
detectTouch();
coarsePointer.addEventListener('change', detectTouch);
const canvas = document.querySelector('#game');
const statusLabel = document.querySelector('#status');
const playerHealth = document.querySelector('#player-health');
const rivalHealth = document.querySelector('#rival-health');
const timerLabel = document.querySelector('#timer');
const soundButton = document.querySelector('#sound');
const clock = new THREE.Clock();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#283d3b');
scene.fog = new THREE.FogExp2('#283d3b', 0.025);
const camera = new THREE.PerspectiveCamera(39, 16 / 9, 0.1, 70);
camera.position.set(0, 2.2, 5.25);

const hemi = new THREE.HemisphereLight('#ffe7bf', '#313334', 2.2);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight('#ffd09a', 3.2);
keyLight.position.set(-3.5, 7, 4.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -5; keyLight.shadow.camera.right = 5;
keyLight.shadow.camera.top = 7; keyLight.shadow.camera.bottom = -3;
keyLight.shadow.bias = -0.00025;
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
const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), material('#343632'));
floor.name = 'night-market-asphalt'; floor.rotation.x = -Math.PI / 2; floor.position.y = -.025; floor.receiveShadow = true; scene.add(floor);
const floorMark = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.5), new THREE.MeshStandardMaterial({ color: '#675448', roughness: 1, transparent: true, opacity: .35 }));
floorMark.rotation.x = -Math.PI / 2; floorMark.position.set(0, .003, 0); scene.add(floorMark);
// Keep the foreground clear around the fighter; stalls and lanterns frame a compact night-market stage.
box('rear-stall', [10, 1.4, .42], [0, .7, -4.3], '#394340');
box('stall-counter-left', [2.6, .95, 1.0], [-4.1, .48, -2.75], '#654734');
box('stall-counter-right', [2.3, .95, 1.0], [4.1, .48, -2.75], '#4c4939');
box('awning-left', [2.9, .18, 1.45], [-4.1, 1.55, -3.0], '#b94d35');
box('awning-right', [2.65, .18, 1.45], [4.1, 1.55, -3.0], '#2b8b80');
box('stall-top', [10.4, .15, .76], [0, 1.6, -4.25], '#a75535');
for (const x of [-4.9, -3.3, 3.25, 4.95]) box('stall-post', [.095, 2.45, .1], [x, 1.22, -3.73], '#d3a26b', { metalness: .1 });
for (const x of [-3.65, 0, 3.65]) {
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(.29, .48, .29), new THREE.MeshStandardMaterial({ color: '#fbac58', emissive: '#e96822', emissiveIntensity: 1.45, roughness: .45 }));
  lantern.position.set(x, 2.0, -3.76); lantern.castShadow = true; scene.add(lantern);
  // Emissive lanterns keep the arena inexpensive; only the two large practical fills light the character.
}
box('backdrop-shadow', [18, 5, .2], [0, 2.1, -6.0], '#27312d');
const groundGlow = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: '#d28a4c', transparent: true, opacity: .095, depthWrite: false }));
const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(.48, 32), new THREE.MeshBasicMaterial({color:'#101814', transparent:true,opacity:.33,depthWrite:false}));
contactShadow.rotation.x = -Math.PI/2; contactShadow.scale.y=.55; contactShadow.position.y=.012; scene.add(contactShadow);
groundGlow.rotation.x = -Math.PI / 2; groundGlow.position.y = .008; scene.add(groundGlow);

const loader = new GLTFLoader();
const fbxLoader = new FBXLoader();
const actionFiles = {
  idle: 'Fighting_Idle', walk: 'Walking', punch: 'Punching', roundhouse: 'Roundhouse_Kick',
  frontKick: 'Kicking', block: 'Standing_Block_Idle', hit: 'Hit_Reaction',
  ko: 'Dying', victory: 'Victory', taunt: 'Taunt', cross: 'Back_Hand_Cross', launch: 'Uppercut', jump: 'Jumping', dash: 'Dodging_Right', ult: 'Armada', throw: 'Shoulder_Throw_Aggressor'
};
const readOnlyState = {
  loaded: false, phase: 'loading', currentAnimation: 'loading', animationTime: 0,
  position: { x: 0, z: 0 }, playerHealth: 100, rivalHealth: 100,
  loadedAnimations: [], boneCount: 0, renderFps: 0, audio: 'off', animationDurations: {}
};
window.__og = Object.freeze({ get state() { return Object.freeze({ ...readOnlyState, position: Object.freeze({ ...readOnlyState.position }), loadedAnimations: Object.freeze([...readOnlyState.loadedAnimations]) }); } });

let actorRoot, mixer, clips = {}, activeAction, soundEnabled = false, audioContext, music, sounds = {}, audioUnlocked = false, soundPreference = true;
let walkDirection = 0, guardHeld = false, currentHealth = 100, enemyHealth = 100, audioPrepared, musicBuffer;
let animationTime = 0, stateTimer = 60, statusTimeout, guardTimeout, fpsFrames = 0, fpsElapsed = 0;
let koHold = 0;
const tempVector = new THREE.Vector3();
const inspectRig = new URLSearchParams(location.search).has('inspect');
const sfxFiles = { punch: 'punch.ogg', kick: 'kick.ogg', block: 'shield-block.ogg', fall: 'body-fall.ogg', whoosh: 'sword-swing.ogg' };

function announce(text, ms = 800) {
  statusLabel.classList.toggle('inferno',text.includes('NIGHT MARKET INFERNO'));
  statusLabel.textContent = text.toUpperCase(); statusLabel.classList.add('show'); clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => statusLabel.classList.remove('show'), ms);
}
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
}
function unlockAudio() { if (!audioUnlocked && soundPreference && readOnlyState.loaded) turnSoundOn(); }
function playSound(name) {
  if (!soundEnabled || !sounds[name] || !audioContext) return;
  readOnlyState.sfxCount = (readOnlyState.sfxCount || 0) + 1; readOnlyState.lastSfx = name;
  const source = audioContext.createBufferSource(); source.buffer = sounds[name];
  const gain = audioContext.createGain(); gain.gain.value = .82;
  source.connect(gain).connect(audioContext.destination); source.start();
}
soundButton.textContent = 'SOUND READY';
soundButton.setAttribute('aria-label', 'Turn sound on');
soundButton.addEventListener('click', () => {
  if (!readOnlyState.loaded) return;
  if (!audioUnlocked) { turnSoundOn(); return; }
  if (soundEnabled) {
    soundEnabled = false; soundPreference = false; readOnlyState.audio = 'off';
    soundButton.textContent = 'SOUND OFF'; soundButton.setAttribute('aria-label', 'Turn sound on');
    if (music) { music.stop(); music = null; }
    audioContext.suspend();
  } else { soundPreference = true; turnSoundOn(); }
});

function playAnimation(name, loop = false, instant = false) {
  const next = clips[name]; if (!next || !mixer) return;
  const nextAction = mixer.clipAction(next);
  if (instant) mixer.stopAllAction();
  else if (nextAction === activeAction) nextAction.stop();
  nextAction.reset().setEffectiveWeight(1).setEffectiveTimeScale(1); nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  nextAction.clampWhenFinished = !loop; nextAction.enabled = true;
  if (!instant && activeAction && activeAction !== nextAction) nextAction.crossFadeFrom(activeAction, .16, false);
  nextAction.play(); activeAction = nextAction; readOnlyState.currentAnimation = name; animationTime = 0;readOnlyState.animationTime=0;
}
// Latest press wins; only the explicitly requested ULT cinematic has automatic stages.
const attackSpec = {
 punch: {sound:'punch', damage:7, gain:12, at:.42, limb:'RightHand'},
 cross: {sound:'punch', damage:7, gain:14, at:.5, limb:'LeftHand'},
 roundhouse: {sound:'kick', damage:12, gain:16, at:.52, limb:'RightFoot', heavy:true},
 frontKick: {sound:'kick', damage:9, gain:14, at:.45, limb:'RightFoot'},
 launch: {sound:'punch', damage:7, gain:22, at:.48, limb:'LeftHand', heavy:true},
 throw: {sound:'fall', damage:0, gain:0, at:.62, limb:'RightHand', heavy:true},
 ult: {sound:'kick', damage:12, gain:0, at:.72, limb:'LeftFoot', heavy:true}
};
let ultimateStage=-1;
const ultimateSequence=[{name:"launch",seconds:.5},{name:"cross",seconds:.55},{name:"roundhouse",seconds:.65},{name:"ult",seconds:.95}];
let running=null, impacted=false, synergy=0, combo=0, lastImpact=-Infinity, ready=false;
let slowRemaining=0;
let gameTime=0, stopRemaining=0, shake=0, cinematic=0, facing=1, turnFrom=Math.PI/2, turnElapsed=.15;
const events=[];
let eventSerial=0;
function record(type,name) { events.push({id:++eventSerial,type,name,time:+gameTime.toFixed(3),wall:performance.now()}); if(events.length>160) events.shift(); }
function recordStop(step) { const time=activeAction?.time; readOnlyState.stopSamples=(readOnlyState.stopSamples||0)+1; readOnlyState.stopTimeDrift=Math.max(readOnlyState.stopTimeDrift||0,Math.abs(time-readOnlyState.stoppedAnimationTime)); readOnlyState.stoppedSeconds=(readOnlyState.stoppedSeconds||0)+step; readOnlyState.stoppedAnimationTime=activeAction?.time; }
function updateMeter() {
 ready=ready || synergy>=100 || combo>=10;
 document.querySelector('#synergy').style.width=synergy+'%';
 document.querySelector('#combo').textContent='COMBO x'+combo;
 const button=document.querySelector('[data-control=ult]');
 button.disabled=!ready; button.classList.toggle('ready',ready);
 document.querySelector('#ult-ready').textContent=ready?'ULT READY':'ULT LOCKED';
 Object.assign(readOnlyState,{synergy,combo,ultReady:ready,queueLength:0,ultimateStage,ultimateActive:ultimateStage>=0,gameTime,events:events.map(e=>({...e})),facing,yaw:actorRoot?.rotation.y,hitStop:stopRemaining,cinematic,shake,cameraDistance:camera.position.z});
}
function action(name) {
 advanceSimulation();
 if (!readOnlyState.loaded || readOnlyState.phase==='ko' || ultimateStage>=0 || (name==='ult'&&!ready)) return;
 record('input',name);
 if(running)record('cancel',running);
 stopRemaining=0;
 if(name==='ult') {
  synergy=0;combo=0;ready=false;walkDirection=0;guardHeld=false;ultimateStage=0;
  record('ultimate-start','inferno');startUltimateStage();
 } else startAction(name,true);
}
function startAction(name,instant=false,seconds) {
 running=name;impacted=false;guardHeld=false;
 playAnimation(name,false,instant);
 const cadence={punch:.30,cross:.34,roundhouse:.9,frontKick:.8,launch:.85,throw:1,jump:1.15,dash:.65};
 const duration=seconds||cadence[name];
 if(duration)activeAction.setEffectiveTimeScale(activeAction.getClip().duration/duration);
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
 if(ultimateStage>=0) {
  if(++ultimateStage<ultimateSequence.length){startUltimateStage();return;}
  ultimateStage=-1;record('ultimate-complete','inferno');
 }
 running=null;readOnlyState.idleAt=performance.now();playAnimation(guardHeld?'block':walkDirection?'walk':'idle',true);
 updateMeter();
}
function impact() {
 const spec=attackSpec[running]; if(!spec)return;
 playSound(spec.sound);
 const finisher=ultimateStage===ultimateSequence.length-1;
 if(finisher){slowRemaining=.25;readOnlyState.finisherSlow={scale:.35,seconds:.25};playSound('punch');playSound('fall');cinematic=1;announce('ULTIMATE · NIGHT MARKET INFERNO',1300);}
 enemyHealth=Math.max(0,enemyHealth-(ultimateStage>=0&&!finisher?0:spec.damage));rivalHealth.style.width=enemyHealth+'%';
 if(ultimateStage<0) { combo=gameTime-lastImpact<=1.1?combo+1:1; lastImpact=gameTime;synergy=Math.min(100,synergy+spec.gain); }
 readOnlyState.stoppedAnimationTime=activeAction.time; stopRemaining=finisher?.14:.08; shake=finisher?.16:spec.heavy?.065:0;
 const bone=actorRoot.getObjectByName('mixamorig'+spec.limb);
 actorRoot.updateMatrixWorld(true);
 readOnlyState.impactFeedback={name:running,stopSeconds:stopRemaining,shake,cinematic};
 const point=bone?bone.getWorldPosition(new THREE.Vector3()):new THREE.Vector3(actorRoot.position.x+facing*.7,1.2,0);
 spawnBurst(point,finisher);record('impact',running);updateMeter();
 window.dispatchEvent(new CustomEvent('combat-impact',{detail:{name:running}}));
}
function doGuard(on) {
  if (!readOnlyState.loaded || readOnlyState.phase === 'ko' || ultimateStage>=0) return;
  guardHeld = on;
  if (on) {
    if(running){record('cancel',running);running=null;stopRemaining=0;}
    readOnlyState.phase = 'play'; playAnimation('block', true);playSound('block');
    if (!guardTimeout) guardTimeout = setTimeout(() => {
      guardTimeout = null;
      if (guardHeld) { playSound('block'); announce('BLOCK CONFIRMED'); }
    }, 570);
  } else {
    clearTimeout(guardTimeout); guardTimeout = null;
    if (!running && readOnlyState.phase === 'play' && walkDirection === 0) playAnimation('idle', true);
  }
}
function beginKo() {
  if (!readOnlyState.loaded || ultimateStage>=0) return;
  running=null; clearTimeout(guardTimeout); guardTimeout = null; guardHeld = false; walkDirection = 0;
  readOnlyState.phase = 'ko'; currentHealth = 0; playerHealth.style.width = '0%';
  playAnimation('ko'); announce('KNOCKOUT', 1600); koHold = 0;
}
function handleKeyDown(event) {
  const key = event.key.toLowerCase();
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
    case 'q': action('ult'); break;
    case 'h': action('hit', 'punch'); announce('HIT REACTION DEMO'); break;
    case 't': action('taunt', null); break;
    case 'r': beginKo(); break;
    case 'v': action('victory', null); announce('VICTORY', 1200); break;
  }
}
function handleKeyUp(event) {
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'd' || key === 'arrowleft' || key === 'arrowright') { walkDirection = 0; if (readOnlyState.currentAnimation === 'walk') playAnimation('idle', true); }
  if (key === 's') doGuard(false);
}
window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
function releaseControls() {
  walkDirection = 0;
  if (guardHeld) doGuard(false);
  if (readOnlyState.currentAnimation === 'walk') playAnimation('idle', true);
}
window.addEventListener('blur', releaseControls);
window.addEventListener('touchcancel', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); });

document.querySelectorAll('[data-control]').forEach(button => {
  const keyFor = { left: 'a', right: 'd', punch: 'j', kick: 'k', block: 's', cross:'u', launch:'i', throw:'o', jump:' ', dash:'e', ult:'q' }[button.dataset.control];
  button.addEventListener('pointerdown', event => {
    event.preventDefault(); button.setPointerCapture(event.pointerId);
    const down = new KeyboardEvent('keydown', { key: keyFor, bubbles: true, cancelable: true }); window.dispatchEvent(down);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, event => {
    event.preventDefault(); window.dispatchEvent(new KeyboardEvent('keyup', { key: keyFor, bubbles: true }));
  });
});

function resize() {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  renderer.setSize(bounds.width, bounds.height, false);
  camera.aspect = bounds.width / bounds.height;
  camera.fov = bounds.height > bounds.width ? 43 : 39; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(document.querySelector('#stage'));
resize();

async function loadEverything() {
  try {
    audioPrepared = prepareAudio();
    const [gltf, loadedFbx] = await Promise.all([
      loader.loadAsync('assets/models/night-market-cook.glb'),
      Promise.all(Object.entries(actionFiles).map(async ([key, file]) => {
        const fbx = await fbxLoader.loadAsync(`assets/models/animations/${file}.fbx`);
        const bones = [];
        fbx.updateMatrixWorld(true);
        fbx.traverse(object => { if (object.isBone) bones.push(object); });
        if (!bones.length) throw new Error(`FBX ${file} contains no bones.`);
        const skeleton = new THREE.Skeleton(bones);
        fbx.skeleton = skeleton;
        return [key, { root: fbx, skeleton }];
      }))
    ]);
    actorRoot = gltf.scene;
    actorRoot.name = 'Night Market Cook';
    scene.add(actorRoot);
    const bounds = new THREE.Box3().setFromObject(actorRoot);
    const height = bounds.max.y - bounds.min.y;
    if (height > 0) actorRoot.scale.setScalar(1.78 / height);
    actorRoot.position.y = -bounds.min.y * actorRoot.scale.y;
    actorRoot.traverse(object => {
      if (object.isSkinnedMesh) { object.castShadow = true; object.receiveShadow = true; object.frustumCulled = false; }
    });
    // The supplied ladle is attached to the hand; hide it for barehanded mocap readability.
    const ladle = actorRoot.getObjectByName('prop'); if (ladle) ladle.visible = false;
    const skins = [];
    actorRoot.traverse(object => { if (object.isSkinnedMesh) skins.push(object); });
    if (!skins.length) throw new Error('The character GLB has no skinned meshes.');
    const mainSkin = skins.find(skin => /body-skin/i.test(skin.name)) ?? skins[0];
    // Mix the shared bone hierarchy: all ten GLB skins reference these same bones.
    mixer = new THREE.AnimationMixer(mainSkin);
    mixer.addEventListener('finished', ({action: finished}) => {
      if (finished !== activeAction) return;
      if (readOnlyState.phase === 'ko') { koHold = .9; playSound('fall'); return; }
      // Completion is consumed after mixer.update, never from inside its callback.
      readOnlyState.clipFinished=true;
    });
    const sourceBones = new Map();
    for (const [, loaded] of loadedFbx) {
      loaded.skeleton.bones.forEach(bone => sourceBones.set(bone.name.replace(/[^a-z0-9]/gi, '').toLowerCase(), bone.name));
    }
    const nameMap = {};
    for (const bone of mainSkin.skeleton.bones) {
      const sourceName = sourceBones.get(bone.name.replace(/[^a-z0-9]/gi, '').toLowerCase());
      if (sourceName) nameMap[bone.name] = sourceName;
    }
    const hipTarget = mainSkin.skeleton.bones.find(bone => /hips$/i.test(bone.name.replace(/[^a-z0-9]/gi, '')));
    const sourceHip = hipTarget ? nameMap[hipTarget.name] : null;
    if (Object.keys(nameMap).length < 20 || !sourceHip) throw new Error(`Retarget skeleton mismatch: mapped ${Object.keys(nameMap).length}/25 bones, hip ${sourceHip ?? 'missing'}.`);
    readOnlyState.boneCount = Object.keys(nameMap).length;
    const bindHipHeight = hipTarget.position.y;
    for (const [key, loaded] of loadedFbx) {
      const { root, skeleton } = loaded;
      const sourceClip = root.animations[0];
      if (!sourceClip) throw new Error(`Animation file ${key} contains no motion clip.`);
      sourceClip.name = key;
      const targetRig = { bones: mainSkin.skeleton.bones, skeleton: mainSkin.skeleton };
      mainSkin.skeleton.pose();
      const clip = SkeletonUtils.retargetClip(targetRig, root, sourceClip, {
        hip: sourceHip, names: nameMap, fps: 30,
        preserveMatrix: true, preservePosition: true, preserveHipPosition: true,
        useFirstFramePosition: false
      });
      // SkeletonUtils r160 multiplies the target bind rotation when passed a mesh.
      // Passing its bones avoids applying the GLB's already-oriented bind twice.
      // Preserve target bone lengths; scale only captured hip travel from cm to metres.
      const hipTrack = clip.tracks.find(track => track.name.endsWith('.position'));
      const capturedHip = sourceClip.tracks.find(track => track.name === `${sourceHip}.position`);
      const sourceRestHeight = skeleton.bones.find(bone => bone.name === sourceHip).position.y;
      if (hipTrack && capturedHip) {
        const sample = capturedHip.createInterpolant();
        const first = Array.from(sample.evaluate(0));
        const scale = bindHipHeight / (Math.abs(first[1]) || sourceRestHeight || 100);
        for (let i = 0; i < hipTrack.times.length; i++) {
          const value = sample.evaluate(hipTrack.times[i]);
          const inPlace = ['walk', 'idle', 'block', 'cross', 'launch', 'jump', 'dash', 'ult', 'throw'].includes(key);
          hipTrack.values[i * 3] = inPlace ? 0 : (value[0] - first[0]) * scale;
          hipTrack.values[i * 3 + 1] = bindHipHeight + (value[1] - first[1]) * scale;
          hipTrack.values[i * 3 + 2] = inPlace ? 0 : (value[2] - first[2]) * scale;
        }
      }
      if(key==='throw') {
        const trimmed=THREE.AnimationUtils.subclip(clip,key,35,100,30);
        clip.tracks=trimmed.tracks;clip.duration=trimmed.duration;
      }
      clip.name = key; clips[key] = clip; readOnlyState.loadedAnimations.push(key); readOnlyState.animationDurations[key] = Number(clip.duration.toFixed(3));
    }
    const missingBones = mainSkin.skeleton.bones.filter(bone => !nameMap[bone.name]).map(bone => bone.name);
    if (missingBones.length) console.warn('Unmapped (non-critical) skeleton bones:', missingBones);
    if (Object.keys(clips).length !== 16) throw new Error(`Expected 16 clips; loaded ${Object.keys(clips).length}.`);
    await audioPrepared;
    actorRoot.rotation.y = Math.PI / 2;
    readOnlyState.loaded = true; readOnlyState.phase = 'play'; playAnimation('idle', true);
    readOnlyState.position = { x: 0, z: 0 };
    announce('READY · PRESS ANY CONTROL', 3500);
    console.info('Food-Truck Fury 3D ready', { model: actorRoot.name, bounds: bounds.getSize(new THREE.Vector3()).toArray(), skinnedMeshes: skins.map(skin => skin.name), sourceBoneMap: Object.keys(nameMap).length, clips: Object.keys(clips), renderer: renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL' });
  } catch (error) {
    console.error('Prototype loading error:', error);
    statusLabel.textContent = 'LOAD ERROR · CHECK NETWORK'; statusLabel.classList.add('show');
    readOnlyState.phase = 'error';
  }
}
loadEverything();

const fxCanvas=document.createElement('canvas');fxCanvas.id='combat-fx';
fxCanvas.setAttribute('aria-hidden','true');document.querySelector('#stage').append(fxCanvas);
const fx=fxCanvas.getContext('2d'),bursts=[],embers=[];
function spawnBurst(point,fire) {
 bursts.push({point:point.clone(),limb:attackSpec[running]?.limb,age:0,fire,fresh:true});
 if(fire)document.querySelector('#impact-flash').style.opacity='.8';
 readOnlyState.burst={ult:fire,kind:fire?'inferno':'wind',point:point.toArray(),opacity:fire?1:.32,width:fire?1.1:.36,lifetime:fire?1.1:.16};
}
function screenPoint(point) {
 const v=point.clone().project(camera);return {x:(v.x+1)*fxCanvas.width/2,y:(1-v.y)*fxCanvas.height/2};
}
function updateBursts(dt) {
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(fxCanvas.width!==w||fxCanvas.height!==h){fxCanvas.width=w;fxCanvas.height=h;}
 fx.clearRect(0,0,w,h);
 const unit=h/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.position.z);
 // A short orange trail follows the spinning foot, not a stationary screen decoration.
 if(ultimateStage===3) {
  actorRoot.updateMatrixWorld(true);const foot=actorRoot.getObjectByName('mixamorigLeftFoot');
  if(foot)for(let j=0;j<6;j++){const point=foot.getWorldPosition(new THREE.Vector3());point.x+=Math.sin(j*2.4)*.12;point.y+=j*.035;embers.push({point,age:0});if(embers.length>96)embers.shift();}
 }
 for(let i=embers.length-1;i>=0;i--){const e=embers[i];e.age+=dt;if(e.age>.8){embers.splice(i,1);continue;}const p=screenPoint(e.point);fx.fillStyle=`rgba(255,${130+Math.floor(e.age*200)},36,${.65*(1-e.age/.8)})`;fx.beginPath();fx.arc(p.x,p.y-e.age*unit*.4,unit*.055,0,Math.PI*2);fx.fill();}
 for(let i=bursts.length-1;i>=0;i--) {
  const b=bursts[i];if(b.fresh)b.fresh=false;else b.age+=dt;
  const life=b.fire?1.1:.16;if(b.age>life){bursts.splice(i,1);continue;}
  if(!b.fire&&b.limb){actorRoot.updateMatrixWorld(true);actorRoot.getObjectByName('mixamorig'+b.limb)?.getWorldPosition(b.point);}
  const p=screenPoint(b.point),q=1-b.age/life;
  fx.save();fx.translate(p.x,p.y);
  if(!b.fire) {
   // Two narrow, low-opacity curves, <=.36 world units wide vs a 1.78m cook.
   fx.strokeStyle=`rgba(225,235,235,${.32*q})`;fx.lineWidth=1.3;
   for(let j=0;j<2;j++){fx.beginPath();fx.ellipse(0,j*unit*.025,unit*.18,unit*.065,-facing*.5,Math.PI*.15,Math.PI*1.15);fx.stroke();}
  } else {
   // Adapted visual construction from drawUltimateFX: layered glow and curved flame tongues.
   fx.globalCompositeOperation='screen';
   const radius=Math.max(unit*1.45,w*.6),glow=fx.createRadialGradient(0,-unit*.12,0,0,-unit*.12,radius);
   glow.addColorStop(0,`rgba(255,246,176,${.8*q})`);glow.addColorStop(.3,`rgba(255,164,38,${.7*q})`);glow.addColorStop(.7,`rgba(255,59,12,${.35*q})`);glow.addColorStop(1,'#ff321000');fx.fillStyle=glow;fx.fillRect(-radius,-radius*1.3,radius*2,radius*2);
   // Gold shafts, steam puffs and rising embers are distinct from the fire tongues.
   for(let j=0;j<16;j++){const a=j*Math.PI/8;fx.fillStyle=`rgba(255,221,123,${.18*q})`;fx.beginPath();fx.moveTo(0,0);fx.arc(0,0,Math.hypot(w,h)*1.5,a,a+.065);fx.closePath();fx.fill();}
   // Ground-anchored expanding elliptical shockwave, independent of the airborne foot.
   const ground=screenPoint(new THREE.Vector3(actorRoot.position.x,.03,0));
   const ring=unit*(.65+b.age*3.2);
   fx.strokeStyle=`rgba(255,222,137,${q})`;fx.shadowColor='#ffad32';fx.shadowBlur=18;fx.lineWidth=5*q+2;
   fx.beginPath();fx.ellipse(ground.x-p.x,ground.y-p.y,ring,ring*.24,0,0,Math.PI*2);fx.stroke();fx.shadowBlur=0;
   for(let j=0;j<26;j++) {
    const x=(j/25-.5)*unit*1.9,base=unit*(.14+Math.sin(j*1.7)*.08),fh=unit*(.85+.65*(.5+.5*Math.sin(j*2.3+b.age*15))),fw=unit*.085;
    fx.fillStyle=`rgba(255,${j%2?90:164},28,${.8*q})`;fx.beginPath();fx.moveTo(x-fw,base);fx.bezierCurveTo(x-fw*2,base-fh*.4,x+fw,base-fh*.7,x-fw*.3,base-fh);fx.bezierCurveTo(x+fw*2,base-fh*.55,x+fw,base-fh*.2,x+fw,base);fx.fill();
    fx.fillStyle=`rgba(255,241,170,${.9*q})`;fx.beginPath();fx.moveTo(x-fw*.4,base);fx.quadraticCurveTo(x-fw,base-fh*.4,x,base-fh*.7);fx.quadraticCurveTo(x+fw,base-fh*.25,x+fw*.4,base);fx.fill();
   }
   fx.globalCompositeOperation='source-over';
   for(let j=0;j<6;j++){fx.fillStyle=`rgba(236,241,234,${.18*q})`;fx.beginPath();fx.ellipse(Math.sin(j*2+b.age*3)*unit*.45,-unit*(.35+j*.08+b.age*.5),unit*(.12+j*.015),unit*.09,0,0,Math.PI*2);fx.fill();}
   for(let j=0;j<72;j++){const angle=j*2.4;const x=Math.sin(angle)*unit*(.2+b.age*.6),y=-unit*(.1+(j%7)*.065+b.age*.8);fx.fillStyle=`rgba(255,${140+j%3*40},55,${q})`;fx.fillRect(x,y,3,unit*.05);}
  }
  fx.restore();
 }
 if(ultimateStage>=0||bursts.some(b=>b.fire)){fx.fillStyle='#050504';fx.fillRect(0,0,w,h*.065);fx.fillRect(0,h*.935,w,h*.065);}
 const flash=document.querySelector('#impact-flash');if(!bursts.some(b=>b.fire&&b.age===0))flash.style.opacity=Math.max(0,Number(flash.style.opacity)-dt*2);
 readOnlyState.burstVisible=bursts.length>0;readOnlyState.fireVisible=bursts.some(b=>b.fire);
 readOnlyState.finisherEffects=readOnlyState.fireVisible?['fire','steam','gold-rays','embers','shockwave','letterbox']:[];
}
// The simulation runs on elapsed wall time independently of expensive software rendering.
// Input and recovery cannot accrue a renderer-dependent backlog.
function updateSimulation(delta) {
 if(!mixer || document.hidden)return;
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
      if(running && !impacted && attackSpec[running] && activeAction.time/activeAction.getClip().duration>=attackSpec[running].at) {impacted=true;impact();}
      if(running && readOnlyState.clipFinished) {completeAction();}
    }
    for (const clip of Object.values(clips)) { const old = mixer.existingAction(clip); if (old && old !== activeAction && old.getEffectiveWeight() < .001) old.stop(); }
    if(combo && gameTime-lastImpact>1.1) combo=0;
    updateMeter();
    readOnlyState.animationTime = Number((activeAction ? activeAction.time : 0).toFixed(3));
    readOnlyState.animationDuration = activeAction ? activeAction.getClip().duration : 0;
    readOnlyState.renderFrames = renderer.info.render.frame;
    readOnlyState.triangles = renderer.info.render.triangles;
    if (walkDirection && readOnlyState.phase === 'play' && !guardHeld && ['walk', 'idle'].includes(readOnlyState.currentAnimation)) {
      actorRoot.position.x = THREE.MathUtils.clamp(actorRoot.position.x + walkDirection * simDelta * 1.15, -2.1, 2.1);
      if (readOnlyState.currentAnimation !== 'walk') playAnimation('walk', true);
    }
    if(walkDirection && facing!==walkDirection){facing=walkDirection;turnFrom=actorRoot.rotation.y;turnElapsed=0;}
    turnElapsed=Math.min(.13,turnElapsed+simDelta);
    actorRoot.rotation.y=THREE.MathUtils.lerp(turnFrom,facing*Math.PI/2,turnElapsed/.13);
    contactShadow.position.x = actorRoot.position.x;
    readOnlyState.position = { x: Number(actorRoot.position.x.toFixed(3)), z: Number(actorRoot.position.z.toFixed(3)) };
    if (inspectRig) {
      const poses = {};
      actorRoot.updateMatrixWorld(true);
      actorRoot.traverse(bone => { if (bone.isBone) poses[bone.name] = bone.getWorldPosition(new THREE.Vector3()).toArray(); });
      readOnlyState.bones = poses;
    }
    readOnlyState.playerHealth = currentHealth; readOnlyState.rivalHealth = enemyHealth;
}
let simulationWall=performance.now();
function advanceSimulation() {
 const now=performance.now(),dt=(now-simulationWall)/1000;
 simulationWall=now;
 updateSimulation(dt);
}
// Keep elapsed time even when a slow render delays a timer. Flush the old action
// before an input restart so pre-press time is never applied to the new clip.
setInterval(advanceSimulation,1000/120);
const fpsWindow = [];
function animate() {
  requestAnimationFrame(animate);
  const rawDelta = clock.getDelta();
  const delta = document.hidden ? 0 : Math.min(rawDelta, .5);
  if (mixer) {
    tempVector.set(actorRoot.position.x * .17, 1.04, 0);
    tempVector.x = actorRoot.position.x * (canvas.clientHeight > canvas.clientWidth ? 1 : .65);
    camera.position.x += (tempVector.x - camera.position.x) * (1 - Math.exp(-delta * 2.1));
    camera.position.y += ((canvas.clientHeight > canvas.clientWidth ? 2.25 : 2.15) - camera.position.y) * (1 - Math.exp(-delta * 2));
    const targetDistance = THREE.MathUtils.clamp(5.25 + Math.abs(actorRoot.position.x) * .34, 5.25, 6.1) - cinematic*.95;
    camera.position.z += (targetDistance - camera.position.z) * (1 - Math.exp(-delta * 1.75));
    cinematic=Math.max(0,cinematic-rawDelta*.65);

    shake=Math.max(0,shake-rawDelta*.22);
    camera.position.x+=Math.sin(gameTime*131)*shake;camera.position.y+=Math.cos(gameTime*107)*shake*.5;
    camera.lookAt(tempVector.x, .94, -1.25);
  }
  fpsFrames++; fpsElapsed += rawDelta;
  if (fpsElapsed >= .55) {
    fpsWindow.push(fpsFrames / fpsElapsed); if (fpsWindow.length > 8) fpsWindow.shift();
    readOnlyState.renderFps = Number((fpsWindow.reduce((a, b) => a + b, 0) / fpsWindow.length).toFixed(1));
    fpsFrames = 0; fpsElapsed = 0;
  }
  if (readOnlyState.loaded) stateTimer = stateTimer <= 0 ? 60 : Math.max(0, stateTimer - delta); timerLabel.textContent = String(Math.ceil(stateTimer)).padStart(2, '0');
  renderer.render(scene, camera);
  updateBursts(rawDelta);
}
animate();
