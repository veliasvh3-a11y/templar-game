const { test, expect } = require('@playwright/test');

test('la campaña contiene diez ciudades con paisajes y recorridos diferenciados', async ({page}) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const { cities, background, obstacles, travelEnd } = window.TemplarWorld;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const g = canvas.getContext('2d');
    const scene = (city, scroll) => {
      background(g, {city, mission: 1, wave: 1, scroll, clock: 0.1});
      return canvas.toDataURL();
    };
    const generated = [];
    for (let city = 0; city < cities.length; city++) {
      for (let mission = 1; mission <= 10; mission++) {
        for (let wave = 1; wave <= 5; wave++) generated.push(obstacles(city, mission, wave, 15));
      }
    }
    const valid = generated.every(route => route.length === 24 && route.every((item, index) =>
      item.width > 0
      && item.height > 0
      && item.x > 0
      && item.x + item.width / 2 < travelEnd
      && ['step', 'spike', 'platform'].includes(item.type)
      && (index === 0 || item.x - item.width / 2 > route[index - 1].x + route[index - 1].width / 2)));
    return {
      cities: cities.map(city => city.name),
      distinctArt: new Set(cities.map((_, index) => scene(index, 0))).size,
      scrollingChangesScene: scene(0, 0) !== scene(0, 110),
      routes: generated.length,
      travelEnd,
      valid,
      stableSeed: JSON.stringify(obstacles(2, 4, 5, 15)) === JSON.stringify(obstacles(2, 4, 5, 15)),
      variedSeed: JSON.stringify(obstacles(2, 4, 5, 15)) !== JSON.stringify(obstacles(2, 4, 5, 16)),
    };
  });
  expect(result).toEqual({
    cities: ['Nueva York', 'Ceuta', 'Barcelona', 'Londres', 'Birmingham', 'París', 'Marsella', 'Berlín', 'Milán', 'Constantinopla'],
    distinctArt: 10,
    scrollingChangesScene: true,
    routes: 500,
    travelEnd: 3000,
    valid: true,
    stableSeed: true,
    variedSeed: true,
  });
});

test('migra ahorros, escuadrón y progreso, y deja el armamento a cargo de cada misión del guardado de Alpha 0.6', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('templar02', JSON.stringify({bank: 100, mobile: 2, support: 5, weapon: 2, mission: 12}));
  });
  await page.goto('/?qa=1');
  const profile = await page.evaluate(() => window.templarQA.profile());
  expect(profile).toMatchObject({bank: 100, mobile: 2, support: 5, unlocked: 5});
  expect(profile.slots.filter(Boolean).sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 7]);
  const state = await page.evaluate(() => window.templarQA.state());
  expect(state.loadout.equipped).toEqual(Array(10).fill(0));
  expect(state.loadout.weapons).toEqual(Array.from({length: 10}, () => [0]));
  await expect(page.locator('#city option:checked')).toHaveText('Ceuta');
  await expect(page.locator('#recruit')).toBeDisabled();
});

test('los límites de compra y el equipamiento individual resisten una recarga', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('templar02', JSON.stringify({bank: 999, mobile: 1, support: 6, mission: 1}));
  });
  await page.goto('/?qa=1');
  await page.locator('#recruit').tap();
  await page.locator('#support').tap();
  await expect(page.locator('#recruit')).toBeDisabled();
  await expect(page.locator('#support')).toBeDisabled();
  const ids = await page.locator('#unit option').evaluateAll(options => options.map(option => +option.value));
  expect(ids).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  await page.locator('#unit').selectOption('9');
  await page.locator('#weapon').selectOption('2');
  await page.locator('#equip').tap();
  const profile = await page.evaluate(() => window.templarQA.profile());
  expect(profile.bank).toBe(901);
  expect(profile.cityWeapons[0].equipped[9]).toBe(2);
  expect(profile.cityWeapons[0].equipped[0]).toBe(0);
  expect(profile.slots.filter(Boolean)).toHaveLength(7);
  await page.reload();
  expect(await page.evaluate(() => window.templarQA.profile())).toEqual(profile);
});

