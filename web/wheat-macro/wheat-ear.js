import * as THREE from '../vendor/three/build/three.webgpu.js';

const spikeletCount = 15;
const earLength = 0.034;
const up = new THREE.Vector3(0, 1, 0);

export function createWheatEar(axis, material, size = 1) {
  const group = new THREE.Group();
  group.quaternion.setFromUnitVectors(up, axis);
  group.scale.set(1.6 * size, 2.1 * size, 1.6 * size);
  const glumeGeometry = new THREE.SphereGeometry(1, 14, 12);
  const points = glumeGeometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const height = points.getY(i);
    const x = points.getX(i);
    const z = points.getZ(i);
    const taper = 0.92 - 0.26 * height;
    const ridge = 1 + 0.05 * Math.cos(13 * Math.atan2(z, x));
    points.setXYZ(i, x * taper * ridge, height + 0.14 * height * height, z * taper);
  }
  glumeGeometry.computeVertexNormals();
  const glumes = new THREE.InstancedMesh(glumeGeometry, material, spikeletCount * 3);
  const awns = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), material, spikeletCount);
  const anthers = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), material, spikeletCount * 2);
  const rachis = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.65, 1, 1, 9), material, 1);
  for (const mesh of [glumes, awns, anthers, rachis]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const pose = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const green = new THREE.Color('#8ba557');
  const gold = new THREE.Color('#c7a466');
  const pollen = new THREE.Color('#e3cb76');
  const color = new THREE.Color();
  const spikelets = Array.from({ length: spikeletCount }, (_, index) => {
    const station = index / (spikeletCount - 1);
    return {
      station,
      side: index % 2 ? 1 : -1,
      breadth: 0.57 + 0.44 * Math.sin(station * Math.PI) + 0.07 * Math.sin(index * 2.8),
      floweringStart: 0.43 + 0.13 * Math.abs(station - 0.53),
      baseDistanceMm: (1.5 + (earLength * 1000 - 4.5) * station) * group.scale.y,
    };
  });

  function instance(mesh, index, x, y, z, width, length, depth, leanX, leanZ, tint) {
    pose.position.set(x, y, z);
    pose.scale.set(width, length, depth);
    pose.quaternion.setFromUnitVectors(up, direction.set(leanX, 1, leanZ).normalize());
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
    mesh.setColorAt(index, tint);
  }

  function update(mouth, time) {
    group.position.copy(mouth);
    const emergence = smoothstep((time - 0.035) / 0.38);
    const exposed = earLength * emergence;
    const filling = smoothstep((time - 0.57) / 0.30);
    const drying = smoothstep((time - 0.62) / 0.38);
    group.visible = exposed > 0;
    let flowers = 0;
    let glumeCount = 0;
    let awnCount = 0;
    color.copy(green).lerp(gold, drying).multiplyScalar(0.82);
    instance(rachis, 0, 0, (exposed - 0.0007) / 2, 0, 0.00045, Math.max(0.001, exposed + 0.0007), 0.00045, 0, 0, color);
    rachis.instanceMatrix.needsUpdate = true;
    rachis.instanceColor.needsUpdate = true;
    for (let tier = 0; tier < spikeletCount; tier++) {
      const { station, side, breadth, floweringStart } = spikelets[tier];
      const y = exposed - 0.003 - (earLength - 0.0045) * (1 - station);
      const portion = smoothstep(y / 0.0012);
      const floretFill = smoothstep((time - 0.57 - 0.045 * Math.abs(station - 0.5)) / 0.30);
      const floretDry = smoothstep((time - 0.62 - 0.032 * (1 - station)) / 0.34);
      const bloom = smoothstep((time - floweringStart) / 0.036) * (1 - smoothstep((time - floweringStart - 0.053) / 0.043));
      Object.assign(spikelets[tier], { emergence: portion, flowering: bloom, filling: floretFill, drying: floretDry });
      if (!group.visible) continue;
      color.copy(green).lerp(gold, floretDry).multiplyScalar(0.89 + 0.13 * Math.sin(tier * 1.7) ** 2);
      if (portion > 0) {
        for (let floret = -1; floret <= 1; floret++) {
          instance(glumes, glumeCount++, side * (0.00055 + 0.0008 * breadth) * portion + floret * 0.00022,
            y + (1 - Math.abs(floret)) * 0.00055, floret * 0.00094 * breadth * portion,
            (0.00085 + 0.00035 * floretFill) * breadth * portion, 0.00225 * portion,
            (0.00068 + 0.00025 * floretFill) * breadth * portion, side * 0.43, floret * 0.19, color);
        }
      }
      const awnLength = (0.006 + 0.0065 * station + 0.0012 * Math.sin(tier * 2.1));
      const awnBase = y + 0.002;
      const exposedAwn = Math.max(0, Math.min(awnLength, awnLength + awnBase));
      if (exposedAwn > 0.00045 && exposed > 0.0002) {
        instance(awns, awnCount++, side * (0.0013 * portion + 0.22 * exposedAwn), Math.max(0, awnBase) + exposedAwn * 0.48,
          0.0006 * Math.sin(tier * 1.3), 0.000105, exposedAwn, 0.000105,
          side * 0.3, Math.sin(tier) * 0.13, color);
      }
      if (portion > 0 && bloom > 0) {
        for (const offset of [-1, 1]) {
          instance(anthers, flowers++, side * (0.0018 + 0.0018 * bloom) * breadth, y - 0.0005,
            offset * (0.0016 + 0.00065 * bloom), 0.00027 * bloom, 0.00082 * bloom, 0.00023 * bloom,
            -side * 0.24, offset * 0.35, pollen);
        }
      }
    }
    for (const [mesh, count] of [[glumes, glumeCount], [awns, awnCount], [anthers, flowers]]) {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return {
      earExposedMm: exposed * 1000 * group.scale.y, visibleSpikelets: glumeCount / 3,
      visibleAnthers: flowers, grainFill: filling, dryDown: drying, spikelets: spikelets.map(spikelet => ({ ...spikelet })),
    };
  }

  return { group, update };
}

function smoothstep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
