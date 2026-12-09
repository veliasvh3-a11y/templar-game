// Alpha 0.59 · Diez jefes finales con hojas de sprites (una por ciudad).
const { writeFile } = require('node:fs/promises');
const { test, expect } = require('@playwright/test');

const roles = ['fan', 'charge', 'siege', 'lanes', 'beam', 'fan', 'charge', 'siege', 'lanes', 'beam'];
const windup = { fan: 'cast', beam: 'cast', charge: 'dash', siege: 'special', lanes: 'claw' };
const release = { fan: 'cast', beam: 'cast', charge: 'claw', siege: 'special', lanes: 'claw' };
const shotArt = { fan: ['orb'], beam: ['orb'], charge: ['slash'], siege: ['meteor'], lanes: ['spikes', 'slash'] };

// Vida, velocidad, daño por contacto, aviso, disparos, daño, velocidad y tamaño de los proyectiles,
// recuperación y enfriamiento de cada jefe (fase 1 y 2), copiados de la versión 0.58 (main:combat.js).
const original = [[0,1,253,26.2,37,0.66,3,'11','170','5',0.68,2.828],[0,2,253,26.2,37,0.594,5,'11','170','5',0.56,2.488],[1,1,253,26.2,37,0.78,1,'11','180','5',0.68,3.128],[1,2,253,26.2,37,0.702,1,'11','235','5',0.56,2.788],[2,1,253,26.2,37,0.87,2,'11','174','5',0.68,3.028],[2,2,253,26.2,37,0.783,3,'11','205','5',0.56,2.688],[3,1,253,26.2,37,0.79,1,'11','178','4',0.68,2.928],[3,2,253,26.2,37,0.711,2,'11','205','4',0.56,2.588],[4,1,253,26.2,37,0.91,1,'11','305','5',0.68,3.278],[4,2,253,26.2,37,0.819,2,'11','305','5',0.56,2.938],[5,1,253,26.2,37,0.66,3,'11','170','5',0.68,2.828],[5,2,253,26.2,37,0.594,5,'11','170','5',0.56,2.488],[6,1,253,26.2,37,0.78,1,'11','180','5',0.68,3.128],[6,2,253,26.2,37,0.702,1,'11','235','5',0.56,2.788],[7,1,253,26.2,37,0.87,2,'11','174','5',0.68,3.028],[7,2,253,26.2,37,0.783,3,'11','205','5',0.56,2.688],[8,1,253,26.2,37,0.79,1,'11','178','4',0.68,2.928],[8,2,253,26.2,37,0.711,2,'11','205','4',0.56,2.588],[9,1,253,26.2,37,0.91,1,'11','305','5',0.68,3.278],[9,2,253,26.2,37,0.819,2,'11','305','5',0.56,2.938]];

async function openGame(page, {qa = true, unlocked = 30, block} = {}) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*.mov', route => route.abort());
  if (block) await page.route(block, route => route.abort());
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  await page.addInitScript(unlocked => localStorage.setItem('templar-save-v2', JSON.stringify({
    bank: 100, unlocked, complete: unlocked >= 30, settings: {reduced: false},
  })), unlocked);
  await page.goto(qa ? '/?qa=1' : '/');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  return errors;
}

async function attachPng(testInfo, name, dataURL) {
  const path = testInfo.outputPath(name + '.png');
  await writeFile(path, Buffer.from(dataURL.split(',')[1], 'base64'));
  await testInfo.attach(name, {path, contentType: 'image/png'});
}

