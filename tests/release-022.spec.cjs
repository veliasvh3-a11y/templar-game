const { test, expect } = require('@playwright/test');

const tap = (page, id) => page.locator('#' + id).tap();
const state = page => page.evaluate(() => window.templarQA.state());
const profile = page => page.evaluate(() => window.templarQA.profile());
const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);

async function openGame(page, savedProfile) {
  if (savedProfile) {
    await page.addInitScript(saved => {
      if (!localStorage.getItem('templar-save-v1')) {
        localStorage.setItem('templar-save-v1', JSON.stringify(saved));
      }
    }, savedProfile);
  }
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?qa=1');
  expect((await state(page)).phase).toBe('shop');
  return errors;
}

function savedAtDeployment({bank = 45, coins = 0, support = 0} = {}) {
  return {
    bank, support, unlocked: 1,
    checkpoints: {
      1: { attempt: 'qa-horda-uno', phase: 'deploy', wave: 1, hp: 100,
        coins, earned: coins, runSeed: 98, runTime: 45, defeated: 0 },
    },
  };
}

async function reachNextDeployment(page) {
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.world = TemplarWorld.travelEnd - 1;
    s.obstacles = [];
    s.enemies = [];
  });
  await page.keyboard.down('ArrowRight');
  await advance(page, .05);
  await page.keyboard.up('ArrowRight');
  expect((await state(page)).phase).toBe('deploy');
}

test('el botín sigue cayendo y se guarda por encima del antiguo máximo de monedas', async ({page}) => {
  const errors = await openGame(page);
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.spawn = 999;
    s.earned = 225;
    s.coins = 205;
    s.drops = [{ x: s.player.x, y: s.player.y - 5, age: 0, value: 17 }];
    const beaten = TemplarCombat.spawn('merc', s.player.x, s.player.y);
    beaten.h = 0;
    s.enemies = [beaten];
  });
  await advance(page, .05);
  const gathered = await state(page);
  expect(gathered.earned).toBeGreaterThan(242);
  expect(gathered.coins).toBe(gathered.earned - 20);
  expect(gathered.coins).toBeGreaterThan(222);
  await reachNextDeployment(page);
  await page.reload();
  await tap(page, 'continueCheckpoint');
  const recovered = await state(page);
  expect(recovered).toMatchObject({ phase: 'deploy', coins: gathered.coins, earned: gathered.earned });
  expect(errors).toEqual([]);
});

test('la bendición cuesta 99, muestra su preparación y restaura toda la salud', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await tap(page, 'start');
  const blessing = page.locator('#blessing');
  const setFunds = async (coins, hp) => {
    await page.evaluate(({ coins, hp }) => {
      const s = window.templarQA.stateView();
      s.coins = coins;
      s.earned = coins;
      s.hp = hp;
      s.spawn = 999;
    }, { coins, hp });
    await advance(page, 0);
  };

  await setFunds(98, 36);
  await expect(blessing).toBeDisabled();
  await setFunds(99, 100);
  await expect(blessing).toBeDisabled();
  await setFunds(99, 36);
  await expect(blessing).toBeEnabled();
  await expect(blessing).toContainText('99');
  await blessing.tap();
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.hostile = [{ x: s.player.x, y: s.player.y - 15, vx: 0, vy: 0, life: 3, damage: 50, color: '#faa', size: 2 }];
  });
  await advance(page, .12);
  expect(await state(page)).toMatchObject({ coins: 0, hp: 36, blessing: { healed: false } });
  await advance(page, .9);
  expect(await state(page)).toMatchObject({ coins: 0, hp: 100 });
  const image = testInfo.outputPath('bendicion.png');
  await page.screenshot({path: image, animations: 'disabled'});
  await testInfo.attach('bendicion', {path: image, contentType: 'image/png'});
  await expect(blessing).toBeDisabled();
  expect(errors).toEqual([]);
});

