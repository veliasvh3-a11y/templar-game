const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const roots = { scenery: '/assets/scenery40/', sprites: '/assets/sprites40/' };
const routes = [1, 4, 10];
const scenery = [
  ["nueva-york-brooklyn", "Puente de Brooklyn y horizonte de Manhattan"],
  ["nueva-york-grand-central", "Terminal Grand Central"],
  ["nueva-york-times-square", "Times Square"],
  ["ceuta-murallas-reales", "Murallas Reales y Foso Real"],
  ["ceuta-casa-dragones", "Casa de los Dragones de Ceuta"],
  ["ceuta-monte-hacho", "Monte Hacho y su fortaleza"],
  ["barcelona-sagrada-familia", "Sagrada Família"],
  ["barcelona-park-guell", "Park Güell"],
  ["barcelona-barrio-gotico", "Pont del Bisbe, Barrio Gótico"],
  ["londres-westminster", "Palacio de Westminster y Big Ben"],
  ["londres-tower-bridge", "Tower Bridge"],
  ["londres-piccadilly-circus", "Piccadilly Circus"],
  ["birmingham-victoria-square", "Victoria Square"],
  ["birmingham-biblioteca", "Biblioteca de Birmingham"],
  ["birmingham-canales", "Canales de Birmingham"],
  ["paris-torre-eiffel", "Torre Eiffel"],
  ["paris-notre-dame", "Catedral de Notre-Dame"],
  ["paris-arco-triunfo", "Arco de Triunfo"],
  ["marsella-puerto-viejo", "Vieux-Port y Notre-Dame de la Garde"],
  ["marsella-fort-saint-jean", "Fort Saint-Jean y Mucem"],
  ["marsella-la-major", "Catedral de La Major"],
  ["berlin-brandeburgo", "Puerta de Brandeburgo"],
  ["berlin-reichstag", "Reichstag"],
  ["berlin-east-side-gallery", "East Side Gallery y Oberbaumbrücke"],
  ["milan-duomo", "Duomo de Milán"],
  ["milan-galleria", "Galería Vittorio Emanuele II"],
  ["milan-castello", "Castello Sforzesco"],
  ["constantinopla-santa-sofia", "Santa Sofía"],
  ["constantinopla-murallas", "Murallas de Teodosio"],
  ["constantinopla-hipodromo", "Hipódromo de Constantinopla"],
];
const frames = {
  wizard: 3, demon: 3, dragon: 3, track: 4, raider: 4, goblin: 4, titan: 3, pig: 4,
  michael: 3, seraph: 3, bishop: 4, flame: 3, rifle: 4, machine: 3, rocket: 3,
  drone: 3, plane: 3, blessing: 3, banner: 3,
};

async function openGame(page, initial = {}) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(saved => {
    localStorage.setItem('templar-save-v2', JSON.stringify(saved));
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    window.artCalls = [];
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...coordinates) {
      if (this.canvas === document.querySelector('canvas') && source instanceof HTMLImageElement && source.src) {
        window.artCalls.push({path: new URL(source.src).pathname, coordinates});
        if (window.artCalls.length > 200) window.artCalls.shift();
      }
      return drawImage.call(this, source, ...coordinates);
    };
  }, initial);
  await page.goto('/?qa=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  return errors;
}

async function attachPng(testInfo, name, dataURL) {
  const path = testInfo.outputPath(name + '.png');
  await writeFile(path, Buffer.from(dataURL.split(',')[1], 'base64'));
  await testInfo.attach(name, {path, contentType: 'image/png'});
}

