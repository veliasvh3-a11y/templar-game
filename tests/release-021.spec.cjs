const { test, expect } = require('@playwright/test');

const tap = (page, id) => page.locator('#' + id).tap();
const state = page => page.evaluate(() => window.templarQA.state());
const profile = page => page.evaluate(() => window.templarQA.profile());
const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);

async function openGame(page, savedProfile) {
  if (savedProfile) {
    await page.addInitScript(saved => {
      if (!localStorage.getItem('templar-save-v2')) {
        localStorage.setItem('templar-save-v2', JSON.stringify(saved));
      }
    }, savedProfile);
  }
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?qa=1');
  await expect(page.locator('canvas')).toBeVisible();
  expect((await state(page)).phase).toBe('shop');
  return errors;
}

async function reachFirstDeployment(page) {
  await page.evaluate(() => window.templarQA.setSeed(21));
  await tap(page, 'start');
  try {
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('f');
    for (let step = 0; step < 8 && (await state(page)).phase === 'travel'; step++) {
      await advance(page, 4);
    }
  } finally {
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('f');
  }
  expect((await state(page)).phase).toBe('deploy');
}

function carried({ mission, wave, phase, hp, coins, earned, runSeed }) {
  return { mission, wave, phase, hp, coins, earned, runSeed };
}

async function prepareCheckpointFight(page) {
  // These scenarios isolate save and debrief behavior; the full mission uses the normal horde.
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.left = 0;
    s.enemies = [
      TemplarCombat.spawn('merc', 285, 280),
      TemplarCombat.spawn('goblin', 321, 280),
      TemplarCombat.spawn('pig', 365, 280),
    ];
  });
}

test('la ficha táctica cambia con la misión sin desbloquear ciudades futuras', async ({page}, testInfo) => {
  await page.setViewportSize({width: 834, height: 1194});
  const errors = await openGame(page, { bank: 45, unlocked: 5 });
  const briefing = page.locator('#briefing');
  await expect(briefing).toBeVisible();
  const ceuta = await page.evaluate(() => TemplarWorld.briefing(1, 4));
  await expect(briefing).toContainText(ceuta.title);
  await expect(briefing).toContainText(ceuta.district);
  await expect(briefing).toContainText(ceuta.objective);
  const fitting = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  expect(fitting).toBe(true);
  await advance(page, 0);
  const path = testInfo.outputPath('ficha-ceuta-ipad.png');
  await page.screenshot({path, animations: 'disabled', fullPage: true});
  await testInfo.attach('ficha-ceuta-ipad', {path, contentType: 'image/png'});

  await page.locator('#city').selectOption('0');
  await page.locator('#mission').selectOption('1');
  const newYork = await page.evaluate(() => TemplarWorld.briefing(0, 1));
  expect(ceuta.title).not.toEqual(newYork.title);
  await expect(briefing).toContainText(newYork.title);
  await expect(briefing).toContainText(newYork.route);
  await expect(page.locator('#city option[value="2"]')).toHaveJSProperty('disabled', true);
  expect(errors).toEqual([]);
});

test('el despliegue guarda y reanuda salud, botín y semilla tras recargar', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await tap(page, 'recruit');
  await tap(page, 'support');
  await reachFirstDeployment(page);

  const first = carried(await state(page));
  const checkpoint = (await profile(page)).checkpoints['1'];
  expect(checkpoint).toMatchObject({
    phase: 'deploy', wave: first.wave, hp: first.hp, coins: first.coins,
    earned: first.earned, runSeed: first.runSeed,
  });
  const bank = (await profile(page)).bank;
  await page.reload();
  expect((await state(page)).phase).toBe('shop');
  await expect(page.locator('#continueCheckpoint')).toBeVisible();
  const path = testInfo.outputPath('reanudar-puesto.png');
  await advance(page, 0);
  await page.screenshot({path, animations: 'disabled'});
  await testInfo.attach('reanudar-puesto', {path, contentType: 'image/png'});
  await tap(page, 'continueCheckpoint');
  expect(carried(await state(page))).toEqual(first);
  expect((await profile(page)).bank).toBe(bank);
  await expect(page.locator('#deployment')).toBeVisible();

  await tap(page, 'start');
  await prepareCheckpointFight(page);
  await page.keyboard.down('f');
  try {
    for (let step = 0; step < 32 && (await state(page)).phase === 'combat'; step++) {
      await advance(page, 2);
    }
  } finally {
    await page.keyboard.up('f');
  }
  const betweenWaves = carried(await state(page));
  expect(betweenWaves).toMatchObject({phase: 'travel', wave: 2});
  expect((await profile(page)).checkpoints['1']).toMatchObject({
    phase: betweenWaves.phase, wave: betweenWaves.wave, hp: betweenWaves.hp,
    coins: betweenWaves.coins, earned: betweenWaves.earned, runSeed: betweenWaves.runSeed,
  });
  await page.reload();
  await tap(page, 'continueCheckpoint');
  expect(carried(await state(page))).toEqual(betweenWaves);
  expect((await state(page)).world).toBe(0);
  expect(errors).toEqual([]);
});

