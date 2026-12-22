import * as THREE from '../vendor/three/build/three.webgpu.js';
import * as TSL from '../vendor/three/build/three.tsl.js';
import { createWheatEar } from './wheat-ear.js';

const sides = 16;
const depth = 0.00055;
const leafSeat = 0.00069;
const innerRings = 5;
const forward = new THREE.Vector3(0, 0, 1);
export const shootDirection = new THREE.Vector3(-0.88, 0.32, 0.28).normalize();

export function createSeedlingShoot() {
  const group = new THREE.Group();
  const sheathCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(), shootDirection.clone().multiplyScalar(0.0032),
    new THREE.Vector3(-0.0105, 0.0036, 0.0009), new THREE.Vector3(-0.0108, 0.0109, 0.0016),
  );
  const leafCurve = new THREE.CubicBezierCurve3();
  const sheathTip = sheathCurve.getPointAt(1);
  const sheathAxis = sheathCurve.getTangentAt(1);
  const leafBase = sheathTip.clone().addScaledVector(sheathAxis, -leafSeat);
  const material = new THREE.MeshSSSNodeMaterial({
    vertexColors: true, roughness: 0.62, ior: 1.24, specularIntensity: 0.14,
  });
  const uv = TSL.uv();
  const veins = TSL.mx_noise_float(uv.mul(TSL.vec2(22, 3.8)).add(TSL.mx_noise_float(uv.mul(5)).mul(0.38)));
  const pigment = TSL.mx_noise_float(uv.mul(TSL.vec2(5, 6)));
  material.colorNode = TSL.vec3(veins.mul(0.13).add(pigment.mul(0.14)).add(0.97));
  material.roughnessNode = veins.mul(0.07).add(pigment.mul(0.1)).add(0.60).clamp(0.45, 0.76);
  material.thicknessColorNode = TSL.vec3(0.32, 0.43, 0.12);
  material.thicknessScaleNode = TSL.float(0.85);
  material.thicknessAttenuationNode = TSL.float(0.32);
  const sheath = makeOrgan(material, ['#ba9b69', '#bdc67e', '#a8bb6d'], true, 1, 1, 51, 0.03);
  const leaf = makeOrgan(material, ['#63974a', '#4f8f36', '#7fae49'], false, 1.45);
  const secondLeaf = makeOrgan(material, ['#79a94a', '#4b8f33', '#6fa344'], false, 1.6, 1, 51, 0.015);
  const thirdLeaf = makeOrgan(material, ['#82ad4f', '#5a9a3c', '#7fb04c'], false, 1.1, 1, 51, 0.03);
  group.add(sheath.mesh, leaf.mesh, secondLeaf.mesh, thirdLeaf.mesh);
  const secondBase = leafBase.clone().add(new THREE.Vector3(0.00015, 0, 0.00015));
  const thirdBase = leafBase.clone().add(new THREE.Vector3(-0.00012, 0, -0.00015));
  const secondCurve = new THREE.CubicBezierCurve3(
    secondBase, secondBase.clone().addScaledVector(sheathAxis, 0.0031),
    secondBase.clone().add(new THREE.Vector3(0.0055, 0.0095, 0.0040)),
    secondBase.clone().add(new THREE.Vector3(0.0145, 0.0139, 0.0061)),
  );
  const thirdCurve = new THREE.CubicBezierCurve3(
    thirdBase, thirdBase.clone().addScaledVector(sheathAxis, 0.0035).add(new THREE.Vector3(-0.00075, 0, -0.0016)),
    thirdBase.clone().add(new THREE.Vector3(-0.0015, 0.0147, -0.0085)),
    thirdBase.clone().add(new THREE.Vector3(0.0027, 0.023, -0.0071)),
  );
  const secondLength = secondCurve.getLength();
  const thirdLength = thirdCurve.getLength();
  const stemAxis = new THREE.Vector3(-0.09, 1, 0.06).normalize();
  const earMaterial = new THREE.MeshStandardMaterial({ roughness: 0.69, metalness: 0 });
  const ear = createWheatEar(stemAxis, earMaterial);
  group.add(ear.group);
  const stemCurve = new THREE.LineCurve3(leafBase, leafBase.clone());
  const stem = makeOrgan(material, ['#b5b879', '#91a95f', '#b1ba76'], false, 1, 1, 241, 0.05);
  const flagCurve = new THREE.CubicBezierCurve3();
  const flagLeaf = makeOrgan(material, ['#99ae67', '#5b8244', '#7b9d50'], false, 5.2, 1, 51, 0.10);
  group.add(stem.mesh, flagLeaf.mesh);
  // Anchor each axis at a different ring of the main basal sheath.
  const firstTiller = createTiller(group, material, earMaterial, sheathCurve.getPointAt(0.24),
    [[-0.0015, 0.0004, 0.00065], [-0.0059, 0.0031, 0.0035], [-0.0098, 0.0084, 0.0054]],
    [[-0.0048, 0.0061, 0.0016], [-0.0105, 0.0079, 0.0036]],
    { bladeWidth: 1.3, color: '#5f9440', offset: [-0.12, 0.535, 0.048], earSize: 0.82, radius: 0.00212, delay: 0.055 });
  const secondTiller = createTiller(group, material, earMaterial, sheathCurve.getPointAt(0.18),
    [[-0.0004, 0.0013, -0.0018], [0.0045, 0.0048, -0.0047], [0.0087, 0.0105, -0.0068]],
    [[0.0084, 0.0054, -0.0029], [0.0138, 0.0064, -0.0052]],
    { bladeWidth: 1.25, color: '#659544', offset: [0.102, 0.472, -0.065], earSize: 0.74, radius: 0.00199, delay: 0.092 });
  const measureSocket = createSocketMeasurement(group);

  function update(surface, sheathGrowth, leafGrowth, mouthOpening, bladeOpening, foliageTime, tillerTime, laterTillersTime, stemTime, flagTime, bootTime, headingTime) {
    material.userData.dryTime = headingTime;
    group.position.copy(surface).addScaledVector(shootDirection, -depth);
    const sheathLength = sheathCurve.getLength() * sheathGrowth;
    sheath.update(sheathCurve, sheathGrowth, mouthOpening);
    leafCurve.v0.copy(leafBase);
    leafCurve.v1.copy(leafBase).addScaledVector(sheathAxis, 0.0033);
    leafCurve.v2.copy(leafBase).add(new THREE.Vector3(-0.002 - 0.0022 * leafGrowth, 0.0071, -0.001));
    leafCurve.v3.copy(leafBase).add(new THREE.Vector3(
      -0.0027 - 0.0040 * leafGrowth - 0.0032 * foliageTime,
      0.0107 + 0.0034 * foliageTime, -0.0017 + 0.0018 * foliageTime,
    ));
    leafCurve.updateArcLengths();
    leaf.update(leafCurve, leafGrowth, bladeOpening);
    // Both blades start inside the nested leaf sheaths. Their tips diverge after emerging.
    const secondGrowth = smoothstep(foliageTime / 0.59);
    const thirdGrowth = smoothstep((foliageTime - 0.55) / 0.45);
    secondLeaf.update(secondCurve, secondGrowth, smoothstep((foliageTime - 0.18) / 0.40));
    thirdLeaf.update(thirdCurve, thirdGrowth, smoothstep((foliageTime - 0.72) / 0.28));
    // The first leaf keeps expanding while the upper leaves unfold, so it matches their reach.
    const firstScale = 1 + 4.4 * smoothstep(foliageTime / 0.6);
    leaf.mesh.scale.setScalar(firstScale);
    leaf.mesh.position.copy(leafBase).multiplyScalar(1 - firstScale);
    const firstInternode = 0.045 * smoothstep(stemTime / 0.69);
    const secondInternode = 0.095 * smoothstep((stemTime - 0.35) / 0.65);
    const secondNode = firstInternode + secondInternode;
    const upperInternode = 0.155 * smoothstep(flagTime / 0.78);
    const sheathExtension = 0.240 * smoothstep(bootTime / 0.90);
    const peduncle = 0.125 * smoothstep(headingTime / 0.50);
    const bootWidth = 0.00365 * smoothstep((bootTime - 0.18) / 0.82) * (1 - 0.94 * smoothstep(headingTime / 0.42));
    const stemLength = secondNode + upperInternode + sheathExtension + peduncle;
    const secondScale = 1 + 3.5 * smoothstep(stemTime);
    const thirdScale = 1 + 4.3 * smoothstep(stemTime);
    secondLeaf.mesh.scale.setScalar(secondScale);
    thirdLeaf.mesh.scale.setScalar(thirdScale);
    secondLeaf.mesh.position.copy(secondBase).multiplyScalar(1 - secondScale).addScaledVector(stemAxis, firstInternode);
    thirdLeaf.mesh.position.copy(thirdBase).multiplyScalar(1 - thirdScale).addScaledVector(stemAxis, secondNode);
    stemCurve.v2.copy(leafBase).addScaledVector(stemAxis, stemLength);
    const closure = smoothstep(stemLength / 0.0015);
    const stemRadius = 0.00064 + (0.00245 - 0.00064) * smoothstep(stemLength / 0.22);
    stem.update(stemCurve, Number(stemLength > 0), 0, (u, length) => {
      const joint = 1 - smoothstep(Math.abs(u * length - firstInternode) / 0.007);
      const upperJoint = (1 - smoothstep(Math.abs(u * length - secondNode) / 0.007))
        * smoothstep(secondInternode / 0.007);
      const thirdJoint = (1 - smoothstep(Math.abs(u * length - secondNode - upperInternode) / 0.006))
        * smoothstep(upperInternode / 0.014);
      const tipDistance = (1 - u) * length;
      const upperSheath = smoothstep(upperInternode / 0.005) * (1 - smoothstep(Math.abs(tipDistance - peduncle) / 0.011));
      const taper = 1 - 0.19 * u;
      const tip = 0.83 + 0.17 * smoothstep(tipDistance / 0.002);
      return closure * (stemRadius * taper * tip
        + 0.00038 * joint + 0.00034 * upperJoint + 0.00030 * thirdJoint + 0.00044 * upperSheath);
    }, tipDistance => {
      const sheathPosition = Math.min(1, Math.max(0, (tipDistance - peduncle - 0.002) / 0.095));
      return bootWidth * Math.sin(Math.PI * smoothstep(sheathPosition)) ** 2;
    });
    const flagGrowth = smoothstep((flagTime - 0.27) / 0.73);
    const flagOpening = smoothstep((flagTime - 0.57) / 0.43);
    flagCurve.v0.copy(stemCurve.v2).addScaledVector(stemAxis, -leafSeat - peduncle);
    flagCurve.v1.copy(flagCurve.v0).addScaledVector(stemAxis, 0.024);
    flagCurve.v2.copy(flagCurve.v0).add(new THREE.Vector3(0.035, 0.076, 0.019));
    flagCurve.v3.copy(flagCurve.v0).add(new THREE.Vector3(0.122, 0.067, 0.046));
    flagCurve.updateArcLengths();
    flagLeaf.update(flagCurve, flagGrowth, flagOpening);
    const earState = ear.update(stemCurve.v2, headingTime);
    const first = firstTiller(tillerTime, stemTime, flagTime, bootTime, headingTime);
    const second = secondTiller(laterTillersTime, stemTime, flagTime, bootTime, headingTime);
    return {
      sheathLengthMm: Math.max(0, sheathLength - depth) * 1000,
      leafLengthMm: Math.max(0, leafCurve.getLength() * leafGrowth - leafSeat) * 1000,
      leafSeatDepthMm: leafGrowth > 0 ? leafSeat * 1000 : 0,
      secondLeafLengthMm: Math.max(0, secondLength * secondGrowth - leafSeat) * secondScale * 1000,
      thirdLeafLengthMm: Math.max(0, thirdLength * thirdGrowth - leafSeat) * thirdScale * 1000,
      internodesMm: [firstInternode * 1000, secondInternode * 1000],
      upperInternodeMm: upperInternode * 1000,
      peduncleMm: peduncle * 1000,
      mainStemDiameterMm: measureSectionMm(stem.mesh),
      flagSheathExtensionMm: sheathExtension * 1000,
      flagSheathSwellingMm: bootWidth * 1000,
      flagLeafLengthMm: Math.max(0, flagCurve.getLength() * flagGrowth - leafSeat) * 1000,
      flagOpening,
      ...earState,
      earBase: stemCurve.v2.clone(),
      earBaseMm: stemCurve.v2.clone().add(group.position).multiplyScalar(1000).toArray(),
      flagBase: flagCurve.v0.clone(),
      shootHeightMm: (stemCurve.v2.y + earState.earExposedMm * 0.001 * stemAxis.y) * 1000,
      canopyHeightMm: 1000 * Math.max(
        leafBase.y + (leafCurve.v3.y - leafBase.y) * (firstScale * leafGrowth),
        secondCurve.v3.y * secondScale * secondGrowth + secondLeaf.mesh.position.y,
        thirdCurve.v3.y * thirdScale * thirdGrowth + thirdLeaf.mesh.position.y,
      ),
      tillers: [first, second],
      crownSocket: sheathGrowth === 1 ? measureSocket(sheath.mesh, 5) : null,
      mouthOpening,
      bladeOpening,
      shootSeatDepthMm: depth * 1000,
      mouthPosition: sheathTip.clone().add(group.position).toArray(),
    };
  }
  return { group, update };
}

