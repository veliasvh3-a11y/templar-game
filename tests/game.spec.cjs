const { test, expect } = require('@playwright/test');

const readState = page => page.evaluate(() => window.templarQA.state());
const readProfile = page => page.evaluate(() => window.templarQA.profile());
const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);
const expectPhase = (page, phase) => expect.poll(async () => (await readState(page)).phase).toBe(phase);
const tap = (page, id) => page.locator('#' + id).tap();

async function openGame(page) {
  const scriptErrors = [];
  page.on('pageerror', error => scriptErrors.push(error.message));
  await page.goto('/?qa=1');
  await expect(page.locator('canvas')).toBeVisible();
  await expectPhase(page, 'shop');
  return scriptErrors;
}

async function reachDefense(page) {
  await page.evaluate(() => window.templarQA.setSeed(21));
  await tap(page, 'start');
  await expectPhase(page, 'travel');
  try {
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('Space');
    for (let step = 0; step < 8; step++) {
      if ((await readState(page)).phase !== 'travel') break;
      await advance(page, 4);
    }
  } finally {
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('Space');
  }
  await expectPhase(page, 'deploy');
}

async function saveScreenshot(page, testInfo, name) {
  const artifact = testInfo.outputPath(name + '.png');
  await page.screenshot({path: artifact, animations: 'disabled'});
  await testInfo.attach(name, {path: artifact, contentType: 'image/png'});
}

test('inicio, audio y pausa táctiles en un perfil de iPad', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await saveScreenshot(page, testInfo, '01-tienda');
  await tap(page, 'start');
  await expectPhase(page, 'travel');
  await tap(page, 'pause');
  await tap(page, 'testaudio');
  await expect(page.locator('#audioStatus')).toContainText(/running|activo/i);
  await expect(page.locator('#pauseMenu')).toBeVisible();
  const stopped = await readState(page);
  expect(stopped.paused).toBe(true);
  await advance(page, 1);
  expect((await readState(page)).world).toBe(stopped.world);
  await tap(page, 'resume');
  await expect.poll(async () => (await readState(page)).paused).toBe(false);
  await expect(page.locator('#pauseMenu')).toBeHidden();
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await readState(page)).world).toBeGreaterThan(stopped.world + 10);
  await page.keyboard.up('ArrowRight');
  await saveScreenshot(page, testInfo, '02-recorrido');
  await tap(page, 'mute');
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('compras acumulativas, persistencia y despliegue táctico', async ({page}, testInfo) => {
  const errors = await openGame(page);
  const initial = await readProfile(page);
  await tap(page, 'recruit');
  await tap(page, 'support');
  const purchased = await readProfile(page);
  expect(purchased.bank).toBe(initial.bank - 45);
  await page.reload();
  await expectPhase(page, 'shop');
  expect(await readProfile(page)).toEqual(purchased);
  await reachDefense(page);
  const before = await readState(page);
  expect(before.wave).toBe(1);
  expect(before.hp).toBeGreaterThan(0);
  expect(before.slots.filter(Boolean)).toHaveLength(1);
  await page.locator('[data-cell="0"]').tap();
  await page.locator('[data-cell="5"]').tap();
  const relocated = await readState(page);
  expect(relocated.slots[0]).toBeNull();
  expect(relocated.slots[5]).toBe(before.slots[0]);
  expect((await readProfile(page)).slots).toEqual(relocated.slots);
  await saveScreenshot(page, testInfo, '03-despliegue');
  await tap(page, 'start');
  await expectPhase(page, 'combat');
  const waiting = await readState(page);
  expect(waiting.left).toBeGreaterThanOrEqual(28);
  await advance(page, 3);
  const started = await readState(page);
  expect(started.left).toBeLessThan(waiting.left);
  expect(started.encounter).toBeGreaterThan(0);
  await saveScreenshot(page, testInfo, '04-horda');
  expect(errors).toEqual([]);
});

test('el juego mantiene el botón de inicio pulsable en iPad vertical', async ({page}) => {
  await page.setViewportSize({width: 834, height: 1194});
  await openGame(page);
  await tap(page, 'start');
  await expectPhase(page, 'travel');
  const layout = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    target: document.querySelector('[data-k="jump"]').getBoundingClientRect().height,
  }));
  expect(layout.document).toBeLessThanOrEqual(layout.viewport + 1);
  expect(layout.target).toBeGreaterThanOrEqual(44);
});

