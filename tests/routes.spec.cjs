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
