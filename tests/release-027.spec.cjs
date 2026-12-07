const { test, expect } = require('@playwright/test');

const tap = (page, id) => page.locator('#' + id).tap();
const state = page => page.evaluate(() => window.templarQA.state());
const profile = page => page.evaluate(() => window.templarQA.profile());
const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);
const cell = (page, index) => page.locator('[data-cell="' + index + '"]');

async function openGame(page, { bank = 0, coins = 0, support = 0, supportHealth = {}, weapons, equipped, unlocked = 1 } = {}) {
  const saved = {
    bank, support, unlocked,
    checkpoints: {
      1: { attempt: 'qa-horda-uno', phase: 'deploy', wave: 1, hp: 100, coins,
        earned: coins, supportHealth, runSeed: 98, runTime: 45, defeated: 0,
        loadout: weapons ? {weapons, equipped} : undefined },
    },
  };
  await page.addInitScript(saved => {
    if (!localStorage.getItem('templar-save-v2')) {
      localStorage.setItem('templar-save-v2', JSON.stringify(saved));
    }
  }, saved);
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?qa=1');
  expect((await state(page)).phase).toBe('shop');
  return errors;
}

async function reachDefense(page) {
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.world = TemplarWorld.travelEnd - 1;
    s.obstacles = [];
    s.mines = [];
    s.enemies = [];
  });
  await page.keyboard.down('ArrowRight');
  await advance(page, .05);
  await page.keyboard.up('ArrowRight');
  expect((await state(page)).phase).toBe('deploy');
}

async function arrangeWave(page) {
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.spawn = 999;
    s.left = 4;
    s.enemies = Array.from({ length: 6 }, (_, index) => {
      const kind = index === 5 ? 'boss' : 'merc';
      const enemy = TemplarCombat.spawn(kind, 385 + index * 36, 280);
      Object.assign(enemy, { h: 12 + index, speed: 0, attackTimer: 999 });
      return enemy;
    });
  });
  await advance(page, 0);
}

test('reponer una baja conserva su arma, permite recolocarla y funciona con siete apoyos', async ({page}, testInfo) => {
  const weapons = Array.from({length: 10}, (_, id) => id === 4 ? [0, 2] : [0]);
  const equipped = Array.from({length: 10}, (_, id) => id === 4 ? 2 : 0);
  const errors = await openGame(page, {
    support: 7, bank: 5, coins: 24, supportHealth: {3: 0, 4: 0, 5: 31}, weapons, equipped,
  });
  await tap(page, 'continueCheckpoint');
  const before = await state(page);
  const fallenCell = before.slots.indexOf(4);
  const emptyCell = before.slots.findIndex(id => id === null);
  const replacement = page.locator('#replaceSupport');
  await expect(page.locator('#deploySupport')).toBeDisabled();
  await expect(replacement).toBeEnabled();
  await expect(cell(page, fallenCell)).toHaveClass(/knockout/);
  await cell(page, fallenCell).tap();
  await replacement.tap();

  expect(await state(page)).toMatchObject({ coins: 9, earned: 24, supportHealth: {3: 0, 4: 60, 5: 31} });
  expect(await profile(page)).toMatchObject({ bank: 5, support: 7 });
  expect((await state(page)).loadout.equipped).toEqual(equipped);
  await expect(cell(page, fallenCell)).not.toHaveClass(/knockout/);
  await expect(replacement).toBeDisabled();
  await expect(page.locator('#status')).toHaveText('Apoyo 2 repuesto · −15 monedas');
  await expect(page.locator('#deployFunds')).toContainText('Tesoro 5 · En misión 9');
  const screenshot = testInfo.outputPath('reposicion-cobrada.png');
  await page.screenshot({path: screenshot, animations: 'disabled', fullPage: true});
  await testInfo.attach('Reposición cobrada', {path: screenshot, contentType: 'image/png'});
  await cell(page, emptyCell).tap();
  expect((await state(page)).slots[emptyCell]).toBe(4);

  await page.reload();
  await tap(page, 'continueCheckpoint');
  const restored = await state(page);
  expect(restored.slots[emptyCell]).toBe(4);
  expect(restored).toMatchObject({coins: 9, supportHealth: {3: 0, 4: 60, 5: 31}, loadout: {equipped}});
  await tap(page, 'start');
  const deployed = (await state(page)).allies.map(unit => unit.id);
  expect(deployed).toContain(4);
  expect(deployed).not.toContain(3);
  expect(errors).toEqual([]);
});