test('dos botones táctiles mantenidos funcionan simultáneamente', async ({page, context, browserName}) => {
  test.skip(browserName !== 'chromium', 'Playwright usa CDP para inyectar dos contactos táctiles simultáneos.');
  await openGame(page);
  await tap(page, 'start');
  await page.locator('#controls').scrollIntoViewIfNeeded();
  const targets = await Promise.all(['right', 'jump'].map(key => page.locator('[data-k="' + key + '"]').boundingBox()));
  const touchPoints = targets.map((box, id) => ({x: box.x + box.width / 2, y: box.y + box.height / 2, id}));
  const session = await context.newCDPSession(page);
  try {
    const initial = await readState(page);
    await session.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints});
    await expect.poll(async () => (await readState(page)).world).toBeGreaterThan(initial.world + 5);
    await expect.poll(async () => (await readState(page)).player.y).toBeLessThan(initial.player.y - 5);
  } finally {
    await session.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await session.detach();
  }
  const stopped = await readState(page);
  await page.waitForTimeout(150);
  expect((await readState(page)).world).toBeLessThan(stopped.world + 5);
});

test('tiempo de cuadro visible en recorrido', async ({page, browserName}, testInfo) => {
  await openGame(page);
  await tap(page, 'start');
  const sample = await page.evaluate(async () => {
    const time = [];
    await new Promise(resolve => {
      function next(now) {
        time.push(now);
        if (time.length < 61) requestAnimationFrame(next);
        else resolve();
      }
      requestAnimationFrame(next);
    });
    const deltas = time.slice(1).map((value, i) => value - time[i]).sort((a, b) => a - b);
    return {medianMs: deltas[30], p95Ms: deltas[56], frames: deltas.length};
  });
  await testInfo.attach('rendimiento', {body: JSON.stringify(sample), contentType: 'application/json'});
  console.log(testInfo.project.name, sample);
  expect(sample.medianMs).toBeLessThan(browserName === 'webkit' ? 60 : 45);
});

test('trampas, duendes, monedas y proyectiles usan colisiones reales', async ({page}) => {
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await openGame(page);
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.spawn = 999;
    s.coins = 18;
    s.obstacles = [{x: 0, type: 'spike', width: 30, height: 18}];
  });
  await advance(page, 0.05);
  expect((await readState(page)).hp).toBe(89);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.obstacles = [];
    s.enemies = [TemplarCombat.spawn('goblin', s.player.x, 280)];
  });
  await advance(page, 0.05);
  expect((await readState(page)).coins).toBe(10);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    Object.assign(s.player, {y: 250, v: 150});
    s.grounded = false;
    s.enemies = [TemplarCombat.spawn('goblin', s.player.x, 280)];
  });
  await advance(page, 0.05);
  const stomp = await readState(page);
  expect(stomp.player.v).toBeLessThan(0);
  expect(stomp.enemies).toHaveLength(0);
  expect(stomp.coins).toBe(10);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    Object.assign(s.player, {y: 280, v: 0});
    s.invulnerable = 0;
    s.earned = 98;
    s.coins = 10;
    s.drops = [{x: s.player.x, y: 272, age: 0, value: 8}];
    s.hostile = [{x: s.player.x, y: s.player.y - 15, vx: 0, vy: 0, life: 3, damage: 6, color: '#faa', size: 2}];
  });
  await advance(page, 0.05);
  const after = await readState(page);
  expect(after.hp).toBe(83);
  expect(after.earned).toBe(106);
  expect(after.coins).toBe(18);
});

test('escudo, dron y bombardeo cobran una vez y tienen efectos distintos', async ({page}) => {
  await openGame(page);
  await reachDefense(page);
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.coins = 80;
    s.spawn = 999;
    s.enemies = [TemplarCombat.spawn('boss', 635, 280)];
  });
  await tap(page, 'shield');
  expect((await readState(page)).coins).toBe(65);
  expect((await readState(page)).shield).toBeGreaterThan(5);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.hostile = [{x: s.player.x, y: s.player.y - 15, vx: 0, vy: 0, life: 3, damage: 17, color: '#faa', size: 2}];
  });
  const hp = (await readState(page)).hp;
  await advance(page, 1.7);
  expect((await readState(page)).hp).toBe(hp);
  const originalBossHealth = (await readState(page)).enemies[0].h;
  await tap(page, 'drone');
  const drone = await readState(page);
  expect(drone.coins).toBe(40);
  expect(drone.enemies[0].h).toBe(originalBossHealth - 4);
  await expect(page.locator('#air')).toBeDisabled();
  await advance(page, 1.7);
  await tap(page, 'air');
  const aerial = await readState(page);
  expect(aerial.coins).toBe(0);
  expect(aerial.enemies[0].h).toBe(originalBossHealth - 14);
});

