'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const canvas = document.querySelector('canvas');
  const g = canvas.getContext('2d', { alpha: false });
  const art = TemplarArt;
  const combat = TemplarCombat;
  const world = TemplarWorld;
  const traps = TemplarTraps;
  const audio = TemplarAudio;
  const store = TemplarProfile;
  const profile = store.load();
  const missionsPerCity = store.missionsPerCity;
  const wavesPerMission = world.wavesPerMission;
  const floor = 280;
  const width = 640;
  const height = 360;
  const travelEnd = world.travelEnd;
  const approachDistance = 350;
  const active = ['travel', 'combat'];
  const costs = { shield: 15, drone: 25, air: 40, blessing: 99 };
  const supportPrice = 30;
  const weaponPrice = spec => Math.round(spec.price * .9);
  const supportMax = 7;
  const retryPrice = 35;
  const retriesBeforeReset = 3;
  const waveRecovery = 60;
  const blessingDuration = 2.45;
  const blessingHealAt = .82;
  const interventionDuration = 2.4;
  const interventionStrikeAt = 1.15;
  const interventionSpeed = .30;
  const dragonKeys = ['j', 'k', 'l', 'u', 'i', 'o'];
  const dragonPadKeys = ['a','b','x','y','lb','rb','lt','rt'];
  const dragonWindow = 2;
  const dragonImpactAt = .6;
  const dragonDuration = { success: 2.2, failure: 1.4 };
  const weaponSounds = ['rifle', 'machinegun', 'rocket', 'flame'];
  const muzzle = [23, 29, 27, 27];
  const keys = new Map();
  const pointers = new Map();
  const padActions = new Set();
  let padButtons = [];
  let padName = '';
  const particles = [], blasts = [];
  const s = {};
  let balanceWarning = '';
  let lastView = '';
  let profileRevision = 0;
  let previousFocus;
  let paintDirty = true;
  let captionTimer;
  let selectedCell = null;
  let unitSelect = 0;
  let weaponSelect = 0;
  let seed = 0;
  let firePress = 0;
  let fireUntil = -1;
  // Pulsaciones de flanco para el vuelo entre ciudades (se consumen en el siguiente paso).
  const flightEdges = { fire: false, dodge: false, special: false };
  let lastFlight = null;
  // El motor del vuelo vive fuera de la copia JSON del estado (templarQA.state()).
  Object.defineProperty(s, 'flight', { value: null, writable: true, enumerable: false, configurable: true });

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const clone = object => JSON.parse(JSON.stringify(object));
  const firstInCity = index => index * missionsPerCity + 1;
  const missionCity = mission => Math.floor((mission - 1) / missionsPerCity);
  const city = () => missionCity(s.mission);
  const cityMissionLimit = index => {
    const first = firstInCity(index);
    return profile.cityResets[first] || Math.min(first + missionsPerCity - 1, profile.unlocked);
  };
  const missionIsAvailable = mission => mission >= 1 && mission <= cityMissionLimit(missionCity(mission)) && !Object.entries(profile.flightFailures).some(([to,n])=>n>=3 && missionCity(mission)>=Number(to));
  const campaignFocus = () => {const blocked=Object.keys(profile.flightFailures).map(Number).filter(i=>profile.flightFailures[i]>=3).sort((a,b)=>a-b)[0];return blocked ? firstInCity(blocked)-1 : profile.retryFocus || profile.unlocked;};
  const completedMissions = () => {
    const total = profile.complete ? store.total : profile.unlocked - 1;
    return total - Object.entries(profile.cityResets)
      .reduce((lost, [first, next]) => lost + Number(first) + missionsPerCity - next, 0);
  };
  const localMission = () => (s.mission - 1) % missionsPerCity + 1;
  const route = () => store.routeNumber(s.mission);
  const difficulty = () => Math.min(6, 1 + (store.legacyMissionId(s.mission) - 1) * .044 + (s.wave - 1) * .18);
  const down = action => keys.has(action) || padActions.has(action) || [...pointers.values()].includes(action);
  const fighting = () => active.includes(s.phase) && !s.paused && !s.dragon && s.clear === 0;
  const flying = () => s.phase === 'flight';
  const flightScreen = () => s.phase === 'flight' || s.phase === 'flight-down';
  // Fases en las que el jugador controla directamente (tierra o vuelo).
  const playing = () => active.includes(s.phase) || flying();
  const waveSize = () => 30 + s.wave * 9 + Math.min(20, city() * 2 + route() - 1);
  const cash = () => {
    profileRevision++;
    balanceWarning = store.persist(profile) ? '' : 'El navegador no pudo guardar los cambios.';
  };
  const clearInputs = () => {
    keys.clear();
    pointers.clear();
    padActions.clear();
    fireUntil = -1;
    flightEdges.fire = flightEdges.dodge = flightEdges.special = false;
  };

  function triggerFire() {
    firePress++;
    fireUntil = s.clock + .13;
  }

  function reset(mission = s.mission ?? campaignFocus()) {
    clearInputs();
    particles.length = 0; blasts.length = 0;
    selectedCell = null;
    s.flight = null;
    Object.assign(s, {
      flightMeta: null,
      mission, phase: 'shop', paused: false, hp: 100, wave: 1, left: 0,
      slots: profile.slots.slice(), world: 0, clock: 0, waveTime: 0, clear: 0,
      coins: 0, earned: 0, payout: 0, shield: 0, powerCooldown: 0,
      spawn: 0, fired: 0, encounter: 0, goblinCount: 0, invulnerable: 0, grounded: true,
      player: { x: 100, y: floor, v: 0, dir: 1 }, enemies: [], obstacles: [], mines: [],
      projectiles: [], hostile: [], hazards: [], drops: [], fleeingGoblins: [], allies: [], banner: 0,
      blessing: null, dragon: null, dragonSeen: false, supportSilencedUntil: 0, intervention: null, interventionUsed: profile.usedInterventions[mission] === true, fireTick: {},
      notice: '', noticeTime: 0, effect: null, runSeed: seed, supportHealth: {},
      attempt: '', runTime: 0, defeated: 0, medal: null,
      loadout: clone(profile.cityWeapons[missionCity(mission)] || store.freshLoadout())
    });
    window.TemplarObstacleArt?.preload(city());
    window.TemplarBossSprites?.clearEffects();
    weaponSelect = s.loadout.equipped[unitSelect];
    audio.setPaused(false);
    showDragonPrompt();
    audio.setAmbience(false);
    audio.setFlight?.(false);
    audio.setMission?.(mission);
    ui();
  }

  // ---------------------------------------------------------------------------
  // Vuelo entre ciudades (fase 'flight'). El motor es window.TemplarFlight
  // (flight.js) y el arte window.TemplarFlightArt (flight-art.js). Si faltan,
  // la campaña continúa sin vuelo.
  // ---------------------------------------------------------------------------
  const flightEngine = () => {
    const engine = window.TemplarFlight;
    return engine && typeof engine.start === 'function' ? engine : null;
  };

  function cityAttempted(index) {
    const first = firstInCity(index);
    for (let mission = first; mission < first + missionsPerCity; mission++) {
      if (profile.checkpoints[mission] || profile.records[mission] || profile.retries[mission] ||
          profile.usedInterventions[mission]) return true;
    }
    return Boolean(profile.cityResets[first]);
  }

  // El vuelo hacia la ciudad `index` queda pendiente cuando la ciudad anterior está
  // completa, la nueva aún no tiene ningún intento y ese vuelo no se ha completado.
  function flightPending(index) {
    if (!Number.isInteger(index) || index < 1 || index >= world.cities.length) return false;
    const first = firstInCity(index);
    return (profile.complete || profile.unlocked >= first) && !profile.cityResets[firstInCity(index-1)] && (profile.flightFailures[index] || 0) < 3;
  }

  const flightReady = index => flightPending(index) && Boolean(flightEngine());
  const flightFromShop = () => s.phase === 'shop' && s.mission === firstInCity(city()) && flightReady(city()) && !profile.flights[city()] && !cityAttempted(city());
  const flightFromVictory = () => s.phase === 'victory' && bossMission() && s.mission < store.total && flightReady(city() + 1);

  const flightPhrases = ['Escolta derribada', 'Nave derribada', 'Llegada a', 'Despegue', 'Oleada', 'Escolta', 'Lista', 'Listo',
    'Bajas', 'Vuelo', 'Derribado', 'Derribada', 'Monedas', 'Impulso', 'Esquiva'];
  // Textos del HUD del motor de vuelo (clave → es, en, fr, pt, it, ro, de, ja, zh).
  const flightTexts = {
    flightTitle: ["TRAVESÍA", "CROSSING", "TRAVERSÉE", "TRAVESSIA", "TRAVERSATA", "TRAVERSARE", "ÜBERFLUG", "航路", "远航"],
    arrival: ["LLEGADA A", "ARRIVAL AT", "ARRIVÉE À", "CHEGADA A", "ARRIVO A", "SOSIRE LA", "ANKUNFT IN", "到着:", "抵达"],
    wave: ["OLEADA", "WAVE", "VAGUE", "ONDA", "ONDATA", "VAL", "WELLE", "ウェーブ", "波次"],
    ready: ["¡LISTA!", "READY!", "PRÊTE !", "PRONTA!", "PRONTA!", "GATA!", "BEREIT!", "準備完了!", "就绪！"],
    escortDown: ["ESCOLTA ABATIDA", "ESCORT DOWN", "ESCORTE ABATTUE", "ESCOLTA ABATIDA", "SCORTA ABBATTUTA", "ESCORTĂ DOBORÂTĂ", "ESKORTE ABGESCHOSSEN", "護衛機撃墜", "护卫舰被击落"],
    down: ["TEMPLAR I DERRIBADO", "TEMPLAR I SHOT DOWN", "TEMPLAR I ABATTU", "TEMPLAR I ABATIDO", "TEMPLAR I ABBATTUTO", "TEMPLAR I DOBORÂT", "TEMPLAR I ABGESCHOSSEN", "テンプラーI 撃墜", "圣殿一号被击落"],
    flightCross: ["TRIPLE CRUZ", "TRIPLE CROSS", "TRIPLE CROIX", "CRUZ TRIPLA", "TRIPLA CROCE", "CRUCE TRIPLĂ", "DREIFACHKREUZ", "トリプルクロス", "三重十字"],
    flightDodge: ["ESQUIVA", "DODGE", "ESQUIVE", "ESQUIVA", "SCHIVATA", "ESCHIVĂ", "AUSWEICHEN", "回避", "闪避"],
    flightKills: ["BAJAS", "KILLS", "VICTOIRES", "ABATES", "ABBATTUTI", "DOBORÂȚI", "ABSCHÜSSE", "撃墜数", "击落"],
    flightBoost: ["¡IMPULSO!", "BOOST!", "POUSSÉE !", "IMPULSO!", "SPINTA!", "IMPULS!", "SCHUB!", "加速!", "加速！"],
    flightRevive: ["ESCOLTA DE VUELTA", "ESCORT IS BACK", "ESCORTE DE RETOUR", "ESCOLTA DE VOLTA", "SCORTA DI RITORNO", "ESCORTA A REVENIT", "ESKORTE ZURÜCK", "護衛機復帰", "护卫舰归队"],
    flightFinal: ["OLEADA FINAL", "FINAL WAVE", "VAGUE FINALE", "ONDA FINAL", "ONDATA FINALE", "VALUL FINAL", "LETZTE WELLE", "最終ウェーブ", "最终波次"]
  };
  const phraseRules = new Map();
  function flightText(key, fallback = '') {
    const text = String(fallback ?? '');
    if (language === 'es' || !text) return text;
    const row = flightTexts[key];
    if (row && row[0] === text) return row[localeIndex()] || text;
    let result = text;
    for (const phrase of flightPhrases) {
      const translated = loc(phrase);
      if (translated === phrase) continue;
      if (!phraseRules.has(phrase)) {
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        phraseRules.set(phrase, new RegExp('(^|[^\\p{L}])(' + escaped + ')(?=[^\\p{L}]|$)', 'giu'));
      }
      result = result.replace(phraseRules.get(phrase), (_, lead, match) =>
        lead + (match === match.toUpperCase() ? translated.toUpperCase() : translated));
    }
    return result;
  }

  function startFlight(fromIndex, after = 'shop') {
    const engine = flightEngine();
    const to = fromIndex + 1;
    if (!engine || !Number.isInteger(fromIndex) || fromIndex < 0 || to >= world.cities.length) return false;
    if (!flightReady(to)) return false;
    if (s.phase !== 'shop' || s.mission !== firstInCity(to)) reset(firstInCity(to));
    let run;
    try {
      run = engine.start({
        from: fromIndex, to, seed: seed || 1 + Math.floor(Math.random() * 1000000),
        difficulty: clamp(fromIndex / 8, 0, 1), reduced: profile.settings.reduced,
        text: flightText, onSound: name => audio.play(name)
      });
    } catch (error) {
      console.error('TEMPLAR · el vuelo no pudo iniciarse', error);
      return false;
    }
    if (!run || typeof run.step !== 'function') return false;
    clearInputs();
    particles.length = 0;
    blasts.length = 0;
    s.flight = run;
    s.flightMeta = { from: fromIndex, to, after: after === 'mission' ? 'mission' : 'shop', attempts: (profile.flightFailures[to] || 0) + 1 };
    s.phase = 'flight';
    s.noticeTime = 0;
    audio.setAmbience(false);
    audio.setFlight?.(true);
    lastView = '';
    ui();
    return true;
  }

  function retryFlight() {
    const meta = s.flightMeta;
    if (!meta) return reset(s.mission);
    if ((profile.flightFailures[meta.to] || 0) >= 3) {
      reset(firstInCity(meta.from)+missionsPerCity-1); beginMission(); ui(); return;
    }
    s.phase = 'shop';
    if (!startFlight(meta.from, meta.after)) leaveFlight(meta, false);
  }

  // Sale del vuelo hacia la nueva ciudad: su tienda/informe o el inicio normal de la misión.
  function leaveFlight(meta, arrived, coins = 0) {
    audio.setFlight?.(false);
    clearInputs();
    if (meta.after === 'mission') {
      s.flight = null;
      s.flightMeta = null;
      s.phase = 'shop';
      beginMission();
      if (arrived) say(loc('Llegada a') + ' ' + loc(world.cities[meta.to].name) + ' · +' + coins + ' ' + loc('monedas'));
    } else {
      reset(firstInCity(meta.to));
      if (arrived) say(loc('Llegada a') + ' ' + loc(world.cities[meta.to].name) + ' · +' + coins + ' ' + loc('monedas'));
    }
    lastView = '';
    ui();
  }

  function recordFlight(result) {
    const meta = s.flightMeta;
    lastFlight = {
      from: meta.from, to: meta.to, after: meta.after, attempts: meta.attempts, outcome: result?.outcome || 'down',
      coins: Number(result?.coins) || 0, defeated: Number(result?.defeated) || 0, hp: Number(result?.hp) || 0, time: Number(result?.time) || 0
    };
  }

  function arriveFlight(result) {
    const meta = s.flightMeta;
    const coins = Number.isSafeInteger(result?.coins) && result.coins > 0 ? result.coins : 0;
    recordFlight(result);
    profile.flights[meta.to] = true;
    delete profile.flightFailures[meta.to];
    profile.bank = Math.min(Number.MAX_SAFE_INTEGER, profile.bank + coins);
    cash();
    audio.play('victory');
    leaveFlight(meta, true, coins);
  }

  function stepFlight(dt) {
    const run = s.flight;
    if (!run) return;
    const input = {
      left: Boolean(down('left')), right: Boolean(down('right')), up: Boolean(down('up')), down: Boolean(down('down')),
      fire: Boolean(down('fire')), firePressed: flightEdges.fire, dodge: flightEdges.dodge, special: flightEdges.special
    };
    flightEdges.fire = flightEdges.dodge = flightEdges.special = false;
    try {
      run.step(dt, input);
    } catch (error) {
      console.error('TEMPLAR · error en el vuelo; se continúa sin él', error);
      leaveFlight(s.flightMeta, false);
      return;
    }
    const result = run.result;
    if (!result) return;
    if (result.outcome === 'arrived') arriveFlight(result);
    else {
      recordFlight(result);
      profile.flightFailures[s.flightMeta.to]=Math.min(3,(profile.flightFailures[s.flightMeta.to]||0)+1);
      cash();
      s.phase = 'flight-down';
      clearInputs();
      audio.setFlight?.(false);
      lastView = '';
      ui();
    }
  }

  function drawFlight() {
    const run = s.flight;
    g.save();
    try {
      run?.draw(g);
    } catch (error) {
      g.restore();
      g.save();
      rect(0, 0, width, height, '#0d1622');
    }
    g.restore();
    if (s.phase === 'flight-down') {
      // El motor ya muestra su cartel de derribo en el centro; aquí solo se oscurece y se ofrece el reintento.
      rect(0, 0, width, height, '#0a060a5c');
      rect(170, 206, 300, 34, '#241822f2');
      rect(170, 206, 300, 1, '#d8a868');
      rect(170, 239, 300, 1, '#d8a868');
      label('✚ ' + ((profile.flightFailures[s.flightMeta.to]||0)>=3 ? loc('Repetir misión 3').toUpperCase() : loc('Intentos restantes:').toUpperCase()+' '+(3-(profile.flightFailures[s.flightMeta.to]||0))) + ' ✚', 320, 227, 10, '#ffd7b0', 'center');
    }
  }

  function saveCheckpoint(announce = true) {
    if (!s.attempt || !['travel', 'deploy'].includes(s.phase)) {
      if (!announce) cash();
      return;
    }
    completeBlessing();
    const { attempt, phase, wave, hp, coins, earned, runSeed, runTime, defeated } = s;
    profile.checkpoints[s.mission] = {
      attempt, phase, wave, hp, coins, earned, runSeed, runTime, defeated, supportHealth: { ...s.supportHealth },
      ...(store.hasPurchasedWeapons(s.loadout) ? { loadout: clone(s.loadout) } : {})
    };
    cash();
    if (announce && !balanceWarning) audio.play('checkpoint');
  }

  function resumeCheckpoint() {
    const checkpoint = profile.checkpoints[s.mission];
    if (s.paused || !checkpoint || !['shop', 'defeat'].includes(s.phase)) return;
    if (checkpoint.retryRequired) {
      if (profile.bank < retryPrice) return;
      profile.bank -= retryPrice;
      const retries = (profile.retries[s.mission] || 0) + 1;
      if (retries === retriesBeforeReset) {
        restartCurrentCity();
        return;
      }
      profile.retries[s.mission] = retries;
      delete checkpoint.retryRequired;
      cash();
    }
    reset(s.mission);
    const { phase, ...data } = checkpoint;
    Object.assign(s, data, {
      supportHealth: { ...data.supportHealth },
      loadout: clone(profile.cityWeapons[city()] || data.loadout || store.freshLoadout())
    });
    startRoad();
    if (phase === 'deploy') {
      s.world = travelEnd;
      prepareDefense();
    }
    ui();
  }

  function restartCurrentCity() {
    const first = firstInCity(city());
    const end = first + missionsPerCity;
    for (let mission = first; mission < end; mission++) {
      delete profile.checkpoints[mission];
      delete profile.records[mission];
      delete profile.retries[mission];
      delete profile.usedInterventions[mission];
    }
    if (profile.unlocked < end) {
      profile.unlocked = first;
      profile.complete = false;
      profile.retryFocus = 0;
    } else {
      profile.cityResets[first] = first;
      profile.retryFocus = first;
    }
    cash();
    reset(first);
    say('Ciudad reiniciada · Tercer reintento · −' + retryPrice + (' '+loc('monedas')));
    ui();
  }

  function discardCheckpoint() {
    if (!profile.checkpoints[s.mission]) return;
    delete profile.checkpoints[s.mission];
    cash();
  }

  function setPause(value) {
    if (s.paused === value) return;
    if (value) previousFocus = document.activeElement;
    s.paused = value;
    paintDirty = true;
    clearInputs();
    audio.setPaused(value);
    showDragonPrompt();
    ui();
    if (document.hasFocus()) {
      if (value) $('resume').focus({ preventScroll: true });
      else if (previousFocus && !previousFocus.closest('[hidden]')) previousFocus.focus({ preventScroll: true });
    }
  }

  function say(message) {
    s.notice = loc(message);
    s.noticeTime = 3;
  }

  function clearField() {
    s.enemies.length = 0;
    s.projectiles.length = 0;
    s.hostile.length = 0;
    s.hazards.length = 0;
    s.intervention = null;
    s.dragon = null;
    s.supportSilencedUntil = 0;
    s.fireTick = {};
    s.drops.length = 0;
    s.fleeingGoblins.length = 0;
    s.noticeTime = 0;
    s.clear = 0;
    s.fired = 0;
  }

  function startRoad() {
    clearField();
    s.phase = 'travel';
    s.world = 0;
    s.spawn = 2.3;
    s.encounter = 0;
    s.goblinCount = 0;
    s.obstacles = world.obstacles(city(), route(), s.wave, s.runSeed);
    s.mines = world.mines(s.obstacles, city(), route(), s.wave, s.runSeed);
    s.player = { x: 100, y: floor, v: 0, dir: 1 };
    s.grounded = true;
    s.allies = Array.from({ length: profile.mobile }, (_, i) => ({
      id: i + 1, x: 100 - 22 * (i + 1), y: floor, v: 0, grounded: true, ready: 0
    }));
    audio.setScene(city(), 'travel');
    audio.setAmbience(true);
    // Alpha 0.59: el atlas del jefe se pide al empezar la 3.ª misión; llega mucho antes de la horda 5.
    if (bossMission()) window.TemplarBossSprites?.load(city());
  }

  function cellPos(index) {
    const row = Math.floor(index / 5);
    return { x: 57 + (index % 5) * (row ? 41 : 34), y: 242 + row * 28 };
  }

  function prepareDefense() {
    clearField();
    clearInputs();
    s.phase = 'deploy';
    s.player = { x: 105, y: floor, v: 0, dir: 1 };
    s.grounded = true;
    s.allies.forEach((ally, i) => Object.assign(ally, { x: 105 - 22 * (i + 1), y: floor, v: 0, grounded: true, ready: 0 }));
    s.slots = store.repairSlots(profile, s.slots);
    for (const id of s.slots) {
      if (id !== null) s.supportHealth[id] ??= store.supportMaxHealth;
    }
    selectedCell = null;
    audio.setAmbience(false);
    audio.play('deploy');
    saveCheckpoint();
  }

  const bossMission = () => localMission() === missionsPerCity;

  function startWave() {
    s.phase = 'combat';
    s.dragonSeen = false;
    s.noticeTime = 0;
    s.left = waveSize() + Number(s.wave === wavesPerMission && bossMission());
    s.waveTime = 0;
    s.spawn = .9;
    s.encounter = 0;
    s.goblinCount = 0;
    s.invulnerable = 0;
    s.allies = s.allies.filter(ally => ally.id < 3);
    s.slots.forEach((id, i) => {
      if (id !== null && s.supportHealth[id] > 0) s.allies.push({ id, ...cellPos(i), ready: 0 });
    });
    selectedCell = null;
    audio.setScene(city(), 'combat');
    audio.setAmbience(true);
    audio.play('wave');
  }

  function finish() {
    completeBlessing();
    clearField();
    s.phase = 'victory';
    s.banner = 0;
    s.payout = s.coins;
    const health = Math.round(s.hp);
    const time = Math.min(86_400_000, Math.max(1, Math.round(s.runTime * 1000)));
    s.medal = store.saveRecord(null, health, s.payout, time).medal;
    profile.records[s.mission] = store.saveRecord(profile.records[s.mission], health, s.payout, time);
    profile.bank = Math.min(Number.MAX_SAFE_INTEGER, profile.bank + s.payout);
    if (profile.checkpoints[s.mission]?.attempt === s.attempt) delete profile.checkpoints[s.mission];
    delete profile.usedInterventions[s.mission];
    delete profile.retries[s.mission];
    s.coins = 0;
    if (s.mission === profile.unlocked) {
      if (s.mission === store.total) profile.complete = true;
      else profile.unlocked++;
    }
    if (bossMission() && city()+1<world.cities.length) delete profile.flightFailures[city()+1];
    const first = firstInCity(city());
    if (profile.cityResets[first] === s.mission) {
      const lastInCity = localMission() === missionsPerCity;
      if (lastInCity) delete profile.cityResets[first];
      else profile.cityResets[first]++;
      if (missionCity(profile.retryFocus) === city()) profile.retryFocus = lastInCity ? 0 : s.mission + 1;
    }
    cash();
    clearInputs();
    audio.setAmbience(false);
    audio.play('victory');
  }

  function completeBlessing() {
    if (!s.blessing || s.blessing.healed) return;
    s.blessing.healed = true;
    s.hp = 100;
    say('Vitalidad restaurada');
  }

  function damage(amount, source, burn = false) {
    if (s.phase === 'defeat') return;
    if ((!burn && s.invulnerable > 0) || s.shield > 0 || (s.blessing && !s.blessing.healed)) return;
    s.hp = Math.max(0, s.hp - Math.ceil(amount));
    if (!burn) s.invulnerable = .72;
    burst(s.player.x, s.player.y - 15, '#e96368', 9);
    audio.play('hit');
    if (!s.hp) {
      s.phase = 'defeat';
      s.intervention = null;
      const checkpoint = profile.checkpoints[s.mission];
      if (checkpoint) {
        if (profile.bank >= retryPrice) checkpoint.retryRequired = true;
        else delete profile.checkpoints[s.mission];
        cash();
      }
      clearInputs();
      audio.setAmbience(false);
      audio.play('defeat');
    } else if (source) say(source);
  }

  function damageSupport(ally, amount) {
    const before = s.supportHealth[ally.id];
    if (ally.id < 3 || !(before > 0)) return;
    const remaining = Math.max(0, before - Math.ceil(amount));
    s.supportHealth[ally.id] = remaining;
    ally.hitUntil = s.clock + .2;
    burst(ally.x, ally.y - 12, '#a35c65', 4);
    if (!remaining) {
      say(loc('Apoyo')+' ' + (ally.id - 2) + ' '+loc('eliminado'));
      audio.play('hit');
    }
  }

  const unitHit = (bullet, unit) => Math.abs(bullet.x - unit.x) < 10 && Math.abs(bullet.y - (unit.y - 15)) < 14;

  function hostileDamage() {
    for (const bullet of s.hostile) {
      if (bullet.dead || bullet.life <= 0) continue;
      const explosive = /^boss\d+-(orb|meteor)$/.test(bullet.art || '');
      const explode = () => {
        if (!explosive) return;
        blast(bullet.x, bullet.y, 30, .65);
        burst(bullet.x, bullet.y, '#ffc477', 18);
        audio.play('mine');
      };
      const ally = s.allies.find(unit => s.supportHealth[unit.id] > 0 && unitHit(bullet, unit));
      if (ally) {
        bullet.dead = true;
        explode();
        damageSupport(ally, bullet.damage);
      } else if (unitHit(bullet, s.player)) {
        bullet.dead = true;
        explode();
        damage(bullet.damage);
      } else if (explosive && bullet.vy > 0 && bullet.y >= floor - 5) {
        bullet.y = floor - 5;
        explode();
        bullet.dead = true;
      }
    }
  }

  function hazardDamage() {
    for (const hazard of s.hazards) {
      const flame = hazard.kind === 'demon-flame';
      const fire = flame || hazard.kind === 'ground-fire';
      if (!fire && hazard.kind !== 'spark-burst') continue;
      if (!fire) hazard.hitTargets ??= [];
      for (const unit of [s.player, ...s.allies]) {
        const id = unit.id || 0;
        if ((id !== 0 && !(s.supportHealth[id] > 0)) || !combat.hazardHits(hazard, unit)) continue;
        if (fire) {
          if ((s.fireTick[id] || 0) > s.clock) continue;
          s.fireTick[id] = s.clock + .34;
        } else {
          if (hazard.hitTargets.includes(id)) continue;
          hazard.hitTargets.push(id);
        }
        if (id) damageSupport(unit, hazard.damage);
        else damage(hazard.damage, flame ? 'Llamas del demonio' : fire ? 'Fuego en el suelo' : 'Estallido enemigo', fire);
      }
    }
  }

  function blast(x,y,radius,duration) {
    if(blasts.length >= 24) blasts.shift();
    blasts.push({x,y,radius,duration,age:0});
  }
  function drawBlast(b) {
    const t=b.age/b.duration, r=b.radius*(.22+.78*Math.sin(Math.min(1,t*3)*Math.PI/2));
    const pixel=profile.settings.reduced?4:3;
    const colors=['#261b24','#79272a','#c74425','#f77923','#ffbd32','#ffe967','#fff8d2'];
    g.save();
    g.globalAlpha=Math.min(1,(1-t)*3);
    for(let iy=-Math.ceil(r/pixel);iy<=Math.ceil(r/pixel);iy++)for(let ix=-Math.ceil(r/pixel);ix<=Math.ceil(r/pixel);ix++){
      const x=ix*pixel,y=iy*pixel,a=Math.atan2(y,x);
      const d=Math.hypot(x,y)/(r*(1+.12*Math.cos(a*5+t*4)+.07*Math.sin(a*9)));
      if(d>1)continue;
      const c=Math.max(0,Math.min(6,Math.floor((1-d)*7)-Math.floor(Math.max(0,t-.4)*8)));
      rect(Math.round(b.x+x),Math.round(b.y+y-t*8),pixel,pixel,colors[c]);
    }
    g.restore();
  }
  function burst(x, y, color, count = 6) {
    if(count===24 && color==='#ffab53') blast(x,y,30,.65);
    const available = Math.min(profile.settings.reduced ? Math.ceil(count * .25) : count, 160 - particles.length);
    for (let i = 0; i < available; i++) particles.push({
      x, y, vx: (Math.random() - .5) * 125, vy: -Math.random() * 95,
      life: .17 + Math.random() * .39, color
    });
  }

  function fire(x, y, dir, weapon, target, audible = false) {
    const fired = combat.fire(s.projectiles, { x, y, dir, weapon, target });
    if (audible && fired) {
      burst(x, y, '#ffd18b', 4);
      audio.play(weaponSounds[weapon]);
    }
    return fired;
  }

  function terrain(entity, dt, previousY, x) {
    entity.v += 880 * dt;
    const nextY = entity.y + entity.v * dt;
    let ground = floor;
    if (s.phase === 'travel' && entity.v >= 0) {
      for (const o of s.obstacles) {
        if (o.type === 'spike' || Math.abs(o.x - x) > o.width / 2 + 5) continue;
        const artSurface = window.TemplarObstacleArt?.surface(o.city, o.missionSlot, o.type, .5 + (x - o.x) / o.width) ?? 1;
        const top = floor - (o.stack || 0) - (o.height - (o.stack || 0)) * Math.max(.85, artSurface);
        if (previousY <= top + (entity.v <= 880 * dt + .01 ? 6 : 2) && nextY >= top - .5) ground = Math.min(ground, top);
      }
    }
    entity.y = Math.min(nextY, ground);
    if (entity.y === ground) {
      if (previousY < ground - .1 && entity.v > 0) entity.landedAt = s.clock;
      entity.v = 0;
    }
    return entity.y === ground;
  }

  function roadAdvance(x, next, y) {
    for (const obstacle of s.obstacles) {
      if (obstacle.type === 'spike') continue;
      const edge = next > x ? .08 : .92;
      const surface = window.TemplarObstacleArt?.surface(obstacle.city, obstacle.missionSlot, obstacle.type, edge) ?? 1;
      const top = floor - (obstacle.stack || 0) - (obstacle.height - (obstacle.stack || 0)) * Math.max(.85, surface);
      if (y <= top + 6) continue;
      const left = obstacle.x - obstacle.width / 2;
      const right = obstacle.x + obstacle.width / 2;
      if (next > x && x <= left && next > left) next = left;
      else if (next < x && x >= right && next < right) next = right;
    }
    return next;
  }

  function movePlayer(dt) {
    const p = s.player;
    const move = Number(down('right')) - Number(down('left'));
    const previousWorld = s.world;
    if (move) p.dir = move;
    if (s.phase === 'travel') {
      s.world = roadAdvance(s.world, clamp(s.world + move * combat.playerSpeed * dt, 0, travelEnd), p.y);
      p.x = 100;
    } else p.x = clamp(p.x + move * combat.playerSpeed * dt, 15, width - 18);
    const offset = s.world - previousWorld;
    if (down('jump') && s.grounded) {
      p.v = -352;
      audio.play('jump');
    }
    s.grounded = terrain(p, dt, p.y, s.world);
    if (s.phase === 'travel') {
      const player = { x: s.world, y: p.y, floor, clock: s.clock };
      for (const o of s.obstacles) {
        if (o.type === 'spike') traps.step(o, player, travelTrapEffects);
      }
    }
    for (const ally of s.allies) {
      if (ally.id >= 3) continue;
      ally.dir = p.dir;
      const followX = p.x - p.dir * ally.id * 21;
      const previousX = ally.x;
      ally.x = clamp(ally.x + clamp(followX - ally.x, -240 * dt, 240 * dt), 12, 628);
      ally.correctingPosition = Math.abs(ally.x - previousX) > .25;
      if (p.v < -200 && ally.grounded) ally.v = -342;
      ally.grounded = terrain(ally, dt, ally.y, s.world + ally.x - p.x);
    }
    return offset;
  }

  const travelTrapEffects = {
    warn(label) {
      say(loc('Trampa:')+' ' + loc(label));
      s.noticeTime = .75;
    },
    damage
  };

  function createEnemy(kind, x, strength, variant, context) {
    const rear = kind === 'goblin' && s.goblinCount++ % 2 === 1;
    const y = kind === 'demon' ? floor - 45 : floor;
    const enemy = combat.spawn(kind, rear ? -94 : x, y, strength, variant, context);
    if (kind === 'goblin') {
      enemy.fromRear = rear;
      enemy.dir = rear ? 1 : -1;
      enemy.entryDelay = rear ? .78 : .42;
      if (rear) {
        say('¡Duende por detrás!');
        audio.play('warning');
      }
    }
    return enemy;
  }

  function spawnEnemy(dt) {
    s.spawn -= dt;
    if (s.spawn > 0) return;
    if (s.phase === 'travel') {
      if (s.enemies.length > 4) return;
      const kind = s.encounter % 4 === 1 ? 'goblin' : 'demon';
      s.enemies.push(createEnemy(kind, 612, difficulty() * .85, s.encounter));
      s.encounter++;
      s.spawn = 2.4 + (s.encounter % 3) * .3;
      return;
    }
    if (!s.left) return;
    if (s.wave === 3 && s.encounter >= 11 && !s.dragonSeen && !s.intervention) {
      startDragon();
      return;
    }
    const i = s.encounter++;
    let kind = ['merc', 'goblin', 'merc', 'pig', 'merc', 'demon', 'merc', 'pig', 'merc', 'goblin', 'merc', 'demon'][i % 12];
    if (s.wave >= 4 && i % 13 === 9) kind = 'titan';
    if (s.wave >= 2 && i % 19 === 8) kind = 'wizard';
    if (s.left === 1 && s.wave === wavesPerMission && bossMission()) kind = 'boss';
    const variant = kind === 'merc' ? Math.floor(i / 2) + city() : i + city();
    const context = { city: city(), mission: route(), wave: s.wave, horde: true };
    const enemy = createEnemy(kind, width + 18, difficulty(), variant, context);
    if (kind === 'boss') {
      window.TemplarBossSprites?.load(city());
      say(enemy.title || 'Jefe de zona en el campo');
      audio.play('boss');
    }
    s.enemies.push(enemy);
    s.left--;
    s.spawn = Math.max(.49, 1.075 - s.wave * .057 - city() * .018);
  }

  function muzzleOffset(weaponIndex, distance) {
    return Math.min(muzzle[weaponIndex], Math.max(0, Math.abs(distance) - 4));
  }

  function unitFire(unit, dir, weapon, target, audible = false) {
    const barrel = target ? muzzleOffset(weapon, target.x - unit.x) : muzzle[weapon];
    return fire(unit.x + dir * barrel, unit.y - 18, dir, weapon, target, audible);
  }

  function shotTarget(unit, weaponIndex, dir) {
    const range = combat.weapons[weaponIndex].range;
    let target = null;
    let nearest = Infinity;
    for (const enemy of s.enemies) {
      if (enemy.h <= 0 || enemy.x < 0 || enemy.x >= width) continue;
      const dx = enemy.x - unit.x;
      if (dir && dx * dir < 0) continue;
      const box = combat.enemyBounds(enemy);
      const shotY = (box.top + box.bottom) / 2 - (unit.y - 18);
      const shotX = dx - (Math.sign(dx) || dir || 1) * muzzleOffset(weaponIndex, dx);
      const distance = Math.hypot(shotX, shotY);
      if (distance <= range && distance < nearest) {
        target = enemy;
        nearest = distance;
      }
    }
    return target;
  }

  function fireWithInput(unit) {
    return down('fire') || (s.clock <= fireUntil && unit.lastFirePress !== firePress);
  }

  function armSquad(dt) {
    const p = s.player;
    const current = s.loadout.equipped[0];
    const weapon = combat.weapons[current];
    s.fired -= dt;
    if (fireWithInput(p) && s.fired <= 0) {
      const target = shotTarget(p, current, p.dir);
      p.lastFirePress = firePress;
      if (unitFire(p, p.dir, current, target, true)) p.firingUntil = s.clock + .09;
      s.fired = weapon.interval;
    }
    for (const ally of s.allies) {
      const mobile = ally.id < 3;
      if (!mobile && (s.supportHealth[ally.id] <= 0 || s.clock < s.supportSilencedUntil)) continue;
      ally.ready -= dt;
      if (ally.ready > 0 || (mobile && !fireWithInput(ally))) continue;
      const equipped = s.loadout.equipped[ally.id];
      const target = shotTarget(ally, equipped, mobile ? p.dir : 0);
      if (!target && !mobile) continue;
      ally.dir = mobile ? p.dir : target.x >= ally.x ? 1 : -1;
      if (mobile) ally.lastFirePress = firePress;
      if (unitFire(ally, ally.dir, equipped, target)) ally.firingUntil = s.clock + .09;
      ally.ready = combat.weapons[equipped].interval * (mobile ? 1.35 : 2);
    }
  }

  function stepMines(dt) {
    for (const mine of s.mines) {
      const dx = Math.abs(mine.x - s.world);
      if (mine.phase === 'idle' && dx < 26 && s.player.y > floor - 17) {
        mine.phase = 'warning';
        mine.timer = .48;
        audio.play('mine-warning');
      } else if (mine.phase === 'warning') {
        mine.timer -= dt;
        if (mine.timer > 0) continue;
        mine.phase = 'spent';
        mine.timer = .85;
        const x = mine.x - s.world + s.player.x;
        burst(x, floor - 5, '#ffc477', 18);
        audio.play('mine');
        if (Math.hypot(dx, floor - s.player.y) < 52) damage(16, 'Bomba del recorrido');
      } else if (mine.phase === 'spent' && mine.timer > 0) {
        mine.timer = Math.max(0, mine.timer - dt);
      }
    }
  }

  function contacts(e, dt) {
    const p = s.player;
    const nearX = Math.abs(e.x - p.x);
    if (e.kind === 'goblin' && nearX < 16 && p.y < e.y - 12 && p.y > e.y - 39 && p.v > 0) {
      e.h = 0;
      p.v = -236;
      return;
    }
    const wide = ['titan', 'pig', 'boss'].includes(e.kind);
    const box = combat.enemyBounds(e);
    if (p.x + 8 >= box.left && p.x - 8 <= box.right && p.y >= box.top && p.y - 30 <= box.bottom) {
      if (e.kind === 'goblin') {
        const lost = s.shield > 0 ? 0 : Math.min(s.coins, 8);
        s.coins -= lost;
        e.h = 0;
        e.stolen = true;
        if (lost) {
          if (!profile.settings.reduced) {
            s.fleeingGoblins.push({ x: e.x, y: e.y, dir: -e.dir, collectedAt: s.clock });
          }
          say(loc('El duende robó')+' ' + lost + (' '+loc('monedas')));
          audio.play('steal');
        }
      } else damage(e.touchDamage || 9);
    }
    if (e.kind !== 'goblin' && s.phase === 'combat') {
      e.supportHit = Math.max(0, (e.supportHit || 0) - dt);
      if (e.supportHit > 0) return;
      const ally = s.allies.find(a => a.id >= 3 && s.supportHealth[a.id] > 0 && Math.abs(a.x - e.x) < (wide ? 31 : 18) && Math.abs(a.y - e.y) < (wide ? 43 : 32));
      if (ally) {
        damageSupport(ally, e.touchDamage || 9);
        e.supportHit = .8;
      }
    }
  }

  function handleDrops(dt, offset) {
    for (const drop of s.drops) {
      drop.x -= offset;
      drop.age += dt;
      const p = s.player;
      const dx = p.x - drop.x;
      const dy = p.y - 10 - drop.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 45 && distance > 12) {
        drop.x += dx / distance * 190 * dt;
        drop.y += dy / distance * 190 * dt;
      }
      if (distance < 15) {
        const gain = drop.value;
        s.coins += gain;
        s.earned += gain;
        drop.age = 13;
        if (gain) audio.play('coin');
      }
    }
    s.drops = s.drops.filter(drop => drop.age < 12 && drop.x > -24 && drop.x < 690);
  }

  function castCurse() {
    const targets = s.allies.filter(ally => ally.id >= 3 && s.supportHealth[ally.id] > 0);
    if (!targets.length) return;
    s.supportSilencedUntil = s.clock + 3;
    for (const ally of targets) damageSupport(ally, Math.round(store.supportMaxHealth * .10));
    say('Maldición · Apoyos inmovilizados');
    audio.play('wizard-cast');
  }

  function startDragon() {
    const controller = !!padName;
    const keys = controller ? dragonPadKeys : dragonKeys;
    const pool = keys.slice();
    const combo = Array.from({ length: 3 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    s.dragonSeen = true;
    s.dragon = { phase: 'challenge', age: 0, combo, index: 0, controller };
    clearInputs();
    $('dragonKeys').replaceChildren(...keys.filter(key => combo.includes(key)).map(key => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.dragonKey = key;
      button.textContent = key.toUpperCase();
      button.onclick = () => pressDragonKey(key);
      return button;
    }));
    audio.play('dragon-challenge');
    showDragonPrompt();
    ui();
  }

  function showDragonPrompt() {
    const challenge = s.dragon?.phase === 'challenge' && !s.paused;
    $('dragonPrompt').hidden = !challenge;
    if (!challenge) return;
    const { age, combo, index } = s.dragon;
    $('dragonClock').value = Math.max(0, dragonWindow - age);
    const sequence = combo.slice(index).join(' ').toUpperCase();
    if ($('dragonSequence').textContent !== sequence) $('dragonSequence').textContent = sequence;
  }

  function resolveDragon(phase) {
    Object.assign(s.dragon, { phase, age: 0, impacted: false });
    if (phase === 'success') s.defeated++;
    audio.play('dragon-' + phase);
    showDragonPrompt();
    ui();
  }

  function pressDragonKey(key) {
    const dragon = s.dragon;
    if (s.paused || dragon?.phase !== 'challenge') return;
    if (key !== dragon.combo[dragon.index]) {
      resolveDragon('failure');
    } else if (++dragon.index === dragon.combo.length) {
      resolveDragon('success');
    } else {
      showDragonPrompt();
    }
  }

  function stepDragon(dt) {
    const dragon = s.dragon;
    dragon.age += dt;
    s.runTime += dt;
    if (dragon.phase === 'challenge') {
      if (dragon.age >= dragonWindow) resolveDragon('failure');
      else showDragonPrompt();
      return;
    }
    if (dragon.phase === 'failure' && !dragon.impacted && dragon.age >= dragonImpactAt) {
      dragon.impacted = true;
      s.hp = Math.ceil(s.hp / 2);
    }
    if (dragon.age >= dragonDuration[dragon.phase]) {
      s.dragon = null;
      say(dragon.phase === 'success' ? 'San Miguel ha abatido al dragón' : 'El dragón te ha arrebatado media vitalidad');
      ui();
    }
  }

  function tick(dt, realDt) {
    s.clock += dt;
    if (s.blessing) {
      s.blessing.age += dt;
      if (s.blessing.age >= blessingHealAt) completeBlessing();
      if (s.blessing.age >= blessingDuration) s.blessing = null;
    }
    if (s.phase === 'victory') s.banner = profile.settings.reduced ? 1 : Math.min(1, s.banner + dt * .64);
    if (flying()) {
      stepFlight(dt);
      return;
    }
    if (!active.includes(s.phase)) return;
    s.runTime += realDt;
    s.noticeTime = Math.max(0, s.noticeTime - dt);
    s.shield = Math.max(0, s.shield - dt);
    s.invulnerable = Math.max(0, s.invulnerable - dt);
    s.powerCooldown = Math.max(0, s.powerCooldown - dt);
    const offset = movePlayer(dt);
    for (const goblin of s.fleeingGoblins) {
      goblin.x -= offset;
      if (s.clock - goblin.collectedAt >= .16) goblin.x += goblin.dir * 260 * dt;
    }
    s.fleeingGoblins = s.fleeingGoblins.filter(goblin => s.clock - goblin.collectedAt < .55);
    if (s.phase === 'travel') stepMines(dt);
    if (s.phase === 'defeat') return;
    if (!s.clear) {
      if (s.phase === 'combat') s.waveTime += dt;
      spawnEnemy(dt);
      if (s.dragon) return;
      armSquad(dt);
      combat.move(s.projectiles, dt);
      combat.moveHostile(s.hostile, dt);
      for (const e of s.enemies) {
        if (e.h <= 0) continue;
        const attackBefore = e.attackPhase;
        const hazardCount = s.hazards.length;
        const hostileCount = s.hostile.length;
        combat.updateEnemy(e, dt, { clock: s.clock, wave: s.wave, travel: s.phase === 'travel',
          player: s.player, hostile: s.hostile, hazards: s.hazards, castCurse, advance: offset / dt });
        if (e.kind === 'boss') {
          for (let i = hostileCount; i < s.hostile.length; i++) window.TemplarBossSprites?.launch(e, s.hostile[i]);
        }
        if (e.attackPhase === 'warning' && attackBefore !== 'warning' && !e.flameAim && (e.kind === 'boss' || e.tactic)) audio.play('warning');
        if (s.hazards.length > hazardCount) {
          const kind = s.hazards[hazardCount].kind;
          const cue = kind === 'spark-burst' ? 'selfburst' : kind === 'demon-flame' ? 'demon-flame' : 'firebomb';
          audio.play(cue);
          const hazard=s.hazards[hazardCount];
          if(kind==='spark-burst' && Number.isFinite(hazard.x)) blast(hazard.x, Number.isFinite(hazard.y)?hazard.y:floor-18,24,.55);
        }
      }
      combat.hit(s.projectiles, s.enemies.filter(e => e.x >= 0 && e.x < width), burst);
      for (const e of s.enemies) {
        if (e.h > 0) contacts(e, dt);
        if (e.h <= 0) {
          if (!e.stolen) s.defeated++;
          if (!e.stolen) s.drops.push({ x: clamp(e.x, 16, 625) + offset, y: floor - 5, age: 0, value: e.kind === 'boss' ? 12 : e.kind === 'titan' ? 7 : 4 });
          if (e.kind === 'boss') window.TemplarBossSprites?.die(e, s.clock);
          burst(e.x, e.y - 16, '#ceaa7e', 9);
          audio.play('kill');
        }
      }
      s.enemies = s.enemies.filter(e => e.h > 0 && (s.phase !== 'travel' || e.x > -70 || e.fromRear));
      if (s.phase !== 'defeat') hostileDamage();
      s.projectiles = s.projectiles.filter(b => !b.dead);
      s.hostile = s.hostile.filter(b => !b.dead);
    }
    if (s.phase === 'defeat') return;
    combat.updateHazards(s.hazards, dt, offset);
    hazardDamage();
    if (s.phase === 'defeat') return;
    handleDrops(dt, offset);
    if (s.phase === 'travel' && s.world >= travelEnd) prepareDefense();
    if (s.phase === 'combat' && !s.left && !s.enemies.length) {
      if (!s.clear) {
        s.projectiles.length = 0;
        s.hostile.length = 0;
      }
      s.clear += dt;
      if (s.clear >= 3) {
        if (s.wave === wavesPerMission) finish();
        else {
          s.wave++;
          s.hp = Math.min(100, s.hp + waveRecovery);
          startRoad();
          saveCheckpoint();
        }
      }
    }
  }

  function canIntervene() {
    return fighting() && s.phase === 'combat' && !s.interventionUsed && !s.clear &&
      s.enemies.some(enemy => enemy.h > 0);
  }

  function invokeIntervention() {
    if (!canIntervene()) return;
    s.interventionUsed = true;
    s.intervention = { age: 0, struck: false, targets: [] };
    profile.usedInterventions[s.mission] = true;
    cash();
    say('Intervención celestial');
    audio.play('intervention');
    ui();
  }

  function strikeIntervention(effect) {
    effect.struck = true;
    const alive = s.enemies.filter(enemy => enemy.h > 0);
    const ordinary = alive.filter(enemy => enemy.kind !== 'boss');
    const visible = enemy => Number(enemy.x >= 0 && enemy.x < width);
    ordinary.sort((a, b) => visible(b) - visible(a) || a.h - b.h);
    const quota = Math.round((alive.length + s.left) * .70);
    const targets = ordinary.slice(0, quota);
    let remaining = quota - targets.length;
    const reserveBoss = Number(s.left > 0 && s.wave === wavesPerMission && bossMission());
    const reserveRemoved = Math.min(remaining, s.left - reserveBoss);
    remaining -= reserveRemoved;
    if (remaining > 0) targets.push(...alive.filter(enemy => enemy.kind === 'boss').slice(0, remaining));
    const canceled = reserveRemoved + Math.min(reserveBoss, quota - targets.length - reserveRemoved);
    s.left -= canceled;
    s.defeated += canceled;
    effect.targets = targets.filter(visible).map(enemy => {
      const { top, bottom } = combat.enemyBounds(enemy);
      return { x: enemy.x, y: (top + bottom) / 2 };
    });
    for (const enemy of targets) enemy.h = 0;
    say(loc('Intervención celestial')+' · ' + (targets.length + canceled) + ' '+loc('enemigos abatidos'));
    audio.play('intervention-strike');
  }

  function canUsePower(type) {
    if (!fighting() || s.coins < costs[type] || s.powerCooldown > 0) return false;
    if (type === 'blessing') return s.hp < 100 && !s.blessing;
    if (type === 'shield') return true;
    return s.enemies.length > 0 && (type !== 'air' || s.phase === 'combat');
  }

  function power(type) {
    if (!canUsePower(type)) return;
    s.coins -= costs[type];
    s.powerCooldown = type === 'air' ? 1.62 : 1.6;
    if (type === 'shield') {
      s.shield = 6;
      s.effect = null;
    } else if (type === 'blessing') {
      s.blessing = { age: 0, healed: false };
      s.effect = null;
    } else {
      s.effect = type;
      for (const e of s.enemies) {
        e.h -= type === 'drone' ? 4 : 10;
        burst(e.x, e.y - 18, type === 'drone' ? '#85d4d7' : '#ffc87f', 14);
        blast(e.x,e.y-18,type==='drone'?23:43,type==='drone'?.55:.85);
      }
    }
    say({ shield: 'Escudo activo', drone: 'Ataque de dron ejecutado', air: 'Bombardeo ejecutado', blessing: 'Bendición invocada' }[type]);
    audio.play(type);
    ui();
  }

  function spendRecruitment(price, fieldBuy) {
    const fromBank = Math.min(profile.bank, price);
    profile.bank -= fromBank;
    if (fieldBuy) s.coins -= price - fromBank;
  }

  function fallenCell() {
    if (selectedCell !== null && s.supportHealth[s.slots[selectedCell]] === 0) return selectedCell;
    return s.slots.findIndex(id => s.supportHealth[id] === 0);
  }

  function replaceSupport() {
    if (s.phase !== 'deploy' || s.paused || profile.bank + s.coins < supportPrice) return;
    const cell = fallenCell();
    if (cell < 0) return;
    const fromMission = Math.min(s.coins, supportPrice);
    s.coins -= fromMission;
    profile.bank -= supportPrice - fromMission;
    const id = s.slots[cell];
    s.supportHealth[id] = store.supportMaxHealth;
    selectedCell = cell;
    saveCheckpoint(false);
    say(unitName(id) + ' repuesto · −' + supportPrice + (' '+loc('monedas')));
    ui();
  }

  function buy(key, maximum, price) {
    const fieldBuy = key === 'support' && s.phase === 'deploy';
    const available = profile.bank + (fieldBuy ? s.coins : 0);
    if ((!fieldBuy && s.phase !== 'shop') || s.paused || profile[key] >= maximum || available < price) return;
    spendRecruitment(price, fieldBuy);
    profile[key]++;
    if (key === 'support') {
      profile.slots = store.repairSlots(profile, fieldBuy ? s.slots : profile.slots);
      s.slots = profile.slots.slice();
      unitSelect = profile.support + 2;
      if (fieldBuy) {
        s.supportHealth[unitSelect] = store.supportMaxHealth;
        selectedCell = s.slots.indexOf(unitSelect);
      }
    } else unitSelect = profile.mobile;
    weaponSelect = s.loadout.equipped[unitSelect];
    if (fieldBuy) saveCheckpoint(false);
    else cash();
    ui();
  }

  function equip() {
    if (!['shop','deploy'].includes(s.phase) || s.paused) return;
    const fieldBuy=s.phase==='deploy';
    const spec = combat.weapons[weaponSelect];
    const inventory = s.loadout.weapons[unitSelect];
    if (!spec || !inventory) return;
    if (!inventory.includes(weaponSelect)) {
      const price=weaponPrice(spec);
      if (profile.bank + (fieldBuy?s.coins:0) < price) return;
      spendRecruitment(price,fieldBuy);
      inventory.push(weaponSelect);
    }
    s.loadout.equipped[unitSelect] = weaponSelect;
    profile.cityWeapons[city()] = clone(s.loadout);
    if(fieldBuy) saveCheckpoint(false); else cash();
    ui();
  }

  function place(index) {
    if (s.phase !== 'deploy' || s.paused) return;
    if (selectedCell === null) {
      if (s.slots[index] !== null) selectedCell = index;
    } else {
      [s.slots[index], s.slots[selectedCell]] = [s.slots[selectedCell], s.slots[index]];
      profile.slots = s.slots.slice();
      selectedCell = null;
      cash();
    }
    ui();
  }

  function beginMission() {
    lastMission=s.mission;try{localStorage.setItem('templar.lastMission',String(s.mission))}catch{}
    delete profile.preparedWeapons[s.mission];
    // A fresh attempt restores the free intervention; checkpoint resumes do not.
    delete profile.usedInterventions[s.mission];
    s.interventionUsed = false;
    s.intervention = null;
    s.attempt = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    s.runSeed = seed || 1 + Math.floor(Math.random() * 1000000);
    startRoad();
    saveCheckpoint(false);
  }

  function deploy() {
    if (s.paused || s.phase === 'flight') return;
    if (s.phase === 'flight-down') retryFlight();
    else if (flightFromShop() && startFlight(city() - 1, 'mission')) return;
    else if (flightFromVictory() && startFlight(city(), 'shop')) return;
    else if (s.phase === 'shop') beginMission();
    else if (s.phase === 'deploy') startWave();
    else if (s.phase === 'victory' && s.mission === store.total) reset(s.mission);
    else if (s.phase === 'victory') reset(Math.min(s.mission + 1, profile.unlocked));
    else if (s.phase === 'defeat') {
      discardCheckpoint();
      reset(s.mission);
    }
    ui();
  }

  const unitName = id => id === 0 ? loc('Comandante') : id < 3 ? loc('Acompañante')+' ' + id : loc('Apoyo')+' ' + (id - 2);

  function options(select, choices, value) {
    const signature = JSON.stringify(choices);
    if (select.dataset.options !== signature) {
      const nodes = choices.map(([id, label, disabled]) => {
        const option = new Option(label, id);
        option.disabled = Boolean(disabled);
        return option;
      });
      select.replaceChildren(...nodes);
      select.dataset.options = signature;
    }
    select.value = String(value);
  }

  function formatTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    return Math.floor(seconds / 60) + ' min ' + String(seconds % 60).padStart(2, '0') + ' s';
  }

  function flightOrderText() {
    const meta = s.flightMeta;
    const destination = loc(world.cities[meta?.to ?? city()]?.name || '');
    if (s.phase === 'flight-down') return loc('Nave derribada') + ' · ' + ((profile.flightFailures[meta.to]||0)>=3 ? loc('Repite la misión 3') : loc('Intentos restantes:')+' '+(3-(profile.flightFailures[meta.to]||0)));
    const state = s.flight?.state || {};
    switch (state.phase) {
      case 'takeoff': return loc('Despegue hacia') + ' ' + destination;
      case 'boost': return loc('Impulso final');
      case 'arrival': case 'done': return loc('Llegada a') + ' ' + destination;
      default: return state.wave ? loc('Oleada') + ' ' + state.wave + '/' + (state.waves || 8) + ' · ' + loc('Defiende la escuadra')
        : loc('Vuelo') + ' · ' + destination;
    }
  }

  function orderText() {
    const wave = s.wave + ' '+loc('de')+' ' + wavesPerMission;
    if (flightScreen()) return flightOrderText();
    switch (s.phase) {
      case 'travel': return travelEnd - s.world <= approachDistance
        ? loc('Puesto')+' ' + wave + ' '+loc('a la vista. Avanza hasta la señal.')
        : loc('Avanza hasta el puesto de defensa')+' ' + wave + '.';
      case 'deploy': return loc('Puesto')+' ' + wave + ' '+loc('alcanzado. Prepara la defensa.');
      case 'combat': return s.clear ? loc('Horda superada. Recoge las monedas.') : loc('Horda')+' ' + wave + ' '+loc('en curso. Defiende la posición.');
      case 'victory': return loc('Misión cumplida')+' · ' + s.payout + ' '+loc('monedas ingresadas');
      case 'defeat': {
        const checkpoint = profile.checkpoints[s.mission];
        const nextRetry = (profile.retries[s.mission] || 0) + 1;
        if (checkpoint?.retryRequired) return loc('Escuadrón derrotado')+' · '+loc('Tesoro')+' ' + profile.bank + ' · '+loc('Reintento')+' ' + nextRetry + '/' + retriesBeforeReset;
        return loc('Escuadrón derrotado')+' · '+loc('Reinicia la misión desde el comienzo');
      }
      default: return loc('Prepara el escuadrón');
    }
  }

  // Contextual controller legend, shared by desktop and browser.
  function updateControlGuide() {
    const connected = !!padName;
    const guide = $('controllerGuide');
    guide.hidden = !connected;
    const labels = s.phase === 'deploy'
      ? [['D-pad','Mover cursor'],['A','Seleccionar / colocar'],['B','Cancelar'],['LB','Comprar apoyo'],['RB','Comenzar horda']]
      : flightScreen()
      ? [['LS / D-pad','Mover'],['X / RT','Fuego'],['A / LT','Esquivar'],['Y / View','Triple Cruz'],['Menu','Pausa']]
      : [['LS / D-pad','Mover'],['A','Saltar'],['X / RT','Fuego'],['B / LT','Escudo'],['Y / View','Intervención celestial'],['LB','Dron'],['RB','Aéreo'],['↑','Bendición'],['Menu','Pausa']];
    const key = JSON.stringify([connected,language,labels]);
    if (guide.dataset.key === key) return;
    guide.dataset.key = key;
    guide.replaceChildren();
    for (const [button, action] of labels) {
      const item = document.createElement('span');
      const badge = document.createElement('kbd');
      badge.textContent = button;
      badge.dataset.button = button;
      item.append(badge, document.createTextNode(' ' + loc(action)));
      guide.append(item);
    }
    $('pauseControlGuide').textContent = connected
      ? labels.map(([button,action]) => button + ' ' + loc(action)).join(' · ')
      : (flightScreen() ? $('flightKeyboardGuide') : $('landKeyboardGuide')).textContent;
  }

  function ui() {
    const status = s.noticeTime > 0 && s.phase !== 'victory' && s.phase !== 'defeat' ? s.notice : orderText();
    const powerState = Object.keys(costs).map(canUsePower);
    const interventionReady = canIntervene();
    const flightState = flightScreen() ? s.flight?.state || {} : null;
    const crossReady = flying() && flightState.crossCharge >= 1;
    const readout = flightState
      ? 'Vitalidad ' + Math.round(flightState.hp ?? 0) + '%. ' + (flightState.coins ?? 0) + ' monedas. ' + (flightState.defeated ?? 0) + ' bajas.'
      : 'Vitalidad ' + Math.round(s.hp) + '%. Horda ' + s.wave + ' de ' + wavesPerMission + '. ' + s.coins + ' monedas.';
    const pendingFlight = flightFromShop() || flightFromVictory();
    $('gameMain').classList.toggle('in-flight', flightScreen());
    const signature = JSON.stringify([
      pendingFlight, crossReady, flightState && Math.floor((flightState.crossCharge || 0) * 20),
      language, status, s.phase, s.paused, s.mission, s.slots, selectedCell, profileRevision, unitSelect, weaponSelect, readout,
      powerState, s.dragon?.phase, interventionReady, s.interventionUsed, audio.muted, audio.volume, audio.ambienceEnabled, audio.musicEnabled, audio.battleMusicEnabled, audio.musicVolume, balanceWarning, padName
    ]);
    updateControlGuide();
    if (signature === lastView) return;
    lastView = signature;
    const inShop = s.phase === 'shop';
    const inDeploy = s.phase === 'deploy';
    const checkpoint = profile.checkpoints[s.mission];
    const paidRetry = checkpoint?.retryRequired === true;
    const nextRetry = (profile.retries[s.mission] || 0) + 1;
    const record = profile.records[s.mission];
    const concluded = ['victory', 'defeat'].includes(s.phase);
    $('summary').hidden = !concluded;
    if (concluded) {
      $('resultTime').textContent = formatTime(s.runTime * 1000);
      $('resultDefeated').textContent = String(s.defeated);
      $('resultHealth').textContent = Math.round(s.hp) + '%';
      $('resultCoins').textContent = String(s.payout);
      $('resultMedal').textContent = s.medal || '—';
    }
    $('record').hidden = !record;
    $('record').textContent = record ? loc('Récord')+' · ' + record.medal + ' · ' + record.health + '% '+loc('de salud')+' · ' +
      formatTime(record.time) + ' · ' + record.coins + (' '+loc('monedas')) : '';
    $('sector').textContent = flightScreen() && s.flightMeta
      ? loc('Vuelo') + ' · ' + loc(world.cities[s.flightMeta.from].name) + ' ➜ ' + loc(world.cities[s.flightMeta.to].name)
      : loc(world.cities[city()].name) + (' · '+loc('MISIÓN')+' ') + String(localMission()).padStart(2, '0') + '/' + String(missionsPerCity).padStart(2, '0');
    $('status').textContent = status || '';
    $('error').textContent = loc(balanceWarning);
    $('shop').hidden = !inShop && !inDeploy;
    $('shop').querySelector('.campaign').hidden = !inShop;
    $('recruit').hidden = !inShop;
    $('support').hidden = !inShop;
    $('briefing').hidden = !inShop;
    if (inShop) {
      const brief = world.briefing(city(), route());
      for (const [id, field] of [['Title', 'title'], ['District', 'district'], ['Landmark', 'landmark'], ['Objective', 'objective'], ['Route', 'route'], ['Approach', 'approach']]) {
        $('briefing' + id).textContent = field === 'approach' ? localizeApproach(brief[field]) : loc(brief[field] || '');
      }
    }
    $('settings').hidden = !inShop;
    $('battleReadout').textContent = readout;
    $('captions').checked = profile.settings.captions;
    const volumePercent = Math.round(audio.volume * 100);
    $('volume').value = volumePercent;
    $('volumeValue').textContent = volumePercent + '%';
    $('ambient').checked = audio.ambienceEnabled;
    $('music').checked = audio.musicEnabled;
    $('battleMusic').checked = audio.battleMusicEnabled;
    $('battleMusic').disabled = !audio.musicEnabled;
    const musicPercent = Math.round(audio.musicVolume * 100);
    $('musicVolume').value = musicPercent;
    $('musicVolumeValue').textContent = musicPercent + '%';
    $('gamepadEnabled').checked = profile.settings.gamepad;
    $('reducedEffects').checked = profile.settings.reduced;
    $('gamepadStatus').hidden = !profile.settings.gamepad;
    $('gamepadStatus').textContent = padName
      ? 'Mando conectado · A salta · X/RT dispara · B/LT escudo · ↑ bendición · LB dron · RB aéreo · Y/View intervención · Menu pausa · Vuelo: A/LT esquiva · Y/View Triple Cruz'
      : loc('Pulsa un botón en un mando estándar conectado.');
    $('deployment').hidden = !inDeploy;
    $('controls').hidden = !playing();
    $('abilities').hidden = !playing();
    $('pauseMenu').hidden = !s.paused;
    if (s.paused) $('soundCaption').hidden = true;
    $('pause').setAttribute('aria-pressed', String(s.paused));
    $('mute').setAttribute('aria-pressed', String(audio.muted));
    $('mute').textContent = tr(audio.muted ? 12 : 11);
    $('start').hidden = playing();
    $('start').disabled = s.paused;
    $('continueCheckpoint').hidden = !checkpoint || (!inShop && s.phase !== 'defeat');
    $('continueCheckpoint').disabled = s.paused || (paidRetry && profile.bank < retryPrice);
    $('continueCheckpoint').textContent = paidRetry && nextRetry === retriesBeforeReset
      ? loc('Reiniciar ciudad')+' · ' + retryPrice + (' '+loc('monedas'))
      : checkpoint
        ? loc('Retomar horda')+' ' + checkpoint.wave + (paidRetry ? ' · ' + retryPrice + (' '+loc('monedas')) : '')
        : loc('Retomar misión');
    const retryNotice = paidRetry
      ? ' · '+loc('Reintento')+' ' + nextRetry + '/' + retriesBeforeReset + (nextRetry === retriesBeforeReset ? ' '+loc('reinicia la ciudad') : '')
      : '';
    $('checkpointNote').hidden = !checkpoint && !(inShop && pendingFlight);
    $('checkpointNote').textContent = checkpoint ? loc('Punto guardado')+' · '+loc('horda')+' ' + checkpoint.wave + ' · ' +
      (checkpoint.phase === 'deploy' ? loc('despliegue') : loc('inicio del recorrido')) + retryNotice
      : inShop && pendingFlight ? loc('Vuelo pendiente') + ' · ' + loc(world.cities[city() - 1].name) + ' ➜ ' + loc(world.cities[city()].name) : '';
    $('start').textContent = pendingFlight
      ? loc('Volar a') + ' ' + loc(world.cities[s.phase === 'victory' ? city() + 1 : city()].name)
      : {
        shop: checkpoint ? loc('Empezar de cero') : loc('Iniciar misión'), deploy: (loc('Comenzar horda')+' ') + s.wave, defeat: loc('Empezar de cero'),
        victory: s.mission === store.total ? loc('Volver a campaña') : loc('Siguiente misión'), 'flight-down': (profile.flightFailures[s.flightMeta?.to]||0)>=3 ? loc('Repetir misión 3') : loc('Reintentar vuelo')
      }[s.phase] || loc('Iniciar misión');
    Object.keys(costs).forEach((type, i) => { $(type).disabled = !powerState[i]; });
    $('intervention').disabled = flying() ? !crossReady || s.paused : !interventionReady;
    $('interventionStatus').textContent = flying()
      ? crossReady ? loc('Lista') : Math.floor(clamp(flightState.crossCharge || 0, 0, 1) * 100) + '%'
      : s.interventionUsed ? loc('Usada') : loc('Gratis');

    if (inShop) {
      options($('city'), world.cities.map((entry, i) => {
        const locked = !missionIsAvailable(firstInCity(i));
        return [i, loc(entry.name) + (locked ? ' · '+loc('Bloqueada') : ''), locked];
      }), city());
      options($('mission'), Array.from({ length: missionsPerCity }, (_, i) => {
        const id = firstInCity(city()) + i;
        const cityReset = profile.cityResets[firstInCity(city())];
        const done = cityReset ? id < cityReset : id < profile.unlocked || profile.complete;
        const locked = !missionIsAvailable(id);
        const title = loc('Misión')+' ' + (i + 1) + (i + 1 === missionsPerCity ? ' · '+loc('Jefe') : '');
        return [id, title + (done ? ' · '+loc('Completada') : locked ? ' · '+loc('Bloqueada') : ''), locked];
      }), s.mission);
      $('progress').textContent = completedMissions() + '/' + store.total + (' '+loc('misiones completadas'));
    }
    if(inShop || inDeploy) {
      $('bank').textContent = (profile.bank + (inDeploy?s.coins:0)) + (' '+loc('monedas'));
      $('recruit').disabled = profile.mobile === 2 || profile.bank < 30 || s.paused;
      $('support').disabled = profile.support === supportMax || profile.bank < supportPrice || s.paused;
      $('shopNote').textContent = profile.mobile + '/2 '+loc('móviles')+' · ' + profile.support + '/7 '+loc('apoyos');
      const units = [0, ...Array.from({ length: profile.mobile }, (_, i) => i + 1),
        ...Array.from({ length: profile.support }, (_, i) => i + 3)];
      if(!units.includes(unitSelect)){unitSelect=0;weaponSelect=s.loadout.equipped[0];}
      options($('unit'), units.map(id => [id, unitName(id)]), unitSelect);
      options($('weapon'), combat.weapons.map((spec, i) => [i, loc(spec.name) +
        (s.loadout.equipped[unitSelect] === i ? ' · '+loc('Equipada') : s.loadout.weapons[unitSelect].includes(i) ? ' · '+loc('Comprada') : ' · ' + weaponPrice(spec))]), weaponSelect);
      $('weaponDetails').textContent = loc(combat.weapons[weaponSelect].description || '');
      $('armoryScope').textContent = loc('Armas −10 % · válidas para las tres misiones de esta ciudad.');
      const owns = s.loadout.weapons[unitSelect].includes(weaponSelect);
      $('equip').textContent = owns ? loc('Equipar') : loc('Comprar y equipar');
      $('equip').disabled = s.paused || s.loadout.equipped[unitSelect] === weaponSelect || (!owns && profile.bank + (inDeploy?s.coins:0) < weaponPrice(combat.weapons[weaponSelect]));
    }

    if (inDeploy) {
      $('formationText').textContent = profile.support
        ? loc('Toca un soldado y después su nueva casilla.')
        : loc('Puedes comprar un apoyo o comenzar la horda sin él.');
      const replacementCell = fallenCell();
      const replacement = $('replaceSupport');
      replacement.hidden = replacementCell < 0;
      replacement.disabled = s.paused || replacementCell < 0 || profile.bank + s.coins < supportPrice;
      if (replacementCell >= 0) $('replaceSupportLabel').textContent = loc('Reponer')+' ' + unitName(s.slots[replacementCell]).toLowerCase();
      $('deploySupport').disabled = s.paused || profile.support >= supportMax || profile.bank + s.coins < supportPrice;
      $('deployFunds').textContent = loc('Tesoro')+' ' + profile.bank + ' · '+loc('En misión')+' ' + s.coins + ' · ' + profile.support + '/' + supportMax + ' '+loc('apoyos');
      $('unitAssignment').textContent = selectedCell === null ? '' : unitName(s.slots[selectedCell]) + ' '+loc('seleccionado');
      for (const [i, button] of [...$('grid').children].entries()) {
        const id = s.slots[i];
        const cell = (i < 5 ? loc('Fondo')+' ' : loc('Frente')+' ') + (i % 5 + 1);
        const eliminated = id !== null && s.supportHealth[id] === 0;
        button.textContent = id === null ? '·' : 'A' + (id - 2) + (eliminated ? ' ×' : '');
        button.classList.toggle('knockout', eliminated);
        button.title = id === null ? cell : cell + ' · ' + unitName(id) +
          (eliminated ? ' '+loc('eliminado') : ' · ' + s.supportHealth[id] + ' '+loc('de salud'));
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(i === selectedCell));
        button.disabled = s.paused || !profile.support;
      }
    }
  }

  function rect(x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function label(value, x, y, size = 12, color = '#ffead2', align = 'left') {
    g.font = 'bold ' + size + 'px monospace';
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(value, x, y);
  }

  function polygon(points, color, outline) {
    g.beginPath();
    points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (outline) {
      g.strokeStyle = outline;
      g.stroke();
    }
  }

  function shadow(x, y, radius, altitude = 0) {
    const spread = radius + Math.min(7, altitude * .1);
    g.save();
    g.globalAlpha = Math.max(.18, .75 - altitude * .009);
    g.fillStyle = '#100a14';
    g.beginPath();
    g.ellipse(x + radius * .18, y + .5, spread, spread * .23, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha *= .8;
    g.beginPath();
    g.ellipse(x, y - .5, radius * .64, radius * .15, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawActor(x, stage, draw) {
    if (!stage) return draw();
    const widthScale = 1.22;
    g.save();
    g.translate(x, 0);
    g.scale(widthScale, 1);
    g.translate(-x, 0);
    draw();
    g.restore();
  }

  // Pixel-perfect gold silhouette, isolated from the background and other soldiers.
  const commanderCanvas = document.createElement('canvas');
  commanderCanvas.width = commanderCanvas.height = 128;
  const commanderCtx = commanderCanvas.getContext('2d');
  const commanderOutline = document.createElement('canvas');
  commanderOutline.width = commanderOutline.height = 128;
  const commanderOutlineCtx = commanderOutline.getContext('2d');
  function drawCommander(x, y, options, visible) {
    const ctx = commanderCtx, outline = commanderOutlineCtx;
    ctx.clearRect(0, 0, 128, 128);
    art.knight(ctx, 64, 80, {...options, firing: false});
    outline.clearRect(0, 0, 128, 128);
    for (const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2],[-1,-1],[1,-1],[-1,1],[1,1]]) {
      outline.drawImage(commanderCanvas, dx, dy);
    }
    outline.globalCompositeOperation = 'source-in';
    outline.fillStyle = '#c9a34e';
    outline.fillRect(0, 0, 128, 128);
    outline.globalCompositeOperation = 'destination-out';
    outline.drawImage(commanderCanvas, 0, 0);
    outline.globalCompositeOperation = 'source-over';
    g.save();
    g.imageSmoothingEnabled = false;
    g.drawImage(commanderOutline, Math.round(x)-64, Math.round(y)-80);
    g.restore();
    if (visible) art.knight(g, x, y, options);
  }

  function soldierAnimation(unit) {
    return {
      recoil: clamp(((unit.firingUntil ?? s.clock) - s.clock) / .09, 0, 1),
      landing: clamp(1 - (s.clock - (unit.landedAt ?? -1)) / .18, 0, 1),
      verticalSpeed: unit.v
    };
  }

  function formation(stage) {
    if (stage) {
      polygon([[22, 234], [466, 234], [638, 289], [-4, 289]], '#25223327', '#dfc49797');
    } else {
      polygon([[22, 234], [466, 234], [638, 289], [625, 294], [0, 294], [-4, 289]], '#191921', '#706074');
      polygon([[22, 234], [466, 234], [638, 289], [-4, 289]], '#2b2b35df', '#ac947f');
    }
    for (let i = 0; i < 10; i++) {
      const near = 8 + i * 60;
      const far = 27 + i * 42;
      polygon([[far, 235], [far + .5, 235], [near + 1, 287], [near, 287]], '#c9ae9024');
    }
    for (let i = 0; i < 4; i++) {
      rect(23 - i * 5, 238 + i * 12, 453 + i * 43, .5, '#d8b7992c');
    }
    for (let i = 0; i < s.slots.length; i++) {
      const { x, y } = cellPos(i);
      const middle = i < 5 ? 13 : 16;
      const full = i < 5 ? 16 : 19;
      polygon([[x - middle, y - 5], [x + middle, y - 5], [x + full, y + 7], [x - full, y + 7]],
        selectedCell === i ? '#b58248b3' : '#37313967', padCell === i ? '#e5c16b' : s.slots[i] === null ? '#ac9978' : '#e9b875');
    }
    if (s.phase !== 'deploy') return;
    s.slots.forEach((id, i) => {
      if (id === null) return;
      const { x, y } = cellPos(i);
      if (s.supportHealth[id] > 0) {
        shadow(x, y, 11);
        drawActor(x, stage, () => art.knight(g, x, y, {
          clock: s.clock + id * .11, weapon: s.loadout.equipped[id], variant: id, reducedMotion: profile.settings.reduced
        }));
        supportBar(x, y, id);
      }
      label('A' + (id - 2) + (s.supportHealth[id] === 0 ? ' ×' : ''), x, y + 13, 9, '#facc8e', 'center');
    });
  }

  function supportBar(x, y, id) {
    rect(x - 11, y - 43, 22, 4, '#21151c');
    rect(x - 10, y - 42, 20 * (s.supportHealth[id] / store.supportMaxHealth), 2, '#c6a579');
  }

  function approachMarker() {
    const x = travelEnd - s.world + s.player.x;
    if (x > width + 37) return;
    rect(x - 3, 224, 6, 55, '#21212b');
    rect(x - 2, 227, 2, 50, '#706474');
    rect(x - 9, 277, 18, 3, '#19151c');
    polygon([[x - 37, 207], [x + 30, 207], [x + 39, 219], [x + 30, 231], [x - 37, 231]], '#29212a', '#b69466');
    rect(x - 35, 209, 62, 1, '#e0b787');
    rect(x - 35, 228, 62, 1, '#715749');
    polygon([[x + 23, 214], [x + 28, 214], [x + 33, 219], [x + 28, 224], [x + 23, 224], [x + 28, 219]], '#e6ae6e');
    rect(x - 32, 219, 2, 2, '#c19e77');
    label(loc('Puesto').toUpperCase()+' ' + s.wave, x - 4, 223, 8, '#ffe4bd', 'center');
  }

  function stageHud() {
    const wave = s.wave + '/' + wavesPerMission;
    rect(230, 10, 180, 34, '#14131adc');
    if (s.phase === 'travel') {
      label(loc('RECORRIDO')+' ' + wave, 320, 22, 12, '#ffe8d0', 'center');
      label(travelEnd - s.world <= approachDistance ? loc('PUESTO A LA VISTA') :
        s.obstacles.filter(o => s.world > o.x).length + '/' + s.obstacles.length + ' '+loc('OBSTÁCULOS'), 320, 34, 8, '#e1c0ae', 'center');
      rect(242, 40, 156, 2, '#59434b');
      rect(242, 40, 156 * (s.world / travelEnd), 2, '#e3b279');
    } else if (s.phase === 'deploy') {
      label(loc('Puesto').toUpperCase()+' ' + wave, 320, 22, 12, '#f7c476', 'center');
      label(loc('PREPARA LA DEFENSA'), 320, 34, 8, '#ffe8d0', 'center');
    } else if (s.phase === 'combat') {
      label((loc('HORDA')+' ') + wave, 320, 22, 12, '#ffe8d0', 'center');
      const subtitle = s.clear ? loc('RECOGE LAS MONEDAS') : s.encounter === 0 ? loc('ENEMIGOS EN APROXIMACIÓN') :
        (s.left + s.enemies.length) + ' '+loc('ENEMIGOS');
      label(subtitle, 320, 34, 8, '#e1c0ae', 'center');
    } else {
      label((loc('HORDA')+' ') + wave, 320, 22, 12, '#ffe8d0', 'center');
    }
  }

  function draw() {
    g.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    g.imageSmoothingEnabled = false;
    if (flightScreen()) {
      drawFlight();
      return;
    }
    const defense = ['deploy', 'combat', 'victory'].includes(s.phase);
    const illustrated = world.background(g, {
      city: city(), mission: route(), wave: s.wave,
      scroll: s.phase === 'travel' ? s.world : 0, clock: s.clock, defense, illustrated: true,
      reduced: profile.settings.reduced
    });
    const stage = illustrated ? window.TemplarScenery.stage : null;
    const bossSprites = window.TemplarBossSprites;
    if (bossSprites) bossSprites.actorStretch = stage ? 1.22 : 1;
    g.save();
    if (stage) {
      // Project the whole playfield together so feet, terrain and shots stay in register.
      g.translate(0, stage.groundY - floor * stage.yScale);
      g.scale(1, stage.yScale);
    }
    if (s.phase === 'deploy') formation(stage);
    if (s.phase === 'travel') {
      approachMarker();
      for (const o of s.obstacles) world.drawObstacle(g, o, o.x - s.world + s.player.x, s.clock, profile.settings.reduced);
      for (const mine of s.mines) world.drawMine(g, mine, mine.x - s.world + s.player.x, s.clock, profile.settings.reduced);
    }
    const p = s.player;
    shadow(p.x, s.grounded ? p.y : floor, 12, s.grounded ? 0 : floor - p.y);
    for (const ally of s.allies) {
      if (ally.id >= 3 && s.supportHealth[ally.id] <= 0) continue;
      const air = ally.id < 3 && !ally.grounded;
      shadow(ally.x, air ? floor : ally.y, 10, air ? floor - ally.y : 0);
    }
    for (const e of s.enemies) {
      const radius = e.kind === 'pig' ? 23 : bossSprites?.active(e) ? 40 : (e.kind === 'titan' || e.kind === 'boss') ? 19 : 10;
      shadow(e.x, e.kind === 'demon' ? floor : e.y, radius, e.kind === 'demon' ? floor - e.y : 0);
    }
    combat.drawHazards(g, s.hazards, s.clock, profile.settings.reduced);
    for (const hazard of s.hazards) {
      if (hazard.kind === 'spark-burst') art.raiderBurst(g, hazard);
    }
    for (const drop of s.drops) art.collectible(g, drop.x, drop.y, profile.settings.reduced ? 0 : s.clock);
    for (const goblin of s.fleeingGoblins) {
      drawActor(goblin.x, stage, () => art.goblinEscape(g, goblin, s.clock - goblin.collectedAt, profile.settings.reduced));
    }
    const walking = active.includes(s.phase) && !s.paused && Boolean(down('left')) !== Boolean(down('right'));
    for (const ally of s.allies) {
      if (ally.id >= 3 && s.supportHealth[ally.id] <= 0) continue;
      g.save();
      if (!profile.settings.reduced && ally.hitUntil > s.clock) g.globalAlpha = .68;
      drawActor(ally.x, stage, () => art.knight(g, ally.x, ally.y, {
        dir: ally.dir || p.dir, clock: s.clock + ally.id * .11, moving: ally.id < 3 && (walking || ally.correctingPosition),
        airborne: ally.id < 3 && !ally.grounded, weapon: s.loadout.equipped[ally.id], variant: ally.id,
        firing: ally.firingUntil > s.clock, reloading: ally.firingUntil > s.clock - .22,
        reducedMotion: profile.settings.reduced, ...soldierAnimation(ally)
      }));
      g.restore();
      if (ally.id >= 3) {
        supportBar(ally.x, ally.y, ally.id);
        if (s.clock < s.supportSilencedUntil) {
          art.wizardSeal(g, ally.x, ally.y, s.clock, profile.settings.reduced);
          label(loc('SELLADO'), ally.x, ally.y - 44, 7, '#ecb4ff', 'center');
        }
      }
    }
    for (const e of s.enemies) combat.drawIntent(g, e);
    for (const e of s.enemies) {
      drawActor(e.x, stage, () => art.enemy(g, e, s.clock, profile.settings.reduced));
      const place = e.kind === 'boss' ? bossSprites?.layout(e, width) : null;
      if (place) {
        // Alpha 0.59: rótulo, barra y retrato sobre la cabeza del jefe grande.
        const { top, barX } = place;
        label(loc(e.title || 'Jefe') + ' · '+loc('FASE')+' ' + (e.stage || 1), clamp(e.x, 100, width - 100), top - 11, 10, '#ffd89f', 'center');
        rect(barX - 36, top - 7, 72, 5, '#322430');
        rect(barX - 35, top - 6, 70 * Math.max(0, e.h) / e.maxHp, 3, e.stage === 2 ? '#e2524a' : '#d27565');
        if (place.face) bossSprites.drawFace(g, e.city, barX - 49, top - 4.5, 17, stage ? stage.yScale : 1);
      } else if (e.kind === 'boss') {
        const nameX = clamp(e.x, 100, width - 100);
        label(loc(e.title || 'Jefe') + ' · '+loc('FASE')+' ' + (e.stage || 1), nameX, e.y - 94, 10, '#ffd89f', 'center');
        rect(e.x - 26, e.y - 86, 52, 4, '#322430');
        rect(e.x - 25, e.y - 85, 50 * Math.max(0, e.h) / e.maxHp, 2, '#d27565');
      } else if (e.flash > 0 && (e.kind === 'pig' || e.kind === 'titan')) {
        const barY = e.y - (e.kind === 'titan' ? 80 : 41);
        rect(e.x - 13, barY, 26, 3, '#201424');
        rect(e.x - 12, barY + 1, Math.max(0, 24 * e.h / e.maxHp), 1.5, '#cb746b');
      }
    }
    drawActor(p.x, stage, () => drawCommander(p.x, p.y, {
      dir: p.dir, clock: s.clock, moving: walking, airborne: !s.grounded, weapon: s.loadout.equipped[0],
      firing: p.firingUntil > s.clock, reloading: p.firingUntil > s.clock - .22,
      reducedMotion: profile.settings.reduced, ...soldierAnimation(p)
    }, profile.settings.reduced || s.invulnerable <= 0 || Math.floor(s.clock * 18) % 2 === 0));
    if (s.blessing) {
      const left = p.x > 86;
      art.bishop(g, p.x + (left ? -56 : 56), floor, Math.min(1, s.blessing.age / blessingHealAt), s.clock, {
        dir: left ? 1 : -1,
        beamX: p.x,
        reducedMotion: profile.settings.reduced,
        opacity: Math.min(1, (blessingDuration - s.blessing.age) / .55)
      });
    }
    if (s.shield > 0) art.shield(g, p.x, p.y, s.shield, s.clock);
    if (s.powerCooldown > 0 && s.effect === 'air') {
      const x = (1.62 - s.powerCooldown) * (672 / 1.62);
      const pose = x < 175 ? 0 : x < 420 ? 1 : 2;
      if (!art.aircraft(g, 'plane', pose, x, 87 - (pose === 2 ? (x - 420) * .14 : 0))) {
        polygon([[x - 26, 78], [x + 29, 86], [x - 15, 91], [x - 36, 87]], '#292433', '#e6b781');
        rect(x - 43, 85, 13, 2, '#eb9466');
      }
    } else if (s.powerCooldown > .7 && s.effect === 'drone') {
      const x = 145 + (1.6 - s.powerCooldown) * 260;
      const y = 110 + (profile.settings.reduced ? 0 : Math.sin(s.clock * 11) * 3);
      const pose = s.powerCooldown > 1.4 ? 0 : s.powerCooldown > 1 ? 2 : 1;
      if (!art.aircraft(g, 'drone', pose, x, y)) {
        rect(x - 16, y, 32, 3, '#202732');
        rect(x - 6, y - 3, 12, 9, '#657d85');
        rect(x - 19, y - 4, 10, 2, '#b8d5d3');
        rect(x + 9, y - 4, 10, 2, '#b8d5d3');
        rect(x - 2, y + 3, 4, 2, '#aaffef');
      }
    }
    combat.draw(g, s.projectiles, s.clock, profile.settings.reduced);
    bossSprites?.drawEffects(g, s.clock, profile.settings.reduced, (x, paint) => drawActor(x, stage, paint));
    combat.drawHostile(g, s.hostile, s.clock, profile.settings.reduced);
    for (const b of blasts) drawBlast(b);
    for (const f of particles) rect(f.x, f.y, 2, 2, f.color);
    if (s.dragon) {
      const { phase, age } = s.dragon;
      const duration = phase === 'challenge' ? dragonWindow : dragonDuration[phase];
      art.dragonEvent(g, { phase, age, progress: Math.min(1, age / duration), reduced: profile.settings.reduced });
    }
    if (s.intervention && !s.dragon) {
      const { age, struck, targets } = s.intervention;
      art.intervention(g, age, age / interventionDuration, struck, profile.settings.reduced, targets);
    }
    g.restore();

    if (s.enemies.some(e => e.kind === 'goblin' && e.fromRear && e.x < 0)) {
      rect(8, 217, 92, 23, '#201021e8');
      polygon([[13, 228], [22, 222], [22, 234]], '#ffb578');
      label(loc('DUENDE'), 29, 232, 10, '#ffc094');
    }
    if (s.phase !== 'shop') {
      rect(10, 10, 114, 29, '#14131adc');
      label(loc('VITALIDAD'), 18, 22, 9);
      rect(18, 28, 98, 5, '#53333b');
      rect(18, 28, Math.round(.98 * s.hp), 5, '#d25559');
      stageHud();
      rect(495, 10, 135, 29, '#14131adc');
      label(s.coins + (' '+loc('MONEDAS')), 621, 22, 12, '#f7c476', 'right');
      label(loc('CAPTADAS')+' ' + s.earned, 621, 34, 8, '#e1c0ae', 'right');
    }
    if (s.phase === 'victory') {
      rect(125, 68, 390, 137, '#18131ce8');
      label(loc('Misión cumplida').toUpperCase(), 320, 98, 23, '#f6d5aa', 'center');
      label('+' + s.payout + ' '+loc('MONEDAS AL TESORO'), 320, 119, 11, '#f7c476', 'center');
      art.flag(g, 307, stage?.groundY ?? 271, s.banner, s.clock, profile.settings.reduced);
      if (bossMission()) label(completedMissions() === store.total ? loc('CAMPAÑA COMPLETADA') : loc('CIUDAD CONQUISTADA'), 320, 140, 11, '#ffe6d0', 'center');
      if (flightFromVictory()) label((loc('Volar a') + ' ' + loc(world.cities[city() + 1].name)).toUpperCase() + ' ✚', 320, 158, 10, '#9fd3ff', 'center');
    } else if (s.phase === 'defeat') {
      rect(145, 117, 350, 78, '#241822e8');
      label(loc('Escuadrón derrotado').toUpperCase(), 320, 154, 19, '#ffa18c', 'center');
      label(loc('REAGRÚPATE EN EL PUESTO DE MANDO'), 320, 175, 9, '#ffe6d0', 'center');
    }
  }

  for (let i = 0; i < store.cells; i++) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.dataset.cell = String(i);
    tile.onclick = () => place(i);
    $('grid').append(tile);
  }
  $('formationReset').onclick = () => {
    if (s.phase !== 'deploy' || s.paused) return;
    s.slots = store.repairSlots(profile, []);
    profile.slots = s.slots.slice();
    selectedCell = null;
    cash();
    ui();
  };
  $('start').onclick = deploy;
  $('pause').onclick = () => setPause(!s.paused);
  $('resume').onclick = () => setPause(false);
  $('restart').onclick = () => { if(flightScreen()){if(s.phase==='flight-down'){s.paused=false;retryFlight();}else {setPause(false);}return;} discardCheckpoint(); reset(); deploy(); };
  $('intervention').addEventListener('click', () => {
    if (flying() && !s.paused) flightEdges.special = true;
  });
  $('continueCheckpoint').onclick = resumeCheckpoint;
  $('return').onclick = () => {
    lastMission=flightScreen()&&s.flightMeta?firstInCity(s.flightMeta.from)+missionsPerCity-1:s.mission;
    try{localStorage.setItem('templar.lastMission',String(lastMission))}catch{}
    if(['travel','deploy'].includes(s.phase))saveCheckpoint(false);
    clearInputs();
    audio.setAmbience(false);
    audio.setPaused(false);
    reset(s.mission);
    $('gameMain').hidden=true;
    $('frontMenu').hidden=false;
    frontPage('frontOptions');
    $('frontContinue').focus({preventScroll:true});
  };
  $('recruit').onclick = () => buy('mobile', 2, 30);
  $('support').onclick = () => buy('support', supportMax, supportPrice);
  $('deploySupport').onclick = () => buy('support', supportMax, supportPrice);
  $('replaceSupport').onclick = replaceSupport;
  $('intervention').onclick = invokeIntervention;
  $('equip').onclick = equip;
  $('mute').onclick = () => { audio.setMuted(!audio.muted); ui(); };
  $('testaudio').onclick = async () => { $('audioStatus').textContent = await audio.test(); };
  $('city').onchange = () => {
    const index = Number($('city').value);
    if (missionIsAvailable(cityMissionLimit(index))) reset(cityMissionLimit(index));
  };
  $('mission').onchange = () => {
    const requested = Number($('mission').value);
    if (missionIsAvailable(requested)) reset(requested);
  };
  $('unit').onchange = () => {
    unitSelect = Number($('unit').value);
    weaponSelect = s.loadout.equipped[unitSelect];
    ui();
  };
  $('weapon').onchange = () => { weaponSelect = Number($('weapon').value); ui(); };
  Object.keys(costs).forEach(type => { $(type).onclick = () => power(type); });

  for (const control of document.querySelectorAll('[data-k]')) {
    control.addEventListener('pointerdown', event => {
      if (!playing() || s.paused || s.dragon) return;
      pointers.set(event.pointerId, control.dataset.k);
      if (flying()) {
        if (control.dataset.k === 'fire') flightEdges.fire = true;
        if (control.dataset.k === 'jump') flightEdges.dodge = true;
      } else if (control.dataset.k === 'fire') triggerFire();
      try { control.setPointerCapture(event.pointerId); } catch {}
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      control.addEventListener(name, event => pointers.delete(event.pointerId));
    }
  }

  const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', f: 'fire', a: 'left', d: 'right', w: 'jump' };
  const flightMap = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down',
    f: 'fire', ' ': 'dodge', Shift: 'dodge'
  };
  const gameKey = key => key.length === 1 ? key.toLowerCase() : key;
  window.addEventListener('keydown', event => {
    if (!$('frontMenu').hidden) return;
    if (event.key === 'Escape' && !event.repeat) setPause(!s.paused);
    if (s.dragon) {
      const key = gameKey(event.key);
      if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && /^[a-z]$/.test(key)) {
        event.preventDefault();
        pressDragonKey(key);
      }
      return;
    }
    if (flying()) {
      const action = flightMap[gameKey(event.key)];
      if (s.paused) return;
      if (event.key === '5' && !event.repeat) flightEdges.special = true;
      if (!action) return;
      event.preventDefault();
      keys.set(action, gameKey(event.key));
      if (!event.repeat && action in flightEdges) flightEdges[action] = true;
      return;
    }
    const ability = { 1: 'shield', 2: 'drone', 3: 'air', 4: 'blessing' }[event.key];
    if (ability && fighting() && !event.repeat) power(ability);
    if (event.key === '5' && !event.repeat) invokeIntervention();
    const key = gameKey(event.key);
    const action = map[key];
    if (action && active.includes(s.phase) && !s.paused) {
      event.preventDefault();
      keys.set(action, key);
      if (action === 'fire' && !event.repeat) triggerFire();
    }
  });
  window.addEventListener('keyup', event => {
    const key = gameKey(event.key);
    for (const table of [map, flightMap]) {
      const action = table[key];
      if (action && keys.get(action) === key) keys.delete(action);
    }
    if (flying() && (key === ' ' || key === 'Shift')) event.preventDefault();
  });
  for (const event of ['pointerup', 'click', 'keydown']) {
    document.addEventListener(event, () => { void audio.unlock(); }, { passive: true });
  }
  window.addEventListener('blur', () => {
    clearInputs();
    if (playing()) setPause(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInputs();
      if (playing()) setPause(true);
    }
  });

  function applySettings() {
    document.documentElement.classList.toggle('reduced-effects', profile.settings.reduced);
    if (!profile.settings.captions) $('soundCaption').hidden = true;
  }

  $('volume').addEventListener('change', event => { audio.setVolume(Number(event.target.value) / 100); ui(); });
  $('music').addEventListener('change', event => { audio.setMusicEnabled(event.target.checked); ui(); });
  $('battleMusic').addEventListener('change', event => { audio.setBattleMusicEnabled(event.target.checked); ui(); });
  $('musicVolume').addEventListener('change', event => { audio.setMusicVolume(Number(event.target.value) / 100); ui(); });
  $('ambient').addEventListener('change', event => { audio.setAmbienceEnabled(event.target.checked); ui(); });
  for (const [id, field] of [['reducedEffects', 'reduced'], ['gamepadEnabled', 'gamepad'], ['captions', 'captions']]) {
    $(id).addEventListener('change', event => {
      profile.settings[field] = event.target.checked;
      if (field === 'gamepad') {
        padActions.clear();
        padButtons = [];
        padName = '';
      }
      applySettings();
      cash();
      ui();
    });
  }

  let padNav = 0;
  let padCell = null;
  function controllerMenu(root, direction, confirm, back) {
    const items = Array.from(root.querySelectorAll('button, select, input, summary, a[href]')).filter(el =>
      !el.disabled && !el.closest('[hidden], [inert]') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    if (!items.length) return;
    let index = items.indexOf(document.activeElement);
    if (direction) {
      index = index < 0 ? (direction > 0 ? 0 : items.length - 1) : (index + direction + items.length) % items.length;
      items[index].focus();
    }
    if (confirm) {
      const target = items.includes(document.activeElement) ? document.activeElement : items[0];
      target.focus();
      if (target.tagName === 'SELECT') {
        target.selectedIndex = (target.selectedIndex + 1) % target.options.length;
        target.dispatchEvent(new Event('change', {bubbles:true}));
      } else target.click();
    }
    if (back) {
      const target = items.find(el => el.classList.contains('frontBack') || el.id === 'resume');
      if (target) target.click();
    }
  }
  function pollController() {
    padActions.clear();
    if (!profile.settings.gamepad || !navigator.getGamepads || !document.hasFocus()) { padButtons=[]; padName=''; padNav=0; return; }
    let pad;
    try { pad = Array.from(navigator.getGamepads()).find(device => device?.mapping === 'standard' && device.connected); }
    catch { return; }
    const previous = padButtons;
    padButtons = pad ? pad.buttons.map(button => button.pressed) : [];
    padName = pad?.id || '';
    if (!pad) { padNav=0; return; }
    const edge = index => padButtons[index] && !previous[index];
    const nav = pad.axes[1] < -.55 || pad.axes[0] < -.55 || padButtons[12] || padButtons[14] ? -1 :
      pad.axes[1] > .55 || pad.axes[0] > .55 || padButtons[13] || padButtons[15] ? 1 : 0;
    const direction = nav !== padNav ? nav : 0;
    padNav = nav;
    const intro = $('startupIntro');
    if (intro && !intro.hidden) { controllerMenu(intro, direction, edge(0), false); return; }
    if (!$('frontMenu').hidden) { controllerMenu($('frontMenu'), direction, edge(0), edge(1)); return; }
    if (edge(9)) { setPause(!s.paused); return; }
    if (s.paused) { controllerMenu($('pauseMenu'), direction, edge(0), edge(1)); return; }
    if (s.phase !== 'deploy') padCell = null;
    if (s.phase === 'deploy' && profile.support) {
      if (edge(5)) { padCell = null; selectedCell = null; $('start').focus(); ui(); return; }
      if (edge(4)) { padCell = null; selectedCell = null; $('deploySupport').focus(); ui(); return; }
      const dpad = [12,13,14,15].find(edge);
      if (dpad !== undefined) {
        if (padCell === null) padCell = Math.max(0, s.slots.findIndex(id => id !== null));
        else if (dpad === 12) padCell = Math.max(0, padCell - (padCell >= 5 ? 5 : 0));
        else if (dpad === 13) padCell = Math.min(9, padCell + (padCell < 5 ? 5 : 0));
        else if (dpad === 14 && padCell % 5 > 0) padCell--;
        else if (dpad === 15 && padCell % 5 < 4) padCell++;
        $('grid').children[padCell]?.focus({preventScroll:true});
        return;
      }
      if (padCell !== null) {
        if (edge(0)) place(padCell);
        if (edge(1)) { selectedCell = null; padCell = null; $('start').focus(); ui(); }
        return;
      }
    }
    if (!playing()) { controllerMenu($('gameMain'), direction, edge(0), edge(1)); return; }
    if (flying()) {
      if (pad.axes[0] < -.35 || padButtons[14]) padActions.add('left');
      if (pad.axes[0] > .35 || padButtons[15]) padActions.add('right');
      if (pad.axes[1] < -.35 || padButtons[12]) padActions.add('up');
      if (pad.axes[1] > .35 || padButtons[13]) padActions.add('down');
      if (padButtons[2] || padButtons[7]) padActions.add('fire');
      if (edge(2) || edge(7)) flightEdges.fire = true;
      if (edge(0) || edge(6)) flightEdges.dodge = true;
      if (edge(3) || edge(8)) flightEdges.special = true;
      return;
    }
    if (s.dragon) {
      if (s.dragon.phase === 'challenge' && s.dragon.controller) {
        const pressed = dragonPadKeys.filter((key,index)=>edge(index));
        if (pressed.length > 1) resolveDragon('failure');
        else if (pressed.length === 1) pressDragonKey(pressed[0]);
      }
      return;
    }
    if (!active.includes(s.phase)) return;
    if (pad.axes[0] < -.35 || padButtons[14]) padActions.add('left');
    if (pad.axes[0] > .35 || padButtons[15]) padActions.add('right');
    if (padButtons[0]) padActions.add('jump');
    if (padButtons[2] || padButtons[7]) padActions.add('fire');
    if (edge(2) || edge(7)) triggerFire();
    if (edge(1) || edge(6)) power('shield');
    if (edge(3) || edge(8)) invokeIntervention();
    if (edge(12)) power('blessing');
    if (edge(4)) power('drone');
    if (edge(5)) power('air');
  }

  function advance(realDt) {
    if (!$('frontMenu').hidden) return;
    if (s.paused) return;
    if (s.dragon) {
      stepDragon(realDt);
      return;
    }
    const effect = s.intervention;
    let dt = realDt;
    if (effect) {
      effect.age += realDt;
      if (!effect.struck && effect.age >= interventionStrikeAt) strikeIntervention(effect);
      if (effect.age >= interventionDuration) s.intervention = null;
      else dt *= interventionSpeed;
    }
    tick(dt, realDt);
    for(const b of blasts) b.age+=dt;
    for(let i=blasts.length-1;i>=0;i--)if(blasts[i].age>=blasts[i].duration)blasts.splice(i,1);
    for (const f of particles) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 190 * dt;
      f.life -= dt;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      if (particles[i].life <= 0) particles.splice(i, 1);
    }
  }

  if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('qa') === '1') {
    window.templarQA = {
      state: () => clone(s), stateView: () => s, profile: () => clone(profile),
      setSeed: value => { seed = Number(value) || 0; },
      advance(seconds, {render = true} = {}) {
        for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) advance(1 / 60);
        if (render) draw();
        ui();
      },
      flightPending: index => flightPending(index),
      startFlight(fromIndex = 0, after = 'shop') {
        lastView = '';
        $('frontMenu').hidden = true;
        $('gameMain').hidden = false;
        reset(firstInCity(Number(fromIndex) + 1));
        const started = startFlight(Number(fromIndex), after);
        translateMenu();
        return started;
      },
      flight() {
        if (!s.flightMeta) return null;
        const run = s.flight;
        return {
          phase: s.phase, ...clone(s.flightMeta),
          state: run?.state ? clone(run.state) : null, result: run?.result ? clone(run.result) : null,
          route: window.TemplarFlightArt?.route ? clone(window.TemplarFlightArt.route(s.flightMeta.from)) : null
        };
      },
      lastFlight: () => lastFlight && clone(lastFlight),
      skipFlight(phase) {
        if (!s.flight || typeof s.flight.skipTo !== 'function') return false;
        s.flight.skipTo(phase);
        return true;
      },
      // Alpha 0.59: planta en combate al jefe final de una ciudad (0…9) en la horda 5 de su 3.ª misión.
      async spawnBoss(cityIndex = 0, { x = width - 150, load = true } = {}) {
        const index = clamp(Math.trunc(Number(cityIndex) || 0), 0, world.cities.length - 1);
        lastView = '';
        $('frontMenu').hidden = true;
        $('gameMain').hidden = false;
        reset(firstInCity(index) + missionsPerCity - 1);
        s.wave = wavesPerMission;
        startRoad();
        s.world = travelEnd;
        prepareDefense();
        startWave();
        s.left = 0;
        s.spawn = 999;
        const loaded = load ? await window.TemplarBossSprites?.load(index) : false;
        const boss = createEnemy('boss', x, difficulty(), index, { city: index, mission: route(), wave: s.wave, horde: true });
        s.enemies.push(boss);
        translateMenu();
        ui();
        draw();
        return { city: index, title: boss.title, role: boss.role, hp: boss.h, maxHp: boss.maxHp, sprite: Boolean(loaded),
          atlas: window.TemplarBossSprites?.info(index) || null };
      },
      bossSprites: () => window.TemplarBossSprites?.info(city()) || null
    };
  }
  const captionEvents = new Set(['shield', 'drone', 'air', 'victory', 'defeat', 'wave', 'warning', 'boss', 'checkpoint', 'blessing', 'intervention', 'intervention-strike', 'wizard-cast', 'dragon-challenge', 'dragon-failure', 'dragon-success', 'selfburst', 'firebomb', 'demon-flame', 'mine-warning', 'mine',
    'flight-wave', 'flight-dragon', 'flight-damage', 'flight-powerup', 'flight-cross', 'flight-boost', 'flight-arrival', 'flight-down']);
  audio.onCue?.(({ event, label }) => {
    if (!profile.settings.captions || !captionEvents.has(event) || !label) return;
    $('soundCaption').textContent = loc(label);
    $('soundCaption').hidden = false;
    clearTimeout(captionTimer);
    captionTimer = setTimeout(() => { $('soundCaption').hidden = true; }, 1800);
  });
  const langs={
es:'Presiona barra espaciadora / toca aquí|Continuar|Reiniciar misión|Seleccionar ciudad|Idiomas|Tienda|Jugar|Atrás|Atuendos · Próximamente|Volver al juego|Pausa|Silenciar|Activar sonido',
en:'Press Space / tap here|Continue|Restart mission|Select city|Languages|Shop|Play|Back|Outfits · Coming soon|Resume game|Pause|Mute|Unmute',
fr:'Appuyez sur Espace / touchez ici|Continuer|Recommencer la mission|Choisir une ville|Langues|Boutique|Jouer|Retour|Tenues · Bientôt|Reprendre|Pause|Couper le son|Activer le son',
pt:'Pressione Espaço / toque aqui|Continuar|Reiniciar missão|Selecionar cidade|Idiomas|Loja|Jogar|Voltar|Trajes · Em breve|Retomar jogo|Pausa|Silenciar|Ativar som',
it:'Premi Spazio / tocca qui|Continua|Riavvia missione|Seleziona città|Lingue|Negozio|Gioca|Indietro|Costumi · Prossimamente|Riprendi|Pausa|Silenzia|Attiva audio',
ro:'Apasă Spațiu / atinge aici|Continuă|Repornește misiunea|Alege orașul|Limbi|Magazin|Joacă|Înapoi|Ținute · În curând|Reia jocul|Pauză|Oprește sunetul|Pornește sunetul',
de:'Leertaste drücken / hier tippen|Fortsetzen|Mission neu starten|Stadt auswählen|Sprachen|Shop|Spielen|Zurück|Outfits · Demnächst|Spiel fortsetzen|Pause|Stumm|Ton an',
ja:'スペースキー / タップ|続ける|ミッション再開|都市選択|言語|ショップ|プレイ|戻る|衣装・近日公開|ゲームに戻る|一時停止|消音|消音解除',
zh:'按空格键 / 点击这里|继续|重新开始任务|选择城市|语言|商店|开始|返回|服装 · 即将推出|返回游戏|暂停|静音|取消静音'};
let language='es',lastMission=0;
try{language=localStorage.getItem('templar.language')||'es';lastMission=Number(localStorage.getItem('templar.lastMission'))||0}catch{}
if(!langs[language])language='es';
const tr=i=>langs[language].split('|')[i];
const localeRows=[["Saltar","Jump","Sauter","Saltar","Salta","Sari","Springen","ジャンプ","跳跃"],["Fuego","Fire","Tirer","Disparar","Spara","Trage","Feuer","射撃","射击"],["Escudo","Shield","Bouclier","Escudo","Scudo","Scut","Schild","シールド","护盾"],["Dron","Drone","Drone","Drone","Drone","Dronă","Drohne","ドローン","无人机"],["Aéreo","Air strike","Frappe aérienne","Ataque aéreo","Attacco aereo","Atac aerian","Luftangriff","空爆","空袭"],["Bendición","Blessing","Bénédiction","Bênção","Benedizione","Binecuvântare","Segen","祝福","祝福"],["Intervención celestial","Divine intervention","Intervention divine","Intervenção divina","Intervento divino","Intervenție divină","Göttlicher Eingriff","神の介入","神圣干预"],["Gratis","Free","Gratuit","Grátis","Gratis","Gratuit","Kostenlos","無料","免费"],["Usada","Used","Utilisée","Usada","Usata","Folosită","Verbraucht","使用済み","已使用"],["Campaña","Campaign","Campagne","Campanha","Campagna","Campanie","Kampagne","キャンペーン","战役"],["Ciudad","City","Ville","Cidade","Città","Oraș","Stadt","都市","城市"],["Misión","Mission","Mission","Missão","Missione","Misiune","Mission","ミッション","任务"],["Tienda militar","Armory","Armurerie","Arsenal","Armeria","Arsenal","Waffenkammer","武器庫","军械库"],["Soldado","Soldier","Soldat","Soldado","Soldato","Soldat","Soldat","兵士","士兵"],["Arma","Weapon","Arme","Arma","Arma","Armă","Waffe","武器","武器"],["Apoyo","Support","Soutien","Apoio","Supporto","Sprijin","Unterstützung","支援","支援"],["Acompañante","Companion","Compagnon","Companheiro","Compagno","Însoțitor","Begleiter","仲間","队友"],["Iniciar misión","Start mission","Lancer la mission","Iniciar missão","Avvia missione","Începe misiunea","Mission starten","任務開始","开始任务"],["Empezar de cero","Start over","Recommencer","Recomeçar","Ricomincia","Reîncepe","Neu beginnen","最初から","重新开始"],["Comenzar horda","Start wave","Lancer la vague","Iniciar horda","Avvia ondata","Începe valul","Welle starten","ウェーブ開始","开始敌潮"],["Siguiente misión","Next mission","Mission suivante","Próxima missão","Missione successiva","Misiunea următoare","Nächste Mission","次の任務","下一任务"],["Volver a campaña","Return to campaign","Retour à la campagne","Voltar à campanha","Torna alla campagna","Înapoi la campanie","Zurück zur Kampagne","戦役に戻る","返回战役"],["Equipar","Equip","Équiper","Equipar","Equipaggia","Echipează","Ausrüsten","装備","装备"],["Comprar y equipar","Buy and equip","Acheter et équiper","Comprar e equipar","Compra ed equipaggia","Cumpără și echipează","Kaufen und ausrüsten","購入して装備","购买并装备"],["Despliegue terrestre","Ground deployment","Déploiement terrestre","Mobilização terrestre","Schieramento terrestre","Desfășurare terestră","Bodeneinsatz","地上配置","地面部署"],["Comprar apoyo","Buy support","Acheter du soutien","Comprar apoio","Compra supporto","Cumpără sprijin","Unterstützung kaufen","支援購入","购买支援"],["Restaurar formación","Reset formation","Rétablir la formation","Restaurar formação","Ripristina formazione","Refă formația","Formation zurücksetzen","陣形リセット","重置阵型"],["Balance de misión","Mission results","Bilan de mission","Resultados da missão","Risultati missione","Rezultate misiune","Missionsergebnis","任務結果","任务结果"],["Enemigos eliminados","Enemies defeated","Ennemis vaincus","Inimigos derrotados","Nemici sconfitti","Inamici învinși","Besiegte Gegner","撃破数","击败敌人"],["Salud final","Final health","Santé finale","Saúde final","Salute finale","Sănătate finală","Restgesundheit","残り体力","剩余生命"],["Monedas ingresadas","Coins banked","Pièces déposées","Moedas guardadas","Monete depositate","Monede economisite","Gesparte Münzen","貯蓄コイン","存入金币"],["Objetivo","Objective","Objectif","Objetivo","Obiettivo","Obiectiv","Ziel","目標","目标"],["Recorrido","Route","Parcours","Percurso","Percorso","Traseu","Route","経路","路线"],["Consejo táctico","Tactical advice","Conseil tactique","Conselho tático","Consiglio tattico","Sfat tactic","Taktischer Hinweis","戦術助言","战术建议"],["Ajustes de juego","Game settings","Paramètres du jeu","Configurações","Impostazioni","Setări joc","Spieleinstellungen","ゲーム設定","游戏设置"],["Volumen","Volume","Volume","Volume","Volume","Volum","Lautstärke","音量","音量"],["HORDA","WAVE","VAGUE","HORDA","ONDATA","VAL","WELLE","ウェーブ","敌潮"],["MONEDAS","COINS","PIÈCES","MOEDAS","MONETE","MONEDE","MÜNZEN","コイン","金币"],["MISIÓN","MISSION","MISSION","MISSÃO","MISSIONE","MISIUNE","MISSION","任務","任务"],["monedas","coins","pièces","moedas","monete","monede","Münzen","コイン","金币"],["misiones completadas","missions completed","missions terminées","missões concluídas","missioni completate","misiuni finalizate","Missionen abgeschlossen","任務完了","已完成任务"],["Esquivar", "Dodge", "Esquiver", "Esquivar", "Schiva", "Eschivează", "Ausweichen", "回避", "闪避"],["Triple Cruz", "Triple Cross", "Triple Croix", "Cruz Tripla", "Tripla Croce", "Cruce Triplă", "Dreifachkreuz", "トリプルクロス", "三重十字"],["Vuelo", "Flight", "Vol", "Voo", "Volo", "Zbor", "Flug", "飛行", "飞行"],["Volar a", "Fly to", "Voler vers", "Voar para", "Vola verso", "Zboară spre", "Fliegen nach", "飛行先:", "飞往"],["Reintentar vuelo", "Retry flight", "Réessayer le vol", "Repetir voo", "Riprova il volo", "Reîncearcă zborul", "Flug wiederholen", "飛行をやり直す", "重试飞行"],["Lista", "Ready", "Prête", "Pronta", "Pronta", "Gata", "Bereit", "準備完了", "就绪"],["Listo", "Ready", "Prêt", "Pronto", "Pronto", "Gata", "Bereit", "準備完了", "就绪"],["Despegue hacia", "Takeoff for", "Décollage vers", "Decolagem para", "Decollo verso", "Decolare spre", "Start nach", "離陸・目的地", "起飞前往"],["Despegue", "Takeoff", "Décollage", "Decolagem", "Decollo", "Decolare", "Start", "離陸", "起飞"],["Oleada", "Wave", "Vague", "Onda", "Ondata", "Val", "Welle", "ウェーブ", "波次"],["Impulso final", "Final boost", "Poussée finale", "Impulso final", "Spinta finale", "Impuls final", "Endschub", "最終加速", "最终加速"],["Impulso", "Boost", "Poussée", "Impulso", "Spinta", "Impuls", "Schub", "加速", "加速"],["Llegada a", "Arrival at", "Arrivée à", "Chegada a", "Arrivo a", "Sosire la", "Ankunft in", "到着:", "抵达"],["Nave derribada", "Ship shot down", "Vaisseau abattu", "Nave abatida", "Nave abbattuta", "Navă doborâtă", "Schiff abgeschossen", "撃墜された", "战舰被击落"],["Escolta derribada", "Escort shot down", "Escorte abattue", "Escolta abatida", "Scorta abbattuta", "Escortă doborâtă", "Eskorte abgeschossen", "護衛機撃墜", "护卫舰被击落"],["Escolta", "Escort", "Escorte", "Escolta", "Scorta", "Escortă", "Eskorte", "護衛機", "护卫舰"],["Derribado", "Shot down", "Abattu", "Abatido", "Abbattuto", "Doborât", "Abgeschossen", "撃墜", "被击落"],["Derribada", "Shot down", "Abattue", "Abatida", "Abbattuta", "Doborâtă", "Abgeschossen", "撃墜", "被击落"],["Bajas", "Kills", "Victimes", "Abates", "Abbattimenti", "Doborâri", "Abschüsse", "撃墜数", "击落"],["Monedas", "Coins", "Pièces", "Moedas", "Monete", "Monede", "Münzen", "コイン", "金币"],["Esquiva", "Dodge", "Esquive", "Esquiva", "Schivata", "Eschivă", "Ausweichen", "回避", "闪避"],["Reintenta el vuelo gratis", "Retry the flight for free", "Réessayez le vol gratuitement", "Tente o voo de novo, grátis", "Riprova il volo gratis", "Reîncearcă zborul gratuit", "Flug kostenlos wiederholen", "無料で飛行に再挑戦", "免费重试飞行"],["Vuelo pendiente", "Pending flight", "Vol en attente", "Voo pendente", "Volo in sospeso", "Zbor în așteptare", "Ausstehender Flug", "未完了の飛行", "待完成飞行"],["Defiende la escuadra", "Protect the squadron", "Protégez l'escadrille", "Proteja a esquadra", "Proteggi la squadriglia", "Apără escadrila", "Schütze die Staffel", "編隊を守れ", "保护编队"],["Vuelo: flechas o WASD · F fuego · Espacio o Shift esquiva · 5 Triple Cruz · Esc pausa", "Flight: arrows or WASD · F fire · Space or Shift dodge · 5 Triple Cross · Esc pause", "Vol : flèches ou WASD · F tirer · Espace ou Maj esquiver · 5 Triple Croix · Échap pause", "Voo: setas ou WASD · F disparar · Espaço ou Shift esquivar · 5 Cruz Tripla · Esc pausa", "Volo: frecce o WASD · F spara · Spazio o Shift schiva · 5 Tripla Croce · Esc pausa", "Zbor: săgeți sau WASD · F foc · Spațiu sau Shift eschivă · 5 Cruce Triplă · Esc pauză", "Flug: Pfeile oder WASD · F Feuer · Leertaste oder Umschalt ausweichen · 5 Dreifachkreuz · Esc Pause", "飛行: 矢印キー/WASD · F 射撃 · Space/Shift 回避 · 5 トリプルクロス · Esc 一時停止", "飞行：方向键或 WASD · F 射击 · 空格或 Shift 闪避 · 5 三重十字 · Esc 暂停"]];
localeRows.push(...[["Nueva York","New York","New York","Nova York","New York","New York","New York","ニューヨーク","纽约"],["Londres","London","Londres","Londres","Londra","Londra","London","ロンドン","伦敦"],["París","Paris","Paris","Paris","Parigi","Paris","Paris","パリ","巴黎"],["Marsella","Marseille","Marseille","Marselha","Marsiglia","Marsilia","Marseille","マルセイユ","马赛"],["Berlín","Berlin","Berlin","Berlim","Berlino","Berlin","Berlin","ベルリン","柏林"],["Milán","Milan","Milan","Milão","Milano","Milano","Mailand","ミラノ","米兰"],["Constantinopla","Constantinople","Constantinople","Constantinopla","Costantinopoli","Constantinopol","Konstantinopel","コンスタンティノープル","君士坦丁堡"],["Ceuta","Ceuta","Ceuta","Ceuta","Ceuta","Ceuta","Ceuta","セウタ","休达"],["Barcelona","Barcelona","Barcelone","Barcelona","Barcellona","Barcelona","Barcelona","バルセロナ","巴塞罗那"],["Birmingham","Birmingham","Birmingham","Birmingham","Birmingham","Birmingham","Birmingham","バーミンガム","伯明翰"],["Comandante","Commander","Commandant","Comandante","Comandante","Comandant","Kommandant","司令官","指挥官"],["Fusil","Rifle","Fusil","Fuzil","Fucile","Pușcă","Gewehr","ライフル","步枪"],["Ametralladora","Machine gun","Mitrailleuse","Metralhadora","Mitragliatrice","Mitralieră","Maschinengewehr","機関銃","机枪"],["Bazuca","Bazooka","Bazooka","Bazuca","Bazooka","Bazooka","Panzerfaust","バズーカ","火箭筒"],["Lanzallamas","Flamethrower","Lance-flammes","Lança-chamas","Lanciafiamme","Aruncător de flăcări","Flammenwerfer","火炎放射器","火焰喷射器"],["Disparo preciso de largo alcance.","Accurate long-range fire.","Tir précis à longue portée.","Tiro preciso de longo alcance.","Tiro preciso a lunga distanza.","Foc precis la distanță mare.","Präzises Feuer auf große Distanz.","長距離精密射撃。","精准远程射击。"],["Cadencia alta y fuego de supresión. Frena a la infantería.","High rate of fire and suppression. Slows infantry.","Cadence élevée et tir de suppression. Ralentit l'infanterie.","Alta cadência e fogo de supressão. Retarda a infantaria.","Cadenza elevata e fuoco di soppressione. Rallenta la fanteria.","Cadență mare și foc de suprimare. Încetinește infanteria.","Hohe Feuerrate und Sperrfeuer. Verlangsamt Infanterie.","高連射と制圧射撃。歩兵を減速させる。","高射速压制火力，减缓步兵。"],["Estallido de área contra grupos. Recarga lenta.","Area blast against groups. Slow reload.","Explosion de zone contre les groupes. Rechargement lent.","Explosão em área contra grupos. Recarga lenta.","Esplosione ad area contro gruppi. Ricarica lenta.","Explozie zonală contra grupurilor. Reîncărcare lentă.","Flächenschaden gegen Gruppen. Langsames Nachladen.","集団への範囲爆発。装填が遅い。","对群体造成范围爆炸，装填缓慢。"],["Cono de corto alcance que deja al objetivo ardiendo.","Short-range cone that sets targets ablaze.","Cône à courte portée qui enflamme la cible.","Cone de curto alcance que incendeia o alvo.","Cono a corto raggio che incendia il bersaglio.","Con la distanță mică ce incendiază ținta.","Kurzer Feuerkegel, der Ziele entzündet.","短距離の扇状攻撃で敵を燃やす。","近距离锥形攻击，点燃目标。"],["Equipada","Equipped","Équipée","Equipada","Equipaggiata","Echipată","Ausgerüstet","装備中","已装备"],["Comprada","Purchased","Achetée","Comprada","Acquistata","Cumpărată","Gekauft","購入済み","已购买"],["Bloqueada","Locked","Verrouillée","Bloqueada","Bloccata","Blocată","Gesperrt","ロック中","未解锁"],["Completada","Completed","Terminée","Concluída","Completata","Finalizată","Abgeschlossen","クリア済み","已完成"],["Jefe","Boss","Boss","Chefe","Boss","Șef","Boss","ボス","首领"],["Prepara el escuadrón","Prepare the squad","Préparez l'escouade","Prepare o esquadrão","Prepara la squadra","Pregătește echipa","Bereite den Trupp vor","部隊を準備せよ","准备小队"],["Retomar horda","Resume wave","Reprendre la vague","Retomar horda","Riprendi ondata","Reia valul","Welle fortsetzen","ウェーブ再開","继续敌潮"],["Retomar misión","Resume mission","Reprendre la mission","Retomar missão","Riprendi missione","Reia misiunea","Mission fortsetzen","任務再開","继续任务"],["Punto guardado","Checkpoint saved","Point de contrôle sauvegardé","Ponto salvo","Checkpoint salvato","Punct salvat","Kontrollpunkt gespeichert","チェックポイント保存済み","检查点已保存"],["horda","wave","vague","horda","ondata","val","Welle","ウェーブ","敌潮"],["despliegue","deployment","déploiement","mobilização","schieramento","desfășurare","Aufstellung","配置","部署"],["inicio del recorrido","route start","début du parcours","início do percurso","inizio percorso","începutul traseului","Streckenbeginn","ルート開始","路线起点"],["móviles","mobile units","mobiles","móveis","mobili","mobile","mobile Einheiten","機動兵","机动单位"],["apoyos","support units","soutiens","apoios","supporti","sprijin","Unterstützung","支援兵","支援单位"],["Armas −10 % · válidas para las tres misiones de esta ciudad.","Weapons −10% · valid for all three missions in this city.","Armes −10 % · valables pour les trois missions de cette ville.","Armas −10% · válidas nas três missões desta cidade.","Armi −10% · valide per le tre missioni della città.","Arme −10% · valabile în toate cele trei misiuni ale orașului.","Waffen −10 % · für alle drei Missionen dieser Stadt gültig.","武器10%割引・この都市の3任務で有効。","武器九折 · 适用于本城市三项任务。"],["Créditos del videojuego","Game credits","Crédits du jeu","Créditos do jogo","Crediti del gioco","Creditele jocului","Spielmitwirkende","ゲームクレジット","游戏制作人员"],["concepto, dirección creativa, diseño y desarrollo.","concept, creative direction, design and development.","concept, direction créative, conception et développement.","conceito, direção criativa, design e desenvolvimento.","concept, direzione creativa, design e sviluppo.","concept, direcție creativă, design și dezvoltare.","Konzept, kreative Leitung, Design und Entwicklung.","企画、クリエイティブディレクション、デザイン、開発。","概念、创意指导、设计和开发。"],["Banda sonora:","Soundtrack:","Bande originale :","Trilha sonora:","Colonna sonora:","Coloană sonoră:","Soundtrack:","サウンドトラック：","原声音乐："],["Percusión de asedio:","Siege percussion:","Percussions de siège :","Percussão de cerco:","Percussioni d'assedio:","Percuție de asediu:","Belagerungstrommeln:","攻城戦の打楽器：","攻城打击乐："],["Fuente y derechos","Source and rights","Source et droits","Fonte e direitos","Fonte e diritti","Sursă și drepturi","Quelle und Rechte","出典と権利","来源与权利"],["Fuente 1","Source 1","Source 1","Fonte 1","Fonte 1","Sursă 1","Quelle 1","出典1","来源1"],["Fuente 2","Source 2","Source 2","Fonte 2","Fonte 2","Sursă 2","Quelle 2","出典2","来源2"]]);
localeRows.push(...[["Charlvera (campaña terrestre); Nickpanek — Gregorian Chant – Private Prayer to Mary (menú); The_Mountain (campaña aérea).","Charlvera (ground campaign); Nickpanek — Gregorian Chant – Private Prayer to Mary (menu); The_Mountain (air campaign).","Charlvera (campagne terrestre); Nickpanek — Gregorian Chant – Private Prayer to Mary (menu); The_Mountain (campagne aérienne).","Charlvera (campanha terrestre); Nickpanek — Gregorian Chant – Private Prayer to Mary (menu); The_Mountain (campanha aérea).","Charlvera (campagna terrestre); Nickpanek — Gregorian Chant – Private Prayer to Mary (menu); The_Mountain (campagna aerea).","Charlvera (campanie terestră); Nickpanek — Gregorian Chant – Private Prayer to Mary (meniu); The_Mountain (campanie aeriană).","Charlvera (Bodenkampagne); Nickpanek — Gregorian Chant – Private Prayer to Mary (Menü); The_Mountain (Luftkampagne).","Charlvera（地上戦）；Nickpanek — Gregorian Chant – Private Prayer to Mary（メニュー）；The_Mountain（空中戦）。","Charlvera（地面战役）；Nickpanek — Gregorian Chant – Private Prayer to Mary（菜单）；The_Mountain（空中战役）。"],["Membeth, grabación de 2010 dedicada al dominio público.","Membeth, 2010 recording dedicated to the public domain.","Membeth, enregistrement de 2010 dédié au domaine public.","Membeth, gravação de 2010 dedicada ao domínio público.","Membeth, registrazione del 2010 dedicata al pubblico dominio.","Membeth, înregistrare din 2010 dedicată domeniului public.","Membeth, Aufnahme von 2010, der Gemeinfreiheit gewidmet.","Membeth、2010年録音、パブリックドメインに提供。","Membeth，2010年录音，献予公有领域。"],["ultradust — Frame Drum Loop 2 y Nanta Drum loop 1; tempo ajustado, ecualización, mezcla y edición del bucle.","ultradust — Frame Drum Loop 2 and Nanta Drum loop 1; tempo adjustment, equalization, mixing and loop editing.","ultradust — Frame Drum Loop 2 et Nanta Drum loop 1 ; tempo ajusté, égalisation, mixage et montage de boucle.","ultradust — Frame Drum Loop 2 e Nanta Drum loop 1; ajuste de tempo, equalização, mistura e edição do loop.","ultradust — Frame Drum Loop 2 e Nanta Drum loop 1; tempo adattato, equalizzazione, missaggio e montaggio del loop.","ultradust — Frame Drum Loop 2 și Nanta Drum loop 1; tempo ajustat, egalizare, mixaj și editarea buclei.","ultradust — Frame Drum Loop 2 und Nanta Drum loop 1; Tempoanpassung, Equalizer, Mischung und Loop-Bearbeitung.","ultradust — Frame Drum Loop 2 と Nanta Drum loop 1；テンポ調整、イコライザー、ミックス、ループ編集。","ultradust — Frame Drum Loop 2 和 Nanta Drum loop 1；节奏调整、均衡、混音及循环编辑。"]]);
localeRows.push(...[["Reintento","Retry","Nouvel essai","Nova tentativa","Tentativo","Reîncercare","Versuch","再試行","重试"],["reinicia la ciudad","resets the city","réinitialise la ville","reinicia a cidade","riavvia la città","resetează orașul","setzt die Stadt zurück","都市をリセット","重置城市"],["Reiniciar ciudad","Restart city","Recommencer la ville","Reiniciar cidade","Riavvia città","Repornește orașul","Stadt neu starten","都市を再開","重启城市"],["Repetir misión 3","Replay mission 3","Rejouer la mission 3","Repetir missão 3","Ripeti missione 3","Repetă misiunea 3","Mission 3 wiederholen","任務3を再プレイ","重玩任务3"],["Puesto","Outpost","Poste","Posto","Postazione","Post","Posten","拠点","据点"],["a la vista. Avanza hasta la señal.","in sight. Advance to the marker.","en vue. Avancez jusqu'au repère.","à vista. Avance até o sinal.","in vista. Avanza fino al segnale.","în vedere. Avansează până la marcaj.","in Sicht. Gehe bis zur Markierung.","発見。目印まで進め。","已发现。前进至标记。"],["Avanza hasta el puesto de defensa","Advance to defense outpost","Avancez jusqu'au poste de défense","Avance até o posto de defesa","Avanza alla postazione difensiva","Avansează până la postul defensiv","Rücke zum Verteidigungsposten vor","防衛拠点へ進め","前往防御据点"],["alcanzado. Prepara la defensa.","reached. Prepare the defense.","atteint. Préparez la défense.","alcançado. Prepare a defesa.","raggiunta. Prepara la difesa.","atins. Pregătește apărarea.","erreicht. Bereite die Verteidigung vor.","到着。防衛を準備せよ。","已抵达。准备防御。"],["Horda superada. Recoge las monedas.","Wave cleared. Collect the coins.","Vague repoussée. Ramassez les pièces.","Horda superada. Recolha as moedas.","Ondata superata. Raccogli le monete.","Val respins. Adună monedele.","Welle besiegt. Sammle die Münzen.","ウェーブ突破。コインを集めよ。","敌潮已击退。收集金币。"],["Horda","Wave","Vague","Horda","Ondata","Val","Welle","ウェーブ","敌潮"],["en curso. Defiende la posición.","in progress. Defend the position.","en cours. Défendez la position.","em curso. Defenda a posição.","in corso. Difendi la posizione.","în curs. Apără poziția.","läuft. Verteidige die Position.","進行中。陣地を守れ。","进行中。守住阵地。"],["de","of","sur","de","di","din","von","/","/"],["Misión cumplida","Mission accomplished","Mission accomplie","Missão cumprida","Missione compiuta","Misiune îndeplinită","Mission erfüllt","任務達成","任务完成"],["monedas ingresadas","coins banked","pièces déposées","moedas depositadas","monete depositate","monede depuse","Münzen eingezahlt","コイン入金","金币入库"],["Escuadrón derrotado","Squad defeated","Escouade vaincue","Esquadrão derrotado","Squadra sconfitta","Echipă învinsă","Trupp besiegt","部隊敗北","小队战败"],["Tesoro","Treasury","Trésor","Tesouro","Tesoro","Tezaur","Schatzkammer","宝庫","金库"],["Reinicia la misión desde el comienzo","Restart the mission from the beginning","Recommencez la mission depuis le début","Reinicie a missão do início","Riavvia la missione dall'inizio","Repornește misiunea de la început","Starte die Mission von vorn","任務を最初から再開","从头重启任务"],["Toca un soldado y después su nueva casilla.","Select a soldier, then their new slot.","Sélectionnez un soldat puis sa nouvelle case.","Selecione um soldado e depois sua nova posição.","Seleziona un soldato e poi la nuova casella.","Selectează un soldat, apoi noua poziție.","Wähle einen Soldaten und dann sein neues Feld.","兵士を選び、移動先を選択。","选择士兵，再选择新位置。"],["Puedes comprar un apoyo o comenzar la horda sin él.","Buy a support unit or start the wave without one.","Achetez un soutien ou lancez la vague sans lui.","Compre um apoio ou inicie a horda sem ele.","Acquista un supporto o avvia l'ondata senza.","Cumpără sprijin sau începe valul fără el.","Kaufe Unterstützung oder starte die Welle ohne sie.","支援兵を購入するか、そのまま開始。","购买支援单位或直接开始敌潮。"],["Mover cursor","Move cursor","Déplacer le curseur","Mover cursor","Sposta cursore","Mută cursorul","Cursor bewegen","カーソル移動","移动光标"],["Seleccionar / colocar","Select / place","Sélectionner / placer","Selecionar / posicionar","Seleziona / posiziona","Selectează / plasează","Auswählen / platzieren","選択／配置","选择／放置"],["Cancelar","Cancel","Annuler","Cancelar","Annulla","Anulează","Abbrechen","キャンセル","取消"],["Mover","Move","Déplacer","Mover","Muovi","Mișcă","Bewegen","移動","移动"],["En misión","In mission","En mission","Em missão","In missione","În misiune","In Mission","任務中","任务中"],["seleccionado","selected","sélectionné","selecionado","selezionato","selectat","ausgewählt","選択済み","已选择"]]);
localeRows.push(...[["RECORRIDO","ROUTE","PARCOURS","PERCURSO","PERCORSO","TRASEU","STRECKE","ルート","路线"],["PUESTO A LA VISTA","OUTPOST IN SIGHT","POSTE EN VUE","POSTO À VISTA","POSTAZIONE IN VISTA","POST ÎN VEDERE","POSTEN IN SICHT","拠点発見","发现据点"],["PREPARA LA DEFENSA","PREPARE THE DEFENSE","PRÉPAREZ LA DÉFENSE","PREPARE A DEFESA","PREPARA LA DIFESA","PREGĂTEȘTE APĂRAREA","VERTEIDIGUNG VORBEREITEN","防衛準備","准备防御"],["SELLADO","SEALED","SCELLÉ","SELADO","SIGILLATO","SIGILAT","VERSIEGELT","封印","封印"],["FASE","PHASE","PHASE","FASE","FASE","FAZĂ","PHASE","段階","阶段"],["DUENDE","GOBLIN","GOBELIN","DUENDE","GOBLIN","SPIRIDUȘ","KOBOLD","ゴブリン","哥布林"],["VITALIDAD","VITALITY","VITALITÉ","VITALIDADE","VITALITÀ","VITALITATE","VITALITÄT","生命力","生命值"],["CAPTADAS","COLLECTED","COLLECTÉES","RECOLHIDAS","RACCOLTE","COLECTATE","GESAMMELT","収集","已收集"],["MONEDAS AL TESORO","COINS TO TREASURY","PIÈCES AU TRÉSOR","MOEDAS AO TESOURO","MONETE AL TESORO","MONEDE ÎN TEZAUR","MÜNZEN IN DIE SCHATZKAMMER","宝庫へコイン","金币入库"],["CAMPAÑA COMPLETADA","CAMPAIGN COMPLETE","CAMPAGNE TERMINÉE","CAMPANHA CONCLUÍDA","CAMPAGNA COMPLETATA","CAMPANIE FINALIZATĂ","KAMPAGNE ABGESCHLOSSEN","戦役完了","战役完成"],["CIUDAD CONQUISTADA","CITY CONQUERED","VILLE CONQUISE","CIDADE CONQUISTADA","CITTÀ CONQUISTATA","ORAȘ CUCERIT","STADT EROBERT","都市制圧","城市已攻占"],["REAGRÚPATE EN EL PUESTO DE MANDO","REGROUP AT COMMAND POST","REGROUPEZ-VOUS AU POSTE DE COMMANDEMENT","REAGRUPA NO POSTO DE COMANDO","RAGGRUPPATI AL POSTO DI COMANDO","REGRUPEAZĂ-TE LA POSTUL DE COMANDĂ","AM KOMMANDOPOSTEN SAMMELN","司令部で再編成","在指挥所重整"],["Récord","Record","Record","Recorde","Record","Record","Rekord","記録","纪录"],["de salud","health","de santé","de saúde","di salute","sănătate","Gesundheit","体力","生命值"],["El navegador no pudo guardar los cambios.","The browser could not save changes.","Le navigateur n’a pas pu enregistrer les modifications.","O navegador não conseguiu salvar as alterações.","Il browser non ha potuto salvare le modifiche.","Browserul nu a putut salva modificările.","Der Browser konnte die Änderungen nicht speichern.","変更を保存できませんでした。","浏览器无法保存更改。"],["Reponer","Replace","Remplacer","Repor","Sostituire","Înlocuiește","Ersetzen","補充","补充"],["Fondo","Rear","Arrière","Retaguarda","Retrovia","Spate","Hinten","後列","后排"],["Frente","Front","Avant","Frente","Fronte","Față","Vorne","前列","前排"],["eliminado","eliminated","éliminé","eliminado","eliminato","eliminat","ausgeschaltet","戦闘不能","已消灭"]]);
localeRows.push(...[["Primer relevo","First relief","Première relève","Primeiro revezamento","Primo cambio","Primul schimb","Erste Ablösung","最初の交代","首次换防"],["A través del hierro","Through the iron","À travers le fer","Através do ferro","Attraverso il ferro","Prin fier","Durch das Eisen","鉄の向こうへ","穿越钢铁"],["La última torre","The last tower","La dernière tour","A última torre","L'ultima torre","Ultimul turn","Der letzte Turm","最後の塔","最后之塔"],["La primera dársena","The first dock","Le premier bassin","A primeira doca","La prima darsena","Primul bazin portuar","Das erste Hafenbecken","最初の船渠","首个港池"],["Piedra bajo vigilancia","Stone under watch","La pierre sous surveillance","Pedra sob vigilância","Pietra sotto sorveglianza","Piatra sub pază","Stein unter Bewachung","監視下の石壁","警戒中的石墙"],["La llave del estrecho","The key to the strait","La clé du détroit","A chave do estreito","La chiave dello stretto","Cheia strâmtorii","Der Schlüssel zur Meerenge","海峡の鍵","海峡之钥"],["Entrada de levante","Eastern approach","L'entrée du levant","Entrada do levante","Ingresso da levante","Intrarea dinspre răsărit","Östlicher Zugang","東からの進入","东方入口"],["Azoteas del ensanche","Rooftops of the Eixample","Les toits de l'Eixample","Telhados do Eixample","Tetti dell'Eixample","Acoperișurile din Eixample","Dächer des Eixample","アシャンプラの屋上","扩展区屋顶"],["La puerta del castillo","The castle gate","La porte du château","O portão do castelo","La porta del castello","Poarta castelului","Das Burgtor","城門","城堡之门"],["El muelle sin campanas","The silent dock","Le quai sans cloches","O cais sem sinos","Il molo senza campane","Cheiul fără clopote","Der Kai ohne Glocken","鐘のない波止場","无钟码头"],["El reloj de la ribera","The riverside clock","L'horloge de la rive","O relógio da margem","L'orologio sul fiume","Ceasul de pe mal","Die Uhr am Flussufer","川辺の時計","河畔之钟"],["La última almena","The last battlement","Le dernier créneau","A última ameia","L'ultimo merlo","Ultimul crenel","Die letzte Zinne","最後の胸壁","最后的城垛"],["Las primeras esclusas","The first locks","Les premières écluses","As primeiras eclusas","Le prime chiuse","Primele ecluze","Die ersten Schleusen","最初の水門","首批船闸"],["Humo sobre los almacenes","Smoke over the warehouses","Fumée sur les entrepôts","Fumaça sobre os armazéns","Fumo sui magazzini","Fum deasupra depozitelor","Rauch über den Lagerhäusern","倉庫に立つ煙","仓库上空的烟雾"],["La última esclusa","The last lock","La dernière écluse","A última eclusa","L'ultima chiusa","Ultima ecluză","Die letzte Schleuse","最後の水門","最后的船闸"],["La orilla de los faroles","The lantern-lit bank","La rive aux lanternes","A margem das lanternas","La riva delle lanterne","Malul felinarelor","Das Ufer der Laternen","灯籠の河岸","灯火河岸"],["Plomo sobre las mansardas","Lead over the mansards","Du plomb sur les mansardes","Chumbo sobre as mansardas","Piombo sulle mansarde","Plumb peste mansarde","Blei über den Mansarden","マンサード屋根に降る鉛","阁楼上的铅雨"],["El arco al amanecer","The arch at dawn","L'arc à l'aube","O arco ao amanhecer","L'arco all'alba","Arcul în zori","Der Bogen im Morgengrauen","夜明けの凱旋門","黎明之门"],["El faro entre velas","The lighthouse among sails","Le phare parmi les voiles","O farol entre velas","Il faro tra le vele","Farul printre pânze","Der Leuchtturm zwischen Segeln","帆の間の灯台","帆影中的灯塔"],["Tejados sobre el puerto","Rooftops above the port","Les toits au-dessus du port","Telhados sobre o porto","Tetti sopra il porto","Acoperișuri deasupra portului","Dächer über dem Hafen","港を見下ろす屋根","港湾屋顶"],["El último faro","The last lighthouse","Le dernier phare","O último farol","L'ultimo faro","Ultimul far","Der letzte Leuchtturm","最後の灯台","最后的灯塔"],["La ribera partida","The broken riverbank","La rive brisée","A margem partida","La riva spezzata","Malul rupt","Das gebrochene Flussufer","分断された河岸","破碎河岸"],["La luz del este","The light of the east","La lumière de l'est","A luz do leste","La luce dell'est","Lumina estului","Das Licht des Ostens","東の光","东方之光"],["La puerta de piedra","The stone gate","La porte de pierre","O portão de pedra","La porta di pietra","Poarta de piatră","Das steinerne Tor","石の門","石门"],["El agua bajo los arcos","Water beneath the arches","L'eau sous les arches","A água sob os arcos","L'acqua sotto gli archi","Apa sub arcade","Wasser unter den Bögen","アーチの下の水","拱门下的水"],["Las agujas de mármol","The marble spires","Les flèches de marbre","As agulhas de mármore","Le guglie di marmo","Turlele de marmură","Die Marmorspitzen","大理石の尖塔","大理石尖塔"],["El último arco de Milán","The last arch of Milan","Le dernier arc de Milan","O último arco de Milão","L'ultimo arco di Milano","Ultimul arc al Milanului","Der letzte Bogen von Mailand","ミラノ最後のアーチ","米兰最后的拱门"],["Las boyas del amanecer","The buoys at dawn","Les bouées de l'aube","As boias do amanhecer","Le boe dell'alba","Geamandurile zorilor","Die Bojen im Morgengrauen","夜明けのブイ","黎明浮标"],["Las cúpulas de la colina","The domes on the hill","Les coupoles de la colline","As cúpulas da colina","Le cupole sulla collina","Cupolele de pe colină","Die Kuppeln auf dem Hügel","丘のドーム","山丘穹顶"],["La última cruzada","The last crusade","La dernière croisade","A última cruzada","L'ultima crociata","Ultima cruciadă","Der letzte Kreuzzug","最後の十字軍","最后的十字军东征"],["Cruces escalonados","Stepped crossings","Passages à degrés","Travessias escalonadas","Attraversamenti a gradini","Traversări în trepte","Gestufte Übergänge","段差のある通路","阶梯通道"],["Calles y patios","Streets and courtyards","Rues et cours","Ruas e pátios","Strade e cortili","Străzi și curți","Straßen und Höfe","街路と中庭","街道与庭院"],["Muelles","Docks","Quais","Docas","Moli","Cheiuri","Hafenkais","波止場","码头"],["Azoteas","Rooftops","Toits","Telhados","Tetti","Acoperișuri","Dächer","屋上","屋顶"],["Barricadas","Barricades","Barricades","Barricadas","Barricate","Baricade","Barrikaden","バリケード","路障"],["Usa los escalones para medir el salto hacia cada pasarela.","Use the steps to time your jump onto each walkway.","Utilisez les marches pour ajuster vos sauts vers les passerelles.","Use os degraus para calcular o salto até cada passarela.","Usa i gradini per calcolare il salto verso ogni passerella.","Folosește treptele pentru a calcula săritura spre fiecare pasarelă.","Nutze die Stufen, um den Sprung auf jeden Steg abzupassen.","段差を利用して足場へのジャンプを調整せよ。","利用台阶判断跳上每条通道的时机。"],["Aprovecha los descansos entre barreras para reaccionar a los enemigos.","Use the gaps between barriers to react to enemies.","Profitez des espaces entre les obstacles pour réagir aux ennemis.","Aproveite os espaços entre barreiras para reagir aos inimigos.","Sfrutta gli spazi tra le barriere per reagire ai nemici.","Profită de spațiile dintre bariere pentru a reacționa la inamici.","Nutze die Lücken zwischen Barrieren, um auf Gegner zu reagieren.","障害物の間の隙を利用して敵に対応せよ。","利用障碍之间的空隙应对敌人。"],["Usa las plataformas anchas para preparar el salto de salida.","Use the wide platforms to prepare your next jump.","Utilisez les plateformes larges pour préparer le prochain saut.","Use as plataformas largas para preparar o próximo salto.","Usa le piattaforme larghe per preparare il prossimo salto.","Folosește platformele late pentru a pregăti următoarea săritură.","Nutze breite Plattformen zur Vorbereitung des nächsten Sprungs.","広い足場で次のジャンプを準備せよ。","利用宽平台准备下一次跳跃。"],["Encadena superficies a distintas alturas y vigila a los voladores.","Chain jumps across different heights and watch for flying enemies.","Enchaînez les sauts à différentes hauteurs et surveillez les ennemis volants.","Encadeie saltos em alturas diferentes e vigie os inimigos voadores.","Concatena salti a varie altezze e fai attenzione ai nemici volanti.","Leagă sărituri la înălțimi diferite și urmărește inamicii zburători.","Verbinde Sprünge über verschiedene Höhen und achte auf fliegende Gegner.","高さの異なる足場を連続で渡り、飛行する敵に注意せよ。","连续跳跃不同高度的平台，留意飞行敌人。"],["Espera un hueco libre antes de encadenar saltos entre trampas.","Wait for a clear opening before chaining jumps between traps.","Attendez une ouverture avant d'enchaîner les sauts entre les pièges.","Espere uma abertura livre antes de saltar entre as armadilhas.","Attendi un varco libero prima di concatenare i salti tra le trappole.","Așteaptă un spațiu liber înainte de a sări între capcane.","Warte auf eine freie Lücke, bevor du zwischen Fallen springst.","罠の間を連続で跳ぶ前に安全な隙を待て。","在陷阱之间连续跳跃前等待安全空隙。"],["Alcanza los puestos de defensa, resiste cinco hordas e iza el lábaro.","Reach the defense outposts, withstand five waves and raise the standard.","Atteignez les postes de défense, résistez à cinq vagues et hissez l'étendard.","Alcance os postos de defesa, resista a cinco hordas e hasteie o estandarte.","Raggiungi le postazioni difensive, resisti a cinque ondate e issa il labaro.","Ajungi la posturile defensive, rezistă la cinci valuri și ridică stindardul.","Erreiche die Verteidigungsposten, widerstehe fünf Wellen und hisse das Banner.","防衛拠点に到達し、5回の襲撃に耐え、軍旗を掲げよ。","抵达防御据点，抵御五波敌潮并升起战旗。"],["Completa cinco defensas y derrota al jefe en la última.","Complete five defenses and defeat the boss in the last one.","Menez cinq défenses et battez le boss lors de la dernière.","Complete cinco defesas e derrote o chefe na última.","Completa cinque difese e sconfiggi il boss nell'ultima.","Încheie cinci apărări și învinge șeful în ultima.","Schließe fünf Verteidigungen ab und besiege den Boss in der letzten.","5回の防衛を完了し、最後にボスを倒せ。","完成五次防御，并在最后一次击败首领。"],["Derrota al último jefe tras cinco defensas e iza el lábaro para cerrar la campaña.","Defeat the final boss after five defenses and raise the standard to finish the campaign.","Battez le boss final après cinq défenses et hissez l'étendard pour terminer la campagne.","Derrote o chefe final após cinco defesas e hasteie o estandarte para concluir a campanha.","Sconfiggi il boss finale dopo cinque difese e issa il labaro per concludere la campagna.","Învinge șeful final după cinci apărări și ridică stindardul pentru a încheia campania.","Besiege den Endboss nach fünf Verteidigungen und hisse das Banner zum Abschluss der Kampagne.","5回の防衛後に最終ボスを倒し、軍旗を掲げて戦役を完了せよ。","完成五次防御后击败最终首领，升起战旗以完成战役。"],["Derrota al jefe en la quinta defensa y abre la ruta a la siguiente ciudad.","Defeat the boss in the fifth defense and open the route to the next city.","Battez le boss lors de la cinquième défense et ouvrez la route vers la ville suivante.","Derrote o chefe na quinta defesa e abra a rota para a próxima cidade.","Sconfiggi il boss nella quinta difesa e apri la via verso la città successiva.","Învinge șeful în a cincea apărare și deschide ruta spre următorul oraș.","Besiege den Boss bei der fünften Verteidigung und öffne den Weg zur nächsten Stadt.","5回目の防衛でボスを倒し、次の都市への道を開け。","在第五次防御中击败首领，开启前往下一座城市的路线。"],["El Vigía de la Aguja","The Spire Watcher","Le guetteur de la flèche","O Vigia da Agulha","Il Guardiano della Guglia","Străjerul turlei","Der Wächter der Spitze","尖塔の監視者","尖塔守望者"],["El Ariete del Estrecho","The Ram of the Strait","Le bélier du détroit","O Aríete do Estreito","L'Ariete dello Stretto","Berbecul strâmtorii","Der Rammbock der Meerenge","海峡の破城槌","海峡冲城锤"],["El Artillero del Puerto","The Harbor Gunner","L'artilleur du port","O Artilheiro do Porto","L'Artigliere del Porto","Artileristul portului","Der Kanonier des Hafens","港の砲手","港口炮手"],["El Centinela de la Torre","The Tower Sentinel","La sentinelle de la tour","A Sentinela da Torre","La Sentinella della Torre","Santinela turnului","Die Turmwache","塔の番人","高塔哨兵"],["El Ojo de Hierro","The Iron Eye","L'œil de fer","O Olho de Ferro","L'Occhio di Ferro","Ochiul de fier","Das eiserne Auge","鉄の眼","钢铁之眼"],["El Custodio del Arco","The Keeper of the Arch","Le gardien de l'arc","O Guardião do Arco","Il Custode dell'Arco","Paznicul arcului","Der Hüter des Bogens","アーチの守護者","拱门守护者"],["El Rompeolas","The Breakwater","Le brise-lames","O Quebra-Mar","Il Frangiflutti","Digul","Der Wellenbrecher","防波堤","破浪者"],["El Mariscal de la Brecha","The Marshal of the Breach","Le maréchal de la brèche","O Marechal da Brecha","Il Maresciallo della Breccia","Mareșalul breșei","Der Marschall der Bresche","突破口の元帥","缺口元帅"],["La Sombra del Duomo","The Shadow of the Duomo","L'ombre du Duomo","A Sombra do Duomo","L'Ombra del Duomo","Umbra Domului","Der Schatten des Doms","ドゥオーモの影","大教堂之影"],["El Guardián de las Cúpulas","The Guardian of the Domes","Le gardien des coupoles","O Guardião das Cúpulas","Il Guardiano delle Cupole","Paznicul cupolelor","Der Hüter der Kuppeln","ドームの守護者","穹顶守护者"]]);
localeRows.push(...[["OBSTÁCULOS","OBSTACLES","OBSTACLES","OBSTÁCULOS","OSTACOLI","OBSTACOLE","HINDERNISSE","障害物","障碍物"],["RECOGE LAS MONEDAS","COLLECT THE COINS","RAMASSEZ LES PIÈCES","RECOLHA AS MOEDAS","RACCOGLI LE MONETE","ADUNĂ MONEDELE","SAMMLE DIE MÜNZEN","コインを集めよ","收集金币"],["ENEMIGOS EN APROXIMACIÓN","ENEMIES APPROACHING","ENNEMIS EN APPROCHE","INIMIGOS A APROXIMAR-SE","NEMICI IN ARRIVO","INAMICI ÎN APROPIERE","FEINDE NÄHERN SICH","敵接近","敌人接近"],["ENEMIGOS","ENEMIES","ENNEMIS","INIMIGOS","NEMICI","INAMICI","FEINDE","敵","敌人"],["Vitalidad restaurada","Vitality restored","Vitalité restaurée","Vitalidade restaurada","Vitalità ripristinata","Vitalitate refăcută","Vitalität wiederhergestellt","生命力回復","生命值恢复"],["¡Duende por detrás!","Goblin behind you!","Gobelin derrière vous !","Duende atrás de ti!","Goblin alle spalle!","Spiriduș în spate!","Kobold von hinten!","背後にゴブリン！","哥布林在身后！"],["Maldición · Apoyos inmovilizados","Curse · Support immobilized","Malédiction · Soutiens immobilisés","Maldição · Apoios imobilizados","Maledizione · Supporti immobilizzati","Blestem · Sprijin imobilizat","Fluch · Unterstützung bewegungsunfähig","呪い・支援兵拘束","诅咒 · 支援单位受困"],["Trampa:","Trap:","Piège :","Armadilha:","Trappola:","Capcană:","Falle:","罠：","陷阱："],["El duende robó","The goblin stole","Le gobelin a volé","O duende roubou","Il goblin ha rubato","Spiridușul a furat","Der Kobold stahl","ゴブリンが盗んだ","哥布林偷走了"],["enemigos abatidos","enemies defeated","ennemis vaincus","inimigos derrotados","nemici sconfitti","inamici învinși","Feinde besiegt","敵撃破","击败敌人"],["Escudo activo","Shield active","Bouclier actif","Escudo ativo","Scudo attivo","Scut activ","Schild aktiv","シールド発動","护盾激活"],["Ataque de dron ejecutado","Drone strike executed","Frappe de drone effectuée","Ataque de drone executado","Attacco drone eseguito","Atac cu dronă executat","Drohnenangriff ausgeführt","ドローン攻撃実行","无人机攻击完成"],["Bombardeo ejecutado","Air strike executed","Bombardement effectué","Bombardeio executado","Bombardamento eseguito","Bombardament executat","Luftangriff ausgeführt","空爆実行","空袭完成"],["Bendición invocada","Blessing invoked","Bénédiction invoquée","Bênção invocada","Benedizione invocata","Binecuvântare invocată","Segen angerufen","祝福発動","祝福发动"]]);
localeRows.push(...[["Descarga eléctrica","Electric shock","Décharge électrique","Descarga elétrica","Scarica elettrica","Descărcare electrică","Stromschlag","感電","电击"],["Chorro de vapor","Steam jet","Jet de vapeur","Jato de vapor","Getto di vapore","Jet de abur","Dampfstrahl","蒸気噴射","蒸汽喷射"],["Púas retráctiles","Retractable spikes","Pointes rétractables","Espigões retráteis","Punte retrattili","Țepi retractabili","Einziehbare Stacheln","格納式トゲ","伸缩尖刺"],["Púas abatibles","Folding spikes","Pointes rabattables","Espigões dobráveis","Punte ribaltabili","Țepi rabatabili","Klappstacheln","折り畳み式トゲ","翻转尖刺"],["El pavimento cedió","The pavement collapsed","Le sol s'est effondré","O pavimento cedeu","Il pavimento ha ceduto","Pavajul a cedat","Der Boden ist eingebrochen","路面が崩れた","路面塌陷"],["Pavimento inestable","Unstable pavement","Sol instable","Pavimento instável","Pavimento instabile","Pavaj instabil","Instabiler Boden","不安定な路面","不稳定路面"],["Escotilla abierta","Open hatch","Trappe ouverte","Escotilha aberta","Botola aperta","Trapă deschisă","Offene Luke","開いたハッチ","舱盖已打开"],["Escotilla en movimiento","Moving hatch","Trappe en mouvement","Escotilha em movimento","Botola in movimento","Trapă în mișcare","Luke in Bewegung","動くハッチ","舱盖移动中"],["Losa de presión","Pressure plate","Dalle de pression","Placa de pressão","Lastra a pressione","Placă de presiune","Druckplatte","感圧板","压力板"],["Trampa de mandíbula","Jaw trap","Piège à mâchoires","Armadilha de mandíbula","Trappola a ganasce","Capcană cu fălci","Schnappfalle","挟み罠","捕兽夹"],["Trampa de pinchos","Spike trap","Piège à pointes","Armadilha de espinhos","Trappola a punte","Capcană cu țepi","Stachelfalle","トゲの罠","尖刺陷阱"]]);
localeRows.push(...[["Disparo de fusil","Rifle shot","Tir de fusil","Disparo de fuzil","Colpo di fucile","Foc de pușcă","Gewehrschuss","ライフル射撃","步枪射击"],["Ráfaga de ametralladora","Machine gun burst","Rafale de mitrailleuse","Rajada de metralhadora","Raffica di mitragliatrice","Rafală de mitralieră","Maschinengewehrsalve","機関銃連射","机枪连射"],["Lanzamiento de cohete","Rocket launch","Tir de roquette","Lançamento de foguete","Lancio di razzo","Lansare de rachetă","Raketenstart","ロケット発射","火箭发射"],["Impacto","Impact","Impact","Impacto","Impatto","Impact","Treffer","着弾","命中"],["Enemigo abatido","Enemy defeated","Ennemi vaincu","Inimigo abatido","Nemico abbattuto","Inamic învins","Feind besiegt","敵撃破","敌人被击败"],["Tu escuadrón recibe daño","Your squad takes damage","Votre escouade subit des dégâts","Seu esquadrão sofre dano","La squadra subisce danni","Echipa ta primește daune","Dein Trupp erleidet Schaden","部隊がダメージを受けた","小队受损"],["Moneda recogida","Coin collected","Pièce ramassée","Moeda recolhida","Moneta raccolta","Monedă colectată","Münze eingesammelt","コイン取得","金币已拾取"],["Monedas robadas","Coins stolen","Pièces volées","Moedas roubadas","Monete rubate","Monede furate","Münzen gestohlen","コイン盗難","金币被盗"],["Salto","Jump","Saut","Salto","Salto","Săritură","Sprung","ジャンプ","跳跃"],["Escudo activado","Shield activated","Bouclier activé","Escudo ativado","Scudo attivato","Scut activat","Schild aktiviert","シールド発動","护盾激活"],["Dron en aproximación","Drone approaching","Drone en approche","Drone a aproximar-se","Drone in arrivo","Dronă în apropiere","Drohne nähert sich","ドローン接近","无人机接近"],["Apoyo aéreo","Air support","Soutien aérien","Apoio aéreo","Supporto aereo","Sprijin aerian","Luftunterstützung","航空支援","空中支援"],["Puesto de defensa","Defense outpost","Poste de défense","Posto de defesa","Postazione difensiva","Post defensiv","Verteidigungsposten","防衛拠点","防御据点"],["Llega una horda","Incoming wave","Une vague arrive","Chega uma horda","Arriva un'ondata","Sosește un val","Eine Welle naht","敵の波が接近","敌潮来袭"],["Ataque enemigo inminente","Enemy attack imminent","Attaque ennemie imminente","Ataque inimigo iminente","Attacco nemico imminente","Atac inamic iminent","Feindangriff steht bevor","敵の攻撃が迫る","敌人即将攻击"],["Entra el jefe","Boss enters","Le boss arrive","O chefe chega","Arriva il boss","Intră șeful","Boss erscheint","ボス出現","首领登场"],["Punto de control guardado","Checkpoint saved","Point de contrôle sauvegardé","Ponto de controle salvo","Checkpoint salvato","Punct de control salvat","Kontrollpunkt gespeichert","チェックポイント保存済み","检查点已保存"],["Bendición · Vitalidad restaurada","Blessing · Vitality restored","Bénédiction · Vitalité restaurée","Bênção · Vitalidade restaurada","Benedizione · Vitalità ripristinata","Binecuvântare · Vitalitate refăcută","Segen · Vitalität wiederhergestellt","祝福・生命力回復","祝福 · 生命值恢复"],["Bomba de fuego en el aire","Firebomb airborne","Bombe incendiaire en vol","Bomba incendiária no ar","Bomba incendiaria in volo","Bombă incendiară în aer","Brandbombe in der Luft","火炎弾飛来","燃烧弹飞来"],["Explosión enemiga","Enemy explosion","Explosion ennemie","Explosão inimiga","Esplosione nemica","Explozie inamică","Feindliche Explosion","敵の爆発","敌方爆炸"]]);
localeRows.push(...[["Descienden los ángeles","The angels descend","Les anges descendent","Os anjos descem","Gli angeli discendono","Îngerii coboară","Die Engel steigen herab","天使が降臨する","天使降临"],["Ataque de los ángeles","Angelic attack","Attaque des anges","Ataque dos anjos","Attacco degli angeli","Atacul îngerilor","Angriff der Engel","天使の攻撃","天使攻击"],["El brujo paraliza a los apoyos","The sorcerer paralyzes support units","Le sorcier paralyse les soutiens","O feiticeiro paralisa os apoios","Lo stregone paralizza i supporti","Vrăjitorul paralizează sprijinul","Der Zauberer lähmt die Unterstützung","魔術師が支援兵を麻痺させる","巫师使支援单位瘫痪"],["Ruge el dragón rojo","The red dragon roars","Le dragon rouge rugit","O dragão vermelho ruge","Il drago rosso ruggisce","Dragonul roșu răcnește","Der rote Drache brüllt","赤い竜が咆哮する","红龙咆哮"],["Torbellino de calaveras","Whirlwind of skulls","Tourbillon de crânes","Redemoinho de caveiras","Vortice di teschi","Vârtej de cranii","Schädelwirbel","髑髏の渦","骷髅旋风"],["San Miguel detiene al dragón","Saint Michael stops the dragon","Saint Michel arrête le dragon","São Miguel detém o dragão","San Michele ferma il drago","Sfântul Mihail oprește dragonul","Der heilige Michael stoppt den Drachen","聖ミカエルが竜を止める","圣米迦勒阻止巨龙"],["El demonio escupe fuego","The demon breathes fire","Le démon crache du feu","O demônio cospe fogo","Il demone sputa fuoco","Demonul scuipă foc","Der Dämon speit Feuer","悪魔が火を吐く","恶魔喷火"],["Bomba del recorrido activada","Route bomb triggered","Bombe du parcours activée","Bomba do percurso ativada","Bomba sul percorso attivata","Bombă de pe traseu activată","Streckenbombe ausgelöst","経路の爆弾作動","路线炸弹触发"],["Explosión en el recorrido","Explosion on the route","Explosion sur le parcours","Explosão no percurso","Esplosione sul percorso","Explozie pe traseu","Explosion auf der Strecke","経路で爆発","路线发生爆炸"],["Nueva oleada enemiga","New enemy wave","Nouvelle vague ennemie","Nova onda inimiga","Nuova ondata nemica","Nou val inamic","Neue Feindwelle","新たな敵の波","新一波敌人"],["Ruge un dragón","A dragon roars","Un dragon rugit","Um dragão ruge","Un drago ruggisce","Un dragon răcnește","Ein Drache brüllt","竜が咆哮する","巨龙咆哮"],["La nave recibe daño","Ship takes damage","Le vaisseau subit des dégâts","A nave sofre danos","La nave subisce danni","Nava primește daune","Schiff erleidet Schaden","機体が損傷","飞船受损"],["Tonel de esquiva","Evasive roll","Tonneau d'esquive","Rolamento evasivo","Tonneau evasivo","Tonou de evitare","Ausweichrolle","回避ロール","翻滚闪避"],["Mejora recogida","Upgrade collected","Amélioration ramassée","Melhoria recolhida","Potenziamento raccolto","Îmbunătățire colectată","Upgrade eingesammelt","強化アイテム取得","已拾取强化"],["Llegada a destino","Destination reached","Destination atteinte","Destino alcançado","Destinazione raggiunta","Destinație atinsă","Ziel erreicht","目的地到着","抵达目的地"]]);
localeRows.push(...[["Rejilla eléctrica","Electric grate","Grille électrique","Grade elétrica","Griglia elettrica","Grilaj electric","Elektrisches Gitter","電気格子","电网"],["Salida de vapor","Steam vent","Sortie de vapeur","Saída de vapor","Sfiato di vapore","Gură de abur","Dampfauslass","蒸気口","蒸汽喷口"],["Placa electrificada","Electrified plate","Plaque électrifiée","Placa eletrificada","Piastra elettrificata","Placă electrificată","Elektrifizierte Platte","通電プレート","通电板"],["Rejilla de vapor","Steam grate","Grille de vapeur","Grade de vapor","Griglia di vapore","Grilaj de abur","Dampfgitter","蒸気格子","蒸汽格栅"],["Baldosa que cede","Collapsing tile","Dalle qui cède","Lajota que cede","Mattonella cedevole","Dală care cede","Nachgebende Fliese","崩れるタイル","塌陷地砖"],["Escotilla que se abre","Opening hatch","Trappe qui s'ouvre","Escotilha que abre","Botola che si apre","Trapă care se deschide","Öffnende Luke","開くハッチ","开启舱盖"],["Registro eléctrico","Electrical access cover","Trappe électrique","Tampa elétrica","Botola elettrica","Capac electric","Elektrischer Schachtdeckel","電気点検口","带电井盖"],["Pavimento que cede","Collapsing pavement","Sol qui s'effondre","Pavimento que cede","Pavimento cedevole","Pavaj care cedează","Nachgebender Boden","崩れる路面","塌陷路面"],["Rejilla de púas","Spike grate","Grille à pointes","Grade de espigões","Griglia di punte","Grilaj cu țepi","Stachelgitter","トゲ格子","尖刺格栅"],["Placa eléctrica","Electric plate","Plaque électrique","Placa elétrica","Piastra elettrica","Placă electrică","Elektrische Platte","電気プレート","电板"],["Escotilla de vapor","Steam hatch","Trappe de vapeur","Escotilha de vapor","Botola di vapore","Trapă de abur","Dampfluke","蒸気ハッチ","蒸汽舱盖"],["Mosaico electrificado","Electrified mosaic","Mosaïque électrifiée","Mosaico eletrificado","Mosaico elettrificato","Mozaic electrificat","Elektrifiziertes Mosaik","通電モザイク","通电马赛克"],["Mosaico que emite chispas","Sparking mosaic","Mosaïque qui émet des étincelles","Mosaico que solta faíscas","Mosaico che emette scintille","Mozaic care scoate scântei","Funkensprühendes Mosaik","火花を散らすモザイク","冒火花的马赛克"],["Placa de púas","Spike plate","Plaque à pointes","Placa de espigões","Piastra di punte","Placă cu țepi","Stachelplatte","トゲプレート","尖刺板"],["Rejilla de púas curvas","Curved spike grate","Grille à pointes courbes","Grade de espigões curvos","Griglia di punte curve","Grilaj cu țepi curbați","Gitter mit gebogenen Stacheln","湾曲トゲ格子","弯曲尖刺格栅"]]);
localeRows.push(...[["Cajas apiladas y taxi amarillo","Stacked crates and yellow taxi","Caisses empilées et taxi jaune","Caixas empilhadas e táxi amarelo","Casse impilate e taxi giallo","Lăzi stivuite și taxi galben","Gestapelte Kisten und gelbes Taxi","積み箱と黄色いタクシー","堆叠箱子和黄色出租车"],["Baúles y carro de equipajes","Trunks and luggage cart","Malles et chariot à bagages","Baús e carrinho de bagagem","Bauli e carrello portabagagli","Cufere și cărucior de bagaje","Truhen und Gepäckwagen","トランクと荷物カート","旅行箱和行李车"],["Quiosco de neón caído y coches apilados","Fallen neon kiosk and stacked cars","Kiosque au néon renversé et voitures empilées","Quiosque de néon caído e carros empilhados","Chiosco al neon caduto e auto impilate","Chioșc cu neon căzut și mașini stivuite","Umgestürzter Neonkiosk und gestapelte Autos","倒れたネオン売店と積み重なった車","倒塌霓虹亭和堆叠汽车"],["Sacos y almenas derrumbadas","Sandbags and collapsed battlements","Sacs de sable et créneaux effondrés","Sacos de areia e ameias desmoronadas","Sacchi di sabbia e merli crollati","Saci de nisip și creneluri prăbușite","Sandsäcke und eingestürzte Zinnen","土嚢と崩れた胸壁","沙袋和倒塌城垛"],["Cajas de fruta y puesto volcado","Fruit crates and overturned stall","Caisses de fruits et étal renversé","Caixas de fruta e banca tombada","Cassette di frutta e bancarella rovesciata","Lăzi cu fructe și tarabă răsturnată","Obstkisten und umgestürzter Stand","果物箱と倒れた露店","水果箱和翻倒摊位"],["Sacos verdes y desprendimiento de roca","Green sandbags and fallen rocks","Sacs verts et éboulis","Sacos verdes e rochas desprendidas","Sacchi verdi e rocce franate","Saci verzi și pietre căzute","Grüne Sandsäcke und Felssturz","緑の土嚢と落石","绿色沙袋和落石"],["Cajas y bloques góticos","Crates and Gothic blocks","Caisses et blocs gothiques","Caixas e blocos góticos","Casse e blocchi gotici","Lăzi și blocuri gotice","Kisten und gotische Steinblöcke","木箱とゴシック石材","箱子和哥特式石块"],["Banco roto y bloques de mosaico","Broken bench and mosaic blocks","Banc cassé et blocs de mosaïque","Banco quebrado e blocos de mosaico","Panchina rotta e blocchi di mosaico","Bancă spartă și blocuri de mozaic","Zerbrochene Bank und Mosaikblöcke","壊れたベンチとモザイク石材","破损长椅和马赛克石块"],["Barriles y restos de un arco","Barrels and arch rubble","Tonneaux et vestiges d'un arc","Barris e restos de um arco","Barili e resti di un arco","Butoaie și resturi de arcadă","Fässer und Bogenreste","樽とアーチの残骸","木桶和拱门残骸"],["Barreras de piedra y taxi negro","Stone barriers and black cab","Barrières de pierre et taxi noir","Barreiras de pedra e táxi preto","Barriere di pietra e taxi nero","Bariere de piatră și taxi negru","Steinbarrieren und schwarzes Taxi","石の障壁と黒いタクシー","石质路障和黑色出租车"],["Carga portuaria y paneles azules","Harbor cargo and blue panels","Fret portuaire et panneaux bleus","Carga portuária e painéis azuis","Merci portuali e pannelli blu","Marfă portuară și panouri albastre","Hafenfracht und blaue Paneele","港の貨物と青いパネル","港口货物和蓝色面板"],["Pantalla caída y autobús rojo","Fallen screen and red bus","Écran tombé et bus rouge","Tela caída e ônibus vermelho","Schermo caduto e autobus rosso","Ecran căzut și autobuz roșu","Herabgestürzter Bildschirm und roter Bus","落下したスクリーンと赤いバス","倒塌屏幕和红色巴士"],["Jardineras y columna caída","Planters and fallen column","Jardinières et colonne tombée","Floreiras e coluna caída","Fioriere e colonna caduta","Jardiniere și coloană căzută","Pflanzkübel und umgestürzte Säule","植木鉢と倒れた柱","花槽和倒塌石柱"],["Carros de biblioteca y celosía derrumbada","Library carts and collapsed lattice","Chariots de bibliothèque et treillis effondré","Carrinhos de biblioteca e treliça caída","Carrelli da biblioteca e grata crollata","Cărucioare de bibliotecă și grilaj prăbușit","Bibliothekswagen und eingestürztes Gitter","図書館カートと崩れた格子","图书馆推车和倒塌格栅"],["Barriles y cajones de canal","Barrels and canal crates","Tonneaux et caisses du canal","Barris e caixotes do canal","Barili e casse del canale","Butoaie și lăzi de pe canal","Fässer und Kanalkisten","樽と運河の箱","木桶和运河货箱"]]);
localeRows.push(...[["Cajas del muelle y furgoneta","Dock crates and van","Caisses du quai et camionnette","Caixas do cais e van","Casse del molo e furgone","Lăzi de pe chei și furgonetă","Hafenkisten und Lieferwagen","波止場の箱とバン","码头货箱和货车"],["Piedra tallada y gárgola caída","Carved stone and fallen gargoyle","Pierre sculptée et gargouille tombée","Pedra esculpida e gárgula caída","Pietra scolpita e gargolla caduta","Piatră sculptată și gargui căzut","Behauener Stein und gestürzter Wasserspeier","彫刻石材と落下したガーゴイル","雕刻石块和坠落石像鬼"],["Bloques viales y coche atrincherado","Roadblocks and barricaded car","Blocs routiers et voiture barricadée","Blocos viários e carro entrincheirado","Blocchi stradali e auto barricata","Blocuri rutiere și mașină baricadată","Straßensperren und verbarrikadiertes Auto","道路封鎖ブロックと車のバリケード","道路石墩和设防车辆"],["Cajas de pesca y barca varada","Fishing crates and stranded boat","Caisses de pêche et barque échouée","Caixas de pesca e barco encalhado","Casse da pesca e barca arenata","Lăzi de pescuit și barcă eșuată","Fischkisten und gestrandetes Boot","魚箱と座礁した小舟","渔箱和搁浅小船"],["Bloques de caliza y celosía del MuCEM","Limestone blocks and MuCEM lattice","Blocs de calcaire et résille du MuCEM","Blocos de calcário e treliça do MuCEM","Blocchi di calcare e griglia del MuCEM","Blocuri de calcar și grilajul MuCEM","Kalksteinblöcke und MuCEM-Gitter","石灰岩ブロックとMuCEMの格子","石灰岩块和MuCEM格栅"],["Cajas y mampostería a franjas","Crates and striped masonry","Caisses et maçonnerie rayée","Caixas e alvenaria listrada","Casse e muratura a fasce","Lăzi și zidărie în dungi","Kisten und gestreiftes Mauerwerk","木箱と縞模様の石積み","箱子和条纹砖石"],["Bloques de arenisca y coche entre escombros","Sandstone blocks and car in rubble","Blocs de grès et voiture dans les décombres","Blocos de arenito e carro entre escombros","Blocchi di arenaria e auto tra macerie","Blocuri de gresie și mașină printre dărâmături","Sandsteinblöcke und Auto in Trümmern","砂岩ブロックと瓦礫の中の車","砂岩石块和废墟中的车辆"],["Barreras y restos de cristal y acero","Barriers and glass and steel debris","Barrières et débris de verre et d'acier","Barreiras e restos de vidro e aço","Barriere e detriti di vetro e acciaio","Bariere și resturi de sticlă și oțel","Barrieren und Glas- und Stahltrümmer","障壁とガラス・鋼材の残骸","路障与玻璃钢材残骸"],["Fragmentos del muro y escalones de ladrillo","Wall fragments and brick steps","Fragments du mur et marches en brique","Fragmentos do muro e degraus de tijolo","Frammenti del muro e gradini in mattoni","Fragmente de zid și trepte de cărămidă","Mauerfragmente und Ziegelstufen","壁の破片とレンガの段差","墙体碎片和砖砌台阶"],["Losas y pináculos caídos","Slabs and fallen pinnacles","Dalles et pinacles tombés","Lajes e pináculos caídos","Lastre e pinnacoli caduti","Lespezi și pinacluri căzute","Platten und gefallene Fialen","石板と落下した尖塔飾り","石板和倒塌尖塔"],["Cajas y escaparate volcado","Crates and overturned display","Caisses et vitrine renversée","Caixas e vitrine tombada","Casse e vetrina rovesciata","Lăzi și vitrină răsturnată","Kisten und umgestürztes Schaufenster","木箱と倒れた陳列棚","货箱和翻倒展柜"],["Almenas y barriles apilados","Battlements and stacked barrels","Créneaux et tonneaux empilés","Ameias e barris empilhados","Merli e barili impilati","Creneluri și butoaie stivuite","Zinnen und gestapelte Fässer","胸壁と積み重なった樽","城垛和堆叠木桶"],["Arcones y columna de pórfido","Chests and porphyry column","Coffres et colonne de porphyre","Arcas e coluna de pórfiro","Cassoni e colonna di porfido","Cufere și coloană de porfir","Truhen und Porphyrsäule","大箱と斑岩の柱","大箱和斑岩石柱"],["Barricada de ladrillo y almenas caídas","Brick barricade and fallen battlements","Barricade de brique et créneaux tombés","Barricada de tijolos e ameias caídas","Barricata di mattoni e merli caduti","Baricadă de cărămidă și creneluri căzute","Ziegelbarrikade und gefallene Zinnen","レンガのバリケードと崩れた胸壁","砖砌路障和倒塌城垛"],["Gradas rotas y carro volcado","Broken stands and overturned cart","Gradins cassés et char renversé","Arquibancadas quebradas e carro virado","Gradinate rotte e carro rovesciato","Tribune sparte și car răsturnat","Zerstörte Tribünen und umgestürzter Wagen","壊れた観客席と横転した馬車","破损看台和翻倒车"]]);
localeRows.push(...[["Puente de Brooklyn y horizonte de Manhattan","Brooklyn Bridge and Manhattan skyline","Pont de Brooklyn et skyline de Manhattan","Ponte do Brooklyn e horizonte de Manhattan","Ponte di Brooklyn e skyline di Manhattan","Podul Brooklyn și panorama Manhattanului","Brooklyn Bridge und Skyline von Manhattan","ブルックリン橋とマンハッタンの街並み","布鲁克林大桥与曼哈顿天际线"],["Terminal Grand Central","Grand Central Terminal","Gare de Grand Central","Terminal Grand Central","Grand Central Terminal","Gara Grand Central","Grand Central Terminal","グランドセントラル駅","大中央车站"],["Murallas Reales y Foso Real","Royal Walls and Royal Moat","Murailles royales et fossé royal","Muralhas Reais e Fosso Real","Mura Reali e fossato reale","Zidurile Regale și șanțul regal","Königliche Mauern und Burggraben","王城壁と王の堀","皇家城墙与护城河"],["Casa de los Dragones de Ceuta","House of the Dragons, Ceuta","Maison des Dragons de Ceuta","Casa dos Dragões de Ceuta","Casa dei Draghi di Ceuta","Casa Dragonilor din Ceuta","Drachenhaus von Ceuta","セウタの竜の家","休达龙之家"],["Centro de Ceuta","Central Ceuta","Centre de Ceuta","Centro de Ceuta","Centro di Ceuta","Centrul orașului Ceuta","Stadtzentrum von Ceuta","セウタ中心部","休达市中心"],["Monte Hacho y su fortaleza","Mount Hacho and its fortress","Mont Hacho et sa forteresse","Monte Hacho e sua fortaleza","Monte Hacho e la sua fortezza","Muntele Hacho și fortăreața sa","Monte Hacho und seine Festung","アチョ山と要塞","阿乔山与堡垒"],["Pont del Bisbe, Barrio Gótico","Pont del Bisbe, Gothic Quarter","Pont del Bisbe, quartier gothique","Pont del Bisbe, Bairro Gótico","Pont del Bisbe, Quartiere Gotico","Pont del Bisbe, Cartierul Gotic","Pont del Bisbe, Gotisches Viertel","ビスベ橋、ゴシック地区","主教桥，哥特区"],["Barrio Gótico","Gothic Quarter","Quartier gothique","Bairro Gótico","Quartiere Gotico","Cartierul Gotic","Gotisches Viertel","ゴシック地区","哥特区"],["Palacio de Westminster y Big Ben","Palace of Westminster and Big Ben","Palais de Westminster et Big Ben","Palácio de Westminster e Big Ben","Palazzo di Westminster e Big Ben","Palatul Westminster și Big Ben","Palace of Westminster und Big Ben","ウェストミンスター宮殿とビッグベン","威斯敏斯特宫与大本钟"],["Ribera del Támesis","Thames riverside","Rives de la Tamise","Margem do Tâmisa","Riva del Tamigi","Malul Tamisei","Themseufer","テムズ川岸","泰晤士河畔"],["Centro de Birmingham","Central Birmingham","Centre de Birmingham","Centro de Birmingham","Centro di Birmingham","Centrul Birminghamului","Stadtzentrum von Birmingham","バーミンガム中心部","伯明翰市中心"],["Biblioteca de Birmingham","Library of Birmingham","Bibliothèque de Birmingham","Biblioteca de Birmingham","Biblioteca di Birmingham","Biblioteca din Birmingham","Bibliothek von Birmingham","バーミンガム図書館","伯明翰图书馆"],["Canales de Birmingham","Birmingham canals","Canaux de Birmingham","Canais de Birmingham","Canali di Birmingham","Canalele din Birmingham","Kanäle von Birmingham","バーミンガムの運河","伯明翰运河"],["Torre Eiffel","Eiffel Tower","Tour Eiffel","Torre Eiffel","Torre Eiffel","Turnul Eiffel","Eiffelturm","エッフェル塔","埃菲尔铁塔"],["Ribera del Sena","Seine riverside","Rives de la Seine","Margem do Sena","Riva della Senna","Malul Senei","Seineufer","セーヌ川岸","塞纳河畔"],["Catedral de Notre-Dame","Notre-Dame Cathedral","Cathédrale Notre-Dame","Catedral de Notre-Dame","Cattedrale di Notre-Dame","Catedrala Notre-Dame","Kathedrale Notre-Dame","ノートルダム大聖堂","巴黎圣母院"],["Arco de Triunfo","Arc de Triomphe","Arc de Triomphe","Arco do Triunfo","Arco di Trionfo","Arcul de Triumf","Triumphbogen","凱旋門","凯旋门"]]);
localeRows.push(...[["Vieux-Port y Notre-Dame de la Garde","Vieux-Port and Notre-Dame de la Garde","Vieux-Port et Notre-Dame de la Garde","Vieux-Port e Notre-Dame de la Garde","Vieux-Port e Notre-Dame de la Garde","Vieux-Port și Notre-Dame de la Garde","Vieux-Port und Notre-Dame de la Garde","旧港とノートルダム・ド・ラ・ガルド","老港与守护圣母圣殿"],["Fort Saint-Jean y Mucem","Fort Saint-Jean and Mucem","Fort Saint-Jean et Mucem","Fort Saint-Jean e Mucem","Fort Saint-Jean e Mucem","Fort Saint-Jean și Mucem","Fort Saint-Jean und Mucem","サン・ジャン要塞とMucem","圣让堡与Mucem"],["Entrada del Vieux-Port","Entrance to Vieux-Port","Entrée du Vieux-Port","Entrada do Vieux-Port","Ingresso del Vieux-Port","Intrarea în Vieux-Port","Einfahrt zum Vieux-Port","旧港入口","老港入口"],["Catedral de La Major","La Major Cathedral","Cathédrale de La Major","Catedral de La Major","Cattedrale de La Major","Catedrala La Major","Kathedrale La Major","ラ・マジョール大聖堂","马赛主教座堂"],["Puerta de Brandeburgo","Brandenburg Gate","Porte de Brandebourg","Portão de Brandemburgo","Porta di Brandeburgo","Poarta Brandenburg","Brandenburger Tor","ブランデンブルク門","勃兰登堡门"],["Barrio gubernamental","Government district","Quartier gouvernemental","Bairro governamental","Quartiere governativo","Cartierul guvernamental","Regierungsviertel","政府地区","政府区"],["East Side Gallery y Oberbaumbrücke","East Side Gallery and Oberbaumbrücke","East Side Gallery et Oberbaumbrücke","East Side Gallery e Oberbaumbrücke","East Side Gallery e Oberbaumbrücke","East Side Gallery și Oberbaumbrücke","East Side Gallery und Oberbaumbrücke","イーストサイドギャラリーとオーバーバウム橋","东边画廊与奥伯鲍姆桥"],["Ribera del Spree","Spree riverside","Rives de la Spree","Margem do Spree","Riva della Sprea","Malul râului Spree","Spreeufer","シュプレー川岸","施普雷河畔"],["Duomo de Milán","Milan Cathedral","Cathédrale de Milan","Catedral de Milão","Duomo di Milano","Domul din Milano","Mailänder Dom","ミラノ大聖堂","米兰大教堂"],["Galería Vittorio Emanuele II","Galleria Vittorio Emanuele II","Galerie Victor-Emmanuel II","Galeria Vittorio Emanuele II","Galleria Vittorio Emanuele II","Galeria Vittorio Emanuele II","Galleria Vittorio Emanuele II","ヴィットーリオ・エマヌエーレ2世のガッレリア","维托里奥·埃马努埃莱二世拱廊"],["Centro histórico","Historic center","Centre historique","Centro histórico","Centro storico","Centrul istoric","Historisches Zentrum","歴史地区","历史中心"],["Santa Sofía","Hagia Sophia","Sainte-Sophie","Santa Sofia","Santa Sofia","Sfânta Sofia","Hagia Sophia","アヤソフィア","圣索菲亚大教堂"],["Recinto de Santa Sofía","Hagia Sophia grounds","Enceinte de Sainte-Sophie","Recinto de Santa Sofia","Area di Santa Sofia","Incinta Sfintei Sofia","Gelände der Hagia Sophia","アヤソフィア境内","圣索菲亚大教堂园区"],["Murallas de Teodosio","Theodosian Walls","Murailles de Théodose","Muralhas de Teodósio","Mura teodosiane","Zidurile lui Teodosiu","Theodosianische Mauer","テオドシウスの城壁","狄奥多西城墙"],["Hipódromo de Constantinopla","Hippodrome of Constantinople","Hippodrome de Constantinople","Hipódromo de Constantinopla","Ippodromo di Costantinopoli","Hipodromul Constantinopolului","Hippodrom von Konstantinopel","コンスタンティノープル競馬場","君士坦丁堡竞技场"]]);
localeRows.push(...[["Lugar emblemático","Landmark","Lieu emblématique","Local emblemático","Luogo emblematico","Loc emblematic","Sehenswürdigkeit","名所","地标"],["Tiempo de combate y recorrido","Combat and travel time","Durée du combat et du parcours","Tempo de combate e percurso","Tempo di combattimento e percorso","Timp de luptă și deplasare","Kampf- und Wegzeit","戦闘・移動時間","战斗及行进时间"],["Medalla de la partida","Mission medal","Médaille de mission","Medalha da missão","Medaglia della missione","Medalia misiunii","Missionsmedaille","任務メダル","任务勋章"],["Música de fondo","Background music","Musique de fond","Música de fundo","Musica di sottofondo","Muzică de fundal","Hintergrundmusik","背景音楽","背景音乐"],["Percusión de combate","Battle percussion","Percussions de combat","Percussão de combate","Percussioni di battaglia","Percuție de luptă","Kampftrommeln","戦闘打楽器","战斗打击乐"],["Volumen de música","Music volume","Volume de la musique","Volume da música","Volume della musica","Volumul muzicii","Musiklautstärke","音楽音量","音乐音量"],["Ambiente sonoro","Ambient sound","Ambiance sonore","Som ambiente","Suono ambientale","Sunet ambiental","Umgebungsgeräusche","環境音","环境音"],["Subtítulos de alertas sonoras","Sound alert captions","Sous-titres des alertes sonores","Legendas de alertas sonoros","Sottotitoli degli avvisi sonori","Subtitrări pentru alertele sonore","Untertitel für akustische Warnungen","効果音字幕","声音提示字幕"],["Reducir efectos visuales","Reduce visual effects","Réduire les effets visuels","Reduzir efeitos visuais","Riduci gli effetti visivi","Redu efectele vizuale","Visuelle Effekte reduzieren","視覚効果を軽減","减少视觉效果"],["Activar mando estándar","Enable standard controller","Activer la manette standard","Ativar comando padrão","Attiva controller standard","Activează controlerul standard","Standardcontroller aktivieren","標準コントローラーを有効化","启用标准手柄"],["Repele al dragón","Repel the dragon","Repoussez le dragon","Repele o dragão","Respingi il drago","Respinge dragonul","Wehre den Drachen ab","竜を撃退せよ","击退巨龙"],["Pulsa las letras en orden","Press the letters in order","Appuyez sur les lettres dans l'ordre","Pressiona as letras em ordem","Premi le lettere in ordine","Apasă literele în ordine","Drücke die Buchstaben der Reihe nach","文字を順番に押せ","按顺序按下字母"],["Un uso por misión","One use per mission","Une utilisation par mission","Um uso por missão","Un uso per missione","O utilizare pe misiune","Einmal pro Mission","任務ごとに1回","每项任务限用一次"],["Vista del juego","Game view","Vue du jeu","Vista do jogo","Vista di gioco","Vizualizare joc","Spielansicht","ゲーム画面","游戏画面"],["Controles del mando","Controller controls","Commandes de la manette","Controlos do comando","Comandi del controller","Comenzi controler","Controllersteuerung","コントローラー操作","手柄控制"],["Cargando el juego…","Loading game…","Chargement du jeu…","A carregar o jogo…","Caricamento del gioco…","Se încarcă jocul…","Spiel wird geladen…","ゲームを読み込み中…","正在加载游戏…"],["Pulsa un botón en un mando estándar conectado.","Press a button on a connected standard controller.","Appuyez sur un bouton d'une manette standard connectée.","Pressiona um botão num comando padrão ligado.","Premi un pulsante su un controller standard collegato.","Apasă un buton pe un controler standard conectat.","Drücke eine Taste auf einem verbundenen Standardcontroller.","接続された標準コントローラーのボタンを押してください。","按下已连接标准手柄上的任意按钮。"],["Intentos restantes:","Attempts remaining:","Tentatives restantes :","Tentativas restantes:","Tentativi rimasti:","Încercări rămase:","Verbleibende Versuche:","残り試行回数：","剩余尝试次数："],["Repite la misión 3","Replay mission 3","Rejouez la mission 3","Repete a missão 3","Ripeti la missione 3","Repetă misiunea 3","Wiederhole Mission 3","任務3を再プレイ","重玩任务3"],["San Miguel ha abatido al dragón","Saint Michael has defeated the dragon","Saint Michel a vaincu le dragon","São Miguel derrotou o dragão","San Michele ha sconfitto il drago","Sfântul Mihail a învins dragonul","Der heilige Michael hat den Drachen besiegt","聖ミカエルが竜を倒した","圣米迦勒击败巨龙"],["El dragón te ha arrebatado media vitalidad","The dragon took half your vitality","Le dragon vous a pris la moitié de votre vitalité","O dragão tirou metade da tua vitalidade","Il drago ti ha sottratto metà della vitalità","Dragonul ți-a luat jumătate din vitalitate","Der Drache hat dir die Hälfte deiner Vitalität geraubt","竜に生命力の半分を奪われた","巨龙夺走了你一半生命值"]]);
localeRows.push(...[["Teclado: ← → · ↑ para saltar · F para disparar · Esc para pausar · 1/2/3 para apoyo · 4 para bendición · 5 para intervención","Keyboard: ← → · ↑ jump · F fire · Esc pause · 1/2/3 support · 4 blessing · 5 intervention","Clavier : ← → · ↑ saut · F tir · Échap pause · 1/2/3 soutien · 4 bénédiction · 5 intervention","Teclado: ← → · ↑ saltar · F disparar · Esc pausa · 1/2/3 apoio · 4 bênção · 5 intervenção","Tastiera: ← → · ↑ salta · F spara · Esc pausa · 1/2/3 supporto · 4 benedizione · 5 intervento","Tastatură: ← → · ↑ sari · F trage · Esc pauză · 1/2/3 sprijin · 4 binecuvântare · 5 intervenție","Tastatur: ← → · ↑ springen · F Feuer · Esc Pause · 1/2/3 Unterstützung · 4 Segen · 5 Eingriff","キーボード：← →・↑ ジャンプ・F 射撃・Esc 一時停止・1/2/3 支援・4 祝福・5 介入","键盘：← → · ↑ 跳跃 · F 射击 · Esc 暂停 · 1/2/3 支援 · 4 祝福 · 5 干预"],["Mando conectado","Controller connected","Manette connectée","Comando ligado","Controller connesso","Controler conectat","Controller verbunden","コントローラー接続済み","手柄已连接"],["Reproducir intro","Play intro","Lire l'intro","Reproduzir intro","Riproduci intro","Redă introducerea","Intro abspielen","イントロ再生","播放序幕"],["Activar sonido","Enable sound","Activer le son","Ativar som","Attiva audio","Activează sunetul","Ton einschalten","音声を有効化","开启声音"],["Saltar intro","Skip intro","Passer l'intro","Saltar intro","Salta intro","Sari peste introducere","Intro überspringen","イントロをスキップ","跳过序幕"],["Espacio","Space","Espace","Espaço","Spazio","Spațiu","Leertaste","スペース","空格"],["El juego requiere un navegador compatible con Canvas.","This game requires a Canvas-compatible browser.","Ce jeu nécessite un navigateur compatible Canvas.","O jogo requer um navegador compatível com Canvas.","Il gioco richiede un browser compatibile con Canvas.","Jocul necesită un browser compatibil Canvas.","Das Spiel benötigt einen Canvas-kompatiblen Browser.","Canvas対応ブラウザーが必要です。","游戏需要支持 Canvas 的浏览器。"],["Activa JavaScript para jugar.","Enable JavaScript to play.","Activez JavaScript pour jouer.","Ativa JavaScript para jogar.","Attiva JavaScript per giocare.","Activează JavaScript pentru a juca.","Aktiviere JavaScript zum Spielen.","JavaScriptを有効にしてください。","请启用 JavaScript 后游玩。"]]);
const localeIndex=()=>['es','en','fr','pt','it','ro','de','ja','zh'].indexOf(language);
function loc(value){const row=localeRows.find(r=>r[0]===value);return row?row[localeIndex()]:value;}
function localizeApproach(value){const match=String(value||'').match(/^(.*?) · (.*?)\. (.*)$/);return match?loc(match[1])+' · '+loc(match[2])+'. '+loc(match[3]):loc(value||'');}
window.TemplarLocalize=loc;
function localizeStatic(){const root=document.body;const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){if(node.parentElement?.closest('script,style,[lang="la"]'))continue;const original=node._templarOriginal??node.nodeValue;const trimmed=original.trim();const key=trimmed.startsWith('— ')?trimmed.slice(2):trimmed;if(localeRows.some(r=>r[0]===key)){node._templarOriginal=original;node.nodeValue=original.replace(key,loc(key));}}for(const el of root.querySelectorAll('[title],[aria-label]'))for(const attr of ['title','aria-label']){if(!el.hasAttribute(attr))continue;const prior=el['_templar_'+attr]??el.getAttribute(attr);if(localeRows.some(r=>r[0]===prior)){el['_templar_'+attr]=prior;el.setAttribute(attr,loc(prior));}}}

