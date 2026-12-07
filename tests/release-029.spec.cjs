const { test, expect } = require('@playwright/test');

const tap = (page, id) => page.locator('#' + id).tap();
const state = page => page.evaluate(() => window.templarQA.state());
const advance = (page, seconds) => page.evaluate(seconds => window.templarQA.advance(seconds), seconds);
const readProfile = page => page.evaluate(() => window.templarQA.profile());

async function openGame(page, initial) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(saved => {
    if (!localStorage.getItem('templar-save-v2')) {
      localStorage.setItem('templar-save-v2', JSON.stringify(saved));
    }
  }, initial);
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.goto('/?qa=1');
  return errors;
}

async function startWave(page, wave = 1) {
  await tap(page, 'continueCheckpoint');
  await page.evaluate(wave => { window.templarQA.stateView().wave = wave; }, wave);
  await tap(page, 'start');
  expect((await state(page)).phase).toBe('combat');
}

function defenseSave(overrides = {}) {
  return {
    unlocked: 1, bank: 100, support: 1, mobile: 1, slots: [3],
    checkpoints: {
      1: {attempt: 'nuevos-enemigos', phase: 'deploy', wave: 1, hp: 82,
        coins: 0, earned: 0, supportHealth: {3: 60}, runSeed: 98},
    },
    ...overrides,
  };
}

async function summonDragon(page) {
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.encounter = 11;
    s.spawn = 0;
    s.enemies = [];
    s.hostile = [];
    s.hazards = [];
  });
  await advance(page, .04);
  const challenge = (await state(page)).dragon;
  expect(challenge?.phase).toBe('challenge');
  expect(challenge.combo).toHaveLength(3);
  expect(new Set(challenge.combo).size).toBe(3);
  expect(challenge.combo.every(key => /^[jkliou]$/i.test(key))).toBe(true);
  await expect(page.locator('#dragonKeys')).toBeVisible();
  return challenge;
}

async function buyBazooka(page) {
  await page.locator('#unit').selectOption('0');
  await page.locator('#weapon').selectOption('2');
  await expect(page.locator('#equip')).toContainText(/comprar/i);
  await tap(page, 'equip');
  expect((await state(page)).loadout.equipped[0]).toBe(2);
}

test('la bazuca permanece al retomar una misión y se paga de nuevo en la siguiente', async ({page}) => {
  const errors = await openGame(page, {unlocked: 1, bank: 200});
  const price = await page.evaluate(() => window.TemplarCombat.weapons[2].price);
  await buyBazooka(page);
  expect((await readProfile(page)).bank).toBe(200 - price);
  await page.reload();
  expect((await state(page)).loadout.equipped[0]).toBe(2);
  await tap(page, 'start');
  expect((await state(page)).loadout.equipped[0]).toBe(2);
  await page.reload();
  await tap(page, 'continueCheckpoint');
  expect((await state(page)).loadout.equipped[0]).toBe(2);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    Object.assign(s, {world: TemplarWorld.travelEnd - 1, obstacles: [], mines: [], enemies: [], hostile: []});
  });
  await page.keyboard.down('ArrowRight');
  await advance(page, .1);
  await page.keyboard.up('ArrowRight');
  expect((await state(page)).phase).toBe('deploy');
  await page.evaluate(() => { window.templarQA.stateView().wave = 5; });
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    Object.assign(s, {left: 0, enemies: [], hostile: [], hazards: []});
  });
  await advance(page, 3.2);
  expect((await state(page)).phase).toBe('victory');
  await tap(page, 'start');
  expect(await state(page)).toMatchObject({mission: 2, phase: 'shop', loadout: {equipped: Array(10).fill(0)}});
  expect((await readProfile(page)).bank).toBe(200 - price);
  await buyBazooka(page);
  expect((await readProfile(page)).bank).toBe(200 - 2 * price);
  expect(errors).toEqual([]);
});