test('la selección de campaña dibuja las 30 vistas ilustradas y coincide con el lugar del informe', async ({page}, testInfo) => {
  test.setTimeout(80000);
  const errors = await openGame(page, {unlocked: 30, complete: true});
  await page.evaluate(() => {
    const sheet = document.createElement('canvas');
    sheet.width = 960;
    sheet.height = 2030;
    const context = sheet.getContext('2d');
    context.fillStyle = '#181821';
    context.fillRect(0, 0, sheet.width, sheet.height);
    context.font = '15px system-ui, sans-serif';
    window.sceneProof = sheet;
  });
  const observed = [];
  for (let city = 0; city < scenery.length / routes.length; city++) {
    await page.locator('#city').selectOption(String(city));
    for (const [index, route] of routes.entries()) {
      const mission = city * routes.length + index + 1;
      const [slug, name] = scenery[mission - 1];
      await page.locator('#mission').selectOption(String(mission));
      const report = await page.evaluate(async ({city, route, index, root}) => {
        const info = TemplarScenery.scene(city, route);
        await TemplarScenery.load(city, route);
        const canvas = document.querySelector('canvas');
        const qa = window.templarQA;
        window.artCalls.length = 0;
        qa.advance(0);
        const source = window.artCalls.find(call => call.path.includes(root));
        const position = index * 320;
        const y = city * 203;
        const board = window.sceneProof.getContext('2d');
        board.drawImage(canvas, position, y, 320, 180);
        board.fillStyle = '#ffe0a2';
        board.fillText(info.name, position + 7, y + 197, 308);

        // The illustration must move as the camera travels through a mission.
        const state = qa.stateView();
        state.phase = 'travel';
        state.world = 100;
        window.artCalls.length = 0;
        qa.advance(0);
        const previous = window.artCalls.find(call => call.path.includes(root));
        state.world = 1500;
        window.artCalls.length = 0;
        qa.advance(0);
        const shifted = window.artCalls.find(call => call.path.includes(root));
        state.phase = 'shop';
        state.world = 0;
        qa.advance(0);
        return {
          name: info.name,
          notice: document.querySelector('#briefingLandmark').textContent,
          source: source?.path,
          shifts: previous?.path === shifted?.path && JSON.stringify(previous?.coordinates) !== JSON.stringify(shifted?.coordinates),
        };
      }, {city, route, index, root: roots.scenery});
      expect(report.source, String(mission)).toBe(roots.scenery + slug + '.webp');
      expect(report.name, String(mission)).toBe(name);
      expect(report.notice, String(mission)).toBe(name);
      expect(report.shifts, String(mission)).toBe(true);
      observed.push(report.source);
    }
  }
  expect(new Set(observed).size).toBe(30);
  expect(errors).toEqual([]);
  await attachPng(testInfo, '30-escenarios-de-la-campaña', await page.evaluate(() => window.sceneProof.toDataURL()));
});

test('las 19 hojas tienen fotogramas distintos con márgenes transparentes', async ({page}, testInfo) => {
  const errors = await openGame(page);
  const report = await page.evaluate(async frames => {
    await TemplarSprites.preload();
    const canvas = document.createElement('canvas');
    canvas.width = 248;
    canvas.height = 128;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    const sheet = document.createElement('canvas');
    sheet.width = 992;
    sheet.height = 900;
    const board = sheet.getContext('2d');
    board.fillStyle = '#20222e';
    board.fillRect(0, 0, sheet.width, sheet.height);
    board.font = '15px system-ui, sans-serif';
    const sprites = Object.entries(frames).map(([key, count], index) => {
      const samples = [];
      for (let frame = 0; frame < count; frame++) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        const drawn = TemplarSprites.draw(context, key, frame, 124, 81, 64);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let occupied = 0;
        let signature = 2166136261;
        for (let offset = 0; offset < pixels.length; offset += 4) {
          if (pixels[offset + 3] > 4) occupied++;
          const color = (pixels[offset] << 24) | (pixels[offset + 1] << 16) | (pixels[offset + 2] << 8) | pixels[offset + 3];
          signature = Math.imul(signature ^ color, 16777619);
        }
        samples.push({drawn, occupied, signature});
        if (!frame) {
          const x = index % 4 * 248;
          const y = Math.floor(index / 4) * 180;
          board.drawImage(canvas, x, y, 248, 128);
          board.fillStyle = '#ffe0a2';
          board.fillText(key, x + 20, y + 154);
        }
      }
      return {key, samples};
    });
    return {sprites, proof: sheet.toDataURL()};
  }, frames);
  for (const sprite of report.sprites) {
    expect(new Set(sprite.samples.map(pose => pose.signature)).size, sprite.key).toBe(frames[sprite.key]);
    for (const pose of sprite.samples) {
      expect(pose.drawn, sprite.key).toBe(true);
      expect(pose.occupied, sprite.key).toBeGreaterThan(200);
      expect(pose.occupied, sprite.key).toBeLessThan(14000);
    }
  }
  expect(errors).toEqual([]);
  await attachPng(testInfo, '19-hojas-de-personajes-y-efectos', report.proof);
});