function translateMenu(){const creditsLabel=({es:'Créditos',en:'Credits',fr:'Crédits',pt:'Créditos',it:'Crediti',ro:'Credite',de:'Mitwirkende',ja:'クレジット',zh:'制作人员'})[language]||'Credits';$('frontCreditsButton').textContent=creditsLabel;$('frontCreditsTitle').textContent=creditsLabel; $('return').textContent=({es:'Salir al menú principal',en:'Exit to main menu',fr:'Quitter vers le menu principal',pt:'Sair para o menu principal',it:'Torna al menu principale',ro:'Ieșire la meniul principal',de:'Zum Hauptmenü',ja:'メインメニューへ戻る',zh:'返回主菜单'})[language]||'Exit to main menu';localizeStatic();document.documentElement.lang=language;for(const el of document.querySelectorAll('[data-menu]'))el.textContent=tr(Number(el.dataset.menu));$('resume').textContent=tr(9);$('restart').textContent=tr(2);$('pause').textContent=tr(10);$('mute').textContent=tr(audio.muted?12:11);$('pauseTitle').textContent=tr(10);$('frontLanguageSelect').value=language}
function frontPage(id){for(const k of ['frontEnter','frontOptions','frontCities','frontLanguages','frontStore','frontCredits'])$(k).hidden=k!==id;$('frontBank').textContent=profile.bank;translateMenu()}
function launchFront(mission,mode){if(!missionIsAvailable(mission))return;lastView='';$('frontMenu').hidden=true;$('gameMain').hidden=false;reset(mission);if(mode==='continue'&&profile.checkpoints[mission])resumeCheckpoint();else if(mode==='continue')deploy();else if(mode==='restart'){discardCheckpoint();deploy()}translateMenu()}
const recentMission=()=>{if(Object.values(profile.flightFailures).some(n=>n>=3))return campaignFocus();const saved=Object.keys(profile.checkpoints).map(Number).filter(missionIsAvailable);return saved.includes(lastMission)?lastMission:saved.length?Math.max(...saved):missionIsAvailable(lastMission)?lastMission:campaignFocus()};
$('frontEnter').onclick=()=>frontPage('frontOptions');
$('frontContinue').onclick=()=>launchFront(recentMission(),'continue');
$('frontRestart').onclick=()=>launchFront(recentMission(),'restart');
let selectedFrontCity=0;
function renderCityCards(){
 const host=$('frontCitySelect');host.replaceChildren();
 world.cities.forEach((c,i)=>{
 const first=firstInCity(i), locked=!missionIsAvailable(first), limit=cityMissionLimit(i);
 const completed=Array.from({length:missionsPerCity},(_,j)=>first+j).filter(id=>profile.cityResets[first]?id<profile.cityResets[first]:id<profile.unlocked||profile.complete).length;
 const button=document.createElement('button');button.type='button';button.className='city-card';button.disabled=locked;button.setAttribute('aria-pressed',String(i===selectedFrontCity));
 const scene=[1,2,3,4,5,6,7,8,9,10].map(n=>window.TemplarScenery?.scene(i,n)).find(Boolean);
 if(scene)button.style.backgroundImage='linear-gradient(0deg,#10151aee,#10151a22),url("'+scene.file+'")';
 const name=document.createElement('strong');name.textContent=loc(c.name);
 const progress=document.createElement('span');const hasFlight=i+1<world.cities.length;progress.textContent=(locked?'🔒 ':'')+(completed+(hasFlight&&profile.flights[i+1]?1:0))+'/'+(missionsPerCity+(hasFlight?1:0));
 button.append(name,progress);button.onclick=()=>{selectedFrontCity=i;renderCityCards();renderFrontMissions()};host.append(button);
 });
}
function renderFrontMissions(){
 const host=$('frontMissionSelect');host.replaceChildren();
 const first=firstInCity(selectedFrontCity);
 for(let j=0;j<missionsPerCity;j++){const id=first+j,b=document.createElement('button');b.type='button';b.disabled=!missionIsAvailable(id);b.textContent=String(j+1).padStart(2,'0')+(b.disabled?' 🔒':profile.records[id]?' ★':'');b.onclick=()=>launchFront(id,'select');host.append(b)}
 if(selectedFrontCity+1<world.cities.length){const from=selectedFrontCity,to=from+1,b=document.createElement('button');b.type='button';b.disabled=!flightReady(to);b.textContent='04 · '+loc('Vuelo')+(b.disabled?' 🔒':profile.flights[to]?' ★':'');b.onclick=()=>{if(!flightReady(to))return;$('frontMenu').hidden=true;$('gameMain').hidden=false;startFlight(from,'shop');translateMenu()};host.append(b)}
}
$('frontCity').onclick=()=>{selectedFrontCity=city();renderCityCards();renderFrontMissions();frontPage('frontCities')};
$('frontGo').onclick=()=>launchFront(cityMissionLimit(selectedFrontCity),'select');
$('frontLanguage').onclick=()=>frontPage('frontLanguages');
$('frontShop').onclick=()=>frontPage('frontStore');
$('frontCreditsButton').onclick=()=>frontPage('frontCredits');
for(const el of document.querySelectorAll('.frontBack'))el.onclick=()=>frontPage('frontOptions');
$('frontLanguageSelect').onchange=()=>{language=$('frontLanguageSelect').value;try{localStorage.setItem('templar.language',language)}catch{}translateMenu()};
window.addEventListener('keydown',event=>{if(!$('frontMenu').hidden&&event.code==='Space'){event.preventDefault();if(!$('frontEnter').hidden)frontPage('frontOptions')}});
  document.addEventListener('click',event=>{const b=event.target.closest('button');if(b&&!b.disabled&&(b.closest('#frontMenu')||['pause','resume','restart','return'].includes(b.id)))void audio.menu?.(b.id==='frontEnter'?'enter':b.classList.contains('frontBack')||b.id==='resume'?'back':'select')},true);
  $('frontLanguageSelect').addEventListener('change',()=>{void audio.menu?.()});
  window.addEventListener('keydown',event=>{if(event.code==='Space'&&!event.repeat&&!$('frontMenu').hidden&&!$('frontEnter').hidden)void audio.menu?.('enter')},true);
  window.addEventListener('keydown',event=>{
    if($('frontMenu').hidden||event.repeat)return;
    if(event.code==='Escape'){event.preventDefault();frontPage($('frontOptions').hidden?'frontOptions':'frontEnter');void audio.menu?.('back')}
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)&&document.activeElement?.tagName!=='SELECT'){
      const buttons=[...$('frontMenu').querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
      if(!buttons.length)return;event.preventDefault();const i=buttons.indexOf(document.activeElement);buttons[(i+(event.code==='ArrowUp'||event.code==='ArrowLeft'?-1:1)+buttons.length)%buttons.length].focus();
    }
  });
  applySettings();
  reset();
  frontPage('frontEnter');
  document.documentElement.dataset.ready = 'true';
  $('bootMessage').hidden = true;
  let last = performance.now();
  let lag = 0;
  let uiTime = 0;
  function loop(now) {
    pollController();
    if (!$('frontMenu').hidden) { last=now; lag=0; requestAnimationFrame(loop); return; }
    const elapsed = clamp((now - last) / 1000, 0, .08);
    last = now;
    lag += elapsed;
    while (lag >= 1 / 60) {
      advance(1 / 60);
      lag -= 1 / 60;
    }
    if (!s.paused || paintDirty) {
      draw();
      paintDirty = false;
    }
    uiTime += elapsed;
    if (uiTime >= .1) {
      ui();
      uiTime = 0;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
