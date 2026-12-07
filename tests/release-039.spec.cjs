const { test, expect } = require('@playwright/test');

const tap = (page, id) => page.locator('#' + id).tap();
const state = page => page.evaluate(() => window.templarQA.state());
const profile = page => page.evaluate(() => window.templarQA.profile());
const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);

function checkpoint(overrides = {}) {
  return {
    attempt: 'relevo-39', phase: 'deploy', wave: 2, hp: 87, coins: 80, earned: 80,
    supportHealth: {3: 54}, runSeed: 98, runTime: 50, defeated: 40, ...overrides,
  };
}

async function openGame(page, saved) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (saved) {
    await page.addInitScript(saved => {
      if (!localStorage.getItem('templar-save-v2')) {
        localStorage.setItem('templar-save-v2', JSON.stringify(saved));
      }
    }, saved);
  }
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.goto('/?qa=1');
  return errors;
}

async function loseDefense(page) {
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    const x = s.player.x;
    const y = s.player.y - 15;
    Object.assign(s, {hp: 6, invulnerable: 0, shield: 0, spawn: 999, enemies: [], hazards: []});
    s.hostile = [{x, y, oldX: x, oldY: y, vx: 0, vy: 0, life: 3, damage: 9, color: '#faa', size: 2}];
  });
  await advance(page, .05);
  expect(await state(page)).toMatchObject({phase: 'defeat', hp: 0});
}

test('la recuperación normal es gratuita y una derrota cuesta 35 monedas aunque se recargue', async ({page}) => {
  const errors = await openGame(page, {unlocked: 1, bank: 70, support: 1, slots: [3], checkpoints: {1: checkpoint()}});
  const resume = page.locator('#continueCheckpoint');
  await expect(resume).toContainText('Retomar horda 2');
  await expect(resume).not.toContainText('35');
  await resume.tap();
  expect(await profile(page)).toMatchObject({bank: 70, retries: {}});
  await loseDefense(page);
  await expect(resume).toContainText('35');
  expect(await profile(page)).toMatchObject({bank: 70, checkpoints: {1: {retryRequired: true}}});

  await page.reload();
  await expect(resume).toContainText('35');
  await resume.tap();
  expect(await state(page)).toMatchObject({phase: 'deploy', wave: 2, hp: 87, coins: 80, supportHealth: {3: 54}});
  const player = await profile(page);
  expect(player).toMatchObject({bank: 35, retries: {1: 1}});
  expect(player.checkpoints[1].retryRequired).toBeUndefined();

  await page.reload();
  await expect(resume).not.toContainText('35');
  await resume.tap();
  expect(await profile(page)).toMatchObject({bank: 35, retries: {1: 1}});
  expect(errors).toEqual([]);
});

test('una derrota con 34 monedas en el tesoro reinicia la misión sin gastar las monedas de la horda', async ({page}) => {
  const errors = await openGame(page, {unlocked: 1, bank: 34, support: 1, slots: [3], checkpoints: {1: checkpoint()}});
  await tap(page, 'continueCheckpoint');
  expect((await state(page)).coins).toBe(80);
  await loseDefense(page);
  await expect(page.locator('#continueCheckpoint')).toBeHidden();
  expect(await profile(page)).toMatchObject({bank: 34, checkpoints: {}, retries: {}});

  await page.reload();
  await expect(page.locator('#continueCheckpoint')).toBeHidden();
  await tap(page, 'start');
  expect(await state(page)).toMatchObject({mission: 1, wave: 1, world: 0, phase: 'travel', coins: 0});
  expect((await profile(page)).bank).toBe(34);
  expect(errors).toEqual([]);
});

