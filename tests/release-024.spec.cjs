const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const advance = (page, seconds) => page.evaluate(value => window.templarQA.advance(value), seconds);
const state = page => page.evaluate(() => window.templarQA.state());
const tap = (page, id) => page.locator('#' + id).tap();

async function openGame(page) {
  const scriptErrors = [];
  page.on('pageerror', error => scriptErrors.push(error.message));
  const now = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.goto('/?qa=1');
  await expect(page.locator('canvas')).toBeVisible();
  expect((await state(page)).phase).toBe('shop');
  return scriptErrors;
}

async function savePng(testInfo, name, dataUrl) {
  expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  const artifact = testInfo.outputPath(name + '.png');
  await writeFile(artifact, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
  await testInfo.attach(name, {path: artifact, contentType: 'image/png'});
}

test('el lienzo dibuja en 1280 por 720 y los controles conservan su escala lógica', async ({page}) => {
  await page.setViewportSize({width:834, height:1194});
  const errors = await openGame(page);
  await tap(page, 'start');
  await advance(page, 0);
  const view = await page.locator('canvas').evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    const transform = canvas.getContext('2d').getTransform();
    return {
      width: canvas.width,
      height: canvas.height,
      scale: [transform.a, transform.d],
      cssWidth: rect.width,
      viewport: document.documentElement.clientWidth,
      fit: getComputedStyle(canvas).objectFit,
    };
  });
  expect(view).toMatchObject({width: 1280, height: 720, scale: [2, 2], fit: 'contain'});
  expect(view.cssWidth).toBeLessThanOrEqual(view.viewport);
  const initial = await state(page);
  await page.keyboard.down('ArrowRight');
  await advance(page, .25);
  await page.keyboard.up('ArrowRight');
  const moved = await state(page);
  expect(moved.world - initial.world).toBeCloseTo(42, 3);
  expect(moved.player.x).toBe(initial.player.x);
  await page.locator('[data-k="fire"]').tap();
  await advance(page, .04);
  expect((await state(page)).projectiles.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('la defensa genera un atacante de nueve puntos que aguanta un disparo real', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('templar-save-v1', JSON.stringify({
    bank: 0, unlocked: 1,
    checkpoints: {
      1: {attempt:'qa-resistencia', phase:'deploy', wave:1, hp:100, coins:0, earned:0,
        runSeed:98, runTime:10, defeated:0},
    },
  })));
  const errors = await openGame(page);
  const baseline = await page.evaluate(() => {
    const types = ['merc', 'goblin', 'pig', 'demon', 'titan', 'boss'];
    return {
      field: types.map(kind => TemplarCombat.spawn(kind, 240, 280).maxHp),
      horde: types.map(kind => TemplarCombat.spawn(kind, 240, 280, 1, 0, {horde:true}).maxHp),
    };
  });
  expect(baseline).toEqual({field: [4, 3, 11, 6, 24, 124], horde: [7, 5, 17, 11, 37, 171]});
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  await page.keyboard.down('ArrowRight');
  await advance(page, .58);
  await page.keyboard.up('ArrowRight');
  await advance(page, .36);
  const [cap] = (await state(page)).enemies;
  expect(cap).toMatchObject({kind:'merc', gear:'cap', h:9, maxHp:9});
  await page.keyboard.press('f');
  await advance(page, .89);
  const struck = (await state(page)).enemies.find(enemy => enemy.gear === 'cap');
  expect(struck.h).toBeGreaterThan(0);
  expect(struck.h).toBeLessThan(struck.maxHp);
  expect(errors).toEqual([]);
});

