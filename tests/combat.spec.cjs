const { test, expect } = require('@playwright/test');

test.beforeEach(async ({page}) => {
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => typeof window.TemplarCombat)).toBe('object');
});

test('la bala rápida alcanza al primer objetivo aunque el cuadro sea largo', async ({page}) => {
  const result = await page.evaluate(() => {
    const { fire, move, hit, spawn } = window.TemplarCombat;
    const projectiles = [];
    const nearest = spawn('goblin', 78, 280);
    const farther = spawn('goblin', 113, 280);
    fire(projectiles, {x: 40, y: 272, weapon: 1});
    move(projectiles, 0.30);
    hit(projectiles, [farther, nearest]);
    return [nearest.h, farther.h, projectiles[0].dead];
  });
  expect(result).toEqual([0.28, 1, true]);
});

test('bazuca con daño de área, lanzallamas de corto alcance y fusil dirigido', async ({page}) => {
  const result = await page.evaluate(() => {
    const { fire, move, hit, spawn } = window.TemplarCombat;
    const projectiles = [];
    const target = spawn('pig', 180, 280);
    const close = spawn('pig', 201, 269);
    const remote = spawn('pig', 280, 280);
    fire(projectiles, {x: 120, y: 265, weapon: 2});
    move(projectiles, 0.35);
    hit(projectiles, [target, close, remote]);
    const flames = [];
    fire(flames, {x: 60, y: 264, weapon: 3});
    const tooFar = fire([], {x: 60, y: 264, weapon: 3, target: remote});
    const shots = [];
    fire(shots, {x: 120, y: 264, weapon: 0, target: spawn('demon', 210, 192)});
    return {
      damages: [target.maxHp - target.h, close.maxHp - close.h, remote.maxHp - remote.h],
      flameCount: flames.length,
      tooFar,
      pointsUp: shots[0].vy < 0,
    };
  });
  expect(result).toEqual({damages: [5, 2.5, 0], flameCount: 3, tooFar: false, pointsUp: true});
});

test('los cerdos anuncian su embestida y los enemigos a distancia disparan', async ({page}) => {
  const results = await page.evaluate(() => {
    const { spawn, updateEnemy } = window.TemplarCombat;
    const player = {x: 160, y: 280};
    return ['pig', 'merc', 'demon', 'titan', 'boss'].map(kind => {
      const enemy = spawn(kind, 360, kind === 'demon' ? 210 : 280);
      enemy.attackTimer = 0;
      const hostile = [];
      const phases = {};
      for (let frame = 0; frame < 110; frame++) {
        const before = enemy.x;
        updateEnemy(enemy, 1 / 60, {player, hostile});
        phases[enemy.attackPhase] ||= {frame, delta: Math.abs(enemy.x - before)};
      }
      return { kind, phases, shots: hostile.length };
    });
  });
  const [pig, ...ranged] = results;
  expect(pig.phases.warning.frame).toBeLessThan(pig.phases.charge.frame);
  expect(pig.phases.recover.frame).toBeGreaterThan(pig.phases.charge.frame);
  for (const {kind, phases, shots} of ranged) {
    expect(phases.warning, kind).toBeTruthy();
    expect(phases.recover, kind).toBeTruthy();
    expect(shots, kind).toBeGreaterThan(0);
  }
});

test('los mercenarios veteranos tienen alcances y defensas tácticas diferentes', async ({page}) => {
  const result = await page.evaluate(() => {
    const { fire, move, hit, spawn, updateEnemy } = window.TemplarCombat;
    const veteran = variant => spawn('merc', 350, 280, 2, variant);
    const raider = veteran(1);
    const sniper = veteran(3);
    const guard = veteran(4);
    const player = {x: 150, y: 280};
    raider.attackTimer = sniper.attackTimer = 0;
    const hostile = [];
    updateEnemy(raider, 1 / 60, {player, hostile});
    updateEnemy(sniper, 1 / 60, {player, hostile});
    const intent = sniper.intentAngle;
    player.y = 170;
    for (let frame = 0; frame < 60 && hostile.length === 0; frame++) {
      updateEnemy(sniper, 1 / 60, {player, hostile});
    }
    const hitGuard = (dir, phase) => {
      guard.h = guard.maxHp;
      guard.attackPhase = phase;
      const bullets = [];
      fire(bullets, {x: dir > 0 ? 315 : 385, y: 266, dir});
      move(bullets, 0.10);
      hit(bullets, [guard]);
      return Math.round((guard.maxHp - guard.h) * 100) / 100;
    };
    return {
      beginner: spawn('merc', 350, 280, 1.66, 3).role,
      roles: [raider.role, sniper.role, guard.role],
      raiderApproached: raider.x < 350 && raider.attackPhase === 'patrol',
      lockedAim: Math.abs(Math.atan2(hostile[0].vy, hostile[0].vx) - intent) < 0.01,
      guardDamage: [hitGuard(1, 'patrol'), hitGuard(-1, 'patrol'), hitGuard(1, 'recover')]
    };
  });
  expect(result).toEqual({
    beginner: 'rifle',
    roles: ['raider', 'sharpshooter', 'guard'],
    raiderApproached: true,
    lockedAim: true,
    guardDamage: [0.6, 1, 1]
  });
});

test('cada familia de jefes fija un ataque anunciado y lo intensifica en la segunda fase', async ({page}) => {
  const result = await page.evaluate(() => {
    const { spawn, updateEnemy } = window.TemplarCombat;
    const player = {x: 155, y: 280};
    function attack(city, weakened) {
      const boss = spawn('boss', 350, 280, 2, 0, {city, mission: 10, wave: 7});
      if (weakened) boss.h = 1;
      boss.attackTimer = 0;
      const hostile = [];
      const phases = [];
      let warning;
      for (let frame = 0; frame < 135 && !hostile.length; frame++) {
        updateEnemy(boss, 1 / 60, {player, hostile});
        if (phases.at(-1) !== boss.attackPhase) phases.push(boss.attackPhase);
        if (boss.attackPhase === 'warning') warning = boss.intent;
      }
      return { role: boss.role, stage: boss.stage, shots: hostile.length, phases,
        rows: warning.lanes ?? [], columns: warning.columns ?? [],
        moved: boss.x < 330, vertical: hostile.every(shot => shot.vx === 0 && shot.vy > 0) };
    }
    return {
      titles: Array.from({length: 10}, (_, city) => spawn('boss', 350, 280, 2, 0, {city}).title),
      warm: Array.from({length: 5}, (_, city) => attack(city, false)),
      strong: Array.from({length: 5}, (_, city) => attack(city, true))
    };
  });

  expect(new Set(result.titles).size).toBe(10);
  expect(result.warm.map(e => e.role)).toEqual(['fan', 'charge', 'siege', 'lanes', 'beam']);
  expect(result.warm.map(e => e.shots)).toEqual([3, 1, 2, 1, 1]);
  expect(result.strong.map(e => e.shots)).toEqual([5, 1, 3, 2, 2]);
  expect(result.warm.every(e => e.stage === 1 && e.phases[0] === 'warning' && e.phases.at(-1) === 'recover')).toBe(true);
  expect(result.strong.every(e => e.stage === 2)).toBe(true);
  expect(result.warm[1]).toMatchObject({ moved: true, phases: ['warning', 'charge', 'recover'] });
  expect(result.strong[2]).toMatchObject({ vertical: true, columns: [97, 155, 213] });
  expect(result.strong[3].rows).toEqual([264, 215]);
});
