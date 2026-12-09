const { test, expect } = require('@playwright/test');

// Alpha 0.58 · Vuelo entre ciudades (shoot'em up cenital entre una ciudad y la siguiente).

async function openGame(page, save, language = 'es') {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // La cinemática inicial bloquea el menú durante la carga; en las pruebas se omite.
  await page.route('**/assets/intro/**', route => route.fulfill({status: 404, body: ''}));
  const time = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime() + 1000));
  // Solo se siembra el guardado en la primera carga, para poder comprobarlo tras recargar.
  await page.addInitScript(([save, language]) => {
    if (sessionStorage.getItem('templar-flight-seeded')) return;
    sessionStorage.setItem('templar-flight-seeded', '1');
    localStorage.setItem('templar-save-v2', JSON.stringify(save));
    localStorage.setItem('templar.language', language);
  }, [save, language]);
  await page.goto('/?qa=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  return errors;
}

const advance = (page, seconds) => page.evaluate(dt => templarQA.advance(dt), seconds);
const flight = page => page.evaluate(() => templarQA.flight());
const qaState = page => page.evaluate(() => templarQA.state());
const qaProfile = page => page.evaluate(() => templarQA.profile());
const pending = (page, index) => page.evaluate(index => templarQA.flightPending(index), index);

async function openMission(page, city, slot) {
  await page.locator('#frontEnter').click();
  await page.locator('#frontCity').click();
  await page.locator('#frontCitySelect button').nth(city).click();
  await page.locator('#frontMissionSelect button').nth(slot).click();
}

// Bot sencillo: fuego continuo, barrido lateral, tonel periódico y Triple Cruz cuando está lista.
async function playFlight(page, maxSeconds = 200) {
  await page.keyboard.down('f');
  let direction = 'ArrowLeft';
  for (let t = 0; t < maxSeconds; t += .5) {
    if (t % 2 === 0) {
      await page.keyboard.up(direction);
      direction = direction === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(direction);
    }
    if (t % 1.5 === 0) await page.keyboard.press('Space');
    if (t % 3 === 0) await page.keyboard.press('5');
    await page.evaluate(() => templarQA.advance(.5, {render: false}));
    if ((await qaState(page)).phase !== 'flight') break;
  }
  await page.keyboard.up(direction);
  await page.keyboard.up('f');
  return page.evaluate(() => templarQA.lastFlight());
}

test('al completar Nueva York el vuelo a Ceuta queda pendiente y Continuar lo juega antes de la primera misión', async ({page}) => {
  const errors = await openGame(page, {bank: 100, unlocked: 4});
  expect(await pending(page, 1)).toBe(true);
  expect(await pending(page, 0)).toBe(false);
  expect(await pending(page, 2)).toBe(false);

  await page.locator('#frontEnter').click();
  await page.locator('#frontContinue').click();
  expect(await flight(page)).toMatchObject({phase: 'flight', from: 0, to: 1, after: 'mission'});
  await expect(page.locator('#sector')).toHaveText('Vuelo · Nueva York ➜ Ceuta');
  await expect(page.locator('[data-k="jump"]')).toHaveText('Esquivar', {useInnerText: true});
  await expect(page.locator('#intervention')).toContainText('Triple Cruz', {useInnerText: true});
  await expect(page.locator('#intervention')).toBeDisabled();
  await expect(page.locator('[data-k="up"]')).toBeVisible();
  await expect(page.locator('[data-k="down"]')).toBeVisible();
  for (const id of ['#shield', '#drone', '#air', '#blessing', '#shop', '#briefing', '#start']) {
    await expect(page.locator(id)).toBeHidden();
  }

  await page.evaluate(() => templarQA.skipFlight('done'));
  await advance(page, .1);
  const state = await qaState(page);
  const profile = await qaProfile(page);
  const last = await page.evaluate(() => templarQA.lastFlight());
  expect(last.outcome).toBe('arrived');
  // Desde la tienda de la primera misión, al aterrizar empieza directamente la misión.
  expect(state).toMatchObject({phase: 'travel', mission: 4});
  expect(profile.flights).toEqual({1: true});
  expect(profile.bank).toBe(100 + last.coins);
  expect(await pending(page, 1)).toBe(true);
  await expect(page.locator('[data-k="jump"]')).toHaveText('Saltar', {useInnerText: true});
  expect(errors).toEqual([]);
});

