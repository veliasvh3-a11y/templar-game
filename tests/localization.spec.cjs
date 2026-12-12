const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const source = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
const rows = [...source('game.js').matchAll(/localeRows(?:=|\.push\(\.\.\.)(\[\[.*?\]\])(?:;|\);)/g)].flatMap(m => JSON.parse(m[1]));
const dictionary = new Map(rows.map(row => [row[0], row]));
const languages = ['es','en','fr','pt','it','ro','de','ja','zh'];
test('localization dictionary covers literal keys, captions and all scene hazards and obstacles', () => {
  expect(rows.length).toBeGreaterThan(300);
  for (const row of rows) {
    expect(row).toHaveLength(9);
    expect(row.every(x => typeof x === 'string' && x.trim().length > 0)).toBe(true);
  }
  for (const match of source('game.js').matchAll(/\bloc\('([^']+)'\)/g)) expect(dictionary.has(match[1]), match[1]).toBe(true);
  const captions = source('audio.js').match(/const captions = \{([\s\S]*?)\n  \};/)[1];
  for (const match of captions.matchAll(/:\s*'([^']+)'/g)) expect(dictionary.has(match[1]), match[1]).toBe(true);
  const scenes = [...source('scenery.js').matchAll(/^\s*\[("[^\n]+")\],$/gm)].map(m=>JSON.parse('['+m[1]+']')).filter(x=>x.length===6);
  expect(scenes).toHaveLength(30);
  for (const scene of scenes) for (const key of scene.slice(4)) expect(dictionary.has(key), key).toBe(true);
});
test('all nine languages switch credits and preserve Latin mottos', async ({page}) => {
  await page.route('**/assets/intro/**', route => route.abort());
  await page.goto('/?qa=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready','true');
  await expect(page.locator('#startupIntro')).toBeHidden();
  await page.locator('#frontEnter').click();
  for (const [i,lang] of languages.entries()) {
    await page.locator('#frontLanguage').click();
    await page.locator('#frontLanguageSelect').selectOption(lang);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await page.locator('#frontLanguages .frontBack').click();
    await page.locator('#frontCreditsButton').click();
    const credits = page.locator('#frontCredits');
    await expect(credits).toBeVisible();
    await expect(credits).toContainText('Frater Invictus');
    await expect(credits).toContainText(dictionary.get('concepto, dirección creativa, diseño y desarrollo.')[i]);
    await expect(credits).toContainText('VIVAT CHRISTUS REX');
    await expect(credits).toContainText('AD MAIOREM DEI GLORIAM');
    await credits.locator('.frontBack').click();
    await expect(page.locator('#frontOptions')).toBeVisible();
  }
});