test('el refuerzo comprado en despliegue puede asignarse directamente a una casilla y mover de nuevo', async ({page}, testInfo) => {
  await page.setViewportSize({width: 834, height: 1194});
  const errors = await openGame(page, savedAtDeployment({ bank: 45, coins: 20 }));
  await tap(page, 'continueCheckpoint');
  await tap(page, 'deploySupport');
  expect(await profile(page)).toMatchObject({ bank: 30, support: 1 });
  expect((await state(page)).coins).toBe(20);

  const destination = page.locator('[data-cell="8"]');
  await destination.tap();
  expect((await state(page)).slots[8]).toBe(3);
  await destination.tap();
  await page.locator('[data-cell="0"]').tap();
  expect((await state(page)).slots[0]).toBe(3);
  expect((await state(page)).slots[8]).toBeNull();
  expect((await profile(page)).slots[0]).toBe(3);
  await advance(page, 0);
  const fitted = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  expect(fitted).toBe(true);
  const image = testInfo.outputPath('refuerzo-desplegado.png');
  await page.screenshot({path: image, animations: 'disabled', fullPage: true});
  await testInfo.attach('refuerzo-desplegado', {path: image, contentType: 'image/png'});

  await page.reload();
  await tap(page, 'continueCheckpoint');
  expect((await state(page)).slots[0]).toBe(3);
  expect((await profile(page)).bank).toBe(30);
  expect(errors).toEqual([]);
});

test('el despliegue puede usar monedas del campo cuando el banco está vacío', async ({page}) => {
  const errors = await openGame(page, savedAtDeployment({ bank: 0, coins: 20 }));
  await tap(page, 'continueCheckpoint');
  await tap(page, 'deploySupport');
  expect(await profile(page)).toMatchObject({ bank: 0, support: 1 });
  expect((await state(page)).coins).toBe(5);
  await expect(page.locator('#deploySupport')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('el apoyo dispara, recibe daño de proyectiles y una baja se conserva entre hordas', async ({page}) => {
  const errors = await openGame(page, savedAtDeployment({ support: 1 }));
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    const ally = s.allies.find(({id}) => id === 3);
    s.spawn = 999;
    s.enemies = [TemplarCombat.spawn('merc', ally.x + 180, 280)];
  });
  await advance(page, .05);
  const opening = await state(page);
  expect(opening.projectiles.length).toBeGreaterThan(0);
  expect(opening.supportHealth[3]).toBeGreaterThan(5);

  const fireAtAlly = async dmg => {
    await page.evaluate(damage => {
      const s = window.templarQA.stateView();
      const ally = s.allies.find(({id}) => id === 3);
      s.hostile = [{ x: ally.x, y: ally.y - 15, vx: 0, vy: 0, life: 3, damage, color: '#faa', size: 2 }];
    }, dmg);
    await advance(page, .05);
  };
  await fireAtAlly(5);
  const hurt = await state(page);
  expect(hurt.supportHealth[3]).toBeLessThan(opening.supportHealth[3]);
  expect(hurt.supportHealth[3]).toBeGreaterThan(0);
  expect(hurt.hp).toBe(opening.hp);
  await advance(page, 1);
  await fireAtAlly(200);
  expect((await state(page)).supportHealth[3]).toBe(0);
  expect((await profile(page)).support).toBe(1);

  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.left = 0;
    s.enemies = [];
    s.hostile = [];
  });
  await advance(page, 3.2);
  expect(await state(page)).toMatchObject({ phase: 'travel', wave: 2, supportHealth: { 3: 0 } });
  await page.reload();
  await tap(page, 'continueCheckpoint');
  await reachNextDeployment(page);
  expect((await state(page)).supportHealth[3]).toBe(0);
  await tap(page, 'start');
  expect((await state(page)).supportHealth[3]).toBe(0);
  expect(errors).toEqual([]);
});

test('las armas compradas y equipadas en tienda producen disparos y cadencias distintos', async ({page}) => {
  const errors = await openGame(page, { bank: 500, unlocked: 1 });
  const shots = [];
  for (const name of ['Fusil', 'Ametralladora', 'Bazuca', 'Lanzallamas']) {
    const choice = page.locator('#weapon option', {hasText: name});
    const id = Number(await choice.getAttribute('value'));
    await page.locator('#weapon').selectOption(String(id));
    if (await page.locator('#equip').isEnabled()) await tap(page, 'equip');
    expect((await state(page)).loadout.equipped[0]).toBe(id);
    await page.reload();
    expect((await state(page)).loadout.equipped[0]).toBe(id);
    await tap(page, 'start');
    await page.keyboard.down('f');
    await advance(page, .26);
    await page.keyboard.up('f');
    shots.push((await state(page)).projectiles.filter(projectile => projectile.weapon === id));
    await page.reload();
  }
  const [rifle, machine, rocket, flame] = shots;
  expect(rifle.length).toBeGreaterThan(0);
  expect(machine.length).toBeGreaterThan(rifle.length);
  expect(rocket).toHaveLength(1);
  expect(rocket[0].damage).toBeGreaterThan(rifle[0].damage);
  expect(flame.length).toBeGreaterThan(1);
  expect(flame.some(projectile => Math.abs(projectile.vy) > 1)).toBe(true);
  expect(flame[0].initialLife).toBeLessThan(rifle[0].initialLife);
  expect(errors).toEqual([]);
});

