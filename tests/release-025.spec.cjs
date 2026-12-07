const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);
const state = page => page.evaluate(() => window.templarQA.state());
const tap = (page, id) => page.locator('#' + id).tap();
const findGoblin = (snapshot, rear) => snapshot.enemies.find(enemy => enemy.kind === 'goblin' && enemy.fromRear === rear);

async function openGame(page, options) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (options) {
    await page.addInitScript(saved => localStorage.setItem('templar-save-v2', JSON.stringify(saved)), options);
  }
  const now = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time: now});
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.goto('/?qa=1');
  await expect(page.locator('canvas')).toBeVisible();
  expect((await state(page)).phase).toBe('shop');
  return errors;
}

test('la fuerza de los ataques aumenta en contacto, balas, explosiones y fuego', async ({page}) => {
  const errors = await openGame(page);
  const damage = await page.evaluate(() => {
    const { spawn, updateEnemy, updateHazards } = window.TemplarCombat;
    function attacks(kind, gear, variant = 0) {
      const enemy = kind === 'demon'
        ? spawn(kind, 360, 226, 1, variant, {horde: variant === 6})
        : spawn(kind, 258, 280, 1, variant, {gear});
      const encounter = {player: {x: 150, y: 280}, hostile: [], hazards: []};
      for (let frame = 0; frame < 360 && enemy.h > 0; frame++) updateEnemy(enemy, 1 / 60, encounter);
      if (gear === 'cap') updateHazards(encounter.hazards, 0.7);
      return { shots: encounter.hostile, hazards: encounter.hazards };
    }
    const cap = attacks('merc', 'cap');
    const wrap = attacks('merc', 'wrap');
    const demon = attacks('demon');
    const breath = attacks('demon', undefined, 6);
    const boss = attacks('boss');
    return {
      contact: ['merc', 'goblin', 'pig', 'demon', 'titan', 'boss']
        .map(kind => spawn(kind, 300, 280).touchDamage),
      bullet: cap.shots[0]?.damage,
      burn: cap.hazards.find(hazard => hazard.kind === 'ground-fire')?.damage,
      burst: wrap.hazards.find(hazard => hazard.kind === 'spark-burst')?.damage,
      demonOrb: demon.shots.find(shot => shot.color === '#ce91ff')?.damage,
      demonBreath: breath.hazards.find(hazard => hazard.kind === 'demon-flame')?.damage,
      bossShot: boss.shots[0]?.damage,
    };
  });
  expect(damage.contact).toEqual([10, 0, 24, 13, 31, 35]);
  expect(damage).toMatchObject({bullet: 7, burn: 6, burst: 25, demonOrb: 8, demonBreath: 8, bossShot: 11});
  expect(errors).toEqual([]);
});

test('el duende mantiene 420 px/s desde ambos lados e incluso en la última horda', async ({page}) => {
  await openGame(page);
  const speed = await page.evaluate(() => {
    const { playerSpeed, spawn, updateEnemy } = window.TemplarCombat;
    const player = {x: 300, y: 280};
    const speeds = [];
    for (const travel of [true, false]) {
      for (const origin of [40, 560]) {
        const goblin = spawn('goblin', origin, 280, travel ? 1 : 7, 0, {horde: !travel, wave: 5});
        updateEnemy(goblin, .25, {player, hostile: [], hazards: [], travel, advance: 0});
        speeds.push({speed: goblin.speed, distance: Math.abs(goblin.x - origin), direction: goblin.dir});
      }
    }
    return {playerSpeed, speeds};
  });
  expect(speed.playerSpeed).toBe(168);
  expect(speed.speeds).toEqual([1, -1, 1, -1].map(direction => ({speed: 2.5 * speed.playerSpeed, distance: 105, direction})));
});

