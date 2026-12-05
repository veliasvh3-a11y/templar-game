const { test, expect } = require('@playwright/test');

test('la campaña contiene diez ciudades con paisajes y recorridos diferenciados', async ({page}) => {
  await page.goto('/');
  const result = await page.evaluate(() => {
    const { cities, background, obstacles } = window.TemplarWorld;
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
        for (let wave = 1; wave <= 7; wave++) generated.push(obstacles(city, mission, wave, 15));
      }
    }
    const valid = generated.every(route => route.length === 20 && route.every((item, index) =>
      item.width > 0
      && item.height > 0
      && item.x > 0
      && item.x + item.width / 2 < 2450
      && ['step', 'spike', 'platform'].includes(item.type)
      && (index === 0 || item.x - item.width / 2 > route[index - 1].x + route[index - 1].width / 2)));
    return {
      cities: cities.map(city => city.name),
      distinctArt: new Set(cities.map((_, index) => scene(index, 0))).size,
      scrollingChangesScene: scene(0, 0) !== scene(0, 110),
      routes: generated.length,
      valid,
      stableSeed: JSON.stringify(obstacles(2, 4, 5, 15)) === JSON.stringify(obstacles(2, 4, 5, 15)),
      variedSeed: JSON.stringify(obstacles(2, 4, 5, 15)) !== JSON.stringify(obstacles(2, 4, 5, 16)),
    };
  });
  expect(result).toEqual({
    cities: ['Nueva York', 'Ceuta', 'Barcelona', 'Londres', 'Birmingham', 'París', 'Marsella', 'Berlín', 'Milán', 'Constantinopla'],
    distinctArt: 10,
    scrollingChangesScene: true,
    routes: 700,
    valid: true,
    stableSeed: true,
    variedSeed: true,
  });
});

test('migra ahorros, escuadrón, armamento y progreso del guardado de Alpha 0.6', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('templar02', JSON.stringify({bank: 100, mobile: 2, support: 5, weapon: 2, mission: 12}));
  });
  await page.goto('/?qa=1');
  const profile = await page.evaluate(() => window.templarQA.profile());
  expect(profile).toMatchObject({bank: 100, mobile: 2, support: 5, unlocked: 12});
  expect(profile.slots.filter(Boolean).sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 7]);
  expect(profile.weapons.every(weapons => weapons.includes(2))).toBe(true);
  expect(profile.equipped.every(weapon => weapon === 2)).toBe(true);
  await expect(page.locator('#city')).toContainText('Ceuta');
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
  expect(profile.bank).toBe(912);
  expect(profile.equipped[9]).toBe(2);
  expect(profile.equipped[0]).toBe(0);
  expect(profile.slots.filter(Boolean)).toHaveLength(7);
  await page.reload();
  expect(await page.evaluate(() => window.templarQA.profile())).toEqual(profile);
});