test('el tercer reintento de la misma misión reinicia su ciudad y conserva las demás', async ({page}, testInfo) => {
  const record = {clears: 1, medal: 'plata', health: 50, coins: 80, time: 231000};
  const errors = await openGame(page, {
    unlocked: 7, bank: 120, support: 1, slots: [3],
    checkpoints: {1: checkpoint(), 4: checkpoint(), 5: checkpoint(), 7: checkpoint()},
    records: {1: record, 4: record, 5: record, 6: record},
    usedInterventions: {4: true, 5: true, 7: true},
  });
  await page.locator('#city').selectOption('1');
  await page.locator('#mission').selectOption('5');
  await tap(page, 'continueCheckpoint');

  for (let count = 1; count <= 3; count++) {
    await loseDefense(page);
    if (count === 2) {
      await page.reload();
      await page.locator('#city').selectOption('1');
      await page.locator('#mission').selectOption('5');
    }
    const resume = page.locator('#continueCheckpoint');
    await expect(resume).toContainText('35');
    expect((await profile(page)).bank).toBe(120 - (count - 1) * 35);
    await resume.tap();
    if (count < 3) {
      expect(await state(page)).toMatchObject({mission: 5, wave: 2, phase: 'deploy'});
      expect(await profile(page)).toMatchObject({bank: 120 - count * 35, retries: {5: count}});
    }
  }

  expect(await state(page)).toMatchObject({mission: 4, wave: 1, phase: 'shop', hp: 100});
  const saved = await profile(page);
  expect(saved).toMatchObject({
    bank: 15, support: 1, unlocked: 7, records: {1: record}, usedInterventions: {7: true}, retries: {},
  });
  expect(Object.keys(saved.checkpoints)).toEqual(['1', '7']);
  expect(Object.keys(saved.records)).toEqual(['1']);
  expect(Object.keys(saved.usedInterventions)).toEqual(['7']);
  await expect(page.locator('#city option[value="2"]')).toBeEnabled();
  await expect(page.locator('#mission option[value="5"]')).toHaveJSProperty('disabled', true);
  await expect(page.locator('#mission option[value="6"]')).toHaveJSProperty('disabled', true);
  const screenshot = testInfo.outputPath('tercer-reintento-reinicia-la-ciudad.png');
  await page.screenshot({path: screenshot, animations: 'disabled', fullPage: true});
  await testInfo.attach('Ciudad reiniciada por el tercer reintento', {path: screenshot, contentType: 'image/png'});

  await page.reload();
  expect(await state(page)).toMatchObject({mission: 4, wave: 1, phase: 'shop'});
  await expect(page.locator('#mission option[value="5"]')).toHaveJSProperty('disabled', true);
  await expect(page.locator('#city option[value="2"]')).toBeEnabled();
  expect((await profile(page)).bank).toBe(15);
  expect(errors).toEqual([]);
});

test('el tramo largo despliega cuatro amenazas aéreas entre sus seis primeras apariciones', async ({page}) => {
  const errors = await openGame(page);
  await page.evaluate(() => window.templarQA.setSeed(21));
  await tap(page, 'start');
  await page.keyboard.down('ArrowRight');
  let observed;
  try {
    observed = await page.evaluate(() => {
      const qa = window.templarQA;
      const s = qa.stateView();
      const threat = [];
      const baseY = [];
      const times = [];
      const count = s.obstacles.length;
      const worldGoal = TemplarWorld.travelEnd;
      s.shield = 60;
      // Isolate spawn timing and horizontal pacing from contacts with the solid scenery.
      s.obstacles.length = 0;
      for (let frame = 0; frame < 190 && s.phase === 'travel' && threat.length < 6; frame++) {
        const encounter = s.encounter;
        qa.advance(.1);
        if (s.encounter > encounter) {
          threat.push(s.enemies.at(-1).kind);
          baseY.push(s.enemies.at(-1).baseY);
          times.push(s.clock);
          s.enemies.length = 0;
        }
      }
      return {threat, baseY, times, count, worldGoal, distance: s.world};
    });
  } finally {
    await page.keyboard.up('ArrowRight');
  }
  expect(observed.worldGoal).toBe(3000);
  expect(observed.count).toBe(24);
  expect(observed.distance).toBeGreaterThan(2400);
  expect(observed.threat).toEqual(['demon', 'goblin', 'demon', 'demon', 'demon', 'goblin']);
  expect(observed.threat.filter(kind => kind === 'demon')).toHaveLength(4);
  expect(observed.baseY.map(y => Math.max(...observed.baseY) - y)).toEqual([45, 0, 45, 45, 45, 0]);
  expect(observed.times[0]).toBeLessThan(2.6);
  expect(observed.times.slice(1).every((time, index) => time - observed.times[index] < 3.2)).toBe(true);
  expect(errors).toEqual([]);
});

test('35 monedas bastan para el tercer reintento y la ciudad en curso vuelve a la primera misión', async ({page}) => {
  const errors = await openGame(page, {
    unlocked: 3, bank: 35, support: 1, slots: [3], retries: {3: 2},
    checkpoints: {3: checkpoint({wave: 5})},
  });
  await tap(page, 'continueCheckpoint');
  await loseDefense(page);
  const resume = page.locator('#continueCheckpoint');
  await expect(resume).toHaveText('Reiniciar ciudad · 35 monedas');
  await resume.tap();

  expect(await state(page)).toMatchObject({mission: 1, wave: 1, phase: 'shop', hp: 100});
  expect(await profile(page)).toMatchObject({unlocked: 1, bank: 0, support: 1, checkpoints: {}, retries: {}});
  await expect(page.locator('#mission option[value="2"]')).toHaveJSProperty('disabled', true);
  await expect(page.locator('#city option[value="1"]')).toHaveJSProperty('disabled', true);
  await tap(page, 'start');
  expect(await state(page)).toMatchObject({mission: 1, wave: 1, world: 0, phase: 'travel'});
  expect(errors).toEqual([]);
});
