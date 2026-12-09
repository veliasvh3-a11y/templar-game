'use strict';

// TEMPLAR · Vuelo entre ciudades (shoot'em up vertical tipo Galaga).
// Módulo autocontenido y determinista: no toca el DOM ni localStorage.
// Dibuja con window.TemplarFlightArt cuando existe; si falta una función de arte,
// usa formas simples para no romper.
window.TemplarFlight = (() => {
  const W = 640, H = 360;
  const DURATION = 150;
  const TAKEOFF = 5;
  const BOOST = 4.5;
  const ARRIVAL = 7;
  const WAVE_FIRST = 6;        // inicio de la oleada 1 (s)
  const WAVE_GAP = 16.5;       // separación entre oleadas
  const WAVE_WINDOW = 15.5;    // tras esto, los supervivientes se retiran
  const BAND_TOP = 230, BAND_BOTTOM = 340;
  const ROLL_TIME = 0.42, DODGE_COOLDOWN = 1.0, ROLL_PUSH = 300;
  const PLAYER_HP = 100, ESCORT_HP = 60;
  const ENEMY_HP_MULT = 1.33, ENEMY_DAMAGE_MULT = 1.25, SHIELD_HITS = 2;
  const CROSS_KILLS = 18;
  const TAU = Math.PI * 2;

  const FALLBACK_SIZES = {
    commander: { w: 40, h: 40, r: 11 }, escort: { w: 28, h: 30, r: 9 },
    erebus: { w: 26, h: 26, r: 10 }, cerbero: { w: 34, h: 34, r: 14 },
    basilisco: { w: 40, h: 36, r: 14 }, quimera: { w: 40, h: 36, r: 14 }, plaga: { w: 40, h: 36, r: 13 }
  };
  const FALLBACK_ROUTES = [
    [['sea', 0, 1]], [['sea', 0, 1]],
    [['land', 0, .8], ['sea', .8, .9], ['land', .9, 1]],
    [['land', 0, 1]],
    [['land', 0, .55], ['sea', .55, .68], ['land', .68, 1]],
    [['land', 0, 1]], [['land', 0, 1]], [['land', 0, 1]],
    [['land', 0, .45], ['sea', .45, .6], ['land', .6, 1]]
  ];

  // Tipos enemigos: vida, velocidad en trayectoria, valor en monedas, disparo.
  const TYPES = {
    erebus: { hp: 1, speed: 172, coin: .22, dragon: false, shot: 'needle', grid: [6.5, 11], gridChance: .6, dive: 1 },
    cerbero: { hp: 4, speed: 108, coin: 2, dragon: false, shot: 'missile', grid: [4.4, 6.6], gridChance: 1, dive: .25 },
    basilisco: { hp: 3, speed: 128, coin: 1.5, dragon: true, shot: 'fireball', grid: [3.8, 6], gridChance: 1, dive: .7 },
    quimera: { hp: 3, speed: 124, coin: 1.5, dragon: true, shot: 'orb', grid: [4.2, 6.4], gridChance: 1, dive: .6 },
    plaga: { hp: 2, speed: 142, coin: .6, dragon: true, shot: 'acid', grid: [4.4, 7], gridChance: .9, dive: .8 }
  };
  const SHOTS = {
    needle: { speed: 128, r: 3, dmg: 12 }, missile: { speed: 92, r: 4, dmg: 12 },
    fireball: { speed: 112, r: 5, dmg: 16 }, orb: { speed: 88, r: 5, dmg: 12 }, acid: { speed: 118, r: 4, dmg: 12 }
  };

  // Trayectorias de entrada (orientadas para el lado izquierdo; el derecho se refleja).
  // Curvas Bézier cúbicas encadenadas: p0, c1, c2, p1, c1, c2, p2...
  const K = 27.6; // 0.5523 * 50 (círculo con 4 cúbicas)
  const PATHS = {
    swoop: [-24, 100, 70, 96, 150, 150, 196, 196, 236, 236, 322, 230, 316, 178, 310, 132, 246, 122, 232, 156],
    top: [236, -24, 238, 60, 150, 100, 128, 158, 106, 214, 196, 232, 222, 190, 244, 154, 210, 124, 186, 138],
    spiral: [300, -24, 300, 40, 258, 92, 220, 110, 220 - K, 110, 170, 160 - K, 170, 160, 170, 160 + K, 220 - K, 210, 220, 210,
      220 + K, 210, 270, 160 + K, 270, 160, 270, 160 - K, 220 + K, 110, 220, 110],
    high: [-24, 36, 120, 28, 262, 130, 330, 166, 382, 192, 428, 152, 394, 118],
    fly: [-24, 70, 190, 56, 238, 250, 326, 236, 414, 222, 450, 84, 668, 58]
  };

  // Oleadas: [inicio relativo, trayectoria, lado, tipo, cantidad, fila, columnas?]
  const WAVES = [
    [[0, 'swoop', 'L', 'erebus', 4, 3], [0, 'swoop', 'R', 'erebus', 4, 3],
      [3, 'top', 'L', 'erebus', 4, 2], [3, 'top', 'R', 'erebus', 4, 2]],
    [[0, 'high', 'L', 'erebus', 4, 3], [0, 'high', 'R', 'erebus', 4, 3],
      [2.6, 'spiral', 'L', 'plaga', 2, 1], [2.6, 'spiral', 'R', 'plaga', 2, 1],
      [5.2, 'swoop', 'L', 'erebus', 3, 2], [5.2, 'swoop', 'R', 'erebus', 3, 2]],
    [[0, 'top', 'L', 'erebus', 4, 3], [0, 'top', 'R', 'erebus', 4, 3],
      [2.6, 'high', 'L', 'cerbero', 1, 1, [2]], [2.6, 'high', 'R', 'cerbero', 1, 1, [5]],
      [5.2, 'spiral', 'L', 'plaga', 3, 2], [5.2, 'spiral', 'R', 'plaga', 3, 2]],
    [[0, 'swoop', 'L', 'basilisco', 2, 0], [0, 'swoop', 'R', 'basilisco', 2, 0],
      [3, 'high', 'L', 'erebus', 4, 3], [3, 'high', 'R', 'erebus', 4, 3],
      [6, 'top', 'L', 'erebus', 3, 2], [6, 'top', 'R', 'erebus', 3, 2]],
    [[0, 'spiral', 'L', 'quimera', 2, 0], [0, 'spiral', 'R', 'quimera', 2, 0],
      [2.6, 'swoop', 'L', 'plaga', 3, 1], [2.6, 'swoop', 'R', 'plaga', 3, 1],
      [5.2, 'top', 'L', 'erebus', 4, 3], [5.2, 'top', 'R', 'erebus', 4, 3]],
    [[0, 'high', 'L', 'cerbero', 2, 1], [0, 'high', 'R', 'cerbero', 2, 1],
      [2.6, 'top', 'L', 'erebus', 4, 3], [2.6, 'top', 'R', 'erebus', 4, 3],
      [5.2, 'swoop', 'L', 'basilisco', 1, 0, [1]], [5.2, 'swoop', 'R', 'basilisco', 1, 0, [4]],
      [8, 'fly', 'L', 'erebus', 5]],
    [[0, 'spiral', 'L', 'plaga', 3, 1], [0, 'spiral', 'R', 'plaga', 3, 1],
      [2.6, 'high', 'L', 'erebus', 4, 3], [2.6, 'high', 'R', 'erebus', 4, 3],
      [5.2, 'top', 'L', 'quimera', 1, 0, [1]], [5.2, 'top', 'R', 'basilisco', 1, 0, [4]],
      [7.6, 'swoop', 'L', 'erebus', 4, 2], [7.6, 'swoop', 'R', 'erebus', 4, 2]],
    [[0, 'swoop', 'L', 'erebus', 4, 3], [0, 'swoop', 'R', 'erebus', 4, 3],
      [2.6, 'spiral', 'L', 'plaga', 2, 1, [1, 2]], [2.6, 'spiral', 'R', 'quimera', 2, 1, [5, 6]],
      [5.2, 'high', 'L', 'basilisco', 1, 0, [0]], [5.2, 'high', 'R', 'basilisco', 1, 0, [5]],
      [7.6, 'top', 'C', 'elite', 1, 0, [2.5]],
      [9.6, 'swoop', 'L', 'cerbero', 1, 2, [3]], [9.6, 'swoop', 'R', 'cerbero', 1, 2, [4]]]
  ];
  const WAVE_COUNT = WAVES.length;
  const BATTLE_END = WAVE_FIRST + (WAVE_COUNT - 1) * WAVE_GAP + WAVE_WINDOW;

  const CAP = { enemies: 48, bolts: 72, shots: 90, fx: 64, coins: 90, pups: 8, crosses: 6 };
  const COIN_TEXT = ['+0', '+1', '+2', '+3', '+4', '+5', '+6', '+7', '+8', '+9'];

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const art = () => window.TemplarFlightArt || null;

  function pool(n, make) {
    const list = new Array(n);
    for (let i = 0; i < n; i++) list[i] = make();
    return list;
  }
  function take(list) {
    for (let i = 0; i < list.length; i++) if (!list[i].on) { list[i].on = true; return list[i]; }
    return null;
  }

  function start(options = {}) {
    const from = Number.isInteger(options.from) ? options.from : 0;
    const cities = (window.TemplarWorld && window.TemplarWorld.cities) || [];
    const to = Number.isInteger(options.to) ? options.to : from + 1;
    const difficulty = clamp(Number(options.difficulty) || 0, 0, 1);
    const reduced = !!options.reduced;
    const seed = (Number(options.seed) || 0x7e3a1 + from * 7919) >>> 0;
    const rng = mulberry32(seed);
    const fxRng = mulberry32(seed ^ 0x5bd1e995);
    const textFn = typeof options.text === 'function' ? options.text : null;
    const soundFn = typeof options.onSound === 'function' ? options.onSound : null;

    const text = (key, fallback) => {
      if (!textFn) return fallback;
      try {
        const value = textFn(key, fallback);
        return typeof value === 'string' && value ? value : fallback;
      } catch (error) { return fallback; }
    };
    const sound = name => { if (soundFn) try { soundFn(name); } catch (error) { /* sin sonido */ } };
    const fromName = String(cities[from]?.name || 'Origen').toUpperCase();
    const toName = String(cities[to]?.name || 'Destino').toUpperCase();
    const withCity = (value, city) => value.includes('{city}') ? value.replace('{city}', city) : value + ' ' + city;
    const T = {
      title: text('flightTitle', 'TRAVESÍA'),
      route: fromName + '  ➜  ' + toName,
      arrival: withCity(text('arrival', 'LLEGADA A'), toName),
      wave: text('wave', 'OLEADA'),
      ready: text('ready', '¡LISTA!'),
      escortDown: text('escortDown', 'ESCOLTA ABATIDA'),
      down: text('down', 'TEMPLAR I DERRIBADO'),
      cross: text('flightCross', 'TRIPLE CRUZ'),
      hint: text('flightHint', '5 / VIEW'),
      dodge: text('flightDodge', 'ESQUIVA'),
      kills: text('flightKills', 'BAJAS'),
      commander: text('flightCommander', 'TEMPLAR I'),
      boost: text('flightBoost', '¡IMPULSO!'),
      revive: text('flightRevive', 'ESCOLTA DE VUELTA'),
      final: text('flightFinal', 'OLEADA FINAL')
    };

    try { if (art() && typeof art().prewarm === 'function') art().prewarm(from); } catch (error) { /* opcional */ }
    let routeInfo = null;
    try { routeInfo = art()?.route ? art().route(from) : null; } catch (error) { routeInfo = null; }
    if (!routeInfo || !Array.isArray(routeInfo.segments)) {
      const segs = (FALLBACK_ROUTES[from] || FALLBACK_ROUTES[3]).map(([type, s, e]) => ({ type, start: s, end: e }));
      routeInfo = { from, to, segments: segs, kind: segs.some(s => s.type === 'sea') ? 'sea' : 'land' };
    }

    const sizeOf = kind => {
      const sizes = art()?.sizes;
      const v = sizes && sizes[kind];
      return v && v.r > 0 ? v : FALLBACK_SIZES[kind];
    };

    // ---------------------------------------------------------------- estado
    const st = {
      phase: 'takeoff', time: 0, progress: 0, hp: PLAYER_HP, escortHp: ESCORT_HP, escortAlive: true,
      coins: 0, defeated: 0, crossCharge: 0, shield: 0, wave: 0, waves: WAVE_COUNT
    };
    let result = null;
    let clock = 0, phaseT = 0, scroll = 0, speed = 14, boost = 0;
    let progressAtBoost = 0;
    let hitStop = 0, shake = 0, flashA = 0, flashColor = '#ff4a3a';
    let soundHitCd = 0, soundShotCd = 0;
    let waveIndex = -1;
    let diveT = 2.5;
    let coinAcc = 0;
    let killsSincePowerup = 0;
    let dying = 0;
    let destinationT = 0;
    let lastWaveCleared = -1;

    const banner = { text: '', sub: '', t: 0, dur: 0, color: '#ffe3b0' };
    const notice = { text: '', t: 0, color: '#ffb59a' };
    function showBanner(textValue, sub, dur, color) {
      banner.text = textValue; banner.sub = sub || ''; banner.t = 0; banner.dur = dur; banner.color = color || '#ffe3b0';
    }
    function showNotice(textValue, color) { notice.text = textValue; notice.t = 2.2; notice.color = color || '#ffb59a'; }

    showBanner(T.title, T.route, 4.4, '#ffe3b0');

    const player = {
      x: 320, y: 420, vx: 0, vy: 0, hp: PLAYER_HP, inv: 0, roll: 0, rollDir: 1, dodgeCd: 0, fireCd: 0,
      gun: 0, triple: 0, shieldT: 0, flash: 0, alive: true, lastDir: 1, bank: 0
    };
    const escort = {
      x: 286, y: 440, hp: ESCORT_HP, alive: true, inv: 0, roll: 0, rollDir: -1, dodgeCd: 0, fireCd: 0,
      flash: 0, side: -1, hesitate: 0, bank: 0, px: 286
    };

    const enemies = pool(CAP.enemies, () => ({
      on: false, kind: 'erebus', hp: 1, maxHp: 1, x: 0, y: 0, px: 0, py: 0, ang: 0, bank: 0,
      state: 'wait', pb: new Float32Array(48), pn: 0, seg: 0, u: 0, sl: 1, speed: 100,
      row: 0, col: 0, wave: 0, fireT: 0, flash: 0, elite: false, scale: 1, r: 10,
      delay: 0, phase: 0, flyby: false, shotsLeft: 0, nextShotY: 0, bumpCd: 0, crossMask: 0, coin: 0, age: 0, retreatV: 0
    }));
    const bolts = pool(CAP.bolts, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, kind: 'bolt', dmg: 1, age: 0, angle: 0 }));
    const shots = pool(CAP.shots, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, kind: 'needle', dmg: 12, r: 3, age: 0, home: 0, accel: 0, angle: 0 }));
    const fx = pool(CAP.fx, () => ({ on: false, x: 0, y: 0, age: 0, dur: .5, size: 10, kind: 'spark', vx: 0, vy: 0, label: '' }));
    const coins = pool(CAP.coins, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0 }));
    const pups = pool(CAP.pups, () => ({ on: false, x: 0, y: 0, kind: 'triple', age: 0, sway: 0 }));
    const crosses = pool(CAP.crosses, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, id: 0 }));
    let crossSerial = 0;

    // cola de aparición de la oleada actual
    const queue = [];

    const hpMul = 1 + (difficulty > .55 ? .25 : 0);
    const fireMul = .78 + difficulty * .72;
    const shotSpeedMul = 1.10 + difficulty * .38;

    // ---------------------------------------------------------- trayectorias
    function segLen(e) {
      const b = e.seg * 6, p = e.pb;
      const ax = p[b], ay = p[b + 1], bx = p[b + 2], by = p[b + 3], cx = p[b + 4], cy = p[b + 5], dx = p[b + 6], dy = p[b + 7];
      const chord = Math.hypot(dx - ax, dy - ay);
      const net = Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by) + Math.hypot(dx - cx, dy - cy);
      e.sl = Math.max(1, (chord + net) / 2);
    }
    function setPath(e, src, mirror, ox, oy) {
      const n = Math.min(src.length, e.pb.length);
      for (let i = 0; i < n; i += 2) {
        e.pb[i] = (mirror ? W - src[i] : src[i]) + ox;
        e.pb[i + 1] = src[i + 1] + oy;
      }
      e.pn = n / 2; e.seg = 0; e.u = 0;
      segLen(e);
    }
    // avanza por la curva; devuelve true al terminar
    function followPath(e, dt) {
      const segs = (e.pn - 1) / 3;
      e.u += e.speed * dt / e.sl;
      while (e.u >= 1) {
        const old = e.sl;
        e.u -= 1; e.seg++;
        if (e.seg >= segs) {
          const b = (segs - 1) * 6 + 6;
          e.x = e.pb[b]; e.y = e.pb[b + 1];
          return true;
        }
        segLen(e);
        e.u *= old / e.sl;
      }
      const b = e.seg * 6, p = e.pb, t = e.u, m = 1 - t;
      const a0 = m * m * m, a1 = 3 * m * m * t, a2 = 3 * m * t * t, a3 = t * t * t;
      e.x = a0 * p[b] + a1 * p[b + 2] + a2 * p[b + 4] + a3 * p[b + 6];
      e.y = a0 * p[b + 1] + a1 * p[b + 3] + a2 * p[b + 5] + a3 * p[b + 7];
      return false;
    }
    let formX = 320, breath = 1;
    function slotX(row, col) {
      const cols = row === 0 ? 6 : 8, sp = row === 0 ? 46 : 32;
      return formX + (col - (cols - 1) / 2) * sp * breath;
    }
    function slotY(row) { return 58 + row * 24 * (1 + (breath - 1) * .6); }

    // -------------------------------------------------------------- oleadas
    function startWave(index) {
      waveIndex = index;
      st.wave = index + 1;
      const used = {};
      const base = WAVE_FIRST + index * WAVE_GAP;
      for (const squad of WAVES[index]) {
        const [at, path, side, kindName, count, row = 0, cols] = squad;
        const flyby = path === 'fly';
        let order;
        if (cols) order = cols;
        else {
          const width = row === 0 ? 6 : 8, half = width / 2;
          order = [];
          if (side === 'L') for (let c = half - 1; c >= 0; c--) order.push(c);
          else if (side === 'R') for (let c = half; c < width; c++) order.push(c);
          else for (let c = 0; c < half; c++) order.push(half - 1 - c, half + c);
        }
        for (let i = 0; i < count; i++) {
          let r = row, c = order[i % order.length];
          if (!flyby && !cols) {
            const key = r * 16 + c;
            if (used[key]) { r = Math.min(4, r + 1); c = order[i % order.length]; }
            used[r * 16 + c] = true;
          }
          queue.push({
            t: base + at + i * (flyby ? .16 : .2), path, side, kind: kindName, row: r, col: c,
            flyby, wave: index, mirrorAlt: side === 'C' ? (i % 2 === 1) : side === 'R'
          });
        }
      }
      queue.sort((a, b) => a.t - b.t);
      diveT = 3.4 + rng() * 1.2;
      showBanner(T.wave + ' ' + (index + 1) + ' / ' + WAVE_COUNT, index === WAVE_COUNT - 1 ? T.final : '', 1.8,
        index === WAVE_COUNT - 1 ? '#ffb27a' : '#ffe3b0');
      sound('flight-wave');
    }

    function spawn(item) {
      const e = take(enemies);
      if (!e) return;
      const elite = item.kind === 'elite';
      const kind = elite ? 'cerbero' : item.kind;
      const type = TYPES[kind];
      e.kind = kind; e.elite = elite; e.scale = elite ? 1.4 : 1;
      e.maxHp = e.hp = (elite ? Math.round(14 + difficulty * 8) : Math.round(type.hp * (kind === 'cerbero' ? hpMul : 1))) * ENEMY_HP_MULT;
      e.r = sizeOf(kind).r * e.scale;
      e.row = item.row; e.col = item.col; e.wave = item.wave; e.flyby = item.flyby;
      e.speed = (item.flyby ? 210 : type.speed) * (elite ? .8 : 1);
      e.state = 'enter'; e.phase = rng(); e.flash = 0; e.bumpCd = 0; e.crossMask = 0; e.age = 0; e.ang = 0; e.bank = 0;
      e.coin = elite ? 5 : item.flyby ? .3 : type.coin;
      e.fireT = lerp(type.grid[0], type.grid[1], rng()) / fireMul * .6;
      // algunos disparan durante la entrada (más a mayor dificultad)
      e.shotsLeft = rng() < (.20 + difficulty * .43) * (item.wave === 0 ? .5 : 1) ? 1 : 0;
      e.nextShotY = 105 + rng() * 70;
      setPath(e, PATHS[item.path], item.mirrorAlt, 0, 0);
      e.x = e.px = e.pb[0]; e.y = e.py = e.pb[1];
    }

    function aliveEnemies() {
      let n = 0;
      for (const e of enemies) if (e.on) n++;
      return n;
    }
    function waveAlive(index) {
      for (const e of enemies) if (e.on && e.wave === index && e.state !== 'retreat') return true;
      for (const q of queue) if (q.wave === index) return true;
      return false;
    }

    function updateWaves() {
      const next = waveIndex + 1;
      if (next < WAVE_COUNT && st.time >= WAVE_FIRST + next * WAVE_GAP) startWave(next);
      while (queue.length && queue[0].t <= st.time) spawn(queue.shift());
      // retirada al final de la ventana de cada oleada
      for (const e of enemies) {
        if (!e.on || e.state === 'retreat' || e.flyby) continue;
        if (st.time >= WAVE_FIRST + e.wave * WAVE_GAP + WAVE_WINDOW) {
          e.state = 'retreat'; e.retreatV = 40;
        }
      }
      // emboscada de relleno si se limpia una oleada pronto
      if (waveIndex >= 0 && waveIndex < WAVE_COUNT - 1 && lastWaveCleared < waveIndex && !waveAlive(waveIndex)) {
        lastWaveCleared = waveIndex;
        const left = WAVE_FIRST + waveIndex * WAVE_GAP + WAVE_WINDOW - st.time;
        if (left > 4.5) {
          const side = rng() < .5 ? 'L' : 'R';
          for (let i = 0; i < 6; i++) {
            queue.push({ t: st.time + 1.2 + i * .16, path: 'fly', side, kind: 'erebus', row: 0, col: 0, flyby: true,
              wave: waveIndex, mirrorAlt: side === 'R' });
          }
          if (left > 9) {
            const other = side === 'L' ? 'R' : 'L';
            for (let i = 0; i < 6; i++) {
              queue.push({ t: st.time + 4.4 + i * .16, path: 'fly', side: other, kind: 'erebus', row: 0, col: 0, flyby: true,
                wave: waveIndex, mirrorAlt: other === 'R' });
            }
          }
          queue.sort((a, b) => a.t - b.t);
        }
      }
    }

    // --------------------------------------------------------------- disparo
    function enemyFire(e, burst) {
      const type = TYPES[e.kind];
      const spec = SHOTS[type.shot];
      let tx = player.x, ty = player.y;
      if (escort.alive && (rng() < .3 || !player.alive)) { tx = escort.x; ty = escort.y; }
      const ox = e.x, oy = e.y + e.r * .6;
      const base = Math.atan2(ty - oy, tx - ox);
      const sp = spec.speed * shotSpeedMul;
      if (type.shot === 'missile') {
        const n = e.elite ? 5 : 3, spread = e.elite ? .22 : .26;
        const dir = e.elite ? base : Math.PI / 2 * .5 + base * .5;
        for (let i = 0; i < n; i++) addShot(ox, oy, dir + (i - (n - 1) / 2) * spread, sp, 'missile', spec);
      } else if (type.shot === 'acid') {
        for (let i = 0; i < 3; i++) addShot(ox, oy, base + (i - 1) * .17, sp * (1 - i * .04), 'acid', spec);
      } else {
        addShot(ox, oy, base + (burst ? (rng() - .5) * .2 : 0), sp, type.shot, spec);
      }
    }
    function addShot(x, y, angle, sp, kind, spec) {
      const s = take(shots);
      if (!s) return;
      s.x = x; s.y = y; s.vx = Math.cos(angle) * sp; s.vy = Math.sin(angle) * sp;
      s.kind = kind; s.dmg = spec.dmg; s.r = spec.r; s.age = 0; s.angle = angle;
      s.home = kind === 'orb' ? 1.5 : 0; s.accel = kind === 'missile' ? 40 : 0;
    }

    function fireBolt(x, y, angle, kind) {
      const b = take(bolts);
      if (!b) return;
      b.x = x; b.y = y; b.vx = Math.sin(angle) * 420; b.vy = -Math.cos(angle) * 420;
      b.kind = kind; b.dmg = 1; b.age = 0; b.angle = Math.atan2(b.vy, b.vx);
    }

    // ----------------------------------------------------------------- efectos
    function addFx(x, y, kind, size, dur) {
      if (reduced && kind === 'spark' && fxRng() < .5) return null;
      const f = take(fx);
      if (!f) return null;
      f.x = x; f.y = y; f.kind = kind; f.size = size; f.dur = dur; f.age = 0; f.vx = 0; f.vy = 0; f.label = '';
      return f;
    }
    function addShake(v) { if (!reduced) shake = Math.max(shake, v); }
    function addFlash(a, color) { flashA = Math.max(flashA, reduced ? a * .3 : a); flashColor = color; }

    function dropCoins(e) {
      coinAcc += e.coin;
      let n = Math.floor(coinAcc);
      coinAcc -= n;
      if (n > 0 && n < COIN_TEXT.length && n >= 2) {
        const f = addFx(e.x, e.y - 8, 'text', 0, .9);
        if (f) { f.label = COIN_TEXT[n]; f.vy = -18; }
      }
      for (; n > 0; n--) {
        const c = take(coins);
        if (!c) { st.coins++; continue; }
        c.x = e.x; c.y = e.y; c.vx = (fxRng() - .5) * 110; c.vy = -30 - fxRng() * 50; c.age = 0;
      }
    }
    function dropPowerup(e) {
      killsSincePowerup++;
      const chance = e.elite ? 1 : .08;
      if (rng() >= chance && killsSincePowerup < 18) return;
      const p = take(pups);
      if (!p) return;
      killsSincePowerup = 0;
      const roll = rng();
      let kind = roll < .34 ? 'triple' : roll < .58 ? 'shield' : roll < .84 ? 'life' : 'lance';
      if (kind === 'life' && player.hp > 85 && escort.alive) kind = 'shield';
      if ((player.hp < 45 || !escort.alive) && rng() < .5) kind = 'life';
      if (e.elite) kind = 'life';
      p.kind = kind; p.x = clamp(e.x, 20, W - 20); p.y = e.y; p.age = 0; p.sway = rng() * TAU;
    }

    function killEnemy(e, byCross) {
      const type = TYPES[e.kind];
      e.on = false;
      st.defeated++;
      const big = type.dragon || e.kind === 'cerbero';
      addFx(e.x, e.y, type.dragon ? 'dragon' : 'blast', e.r * 2.2 * (e.elite ? 1.6 : 1), type.dragon ? .9 : .75);
      if (e.elite) {
        addFx(e.x - 14, e.y - 8, 'blast', 26, .8);
        addFx(e.x + 12, e.y + 6, 'blast', 22, .9);
      }
      sound(type.dragon ? 'flight-dragon' : 'flight-explode');
      if (big) { hitStop = Math.max(hitStop, e.elite ? .16 : .06); addShake(e.elite ? 5 : 2); }
      if (e.elite) addFlash(.35, '#ffd27a');
      const gain = (e.elite ? 3 : 1) / CROSS_KILLS * (byCross ? .45 : 1);
      st.crossCharge = Math.min(1, st.crossCharge + gain);
      dropCoins(e);
      dropPowerup(e);
    }

    function hitEnemy(e, dmg, x, y, byCross) {
      e.hp -= dmg;
      e.flash = 1;
      if (e.hp <= 0) { killEnemy(e, byCross); return true; }
      addFx(x, y, 'spark', 8, .25);
      if (soundHitCd <= 0) { sound('flight-hit'); soundHitCd = .06; }
      return false;
    }

    const stats = { taken: {} };
    function damagePlayer(dmg, source) {
      if (!player.alive || player.inv > 0 || player.roll > 0 || dying > 0) return false;
      stats.taken[source || '?'] = (stats.taken[source || '?'] || 0) + 1;
      if (st.shield > 0) {
        st.shield--;
        if (st.shield <= 0) player.shieldT = 0;
        player.inv = .3;
        addFx(player.x, player.y - 6, 'spark', 14, .35);
        sound('flight-hit');
        return true;
      }
      player.hp = Math.max(0, player.hp - Math.round(dmg * ENEMY_DAMAGE_MULT));
      player.inv = .8; player.flash = 1;
      hitStop = Math.max(hitStop, .08);
      addShake(3.5); addFlash(.28, '#ff3a2e');
      sound('flight-damage');
      addFx(player.x, player.y, 'spark', 14, .35);
      if (player.hp <= 0) {
        player.alive = false;
        dying = 2;
        addFx(player.x, player.y, 'blast', 46, 1.1);
        addFx(player.x - 10, player.y + 8, 'blast', 28, .9);
        addShake(6); addFlash(.45, '#ff6a3a');
        sound('flight-explode');
        sound('flight-down');
        showBanner(T.down, '', 3, '#ff9b84');
      }
      return true;
    }
    function damageEscort(dmg) {
      if (!escort.alive || escort.inv > 0 || escort.roll > 0) return false;
      escort.hp = Math.max(0, escort.hp - Math.round(dmg * ENEMY_DAMAGE_MULT));
      escort.inv = .6; escort.flash = 1;
      addFx(escort.x, escort.y, 'spark', 10, .3);
      sound('flight-damage');
      if (escort.hp <= 0) {
        escort.alive = false;
        addFx(escort.x, escort.y, 'blast', 34, .9);
        addShake(3);
        sound('flight-explode');
        showNotice(T.escortDown, '#ff9b84');
      }
      return true;
    }

    // ------------------------------------------------------------- jugador
    function updatePlayer(dt, input, control) {
      const p = player;
      p.inv = Math.max(0, p.inv - dt); p.flash = Math.max(0, p.flash - dt * 5);
      p.dodgeCd = Math.max(0, p.dodgeCd - dt); p.fireCd -= dt;
      p.triple = Math.max(0, p.triple - dt);
      if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) st.shield = 0; }
      if (!p.alive) return;
      let ax = 0, ay = 0;
      if (control) {
        ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      }
      if (ax) p.lastDir = ax;
      const k = Math.min(1, dt * 14);
      p.vx += (ax * 168 - p.vx) * k;
      p.vy += (ay * 132 - p.vy) * k;
      let rollVx = 0;
      if (p.roll > 0) {
        p.roll = Math.max(0, p.roll - dt);
        rollVx = p.rollDir * ROLL_PUSH * (p.roll / ROLL_TIME);
      }
      p.x = clamp(p.x + (p.vx + rollVx) * dt, 18, W - 18);
      p.y = clamp(p.y + p.vy * dt, BAND_TOP, BAND_BOTTOM);
      p.bank += (clamp((p.vx + rollVx * .3) / 168, -1, 1) - p.bank) * Math.min(1, dt * 10);
      if (control && input.dodge && p.dodgeCd <= 0) {
        p.roll = ROLL_TIME; p.dodgeCd = DODGE_COOLDOWN;
        p.rollDir = ax || p.lastDir;
        if ((p.x < 50 && p.rollDir < 0) || (p.x > W - 50 && p.rollDir > 0)) p.rollDir = -p.rollDir;
        sound('flight-dodge');
      }
    }
    function playerShooting(dt, input) {
      const p = player;
      if (!p.alive || !(input.fire || input.firePressed)) return false;
      if (input.firePressed && p.fireCd > .06) p.fireCd = .06;
      if (p.fireCd > 0) return true;
      p.fireCd = .125;
      if (p.triple > 0) {
        fireBolt(p.x, p.y - 16, 0, 'bolt');
        fireBolt(p.x - 6, p.y - 12, -.2, 'triple');
        fireBolt(p.x + 6, p.y - 12, .2, 'triple');
      } else {
        p.gun = 1 - p.gun;
        fireBolt(p.x + (p.gun ? 6 : -6), p.y - 15, 0, 'bolt');
      }
      if (soundShotCd <= 0) { sound('flight-shot'); soundShotCd = .11; }
      return true;
    }
    function launchCross() {
      const p = player;
      st.crossCharge = 0;
      crossSerial = (crossSerial + 1) % 30;
      for (let i = -1; i <= 1; i++) {
        const c = take(crosses);
        if (!c) break;
        const a = i * .3;
        c.x = p.x + i * 14; c.y = p.y - 18 + Math.abs(i) * 6; c.vx = Math.sin(a) * 250; c.vy = -Math.cos(a) * 250; c.age = 0;
        c.id = 1 << ((crossSerial + i + 1) % 30);
      }
      hitStop = Math.max(hitStop, .1);
      addShake(4); addFlash(.4, '#ffe08a');
      sound('flight-cross');
    }

    // --------------------------------------------------------------- escolta
    function updateEscort(dt, wantFire, control) {
      const e = escort;
      e.inv = Math.max(0, e.inv - dt); e.flash = Math.max(0, e.flash - dt * 5);
      e.dodgeCd = Math.max(0, e.dodgeCd - dt); e.fireCd -= dt; e.hesitate = Math.max(0, e.hesitate - dt);
      if (!e.alive) return;
      const p = player;
      let tx = p.x + e.side * 44, ty = clamp(p.y + 14, BAND_TOP + 6, BAND_BOTTOM + 8);
      if (tx < 24 || tx > W - 24) { e.side = -e.side; tx = p.x + e.side * 44; }
      if (!p.alive) { tx = e.x; ty = e.y; }
      if (!control) { tx = p.x + e.side * 34; ty = p.y + 16; }
      const k = Math.min(1, dt * 5.5);
      const ox = e.x;
      let rollVx = 0;
      if (e.roll > 0) {
        e.roll = Math.max(0, e.roll - dt);
        rollVx = e.rollDir * ROLL_PUSH * .9 * (e.roll / ROLL_TIME);
      }
      e.x = clamp(e.x + (tx - e.x) * k + rollVx * dt, 16, W - 16);
      e.y += (ty - e.y) * k;
      e.bank += (clamp((e.x - ox) / Math.max(dt, 1e-4) / 150, -1, 1) - e.bank) * Math.min(1, dt * 8);
      if (!control) return;
      // esquiva automática
      if (e.dodgeCd <= 0 && e.hesitate <= 0) {
        let threat = 0;
        for (const s of shots) {
          if (!s.on || s.vy <= 0) continue;
          const dy = e.y - s.y, dx = s.x - e.x;
          if (dy > -4 && dy < 40 && dx > -15 && dx < 15) { threat = dx > 0 ? -1 : 1; break; }
        }
        if (!threat) {
          for (const en of enemies) {
            if (!en.on || en.state !== 'dive') continue;
            const dy = e.y - en.y, dx = en.x - e.x;
            if (dy > -6 && dy < 44 && dx > -22 && dx < 22) { threat = dx > 0 ? -1 : 1; break; }
          }
        }
        if (threat) {
          if (rng() < .8) {
            e.roll = ROLL_TIME; e.dodgeCd = 1.25;
            e.rollDir = (e.x < 50 && threat < 0) || (e.x > W - 50 && threat > 0) ? -threat : threat;
            sound('flight-dodge');
          } else e.hesitate = .3;
        }
      }
      // disparo
      let above = false;
      if (!wantFire) {
        for (const en of enemies) {
          if (en.on && en.y < e.y && en.y > 0 && Math.abs(en.x - e.x) < 20) { above = true; break; }
        }
      }
      if ((wantFire || above) && e.fireCd <= 0) {
        e.fireCd = wantFire ? .19 : .26;
        fireBolt(e.x, e.y - 13, 0, 'bolt');
        if (player.triple > 0) { fireBolt(e.x - 4, e.y - 10, -.16, 'triple'); fireBolt(e.x + 4, e.y - 10, .16, 'triple'); }
      }
    }
    function reviveEscort() {
      escort.alive = true; escort.hp = ESCORT_HP; escort.inv = 1.6; escort.roll = 0;
      escort.side = player.x > W / 2 ? -1 : 1;
      escort.x = clamp(player.x + escort.side * 38, 20, W - 20); escort.y = H + 30;
      showNotice(T.revive, '#bfe8ff');
    }

    // --------------------------------------------------------------- enemigos
    function pickDiver() {
      let maxDivers = 1 + Math.round(1 + difficulty * 2), divers = 0, count = 0;
      for (const e of enemies) {
        if (!e.on) continue;
        if (e.state === 'dive') divers++;
        else if (e.state === 'grid' && !e.elite) count++;
      }
      if (divers >= maxDivers || count === 0) return;
      // elección ponderada por tipo
      let total = 0;
      for (const e of enemies) if (e.on && e.state === 'grid' && !e.elite) total += TYPES[e.kind].dive;
      let pick = rng() * total;
      for (const e of enemies) {
        if (!e.on || e.state !== 'grid' || e.elite) continue;
        pick -= TYPES[e.kind].dive;
        if (pick <= 0) { startDive(e); break; }
      }
    }
    function startDive(e) {
      const s = e.x < W / 2 ? -1 : 1;
      const tx = clamp(player.alive ? player.x + (rng() - .5) * 60 : W / 2, 40, W - 40);
      const x = e.x, y = e.y;
      const p = e.pb;
      const pts = [
        x, y, x + s * 26, y - 34, x + s * 64, y - 14, x + s * 56, y + 30,
        x + s * 46, y + 86, tx + s * 30, 170, tx, 240,
        tx - s * 24, 300, tx - s * 50, 350, tx - s * 70, H + 40
      ];
      for (let i = 0; i < pts.length; i++) p[i] = pts[i];
      e.pn = pts.length / 2; e.seg = 0; e.u = 0; segLen(e);
      e.state = 'dive';
      const type = TYPES[e.kind];
      e.speed = (e.kind === 'erebus' ? 168 : e.kind === 'cerbero' ? 96 : 128) * (1 + difficulty * .18);
      e.shotsLeft = e.kind === 'erebus' ? (difficulty > .5 ? 2 : 1) + (rng() < .5 ? 1 : 0) : type.dragon ? 2 : 1;
      e.nextShotY = y + 50 + rng() * 30;
    }

    function updateEnemies(dt) {
      const t = st.time;
      formX = 320 + Math.sin(t * .42) * 46;
      breath = 1 + .06 * Math.sin(t * 1.5);
      for (const e of enemies) {
        if (!e.on) continue;
        e.age += dt;
        e.px = e.x; e.py = e.y;
        e.flash = Math.max(0, e.flash - dt * 6);
        e.bumpCd = Math.max(0, e.bumpCd - dt);
        const type = TYPES[e.kind];
        if (e.state === 'enter') {
          if (e.shotsLeft > 0 && e.y >= e.nextShotY && e.x > 10 && e.x < W - 10) {
            e.shotsLeft = 0;
            if (player.alive && !dying) enemyFire(e, true);
          }
          if (followPath(e, dt)) {
            if (e.flyby) { e.on = false; continue; }
            e.state = 'join';
          }
        } else if (e.state === 'join') {
          const sx = e.elite ? formX + Math.sin(t * .9) * 60 : slotX(e.row, e.col);
          const sy = e.elite ? 46 : slotY(e.row);
          const dx = sx - e.x, dy = sy - e.y, d = Math.hypot(dx, dy);
          const v = Math.min(d, 190 * dt);
          if (d < 1.5) e.state = 'grid';
          else { e.x += dx / d * v; e.y += dy / d * v; }
        } else if (e.state === 'grid') {
          if (e.elite) {
            e.x = formX + Math.sin(t * .9) * 60;
            e.y = 46 + Math.sin(t * 1.7) * 4;
          } else {
            e.x = slotX(e.row, e.col); e.y = slotY(e.row);
          }
          e.fireT -= dt;
          if (e.fireT <= 0) {
            e.fireT = lerp(type.grid[0], type.grid[1], rng()) / fireMul * (e.elite ? .45 : 1);
            if (player.alive && rng() < type.gridChance) enemyFire(e, false);
          }
        } else if (e.state === 'dive') {
          if (e.shotsLeft > 0 && e.y >= e.nextShotY && e.y < 250) {
            e.shotsLeft--; e.nextShotY = e.y + 42;
            if (player.alive) enemyFire(e, true);
          }
          if (followPath(e, dt)) {
            // reaparece arriba y vuelve a su puesto
            e.x = slotX(e.row, e.col); e.y = -30; e.px = e.x; e.py = e.y - 1;
            e.state = 'join';
          }
        } else if (e.state === 'retreat') {
          e.retreatV = Math.min(330, e.retreatV + 420 * dt);
          e.y -= e.retreatV * dt;
          if (e.y < -50) { e.on = false; continue; }
        }
        // orientación según la velocidad
        const vx = (e.x - e.px) / Math.max(dt, 1e-4), vy = (e.y - e.py) / Math.max(dt, 1e-4);
        let target = 0;
        if ((e.state === 'enter' || e.state === 'dive' || e.state === 'join') && vx * vx + vy * vy > 400) target = Math.atan2(-vx, vy);
        if (e.state === 'retreat') target = 0;
        let diff = target - e.ang;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        e.ang += diff * Math.min(1, dt * 9);
        e.bank += (clamp(vx / 140, -1, 1) - e.bank) * Math.min(1, dt * 6);
      }
      if (st.phase === 'battle' && !dying) {
        diveT -= dt;
        if (diveT <= 0) {
          diveT = lerp(2.05, 1.2, difficulty) * (1 - waveIndex * .025) * (.75 + rng() * .5);
          pickDiver();
          if (difficulty > .3 && rng() < .2 + difficulty * .2) pickDiver();
        }
      }
    }

    // ---------------------------------------------------------- proyectiles
    function updateBolts(dt) {
      for (const b of bolts) {
        if (!b.on) continue;
        b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y < -16 || b.x < -16 || b.x > W + 16) { b.on = false; continue; }
        for (const e of enemies) {
          if (!e.on || e.y < -8 || e.state === 'retreat' && e.y < 10) continue;
          const dx = e.x - b.x, dy = e.y - b.y, rr = e.r + 3;
          if (dx * dx + dy * dy < rr * rr) {
            hitEnemy(e, b.dmg, b.x, b.y - 2, false);
            b.on = false;
            break;
          }
        }
      }
      for (const c of crosses) {
        if (!c.on) continue;
        c.age += dt; c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.y < -30 || c.x < -30 || c.x > W + 30) { c.on = false; continue; }
        for (const e of enemies) {
          if (!e.on || (e.crossMask & c.id)) continue;
          const dx = e.x - c.x, dy = e.y - c.y, rr = e.r + 13;
          if (dx * dx + dy * dy < rr * rr) {
            e.crossMask |= c.id;
            hitEnemy(e, 6, e.x, e.y, true);
          }
        }
        for (const s of shots) {
          if (!s.on) continue;
          const dx = s.x - c.x, dy = s.y - c.y;
          if (dx * dx + dy * dy < 22 * 22) { s.on = false; addFx(s.x, s.y, 'spark', 6, .2); }
        }
      }
    }
    function updateShots(dt) {
      for (const s of shots) {
        if (!s.on) continue;
        s.age += dt;
        if (s.home > 0) {
          s.home -= dt;
          const tx = player.alive ? player.x : escort.x, ty = player.alive ? player.y : escort.y;
          const want = Math.atan2(ty - s.y, tx - s.x);
          const cur = Math.atan2(s.vy, s.vx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= TAU;
          while (diff < -Math.PI) diff += TAU;
          const turn = clamp(diff, -1.1 * dt, 1.1 * dt);
          const sp = Math.hypot(s.vx, s.vy);
          s.vx = Math.cos(cur + turn) * sp; s.vy = Math.sin(cur + turn) * sp;
        }
        if (s.accel) {
          const sp = Math.hypot(s.vx, s.vy), n = (sp + s.accel * dt) / sp;
          s.vx *= n; s.vy *= n;
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.angle = Math.atan2(s.vy, s.vx);
        if (s.y > H + 16 || s.y < -20 || s.x < -16 || s.x > W + 16) { s.on = false; continue; }
        if (player.alive) {
          const rr = sizeOf('commander').r * .7 + s.r;
          const dx = s.x - player.x, dy = s.y - player.y;
          if (dx * dx + dy * dy < rr * rr && damagePlayer(s.dmg, s.kind)) { s.on = false; continue; }
        }
        if (escort.alive) {
          const rr = sizeOf('escort').r * .75 + s.r;
          const dx = s.x - escort.x, dy = s.y - escort.y;
          if (dx * dx + dy * dy < rr * rr && damageEscort(s.dmg)) { s.on = false; continue; }
        }
      }
    }
    function bodyCollisions() {
      const rc = sizeOf('commander').r, re = sizeOf('escort').r;
      for (const e of enemies) {
        if (!e.on || e.bumpCd > 0 || e.y < 150) continue;
        if (player.alive) {
          const dx = e.x - player.x, dy = e.y - player.y, rr = e.r * .75 + rc * .8;
          if (dx * dx + dy * dy < rr * rr && damagePlayer(25, 'body')) {
            e.bumpCd = .8;
            if (hitEnemy(e, 3, e.x, e.y, false)) continue;
          }
        }
        if (escort.alive && e.on) {
          const dx = e.x - escort.x, dy = e.y - escort.y, rr = e.r * .75 + re * .8;
          if (dx * dx + dy * dy < rr * rr && damageEscort(25)) {
            e.bumpCd = .8;
            hitEnemy(e, 3, e.x, e.y, false);
          }
        }
      }
    }

    // --------------------------------------------------------- recogibles
    function updatePickups(dt, magnet) {
      for (const c of coins) {
        if (!c.on) continue;
        c.age += dt;
        let tx = player.x, ty = player.y;
        if (!player.alive && escort.alive) { tx = escort.x; ty = escort.y; }
        else if (escort.alive && player.alive) {
          const dp = Math.abs(c.x - player.x) + Math.abs(c.y - player.y);
          const de = Math.abs(c.x - escort.x) + Math.abs(c.y - escort.y);
          if (de < dp) { tx = escort.x; ty = escort.y; }
        }
        const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy) || 1;
        if ((magnet || c.age > .9 || d < 70) && (player.alive || escort.alive)) {
          const pull = Math.min(520, 120 + c.age * 260);
          c.vx += (dx / d * pull - c.vx) * Math.min(1, dt * 6);
          c.vy += (dy / d * pull - c.vy) * Math.min(1, dt * 6);
        } else {
          c.vx *= Math.max(0, 1 - dt * 2.5);
          c.vy += 90 * dt;
        }
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (d < 12) { c.on = false; st.coins++; }
        else if (c.y > H + 20) c.on = false;
      }
      for (const p of pups) {
        if (!p.on) continue;
        p.age += dt;
        p.y += 38 * dt;
        p.x += Math.sin(p.sway + p.age * 2.4) * 22 * dt;
        if (p.y > H + 16) { p.on = false; continue; }
        let got = false;
        if (player.alive) {
          const dx = p.x - player.x, dy = p.y - player.y;
          got = dx * dx + dy * dy < 22 * 22;
        }
        if (!got && escort.alive) {
          const dx = p.x - escort.x, dy = p.y - escort.y;
          got = dx * dx + dy * dy < 18 * 18;
        }
        if (got) { p.on = false; applyPowerup(p.kind, p.x, p.y); }
      }
    }
    function applyPowerup(kind, x, y) {
      sound('flight-powerup');
      const f = addFx(x, y, 'spark', 16, .35);
      if (f) f.kind = 'spark';
      if (kind === 'triple') player.triple = 10;
      else if (kind === 'shield') { st.shield = SHIELD_HITS; player.shieldT = 8; }
      else if (kind === 'life') {
        if (!escort.alive && player.alive) reviveEscort();
        else if (player.alive) player.hp = Math.min(PLAYER_HP, player.hp + 35);
        else escort.hp = ESCORT_HP;
      } else if (kind === 'lance') st.crossCharge = 1;
    }

    function updateFx(dt) {
      for (const f of fx) {
        if (!f.on) continue;
        f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.age >= f.dur) f.on = false;
      }
    }

    // ---------------------------------------------------------- fases
    function enterBoost() {
      st.phase = 'boost'; phaseT = 0;
      progressAtBoost = st.progress;
      st.shield = 0; player.shieldT = 0; player.triple = 0;
      for (const s of shots) if (s.on) { s.on = false; addFx(s.x, s.y, 'spark', 5, .2); }
      for (const p of pups) if (p.on) { p.on = false; applyPowerup(p.kind, p.x, p.y); }
      queue.length = 0;
      waveIndex = WAVE_COUNT - 1;
      st.wave = WAVE_COUNT;
      showBanner(T.boost, '', 1.6, '#bfe8ff');
      sound('flight-boost');
    }
    function enterArrival() {
      st.phase = 'arrival'; phaseT = 0;
      showBanner(T.arrival, '', ARRIVAL - .6, '#ffe3b0');
      banner.t = -.8;
      sound('flight-arrival');
    }
    function finish(outcome) {
      st.phase = outcome === 'arrived' ? 'done' : 'down';
      result = { outcome, coins: st.coins, defeated: st.defeated, hp: Math.round(player.hp), time: Math.round(st.time * 100) / 100 };
    }

    function autoFly(dt, tx, ty, ex, ey, rate) {
      const k = Math.min(1, dt * rate);
      player.dodgeCd = Math.max(0, player.dodgeCd - dt); player.inv = Math.max(0, player.inv - dt);
      player.flash = Math.max(0, player.flash - dt * 5); escort.flash = Math.max(0, escort.flash - dt * 5);
      escort.inv = Math.max(0, escort.inv - dt);
      const ox = player.x;
      player.x += (tx - player.x) * k; player.y += (ty - player.y) * k;
      player.bank += (clamp((player.x - ox) / Math.max(dt, 1e-4) / 120, -1, 1) - player.bank) * Math.min(1, dt * 8);
      player.roll = Math.max(0, player.roll - dt);
      if (escort.alive) {
        const eo = escort.x;
        escort.x += (ex - escort.x) * k; escort.y += (ey - escort.y) * k;
        escort.bank += (clamp((escort.x - eo) / Math.max(dt, 1e-4) / 120, -1, 1) - escort.bank) * Math.min(1, dt * 8);
        escort.roll = Math.max(0, escort.roll - dt);
      }
    }

    const idle = { left: false, right: false, up: false, down: false, fire: false, firePressed: false, dodge: false, special: false };

    function step(dt, input) {
      dt = Number(dt);
      if (!(dt > 0)) return;
      dt = Math.min(dt, .05);
      input = input || idle;
      clock += dt;
      shake = Math.max(0, shake - dt * 14);
      flashA = Math.max(0, flashA - dt * 2.4);
      banner.t += dt; notice.t = Math.max(0, notice.t - dt);
      soundHitCd -= dt; soundShotCd -= dt;
      if (st.phase === 'done' || st.phase === 'down') {
        updateFx(dt);
        scroll += speed * dt;
        if (st.phase === 'done') destinationT = 1;
        return;
      }
      st.time += dt; phaseT += dt;
      let sdt = dt;
      if (hitStop > 0) { hitStop -= dt; sdt = dt * .15; }

      const phase = st.phase;
      if (phase === 'takeoff') {
        const k = ease(phaseT / 2.6);
        if (phaseT < 2.6) {
          player.y = lerp(420, 300, k); player.x = 320;
          escort.y = lerp(450, 314, ease((phaseT - .25) / 2.6)); escort.x = 284;
        } else {
          updatePlayer(sdt, input, true);
          updateEscort(sdt, false, true);
        }
        speed = lerp(14, 42, ease(phaseT / TAKEOFF));
        if (phaseT >= TAKEOFF) { st.phase = 'battle'; phaseT = 0; }
      } else if (phase === 'battle') {
        if (!dying) updateWaves();
        updatePlayer(sdt, input, !dying);
        const shooting = !dying && playerShooting(sdt, input);
        if (!dying && input.special && st.crossCharge >= 1 && player.alive) launchCross();
        updateEscort(sdt, shooting, true);
        updateEnemies(sdt);
        updateBolts(sdt);
        updateShots(sdt);
        bodyCollisions();
        updatePickups(sdt, false);
        speed = 42;
        if (dying > 0) {
          dying -= dt;
          if (dying <= 0) { dying = 0; finish('down'); }
        } else if (waveIndex >= WAVE_COUNT - 1 && !queue.length && aliveEnemies() === 0) {
          enterBoost();
        }
      } else if (phase === 'boost') {
        boost = Math.min(1, boost + dt / 1.1);
        autoFly(sdt, 320, 292, 284, 306, 2.4);
        updateBolts(sdt);
        updatePickups(sdt, true);
        speed = 42 + 520 * boost;
        if (phaseT >= BOOST) enterArrival();
      } else if (phase === 'arrival') {
        boost = Math.max(0, 1 - phaseT / 2.2);
        const k = ease((phaseT - 3.6) / 3.2);
        autoFly(sdt, 320, lerp(292, 170, k), 284, lerp(306, 186, k), 2);
        updatePickups(sdt, true);
        updateBolts(sdt);
        speed = lerp(42, 20, ease(phaseT / ARRIVAL)) + 520 * boost;
        destinationT = ease(phaseT / (ARRIVAL * .8));
        if (phaseT >= ARRIVAL) finish('arrived');
      }
      updateFx(dt);
      scroll += speed * dt;

      // progreso del viaje
      if (st.phase === 'takeoff' || st.phase === 'battle') st.progress = Math.min(.92, st.time / DURATION);
      else if (st.phase === 'boost') st.progress = lerp(progressAtBoost, .965, ease(phaseT / BOOST));
      else if (st.phase === 'arrival') st.progress = lerp(.965, 1, ease(phaseT / ARRIVAL));
      else if (st.phase === 'done') st.progress = 1;
      st.hp = Math.round(player.hp);
      st.escortHp = Math.round(escort.hp);
      st.escortAlive = escort.alive;
    }

    function skipTo(phase) {
      if (phase === 'battle' && st.phase === 'takeoff') {
        player.x = 320; player.y = 300; escort.x = 284; escort.y = 314;
        st.time = Math.max(st.time, TAKEOFF); st.phase = 'battle'; phaseT = 0;
        return;
      }
      if (phase === 'boost' || phase === 'arrival' || phase === 'done') {
        if (st.phase === 'takeoff' || st.phase === 'battle') {
          for (const e of enemies) if (e.on) { e.on = false; addFx(e.x, e.y, 'blast', e.r * 2, .6); }
          for (const b of bolts) b.on = false;
          dying = 0;
          if (!player.alive) { player.alive = true; player.hp = Math.max(1, player.hp); }
          if (player.y > BAND_BOTTOM) { player.y = 300; escort.y = 314; }
          enterBoost();
        }
        if (phase === 'arrival' || phase === 'done') { if (st.phase === 'boost') { boost = 1; enterArrival(); } }
        if (phase === 'done' && st.phase === 'arrival') { destinationT = 1; finish('arrived'); }
        return;
      }
      if (phase === 'down' && st.phase !== 'done' && st.phase !== 'down') {
        player.hp = 0; player.alive = false; st.hp = 0; finish('down');
      }
    }

    // ================================================================= dibujo
    const shipOpts = { clock: 0, bank: 0, thrust: 0, roll: 0, flash: 0, alpha: 1, reduced, phase: 0, shadow: true };
    const projOpts = { age: 0, angle: 0 };
    const fxOpts = { age: 0, duration: 1, size: 10, kind: 'spark', reduced };
    const puOpts = { clock: 0, reduced };
    const shieldOpts = { clock: 0, strength: 1, radius: 24, reduced };
    const bgOpts = { route: routeInfo, progress: 0, scroll: 0, clock: 0, reduced, boost: 0 };
    const destOpts = { toIndex: to, t: 0, clock: 0, reduced };
    const linesOpts = { clock: 0, intensity: 0, reduced };

    function callArt(name) {
      const a = art();
      return a && typeof a[name] === 'function' ? a : null;
    }

    function drawBackground(g) {
      bgOpts.progress = st.progress; bgOpts.scroll = scroll; bgOpts.clock = clock; bgOpts.boost = boost;
      const a = callArt('drawBackground');
      if (a) { try { a.drawBackground(g, bgOpts); return; } catch (error) { /* fallback */ } }
      let type = 'land';
      for (const s of routeInfo.segments) if (st.progress >= s.start && st.progress <= s.end) type = s.type;
      g.fillStyle = type === 'sea' ? '#163f5e' : '#2c4f2c';
      g.fillRect(0, 0, W, H);
      g.fillStyle = type === 'sea' ? '#2a6488' : '#3b6537';
      const off = scroll % 40;
      for (let y = -40 + off; y < H; y += 40) {
        for (let x = (y / 40 | 0) % 2 * 30; x < W; x += 60) g.fillRect(x, y, type === 'sea' ? 22 : 30, type === 'sea' ? 2 : 14);
      }
    }

    function drawShipArt(g, kind, x, y, roll, flash, bank, thrust, alpha, phase, shadow) {
      shipOpts.clock = clock; shipOpts.bank = bank; shipOpts.thrust = thrust; shipOpts.roll = roll;
      shipOpts.flash = flash; shipOpts.alpha = alpha; shipOpts.phase = phase || 0; shipOpts.shadow = shadow !== false;
      const a = callArt('drawShip');
      if (a) { try { a.drawShip(g, kind, x, y, shipOpts); return; } catch (error) { /* fallback */ } }
      const ally = kind === 'commander' || kind === 'escort';
      const s = sizeOf(kind);
      const hw = s.w / 2 * (1 - Math.abs(Math.sin(roll * Math.PI)) * .7), hh = s.h / 2;
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = flash > .4 ? '#ffffff' : ally ? '#d9dde6' : kind === 'erebus' || kind === 'cerbero' ? '#2a1a22' : kind === 'basilisco' ? '#b8382a' : kind === 'quimera' ? '#7a3aa8' : '#4f8a32';
      g.beginPath();
      if (ally) { g.moveTo(x, y - hh); g.lineTo(x + hw, y + hh); g.lineTo(x - hw, y + hh); }
      else { g.moveTo(x, y + hh); g.lineTo(x + hw, y - hh); g.lineTo(x - hw, y - hh); }
      g.closePath(); g.fill();
      g.fillStyle = ally ? '#c42a2a' : '#ff4040';
      g.fillRect(x - 1, y - 4, 2, 8); g.fillRect(x - 4, y - 1, 8, 2);
      if (ally && thrust > 0) { g.fillStyle = '#6fc8ff'; g.fillRect(x - 2, y + hh, 4, 3 + thrust * 5); }
      g.restore();
    }
    function drawProj(g, kind, x, y, age, angle) {
      projOpts.age = age; projOpts.angle = angle;
      const a = callArt('drawProjectile');
      if (a) { try { a.drawProjectile(g, kind, x, y, projOpts); return; } catch (error) { /* fallback */ } }
      if (kind === 'cross') {
        g.fillStyle = '#ffd25a'; g.fillRect(x - 3, y - 10, 6, 20); g.fillRect(x - 7, y - 5, 14, 5);
        return;
      }
      g.fillStyle = kind === 'bolt' || kind === 'triple' ? '#8fe0ff' : kind === 'orb' ? '#c67bff' : kind === 'acid' ? '#8cff5a' : kind === 'fireball' ? '#ffa030' : '#ff4a4a';
      const r = kind === 'fireball' || kind === 'orb' ? 4 : 2;
      g.fillRect(x - r / 2 - .5, y - r - 2, r + 1, r * 2 + 4);
    }
    function drawBoom(g, f) {
      if (f.kind === 'text') {
        g.globalAlpha = clamp(1 - f.age / f.dur, 0, 1);
        g.font = font(8); g.textAlign = 'center';
        g.fillStyle = '#1a1014'; g.fillText(f.label, f.x + 1, f.y + 1);
        g.fillStyle = '#ffd36e'; g.fillText(f.label, f.x, f.y);
        g.globalAlpha = 1;
        return;
      }
      fxOpts.age = f.age; fxOpts.duration = f.dur; fxOpts.size = f.size; fxOpts.kind = f.kind;
      const a = callArt('drawExplosion');
      if (a) { try { a.drawExplosion(g, f.x, f.y, fxOpts); return; } catch (error) { /* fallback */ } }
      const k = f.age / f.dur;
      g.globalAlpha = 1 - k;
      g.fillStyle = f.kind === 'spark' ? '#fff3c0' : f.kind === 'dragon' ? '#ff7a28' : '#ffb040';
      g.beginPath(); g.arc(f.x, f.y, f.size * (.4 + k * .6), 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
    function drawPup(g, p) {
      puOpts.clock = clock;
      const a = callArt('drawPowerup');
      if (a) { try { a.drawPowerup(g, p.kind, p.x, p.y, puOpts); return; } catch (error) { /* fallback */ } }
      g.fillStyle = '#1a1420'; g.fillRect(p.x - 8, p.y - 8, 16, 16);
      g.strokeStyle = '#e8c06a'; g.strokeRect(p.x - 7.5, p.y - 7.5, 15, 15);
      g.fillStyle = p.kind === 'triple' ? '#7fd6ff' : p.kind === 'shield' ? '#ffffff' : p.kind === 'life' ? '#ffd25a' : '#ffb03a';
      g.fillRect(p.x - 1, p.y - 5, 2, 10); g.fillRect(p.x - 4, p.y - 2, 8, 2);
    }
    function drawShieldArt(g, x, y, strength, radius) {
      shieldOpts.clock = clock; shieldOpts.strength = strength; shieldOpts.radius = radius;
      const a = callArt('drawShield');
      if (a) { try { a.drawShield(g, x, y, shieldOpts); return; } catch (error) { /* fallback */ } }
      g.globalAlpha = .25 + strength * .35;
      g.strokeStyle = '#cfefff'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, radius, 0, TAU); g.stroke();
      g.globalAlpha = 1; g.lineWidth = 1;
    }
    function drawCoin(g, c) {
      const spin = reduced ? 1 : Math.abs(Math.cos(clock * 7 + c.x * .1));
      const w = Math.max(1, Math.round(5 * spin));
      const x = Math.round(c.x), y = Math.round(c.y);
      g.fillStyle = '#5a3a10'; g.fillRect(x - (w >> 1) - 1, y - 3, w + 2, 7);
      g.fillStyle = '#f2c04e'; g.fillRect(x - (w >> 1), y - 3, w, 6);
      g.fillStyle = '#fff1b0'; if (w > 2) g.fillRect(x - (w >> 1), y - 3, 1, 3);
    }

    function drawEnemy(g, e) {
      let a = e.ang;
      a = Math.round(a / (Math.PI / 8)) * (Math.PI / 8);
      const alpha = 1;
      if (e.elite) {
        // aura del jefe
        g.globalAlpha = reduced ? .25 : .25 + .12 * Math.sin(clock * 6);
        g.fillStyle = '#ff3b2a';
        g.beginPath(); g.arc(e.x, e.y, e.r * 1.25, 0, TAU); g.fill();
        g.globalAlpha = 1;
      }
      if (a !== 0 || e.scale !== 1) {
        g.save();
        g.translate(e.x, e.y);
        if (a !== 0) g.rotate(a);
        if (e.scale !== 1) g.scale(e.scale, e.scale);
        drawShipArt(g, e.kind, 0, 0, 0, e.flash, a !== 0 ? 0 : e.bank, 1, alpha, e.phase, a === 0);
        g.restore();
      } else drawShipArt(g, e.kind, e.x, e.y, 0, e.flash, e.bank, 1, alpha, e.phase, true);
      if (e.elite || (e.maxHp >= 4 && e.hp < e.maxHp)) {
        const w = e.elite ? 44 : 22, x = Math.round(e.x - w / 2), y = Math.round(e.y - e.r - 7);
        g.fillStyle = '#120c10'; g.fillRect(x - 1, y - 1, w + 2, 4);
        g.fillStyle = '#5a2a2e'; g.fillRect(x, y, w, 2);
        g.fillStyle = e.elite ? '#ff7a3a' : '#e05050'; g.fillRect(x, y, Math.round(w * clamp(e.hp / e.maxHp, 0, 1)), 2);
      }
    }

    function drawAlly(g, kind, s, thrust) {
      const blink = s.inv > 0 && s.roll <= 0 && !reduced && Math.floor(clock * 20) % 2 === 0;
      const roll = s.roll > 0 ? 1 - s.roll / ROLL_TIME : 0;
      // estelas del impulso
      if (boost > 0) {
        const len = 10 + 70 * boost;
        g.globalAlpha = .5 * boost;
        g.fillStyle = '#7fd0ff';
        const off = kind === 'commander' ? [-9, 0, 9] : [-5, 5];
        const base = s.y + (kind === 'commander' ? 15 : 12);
        for (let i = 0; i < off.length; i++) g.fillRect(Math.round(s.x + off[i]) - 1, base, 2, len);
        g.globalAlpha = .9 * boost;
        g.fillStyle = '#e6f8ff';
        for (let i = 0; i < off.length; i++) g.fillRect(Math.round(s.x + off[i]), base, 1, len * .5);
        g.globalAlpha = 1;
      }
      drawShipArt(g, kind, s.x, s.y, roll, s.flash, s.bank, thrust, blink ? .45 : 1);
    }

    function plaque(g, x, y, w, h) {
      g.fillStyle = 'rgba(17,13,20,0.86)';
      g.fillRect(x, y, w, h);
      g.strokeStyle = '#a8823f';
      g.lineWidth = 1;
      g.strokeRect(x + .5, y + .5, w - 1, h - 1);
      g.fillStyle = 'rgba(255,214,140,0.14)';
      g.fillRect(x + 1, y + 1, w - 2, 1);
      g.fillStyle = '#e3b965';
      g.fillRect(x, y, 2, 2); g.fillRect(x + w - 2, y, 2, 2); g.fillRect(x, y + h - 2, 2, 2); g.fillRect(x + w - 2, y + h - 2, 2, 2);
    }
    const fonts = {};
    const font = size => fonts[size] || (fonts[size] = 'bold ' + size + 'px system-ui, sans-serif');
    function label(g, value, x, y, size, color, align) {
      g.font = font(size);
      g.textAlign = align || 'left';
      g.fillStyle = 'rgba(10,6,10,0.85)';
      g.fillText(value, x + 1, y + 1);
      g.fillStyle = color;
      g.fillText(value, x, y);
    }
    let coinStr = '', coinVal = -1, killStr = '', killVal = -1, waveStr = '', waveVal = -1;

    function drawHud(g) {
      // vida + escolta + esquiva
      plaque(g, 6, 6, 138, 36);
      label(g, T.commander, 12, 16, 7, '#f3dcb0');
      const hp = clamp(player.hp / PLAYER_HP, 0, 1);
      g.fillStyle = '#3a2228'; g.fillRect(12, 20, 92, 6);
      g.fillStyle = hp > .35 ? '#d9534f' : (Math.floor(clock * 4) % 2 && !reduced ? '#ff8a6a' : '#d9534f');
      g.fillRect(12, 20, Math.round(92 * hp), 6);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(12, 20, Math.round(92 * hp), 1);
      if (st.shield > 0) {
        for (let i = 0; i < st.shield; i++) { g.fillStyle = '#cfefff'; g.fillRect(12 + i * 6, 28, 4, 3); }
      }
      // esquiva
      const dodge = player.dodgeCd > 0 ? 1 - player.dodgeCd / DODGE_COOLDOWN : 1;
      label(g, T.dodge, 12 + (st.shield > 0 ? 20 : 0), 37, 6, dodge >= 1 ? '#bfe8ff' : '#7d8a99');
      const dx = 62;
      g.fillStyle = '#26303a'; g.fillRect(dx, 33, 42, 3);
      g.fillStyle = dodge >= 1 ? '#7fd0ff' : '#4a7a9a'; g.fillRect(dx, 33, Math.round(42 * dodge), 3);
      // escolta
      g.save();
      g.translate(124, 22);
      g.scale(.55, .55);
      drawShipArt(g, 'escort', 0, 0, 0, escort.flash, 0, 0, escort.alive ? 1 : .35, 0, false);
      g.restore();
      if (!escort.alive) {
        g.strokeStyle = '#ff6a5a'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(117, 15); g.lineTo(131, 29); g.moveTo(131, 15); g.lineTo(117, 29); g.stroke();
        g.lineWidth = 1;
      } else {
        g.fillStyle = '#26303a'; g.fillRect(112, 35, 24, 2);
        g.fillStyle = '#8fd6a0'; g.fillRect(112, 35, Math.round(24 * escort.hp / ESCORT_HP), 2);
      }

      // barra de ruta
      plaque(g, 170, 6, 300, 30);
      label(g, fromName, 178, 16, 7, '#f3dcb0', 'left');
      label(g, toName, 462, 16, 7, '#f3dcb0', 'right');
      g.fillStyle = '#3b3140'; g.fillRect(178, 22, 284, 3);
      g.fillStyle = '#d6a650'; g.fillRect(178, 22, Math.round(284 * st.progress), 3);
      for (let i = 0; i < routeInfo.segments.length; i++) {
        const s = routeInfo.segments[i];
        if (s.type === 'sea') { g.fillStyle = 'rgba(90,170,230,0.55)'; g.fillRect(178 + Math.round(284 * s.start), 26, Math.max(1, Math.round(284 * (s.end - s.start))), 1); }
        else { g.fillStyle = 'rgba(120,190,100,0.45)'; g.fillRect(178 + Math.round(284 * s.start), 26, Math.max(1, Math.round(284 * (s.end - s.start))), 1); }
      }
      const sx = 178 + Math.round(284 * st.progress);
      g.fillStyle = '#1a1014'; g.fillRect(sx - 4, 19, 9, 9);
      g.fillStyle = '#e8ecf2';
      g.fillRect(sx - 3, 23, 7, 1); g.fillRect(sx - 1, 21, 2, 5); g.fillRect(sx + 3, 22, 2, 3); g.fillRect(sx - 3, 20, 2, 7);
      g.fillStyle = '#d23a3a'; g.fillRect(sx, 23, 1, 1);
      g.fillStyle = '#6fc8ff'; g.fillRect(sx - 5, 23, 2, 1);
      if (st.phase === 'battle' && st.wave > 0) {
        if (waveVal !== st.wave) { waveVal = st.wave; waveStr = T.wave + ' ' + st.wave + '/' + WAVE_COUNT; }
        label(g, waveStr, 320, 33, 6, '#c9b08a', 'center');
      }

      // monedas y bajas
      plaque(g, 532, 6, 102, 36);
      if (coinVal !== st.coins) { coinVal = st.coins; coinStr = String(st.coins); }
      if (killVal !== st.defeated) { killVal = st.defeated; killStr = T.kills + ' ' + st.defeated; }
      const cx = 544, cy = 18;
      g.fillStyle = '#5a3a10'; g.fillRect(cx - 4, cy - 5, 9, 10);
      g.fillStyle = '#f2c04e'; g.fillRect(cx - 3, cy - 4, 7, 8);
      g.fillStyle = '#fff1b0'; g.fillRect(cx - 2, cy - 3, 2, 3);
      label(g, coinStr, 626, 22, 12, '#f7c476', 'right');
      label(g, killStr, 626, 36, 7, '#e1c0ae', 'right');

      // Triple Cruz
      if (st.phase !== 'battle' && st.phase !== 'takeoff') return;
      const ready = st.crossCharge >= 1;
      plaque(g, 6, 330, 132, 24);
      label(g, T.cross, 12, 340, 7, ready ? '#ffe08a' : '#d9c3a0');
      g.fillStyle = '#3a2f22'; g.fillRect(12, 344, 120, 5);
      const pulse = ready && !reduced ? .75 + .25 * Math.sin(clock * 8) : 1;
      g.fillStyle = ready ? '#ffd25a' : '#b98a3a';
      g.globalAlpha = pulse;
      g.fillRect(12, 344, Math.round(120 * st.crossCharge), 5);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(12, 344, Math.round(120 * st.crossCharge), 1);
      if (ready) {
        label(g, T.ready, 132, 340, 7, '#fff0b8', 'right');
        // indicación de tecla
        const hw = 46;
        plaque(g, 142, 330, hw, 24);
        label(g, T.hint, 142 + hw / 2, 345, 8, Math.floor(clock * 3) % 2 && !reduced ? '#fff6d0' : '#ffd25a', 'center');
      }
    }

    function drawBanner(g) {
      if (banner.t >= 0 && banner.t < banner.dur) {
        const a = Math.min(1, banner.t / .25, (banner.dur - banner.t) / .4);
        const big = banner.sub ? 18 : 16;
        g.globalAlpha = clamp(a, 0, 1);
        const y = st.phase === 'arrival' || st.phase === 'done' ? 168 : 150;
        g.font = font(big);
        const w = Math.max(160, Math.round(g.measureText(banner.text).width + 40), banner.sub ? Math.round(banner.sub.length * 7 + 40) : 0);
        plaque(g, Math.round(320 - w / 2), y - 24, w, banner.sub ? 44 : 32);
        label(g, banner.text, 320, y - 2, big, banner.color, 'center');
        if (banner.sub) label(g, banner.sub, 320, y + 13, 9, '#f3dcb0', 'center');
        g.globalAlpha = 1;
      }
      if (notice.t > 0) {
        g.globalAlpha = Math.min(1, notice.t / .4);
        label(g, notice.text, 320, 212, 9, notice.color, 'center');
        g.globalAlpha = 1;
      }
    }

    function draw(g) {
      if (!g) return;
      g.save();
      drawBackground(g);
      if (st.phase === 'arrival' || st.phase === 'done') {
        destOpts.t = st.phase === 'done' ? 1 : destinationT; destOpts.clock = clock;
        const a = callArt('drawDestination');
        if (a) { try { a.drawDestination(g, destOpts); } catch (error) { /* sin destino */ } }
        else {
          g.fillStyle = '#2a2433';
          const top = -80 + destOpts.t * 150;
          g.fillRect(0, top, W, 60);
        }
      }
      if (boost > 0.02) {
        linesOpts.clock = clock; linesOpts.intensity = boost;
        const a = callArt('drawSpeedLines');
        if (a) { try { a.drawSpeedLines(g, linesOpts); } catch (error) { /* nada */ } }
        else {
          g.globalAlpha = .35 * boost; g.fillStyle = '#e8f6ff';
          for (let i = 0; i < 24; i++) {
            const x = (i * 97 + 13) % W, y = ((i * 53 + clock * 900) % (H + 80)) - 80;
            g.fillRect(x, y, 1, 30 + 50 * boost);
          }
          g.globalAlpha = 1;
        }
      }

      const sx = shake > 0 ? Math.round((Math.sin(clock * 91) * shake)) : 0;
      const sy = shake > 0 ? Math.round((Math.cos(clock * 77) * shake * .7)) : 0;
      g.translate(sx, sy);

      for (const c of coins) if (c.on) drawCoin(g, c);
      for (const p of pups) if (p.on) drawPup(g, p);
      for (const e of enemies) if (e.on) drawEnemy(g, e);
      for (const b of bolts) if (b.on) drawProj(g, b.kind, b.x, b.y, b.age, b.angle);
      const thrust = st.phase === 'boost' ? 1 : st.phase === 'takeoff' ? .9 : .55 + Math.abs(player.vy) / 260;
      if (escort.alive) drawAlly(g, 'escort', escort, thrust);
      if (player.alive) {
        drawAlly(g, 'commander', player, thrust);
        if (st.shield > 0) {
          const fade = player.shieldT < 1.5 && !reduced ? (Math.floor(clock * 10) % 2 ? .4 : 1) : 1;
          drawShieldArt(g, player.x, player.y, st.shield / SHIELD_HITS * fade, 26);
        }
      }
      for (const s of shots) if (s.on) drawProj(g, s.kind, s.x, s.y, s.age, s.angle);
      for (const c of crosses) {
        if (!c.on) continue;
        drawProj(g, 'cross', c.x, c.y, c.age, Math.atan2(c.vy, c.vx));
      }
      for (const f of fx) if (f.on) drawBoom(g, f);
      g.translate(-sx, -sy);

      if (flashA > 0.01) {
        g.globalAlpha = flashA;
        g.fillStyle = flashColor;
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }
      drawHud(g);
      if (st.phase !== 'down') drawBanner(g);
      if (st.phase === 'down') {
        g.globalAlpha = .45; g.fillStyle = '#0c0608'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
        plaque(g, 200, 140, 240, 40);
        label(g, T.down, 320, 166, 15, '#ff9b84', 'center');
      }
      g.restore();
    }

    const run = {
      step, draw, skipTo,
      get state() { return st; },
      get result() { return result; }
    };
    // Solo QA (no enumerable): acceso de lectura a entidades para bots de prueba.
    Object.defineProperty(run, '_debug', {
      enumerable: false,
      value: () => ({ player, escort, enemies, shots, pups, coins, stats })
    });
    return run;
  }

  return { duration: DURATION, start };
})();
