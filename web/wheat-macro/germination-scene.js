import * as THREE from '../vendor/three/build/three.webgpu.js';
import * as TSL from '../vendor/three/build/three.tsl.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { createSeedlingShoot, shootDirection } from './seedling-shoot.js';
import { atlasModelStart, bootingStart, flagLeafStart, headingStart, stemExtensionStart } from './growth-timing.js';

const ATLAS_FRAME_MAP = [
  [atlasModelStart, 46],
  [0.5297, 63],
  [0.646, 72],
  [0.76, 80],
  [0.8488, 86],
  [0.8824, 107],
  [0.9376, 128],
  [1, 150],
];

function atlasFrameForProgress(progress) {
  const p = Math.min(1, Math.max(atlasModelStart, progress));
  for (let i = 1; i < ATLAS_FRAME_MAP.length; i += 1) {
    const [p1, f1] = ATLAS_FRAME_MAP[i];
    if (p <= p1) {
      const [p0, f0] = ATLAS_FRAME_MAP[i - 1];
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

const modelRootBase = new THREE.Vector3(-0.00124, 0.00045, 0.00035);
const outward = new THREE.Vector3(-0.21, -0.97, 0.13).normalize();
const buriedDepth = 0.00042;
const hairRings = 4;
const hairSides = 5;

export async function createGerminationScene(canvas, { forceWebGL = false } = {}) {
  const renderer = new THREE.WebGPURenderer({ canvas, alpha: true, antialias: true, forceWebGL });
  const [gltf] = await Promise.all([loadWheatGltf(), renderer.init()]);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const seed = gltf.scene.getObjectByName('Wheat_Seed');
  const culms = gltf.scene.getObjectByName('Wheat_Culms');
  const foliage = gltf.scene.getObjectByName('Wheat_Foliage');
  const spikesRoots = gltf.scene.getObjectByName('Wheat_Roots_And_Spikes');
  const earBone = gltf.scene.getObjectByName('DEF_growth_spike_0');
  const seedBone = gltf.scene.getObjectByName('DEF_growth_seed_grain');
  const clip = gltf.animations.find(item => item.name === 'Growth');
  if (!seed?.isSkinnedMesh || !seedBone || !clip) throw new Error('The wheat seed or its growth clip is missing');

  gltf.scene.traverse(object => {
    if (object.isMesh) object.visible = object === seed;
  });
  const originalMaterial = seed.material;
  const opening = TSL.uniform(0);
  const seedAge = TSL.uniform(0);
  const embryoCenter = TSL.uniform(new THREE.Vector3());
  const macroSeedMaterial = makeSeedMaterial(originalMaterial, opening, embryoCenter, seedAge);
  seed.material = macroSeedMaterial;
  seed.geometry = seed.geometry.clone();
  seed.frustumCulled = false;
  const atlasMeshes = [culms, foliage, spikesRoots, seed].filter(Boolean);
  for (const mesh of atlasMeshes) mesh.frustumCulled = false;
  scene.add(gltf.scene);

  const mixer = new THREE.AnimationMixer(gltf.scene);
  mixer.clipAction(clip).play();
  mixer.setTime(0);
  const seedOrientation = seedBone.quaternion.clone();

  scene.add(new THREE.HemisphereLight(0xffeed9, 0x706154, 0.74));
  addLight(scene, 0xffe9cf, 2.45, [-4, 3.5, -0.9]);
  addLight(scene, 0xe7eeff, 0.53, [3, -0.5, -4]);
  addLight(scene, 0xffe7c2, 1.15, [-1.4, 2, 3]);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 3);
  const focus = new THREE.Vector3(0.0019, -0.00075, -0.00045);
  const direction = new THREE.Vector3(-0.50, 0.45, -1).normalize();
  const vertical = new THREE.Vector3(0, 1, 0);
  const orbitAngles = new THREE.Spherical();
  const ray = new THREE.Raycaster(modelRootBase.clone().addScaledVector(outward, 0.006), outward.clone().negate());
  gltf.scene.updateMatrixWorld(true);
  seed.skeleton.update();
  const initialHit = ray.intersectObject(seed)[0];
  if (!initialHit) throw new Error('The seed embryo surface is outside the root axis');
  const embryo = seed.worldToLocal(initialHit.point.clone());
  embryoCenter.value.copy(embryo).multiplyScalar(1000);
  const liftEmbryo = makeEmbryoLift(seed.geometry, embryo);
  const root = makeRadicle(sampleSocketTint(originalMaterial.map, initialHit.uv));
  scene.add(root.mesh);
  const nodalRoots = [
    { start: 0.07, duration: 0.65, offsets: [[0.0016, -0.0030, -0.0013], [0.0040, -0.0065, -0.0034], [0.0049, -0.0144, -0.0041]] },
    { start: 0.34, duration: 0.56, offsets: [[-0.0025, -0.0031, 0.0015], [-0.0075, -0.0085, 0.0027], [-0.0083, -0.0176, 0.0031]] },
    { start: 0.83, duration: 0.17, offsets: [[0.0005, -0.0020, 0.0016], [0.0019, -0.0058, 0.0044], [0.0010, -0.0098, 0.0055]] },
  ].map(({ start, duration, offsets }, index) => {
    const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(),
      ...offsets.map(offset => new THREE.Vector3(...offset)));
    const organ = makeRadicle(new THREE.Color(['#a49f71', '#b3a480', '#aea47c'][index]), {
      curve, material: root.mesh.material, rings: 33, segments: 12, hairs: index < 2 ? 9 : 0,
      widthScale: 0.65 - index * 0.08,
    });
    scene.add(organ.mesh);
    return { start, duration, organ, curve };
  });
  const lateralRoots = [
    { parent: 0, fraction: 0.29, start: 0.06, offsets: [[0.0018, -0.0007, 0.0011], [0.004, -0.004, 0.0024], [0.0047, -0.007, 0.0027]] },
    { parent: 1, fraction: 0.22, start: 0.16, offsets: [[-0.002, -0.0014, 0.0012], [-0.0040, -0.0045, 0.0021], [-0.0046, -0.0094, 0.0023]] },
    { parent: 2, fraction: 0.46, start: 0.33, offsets: [[-0.0014, -0.001, 0.0009], [-0.0028, -0.0031, 0.0015], [-0.0031, -0.0061, 0.0019]] },
  ].map(({ parent, fraction, start, offsets }) => {
    const branch = makeRadicle(new THREE.Color('#a79a76'), {
      curve: new THREE.CubicBezierCurve3(new THREE.Vector3(), ...offsets.map(offset => new THREE.Vector3(...offset))),
      material: root.mesh.material, rings: 19, segments: 8, hairs: 0, widthScale: 0.35,
    });
    const rootOffset = nodalRoots[parent].curve.getPointAt(fraction);
    scene.add(branch.mesh);
    return { parent, start, rootOffset, branch };
  });
  const lateralBase = new THREE.Vector3();
  const shoot = createSeedlingShoot();
  scene.add(shoot.group);
  const shootAxisOrigin = new THREE.Vector3(-0.0011, 0.00072, 0.00039);
  const shootRay = new THREE.Raycaster(
    shootAxisOrigin.clone().addScaledVector(shootDirection, 0.008), shootDirection.clone().negate(),
  );
  const shotFocus = new THREE.Vector3();
  const seedlingFocus = new THREE.Vector3(-0.0044, 0.0068, 0);
  const atlasBox = new THREE.Box3();
  const atlasSize = new THREE.Vector3();
  const atlasCenter = new THREE.Vector3();
  const atlasPoint = new THREE.Vector3();
  const earFocus = new THREE.Vector3();
  let pose;

  function expandBoundsFromMesh(mesh) {
    if (!mesh?.visible || !mesh.geometry?.attributes?.position) return;
    const position = mesh.geometry.attributes.position;
    const step = position.count <= 400 ? 1 : Math.max(1, Math.floor(position.count / 220));
    for (let i = 0; i < position.count; i += step) {
      atlasPoint.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      atlasBox.expandByPoint(atlasPoint);
    }
  }

  function measureAtlasBounds(includeProceduralRoots = false) {
    atlasBox.makeEmpty();
    for (const mesh of atlasMeshes) {
      if (!mesh?.visible || !mesh.isSkinnedMesh || !mesh.geometry?.attributes?.position) continue;
      const count = mesh.geometry.attributes.position.count;
      const step = count <= 400 ? 1 : Math.max(1, Math.floor(count / 260));
      for (let i = 0; i < count; i += step) {
        mesh.getVertexPosition(i, atlasPoint);
        atlasPoint.applyMatrix4(mesh.matrixWorld);
        atlasBox.expandByPoint(atlasPoint);
      }
    }
    if (includeProceduralRoots) {
      expandBoundsFromMesh(root.mesh);
      for (const item of nodalRoots) expandBoundsFromMesh(item.organ.mesh);
      for (const item of lateralRoots) expandBoundsFromMesh(item.branch.mesh);
      if (shoot.group.visible) {
        shoot.group.traverse((obj) => { if (obj.isMesh) expandBoundsFromMesh(obj); });
      }
    }
    if (atlasBox.isEmpty()) atlasBox.setFromCenterAndSize(new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(0.18, 0.5, 0.18));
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
    const bootProgress = Math.min(1, progress / headingStart);
    const headingTime = Math.max(0, (progress - headingStart) / (1 - headingStart));
    const flagProgress = Math.min(1, bootProgress / bootingStart);
    const bootTime = Math.max(0, (bootProgress - bootingStart) / (1 - bootingStart));
    const stemProgress = Math.min(1, flagProgress / flagLeafStart);
    const flagTime = Math.max(0, (flagProgress - flagLeafStart) / (1 - flagLeafStart));
    const tilleringProgress = Math.min(1, stemProgress / stemExtensionStart);
    const stemTime = Math.max(0, (stemProgress - stemExtensionStart) / (1 - stemExtensionStart));
    const firstTillerSequence = Math.min(1, tilleringProgress / 0.77);
    const mainShootTime = Math.min(1, firstTillerSequence / 0.77);
    const tillerTime = Math.max(0, (firstTillerSequence - 0.77) / 0.23);
    const laterTillersTime = Math.max(0, (tilleringProgress - 0.77) / 0.23);
    const germination = Math.min(1, mainShootTime / 0.72);
    const foliageTime = Math.max(0, (mainShootTime - 0.72) / 0.28);
    const rootTime = Math.min(1, germination / 0.52);
    const seedlingTime = Math.max(0, (germination - 0.52) / 0.48);
    const swelling = smoothstep(rootTime / 0.47);
    const atlasActive = progress > atlasModelStart + 0.00005;
    const showAtlasRoots = atlasActive && progress >= headingStart;

    if (atlasActive) {
      const frame = atlasFrameForProgress(progress);
      mixer.setTime(frame / 24);

      if (showAtlasRoots) {
        // Late stages: full atlas plant (ears/roots) with atlas seed pose.
        opening.value = 0;
        seedAge.value = 0;
        liftEmbryo(0);
        shoot.group.visible = false;
        root.mesh.visible = false;
        for (const item of nodalRoots) item.organ.mesh.visible = false;
        for (const item of lateralRoots) item.branch.mesh.visible = false;
        seed.visible = true;
        seed.material = macroSeedMaterial;
        if (culms) culms.visible = true;
        if (foliage) foliage.visible = true;
        if (spikesRoots) spikesRoots.visible = true;
        gltf.scene.updateMatrixWorld(true);
        for (const mesh of atlasMeshes) {
          if (mesh.visible && mesh.isSkinnedMesh) mesh.skeleton.update();
        }
        const bounds = measureAtlasBounds(false);
        return { atlas: true, progress, frame, bounds, measurements: { progress, atlasFrame: frame } };
      }

      // Mid stages (stem extension..booting): atlas stems/leaves above, macro grain+roots below.
      seed.visible = true;
      seed.material = macroSeedMaterial;
      if (culms) culms.visible = true;
      if (foliage) foliage.visible = true;
      if (spikesRoots) spikesRoots.visible = false;
      shoot.group.visible = false;

      // Keep the grain in a stable, familiar macro pose for root anchoring.
      seedBone.quaternion.copy(seedOrientation);
      seedBone.scale.set(1, 1, 1);
      opening.value = 0;
      seedAge.value = 0;
      liftEmbryo(0);
      gltf.scene.updateMatrixWorld(true);
      seed.skeleton.update();

      seed.computeBoundingSphere();
      const hits = ray.intersectObject(seed);
      let surface, thickness, base;
      if (hits.length >= 2) {
        surface = hits[0].point;
        thickness = surface.distanceTo(hits.at(-1).point);
        base = surface.clone().addScaledVector(outward, -buriedDepth);
      } else {
        surface = modelRootBase.clone().addScaledVector(outward, buriedDepth);
        thickness = 0.004;
        base = modelRootBase.clone();
      }
      root.update(base, 1);
      // Keep nodal/lateral roots fully grown for continuity.
      const rootSockets = [
        { position: base.clone().addScaledVector(outward, buriedDepth), radius: 0.00055 },
      ];
      for (let i = 0; i < nodalRoots.length; i++) {
        const socket = i === 0 ? rootSockets[0] : null;
        const organ = nodalRoots[i].organ;
        organ.update(socket?.position ?? base, socket ? 1 : 0, socket ? socket.radius * 0.72 : Infinity);
      }
      for (const item of lateralRoots) item.branch.mesh.visible = false;

      gltf.scene.updateMatrixWorld(true);
      for (const mesh of atlasMeshes) {
        if (mesh.visible && mesh.isSkinnedMesh) mesh.skeleton.update();
      }
      const bounds = measureAtlasBounds(true);
      return { atlas: true, progress, frame, bounds, measurements: { progress, atlasFrame: frame } };
    }

    // Early procedural mode.
    shoot.group.visible = true;
    seed.visible = true;
    seed.material = macroSeedMaterial;
    if (culms) culms.visible = false;
    if (foliage) foliage.visible = false;
    if (spikesRoots) spikesRoots.visible = false;
    seedAge.value = smoothstep(stemTime * 0.7 + flagTime * 0.3);
    const rootGrowth = smoothstep((rootTime - 0.36) / 0.64);
    opening.value = smoothstep((rootTime - 0.33) / 0.29);
    mixer.setTime(0.80 * swelling);
    seedBone.quaternion.copy(seedOrientation);
    liftEmbryo(0.00012 * swelling + 0.00021 * opening.value);
    gltf.scene.updateMatrixWorld(true);
    seed.skeleton.update();

    seed.computeBoundingSphere();
    const hits = ray.intersectObject(seed);
    let surface, thickness, base;
    if (hits.length >= 2) {
      surface = hits[0].point;
      thickness = surface.distanceTo(hits.at(-1).point);
      base = surface.clone().addScaledVector(outward, -buriedDepth);
    } else {
      surface = modelRootBase.clone().addScaledVector(outward, buriedDepth);
      thickness = 0.004;
      base = modelRootBase.clone();
    }
    const length = root.update(base, rootGrowth);
    const shootHits = shootRay.intersectObject(seed);
    if (shootHits.length < 2) {
      shootHits.length = 0;
      shootHits.push({ point: surface.clone() }, { point: surface.clone().addScaledVector(shootDirection, -thickness) });
    }
    const leafTip = smoothstep((seedlingTime - 0.55) / 0.20);
    const leafExtension = smoothstep((seedlingTime - 0.72) / 0.28);
    const shootGrowth = [
      shootHits[0].point, smoothstep(seedlingTime / 0.56), 0.24 * leafTip + 0.76 * leafExtension,
      smoothstep((seedlingTime - 0.43) / 0.23), smoothstep((seedlingTime - 0.76) / 0.24),
      foliageTime, tillerTime, laterTillersTime, stemTime, flagTime, bootTime,
    ];
    const shootState = shoot.update(...shootGrowth, headingTime);
    const rootSockets = [shootState.crownSocket, ...shootState.tillers.map(tiller => tiller.rootSocket)];
    const nodalRootStates = nodalRoots.map(({ start, duration, organ }, index) => {
      const socket = rootSockets[index];
      const growth = socket ? smoothstep((laterTillersTime - start) / duration) : 0;
      const organLength = organ.update(socket?.position ?? base, growth, socket ? socket.radius * 0.72 : Infinity);
      return {
        lengthMm: Math.max(0, organLength) * 1000,
        socketMm: socket?.position.toArray().map(value => value * 1000) ?? null,
        attachmentMarginMm: growth > 0 ? socket.radius * (1 - 0.72 * 1.038) * 1000 : null,
      };
    });
    const rootBranchTime = 0.8 * stemTime + 0.2 * flagTime;
    const lateralRootStates = lateralRoots.map(({ parent, start, rootOffset, branch }) => {
      const socketMm = nodalRootStates[parent].socketMm;
      const growth = socketMm ? smoothstep((rootBranchTime - start) / 0.62) : 0;
      if (socketMm) lateralBase.fromArray(socketMm).multiplyScalar(0.001).add(rootOffset);
      const branchLength = branch.update(lateralBase, growth, 0.00009);
      return { lengthMm: branchLength * 1000, socketMm: growth > 0 ? lateralBase.toArray().map(value => value * 1000) : null };
    });

    return {
      atlas: false,
      progress, seedlingTime, foliageTime, tillerTime, laterTillersTime, shootState,
      measurements: {
        progress,
        seedScale: seedBone.scale.x,
        radicleLengthMm: Math.max(0, length - buriedDepth) * 1000,
        attachmentDepthMm: base.distanceTo(surface) * 1000,
        seedThicknessMm: thickness * 1000,
        surfaceMm: surface.toArray().map(value => value * 1000),
        opening: opening.value,
        ...shootState,
        nodalRoots: nodalRootStates,
        lateralRoots: lateralRootStates,
        shootSeedThicknessMm: shootHits[0].point.distanceTo(shootHits.at(-1).point) * 1000,
        materials: (seedlingTime > 0 ? 3 : 2) + Number(shootState.earExposedMm > 0),
      },
      bounds: atlasBox.setFromCenterAndSize(new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(0.18, 0.5, 0.18)),
      frame: 0,
    };
  }

  function render(progress, angle = 0, elevation = 0, detail = false, orbit) {
    if (pose?.progress !== progress) pose = updateGrowth(progress);

    let zoom;
    if (pose.atlas) {
      pose.bounds.getCenter(atlasCenter);
      pose.bounds.getSize(atlasSize);
      const modelHeight = Math.max(0.06, atlasSize.y);
      const modelWidth = Math.max(0.06, Math.max(atlasSize.x, atlasSize.z));

      if (detail === 'ear' && earBone) {
        earBone.getWorldPosition(shotFocus);
        shotFocus.y += Math.max(0.018, modelHeight * 0.018);
      } else if (detail === 'roots') {
        shotFocus.set(atlasCenter.x * 0.15, pose.bounds.min.y * 0.45, atlasCenter.z * 0.15);
      } else {
        shotFocus.copy(atlasCenter);
        shotFocus.y += modelHeight * 0.015;
        shotFocus.x -= modelWidth * 0.015;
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
      if (detail === 'ear') {
        zoom = Math.min(frustumH / 0.17, frustumW / 0.15);
      } else if (detail === 'roots') {
        const rootH = Math.max(0.20, atlasCenter.y - pose.bounds.min.y + 0.06);
        const rootW = Math.max(0.24, modelWidth * 1.15);
        zoom = Math.min(frustumH / rootH, frustumW / rootW);
      } else {
        const padH = modelHeight * 1.14;
        const padW = modelWidth * 1.32;
        zoom = Math.min(frustumH / padH, frustumW / padW);
      }
    } else {
      const { seedlingTime, foliageTime, tillerTime, laterTillersTime, shootState } = pose;
      const reframing = smoothstep(seedlingTime / 0.92);
      shotFocus.copy(focus).lerp(seedlingFocus, reframing);
      const canopyFraming = smoothstep(foliageTime);
      shotFocus.y += 0.0071 * canopyFraming;
      const tillerFraming = smoothstep(tillerTime);
      shotFocus.x -= 0.0044 * tillerFraming;
      const clumpFraming = smoothstep(laterTillersTime);
      shotFocus.x += 0.0044 * clumpFraming;
      shotFocus.y -= 0.0058 * clumpFraming;
      const height = 0.001 * Math.max(shootState.shootHeightMm + Number(shootState.earExposedMm > 0) * 26,
        shootState.canopyHeightMm,
        shootState.flagBase.y * 1000 + shootState.flagLeafLengthMm * 0.59,
        ...shootState.tillers.map(tiller => tiller.heightMm));
      const heightGain = Math.max(0, height - 0.027);
      shotFocus.y += 0.47 * heightGain;
      shotFocus.x -= 0.027 * heightGain;
      if (detail === 'ear') {
        shoot.group.getWorldPosition(shotFocus).add(shootState.earBase);
        shotFocus.y += 0.00056 * shootState.earExposedMm + 0.005;
      } else if (detail === 'roots') {
        shotFocus.copy(focus).setX(0).setY(-0.005);
      } else if (detail) {
        shotFocus.fromArray(shootState.mouthPosition).y += 0.0012;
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
      zoom = detail === 'ear' ? (camera.top * 2) / 0.128 : detail === 'roots' ? 0.31 : detail ? 2.45 : (angle || elevation ? 0.88 : 1.05)
        / (1 + 1.57 * reframing + 0.74 * canopyFraming + 0.25 * tillerFraming + 0.51 * clumpFraming
          + 1.15 * heightGain / (camera.top * 2));
    }

    camera.zoom = zoom * (orbit?.zoom ?? 1);
    camera.updateProjectionMatrix();
    camera.lookAt(shotFocus);
    renderer.info.reset();
    renderer.render(scene, camera);
    return {
      ...(pose.measurements || { progress }),
      triangles: renderer.info.render.triangles,
      drawCalls: renderer.info.render.drawCalls,
    };
  }

  return { resize, render, backend: renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2' };
}

function makeSeedMaterial(original, opening, embryoCenter, age) {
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
  const embryoDelta = millimeters.sub(embryoCenter);
  const embryoDist = embryoDelta.length();
  const embryo = TSL.smoothstep(0.6, 2.0, embryoDist).oneMinus();
  const lip = TSL.smoothstep(0.18, 0.51, embryoDist).mul(TSL.smoothstep(0.62, 1.16, embryoDist).oneMinus());
  const inside = TSL.smoothstep(0.10, 0.55, embryoDist).oneMinus().mul(opening);
  const split = opening.mul(lip).mul(TSL.abs(embryoDelta.z).mul(1.7).add(0.14).clamp(0, 1));
  const shoulders = TSL.smoothstep(0.0, 3.8, grainAxes.x).mul(TSL.smoothstep(6.7, 9.0, grainAxes.x).oneMinus());
  const brushEnd = TSL.smoothstep(7.2, 9.7, grainAxes.x);
  const bakedTint = TSL.mix(TSL.vec3(1), TSL.vertexColor().rgb, 0.66);
  const skinTone = TSL.materialColor.mul(bakedTint).mul(TSL.vec3(
    coat.mul(0.13).add(shoulders.mul(0.16)).add(0.92),
    coat.mul(0.10).add(shoulders.mul(0.06)).add(brushEnd.mul(0.11)).add(0.88),
    coat.mul(0.08).add(brushEnd.mul(0.18)).add(0.79),
  )).mul(wrinkles.mul(0.055).add(strands.mul(0.15)).add(pores.mul(0.068)).add(lip.mul(0.11)).add(1));
  const pericarp = skinTone.mul(TSL.mix(TSL.vec3(0.92, 0.86, 0.77), TSL.vec3(1.06, 1.04, 0.99), patchStrength));
  material.colorNode = TSL.mix(pericarp.mul(inside.mul(-0.05).add(1)), TSL.vec3(0.62, 0.41, 0.23), split.mul(0.39))
    .mul(TSL.mix(TSL.vec3(1), TSL.vec3(0.58, 0.52, 0.43), age));
  material.roughnessNode = TSL.materialRoughness.mul(0.57).add(0.18).sub(shoulders.mul(0.12))
    .add(brushEnd.mul(0.17)).add(coat.mul(0.12)).clamp(0.40, 0.78);
  const atlasNormal = TSL.normalMap(TSL.texture(original.normalMap), TSL.vec2(original.normalScale).mul(0.36));
  const relief = strands.mul(patchStrength.mul(0.27).add(0.61)).add(wrinkles.mul(0.21)).add(pores.mul(0.31))
    .mul(embryo.mul(0.51).add(0.74));
  material.normalNode = surfaceRelief(relief, atlasNormal, 0.56);
  return material;
}

function makeEmbryoLift(geometry, site) {
  const { position, normal } = geometry.attributes;
  const points = [];
  const point = new THREE.Vector3();
  const originalNormal = new THREE.Vector3();
  const tangent = new THREE.Vector3(0, 0, 1).addScaledVector(outward, -outward.z).normalize();
  const bitangent = new THREE.Vector3().crossVectors(outward, tangent);

  function height(x, y, depth) {
    const rimDistance = Math.hypot(x / 0.73, y / 0.51);
    const rim = Math.exp(-(((rimDistance - 0.89) / 0.43) ** 2));
    const sides = 0.36 + 0.52 * x * x / (x * x + y * y + 0.05) + 0.12 * Math.tanh(x * 4);
    const opening = Math.exp(-(x * x / 0.37 ** 2 + y * y / 0.29 ** 2));
    return (rim * sides - 0.54 * opening) * Math.exp(-((depth / 0.47) ** 2));
  }

  for (let index = 0; index < position.count; index++) {
    point.fromBufferAttribute(position, index);
    if (point.distanceTo(site) > 0.0015) continue;
    const original = point.clone();
    point.sub(site).multiplyScalar(1000);
    const x = point.dot(tangent);
    const y = point.dot(bitangent);
    const depth = point.dot(outward);
    const delta = 0.035;
    const slopeX = (height(x + delta, y, depth) - height(x - delta, y, depth)) * 1000 / (2 * delta);
    const slopeY = (height(x, y + delta, depth) - height(x, y - delta, depth)) * 1000 / (2 * delta);
    points.push({ index, original, normal: originalNormal.fromBufferAttribute(normal, index).clone(), influence: height(x, y, depth), slopeX, slopeY });
  }
  return lift => {
    for (const vertex of points) {
      point.copy(vertex.original).addScaledVector(outward, lift * vertex.influence);
      position.setXYZ(vertex.index, point.x, point.y, point.z);
      originalNormal.copy(vertex.normal).addScaledVector(tangent, -lift * vertex.slopeX)
        .addScaledVector(bitangent, -lift * vertex.slopeY).normalize();
      normal.setXYZ(vertex.index, originalNormal.x, originalNormal.y, originalNormal.z);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
}

function sampleSocketTint(map, uv) {
  const image = map.image;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 9;
  const context = canvas.getContext('2d');
  const x = THREE.MathUtils.clamp(Math.round(uv.x * image.width) - 4, 0, image.width - 9);
  const y = THREE.MathUtils.clamp(Math.round((map.flipY ? 1 - uv.y : uv.y) * image.height) - 4, 0, image.height - 9);
  context.drawImage(image, x, y, 9, 9, 0, 0, 9, 9);
  const pixels = context.getImageData(0, 0, 9, 9).data;
  const rgb = [0, 1, 2].map(channel => {
    let total = 0;
    for (let i = channel; i < pixels.length; i += 4) total += pixels[i];
    return total / (81 * 255);
  });
  return new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace).lerp(new THREE.Color('#c7a77b'), 0.49);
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

function makeRadicle(socketTint, {
  curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(), outward.clone().multiplyScalar(0.0018),
    new THREE.Vector3(-0.00353, -0.00224, 0.00121), new THREE.Vector3(-0.0040, -0.0058, 0.00081),
  ),
  material = makeRootMaterial(),
  rings: ringCount = 65,
  segments: sides = 24,
  hairs: hairCount = 18,
  widthScale = 1,
} = {}) {
  const geometry = new THREE.BufferGeometry();
  const firstHair = ringCount * sides + 2;
  const vertexCount = firstHair + hairCount * hairRings * hairSides;
  const position = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(position.array.length), 3);
  const surface = new THREE.BufferAttribute(new Float32Array(vertexCount * 4), 4);
  geometry.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', color.setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('rootSurface', surface.setUsage(THREE.DynamicDrawUsage));

  const indices = [];
  const baseCap = ringCount * sides;
  const tipCap = baseCap + 1;
  for (let ring = 0; ring < ringCount - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const current = ring * sides + side;
      const next = ring * sides + (side + 1) % sides;
      indices.push(current, next, current + sides, next, next + sides, current + sides);
    }
  }
  for (let side = 0; side < sides; side++) {
    const next = (side + 1) % sides;
    indices.push(baseCap, next, side, tipCap, baseCap - sides + side, baseCap - sides + next);
  }
  for (let hair = 0; hair < hairCount; hair++) {
    const offset = firstHair + hair * hairRings * hairSides;
    for (let ring = 0; ring < hairRings - 1; ring++) {
      for (let side = 0; side < hairSides; side++) {
        const current = offset + ring * hairSides + side;
        const next = offset + ring * hairSides + (side + 1) % hairSides;
        indices.push(current, current + hairSides, next, next, current + hairSides, next + hairSides);
      }
    }
  }
  geometry.setIndex(indices);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const curveLength = curve.getLength();
  const reference = new THREE.Vector3(0, 0, 1);
  const center = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const first = new THREE.Vector3();
  const second = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const tone = new THREE.Color();
  const rootTint = new THREE.Color('#e6d9ba');
  const tipTint = new THREE.Color('#f5e1b4');
  const hairTint = new THREE.Color('#cbbb95');
  const radial = new THREE.Vector3();
  const hairBase = new THREE.Vector3();
  const across = new THREE.Vector3();
  const hairs = Array.from({ length: hairCount }, (_, index) => {
    const phase = (index * 0.61803398875) % 1;
    const distance = 0.00118 + (index + phase * 0.69) * 0.00232 / hairCount;
    return {
      azimuth: phase * Math.PI * 2,
      distance,
      onset: 0.00385 + distance * 0.44 + phase * 0.00022,
      length: 0.00013 + phase * 0.00025,
      width: 0.000009 + phase * 0.000009,
    };
  });

  function update(base, progress, seatRadius = Infinity) {
    const length = curveLength * progress;
    mesh.visible = length > buriedDepth * 0.7;
    mesh.position.copy(base);
    if (!mesh.visible) return length;

    for (let ring = 0; ring < ringCount; ring++) {
      const distance = length * (ring / (ringCount - 1));
      const normalized = distance / curveLength;
      const tipDistance = length - distance;
      const edge = Math.min(1, tipDistance / 0.00039);
      const naturalWidth = radicleRadius(distance, length, curveLength) * widthScale;
      const width = THREE.MathUtils.lerp(Math.min(naturalWidth, seatRadius), naturalWidth, smoothstep(distance / 0.00075));
      curve.getPointAt(normalized, center);
      curve.getTangentAt(normalized, axis);
      first.crossVectors(reference, axis).normalize();
      second.crossVectors(axis, first).normalize();
      for (let side = 0; side < sides; side++) {
        const azimuth = side * Math.PI * 2 / sides;
        const x = Math.cos(azimuth);
        const y = Math.sin(azimuth);
        const radius = width * (1 + 0.038 * Math.sin(azimuth * 3 + normalized * 9));
        vertex.copy(center).addScaledVector(first, x * radius);
        vertex.addScaledVector(second, y * radius * (0.89 + 0.11 * smoothstep(distance / 0.0013)));
        const i = ring * sides + side;
        position.setXYZ(i, vertex.x, vertex.y, vertex.z);
        surface.setXYZW(i, x, y, distance * 1000, tipDistance * 1000);
        const transition = smoothstep((distance - 0.00018) / (0.00103 + 0.00015 * x - 0.00009 * y));
        tone.copy(socketTint).lerp(rootTint, transition);
        tone.lerp(tipTint, transition * ((1 - edge) * 0.46 + normalized * 0.14));
        tone.multiplyScalar(0.94 + 0.05 * Math.sin(azimuth * 2 + normalized * 12) + 0.035 * Math.sin(normalized * 18));
        color.setXYZ(i, tone.r, tone.g, tone.b);
      }
    }
    position.setXYZ(baseCap, 0, 0, 0);
    curve.getPointAt(length / curveLength, center);
    position.setXYZ(tipCap, center.x, center.y, center.z);
    color.setXYZ(baseCap, socketTint.r, socketTint.g, socketTint.b);
    color.setXYZ(tipCap, tipTint.r, tipTint.g, tipTint.b);
    surface.setXYZW(baseCap, 0, 0, 0, length * 1000);
    surface.setXYZW(tipCap, 0, 0, length * 1000, 0);
    updateHairs(length);
    position.needsUpdate = true;
    color.needsUpdate = true;
    surface.needsUpdate = true;
    geometry.computeVertexNormals();
    return length;
  }

  function updateHairs(length) {
    for (const [index, hair] of hairs.entries()) {
      const offset = firstHair + index * hairRings * hairSides;
      if (length <= hair.onset) {
        for (let i = 0; i < hairRings * hairSides; i++) position.setXYZ(offset + i, 0, 0, 0);
        continue;
      }
      const extension = hair.length * smoothstep((length - hair.onset) / 0.00117);
      const ratio = hair.distance / curveLength;
      const width = radicleRadius(hair.distance, length, curveLength) * widthScale;
      curve.getPointAt(ratio, center);
      curve.getTangentAt(ratio, axis);
      first.crossVectors(reference, axis).normalize();
      second.crossVectors(axis, first).normalize();
      const x = Math.cos(hair.azimuth);
      const y = Math.sin(hair.azimuth);
      const ridge = width * (1 + 0.042 * Math.sin(hair.azimuth * 3 + ratio * 9));
      radial.copy(first).multiplyScalar(x).addScaledVector(second, y);
      across.crossVectors(axis, radial).normalize();
      hairBase.copy(center).addScaledVector(radial, ridge * 0.94);
      for (let ring = 0; ring < hairRings; ring++) {
        const fraction = ring / (hairRings - 1);
        const diameter = hair.width * (1 - fraction);
        for (let side = 0; side < hairSides; side++) {
          const angle = side * Math.PI * 2 / hairSides;
          vertex.copy(hairBase).addScaledVector(radial, extension * fraction)
            .addScaledVector(axis, extension * 0.65 * fraction ** 1.55 + diameter * Math.cos(angle))
            .addScaledVector(across, diameter * Math.sin(angle));
          const i = offset + ring * hairSides + side;
          position.setXYZ(i, vertex.x, vertex.y, vertex.z);
          surface.setXYZW(i, x, y, hair.distance * 1000, (length - hair.distance) * 1000);
          color.setXYZ(i, hairTint.r, hairTint.g, hairTint.b);
        }
      }
    }
  }

  return { mesh, update };
}

function makeRootMaterial() {
  const material = new THREE.MeshSSSNodeMaterial({
    vertexColors: true, roughness: 0.44, ior: 1.33, specularIntensity: 0.41,
    side: THREE.DoubleSide,
  });
  const coords = TSL.attribute('rootSurface', 'vec4');
  const cap = TSL.smoothstep(0.05, 0.55, coords.w).oneMinus();
  const collar = TSL.smoothstep(0.37, 1.25, coords.z).oneMinus();
  const body = cap.mul(0.75).oneMinus().mul(collar.mul(0.52).oneMinus());
  const lowVariation = TSL.mx_noise_float(coords.xyz.mul(TSL.vec3(1.63, 1.63, 0.87)));
  const fiberCoords = coords.xyz.mul(TSL.vec3(4.5, 4.5, 3.9)).add(lowVariation.mul(1.47));
  const fibers = TSL.mx_noise_float(fiberCoords);
  const fiberFootprint = TSL.max(fiberCoords.dFdx().length(), fiberCoords.dFdy().length());
  const relief = fibers.mul(body).mul(TSL.smoothstep(0.23, 0.62, fiberFootprint).oneMinus());
  const warmSide = coords.x.mul(0.10).add(coords.y.mul(-0.07)).add(lowVariation.mul(0.13));
  material.colorNode = TSL.vec3(warmSide.mul(0.7).add(0.98), warmSide.add(0.95), warmSide.mul(1.36).add(0.89))
    .mul(relief.mul(0.037).add(1));
  material.roughnessNode = lowVariation.mul(0.056).add(relief.mul(0.05)).add(collar.mul(0.18))
    .sub(cap.mul(0.095)).add(0.38).clamp(0.27, 0.62);
  material.specularIntensityNode = cap.mul(0.17).add(collar.mul(-0.15)).add(0.43);
  material.normalNode = surfaceRelief(relief, TSL.normalView, 0.31);
  material.thicknessColorNode = TSL.vec3(0.76, 0.50, 0.28).mul(cap.mul(0.51).add(lowVariation.mul(0.12)).add(0.49))
    .mul(collar.mul(0.86).oneMinus());
  material.thicknessDistortionNode = TSL.float(0.18);
  material.thicknessPowerNode = TSL.float(3.2);
  material.thicknessScaleNode = TSL.float(0.83);
  material.thicknessAttenuationNode = TSL.float(0.36);
  return material;
}

function radicleRadius(distance, length, curveLength) {
  const fraction = distance / curveLength;
  const tipDistance = length - distance;
  const edge = Math.min(1, tipDistance / 0.00039);
  const cap = Math.sqrt(edge * (2 - edge)) * (0.69 + 0.31 * smoothstep(tipDistance / 0.00115));
  const shoulder = 1 + 0.06 * Math.sin(fraction * 11) + 0.03 * Math.sin(fraction * 23);
  const neck = 0.62 + 0.38 * smoothstep((distance - 0.00025) / 0.00143);
  return 0.000405 * (1 - 0.68 * fraction ** 0.83) * cap * shoulder * neck + 0.000007;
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
