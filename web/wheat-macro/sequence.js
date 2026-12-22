export const lastFrame = 120;
export const lastEmergenceFrame = 144;
export const lastTilleringFrame = 168;

const sourceWidth = 1536;
const sourceHeight = 1024;
const attachment = { x: 1031, y: 617 };

function loadImage(name) {
  const image = new Image();
  image.src = new URL(`./media/${name}.webp`, import.meta.url).href;
  return image.decode().then(() => image);
}

export async function createStillPainter(canvas, name) {
  const image = await loadImage(name);
  const context = canvas.getContext('2d');
  return () => {
    beginFrame(canvas, context);
    context.drawImage(image, 0, 0, sourceWidth, sourceHeight);
  };
}

export async function createPainter(canvas) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context is unavailable');

  const [seed, sprouted] = await Promise.all([loadImage('seed'), loadImage('radicle')]);
  const rootLeft = 985;
  const rootTop = 565;
  const root = document.createElement('canvas');
  root.width = 205;
  root.height = 225;
  const rootContext = root.getContext('2d');
  rootContext.drawImage(sprouted, -rootLeft, -rootTop, sourceWidth, sourceHeight);

  // Feather the junction so the textured radicle joins the unchanged grain surface.
  const seam = rootContext.createLinearGradient(13, 30, 70, 67);
  seam.addColorStop(0, 'transparent');
  seam.addColorStop(1, 'white');
  rootContext.globalCompositeOperation = 'destination-in';
  rootContext.fillStyle = seam;
  rootContext.fillRect(0, 0, root.width, root.height);

  function drawGermination(frame, rootOpacity = 1) {
    const swelling = smoothstep(frame / 54);
    const emergence = Math.min(1, Math.max(0, (frame - 51) / (lastFrame - 51)));
    context.save();
    context.translate(attachment.x, attachment.y);
    context.scale(0.962 + 0.038 * swelling, 0.925 + 0.075 * swelling);
    context.drawImage(seed, -attachment.x, -attachment.y, sourceWidth, sourceHeight);
    context.restore();

    if (emergence === 0 || rootOpacity === 0) return;
    const length = emergence ** 1.17;
    context.save();
    context.globalAlpha = rootOpacity;
    context.translate(attachment.x, attachment.y);
    context.scale(length ** 0.66, length);
    context.drawImage(root, rootLeft - attachment.x, rootTop - attachment.y);
    context.restore();
  }

  function paintGermination(frame) {
    beginFrame(canvas, context);
    drawGermination(frame);
  }

  let emergenceLayers;

  function getEmergenceLayers() {
    emergenceLayers ??= buildEmergence().catch(error => {
      emergenceLayers = undefined;
      throw error;
    });
    return emergenceLayers;
  }

  async function buildEmergence() {
    const seedling = await loadImage('emergence');
    const shootBase = [735, 686];
    const narrowTip = [845, 326];
    const rootBase = [740, 693];

    const longRoot = extractPart(seedling, [711, 680, 133, 312], [
      [726, 682], [765, 681], [837, 761], [838, 987], [738, 987], [727, 724], [717, 707],
    ]);
    const sheath = extractPart(seedling, [700, 307, 168, 406], [
      [717, 704], [716, 654], [737, 550], [782, 445], [814, 362],
      [855, 312], [857, 321], [830, 420], [786, 543], [767, 667], [747, 705],
    ]);
    const blade = extractPart(seedling, [807, 85, 155, 285], [
      [812, 360], [828, 303], [886, 134], [953, 88], [961, 125], [913, 244], [855, 330],
    ]);

    return function drawEmergence(frame, laterGrowth = 0) {
      const zoom = smoothstep(frame / 49);
      const rootGrowth = smoothstep((frame - 49) / 90);
      const rootBlend = smoothstep((frame - 49) / 21);
      const sheathGrowth = smoothstep((frame - 49) / 41);
      const leafGrowth = smoothstep((frame - 90) / 54);

      // The old frame moves into the new composition around the same embryo junction.
      context.save();
      context.translate(mix(attachment.x, rootBase[0], zoom), mix(attachment.y, rootBase[1], zoom));
      context.scale(mix(1, 0.365, zoom), mix(1, 0.345, zoom));
      context.translate(-attachment.x, -attachment.y);
      drawGermination(lastFrame, 1 - rootBlend);
      context.restore();

      if (rootBlend > 0) {
        drawPart(context, longRoot, rootBase, mix(0.46, 1, rootGrowth), mix(0.23, 1, rootGrowth) + 0.045 * laterGrowth, rootBlend);
      }
      if (sheathGrowth > 0) {
        drawPart(context, sheath, shootBase, Math.sqrt(sheathGrowth), sheathGrowth, Math.min(1, sheathGrowth * 8));
      }
      if (leafGrowth > 0) {
        drawPart(context, blade, narrowTip, Math.sqrt(leafGrowth) + 0.045 * laterGrowth, leafGrowth + 0.14 * laterGrowth, Math.min(1, leafGrowth * 8));
      }
    };
  }

  async function prepareEmergence() {
    const drawEmergence = await getEmergenceLayers();
    return frame => {
      beginFrame(canvas, context);
      drawEmergence(frame);
    };
  }

  async function prepareTillering() {
    const [drawEmergence, plant] = await Promise.all([getEmergenceLayers(), loadImage('tillering')]);
    const seedlingCrown = [735, 686];
    const leftJunction = [731, 688];
    const rightJunction = [741, 687];
    const leafJunction = [753, 574];
    const leftOutline = [
      [708, 862], [654, 786], [618, 736], [277, 706], [270, 248], [560, 246],
      [640, 331], [641, 514], [687, 565], [708, 623], [714, 704], [709, 763], [734, 862],
    ];
    const rightOutline = [
      [719, 862], [738, 776], [761, 717], [774, 662], [797, 577], [821, 522],
      [848, 456], [926, 413], [1154, 423],
      [1160, 675], [1001, 715], [859, 724], [784, 803], [741, 862],
    ];
    const leftLeader = [
      [708, 862], [673, 805], [635, 732], [608, 657], [579, 572], [548, 496],
      [522, 440], [471, 378], [328, 280], [320, 256], [406, 287], [514, 354],
      [566, 451], [605, 540], [624, 615], [650, 699], [680, 782], [730, 861],
    ];
    const rightLeader = [
      [724, 862], [740, 794], [763, 706], [793, 630], [817, 571], [868, 498],
      [922, 451], [994, 433], [1056, 446], [1104, 480], [1160, 545], [1154, 561],
      [1081, 508], [1038, 480], [997, 460], [938, 475], [885, 515], [842, 562],
      [809, 619], [790, 686], [765, 755], [743, 862],
    ];

    const leftTiller = extractPart(plant, [315, 247, 420, 616], leftLeader);
    const rightTiller = extractPart(plant, [722, 431, 440, 432], rightLeader);
    const youngLeftLeaves = extractPart(plant, [270, 246, 465, 617], leftOutline, [leftLeader]);
    const youngRightLeaves = extractPart(plant, [718, 412, 444, 451], rightOutline, [rightLeader]);
    const secondLeaf = extractPart(plant, [710, 205, 513, 447], [
      [715, 644], [718, 612], [754, 521], [787, 438], [835, 355], [898, 300],
      [979, 244], [1042, 216], [1130, 210], [1218, 251], [1221, 280], [1127, 231],
      [1010, 253], [927, 304], [862, 356], [815, 421], [780, 491], [750, 563], [735, 646],
    ]);
    const roots = extractPart(plant, [602, 850, 244, 174], [
      [602, 857], [846, 857], [846, 1024], [602, 1024],
    ]);

    return function paintTillering(frame) {
      beginFrame(canvas, context);
      if (frame === 0) {
        drawEmergence(lastEmergenceFrame);
        return;
      }

      const progress = smoothstep(frame / lastTilleringFrame);
      const framingScale = mix(1, 0.90, progress);
      context.translate(seedlingCrown[0], seedlingCrown[1] - 5 * progress);
      context.scale(framingScale, framingScale);
      context.translate(-seedlingCrown[0], -seedlingCrown[1]);

      const leafGrowth = smoothstep((frame - 12) / 94);
      const leftGrowth = smoothstep((frame - 70) / 78);
      const rightGrowth = smoothstep((frame - 103) / 65);
      const leftLeavesGrowth = smoothstep((frame - 118) / 50);
      const rightLeavesGrowth = smoothstep((frame - 137) / 31);
      const crownRootsGrowth = smoothstep((frame - 82) / 86);

      growPart(context, roots, [726, 858], [739, 697], crownRootsGrowth, 0.99, 1.26);
      growPart(context, secondLeaf, [725, 624], leafJunction, leafGrowth, 0.74, 0.62, -0.5);
      growPart(context, leftTiller, [715, 851], leftJunction, leftGrowth, 0.83, 0.59, 0.19);
      growPart(context, rightTiller, [734, 849], rightJunction, rightGrowth, 0.79, 0.67, -0.2);
      growPart(context, youngLeftLeaves, [715, 851], leftJunction, leftLeavesGrowth, 0.83, 0.59, 0.33);
      growPart(context, youngRightLeaves, [734, 849], rightJunction, rightLeavesGrowth, 0.79, 0.67, -0.31);

      // Draw the same grain, original leaf and primary root throughout the entire chapter.
      drawEmergence(lastEmergenceFrame, progress);
    };
  }

  return { paintGermination, prepareEmergence, prepareTillering };
}

