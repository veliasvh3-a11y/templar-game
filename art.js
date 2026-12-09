/* Original pixel sprites, baked at twice the logical resolution on demand. */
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
  const density = 2;
  const atlas = new Map();
  const maxAtlasPixels = 6 * 1024 * 1024;
  let atlasPixels = 0;
  const footprints = {
    knight: [35, 47, 4], merc: [33, 49, 4], goblin: [19, 30, 4],
    pig: [46, 43, 4], demon: [39, 52, 8], titan: [61, 96, 5], boss: [63, 96, 5],
    bishop: [25, 49, 4], seraph: [56, 49, 40],
    wizard: [30, 65, 4], dragon: [159, 97, 60], michael: [76, 80, 60]
  };
  const bossArmor = {
    fan: ['#3d437f', '#584e9f', '#9996d4', '#f0ce84'],
    charge: ['#593648', '#8e4858', '#d4857a', '#f0b879'],
    siege: ['#3a4850', '#4b6a66', '#8fb39a', '#dfcd83'],
    lanes: ['#4c3b64', '#79589a', '#b69cce', '#f2bbd4'],
    beam: ['#4e375c', '#834f72', '#d086ad', '#f8bf99']
  };
  const threat = {
    merc: [46, 'aim'], pig: [43, 'dash'], demon: [47, 'orb'],
    titan: [90, 'wave'], boss: [98, 'wave']
  };
  const bossThreat = { fan: 'wave', charge: 'dash', siege: 'orb', lanes: 'lanes', beam: 'aim' };
  const armedSheets = ['rifle', 'machine', 'rocket', 'flame'];
  const armedHeights = [38, 35, 37, 37];

  function sheet(g, key, pose, x, y, height, direction = 1, width, motion) {
    return window.TemplarSprites?.draw(g, key, pose, x, y, height, direction, width, motion);
  }

  function pixel(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function blocks(g, color, rectangles) {
    g.fillStyle = color;
    for (const [x, y, w, h] of rectangles) g.fillRect(x, y, w, h);
  }

  function line(g, x, y, endX, endY, width, color) {
    const distance = Math.max(Math.abs(endX - x), Math.abs(endY - y));
    const steps = Math.max(1, Math.ceil(distance * density));
    const offset = Math.floor(width / 2);
    g.fillStyle = color;
    for (let i = 0; i <= steps; i++) {
      const px = Math.round((x + (endX - x) * i / steps) * density) / density - offset;
      const py = Math.round((y + (endY - y) * i / steps) * density) / density - offset;
      g.fillRect(px, py, width, width);
    }
  }

  function shadeSprite(g, half, top, bottom) {
    const length = top + bottom;
    const wash = g.createLinearGradient(-half * .22, -top, half * .34, bottom);
    wash.addColorStop(0, '#fff0d933');
    wash.addColorStop(.42, '#b6d5f713');
    wash.addColorStop(.66, '#17192500');
    wash.addColorStop(1, '#1013274d');
    g.save();
    g.globalCompositeOperation = 'source-atop';
    pixel(g, -half, -top, half * 2, length, wash);
    g.restore();
  }

  function paint(g, key, kind, x, y, direction, draw) {
    const [half, top, bottom] = footprints[kind] || footprints.merc;
    const width = half * 2;
    const height = top + bottom;
    let sprite = atlas.get(key);
    if (sprite) {
      // Keep frames visible in the current fight warm, even after cycling cities.
      atlas.delete(key);
    } else {
      sprite = document.createElement('canvas');
      sprite.width = width * density;
      sprite.height = height * density;
      const frame = sprite.getContext('2d');
      frame.setTransform(density, 0, 0, density, half * density, top * density);
      draw(frame, half, top, bottom);
      shadeSprite(frame, half, top, bottom);
      atlasPixels += sprite.width * sprite.height;
      while (atlasPixels > maxAtlasPixels && atlas.size) {
        const [oldKey, old] = atlas.entries().next().value;
        atlas.delete(oldKey);
        atlasPixels -= old.width * old.height;
        old.width = 0;
      }
    }
    atlas.set(key, sprite);
    const px = Math.round(x * density) / density;
    const py = Math.round(y * density) / density;
    if (direction === 1) {
      g.drawImage(sprite, px - half, py - top, width, height);
    } else {
      g.save();
      g.translate(px, py);
      g.scale(-1, 1);
      g.drawImage(sprite, -half, -top, width, height);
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

  function gun(g, type, firing) {
    g.save();
    if (firing) g.translate(type === 2 ? -3 : -1, 0);
    if (type === 2) {
      // Shoulder tube, oversized bore and gold hazard bands.
      blocks(g, ink, [[-7, -25, 32, 11], [-8, -24, 4, 8], [22, -27, 8, 14], [6, -15, 5, 6]]);
      blocks(g, '#697757', [[-5, -24, 29, 9], [22, -26, 7, 12], [7, -15, 3, 5]]);
      blocks(g, '#a3a87b', [[-4, -24, 23, 3], [23, -25, 3, 9], [3, -20, 15, 1]]);
      blocks(g, '#eabe70', [[-4, -23, 2, 6], [18, -23, 2, 7], [24, -23, 2, 6]]);
      blocks(g, '#343736', [[26, -23, 3, 7], [-6, -18, 27, 2]]);
      pixel(g, 27, -21, 2, 3, '#0f171b');
      blocks(g, '#eef0a5', [[-2.5, -24, 19.5, .5], [22.5, -26, 5, .5], [25.5, -24, .5, 6]]);
      blocks(g, '#353d38', [[.5, -21, 1, 2.5], [6.5, -21, 1, 2.5], [12.5, -21, 1, 2.5]]);
      blocks(g, '#253b42', [[-7, -25, 4, 1], [4, -26, 5, 1.5], [4, -27, 4, 1], [21, -22, 1, 5.5]]);
      blocks(g, '#d6c499', [[4.5, -27, 3, .5], [-2.5, -18.5, 5, .5], [13.5, -18.5, 3, .5]]);
      blocks(g, '#a35f48', [[4, -20.5, 1, 1], [5.5, -20.5, 1, 1], [7, -20.5, 1, 1]]);
      pixel(g, 26.5, -22.5, 2.5, .5, '#a0a494');
    } else if (type === 3) {
      // Twin pressure cylinders feed a glowing forked nozzle.
      blocks(g, ink, [[-15, -29, 9, 20], [-19, -26, 5, 15], [2, -22, 21, 8], [21, -22, 8, 7]]);
      blocks(g, '#326d72', [[-14, -28, 6, 17], [-18, -25, 3, 12], [3, -21, 13, 6]]);
      blocks(g, '#91d4ce', [[-13, -27, 2, 12], [-17, -24, 1, 9], [5, -21, 8, 2]]);
      blocks(g, bronze, [[-14, -24, 6, 2], [-14, -15, 6, 2], [15, -21, 3, 5]]);
      line(g, -10, -12, -1, -8, 3, ink);
      line(g, -1, -8, 8, -14, 3, ink);
      line(g, -10, -12, -1, -8, 1, '#82afab');
      line(g, -1, -8, 8, -14, 1, '#82afab');
      blocks(g, steel, [[17, -20, 6, 4], [23, -21, 5, 2], [23, -18, 5, 2]]);
      blocks(g, '#17303a', [[-15, -29, 2, 2], [-18, -27, 2, 2], [18, -19, 2, 3], [21, -19, 1, 3]]);
      blocks(g, '#cf9a64', [[-12.5, -25, 4, .75], [-12.5, -17.5, 4, .75], [19, -20.5, .75, 4], [22, -20.5, .75, 3.5]]);
      pixel(g, 26, -19, 3, 1.5, firing ? '#fff2ad' : '#ec8d52');
      pixel(g, 27, -18.5, 1.5, .5, firing ? '#fff9e0' : '#ffd392');
      blocks(g, '#e1faf0', [[-13, -27.5, .5, 11], [-17, -24.5, .5, 8], [5, -20.5, 7, .5], [23.5, -20.5, 4, .5]]);
      blocks(g, '#153d48', [[-10, -27, 1, 2], [-10, -21.5, 1, 5], [12, -18.5, 2, 1]]);
      blocks(g, '#245058', [[-14, -29, 1.5, 3], [-16, -25, 1.5, 2], [-10.5, -14, 2, 3], [8, -20, 2, 3.5]]);
      blocks(g, '#e9c186', [[-13.5, -29, 1, .5], [-15.5, -25, 1, .5], [13, -20, 2.5, .5]]);
      line(g, -12.5, -13.5, -2.5, -9.5, .5, '#d1ded0');
      pixel(g, 15.5, -19.5, 1, .5, '#ffeab6');
    } else if (type === 1) {
      // Ribbed wide barrel, carry handle and hanging brass belt.
      blocks(g, ink, [[-4, -23, 21, 9], [3, -26, 10, 4], [14, -22, 17, 7], [5, -15, 9, 7]]);
      blocks(g, '#516e83', [[-2, -22, 17, 6], [15, -21, 14, 5], [6, -15, 7, 5]]);
      blocks(g, '#8eacc0', [[0, -21, 12, 2], [3, -25, 8, 1], [16, -21, 10, 1], [27, -20, 2, 4]]);
      blocks(g, '#2b414e', [[17, -20, 2, 4], [21, -20, 2, 4], [25, -20, 1, 4]]);
      for (let i = 0; i < 4; i++) {
        const y = -14 + i;
        pixel(g, 6 + i, y, 4, 1, i % 2 ? '#f0d28b' : '#a66f42');
        pixel(g, 7 + i, y, .5, 1, '#ffe2a5');
      }
      blocks(g, '#d6e5df', [[3.5, -25, 7.5, .5], [15.5, -21, 12.5, .5], [11, -21, 2, .5]]);
      blocks(g, '#263c50', [[-.5, -19.5, 4, .5], [7, -19.5, 5, .5], [19, -17.5, 1.5, .5]]);
      blocks(g, '#263742', [[-4.5, -23.5, 3, 5.5], [4, -22.5, 1, 1.5], [12.5, -23.5, 2, 2], [25.5, -16.5, 2.5, 1]]);
      blocks(g, '#d49b6a', [[-.5, -18.5, 3.5, .5], [9, -18.5, 4, .5], [12.5, -22.5, 1, .5]]);
      pixel(g, 26.5, -16.5, .5, 1.5, '#c1e0e0');
    } else {
      // Carbine with fine barrel, pale receiver and a separate magazine.
      blocks(g, ink, [[-3, -22, 17, 8], [12, -20, 13, 4], [7, -15, 6, 7], [3, -24, 6, 2]]);
      blocks(g, steel, [[-2, -21, 15, 6], [14, -19, 9, 2], [8, -15, 4, 5]]);
      blocks(g, frost, [[1, -21, 8, 2], [3, -23, 5, 1], [11, -20, 4, 1]]);
      blocks(g, '#a74946', [[-2, -20, 3, 4], [10, -17, 2, 1]]);
      pixel(g, 23, -19, 1, 1, ivory);
      blocks(g, '#fcefda', [[.5, -21, 8.5, .5], [3.5, -23.5, 3.5, .5], [14.5, -19.5, 8.5, .5]]);
      blocks(g, '#324252', [[1, -18, 8, .5], [8.5, -13.5, 2, .5], [8.5, -12, 2, .5]]);
      blocks(g, '#2b3c52', [[-6, -20.5, 4.5, 3.5], [-6.5, -20.5, 1, 3], [10, -22.5, 2.5, 1.5], [16, -19, 1.5, 2.5]]);
      blocks(g, '#b8ccce', [[-5.5, -20.5, 3, .5], [10, -22.5, 2, .5], [16, -19.5, .5, 3]]);
      blocks(g, '#8496a3', [[8, -14, .5, 3.5], [10.5, -13.5, .5, 3]]);
      pixel(g, 11.5, -19.5, 1, .5, '#dca469');
    }
    blocks(g, ink, [[10, -15, 5, 4], [1, -16, 5, 4]]);
    blocks(g, frost, [[11, -15, 3, 2], [2, -16, 3, 2]]);
    g.restore();
  }

  const knightKits = [
    { plate: '#85959f', face: '#d8e1de', light: '#fff2db', dark: '#425566', cloth: '#8b233d', fold: '#cb4755', lining: '#49283d', rank: '#f1c778', visor: '#70bac6' },
    { plate: '#718e9d', face: '#bdd3db', light: '#e4f9ef', dark: '#36586c', cloth: '#224960', fold: '#427a92', lining: '#213142', rank: '#96e0d2', visor: '#8be1dc' },
    { plate: '#918679', face: '#c4b8a4', light: '#f4ddba', dark: '#584f58', cloth: '#694031', fold: '#a66b42', lining: '#302833', rank: '#ffc28a', visor: '#f6c982' },
    { plate: '#747485', face: '#a9b5be', light: '#e6d9d3', dark: '#484657', cloth: '#52314f', fold: '#855272', lining: '#30263d', rank: '#e0b5c6', visor: '#acadfa' }
  ];

  // Each pair describes one boot's offset and lift; the body follows the planted foot.
  const knightWalk = [
    [-5, 0, 5, 0, 0], [-4, 0, 3, 0, .5], [-2, 0, 1, 0, 1],
    [1, 3, -2, 0, .5], [5, 0, -5, 0, 0], [3, 0, -4, 0, .5],
    [1, 0, -2, 0, 1], [-2, 0, 1, 3, .5]
  ];
  const knightIdle = [[-3, 0, 4, 0, 0], [-3, 0, 4, 0, -.5]];
  const knightAir = [[-7, 7, 5, 3, -.5], [-5, 3, 6, 6, 0]];

  function armorLeg(g, hip, boot, lift, kit, front) {
    const knee = Math.round((hip * .43 + boot * .57) * 2) / 2 + (front ? 1 : -.5);
    const heel = -2 - lift;
    const kneeY = -7 - lift * .39;
    line(g, hip, -13, knee, kneeY, 7, ink);
    line(g, knee, kneeY, boot, heel, 6, ink);
    line(g, hip, -12.5, knee, kneeY, 4.5, front ? kit.plate : kit.dark);
    line(g, knee, kneeY, boot, heel - .5, 3.5, front ? kit.dark : shadow);
    solidShape(g, front ? kit.face : kit.plate, [[knee - 2, kneeY - 2.5], [knee + 2.5, kneeY - 2], [knee + 2.5, kneeY], [knee, kneeY + 1.5], [knee - 2, kneeY + .5]]);
    line(g, hip - 1.5, -12, knee - .5, kneeY - 2, .5, front ? kit.light : kit.plate);
    line(g, knee - .5, kneeY + 1.5, boot - 1, heel - .5, .5, front ? kit.plate : kit.dark);
    blocks(g, ink, [[boot - 2.5, heel - 1.5, 6.5, 3.5], [boot + 1.5, heel - .5, 4, 2.5]]);
    blocks(g, front ? kit.dark : shadow, [[boot - 1.5, heel - 1, 4, 2], [boot + 1, heel, 3.5, 1]]);
    pixel(g, boot + .5, heel - .5, 3.5, .5, front ? kit.face : kit.plate);
    pixel(g, boot - 1, heel + 1.5, 4.5, .5, '#464455');
  }

  function knightCloth(g, bootTravel, airborne, kit) {
    const tip = airborne ? -23 : -15 - Math.round(bootTravel * .55);
    const base = airborne ? -18 + Math.round(bootTravel * .28) : -4 - Math.round(bootTravel * .35);
    solidShape(g, ink, [[-7, -28], [-11, -25], [-13, -17], [tip - 1, base - 4], [tip - 1, base], [tip + 3, base + 2], [-11, base], [-7, -12], [-5, -21]]);
    solidShape(g, kit.lining, [[-8, -26], [-12, -18], [tip, base - 4], [tip, base], [tip + 3, base + 1], [-10, base - 1], [-7, -12]]);
    solidShape(g, kit.cloth, [[-8, -25], [-11, -19], [tip + 1, base - 4], [tip + 1, base - .5], [tip + 4, base], [-11, base - 2], [-8, -13]]);
    line(g, -10.5, -21.5, tip + 1, base - 3, .75, kit.fold);
    line(g, -11.5, -14.5, tip + 3, base - .5, .5, kit.rank);
    line(g, tip + 1, base, tip + 4, base + .5, .5, kit.fold);
  }

  function knightHelmet(g, kit, variant, blink) {
    solidShape(g, ink, [[-8, -29], [-8, -35], [-5, -39], [-1, -40], [4, -39], [7, -36], [8, -34], [9, -30], [7, -25], [2, -24], [-6, -25]]);
    solidShape(g, kit.dark, [[-7, -34], [-4, -38], [2, -39], [6, -37], [7, -34], [8, -30], [6, -26], [1, -25], [-5, -26], [-6, -30]]);
    solidShape(g, kit.plate, [[-6, -35], [-4, -37], [2, -38], [5, -37], [6.5, -34], [6.5, -27.5], [4, -26.5], [0, -27.5], [-5, -29]]);
    solidShape(g, kit.face, [[-5.5, -35], [-3.5, -37], [2, -37.5], [5, -36.5], [5.5, -34], [-3.5, -33.5], [-4, -30], [-5.5, -30]]);
    solidShape(g, kit.face, [[-3.5, -31.5], [0, -30.5], [1.5, -28], [5.5, -28.5], [5.5, -27.5], [2, -26.5], [-3.5, -27.5]]);
    solidShape(g, '#20242d', [[-5, -33], [5, -33.5], [8, -32], [7, -30.5], [1, -30], [-4, -31]]);
    line(g, -4, -32.5, 4, -33, .5, kit.light);
    line(g, -3.5, -31.5, 4.8, -31.5, .5, blink ? '#6d7575' : kit.visor);
    pixel(g, 6, -31.75, 1.5, .75, blink ? kit.plate : kit.light);
    line(g, -3.5, -37, 1, -38, .5, kit.light);
    blocks(g, '#38505d', [[-2.5, -28.5, .5, 1.5], [-1, -28.25, .5, 1.5], [.5, -28, .5, 1.5]]);
    blocks(g, kit.light, [[-6, -33.5, .5, 3], [3.5, -35.5, 1.75, .5], [3.5, -27.5, 2, .5], [-1, -26.5, 1, .5]]);
    blocks(g, kit.rank, [[-6.5, -35.5, 1, .5], [-5.5, -27.5, 1, .5]]);
    if (variant === 0) {
      solidShape(g, '#63263b', [[-3, -38.5], [-5, -41], [-8, -42.5], [-8, -44], [-5, -44], [-2, -42], [0, -39]]);
      line(g, -7, -43.5, -2, -41, 1, '#e58a74');
      pixel(g, -1.5, -39.5, 2.5, .5, kit.rank);
    } else if (variant === 3) {
      blocks(g, kit.rank, [[-7, -30.5, 1, 2], [-7, -28.5, 2, .5]]);
    }
  }

  function drawKnight(g, pose, weapon, variant, firing, airborne, blinking) {
    const kit = knightKits[variant];
    const [rear, rearLift, lead, leadLift, bob] = pose;
    const stride = Math.max(Math.abs(rear), Math.abs(lead));
    const torsoShift = firing && weapon === 2 ? -.5 : 0;
    knightCloth(g, stride, airborne, kit);
    armorLeg(g, -3.5, rear, rearLift, kit, false);
    armorLeg(g, 3, lead, leadLift, kit, true);
    g.save();
    g.translate(torsoShift, bob);
    // Dark quilt beneath overlapping plates, a separate utility belt, and split faulds.
    solidShape(g, ink, [[-10,-24],[-6,-28],[4,-27],[9,-25],[11,-19],[8,-13],[7,-9],[-8,-9],[-10,-14],[-11,-20]]);
    solidShape(g, kit.dark, [[-8,-24],[-4,-26],[4,-25],[8,-24],[9,-20],[7,-14],[5,-11],[-6,-11],[-8,-14]]);
    solidShape(g, kit.plate, [[-7,-23],[-4,-25],[4,-25],[7,-23],[7,-17],[4,-14],[-5,-14],[-7,-16]]);
    solidShape(g, kit.face, [[-6,-23],[-3,-24.5],[3,-24.5],[5,-23],[5,-19.5],[2,-17],[-4,-17],[-6,-19]]);
    solidShape(g, kit.plate, [[-6,-17],[-3,-16.5],[4,-17],[5,-16.5],[3,-15],[-5,-15]]);
    line(g, -5.5, -23.5, 3, -24.5, .5, kit.light);
    line(g, -4.5, -15.75, 3.5, -16.25, .5, kit.face);
    blocks(g, '#291e31', [[-7,-13.5,14,2],[-8,-11.5,3.5,2], [4,-12,3,2.5]]);
    blocks(g, kit.plate, [[-6.5,-13,4,.5],[1.5,-13,4,.5],[-5.5,-11,2.75,.75],[3.5,-11,2.5,.75]]);
    blocks(g, kit.rank, [[-1.5,-13.75,2.5,2],[-6.5,-24,1,1]]);
    pixel(g, -1, -13.1, 1.5, .5, kit.dark);
    blocks(g, '#7b283f', [[-1,-23,1.75,6],[-3,-21,5.75,1.5]]);
    blocks(g, '#ef8171', [[-.5,-22.75,.5,5],[-2.5,-20.75,5,.5]]);
    // Stacked pauldrons and forearm vambraces leave clear separation from the weapon.
    solidShape(g, ink, [[-12,-23],[-10,-26],[-6,-27],[-3,-25],[-3,-22],[-7,-20],[-11,-20]]);
    solidShape(g, kit.face, [[-11,-23],[-9,-25.5],[-6,-26],[-4,-24.5],[-4.5,-23],[-8,-21],[-10,-21]]);
    solidShape(g, kit.dark, [[-11,-23],[-8,-23],[-6,-24],[-4.5,-23],[-7.5,-21],[-10,-21]]);
    line(g, -10, -24.5, -6.5, -25.5, .5, kit.light);
    blocks(g, kit.rank, [[-9.75,-23.5,2,.75],[-9.5,-22,variant === 0 ? 2 : 1,.5]]);
    line(g, -7.5,-20,-2.5,-17, 4, ink);
    line(g, -7.5,-20,-2.5,-17, 2.5, kit.plate);
    line(g, -5,-19,-2,-17, .5, kit.face);
    solidShape(g, ink, [[4,-25], [7,-26], [11,-24], [11,-21], [8,-19], [5,-21]]);
    solidShape(g, kit.face, [[5,-24], [7,-25], [10,-23.5], [10,-22], [8,-21], [6,-21.5]]);
    knightHelmet(g, kit, variant, blinking);
    gun(g, weapon, firing);
    g.restore();
  }

  function knight(g, x, y, options = {}) {
    const clock = Math.max(0, options.clock || 0);
    const movement = options.airborne ? 'air' : options.moving ? 'walk' : 'idle';
    const frames = options.airborne ? knightAir : options.moving ? knightWalk : knightIdle;
    const phase = options.reducedMotion ? 0 : Math.floor(clock * (options.airborne ? 5 : options.moving ? 13 : 2));
    const frame = phase % frames.length;
    const type = weaponIndex(options.weapon);
    const variant = Number.isFinite(options.variant) ? Math.min(3, Math.max(0, Math.trunc(options.variant))) : 0;
    const firing = Boolean(options.firing);
    const blinking = movement === 'idle' && !options.reducedMotion && clock % 3.8 > 3.55;
    const dir = options.dir < 0 ? -1 : 1;
    const pose = frames[frame];
    const motion = options.reducedMotion ? undefined : knightMotion(clock, movement, options, type);
    if (sheet(g, armedSheets[type], armPose(type, options), x, y, armedHeights[type], dir, undefined, motion)) return;
    paint(g, 'knight:' + movement + ':' + frame + ':' + type + ':' + variant + ':' + firing + ':' + blinking, 'knight',
      x, y, dir, ctx => drawKnight(ctx, pose, type, variant, firing, options.airborne, blinking));
    if (firing) {
      const px = Math.round(x) + dir * [23, 28, 28, 27][type];
      const py = Math.round(y + pose[4]) + (type === 2 ? -20 : -18);
      const flare = options.reducedMotion ? 0 : Math.floor(clock * 33) % 3;
      if (type === 3) {
        const tip = 10 + flare * 2;
        solidShape(g, '#d94839a8', [[px, py - 1], [px + dir * 4, py - 5], [px + dir * 8, py - 2],
          [px + dir * tip, py - 4], [px + dir * (tip - 2), py + 4], [px + dir * 4, py + 3]]);
        line(g, px, py, px + dir * (tip - 4), py - 1, 2, '#ffc364');
        line(g, px, py, px + dir * 3, py, 1, '#fff4cf');
        pixel(g, px + dir * (tip + 2), py - 5 - flare, .75, .75, '#ef9d59');
      } else {
        const size = [4, 6, 8][type] + flare;
        solidShape(g, '#d67746a6', [[px - dir, py], [px + dir * 2, py - (type === 2 ? 5 : 3)],
          [px + dir * 3, py - 1], [px + dir * size, py], [px + dir * 3, py + 1], [px + dir * 2, py + 3]]);
        line(g, px, py, px + dir * Math.max(2, size - 2), py, 1, '#ffe4a1');
        pixel(g, px + dir, py - .5, 1.5, 1.5, '#fff7df');
        if (type === 1) pixel(g, px - dir * (11 + flare), py - 5 - flare, 1.5, .75, '#ce9057');
        if (type === 2) line(g, px + dir * 2, py - 4, px + dir * 2, py + 4, 1, '#ffdc85');
      }
    }
  }

  function knightMotion(clock, movement, { recoil = 0, landing = 0, verticalSpeed = 0 }, weapon) {
    const breath = Math.sin(clock * 5);
    const kick = recoil * [1.8, 1.15, 3.2, .65][weapon];
    if (movement === 'air') {
      const stretch = Math.max(-1, Math.min(1, verticalSpeed / 350));
      return { sway: .75 - kick, tilt: -.04 - stretch * .08, squash: stretch * .035 };
    }
    if (movement === 'walk') {
      const hips = Math.sin(clock * 33);
      return { sway: .75 + hips * .65 - kick, tilt: -.045,
        squash: .013 + Math.cos(clock * 66) * .028 + landing * .075, stride: hips * 3.15 };
    }
    return { sway: breath * .65 - kick, tilt: landing * -.055,
      squash: breath * .027 + landing * .1 + recoil * .018 };
  }

  function armPose(type, { airborne, firing, moving, reloading }) {
    if (type === 0) {
      if (airborne) return 2;
      if (firing) return 3;
      return moving ? 1 : 0;
    }
    if (type === 1) {
      if (firing) return 1;
      return reloading ? 2 : 0;
    }
    if (firing) return 2;
    return type === 2 ? Number(!moving) : Number(Boolean(moving));
  }

  function drawGoblin(g, frame, variant) {
    const step = [-2, 0, 2, 0][frame];
    const eyeShift = frame === 2 ? 1 : 0;
    solidShape(g, '#242030', [[-8, -20], [-15, -17], [-16, -12], [-13, -9], [-14, -5],
      [-9, -6], [-7, -3], [-5, -9], [-5, -16]]);
    solidShape(g, '#543542', [[-9, -19], [-13, -17], [-14, -13], [-11, -9],
      [-12, -6], [-8, -8], [-7, -12]]);
    line(g, -13, -16, -11, -11, 1, '#83564a');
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
    blocks(g, '#32342a', [[-1, -22, 10, 2], [-1, -16, 6, 2], [2, -14, 7, 2]]);
    blocks(g, '#c2a371', [[-5, -19, 4, 1], [0, -24, 6, 1], [-7, -11, 3, 1]]);
    blocks(g, '#ff9067', [[4, -20 + eyeShift, 3, 1], [8, -19 + eyeShift, 1, 1]]);
    blocks(g, ivory, [[7, -15, 1, 3], [9, -14, 1, 2], [7, -7, 2, 1]]);
    line(g, -9, -16, -6, -10, 1, '#d6a177');
    line(g, -1, -24, 6, -21, 2, '#202031');
    blocks(g, '#202031', [[4, -15, 7, 2], [8, -14, 4, 2]]);
    blocks(g, '#eab999', [[5, -15, 1, 2], [8, -15, 1, 3], [10, -14, 1, 1]]);
    blocks(g, '#dbe0a4', [[-.5, -24.5, 4, .5], [-4.5, -18.5, 2.5, .5],
      [4.5, -20.5 + eyeShift, 1.5, .5], [8, -15, .5, 1.5]]);
    blocks(g, '#683b4e', [[-7, -16.5, 2.5, .5], [-7.5, -13.5, 3, .5], [2, -17.5, 2, .5]]);
    line(g, -9.5, -16.5, -7, -11.5, .5, '#ecc081');
    pixel(g, -6.5, -11.5, .5, .5, '#fff1b7');
    solidShape(g, '#282737', [[-4, -21], [-10, -26], [-6, -26], [0, -23], [-1, -20]]);
    solidShape(g, '#9d9b61', [[-8, -25], [-3, -23], [-3, -21], [-5, -22]]);
    line(g, -8, -25, -5, -23.5, .5, '#e2c58f');
    solidShape(g, '#343b32', [[8, -20], [14, -18], [13, -16], [9, -15], [6, -17]]);
    line(g, 9, -19, 13, -17.5, .5, '#bdab76');
    blocks(g, '#93865e', [[1, -19, 2, .5], [1.5, -18, 1, .5], [2.5, -16, 1.5, .5]]);
    line(g, -8, -14, -3, -10.5, 1, '#332839');
    line(g, -7.5, -14, -2.5, -10.5, .5, '#d4a675');
    pixel(g, 0, -20 + eyeShift, 1, 1, '#f76c6e');
    pixel(g, 6, -20 + eyeShift, 1, 1, '#ffe4a0');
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
    for (let i = 0; i < 5; i++) {
      const ridge = -23 + i * 6;
      line(g, ridge, -31, ridge + 3, -36 - i % 2, 2, '#4d3448');
      if (i % 2 === 0) pixel(g, ridge + 2, -36, 2, 1, '#c9869c');
    }
    // Broad shoulder plates and a broken tusk stay readable at native size.
    for (const [x, y, tip] of [[-21, -28, -35], [-14, -30, -40], [-6, -32, -40], [2, -30, -37]]) {
      solidShape(g, '#3a2639', [[x - 3, y], [x, tip], [x + 2, tip - 1], [x + 6, y + 2], [x + 2, y + 3]]);
      solidShape(g, '#9d6173', [[x, y - 1], [x + 1, tip + 1], [x + 3, tip + 3], [x + 4, y + 1]]);
      line(g, x + 1, tip + 2, x + 3, y - 1, .5, '#e9a29c');
    }
    blocks(g, '#57283c', [[22, -26, 10, 2], [27, -15, 6, 2], [34, -13, 4, 1]]);
    pixel(g, 28, -24, 3, 2, charge ? '#fff29f' : '#ff996e');
    blocks(g, '#391d32', [[25, -24, 9, 2], [24, -23, 3, 2], [29, -15, 12, 2], [31, -13, 8, 2]]);
    blocks(g, charge ? '#fff29f' : '#ff765f', [[28, -22, 3, 1], [29, -23, 2, 1]]);
    blocks(g, ivory, [[33, -14, 1, 3], [36, -14, 1, 2], [39, -15, 1, 2]]);
    line(g, 34, -12, 38, -7, 2, ivory);
    pixel(g, 37, -8, 2, 2, '#f2c081');
    // Fur, hide and cloth each pick up light along a different edge.
    for (let crease = 0; crease < 8; crease++) {
      const x = -24 + crease * 3.5;
      const y = -25.5 + (crease % 3) * .5;
      line(g, x, y, x + 3.5, y + 3, .5, crease % 2 ? '#f4a8ba' : '#e395a8');
      pixel(g, x + 2, y + 4, 2, .5, '#b6637f');
    }
    blocks(g, '#ffcacb', [[-15, -33.5, 14, .5], [-18, -28.5, 5, .5], [29.5, -22, 6, .5],
      [28.5, -23, 2, .5], [36.5, -9, 1.5, .5]]);
    blocks(g, '#cee0a6', [[10, -29, .5, 5], [11, -24, 2, .5], [5, -21.5, 4, .5]]);
    line(g, 32, -19, 39, -17.5, .5, '#d991aa');
    for (let ring = 0; ring < 3; ring++) {
      const x = -24 + ring * 7;
      const y = -16 + ring % 2 * 2;
      line(g, x, y - 1, x + 4, y + 2, .5, '#694459');
      line(g, x + 1, y + .5, x + 3, y + 3, .5, '#eb8d9f');
    }
    line(g, 33, -24, 31, -18, 1, '#623b55');
    line(g, 33.5, -23.5, 31.5, -18, .5, '#f6acac');
    g.restore();
  }

  function drawDemon(g, frame, variant, charge, flame) {
    const wing = [-9, -4, 4, 12, 4, -4][frame];
    const middle = Math.floor(wing / 2);
    const membrane = variant === 1 ? '#864557' : '#724266';
    for (const d of [-1, 1]) {
      g.fillStyle = '#292339';
      g.beginPath();
      g.moveTo(d * 6, -18);
      g.lineTo(d * 16, -29 + middle);
      g.lineTo(d * 33, -29 + wing);
      g.lineTo(d * 29, -14 + middle);
      g.lineTo(d * 22, -18 + middle);
      g.lineTo(d * 18, -9 + middle);
      g.lineTo(d * 13, -14 + middle);
      g.fill();
      line(g, d * 6, -18, d * 16, -28 + middle, 5, ink);
      line(g, d * 16, -28 + middle, d * 31, -29 + wing, 5, ink);
      line(g, d * 6, -17, d * 31, -29 + wing, 4, membrane);
      solidShape(g, '#3a263e', [[d * 11, -17], [d * 19, -25 + middle],
        [d * 32, -29 + wing], [d * 29, -17 + middle], [d * 24, -20 + middle],
        [d * 19, -12 + middle], [d * 16, -17 + middle]]);
      for (let index = 0; index < 3; index++) {
        const spread = 12 + index * 6;
        const tip = -8 - index * 4 + middle;
        line(g, d * (spread + 2), -24 + middle, d * spread, tip, 4, ink);
        line(g, d * (spread + 2), -24 + middle, d * spread, tip + 2, 2, membrane);
        line(g, d * (spread - 4), tip - 6, d * spread, tip, 3, '#4b374f');
      }
      line(g, d * 10, -24, d * 26, -28 + wing, 1, '#a78193');
      line(g, d * 16, -26 + middle, d * 31, -29 + wing, .5, '#e2a8b5');
      line(g, d * 16, -23 + middle, d * 21, -16 + middle, .5, '#925071');
      line(g, d * 23, -23 + middle, d * 26, -18 + middle, .5, '#9d617e');
      line(g, d * 5, -30, d * 9, -39, 3, ink);
      line(g, d * 5, -31, d * 9, -38, 1, '#cab0a5');
      line(g, d * 9, -38, d * 11, -44, 2, '#cbb1b0');
      line(g, d * 11, -44, d * 7, -47, 2, '#91758b');
      line(g, d * 25, -26 + wing, d * 34, -30 + wing, 1, '#da8d9f');
      pixel(g, d * 31, -30 + wing, 2, 2, '#e7a987');
      solidShape(g, '#352332', [[d * 29, -29 + wing], [d * 37, -33 + wing], [d * 35, -27 + wing],
        [d * 31, -26 + wing], [d * 33, -24 + wing], [d * 29, -25 + wing]]);
      line(g, d * 32, -29 + wing, d * 37, -32 + wing, .5, '#dfafa5');
      line(g, d * 13, -22 + middle, d * 19, -17 + middle, .5, '#985171');
      line(g, d * 19, -17 + middle, d * 23, -18 + middle, .5, '#985171');
      line(g, d * 22, -24 + middle, d * 27, -20 + middle, .5, '#b67a79');
      line(g, d * 5, -13, d * 7, -4, 4, ink);
      pixel(g, d * 7 - 1, -4, 3, 2, bronze);
    }
    line(g, -1, -10, -5, -3, 4, ink);
    line(g, -5, -3, -14, -2 - middle, 3, ink);
    line(g, -5, -3, -14, -2 - middle, 1, '#8e6281');
    blocks(g, ink, [[-7, -31, 15, 17], [-8, -25, 17, 9], [-4, -15, 9, 7]]);
    blocks(g, '#644967', [[-6, -29, 13, 11], [-5, -18, 11, 7]]);
    blocks(g, '#a47a93', [[-4, -29, 10, 3], [-6, -25, 4, 5], [-2, -19, 6, 2], [-1, -16, 5, 2]]);
    blocks(g, '#211c30', [[-5, -26, 13, 3], [-3, -21, 10, 3], [0, -17, 6, 2]]);
    blocks(g, charge ? '#fff684' : '#ff817e', [[-3, -25, 4, 2], [4, -25, 4, 2]]);
    blocks(g, ivory, [[-1, -24, 1, 1], [5, -24, 1, 1], [1, -19, 1, 3], [5, -19, 1, 3]]);
    pixel(g, 1, -13, 4, 1, '#df8caa');
    line(g, -5, -27, -1, -25, 2, '#281e2d');
    line(g, 8, -28, 4, -25, 2, '#281e2d');
    blocks(g, '#211728', [[-2, -21, 10, 2], [-3, -19, 12, 4], [-1, -15, 9, 2]]);
    blocks(g, ivory, [[-1, -20, 1, 2], [2, -20, 1, 1], [5, -20, 1, 2], [7, -20, 1, 3], [0, -16, 1, 1], [6, -16, 1, 1]]);
    blocks(g, '#e6b8bf', [[-3.5, -29.5, 6.5, .5], [-5.5, -24, .5, 3], [3.5, -27.5, 3, .5],
      [1, -14.5, 3.5, .5]]);
    pixel(g, -1.5, -24.5, 1.5, .5, '#fff1b2');
    pixel(g, 5, -24.5, 1.5, .5, '#fff1b2');
    blocks(g, '#6d2945', [[-6, -31, 3, 1], [-5, -33, 2, 2], [2, -31, 4, 1], [4, -32, 2, 1]]);
    line(g, -6, -25, -4, -18, .5, '#d9949c');
    line(g, 7, -25, 8, -20, .5, '#d9949c');
    pixel(g, 1.5, -31, 1, 2, '#ed986e');
    if (flame) {
      const heat = flame === 2 ? '#ffae57' : '#e27c55';
      blocks(g, '#8e3a58', [[0, -20, 8, 1], [7, -19, 4, 4], [2, -16, 7, 2]]);
      blocks(g, heat, [[3, -18, 8, 2], [7, -20, 4, 1], [10, -18, 3, 1], [9, -16, 4, 1]]);
      blocks(g, '#ffffb4', [[8, -18, 4, 1], [11 + frame % 2, -21, 2, 1]]);
      if (flame === 1) pixel(g, 14, -19 - frame % 3, 1, 1, '#fbae63');
    }
  }

  const skinColors = [
    ['#67423e', '#af755e', '#d99a77'],
    ['#442d34', '#754842', '#a16b53'],
    ['#8c665f', '#ca9b83', '#e7bf9c']
  ];

  function drawMercenary(g, frame, variant, forcedGear, role, tactic, toss, sprint) {
    const [deep, skin, light] = skinColors[variant % 3];
    const tracksuit = forcedGear === 'cap' || (forcedGear !== 'wrap' && variant % 2 === 0);
    const cloth = tracksuit ? '#304d6a' : '#514550';
    const fabricShade = tracksuit ? '#1f344e' : '#302a3b';
    const stripe = tracksuit ? '#c1c6b7' : '#a58c89';
    const step = [-3, 0, 3, 0][frame] * (sprint ? 2 : 1);
    for (const side of [-1, 1]) {
      const x = side * 4;
      line(g, x, -12, x + side * step, -3, 7, ink);
      line(g, x, -12, x + side * step, -4, 5, cloth);
      if (tracksuit) {
        line(g, x + 1, -11, x + side * step + 1, -4, 1, stripe);
        line(g, x + 2, -11, x + side * step + 2, -4, 1, '#697e8b');
      }
      pixel(g, x + side * step - 3, -3, 9, 3, ink);
      pixel(g, x + side * step + 1, -2, 4, 1, '#a18e85');
    }

    blocks(g, ink, [[-10, -24, 21, 12], [-8, -27, 16, 5], [-6, -34, 13, 12], [6, -31, 4, 6]]);
    blocks(g, cloth, [[-9, -23, 18, 8], [-7, -25, 14, 5], [-7, -16, 13, 3]]);
    blocks(g, fabricShade, [[-6, -21, 13, 3], [-8, -16, 15, 2]]);
    blocks(g, stripe, [[-8, -22, 2, 6], [-6, -24, 3, 2], [4, -24, 3, 2]]);
    pixel(g, -7, -14, 13, 2, shadow);
    blocks(g, skin, [[-5, -32, 12, 9], [6, -29, 3, 3]]);
    blocks(g, deep, [[-5, -28, 4, 5], [0, -25, 6, 2]]);
    blocks(g, light, [[1, -31, 5, 2], [5, -28, 3, 1]]);
    if (tracksuit) {
      // Brown bill and track piping distinguish this outfit from wrapped gear.
      blocks(g, ink, [[-8, -35, 16, 4], [-6, -39, 12, 5], [5, -34, 13, 3]]);
      blocks(g, '#83523c', [[-7, -35, 14, 3], [-5, -38, 10, 4], [6, -34, 11, 2]]);
      blocks(g, '#bf8561', [[-4, -38, 7, 1], [-6, -36, 10, 1], [7, -34, 9, 1]]);
      pixel(g, 4, -37, 2, 2, '#d6ad77');
      blocks(g, stripe, [[-1, -22, 1, 8], [2, -24, 5, 1], [-8, -19, 3, 1]]);
      blocks(g, '#302938', [[-3, -27, 11, 4], [-2, -25, 8, 2]]);
    } else {
      blocks(g, ink, [[-9, -36, 18, 6], [-6, -40, 13, 5], [-10, -32, 6, 10], [-12, -24, 5, 7]]);
      blocks(g, '#716575', [[-8, -36, 16, 5], [-5, -39, 11, 4], [-9, -32, 5, 12], [-11, -23, 4, 5]]);
      blocks(g, '#bdacaa', [[-4, -39, 8, 1], [-7, -37, 10, 1], [-8, -35, 12, 1], [-4, -33, 11, 1], [-9, -30, 2, 6]]);
      blocks(g, '#423242', [[-8, -28, 12, 2], [-3, -26, 11, 4], [-7, -24, 10, 3]]);
      blocks(g, '#846971', [[-8, -29, 8, 1], [-1, -24, 7, 1], [-10, -22, 2, 3]]);
      if (sprint) {
        const tail = -23 + Math.abs(step);
        line(g, -10, -24, -23, tail, 5, ink);
        line(g, -10, -24, -22, tail, 3, '#66516c');
        line(g, -14, -25, -22, tail - 1, 1, '#a998a9');
      }
    }
    blocks(g, '#151420', [[0, -31, 8, 2], [3, -29, 4, 1], [6, -30, 2, 2]]);
    pixel(g, 5, -30, 3, 1, '#f59168');
    pixel(g, 7, -30, 1, 1, '#ffd6a2');
    if (tracksuit) {
      blocks(g, '#e3b989', [[-4.5, -38, 7.5, .5], [-5, -35.5, 9.5, .5], [6, -34, 9, .5]]);
      solidShape(g, '#573747', [[-4, -38], [2, -38], [5, -36], [0, -36], [-3, -35.5]]);
      blocks(g, '#ae7853', [[-3.5, -38, 4.5, .5], [3, -37, 1, .5], [8, -33.5, 6, .5]]);
      line(g, -7, -22.5, -7, -16.5, .5, '#b9c9b9');
      blocks(g, '#879aac', [[-.5, -22.5, .5, 5.5], [1, -23, 3, .5], [-6, -14.5, 5, .5]]);
      blocks(g, '#162c42', [[-5.5, -21, 4, .5], [-5, -19, 3.5, .5], [-5, -17.5, 2.5, .5]]);
      blocks(g, '#718aa4', [[-5, -20.5, 2.5, .5], [-4.5, -18.5, 2, .5], [4, -21.5, 2, .5]]);
      line(g, -1.5, -27, 4, -25.5, .5, '#9d7174');
      blocks(g, '#bd8b7b', [[-.5, -26, .5, 1], [1, -25.5, .5, 1], [2.5, -25, .5, 1]]);
    } else {
      blocks(g, '#eee0ca', [[-4.5, -39, 7, .5], [-7, -37, 8.5, .5], [-8, -35, 7, .5],
        [-6, -33, 5.5, .5], [-8.5, -29, .5, 6]]);
      line(g, -8.5, -27.5, -.5, -25.5, .5, '#a78e9a');
      pixel(g, 1.5, -25.5, 4.5, .5, '#94797c');
      line(g, -6.5, -37.5, 2.5, -34, 1, '#4b354c');
      line(g, -4.5, -32, 4.5, -33.5, .5, '#ceaa9c');
      blocks(g, '#866678', [[-7.5, -20.5, 6, .5], [-6, -18.5, 6, .5], [-6.5, -17, 7.5, .5]]);
      blocks(g, '#bc8483', [[-4, -20, 1, .5], [-3, -18, 1, .5], [-2, -16.5, 1, .5]]);
    }
    blocks(g, light, [[2, -28.5, 2, .5], [7, -28, 1, .5]]);
    const weaponY = toss ? 7 : 0;
    g.save();
    g.translate(0, weaponY);
    blocks(g, ink, [[1, -21, 17, 7], [16, -19, 10, 3], [11, -16, 3, 4]]);
    blocks(g, steel, [[3, -20, 14, 2], [17, -18, 7, 1]]);
    blocks(g, cloth, [[4, -17, 6, 3]]);
    blocks(g, light, [[11, -17, 3, 2], [1, -18, 3, 1]]);
    blocks(g, '#b1c7ce', [[3, -20, 10.5, .5], [18, -18.5, 6, .5]]);
    pixel(g, 6, -18.5, 6.5, .5, '#334252');
    blocks(g, '#c6a887', [[4, -19, 1, .5], [14, -19.5, 2, .5], [20, -18, .5, 1]]);
    g.restore();
    if (role === 'guard') {
      blocks(g, '#202d3a', [[-9, -23, 8, 11], [-8, -12, 8, 2]]);
      blocks(g, '#6d8393', [[-8, -22, 6, 8], [-7, -13, 5, 2]]);
      blocks(g, '#bac2a6', [[-7, -21, 4, 1], [-7, -19, 1, 5]]);
    } else if (role === 'sharpshooter' && !toss) {
      blocks(g, ink, [[23, -19, 8, 3], [9, -23, 8, 3]]);
      blocks(g, '#a7bbbb', [[25, -18, 5, 1], [10, -23, 6, 1]]);
    } else if (role === 'raider') {
      blocks(g, '#ab5d52', [[-7, -24, 5, 2], [-9, -22, 3, 6], [-10, -18, 2, 4]]);
      pixel(g, -7, -24, 3, 1, '#eab27b');
    }
    if (tactic) {
      blocks(g, ink, [[-5, -18, 5, 6], [-4, -19, 3, 1]]);
      blocks(g, tactic === 'firebomb' ? '#e89260' : '#a9d8ae', [[-4, -17, 3, 3], [-3, -18, 1, 1]]);
    }
    if (toss === 1) {
      line(g, 4, -22, 11, -29, 6, ink);
      line(g, 11, -29, 11, -40, 6, ink);
      line(g, 4, -22, 11, -29, 3, cloth);
      line(g, 11, -29, 11, -39, 3, stripe);
      blocks(g, ink, [[9, -42, 7, 7], [10, -46, 4, 4]]);
      blocks(g, '#7f4e3c', [[10, -42, 5, 6], [11, -45, 2, 3]]);
      blocks(g, '#f49059', [[11, -43, 2, 4], [12, -48, 1, 3], [13, -47, 1, 2]]);
      pixel(g, 13, -47 - frame % 2, 1, 2, '#ffe08b');
    } else if (toss === 2) {
      line(g, 4, -22, 15, -29, 6, ink);
      line(g, 15, -29, 23, -29, 5, ink);
      line(g, 4, -22, 15, -29, 3, cloth);
      line(g, 15, -29, 21, -29, 2, stripe);
      pixel(g, 22, -30, 4, 3, light);
    }
  }

  const armMotion = [-4, 0, 4, 8, 4, 0, -4, -8];
  const armElbows = [25, 30, 34, 30, 24];
  const armReach = [42, 45, 49, 45, 40];
  const armRise = [-18, -11, -4, 3, 10];

  function drawTitan(g, frame, variant, boss, charge, role, stage) {
    const [lowBlue, blue, sheen, crest] = boss ? bossArmor[role] : ['#223968', '#3a64aa', '#87b4ec', '#b4d7f0'];
    for (const direction of [-1, 1]) {
      for (let arm = 0; arm < 5; arm++) {
        const height = -62 + arm * 9;
        const swing = armMotion[(frame + arm * 2 + (direction === 1 ? 3 : 0)) % armMotion.length];
        const elbow = armElbows[arm] + Math.round(swing / 4);
        const reach = armReach[arm] + Math.round(swing / 4) + Number(boss) * 3;
        const rise = armRise[arm] + swing;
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
        line(g, direction * (reach + 2), wrist - 3, direction * (reach + 5), wrist - 6, 2, ink);
        if (arm % 2 === 0 || boss) {
          line(g, direction * (reach + 2), wrist + 1, direction * (reach + 5), wrist + 3, 1, '#c7b5b4');
          pixel(g, direction * (reach + 4), wrist - 5, 2, 1, crest);
        }
        pixel(g, direction * reach - 1, wrist - 2, 2, 3, '#222031');
        line(g, direction * (reach - 5), wrist - 2, direction * (reach + 4), wrist - 3, 1, crest);
        line(g, direction * (reach + 2), wrist + 1, direction * (reach + 6), wrist + 4, 1, '#b4acbb');
        line(g, direction * 13, height + 1.5, direction * (elbow - 2), joint - 2.5, .5, sheen);
        line(g, direction * (elbow + 3), joint - 2.5, direction * (reach - 4), wrist - 2.5, .5, crest);
        line(g, direction * (elbow - 3), joint - 2, direction * (elbow + 1), joint + 1.5, 1, lowBlue);
        line(g, direction * (reach - 7), wrist - 2, direction * (reach - 5), wrist + 1, .5, sheen);
        pixel(g, direction * elbow - 1, joint - 1, 2, .5, crest);
        pixel(g, direction * (reach + 3), wrist + .5, 1, .5, ivory);
      }
    }
    const step = Math.sign(armMotion[frame]);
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
    for (const side of [-1, 1]) {
      line(g, side * 12, -54, side * 19, -62, 3, ink);
      line(g, side * 12, -55, side * 18, -62, 1, sheen);
      line(g, side * 5, -58, side * 9, -53, 1, crest);
      solidShape(g, lowBlue, [[side * 9, -56], [side * 16, -58], [side * 15, -52], [side * 11, -50]]);
      line(g, side * 10, -55, side * 15, -57, .5, crest);
      line(g, side * 8, -67, side * 5, -69.5, .5, crest);
      line(g, side * 6, -61.5, side * 9, -60.5, .5, sheen);
      pixel(g, side * 5 - 1, -63, 2, 1, '#ffe6ad');
    }
    blocks(g, '#151e38', [[-9, -65, 7, 1], [3, -65, 7, 1], [-4, -56, 9, 2]]);
    pixel(g, -2, -55, 1, 2, '#dcbeae');
    pixel(g, 2, -55, 1, 2, '#dcbeae');
    blocks(g, crest, [[-7.5, -70.5, 14, .5], [-6.5, -67, 8, .5], [-16, -57.5, 6.5, .5], [9, -57.5, 6, .5],
      [-12, -47, 7.5, .5], [5, -47, 6.5, .5], [-6, -35.5, 11, .5]]);
    blocks(g, lowBlue, [[-10, -46.5, 5, .5], [5, -46.5, 5, .5], [-6, -41, 2, .5], [4, -41, 2, .5]]);
    pixel(g, .5, -49, .5, 3, '#fff3d4');
    if (!boss) {
      const tongue = Math.round(armMotion[frame] / 3);
      blocks(g, '#171426', [[-9, -59, 18, 4], [-7, -55, 14, 4], [-6, -52, 12, 2]]);
      blocks(g, '#9881a5', [[-7, -58, 2, 3], [-3, -56, 1, 2], [2, -56, 1, 2], [5, -58, 2, 3]]);
      blocks(g, '#f2e5d6', [[-6, -57, 1, 3], [6, -57, 1, 3]]);
      line(g, 0, -54, tongue, -43, 8, '#251625');
      line(g, tongue, -43, tongue + 1, -36, 7, '#251625');
      line(g, 0, -54, tongue, -43, 6, '#a93357');
      line(g, tongue, -43, tongue + 1, -37, 5, '#be4264');
      line(g, -1, -54, tongue - 1, -43, 2, '#f38ba1');
      line(g, tongue, -43, tongue, -38, 1, '#ec7990');
      pixel(g, tongue - 1, -36, 4, 2, '#d45775');
      line(g, -.5, -53.5, tongue - 1, -42, .5, '#ffd0cc');
      line(g, tongue + 1, -42.5, tongue + 1.5, -36, .5, '#fda1a7');
      pixel(g, tongue + .5, -35.5, 1, .5, '#ffd5cd');
      line(g, -7, -66, -2, -63, 2, '#13182a');
      line(g, 7, -66, 2, -63, 2, '#13182a');
      blocks(g, charge ? '#fff4ab' : '#d8e6ff', [[-5, -63, 3, 1], [3, -63, 3, 1]]);
    }
    if (boss) {
      blocks(g, ink, [[-14, -75, 28, 7], [-15, -84, 5, 11], [-5, -85, 10, 12], [10, -84, 5, 11]]);
      blocks(g, '#ad6c54', [[-13, -74, 26, 4], [-14, -82, 3, 9], [-4, -84, 8, 10], [11, -82, 3, 9]]);
      blocks(g, crest, [[-13, -74, 26, 1], [-3, -82, 6, 2], [-1, -80, 2, 6]]);
      for (const side of [-1, 1]) {
        line(g, side * 12, -75, side * 19, -87, 3, '#262135');
        line(g, side * 13, -77, side * 19, -87, 1, crest);
        pixel(g, side * 18 - 1, -85, 2, 1, '#ffebad');
      }
      pixel(g, -2, -77, 4, 3, cores[variant]);
      blocks(g, '#fff0a7', [[-13, -74.5, 25.5, .5], [-4, -84, 7.5, .5], [-2, -77, 3.5, .5]]);
      blocks(g, '#5c343b', [[-10, -73.5, 3, 1], [-5, -72.5, 2, 1], [4, -73.5, 2, 1], [9, -73.5, 2, 1]]);
      line(g, -13, -80, -13, -75, .5, crest);
      line(g, 12, -80, 12, -75, .5, crest);
      line(g, -17, -52, -7, -48, 2, crest);
      line(g, 17, -52, 7, -48, 2, crest);
      blocks(g, cores[variant], [[-17, -55, 3, 3], [15, -55, 3, 3]]);
      if (stage === 2) {
        blocks(g, crest, [[-7, -54, 2, 3], [5, -54, 2, 3], [-9, -42, 2, 2], [7, -42, 2, 2]]);
        pixel(g, -1, -51, 2, 13, '#ffe4aa');
      }
    }
  }

  function tell(g, entity, flame, toss, at) {
    const info = threat[entity.kind];
    if (!info || (entity.attackPhase !== 'warning' && entity.attackPhase !== 'charge' && flame !== 2)) return;
    const [rise, fallback] = info;
    const shape = flame || toss === 1 ? 'fire'
      : entity.kind === 'boss' ? bossThreat[entity.role] || fallback
      : entity.role === 'raider' ? 'dash' : fallback;
    // Jefe con sprite grande: el aviso va junto a su barra de vida, sobre la cabeza.
    const x = Math.round(at ? at.x : entity.x);
    const y = at ? Math.round(at.y) : Math.max(43, Math.round(entity.y) - rise - 9);
    const dir = entity.dir > 0 ? 1 : -1;
    const firing = entity.attackPhase === 'charge' || flame === 2;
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
    } else if (shape === 'fire') {
      blocks(g, '#fb805b', [[x - 3, y + 4, 7, 2], [x - 2, y + 2, 5, 5], [x, y, 2, 4], [x + 1, y - 1, 1, 2]]);
      blocks(g, hot, [[x - 1, y + 4, 3, 3], [x, y + 2, 1, 3]]);
      pixel(g, x, y + 5, 1, 1, ivory);
    } else {
      blocks(g, hot, [[x - 4, y + 3, 9, 1], [x, y, 1, 7], [x - 2, y + 1, 5, 1], [x - 2, y + 5, 5, 1]]);
      pixel(g, x, y + 3, 1, 1, ivory);
    }
  }

  function enemyMotion(entity, clock, flame, toss) {
    const { kind, attackPhase } = entity;
    const warning = attackPhase === 'warning';
    const charging = attackPhase === 'charge';
    const recovering = attackPhase === 'recover';
    const load = Math.max(0, Math.min(1, Number(entity.charge) || 0));
    const pace = Number.isFinite(entity.motionSpeed)
      ? Math.min(1, Math.abs(entity.motionSpeed) / Math.max(1, entity.speed || 1))
      : Number(attackPhase === 'patrol');

    switch (kind) {
      case 'merc': {
        const sprint = entity.gear === 'wrap';
        const step = Math.sin(clock * (sprint ? 27 : 17));
        const recoil = recovering ? Math.max(0, Math.min(1, entity.phaseTimer / .22 || 0)) : 0;
        if (toss === 1) return { sway: 3 * load, tilt: .13 * load, squash: .07 * load };
        if (toss === 2) return { sway: -2.7 * recoil, tilt: -.13 * recoil, squash: .05 * recoil };
        if (warning) return { sway: -1.65 * load, tilt: -.06 * load, squash: .07 * load };
        if (recovering) return { sway: 2.4 * recoil, tilt: .11 * recoil, squash: .04 * recoil };
        return { sway: pace * (sprint ? -3.2 + step : -.75 * step), stride: step * pace * (sprint ? 2.5 : 1.75),
          tilt: pace * (sprint ? -.09 : 0), squash: .018 * Math.sin(clock * 5) + .042 * pace * Math.abs(step) };
      }
      case 'goblin': {
        const step = Math.sin(clock * 34);
        return entity.entryDelay > 0
          ? { sway: Math.sin(clock * 8) * 1.1, squash: .03 + .055 * Math.sin(clock * 7) }
          : { sway: -1.1 + .85 * step, stride: 2.1 * step, tilt: -.09 + .055 * step,
            squash: .05 * Math.abs(step) };
      }
      case 'pig': {
        const step = Math.sin(clock * (charging ? 29 : 14));
        if (warning) return { sway: 2.1 * load, stride: step * load, tilt: .07 * load, squash: .115 * load };
        if (charging) return { sway: -2.8, stride: step * 3.2, tilt: -.045 + .04 * step, squash: .06 * step };
        if (recovering) return { sway: 1.6, squash: .045 + .025 * Math.sin(clock * 13) };
        return { sway: step * pace, stride: step * pace * 1.3, squash: .026 * Math.sin(clock * 5) + .035 * pace * Math.abs(step) };
      }
      case 'demon': {
        const flap = Math.sin(clock * 14);
        if (flame === 2) return { sway: -3.1, tilt: -.14, stride: 1.65 * flap, lift: 1.1 * flap, squash: .04 * flap };
        if (warning) return { sway: 2.2 * load, tilt: .15 * load, stride: 2.1 * flap, lift: 2.25 * flap };
        return { sway: 2.3 * Math.sin(clock * 4.2), tilt: .13 * Math.sin(clock * 5), stride: 4.6 * flap,
          squash: -.13 * flap, lift: 3.9 * flap };
      }
      case 'titan':
      case 'boss': {
        const step = Math.sin(clock * (kind === 'boss' && entity.stage === 2 ? 9 : 7));
        if (warning) return { sway: 3.4 * load, tilt: .09 * load, stride: step * 2.1, squash: -.075 * load };
        if (charging) return { sway: -4, tilt: -.13, stride: step * 3.8, squash: .06 * Math.abs(step) };
        if (recovering) return { sway: -2.5, tilt: -.045, stride: step * 1.9, squash: .065 + .035 * step };
        return { sway: step * (1.3 + pace), stride: step * pace * 2.6, tilt: step * .031,
          squash: .025 * Math.sin(clock * 4) + .025 * pace * Math.abs(step) };
      }
      default:
        return undefined;
    }
  }

  // Cached fallback frames get a continuous lean around their original foot anchor.
  function placeEnemyFallback(g, x, y, direction, motion, height) {
    g.translate(Math.round(x * density) / density, Math.round(y * density) / density - (motion?.lift || 0));
    if (!motion) return;
    const facing = direction > 0 ? -1 : 1;
    const lean = Math.tan(motion.tilt || 0) - (motion.sway || 0) / height;
    g.transform(1, 0, lean * facing, 1 - (motion.squash || 0), 0, 0);
  }

  function enemy(g, entity, clock = 0, reduced = false) {
    const { x, y, kind } = entity;
    if (kind === 'wizard') {
      wizard(g, x, y, { ...entity, clock, reduced });
      return;
    }
    // Alpha 0.59: jefes finales con su hoja de sprites. Si el atlas no cargó, sigue el titán procedimental.
    const bossSprites = kind === 'boss' ? window.TemplarBossSprites : null;
    if (bossSprites?.draw(g, entity, clock, reduced)) {
      const place = bossSprites.layout(entity);
      tell(g, entity, 0, 0, place && { x: place.barX + 47, y: place.top - 15 });
      return;
    }
    const variant = identity(entity.variant, 6);
    const charge = Number(entity.attackPhase === 'warning' || entity.attackPhase === 'charge' || entity.charge > 0.6);
    const struck = entity.flash > 0.04;
    const direction = entity.dir > 0 ? 1 : -1;
    const phase = reduced ? 0 : clock + identity(entity.animationOffset ?? entity.variant, 7) * 0.07;
    const titan = kind === 'titan' || kind === 'boss';
    const gear = entity.gear === 'wrap' || entity.gear === 'cap' ? entity.gear : 'standard';
    const look = kind === 'merc' ? variant : variant % 3;
    const role = kind === 'boss' ? (Object.prototype.hasOwnProperty.call(bossArmor, entity.role) ? entity.role : 'fan')
      : kind === 'merc' && ['guard', 'sharpshooter', 'raider'].includes(entity.role) ? entity.role : '';
    const stage = kind === 'boss' && entity.stage === 2 ? 2 : 1;
    const tactic = kind === 'merc' && ['spark', 'firebomb'].includes(entity.tactic) ? entity.tactic : '';
    const sprint = tactic === 'spark' && entity.attackPhase === 'patrol';
    const flame = kind === 'demon' && entity.flameAim
      ? entity.attackPhase === 'breath' ? 2 : entity.attackPhase === 'warning' ? 1 : 0 : 0;
    const toss = tactic === 'firebomb' && entity.attackPhase === 'warning' && Number.isFinite(entity.bombX) ? 1
      : tactic === 'firebomb' && entity.bombFlash > 0 ? 2 : 0;
    const motion = reduced ? undefined : enemyMotion(entity, phase, flame, toss);
    if (sheetEnemy(g, entity, phase, direction, struck, flame, toss, motion)) {
      tell(g, entity, flame, toss);
      return;
    }
    const frame = Math.floor(phase * (charge || sprint ? 15 : titan ? 12 : 8)) % (titan ? 8 : kind === 'demon' ? 6 : 4);
    const key = 'enemy:' + kind + ':' + frame + ':' + look + ':' + charge + ':' + gear + ':' + role + ':' + stage + ':' + struck + ':' + tactic + ':' + sprint + ':' + flame + ':' + toss;
    g.save();
    placeEnemyFallback(g, x, y, direction, motion, (footprints[kind] || footprints.merc)[1]);
    paint(g, key, kind, 0, 0, direction, (ctx, half, top, bottom) => {
      if (titan) drawTitan(ctx, frame, variant % 3, kind === 'boss', charge, role, stage);
      else if (kind === 'pig') drawPig(ctx, frame, variant % 3, charge);
      else if (kind === 'demon') drawDemon(ctx, frame, variant % 3, charge, flame);
      else if (kind === 'goblin') drawGoblin(ctx, frame, variant % 3);
      else drawMercenary(ctx, frame, variant, gear, role, tactic, toss, sprint);
      if (struck) {
        ctx.globalCompositeOperation = 'source-atop';
        pixel(ctx, -half, -top, half * 2, top + bottom, 'rgba(255,215,173,0.44)');
        ctx.globalCompositeOperation = 'source-over';
      }
    });
    g.restore();
    tell(g, entity, flame, toss);
  }

  function sheetEnemy(g, entity, phase, direction, struck, flame, toss, motion) {
    const { kind, x, y, attackPhase } = entity;
    const recoiling = attackPhase === 'recover';
    const attacking = attackPhase === 'warning';
    const firing = recoiling && entity.phaseTimer > .115;
    let key = kind;
    let pose = 0;
    let top = y;
    let height = 0;
    switch (kind) {
      case 'merc':
        if (entity.gear === 'cap') {
          key = 'track';
          pose = toss ? toss + 1 : Number(firing);
        } else if (entity.gear === 'wrap') {
          key = 'raider';
          pose = attacking || struck ? 2 : Number(firing);
        } else return false;
        height = 35;
        break;
      case 'goblin':
        pose = entity.entryDelay > 0 ? 0 : 3;
        height = 23;
        break;
      case 'pig':
        pose = attacking ? 1 : attackPhase === 'charge' ? 2 : recoiling ? 3 : 0;
        height = 37;
        break;
      case 'demon':
        pose = flame === 2 ? 2 : attacking ? 1 : Math.floor(phase * 5) % 2;
        top -= 15;
        height = 41;
        break;
      case 'titan':
        pose = attacking ? 1 : recoiling ? 2 : Math.floor(phase * 7) % 2;
        height = 72;
        break;
      default:
        return false;
    }
    g.save();
    if (struck) g.globalAlpha *= .75;
    const drawn = sheet(g, key, pose, x, top, height, direction, undefined, motion);
    g.restore();
    return drawn;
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

  function solidShape(g, color, points) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    g.closePath();
    g.fill();
  }

  function drawBishop(g, raised) {
    const velvet = '#61435c';
    const gold = '#e9b86c';
    const pearl = '#f9e9c9';
    blocks(g, ink, [[-7, -32, 13, 10], [-12, -24, 23, 14], [-12, -15, 20, 12], [-14, -5, 25, 5]]);
    blocks(g, '#8a6c76', [[-10, -23, 16, 11], [-10, -15, 17, 12], [-12, -5, 22, 3]]);
    blocks(g, '#dad0c1', [[-9, -22, 14, 11], [-6, -13, 10, 9], [-10, -5, 16, 2]]);
    blocks(g, pearl, [[-8, -23, 8, 3], [-7, -19, 3, 10], [0, -13, 3, 8], [-11, -4, 20, 1]]);
    blocks(g, velvet, [[-6, -22, 2, 14], [2, -24, 3, 16], [-6, -14, 3, 2]]);
    blocks(g, gold, [[-6, -20, 2, 1], [2, -16, 3, 1], [-9, -7, 17, 1], [-9, -4, 18, 1]]);
    solidShape(g, '#8e7788', [[-10, -21], [-8, -17], [-8, -12], [-11, -7], [-8, -8], [-6, -14], [-7, -20]]);
    solidShape(g, '#f5e1c2', [[4, -15], [6, -12], [7, -7], [5, -8], [4, -12]]);
    line(g, -1.5, -18, -2.5, -8, .5, '#a6857d');
    line(g, .5, -17, .5, -10, .5, '#faf1d9');
    for (const x of [-7, -3, 1, 5]) {
      blocks(g, '#b67d69', [[x, -7, 1, 1], [x + .5, -5, .5, .5]]);
      pixel(g, x + .5, -7.5, .5, .5, '#fff0bd');
    }
    blocks(g, '#ad7659', [[-5, -31, 10, 8], [3, -28, 4, 3]]);
    blocks(g, '#e3b18a', [[-4, -30, 8, 3], [3, -28, 3, 2]]);
    blocks(g, '#e3d3bf', [[-4, -25, 8, 2], [-3, -24, 6, 2]]);
    pixel(g, 3, -29, 2, 1, ink);
    solidShape(g, ink, [[-8, -31], [-7, -38], [-2, -46], [4, -40], [7, -33], [5, -30], [-6, -30]]);
    solidShape(g, pearl, [[-6, -32], [-6, -37], [-2, -43], [3, -38], [5, -32]]);
    blocks(g, gold, [[-4, -38, 6, 1], [-2, -41, 1, 8], [-6, -33, 11, 1]]);
    pixel(g, -1, -35, 2, 1, '#e47767');
    line(g, -2, -43, 3, -37, .5, '#fff6db');
    line(g, -6, -36, -4, -32, .5, '#b28475');
    blocks(g, '#a95861', [[-2, -39.5, .5, 6], [-3, -37, 2.5, .5]]);
    pixel(g, -1.5, -35, 2.5, 1, '#695565');
    line(g, -6, -21, -11, -16, 5, ink);
    line(g, -6, -21, -11, -16, 3, '#c9bbb1');
    pixel(g, -13, -17, 4, 3, '#dfab81');

    // Raised hand and two fingertips peer beyond the embroidered sleeve.
    const handX = raised ? 16 : 12;
    const handY = raised ? -31 : -20;
    line(g, 5, -21, handX - 2, handY + 2, 6, ink);
    line(g, 5, -21, handX - 2, handY + 2, 4, pearl);
    line(g, handX - 5, handY + 4, handX - 2, handY + 2, 2, gold);
    blocks(g, '#e6b38b', [[handX - 2, handY, 4, 4], [handX + 1, handY - 2, 1, 3], [handX + 3, handY - 2, 1, 3]]);

    // Gilt crosier with a square pixel curl.
    blocks(g, ink, [[-15, -40, 4, 41], [-16, -43, 9, 4], [-10, -42, 4, 7], [-13, -38, 6, 4]]);
    blocks(g, '#8c643f', [[-14, -39, 2, 39], [-15, -42, 7, 2], [-9, -40, 2, 4], [-12, -37, 4, 2]]);
    blocks(g, '#f4c77c', [[-14, -35, 1, 34], [-14, -42, 5, 1], [-9, -40, 1, 3], [-11, -37, 2, 1]]);
    pixel(g, -9, -41, 1, 1, pearl);
    pixel(g, -14, -17, 3, 2, '#e8b085');
    line(g, -14.5, -35, -14.5, -20, .5, '#fff1be');
    line(g, -12.5, -16, -12.5, -2, .5, '#64434a');
    pixel(g, -9.5, -40.5, 1.5, 1, '#78a595');
    blocks(g, '#a0445e', [[handX - 6, handY + 3, 1.5, 1], [handX - 4.5, handY + 2.5, .5, 1]]);
    pixel(g, handX + 1, handY + 1, 1, .5, '#fff0b0');
    blocks(g, '#fff1d2', [[-13.5, -42.5, 4.5, .5], [-13.5, -33.5, .5, 15], [-3, -41, .5, 7],
      [-8, -21.5, 3.5, .5], [-10, -6.5, 17.5, .5]]);
    blocks(g, '#ffe29b', [[-5.5, -20, .5, 8], [3, -22, .5, 11], [-10, -4.5, 18, .5]]);
    pixel(g, 3.5, -29, .5, .5, '#fff5db');
  }

  function blessing(g, x, feetY, progress = 1, clock = 0, options = {}) {
    const t = options.reducedMotion ? 1 : Math.max(0, Math.min(1, progress));
    const opacity = Math.max(0, Math.min(1, options.opacity ?? 1));
    if (t <= 0 || !opacity) return;
    const base = Math.round(x);
    const y = Math.round(feetY);
    const sky = Math.max(22, y - 218);
    const landing = Math.round(Number.isFinite(options.beamX) ? options.beamX : base);
    const spread = Math.round(12 + 23 * t);
    const ray = Math.min(1, Math.max(0, (t - 0.13) / 0.61));
    g.save();
    g.globalAlpha *= opacity * Math.min(1, t * 5);
    const pose = t < .3 ? 0 : opacity < .7 ? 2 : 1;
    if (sheet(g, 'blessing', pose, landing, sky, y - sky + 4, 1, 180)) {
      g.restore();
      return;
    }
    for (const dir of [-1, 1]) {
      const px = landing + dir * (32 + spread);
      const left = dir < 0 ? px - 68 : px - 25;
      const cloud = [
        [0, 17], [0, 13], [8, 13], [8, 9], [17, 9], [17, 5], [25, 5],
        [25, 1], [41, 1], [41, 3], [49, 3], [49, 0], [65, 0], [65, 4],
        [75, 4], [75, 8], [85, 8], [85, 11], [92, 11], [92, 16], [96, 16],
        [96, 21], [4, 21], [4, 17]
      ];
      solidShape(g, '#2e3046', cloud.map(([dx, dy]) => [left + (dir < 0 ? dx : 96 - dx), sky + dy]));
      blocks(g, '#687189', [[left + 9, sky + 13, 80, 5], [left + 24, sky + 6, 48, 8], [left + 39, sky + 3, 25, 4]]);
      blocks(g, '#a7a5a9', [[left + 25, sky + 8, 40, 2], [left + 67, sky + 13, 13, 2], [left + 12, sky + 17, 66, 1]]);
      blocks(g, '#4b5067', [[left + 5, sky + 20, 86, 2], [left + 20, sky + 23, 57, 1]]);
      const fringe = dir < 0 ? left + 79 : left + 4;
      pixel(g, fringe, sky + 17, 12, 2, '#efd09b');
    }
    if (ray > 0) {
      const columnTop = sky + 8;
      const columnEnd = Math.round(columnTop + (y - columnTop) * ray);
      solidShape(g, '#f2b87826', [[landing - 14, columnTop], [landing + 14, columnTop], [landing + 43, columnEnd], [landing - 43, columnEnd]]);
      solidShape(g, '#ffdb9238', [[landing - 8, columnTop], [landing + 8, columnTop], [landing + 23, columnEnd], [landing - 23, columnEnd]]);
      solidShape(g, '#ffe8aa59', [[landing - 2, columnTop], [landing + 2, columnTop], [landing + 11, columnEnd], [landing - 11, columnEnd]]);
      if (ray > .9) {
        blocks(g, '#eec9887a', [[landing - 26, y + 1, 52, 2], [landing - 18, y + 3, 36, 1]]);
        for (let i = 0; i < 10; i++) {
          const cycle = options.reducedMotion ? 0 : clock * 17;
          const py = Math.round(columnEnd - 3 - (i * 43 + cycle) % Math.max(1, columnEnd - columnTop));
          const px = landing - 24 + i * 19 % 49;
          pixel(g, px, py, i % 4 === 0 ? 2 : 1, 2, i % 2 ? '#f5e1a880' : '#f5bd8a');
        }
      }
    }
    g.restore();
  }

  function bishop(g, x, feetY, progress = 1, clock = 0, options = {}) {
    const t = options.reducedMotion ? 1 : Math.max(0, Math.min(1, progress));
    const opacity = Math.max(0, Math.min(1, options.opacity ?? 1));
    if (t <= 0 || !opacity) return;
    const dir = options.dir < 0 ? -1 : 1;
    const raised = t >= .32;
    blessing(g, x, feetY, t, clock, options);
    g.save();
    g.globalAlpha *= opacity * Math.min(1, t * 5);
    const arrival = Math.min(1, t / .32);
    const offset = 15 * (1 - arrival) ** 2;
    const pose = t < .3 ? 0 : t < .67 ? 1 : opacity < .8 ? 3 : 2;
    const step = Math.sin(arrival * Math.PI * 3) * (1 - arrival);
    const salute = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - .27) / .56)));
    const bow = Math.max(0, 1 - opacity / .8);
    const motion = options.reducedMotion ? undefined : {
      stride: 2.8 * step,
      sway: .65 * Math.sin(clock * 5) + 1.5 * salute,
      tilt: .045 * salute + .11 * bow,
      squash: .035 * bow + .015 * Math.sin(clock * 4.2),
    };
    const feetX = x - dir * offset;
    if (!sheet(g, 'bishop', pose, feetX, feetY, 42, dir, undefined, motion)) {
      paint(g, 'bishop:' + raised, 'bishop', feetX, feetY, dir,
        ctx => drawBishop(ctx, raised));
    }
    g.restore();
  }

  function michaelMotion(pose, nearFloor, age, reduced) {
    if (reduced) return undefined;
    const flight = 1 - nearFloor;
    const beat = Math.sin(age * 19);
    const sweep = pose === 2 ? Math.max(0, 1 - Math.abs(age - 1.01) * 4.5) : 0;
    return {
      sway: 3 * beat * flight + sweep * 5,
      lift: Math.cos(age * 19) * (2 + 5 * flight) - sweep * 6,
      tilt: .15 * flight + .10 * sweep + beat * .035,
      squash: .08 * beat * flight + .07 * sweep,
      stride: 3.5 * flight * beat - 2.5 * sweep,
    };
  }

  function seraph(g, pose) {
    const outline = '#56355c';
    const umber = '#876274';
    const plum = '#a88295';
    const darkGold = '#af795f';
    const lightGold = '#e9b875';
    const light = '#f9dea1';
    const pearl = '#fff6db';
    const sweep = pose * 2;
    for (const dir of [-1, 1]) {
      g.save();
      g.scale(dir, 1);
      // The wings appear in three distinct pairs, from the feet to the crown.
      solidShape(g, outline, [[3, 10], [17, 15], [28, 27 + sweep], [37, 31 + sweep],
        [47, 28 + sweep], [43, 35 + sweep], [35, 38 + sweep], [25, 37 + sweep], [17, 32], [7, 25]]);
      solidShape(g, umber, [[6, 12], [17, 17], [28, 29 + sweep], [38, 33 + sweep],
        [44, 31 + sweep], [38, 36 + sweep], [28, 36 + sweep], [18, 30], [8, 24]]);
      solidShape(g, lightGold, [[8, 15], [16, 19], [27, 30 + sweep], [37, 34 + sweep],
        [30, 34 + sweep], [21, 29], [13, 24]]);
      line(g, 14, 21, 26, 31 + sweep, 1, pearl);
      line(g, 22, 27, 33, 35 + sweep, 1, plum);
      solidShape(g, outline, [[2, -3], [15, -17], [32, -28 + sweep], [46, -44 + sweep],
        [50, -46 + sweep], [49, -35 + sweep], [43, -30 + sweep], [45, -29 + sweep],
        [37, -23 + sweep], [39, -22 + sweep], [30, -16 + sweep], [29, -11 + sweep], [18, -6], [8, 4]]);
      solidShape(g, umber, [[4, -3], [16, -16], [33, -27 + sweep], [48, -44 + sweep],
        [47, -36 + sweep], [40, -30 + sweep], [42, -29 + sweep], [34, -23 + sweep],
        [36, -22 + sweep], [27, -16 + sweep], [18, -7], [8, 1]]);
      solidShape(g, lightGold, [[7, -4], [18, -16], [33, -25 + sweep], [47, -42 + sweep],
        [43, -34 + sweep], [35, -27 + sweep], [29, -20 + sweep], [19, -13]]);
      line(g, 18, -15, 33, -25 + sweep, 1, pearl);
      line(g, 33, -25 + sweep, 45, -38 + sweep, 1, light);
      line(g, 25, -19, 34, -21 + sweep, 1, light);
      line(g, 31, -24 + sweep, 40, -29 + sweep, 1, pearl);
      line(g, 19, -10, 28, -15 + sweep, 1, plum);
      g.restore();
    }

    solidShape(g, outline, [[0, -19], [10, -11], [14, -2], [12, 14], [6, 31], [0, 37],
      [-6, 31], [-12, 14], [-14, -2], [-10, -11]]);
    solidShape(g, '#70698d', [[0, -15], [9, -8], [11, 12], [4, 27], [0, 33],
      [-4, 27], [-11, 12], [-9, -8]]);
    solidShape(g, '#efe2cd', [[0, -11], [7, -7], [8, 11], [4, 26], [0, 30],
      [-2, 20], [-6, 8], [-7, -7]]);
    solidShape(g, '#b7b3b3', [[4, -6], [7, -5], [6, 15], [1, 28], [0, 20], [3, 10]]);
    blocks(g, lightGold, [[-7, 14, 14, 2], [-5, 23, 10, 1], [-2, 27, 4, 1]]);
    for (const dir of [-1, 1]) {
      g.save();
      g.scale(dir, 1);
      solidShape(g, outline, [[0, 5], [12, -6], [27, -3], [36, -4 - sweep], [44, -12 - sweep],
        [43, -4 - sweep], [39, 2 - sweep], [41, 3 - sweep], [35, 7 - sweep],
        [29, 11 - sweep], [18, 13], [7, 12]]);
      solidShape(g, darkGold, [[1, 5], [13, -4], [27, -1], [36, -2 - sweep], [43, -10 - sweep],
        [40, -3 - sweep], [35, 3 - sweep], [37, 4 - sweep], [28, 9 - sweep], [16, 11], [6, 10]]);
      solidShape(g, light, [[4, 5], [14, -2], [27, 0], [36, -1 - sweep], [40, -6 - sweep],
        [36, 1 - sweep], [29, 5 - sweep], [18, 8], [7, 8]]);
      line(g, 9, 6, 23, 3, 1, pearl);
      line(g, 26, 3, 36, 0 - sweep, 1, pearl);
      line(g, 21, 8, 31, 5 - sweep, 1, plum);
      g.restore();
    }

    // A veiled face glows beneath a faceted halo.
    const halo = [[-11, -11], [-13, -16], [-9, -24], [0, -28], [9, -24], [13, -16], [11, -11]];
    for (let i = 1; i < halo.length; i++) {
      line(g, ...halo[i - 1], ...halo[i], 3, darkGold);
      line(g, ...halo[i - 1], ...halo[i], 1, light);
    }
    solidShape(g, '#624653', [[-8, -9], [0, -15], [8, -9], [6, -2], [0, 2], [-6, -2]]);
    blocks(g, lightGold, [[-5, -8, 10, 2], [-7, -6, 14, 2], [-4, -4, 8, 1]]);
    blocks(g, pearl, [[-2, -10, 4, 2], [-3, -7, 6, 2], [-1, -3, 2, 2], [-1, -27, 2, 4]]);
    for (const dir of [-1, 1]) {
      line(g, dir * 15, -11, dir * 24, -16 + sweep, .5, '#ecc49a');
      line(g, dir * 25, -20 + sweep, dir * 29, -23 + sweep, .5, pearl);
      line(g, dir * 18, 8, dir * 32, 3 - sweep, .5, '#8b655e');
      pixel(g, dir * 9, -24, .75, .75, '#fff4bd');
    }
    blocks(g, '#fcf2d69a', [[-2, 14, .5, 11], [1, 15, .5, 8], [-3, 25, 6, .5]]);
  }

  function intervention(g, age, progress, struck, reduced, targets = []) {
    const descent = reduced ? 1 : Math.min(1, progress * 2.45);
    const settled = 1 - (1 - descent) ** 2;
    const alpha = Math.min(1, progress * 14, (1 - progress) * 5);
    if (alpha <= 0) return;
    const angels = [[140, 95, .82], [500, 95, .82], [320, 82, 1.12]];
    g.save();
    g.globalAlpha *= alpha;
    pixel(g, 0, 0, 640, 360, '#24204031');
    solidShape(g, '#d6a0a638', [[26, 0], [614, 0], [533, 38], [426, 49], [316, 44],
      [212, 49], [100, 34]]);
    solidShape(g, '#f4c98549', [[102, 0], [538, 0], [461, 24], [377, 29], [319, 39], [261, 29], [179, 24]]);
    solidShape(g, '#f8db9c51', [[190, 0], [450, 0], [376, 17], [319, 29], [264, 17]]);
    for (const [x, y] of angels) {
      solidShape(g, '#eab9a329', [[x - 24, 0], [x + 24, 0], [x + 46, y + 71], [x - 46, y + 71]]);
    }

    if (struck) {
      const count = Math.max(1, Math.min(9, targets.length));
      for (let i = 0; i < count; i++) {
        const impact = targets[Math.floor(i * targets.length / count)] ?? { x: 620, y: 246 };
        const x = Math.round(Math.max(8, Math.min(632, impact.x)));
        const y = Math.round(Math.max(88, Math.min(311, impact.y)));
        const source = angels[x < 223 ? 0 : x > 417 ? 1 : 2];
        const from = Math.round(source[0] + (x - source[0]) * .21);
        const top = source[1] + 18;
        solidShape(g, '#ecb5783c', [[from - 9, top], [from + 9, top], [x + 22, y], [x - 22, y]]);
        solidShape(g, '#ffdda379', [[from - 4, top], [from + 4, top], [x + 10, y], [x - 10, y]]);
        solidShape(g, '#fff1ccbc', [[from - 1, top], [from + 1, top], [x + 3, y], [x - 3, y]]);
        blocks(g, '#f9d99eab', [[x - 15, y - 2, 30, 3], [x - 10, y + 2, 20, 2]]);
        if (!reduced) {
          for (let spark = 0; spark < 5; spark++) {
            const rise = (Math.floor(age * 56) + spark * 15 + i * 7) % 31;
            pixel(g, x - 15 + spark * 7, y - 1 - rise, 1 + spark % 2, 2, '#fff3ce');
          }
        }
      }
    }

    const beat = Math.sin(age * 17);
    const formation = struck && sheet(g, 'seraph', 2, 353, 100, 147, 1, 240, reduced ? undefined : {
      sway: Math.sin(age * 5) * 2.7,
      lift: beat * 5,
      tilt: .025 * Math.sin(age * 8),
      squash: .045 * beat,
      stride: 2.5 * Math.sin(age * 17 + .9),
    });
    if (!formation) angels.forEach(([x, y, scale], index) => {
      const phase = age * 18 + index * 1.6;
      const flap = Math.sin(phase);
      const approach = 1 - settled;
      const drift = reduced ? 0 : Math.sin(age * 4 + index) * 3;
      const startX = x + (x - 320) * .19 * approach;
      const top = -48 + (y + 48) * settled + drift;
      const pose = reduced ? 0 : Number(flap > -.2);
      const tilt = reduced ? 0 : (320 - x) * .00068 * approach + .045 * flap;
      if (sheet(g, 'seraph', pose, startX, top, 73 * scale, x > 320 ? -1 : 1, undefined, reduced ? undefined : {
        sway: 3.2 * Math.cos(phase),
        lift: 4.5 * flap,
        tilt,
        squash: -.072 * flap,
        stride: 3.8 * Math.cos(phase + .3),
      })) return;
      g.save();
      g.translate(startX, top);
      g.rotate(tilt);
      g.scale(scale, scale);
      const wingFrame = reduced ? 0 : Math.round(flap);
      paint(g, 'seraph:' + wingFrame, 'seraph', 0, 0, 1, ctx => seraph(ctx, wingFrame));
      g.restore();
    });

    if (!reduced) {
      for (let i = 0; i < 17; i++) {
        const x = 56 + i * 107 % 533;
        const y = 12 + (i * 43 + Math.floor(age * 26)) % 172;
        blocks(g, '#ffe4b2a1', [[x, y, 1, 3], [x - 1, y + 1, 3, 1]]);
      }
    }
    g.restore();
  }

  function drawWizard(g, pose, casting, struck) {
    const robe = '#301e42';
    const violet = '#64437f';
    const trim = '#c18b85';
    const glow = '#c4f4dd';
    const step = [0, 1, 0, -1][pose];
    solidShape(g, ink, [[-7, -34], [9, -34], [13, -27], [13, -17], [20, -3],
      [18, 0], [8, -1], [1, 1], [-7, -1], [-18, 0], [-21, -4], [-13, -18], [-12, -26]]);
    solidShape(g, robe, [[-7, -31], [8, -32], [11, -25], [11, -16], [18, -4],
      [9, -3], [1, -1], [-7, -3], [-18, -2], [-11, -17], [-10, -26]]);
    solidShape(g, violet, [[-8, -29], [-3, -28], [-3, -20], [-6, -13], [-8, -7],
      [-14, -4], [-10, -14], [-8, -20]]);
    solidShape(g, '#8d648f', [[2, -27], [7, -29], [8, -22], [8, -17],
      [11, -7], [8, -5], [4, -11], [3, -18]]);
    solidShape(g, '#23192c', [[-2, -27], [5, -26], [3, -11], [8, -4], [1, -1], [-3, -5], [-2, -14]]);
    line(g, -10, -7, -14, -3, 1, trim);
    line(g, -1, -2, 6, -3, 1, trim);
    line(g, 9, -11, 12, -5, .5, '#d7a29b');
    line(g, -7.5, -25, -5, -18, .5, '#c192a1');
    line(g, -5, -18, -10.5, -6, .5, '#855f94');
    line(g, 4, -20, 6, -10, .5, '#c192a1');
    blocks(g, '#d8a19f', [[-10, -7, 1.5, .5], [-9, -9, 1, .5], [8.5, -8, .5, 1.5],
      [-5, -3.5, 1.5, .5], [6, -3.5, 1, .5]]);
    blocks(g, '#d3a784', [[-9, -24, 18, 2], [-7, -22, 14, .5]]);
    blocks(g, ink, [[-4, -23, 8, 4], [-12 - step, -3, 6, 4], [5 + step, -4, 7, 5]]);
    blocks(g, '#6d5167', [[-11 - step, -1, 5, 1], [5 + step, -2, 6, 1]]);
    blocks(g, trim, [[-3, -23, 6, 1], [-2, -21, 4, 1]]);
    pixel(g, -1, -22, 2, 2, glow);

    const wristY = casting ? -30 : -17;
    line(g, 7, -28, 14, wristY, 8, ink);
    line(g, 7, -28, 14, wristY, 5, violet);
    line(g, 9, -28, 13, wristY, 1, trim);
    solidShape(g, '#453056', [[-11, -31], [-15, -28], [-14, -18], [-9, -16], [-8, -22]]);
    blocks(g, '#aa8377', [[14, wristY - 2, 5, 5], [16, wristY - 3, 1, 2], [-11, -19, 3, 3]]);
    line(g, 21, -2, 15, -48, 4, ink);
    line(g, 21, -2, 15, -48, 2, '#8d6567');
    line(g, 19, -11, 16, -38, .5, '#eab89b');
    solidShape(g, ink, [[14, -61], [22, -56], [24, -50], [19, -43], [14, -41], [9, -45], [8, -52], [10, -58]]);
    solidShape(g, '#754883', [[14, -59], [21, -55], [22, -50], [18, -45], [15, -44], [11, -48], [11, -54]]);
    solidShape(g, casting ? '#80d9bf' : '#9a79ae', [[15, -56], [20, -52], [18, -47], [15, -46], [12, -51]]);
    line(g, 14, -53, 17, -49, .5, glow);
    line(g, 11, -55, 13, -58, 1, '#dbc0a9');
    line(g, 20, -55, 22, -51, .5, '#cf9cb5');
    line(g, 19, -46, 16, -44, .5, '#d3a784');
    pixel(g, 15, -55, 1, 2, '#eafbee');

    solidShape(g, ink, [[-11, -34], [-13, -42], [-10, -50], [-2, -56],
      [5, -55], [12, -48], [13, -39], [9, -34], [3, -32], [-8, -33]]);
    solidShape(g, '#654471', [[-10, -36], [-11, -42], [-8, -49], [-2, -54],
      [4, -53], [9, -47], [10, -40], [7, -36], [-6, -35]]);
    solidShape(g, '#947598', [[-9, -43], [-6, -49], [-2, -52], [3, -51],
      [-4, -46], [-6, -40], [-8, -38]]);
    solidShape(g, '#211826', [[-5, -42], [-1, -46], [5, -45], [9, -42], [6, -36], [0, -35], [-4, -38]]);
    line(g, -7.5, -45, -2.5, -51, .5, '#d5aebd');
    line(g, 2.5, -52, 7.5, -48, .5, '#c390ae');
    line(g, 0, -45, 5, -44, .5, '#c5a197');
    blocks(g, '#805b69', [[-3.5, -40, 1, 2.5], [-2.5, -38, 2, .5], [6, -41, 1, 1.5]]);
    blocks(g, glow, [[2, -42, 3, 1], [7, -43, 2, 1]]);
    blocks(g, '#aa8d8a', [[2, -38, 5, 1], [3, -37, 3, 1]]);
    if (struck) {
      g.globalCompositeOperation = 'source-atop';
      pixel(g, -30, -64, 60, 67, '#ffd5ad70');
      g.globalCompositeOperation = 'source-over';
    }
  }

  function wizard(g, x, y, options = {}) {
    const clock = Number(options.clock) || 0;
    const castFlag = options.casting ?? (options.attackPhase === 'warning' || options.attackPhase === 'cast' || options.attackPhase === 'charge');
    const casting = Boolean(castFlag);
    const struck = Number(options.flash) > .04;
    const direction = options.dir > 0 ? 1 : -1;
    const pose = options.reduced ? 0 : Math.floor(Math.max(0, clock) * 7) % 4;
    const castingPose = casting ? 1 : options.attackTimer > 7.65 ? 2 : 0;
    const gathering = Math.max(0, Math.min(1, Number(options.charge) || 0));
    const release = castingPose === 2 ? Math.max(0, Math.min(1, (options.attackTimer - 7.65) / .35)) : 0;
    const moving = options.motionSpeed > 1 || options.motionSpeed < -1;
    const motion = options.reduced ? undefined : casting
      ? { sway: 3.25 * gathering + 1.05 * Math.sin(clock * 10), tilt: .115 * gathering, squash: -.085 * gathering }
      : { sway: -2.35 * release + Math.sin(clock * 4.5) * 1.7, tilt: -.09 * release,
        squash: .095 * release + .032 * Math.sin(clock * 5), stride: moving ? 1.25 * Math.sin(clock * 12) : 0 };
    g.save();
    if (struck) g.globalAlpha *= .75;
    const drawn = sheet(g, 'wizard', castingPose, x, y, 62, direction, undefined, motion);
    g.restore();
    if (drawn) return;
    g.save();
    placeEnemyFallback(g, x, y, direction, motion, footprints.wizard[1]);
    paint(g, 'wizard:' + pose + ':' + casting + ':' + struck, 'wizard', 0, 0, direction,
      ctx => drawWizard(ctx, pose, casting, struck));
    g.restore();
    if (!casting) return;

    const ox = Math.round(x + direction * 16);
    const oy = Math.round(y - 51);
    const size = 8 + Math.round(7 * Math.max(0, Math.min(1, Number(options.charge) || 0)));
    g.save();
    g.globalAlpha *= .88;
    g.beginPath();
    g.ellipse(ox, oy, size, size * .72, 0, 0, Math.PI * 2);
    g.strokeStyle = '#b1ffcf';
    g.lineWidth = 1;
    g.stroke();
    if (!options.reduced) {
      for (let n = 0; n < 4; n++) {
        const angle = clock * 4 + n * Math.PI / 2;
        pixel(g, Math.round(ox + Math.cos(angle) * size), Math.round(oy + Math.sin(angle) * size * .72), 2, 2, '#f4ffe4');
      }
    }
    g.restore();
  }

  function wizardSeal(g, x, feet, clock = 0, reduced = false) {
    const cx = Math.round(x);
    const y = Math.round(feet);
    g.save();
    g.beginPath();
    g.ellipse(cx, y - 1, 18, 6, 0, 0, Math.PI * 2);
    g.fillStyle = '#462c5f8c';
    g.fill();
    g.strokeStyle = '#cba7ed';
    g.lineWidth = 1.5;
    g.stroke();
    const drift = reduced ? 0 : Math.round(Math.sin(clock * 10) * 4);
    for (const dir of [-1, 1]) {
      blocks(g, '#dbbbf3', [[cx + dir * (13 + drift), y - 20, 1.5, 12], [cx + dir * 16, y - 26, 1.5, 5]]);
      pixel(g, cx + dir * (16 - drift), y - 34, 2, 2, '#c2f6d4');
    }
    g.restore();
  }

  function dragonWing(g, lift, far) {
    const main = far ? '#47152d' : '#8f2638';
    const outer = far ? '#271426' : '#45172c';
    const inner = far ? '#884052' : '#dc6959';
    const bone = far ? '#641e37' : '#a73b44';
    solidShape(g, ink, [[-16, 5], [-44, -30], [-82, -62 + lift], [-147, -85 + lift],
      [-134, -63 + lift], [-139, -39 + lift], [-119, -45 + lift], [-101, -32 + lift],
      [-111, -12 + lift], [-96, -20 + lift], [-86, -23 + lift], [-70, -12 + lift], [-73, 7],
      [-53, -4], [-46, -3], [-28, 9]]);
    solidShape(g, outer, [[-20, 3], [-47, -32], [-84, -61 + lift], [-138, -76 + lift],
      [-127, -60 + lift], [-129, -43 + lift], [-115, -45 + lift], [-97, -33 + lift],
      [-103, -19 + lift], [-84, -25 + lift], [-67, -12 + lift], [-66, -1],
      [-48, -7], [-28, 6]]);
    solidShape(g, main, [[-22, 1], [-49, -32], [-85, -61 + lift], [-134, -73 + lift],
      [-123, -59 + lift], [-126, -46 + lift], [-112, -46 + lift], [-95, -34 + lift],
      [-101, -24 + lift], [-83, -28 + lift], [-64, -14 + lift], [-60, -3], [-45, -8]]);
    solidShape(g, outer, [[-25, 1], [-62, -22 + lift], [-101, -31 + lift],
      [-123, -57 + lift], [-113, -45 + lift], [-91, -34 + lift], [-75, -24 + lift],
      [-58, -13 + lift], [-43, -7]]);
    line(g, -134, -74 + lift, -82, -60 + lift, 2, inner);
    line(g, -82, -60 + lift, -44, -32, 2, inner);
    line(g, -44, -32, -19, 3, 2, inner);
    line(g, -96, -32 + lift, -52, -18 + lift, 1, inner);
    line(g, -67, -11 + lift, -48, -13 + lift, 1, inner);
    line(g, -129, -44 + lift, -116, -45 + lift, 1, inner);
    solidShape(g, bone, [[-135, -72 + lift], [-77, -56 + lift], [-43, -30],
      [-28, -3], [-50, -31], [-84, -56 + lift], [-133, -68 + lift]]);
    line(g, -91, -51 + lift, -106, -22 + lift, 1.5, bone);
    line(g, -68, -42 + lift, -75, -11 + lift, 1.5, bone);
    line(g, -48, -30, -57, -6, 1.5, bone);
    line(g, -112, -62 + lift, -128, -48 + lift, 1, outer);
    line(g, -92, -54 + lift, -99, -34 + lift, 1, outer);
    line(g, -69, -44 + lift, -73, -20 + lift, 1, outer);
    line(g, -47, -29, -49, -10, 1, outer);
    if (!far) {
      line(g, -124, -66 + lift, -97, -56 + lift, .5, '#ffb483');
      line(g, -82, -53 + lift, -63, -41 + lift, .5, '#ffb483');
      line(g, -52, -35, -44, -27, .5, '#ffb483');
      blocks(g, '#a63d53', [[-123, -57 + lift, 3, 1], [-113, -52 + lift, 3, .5],
        [-98, -44 + lift, 3.5, 1], [-84, -36 + lift, 2.5, .5], [-66, -28 + lift, 3, 1]]);
    }
  }

  function dragonScales(g, x, y, columns, rows, rise, color, sheen) {
    for (let row = 0; row < rows; row++) {
      const start = x + (row % 2) * 3;
      for (let col = 0; col < columns; col++) {
        const px = start + col * 7;
        const py = y + row * 5 + Math.round(col * rise);
        line(g, px, py, px + 3, py + 2, 1, color);
        line(g, px + 3, py + 2, px + 6, py, 1, color);
        if ((row + col) % 3 === 0) pixel(g, px + 2, py - 1, 2, .5, sheen);
      }
    }
  }

  function drawDragon(g, pose, pinned) {
    const wing = pinned ? 16 : [0, 9, 0, -10][pose];
    const carmine = '#831d31';
    const lightRed = '#c43a37';
    const ember = '#f98351';

    g.save();
    g.translate(5, 5);
    g.scale(.89, .82);
    dragonWing(g, wing, true);
    g.restore();
    // Tail, four claws, and a thick S-shaped neck place the silhouette in flight.
    solidShape(g, ink, [[-30, 23], [-57, 34], [-88, 39], [-116, 35], [-142, 20], [-150, 6],
      [-134, 13], [-114, 22], [-96, 24], [-68, 17], [-42, 5], [-11, 3], [17, 7], [45, 13],
      [55, 20], [48, 36], [39, 43], [16, 39], [-2, 37], [-18, 39], [-35, 41], [-46, 37]]);
    solidShape(g, '#512134', [[-31, 24], [-60, 32], [-88, 36], [-115, 32], [-141, 18], [-145, 10],
      [-133, 16], [-114, 25], [-92, 27], [-65, 20], [-42, 8], [-9, 5], [18, 9], [42, 16],
      [51, 22], [46, 33], [37, 40], [18, 35], [-2, 34], [-20, 36], [-35, 38], [-44, 35]]);
    solidShape(g, carmine, [[-147, 11], [-128, 22], [-110, 30], [-85, 32], [-63, 24],
      [-40, 14], [-15, 9], [10, 11], [33, 17], [47, 21], [45, 28], [26, 31],
      [1, 28], [-23, 32], [-57, 34], [-87, 36], [-115, 32], [-137, 21]]);
    line(g, -132, 18, -110, 27, 1, lightRed);
    line(g, -109, 27, -85, 29, 1.5, lightRed);
    dragonScales(g, -112, 28, 5, 1, .2, '#4e172b', '#d26352');
    for (const [x, y] of [[-114, 27], [-81, 31], [-61, 25], [-46, 19]]) {
      line(g, x, y - 2, x - 2, y + 4, 1, '#eb7860');
    }
    for (const [x, span, depth] of [[18, 19, 8], [-25, 14, 11]]) {
      const knee = 42 + (pinned ? 0 : pose % 2) * 4;
      solidShape(g, ink, [[x - 16, 25], [x, 26], [x + span, knee], [x + span + 1, knee + 4],
        [x + span + 13, knee + 7], [x + span + 15, knee + depth], [x + span - 8, knee + depth + 2], [x + 5, knee + 1]]);
      solidShape(g, '#873042', [[x - 13, 27], [x - 1, 28], [x + span - 2, knee], [x + span - 2, knee + 4],
        [x + span + 10, knee + 8], [x + span - 7, knee + depth - 1], [x + 4, knee + 1]]);
      line(g, x + 3, knee - 11, x + span - 4, knee - 2, 1.5, lightRed);
      blocks(g, '#eac5a5', [[x + span + 3, knee + 8, 4, 2], [x + span + 9, knee + 8, 3, 2], [x + span - 2, knee + 9, 3, 1]]);
    }

    solidShape(g, ink, [[-37, 9], [-18, -6], [1, -11], [19, -16], [30, -29],
      [33, -50], [40, -62], [52, -70], [70, -67], [80, -57], [90, -51], [115, -48],
      [124, -38], [119, -25], [110, -18], [112, -12], [100, -5], [83, -5], [73, -8],
      [69, 11], [60, 24], [43, 36], [4, 35], [-11, 34], [-35, 28], [-47, 25], [-48, 18]]);
    solidShape(g, carmine, [[-43, 19], [-31, 10], [-16, -3], [3, -7], [22, -13], [32, -28],
      [36, -49], [44, -61], [53, -67], [67, -63], [76, -53], [88, -48], [114, -45],
      [122, -37], [116, -27], [106, -20], [107, -13], [99, -8], [84, -8], [70, -12],
      [66, 10], [57, 22], [42, 33], [5, 32], [-11, 29], [-34, 26], [-43, 23]]);
    solidShape(g, lightRed, [[-38, 18], [-25, 12], [-13, 1], [6, -2], [25, -9], [37, -26],
      [39, -46], [47, -57], [55, -62], [66, -58], [70, -52], [59, -50], [53, -44],
      [48, -27], [43, -10], [34, 0], [20, 8], [-5, 17], [-18, 22], [-33, 23]]);
    solidShape(g, '#b8333e', [[48, -38], [51, -50], [59, -57], [71, -54], [82, -48],
      [114, -42], [119, -36], [115, -29], [108, -26], [98, -27], [83, -30], [67, -28], [58, -27]]);
    solidShape(g, '#db7655', [[73, -37], [85, -43], [113, -40], [118, -35], [112, -32], [102, -32], [91, -35]]);
    solidShape(g, '#dc704b', [[83, -9], [68, -14], [59, -4], [56, 9], [47, 23],
      [32, 29], [8, 29], [12, 24], [38, 18], [47, 7], [50, -8], [56, -19], [70, -24], [85, -22]]);
    for (const [x, y, ex, ey] of [[9, 28, 28, 24], [30, 27, 47, 15], [47, 13, 55, 3],
      [52, 4, 61, -6], [56, -8, 65, -16], [66, -14, 78, -13]]) {
      line(g, x, y, ex, ey, 1.5, '#6a3140');
      line(g, x + 3, y - 1, ex, ey - 1, .5, '#fba76d');
    }
    solidShape(g, '#5d182c', [[-23, 24], [-10, 18], [18, 8], [31, 0], [52, -27],
      [49, -16], [41, -3], [26, 12], [8, 20], [-1, 28]]);
    dragonScales(g, -33, 14, 8, 2, -.44, '#541429', '#de5747');
    dragonScales(g, -13, 21, 5, 1, -.56, '#310f22', '#b7313b');
    dragonScales(g, 33, -19, 3, 2, -2.05, '#641529', '#fe7c56');
    dragonScales(g, 39, -38, 2, 2, -1.45, '#68152b', '#ee5f47');
    for (const [x, y] of [[-32, 18], [-12, 9], [9, 3], [24, -4], [40, -26], [44, -47]]) {
      pixel(g, x, y, 2.5, .5, '#ff794f');
    }

    // Jagged dorsal spines and burnt-ivory horns crown the red head.
    for (const [x, y, w, h] of [[-24, 2, 7, 11], [-9, -5, 8, 13], [8, -9, 8, 14],
      [22, -17, 8, 13], [32, -33, 7, 12], [35, -49, 6, 11]]) {
      solidShape(g, ink, [[x - 3, y + 4], [x - 7, y - h], [x + w, y + 3]]);
      solidShape(g, '#cf6e52', [[x - 2, y + 3], [x - 5, y - h + 4], [x + w - 3, y + 2]]);
      line(g, x - 4, y - h + 5, x + w - 4, y + 1, .5, '#ffb183');
    }
    solidShape(g, ink, [[51, -62], [45, -75], [29, -85], [16, -84], [24, -94], [38, -93],
      [53, -81], [63, -61], [63, -57]]);
    solidShape(g, '#bb8065', [[53, -62], [48, -76], [29, -87], [22, -86], [27, -91], [37, -91],
      [51, -80], [60, -64], [60, -59]]);
    line(g, 29, -89, 46, -82, 1, '#f1b58d');
    solidShape(g, ink, [[66, -61], [69, -76], [63, -88], [74, -87], [82, -78], [78, -61], [72, -55]]);
    solidShape(g, '#da9677', [[69, -62], [72, -76], [68, -85], [75, -84], [79, -78], [76, -62], [72, -58]]);
    line(g, 71, -83, 75, -75, 1, '#ffe3b2');
    for (const [x, y, dx, dy] of [[32, -90, 2, 3], [41, -86, -1, 4], [49, -80, -2, 5],
      [54, -74, -4, 4], [59, -66, -4, 2], [76, -81, -4, 2], [78, -74, -5, 1], [76, -66, -4, 1]]) {
      line(g, x, y, x + dx, y + dy, 1, '#70293c');
    }
    solidShape(g, '#351020', [[52, -54], [62, -59], [71, -54], [79, -49], [99, -46],
      [87, -41], [78, -41], [72, -33], [63, -32], [55, -40]]);
    solidShape(g, '#ae2c35', [[54, -52], [62, -56], [70, -52], [76, -47], [88, -45],
      [79, -44], [71, -43], [61, -47], [56, -45]]);
    line(g, 54, -52, 62, -56, 1, '#ef624a');
    line(g, 63, -55, 73, -49, 1, '#e34b40');
    solidShape(g, pinned ? '#b5846c' : '#ffae4d', [[59, -41], [65, -44], [74, -41],
      [71, -37], [66, -36], [62, -38]]);
    pixel(g, 68, -43, 1.5, 6, '#2b101e');
    pixel(g, 64, -41, 2, .75, pinned ? '#d9ac8b' : '#fff1aa');
    line(g, 74, -36, 82, -31, 2, '#4e172b');
    dragonScales(g, 83, -40, 4, 1, .33, '#812034', '#fc7551');
    blocks(g, '#5d2235', [[111, -38, 5, 3], [108, -39, 2, 1]]);
    pixel(g, 111, -39, 4, .75, ember);
    solidShape(g, '#260f20', [[72, -26], [83, -27], [99, -25], [117, -29], [114, -21],
      [106, -16], [95, -14], [83, -16], [76, -20]]);
    solidShape(g, '#75142c', [[77, -22], [83, -23], [101, -21], [112, -25],
      [109, -19], [101, -16], [91, -16], [83, -18]]);
    for (const [x, y, height] of [[79, -25, 4], [86, -25, 6], [93, -24, 4], [101, -25, 5], [109, -27, 7]]) {
      solidShape(g, '#e0b386', [[x, y], [x + 4, y - 1], [x + 1, y + height]]);
      line(g, x + .5, y, x + 1, y + height - 1, .5, '#ffe3ac');
    }
    for (const [x, y] of [[83, -16], [92, -15], [101, -16]]) {
      solidShape(g, '#e4a775', [[x, y], [x + 3, y], [x + 2, y - 3]]);
    }
    blocks(g, '#dc5744', [[98, -13.5, 7, .5], [79, -16, 6, .5], [43, -43, 2, 4]]);

    g.save();
    g.translate(-13, 8);
    dragonWing(g, wing, false);
    g.restore();
    blocks(g, ember, [[-14, 10, 8, 1], [-18, 13, 7, 1.5], [-10, 15, 4, 1], [-19, 18, 7, 1]]);
  }

  function largeDragon(g, x, y, scale, pose, pinned, direction, sheetPose, motion) {
    if (sheet(g, 'dragon', sheetPose, x, y, (pinned ? 73 : 137) * scale, direction, 217 * scale, motion)) return true;
    g.save();
    placeEnemyFallback(g, x, y, direction, motion, footprints.dragon[1]);
    g.scale(scale, scale * (pinned ? .59 : 1));
    paint(g, 'crimson-dragon:' + pose + ':' + pinned, 'dragon', 0, 0, direction,
      ctx => drawDragon(ctx, pose, pinned));
    g.restore();
    return false;
  }

  function drawMichael(g) {
    const gold = '#e2af68';
    const pearl = '#fff1d2';
    const shade = '#8b829f';
    for (const dir of [-1, 1]) {
      g.save();
      g.scale(dir, 1);
      const dip = dir < 0 ? 6 : 0;
      solidShape(g, '#563c5a', [[5, -12], [22, -32], [43, -45 - dip], [65, -65 - dip],
        [73, -68 - dip], [68, -54 - dip], [61, -42 - dip], [65, -43 - dip], [57, -30 - dip],
        [58, -31 - dip], [47, -20 - dip], [38, -20 - dip], [38, -16 - dip], [27, -10], [11, 0]]);
      solidShape(g, shade, [[7, -11], [23, -29], [44, -43 - dip], [65, -63 - dip],
        [70, -66 - dip], [66, -55 - dip], [58, -42 - dip], [62, -44 - dip], [54, -32 - dip],
        [46, -23 - dip], [34, -18 - dip], [26, -11], [12, -3]]);
      solidShape(g, '#d8c6c1', [[9, -11], [26, -31], [46, -45 - dip], [67, -63 - dip],
        [63, -51 - dip], [56, -42 - dip], [48, -36 - dip], [47, -31 - dip], [36, -22 - dip],
        [32, -19 - dip], [21, -13]]);
      solidShape(g, pearl, [[13, -13], [30, -32], [47, -45 - dip], [65, -61 - dip],
        [61, -52 - dip], [52, -46 - dip], [48, -41 - dip], [37, -34 - dip], [26, -27]]);
      for (const [x, y, tipX, tipY] of [[43, -42, 63, -45], [38, -37, 57, -33], [29, -29, 47, -24], [23, -24, 35, -18]]) {
        line(g, x, y - dip, tipX, tipY - dip, 1, pearl);
        line(g, x, y + 3 - dip, tipX - 2, tipY + 2 - dip, 1, '#af98a8');
      }
      g.restore();
    }

    solidShape(g, '#43243e', [[-10, -25], [-3, -28], [9, -23], [15, -12], [15, 6],
      [28, 27], [13, 30], [0, 27], [-17, 31], [-29, 22], [-19, 7], [-22, -5]]);
    solidShape(g, '#9f4351', [[-10, -21], [-18, -6], [-17, 9], [-26, 22], [-15, 28],
      [-9, 23], [-1, 21], [8, 25], [19, 26], [13, 17], [9, 11], [-4, 8]]);
    line(g, -22, 23, -13, 19, 1, gold);
    line(g, -17, -8, -23, 18, 1.5, '#d67574');

    solidShape(g, ink, [[-7, 0], [8, -1], [10, 11], [14, 14], [15, 24], [20, 33],
      [14, 38], [8, 34], [4, 24], [0, 22], [-5, 28], [-12, 35], [-19, 35], [-18, 29], [-10, 16]]);
    solidShape(g, '#777a97', [[-8, 16], [-2, 8], [5, 9], [9, 15], [12, 19], [13, 26],
      [17, 33], [14, 35], [10, 32], [8, 24], [1, 18], [-2, 23], [-8, 29], [-13, 33], [-16, 33]]);
    line(g, -7, 17, -1, 11, 2, pearl);
    line(g, 9, 19, 15, 34, 1.5, gold);
    line(g, -11, 27, -16, 33, 1, gold);

    solidShape(g, ink, [[-10, -22], [-5, -25], [4, -26], [13, -23], [19, -17], [16, -11],
      [13, -7], [9, 9], [0, 14], [-8, 8], [-12, -10], [-17, -14]]);
    solidShape(g, '#617288', [[-12, -15], [-8, -20], [-3, -23], [4, -23], [12, -20],
      [15, -15], [12, -13], [8, 6], [0, 10], [-6, 6], [-10, -11]]);
    solidShape(g, '#b8c5cb', [[-9, -14], [-5, -19], [2, -18], [8, -19], [11, -15], [8, -10],
      [4, -9], [3, -2], [0, 5], [-4, 2], [-6, -8]]);
    blocks(g, gold, [[-13, -16, 5, 2], [10, -17, 5, 2], [-5, 1, 11, 2], [-5, 5, 9, 1]]);
    blocks(g, pearl, [[-6, -19, 2, 3], [3, -13, 4, .5], [0, -9, 1, 7], [-3, -7, 7, .5]]);
    line(g, 11, -16, 21, -4, 8, ink);
    line(g, 11, -16, 21, -4, 5, '#b4bdcc');
    line(g, 14, -13, 20, -6, 1, pearl);
    line(g, -12, -17, -8, -9, 7, ink);
    line(g, -8, -9, 16, -3, 5, ink);
    line(g, -8, -9, 16, -3, 2.5, '#c7cacd');

    const halo = [[-10, -32], [-10, -38], [-5, -43], [2, -46], [9, -42], [12, -37], [12, -31]];
    for (let i = 1; i < halo.length; i++) {
      line(g, ...halo[i - 1], ...halo[i], 4, '#74495c');
      line(g, ...halo[i - 1], ...halo[i], 2, gold);
    }
    line(g, -5, -44, 2, -46, 1, pearl);
    solidShape(g, ink, [[-6, -25], [-8, -34], [-4, -38], [3, -40], [8, -36],
      [11, -30], [7, -23], [3, -21], [-3, -23]]);
    solidShape(g, '#d59a70', [[-4, -25], [-6, -33], [-2, -37], [4, -37],
      [7, -34], [9, -30], [5, -25], [3, -23]]);
    solidShape(g, '#b17451', [[-5, -26], [-7, -32], [-6, -37], [-1, -39], [6, -39],
      [8, -34], [3, -34], [0, -32], [-2, -26]]);
    line(g, -5, -35, 3, -37, 2, gold);
    pixel(g, 4, -31, 2, 1, '#3c2935');
    pixel(g, 5, -28, 2, .5, pearl);

    // Hands braced on the solid crossguard and a vertical sword that reaches the floor.
    solidShape(g, '#60445f', [[16, -10], [22, -11], [25, 4], [23, 7], [25, 13],
      [22, 44], [17, 56], [16, 12], [16, 6]]);
    solidShape(g, '#76a4cb', [[19, 10], [23, 10], [21, 43], [17, 51]]);
    solidShape(g, pearl, [[18, 10], [22, 10], [20, 41], [17, 50]]);
    line(g, 22, 11, 20, 43, 1.5, '#c2f2f8');
    line(g, 12, 6, 30, 8, 4, '#64384c');
    line(g, 12, 6, 30, 8, 2, gold);
    line(g, 15, 5, 25, 6, 1, pearl);
    blocks(g, '#d5a07c', [[16, -4, 5, 4], [19, -1, 5, 4]]);
    for (const dir of [-1, 1]) {
      line(g, dir * 15, -14, dir * 34, -26, .5, '#f2d4b8');
      line(g, dir * 39, -33, dir * 49, -42, .5, '#ffefd4');
      pixel(g, dir * 13, -16.5, 1, .75, pearl);
    }
    blocks(g, '#8ca7b7', [[-5, -15, 5, .5], [2, -11, 4, .5], [-2, 7, 4, .5]]);
    blocks(g, '#f3d9a8', [[-2, -17, 1, 6], [-4, -15, 5, 1], [11, -15.5, 2, .5]]);
    line(g, 17.5, 12, 17.5, 37, .5, '#fbfff6');
  }

  function drawStormSkull(g, x, y, scale) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(scale, scale);
    solidShape(g, '#33263d', [[-8, -8], [-5, -12], [5, -12], [9, -8], [9, 0], [6, 2],
      [5, 8], [-5, 8], [-5, 3], [-9, 1], [-9, -5]]);
    solidShape(g, '#b9a5a8', [[-7, -7], [-4, -10], [4, -10], [7, -7], [7, 0], [4, 1],
      [4, 6], [-4, 6], [-4, 1], [-7, 0]]);
    solidShape(g, '#f4d8c1', [[-6, -6], [-3, -9], [2, -9], [5, -7], [5, -2], [3, 0], [-4, 0], [-6, -2]]);
    solidShape(g, '#3f283d', [[-7, -5], [-2, -4], [-2, -1], [-5, 0], [-7, -2]]);
    solidShape(g, '#37243a', [[1, -4], [6, -5], [6, -2], [4, 0], [1, -1]]);
    solidShape(g, '#694459', [[0, -2], [1.5, 2], [-1.5, 2]]);
    blocks(g, '#64435c', [[-2, 3, 1, 3], [1, 2, 1, 4], [-4, 4, 1, 2]]);
    blocks(g, '#fb9366', [[-5, -3, 1, 1], [3, -3, 1, 1]]);
    blocks(g, '#fff3cb', [[-4, -8, 4, .5], [3, -7, 1, .5], [-3, 4, 1, .5], [2, 3, 1, .5]]);
    g.restore();
  }

  function skullTornado(g, x, motion, reduced) {
    g.save();
    solidShape(g, '#20132492', [[x - 104, 92], [x - 68, 68], [x + 19, 61], [x + 79, 91],
      [x + 53, 141], [x + 44, 178], [x + 35, 202], [x + 29, 245], [x + 10, 278],
      [x - 16, 280], [x - 29, 244], [x - 37, 201], [x - 55, 187], [x - 66, 145], [x - 79, 113]]);
    solidShape(g, '#8a34583b', [[x - 74, 84], [x + 39, 67], [x + 59, 115], [x + 34, 160],
      [x + 29, 213], [x + 8, 271], [x - 8, 270], [x - 16, 225], [x - 26, 164], [x - 49, 118]]);
    for (let i = 0; i < 10; i++) {
      const row = i / 9;
      const drift = Math.round(Math.sin(motion * 5 + i) * 11);
      const center = x + drift + (row - .45) * 29;
      const spread = 78 - row * 57;
      const y = 81 + row * 188;
      const start = motion * 6 + i * 1.8;
      g.beginPath();
      g.ellipse(center, y, spread, 12 - row * 6, -.11, start, start + Math.PI * 1.46);
      g.strokeStyle = i % 3 === 0 ? '#ff94617d' : '#b7739996';
      g.lineWidth = i % 3 === 0 ? 4 : 2;
      g.stroke();
      g.beginPath();
      g.ellipse(center, y, spread - 5, 10 - row * 5, -.11, start + .4, start + 1.65);
      g.strokeStyle = '#ffd8a694';
      g.lineWidth = .75;
      g.stroke();
      pixel(g, center + Math.round(Math.cos(start) * spread), y, 3, 1, '#ffc58f99');
    }
    const count = reduced ? 9 : 15;
    for (let i = 0; i < count; i++) {
      const fly = motion * 9 + i * 2.39;
      const rise = (i * 37 + motion * 65) % 178;
      const orbit = 20 + rise * .29;
      const sx = x + Math.cos(fly) * orbit + rise * .09;
      const sy = 260 - rise + Math.sin(fly) * 12;
      drawStormSkull(g, sx, sy, .50 + (1 + Math.sin(fly)) * .39);
    }
    if (!reduced) {
      for (let i = 0; i < 11; i++) {
        const height = (i * 43 + motion * 96) % 194;
        const orbit = 25 + height * .38;
        const wisp = x + Math.round(Math.cos(i * 1.71 + motion * 7) * orbit);
        const y = 267 - height;
        line(g, wisp, y, wisp + 4, y - 3, .75, i % 3 ? '#ffab7993' : '#fff3aeab');
      }
    }
    g.restore();
  }

  function dragonHeat(g, headX, y, motion, heat, reduced) {
    const glow = g.createRadialGradient(headX - 7, y, 1, headX - 7, y, 50 + heat * 18);
    glow.addColorStop(0, '#ff692f55');
    glow.addColorStop(.33, '#dc3c3752');
    glow.addColorStop(1, '#721c4d00');
    g.save();
    g.globalAlpha *= .3 + heat * .7;
    pixel(g, headX - 84, y - 68, 150, 136, glow);
    for (let i = 0; i < (reduced ? 4 : 14); i++) {
      const age = (i * .127 + motion * .85) % 1;
      const x = Math.round(headX - 6 - age * (36 + (i % 5) * 4));
      const sy = Math.round(y - age * (7 + (i % 4) * 8) + Math.sin(i * 3.9) * 4);
      const color = age < .3 ? '#ffe19f' : age < .68 ? '#e87448bd' : '#b84b663e';
      pixel(g, x, sy, age < .44 ? 2 : 1, age < .3 ? 1.5 : 1, color);
      if (age < .24 && !reduced) pixel(g, x + 3, sy, 3, .5, '#d95e4a95');
    }
    g.restore();
  }

  function dragonEvent(g, { phase, age = 0, progress = 0, reduced = false } = {}) {
    const passed = Math.max(0, Math.min(1, progress));
    const motion = reduced ? 0 : Math.max(0, age);
    const pose = Math.floor(motion * 8) % 4;
    const flap = Math.sin(motion * 12);
    g.save();
    if (phase === 'challenge') {
      const arrival = reduced ? 1 : Math.min(1, passed * 4);
      const x = 475 + 143 * (1 - arrival) ** 2;
      const y = 139 + Math.sin(motion * 5) * 5;
      pixel(g, 0, 0, 640, 360, '#50163931');
      const body = reduced ? undefined : { tilt: .077 * flap, squash: -.105 * flap, stride: 5.2 * flap };
      const illustrated = largeDragon(g, x, y, 1.07, pose, false, -1, Number(passed >= .18), body);
      dragonHeat(g, x - 112, y + (illustrated ? 24 : -18), motion, passed, reduced);
    } else if (phase === 'failure') {
      const cross = reduced ? .47 : passed;
      const x = 756 - cross * 900;
      g.globalAlpha *= Math.min(1, .6 + passed * 4, (1 - passed) * 9);
      pixel(g, 0, 0, 640, 360, '#42123669');
      skullTornado(g, x + 24, motion, reduced);
      const y = 146 + Math.sin(motion * 5) * 12;
      const body = reduced ? undefined : { sway: -4.4, tilt: -.125 + .045 * flap, squash: .07 * flap, stride: 4 * flap };
      const illustrated = largeDragon(g, x, y, 1.08, pose, false, -1, 2, body);
      dragonHeat(g, x - 112, illustrated ? y + 24 : 121, motion, .8, reduced);
    } else if (phase === 'success') {
      const nearFloor = reduced ? 1 : Math.min(1, passed / .44);
      const impact = nearFloor ** 2;
      const pinned = nearFloor >= 1;
      const x = 475 - 128 * nearFloor;
      const y = 139 + 109 * impact;
      const angelX = 337;
      const angelY = -54 + 281 * (1 - (1 - nearFloor) ** 2);
      g.globalAlpha *= Math.min(1, .72 + 4 * passed, (1 - passed) * 6.5);
      pixel(g, 0, 0, 640, 360, '#30284133');
      solidShape(g, '#f2c89240', [[272, 0], [402, 0], [394, 280], [311, 280]]);
      solidShape(g, '#fff0bd39', [[311, 0], [362, 0], [370, 279], [329, 279]]);
      const brace = Math.max(0, 1 - (passed - .44) * 5);
      const body = reduced ? undefined : pinned ? { squash: .095 * brace * Math.abs(flap), sway: 2.6 * brace * flap }
        : { sway: 3.8 * impact, tilt: .2 * impact, squash: -.07 * flap, stride: 4.8 * flap };
      largeDragon(g, x, y, 1.07, pose, pinned, -1, Number(!pinned), body);
      const angelPose = passed < .2 ? 0 : passed < .37 ? 1 : passed < .64 ? 2 : 0;
      if (!sheet(g, 'michael', angelPose, angelX, angelY - 5, 120, 1, undefined,
        michaelMotion(angelPose, nearFloor, motion, reduced))) {
        paint(g, 'michael', 'michael', angelX, angelY, 1, drawMichael);
      }
      if (pinned) {
        const flare = reduced ? 1 : Math.max(.25, 1 - (passed - .44) * 2.1);
        const length = Math.round(47 * flare);
        const floor = 280;
        line(g, angelX + 17, floor - 42, angelX + 17, floor, 2, '#d6f5f48f');
        g.beginPath();
        g.ellipse(angelX + 17, floor, length, length * .20, 0, 0, Math.PI * 2);
        g.strokeStyle = '#fff4bd';
        g.lineWidth = 2;
        g.stroke();
        if (!reduced) {
          for (let i = 0; i < 9; i++) {
            const rise = (i * 17 + motion * 72) % 43;
            const sparkX = Math.round(angelX + 17 + (i - 4.5) * 12 * flare);
            const sparkY = Math.round(floor - rise);
            blocks(g, '#ffda9d', [[sparkX, sparkY, 1, 5], [sparkX - 1.5, sparkY + 2, 4, 1]]);
          }
        }
      }
    }
    g.restore();
  }

  function flag(g, x, y, progress = 1, clock = 0, reduced = false) {
    const rise = Math.max(0, Math.min(1, progress));
    const top = -Math.round(68 * rise);
    const pose = reduced || rise < .75 ? 0 : [0, 1, 2, 1][Math.floor(clock * 5) % 4];
    g.save();
    g.beginPath();
    g.rect(x - 30, y - 93, 98, 96);
    g.clip();
    const drawn = sheet(g, 'banner', pose, x, y + Math.round(91 * (1 - rise)), 91);
    g.restore();
    if (drawn) return;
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

  function aircraft(g, type, pose, x, y) {
    return sheet(g, type, pose, x, y, type === 'plane' ? 45 : 28);
  }

  function raiderBurst(g, hazard) {
    const remaining = hazard.life / hazard.duration;
    g.save();
    g.globalAlpha *= Math.min(1, remaining * 2.1);
    sheet(g, 'raider', 3, hazard.x, hazard.y + 3, 60 - remaining * 25);
    g.restore();
  }

  function goblinEscape(g, goblin, elapsed, reduced = false) {
    g.save();
    g.globalAlpha *= Math.min(1, (0.55 - elapsed) * 4);
    const collecting = elapsed < .16;
    const dip = Math.sin(Math.PI * elapsed / .16);
    const body = reduced ? undefined : collecting
      ? { sway: -2 * dip, squash: .11 * dip }
      : enemyMotion({ kind: 'goblin' }, elapsed, 0, 0);
    sheet(g, 'goblin', collecting ? 2 : 3, goblin.x, goblin.y, 23, goblin.dir, undefined, body);
    g.restore();
  }

  return { knight, enemy, wizard, wizardSeal, dragonEvent, flag, collectible, shield, bishop, blessing, intervention,
    aircraft, raiderBurst, goblinEscape };
})();