function createTiller(group, material, earMaterial, base, sheathOffsets, leafOffsets, profile) {
  const sheath = makeOrgan(material, ['#c5bf83', '#849f58', '#7f9d55'], true, 1, 0.67, 51, 0.03);
  const leaf = makeOrgan(material, ['#98af62', profile.color, '#8ba94f'], false, profile.bladeWidth, 1, 51, 0.02);
  const stem = makeOrgan(material, ['#b2b777', '#8ca259', '#adb671'], false, 1, 1, 151, 0.05);
  const flag = makeOrgan(material, ['#9cae69', profile.color, '#86a457'], false, 3.2, 1, 51, 0.10);
  group.add(sheath.mesh, leaf.mesh, stem.mesh, flag.mesh);
  const sheathCurve = new THREE.CubicBezierCurve3(base,
    ...sheathOffsets.map(offset => base.clone().add(new THREE.Vector3(...offset))));
  const axis = sheathCurve.getTangentAt(1);
  const leafBase = sheathCurve.getPointAt(1).addScaledVector(axis, -leafSeat);
  const leafCurve = new THREE.CubicBezierCurve3(leafBase, leafBase.clone().addScaledVector(axis, 0.0028),
    ...leafOffsets.map(offset => leafBase.clone().add(new THREE.Vector3(...offset))));
  const sheathLength = sheathCurve.getLength();
  const leafLength = leafCurve.getLength();
  const stemOffset = new THREE.Vector3(...profile.offset);
  const stemAxis = stemOffset.clone().normalize();
  const stemFoot = leafBase.clone().addScaledVector(axis, -0.00066);
  const stemCurve = new THREE.LineCurve3(stemFoot, stemFoot.clone());
  const flagCurve = new THREE.CubicBezierCurve3();
  const flagDirection = Math.sign(stemOffset.x);
  const ear = createWheatEar(stemAxis, earMaterial, profile.earSize);
  group.add(ear.group);
  const measureSocket = createSocketMeasurement(group);
  return (time, stemTime, flagTime, bootTime, headingTime) => {
    const growth = smoothstep(time / 0.64);
    const leafGrowth = smoothstep((time - 0.61) / 0.39);
    sheath.update(sheathCurve, growth, smoothstep((time - 0.51) / 0.25));
    leaf.update(leafCurve, leafGrowth, smoothstep((time - 0.77) / 0.23));
    // Tiller blades expand with their own leaf so the clump reads as dense foliage.
    const leafScale = 1 + 3.4 * leafGrowth;
    leaf.mesh.scale.setScalar(leafScale);
    leaf.mesh.position.copy(leafBase).multiplyScalar(1 - leafScale);
    const reproductiveTime = Math.max(0, (headingTime - profile.delay) / (1 - profile.delay));
    const extension = 0.24 * smoothstep((stemTime - profile.delay) / (1 - profile.delay))
      + 0.25 * smoothstep(flagTime) + 0.33 * smoothstep(bootTime);
    const peduncle = 0.18 * smoothstep(reproductiveTime / 0.50);
    stemCurve.v2.copy(stemFoot).addScaledVector(stemOffset, extension + peduncle);
    const culmLength = stemCurve.v1.distanceTo(stemCurve.v2);
    const closure = smoothstep(culmLength / 0.009);
    stem.update(stemCurve, Number(culmLength > 0), 0, (u, length) => {
      const diameterTransition = smoothstep(u * length / 0.015);
      const radius = 0.00024 + (profile.radius * (1 - 0.19 * u) - 0.00024) * diameterTransition;
      const node = Math.abs(u - 0.28) < Math.abs(u - 0.52) ? 0.28 : 0.52;
      const collar = 0.00025 * (1 - smoothstep(Math.abs(u - node) * length / 0.007));
      return closure * (radius + collar);
    });
    flagCurve.v0.copy(stemFoot).addScaledVector(stemOffset, extension * 0.93);
    flagCurve.v1.copy(flagCurve.v0).addScaledVector(stemAxis, 0.029);
    flagCurve.v2.copy(flagCurve.v0).add(new THREE.Vector3(flagDirection * 0.038, 0.070, 0.012));
    flagCurve.v3.copy(flagCurve.v0).add(new THREE.Vector3(flagDirection * 0.105, 0.061, 0.027));
    flagCurve.updateArcLengths();
    flag.update(flagCurve, smoothstep((flagTime - 0.36) / 0.64), smoothstep((flagTime - 0.60) / 0.40));
    const earState = ear.update(stemCurve.v2, reproductiveTime);
    return {
      ...earState,
      lengthMm: sheathLength * growth * 1000,
      leafLengthMm: Math.max(0, leafLength * leafGrowth - leafSeat) * 1000,
      baseMm: base.clone().add(group.position).multiplyScalar(1000).toArray(),
      stemLengthMm: culmLength * 1000,
      stemDiameterMm: measureSectionMm(stem.mesh, 20 * sides),
      heightMm: 1000 * (stemCurve.v2.y - base.y) + earState.earExposedMm * stemAxis.y,
      earBaseMm: stemCurve.v2.clone().add(group.position).multiplyScalar(1000).toArray(),
      rootSocket: growth === 1 ? measureSocket(sheath.mesh, 3) : null,
    };
  };
}

