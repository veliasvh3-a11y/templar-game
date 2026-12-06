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
    finale: {title: 'La última cruzada', district: 'Murallas de Teodosio'},
  });
  expect(report.finale.objective).toContain('cerrar la campaña');
});

test('los perfiles cambian la secuencia y mantienen los veinte obstáculos dentro del alcance del salto', async ({page}) => {
  await page.goto('/');
  const report = await page.evaluate(() => {
    const { briefing, obstacles } = window.TemplarWorld;
    const plans = new Map();
    const layouts = new Set();
    let valid = true;
    for (let city = 0; city < 10; city++) {
      for (let mission = 1; mission <= 10; mission++) {
        const plan = briefing(city, mission).route;
        const counts = plans.get(plan) || {spike: 0, step: 0, platform: 0, routes: 0};
        plans.set(plan, counts);
        for (let wave = 1; wave <= 5; wave++) {
          const points = obstacles(city, mission, wave, 29);
          layouts.add(points.map(point => point.type).join(','));
          counts.routes++;
          valid &&= points.length === 20 && points.every((point, index) => {
            counts[point.type]++;
            const previous = points[index - 1];
            const gap = previous ? point.x - previous.x - (point.width + previous.width) / 2 : Infinity;
            return gap >= 27 && point.height < 65 && (point.type !== 'spike' || previous?.type !== 'spike');
          });
        }
      }
    }
    const density = (plan, kind) => plans.get(plan)[kind] / (plans.get(plan).routes * 20);
    return {
      valid,
      layouts: layouts.size,
      plans: plans.size,
      wallsHeavier: density('Barricadas', 'spike') > density('Calles y patios', 'spike'),
      roofsHigher: density('Azoteas', 'platform') > density('Cruces escalonados', 'platform'),
    };
  });

  expect(report).toMatchObject({valid: true, plans: 5, wallsHeavier: true, roofsHigher: true});
  expect(report.layouts).toBeGreaterThan(100);
});
