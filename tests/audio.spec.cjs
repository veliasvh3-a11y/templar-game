const { test, expect } = require('@playwright/test');

test('volumen y ambiente se conservan y los avisos funcionan con audio silenciado', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const result = await page.evaluate(() => {
    const audio = window.TemplarAudio;
    const heard = [];
    const unsubscribe = audio.onCue(cue => heard.push(cue));
    audio.setVolume(0.35);
    audio.setAmbienceEnabled(false);
    audio.setMuted(true);
    audio.play('warning');
    audio.play('warning');
    audio.setPaused(true);
    audio.play('rocket');
    audio.setPaused(false);
    unsubscribe();
    audio.play('boss');
    return {heard, status: audio.status()};
  });
  expect(result).toEqual({heard: [{event: 'warning', label: 'Ataque enemigo inminente'}], status: 'Audio silenciado'});
  await page.reload();
  const persisted = await page.evaluate(() => {
    const { volume, ambienceEnabled, muted } = window.TemplarAudio;
    return { volume, ambienceEnabled, muted };
  });
  expect(persisted).toEqual({volume: 0.35, ambienceEnabled: false, muted: true});
  expect(errors).toEqual([]);
});

test('Web Audio cambia de ambiente al pasar de recorrido a combate y al pausar', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.locator('#pause').tap();
  await page.locator('#testaudio').tap();
  await expect(page.locator('#audioStatus')).toContainText('Audio activo');
  const status = await page.evaluate(async () => {
    const audio = window.TemplarAudio;
    audio.setPaused(false);
    audio.setAmbience(true);
    audio.setScene(0, 'travel');
    audio.setScene(6, 'combat');
    audio.setAmbienceEnabled(false);
    audio.setScene(9, 'combat');
    audio.setAmbienceEnabled(true);
    audio.setPaused(true);
    audio.setPaused(false);
    audio.setVolume(0);
    return audio.status();
  });
  expect(status).toBe('Volumen en cero');
  expect(errors).toEqual([]);
});