function createSocketMeasurement(group) {
  const center = new THREE.Vector3();
  const point = new THREE.Vector3();
  return (mesh, ring) => {
    const positions = mesh.geometry.attributes.position;
    center.set(0, 0, 0);
    for (let i = 0; i < sides; i++) center.add(point.fromBufferAttribute(positions, ring * sides + i));
    center.multiplyScalar(1 / sides);
    let radius = Infinity;
    for (let i = 0; i < sides; i++) radius = Math.min(radius, center.distanceTo(point.fromBufferAttribute(positions, ring * sides + i)));
    return { position: center.clone().add(group.position), radius };
  };
}

function measureSectionMm(mesh, start = 0) {
  if (!mesh.visible) return 0;
  const section = mesh.geometry.attributes.position;
  const opposite = start + sides / 2;
  return 1000 * Math.hypot(
    section.getX(start) - section.getX(opposite),
    section.getY(start) - section.getY(opposite),
    section.getZ(start) - section.getZ(opposite),
  );
}

function makeOrgan(material, colors, isSheath, bladeWidth = 1, mouthScale = 1, rings = 51, dryOffset = 0) {
  const count = rings * sides;
  const vertexCount = count + (isSheath ? innerRings * sides : 0);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colorsAttribute = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2);
  const indices = [];
  for (let ring = 0; ring < rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const current = ring * sides + side;
      const next = ring * sides + (side + 1) % sides;
      const angle = side / sides * Math.PI * 2;
      uv.setXY(current, Math.cos(angle) * 0.5 + 0.5, ring / (rings - 1));
      if (ring + 1 < rings) indices.push(current, next, current + sides, next, next + sides, current + sides);
    }
  }
  for (let side = 1; side < sides - 1; side++) {
    const tip = count - sides;
    indices.push(0, side + 1, side);
    if (!isSheath) indices.push(tip, tip + side, tip + side + 1);
  }
  if (isSheath) {
    for (let ring = 0; ring < innerRings; ring++) {
      for (let side = 0; side < sides; side++) {
        const inner = count + ring * sides + side;
        const nextSide = (side + 1) % sides;
        const previous = inner - sides;
        const next = count + ring * sides + nextSide;
        uv.setXY(inner, Math.cos(side / sides * Math.PI * 2) * 0.5 + 0.5, 1 - ring * 0.023);
        indices.push(previous, previous - side + nextSide, inner, previous - side + nextSide, next, inner);
      }
    }
    for (let side = 1; side < sides - 1; side++) {
      const floor = vertexCount - sides;
      indices.push(floor, floor + side, floor + side + 1);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colorsAttribute);
  geometry.setAttribute('uv', uv);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const [base, middle, tip] = colors.map(value => new THREE.Color(value));
  const straw = new THREE.Color(isSheath ? '#a68852' : '#c1a168');
  const culmStraw = new THREE.Color('#d2b579');
  const center = new THREE.Vector3(), axis = new THREE.Vector3(), across = new THREE.Vector3();
  const normal = new THREE.Vector3(), point = new THREE.Vector3(), tone = new THREE.Color();

  function update(curve, growth, unfolding, stemRadius, sheathSwelling) {
    mesh.visible = growth > 0;
    if (!mesh.visible) return;
    const length = curve.isLineCurve3 ? curve.v1.distanceTo(curve.v2) : curve.getLength();
    // Senescence starts at headingTime 0.60 and finishes at 1.0, staggered per organ:
    // lower leaves and sheaths turn straw first, the flag leaf last.
    const dryStart = 0.60 + dryOffset;
    const dryness = smoothstep(((material.userData.dryTime ?? 0) - dryStart) / (1 - dryStart));
    for (let ring = 0; ring < rings; ring++) {
      const u = ring / (rings - 1) * growth;
      const endDistance = (growth - u) * length;
      const rounded = Math.sqrt(smoothstep(endDistance / 0.00135));
      const mouth = isSheath ? unfolding * (1 - smoothstep(endDistance / 0.0021)) * mouthScale : 0;
      const roll = isSheath ? 0 : unfolding * smoothstep(u / 0.31);
      const body = 0.70 + 0.30 * Math.sin(Math.PI * u);
      const bladeProfile = (0.36 + 0.64 * smoothstep(u / 0.37)) * (1 - smoothstep((u - 0.52) / 0.48));
      const narrowWidth = isSheath ? 0.00047 : 0.00040;
      const width = (narrowWidth * (1 - 0.39 * u) + 0.00091 * bladeWidth * roll * bladeProfile) * rounded + 0.000008;
      const thickness = (isSheath ? 0.00028 : 0.00018) * (1 - roll * 0.86) * rounded + 0.000008;
      const radius = stemRadius?.(u, length);
      const swelling = sheathSwelling?.(endDistance) ?? 0;
      curve.getPointAt(u, center);
      curve.getTangentAt(u, axis);
      across.crossVectors(forward, axis).normalize();
      normal.crossVectors(axis, across).normalize();
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * Math.PI * 2;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        const ridge = roll * rounded * ((1 - Math.abs(x)) * 0.00012 + x * x * 0.00025);
        const lipHeight = mouth * lipProfile(x, y);
        const seam = swelling * 0.12 * Math.max(0, 0.8 * x + 0.6 * y) ** 14;
        point.copy(center).addScaledVector(across, x * ((radius ?? width * body + mouth * 0.00047) + swelling + seam))
          .addScaledVector(normal, y * ((radius ?? thickness + mouth * 0.00029) + swelling * 0.68 + seam) + ridge)
          .addScaledVector(axis, lipHeight);
        const i = ring * sides + side;
        positions.setXYZ(i, point.x, point.y, point.z);
        tone.copy(base).lerp(middle, smoothstep(u * 3.2)).lerp(tip, smoothstep((u - 0.54) / 0.46));
        if (isSheath) tone.lerp(base, mouth * 0.16 + 0.26 * (1 - smoothstep(u / 0.13)));
        tone.lerp(stemRadius ? culmStraw : straw, dryness * (0.78 + 0.22 * u));
        tone.multiplyScalar(0.88 + 0.13 * (1 - Math.abs(x)) ** 5 + 0.07 * x + mouth * (0.04 + 0.05 * y));
        colorsAttribute.setXYZ(i, tone.r, tone.g, tone.b);
      }
    }
    if (isSheath) drawInnerWall(curve, growth, unfolding * mouthScale, length);
    positions.needsUpdate = true;
    colorsAttribute.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  function drawInnerWall(curve, growth, opening, length) {
    for (let ring = 0; ring < innerRings; ring++) {
      const fraction = ring / (innerRings - 1);
      const u = Math.max(0, growth - 0.00115 * fraction / length);
      curve.getPointAt(u, center);
      curve.getTangentAt(u, axis);
      across.crossVectors(forward, axis).normalize();
      normal.crossVectors(axis, across).normalize();
      const collar = 1 - 0.46 * smoothstep(fraction);
      for (let side = 0; side < sides; side++) {
        const angle = side / sides * Math.PI * 2;
        const x = Math.cos(angle), y = Math.sin(angle);
        const lip = opening * lipProfile(x, y);
        point.copy(center).addScaledVector(across, x * (0.000448 * opening + 0.000005) * collar)
          .addScaledVector(normal, y * (0.000271 * opening + 0.000005) * collar)
          .addScaledVector(axis, lip * (1 - fraction));
        const i = count + ring * sides + side;
        positions.setXYZ(i, point.x, point.y, point.z);
        tone.copy(tip).lerp(base, 0.16 + fraction * 0.25).multiplyScalar(0.83 - fraction * 0.35);
        colorsAttribute.setXYZ(i, tone.r, tone.g, tone.b);
      }
    }
  }
  return { mesh, update };
}

function lipProfile(x, y) {
  const fold = Math.max(0, 0.84 * x + 0.55 * y);
  return 0.00047 * fold ** 2 - 0.00027 * Math.max(0, -y - 0.17 * x)
    + 0.000055 * (x * x - y * y) * x;
}

function smoothstep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
