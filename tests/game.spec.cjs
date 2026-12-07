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
    await page.keyboard.down('f');
    for (let step = 0; step < 8; step++) {
      if ((await readState(page)).phase !== 'travel') break;
      await advance(page, 4);
    }
  } finally {
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('f');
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

test('victoria de la quinta horda transfiere monedas y abre la ciudad siguiente', async ({page}, testInfo) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('templar02')) {
      localStorage.setItem('templar02', JSON.stringify({bank: 100, mobile: 0, support: 0, mission: 10}));
    }
  });
  await openGame(page);
  await expect(page.locator('#city option').nth(1)).toHaveJSProperty('disabled', true);
  expect((await readState(page)).mission).toBe(3);
  await reachDefense(page);
  await page.evaluate(() => { window.templarQA.stateView().wave = 5; });
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.left = 1;
    s.spawn = 0;
  });
  await advance(page, .05);
  expect((await readState(page)).enemies.map(enemy => enemy.kind)).toEqual(['boss']);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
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
  expect((await readProfile(page))).toMatchObject({bank: 136, unlocked: 4});
  await saveScreenshot(page, testInfo, '05-labaro');
  await tap(page, 'start');
  await expectPhase(page, 'shop');
  expect((await readState(page)).mission).toBe(4);
  await expect(page.locator('#city option:checked')).toHaveText('Ceuta');
  await page.reload();
  await expectPhase(page, 'shop');
  expect((await readProfile(page))).toMatchObject({bank: 136, unlocked: 4});
});

