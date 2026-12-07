const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const clockSamples = [.18, .27, .39, .52, .71, .94];
const enemySheets = ['track', 'raider', 'goblin', 'pig', 'demon', 'titan', 'wizard'];
const unique = values => new Set(values).size;

test('la marcha, la guardia y cada familia enemiga animan sus sprites con el suelo estable', async ({page}, testInfo) => {
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('templar-save-v2', JSON.stringify({
    bank: 100, unlocked: 1, settings: {reduced: false},
  })));
  await page.goto('/?qa=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.evaluate(async () => {
    await Promise.all([TemplarSprites.preload(), TemplarScenery.load(0, 1)]);
    const stage = document.querySelector('canvas');
    const sample = document.createElement('canvas');
    sample.width = 224;
    sample.height = 220;
    const sampleCtx = sample.getContext('2d', {willReadFrequently: true});
    const gallery = document.createElement('canvas');
    gallery.width = 1100;
    gallery.height = 988;
    const board = gallery.getContext('2d');
    board.fillStyle = '#181821';
    board.fillRect(0, 0, gallery.width, gallery.height);
    board.fillStyle = '#ffe0a2';
    board.font = '26px system-ui, sans-serif';
    board.fillText('Templar · Animación de personajes', 20, 33);
    board.font = '16px system-ui, sans-serif';
    const original = TemplarSprites.draw;
    const frames = [];
    TemplarSprites.draw = function (ctx, key, pose, x, y, height, face, width, motion) {
      const drawn = original.call(this, ctx, key, pose, x, y, height, face, width, motion);
      if (drawn && ctx.canvas === stage) frames.push({key, pose, x, y, height, face, width, motion});
      return drawn;
    };
    const inspect = ({key, pose, x, y, height, face, width, motion}) => {
      // Redraw the actual runtime sprite on a transparent ground plane, without scrolling scenery or HUD pixels.
      sampleCtx.setTransform(1, 0, 0, 1, 0, 0);
      sampleCtx.clearRect(0, 0, sample.width, sample.height);
      sampleCtx.setTransform(2, 0, 0, 2, 0, 0);
      original(sampleCtx, key, pose, 56, 90, height, face, width, motion);
      const pixels = sampleCtx.getImageData(0, 0, sample.width, sample.height).data;
      let hash = 2166136261;
      let bottom = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 45) bottom = Math.floor(i / 4 / sample.width);
        hash = Math.imul(hash ^ pixels[i], 16777619);
      }
      return {pose, x, y, hash, bottom: bottom / 2 - 90, motion: motion ?? null};
    };
    window.motionSample = ({seconds = 0, clock, keys = ['rifle']} = {}) => {
      const qa = templarQA;
      if (clock !== undefined) qa.stateView().clock = clock;
      frames.length = 0;
      qa.advance(seconds);
      const result = {};
      for (const key of keys) {
        const sprite = frames.findLast(frame => frame.key === key);
        result[key] = sprite ? inspect(sprite) : null;
      }
      return result;
    };
    window.motionProof = (label, index, mode) => {
      if (mode === 'detail') {
        const knight = frames.findLast(frame => frame.key === 'rifle');
        const x = 20 + index * 270;
        const feet = TemplarScenery.stage.groundY * stage.height / 360;
        board.imageSmoothingEnabled = false;
        board.drawImage(stage, knight.x * stage.width / 640 - 65, feet - 108, 130, 124, x, 55, 235, 224);
        board.fillText(label, x + 3, 300);
      } else {
        const y = 326 + index * 330;
        board.imageSmoothingEnabled = true;
        board.drawImage(stage, 300, 372, 963, 275, 20, y, 1060, 303);
        board.fillText(label, 22, y + 322);
      }
    };
    window.motionGallery = () => gallery.toDataURL();
  });

  await page.locator('#start').tap();
  const guards = [];
  for (const clock of clockSamples) {
    guards.push((await page.evaluate(clock => window.motionSample({clock}), clock)).rifle);
  }
  expect(unique(guards.map(sample => sample.hash))).toBeGreaterThan(2);
  await page.evaluate(() => window.motionProof('Guardia · respiración', 0, 'detail'));

  await page.keyboard.down('ArrowRight');
  const walk = [];
  for (let i = 0; i < 5; i++) {
    walk.push((await page.evaluate(() => window.motionSample({seconds: .07}))).rifle);
    if (i === 0 || i === 2 || i === 4) {
      await page.evaluate(i => window.motionProof('Marcha · fase ' + (i / 2 + 1), i / 2 + 1, 'detail'), i);
    }
  }
  await page.keyboard.up('ArrowRight');
  const road = await page.evaluate(() => ({
    distance: templarQA.stateView().world,
    feet: templarQA.stateView().player.y,
  }));
  expect(road.distance).toBeGreaterThan(30);
  expect(road.feet).toBe(280);
  expect(unique(walk.map(sample => sample.hash))).toBeGreaterThan(2);
  for (const sample of walk) expect(Math.abs(sample.y - road.feet + sample.bottom)).toBeLessThan(3);

  await page.evaluate(() => {
    const s = templarQA.stateView();
    s.phase = 'combat';
    s.player.x = 94;
    const make = (kind, x, y, gear) => Object.assign(
      TemplarCombat.spawn(kind, x, y, 3, 0, {city: 0, gear, horde: true}),
      {attackPhase: 'patrol', attackTimer: .8, entryDelay: 0, dir: 1, motionSpeed: 30},
    );
    s.enemies = [make('merc', 190, 280, 'cap'), make('merc', 250, 280, 'wrap'),
      make('goblin', 300, 280), make('pig', 358, 280), make('demon', 405, 224),
      make('titan', 485, 280), make('wizard', 586, 280)];
  });
  const horde = [];
  for (const clock of clockSamples) {
    horde.push(await page.evaluate(data => window.motionSample(data), {clock, keys: enemySheets}));
    if (clock === clockSamples[1] || clock === clockSamples[3]) {
      await page.evaluate((index) => window.motionProof('Horda · fase ' + (index + 1), index, 'wide'), Number(clock === clockSamples[3]));
    }
  }
  const trajectories = [];
  for (const key of enemySheets) {
    const sequence = horde.map(frame => frame[key]);
    expect(sequence, key).not.toContain(null);
    expect(unique(sequence.map(sample => sample.hash)), key).toBeGreaterThan(1);
    trajectories.push(JSON.stringify(sequence.map(sample => sample.motion)));
  }
  expect(unique(trajectories)).toBe(enemySheets.length);

  // Activate the same setting as the accessible in-game control.
  await page.locator('#reducedEffects').evaluate(input => {
    input.checked = true;
    input.dispatchEvent(new Event('change', {bubbles: true}));
  });
  await expect(page.locator('html')).toHaveClass(/reduced-effects/);
  const still = [];
  for (const clock of clockSamples) {
    still.push(await page.evaluate(data => window.motionSample(data), {clock, keys: ['rifle', ...enemySheets]}));
  }
  for (const key of ['rifle', ...enemySheets]) {
    expect(still.map(frame => frame[key]), key).not.toContain(null);
    expect(unique(still.map(frame => frame[key].hash)), key).toBe(1);
  }
  expect(errors).toEqual([]);
  const proof = await page.evaluate(() => window.motionGallery());
  const file = testInfo.outputPath('animacion-en-marcha-y-en-combate.png');
  await writeFile(file, Buffer.from(proof.split(',')[1], 'base64'));
  await testInfo.attach('Animación en marcha y en combate', {path: file, contentType: 'image/png'});
});