test('victoria de la séptima horda transfiere monedas y abre la ciudad siguiente', async ({page}, testInfo) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('templar02')) {
      localStorage.setItem('templar02', JSON.stringify({bank: 100, mobile: 0, support: 0, mission: 10}));
    }
  });
  await openGame(page);
  await expect(page.locator('#city option').nth(1)).toHaveJSProperty('disabled', true);
  expect((await readState(page)).mission).toBe(10);
  await reachDefense(page);
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.wave = 7;
    s.left = 0;
    s.enemies = [];
    s.coins = 36;
  });
  await advance(page, 3.2);
  await expectPhase(page, 'victory');
  await advance(page, 2);
  const victory = await readState(page);
  expect(victory.payout).toBe(36);
  expect(victory.banner).toBe(1);
  expect((await readProfile(page))).toMatchObject({bank: 136, unlocked: 11});
  await saveScreenshot(page, testInfo, '05-labaro');
  await tap(page, 'start');
  await expectPhase(page, 'shop');
  expect((await readState(page)).mission).toBe(11);
  await expect(page.locator('#city option:checked')).toHaveText('Ceuta');
  await page.reload();
  await expectPhase(page, 'shop');
  expect((await readProfile(page))).toMatchObject({bank: 136, unlocked: 11});
});

test('Nueva York 1 se puede ganar con entradas del navegador en sus siete hordas', async ({page}, testInfo) => {
  test.setTimeout(150000);
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = await openGame(page);
  await page.evaluate(() => window.templarQA.setSeed(6241));

  // The test supplies browser input and controls only time and the route seed.
  const step = seconds => page.evaluate(seconds => {
    const qa = window.templarQA;
    qa.advance(seconds);
    const s = qa.stateView();
    const trapNear = s.obstacles.some(({type, x, width}) => {
      const distance = x - width / 2 - s.world;
      return type === 'spike' && distance > -8 && distance < 39;
    });
    const incoming = s.hostile.some(bullet => {
      const arrival = (s.player.x - bullet.x) / bullet.vx;
      const impact = bullet.y + bullet.vy * arrival;
      return !bullet.dead && arrival > .06 && arrival < .32 && Math.abs(impact - (s.player.y - 15)) < 22;
    });
    return {
      phase: s.phase, wave: s.wave, hp: s.hp, coins: s.coins, payout: s.payout,
      clearing: s.clear > 0, grounded: s.grounded, trapNear, incoming,
      canShield: s.coins >= 15 && !s.powerCooldown && !s.shield,
    };
  }, seconds);
  const jump = async () => {
    await page.keyboard.down('ArrowUp');
    const result = await step(.15);
    await page.keyboard.up('ArrowUp');
    return result;
  };

  await tap(page, 'recruit');
  await tap(page, 'support');
  await tap(page, 'start');
  const results = [];
  for (let wave = 1; wave <= 7; wave++) {
    await expectPhase(page, 'travel');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('Space');
    let travel = await step(0);
    for (let i = 0; i < 180 && travel.phase === 'travel'; i++) {
      if (travel.hp < 45 && travel.canShield && (travel.trapNear || travel.incoming)) {
        await tap(page, 'shield');
      }
      travel = await (travel.grounded && (travel.trapNear || travel.incoming) ? jump() : step(.1));
    }
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('Space');
    expect(travel.phase, JSON.stringify(results)).toBe('deploy');
    expect(travel.wave).toBe(wave);
    expect((await readState(page)).slots.filter(Boolean)).toHaveLength(1);
    await tap(page, 'start');
    await page.keyboard.down('Space');
    let defense = await step(0);
    let looting = false;
    for (let i = 0; i < 500 && defense.phase === 'combat'; i++) {
      if (defense.clearing && !looting) {
        await page.keyboard.down('ArrowRight');
        looting = true;
      }
      if (!looting && defense.hp < 45 && defense.canShield && defense.incoming) {
        await tap(page, 'shield');
      }
      defense = await (defense.grounded && defense.incoming ? jump() : step(.25));
    }
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('Space');
    results.push({wave, healthBefore: travel.hp, healthAfter: defense.hp, coins: defense.coins, payout: defense.payout, phase: defense.phase});
    expect(defense.phase, JSON.stringify(results)).toBe(wave === 7 ? 'victory' : 'travel');
    expect(defense.hp).toBeGreaterThan(0);
  }
  const last = await readState(page);
  expect(last.payout).toBeGreaterThan(100);
  expect(last.earned).toBeGreaterThanOrEqual(last.payout);
  expect(await readProfile(page)).toMatchObject({unlocked: 2, bank: last.payout, mobile: 1, support: 1});
  await step(2);
  await saveScreenshot(page, testInfo, '06-victoria-mision-completa');
  await testInfo.attach('siete-hordas', {body: JSON.stringify(results, null, 2), contentType: 'application/json'});
  console.log(testInfo.project.name, JSON.stringify(results));
  expect(errors).toEqual([]);
});
