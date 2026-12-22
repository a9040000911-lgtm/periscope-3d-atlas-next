import * as THREE from '../vendor/three/build/three.webgpu.js';
import * as TSL from '../vendor/three/build/three.tsl.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';

const FRAME_MAP = [
  [0, 0],
  [0.051092, 8],
  [0.135769, 16],
  [0.178644, 21],
  [0.248116, 30],
  [0.322229, 36],
  [0.418479, 42],
  [0.52972, 63],
  [0.646, 72],
  [0.76, 80],
  [0.8488, 86],
  [0.8824, 107],
  [0.9376, 128],
  [1, 150],
];

function frameForProgress(progress) {
  const p = Math.min(1, Math.max(0, progress));
  for (let i = 1; i < FRAME_MAP.length; i += 1) {
    const [p1, f1] = FRAME_MAP[i];
    if (p <= p1) {
      const [p0, f0] = FRAME_MAP[i - 1];
      const t = (p - p0) / ((p1 - p0) || 1);
      return f0 + (f1 - f0) * t;
    }
  }
  return 150;
}

const p3dSource = new URL('../../assets/winter_wheat.p3d?v=wheat-macro-1', import.meta.url);
const glbSource = new URL('../../assets/winter_wheat.glb', import.meta.url);
const assetsBase = new URL('../../assets/', import.meta.url);

function unscrambleP3dInPlace(u8, saltU8) {
  const n = u8.byteLength;
  const blockSz = 65536;
  const fullBlocks = Math.floor(n / blockSz);
  if (fullBlocks > 1) {
    const tmp = new Uint8Array(blockSz);
    for (let b = 0; b < (fullBlocks >> 1); b++) {
      const o1 = b * blockSz;
      const o2 = (fullBlocks - 1 - b) * blockSz;
      tmp.set(u8.subarray(o1, o1 + blockSz));
      u8.set(u8.subarray(o2, o2 + blockSz), o1);
      u8.set(tmp, o2);
    }
    tmp.fill(0);
  }
  const mask256 = new Uint8Array(256);
  for (let k = 0; k < 256; k++) {
    mask256[k] = saltU8[k & 15] ^ ((k * 131) & 0xff);
  }
  if ((u8.byteOffset & 3) === 0 && n >= 256) {
    const mask32 = new Uint32Array(mask256.buffer);
    const wordCount = n >>> 2;
    const u32 = new Uint32Array(u8.buffer, u8.byteOffset, wordCount);
    for (let w = 0; w < wordCount; w++) {
      u32[w] ^= mask32[w & 63];
    }
    for (let i = wordCount << 2; i < n; i++) {
      u8[i] ^= mask256[i & 255];
    }
  } else {
    for (let i = 0; i < n; i++) {
      u8[i] ^= mask256[i & 255];
    }
  }
  mask256.fill(0);
}

