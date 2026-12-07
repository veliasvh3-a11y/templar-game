const TemplarSprites = (() => {
  // Atlas records store page, native facing, reference height, reference width override,
  // then [left, top, width, height, pivotX, pivotY] for each pose in the supplied sheets.
  const sprites = {
    wizard: ["enemies", -1, 130, 0, [[686, 248, 96, 130, 51, 130], [410, 248, 110, 180, 63, 180], [524, 248, 158, 137, 113, 122]]],
    demon: ["enemies", -1, 104, 0, [[358, 612, 125, 106, 62, 49], [447, 482, 90, 118, 40, 60], [541, 482, 125, 112, 57, 67]]],
    dragon: ["enemies", -1, 236, 0, [[324, 2, 334, 234, 175, 125], [2, 2, 318, 242, 167, 128], [2, 248, 404, 230, 231, 120]]],
    track: ["enemies", -1, 84, 0, [[297, 726, 59, 77, 30, 77], [2, 726, 84, 87, 47, 87], [732, 612, 80, 104, 39, 105], [487, 612, 128, 106, 77, 106]]],
    raider: ["enemies", -1, 90, 0, [[917, 612, 78, 90, 39, 90], [90, 726, 114, 87, 64, 87], [816, 612, 97, 99, 45, 99], [619, 612, 109, 106, 54, 105]]],
    goblin: ["enemies", -1, 76, 0, [[583, 726, 108, 69, 64, 68], [468, 726, 111, 73, 67, 72], [208, 726, 85, 85, 40, 84], [360, 726, 104, 77, 47, 77]]],
    titan: ["enemies", -1, 128, 0, [[159, 482, 136, 125, 68, 126], [786, 248, 145, 130, 73, 130], [2, 482, 153, 126, 78, 125]]],
    pig: ["enemies", -1, 114, 0, [[299, 482, 144, 120, 73, 120], [199, 612, 155, 109, 76, 109], [670, 482, 197, 110, 93, 112], [2, 612, 193, 110, 89, 111]]],
    michael: ["effects", 1, 158, 0, [[655, 2, 133, 169, 79, 81], [792, 2, 162, 152, 92, 80], [583, 268, 184, 120, 84, 49]]],
    seraph: ["effects", 1, 112, 0, [[771, 268, 94, 113, 47, 48], [2, 268, 159, 150, 98, 64], [403, 268, 176, 124, 107, 60]]],
    bishop: ["allies", 1, 90, 0, [[656, 2, 50, 90, 27, 90], [161, 2, 56, 91, 29, 91], [221, 2, 104, 91, 31, 91], [329, 2, 64, 91, 27, 91]]],
    flame: ["allies", 1, 91, 0, [[2, 2, 85, 92, 40, 92], [634, 98, 95, 85, 43, 85], [476, 98, 154, 86, 41, 86]]],
    rifle: ["allies", 1, 91, 0, [[91, 2, 66, 92, 31, 92], [397, 2, 74, 91, 39, 90], [116, 192, 71, 77, 35, 78], [254, 98, 80, 87, 35, 87]]],
    machine: ["allies", 1, 91, 0, [[475, 2, 102, 91, 35, 92], [338, 98, 134, 87, 41, 87], [2, 192, 110, 82, 39, 82]]],
    rocket: ["allies", 1, 91, 0, [[581, 2, 71, 91, 31, 91], [2, 98, 79, 90, 29, 91], [85, 98, 165, 90, 66, 91]]],
    drone: ["effects", 1, 84, 0, [[815, 422, 156, 85, 80, 42], [2, 523, 157, 65, 79, 33], [2, 422, 158, 97, 81, 41]]],
    plane: ["effects", 1, 96, 0, [[401, 422, 217, 96, 111, 45], [165, 268, 234, 146, 119, 44], [164, 422, 233, 97, 109, 44]]],
    blessing: ["effects", 1, 260, 203, [[622, 422, 189, 96, 93, 0], [2, 2, 200, 262, 101, 0], [206, 2, 189, 257, 94, -1]]],
    banner: ["effects", 1, 210, 0, [[399, 2, 57, 209, 28, 210], [460, 2, 96, 209, 20, 210], [560, 2, 91, 209, 16, 210]]],
  };
  const assets = new URL('assets/sprites40/', document.currentScript.src);
  const pages = new Map();

  function load(page) {
    const image = new Image();
    const ready = new Promise(resolve => {
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
    });
    image.src = new URL(page + '.webp', assets).href;
    pages.set(page, { image, ready });
  }

  for (const page of new Set(Object.values(sprites).map(([page]) => page))) load(page);

  function preload() {
    return Promise.all(Array.from(pages.values(), ({ ready }) => ready)).then(results => results.every(Boolean));
  }

  function has(key) {
    return Object.prototype.hasOwnProperty.call(sprites, key);
  }

  function drawStride(ctx, image, frame, stride) {
    const [left, top, w, h, pivotX, pivotY] = frame;
    const knee = Math.floor(h * .64);
    const legHeight = h - knee;
    const hingeY = knee - pivotY;
    const middle = Math.max(1, Math.min(w - 1, pivotX));
    ctx.drawImage(image, left, top, w, knee, -pivotX, -pivotY, w, knee);
    for (const [start, count, direction] of [[0, middle, -1], [middle, w - middle, 1]]) {
      ctx.save();
      const shear = direction * stride / legHeight;
      const swing = direction * stride < 0 ? Math.abs(stride) * .52 / legHeight : 0;
      ctx.transform(1, 0, shear, 1 - swing, -shear * hingeY, swing * hingeY);
      ctx.drawImage(image, left + start, top + knee, count, legHeight, start - pivotX, hingeY, count, legHeight);
      ctx.restore();
    }
  }

  function drawWingbeat(ctx, image, frame, amplitude) {
    const [left, top, w, h, pivotX, pivotY] = frame;
    const innerLeft = Math.max(1, Math.round(pivotX - w * .21));
    const innerRight = Math.min(w - 1, Math.round(pivotX + w * .21));
    const middle = innerRight - innerLeft;
    ctx.drawImage(image, left + innerLeft, top, middle, h, innerLeft - pivotX, -pivotY, middle, h);
    for (const [start, count, hinge, direction] of [[0, innerLeft, innerLeft, -1], [innerRight, w - innerRight, innerRight, 1]]) {
      ctx.save();
      const shear = direction * amplitude / count;
      ctx.transform(1, shear, 0, 1, 0, -shear * (hinge - pivotX));
      ctx.drawImage(image, left + start, top, count, h, start - pivotX, -pivotY, count, h);
      ctx.restore();
    }
  }

  function draw(ctx, key, pose, x, y, height, face = 1, width, motion) {
    if (!has(key)) return false;
    const [page, nativeFace, basisHeight, basisWidth, frames] = sprites[key];
    const { image } = pages.get(page);
    if (!image.complete || !image.naturalWidth) return false;

    const frame = frames[pose] || frames[0];
    const [left, top, w, h, pivotX, pivotY] = frame;
    const scaleY = height / basisHeight;
    const scaleX = width === undefined ? scaleY : width / (basisWidth || frames[0][2]);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(x, y - (motion?.lift || 0));
    ctx.scale(face === nativeFace ? scaleX : -scaleX, scaleY);
    if (motion) {
      // The torso leans and compresses around the original pivot. Grounded feet stay on the same baseline.
      const lean = Math.tan(motion.tilt || 0) * scaleY / scaleX;
      const sway = (motion.sway || 0) / (Math.max(1, pivotY) * scaleX);
      ctx.transform(1, 0, lean - sway, 1 - (motion.squash || 0), 0, 0);
    }
    if (Math.abs(motion?.stride) >= .22) {
      if (pivotY > h * .75) drawStride(ctx, image, frame, motion.stride / scaleX);
      else drawWingbeat(ctx, image, frame, motion.stride / scaleY);
    } else {
      ctx.drawImage(image, left, top, w, h, -pivotX, -pivotY, w, h);
    }
    ctx.restore();
    return true;
  }

  return { draw, has, preload };
})();
window.TemplarSprites = TemplarSprites;
