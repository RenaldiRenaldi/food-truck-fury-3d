// Bake the 16 Mixamo animation FBX into assets/animations.bin (see
// src/animations.js for the format). Usage:
//   node tools/bake-animations.mjs [source-dir]
// Source FBX are no longer shipped; point source-dir at a checkout that
// still has assets/models/animations (git history before this bake).
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const actionFiles = {
  idle: 'Fighting_Idle', walk: 'Walking', punch: 'Punching', roundhouse: 'Roundhouse_Kick',
  frontKick: 'Kicking', block: 'Standing_Block_Idle', hit: 'Hit_Reaction',
  ko: 'Dying', victory: 'Victory', taunt: 'Taunt', cross: 'Back_Hand_Cross',
  launch: 'Uppercut', jump: 'Jumping', dash: 'Dodging_Right', ult: 'Armada',
  throw: 'Shoulder_Throw_Aggressor'
};
const sourceDir = process.argv[2] || 'assets/models/animations';
const quantize = (values) => Int16Array.from(values, (v) => Math.round(THREE.MathUtils.clamp(v, -1, 1) * 32767));

let boneMeta = null;
const sections = [];
const clips = [];
let offset = 0;
const push = (typed) => {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  sections.push(bytes);
  const at = offset;
  offset += bytes.length;
  return at;
};

for (const [key, file] of Object.entries(actionFiles)) {
  const data = fs.readFileSync(path.join(sourceDir, `${file}.fbx`));
  const root = new FBXLoader().parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  root.updateMatrixWorld(true);
  const bones = [];
  root.traverse((o) => { if (o.isBone) bones.push(o); });
  const skeleton = new THREE.Skeleton(bones);
  if (!boneMeta) boneMeta = bones.map((bone) => [bone.name, bones.indexOf(bone.parent)]);
  // Traversal order differs between FBX exports; canonicalize to clip one.
  const order = boneMeta.map(([name]) => bones.findIndex((b) => b.name === name));
  if (order.includes(-1) || bones.length !== boneMeta.length) throw new Error(`${file}: skeleton layout differs`);
  const orderedBones = order.map((i) => bones[i]);
  const orderedInverses = order.map((i) => skeleton.boneInverses[i]);
  const clip = root.animations[0];
  const frames = Math.round(clip.duration * 30);
  const quatTracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion'));
  const hipTrack = clip.tracks.find((t) => t.name === 'mixamorigHips.position');
  if (!hipTrack) throw new Error(`${file}: no hip track`);

  // Skeleton section: f32 positions, f32 bone inverses, i16 rest quaternions.
  const skeletonAt = offset;
  push(Float32Array.from(orderedBones.flatMap((b) => b.position.toArray())));
  push(Float32Array.from(orderedInverses.flatMap((m) => m.elements)));
  push(quantize(orderedBones.flatMap((b) => b.quaternion.toArray())));

  // Clip section: i16 quaternions frame-major, resampled at the 30fps the
  // retargeter samples, then f32 hip positions.
  const samplers = quatTracks.map((t) => t.createInterpolant());
  const quats = [];
  for (let frame = 0; frame < frames; frame++)
    for (const sample of samplers) quats.push(...sample.evaluate(frame / 30));
  const quatsAt = push(quantize(quats));
  const hipSample = hipTrack.createInterpolant();
  const hip = [];
  for (let frame = 0; frame < frames; frame++) hip.push(...hipSample.evaluate(frame / 30));
  const hipAt = push(Float32Array.from(hip));

  clips.push({
    key, duration: clip.duration, frames,
    tracks: quatTracks.map((t) => boneMeta.findIndex(([name]) => `${name}.quaternion` === t.name)),
    skeleton: skeletonAt, quats: quatsAt, hip: hipAt
  });
  console.log(key, file, `${frames} frames`);
}

const header = Buffer.from(JSON.stringify({ bones: boneMeta, clips }));
const paddedHeader = Buffer.alloc(Math.ceil(header.length / 4) * 4, 0x20);
header.copy(paddedHeader);
const prefix = Buffer.alloc(8);
prefix.write('FTF1', 0, 'ascii');
prefix.writeUInt32LE(paddedHeader.length, 4);
const out = Buffer.concat([prefix, paddedHeader, ...sections]);
fs.writeFileSync('assets/animations.bin', out);
console.log(`assets/animations.bin ${(out.length / 1024).toFixed(0)}KB`);