async function decryptProtectedP3dStream(encBuffer, modelUrl) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('WebCrypto AES-GCM unavailable in insecure context');
  }
  const encU8 = new Uint8Array(encBuffer);
  if (
    encU8.byteLength < 48 ||
    encU8[0] !== 0x50 ||
    encU8[1] !== 0x33 ||
    encU8[2] !== 0x44 ||
    encU8[3] !== 0x32
  ) {
    throw new Error('Invalid P3D2 container header');
  }
  const rawHost = String(globalThis.location?.hostname || '').toLowerCase();
  const canonicalHost = globalThis.location?.protocol === 'https:' ? rawHost : '';
  const cleanPath = String(modelUrl).split('?')[0].split('#')[0];
  const fileBase = cleanPath.slice(cleanPath.lastIndexOf('/') + 1);
  const cropKey = fileBase.replace(/\.p3d$/i, '');

  const salt = encU8.slice(4, 20);
  const iv = encU8.slice(20, 32);
  const encText = new TextEncoder();
  const suffixU8 = encText.encode(`|${canonicalHost}|${String.fromCharCode(...[62,60,105,63,104,104,63,60,111,98,104,59,60,109,99,105,56,105,59,105,59,109,109,60,59,60,57,104,110,59,104,57,107,98,99,110,63,57,106,106,62,105,62,110,98,107,99,62].map((c)=>c^0x5a))}|${cropKey}`);
  const seedU8 = new Uint8Array(salt.byteLength + suffixU8.byteLength);
  seedU8.set(salt, 0);
  seedU8.set(suffixU8, salt.byteLength);

  const keyDigest = await globalThis.crypto.subtle.digest('SHA-256', seedU8);
  seedU8.fill(0);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyDigest,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  new Uint8Array(keyDigest).fill(0);

  const aadU8 = encText.encode(`P3D2:${cropKey}:${canonicalHost}`);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aadU8 },
    cryptoKey,
    encU8.subarray(32)
  );
  encU8.fill(0);
  iv.fill(0);
  aadU8.fill(0);

  unscrambleP3dInPlace(new Uint8Array(plainBuf), salt);
  salt.fill(0);
  return plainBuf;
}

async function loadWheatGltf() {
  const loader = new GLTFLoader();
  if (globalThis.location?.protocol === 'https:') {
    try {
      const response = await fetch(p3dSource.href);
      if (!response.ok) throw new Error(`P3D2 HTTP ${response.status}`);
      const plainBuffer = await decryptProtectedP3dStream(await response.arrayBuffer(), p3dSource.href);
      return await loader.parseAsync(plainBuffer, assetsBase.href);
    } catch (p3dError) {
      console.warn('[wheat-macro] protected model unavailable, falling back to source GLB:', p3dError);
    }
  }
  return loader.loadAsync(glbSource.href);
}

