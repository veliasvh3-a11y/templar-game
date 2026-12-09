'use strict';

/*
 * Alpha 0.59 · Jefes finales con hojas de sprites.
 *
 * Este módulo solo DIBUJA. No cambia vida, daño, velocidades, tiempos ni rangos: lee el estado
 * que ya calcula combat.js (attackPhase, charge, phaseTimer, stage, dir, flash…) y elige el
 * fotograma. Si el manifiesto o el atlas de un jefe no cargan, draw() devuelve false y art.js
 * vuelve a dibujar el titán procedimental de siempre.
 *
 * Atlas: assets/bosses/bossNN.webp + bossNN.json (NN = ciudad + 1). Se cargan de forma perezosa,
 * solo el de la ciudad actual, al empezar la 3.ª misión.
 */
window.TemplarBossSprites = (() => {
  const BODY_HEIGHT = 165;          // altura lógica del cuerpo en reposo (pies → cabeza)
  const SHOT_BLEND = .16;           // s · los proyectiles nacen en la mano/boca y convergen a su trayectoria real
  const RECOVER = [.68, .56];       // s · duración de 'recover' en fase 1/2 (copia de finishBossAttack, solo para animar)
  const ROAR_MIN = .8, ROAR_MAX = 1.6;
  const base = new URL('assets/bosses/', document.currentScript?.src || location.href);
  const records = new Map();        // ciudad → atlas
  const memory = new WeakMap();     // jefe → estado de animación (visual)
  const effects = [];               // muertes, impactos y rugidos (no bloquean la partida)
  // Animación principal de cada papel y animación que suelta el golpe.
  const windup = { fan: 'cast', beam: 'cast', charge: 'dash', siege: 'special', lanes: 'claw' };
  const release = { fan: 'cast', beam: 'cast', charge: 'claw', siege: 'special', lanes: 'claw' };
  // Tamaño lógico de cada sprite de proyectil (antes del estiramiento del escenario).
  const shotSpan = { orb: 6.6, slash: 10, meteor: 10, spikes: 7.5 };
  const shotFallback = { meteor: ['meteor', 'orb'], slash: ['slash', 'orb'], spikes: ['spikes', 'slash', 'orb'], orb: ['orb'] };
  let actorStretch = 1;
  let smoothing = false;           // vecino más próximo: conserva el pixel art (comparado en capturas)

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const code = city => 'boss' + String(Number(city) + 1).padStart(2, '0');

  function readImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => image.naturalWidth ? resolve(image) : reject(new Error('atlas vacío'));
      image.onerror = () => reject(new Error('no se pudo cargar ' + src));
      image.src = src;
    });
  }

  async function readManifest(city) {
    const name = code(city);
    try {
      const response = await fetch(new URL(name + '.json', base).href, { cache: 'no-cache' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } catch (error) {
      // file:// (Electron) no permite fetch: usa la copia embebida si existe.
      const embedded = window.TemplarBossManifests?.[name];
      if (embedded) return embedded;
      throw error;
    }
  }

  function frameList(anim) {
    if (!anim || !Array.isArray(anim.frames)) return null;
    const frames = anim.frames.filter(f => f && [f.x, f.y, f.w, f.h].every(Number.isFinite) && f.w > 0 && f.h > 0)
      .map(f => ({ x: f.x, y: f.y, w: f.w, h: f.h, ax: Number.isFinite(f.ax) ? f.ax : f.w / 2, ay: Number.isFinite(f.ay) ? f.ay : f.h }));
    if (!frames.length) return null;
    const maxW = Math.max(...frames.map(f => f.w));
    const maxH = Math.max(...frames.map(f => f.h));
    const first = frames[0];
    // Vector ancla → centro: para meteoros y orbes con estela, apunta hacia la cola.
    const trail = [first.w / 2 - first.ax, first.h / 2 - first.ay];
    const bodyHeight = Number(anim.bodyHeight) > 0 ? Number(anim.bodyHeight) : null;
    return { fps: clamp(Number(anim.fps) || 8, 1, 30), loop: anim.loop !== false, frames, maxW, maxH, trail, bodyHeight };
  }

  function prepare(manifest, image) {
    const anims = {};
    for (const [key, anim] of Object.entries(manifest.anims || {})) {
      const list = frameList(anim);
      if (list) anims[key] = list;
    }
    if (!anims.idle) throw new Error('el manifiesto no tiene idle');
    for (const key of ['dash', 'claw', 'cast']) anims[key] ||= anims.idle;
    anims.special ||= anims.cast;
    const fx = {};
    for (const [key, anim] of Object.entries(manifest.fx || {})) {
      const list = frameList(anim);
      if (list) fx[key] = list;
    }
    const bodyHeight = Number(manifest.bodyHeight) > 0 ? Number(manifest.bodyHeight)
      : Math.max(...anims.idle.frames.map(f => f.ay));
    const scale = BODY_HEIGHT / bodyHeight;
    // Paneles de especial dibujados a otra escala (vista frontal con el efecto entero): se encogen
    // para no superar ~1,3 veces la altura del cuerpo y no tapar el HUD.
    // Si la animación trae su propio bodyHeight (paneles frontales a otra escala), manda ese.
    for (const [key, anim] of Object.entries(anims)) {
      anim.fit = anim.bodyHeight ? bodyHeight / anim.bodyHeight
        : key !== 'death' && anim.maxH > bodyHeight * 1.45 ? bodyHeight * 1.3 / anim.maxH : 1;
    }
    const events = {};
    for (const key of Object.keys(anims)) {
      const count = anims[key].frames.length;
      const given = Number(manifest.events?.[key]);
      events[key] = Number.isInteger(given) ? clamp(given, 0, count - 1) : Math.floor(count / 2);
    }
    const muzzle = {};
    for (const key of ['cast', 'claw', 'special', 'dash']) {
      const point = manifest.muzzle?.[key];
      if (Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) muzzle[key] = point;
    }
    // Altura real sobre los pies (coronas, cuernos) para colocar el nombre y la barra de vida.
    const crown = Math.max(...anims.idle.frames.map(f => f.ay)) * scale;
    const face = manifest.face && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(manifest.face[k])) ? manifest.face : null;
    return {
      manifest, image, anims, fx, events, muzzle, scale, face,
      facing: manifest.facing === -1 ? -1 : 1,
      top: clamp(crown, BODY_HEIGHT * .9, BODY_HEIGHT * 1.3)
    };
  }

  function load(city) {
    city = Number(city);
    if (!Number.isInteger(city) || city < 0 || city > 9) return Promise.resolve(false);
    const known = records.get(city);
    if (known && !(known.status === 'failed' && performance.now() - known.failedAt > 8000)) return known.ready;
    const record = { city, status: 'loading' };
    record.ready = (async () => {
      try {
        const manifest = await readManifest(city);
        const image = await readImage(new URL(manifest.image || code(city) + '.webp', base).href);
        Object.assign(record, prepare(manifest, image), { status: 'ready' });
        return true;
      } catch (error) {
        Object.assign(record, { status: 'failed', failedAt: performance.now(), error: String(error?.message || error) });
        return false;
      }
    })();
    records.set(city, record);
    return record.ready;
  }

  const ready = city => records.get(Number(city))?.status === 'ready' ? records.get(Number(city)) : null;
  const status = city => records.get(Number(city))?.status || 'idle';
  const bossCity = e => Number.isInteger(e?.city) ? e.city : 0;

  function frameAt(anim, time) {
    const count = anim.frames.length;
    const index = Math.floor(Math.max(0, time) * anim.fps);
    return anim.frames[anim.loop ? index % count : Math.min(count - 1, index)];
  }

  // Recorre los fotogramas [from, to) según un progreso 0…1.
  function framePart(anim, from, to, progress) {
    const last = anim.frames.length - 1;
    from = clamp(from, 0, last);
    to = clamp(to, from + 1, last + 1);
    return anim.frames[Math.min(to - 1, from + Math.floor(clamp(progress, 0, .9999) * (to - from)))];
  }

  function remember(e, clock) {
    let state = memory.get(e);
    if (!state) {
      state = { stage: 1, roarAt: -Infinity, movingUntil: -Infinity, phase: e.attackPhase, phaseAt: clock, last: null };
      memory.set(e, state);
    }
    if (state.phase !== e.attackPhase) {
      state.phase = e.attackPhase;
      state.phaseAt = clock;
    }
    if (e.stage === 2 && state.stage !== 2) {
      state.stage = 2;
      state.roarAt = clock;
    }
    if ((e.motionSpeed || 0) > 4 && e.attackPhase === 'patrol') state.movingUntil = clock + .25;
    return state;
  }

  const roarLength = record => clamp(record.anims.special.frames.length / record.anims.special.fps, ROAR_MIN, ROAR_MAX);

  function pose(record, e, state, clock) {
    const { anims, events } = record;
    const role = windup[e.role] ? e.role : 'fan';
    if (e.attackPhase === 'warning') {
      const key = windup[role];
      const anim = anims[key];
      const event = key === 'dash' ? Math.max(1, Math.floor(anim.frames.length / 3)) : Math.max(1, events[key]);
      return { key, frame: framePart(anim, 0, event, e.charge) };
    }
    if (e.attackPhase === 'charge') {
      const anim = anims.dash;
      const from = Math.min(anim.frames.length - 1, Math.max(1, Math.floor(anim.frames.length / 3)));
      const span = anim.frames.length - from;
      const index = from + Math.floor((clock - state.phaseAt) * anim.fps) % Math.max(1, span);
      return { key: 'dash', frame: anim.frames[index] };
    }
    if (e.attackPhase === 'recover') {
      const key = release[role];
      const anim = anims[key];
      const length = RECOVER[e.stage === 2 ? 1 : 0];
      const progress = 1 - clamp(e.phaseTimer, 0, length) / length;
      return { key, frame: framePart(anim, events[key], anim.frames.length, progress) };
    }
    const roar = clock - state.roarAt;
    if (roar >= 0 && roar < roarLength(record)) {
      const anim = anims.special;
      return { key: 'special', frame: framePart(anim, 0, anim.frames.length, roar / roarLength(record)) };
    }
    if (clock < state.movingUntil && anims.walk) return { key: 'walk', frame: frameAt(anims.walk, clock) };
    return { key: 'idle', frame: frameAt(anims.idle, clock) };
  }

  let scratch;
  function tinted(image, frame, color, alpha) {
    scratch ||= document.createElement('canvas');
    if (scratch.width < frame.w || scratch.height < frame.h) {
      scratch.width = Math.max(scratch.width, frame.w);
      scratch.height = Math.max(scratch.height, frame.h);
    }
    const s = scratch.getContext('2d');
    s.globalCompositeOperation = 'source-over';
    s.globalAlpha = 1;
    s.clearRect(0, 0, frame.w, frame.h);
    s.drawImage(image, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
    s.globalCompositeOperation = 'source-atop';
    s.globalAlpha = alpha;
    s.fillStyle = color;
    s.fillRect(0, 0, frame.w, frame.h);
    s.globalCompositeOperation = 'source-over';
    s.globalAlpha = 1;
    return scratch;
  }

  function smooth(g, force = smoothing) {
    g.imageSmoothingEnabled = force;
    if (force) g.imageSmoothingQuality = 'high';
  }

  function paintFrame(g, record, frame, x, y, dir, { alpha = 1, tint, tintAlpha = 0, glow = 0, glowColor, fit = 1, sink = 0, breathe = 0 } = {}) {
    const flip = (dir > 0 ? 1 : -1) === record.facing ? 1 : -1;
    g.save();
    if (sink > 0) {
      // Muerte sin animación propia: el cuerpo se hunde bajo el suelo.
      g.beginPath();
      g.rect(x - 400, y - 600, 800, 600);
      g.clip();
    }
    // Medio píxel lógico = un píxel real: evita que el pixel art "repte" al avanzar.
    g.translate(Math.round(x * 2) / 2, Math.round((y + sink) * 2) / 2);
    g.scale(flip * record.scale * fit, record.scale * fit * (1 + breathe));
    smooth(g);
    g.globalAlpha *= alpha;
    if (glow > 0) {
      g.shadowColor = glowColor || 'rgba(255,38,28,.6)';
      g.shadowBlur = glow;
    }
    if (tint && tintAlpha > 0) {
      g.drawImage(tinted(record.image, frame, tint, tintAlpha), 0, 0, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
    } else {
      g.drawImage(record.image, frame.x, frame.y, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
    }
    g.restore();
  }

  function draw(g, e, clock = 0, reduced = false) {
    const record = ready(bossCity(e));
    if (!record) return false;
    const state = remember(e, clock);
    const { frame, key } = pose(record, e, state, clock);
    const fit = record.anims[key]?.fit || 1;
    state.last = frame;
    state.key = key;
    const struck = e.flash > .04;
    const roar = clock - state.roarAt;
    const roaring = roar >= 0 && roar < roarLength(record);
    let glow = 0;
    let glowColor;
    if (e.stage === 2) {
      // Fase 2: brillo rojo sutil, más intenso mientras ruge.
      const pulse = reduced ? .5 : .5 + .5 * Math.sin(clock * 5.2);
      glow = roaring && !reduced ? 18 + 8 * pulse : 7 + 4 * pulse;
      glowColor = roaring ? 'rgba(255,30,20,.85)' : 'rgba(255,36,24,' + (.42 + .18 * pulse).toFixed(2) + ')';
    }
    if (e.attackPhase === 'charge' && record.fx.dust && !reduced) {
      // Polvo de la embestida detrás de los pies.
      const dir = e.dir > 0 ? 1 : -1;
      drawFx(g, record, 'dust', clock - state.phaseAt, e.x - dir * 40 * actorStretch, e.y, 30, { bottom: true, dir, alpha: .8 });
    }
    // Reposo de 1–2 fotogramas: respiración leve anclada en los pies (sin arte nuevo).
    const still = key === 'idle' && record.anims.idle.frames.length <= 2 && !reduced;
    const breathe = still ? .014 * Math.sin(clock * 3.1) : 0;
    paintFrame(g, record, frame, e.x, e.y, e.dir, {
      glow, glowColor, fit, breathe,
      tint: struck ? '#ffe3d6' : undefined,
      tintAlpha: struck ? .155 : 0
    });
    if (state.stage === 2 && !state.roared) {
      state.roared = true;
      if (!reduced && record.fx.spikes) {
        for (const [shift, delay] of [[-58, 0], [58, .08], [-104, .17], [104, .24]]) {
          effects.push({ type: 'impact', city: record.city, x: e.x + shift, y: e.y, start: clock + delay, size: 30, life: .5 });
        }
      }
    }
    return true;
  }

  // El polvo recortado de las filas de embestida suele acabar en bordes rectos: se difuminan
  // los laterales y la parte superior (una vez por fotograma, en un lienzo aparte).
  const feathered = new WeakMap();
  function feather(record, frame) {
    let canvas = feathered.get(frame);
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    canvas.width = frame.w;
    canvas.height = frame.h;
    const c = canvas.getContext('2d');
    c.drawImage(record.image, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
    c.globalCompositeOperation = 'destination-in';
    const across = c.createLinearGradient(0, 0, frame.w, 0);
    across.addColorStop(0, 'rgba(0,0,0,0)');
    across.addColorStop(.28, 'rgba(0,0,0,1)');
    across.addColorStop(.72, 'rgba(0,0,0,1)');
    across.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = across;
    c.fillRect(0, 0, frame.w, frame.h);
    const down = c.createLinearGradient(0, 0, 0, frame.h);
    down.addColorStop(0, 'rgba(0,0,0,0)');
    down.addColorStop(.4, 'rgba(0,0,0,1)');
    down.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = down;
    c.fillRect(0, 0, frame.w, frame.h);
    feathered.set(frame, canvas);
    return canvas;
  }

  // Dibuja un fotograma de efecto (fx) con tamaño lógico 'size' (lado mayor, o alto si bottom).
  function drawFx(g, record, name, time, x, y, size, { bottom = false, dir = 1, angle = null, alpha = 1 } = {}) {
    const anim = record.fx[name];
    if (!anim) return false;
    const frame = frameAt(anim, time);
    const soft = name === 'dust';
    const k = size / (bottom ? anim.maxH : Math.max(anim.maxW, anim.maxH));
    g.save();
    g.translate(x, y);
    if (angle !== null) g.rotate(angle);
    g.scale(dir < 0 && angle === null ? -k : k, k);
    smooth(g, smoothing || angle !== null);
    g.globalAlpha *= alpha;
    if (soft) g.drawImage(feather(record, frame), 0, 0, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
    else g.drawImage(record.image, frame.x, frame.y, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
    g.restore();
    return true;
  }

  function shotInfo(bullet) {
    const match = /^boss(\d\d)-(\w+)$/.exec(bullet?.art || '');
    if (!match) return null;
    const record = ready(Number(match[1]) - 1);
    if (!record) return null;
    const kind = (shotFallback[match[2]] || [match[2]]).find(name => record.fx[name]);
    return kind ? { record, kind, wanted: match[2] } : null;
  }

  // Punto visual (mano/boca) del que sale el ataque actual, en coordenadas lógicas.
  function muzzle(e, key) {
    const record = ready(bossCity(e));
    if (!record) return null;
    const role = windup[e.role] ? e.role : 'fan';
    key ||= release[role];
    const point = record.muzzle[key] || record.muzzle.cast || [BODY_HEIGHT * .28 / record.scale, -BODY_HEIGHT * .58 / record.scale];
    const dir = e.dir > 0 ? 1 : -1;
    return { x: e.x + dir * point[0] * record.scale * actorStretch, y: e.y + point[1] * record.scale };
  }

  // Marca (solo visual) un proyectil recién disparado para que nazca a la altura de la mano del jefe.
  function launch(e, bullet) {
    if (!bullet || !bullet.art) return;
    bullet.vfxGround = e.y;
    // La onda de la embestida va a ras de suelo; meteoros y picos no salen de la mano.
    if (/-(meteor|spikes)$/.test(bullet.art) || e.role === 'charge') return;
    const from = muzzle(e);
    if (from) bullet.vfxDY = clamp(from.y - bullet.y, -40, 40);
  }

  function drawShot(g, bullet, clock = 0, reduced = false) {
    const info = shotInfo(bullet);
    if (!info) return false;
    const { record, kind } = info;
    const age = Math.max(0, 4 - bullet.life);
    // Solo se corrige la altura: en horizontal el sprite va siempre donde está la colisión.
    const blend = Math.pow(Math.max(0, 1 - age / SHOT_BLEND), 2);
    const x = bullet.x;
    const y = bullet.y + (bullet.vfxDY || 0) * blend;
    const ground = Number.isFinite(bullet.vfxGround) ? bullet.vfxGround : 280;
    const anim = record.fx[kind];
    const size = (shotSpan[kind] || 4.4) * (bullet.size || 4);
    const time = reduced ? 0 : clock + age;
    const dir = bullet.vx < 0 ? -1 : 1;
    if (kind === 'spikes') {
      // Carril bajo: los picos brotan del suelo y avanzan con el proyectil.
      if (!reduced) drawFx(g, record, 'spikes', time + .2, x - dir * size * .55, ground, size * .62, { bottom: true, dir, alpha: .7 });
      drawFx(g, record, 'spikes', time, x, ground, size, { bottom: true, dir });
      return true;
    }
    if (bullet.vy > 0 && bullet.vx === 0 && y >= ground - 2) {
      // Meteoro: al tocar el suelo se convierte en un impacto y deja de dibujarse.
      if (!bullet.vfxImpact) {
        bullet.vfxImpact = true;
        effects.push({ type: 'impact', city: record.city, x, y: ground, start: clock, size: 34, life: .5 });
      }
      return true;
    }
    const [tx, ty] = anim.trail;
    const tailed = Math.hypot(tx, ty) > Math.max(anim.maxW, anim.maxH) * .12;
    const heading = Math.atan2(bullet.vy, bullet.vx);
    const angle = tailed ? heading - Math.atan2(-ty, -tx) : null;
    const speed = Math.hypot(bullet.vx, bullet.vy);
    if (kind === 'orb' && speed > 250 && !reduced) {
      // Rayo (beam): estela de copias que se desvanecen.
      for (let i = 3; i >= 1; i--) {
        drawFx(g, record, kind, time, x - Math.cos(heading) * i * size * .55, y - Math.sin(heading) * i * size * .55,
          size * (1 - i * .14), { dir, angle, alpha: .5 - i * .12 });
      }
    }
    drawFx(g, record, kind, time, x, y, size, { dir, angle });
    return true;
  }

  function die(e, clock = 0) {
    const record = ready(bossCity(e));
    if (!record) return false;
    const state = memory.get(e);
    const death = record.anims.death;
    const life = death ? death.frames.length / death.fps + 1.0 : 1.15;
    const key = state?.key || 'idle';
    effects.push({ type: 'death', city: record.city, x: e.x, y: e.y, dir: e.dir, start: clock, life,
      frame: state?.last || record.anims.idle.frames[0], fit: record.anims[key]?.fit || 1, stage: e.stage });
    if (!death && record.fx.spikes) {
      for (const [shift, delay] of [[-40, .05], [40, .12], [0, .2]]) {
        effects.push({ type: 'impact', city: record.city, x: e.x + shift, y: e.y, start: clock + delay, size: 32, life: .55 });
      }
    }
    return true;
  }

  function drawEffects(g, clock = 0, reduced = false, wrap = (x, paint) => paint()) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i];
      const age = clock - effect.start;
      if (age > effect.life || age < -1 || !ready(effect.city)) effects.splice(i, 1);
    }
    for (const effect of effects) {
      const record = ready(effect.city);
      const age = clock - effect.start;
      if (age < 0) continue;
      if (effect.type === 'impact') {
        const t = age / effect.life;
        g.save();
        g.globalAlpha = (1 - t) * .55;
        g.fillStyle = '#ff6a4a';
        g.beginPath();
        g.ellipse(effect.x, effect.y - 1, effect.size * (.5 + t * .6), 3 + 3 * (1 - t), 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        drawFx(g, record, 'spikes', reduced ? .1 : age, effect.x, effect.y, effect.size * (t < .2 ? .5 + t * 2.5 : 1),
          { bottom: true, alpha: Math.min(1, (1 - t) * 2.2) });
        continue;
      }
      if (effect.type === 'death') {
        wrap(effect.x, () => {
          const death = record.anims.death;
          const played = death ? death.frames.length / death.fps : 0;
          const frame = death ? frameAt({ ...death, loop: false }, age) : effect.frame;
          const fade = death ? clamp(1 - (age - played - .35) / .65, 0, 1) : clamp(1.25 - age / effect.life, 0, 1);
          const flash = clamp(1 - age / .22, 0, 1);
          const sink = death || reduced ? 0 : BODY_HEIGHT * .45 * Math.pow(clamp(age / effect.life, 0, 1), 1.6);
          paintFrame(g, record, frame, effect.x, effect.y, effect.dir, {
            alpha: fade, tint: '#fff2e8', tintAlpha: flash * .8, fit: death ? 1 : effect.fit, sink,
            glow: reduced ? 0 : 16 * clamp(1 - age / .6, 0, 1), glowColor: 'rgba(255,60,40,.8)'
          });
          if (!death && !reduced && record.fx.dust) {
            for (const side of [-1, 1]) {
              drawFx(g, record, 'dust', age, effect.x + side * 26, effect.y, 34, { bottom: true, dir: side, alpha: fade * .85 });
            }
          }
        });
      }
    }
  }

  function clearEffects() {
    effects.length = 0;
  }

  // Disposición del rótulo y la barra de vida sobre la cabeza del jefe grande.
  function layout(e, width = 640) {
    const record = ready(bossCity(e));
    if (!record) return null;
    return { top: e.y - record.top - 4, barX: clamp(e.x, 64, width - 64), face: Boolean(record.face) };
  }

  function drawFace(g, city, x, y, size, yScale = 1) {
    const record = ready(city);
    if (!record?.face) return false;
    const { x: fx, y: fy, w, h } = record.face;
    const k = size / Math.max(w, h);
    g.save();
    g.translate(x, y);
    g.scale(1, 1 / yScale);
    g.fillStyle = '#1b1218';
    g.fillRect(-w * k / 2 - 1.5, -h * k / 2 - 1.5, w * k + 3, h * k + 3);
    g.strokeStyle = '#d2a066';
    g.lineWidth = 1;
    g.strokeRect(-w * k / 2 - 1, -h * k / 2 - 1, w * k + 2, h * k + 2);
    smooth(g);
    g.drawImage(record.image, fx, fy, w, h, -w * k / 2, -h * k / 2, w * k, h * k);
    g.restore();
    return true;
  }

  function info(city) {
    const record = records.get(Number(city));
    if (!record) return { city: Number(city), status: 'idle' };
    return {
      city: record.city, status: record.status, error: record.error || null,
      id: record.manifest?.id || code(city), scale: record.scale || null,
      anims: record.anims ? Object.fromEntries(Object.entries(record.anims).map(([k, a]) => [k, a.frames.length])) : null,
      fx: record.fx ? Object.keys(record.fx) : null, face: Boolean(record.face)
    };
  }

  return {
    BODY_HEIGHT, load, status, info, ready: city => Boolean(ready(city)), active: e => e?.kind === 'boss' && Boolean(ready(bossCity(e))),
    draw, drawShot, launch, muzzle, die, drawEffects, clearEffects, layout, drawFace,
    set actorStretch(value) { actorStretch = Number(value) || 1; }, get actorStretch() { return actorStretch; },
    set smoothing(value) { smoothing = Boolean(value); }, get smoothing() { return smoothing; },
    // Pruebas: estado de animación visual (clave y fotograma) del jefe.
    debugPose: e => { const st = memory.get(e); return st ? { key: st.key, frame: st.last, stage: st.stage, roarAt: st.roarAt } : null; }
  };
})();