test('los jefes conservan vida, daño, velocidades, tiempos y rangos de la versión anterior', async ({page}) => {
  await openGame(page);
  const result = await page.evaluate(() => {
    const { spawn, updateEnemy, enemyBounds } = window.TemplarCombat;
    const rows = [];
    for (let city = 0; city < 10; city++) for (const weakened of [false, true]) {
      const boss = spawn('boss', 350, 280, 2, 0, {city, mission: 10, wave: 5, horde: true});
      const hp = boss.maxHp;
      if (weakened) boss.h = 1;
      boss.attackTimer = 0;
      const player = {x: 155, y: 280};
      const hostile = [];
      let warning = null;
      for (let f = 0; f < 200 && !hostile.length; f++) {
        updateEnemy(boss, 1 / 60, {player, hostile});
        if (boss.attackPhase === 'warning' && !warning) warning = boss.intent.duration;
      }
      rows.push([city, weakened ? 2 : 1, hp, +boss.speed.toFixed(4), boss.touchDamage, +warning.toFixed(4), hostile.length,
        [...new Set(hostile.map(h => h.damage))].join('/'), [...new Set(hostile.map(h => +Math.hypot(h.vx, h.vy).toFixed(2)))].join('/'),
        [...new Set(hostile.map(h => h.size))].join('/'), +boss.phaseTimer.toFixed(4), +boss.attackTimer.toFixed(4)]);
    }
    const box = enemyBounds(spawn('boss', 300, 280));
    return {rows, width: box.right - box.left, height: box.bottom - box.top, cities: Array.from({length: 10}, (_, city) => spawn('boss', 300, 280, 2, 0, {city}).city)};
  });
  expect(result.rows).toEqual(original);
  expect(result.width).toBe(58);
  expect(result.height).toBe(150);
  expect(result.cities).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('cada ciudad muestra su jefe con su hoja de sprites, grande y animado por fases', async ({page}, testInfo) => {
  test.setTimeout(180000);
  const errors = await openGame(page);
  for (let city = 0; city < 10; city++) {
    const spawned = await page.evaluate(city => templarQA.spawnBoss(city, {x: 380}), city);
    expect(spawned).toMatchObject({city, role: roles[city], sprite: true, atlas: {status: 'ready'}});
    expect(Object.keys(spawned.atlas.anims)).toEqual(expect.arrayContaining(['idle', 'dash', 'claw', 'cast']));
    const report = await page.evaluate(async ({city}) => {
      const s = templarQA.stateView();
      const boss = s.enemies[0];
      const atlas = 'boss' + String(city + 1).padStart(2, '0') + '.webp';
      const context = document.querySelector('canvas').getContext('2d');
      const original = context.drawImage;
      let draws = 0;
      let tallest = 0;
      context.drawImage = function (source, ...args) {
        if (source instanceof HTMLImageElement && source.src.includes(atlas)) {
          draws++;
          // Altura en píxeles del lienzo (transformación actual) del recorte dibujado.
          if (args.length === 8) tallest = Math.max(tallest, Math.abs(args[7] * context.getTransform().d));
        }
        return original.call(this, source, ...args);
      };
      const step = seconds => { s.hp = 100; templarQA.advance(seconds); };
      const pose = () => TemplarBossSprites.debugPose(boss)?.key;
      const out = {};
      boss.attackTimer = 4;
      step(.4);
      out.patrol = pose();
      out.patrolDraws = draws;
      out.tallest = tallest;
      boss.attackTimer = 0;
      for (let i = 0; i < 400 && !(boss.attackPhase === 'warning' && boss.charge > .5); i++) step(1 / 60);
      out.windup = pose();
      const before = s.hostile.length;
      for (let i = 0; i < 240 && boss.attackPhase !== 'recover'; i++) step(1 / 60);
      step(.05);
      out.release = pose();
      out.art = [...new Set(s.hostile.slice(before).map(shot => shot.art))];
      out.frame = document.querySelector('canvas').toDataURL('image/png');
      step(.7);
      boss.h = boss.maxHp * .4;
      boss.attackTimer = 3;
      step(.2);
      out.stage = boss.stage;
      out.roar = pose();
      boss.h = 0;
      draws = 0;
      step(.3);
      out.removed = !s.enemies.includes(boss);
      out.deathDraws = draws;
      step(3.2);
      out.phase = s.phase;
      context.drawImage = original;
      return out;
    }, {city});
    const id = 'boss' + String(city + 1).padStart(2, '0');
    expect(report.patrolDraws).toBeGreaterThan(0);
    // ~165 px lógicos × 2 (lienzo) × 1,32 (escenario) ≈ 435 px de lienzo.
    expect(report.tallest).toBeGreaterThan(330);
    expect(['idle', 'walk']).toContain(report.patrol);
    expect(report.windup).toBe(windup[roles[city]]);
    expect(report.release).toBe(release[roles[city]]);
    expect(report.art.length).toBeGreaterThan(0);
    expect(report.art.every(art => shotArt[roles[city]].some(kind => art === id + '-' + kind))).toBe(true);
    expect(report.stage).toBe(2);
    expect(report.roar).toBe('special');
    expect(report.removed).toBe(true);
    expect(report.deathDraws).toBeGreaterThan(0);
    expect(report.phase).toBe('victory');
    await attachPng(testInfo, id + '-ataque', report.frame);
  }
  expect(errors).toEqual([]);
});

test('si el atlas no carga, vuelve el jefe procedimental con la misma dinámica', async ({page}) => {
  const errors = await openGame(page, {block: '**/assets/bosses/**'});
  const spawned = await page.evaluate(() => templarQA.spawnBoss(2));
  expect(spawned).toMatchObject({city: 2, role: 'siege', sprite: false, atlas: {status: 'failed'}});
  const result = await page.evaluate(() => {
    const s = templarQA.stateView();
    const boss = s.enemies[0];
    boss.attackTimer = 0;
    for (let i = 0; i < 240 && boss.attackPhase !== 'recover'; i++) { s.hp = 100; templarQA.advance(1 / 60); }
    return {phase: boss.attackPhase, shots: s.hostile.length, art: s.hostile[0]?.art, damage: s.hostile[0]?.damage,
      active: TemplarBossSprites.active(boss)};
  });
  expect(result).toEqual({phase: 'recover', shots: 2, art: 'boss03-meteor', damage: 13, active: false});
  expect(errors).toEqual([]);
});

test('el atlas del jefe solo se pide al empezar la tercera misión de la ciudad', async ({page}) => {
  const requests = [];
  page.on('request', request => {
    if (request.url().includes('/assets/bosses/')) requests.push(new URL(request.url()).pathname.split('/').at(-1));
  });
  await openGame(page, {unlocked: 3});
  expect((await page.evaluate(() => templarQA.state())).mission).toBe(3);
  expect(requests).toEqual([]);
  await page.evaluate(() => {
    document.getElementById('frontMenu').hidden = true;
    document.getElementById('gameMain').hidden = false;
  });
  await page.locator('#start').tap();
  await expect.poll(() => page.evaluate(() => templarQA.state().phase)).toBe('travel');
  await expect.poll(() => requests.slice().sort()).toEqual(['boss01.json', 'boss01.webp']);
  await expect.poll(() => page.evaluate(() => TemplarBossSprites.status(0))).toBe('ready');
});

test('versión 0.59 y gancho de jefes solo en localhost con ?qa=1', async ({page}) => {
  await openGame(page, {qa: false});
  expect(await page.evaluate(() => typeof window.templarQA)).toBe('undefined');
  await expect(page.locator('.version')).toHaveText('ALPHA 0.59.0');
  await expect(page.locator('#frontMenu small')).toHaveText('ALPHA 0.59.0');
});