test('reponer un apoyo cubre con el tesoro la parte que falta en la misión', async ({page}) => {
  const errors = await openGame(page, {support: 1, bank: 6, coins: 9, supportHealth: {3: 0}});
  await tap(page, 'continueCheckpoint');
  await expect(page.locator('#replaceSupport')).toBeEnabled();
  await tap(page, 'replaceSupport');
  expect(await state(page)).toMatchObject({coins: 0, earned: 9, supportHealth: {3: 60}});
  expect(await profile(page)).toMatchObject({bank: 0, support: 1});
  await expect(page.locator('#replaceSupport')).toBeHidden();
  expect(errors).toEqual([]);
});

test('la intervención gratuita ralentiza el combate, elimina el 70 % y solo sirve una vez por intento', async ({page}, testInfo) => {
  const errors = await openGame(page);
  const intervention = page.locator('#intervention');
  await tap(page, 'continueCheckpoint');
  await expect(intervention).toBeDisabled();
  await tap(page, 'start');
  await expect(intervention).toBeDisabled();
  await arrangeWave(page);
  await expect(intervention).toBeEnabled();
  const baseline = await state(page);
  await intervention.tap();
  await expect(intervention).toBeDisabled();

  await page.keyboard.down('ArrowRight');
  await advance(page, .5);
  await page.keyboard.up('ArrowRight');
  const descent = await state(page);
  const distance = descent.player.x - baseline.player.x;
  expect(distance).toBeGreaterThan(5);
  expect(distance).toBeLessThan(45);
  expect(descent.enemies.length + descent.left).toBe(10);
  const screenshot = testInfo.outputPath('descenso-angelical.png');
  await page.screenshot({path: screenshot, animations: 'disabled'});
  await testInfo.attach('descenso-angelical', {path: screenshot, contentType: 'image/png'});

  await tap(page, 'pause');
  await advance(page, 2);
  expect((await state(page)).enemies.length + (await state(page)).left).toBe(10);
  await tap(page, 'resume');
  await advance(page, 1.05);
  const impact = await state(page);
  expect(impact.enemies.length + impact.left).toBe(3);
  expect(impact.coins).toBe(baseline.coins);
  expect(impact.enemies.some(enemy => enemy.kind === 'boss')).toBe(true);
  await advance(page, 1.5);
  await expect(intervention).toBeDisabled();

  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.left = 0;
    s.enemies = [];
    s.hostile = [];
  });
  await advance(page, 3.2);
  expect(await state(page)).toMatchObject({phase: 'travel', wave: 2});
  await reachDefense(page);
  await tap(page, 'start');
  await arrangeWave(page);
  await expect(intervention).toBeDisabled();
  expect(errors).toEqual([]);
});

test('el uso de la intervención persiste al recargar o reiniciar y queda libre en la misión siguiente', async ({page}) => {
  const errors = await openGame(page, {unlocked: 2});
  const intervention = page.locator('#intervention');
  const mission = page.locator('#mission');
  await mission.selectOption('1');
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  await arrangeWave(page);
  await expect(intervention).toBeEnabled();
  await page.keyboard.press('5');
  await expect(intervention).toBeDisabled();

  await page.reload();
  await mission.selectOption('1');
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  await arrangeWave(page);
  await expect(intervention).toBeDisabled();

  await page.reload();
  await mission.selectOption('1');
  await tap(page, 'start');
  await reachDefense(page);
  await tap(page, 'start');
  await arrangeWave(page);
  await expect(intervention).toBeDisabled();

  await page.reload();
  await mission.selectOption('2');
  await tap(page, 'start');
  await reachDefense(page);
  await tap(page, 'start');
  await arrangeWave(page);
  await expect(intervention).toBeEnabled();
  expect(errors).toEqual([]);
});