// Thousands of browser inputs and canvas snapshots can exhaust WebKit while recording traces.
const playthroughTest = test.extend({trace: 'off'});
playthroughTest('Nueva York 1 se puede ganar con entradas del navegador en sus cinco hordas', async ({page}, testInfo) => {
  test.setTimeout(360000);
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = await openGame(page);
  await page.evaluate(() => window.templarQA.setSeed(6241));

  // This test checks state after browser inputs and paints the victory frame for its screenshot.
  const step = (seconds, render = false) => page.evaluate(({seconds, render}) => {
    const qa = window.templarQA;
    qa.advance(seconds, {render});
    const s = qa.stateView();
    const trapNear = s.obstacles.some(({type, x, width, height}) => {
      const distance = x - width / 2 - s.world;
      return type === 'spike' ? distance > -8 && distance < 39
        : distance >= -1 && distance < (height + 8) * .76 && s.player.y > 280 - height + 4;
    });
    const incoming = s.hostile.some(bullet => {
      const arrival = (s.player.x - bullet.x) / bullet.vx;
      const impact = bullet.y + bullet.vy * arrival;
      return !bullet.dead && arrival > .06 && arrival < .32 && Math.abs(impact - (s.player.y - 15)) < 22;
    });
    const mineNear = s.mines.some(mine => mine.phase === 'idle' && mine.x - s.world > 18 && mine.x - s.world < 51);
    const goblinImpact = s.enemies.reduce((soonest, enemy) => {
      if (enemy.kind !== 'goblin' || enemy.h <= 0) return soonest;
      const dx = enemy.x - s.player.x;
      const roadSpeed = s.phase === 'travel' ? window.TemplarCombat.playerSpeed : 0;
      const closingSpeed = enemy.speed + roadSpeed * Math.sign(dx);
      return Math.min(soonest, (enemy.entryDelay || 0) + (Math.abs(dx) - 13) / closingSpeed);
    }, Infinity);
    const dangers = [];
    for (const hazard of s.hazards) {
      if (hazard.kind === 'fire-orb') dangers.push({ x: hazard.targetX, radius: hazard.radius + 15 });
      if (hazard.kind === 'ground-fire') dangers.push({ x: hazard.x, radius: hazard.radius + 11 });
      if (hazard.kind === 'demon-flame') {
        dangers.push({ x: hazard.x + Math.cos(hazard.angle) * hazard.reach * .6, radius: hazard.reach * .65 });
      }
    }
    for (const enemy of s.enemies) {
      if (enemy.attackPhase !== 'warning') continue;
      if (Number.isFinite(enemy.bombX)) dangers.push({ x: enemy.bombX, radius: 48 });
      if (enemy.tactic === 'spark') dangers.push({ x: enemy.x, radius: 70 });
      if (enemy.flameAim) {
        const origin = enemy.x + enemy.dir * 15;
        dangers.push({ x: origin + Math.cos(enemy.flameAim.angle) * 145, radius: 143 });
      }
      if (enemy.kind === 'pig') dangers.push({ x: enemy.x + enemy.dir * 100, radius: 120 });
    }
    const targets = s.enemies.filter(enemy => enemy.h > 0 && enemy.x < 625);
    const target = targets.reduce((nearest, enemy) =>
      !nearest || Math.abs(enemy.x - s.player.x) < Math.abs(nearest.x - s.player.x) ? enemy : nearest, null);
    return {
      phase: s.phase, wave: s.wave, hp: s.hp, coins: s.coins, payout: s.payout,
      clearing: s.clear > 0, grounded: s.grounded, trapNear, mineNear, goblinImpact, incoming, dangers,
      x: s.player.x, direction: s.player.dir, targetX: target?.x, left: s.left, supportHp: s.supportHealth, defeated: s.defeated,
      canShield: s.coins >= 15 && !s.powerCooldown && !s.shield,
      canBless: s.coins >= 99 && !s.powerCooldown && !s.blessing,
      canAir: s.coins >= 40 && !s.powerCooldown && targets.length > 1,
      dragonPhase: s.dragon?.phase, dragonCombo: s.dragon?.combo.slice(s.dragon.index),
      hasTargets: targets.length > 0, shield: s.shield,
      canIntervene: !s.interventionUsed && !s.dragon && targets.length > 0 && s.left > 15,
    };
  }, {seconds, render});
  const jump = async () => {
    await page.keyboard.down('ArrowUp');
    const result = await step(.1);
    await page.keyboard.up('ArrowUp');
    return result;
  };

  await tap(page, 'recruit');
  await tap(page, 'support');
  await tap(page, 'start');
  const results = [];
  let supports = 1;
  for (let wave = 1; wave <= 5; wave++) {
    await expectPhase(page, 'travel');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('f');
    let travel = await step(0);
    for (let i = 0; i < 320 && travel.phase === 'travel'; i++) {
      const leap = travel.trapNear || travel.mineNear || travel.incoming || travel.goblinImpact < .68;
      if (travel.hp < 40 && travel.canShield && leap && !travel.grounded) await tap(page, 'shield');
      travel = await (travel.grounded && leap ? jump() : step(.1));
    }
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('f');
    expect(travel.phase, JSON.stringify(results)).toBe('deploy');
    expect(travel.wave).toBe(wave);
    if (wave > 1 && wave <= 3 && travel.coins >= 27) {
      await tap(page, 'deploySupport');
      supports++;
    }
    expect((await readState(page)).slots.filter(Boolean)).toHaveLength(supports);
    const deployment = await readState(page);
    // Spread out rifle support so the same firebomb cannot hit the whole line.
    const positions = [0, 9, 3];
    const ids = deployment.slots.filter(Boolean).sort((a, b) => a - b);
    for (const [index, id] of ids.entries()) {
      const slots = (await readState(page)).slots;
      const current = slots.indexOf(id);
      if (current === positions[index]) continue;
      await page.locator(`[data-cell="${current}"]`).tap();
      await page.locator(`[data-cell="${positions[index]}"]`).tap();
    }
    const replacement = page.locator('#replaceSupport');
    for (let i = 0; i < supports && (await readState(page)).coins >= 35 && await replacement.isEnabled(); i++) {
      await replacement.tap();
    }
    await tap(page, 'start');
    await page.keyboard.down('f');
    let defense = await step(0);
    let directionKey = null;
    async function moveWith(key) {
      if (key === directionKey) return;
      if (directionKey) await page.keyboard.up(directionKey);
      directionKey = key;
      if (directionKey) await page.keyboard.down(directionKey);
    }
    for (let i = 0; i < 650 && defense.phase === 'combat'; i++) {
      if (defense.dragonPhase) {
        await moveWith(null);
        if (defense.dragonPhase === 'challenge') {
          for (const key of defense.dragonCombo) await page.keyboard.press(key);
        }
        defense = await step(.35);
        if (!defense.dragonPhase) {
          await page.keyboard.up('f');
          await page.keyboard.down('f');
        }
        continue;
      }
      if (defense.canIntervene && wave === 5 && await page.locator('#intervention').isEnabled()) {
        await tap(page, 'intervention');
      }
      if (defense.clearing) await moveWith('ArrowRight');
      else {
        const { x, dangers, direction } = defense;
        const threatened = dangers.some(zone => Math.abs(x - zone.x) < zone.radius);
        if (defense.hp < 75 && defense.canBless) await tap(page, 'blessing');
        else if (defense.canShield && ((defense.hp < 52 && defense.hasTargets) || (defense.hp < 73 &&
          (threatened || defense.incoming || defense.goblinImpact < .26)))) {
          await tap(page, 'shield');
        } else if (defense.hp < 28 && defense.canAir) await tap(page, 'air');

        if (x > 310) await moveWith('ArrowLeft');
        else if (threatened) {
          const left = Math.max(19, x - 65);
          const right = Math.min(290, x + 65);
          const safety = distance => Math.min(...dangers.map(zone => Math.abs(distance - zone.x) - zone.radius));
          await moveWith(x < 42 || (x < 265 && safety(right) > safety(left)) ? 'ArrowRight' : 'ArrowLeft');
        } else {
          const desired = Number.isFinite(defense.targetX) && defense.targetX < x - 19 ? -1 : 1;
          if (!Number.isFinite(defense.targetX) && !defense.left && x > 120) await moveWith('ArrowLeft');
          else if (direction !== desired) {
            await moveWith(desired < 0 ? 'ArrowLeft' : 'ArrowRight');
            defense = await step(.02);
            await moveWith(null);
          } else await moveWith(null);
        }
      }
      if (defense.shield > 0 && defense.shield < .15) {
        defense = await step(defense.shield + .001);
      } else {
        const leap = defense.grounded && (defense.incoming || defense.goblinImpact < .69);
        defense = await (leap ? jump() : step(.14));
      }
    }
    await moveWith(null);
    await page.keyboard.up('f');
    results.push({
      wave, healthBefore: travel.hp, healthAfter: defense.hp, coins: defense.coins,
      defeated: defense.defeated, supportHp: defense.supportHp, payout: defense.payout, phase: defense.phase,
    });
    expect(defense.phase, JSON.stringify(results)).toBe(wave === 5 ? 'victory' : 'travel');
    expect(defense.hp).toBeGreaterThan(0);
  }
  const last = await readState(page);
  expect(last.payout).toBeGreaterThan(0);
  expect(last.earned).toBeGreaterThanOrEqual(last.payout);
  expect(await readProfile(page)).toMatchObject({unlocked: 2, bank: last.payout, mobile: 1, support: supports});
  await step(2, true);
  await saveScreenshot(page, testInfo, '06-victoria-mision-completa');
  await testInfo.attach('cinco-hordas', {body: JSON.stringify(results, null, 2), contentType: 'application/json'});
  console.log(testInfo.project.name, JSON.stringify(results));
  expect(errors).toEqual([]);
});