export async function createGerminationScene(canvas, { forceWebGL = false } = {}) {
  const renderer = new THREE.WebGPURenderer({ canvas, alpha: true, antialias: true, forceWebGL });
  const [gltf] = await Promise.all([loadWheatGltf(), renderer.init()]);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const seed = gltf.scene.getObjectByName('Wheat_Seed');
  const earBone = gltf.scene.getObjectByName('DEF_growth_spike_0');
  const clip = gltf.animations.find(item => item.name === 'Growth');
  if (!seed?.isSkinnedMesh || !clip) throw new Error('The wheat seed or its growth clip is missing');

  const originalMaterial = seed.material;
  seed.material = makeSeedMaterial(originalMaterial);
  seed.geometry = seed.geometry.clone();
  seed.frustumCulled = false;
  gltf.scene.traverse(object => {
    if (object.isMesh) object.frustumCulled = false;
  });
  scene.add(gltf.scene);

  const mixer = new THREE.AnimationMixer(gltf.scene);
  mixer.clipAction(clip).play();
  mixer.setTime(0);

  scene.add(new THREE.HemisphereLight(0xffeed9, 0x706154, 0.74));
  addLight(scene, 0xffe9cf, 2.45, [-4, 3.5, -0.9]);
  addLight(scene, 0xe7eeff, 0.53, [3, -0.5, -4]);
  addLight(scene, 0xffe7c2, 1.15, [-1.4, 2, 3]);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 4);
  const direction = new THREE.Vector3(-0.50, 0.45, -1).normalize();
  const vertical = new THREE.Vector3(0, 1, 0);
  const orbitAngles = new THREE.Spherical();
  const shotFocus = new THREE.Vector3();
  const atlasBox = new THREE.Box3();
  const atlasSize = new THREE.Vector3();
  const atlasCenter = new THREE.Vector3();
  const atlasPoint = new THREE.Vector3();
  let pose;

  function measureBounds() {
    atlasBox.makeEmpty();
    gltf.scene.traverse(mesh => {
      if (!mesh?.visible || !mesh.isSkinnedMesh || !mesh.geometry?.attributes?.position) return;
      const count = mesh.geometry.attributes.position.count;
      const step = count <= 400 ? 1 : Math.max(1, Math.floor(count / 260));
      for (let i = 0; i < count; i += step) {
        mesh.getVertexPosition(i, atlasPoint);
        atlasPoint.applyMatrix4(mesh.matrixWorld);
        atlasBox.expandByPoint(atlasPoint);
      }
    });
    if (atlasBox.isEmpty()) atlasBox.setFromCenterAndSize(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0.08, 0.2, 0.08));
    return atlasBox;
  }

  function resize(width, height, pixelRatio = 1) {
    const aspect = width / height;
    const frustumHeight = Math.max(0.01335, 0.0206 / aspect);
    camera.left = -frustumHeight * aspect / 2;
    camera.right = -camera.left;
    camera.bottom = -frustumHeight / 2;
    camera.top = -camera.bottom;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(1.7, pixelRatio));
    renderer.setSize(width, height, false);
  }

  function updateGrowth(progress) {
    const frame = frameForProgress(progress);
    mixer.setTime(frame / 24);
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(mesh => {
      if (mesh.visible && mesh.isSkinnedMesh) mesh.skeleton.update();
    });
    const bounds = measureBounds();
    return { progress, frame, bounds };
  }

  function render(progress, angle = 0, elevation = 0, detail = false, orbit) {
    if (pose?.progress !== progress) pose = updateGrowth(progress);

    pose.bounds.getCenter(atlasCenter);
    pose.bounds.getSize(atlasSize);
    const modelHeight = Math.max(0.01, atlasSize.y);
    const modelWidth = Math.max(0.01, Math.max(atlasSize.x, atlasSize.z));
    const early = 1 - smoothstep((progress - 0.05) / 0.25);

    if (detail === 'ear' && earBone) {
      earBone.getWorldPosition(shotFocus);
      shotFocus.y += Math.max(0.018, modelHeight * 0.018);
    } else if (detail === 'roots') {
      shotFocus.set(atlasCenter.x * 0.15, pose.bounds.min.y * 0.45, atlasCenter.z * 0.15);
    } else {
      shotFocus.copy(atlasCenter);
      shotFocus.y += modelHeight * (0.015 + 0.02 * early);
      shotFocus.x -= modelWidth * (0.015 + 0.01 * early);
    }

    camera.position.copy(direction).applyAxisAngle(vertical, angle);
    camera.position.y += elevation;
    if (orbit) {
      orbitAngles.setFromVector3(camera.position);
      orbitAngles.theta += orbit.yaw;
      orbitAngles.phi = THREE.MathUtils.clamp(orbitAngles.phi + orbit.pitch, 0.06, Math.PI - 0.06);
      camera.position.setFromSpherical(orbitAngles);
    }
    camera.position.normalize().multiplyScalar(1.05).add(shotFocus);

    const frustumH = camera.top - camera.bottom;
    const frustumW = camera.right - camera.left;
    let zoom;
    if (detail === 'ear') {
      zoom = Math.min(frustumH / 0.17, frustumW / 0.15);
    } else if (detail === 'roots') {
      const rootH = Math.max(0.10, atlasCenter.y - pose.bounds.min.y + 0.06);
      const rootW = Math.max(0.14, modelWidth * 1.15);
      zoom = Math.min(frustumH / rootH, frustumW / rootW);
    } else {
      const padH = modelHeight * (1.18 + 0.25 * early);
      const padW = modelWidth * (1.38 + 0.45 * early);
      zoom = Math.min(frustumH / padH, frustumW / padW);
      zoom = Math.min(zoom, 2.8);
    }

    camera.zoom = zoom * (orbit?.zoom ?? 1);
    camera.updateProjectionMatrix();
    camera.lookAt(shotFocus);
    renderer.info.reset();
    renderer.render(scene, camera);
    return {
      progress,
      triangles: renderer.info.render.triangles,
      drawCalls: renderer.info.render.drawCalls,
    };
  }

  return { resize, render, backend: renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2' };
}

