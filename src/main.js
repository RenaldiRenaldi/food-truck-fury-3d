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
  ko: 'Dying', victory: 'Victory', taunt: 'Taunt'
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
const sfxFiles = { punch: 'punch.ogg', kick: 'kick.ogg', block: 'shield-block.ogg', fall: 'body-fall.ogg' };

function announce(text, ms = 800) {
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
  const [loop, punch, kick, block, fall] = await Promise.all([
    decodeAudio('assets/audio/fight_looped.ogg'), ...Object.values(sfxFiles).map(file => decodeAudio(`assets/audio/sfx/${file}`))
  ]);
  musicBuffer = loop; sounds = { punch, kick, block, fall };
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

function playAnimation(name, loop = false) {
  const next = clips[name]; if (!next || !mixer) return;
  const nextAction = mixer.clipAction(next);
  nextAction.reset().setEffectiveWeight(1).setEffectiveTimeScale(1); nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  nextAction.clampWhenFinished = !loop; nextAction.enabled = true;
  if (activeAction && activeAction !== nextAction) nextAction.crossFadeFrom(activeAction, .16, false);
  nextAction.play(); activeAction = nextAction; readOnlyState.currentAnimation = name; animationTime = 0;
}
function action(name, sfx, damage = 0) {
  if (!readOnlyState.loaded || readOnlyState.phase === 'ko') return;
  if (guardHeld) guardHeld = false;
  readOnlyState.phase = 'play';
  playAnimation(name);
  if (sfx) playSound(sfx);
  if (damage) {
    enemyHealth = Math.max(0, enemyHealth - damage); rivalHealth.style.width = `${enemyHealth}%`;
    announce(enemyHealth === 0 ? 'DEMO METER EMPTY' : `${name === 'punch' ? 'PUNCH' : 'KICK'} · MOTION TEST`, 650);
  }

}
function doGuard(on) {
  if (!readOnlyState.loaded || readOnlyState.phase === 'ko') return;
  guardHeld = on;
  if (on) {
    readOnlyState.phase = 'play'; playAnimation('block', true);
    if (!guardTimeout) guardTimeout = setTimeout(() => {
      guardTimeout = null;
      if (guardHeld) { playSound('block'); announce('BLOCK CONFIRMED'); }
    }, 570);
  } else {
    clearTimeout(guardTimeout); guardTimeout = null;
    if (readOnlyState.phase === 'play' && walkDirection === 0) playAnimation('idle', true);
  }
}
function beginKo() {
  if (!readOnlyState.loaded) return;
  clearTimeout(guardTimeout); guardTimeout = null; guardHeld = false; walkDirection = 0;
  readOnlyState.phase = 'ko'; currentHealth = 0; playerHealth.style.width = '0%';
  playAnimation('ko'); announce('KNOCKOUT', 1600); koHold = 0;
}
function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (event.repeat && ['j','k','l','t','r','v'].includes(key)) return;
  unlockAudio(); if (soundEnabled) audioReady();
  switch (key) {
    case 'a': case 'arrowleft': walkDirection = -1; break;
    case 'd': case 'arrowright': walkDirection = 1; break;
    case 's': if (!event.repeat) doGuard(true); break;
    case 'j': action('punch', 'punch', 7); break;
    case 'k': action('roundhouse', 'kick', 12); break;
    case 'l': action('frontKick', 'kick', 9); break;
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
  const keyFor = { left: 'a', right: 'd', punch: 'j', kick: 'k', block: 's' }[button.dataset.control];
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
      playAnimation(guardHeld ? 'block' : walkDirection ? 'walk' : 'idle', true);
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
          const inPlace = ['walk', 'idle', 'block'].includes(key);
          hipTrack.values[i * 3] = inPlace ? 0 : (value[0] - first[0]) * scale;
          hipTrack.values[i * 3 + 1] = bindHipHeight + (value[1] - first[1]) * scale;
          hipTrack.values[i * 3 + 2] = inPlace ? 0 : (value[2] - first[2]) * scale;
        }
      }
      clip.name = key; clips[key] = clip; readOnlyState.loadedAnimations.push(key); readOnlyState.animationDurations[key] = Number(clip.duration.toFixed(3));
    }
    const missingBones = mainSkin.skeleton.bones.filter(bone => !nameMap[bone.name]).map(bone => bone.name);
    if (missingBones.length) console.warn('Unmapped (non-critical) skeleton bones:', missingBones);
    if (Object.keys(clips).length !== 10) throw new Error(`Expected 10 clips; loaded ${Object.keys(clips).length}.`);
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

const fpsWindow = [];
function animate() {
  requestAnimationFrame(animate);
  const rawDelta = clock.getDelta();
  const delta = document.hidden ? 0 : Math.min(rawDelta, .1);
  if (mixer) {
    if (koHold > 0) { koHold -= delta; if (koHold <= 0) { currentHealth = 100; playerHealth.style.width = '100%'; readOnlyState.phase = 'play'; playAnimation('idle', true); announce('STANCE RESET'); } }
    mixer.update(delta); animationTime += delta;
    for (const clip of Object.values(clips)) { const old = mixer.existingAction(clip); if (old && old !== activeAction && old.getEffectiveWeight() < .001) old.stop(); }
    if (activeAction && !guardHeld && readOnlyState.phase === 'play' && activeAction.loop === THREE.LoopOnce && activeAction.time >= activeAction.getClip().duration - .025) {
      playAnimation(walkDirection ? 'walk' : 'idle', true);
    }
    readOnlyState.animationTime = Number((activeAction ? activeAction.time : 0).toFixed(3));
    readOnlyState.animationDuration = activeAction ? activeAction.getClip().duration : 0;
    readOnlyState.renderFrames = renderer.info.render.frame;
    readOnlyState.triangles = renderer.info.render.triangles;
    if (walkDirection && readOnlyState.phase === 'play' && !guardHeld && ['walk', 'idle'].includes(readOnlyState.currentAnimation)) {
      actorRoot.position.x = THREE.MathUtils.clamp(actorRoot.position.x + walkDirection * delta * 1.15, -2.1, 2.1);
      if (readOnlyState.currentAnimation !== 'walk') playAnimation('walk', true);
    }
    contactShadow.position.x = actorRoot.position.x;
    readOnlyState.position = { x: Number(actorRoot.position.x.toFixed(3)), z: Number(actorRoot.position.z.toFixed(3)) };
    if (inspectRig) {
      const poses = {};
      actorRoot.updateMatrixWorld(true);
      actorRoot.traverse(bone => { if (bone.isBone) poses[bone.name] = bone.getWorldPosition(new THREE.Vector3()).toArray(); });
      readOnlyState.bones = poses;
    }
    readOnlyState.playerHealth = currentHealth; readOnlyState.rivalHealth = enemyHealth;
    tempVector.set(actorRoot.position.x * .17, 1.04, 0);
    tempVector.x = actorRoot.position.x * (canvas.clientHeight > canvas.clientWidth ? 1 : .65);
    camera.position.x += (tempVector.x - camera.position.x) * (1 - Math.exp(-delta * 2.1));
    camera.position.y += ((canvas.clientHeight > canvas.clientWidth ? 2.25 : 2.15) - camera.position.y) * (1 - Math.exp(-delta * 2));
    const targetDistance = THREE.MathUtils.clamp(5.25 + Math.abs(actorRoot.position.x) * .34, 5.25, 6.1);
    camera.position.z += (targetDistance - camera.position.z) * (1 - Math.exp(-delta * 1.75));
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
}
animate();