test('un fallo de carga de las ilustraciones permite jugar con los gráficos de reserva', async ({page}) => {
  const blocked = new Set();
  for (const [asset, root] of Object.entries({...roots, obstacles: '/assets/obstacles43/'})) {
    await page.route('**' + root + '**', async route => {
      blocked.add(asset);
      await route.abort();
    });
  }
  const errors = await openGame(page);
  await expect.poll(() => [...blocked].sort()).toEqual(['obstacles', 'scenery', 'sprites']);
  await page.locator('#start').tap();
  await page.keyboard.down('ArrowRight');
  const report = await page.evaluate(() => {
    const qa = window.templarQA;
    qa.advance(.35);
    const actual = document.querySelector('canvas');
    const pixels = actual.getContext('2d').getImageData(0, 0, 320, 250).data;
    const colors = new Set();
    for (let i = 0; i < pixels.length; i += 28) {
      if (pixels[i + 3] > 0) colors.add(pixels[i] | pixels[i + 1] << 8 | pixels[i + 2] << 16);
    }
    return {world: qa.stateView().world, colors: colors.size, assetCalls: window.artCalls.length};
  });
  await page.keyboard.up('ArrowRight');
  expect(report.world).toBeGreaterThan(15);
  expect(report.colors).toBeGreaterThan(30);
  expect(report.assetCalls).toBe(0);
  expect(errors).toEqual([]);
});

