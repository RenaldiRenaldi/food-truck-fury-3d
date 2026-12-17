import * as THREE from 'three';

// Baked Mixamo clips (tools/bake-animations.mjs): one ~0.6MB binary replaces
// 16 animation FBX (7.3MB) plus 5 rigged FBX (3.5MB) that were only parsed
// for skeletons. Per clip we keep the exact source skeleton (local position,
// rest quaternion, bone-inverse matrix) and 30fps quaternion tracks quantized
// to int16, so retargeting sees the same motion as the FBX originals.
export function decodeAnimations(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (magic !== 'FTF1') throw new Error('Bad animation bundle');
  const headerLength = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, headerLength)));
  const payload = 8 + headerLength;
  const f32 = (offset, count) => new Float32Array(buffer, payload + offset, count);
  const i16 = (offset, count) => new Int16Array(buffer, payload + offset, count);
  const dequantize = (raw) => {
    const out = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i += 4) {
      let x = raw[i] / 32767, y = raw[i + 1] / 32767, z = raw[i + 2] / 32767, w = raw[i + 3] / 32767;
      const length = Math.hypot(x, y, z, w) || 1;
      out[i] = x / length; out[i + 1] = y / length; out[i + 2] = z / length; out[i + 3] = w / length;
    }
    return out;
  };
  return header.clips.map((meta) => {
    const boneCount = header.bones.length;
    const positions = f32(meta.skeleton, boneCount * 3);
    const inverses = f32(meta.skeleton + boneCount * 12, boneCount * 16);
    const restQuats = dequantize(i16(meta.skeleton + boneCount * 76, boneCount * 4));
    const bones = header.bones.map(([name], i) => {
      const bone = new THREE.Bone();
      bone.name = name;
      bone.position.fromArray(positions, i * 3);
      bone.quaternion.fromArray(restQuats, i * 4);
      return bone;
    });
    const root = new THREE.Group();
    header.bones.forEach(([, parent], i) => (parent < 0 ? root : bones[parent]).add(bones[i]));
    const boneInverses = bones.map((_, i) => new THREE.Matrix4().fromArray(inverses, i * 16));
    root.skeleton = new THREE.Skeleton(bones, boneInverses);
    const times = Float32Array.from({ length: meta.frames }, (_, frame) => frame / 30);
    const quats = dequantize(i16(meta.quats, meta.frames * meta.tracks.length * 4));
    const tracks = meta.tracks.map((boneIndex, trackIndex) => {
      const values = new Float32Array(meta.frames * 4);
      for (let frame = 0; frame < meta.frames; frame++)
        values.set(quats.subarray((frame * meta.tracks.length + trackIndex) * 4, (frame * meta.tracks.length + trackIndex) * 4 + 4), frame * 4);
      return new THREE.QuaternionKeyframeTrack(`${header.bones[boneIndex][0]}.quaternion`, times, values);
    });
    tracks.push(new THREE.VectorKeyframeTrack('mixamorigHips.position', times, f32(meta.hip, meta.frames * 3).slice()));
    const clip = new THREE.AnimationClip(meta.key, meta.duration, tracks);
    root.animations = [clip];
    root.updateMatrixWorld(true);
    return [meta.key, { root, skeleton: root.skeleton }];
  });
}

export async function loadBakedAnimations(url = 'assets/animations.bin') {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Animation bundle ${response.status}`);
  return decodeAnimations(await response.arrayBuffer());
}