function makeSeedMaterial(original) {
  const material = new THREE.MeshPhysicalNodeMaterial({
    map: original.map, normalMap: original.normalMap, roughnessMap: original.roughnessMap,
    aoMap: original.aoMap, aoMapIntensity: 0.64,
    color: original.color, roughness: 0.91, ior: 1.32, specularIntensity: 0.30, side: THREE.DoubleSide,
  });
  const millimeters = TSL.positionGeometry.mul(1000);
  const grainAxes = TSL.vec3(
    millimeters.dot(TSL.vec3(0.86, 0.26, -0.43)),
    millimeters.dot(TSL.vec3(0.46, 0, 0.89)),
    millimeters.dot(TSL.vec3(-0.23, 0.96, 0.12)),
  );
  const footprint = TSL.max(millimeters.dFdx().length(), millimeters.dFdy().length());
  const resolvedPores = TSL.smoothstep(0.022, 0.055, footprint).oneMinus();
  const coat = TSL.mx_noise_float(grainAxes.mul(TSL.vec3(0.41, 0.79, 0.72)));
  const warp = TSL.mx_noise_float(millimeters.mul(1.43));
  const patches = TSL.mx_noise_float(grainAxes.mul(TSL.vec3(1.12, 2.45, 2.15)).add(warp.mul(0.65)));
  const patchStrength = TSL.smoothstep(-0.37, 0.32, patches);
  const wrinkles = TSL.mx_noise_float(grainAxes.mul(TSL.vec3(1.8, 6.8, 5.4)).add(warp.mul(2.1)));
  const strands = TSL.mx_noise_float(grainAxes.mul(TSL.vec3(4.4, 12.5, 14.2)).add(warp.mul(0.81)));
  const pores = TSL.mx_noise_float(grainAxes.mul(TSL.vec3(14, 24, 21)).add(warp.mul(1.08))).mul(resolvedPores);
  const bakedTint = TSL.mix(TSL.vec3(1), TSL.vertexColor().rgb, 0.66);
  const skinTone = TSL.materialColor.mul(bakedTint).mul(TSL.vec3(
    coat.mul(0.13).add(0.92),
    coat.mul(0.10).add(0.88),
    coat.mul(0.08).add(0.79),
  )).mul(wrinkles.mul(0.055).add(strands.mul(0.15)).add(pores.mul(0.068)).add(1));
  const pericarp = skinTone.mul(TSL.mix(TSL.vec3(0.92, 0.86, 0.77), TSL.vec3(1.06, 1.04, 0.99), patchStrength));
  material.colorNode = pericarp;
  material.roughnessNode = TSL.materialRoughness.mul(0.57).add(0.18).add(coat.mul(0.12)).clamp(0.40, 0.78);
  const atlasNormal = TSL.normalMap(TSL.texture(original.normalMap), TSL.vec2(original.normalScale).mul(0.36));
  const relief = strands.mul(patchStrength.mul(0.27).add(0.61)).add(wrinkles.mul(0.21)).add(pores.mul(0.31));
  material.normalNode = surfaceRelief(relief, atlasNormal, 0.56);
  return material;
}

function surfaceRelief(height, normal, scale) {
  const vx = TSL.positionView.dFdx().normalize();
  const vy = TSL.positionView.dFdy().normalize();
  const rx = vy.cross(normal);
  const ry = normal.cross(vx);
  const determinant = vx.dot(rx).mul(TSL.faceDirection);
  const gradient = rx.mul(height.dFdx()).add(ry.mul(height.dFdy())).mul(determinant.sign()).mul(scale);
  return normal.mul(determinant.abs()).sub(gradient).normalize();
}

function addLight(scene, color, intensity, position) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...position);
  scene.add(light);
}

function smoothstep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