test('cada ciudad ofrece tres misiones y la tercera anuncia el jefe', async ({page}, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem('templar-save-v2', JSON.stringify({unlocked: 30}));
  });
  await page.goto('/?qa=1');
  const selector = page.locator('#mission');
  const city = page.locator('#city');
  await expect(city.locator('option')).toHaveCount(10);
  await expect(page.locator('#progress')).toHaveText('29/30 misiones completadas');
  for (let index = 0; index < 10; index++) {
    await city.selectOption(String(index));
    await expect(selector.locator('option')).toHaveCount(3);
    await expect(selector.locator('option').last()).toContainText('Misión 3 · Jefe');
    await expect(selector).toHaveValue(String(index * 3 + 3));
    await expect(page.locator('#sector')).toContainText('03/03');
  }
  await city.selectOption('0');
  await selector.focus();
  const screenshot = testInfo.outputPath('campana-tres-misiones.png');
  await page.screenshot({path: screenshot, animations: 'disabled', fullPage: true});
  await testInfo.attach('Campaña de tres misiones por ciudad', {path: screenshot, contentType: 'image/png'});
});

test('traslada una partida guardada de una ruta conservada y conserva intacto el guardado anterior', async ({page}) => {
  const kept = {
    attempt: 'ceuta-four', phase: 'deploy', wave: 5, hp: 61,
    coins: 19, earned: 36, supportHealth: {3: 0}, runSeed: 39, runTime: 280, defeated: 40,
  };
  const record = {clears: 1, medal: 'plata', health: 60, coins: 80, time: 231000};
  const old = {
    unlocked: 14, bank: 68, support: 1, slots: [3], equipped: [0, 0, 0, 2],
    weapons: [[0], [0], [0], [0, 2]], records: {10: record, 13: record},
    checkpoints: {13: {...kept, attempt: 'retired-route'}, 14: kept},
    usedInterventions: {9: true, 14: true},
  };
  await page.addInitScript(value => {
    if (!localStorage.getItem('templar-save-v1')) localStorage.setItem('templar-save-v1', JSON.stringify(value));
  }, old);
  await page.goto('/?qa=1');
  const readProfile = () => page.evaluate(() => window.templarQA.profile());
  expect(await readProfile()).toMatchObject({unlocked: 5, bank: 68, preparedWeapons: {}});
  expect((await readProfile()).records).toEqual({3: record});
  expect((await readProfile()).checkpoints).toEqual({5: kept});
  expect((await readProfile()).usedInterventions).toEqual({5: true});
  await expect(page.locator('#sector')).toHaveText('Ceuta · MISIÓN 02/03');
  await page.locator('#continueCheckpoint').tap();
  expect(await page.evaluate(() => window.templarQA.state())).toMatchObject({
    mission: 5, hp: 61, coins: 19, wave: 5, interventionUsed: true,
    loadout: {equipped: Array(10).fill(0)},
  });
  await page.reload();
  expect((await readProfile()).checkpoints).toEqual({5: kept});
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('templar-save-v1')))).toEqual(old);
});

 test('city armory retains weapons across missions and isolates cities', async ({page}) => {
 await page.addInitScript(()=>{if(!localStorage.getItem('templar-save-v2'))localStorage.setItem('templar-save-v2',JSON.stringify({bank:200,unlocked:4}));});
 await page.route('**/assets/intro/**',r=>r.fulfill({status:404,body:''}));
 await page.goto('/?qa=1');
 await page.evaluate(()=>{document.getElementById('frontMenu').hidden=true;document.getElementById('gameMain').hidden=false;});
 await page.locator('#city').selectOption('0');
 await page.locator('#mission').selectOption('1');
 await page.locator('#unit').selectOption('0');
 await page.locator('#weapon').selectOption('1');
 await page.locator('#equip').click();
 expect(await page.evaluate(()=>window.templarQA.profile().bank)).toBe(175);
 await page.locator('#mission').selectOption('2');
 expect(await page.evaluate(()=>window.templarQA.state().loadout.equipped[0])).toBe(1);
 await page.locator('#city').selectOption('1');
 expect(await page.evaluate(()=>window.templarQA.state().loadout.equipped[0])).toBe(0);
 });