test('la maldición reduce en seis puntos solo al apoyo y le impide disparar durante tres segundos', async ({page}) => {
  const errors = await openGame(page, defenseSave());
  await startWave(page);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.spawn = 999;
    const wizard = TemplarCombat.spawn('wizard', 440, 280);
    Object.assign(wizard, {h: 999, speed: 0, attackTimer: 0});
    s.enemies = [wizard];
  });
  await advance(page, 1.3);
  const cursed = await state(page);
  expect(cursed.hp).toBe(82);
  expect(cursed.supportHealth[3]).toBe(54);
  expect(cursed.supportSilencedUntil - cursed.clock).toBeGreaterThan(2.7);
  expect(cursed.supportSilencedUntil - cursed.clock).toBeLessThanOrEqual(3);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    const target = TemplarCombat.spawn('merc', 310, 260);
    Object.assign(target, {h: 999, speed: 0, attackTimer: 999});
    s.enemies = [target];
    s.projectiles = [];
  });
  await advance(page, cursed.supportSilencedUntil - cursed.clock - .1);
  expect((await state(page)).projectiles).toHaveLength(0);
  await page.keyboard.press('f');
  await advance(page, .04);
  expect((await state(page)).projectiles.length).toBeGreaterThan(0);
  await page.evaluate(() => { window.templarQA.stateView().projectiles = []; });
  await advance(page, .5);
  expect((await state(page)).projectiles.length).toBeGreaterThan(0);
  expect((await state(page)).supportHealth[3]).toBe(54);
  expect(errors).toEqual([]);
});

test('las tres teclas correctas invocan a san Miguel y reanudan la horda sin perder salud', async ({page}, testInfo) => {
  const errors = await openGame(page, defenseSave());
  await startWave(page, 3);
  const challenge = await summonDragon(page);
  const start = await state(page);
  const prompt = testInfo.outputPath('dragon-reto.png');
  await page.screenshot({path: prompt, animations: 'disabled', fullPage: true});
  await testInfo.attach('Reto del dragón', {path: prompt, contentType: 'image/png'});

  await expect(page.locator('#dragonClock')).toHaveAttribute('max', '2');
  await advance(page, 1.65);
  expect((await state(page)).dragon.phase).toBe('challenge');
  for (const key of challenge.combo) {
    await page.keyboard.press(key);
    await advance(page, .05);
  }
  await advance(page, .3);
  expect((await state(page)).dragon.phase).toBe('success');
  expect((await state(page)).hp).toBe(start.hp);
  const victory = testInfo.outputPath('dragon-san-miguel.png');
  await page.screenshot({path: victory, animations: 'disabled', fullPage: true});
  await testInfo.attach('San Miguel detiene al dragón', {path: victory, contentType: 'image/png'});
  await advance(page, 2.2);
  expect((await state(page)).dragon).toBeFalsy();
  expect((await state(page)).phase).toBe('combat');
  expect((await state(page)).hp).toBe(start.hp);
  expect((await state(page)).left).toBeLessThanOrEqual(start.left);
  expect(errors).toEqual([]);
});

test('el reto también se completa tocando los tres botones en orden en el iPad', async ({page}) => {
  const errors = await openGame(page, defenseSave());
  await startWave(page, 3);
  const challenge = await summonDragon(page);
  for (const key of challenge.combo) {
    await page.locator(`#dragonKeys [data-dragon-key="${key}"]`).tap();
    await advance(page, .15);
  }
  expect((await state(page)).dragon.phase).toBe('success');
  expect((await state(page)).hp).toBe(82);
  expect(errors).toEqual([]);
});

test('pasar el límite de tiempo activa el tornado y deja la salud a la mitad una sola vez', async ({page}, testInfo) => {
  const errors = await openGame(page, defenseSave());
  await startWave(page, 3);
  await summonDragon(page);
  await tap(page, 'pause');
  await advance(page, 2);
  expect((await state(page)).dragon.phase).toBe('challenge');
  await tap(page, 'resume');
  await advance(page, 1.9);
  expect((await state(page)).dragon.phase).toBe('challenge');
  await advance(page, .2);
  expect((await state(page)).dragon.phase).toBe('failure');
  expect((await state(page)).hp).toBe(82);
  await advance(page, .65);
  expect((await state(page)).hp).toBe(41);
  const failure = testInfo.outputPath('dragon-tornado.png');
  await page.screenshot({path: failure, animations: 'disabled', fullPage: true});
  await testInfo.attach('Tornado de calaveras', {path: failure, contentType: 'image/png'});
  await advance(page, .82);
  expect((await state(page)).dragon).toBeFalsy();
  expect((await state(page)).hp).toBe(41);
  expect(errors).toEqual([]);
});

test('si pulsas una tecla de la lista fuera de orden, el dragón atraviesa la horda', async ({page}) => {
  const errors = await openGame(page, defenseSave());
  await startWave(page, 3);
  const challenge = await summonDragon(page);
  await page.keyboard.press(challenge.combo[1]);
  await advance(page, .7);
  expect((await state(page)).dragon.phase).toBe('failure');
  expect((await state(page)).hp).toBe(41);
  expect(errors).toEqual([]);
});