test('la batalla selecciona poses para tropas, ataques, poderes y victoria', async ({page}, testInfo) => {
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = await openGame(page);
  await page.evaluate(async () => {
    await Promise.all([TemplarSprites.preload(), TemplarScenery.load(0, 1)]);
    const source = document.querySelector('canvas');
    const sheet = document.createElement('canvas');
    sheet.width = 960;
    sheet.height = 630;
    const board = sheet.getContext('2d');
    board.fillStyle = '#181821';
    board.fillRect(0, 0, sheet.width, sheet.height);
    board.font = '17px system-ui, sans-serif';
    board.fillStyle = '#ffe0a2';
    window.captureArtFrame = (label, index) => {
      const x = index % 3 * 320;
      const y = Math.floor(index / 3) * 210;
      board.drawImage(source, x, y, 320, 180);
      board.fillText(label, x + 7, y + 199, 300);
    };
    window.captureArtSheet = () => sheet.toDataURL();
    const draw = TemplarSprites.draw;
    window.poses = [];
    TemplarSprites.draw = (context, key, pose, ...placement) => {
      const drawn = draw(context, key, pose, ...placement);
      if (drawn && context.canvas === source) window.poses.push(`${key}:${pose}`);
      return drawn;
    };
    window.drawArtPoses = (step = 0) => {
      window.poses.length = 0;
      window.templarQA.advance(step);
      return window.poses.slice();
    };
  });

  expect(await page.evaluate(() => window.drawArtPoses())).toContain('rifle:0');
  await page.locator('#start').tap();
  await page.keyboard.down('ArrowRight');
  expect(await page.evaluate(() => window.drawArtPoses(.08))).toContain('rifle:1');
  await page.keyboard.up('ArrowRight');
  await page.locator('[data-k="fire"]').tap();
  expect(await page.evaluate(() => window.drawArtPoses(.03))).toContain('rifle:3');
  await page.evaluate(() => window.captureArtFrame('Comandante disparando', 0));
  await page.keyboard.down('ArrowUp');
  expect(await page.evaluate(() => window.drawArtPoses(.06))).toContain('rifle:2');
  await page.keyboard.up('ArrowUp');

  const combat = await page.evaluate(() => {
    const state = window.templarQA.stateView();
    state.phase = 'combat';
    state.grounded = true;
    state.player.y = 280;
    state.player.x = 170;
    state.player.firingUntil = state.clock + 1;
    const draw = window.drawArtPoses;
    const arms = [];
    for (const weapon of [1, 2, 3]) {
      state.loadout.equipped[0] = weapon;
      arms.push(...draw());
    }
    state.loadout.equipped[0] = 0;
    const create = (kind, x, y, gear, details) => Object.assign(
      TemplarCombat.spawn(kind, x, y, 3, 0, {city: 0, gear, horde: true}), details
    );
    const wizard = create('wizard', 350, 280, null, {attackPhase: 'warning'});
    const track = create('merc', 410, 280, 'cap', {attackPhase: 'warning', bombX: 176});
    const raider = create('merc', 460, 280, 'wrap', {attackPhase: 'recover', phaseTimer: .2});
    const goblin = create('goblin', 120, 280, null, {entryDelay: 0});
    const pig = create('pig', 520, 280, null, {attackPhase: 'charge'});
    const demon = create('demon', 390, 142, null, {attackPhase: 'breath', flameAim: {angle: .75}});
    const titan = create('titan', 588, 280, null, {attackPhase: 'recover'});
    state.enemies = [wizard, track, raider, goblin, pig, demon, titan];
    const warning = draw();
    window.captureArtFrame('Horda con ataques anunciados', 1);
    track.attackPhase = 'recover';
    track.bombFlash = .1;
    wizard.attackPhase = 'patrol';
    wizard.attackTimer = 8;
    const strikes = draw();
    state.enemies = [];

    state.blessing = {age: 1.1};
    const blessing = draw();
    window.captureArtFrame('Bendición del obispo', 2);
    state.blessing = null;
    state.powerCooldown = 1.35;
    state.effect = 'drone';
    const drone = draw();
    window.captureArtFrame('Dron de apoyo', 3);
    state.powerCooldown = 1.4;
    state.effect = 'air';
    const plane = draw();
    window.captureArtFrame('Ataque aéreo', 4);
    state.powerCooldown = 0;
    state.intervention = {age: 1.6, struck: true, targets: [{x: 486, y: 256}]};
    const seraph = draw();
    window.captureArtFrame('Intervención de los serafines', 5);
    state.intervention = null;
    state.dragon = {phase: 'failure', age: .51, combo: ['j','k','l'], index: 0};
    const dragon = draw();
    window.captureArtFrame('Ataque del dragón', 6);
    state.dragon = {phase: 'success', age: 1.04, combo: ['j','k','l'], index: 3};
    const michael = draw();
    window.captureArtFrame('San Miguel y el dragón', 7);
    state.dragon = null;
    state.phase = 'victory';
    state.banner = 1;
    const banner = draw();
    window.captureArtFrame('Estandarte con el crismón', 8);
    return {arms, warning, strikes, blessing, drone, plane, seraph, dragon, michael, banner};
  });
  expect(combat.arms).toEqual(expect.arrayContaining(['machine:1', 'rocket:2', 'flame:2']));
  expect(combat.warning).toEqual(expect.arrayContaining(['wizard:1', 'track:2', 'raider:1', 'goblin:3', 'pig:2', 'demon:2', 'titan:2']));
  expect(combat.strikes).toEqual(expect.arrayContaining(['wizard:2', 'track:3']));
  expect(combat.blessing).toEqual(expect.arrayContaining(['bishop:2', 'blessing:1']));
  expect(combat.drone).toContain('drone:2');
  expect(combat.plane).toContain('plane:1');
  expect(combat.seraph).toContain('seraph:2');
  expect(combat.dragon).toContain('dragon:2');
  expect(combat.michael).toEqual(expect.arrayContaining(['dragon:0', 'michael:2']));
  expect(combat.banner.some(pose => pose.startsWith('banner:'))).toBe(true);
  expect(errors).toEqual([]);
  await attachPng(testInfo, 'animaciones-dentro-del-juego', await page.evaluate(() => window.captureArtSheet()));
});