test('el vuelo sigue disponible aunque la ciudad siguiente tenga intentos o ya se haya volado', async ({page}) => {
  const checkpoint = {attempt: 'ceuta-uno', phase: 'travel', wave: 2, hp: 80, coins: 3, earned: 3, runSeed: 5, runTime: 20, defeated: 4, supportHealth: {}};
  const errors = await openGame(page, {bank: 100, unlocked: 4, checkpoints: {4: checkpoint}});
  expect(await pending(page, 1)).toBe(true);
  await page.locator('#frontEnter').click();
  await page.locator('#frontContinue').click();
  // Continuar retoma el intento guardado en Ceuta sin pasar por el vuelo.
  expect(await qaState(page)).toMatchObject({phase: 'travel', mission: 4, wave: 2});
  expect(await flight(page)).toBeNull();
  expect(errors).toEqual([]);

  const record = {clears: 1, medal: 'oro', health: 90, coins: 10, time: 1000};
  for (const save of [
    {unlocked: 4, records: {4: record}},
    {unlocked: 4, flights: {1: true}},
    {unlocked: 5},
    {unlocked: 30, complete: true},
  ]) {
    const other = await page.context().newPage();
    await openGame(other, {bank: 50, ...save});
    expect(await pending(other, 1), JSON.stringify(save)).toBe(true);
    await other.close();
  }
  // Solo se aceptan vuelos hacia ciudades ya desbloqueadas.
  const other = await page.context().newPage();
  await openGame(other, {bank: 50, unlocked: 7, flights: {1: true, 2: 'sí', 3: true, 0: true, x: true}});
  expect((await qaProfile(other)).flights).toEqual({1: true});
  expect(await pending(other, 2)).toBe(true);
});

test('el vuelo dura unos 150 s, se puede repetir y la llegada abre la tienda de la nueva ciudad con las monedas en el tesoro', async ({page}) => {
  test.setTimeout(120000);
  const errors = await openGame(page, {bank: 50, unlocked: 4});
  await openMission(page, 0, 2);
  await page.evaluate(() => {
    templarQA.setSeed(58);
    // Pantalla de victoria de la misión del jefe de Nueva York.
    templarQA.stateView().phase = 'victory';
    templarQA.advance(.1);
  });
  await expect(page.locator('#start')).toHaveText('Volar a Ceuta');
  await page.locator('#start').click();
  expect(await flight(page)).toMatchObject({phase: 'flight', from: 0, to: 1, after: 'shop'});

  const result = await playFlight(page);
  expect(result).toMatchObject({outcome: 'arrived', from: 0, to: 1});
  expect(result.time).toBeGreaterThan(140);
  expect(result.time).toBeLessThan(160);
  expect(result.coins).toBeGreaterThan(0);

  expect(await qaState(page)).toMatchObject({phase: 'shop', mission: 4});
  expect(await qaProfile(page)).toMatchObject({bank: 50 + result.coins, flights: {1: true}});
  await expect(page.locator('#start')).toHaveText('Iniciar misión');
  await expect(page.locator('#status')).toContainText('Llegada a Ceuta');
  await expect(page.locator('#briefing')).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true');
  expect((await qaProfile(page)).flights).toEqual({1: true});
  expect(await pending(page, 1)).toBe(true);
  await page.locator('#frontEnter').click();
  await page.locator('#frontContinue').click();
  expect(await qaState(page)).toMatchObject({phase: 'travel', mission: 4});
  expect(errors).toEqual([]);
});

test('una derrota en el vuelo se reintenta gratis y salir al menú deja el vuelo pendiente', async ({page}) => {
  const errors = await openGame(page, {bank: 20, unlocked: 4});
  await page.evaluate(() => templarQA.startFlight(0));
  await advance(page, 12);
  await page.evaluate(() => templarQA.skipFlight('down'));
  await advance(page, .1);
  expect((await qaState(page)).phase).toBe('flight-down');
  await expect(page.locator('#start')).toHaveText('Reintentar vuelo');
  await page.locator('#start').click();
  const retry = await flight(page);
  expect(retry).toMatchObject({phase: 'flight', attempts: 2});
  expect(retry.state.time).toBeLessThan(.1);
  expect((await qaProfile(page)).bank).toBe(20);

  await page.keyboard.press('Escape');
  await expect(page.locator('#pauseMenu')).toBeVisible();
  await page.locator('#return').click();
  await expect(page.locator('#frontMenu')).toBeVisible();
  expect(await pending(page, 1)).toBe(true);
  expect((await qaProfile(page)).flights).toEqual({});
  expect(errors).toEqual([]);
});

test('la ruta y el fondo distinguen mar y tierra según el trayecto', async ({page}) => {
  const errors = await openGame(page, {bank: 20, unlocked: 30});
  const routes = await page.evaluate(() => Array.from({length: 9}, (_, i) => TemplarFlightArt.route(i)));
  const types = route => [...new Set(route.segments.map(segment => segment.type))];
  expect(types(routes[0])).toEqual(['sea']);
  expect(types(routes[1])).toEqual(['sea']);
  for (const index of [3, 5, 6, 7]) expect(types(routes[index])).toEqual(['land']);
  for (const index of [2, 4, 8]) expect(types(routes[index]).sort()).toEqual(['land', 'sea']);
  expect(routes[2].segments.find(segment => segment.type === 'sea')).toMatchObject({start: .8, end: .9});
  expect(routes[0].kind).toBe('sea');
  expect(routes[3].kind).toBe('land');

  const colors = await page.evaluate(() => [0, 3].map(index => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const context = canvas.getContext('2d');
    TemplarFlightArt.drawBackground(context, {route: TemplarFlightArt.route(index), progress: .5, scroll: 300, clock: 3, reduced: false, boost: 0});
    const data = context.getImageData(0, 0, 640, 360).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
    return sum.map(value => value / (data.length / 4));
  }));
  const [sea, land] = colors;
  expect(sea[2]).toBeGreaterThan(sea[1]);
  expect(land[1]).toBeGreaterThan(land[2]);

  await page.evaluate(() => templarQA.startFlight(3));
  expect((await flight(page)).route.kind).toBe('land');
  await expect(page.locator('#sector')).toHaveText('Vuelo · Londres ➜ Birmingham');
  expect(errors).toEqual([]);
});