test('la música coral se activa y regula independientemente y el ajuste sobrevive a recargar', async ({page}) => {
  const errors = await openGame(page);
  await page.locator('#settings summary').tap();
  const music = page.locator('#music');
  const volume = page.locator('#musicVolume');
  const regularVolume = await page.locator('#volume').inputValue();
  const ambience = await page.locator('#ambient').isChecked();
  await music.check();
  const quiet = await volume.evaluate(input => {
    const lower = Number(input.min) + Number(input.step);
    return String(Number(input.value) === lower ? Number(input.max) : lower);
  });
  await volume.fill(quiet);
  await page.reload();
  await page.locator('#settings summary').tap();
  await expect(music).toBeChecked();
  await expect(volume).toHaveValue(quiet);
  await expect(page.locator('#volume')).toHaveValue(regularVolume);
  expect(await page.locator('#ambient').isChecked()).toBe(ambience);
  await music.uncheck();
  await page.reload();
  await page.locator('#settings summary').tap();
  await expect(music).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('el explorador avisa antes de estallar y el lanzador alterna disparo con fuego esquivable', async ({page}) => {
  const errors = await openGame(page);
  const worked = await page.evaluate(() => {
    const { spawn, updateEnemy, updateHazards, hazardHits } = TemplarCombat;
    const player = { x: 100, y: 280 };
    const closeHazards = [];
    const closeShots = [];
    const scout = spawn('merc', 135, 280, 1, 1, { city: 0, gear: 'wrap' });
    const close = { player, hostile: closeShots, hazards: closeHazards };
    updateEnemy(scout, .02, close);
    const warning = scout.attackPhase;
    for (let frame = 0; frame < 20; frame++) updateEnemy(scout, .02, close);
    const safeDuringWarning = closeHazards.length === 0;
    for (let frame = 0; frame < 30 && scout.h > 0; frame++) updateEnemy(scout, .02, close);

    const distantHazards = [];
    const distantShots = [];
    const thrower = spawn('merc', 250, 280, 1, 0, { city: 0, gear: 'cap' });
    const distant = { player, hostile: distantShots, hazards: distantHazards };
    for (let frame = 0; frame < 300 && !Number.isFinite(thrower.bombX); frame++) updateEnemy(thrower, .02, distant);
    const aimed = thrower.bombX;
    const bulletsBeforeOrb = distantShots.length;
    distant.player = { x: 40, y: 280 };
    for (let frame = 0; frame < 60 && !distantHazards.length; frame++) updateEnemy(thrower, .02, distant);
    const orb = distantHazards[0];
    const orbSafe = !hazardHits(orb, player);
    updateHazards(distantHazards, .75);
    const ground = distantHazards[0];
    return {
      warning, safeDuringWarning, scoutDefeated: scout.h === 0, spark: closeHazards[0]?.kind,
      sparkNear: hazardHits(closeHazards[0], player), sparkFar: hazardHits(closeHazards[0], { x: 260, y: 280 }),
      closeGunfire: closeShots.length,
      bulletsBeforeOrb, aimed, orb: orb.kind, landing: orb.targetX, orbSafe,
      ground: ground.kind, groundedInFire: hazardHits(ground, player),
      jumpingInFire: hazardHits(ground, { x: player.x, y: player.y - 30 }),
    };
  });

  expect(worked).toMatchObject({
    warning: 'warning', safeDuringWarning: true, scoutDefeated: true, spark: 'spark-burst',
    sparkNear: true, sparkFar: false, closeGunfire: 0,
    aimed: 100, orb: 'fire-orb', landing: 100, orbSafe: true,
    ground: 'ground-fire', groundedInFire: true, jumpingInFire: false,
  });
  expect(worked.bulletsBeforeOrb).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
