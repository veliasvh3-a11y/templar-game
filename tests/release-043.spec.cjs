const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const campaign = [
  ['nueva-york', ['brooklyn', 'grand-central', 'times-square'], ['electric', 'steam', 'electric']],
  ['ceuta', ['murallas-reales', 'casa-dragones', 'monte-hacho'], ['folding', 'steam', 'pressure']],
  ['barcelona', ['sagrada-familia', 'park-guell', 'barrio-gotico'], ['spikes', 'collapse', 'steam']],
  ['londres', ['westminster', 'tower-bridge', 'piccadilly-circus'], ['steam', 'hatch', 'electric']],
  ['birmingham', ['victoria-square', 'biblioteca', 'canales'], ['spikes', 'electric', 'collapse']],
  ['paris', ['torre-eiffel', 'notre-dame', 'arco-triunfo'], ['steam', 'spikes', 'electric']],
  ['marsella', ['puerto-viejo', 'fort-saint-jean', 'la-major'], ['steam', 'electric', 'jaws']],
  ['berlin', ['brandeburgo', 'reichstag', 'east-side-gallery'], ['electric', 'steam', 'spikes']],
  ['milan', ['duomo', 'galleria', 'castello'], ['steam', 'electric', 'spikes']],
  ['constantinopla', ['santa-sofia', 'murallas', 'hipodromo'], ['electric', 'spikes', 'folding']],
];

const routes = [1, 4, 10];
const advance = (page, seconds) => page.evaluate(dt => templarQA.advance(dt), seconds);

