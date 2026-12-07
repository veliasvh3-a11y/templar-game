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

test('la grabación del canto espera un gesto y conserva su mezcla independiente', async ({page}) => {
  const errors = [];
  const musicAsset = '**/assets/ecce-lignum-crucis.mp3';
  let downloads = 0;
  let allowDownload;
  const pendingDownload = new Promise(resolve => { allowDownload = resolve; });
  page.on('pageerror', error => errors.push(error.message));
  await page.route(musicAsset, async route => {
    downloads++;
    await pendingDownload;
    await route.continue();
  });
  await page.addInitScript(() => {
    const prototype = window.AudioBufferSourceNode.prototype;
    const { start, stop } = prototype;
    const audio = (window.AudioContext || window.webkitAudioContext).prototype;
    const { decodeAudioData } = audio;
    const playback = { decoded: 0, notes: [], stops: 0 };
    window.chantPlayback = playback;
    audio.decodeAudioData = async function (...args) {
      const buffer = await decodeAudioData.apply(this, args);
      playback.decoded++;
      return buffer;
    };
    prototype.start = function (...args) {
      if (this.loop && this.buffer?.duration > 10) {
        const samples = this.buffer.getChannelData(0);
        let energy = 0;
        for (let i = 0; i < samples.length; i += 83) energy += samples[i] ** 2;
        playback.notes.push({
          duration: this.buffer.duration,
          offset: args[1] || 0,
          rms: Math.sqrt(energy / Math.ceil(samples.length / 83))
        });
      }
      return start.apply(this, args);
    };
    prototype.stop = function (...args) {
      if (this.loop && this.buffer?.duration > 10) playback.stops++;
      return stop.apply(this, args);
    };
  });
  await page.goto('/');
  const playback = () => page.evaluate(() => window.chantPlayback);
  expect((await playback()).notes).toEqual([]);
  expect(downloads).toBe(0);
  const recording = page.waitForResponse(musicAsset);
  try {
    await page.locator('#start').tap();
    await expect.poll(() => downloads).toBe(1);
    await page.locator('#pause').tap();
  } finally {
    allowDownload();
  }
  expect((await recording).ok()).toBe(true);
  await expect.poll(async () => (await playback()).decoded).toBe(1);
  expect((await playback()).notes).toEqual([]);
  await page.locator('#resume').tap();
  await expect.poll(async () => (await playback()).notes.length).toBe(1);
  const [firstStream] = (await playback()).notes;
  expect(firstStream.duration).toBeGreaterThan(53);
  expect(firstStream.duration).toBeLessThan(54);
  expect(firstStream.rms).toBeGreaterThan(0.06);

  await page.evaluate(() => window.TemplarAudio.setAmbienceEnabled(false));
  expect((await playback()).stops).toBe(0);
  await page.locator('#pause').tap();
  await expect.poll(async () => (await playback()).stops).toBe(1);
  await page.locator('#resume').tap();
  await expect.poll(async () => (await playback()).notes.length).toBe(2);
  expect((await playback()).notes[1].offset).toBeGreaterThan(0);
  await page.locator('#mute').tap();
  await expect.poll(async () => (await playback()).stops).toBe(2);
  await page.locator('#mute').tap();
  await expect.poll(async () => (await playback()).notes.length).toBe(3);

  const current = await page.evaluate(() => {
    const audio = window.TemplarAudio;
    audio.setMusicVolume(0.42);
    audio.setMusicEnabled(false);
    return { enabled: audio.musicEnabled, musicVolume: audio.musicVolume, masterVolume: audio.volume };
  });
  expect(current).toEqual({ enabled: false, musicVolume: 0.42, masterVolume: 0.8 });
  expect((await playback()).stops).toBe(3);
  await page.reload();
  const persisted = await page.evaluate(() => {
    const audio = window.TemplarAudio;
    return { enabled: audio.musicEnabled, musicVolume: audio.musicVolume, ambienceEnabled: audio.ambienceEnabled };
  });
  expect(persisted).toEqual({ enabled: false, musicVolume: 0.42, ambienceEnabled: false });
  expect(downloads).toBe(1);
  expect(errors).toEqual([]);
});

test('la percusión grabada se mezcla con el canto al entrar en defensa', async ({page}) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const active = {chant: 0, drums: 0};
    const starts = {chant: [], drums: []};
    window.scoreMix = {active, starts};
    const original = window.AudioBufferSourceNode.prototype;
    const {start, stop} = original;
    const streams = new WeakMap();
    original.start = function (...args) {
      if (this.loop && this.buffer?.duration > 1) {
        const track = this.buffer.duration > 53 && this.buffer.duration < 54 ? 'chant' : 'drums';
        const data = this.buffer.getChannelData(0);
        const rms = Math.sqrt(data.reduce((sum, sample) => sum + sample ** 2, 0) / data.length);
        streams.set(this, track);
        active[track]++;
        starts[track].push({offset: args[1], rms});
      }
      return start.apply(this, args);
    };
    original.stop = function (...args) {
      const track = streams.get(this);
      if (track) {
        active[track]--;
        streams.delete(this);
      }
      return stop.apply(this, args);
    };
  });

  await page.goto('/?qa=1');
  const currentMix = () => page.evaluate(() => window.scoreMix);
  await page.locator('#start').tap();
  await expect.poll(async () => (await currentMix()).active).toEqual({chant: 1, drums: 0});
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.world = TemplarWorld.travelEnd - 1;
    s.spawn = 999;
  });
  try {
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('f');
    await page.evaluate(() => window.templarQA.advance(.1));
  } finally {
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('f');
  }
  expect(await page.evaluate(() => window.templarQA.state().phase)).toBe('deploy');
  await expect.poll(async () => (await currentMix()).active).toEqual({chant: 0, drums: 0});

  await expect(page.locator('#status')).toContainText('Puesto 1 de 5 alcanzado');
  await expect(page.locator('#start')).toHaveText('Comenzar horda 1');

  const download = page.waitForResponse('**/assets/war-drums.mp3');
  await page.locator('#start').tap();
  expect((await download).ok()).toBe(true);
  await expect(page.locator('#status')).toContainText('Horda 1 de 5 en curso');
  await expect.poll(async () => (await currentMix()).active).toEqual({chant: 1, drums: 1});
  expect((await currentMix()).starts.drums[0].rms).toBeGreaterThan(.03);

  await page.locator('#pause').tap();
  await expect.poll(async () => (await currentMix()).active).toEqual({chant: 0, drums: 0});
  await page.locator('#resume').tap();
  await expect.poll(async () => (await currentMix()).active).toEqual({chant: 1, drums: 1});
  expect((await currentMix()).starts.drums[1].offset).toBeGreaterThan(0);

  await page.evaluate(() => window.TemplarAudio.setBattleMusicEnabled(false));
  await expect.poll(async () => (await currentMix()).active).toEqual({chant: 1, drums: 0});
  await page.reload();
  await page.locator('#settings summary').tap();
  await expect(page.locator('#battleMusic')).not.toBeChecked();
  await page.locator('#battleMusic').check();
  await page.reload();
  await page.locator('#settings summary').tap();
  await expect(page.locator('#battleMusic')).toBeChecked();
  expect(errors).toEqual([]);
});
