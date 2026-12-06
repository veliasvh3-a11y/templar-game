/* Projectile simulation and enemy attacks for the canvas game. */
window.TemplarCombat = (() => {
  const weapons = [
    { name: 'Fusil', price: 0, interval: 0.18, range: 500, speed: 535, damage: 1.55, color: '#ffdb83', description: 'Disparo preciso de largo alcance.' },
    { name: 'Ametralladora', price: 28, interval: 0.078, range: 365, speed: 435, damage: 0.90, color: '#fff0b0', description: 'Cadencia alta y fuego de supresión. Frena a la infantería.' },
    { name: 'Bazuca', price: 42, interval: 0.84, range: 475, speed: 270, damage: 9.5, color: '#ffa454', description: 'Estallido de área contra grupos. Recarga lenta.' },
    { name: 'Lanzallamas', price: 36, interval: 0.115, range: 124, speed: 270, damage: 0.57, color: '#ff7749', description: 'Cono de corto alcance que deja al objetivo ardiendo.' }
  ];

  const bestiary = {
    merc:   { hp: 4, width: 22, height: 33, speed: 43, touchDamage: 7 },
    goblin: { hp: 3, width: 22, height: 24, speed: 112, touchDamage: 0 },
    pig:    { hp: 11, width: 67, height: 33, speed: 60, touchDamage: 17 },
    demon:  { hp: 6, width: 27, height: 30, speed: 72, touchDamage: 9 },
    titan:  { hp: 24, width: 46, height: 69, speed: 30, touchDamage: 22 },
    boss:   { hp: 124, width: 58, height: 78, speed: 25, touchDamage: 25 }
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
      age: 0, flash: 0, hit: 0, speed: spec.speed * (1 + rank * 0.24) * movement,
      touchDamage: Math.round(spec.touchDamage * (1 + rank * 0.35)),
      attackTimer: openingBomb ? 0.52 : 0.85 + Math.abs(x % 13) / 12,
      attackPhase: 'patrol', charge: 0, phaseTimer: 0,
      aggression: rank, attackCount: 0, burning: 0, suppression: 0,
      openingBomb, openingBreath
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
      targetX: e.bombX, targetY: e.y, radius: 32, life: duration, duration, damage: 4 });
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
          damage: 6 + Math.round(e.aggression * 2) });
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

  function updateEnemy(e, dt, { player, hostile, hazards, travel = false, advance = 0 }) {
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
    if (!travel && e.x > 628) {
      e.x = Math.max(628, e.x - e.speed * dt);
      return;
    }
    if (travel) e.x -= advance * dt * 0.45;
    const distance = Math.abs(e.x - player.x);
    if (e.kind === 'boss') {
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
      if (e.kind !== 'goblin') updateRanged(e, hostile, player, distance, hazards);
    }
    if (!travel) e.x = Math.max(0, Math.min(660, e.x));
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

  function drawBreath(g, hazard, clock) {
    const reach = breathReach(hazard);
    const height = reach * hazard.spread;
    g.save();
    g.translate(hazard.x, hazard.y);
    g.rotate(hazard.angle);
    g.globalAlpha = Math.min(1, hazard.life / 0.19);
    g.fillStyle = 'rgba(255,66,21,.48)';
    g.beginPath();
    g.moveTo(0, -4);
    g.lineTo(reach, -height);
    g.lineTo(reach, height);
    g.lineTo(0, 4);
    g.fill();
    for (let x = 0; x < reach; x += 8) {
      const spread = x * hazard.spread;
      const y = Math.round(Math.sin(x * 0.19 - clock * 45) * spread * 0.72);
      g.fillStyle = '#e84730';
      g.fillRect(x, y - 5, 14, 11);
      g.fillStyle = '#ffae4b';
      g.fillRect(x + 2, y - 3, 10, 7);
      g.fillStyle = '#ffe5a0';
      g.fillRect(x, Math.round(y * 0.42) - 1, 8, 3);
    }
    g.restore();
  }

  function drawHazards(g, hazards, clock) {
    g.save();
    for (const hazard of hazards) {
      g.globalAlpha = 1;
      const x = Math.round(hazard.x);
      const y = Math.round(hazard.y);
      if (hazard.kind === 'fire-orb') {
        const direction = Math.sign(hazard.targetX - hazard.startX);
        const phase = 1 - hazard.life / hazard.duration;
        for (let ember = 1; ember <= 4; ember++) {
          g.fillStyle = ember % 2 ? '#f86831' : '#ffc66a';
          g.fillRect(x - direction * ember * 10, y + Math.sin(clock * 37 + ember) * 7, 5 - ember, 5 - ember);
        }
        g.save();
        g.translate(x, y);
        g.rotate(phase * direction * Math.PI * 3);
        g.fillStyle = '#24182a';
        g.fillRect(-6, -4, 12, 14);
        g.fillRect(-3, -9, 6, 7);
        g.fillStyle = '#7baa85';
        g.fillRect(-4, -3, 8, 11);
        g.fillStyle = '#f8783a';
        g.fillRect(-3, 2, 6, 5);
        g.fillRect(-5, -12, 10, 6);
        g.fillStyle = '#ffda79';
        g.fillRect(-2, -15 - Math.round(Math.sin(clock * 37) * 2), 5, 7);
        g.restore();
      } else if (hazard.kind === 'ground-fire') {
        g.globalAlpha = Math.min(1, hazard.life / 0.38);
        g.fillStyle = '#7a302d';
        g.fillRect(x - hazard.radius, y - 3, hazard.radius * 2, 6);
        g.fillStyle = '#f07b35';
        g.fillRect(x - hazard.radius + 3, y - 4, hazard.radius * 2 - 6, 2);
        for (let dx = -hazard.radius + 3; dx < hazard.radius; dx += 7) {
          const height = 9 + Math.round((1 + Math.sin(clock * 17 + dx)) * 6);
          const lean = Math.round(Math.sin(clock * 12 + dx) * 2);
          g.fillStyle = '#e44a2c';
          g.fillRect(x + dx - 4, y - height + 4, 9, height - 4);
          g.fillRect(x + dx + lean - 2, y - height, 5, 7);
          g.fillStyle = '#ff973c';
          g.fillRect(x + dx - 2, y - height + 6, 5, height - 6);
          g.fillStyle = '#ffe099';
          g.fillRect(x + dx - 1, y - Math.round(height * 0.45), 3, Math.round(height * 0.45));
          g.fillStyle = '#ffd586';
          g.fillRect(x + dx + lean, y - height - 4 - Math.round((clock * 14 + dx + 36) % 8), 2, 2);
        }
      } else if (hazard.kind === 'demon-flame') {
        drawBreath(g, hazard, clock);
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