async function openGame(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.addInitScript(() => localStorage.setItem('templar-save-v2', JSON.stringify({
    bank: 100, unlocked: 30, complete: true, settings: {reduced: false},
  })));
  await page.goto('/?qa=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  return errors;
}

async function attachPng(testInfo, name, dataURL) {
  const path = testInfo.outputPath(name + '.png');
  await writeFile(path, Buffer.from(dataURL.split(',')[1], 'base64'));
  await testInfo.attach(name, {path, contentType: 'image/png'});
}

test('las 30 misiones conservan su propio escenario, dos obstáculos, trampa y bomba de su lámina', async ({page}, testInfo) => {
  test.setTimeout(80000);
  const errors = await openGame(page);
  const proof = await page.evaluate(async ({campaign, routes}) => {
    const reference = document.createElement('canvas');
    reference.width = 640;
    reference.height = 360;
    const context = reference.getContext('2d');
    const gallery = document.createElement('canvas');
    gallery.width = 960;
    gallery.height = campaign.length * 201;
    const board = gallery.getContext('2d');
    board.fillStyle = '#1a1b22';
    board.fillRect(0, 0, gallery.width, gallery.height);
    board.font = '15px system-ui, sans-serif';
    const original = context.drawImage.bind(context);
    const art = [];
    context.drawImage = (source, ...coordinates) => {
      if (source instanceof HTMLImageElement && source.src.includes('/assets/obstacles43/')) {
        art.push({file: new URL(source.src).pathname.split('/').at(-1), crop: coordinates.slice(0, 4).join(',')});
      }
      return original(source, ...coordinates);
    };
    const slots = [];
    for (const [city, [slug]] of campaign.entries()) {
      await TemplarObstacleArt.preload(city);
      for (const [slot, route] of routes.entries()) {
        await TemplarScenery.load(city, route);
        TemplarWorld.background(context, {city, mission: route, wave: 1, scroll: 420, illustrated: true});
        const obstacles = TemplarWorld.obstacles(city, route, 1, 43);
        const mine = TemplarWorld.mines(obstacles, city, route, 1, 43)[0];
        const scene = TemplarScenery.scene(city, route);
        const kinds = ['step', 'platform', 'spike'];
        art.length = 0;
        context.save();
        context.translate(0, TemplarScenery.stage.groundY - 280 * TemplarScenery.stage.yScale);
        context.scale(1, TemplarScenery.stage.yScale);
        for (const [index, kind] of kinds.entries()) {
          const obstacle = obstacles.find(o => o.type === kind);
          TemplarWorld.drawObstacle(context, {...obstacle, trapPhase: 'active'}, 105 + index * 138, .4);
        }
        TemplarWorld.drawMine(context, {...mine, phase: 'warning', timer: .28}, 538, .4, false);
        context.restore();
        const x = slot * 320;
        const y = city * 201;
        board.drawImage(reference, x, y, 320, 180);
        board.fillStyle = '#ffd8a4';
        board.fillText(scene.name, x + 7, y + 195, 304);
        slots.push({slug, landmark: scene.file.split('/').at(-1), trap: obstacles.find(o => o.type === 'spike').trap, art: [...art]});
      }
    }
    return {slots, png: gallery.toDataURL()};
  }, {campaign, routes});
  const crops = [];
  for (const [index, actual] of proof.slots.entries()) {
    const [city, landmarks, traps] = campaign[Math.floor(index / 3)];
    const mission = index % 3;
    expect(actual.landmark, `${city} · ${mission + 1}`).toBe(`${city}-${landmarks[mission]}.webp`);
    expect(actual.trap).toBe(traps[mission]);
    expect(actual.art.length).toBeGreaterThanOrEqual(4);
    expect(actual.art.every(art => art.file === city + '.webp')).toBe(true);
    const distinct = new Set(actual.art.map(art => art.file + ':' + art.crop));
    expect(distinct.size).toBeGreaterThanOrEqual(4);
    crops.push(...distinct);
  }
  expect(proof.slots).toHaveLength(30);
  expect(new Set(crops).size).toBeGreaterThanOrEqual(120);
  expect(errors).toEqual([]);
  await attachPng(testInfo, '30-misiones-obstaculos-trampas-bombas', proof.png);
});

test('las trampas se anuncian, hacen daño una sola vez por ciclo y dejan pasar un salto alto', async ({page}) => {
  const errors = await openGame(page);
  const families = [...new Set(campaign.flatMap(([, , traps]) => traps))];
  const results = await page.evaluate(families => families.map(trap => {
    const exercise = airborne => {
      const obstacle = {x: 150, width: 38, height: 28, type: 'spike', trap};
      const seen = [];
      const hits = [];
      const run = (clock, x, y = 280) => TemplarTraps.step(obstacle, {x, y, floor: 280, clock}, {
        warn: label => seen.push(label), damage: value => hits.push(value),
      });
      run(0, 0);
      const distant = seen.length + hits.length;
      run(1, 150);
      const alerted = obstacle.trapPhase;
      const healthBefore = hits.length;
      const trigger = obstacle.trapUntil;
      run(trigger + .01, 150, airborne ? 221 : 280);
      const active = obstacle.trapPhase;
      run(trigger + .02, 150, airborne ? 221 : 280);
      const end = obstacle.trapUntil;
      run(end + .01, 0);
      return {distant, alerted, healthBefore, active, final: obstacle.trapPhase, seen, hits};
    };
    return {trap, hit: exercise(false), jump: exercise(true)};
  }), families);
  expect(results).toHaveLength(8);
  for (const {trap, hit, jump} of results) {
    expect(hit, trap).toMatchObject({distant: 0, alerted: 'warning', healthBefore: 0, active: 'active', final: trap === 'collapse' ? 'spent' : 'cooldown'});
    expect(hit.seen).toHaveLength(1);
    expect(hit.hits, trap).toHaveLength(1);
    expect(hit.hits[0], trap).toBeGreaterThan(0);
    expect(jump.hits, trap).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('el comandante puede saltar una trampa activa y salir del radio de una bomba anunciada', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await page.locator('#city').selectOption('0');
  await page.locator('#mission').selectOption('1');
  await page.evaluate(async () => {
    await Promise.all([TemplarObstacleArt.preload(0), TemplarScenery.load(0, 1)]);
    templarQA.setSeed(43);
  });
  await page.locator('#start').tap();
  const arrange = kind => page.evaluate(kind => {
    const s = templarQA.stateView();
    const obstacles = TemplarWorld.obstacles(0, 1, 1, 43);
    const trap = obstacles.find(o => o.type === 'spike');
    const mine = TemplarWorld.mines(obstacles, 0, 1, 1, 43)[0];
    Object.assign(s, {hp: 100, invulnerable: 0, shield: 0, grounded: true, spawn: 999, enemies: [], hazards: [],
      obstacles: kind === 'trap' ? [trap] : [], mines: kind === 'mine' ? [mine] : [], world: kind === 'trap' ? trap.x : mine.x});
    Object.assign(s.player, {y: 280, v: 0});
  }, kind);
  const check = () => page.evaluate(() => {
    const {hp, player, obstacles, mines, notice} = templarQA.stateView();
    return {hp, y: player.y, trap: obstacles[0]?.trapPhase, mine: mines[0]?.phase, notice};
  });

  await arrange('trap');
  await advance(page, .03);
  expect(await check()).toMatchObject({hp: 100, trap: 'warning'});
  await advance(page, .33);
  expect(await check()).toMatchObject({hp: 90, trap: 'active'});
  await attachPng(testInfo, 'descarga-electricidad-nyc', await page.locator('canvas').evaluate(canvas => canvas.toDataURL()));

  await arrange('trap');
  await advance(page, .03);
  await page.keyboard.down('ArrowUp');
  await advance(page, .36);
  await page.keyboard.up('ArrowUp');
  const clear = await check();
  expect(clear).toMatchObject({hp: 100, trap: 'active'});
  expect(clear.y).toBeLessThan(245);

  await arrange('mine');
  await advance(page, .03);
  expect(await check()).toMatchObject({hp: 100, mine: 'warning'});
  await attachPng(testInfo, 'aviso-bomba-nyc', await page.locator('canvas').evaluate(canvas => canvas.toDataURL()));
  await advance(page, .5);
  expect(await check()).toMatchObject({hp: 84, mine: 'spent'});

  await arrange('mine');
  await advance(page, .03);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowUp');
  await advance(page, .50);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowRight');
  expect(await check()).toMatchObject({hp: 100, mine: 'spent'});
  expect(errors).toEqual([]);
});

test('una barricada a ras de suelo bloquea la marcha, pero se puede superar con el salto', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await page.locator('#city').selectOption('0');
  await page.locator('#mission').selectOption('1');
  await page.evaluate(async () => {
    await Promise.all([TemplarObstacleArt.preload(0), TemplarScenery.load(0, 1)]);
    templarQA.setSeed(43);
  });
  await page.locator('#start').tap();
  for (const kind of ['step', 'platform']) {
    const obstacle = await page.evaluate(kind => {
      const s = templarQA.stateView();
      const obstacle = TemplarWorld.obstacles(0, 1, 1, 43).find(o => o.type === kind);
      Object.assign(s, {grounded: true, spawn: 999, enemies: [], hazards: [], obstacles: [obstacle],
        mines: [], world: obstacle.x - obstacle.width / 2 - 20});
      Object.assign(s.player, {y: 280, v: 0});
      return obstacle;
    }, kind);
    await page.keyboard.down('ArrowRight');
    await advance(page, .28);
    const stopped = await page.evaluate(() => {
      const s = templarQA.stateView();
      return {x: s.world, y: s.player.y};
    });
    expect(stopped.x, kind).toBeCloseTo(obstacle.x - obstacle.width / 2, 1);
    expect(stopped.y, kind).toBe(280);
    await page.keyboard.down('ArrowUp');
    await advance(page, .67);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('ArrowRight');
    expect(await page.evaluate(() => templarQA.stateView().world), kind).toBeGreaterThan(obstacle.x + obstacle.width / 2);
  }
  expect(errors).toEqual([]);

  await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const board = document.createElement('canvas');
    board.width = 1248;
    board.height = 1110;
    const context = board.getContext('2d');
    context.fillStyle = '#191822';
    context.fillRect(0, 0, board.width, board.height);
    context.font = 'bold 28px system-ui, sans-serif';
    context.fillStyle = '#ffdbad';
    context.fillText('TEMPLAR  ·  OBSTÁCULOS Y TRAMPAS  ·  ALPHA 0.43', 20, 40);
    window.prop43Gallery = {canvas, board, context};
  });
  const examples = [[0, 1], [1, 0], [3, 1], [5, 1], [7, 2], [9, 2]];
  for (const [index, [city, slot]] of examples.entries()) {
    // Use the ordinary campaign selection and route start before staging a readable hazard preview.
    await page.evaluate(() => {
      templarQA.stateView().phase = 'shop';
      templarQA.advance(0);
    });
    await page.locator('#city').selectOption(String(city));
    await page.locator('#mission').selectOption(String(city * 3 + slot + 1));
    const route = routes[slot];
    await page.evaluate(async ({city, route}) => {
      await Promise.all([TemplarObstacleArt.preload(city), TemplarScenery.load(city, route)]);
    }, {city, route});
    await page.locator('#start').tap();
    await page.evaluate(({city, route, index}) => {
      const {canvas, context} = window.prop43Gallery;
      const s = templarQA.stateView();
      const low = s.obstacles.find(o => o.type === 'step');
      const tall = s.obstacles.find(o => o.type === 'platform');
      const trap = s.obstacles.find(o => o.type === 'spike');
      const mine = s.mines[0];
      const spec = TemplarTraps.describe(trap);
      s.world = 300;
      Object.assign(s.player, {x: 100, y: 241});
      s.grounded = false;
      s.obstacles = [{...low, x: 388}, {...tall, x: 495}, {...trap, x: 610, trapPhase: 'active', trapStartedAt: s.clock - .08, trapUntil: s.clock + .2}];
      s.mines = [{...mine, x: 726, phase: 'warning', timer: .32}];
      templarQA.advance(0);
      const x = 20 + (index % 2) * 614;
      const y = 60 + Math.floor(index / 2) * 350;
      context.drawImage(canvas, x, y, 594, 334);
      context.fillStyle = '#ffe0b4';
      context.font = 'bold 15px system-ui, sans-serif';
      context.fillText(`${TemplarScenery.scene(city, route).name} · ${spec.notice ?? spec.label}`, x + 7, y + 347, 582);
    }, {city, route, index});
  }
  await attachPng(testInfo, 'galeria-de-recorridos-con-obstaculos', await page.evaluate(() => window.prop43Gallery.board.toDataURL()));
  expect(errors).toEqual([]);
});