test('los diez escenarios distintos muestran micropíxeles y se desplazan con profundidad', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await tap(page, 'start');
  const report = await page.evaluate(() => {
    const qa = window.templarQA;
    const s = qa.stateView();
    const { cities } = window.TemplarWorld;
    const source = document.querySelector('canvas');
    const g = source.getContext('2d');
    const gallery = document.createElement('canvas');
    gallery.width = 1600;
    gallery.height = 1266;
    const board = gallery.getContext('2d');
    board.fillStyle = '#14141a';
    board.fillRect(0, 0, gallery.width, gallery.height);
    board.font = 'bold 16px system-ui, sans-serif';
    const color = (pixels, i) => (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
    function scan() {
      const area = g.getImageData(140, 90, 1100, 400);
      let halfPixels = 0;
      let hash = 0;
      for (let y = 0; y < area.height - 1; y += 2) {
        for (let x = 0; x < area.width - 1; x += 2) {
          const i = (y * area.width + x) * 4;
          const a = color(area.data, i);
          hash = Math.imul(hash ^ a, 16777619);
          if (a !== color(area.data, i + 4) || a !== color(area.data, i + area.width * 4)) halfPixels++;
        }
      }
      return {halfPixels, hash};
    }
    const scenes = cities.map((city, i) => {
      s.mission = i * 10 + 1;
      s.world = 90;
      qa.advance(0);
      const start = scan();
      const x = 12 + i % 3 * 528;
      const y = 8 + Math.floor(i / 3) * 315;
      board.drawImage(source, x, y, 512, 288);
      board.fillStyle = '#edce99';
      board.fillText(city.name, x, y + 305);
      s.world = 338;
      qa.advance(0);
      return {name: city.name, ...start, shifted: scan().hash};
    });
    return {scenes, picture: gallery.toDataURL('image/png')};
  });
  expect(report.scenes).toHaveLength(10);
  expect(new Set(report.scenes.map(({hash}) => hash)).size).toBe(10);
  for (const scene of report.scenes) {
    expect(scene.shifted, scene.name).not.toBe(scene.hash);
    expect(scene.halfPixels, scene.name).toBeGreaterThan(128);
  }
  await savePng(testInfo, 'galeria-diez-ciudades-hd', report.picture);
  expect(errors).toEqual([]);
});

test('los cuatro uniformes armados y seis enemigos contienen detalle de medio píxel lógico', async ({page}, testInfo) => {
  const errors = await openGame(page);
  const report = await page.evaluate(() => {
    const actors = [
      ...[0, 1, 2, 3].map(weapon => ({
        label: ['Fusil', 'Ametralladora', 'Bazuca', 'Lanzallamas'][weapon],
        draw: (g, x, y) => TemplarArt.knight(g, x, y, {weapon, variant: weapon, clock:1.9}),
      })),
      ...['merc', 'goblin', 'pig', 'demon', 'titan', 'boss'].map(kind => ({
        label: {merc:'Mercenario', goblin:'Saqueador', pig:'Bestia', demon:'Demonio', titan:'Titán', boss:'Jefe'}[kind],
        draw: (g, x, y) => TemplarArt.enemy(g, TemplarCombat.spawn(kind, x, y, 1, 0, {city:5, horde:true}), 1.9),
      })),
    ];
    const sprite = document.createElement('canvas');
    sprite.width = 256;
    sprite.height = 224;
    const brush = sprite.getContext('2d', {willReadFrequently:true});
    brush.scale(2, 2);
    brush.imageSmoothingEnabled = false;
    const gallery = document.createElement('canvas');
    gallery.width = 1536;
    gallery.height = 580;
    const g = gallery.getContext('2d');
    g.fillStyle = '#191922';
    g.fillRect(0, 0, gallery.width, gallery.height);
    g.font = 'bold 22px system-ui, sans-serif';
    g.textAlign = 'center';
    const colors = (bits, i) => bits[i] + bits[i + 1] * 256 + bits[i + 2] * 65536;
    const metrics = actors.map((actor, index) => {
      brush.clearRect(0, 0, 128, 112);
      actor.draw(brush, 64, 101);
      const pixel = brush.getImageData(0, 0, 256, 224).data;
      let details = 0;
      for (let y = 0; y < 224; y += 2) {
        for (let x = 0; x < 256; x += 2) {
          const i = (y * 256 + x) * 4;
          if (!pixel[i + 3]) continue;
          const horizontal = pixel[i + 7] && colors(pixel, i) !== colors(pixel, i + 4);
          const vertical = pixel[i + 1027] && colors(pixel, i) !== colors(pixel, i + 1024);
          if (horizontal || vertical) details++;
        }
      }
      const x = index < 4 ? 128 + index * 352 : (index - 4) * 256;
      const y = index < 4 ? 15 : 295;
      g.drawImage(sprite, x, y);
      g.fillStyle = '#edd8ab';
      g.fillText(actor.label, x + 128, y + 250);
      return [actor.label, details];
    });
    return {metrics, picture: gallery.toDataURL('image/png')};
  });
  for (const [label, details] of report.metrics) {
    expect(details, label).toBeGreaterThan(8);
  }
  await savePng(testInfo, 'personajes-y-armas-hd', report.picture);
  expect(errors).toEqual([]);
});