test('controles del vuelo: tonel con teclado y botón táctil, pausa y textos en inglés', async ({page}) => {
  const errors = await openGame(page, {bank: 20, unlocked: 4}, 'en');
  await page.evaluate(() => {
    // Se registran los efectos pedidos por el motor (los subtítulos se limitan por tiempo real y el reloj está pausado).
    window.flightCues = [];
    const play = TemplarAudio.play;
    TemplarAudio.play = event => { window.flightCues.push(event); return play.call(TemplarAudio, event); };
    templarQA.startFlight(0);
    templarQA.skipFlight('battle');
    templarQA.advance(.2);
  });
  await expect(page.locator('#sector')).toHaveText('Flight · Nueva York ➜ Ceuta');
  await expect(page.locator('[data-k="jump"]')).toHaveText('Dodge', {useInnerText: true});
  await expect(page.locator('#intervention')).toContainText('Triple Cross', {useInnerText: true});

  await page.keyboard.press('Space');
  await advance(page, .1);
  expect(await page.evaluate(() => window.flightCues)).toContain('flight-dodge');

  await advance(page, 1.3);
  await page.evaluate(() => { window.flightCues.length = 0; });
  const jump = page.locator('[data-k="jump"]');
  await jump.dispatchEvent('pointerdown', {pointerId: 5});
  await advance(page, .1);
  await jump.dispatchEvent('pointerup', {pointerId: 5});
  expect(await page.evaluate(() => window.flightCues)).toContain('flight-dodge');

  const before = (await flight(page)).state.time;
  await page.keyboard.press('Escape');
  await advance(page, 2);
  expect((await flight(page)).state.time).toBe(before);
  await expect(page.locator('#pauseMenu')).toBeVisible();
  await page.keyboard.press('Escape');
  await advance(page, 1);
  expect((await flight(page)).state.time).toBeGreaterThan(before);
  expect(await page.evaluate(() => TemplarAudio.flight.wanted)).toBe(true);
  expect(errors).toEqual([]);
});

test('las misiones terrestres y el menú principal siguen funcionando', async ({page}) => {
  const errors = await openGame(page, {bank: 200, unlocked: 1, mobile: 1, support: 2});
  await page.locator('#frontEnter').click();
  await page.locator('#frontContinue').click();
  expect((await qaState(page)).phase).toBe('travel');
  expect(await page.evaluate(() => TemplarAudio.flight.wanted)).toBe(false);
  await expect(page.locator('[data-k="jump"]')).toHaveText('Saltar', {useInnerText: true});
  await expect(page.locator('[data-k="up"]')).toBeHidden();
  await expect(page.locator('#shield')).toBeVisible();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('f');
  for (let i = 0; i < 8; i++) await advance(page, 1);
  await page.keyboard.up('f');
  await page.keyboard.up('ArrowRight');
  expect((await qaState(page)).world).toBeGreaterThan(100);
  await page.keyboard.press('Escape');
  await page.locator('#return').click();
  await expect(page.locator('#frontOptions')).toBeVisible();
  await page.locator('#frontCity').click();
  await expect(page.locator('#frontCitySelect button')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('tres derrotas bloquean el vuelo y la ciudad siguiente incluso tras recargar', async ({page}) => {
  await openGame(page,{bank:50,unlocked:4});
  await openMission(page,0,3);
  for(let i=1;i<=3;i++){
    expect(await flight(page)).toMatchObject({phase:'flight',attempts:i});
    await page.evaluate(()=>templarQA.skipFlight('down'));
    await advance(page,.1);
    expect((await qaProfile(page)).flightFailures[1]).toBe(i);
    if(i<3) await page.locator('#start').click();
  }
  await expect(page.locator('#start')).toHaveText('Repetir misión 3');
  expect(await pending(page,1)).toBe(false);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready','true');
  expect((await qaProfile(page)).flightFailures[1]).toBe(3);
  await page.locator('#frontEnter').click();
  await page.locator('#frontCity').click();
  await expect(page.locator('#frontCitySelect button').nth(1)).toBeDisabled();
  await page.locator('#frontCitySelect button').nth(0).click();
  await expect(page.locator('#frontMissionSelect button').nth(3)).toBeDisabled();
  await expect(page.locator('#frontMissionSelect button').nth(2)).toBeEnabled();
});
