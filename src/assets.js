import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// Drop-in slots for Meshy GLB files. See public/models/README.md.
// A missing file is not an error: the procedural placeholder stays in place.
//
// The shipped Meshy 6 Lite models are untextured, meshopt-compressed and carry
// baked vertex colours (COLOR_0, projected from the Meshy reference images) plus
// a per-vertex glow mask (_EMISSIVE). The manifest controls scale, placement,
// facing and the stylized PBR response of each slot.

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

export async function loadManifest() {
  try {
    const res = await fetch('./models/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return { slots: {} };
    return await res.json();
  } catch {
    return { slots: {} };
  }
}

function looksLikeGlb(buffer) {
  if (!buffer || buffer.byteLength < 4) return false;
  const magic = new DataView(buffer).getUint32(0, true);
  return magic === 0x46546c67; // 'glTF'
}

async function fetchModel(file) {
  const res = await fetch('./models/' + file, { cache: 'no-cache' });
  if (!res.ok) return null;
  const type = res.headers.get('content-type') || '';
  const buffer = await res.arrayBuffer();
  // Vite dev server answers missing files with index.html (status 200).
  if (type.includes('text/html') || !looksLikeGlb(buffer)) return null;
  return new Promise((resolve, reject) => {
    loader.parse(buffer, './models/', resolve, reject);
  });
}

function hasTexture(material) {
  if (!material) return false;
  return Boolean(material.map || material.emissiveMap);
}

// Adds the per-vertex glow mask (_EMISSIVE) to a standard material.
function applyGlowMask(material, glowColor, glowStrength) {
  const color = new THREE.Color(glowColor);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlowColor = { value: color };
    shader.uniforms.uGlowStrength = { value: glowStrength };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _emissive;\nvarying float vGlowMask;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlowMask = _emissive;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlowColor;\nuniform float uGlowStrength;\nvarying float vGlowMask;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlowColor * vGlowMask * uGlowStrength;');
  };
  material.customProgramCacheKey = () => 'glow-mask';
}

export function prepareModel(gltf, slot) {
  const root = cloneSkinned(gltf.scene);
  if (slot.rotationX) root.rotation.x += THREE.MathUtils.degToRad(slot.rotationX);
  if (slot.rotationZ) root.rotation.z += THREE.MathUtils.degToRad(slot.rotationZ);
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const height = Math.max(size.y, 0.0001);
  const target = slot.targetHeight ?? 1.6;
  const scale = (target / height) * (slot.scale ?? 1);
  root.scale.multiplyScalar(scale);
  root.updateMatrixWorld(true);

  // Centre on X/Z and stand the lowest point on the ground (plus optional offset).
  const box2 = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  box2.getCenter(center);
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box2.min.y;
  root.position.y += slot.yOffset ?? 0;

  // Facing: wrap in a pivot so the recentring above is not rotated away.
  const pivot = new THREE.Group();
  pivot.add(root);
  pivot.rotation.y = THREE.MathUtils.degToRad(slot.rotationY ?? 0);

  const tint = slot.tint ? new THREE.Color(slot.tint) : null;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = slot.castShadow !== false;
    obj.receiveShadow = true;
    if (!obj.geometry.attributes.normal) obj.geometry.computeVertexNormals();
    const hasVertexColors = Boolean(obj.geometry.attributes.color) && slot.vertexColors !== false;
    const hasGlowMask = Boolean(obj.geometry.attributes._emissive);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = mats.map((mat) => {
      // Meshy 6 Lite downloads ship without a material: start from a clean PBR one.
      let cloned;
      if (!mat || !(mat.isMeshStandardMaterial)) {
        cloned = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05 });
      } else {
        cloned = mat.clone();
      }
      if (hasVertexColors) {
        cloned.vertexColors = true;
        cloned.color.set(0xffffff);
      } else if (!hasTexture(cloned) && tint && cloned.color) {
        const lum = cloned.color.r * 0.3 + cloned.color.g * 0.5 + cloned.color.b * 0.2;
        if (lum > 0.85 || slot.forceTint) cloned.color.copy(tint);
      }
      if (slot.colorBoost && hasVertexColors) cloned.color.setScalar(slot.colorBoost);
      if (slot.roughness !== undefined) cloned.roughness = slot.roughness;
      if (slot.metalness !== undefined) cloned.metalness = slot.metalness;
      if (slot.flatShading) cloned.flatShading = true;
      if (slot.emissive) {
        cloned.emissive = new THREE.Color(slot.emissive);
        cloned.emissiveIntensity = slot.emissiveIntensity ?? 0.2;
      }
      if (hasGlowMask && (slot.glowStrength ?? 0) > 0) {
        applyGlowMask(cloned, slot.glowColor || '#ffffff', slot.glowStrength);
      }
      if (slot.envMapIntensity !== undefined) cloned.envMapIntensity = slot.envMapIntensity;
      cloned.needsUpdate = true;
      return cloned;
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
  });

  const wrapper = new THREE.Group();
  wrapper.add(pivot);
  wrapper.userData.animations = gltf.animations || [];
  wrapper.userData.modelRoot = root;
  wrapper.userData.slot = slot;
  return wrapper;
}

export async function loadSlots(manifest) {
  const slots = manifest.slots || {};
  const loaded = {};
  await Promise.all(Object.entries(slots).map(async ([name, slot]) => {
    if (!slot || !slot.file) return;
    try {
      const gltf = await fetchModel(slot.file);
      if (!gltf) return;
      loaded[name] = { gltf, slot };
    } catch (err) {
      console.warn('Model slot "' + name + '" failed to load, using placeholder.', err);
    }
  }));
  return loaded;
}

export function instantiate(loaded, name) {
  const entry = loaded[name];
  if (!entry) return null;
  const model = prepareModel(entry.gltf, entry.slot);
  if (model.userData.animations.length) {
    const mixer = new THREE.AnimationMixer(model.userData.modelRoot);
    const clips = model.userData.animations;
    const idle = clips.find((c) => /idle|stand/i.test(c.name)) || clips[0];
    mixer.clipAction(idle).play();
    model.userData.mixer = mixer;
    model.userData.clips = clips;
  }
  return model;
}
