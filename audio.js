(() => {
  'use strict';

  const muteKey = 'templar.audio.muted';
  const volumeKey = 'templar.audio.volume';
  const ambienceKey = 'templar.audio.ambience';
  const musicKey = 'templar.audio.music';
  const battleMusicKey = 'templar.audio.battleMusic';
  const musicVolumeKey = 'templar.audio.musicVolume';
  const masterVolume = 0.62;
  const lastPlayed = new Map();
  const lastCaption = new Map();
  const cueListeners = new Set();
  const captions = {
    rifle: 'Disparo de fusil', machinegun: 'Ráfaga de ametralladora',
    rocket: 'Lanzamiento de cohete', flame: 'Lanzallamas', hit: 'Impacto',
    kill: 'Enemigo abatido', hurt: 'Tu escuadrón recibe daño',
    coin: 'Moneda recogida', steal: 'Monedas robadas', jump: 'Salto',
    shield: 'Escudo activado', drone: 'Dron en aproximación',
    air: 'Apoyo aéreo', deploy: 'Puesto de defensa', wave: 'Llega una horda',
    victory: 'Misión cumplida', defeat: 'Escuadrón derrotado',
    warning: 'Ataque enemigo inminente', boss: 'Entra el jefe', checkpoint: 'Punto de control guardado',
    blessing: 'Bendición · Vitalidad restaurada', firebomb: 'Bomba de fuego en el aire', selfburst: 'Explosión enemiga',
    intervention: 'Descienden los ángeles', 'intervention-strike': 'Ataque de los ángeles',
    'wizard-cast': 'El brujo paraliza a los apoyos',
    'dragon-challenge': 'Ruge el dragón rojo',
    'dragon-failure': 'Torbellino de calaveras',
    'dragon-success': 'San Miguel detiene al dragón',
    'demon-flame': 'El demonio escupe fuego', 'mine-warning': 'Bomba del recorrido activada', mine: 'Explosión en el recorrido'
  };
  const sceneTones = [55, 62, 49, 52, 58, 65, 46, 61, 43, 41];
  const chant = { path: 'assets/ecce-lignum-crucis.mp3', gain: .50, offset: 0 };
  const warDrums = { path: 'assets/war-drums.mp3', gain: .20, offset: 0 };
  const soundtrack = ['A','B','C','D','E','F'].map(id=>({path:'assets/soundtrack/'+id+'.mp3',gain:.65,offset:0}));
  const missionMusic='DFABCEFAB CDE AFC BED FBA ECD BDF ACE'.replace(/ /g,'');
  let missionTrack=null;
  let context;
  let master;
  let effects;
  let environment;
  let musicBus;
  let noise;
  let atmosphere;
  let muted = false;
  let paused = false;
  let ambience = false;
  let ambienceEnabled = true;
  let musicEnabled = true;
  let battleMusicEnabled = true;
  let musicVolume = .6;
  let volume = .8;
  let city = 0;
  let scene = 'travel';

  const clampVolume = value => Math.max(0, Math.min(1, value));

  function remember(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Optional storage. */ }
  }

  try {
    muted = localStorage.getItem(muteKey) === '1';
    ambienceEnabled = localStorage.getItem(ambienceKey) !== '0';
    musicEnabled = localStorage.getItem(musicKey) !== '0';
    battleMusicEnabled = localStorage.getItem(battleMusicKey) !== '0';
    const stored = localStorage.getItem(volumeKey);
    if (stored !== null && Number.isFinite(Number(stored))) volume = clampVolume(Number(stored));
    const storedMusic = localStorage.getItem(musicVolumeKey);
    if (storedMusic !== null && Number.isFinite(Number(storedMusic))) musicVolume = clampVolume(Number(storedMusic));
  } catch {
    // Sound still works in private browsing and embedded contexts.
  }

  function tone(start, end, duration, volume, type = 'triangle', delay = 0, output = effects) {
    const source = context.createOscillator();
    const envelope = context.createGain();
    const when = context.currentTime + delay;
    source.type = type;
    source.frequency.setValueAtTime(start, when);
    source.frequency.exponentialRampToValueAtTime(end, when + duration);
    envelope.gain.setValueAtTime(0.001, when);
    envelope.gain.exponentialRampToValueAtTime(volume, when + Math.min(duration / 3, 0.012));
    envelope.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(envelope);
    envelope.connect(output);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
    };
    source.start(when);
    source.stop(when + duration + 0.005);
  }

  function grit(duration, volume, start, end, type = 'lowpass', delay = 0) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    const when = context.currentTime + delay;
    source.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(start, when);
    filter.frequency.exponentialRampToValueAtTime(end, when + duration);
    envelope.gain.setValueAtTime(volume, when);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(effects);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
    source.start(when, Math.random() * 0.22);
    source.stop(when + duration);
  }

  function chime(notes, duration, volume, type, output = effects) {
    notes.forEach((note, i) => tone(note, note * 0.996, duration, volume, type, i * 0.095, output));
  }

  const cues = {
    rifle() {
      grit(0.087, 0.29, 4100, 330);
      tone(190, 62, 0.073, 0.10);
      grit(0.031, 0.059, 3400, 1700, 'bandpass', 0.068);
    },
    machinegun() {
      grit(0.048, 0.22, 3000, 430);
      tone(124, 54, 0.056, 0.081, 'square');
    },
    rocket() {
      grit(0.34, 0.24, 2000, 180);
      tone(180, 39, 0.28, 0.17, 'sawtooth');
      tone(440, 770, 0.19, 0.055, 'sine', 0.12);
    },
    flame() {
      grit(0.19, 0.17, 1100, 410, 'bandpass');
      tone(87, 52, 0.15, 0.045, 'triangle');
    },
    hit() {
      grit(0.06, 0.095, 3300, 260, 'bandpass');
    },
    kill() {
      tone(105, 52, 0.11, 0.095);
      grit(0.115, 0.13, 1350, 190);
    },
    hurt() {
      tone(176, 75, 0.14, 0.18, 'sawtooth');
    },
    coin() {
      tone(784, 798, 0.12, 0.11, 'triangle');
      tone(1175, 1167, 0.19, 0.12, 'sine', 0.065);
      tone(2349, 2310, 0.12, 0.028, 'sine', 0.065);
    },
    steal() {
      chime([494, 349, 262], 0.14, 0.12, 'triangle');
    },
    jump() {
      tone(130, 315, 0.10, 0.08);
    },
    shield() {
      tone(220, 780, 0.30, 0.13, 'sine');
      tone(660, 440, 0.31, 0.08, 'triangle', 0.07);
    },
    drone() {
      tone(75, 190, 0.32, 0.14, 'sawtooth');
      chime([330, 440, 550], 0.085, 0.085, 'sine');
    },
    air() {
      grit(0.62, 0.34, 1250, 70);
      tone(205, 38, 0.58, 0.22, 'triangle');
      grit(0.34, 0.21, 950, 100, 'lowpass', 0.22);
    },
    blessing() {
      chime([293.66, 440, 587.33, 659.25, 880], 0.67, 0.095, 'sine');
      tone(146.83, 146.83, 0.92, 0.10, 'triangle', 0.12);
      tone(1174.66, 1167, 0.62, 0.024, 'sine', 0.46);
    },
    intervention() {
      tone(79, 126, .55, .10, 'sine');
      tone(293, 392, .43, .06, 'triangle', .12);
      tone(440, 587, .48, .04, 'sine', .27);
      grit(.35, .05, 480, 1860, 'bandpass', .14);
    },
    'intervention-strike'() {
      grit(.37, .13, 1880, 320, 'lowpass');
      tone(165, 44, .44, .16, 'sine');
      chime([587, 880, 1174], .40, .045, 'triangle');
    },
    'wizard-cast'() {
      tone(630, 248, .29, .09, 'triangle');
      tone(113, 78, .35, .10, 'sine', .05);
      grit(.29, .08, 1120, 360, 'bandpass');
    },
    'dragon-challenge'() {
      grit(.46, .22, 380, 125, 'lowpass');
      tone(82, 57, .39, .13, 'sawtooth');
      tone(491, 531, .16, .08, 'triangle', .30);
    },
    'dragon-failure'() {
      grit(.72, .24, 450, 1600, 'bandpass');
      grit(.56, .13, 1350, 225, 'lowpass', .23);
      tone(144, 43, .52, .16, 'sawtooth', .33);
    },
    'dragon-success'() {
      grit(.24, .12, 1440, 60, 'lowpass', .18);
      tone(740, 1280, .35, .09, 'triangle');
      tone(90, 43, .34, .15, 'sine', .23);
      tone(1047, 784, .34, .05, 'sine', .24);
    },
    firebomb() {
      tone(372, 168, 0.22, 0.07, 'triangle');
      grit(0.28, 0.12, 2100, 810, 'bandpass', 0.18);
    },
    selfburst() {
      grit(0.30, 0.24, 1900, 140);
      tone(155, 49, 0.29, 0.14, 'triangle');
    },
    'demon-flame'() {
      grit(0.52, 0.19, 1100, 360, 'bandpass');
      tone(98, 68, 0.42, 0.10, 'sawtooth');
    },
    'mine-warning'() {
      tone(680, 630, 0.10, 0.08, 'square');
      tone(770, 740, 0.10, 0.08, 'square', 0.18);
    },
    mine() {
      grit(0.37, 0.22, 1600, 125);
      tone(128, 40, 0.30, 0.13, 'triangle');
    },
    deploy() {
      chime([196, 293, 392], 0.19, 0.13, 'triangle');
    },
    wave() {
      chime([262, 349, 440], 0.18, 0.13, 'triangle');
    },
    victory() {
      chime([196, 262, 330, 392, 523, 659], 0.30, 0.14, 'triangle');
      tone(130, 130, 0.6, 0.13, 'sine', 0.27);
    },
    defeat() {
      chime([311, 277, 196, 130], 0.29, 0.15, 'triangle');
    },
    warning() {
      tone(456, 393, 0.11, 0.10, 'triangle');
      tone(588, 481, 0.13, 0.07, 'triangle', 0.11);
    },
    boss() {
      grit(0.40, 0.19, 420, 105);
      tone(146, 55, 0.46, 0.14, 'triangle');
      tone(110, 82, 0.38, 0.09, 'sine', 0.13);
    },
    checkpoint() {
      chime([392, 523, 784], 0.2, 0.12, 'sine');
    }
  };

  function soundscape(key) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    const low = context.createOscillator();
    const harmony = context.createOscillator();
    const now = context.currentTime;
    const battle = scene === 'combat';
    const root = sceneTones[city];
    source.buffer = noise;
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = (battle ? 250 : 145) + city * 9;
    low.type = 'sine';
    low.frequency.value = root;
    harmony.type = 'sine';
    harmony.frequency.value = root * (battle ? 1.497 : 2.003);
    const notes = context.createGain();
    notes.gain.value = battle ? 0.095 : 0.065;
    low.connect(notes);
    harmony.connect(notes);
    notes.connect(level);
    source.connect(filter);
    filter.connect(level);
    level.connect(environment);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(battle ? 0.15 : 0.12, now + 0.64);
    source.start(now, city * 0.073);
    low.start(now);
    harmony.start(now);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      low.disconnect();
      harmony.disconnect();
      notes.disconnect();
      level.disconnect();
    };
    return { key, source, low, harmony, level };
  }

  function stopSoundscape(layers) {
    const now = context.currentTime;
    const gain = layers.level.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
    else {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
    }
    gain.setTargetAtTime(0, now, 0.055);
    // Stop the noise last because its callback disconnects every node.
    layers.low.stop(now + 0.26);
    layers.harmony.stop(now + 0.26);
    layers.source.stop(now + 0.27);
  }

  async function loadTrack(track) {
    track.loading = true;
    try {
      const response = await fetch(track.path);
      if (!response.ok) {track.failed=true;syncMusic();return;}
      track.buffer = await context.decodeAudioData(await response.arrayBuffer());
      syncMusic();
    } catch {
      track.failed=true;syncMusic();
    } finally {
      track.loading = false;
    }
  }

  function syncTrack(track, shouldPlay, now) {
    if (shouldPlay && !track.playback) {
      if (!track.buffer) {
        if (!track.loading) loadTrack(track);
        return;
      }
      const source = context.createBufferSource();
      const fade = context.createGain();
      source.buffer = track.buffer;
      source.loop = true;
      source.connect(fade);
      fade.connect(musicBus);
      fade.gain.setValueAtTime(0, now);
      fade.gain.setTargetAtTime(track.gain, now, .09);
      source.onended = () => {
        source.disconnect();
        fade.disconnect();
      };
      source.start(now, track.offset);
      track.playback = { source, fade, startedAt: now };
    } else if (!shouldPlay && track.playback) {
      const { source, fade, startedAt } = track.playback;
      track.offset = (track.offset + now - startedAt) % track.buffer.duration;
      track.playback = null;
      fade.gain.cancelScheduledValues(now);
      fade.gain.setTargetAtTime(0, now, .035);
      source.stop(now + .15);
    }
  }

  function syncMusic() {
    if (!context) return;
    const now = context.currentTime;
    musicBus.gain.setTargetAtTime(musicVolume, now, .05);
    const shouldPlay = context.state === 'running' && ambience && musicEnabled && !paused && !muted && volume > 0 && musicVolume > 0;
    const selected=missionTrack&&!missionTrack.failed?missionTrack:null;
    for(const track of soundtrack)syncTrack(track,shouldPlay&&track===selected,now);
    syncTrack(chant,shouldPlay&&!selected,now);
    syncTrack(warDrums,shouldPlay&&!selected&&battleMusicEnabled&&scene==='combat',now);
  }

  function syncAmbience() {
    const shouldPlay = context && context.state === 'running' && ambience && ambienceEnabled && !paused && !muted && volume > 0;
    const wanted = shouldPlay ? city + ':' + scene : null;
    if (atmosphere?.key === wanted) return;
    if (atmosphere) {
      stopSoundscape(atmosphere);
      atmosphere = null;
    }
    if (wanted) atmosphere = soundscape(wanted);
  }

  function syncLevels() {
    if (!context) return;
    const now = context.currentTime;
    master.gain.setTargetAtTime(muted ? 0 : masterVolume * volume, now, 0.025);
    effects.gain.setTargetAtTime(paused ? 0 : 1, now, 0.025);
    syncAmbience();
    syncMusic();
  }

  function createContext() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    const candidate = new Audio();
    const bus = candidate.createGain();
    const ambienceBus = candidate.createGain();
    const music = candidate.createGain();
    const compressor = candidate.createDynamicsCompressor();
    const output = candidate.createGain();
    const buffer = candidate.createBuffer(1, candidate.sampleRate, candidate.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    compressor.threshold.value = -17;
    compressor.ratio.value = 4;
    output.gain.value = muted ? 0 : masterVolume * volume;
    bus.gain.value = paused ? 0 : 1;
    bus.connect(compressor);
    ambienceBus.connect(compressor);
    music.connect(compressor);
    compressor.connect(output);
    output.connect(candidate.destination);
    context = candidate;
    master = output;
    effects = bus;
    environment = ambienceBus;
    musicBus = music;
    noise = buffer;
    context.addEventListener('statechange', syncLevels);
    return true;
  }

  async function unlock() {
    try {
      if (!context && !createContext()) return false;
      if (context.state !== 'running') {
        // Resume is invoked synchronously in the gesture handler for iOS Safari.
        // Some blocking policies keep the promise pending until another gesture.
        let timeout;
        const resume = context.resume();
        try {
          await Promise.race([resume, new Promise(resolve => { timeout = setTimeout(resolve, 600); })]);
        } finally {
          clearTimeout(timeout);
        }
      }
      syncLevels();
      return context.state === 'running';
    } catch {
      return false;
    }
  }

  function status() {
    if (muted) return 'Audio silenciado';
    if (volume === 0) return 'Volumen en cero';
    if (context && context.state === 'running') return 'Audio activo';
    if (!(window.AudioContext || window.webkitAudioContext)) return 'Audio no disponible';
    return 'Toca para activar el audio';
  }

  function cueLabel(event) {
    return Object.prototype.hasOwnProperty.call(captions, event) ? captions[event] : '';
  }

  function publishCue(event) {
    if (!cueListeners.size) return;
    const now = performance.now();
    const interval = event === 'rifle' || event === 'machinegun' || event === 'flame' ? 1000 : 250;
    if (now - (lastCaption.get(event) ?? -Infinity) < interval) return;
    lastCaption.set(event, now);
    const label = cueLabel(event);
    if (label) {
      for (const listener of cueListeners) listener({ event, label });
    }
  }

  window.TemplarAudio = {
    unlock,
    async menu(kind = 'select') {
      if (muted || volume === 0 || !await unlock() || muted || volume === 0) return;
      const now = context.currentTime;
      if (now - (lastPlayed.get('menu') ?? -Infinity) < .07) return;
      lastPlayed.set('menu', now);
      if (kind === 'enter') {
        tone(220,330,.12,.08,'triangle',0,master);
        tone(440,660,.16,.065,'triangle',.08,master);
      } else if (kind === 'back') {
        tone(440,220,.12,.065,'triangle',0,master);
      } else {
        tone(330,490,.075,.065,'triangle',0,master);
        tone(660,550,.09,.035,'sine',.035,master);
      }
    },
    play(event) {
      if (paused || !Object.prototype.hasOwnProperty.call(cues, event)) return;
      publishCue(event);
      if (!context || context.state !== 'running' || muted || volume === 0) return;
      const now = context.currentTime;
      const interval = event === 'warning' ? 0.25 : event === 'kill' ? 0.09 : 0.055;
      if (now - (lastPlayed.get(event) ?? -Infinity) < interval) return;
      lastPlayed.set(event, now);
      cues[event]();
    },
    onCue(listener) {
      if (typeof listener !== 'function') return () => {};
      cueListeners.add(listener);
      return () => cueListeners.delete(listener);
    },
    cueLabel,
    setMuted(value) {
      muted = Boolean(value);
      remember(muteKey, muted ? '1' : '0');
      syncLevels();
    },
    get muted() {
      return muted;
    },
    setVolume(value) {
      if (!Number.isFinite(value)) return;
      volume = clampVolume(value);
      remember(volumeKey, String(volume));
      syncLevels();
    },
    get volume() {
      return volume;
    },
    setAmbienceEnabled(value) {
      ambienceEnabled = Boolean(value);
      remember(ambienceKey, ambienceEnabled ? '1' : '0');
      syncAmbience();
    },
    get ambienceEnabled() {
      return ambienceEnabled;
    },
    setMusicEnabled(value) {
      musicEnabled = Boolean(value);
      remember(musicKey, musicEnabled ? '1' : '0');
      syncMusic();
    },
    get musicEnabled() {
      return musicEnabled;
    },
    setBattleMusicEnabled(value) {
      battleMusicEnabled = Boolean(value);
      remember(battleMusicKey, battleMusicEnabled ? '1' : '0');
      syncMusic();
    },
    get battleMusicEnabled() {
      return battleMusicEnabled;
    },
    setMusicVolume(value) {
      if (!Number.isFinite(value)) return;
      musicVolume = clampVolume(value);
      remember(musicVolumeKey, String(musicVolume));
      syncMusic();
    },
    get musicVolume() {
      return musicVolume;
    },
    setPaused(value) {
      if (paused === Boolean(value)) return;
      paused = Boolean(value);
      syncLevels();
    },
    setMission(id) {
      if(context&&missionTrack)syncTrack(missionTrack,false,context.currentTime);
      missionTrack=soundtrack['ABCDEF'.indexOf(missionMusic[id-1])]||null;
      if(missionTrack){missionTrack.offset=0;missionTrack.failed=false;}
      for(const track of soundtrack)if(track!==missionTrack&&!track.playback)track.buffer=null;
      syncMusic();
    },
    setAmbience(value) {
      if (ambience === Boolean(value)) return;
      ambience = Boolean(value);
      syncAmbience();
      syncMusic();
    },
    setScene(index, state) {
      const nextCity = Number.isInteger(index) && index >= 0 && index < sceneTones.length ? index : 0;
      const nextScene = state === 'combat' ? 'combat' : 'travel';
      if (nextCity === city && nextScene === scene) return;
      city = nextCity;
      scene = nextScene;
      syncAmbience();
      syncMusic();
    },
    status,
    async test() {
      const active = await unlock();
      if (!active || muted || volume === 0) return status();
      chime([440, 554, 660], 0.24, 0.16, 'sine', master);
      return 'Audio activo · tono enviado';
    }
  };
})();
