(() => {
  'use strict';

  const muteKey = 'templar.audio.muted';
  const volumeKey = 'templar.audio.volume';
  const ambienceKey = 'templar.audio.ambience';
  const musicKey = 'templar.audio.music';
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
    'demon-flame': 'El demonio escupe fuego', 'mine-warning': 'Bomba del recorrido activada', mine: 'Explosión en el recorrido'
  };
  const sceneTones = [55, 62, 49, 52, 58, 65, 46, 61, 43, 41];
  // Original Dorian phrases with a reciting tone and unaccompanied cadences.
  // The vowel shapes color the two unison voices without using recordings.
  const chantPitches = [146.83, 164.81, 174.61, 196, 220, 246.94, 261.63, 293.66];
  const vowels = {
    u: [325, 750, 2250],
    o: [440, 940, 2480],
    a: [660, 1180, 2570],
    e: [495, 1720, 2630]
  };
  const chant = [
    [0, 1.12, 'u'], [2, .54, 'o'], [3, .46, 'o'], [4, 1.38, 'a'], [3, .51, 'o'],
    [2, .61, 'o'], [1, .52, 'u'], [0, 1.24, 'u'], [null, .60],
    [2, .80, 'o'], [4, 1.10, 'a'], [5, .47, 'e'], [4, .72, 'a'], [3, .44, 'o'],
    [4, .58, 'o'], [2, 1.29, 'u'], [null, .48],
    [3, .82, 'o'], [4, .69, 'a'], [6, .54, 'e'], [7, .85, 'a'], [6, .53, 'e'],
    [4, 1.13, 'a'], [3, .56, 'o'], [2, .75, 'o'], [null, .54],
    [4, 1.23, 'a'], [3, .50, 'o'], [1, .63, 'u'], [2, .48, 'o'], [1, .68, 'u'],
    [0, 2.26, 'u'], [null, .90]
  ];
  const tableSize = 1024;
  const chantSampleRate = 22050;
  let context;
  let master;
  let effects;
  let environment;
  let musicBus;
  let noise;
  let atmosphere;
  let musicBuffer;
  let musicSource;
  let musicOffset = 0;
  let muted = false;
  let paused = false;
  let ambience = false;
  let ambienceEnabled = true;
  let musicEnabled = true;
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

  function voiceTable(frequency, vowel) {
    const table = new Float32Array(tableSize);
    const [first, second, third] = vowels[vowel];
    const resonance = (partial, target, spread) => Math.exp(-(((partial - target) / spread) ** 2));
    for (let harmonic = 1; harmonic <= 18; harmonic++) {
      const partial = frequency * harmonic;
      const weight = (0.28 + 1.25 * resonance(partial, first, 166) +
        0.75 * resonance(partial, second, 290) + 0.24 * resonance(partial, third, 455)) / harmonic ** .92;
      const step = harmonic * Math.PI * 2 / tableSize;
      for (let i = 0; i < tableSize; i++) table[i] += Math.sin(i * step + harmonic * .29) * weight;
    }
    let peak = 0;
    for (const sample of table) peak = Math.max(peak, Math.abs(sample));
    return table.map(sample => sample / peak);
  }

  function renderChant() {
    const length = Math.ceil(chant.reduce((total, [, duration]) => total + duration, 0) * chantSampleRate);
    const buffer = context.createBuffer(1, length, chantSampleRate);
    const dry = new Float32Array(length);
    const tables = new Map();
    const table = (degree, vowel) => {
      const key = degree + vowel;
      if (!tables.has(key)) tables.set(key, voiceTable(chantPitches[degree], vowel));
      return tables.get(key);
    };
    let cursor = 0;
    let leadPhase = 0;
    let unisonPhase = tableSize / 4;
    for (const [degree, duration, vowel] of chant) {
      const count = Math.floor(duration * chantSampleRate);
      if (degree !== null) {
        const frequency = chantPitches[degree];
        const closed = table(degree, 'u');
        const open = table(degree, vowel);
        const onset = Math.min(duration * .18, .16);
        const release = Math.min(duration * .24, .22);
        const step = frequency * tableSize / chantSampleRate;
        for (let i = 0; i < count; i++) {
          const time = i / chantSampleRate;
          const absolute = (cursor + i) / chantSampleRate;
          const envelope = Math.min(1, time / onset, (duration - time) / release);
          const opening = Math.min(1, time / .22, (duration - time) / .16);
          const leadIndex = Math.floor(leadPhase);
          const unisonIndex = Math.floor(unisonPhase);
          const lead = closed[leadIndex] + (open[leadIndex] - closed[leadIndex]) * opening;
          const unison = closed[unisonIndex] + (open[unisonIndex] - closed[unisonIndex]) * opening;
          dry[cursor + i] = (.47 * lead + .15 * unison) * envelope * (.94 + .06 * Math.sin(time * 6));
          leadPhase = (leadPhase + step * (1 + .0021 * Math.sin(absolute * 20))) % tableSize;
          unisonPhase = (unisonPhase + step * (.997 + .0031 * Math.sin(absolute * 16.7 + 1))) % tableSize;
        }
      }
      cursor += count;
    }

    // Sparse reflections are baked into the loop for a stone-room tail.
    const samples = buffer.getChannelData(0);
    const echoes = [[.053, .13], [.108, .10], [.182, .075], [.291, .05], [.44, .025]]
      .map(([delay, gain]) => [Math.round(delay * chantSampleRate), gain]);
    for (let i = 0; i < samples.length; i++) {
      let sample = dry[i];
      for (const [delay, gain] of echoes) sample += dry[(i + length - delay) % length] * gain;
      samples[i] = sample;
    }
    return buffer;
  }

  function syncMusic() {
    if (!context) return;
    const now = context.currentTime;
    musicBus.gain.setTargetAtTime(musicVolume * .50, now, .05);
    const shouldPlay = context.state === 'running' && ambience && musicEnabled && !paused && !muted && volume > 0 && musicVolume > 0;
    if (shouldPlay && !musicSource) {
      if (!musicBuffer) musicBuffer = renderChant();
      const source = context.createBufferSource();
      const fade = context.createGain();
      const start = context.currentTime;
      source.buffer = musicBuffer;
      source.loop = true;
      source.connect(fade);
      fade.connect(musicBus);
      fade.gain.setValueAtTime(0, start);
      fade.gain.setTargetAtTime(1, start, .09);
      source.onended = () => {
        source.disconnect();
        fade.disconnect();
      };
      source.start(start, musicOffset);
      musicSource = { source, fade, start };
    } else if (!shouldPlay && musicSource) {
      const { source, fade, start } = musicSource;
      musicOffset = (musicOffset + now - start) % musicBuffer.duration;
      musicSource = null;
      fade.gain.cancelScheduledValues(now);
      fade.gain.setTargetAtTime(0, now, .035);
      source.stop(now + .15);
    }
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
    const chantBus = candidate.createGain();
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
    chantBus.connect(compressor);
    compressor.connect(output);
    output.connect(candidate.destination);
    context = candidate;
    master = output;
    effects = bus;
    environment = ambienceBus;
    musicBus = chantBus;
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
