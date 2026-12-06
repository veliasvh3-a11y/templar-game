const { test, expect } = require('@playwright/test');

const tap = (page, id) => page.locator('#' + id).tap();
const state = page => page.evaluate(() => window.templarQA.state());
const advance = (page, seconds) => page.evaluate(seconds => window.templarQA.advance(seconds), seconds);

async function openGame(page, saved) {
  if (saved) {
    await page.addInitScript(saved => {
      if (!localStorage.getItem('templar-save-v2')) {
        localStorage.setItem('templar-save-v2', JSON.stringify(saved));
      }
    }, saved);
  }
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?qa=1');
  expect((await state(page)).phase).toBe('shop');
  return errors;
}

test('F acciona al comandante y a los acompañantes; solo el apoyo dispara sin orden', async ({page}) => {
  const saved = {
    bank: 0, mobile: 2, support: 1, unlocked: 1,
    checkpoints: {
      1: {attempt:'qa-disparo', phase:'deploy', wave:1, hp:100, coins:0, earned:0,
        runSeed:98, runTime:10, defeated:0,
        loadout: {weapons: [[0], [0, 1], [0, 2], [0, 3]], equipped: [0, 1, 2, 3]}},
    },
  };
  const errors = await openGame(page, saved);
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    const support = s.allies.find(ally => ally.id === 3);
    const target = TemplarCombat.spawn('merc', support.x + 98, support.y);
    target.speed = 0;
    target.h = target.maxHp = 100;
    s.spawn = 999;
    s.enemies = [target];
  });

  await advance(page, .04);
  const automatic = await state(page);
  expect(automatic.projectiles.length).toBeGreaterThan(0);
  expect(automatic.projectiles.every(({weapon}) => weapon === 3)).toBe(true);
  await page.keyboard.press('Space');
  await advance(page, .04);
  expect((await state(page)).projectiles.every(({weapon}) => weapon === 3)).toBe(true);
  await page.evaluate(() => { window.templarQA.stateView().enemies[0].x += 100; });

  await page.keyboard.press('F');
  await advance(page, .04);
  const fired = await state(page);
  for (const weapon of [0, 1, 2, 3]) {
    expect(fired.projectiles.some(shot => shot.weapon === weapon)).toBe(true);
  }
  const fireTimes = [fired.player, ...fired.allies.slice(0, 2)].map(unit => unit.firingUntil);
  expect(fireTimes.every(time => time > fired.clock)).toBe(true);

  await advance(page, .92);
  const released = await state(page);
  expect([released.player, ...released.allies.slice(0, 2)].map(unit => unit.firingUntil)).toEqual(fireTimes);

  // Releasing Shift first changes event.key from F to f on the physical keyup.
  await page.keyboard.down('Shift');
  await page.keyboard.down('f');
  await advance(page, .04);
  const shifted = await state(page);
  expect(shifted.player.firingUntil).toBeGreaterThan(released.player.firingUntil);
  await page.keyboard.up('Shift');
  await page.keyboard.up('f');
  await advance(page, .92);
  expect((await state(page)).player.firingUntil).toBe(shifted.player.firingUntil);
  expect(errors).toEqual([]);
});

test('un toque rápido a Fuego acciona también al acompañante durante el recorrido', async ({page}) => {
  const errors = await openGame(page, {bank:0, mobile:1, unlocked:1, preparedWeapons: {1: {weapons:[[0], [0, 2]], equipped:[0, 2]}}});
  await tap(page, 'start');
  await advance(page, .12);
  expect((await state(page)).projectiles).toHaveLength(0);
  await page.locator('[data-k="fire"]').tap();
  await advance(page, .04);
  expect((await state(page)).projectiles.map(bullet => bullet.weapon).sort()).toEqual([0, 2]);
  expect(errors).toEqual([]);
});