function beginFrame(canvas, context) {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.scale(canvas.width / sourceWidth, canvas.height / sourceHeight);
}

function extractPart(image, [left, top, width, height], outline, exclusions = []) {
  const layer = document.createElement('canvas');
  layer.width = width;
  layer.height = height;
  const context = layer.getContext('2d');
  context.translate(-left, -top);
  clipPolygon(context, outline);
  context.drawImage(image, 0, 0, sourceWidth, sourceHeight);
  context.globalCompositeOperation = 'destination-out';
  for (const polygon of exclusions) {
    context.beginPath();
    tracePolygon(context, polygon);
    context.fill();
  }
  return { layer, left, top };
}

function clipPolygon(context, polygon) {
  context.beginPath();
  tracePolygon(context, polygon);
  context.clip();
}

function tracePolygon(context, polygon) {
  context.moveTo(...polygon[0]);
  for (const point of polygon.slice(1)) context.lineTo(...point);
  context.closePath();
}

function drawPart(context, { layer, left, top }, [x, y], scaleX, scaleY, opacity) {
  context.save();
  context.globalAlpha = opacity;
  context.translate(x, y);
  context.scale(scaleX, scaleY);
  context.drawImage(layer, left - x, top - y);
  context.restore();
}

function growPart(context, { layer, left, top }, [sourceX, sourceY], [x, y], growth, width, length, swing = 0) {
  if (growth === 0) return;
  context.save();
  context.translate(x, y);
  context.rotate(swing * (1 - growth));
  context.scale(width * growth ** 0.8, length * growth ** 0.68);
  context.drawImage(layer, left - sourceX, top - sourceY);
  context.restore();
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

function smoothstep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}
