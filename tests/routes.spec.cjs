const { test, expect } = require('@playwright/test');

test('las cien misiones tienen un briefing propio y objetivos de jefe en el cierre de cada capítulo', async ({page}) => {
  await page.goto('/');
  const report = await page.evaluate(() => {
    const { cities, briefing } = window.TemplarWorld;
    const briefings = cities.flatMap((_, city) => Array.from({length: 10}, (_, i) => briefing(city, i + 1)));
    return {
      total: briefings.length,
      titles: new Set(briefings.map(brief => brief.title)).size,
      labeled: briefings.every(brief => Object.values(brief).every(value => typeof value === 'string' && value.trim())),
      bosses: briefings.filter(brief => brief.objective.includes('jefe')).length,
      finale: briefings.at(-1),
    };
  });

  expect(report).toMatchObject({
    total: 100,
    titles: 100,
    labeled: true,
    bosses: 20,
    finale: {title: 'La última cruzada', district: 'Hipódromo de Constantinopla'},
  });
  expect(report.finale.objective).toContain('cerrar la campaña');
});

test('los perfiles cambian la secuencia y mantienen los veinticuatro obstáculos dentro del alcance del salto', async ({page}) => {
  await page.goto('/');
  const report = await page.evaluate(() => {
    const { briefing, obstacles, mines, travelEnd } = window.TemplarWorld;
    const plans = new Map();
    const layouts = new Set();
    let valid = true;
    const traps = new Set();
    for (let city = 0; city < 10; city++) {
      for (let mission = 1; mission <= 10; mission++) {
        const plan = briefing(city, mission).route;
        const counts = plans.get(plan) || {spike: 0, step: 0, platform: 0, routes: 0};
        plans.set(plan, counts);
        for (let wave = 1; wave <= 5; wave++) {
          const points = obstacles(city, mission, wave, 29);
          layouts.add(points.map(point => point.type).join(','));
          counts.routes++;
          const planted = mines(points, city, mission, wave, 29);
          traps.add(planted.length);
          valid &&= planted.length === 4 + Math.floor((wave - 1) / 2) &&
            planted.every((mine, index) => mine.x > 0 && mine.x < travelEnd &&
              (index === 0 || mine.x > planted[index - 1].x) &&
              points.every(point => Math.abs(mine.x - point.x) >= point.width / 2 + 25));
          valid &&= points.length === 24 && points.every((point, index) => {
            counts[point.type]++;
            const previous = points[index - 1];
            const gap = previous ? point.x - previous.x - (point.width + previous.width) / 2 : Infinity;
            return gap >= 25 && point.height < 65 && (point.type !== 'spike' || previous?.type !== 'spike');
          });
        }
      }
    }
    const density = (plan, kind) => plans.get(plan)[kind] / (plans.get(plan).routes * 24);
    return {
      valid,
      traps: [...traps].sort((a, b) => a - b),
      layouts: layouts.size,
      plans: plans.size,
      wallsHeavier: density('Barricadas', 'spike') > density('Calles y patios', 'spike'),
      roofsHigher: density('Azoteas', 'platform') > density('Cruces escalonados', 'platform'),
    };
  });

  expect(report).toMatchObject({valid: true, traps: [4, 5, 6], plans: 5, wallsHeavier: true, roofsHigher: true});
  expect(report.layouts).toBeGreaterThan(100);
});