test('los ajustes de accesibilidad y de sonido se guardan tras recargar', async ({page}) => {
  const errors = await openGame(page);
  const settings = page.locator('#settings');
  await settings.locator('summary').tap();
  const reduced = page.locator('#reducedEffects');
  const gamepad = page.locator('#gamepadEnabled');
  const ambient = page.locator('#ambient');
  const volume = page.locator('#volume');
  await expect(reduced).toBeVisible();
  await expect(gamepad).not.toBeChecked();
  const nextAmbient = !(await ambient.isChecked());
  const nextReduced = !(await reduced.isChecked());
  await reduced.setChecked(nextReduced);
  await gamepad.check();
  await ambient.setChecked(nextAmbient);
  const volumeValue = await volume.evaluate(input => {
    const min = Number(input.min);
    const max = Number(input.max);
    return String(Number(input.value) === min ? max : min);
  });
  await volume.fill(volumeValue);

  await page.reload();
  if (await settings.locator('summary').isVisible() && !(await reduced.isVisible())) {
    await settings.locator('summary').tap();
  }
  await expect(gamepad).toBeChecked();
  if (nextReduced) await expect(reduced).toBeChecked();
  else await expect(reduced).not.toBeChecked();
  expect(await page.locator('html').evaluate(root => root.classList.contains('reduced-effects'))).toBe(nextReduced);
  if (nextAmbient) await expect(ambient).toBeChecked();
  else await expect(ambient).not.toBeChecked();
  await expect(volume).toHaveValue(volumeValue);
  expect(errors).toEqual([]);
});

test('un mando estándar requiere permiso explícito y al desconectar libera la dirección', async ({page}) => {
  await page.addInitScript(() => {
    window.testPad = {
      connected: true, index: 0, mapping: 'standard', id: 'Playwright standard controller',
      axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})),
    };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [window.testPad],
    });
  });
  const errors = await openGame(page);
  await tap(page, 'start');
  await page.evaluate(() => { window.testPad.axes[0] = 1; });
  await page.clock.runFor(200);
  expect((await state(page)).world).toBe(0);

  await tap(page, 'pause');
  await page.locator('#settings summary').tap();
  await page.locator('#gamepadEnabled').check();
  await tap(page, 'resume');
  await page.clock.runFor(200);
  expect((await state(page)).world).toBeGreaterThan(10);
  await page.evaluate(() => { window.testPad = null; });
  await page.clock.runFor(50);
  const position = (await state(page)).world;
  await page.clock.runFor(150);
  expect((await state(page)).world).toBe(position);
  expect(errors).toEqual([]);
});

test('la victoria registra el resultado, abona una sola vez y limpia el punto de control', async ({page}, testInfo) => {
  test.setTimeout(80000);
  const squad = Array.from({length: 10}, () => [0, 2]);
  const errors = await openGame(page, {
    bank: 120, unlocked: 1, mobile: 2, support: 7,
    checkpoints: {
      1: {mission: 1, phase: 'deploy', wave: 5, hp: 100, coins: 25, earned: 25, runSeed: 98, attempt: 'qa-wave-five', runTime: 1200, defeated: 0,
        loadout: {equipped: Array(10).fill(2), weapons: squad}},
    },
  });
  await tap(page, 'continueCheckpoint');
  expect(carried(await state(page))).toMatchObject({mission: 1, phase: 'deploy', wave: 5, coins: 25});
  await tap(page, 'start');
  await prepareCheckpointFight(page);
  await page.keyboard.down('f');
  try {
    for (let step = 0; step < 48 && (await state(page)).phase === 'combat'; step++) {
      if ((await state(page)).clear) await page.keyboard.down('ArrowRight');
      await advance(page, 2);
    }
  } finally {
    await page.keyboard.up('f');
    await page.keyboard.up('ArrowRight');
  }

  const victory = await state(page);
  expect(victory.phase).toBe('victory');
  expect(victory.hp).toBeGreaterThan(0);
  expect(victory.payout).toBeGreaterThanOrEqual(25);
  const won = await profile(page);
  expect(won.bank).toBe(120 + victory.payout);
  expect(won.unlocked).toBe(2);
  expect(won.checkpoints['1']).toBeUndefined();
  expect(won.records['1']).toMatchObject({clears: 1, health: Math.round(victory.hp), coins: victory.payout});
  expect(won.records['1'].time).toBeGreaterThan(0);
  expect(won.records['1'].medal).toBeTruthy();
  await expect(page.locator('#summary')).toBeVisible();

  const path = testInfo.outputPath('resultado-horda-5.png');
  await page.screenshot({path, animations: 'disabled'});
  await testInfo.attach('resultado-horda-5', {path, contentType: 'image/png'});
  await page.reload();
  await page.locator('#mission').selectOption('1');
  await expect(page.locator('#record')).toBeVisible();
  expect(await profile(page)).toEqual(won);
  await expect(page.locator('#continueCheckpoint')).toBeHidden();
  expect(errors).toEqual([]);
});

test('los subtítulos de alertas funcionan incluso con el audio silenciado', async ({page}) => {
  const errors = await openGame(page);
  await page.locator('#settings summary').tap();
  await page.locator('#captions').check();
  await tap(page, 'mute');
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => TemplarAudio.play('boss'));
  await expect(page.locator('#soundCaption')).toHaveText('Entra el jefe');
  await expect(page.locator('#soundCaption')).toBeVisible();
  await page.clock.fastForward(1900);
  await expect(page.locator('#soundCaption')).toBeHidden();
  await page.reload();
  await page.locator('#settings summary').tap();
  await expect(page.locator('#captions')).toBeChecked();
  expect(errors).toEqual([]);
});
