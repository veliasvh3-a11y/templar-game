/* Original, integer-pixel sprites. Animated frames are rasterized on demand. */
window.TemplarArt = (() => {
  'use strict';

  const ink = '#16131d';
  const shadow = '#29313e';
  const steel = '#697b88';
  const frost = '#c9d4d7';
  const ivory = '#f8eee0';
  const bronze = '#dca469';
  const rust = '#741f38';
  const scarlet = '#c03949';
  const eye = '#ffcb81';
  const atlas = new Map();
  const footprints = {
    knight: [33, 42, 4], merc: [29, 42, 4], goblin: [16, 29, 4],
    pig: [44, 40, 4], demon: [36, 44, 7], titan: [57, 84, 5], boss: [62, 92, 5]
  };
  const bossArmor = {
    fan: ['#3d437f', '#584e9f', '#9996d4', '#f0ce84'],
    charge: ['#593648', '#8e4858', '#d4857a', '#f0b879'],
    siege: ['#3a4850', '#4b6a66', '#8fb39a', '#dfcd83'],
    lanes: ['#4c3b64', '#79589a', '#b69cce', '#f2bbd4'],
    beam: ['#4e375c', '#834f72', '#d086ad', '#f8bf99']
  };
  const threat = {
    merc: [44, 'aim'], pig: [43, 'dash'], demon: [44, 'orb'],
    titan: [83, 'wave'], boss: [98, 'wave']
  };
  const bossThreat = { fan: 'wave', charge: 'dash', siege: 'orb', lanes: 'lanes', beam: 'aim' };

  function pixel(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function blocks(g, color, rectangles) {
    g.fillStyle = color;
    for (const [x, y, w, h] of rectangles) g.fillRect(x, y, w, h);
  }

  function line(g, x, y, endX, endY, width, color) {
    const distance = Math.max(Math.abs(endX - x), Math.abs(endY - y), 1);
    const offset = Math.floor(width / 2);
    g.fillStyle = color;
    for (let i = 0; i <= distance; i++) {
      const px = Math.round(x + (endX - x) * i / distance) - offset;
      const py = Math.round(y + (endY - y) * i / distance) - offset;
      g.fillRect(px, py, width, width);
    }
  }

  function paint(g, key, kind, x, y, direction, draw) {
    const [half, top, bottom] = footprints[kind] || footprints.merc;
    let sprite = atlas.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = half * 2;
      sprite.height = top + bottom;
      const frame = sprite.getContext('2d');
      frame.translate(half, top);
      draw(frame, half, top, bottom);
      atlas.set(key, sprite);
    }
    const px = Math.round(x);
    const py = Math.round(y);
    if (direction === 1) {
      g.drawImage(sprite, px - half, py - top);
    } else {
      g.save();
      g.translate(px, py);
      g.scale(-1, 1);
      g.drawImage(sprite, -half, -top);
      g.restore();
    }
  }

  function identity(value, length) {
    if (Number.isFinite(value)) return Math.abs(Math.trunc(value)) % length;
    if (typeof value !== 'string') return 0;
    let number = 0;
    for (const char of value) number = (number * 31 + char.charCodeAt(0)) >>> 0;
    return number % length;
  }

  function weaponIndex(weapon) {
    if (Number.isFinite(weapon)) return identity(weapon, 4);
    return {
      machinegun: 1, mg: 1, ametralladora: 1,
      rocket: 2, bazooka: 2, bazuca: 2, launcher: 2,
      flame: 3, flamethrower: 3, fire: 3, lanzallamas: 3
    }[weapon] || 0;
  }

  function gun(g, type) {
    if (type === 2) {
      blocks(g, ink, [[0, -23, 24, 9], [20, -24, 9, 11], [3, -15, 4, 5]]);
      blocks(g, '#5b7467', [[1, -22, 23, 6], [21, -23, 6, 8]]);
      blocks(g, '#9ca487', [[4, -22, 16, 2], [22, -23, 2, 8]]);
      pixel(g, 25, -20, 3, 4, shadow);
    } else if (type === 3) {
      blocks(g, ink, [[-12, -28, 6, 17], [-14, -25, 4, 10], [3, -21, 20, 7], [21, -19, 7, 4]]);
      blocks(g, '#c39153', [[-11, -27, 4, 13], [7, -20, 8, 2], [22, -18, 5, 2]]);
      blocks(g, '#636d6b', [[5, -19, 16, 3], [15, -16, 3, 4]]);
    } else if (type === 1) {
      blocks(g, ink, [[1, -21, 15, 8], [14, -20, 15, 5], [8, -15, 7, 6]]);
      blocks(g, '#596b78', [[3, -20, 12, 4], [16, -19, 12, 2], [9, -15, 5, 4]]);
      blocks(g, '#b69663', [[5, -18, 2, 2], [11, -14, 2, 2]]);
    } else {
      blocks(g, ink, [[1, -20, 14, 7], [13, -19, 11, 4], [10, -14, 4, 4]]);
      blocks(g, steel, [[4, -19, 9, 3], [14, -18, 8, 1], [11, -14, 2, 3]]);
      pixel(g, 2, -18, 3, 3, shadow);
    }
    blocks(g, ink, [[10, -15, 5, 4], [1, -16, 5, 4]]);
    blocks(g, frost, [[11, -15, 3, 2], [2, -16, 3, 2]]);
  }

  function armorLeg(g, hip, thigh, boot, lift, front) {
    line(g, hip, -11, thigh, -7, 6, ink);
    line(g, thigh, -7, boot, -2 - lift, 6, ink);
    line(g, hip, -11, thigh, -7, 4, front ? frost : steel);
    line(g, thigh, -6, boot, -3 - lift, 3, front ? steel : shadow);
    pixel(g, boot - 2, -3 - lift, 7, 3, ink);
    pixel(g, boot - 1, -3 - lift, 4, 1, front ? steel : shadow);
    if (front) pixel(g, thigh - 1, -8, 3, 2, ivory);
  }

  function drawKnight(g, frame, weapon, variant) {
    const steps = [0, 4, 1, -4, 0];
    const step = steps[frame];
    const leap = frame === 4;
    armorLeg(g, -3, -3 - Math.floor(step / 2), -4 - step, leap ? 5 : Number(frame === 1), false);
    armorLeg(g, 3, 3 + Math.floor(step / 2), 3 + step, leap ? 2 : Number(frame === 3), true);
    g.save();
    g.translate(0, frame === 1 || frame === 3 ? 1 : 0);
    blocks(g, ink, [[-8, -26, 16, 14], [-10, -24, 4, 11], [-8, -12, 14, 3], [-11, -18, 3, 7]]);
    blocks(g, variant === 2 ? '#85505e' : rust, [[-11, -21, 3, 10], [-12, -15, 3, 5]]);
    blocks(g, shadow, [[-7, -24, 14, 13], [-9, -24, 6, 6], [4, -25, 5, 8]]);
    blocks(g, steel, [[-6, -23, 12, 10], [-8, -24, 5, 4], [5, -24, 4, 4]]);
    blocks(g, frost, [[-4, -23, 9, 8], [-8, -24, 4, 2], [4, -24, 4, 2], [-3, -14, 6, 2]]);
    blocks(g, ivory, [[-3, -23, 5, 2], [-3, -21, 2, 4]]);
    blocks(g, scarlet, [[0, -22, 2, 8], [-2, -20, 6, 2]]);
    blocks(g, ink, [[-7, -13, 14, 2], [-7, -11, 4, 3], [4, -12, 3, 4]]);
    pixel(g, -1, -13, 3, 2, variant === 1 ? bronze : steel);

    blocks(g, ink, [[-6, -36, 12, 13], [-5, -38, 9, 3], [6, -34, 3, 8], [-7, -32, 3, 7]]);
    blocks(g, steel, [[-5, -36, 10, 11], [3, -34, 4, 8], [-3, -27, 7, 3]]);
    blocks(g, frost, [[-4, -36, 9, 4], [-4, -31, 5, 5], [4, -33, 3, 2], [-2, -37, 5, 2]]);
    blocks(g, ivory, [[-4, -36, 1, 8], [-3, -36, 5, 1], [0, -31, 1, 6]]);
    blocks(g, shadow, [[-3, -32, 10, 2], [1, -30, 2, 4], [4, -28, 1, 1], [5, -29, 1, 1]]);
    pixel(g, 5, -33, 2, 1, ivory);
    gun(g, weapon);
    // Mark the commander, escorts and support roles using shoulder insignia.
    const rank = ['#e9b46b', '#a8d1d2', '#c4a4b9'][variant];
    pixel(g, -8, -23, 3, 2, rank);
    pixel(g, -8, -20, variant === 0 ? 2 : 1, 1, rank);
    g.restore();
  }

  function knight(g, x, y, options = {}) {
    const clock = options.clock || 0;
    const frame = options.airborne ? 4 : options.moving ? Math.floor(clock * 10) % 4 : Math.floor(clock * 2) % 2 * 2;
    const type = weaponIndex(options.weapon);
    const variant = options.variant >= 3 ? 2 : options.variant ? 1 : 0;
    paint(g, 'knight:' + frame + ':' + type + ':' + variant, 'knight', x, y, options.dir < 0 ? -1 : 1,
      ctx => drawKnight(ctx, frame, type, variant));
  }

  function drawGoblin(g, frame, variant) {
    const step = [-2, 0, 2, 0][frame];
    const eyeShift = frame === 2 ? 1 : 0;
    blocks(g, ink, [[-10, -19, 17, 15], [-3, -23, 13, 9], [-1, -25, 8, 3], [8, -21, 5, 4]]);
    blocks(g, '#523448', [[-9, -18, 9, 13], [-10, -16, 7, 7], [-8, -7, 6, 2]]);
    blocks(g, '#a15854', [[-9, -16, 2, 6], [-8, -17, 6, 2], [-6, -15, 2, 6]]);
    pixel(g, -6, -12, 2, 2, bronze);
    blocks(g, '#52644b', [[-3, -16, 9, 8], [-1, -22, 10, 7], [-5, -20, 6, 2], [8, -19, 4, 2], [5, -17, 4, 3]]);
    blocks(g, '#a8a16b', [[2, -23, 6, 2], [1, -21, 3, 3], [-3, -20, 3, 1], [7, -18, 3, 1]]);
    pixel(g, 5, -20 + eyeShift, 3, 1, eye);
    pixel(g, 7, -15, 2, 2, ivory);
    line(g, 2, -11, 6, -7, 3, ink);
    line(g, 3, -10, 7, -7, 2, '#889662');
    line(g, -2, -6, -4 - step, -2, 4, ink);
    line(g, 3, -7, 2 + step, -2, 5, ink);
    pixel(g, step, -4, 4, 2, '#76835b');
    pixel(g, step, -2, 6, 2, ink);
    pixel(g, -8, -8, 2, 2, variant === 1 ? '#bc789a' : '#f2b66f');
  }

  function drawPig(g, frame, variant, charge) {
    const step = [-3, 1, 3, -1][frame];
    const height = frame % 2;
    for (const x of [-21, -8, 10, 18]) {
      const forward = x === -8 || x === 18;
      const foot = x + (forward ? step : -step);
      line(g, x, -11, foot, -3, 7, ink);
      line(g, x, -11, foot, -4, 5, forward ? '#a85673' : '#774157');
      pixel(g, foot - 3, -4, 8, 4, ink);
      pixel(g, foot - 2, -4, 5, 1, '#bb8792');
    }
    g.save();
    g.translate(0, height);
    const outerHide = variant === 1 ? '#824258' : '#97506d';
    blocks(g, ink, [[-28, -26, 47, 21], [-22, -33, 37, 25], [-17, -36, 25, 6], [11, -27, 23, 21], [24, -22, 17, 13]]);
    line(g, -24, -16, -35, -25, 4, ink);
    line(g, -24, -16, -35, -25, 2, outerHide);
    pixel(g, -37, -26, 3, 2, '#d08b9e');
    blocks(g, outerHide, [[-27, -25, 44, 16], [-21, -32, 34, 22], [-19, -11, 37, 5], [13, -25, 19, 18], [25, -21, 15, 11]]);
    blocks(g, '#ca7694', [[-24, -24, 37, 11], [-19, -30, 32, 9], [-15, -34, 20, 5], [15, -24, 14, 12], [26, -20, 13, 5]]);
    blocks(g, '#f4a8ba', [[-18, -29, 23, 3], [-21, -25, 17, 2], [-14, -33, 12, 2], [29, -22, 8, 3]]);
    for (let stripe = 0; stripe < 3; stripe++) {
      line(g, -19 + stripe * 7, -23, -15 + stripe * 7, -17, 1, '#aa5c79');
    }
    blocks(g, ink, [[15, -34, 6, 11], [20, -31, 4, 5], [28, -25, 4, 4]]);
    blocks(g, '#d381a0', [[16, -32, 3, 8], [19, -30, 3, 5]]);
    pixel(g, 18, -30, 2, 4, '#693b5a');
    blocks(g, '#274d46', [[9, -30, 8, 23], [7, -24, 13, 6], [3, -22, 7, 5], [1, -19, 7, 4], [4, -18, 5, 2]]);
    blocks(g, '#5e9f71', [[10, -29, 4, 18], [7, -22, 6, 3], [3, -20, 6, 2]]);
    pixel(g, 10, -28, 2, 7, '#a7bc8b');
    pixel(g, 29, -24, 2, 2, charge ? '#fff29f' : '#ff6274');
    blocks(g, '#70394b', [[34, -18, 2, 3], [38, -18, 1, 3], [28, -11, 8, 2]]);
    blocks(g, ink, [[24, -14, 7, 6], [26, -19, 5, 7], [31, -10, 7, 4]]);
    blocks(g, ivory, [[25, -13, 5, 4], [27, -18, 3, 7], [32, -10, 5, 2]]);
    pixel(g, 26, -11, 3, 2, bronze);
    g.restore();
  }

  function drawDemon(g, frame, variant, charge) {
    const wing = [-9, -4, 4, 12, 4, -4][frame];
    const middle = Math.floor(wing / 2);
    const membrane = variant === 1 ? '#885273' : '#6b506d';
    for (const d of [-1, 1]) {
      line(g, d * 6, -18, d * 16, -28 + middle, 5, ink);
      line(g, d * 16, -28 + middle, d * 31, -29 + wing, 5, ink);
      line(g, d * 6, -17, d * 31, -29 + wing, 4, membrane);
      for (let index = 0; index < 3; index++) {
        const spread = 12 + index * 6;
        const tip = -8 - index * 4 + middle;
        line(g, d * (spread + 2), -24 + middle, d * spread, tip, 4, ink);
        line(g, d * (spread + 2), -24 + middle, d * spread, tip + 2, 2, membrane);
        line(g, d * (spread - 4), tip - 6, d * spread, tip, 3, '#4b374f');
      }
      line(g, d * 10, -24, d * 26, -28 + wing, 1, '#a78193');
      line(g, d * 5, -30, d * 9, -39, 3, ink);
      line(g, d * 5, -31, d * 9, -38, 1, '#cab0a5');
      line(g, d * 5, -13, d * 7, -4, 4, ink);
      pixel(g, d * 7 - 1, -4, 3, 2, bronze);
    }
    line(g, -1, -10, -5, -3, 4, ink);
    line(g, -5, -3, -14, -2 - middle, 3, ink);
    line(g, -5, -3, -14, -2 - middle, 1, '#8e6281');
    blocks(g, ink, [[-7, -31, 15, 17], [-8, -25, 17, 9], [-4, -15, 9, 7]]);
    blocks(g, '#644967', [[-6, -29, 13, 11], [-5, -18, 11, 7]]);
    blocks(g, '#a47a93', [[-4, -29, 10, 3], [-6, -25, 4, 5], [-2, -19, 6, 2], [-1, -16, 5, 2]]);
    blocks(g, charge ? '#fff684' : '#fd757a', [[-2, -24, 3, 2], [4, -24, 3, 2]]);
    blocks(g, ivory, [[1, -19, 1, 3], [5, -19, 1, 3]]);
  }

  const skinColors = [
    ['#67423e', '#af755e', '#d99a77'],
    ['#442d34', '#754842', '#a16b53'],
    ['#8c665f', '#ca9b83', '#e7bf9c']
  ];

  function drawMercenary(g, frame, variant, forcedGear, role) {
    const [deep, skin, light] = skinColors[variant % 3];
    const sports = forcedGear === 'cap' || (forcedGear !== 'wrap' && variant % 2 === 0);
    const cloth = sports ? '#2959a1' : '#645469';
    const stripe = sports ? '#87b1d0' : '#a99083';
    const step = [-3, 0, 3, 0][frame];
    for (const side of [-1, 1]) {
      const x = side * 4;
      line(g, x, -12, x + side * step, -3, 6, ink);
      line(g, x, -12, x + side * step, -4, 4, cloth);
      if (sports) line(g, x + 1, -10, x + side * step + 1, -4, 1, stripe);
      pixel(g, x + side * step - 3, -3, 8, 3, ink);
      pixel(g, x + side * step + 1, -2, 3, 1, stripe);
    }
    blocks(g, ink, [[-9, -24, 18, 12], [-6, -34, 13, 12], [6, -31, 4, 6]]);
    blocks(g, cloth, [[-8, -23, 16, 10], [-6, -26, 12, 5], [-8, -15, 13, 3]]);
    blocks(g, stripe, [[-8, -22, 2, 7], [-5, -24, 3, 2], [2, -24, 3, 2]]);
    pixel(g, -7, -14, 11, 2, shadow);
    blocks(g, skin, [[-5, -32, 12, 9], [6, -29, 3, 3]]);
    blocks(g, deep, [[-5, -28, 4, 5], [0, -25, 6, 2]]);
    blocks(g, light, [[1, -31, 5, 2], [3, -27, 3, 1]]);
    pixel(g, 4, -30, 3, 1, ink);
    if (sports) {
      blocks(g, ink, [[-7, -35, 14, 4], [-4, -37, 9, 3], [4, -33, 10, 3]]);
      blocks(g, cloth, [[-6, -35, 12, 3], [-3, -36, 7, 2], [8, -32, 5, 1]]);
      pixel(g, -2, -36, 4, 1, stripe);
      pixel(g, 4, -35, 2, 2, '#d45e67');
      pixel(g, -1, -22, 1, 8, stripe);
    } else {
      blocks(g, ink, [[-8, -35, 16, 6], [-5, -38, 10, 4], [-9, -31, 5, 7]]);
      blocks(g, '#8e7c86', [[-7, -35, 13, 5], [-4, -37, 8, 3], [-8, -31, 3, 6]]);
      blocks(g, '#c5a898', [[-5, -36, 8, 1], [-7, -34, 8, 1], [-4, -32, 11, 1]]);
      blocks(g, '#6d5160', [[-8, -25, 3, 2], [-8, -23, 2, 3], [-6, -31, 7, 1]]);
      pixel(g, -4, -21, 3, 2, '#bd825e');
    }
    blocks(g, ink, [[1, -20, 16, 6], [16, -19, 8, 3], [11, -16, 3, 4]]);
    blocks(g, steel, [[3, -19, 13, 2], [17, -18, 5, 1]]);
    blocks(g, cloth, [[4, -17, 6, 3]]);
    blocks(g, light, [[11, -17, 3, 2], [1, -18, 3, 1]]);
    if (role === 'guard') {
      blocks(g, '#202d3a', [[-9, -23, 8, 11], [-8, -12, 8, 2]]);
      blocks(g, '#6d8393', [[-8, -22, 6, 8], [-7, -13, 5, 2]]);
      blocks(g, '#bac2a6', [[-7, -21, 4, 1], [-7, -19, 1, 5]]);
    } else if (role === 'sharpshooter') {
      blocks(g, ink, [[22, -19, 5, 3], [9, -22, 7, 3]]);
      blocks(g, '#a7bbbb', [[23, -18, 3, 1], [10, -22, 5, 1]]);
    } else if (role === 'raider') {
      blocks(g, '#ab5d52', [[-7, -24, 5, 2], [-9, -22, 3, 6], [-10, -18, 2, 4]]);
      pixel(g, -7, -24, 3, 1, '#eab27b');
    }
  }

  function drawTitan(g, frame, variant, boss, charge, role, stage) {
    const [lowBlue, blue, sheen, crest] = boss ? bossArmor[role] : ['#2d4d85', '#446bac', '#80aad0', '#a9cfdb'];
    const armAngle = [-1, 0, 1, 0][frame];
    for (const direction of [-1, 1]) {
      for (let arm = 0; arm < 5; arm++) {
        const height = -62 + arm * 9;
        const elbow = [25, 30, 34, 30, 24][arm];
        const rise = [-14, -10, -5, 0, 6][arm] + armAngle * (arm % 2 + 1);
        const reach = 38 + (arm % 3) * 5 + Number(boss) * 3;
        const wrist = height + rise;
        const joint = height + Math.round(rise / 2);
        line(g, direction * 11, height + 4, direction * elbow, joint, 8, ink);
        line(g, direction * elbow, joint, direction * reach, wrist, 7, ink);
        line(g, direction * 11, height + 4, direction * elbow, joint, 5, blue);
        line(g, direction * elbow, joint, direction * reach, wrist, 4, lowBlue);
        line(g, direction * (elbow + 1), joint - 2, direction * (reach - 3), wrist - 2, 1, sheen);
        pixel(g, direction * reach - 3, wrist - 3, 7, 7, ink);
        pixel(g, direction * reach - 2, wrist - 3, 5, 5, blue);
        pixel(g, direction * (reach + 2), wrist - 1, 2, 2, crest);
      }
    }
    const step = frame % 2 ? Math.sign(armAngle) : 0;
    for (const direction of [-1, 1]) {
      const knee = direction * (10 + step * 2);
      const boot = direction * (11 - step * 2);
      line(g, direction * 8, -27, knee, -13, 13, ink);
      line(g, knee, -13, boot, -4, 12, ink);
      line(g, direction * 8, -26, knee, -13, 10, lowBlue);
      line(g, knee, -13, boot, -4, 8, blue);
      blocks(g, sheen, [[knee - 3, -15, 5, 4], [boot - 3, -8, 2, 5]]);
      pixel(g, boot - 7, -5, 15, 5, ink);
      pixel(g, boot - 5, -4, 9, 2, lowBlue);
    }
    blocks(g, ink, [[-19, -60, 38, 22], [-16, -42, 32, 18], [-13, -65, 26, 15], [-10, -73, 21, 21]]);
    blocks(g, lowBlue, [[-17, -58, 34, 16], [-13, -44, 26, 18], [-11, -63, 23, 16], [-8, -71, 17, 17]]);
    blocks(g, blue, [[-14, -58, 28, 12], [-9, -49, 18, 19], [-7, -69, 15, 14], [-5, -70, 10, 4]]);
    blocks(g, sheen, [[-15, -57, 8, 2], [7, -58, 7, 3], [-6, -68, 11, 3], [-6, -64, 3, 4]]);
    blocks(g, '#20213b', [[-8, -64, 6, 3], [3, -64, 6, 3], [-5, -58, 11, 4], [-7, -52, 4, 1], [4, -52, 4, 1], [-13, -33, 26, 5]]);
    blocks(g, charge ? '#fff29f' : '#ffa47e', [[-6, -64, 4, 2], [4, -64, 4, 2]]);
    blocks(g, crest, [[-4, -57, 2, 3], [3, -57, 2, 3], [-7, -34, 13, 2]]);
    for (let rib = 0; rib < 3; rib++) {
      const y = -49 + rib * 4;
      pixel(g, -12 + rib, y, 9, 2, sheen);
      pixel(g, 4, y, 9 - rib, 2, sheen);
    }
    const cores = ['#e9818a', '#f094c5', '#ffc580'];
    blocks(g, ink, [[-4, -51, 8, 11], [-2, -53, 4, 15]]);
    blocks(g, cores[variant], [[-3, -49, 6, 7], [-1, -51, 2, 11]]);
    pixel(g, -1, -48, 2, 4, ivory);
    if (boss) {
      blocks(g, ink, [[-14, -75, 28, 7], [-15, -84, 5, 11], [-5, -85, 10, 12], [10, -84, 5, 11]]);
      blocks(g, '#ad6c54', [[-13, -74, 26, 4], [-14, -82, 3, 9], [-4, -84, 8, 10], [11, -82, 3, 9]]);
      blocks(g, crest, [[-13, -74, 26, 1], [-3, -82, 6, 2], [-1, -80, 2, 6]]);
      pixel(g, -2, -77, 4, 3, cores[variant]);
      line(g, -17, -52, -7, -48, 2, crest);
      line(g, 17, -52, 7, -48, 2, crest);
      blocks(g, cores[variant], [[-17, -55, 3, 3], [15, -55, 3, 3]]);
      if (stage === 2) {
        blocks(g, crest, [[-7, -54, 2, 3], [5, -54, 2, 3], [-9, -42, 2, 2], [7, -42, 2, 2]]);
        pixel(g, -1, -51, 2, 13, '#ffe4aa');
      }
    }
  }

  function tell(g, entity) {
    const info = threat[entity.kind];
    if (!info || (entity.attackPhase !== 'warning' && entity.attackPhase !== 'charge')) return;
    const [rise, fallback] = info;
    const shape = entity.kind === 'boss' ? bossThreat[entity.role] || fallback
      : entity.role === 'raider' ? 'dash' : fallback;
    const x = Math.round(entity.x);
    const y = Math.max(43, Math.round(entity.y) - rise - 9);
    const dir = entity.dir > 0 ? 1 : -1;
    const firing = entity.attackPhase === 'charge';
    const hot = firing ? '#ff8b67' : '#ffd78c';
    const amount = Math.max(0, Math.min(1, Number(entity.charge) || 0));
    const width = entity.kind === 'boss' ? 22 : 14;
    pixel(g, x - Math.floor(width / 2) - 1, y + 9, width + 2, 4, ink);
    pixel(g, x - Math.floor(width / 2), y + 10, width, 2, '#75505a');
    pixel(g, x - Math.floor(width / 2), y + 10, firing ? width : Math.max(2, Math.ceil(amount * width)), 2, hot);
    pixel(g, x - 6, y - 2, 13, 11, ink);
    if (shape === 'dash') {
      for (const shift of [-3, 1]) {
        line(g, x + dir * shift, y, x + dir * (shift + 3), y + 3, 1, hot);
        line(g, x + dir * (shift + 3), y + 3, x + dir * shift, y + 6, 1, hot);
      }
    } else if (shape === 'orb') {
      blocks(g, hot, [[x - 1, y, 3, 7], [x - 3, y + 2, 7, 3]]);
      pixel(g, x, y + 3, 1, 1, ivory);
    } else if (shape === 'lanes') {
      blocks(g, hot, [[x - 4, y + 1, 9, 1], [x - 3, y + 3, 7, 1], [x - 4, y + 5, 9, 1]]);
    } else if (shape === 'wave') {
      line(g, x - 4, y + 6, x, y, 1, hot);
      line(g, x, y, x + 4, y + 6, 1, hot);
      pixel(g, x, y + 4, 1, 2, ivory);
    } else {
      blocks(g, hot, [[x - 4, y + 3, 9, 1], [x, y, 1, 7], [x - 2, y + 1, 5, 1], [x - 2, y + 5, 5, 1]]);
      pixel(g, x, y + 3, 1, 1, ivory);
    }
  }

  function enemy(g, entity, clock = 0) {
    const { x, y, kind } = entity;
    const variant = identity(entity.variant, 6);
    const charge = Number(entity.attackPhase === 'warning' || entity.attackPhase === 'charge' || entity.charge > 0.6);
    const struck = entity.flash > 0.04;
    const direction = entity.dir > 0 ? 1 : -1;
    const phase = clock + identity(entity.animationOffset ?? entity.variant, 7) * 0.07;
    const frame = Math.floor(phase * (charge ? 15 : 8)) % (kind === 'demon' ? 6 : 4);
    const gear = entity.gear === 'wrap' || entity.gear === 'cap' ? entity.gear : 'standard';
    const look = kind === 'merc' ? variant : variant % 3;
    const role = kind === 'boss' ? (Object.prototype.hasOwnProperty.call(bossArmor, entity.role) ? entity.role : 'fan')
      : kind === 'merc' && ['guard', 'sharpshooter', 'raider'].includes(entity.role) ? entity.role : '';
    const stage = kind === 'boss' && entity.stage === 2 ? 2 : 1;
    const key = 'enemy:' + kind + ':' + frame + ':' + look + ':' + charge + ':' + gear + ':' + role + ':' + stage + ':' + struck;
    paint(g, key, kind, x, y, direction, (ctx, half, top, bottom) => {
      if (kind === 'titan' || kind === 'boss') drawTitan(ctx, frame, variant % 3, kind === 'boss', charge, role, stage);
      else if (kind === 'pig') drawPig(ctx, frame, variant % 3, charge);
      else if (kind === 'demon') drawDemon(ctx, frame, variant % 3, charge);
      else if (kind === 'goblin') drawGoblin(ctx, frame, variant % 3);
      else drawMercenary(ctx, frame, variant, gear, role);
      if (struck) {
        ctx.globalCompositeOperation = 'source-atop';
        pixel(ctx, -half, -top, half * 2, top + bottom, 'rgba(255,215,173,0.44)');
        ctx.globalCompositeOperation = 'source-over';
      }
    });
    tell(g, entity);
  }

  function collectible(g, x, y, clock = 0) {
    const px = Math.round(x);
    const py = Math.round(y + Math.sin(clock * 6 + x) * 2);
    const width = [9, 7, 4, 7][Math.floor((clock * 8 + x / 11) % 4)] || 7;
    const left = px - Math.floor(width / 2);
    pixel(g, left, py - 4, width, 9, '#4d3025');
    pixel(g, left + 1, py - 5, width - 2, 11, '#8b552c');
    pixel(g, left + 1, py - 3, width - 2, 7, '#ecab50');
    pixel(g, px, py - 3, 1, 6, '#fff0a5');
    if (width > 5) pixel(g, px - 2, py - 1, 4, 2, '#ffd782');
  }

  function shield(g, x, feetY, secondsLeft, clock = 0) {
    const px = Math.round(x);
    const py = Math.round(feetY) - 18;
    const outline = [[-12, -22], [12, -22], [22, -12], [25, 0], [20, 13], [11, 23], [-11, 23], [-20, 13], [-25, 0], [-22, -12]];
    const nearEnd = secondsLeft < 1;
    const edge = nearEnd ? '#e5c193' : '#8fd5d7';
    for (let i = 0; i < outline.length; i++) {
      const [x0, y0] = outline[i];
      const [x1, y1] = outline[(i + 1) % outline.length];
      line(g, px + x0, py + y0, px + x1, py + y1, 2, '#263b4b');
      if (i % 3 === 0 || !nearEnd) line(g, px + x0, py + y0, px + x1, py + y1, 1, edge);
    }
    const [ax, ay] = outline[Math.floor(clock * 10) % outline.length];
    pixel(g, px + ax - 1, py + ay - 1, 3, 3, ivory);
  }

  function flag(g, x, y, progress = 1) {
    const top = -Math.round(68 * Math.max(0, Math.min(1, progress)));
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.beginPath();
    g.rect(-23, -73, 46, 75);
    g.clip();
    blocks(g, ink, [[-2, top - 4, 5, -top + 6], [-22, top + 5, 44, 5]]);
    blocks(g, bronze, [[-1, top - 3, 2, -top + 4], [-21, top + 6, 42, 2]]);
    blocks(g, ivory, [[-1, top - 3, 1, 4], [-19, top + 6, 38, 1]]);
    blocks(g, '#482033', [[-18, top + 8, 36, 31], [-15, top + 36, 30, 5], [-10, top + 40, 20, 3], [-4, top + 42, 8, 2]]);
    blocks(g, rust, [[-17, top + 9, 34, 29], [-13, top + 37, 26, 3], [-8, top + 40, 16, 2]]);
    blocks(g, scarlet, [[-15, top + 10, 5, 27], [-7, top + 10, 14, 1], [12, top + 10, 3, 26]]);
    blocks(g, bronze, [[-17, top + 10, 1, 28], [16, top + 10, 1, 28], [-13, top + 38, 26, 1], [-7, top + 41, 14, 1]]);
    // Interlock the Chi with the stem of the Rho so the emblem is font-independent.
    line(g, -7, top + 17, 7, top + 32, 2, bronze);
    line(g, -7, top + 32, 7, top + 17, 2, ivory);
    blocks(g, ivory, [[0, top + 12, 2, 23], [2, top + 12, 5, 2], [7, top + 14, 2, 5], [2, top + 19, 5, 2]]);
    g.restore();
  }

  return { knight, enemy, flag, collectible, shield };
})();