test('las bombas del recorrido avisan y el salto permite esquivar la explosión', async ({page}, testInfo) => {
  const errors = await openGame(page);
  await page.evaluate(() => window.templarQA.setSeed(6241));
  await tap(page, 'start');
  const generated = (await state(page)).mines;
  expect(generated.length).toBeGreaterThan(0);
  expect(generated.every(mine => mine.phase === 'idle')).toBe(true);
  const placeMine = () => page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.hp = 100;
    s.invulnerable = 0;
    s.spawn = 999;
    s.obstacles = [];
    s.mines = [{x:s.world, phase:'idle', timer:0}];
  });

  await placeMine();
  await advance(page, .12);
  expect((await state(page)).mines[0].phase).toBe('warning');
  const warning = testInfo.outputPath('aviso-bomba.png');
  await page.screenshot({path:warning, animations:'disabled'});
  await testInfo.attach('aviso-bomba', {path:warning, contentType:'image/png'});
  expect((await state(page)).hp).toBe(100);
  await advance(page, .42);
  expect((await state(page)).mines[0].phase).toBe('spent');
  expect((await state(page)).hp).toBeLessThan(100);

  await placeMine();
  await advance(page, .22);
  await page.keyboard.down('ArrowUp');
  await advance(page, .33);
  await page.keyboard.up('ArrowUp');
  expect((await state(page)).mines[0].phase).toBe('spent');
  expect((await state(page)).hp).toBe(100);
  expect(errors).toEqual([]);
});

test('el molotov prende el suelo y el demonio lanza llamas que hacen daño', async ({page}, testInfo) => {
  const saved = {
    bank: 0, unlocked: 1,
    checkpoints: {
      1: {attempt:'qa-fuego', phase:'deploy', wave:1, hp:100, coins:0, earned:0,
        runSeed:98, runTime:10, defeated:0},
    },
  };
  const errors = await openGame(page, saved);
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  const configureEnemy = kind => page.evaluate(kind => {
    const s = window.templarQA.stateView();
    const enemy = kind === 'cap'
      ? TemplarCombat.spawn('merc', s.player.x + 185, 280, 1, 0, {gear:'cap', horde:true})
      : TemplarCombat.spawn('demon', s.player.x + 130, 222, 1, 0);
    enemy.attackTimer = 0;
    if (kind === 'demon') enemy.attackCount = 1;
    s.spawn = 999;
    s.hp = 100;
    s.fireTick = {};
    s.invulnerable = 0;
    s.hostile = [];
    s.hazards = [];
    s.enemies = [enemy];
  }, kind);
  async function capture(name) {
    const file = testInfo.outputPath(name + '.png');
    await page.screenshot({path:file, animations:'disabled'});
    await testInfo.attach(name, {path:file, contentType:'image/png'});
  }

  await configureEnemy('cap');
  await advance(page, .79);
  expect((await state(page)).hazards.some(hazard => hazard.kind === 'fire-orb')).toBe(true);
  await capture('molotov-en-vuelo');
  await advance(page, .67);
  const burning = await state(page);
  expect(burning.hazards.some(hazard => hazard.kind === 'ground-fire')).toBe(true);
  expect(burning.hp).toBeLessThan(100);
  await capture('fuego-del-molotov');

  await configureEnemy('demon');
  await advance(page, .27);
  expect((await state(page)).enemies[0].flameAim).toBeTruthy();
  await advance(page, .67);
  const breath = await state(page);
  expect(breath.enemies[0].attackPhase).toBe('breath');
  expect(breath.hazards.some(hazard => hazard.kind === 'demon-flame')).toBe(true);
  expect(breath.hp).toBeLessThan(100);
  await capture('llamas-del-demonio');
  expect(errors).toEqual([]);
});

test('un tirador entra en pantalla aunque el jugador defienda el borde derecho', async ({page}) => {
  const saved = {
    bank: 0, unlocked: 1,
    checkpoints: {
      1: {attempt:'qa-borde-derecho', phase:'deploy', wave:1, hp:100, coins:0, earned:0,
        runSeed:98, runTime:10, defeated:0},
    },
  };
  const errors = await openGame(page, saved);
  await tap(page, 'continueCheckpoint');
  await tap(page, 'start');
  await page.evaluate(() => { window.templarQA.stateView().spawn = 999; });
  await page.keyboard.down('ArrowRight');
  await advance(page, 4);
  await page.keyboard.up('ArrowRight');
  expect((await state(page)).player.x).toBeGreaterThan(600);
  await page.evaluate(() => {
    const s = window.templarQA.stateView();
    s.enemies = [TemplarCombat.spawn('merc', 658, 280, 1, 0, {gear:'cap', horde:true})];
  });
  await advance(page, 1);
  const target = (await state(page)).enemies[0];
  expect(target.x).toBeLessThanOrEqual(628);
  await page.keyboard.press('f');
  await advance(page, .12);
  expect((await state(page)).enemies[0].h).toBeLessThan(target.h);
  expect(errors).toEqual([]);
});
