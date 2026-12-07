const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const advance = (page, seconds) => page.evaluate(dt => templarQA.advance(dt), seconds);

async function attachFrame(page, testInfo, name) {
  const png = await page.locator('canvas').evaluate(canvas => canvas.toDataURL());
  const path = testInfo.outputPath(name + '.png');
  await writeFile(path, Buffer.from(png.split(',')[1], 'base64'));
  await testInfo.attach(name, {path, contentType: 'image/png'});
}

test('la marcha y el despliegue encuadran a las tropas sobre el pavimento de la ilustración', async ({page}, testInfo) => {
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('templar-save-v2', JSON.stringify({
    bank: 100, support: 1, unlocked: 30, complete: true, slots: [3],
  })));
  await page.goto('/?qa=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  await page.locator('#city').selectOption('0');
  await page.locator('#mission').selectOption('1');
  await page.evaluate(async () => {
    await Promise.all([TemplarScenery.load(0, 1), TemplarSprites.preload()]);
    const canvas = document.querySelector('canvas');
    const original = CanvasRenderingContext2D.prototype.drawImage;
    const spriteDraw = TemplarSprites.draw;
    const atlasFrames = [];
    let activeSprite;
    TemplarSprites.draw = function (ctx, key, ...args) {
      if (ctx.canvas !== canvas || key !== 'rifle') return spriteDraw.call(this, ctx, key, ...args);
      activeSprite = {left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity};
      try {
        const drawn = spriteDraw.call(this, ctx, key, ...args);
        if (drawn) {
          const {left, right, top, bottom} = activeSprite;
          atlasFrames.push({
            bottom: bottom / (canvas.height / 360),
            height: (bottom - top) / (canvas.height / 360),
            width: (right - left) / (canvas.width / 640),
          });
        }
        return drawn;
      } finally {
        activeSprite = undefined;
      }
    };
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...coordinates) {
      if (activeSprite && this.canvas === canvas && source instanceof HTMLImageElement && source.src.endsWith('/allies.webp')) {
        const [, , , , x, y, width, height] = coordinates;
        const transform = this.getTransform();
        for (const [px, py] of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) {
          const point = transform.transformPoint({x: px, y: py});
          activeSprite.left = Math.min(activeSprite.left, point.x);
          activeSprite.right = Math.max(activeSprite.right, point.x);
          activeSprite.top = Math.min(activeSprite.top, point.y);
          activeSprite.bottom = Math.max(activeSprite.bottom, point.y);
        }
      }
      return original.call(this, source, ...coordinates);
    };
    window.measureTemplarFrame = () => {
      atlasFrames.length = 0;
      templarQA.advance(0);
      return atlasFrames.at(-1);
    };
  });
  await page.locator('#start').tap();
  await page.keyboard.down('ArrowRight');
  await advance(page, .22);
  await page.keyboard.up('ArrowRight');

  const moving = await page.evaluate(() => ({
    frame: window.measureTemplarFrame(),
    world: templarQA.stateView().world,
    physicsFeet: templarQA.stateView().player.y,
  }));
  expect(moving.world).toBeGreaterThan(20);
  expect(moving.physicsFeet).toBe(280);
  expect(moving.frame.bottom).toBeCloseTo(306, 0);
  expect(moving.frame.height).toBeGreaterThan(45);
  expect(moving.frame.width).toBeGreaterThan(31);
  await attachFrame(page, testInfo, '01-brooklyn-marcha-sobre-el-puente');

  await page.keyboard.down('ArrowUp');
  await advance(page, .1);
  await page.keyboard.up('ArrowUp');
  const airborne = await page.evaluate(() => window.measureTemplarFrame());
  expect(airborne.bottom).toBeLessThan(moving.frame.bottom - 15);
  await attachFrame(page, testInfo, '02-brooklyn-salto');

  const surface = await page.evaluate(() => {
    const state = templarQA.stateView();
    state.phase = 'deploy';
    state.grounded = true;
    state.player.y = 280;
    state.player.v = 0;
    state.wave = 1;
    window.measureTemplarFrame();
    const canvas = document.querySelector('canvas');
    const underlay = document.createElement('canvas');
    underlay.width = canvas.width;
    underlay.height = canvas.height;
    const context = underlay.getContext('2d');
    const sx = underlay.width / 640;
    const sy = underlay.height / 360;
    context.setTransform(sx, 0, 0, sy, 0, 0);
    TemplarWorld.background(context, {city: 0, mission: 1, wave: 1, defense: true, illustrated: true});

    // Empty front-row cell. Interior pixels should retain the pictured pavement's texture.
    const x = Math.round(221 * sx);
    const y = Math.round((306 + (270 - 280) * 1.24) * sy);
    const baseline = context.getImageData(x - 9, y - 5, 18, 12).data;
    const drawn = canvas.getContext('2d').getImageData(x - 9, y - 5, 18, 12).data;
    const luma = (rgba, offset) => .21 * rgba[offset] + .72 * rgba[offset + 1] + .07 * rgba[offset + 2];
    const original = [];
    const overlay = [];
    for (let i = 0; i < baseline.length; i += 4) {
      original.push(luma(baseline, i));
      overlay.push(luma(drawn, i));
    }
    const range = pixels => Math.max(...pixels) - Math.min(...pixels);
    return {original: range(original), overlay: range(overlay), changed: overlay.some((v, i) => Math.abs(v - original[i]) > 1)};
  });
  expect(surface.original).toBeGreaterThan(5);
  expect(surface.overlay).toBeGreaterThan(surface.original * .20);
  expect(surface.changed).toBe(true);

  const materials = await page.evaluate(async () => {
    const sceneCtx = document.createElement('canvas').getContext('2d');
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    const lane = TemplarScenery.stage.travelLaneY;
    const material = {};
    for (const [city, name] of [[1, 'muelle'], [8, 'galería']]) {
      const photo = await TemplarScenery.load(city, 1);
      const derived = new Set();
      material[name] = null;
      CanvasRenderingContext2D.prototype.drawImage = function (source, ...coordinates) {
        const [, sourceY, , , , destY] = coordinates;
        const fromPavement = source === photo && sourceY / photo.naturalHeight > .8;
        if (fromPavement || derived.has(source)) derived.add(this.canvas);
        if (this === sceneCtx && destY === lane) {
          if (fromPavement) material[name] = 'original';
          else if (derived.has(source)) material[name] = 'continuación del original';
        }
        return drawImage.call(this, source, ...coordinates);
      };
      try {
        TemplarScenery.draw(sceneCtx, {city, mission: 1, wave: 1, scroll: 500, defense: false});
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = drawImage;
      }
    }
    return material;
  });
  expect(materials).toEqual({muelle: 'continuación del original', galería: 'original'});
  expect(errors).toEqual([]);
  await attachFrame(page, testInfo, '03-brooklyn-cuadricula-sobre-el-pavimento');
});
