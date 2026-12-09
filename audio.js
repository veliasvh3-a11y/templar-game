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
    'demon-flame': 'El demonio escupe fuego', 'mine-warning': 'Bomba del recorrido activada', mine: 'Explosión en el recorrido',
    'flight-wave': 'Nueva oleada enemiga', 'flight-dragon': 'Ruge un dragón', 'flight-damage': 'La nave recibe daño',
    'flight-dodge': 'Tonel de esquiva', 'flight-powerup': 'Mejora recogida', 'flight-cross': 'Triple Cruz',
    'flight-boost': 'Impulso final', 'flight-arrival': 'Llegada a destino', 'flight-down': 'Nave derribada'
  };
  const sceneTones = [55, 62, 49, 52, 58, 65, 46, 61, 43, 41];
  const chant = { path: 'assets/ecce-lignum-crucis.mp3', gain: .50, offset: 0 };
  const warDrums = { path: 'assets/war-drums.mp3', gain: .20, offset: 0 };
  const soundtrack = ['A','B','C','D','E','F'].map(id=>({path:'assets/soundtrack/'+id+'.mp3',gain:.65,offset:0}));
  const missionMusic='DFABCEFAB CDE AFC BED FBA ECD BDF ACE'.replace(/ /g,'');
  const menuTrack={path:'assets/soundtrack/Menu.mp3',gain:.5,offset:0,menu:true};
  const flightTrack={path:'assets/soundtrack/Minijuego.mp3',gain:.585,offset:0};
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
    },
    // Vuelo entre ciudades: efectos breves; el disparo suena ~8 veces por segundo.
    'flight-shot'() {
      tone(1320, 760, 0.035, 0.012, 'square');
    },
    'flight-hit'() {
      grit(0.035, 0.045, 2900, 1100, 'bandpass');
    },
    'flight-explode'() {
      grit(0.30, 0.15, 1500, 110);
      tone(140, 42, 0.26, 0.10, 'triangle');
    },
    'flight-dragon'() {
      grit(0.42, 0.13, 520, 150, 'lowpass');
      tone(98, 61, 0.38, 0.085, 'sawtooth');
      tone(330, 247, 0.22, 0.035, 'triangle', 0.08);
    },
    'flight-damage'() {
      tone(220, 92, 0.15, 0.11, 'sawtooth');
      grit(0.08, 0.07, 2100, 420, 'bandpass');
    },
    'flight-dodge'() {
      grit(0.21, 0.065, 600, 2700, 'bandpass');
      tone(300, 520, 0.17, 0.028, 'sine');
    },
    'flight-powerup'() {
      chime([523.25, 659.25, 783.99, 1046.5], 0.11, 0.06, 'triangle');
    },
    'flight-cross'() {
      chime([293.66, 440, 587.33, 880], 0.38, 0.075, 'triangle');
      grit(0.45, 0.07, 800, 3000, 'bandpass');
      tone(146.83, 146.83, 0.62, 0.08, 'sine', 0.05);
    },
    'flight-wave'() {
      chime([220, 293.66, 349.23], 0.15, 0.075, 'triangle');
    },
    'flight-boost'() {
      grit(0.95, 0.11, 280, 3300, 'bandpass');
      tone(110, 440, 0.9, 0.06, 'sawtooth');
    },
    'flight-arrival'() {
      chime([293.66, 369.99, 440, 587.33], 0.34, 0.09, 'triangle');
      tone(146.83, 146.83, 0.9, 0.08, 'sine', 0.3);
    },
    'flight-down'() {
      grit(0.7, 0.19, 1200, 80);
      chime([392, 311.13, 261.63, 196], 0.27, 0.1, 'triangle');
    }
  };

  // ---------------------------------------------------------------------------
  // Marcha de vuelo (original): re menor, 132 ppm, 32 compases en bucle.
  // Bajo pulsante, arpegio de pulso estrecho, melodía de órgano/cuadrada filtrada
  // con organum en cuartas en la segunda mitad, caja de marcha y timbal sintéticos.
  // ---------------------------------------------------------------------------
  const flightTempo = 132;
  const flightStep = 60 / flightTempo / 4;
  const flightBars = 32;
  const flightLevel = .576;
  const hook = [
    [[74,4],[69,2],[74,2],[77,4],[76,2],[74,2]],
    [[76,6],[72,2],[67,4],[72,2],[76,2]],
    [[77,4],[74,2],[77,2],[79,4],[77,2],[74,2]],
    [[76,8],[73,4],[69,4]]
  ];
  const flightLead = [
    ...hook,
    [[74,4],[69,2],[74,2],[77,4],[79,2],[81,2]],
    [[79,6],[76,2],[72,4],[76,4]],
    [[74,4],[77,4],[76,4],[73,4]],
    [[74,12],[0,4]],
    [[81,6],[77,2],[74,4],[77,4]],
    [[81,4],[79,2],[77,2],[72,4],[77,4]],
    [[79,6],[76,2],[72,4],[76,2],[79,2]],
    [[77,8],[74,8]],
    [[74,2],[77,2],[82,4],[81,2],[79,2],[77,4]],
    [[76,2],[79,2],[84,4],[82,2],[81,2],[79,4]],
    [[81,4],[79,2],[77,2],[76,4],[73,4]],
    [[76,8],[69,4],[0,4]],
    [[72,4],[77,8],[81,4]],
    [[79,8],[76,4],[72,4]],
    [[74,4],[77,4],[81,6],[79,2]],
    [[77,12],[74,4]],
    [[72,4],[77,4],[81,4],[84,4]],
    [[79,6],[81,2],[79,4],[76,4]],
    [[77,4],[74,4],[70,4],[74,4]],
    [[73,8],[76,4],[81,4]],
    ...hook,
    [[74,4],[69,2],[74,2],[77,4],[81,4]],
    [[82,6],[81,2],[79,4],[74,4]],
    [[76,4],[77,2],[76,2],[73,4],[76,4]],
    [[74,8],[69,2],[74,2],[0,4]]
  ];
  const flightChordTable = { Dm: [38, 3], C: [36, 4], Bb: [34, 4], A: [33, 4], F: [41, 4], Gm: [43, 3] };
  const flightChords = ('Dm C Bb A Dm C Bb/A Dm ' + 'Dm F C Dm Bb C A A ' +
    'F C Dm Bb F C Bb A ' + 'Dm C Bb A Dm Gm A Dm').trim().split(' ');
  const minorScale = new Set([2, 4, 5, 7, 9, 10, 0]);
  const flightScore = (() => {
    const steps = Array.from({ length: flightBars * 16 }, () => []);
    flightLead.forEach((bar, index) => {
      let at = index * 16;
      for (const [note, length] of bar) {
        if (note) {
          steps[at].push({ voice: 'lead', note, length });
          if (index >= 16) {
            // Organum: cuarta paralela por debajo, ajustada a la escala de re menor.
            let lower = note - 5;
            if (!minorScale.has(lower % 12)) lower--;
            steps[at].push({ voice: 'organ', note: lower, length });
          }
        }
        at += length;
      }
    });
    flightChords.forEach((name, bar) => {
      const halves = name.split('/');
      const cadence = bar % 8 === 7;
      for (let step = 0; step < 16; step++) {
        const [root, third] = flightChordTable[halves[step < 8 || halves.length === 1 ? 0 : 1]];
        const at = bar * 16 + step;
        if (cadence ? step % 4 === 0 : step % 2 === 0) {
          const pattern = cadence ? [0, 7, 12, 7] : bar >= 16 && bar < 24 ? [0, 7, 12, 7, 0, 12, 7, 12] : [0, 12, 0, 12, 0, 12, 7, 12];
          const offset = pattern[(cadence ? step / 4 : step / 2) % pattern.length];
          steps[at].push({ voice: 'bass', note: root + offset, length: cadence ? 3 : 1.6, accent: step % 4 === 0 });
        }
        const arpEvery = bar < 8 ? 2 : 1;
        if (step % arpEvery === 0) {
          const tones = [0, third, 7, 12, 7, third];
          const tone = tones[(step / arpEvery) % tones.length];
          steps[at].push({ voice: 'arp', note: root + 24 + tone, length: .6 * arpEvery });
        }
        if (step === 0 || step === 8) steps[at].push({ voice: 'timpani', note: step ? root + 7 - 12 * (root + 7 > 45) : root });
        if (step === 4 || step === 12) steps[at].push({ voice: 'snare', level: 1 });
        if (bar % 2 === 1 && (step === 14 || step === 15)) steps[at].push({ voice: 'snare', level: .38 });
        if ((bar === 15 || bar === 23) && step >= 8) steps[at].push({ voice: 'snare', level: .3 + (step - 8) * .08 });
        if (bar === 31 && step >= 8 && step % 2 === 0) steps[at].push({ voice: 'timpani', note: 33 });
        if (bar >= 8 && step % 2 === 1) steps[at].push({ voice: 'hat' });
      }
    });
    return steps;
  })();
  const flight = { wanted: false, session: null, step: 0 };
  let flightWaves = null;

  function waveShapes() {
    if (flightWaves) return flightWaves;
    const size = 24;
    const organReal = new Float32Array(size), organImag = new Float32Array(size);
    const drawbars = [0, 1, .42, .36, .16, .22, .06, .15, .04, .1, .02, .07];
    drawbars.forEach((value, i) => { organImag[i] = value; });
    const pulseReal = new Float32Array(size), pulseImag = new Float32Array(size);
    for (let n = 1; n < size; n++) pulseReal[n] = 2 / (n * Math.PI) * Math.sin(n * Math.PI * .125);
    flightWaves = {
      organ: context.createPeriodicWave(organReal, organImag),
      pulse: context.createPeriodicWave(pulseReal, pulseImag)
    };
    return flightWaves;
  }

  const midi = note => 440 * Math.pow(2, (note - 69) / 12);

  function flightNote(output, wave, frequency, when, duration, level, attack = .008, sustain = .7) {
    const source = context.createOscillator();
    const envelope = context.createGain();
    if (typeof wave === 'string') source.type = wave;
    else source.setPeriodicWave(wave);
    source.frequency.setValueAtTime(frequency, when);
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(level, when + attack);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, level * sustain), when + attack + .07);
    envelope.gain.setValueAtTime(Math.max(.0002, level * sustain), when + Math.max(attack + .07, duration - .04));
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration + .03);
    source.connect(envelope);
    envelope.connect(output);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
    };
    source.start(when);
    source.stop(when + duration + .05);
    return source;
  }

  function flightDrum(session, kind, when, value) {
    if (kind === 'timpani') {
      const frequency = midi(value);
      const source = context.createOscillator();
      const envelope = context.createGain();
      source.type = 'sine';
      source.frequency.setValueAtTime(frequency * 1.06, when);
      source.frequency.exponentialRampToValueAtTime(frequency, when + .09);
      envelope.gain.setValueAtTime(0.0001, when);
      envelope.gain.exponentialRampToValueAtTime(.19, when + .006);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + .62);
      source.connect(envelope);
      envelope.connect(session.drums);
      source.onended = () => { source.disconnect(); envelope.disconnect(); };
      source.start(when);
      source.stop(when + .65);
      flightNote(session.drums, 'triangle', frequency * 2.01, when, .12, .035, .004, .3);
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    const settings = kind === 'snare' ? ['bandpass', 1900, .8, .085 * value, .13]
      : kind === 'hat' ? ['highpass', 7200, .7, .018, .03]
        : ['lowpass', 320, .7, .11, .09];
    source.buffer = noise;
    filter.type = settings[0];
    filter.frequency.value = settings[1];
    filter.Q.value = settings[2];
    envelope.gain.setValueAtTime(settings[3], when);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + settings[4]);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(session.drums);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
    source.start(when, Math.random() * .5);
    source.stop(when + settings[4] + .01);
    if (kind === 'snare') flightNote(session.drums, 'triangle', 190, when, .05, .05 * value, .003, .4);
  }

  function playFlightStep(session, step, when) {
    const waves = waveShapes();
    for (const event of flightScore[step]) {
      const duration = (event.length || 1) * flightStep;
      if (event.voice === 'lead') {
        const length = duration * .93;
        const source = flightNote(session.lead, waves.organ, midi(event.note), when, length, .105, .012, .78);
        flightNote(session.lead, 'sine', midi(event.note) * 2, when, length, .022, .012, .8);
        if (length > .5) {
          const wobble = new Float32Array(32);
          for (let i = 0; i < wobble.length; i++) wobble[i] = Math.sin(i / wobble.length * Math.PI * 2 * Math.max(1, length * 5.5)) * 11;
          try { source.detune.setValueCurveAtTime(wobble, when + .18, length - .18); } catch { /* Optional vibrato. */ }
        }
      } else if (event.voice === 'organ') {
        flightNote(session.lead, waves.organ, midi(event.note), when, duration * .93, .042, .02, .8);
      } else if (event.voice === 'bass') {
        flightNote(session.bass, 'triangle', midi(event.note), when, duration, event.accent ? .16 : .12, .005, .45);
        flightNote(session.bass, 'square', midi(event.note), when, duration * .7, .025, .005, .3);
      } else if (event.voice === 'arp') {
        flightNote(session.arp, waves.pulse, midi(event.note), when, duration, .03, .004, .35);
      } else flightDrum(session, event.voice, when, event.voice === 'timpani' ? event.note : event.level);
    }
  }

  function scheduleFlight(session) {
    if (!context || context.state !== 'running' || flight.session !== session) return;
    const now = context.currentTime;
    if (session.next < now - .1) session.next = now + .02;
    while (session.next < now + .12) {
      playFlightStep(session, flight.step, session.next);
      session.next += flightStep;
      flight.step = (flight.step + 1) % flightScore.length;
    }
  }

  function startFlightMusic(now) {
    const out = context.createGain();
    const filter = (frequency, q = .7) => {
      const node = context.createBiquadFilter();
      node.type = 'lowpass';
      node.frequency.value = frequency;
      node.Q.value = q;
      node.connect(out);
      return node;
    };
    const drums = context.createGain();
    drums.connect(out);
    out.gain.setValueAtTime(0.0001, now);
    out.gain.setTargetAtTime(flightLevel, now, .12);
    out.connect(musicBus);
    const session = { out, drums, lead: filter(3300, .9), bass: filter(780), arp: filter(2600), next: now + .06 };
    flight.session = session;
    scheduleFlight(session);
    session.timer = setInterval(() => scheduleFlight(session), 25);
  }

  function stopFlightMusic(now) {
    const session = flight.session;
    flight.session = null;
    clearInterval(session.timer);
    const gain = session.out.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
    else {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
    }
    gain.setTargetAtTime(0, now, .16);
    setTimeout(() => {
      for (const node of [session.lead, session.bass, session.arp, session.drums, session.out]) {
        try { node.disconnect(); } catch { /* Already detached. */ }
      }
    }, 1600);
  }

  function syncFlight(now) {
    const shouldPlay = context.state === 'running' && flight.wanted && musicEnabled && !paused && !muted && volume > 0 && musicVolume > 0;
    syncTrack(flightTrack,shouldPlay && !flightTrack.failed,now);
    const fallback=shouldPlay && flightTrack.failed;
    if (fallback && !flight.session) startFlightMusic(now);
    else if (!fallback && flight.session) stopFlightMusic(now);
  }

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
      fade.gain.setTargetAtTime(track.gain, now, track.menu ? .35 : .09);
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
      fade.gain.setTargetAtTime(0, now, track.menu ? .4 : .035);
      source.stop(now + (track.menu ? 2 : .15));
    }
  }

  function syncMusic() {
    if (!context) return;
    const now = context.currentTime;
    musicBus.gain.setTargetAtTime(musicVolume, now, .05);
    const shouldPlay = context.state === 'running' && ambience && !flight.wanted && musicEnabled && !paused && !muted && volume > 0 && musicVolume > 0;
    const menu=document.getElementById('frontMenu'), intro=document.getElementById('startupIntro');
    const menuVisible=menu && !menu.hidden && (!intro || intro.hidden) && !window.templarIntroPending;
    syncTrack(menuTrack,Boolean(menuVisible && !menuTrack.failed && context.state==='running' && musicEnabled && !paused && !muted && volume>0 && musicVolume>0),now);
    syncFlight(now);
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
    effects.gain.setTargetAtTime(paused ? 0 : flight.wanted ? 1.15 : 1, now, 0.025);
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
    bus.gain.value = paused ? 0 : flight.wanted ? 1.15 : 1;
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
    const interval = event === 'rifle' || event === 'machinegun' || event === 'flame' || event === 'flight-shot' ? 1000 : 250;
    if (now - (lastCaption.get(event) ?? -Infinity) < interval) return;
    lastCaption.set(event, now);
    const label = cueLabel(event);
    if (label) {
      for (const listener of cueListeners) listener({ event, label });
    }
  }

  window.TemplarAudio = {
    unlock,
    refreshMenuMusic: syncMusic,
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
      const interval = event === 'warning' ? 0.25 : event === 'kill' ? 0.09
        : event === 'flight-shot' ? 0.07 : event === 'flight-explode' ? 0.08 : event === 'flight-hit' ? 0.05 : 0.055;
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
    setFlight(value) {
      const wanted = Boolean(value);
      if (flight.wanted === wanted) return;
      flight.wanted = wanted;
      if (wanted) {flight.step = 0;flightTrack.offset=0;}
      syncLevels();
    },
    get flight() {
      return { wanted: flight.wanted, playing: Boolean(flightTrack.playback || flight.session), track: flightTrack.path, step: flight.step, bar: Math.floor(flight.step / 16) + 1, bars: flightBars, tempo: flightTempo };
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
