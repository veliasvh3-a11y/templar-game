/* Projectile simulation and enemy attacks for the canvas game. */
window.TemplarCombat = (() => {
  const weapons = [
    { name: 'Fusil', price: 0, interval: 0.18, range: 500, speed: 535, damage: 1.55, color: '#ffdb83', description: 'Disparo preciso de largo alcance.' },
    { name: 'Ametralladora', price: 28, interval: 0.078, range: 365, speed: 435, damage: 0.90, color: '#fff0b0', description: 'Cadencia alta y fuego de supresión. Frena a la infantería.' },
    { name: 'Bazuca', price: 42, interval: 0.84, range: 475, speed: 270, damage: 9.5, color: '#ffa454', description: 'Estallido de área contra grupos. Recarga lenta.' },
    { name: 'Lanzallamas', price: 36, interval: 0.115, range: 124, speed: 270, damage: 0.57, color: '#ff7749', description: 'Cono de corto alcance que deja al objetivo ardiendo.' }
  ];

  const playerSpeed = 168;
  const enemyDamage = amount => Math.round(amount * 1.4);
  const bestiary = {
    merc:   { hp: 6, width: 22, height: 33, speed: 43, touchDamage: 7 },
    goblin: { hp: 4, width: 22, height: 24, speed: playerSpeed * 2.5, touchDamage: 0 },
    pig:    { hp: 16, width: 67, height: 33, speed: 60, touchDamage: 17 },
    demon:  { hp: 9, width: 27, height: 30, speed: 72, touchDamage: 9 },
    titan:  { hp: 35, width: 46, height: 69, speed: 30, touchDamage: 22 },
    wizard: { hp: 16, width: 29, height: 43, speed: 54, touchDamage: 7 },
    boss:   { hp: 170, width: 58, height: 78, speed: 25, touchDamage: 25 }
  };

  const hordeHealth = { merc: 1.8, goblin: 1.65, pig: 1.55, demon: 1.75, titan: 1.55, boss: 1.38 };
  const flameSpread = [-0.32, -0.16, 0, 0.16, 0.32];
  const straight = [0];
  const scoutBurstRadius = 61;
  const scoutWarning = 0.86;
  const bombWarning = 0.64;
  const demonBreath = { warning: 0.63, duration: 0.84, reach: 275, spread: 0.34 };

  const mercRoles = ['rifle', 'raider', 'rifle', 'sharpshooter', 'guard', 'raider', 'rifle', 'rifle'];

  const mercTactics = {
    rifle: { stop: 105, range: 330, warning: 0.30 },
    raider: { stop: 65, range: 170, warning: 0.38 },
    sharpshooter: { stop: 205, range: 390, warning: 0.75 },
    guard: { stop: 92, range: 240, warning: 0.48 }
  };

  const cityBosses = [
    ['El Vigía de la Aguja', 'fan'],
    ['El Ariete del Estrecho', 'charge'],
    ['El Artillero del Puerto', 'siege'],
    ['El Centinela de la Torre', 'lanes'],
    ['El Ojo de Hierro', 'beam'],
    ['El Custodio del Arco', 'fan'],
    ['El Rompeolas', 'charge'],
    ['El Mariscal de la Brecha', 'siege'],
    ['La Sombra del Duomo', 'lanes'],
    ['El Guardián de las Cúpulas', 'beam']
  ];

  const bossTactics = {
    fan: { range: 475, stop: 118, warning: 0.66, cooldown: 2.9, color: '#ffd280' },
    charge: { range: 310, stop: 132, warning: 0.78, cooldown: 3.2, color: '#ffac81' },
    siege: { range: 455, stop: 205, warning: 0.87, cooldown: 3.1, color: '#ffc293' },
    lanes: { range: 530, stop: 180, warning: 0.79, cooldown: 3.0, color: '#9ae3ff' },
    beam: { range: 520, stop: 224, warning: 0.91, cooldown: 3.35, color: '#e5afff' }
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function enemyBounds(e) {
    const spec = bestiary[e.kind] || bestiary.merc;
    const center = e.kind === 'pig' ? e.x + (e.dir || -1) * 5 : e.x;
    return {
      left: center - spec.width / 2,
      right: center + spec.width / 2,
      top: e.y - spec.height,
      bottom: e.y
    };
  }

  function fire(projectiles, { x, y, dir = 1, weapon = 0, target }) {
    const spec = weapons[weapon] || weapons[0];
    const bounds = target && enemyBounds(target);
    const dx = target ? target.x - x : dir;
    const dy = target ? (bounds.top + bounds.bottom) / 2 - y : 0;
    const distance = Math.hypot(dx, dy);
    if (!distance || (target && distance > spec.range)) return false;

    const angle = Math.atan2(dy, dx);
    const spread = weapon === 3 ? flameSpread : straight;
    for (const offset of spread) {
      projectiles.push({
        x, y, oldX: x, oldY: y, weapon, color: spec.color,
        flameCore: weapon === 3 && offset === 0,
        vx: Math.cos(angle + offset) * spec.speed,
        vy: Math.sin(angle + offset) * spec.speed,
        damage: spec.damage,
        life: spec.range / spec.speed,
        initialLife: spec.range / spec.speed
      });
    }
    return true;
  }

  function move(projectiles, dt) {
    for (const bullet of projectiles) {
      if (bullet.dead) continue;
      const step = Math.min(dt, bullet.life);
      bullet.oldX = bullet.x;
      bullet.oldY = bullet.y;
      bullet.x += bullet.vx * step;
      bullet.y += bullet.vy * step;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -26 || bullet.x > 676 || bullet.y < -36 || bullet.y > 394) {
        bullet.dead = true;
        bullet.finalSweep = true;
      }
    }
  }

  function hitEntry(bullet, bounds, radius) {
    const dx = bullet.x - bullet.oldX;
    const dy = bullet.y - bullet.oldY;
    let near = 0;
    let far = 1;

    const left = bounds.left - radius;
    const right = bounds.right + radius;
    const top = bounds.top - radius;
    const bottom = bounds.bottom + radius;

    if (dx) {
      const firstX = (left - bullet.oldX) / dx;
      const secondX = (right - bullet.oldX) / dx;
      near = Math.max(near, Math.min(firstX, secondX));
      far = Math.min(far, Math.max(firstX, secondX));
    } else if (bullet.oldX < left || bullet.oldX > right) {
      return Infinity;
    }
    if (dy) {
      const firstY = (top - bullet.oldY) / dy;
      const secondY = (bottom - bullet.oldY) / dy;
      near = Math.max(near, Math.min(firstY, secondY));
      far = Math.min(far, Math.max(firstY, secondY));
    } else if (bullet.oldY < top || bullet.oldY > bottom) {
      return Infinity;
    }
    return near <= far ? near : Infinity;
  }

  function hit(projectiles, enemies, burst) {
    if (!projectiles.length || !enemies.length) return;
    const hitboxes = enemies.map(enemyBounds);
    for (const bullet of projectiles) {
      if (bullet.dead && !bullet.finalSweep) continue;
      bullet.finalSweep = false;
      const radius = bullet.weapon === 3 ? 5 : 2;
      let first = Infinity;
      let target;
      for (let i = 0; i < enemies.length; i++) {
        const enemy = enemies[i];
        if (enemy.h <= 0) continue;
        const entry = hitEntry(bullet, hitboxes[i], radius);
        if (entry < first) {
          first = entry;
          target = enemy;
        }
      }
      if (!target) continue;

      bullet.dead = true;
      const blocked = target.role === 'guard' && target.attackPhase === 'patrol'
        && bullet.weapon < 2 && bullet.vx * target.dir < 0;
      target.h -= bullet.damage * (blocked ? 0.60 : 1);
      target.flash = 0.12;
      if (bullet.weapon === 1 && target.kind === 'merc') target.suppression = 0.34;
      if (bullet.weapon === 3) target.burning = 1.10;
      const x = bullet.oldX + first * (bullet.x - bullet.oldX);
      const y = bullet.oldY + first * (bullet.y - bullet.oldY);
      if (bullet.weapon === 2) {
        for (let i = 0; i < enemies.length; i++) {
          const nearby = enemies[i];
          if (nearby === target || nearby.h <= 0) continue;
          const { left, right, top, bottom } = hitboxes[i];
          const dx = Math.max(left - x, 0, x - right);
          const dy = Math.max(top - y, 0, y - bottom);
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared > 3600) continue;
          nearby.h -= distanceSquared < 900 ? 5 : 2.75;
          nearby.flash = 0.12;
        }
        if (burst) burst(x, y, '#ffab53', 24);
      } else if (burst) {
        burst(x, y, blocked ? '#92d5e0' : bullet.color, bullet.weapon === 3 ? 2 : 4);
      }
    }
  }

  const fireAtlas = new Map();

  function firePolygon(g, points, fill) {
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  function fireTexture(kind, frame = 0) {
    const key = kind + ':' + frame;
    if (fireAtlas.has(key)) return fireAtlas.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const g = canvas.getContext('2d');
    g.scale(2, 2);
    if (kind === 'glow' || kind === 'smoke') {
      const field = g.createRadialGradient(16, 12, 0, 16, 12, 11);
      if (kind === 'glow') {
        field.addColorStop(0, '#ffb7628c');
        field.addColorStop(.46, '#ff692844');
        field.addColorStop(1, '#ff6a2800');
      } else {
        field.addColorStop(0, '#74627168');
        field.addColorStop(.55, '#58455546');
        field.addColorStop(1, '#58455500');
      }
      g.scale(4 / 3, 1);
      g.translate(-4, 0);
      g.fillStyle = field;
      g.fillRect(0, 0, 32, 24);
    } else {
      const tip = [10, 4, 8, 15, 13, 6][frame];
      const lift = [0, -2.5, 1, 3, .5, -1.5][frame];
      const skin = g.createLinearGradient(0, 0, 32, 0);
      skin.addColorStop(0, '#ffcf58cb');
      skin.addColorStop(.42, '#f76c2ae8');
      skin.addColorStop(.86, '#d9372c94');
      skin.addColorStop(1, '#a8474000');
      firePolygon(g, [[0, 12], [4, 8], [9, 8 + lift], [13, 5 + lift], [17, 7 + lift],
        [23, 3 + tip / 3], [22, 8 + lift], [31, tip], [26, 13 + lift], [30, 18],
        [20, 17 + lift], [18, 19.5], [12, 16.5], [7, 17], [3, 15]], skin);
      const core = g.createLinearGradient(0, 0, 27, 0);
      core.addColorStop(0, '#fffcde');
      core.addColorStop(.4, '#ffd773');
      core.addColorStop(.78, '#ff9a42d9');
      core.addColorStop(1, '#ff693600');
      firePolygon(g, [[0, 12], [5, 10.5], [10, 11 + lift], [14, 8.5 + lift],
        [19, 9.5 + lift], [26, 8 + tip / 4], [23, 13 + lift], [25, 16],
        [17, 13.5 + lift], [12, 15], [6, 14]], core);
      g.fillStyle = '#fff6ccdb';
      g.fillRect(3, 11.5, 4, 1);
      g.fillRect(11, 11 + lift, 3, .75);
      g.fillStyle = '#ffb961b0';
      g.fillRect(14 + frame, 17 + lift, 2, 1);
    }
    fireAtlas.set(key, canvas);
    return canvas;
  }

  function flameFrame(cycle) {
    return Math.floor((cycle % 6 + 6) % 6);
  }

  function paintFire(g, x, y, length, diameter, angle, frame, opacity = 1) {
    g.save();
    g.globalAlpha *= opacity;
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(fireTexture('tongue', frame), 0, -diameter / 2, length, diameter);
    g.restore();
  }

  function fireHaze(g, kind, x, y, width, height, opacity = 1) {
    g.save();
    g.globalAlpha *= opacity;
    g.drawImage(fireTexture(kind), x - width / 2, y - height / 2, width, height);
    g.restore();
  }

  function drawPlayerFlame(g, bullet, clock, reduced) {
    const age = clamp(1 - bullet.life / bullet.initialLife, 0, 1);
    const angle = Math.atan2(bullet.vy, bullet.vx);
    const length = 11 + 16 * age;
    const travel = bullet.initialLife * age * Math.hypot(bullet.vx, bullet.vy);
    const tail = Math.min(length * .75, travel);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const x = bullet.x - dx * tail;
    const y = bullet.y - dy * tail;
    const time = reduced ? 0 : clock;
    const frame = flameFrame(time * 24 + age * 10 + Math.abs(angle * 3));
    const wake = Math.min(20 * age, travel - tail);
    if (bullet.flameCore && wake > 3) {
      paintFire(g, x - dx * wake, y - dy * wake, length + wake, 13 + age * 15,
        angle, flameFrame(frame + 2), .36 * (1 - age * .45));
    }
    if (bullet.flameCore && age > .45 && !reduced) {
      fireHaze(g, 'smoke', x - dx * 3, y - dy * 3 - 2, 14 + 10 * age, 11, age * .44);
    }
    paintFire(g, x, y, length, 11 + age * 13, angle, frame, 1 - age * .55);
    g.fillStyle = '#ffeac5d1';
    if (frame % 2 === 0 && age > .18) g.fillRect(Math.round(bullet.x) + 1, Math.round(bullet.y) - 2, 1, 1);
  }

  function draw(g, projectiles, clock = 0, reduced = false) {
    for (const bullet of projectiles) {
      if (bullet.dead) continue;
      const x = Math.round(bullet.x);
      const y = Math.round(bullet.y);
      if (bullet.weapon === 2) {
        g.fillStyle = '#584448';
        g.fillRect(x - Math.sign(bullet.vx) * 8 - 3, y - 2, 6, 5);
        g.fillStyle = '#f88245';
        g.fillRect(x - Math.sign(bullet.vx) * 5 - 2, y - 1, 5, 3);
        g.fillStyle = '#d9c3aa';
        g.fillRect(x - 3, y - 2, 7, 4);
      } else if (bullet.weapon === 3) {
        drawPlayerFlame(g, bullet, clock, reduced);
      } else {
        g.fillStyle = bullet.color;
        g.fillRect(x - 2, y - 1, bullet.weapon === 1 ? 7 : 5, 2);
      }
    }
  }

  function spawn(kind, x, y, difficulty = 1, variant = 0, context = {}) {
    const spec = bestiary[kind] || bestiary.merc;
    const rank = Math.min(1, Math.max(0, (difficulty - 1) / 5));
    const boss = kind === 'boss';
    const [title, bossRole] = boss ? cityBosses[context.city] || cityBosses[0] : [];
    const role = boss ? bossRole : kind === 'merc'
      ? difficulty < 1.7 ? 'rifle' : mercRoles[Math.abs(Number(variant) || 0) % mercRoles.length] || 'rifle'
      : kind;
    const gear = kind !== 'merc' ? null : ['wrap', 'cap'].includes(context.gear)
      ? context.gear : Number.isInteger(context.city) ? (variant % 2 ? 'wrap' : 'cap') : null;
    const tactic = gear === 'wrap' ? 'spark' : gear === 'cap' ? 'firebomb' : null;
    const openingBomb = Boolean(context.horde && tactic === 'firebomb');
    const openingBreath = Boolean(context.horde && kind === 'demon' && Math.abs(variant % 12) >= 6);
    const maxHp = Math.round(spec.hp * (1 + rank * 0.4) * (context.horde ? hordeHealth[kind] || 1 : 1))
      + (openingBomb ? 2 : 0);
    const movement = tactic === 'spark' ? 2.85 : role === 'raider' ? 1.45 : role === 'guard' ? 0.86 : 1;
    return {
      kind, variant, role, gear, tactic, x, y, baseY: y, h: maxHp, maxHp, dir: -1,
      ...(boss ? { title, stage: 1, intent: null } : {}),
      age: 0, flash: 0, hit: 0, speed: kind === 'goblin' ? spec.speed : spec.speed * (1 + rank * 0.24) * movement,
      touchDamage: enemyDamage(spec.touchDamage * (1 + rank * 0.35)),
      attackTimer: openingBomb ? 0.52 : 0.85 + Math.abs(x % 13) / 12,
      attackPhase: 'patrol', charge: 0, phaseTimer: 0,
      aggression: rank, attackCount: 0, burning: 0, suppression: 0,
      openingBomb, openingBreath
    };
  }

  const aim = (e, player, y) => Math.atan2(player.y - 16 - y, player.x - (e.x + e.dir * 15));

  function emitHostile(hostile, x, y, vx, vy, damage, color, size) {
    hostile.push({ x, y, oldX: x, oldY: y, damage: enemyDamage(damage), color, size, life: 4, vx, vy });
  }

  function hostileShot(hostile, enemy, player, { speed, damage, color, size, y, angles = [0], aimAngle }) {
    const x = enemy.x + enemy.dir * 15;
    const angle = aimAngle ?? aim(enemy, player, y);
    for (const offset of angles) {
      emitHostile(hostile, x, y, Math.cos(angle + offset) * speed, Math.sin(angle + offset) * speed, damage, color, size);
    }
  }

  function updatePig(e, dt, player, distance, travel) {
    if (e.attackPhase === 'warning') {
      e.charge = 1 - e.phaseTimer / 0.52;
      if (e.phaseTimer <= 0) {
        e.attackPhase = 'charge';
        e.phaseTimer = 0.77;
        e.charge = 1;
      }
    } else if (e.attackPhase === 'charge') {
      e.x += e.dir * (232 + 58 * e.aggression) * dt;
      if (e.phaseTimer <= 0) {
        e.attackPhase = 'recover';
        e.phaseTimer = 0.72;
        e.charge = 0;
      }
    } else if (e.attackPhase === 'recover') {
      if (e.phaseTimer <= 0) e.attackPhase = 'patrol';
    } else if (distance < 220 && distance > 36 && e.attackTimer <= 0) {
      e.dir = Math.sign(player.x - e.x) || e.dir;
      e.attackPhase = 'warning';
      e.phaseTimer = 0.52;
      e.attackTimer = 2.25;
      e.charge = 0.01;
    } else if (distance > 16) {
      if (!travel) e.dir = Math.sign(player.x - e.x) || e.dir;
      e.x += e.dir * e.speed * dt;
    }
  }

  function fireMercenary(e, hostile, player, damage) {
    const y = e.y - 18;
    switch (e.role) {
      case 'raider':
        hostileShot(hostile, e, player, { y, speed: 184, damage: 2 + damage, color: '#ffc478', size: 2, angles: [-0.12, 0.12] });
        return 2.45;
      case 'sharpshooter':
        hostileShot(hostile, e, player, { y, speed: 285, damage: 5 + damage, color: '#ffac85', size: 2, aimAngle: e.intentAngle });
        return 3.30;
      case 'guard':
        hostileShot(hostile, e, player, { y, speed: 178, damage: 3 + damage, color: '#92d5e0', size: 3 });
        return 2.70;
      default:
        hostileShot(hostile, e, player, { y, speed: 205, damage: 4 + damage, color: '#ff986f', size: 2 });
        return 2.55;
    }
  }

  function updateScout(e, dt, player, hazards, distance, travel) {
    if (e.attackPhase === 'warning') {
      e.charge = clamp(1 - e.phaseTimer / scoutWarning, 0, 1);
      if (e.phaseTimer <= 0) {
        hazards.push({ kind: 'spark-burst', x: e.x, y: e.y, radius: scoutBurstRadius,
          life: 0.28, duration: 0.28, damage: enemyDamage(18 + Math.round(e.aggression * 6)) });
        e.h = 0;
      }
    } else if (distance < scoutBurstRadius - 5) {
      e.attackPhase = 'warning';
      e.phaseTimer = scoutWarning;
      e.charge = 0.01;
    } else {
      e.dir = travel ? -1 : Math.sign(player.x - e.x) || e.dir;
      e.x += e.dir * e.speed * dt * (e.suppression > 0 ? 0.70 : 1);
    }
  }

  function throwOrb(e, hazards) {
    const duration = 0.67;
    const x = e.x + e.dir * 15;
    hazards.push({ kind: 'fire-orb', x, startX: x, y: e.y - 22, startY: e.y - 22,
      targetX: e.bombX, targetY: e.y, radius: 32, life: duration, duration, damage: enemyDamage(4) });
    e.bombX = null;
    e.bombFlash = 0.28;
  }

  function updateRanged(e, hostile, player, distance, hazards) {
    const type = e.kind;
    const tactic = mercTactics[e.role] || mercTactics.rifle;
    const throwsBomb = Boolean(hazards && e.tactic === 'firebomb' && e.attackCount % 2 === (e.openingBomb ? 0 : 1));
    const attackRange = throwsBomb ? Math.max(tactic.range, e.openingBomb && e.attackCount === 0 ? 535 : 385)
      : type === 'merc' ? tactic.range : 360;
    const warning = throwsBomb ? bombWarning : type === 'merc' ? tactic.warning : 0.45;
    if (e.attackPhase === 'warning') {
      e.charge = Math.max(0, 1 - e.phaseTimer / warning);
      if (e.phaseTimer > 0) return;
      e.attackPhase = 'recover';
      e.charge = 0;
      e.phaseTimer = 0.22;
      e.attackCount++;
      const damage = Math.round(1 + e.aggression * 2);
      if (type === 'merc') {
        if (throwsBomb) {
          throwOrb(e, hazards);
          e.attackTimer = 2.15 - e.aggression * 0.36;
        } else {
          e.attackTimer = fireMercenary(e, hostile, player, damage) - e.aggression * 0.44;
        }
        e.intentAngle = null;
      } else if (type === 'titan') {
        hostileShot(hostile, e, player, { y: e.y - 31, speed: 156, damage: 5 + damage, color: '#94bdff', size: 4, angles: [-0.18, 0.18] });
        e.attackTimer = 2.9 - e.aggression * 0.42;
      }
    } else if (e.attackPhase === 'recover') {
      if (e.phaseTimer <= 0) e.attackPhase = 'patrol';
    } else if (distance < attackRange && distance > 36 && e.attackTimer <= 0) {
      e.attackPhase = 'warning';
      e.phaseTimer = warning;
      e.charge = 0.01;
      if (throwsBomb) e.bombX = clamp(player.x, 12, 628);
      else if (e.role === 'sharpshooter') e.intentAngle = aim(e, player, e.y - 18);
    }
  }

  function updateDemon(e, dt, player, hostile, hazards, distance, travel) {
    if (e.attackPhase === 'warning') {
      e.charge = clamp(1 - e.phaseTimer / (e.flameAim ? demonBreath.warning : 0.45), 0, 1);
      if (e.phaseTimer > 0) return;
      if (e.flameAim) {
        e.attackPhase = 'breath';
        e.phaseTimer = demonBreath.duration;
        const { duration, reach, spread } = demonBreath;
        hazards.push({ kind: 'demon-flame', x: e.x + e.dir * 15, y: e.y - 8,
          angle: e.flameAim.angle, reach, spread, life: duration, duration,
          damage: enemyDamage(6 + Math.round(e.aggression * 2)) });
      } else {
        hostileShot(hostile, e, player, { y: e.y - 8, speed: 148,
          damage: 5 + Math.round(1 + e.aggression * 2), color: '#ce91ff', size: 4 });
        e.attackPhase = 'recover';
        e.phaseTimer = 0.22;
        e.attackCount++;
        e.attackTimer = (travel ? 2.25 : 2.65) - e.aggression * 0.4;
        e.charge = 0;
      }
      return;
    }

    if (e.attackPhase === 'breath') {
      if (e.phaseTimer <= 0) {
        e.attackPhase = 'recover';
        e.phaseTimer = 0.43;
        e.flameAim = null;
        e.attackCount++;
        e.attackTimer = 2.8 - e.aggression * 0.45;
        e.charge = 0;
      }
      return;
    }

    e.y = e.baseY + Math.sin(e.age * 4.1 + (Number(e.variant) || 0)) * 20;
    e.dir = travel ? -1 : Math.sign(player.x - e.x) || e.dir;
    if (travel || distance > 14) e.x += e.dir * e.speed * dt;
    if (e.attackPhase === 'recover') {
      if (e.phaseTimer <= 0) e.attackPhase = 'patrol';
      return;
    }
    if (e.attackTimer > 0 || distance >= 365 || distance <= 36) return;
    const x = e.x + e.dir * 15;
    const y = e.y - 8;
    const canReach = (player.x - x) * e.dir > 0 && Math.hypot(player.x - x, player.y - 16 - y) < demonBreath.reach - 8;
    const wantsBreath = Boolean(hazards && e.attackCount % 2 === (e.openingBreath ? 0 : 1));
    if (e.openingBreath && e.attackCount === 0 && wantsBreath && !canReach) return;
    const breath = wantsBreath && canReach;
    e.flameAim = breath ? { angle: aim(e, player, y) } : null;
    e.attackPhase = 'warning';
    e.phaseTimer = breath ? demonBreath.warning : 0.45;
    e.charge = 0.01;
  }

  function bossIntent(e, player, duration, distance) {
    const strong = e.stage === 2;
    const y = e.y - 37;
    const angle = aim(e, player, y);
    switch (e.role) {
      case 'charge':
        return { duration, endX: clamp(e.x + e.dir * Math.min(strong ? 192 : 145, Math.max(0, distance - 48)), 30, 620) };
      case 'siege': {
        const step = strong ? 58 : 78;
        const positions = strong ? [-step, 0, step] : [0, e.dir * step];
        return { duration, columns: [...new Set(positions.map(offset => clamp(player.x + offset, 15, 625)))] };
      }
      case 'lanes':
        return { duration, lanes: strong ? [e.y - 16, e.y - 65] : [e.y - (e.attackCount % 2 ? 55 : 16)] };
      case 'beam':
        return { duration, y, angle, angles: strong ? [-0.10, 0.10] : [0] };
      default:
        return { duration, y, angle, angles: strong ? [-.38, -.19, 0, .19, .38] : [-.27, 0, .27] };
    }
  }

  function finishBossAttack(e, hostile, player, tactic) {
    const strong = e.stage === 2;
    const damage = 8 + Math.round(e.aggression * 2);
    const { color } = tactic;
    const { columns, lanes, y, angle, angles } = e.intent;
    const x = e.x + e.dir * 15;
    if (e.role === 'charge') {
      emitHostile(hostile, x, e.y - 12, e.dir * (strong ? 235 : 180), 0, damage, color, 5);
    } else if (columns) {
      for (const column of columns) {
        emitHostile(hostile, column, 98, 0, strong ? 205 : 174, damage, color, 5);
      }
    } else if (lanes) {
      for (const lane of lanes) {
        emitHostile(hostile, x, lane, e.dir * (strong ? 205 : 178), 0, damage, color, 4);
      }
    } else {
      hostileShot(hostile, e, player, { y, speed: e.role === 'beam' ? 305 : 170, damage, color, size: 5, angles, aimAngle: angle });
    }
    e.attackPhase = 'recover';
    e.phaseTimer = strong ? 0.56 : 0.68;
    e.attackTimer = tactic.cooldown - e.aggression * 0.36 - (strong ? 0.34 : 0);
    e.charge = 0;
    e.attackCount++;
    e.intent = null;
  }

  function updateBoss(e, dt, player, hostile, distance) {
    const tactic = bossTactics[e.role] || bossTactics.fan;
    if (e.attackPhase === 'warning') {
      e.charge = clamp(1 - e.phaseTimer / e.intent.duration, 0, 1);
      if (e.phaseTimer > 0) return;
      if (e.role === 'charge') {
        e.attackPhase = 'charge';
        return;
      }
      finishBossAttack(e, hostile, player, tactic);
    } else if (e.attackPhase === 'charge') {
      const remaining = e.intent.endX - e.x;
      const limit = (e.stage === 2 ? 245 : 198) * dt;
      e.x += clamp(remaining, -limit, limit);
      if (Math.abs(remaining) <= limit) finishBossAttack(e, hostile, player, tactic);
    } else if (e.attackPhase === 'recover') {
      if (e.phaseTimer <= 0) e.attackPhase = 'patrol';
    } else {
      const strong = e.stage === 2 || e.h <= e.maxHp * 0.46;
      e.stage = strong ? 2 : 1;
      e.dir = Math.sign(player.x - e.x) || e.dir;
      if (distance > 51 && distance < tactic.range && e.attackTimer <= 0) {
        e.attackPhase = 'warning';
        e.phaseTimer = tactic.warning * (strong ? 0.90 : 1);
        e.intent = bossIntent(e, player, e.phaseTimer, distance);
        e.charge = 0.01;
      } else if (distance > tactic.stop) {
        e.x += e.dir * e.speed * dt;
      }
    }
  }

  function drawIntent(g, e) {
    if (e.attackPhase === 'warning' && e.flameAim) {
      const { angle } = e.flameAim;
      const x = e.x + e.dir * 15;
      const y = e.y - 8;
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.fillStyle = '#d43b32';
      g.strokeStyle = '#ffd086';
      g.globalAlpha = 0.22 + 0.23 * e.charge;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(demonBreath.reach, -demonBreath.reach * demonBreath.spread);
      g.lineTo(demonBreath.reach, demonBreath.reach * demonBreath.spread);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      return;
    }
    if (e.attackPhase === 'warning' && (e.tactic === 'spark' || Number.isFinite(e.bombX))) {
      const spark = e.tactic === 'spark';
      const x = spark ? e.x : e.bombX;
      const radius = spark ? scoutBurstRadius : 32;
      g.save();
      g.globalAlpha = 0.50 + e.charge * 0.40;
      g.strokeStyle = spark ? '#ffe095' : '#f99b69';
      g.fillStyle = spark ? '#ed9b33' : '#f17446';
      g.setLineDash([6, 4]);
      g.beginPath();
      g.ellipse(x, e.y - 4, radius, 10, 0, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha *= 0.22;
      g.fill();
      g.restore();
      return;
    }
    const sniper = e.role === 'sharpshooter' && Number.isFinite(e.intentAngle);
    if (e.attackPhase !== 'warning' || (!e.intent && !sniper)) return;

    const x = e.x + e.dir * 15;
    const line = (x1, y1, x2, y2) => {
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
    };
    g.save();
    g.beginPath();
    g.setLineDash([6, 4]);
    g.strokeStyle = sniper ? (e.charge > .75 ? '#ffc49e' : '#e57567') : bossTactics[e.role].color;
    g.globalAlpha = 0.47 + e.charge * 0.45;

    if (sniper) {
      const y = e.y - 18;
      line(x, y, x + Math.cos(e.intentAngle) * 650, y + Math.sin(e.intentAngle) * 650);
    } else if (e.intent.columns) {
      for (const column of e.intent.columns) {
        line(column, 95, column, e.y);
        line(column - 12, e.y - 3, column + 12, e.y - 3);
      }
    } else if (e.intent.lanes) {
      for (const y of e.intent.lanes) line(x, y, e.dir < 0 ? 0 : 640, y);
    } else if (Number.isFinite(e.intent.endX)) {
      line(x, e.y - 12, e.dir < 0 ? 0 : 640, e.y - 12);
      line(e.intent.endX, e.y - 22, e.intent.endX, e.y);
    } else {
      const { y, angle, angles } = e.intent;
      for (const offset of angles) {
        line(x, y, x + Math.cos(angle + offset) * 650, y + Math.sin(angle + offset) * 650);
      }
    }
    g.stroke();
    g.restore();
  }

  function updateWizard(e, dt, castCurse) {
    if (e.attackPhase === 'warning') {
      e.charge = clamp(1 - e.phaseTimer / 1.15, 0, 1);
      if (e.phaseTimer <= 0) {
        castCurse?.();
        e.attackPhase = 'patrol';
        e.attackTimer = 8;
        e.charge = 0;
      }
    } else if (e.x > 560) {
      e.x = Math.max(560, e.x - e.speed * dt);
    } else if (e.attackTimer <= 0) {
      e.attackPhase = 'warning';
      e.phaseTimer = 1.15;
    }
  }

  function updateEnemy(e, dt, { player, hostile, hazards, castCurse, travel = false, advance = 0 }) {
    if (e.burning > 0) {
      e.h -= Math.min(e.burning, dt) * 2.10;
      e.burning = Math.max(0, e.burning - dt);
      if (e.h <= 0) return;
    }
    if (e.suppression > 0) e.suppression = Math.max(0, e.suppression - dt);
    e.age += dt;
    e.flash = Math.max(0, e.flash - dt);
    if (e.bombFlash > 0) e.bombFlash = Math.max(0, e.bombFlash - dt);
    e.attackTimer -= dt;
    e.phaseTimer -= dt;
    if (e.kind === 'goblin') {
      if (travel) e.x -= advance * dt;
      const startX = e.x;
      if (e.entryDelay > 0) {
        e.entryDelay = Math.max(0, e.entryDelay - dt);
        e.motionSpeed = 0;
        return;
      }
      const dx = player.x - e.x;
      e.dir = Math.sign(dx) || e.dir;
      e.x += Math.sign(dx) * Math.min(Math.abs(dx), e.speed * dt);
      e.motionSpeed = Math.abs(e.x - startX) / dt;
      return;
    }
    if (!travel && e.x > 628) {
      const startX = e.x;
      e.x = Math.max(628, e.x - e.speed * dt);
      e.motionSpeed = Math.abs(e.x - startX) / dt;
      return;
    }
    if (travel) e.x -= advance * dt * 0.45;
    const startX = e.x;
    const distance = Math.abs(e.x - player.x);
    if (e.kind === 'wizard') {
      updateWizard(e, dt, castCurse);
    } else if (e.kind === 'boss') {
      updateBoss(e, dt, player, hostile, distance);
    } else if (e.tactic === 'spark' && hazards) {
      updateScout(e, dt, player, hazards, distance, travel);
    } else if (e.kind === 'pig') {
      updatePig(e, dt, player, distance, travel);
    } else if (e.kind === 'demon') {
      updateDemon(e, dt, player, hostile, hazards, distance, travel);
    } else {
      if (e.attackPhase !== 'warning' || (e.role !== 'sharpshooter' && !Number.isFinite(e.bombX))) {
        e.dir = travel ? -1 : Math.sign(player.x - e.x) || e.dir;
      }
      const stopAt = e.kind === 'merc' ? (mercTactics[e.role] || mercTactics.rifle).stop : 14;
      if (travel || (distance > stopAt && e.attackPhase !== 'warning')) {
        e.x += e.dir * e.speed * dt * (e.suppression > 0 ? 0.70 : 1);
      }
      updateRanged(e, hostile, player, distance, hazards);
    }
    if (!travel) e.x = Math.max(0, Math.min(660, e.x));
    e.motionSpeed = Math.abs(e.x - startX) / dt;
  }

  function updateHazards(hazards, dt, offset = 0) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      const hazard = hazards[i];
      hazard.life -= dt;
      hazard.x -= offset * (hazard.kind === 'demon-flame' ? 0.45 : 1);
      if (hazard.kind === 'fire-orb') {
        hazard.startX -= offset;
        hazard.targetX -= offset;
        if (hazard.life <= 0) {
          hazards[i] = { kind: 'ground-fire', x: hazard.targetX, y: hazard.targetY,
            radius: hazard.radius, damage: hazard.damage, life: 3.85, duration: 3.85 };
          continue;
        }
        const t = 1 - hazard.life / hazard.duration;
        hazard.x = hazard.startX + (hazard.targetX - hazard.startX) * t;
        hazard.y = hazard.startY + (hazard.targetY - hazard.startY) * t - Math.sin(Math.PI * t) * 65;
      }
      if (hazard.life <= 0 || hazard.x < -160 || hazard.x > 800) hazards.splice(i, 1);
    }
  }

  function breathReach(hazard) {
    return hazard.reach * clamp((hazard.duration - hazard.life) / 0.17, 0, 1);
  }

  function hazardHits(hazard, unit) {
    if (hazard.life <= 0 || hazard.kind === 'fire-orb') return false;
    if (hazard.kind === 'ground-fire') return Math.abs(unit.x - hazard.x) <= hazard.radius
      && unit.y >= hazard.y - 19 && unit.y <= hazard.y + 12;
    if (hazard.kind === 'spark-burst') return Math.hypot(unit.x - hazard.x, unit.y - hazard.y + 2) <= hazard.radius;
    if (hazard.kind === 'demon-flame') {
      const dx = unit.x - hazard.x;
      const dy = unit.y - 15 - hazard.y;
      const cosine = Math.cos(hazard.angle);
      const sine = Math.sin(hazard.angle);
      const forward = dx * cosine + dy * sine;
      const across = Math.abs(dy * cosine - dx * sine);
      return forward > 0 && forward <= breathReach(hazard) && across < 9 + forward * hazard.spread;
    }
    return false;
  }

  function drawBreath(g, hazard, clock, reduced) {
    const reach = breathReach(hazard);
    if (reach < 1) return;
    const time = reduced ? 0 : clock;
    const width = reach * hazard.spread;
    const opening = Math.min(1, reach / 48);
    g.save();
    g.translate(hazard.x, hazard.y);
    g.rotate(hazard.angle);
    g.globalAlpha *= Math.min(1, hazard.life / .2);
    const envelope = g.createLinearGradient(0, 0, reach, 0);
    envelope.addColorStop(0, '#ffb25192');
    envelope.addColorStop(.43, '#ff773b60');
    envelope.addColorStop(.82, '#cc443941');
    envelope.addColorStop(1, '#a8333400');
    firePolygon(g, [[0, -4], [reach * .32, -width * .37 - 4], [reach * .51, -width * .46],
      [reach * .75, -width * .81], [reach * .86, -width * .72], [reach, -width], [reach * .91, -width * .38],
      [reach, -width * .17], [reach * .94, width * .33], [reach, width], [reach * .82, width * .72],
      [reach * .73, width * .78], [reach * .47, width * .43], [reach * .25, width * .31 + 4], [0, 4]], envelope);
    fireHaze(g, 'glow', 20 * opening, 0, 93 * opening, 47 * opening, .82);
    for (let i = 0; i < 15; i++) {
      const t = (i / 15 + time * 1.65) % 1;
      const x = t * reach * .91;
      const flow = Math.sin(i * 2.4 - time * 9) * (4 + t * width * .56);
      const stride = Math.min(reach - x, 20 + t * 43);
      const angle = Math.atan2(flow, Math.max(27, x)) * .37;
      paintFire(g, x, flow, stride, 12 + t * 36, angle, flameFrame(time * 15 + i), .9 - t * .46);
      if (!reduced && i % 3 === 0 && t > .4) {
        fireHaze(g, 'smoke', x, flow, 17 + 27 * t, 16 + 17 * t, t * .46);
      }
    }
    for (let i = 0; i < 21; i++) {
      const t = (i / 21 + time * 2.45) % 1;
      const across = Math.sin(i * 2.39 + time * 5) * (4 + width * t * .86);
      g.fillStyle = i % 3 ? '#ffb163c1' : '#fff1c9';
      g.fillRect(Math.round(t * reach), Math.round(across), t > .6 ? 1.5 : 3, 1);
    }
    paintFire(g, 0, 0, Math.min(45, reach), 17, 0, flameFrame(time * 24), .9);
    g.restore();
  }

  function drawFireOrb(g, hazard, x, y, clock, reduced) {
    const dx = hazard.targetX - hazard.startX;
    const direction = Math.sign(dx) || 1;
    const t = clamp(1 - hazard.life / hazard.duration, 0, 1);
    const velocityY = hazard.targetY - hazard.startY - Math.cos(Math.PI * t) * Math.PI * 65;
    const angle = Math.atan2(-velocityY, -dx);
    const time = reduced ? 0 : clock;
    fireHaze(g, 'glow', x, y - 5, 36, 36, .86);
    for (let i = 1; i <= 5; i++) {
      const trailX = x + Math.cos(angle) * i * 5;
      const trailY = y + Math.sin(angle) * i * 5;
      if (i > 2 && !reduced) fireHaze(g, 'smoke', trailX, trailY - 4, 10 + 3 * i, 8 + 2 * i, .6);
      g.fillStyle = i % 2 ? '#f86831' : '#fff0a0';
      g.fillRect(Math.round(trailX), Math.round(trailY + Math.sin(time * 27 + i) * 5), i === 1 ? 2 : 1, 1.5);
    }
    g.save();
    g.translate(x, y);
    g.rotate(t * direction * Math.PI * 3);
    firePolygon(g, [[-7, 11], [-7, -3], [-3.5, -8], [-3.5, -11], [3.5, -11], [3.5, -8],
      [7, -3], [7, 11], [5, 13], [-5, 13]], '#21192a');
    firePolygon(g, [[-5.5, 10], [-5.5, -2], [-2, -6.5], [2, -6.5], [5.5, -2], [5.5, 10]], '#517e70');
    g.fillStyle = '#aa7253';
    g.fillRect(-5, 3, 10, 7);
    g.fillStyle = '#c9e6c6d9';
    g.fillRect(-3.5, -3, 1, 10);
    g.fillRect(-2, -7, 4, 1);
    g.fillStyle = '#f9c372';
    g.fillRect(-3.5, -10.5, 7, 3);
    paintFire(g, 0, -9, 17, 15, -Math.PI / 2, flameFrame(time * 23), 1);
    g.restore();
  }

  function drawGroundFire(g, hazard, x, y, clock, reduced) {
    const fade = Math.min(1, hazard.life / .45);
    const time = reduced ? 0 : clock;
    const { radius } = hazard;
    g.globalAlpha *= fade;
    fireHaze(g, 'glow', x, y - 1, radius * 2.7, 21, .87);
    fireHaze(g, 'smoke', x, y - 26, radius * 2.15, 34, .68);
    if (!reduced) {
      for (let i = 0; i < 5; i++) {
        const rise = (i * .23 + time * .38) % 1;
        const offset = Math.sin(i * 7.3 + time * (i + 1) * .22) * radius * .62;
        fireHaze(g, 'smoke', x + offset, y - 24 - rise * 40, 26 + rise * 17, 18 + rise * 11, .65 * (1 - rise));
      }
    }
    g.fillStyle = '#612638b8';
    g.fillRect(x - radius, y - 3, radius * 2, 5);
    g.fillStyle = '#ec6532ec';
    g.fillRect(x - radius + 1, y - 2.5, radius * 2 - 2, 2);
    for (let dx = -radius + 4; dx < radius; dx += 6) {
      const wave = .5 + .5 * Math.sin(dx * .27 + time * 17);
      const length = 12 + 19 * wave;
      const lean = Math.sin(dx + time * 7) * .28;
      paintFire(g, x + dx, y, length, 16 + 5 * wave, -Math.PI / 2 + lean, flameFrame(dx * .72 + time * 17), .85);
      if (wave > .51) {
        const ember = (dx * .11 + time * 1.6) % 1;
        g.fillStyle = wave > .85 ? '#ffedb9' : '#ff884bd7';
        g.fillRect(x + dx + 2, Math.round(y - length - 3 - Math.abs(ember) * 19), 1.5, 1.5);
      }
    }
  }

  function drawHazards(g, hazards, clock = 0, reduced = false) {
    g.save();
    for (const hazard of hazards) {
      g.globalAlpha = 1;
      const x = Math.round(hazard.x);
      const y = Math.round(hazard.y);
      if (hazard.kind === 'fire-orb') {
        drawFireOrb(g, hazard, x, y, clock, reduced);
      } else if (hazard.kind === 'ground-fire') {
        drawGroundFire(g, hazard, x, y, clock, reduced);
      } else if (hazard.kind === 'demon-flame') {
        drawBreath(g, hazard, clock, reduced);
      } else {
        const progress = 1 - hazard.life / hazard.duration;
        const radius = hazard.radius * (0.25 + 0.75 * progress);
        g.globalAlpha = 1 - progress;
        g.strokeStyle = '#fff0a8';
        g.fillStyle = '#f79454';
        g.beginPath();
        g.ellipse(x, y - 13, radius, radius * 0.55, 0, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha *= 0.38;
        g.fill();
      }
      g.globalAlpha = 1;
    }
    g.restore();
  }

  function moveHostile(hostile, dt) {
    for (const bullet of hostile) {
      if (bullet.dead) continue;
      bullet.oldX = bullet.x;
      bullet.oldY = bullet.y;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -30 || bullet.x > 675 || bullet.y < -40 || bullet.y > 400) {
        bullet.dead = true;
      }
    }
  }

  function drawHostile(g, hostile) {
    for (const bullet of hostile) {
      if (bullet.dead) continue;
      const x = Math.round(bullet.x);
      const y = Math.round(bullet.y);
      const r = bullet.size;
      g.fillStyle = '#312939';
      g.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
      g.fillStyle = bullet.color;
      g.fillRect(x - r, y - r, r * 2, r * 2);
      g.fillStyle = '#fff3d4';
      g.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  return { playerSpeed, weapons, fire, move, hit, draw, spawn, updateEnemy, enemyBounds, moveHostile, drawHostile, drawIntent, updateHazards, hazardHits, drawHazards };
})();