test('los duendes se alternan en ruta y el aviso trasero precede al robo real', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await tap(page, 'start');
  await page.evaluate(() => { window.templarQA.stateView().coins = 32; });
  const waitForGoblin = count => page.evaluate(expected => {
    const qa = window.templarQA;
    const s = qa.stateView();
    for (let i = 0; i < 100 && s.goblinCount < expected; i++) {
      // Preserve actual road spawn timing, isolating the theft from demon damage.
      s.enemies = s.enemies.filter(enemy => enemy.kind === 'goblin');
      qa.advance(.15);
    }
    return qa.state();
  }, count);
  const front = await waitForGoblin(1);
  expect(findGoblin(front, false)).toMatchObject({dir: -1, speed: 420});
  expect(front.goblinCount).toBe(1);
  expect(front.coins).toBe(32);
  const rear = await waitForGoblin(2);
  const goblin = findGoblin(rear, true);
  expect(goblin).toMatchObject({x: -94, dir: 1, speed: 420});
  expect(rear.coins).toBe(24);
  expect(rear.goblinCount).toBe(2);
  expect(rear.notice).toMatch(/duende por detrás/i);
  const artifact = testInfo.outputPath('aviso-duende-trasero.png');
  await page.screenshot({path: artifact, animations: 'disabled'});
  await testInfo.attach('Aviso de emboscada', {path: artifact, contentType: 'image/png'});
  await advance(page, 1.35);
  const theft = await state(page);
  expect(theft.coins).toBe(16);
  expect(theft.notice).toMatch(/robó 8 monedas/i);
  expect(findGoblin(theft, true)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('un duende que entra por detrás en defensa pierde el botín al pisarlo', async ({page}) => {
  const errors = await openGame(page, {
    bank: 0, unlocked: 1,
    checkpoints: {
      1: {attempt: 'duende', phase: 'deploy', wave: 1, hp: 100, coins: 32, earned: 32,
        runSeed: 98, runTime: 10, defeated: 0},
    },
  });
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  const approach = await page.evaluate(() => {
    const qa = window.templarQA;
    const s = qa.stateView();
    // Resolve only the timing of the reinforcement. Leave the game to execute its actual spawn.
    s.encounter = 9;
    s.goblinCount = 1;
    s.spawn = 0;
    qa.advance(1 / 60);
    const [goblin] = s.enemies;
    const entry = {x: goblin.x, fromRear: goblin.fromRear, speed: goblin.speed};
    // Reproduce the descending frame of a jump at the exact collision point.
    Object.assign(s.player, {y: 252, v: 150});
    s.grounded = false;
    goblin.x = s.player.x - 20;
    goblin.entryDelay = 0;
    const before = s.coins;
    qa.advance(1 / 60);
    return { entry, before, after: s.coins, speedY: s.player.v, defeated: s.defeated, enemies: s.enemies.length };
  });
  expect(approach).toEqual({entry: {x: -94, fromRear: true, speed: 420}, before: 32, after: 32, speedY: -236, defeated: 1, enemies: 0});
  expect(errors).toEqual([]);
});

test('los 100 escenarios conservan su arte y la campaña presenta las tres rutas elegidas', async ({page}, testInfo) => {
  test.setTimeout(90000);
  const errors = await openGame(page, {bank: 0, unlocked: 30});
  const gallery = await page.evaluate(() => {
    const world = window.TemplarWorld;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const context = canvas.getContext('2d');
    const drawImage = context.drawImage.bind(context);
    let sources;
    context.drawImage = (source, ...coordinates) => {
      sources.add(source);
      drawImage(source, ...coordinates);
    };
    const gallery = document.createElement('canvas');
    gallery.width = 1280;
    gallery.height = 1050;
    const board = gallery.getContext('2d');
    board.fillStyle = '#14141a';
    board.fillRect(0, 0, gallery.width, gallery.height);
    board.font = '15px system-ui, sans-serif';
    const report = world.cities.map((city, cityIndex) => {
      const names = Array.from({length: 10}, (_, i) => world.briefing(cityIndex, i + 1).landmark);
      const sourcesByMission = names.map((name, i) => {
        const mission = i + 1;
        sources = new Set();
        world.background(context, {city: cityIndex, mission, scroll: 140, clock: 0.75});
        if (mission <= 2) {
          const x = (cityIndex % 2) * 640 + i * 320;
          const y = Math.floor(cityIndex / 2) * 210;
          board.drawImage(canvas, x, y, 320, 180);
          board.fillStyle = '#edce99';
          board.fillText(city.name + ' · ' + name, x + 8, y + 199, 305);
        }
        return sources;
      });
      // Hash changing image layers before compositing. Parallax shifts cannot affect these pixels.
      const sharedSources = [...sourcesByMission[0]].filter(source => sourcesByMission.every(set => set.has(source)));
      const signatures = sourcesByMission.map(set => {
        const changed = [...set].filter(source => !sharedSources.includes(source));
        if (changed.length !== 1) return null;
        const [landmark] = changed;
        const pixels = landmark.getContext('2d').getImageData(0, 0, landmark.width, landmark.height).data;
        let signature = 2166136261;
        for (let j = 0; j < pixels.length; j += 4) {
          const color = (pixels[j] << 24) | (pixels[j + 1] << 16) | (pixels[j + 2] << 8) | pixels[j + 3];
          signature = Math.imul(signature ^ color, 16777619);
        }
        return signature;
      });
      return {city: city.name, names, uniqueDrawings: new Set(signatures.filter(signature => signature !== null)).size};
    });
    return {report, png: gallery.toDataURL('image/png')};
  });
  expect(gallery.report).toHaveLength(10);
  const names = gallery.report.flatMap(city => city.names);
  expect(names).toHaveLength(100);
  for (const name of names) expect(name).toMatch(/\S.{4}/);
  expect(new Set(names).size).toBe(100);
  for (const city of gallery.report) expect(city.uniqueDrawings, city.city).toBe(10);
  await page.locator('#city').selectOption('0');
  await page.locator('#mission').selectOption('1');
  await expect(page.locator('#briefingLandmark')).toHaveText(names[0]);
  await page.locator('#mission').selectOption('2');
  await expect(page.locator('#briefingLandmark')).toHaveText(names[3]);
  await page.locator('#mission').selectOption('3');
  await expect(page.locator('#briefingLandmark')).toHaveText(names[9]);
  const artifact = testInfo.outputPath('galeria-lugares-misiones-1-y-2.png');
  await writeFile(artifact, Buffer.from(gallery.png.split(',')[1], 'base64'));
  await testInfo.attach('Monumentos por misión', {path: artifact, contentType: 'image/png'});
  expect(errors).toEqual([]);
});
