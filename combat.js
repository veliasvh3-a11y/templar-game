/* Projectile simulation and enemy attacks for the canvas game. */
window.TemplarCombat = (() => {
  const weapons = [
    { name: 'Fusil', price: 0, interval: 0.18, range: 500, speed: 535, damage: 1.55, color: '#ffdb83', description: 'Disparo preciso de largo alcance.' },
    { name: 'Ametralladora', price: 28, interval: 0.078, range: 365, speed: 435, damage: 0.90, color: '#fff0b0', description: 'Cadencia alta y fuego de supresión. Frena a la infantería.' },
    { name: 'Bazuca', price: 42, interval: 0.84, range: 475, speed: 270, damage: 9.5, color: '#ffa454', description: 'Estallido de área contra grupos. Recarga lenta.' },
    { name: 'Lanzallamas', price: 36, interval: 0.115, range: 124, speed: 270, damage: 0.57, color: '#ff7749', description: 'Cono de corto alcance que deja al objetivo ardiendo.' }
  ];

  const bestiary = {
    merc:   { hp: 3, width: 22, height: 33, speed: 43, touchDamage: 7 },
    goblin: { hp: 2, width: 22, height: 24, speed: 112, touchDamage: 0 },
    pig:    { hp: 9, width: 67, height: 33, speed: 60, touchDamage: 17 },
    demon:  { hp: 5, width: 27, height: 30, speed: 72, touchDamage: 9 },
    titan:  { hp: 20, width: 46, height: 69, speed: 30, touchDamage: 22 },
    boss:   { hp: 105, width: 58, height: 78, speed: 25, touchDamage: 25 }
  };

  const flameSpread = [-0.32, -0.16, 0, 0.16, 0.32];
  const straight = [0];
  const scoutBurstRadius = 61;
  const scoutWarning = 0.86;
  const bombWarning = 0.64;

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

  function draw(g, projectiles) {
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
        const size = Math.round(3 + 9 * (1 - bullet.life / bullet.initialLife));
        g.fillStyle = bullet.life < 0.17 ? '#a84a40' : '#f77138';
        g.fillRect(x - size / 2, y - size / 2, size, size);
        g.fillStyle = '#f5bc63';
        g.fillRect(x - 1, y - 1, 3, 3);
      } else {
        g.fillStyle = bullet.color;
        g.fillRect(x - 2, y - 1, bullet.weapon === 1 ? 7 : 5, 2);
      }
    }
  }

  function spawn(kind, x, y, difficulty = 1, variant = 0, context = {}) {
    const spec = bestiary[kind] || bestiary.merc;
    const rank = Math.min(1, Math.max(0, (difficulty - 1) / 5));
    const maxHp = Math.round(spec.hp * (1 + rank * 0.4));
    const boss = kind === 'boss';
    const [title, bossRole] = boss ? cityBosses[context.city] || cityBosses[0] : [];
    const role = boss ? bossRole : kind === 'merc'
      ? difficulty < 1.7 ? 'rifle' : mercRoles[Math.abs(Number(variant) || 0) % mercRoles.length] || 'rifle'
      : kind;
    const gear = kind !== 'merc' ? null : ['wrap', 'cap'].includes(context.gear)
      ? context.gear : Number.isInteger(context.city) ? (variant % 2 ? 'wrap' : 'cap') : null;
    const tactic = gear === 'wrap' ? 'spark' : gear === 'cap' ? 'firebomb' : null;
    const movement = tactic === 'spark' ? 2.14 : role === 'raider' ? 1.45 : role === 'guard' ? 0.86 : 1;
    return {
      kind, variant, role, gear, tactic, x, y, baseY: y, h: maxHp, maxHp, dir: -1,
      ...(boss ? { title, stage: 1, intent: null } : {}),
      age: 0, flash: 0, hit: 0, speed: spec.speed * (1 + rank * 0.24) * movement,
      touchDamage: Math.round(spec.touchDamage * (1 + rank * 0.35)),
      attackTimer: 0.85 + Math.abs(x % 13) / 12,
      attackPhase: 'patrol', charge: 0, phaseTimer: 0,
      aggression: rank, attackCount: 0, burning: 0, suppression: 0
    };
  }

  const aim = (e, player, y) => Math.atan2(player.y - 16 - y, player.x - (e.x + e.dir * 15));

  function emitHostile(hostile, x, y, vx, vy, damage, color, size) {
    hostile.push({ x, y, oldX: x, oldY: y, damage, color, size, life: 4, vx, vy });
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
          life: 0.28, duration: 0.28, damage: 18 + Math.round(e.aggression * 6) });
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
      targetX: e.bombX, targetY: e.y, radius: 32, life: duration, duration, damage: 8 });
    e.bombX = null;
  }

  function updateRanged(e, hostile, player, distance, travel, hazards) {
    const type = e.kind;
    const tactic = mercTactics[e.role] || mercTactics.rifle;
    const attackRange = type === 'merc' ? tactic.range : type === 'demon' ? 365 : 360;
    const throwsBomb = Boolean(hazards && e.tactic === 'firebomb' && e.attackCount % 2 === 1);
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
          e.attackTimer = 3.25 - e.aggression * 0.36;
        } else {
          e.attackTimer = fireMercenary(e, hostile, player, damage) - e.aggression * 0.44;
        }
        e.intentAngle = null;
      } else if (type === 'demon') {
        hostileShot(hostile, e, player, { y: e.y - 8, speed: 148, damage: 5 + damage, color: '#ce91ff', size: 4 });
        e.attackTimer = (travel ? 2.25 : 2.65) - e.aggression * 0.4;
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

  function updateEnemy(e, dt, { player, hostile, hazards, travel = false, advance = 0 }) {
    if (e.burning > 0) {
      e.h -= Math.min(e.burning, dt) * 2.10;
      e.burning = Math.max(0, e.burning - dt);
      if (e.h <= 0) return;
    }
    if (e.suppression > 0) e.suppression = Math.max(0, e.suppression - dt);
    e.age += dt;
    e.flash = Math.max(0, e.flash - dt);
    e.attackTimer -= dt;
    e.phaseTimer -= dt;
    const distance = Math.abs(e.x - player.x);
    if (travel) e.x -= advance * dt * 0.45;
    if (e.kind === 'boss') {
      updateBoss(e, dt, player, hostile, distance);
    } else if (e.tactic === 'spark' && hazards) {
      updateScout(e, dt, player, hazards, distance, travel);
    } else if (e.kind === 'pig') {
      updatePig(e, dt, player, distance, travel);
    } else {
      if (e.attackPhase !== 'warning' || (e.role !== 'sharpshooter' && !Number.isFinite(e.bombX))) {
        e.dir = travel ? -1 : Math.sign(player.x - e.x) || e.dir;
      }
      if (e.kind === 'demon') e.y = e.baseY + Math.sin(e.age * 4.1 + (Number(e.variant) || 0)) * 20;
      const stopAt = e.kind === 'merc' ? (mercTactics[e.role] || mercTactics.rifle).stop : 14;
      if (travel || (distance > stopAt && e.attackPhase !== 'warning')) {
        e.x += e.dir * e.speed * dt * (e.suppression > 0 ? 0.70 : 1);
      }
      if (e.kind !== 'goblin') updateRanged(e, hostile, player, distance, travel, hazards);
    }
    if (!travel) e.x = Math.max(0, Math.min(660, e.x));
  }

  function updateHazards(hazards, dt, offset = 0) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      const hazard = hazards[i];
      hazard.life -= dt;
      hazard.x -= offset;
      if (hazard.kind === 'fire-orb') {
        hazard.startX -= offset;
        hazard.targetX -= offset;
        if (hazard.life <= 0) {
          hazards[i] = { kind: 'ground-fire', x: hazard.targetX, y: hazard.targetY,
            radius: hazard.radius, damage: hazard.damage, life: 2.45, duration: 2.45 };
          continue;
        }
        const t = 1 - hazard.life / hazard.duration;
        hazard.x = hazard.startX + (hazard.targetX - hazard.startX) * t;
        hazard.y = hazard.startY + (hazard.targetY - hazard.startY) * t - Math.sin(Math.PI * t) * 65;
      }
      if (hazard.life <= 0 || hazard.x < -160 || hazard.x > 800) hazards.splice(i, 1);
    }
  }

  function hazardHits(hazard, unit) {
    if (hazard.life <= 0 || hazard.kind === 'fire-orb') return false;
    if (hazard.kind === 'ground-fire') return Math.abs(unit.x - hazard.x) <= hazard.radius
      && unit.y >= hazard.y - 19 && unit.y <= hazard.y + 12;
    if (hazard.kind === 'spark-burst') return Math.hypot(unit.x - hazard.x, unit.y - hazard.y + 2) <= hazard.radius;
    return false;
  }

  function drawHazards(g, hazards, clock) {
    g.save();
    for (const hazard of hazards) {
      const x = Math.round(hazard.x);
      const y = Math.round(hazard.y);
      if (hazard.kind === 'fire-orb') {
        const lift = Math.sin(clock * 33) * 3;
        g.fillStyle = '#ffcb81';
        g.fillRect(x - 1, y - 10 + lift, 3, 5);
        g.fillStyle = '#521e38';
        g.fillRect(x - 5, y - 4, 10, 10);
        g.fillStyle = '#ed7850';
        g.fillRect(x - 3, y - 2, 6, 6);
      } else if (hazard.kind === 'ground-fire') {
        g.globalAlpha = Math.min(1, hazard.life / 0.38);
        g.fillStyle = '#602837';
        g.fillRect(x - hazard.radius, y - 2, hazard.radius * 2, 4);
        for (let dx = -hazard.radius + 3; dx < hazard.radius; dx += 7) {
          const height = 5 + Math.round((1 + Math.sin(clock * 17 + dx)) * 4);
          g.fillStyle = '#dc5734';
          g.fillRect(x + dx - 2, y - height, 5, height);
          g.fillStyle = '#ffc363';
          g.fillRect(x + dx - 1, y - height + 3, 3, height - 3);
        }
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

  return { weapons, fire, move, hit, draw, spawn, updateEnemy, enemyBounds, moveHostile, drawHostile, drawIntent, updateHazards, hazardHits, drawHazards };
})();
