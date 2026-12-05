(() => {
  'use strict';

  const muteKey = 'templar.audio.muted';
  const masterVolume = 0.62;
  const lastPlayed = new Map();
  let context;
  let master;
  let effects;
  let noise;
  let atmosphere;
  let muted = false;
  let paused = false;
  let ambience = false;

  try {
    muted = localStorage.getItem(muteKey) === '1';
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
      grit(0.1, 0.32, 3800, 360);
      tone(166, 52, 0.1, 0.11);
    },
    machinegun() {
      grit(0.057, 0.22, 3000, 430);
      tone(124, 54, 0.065, 0.082);
    },
    rocket() {
      grit(0.32, 0.27, 1700, 80);
      tone(180, 39, 0.28, 0.19, 'sawtooth');
    },
    flame() {
      grit(0.19, 0.17, 1000, 540, 'bandpass');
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
      chime([659, 1047], 0.13, 0.17, 'sine');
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
    }
  };

  function syncAmbience() {
    const shouldPlay = context && context.state === 'running' && ambience && !paused && !muted;
    if (shouldPlay && !atmosphere) {
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      const now = context.currentTime;
      source.buffer = noise;
      source.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(0.13, now + 0.8);
      source.connect(filter);
      filter.connect(envelope);
      envelope.connect(effects);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        envelope.disconnect();
      };
      source.start(now);
      atmosphere = { source, envelope };
    } else if (!shouldPlay && atmosphere) {
      const { source, envelope } = atmosphere;
      const now = context.currentTime;
      atmosphere = null;
      envelope.gain.cancelScheduledValues(now);
      envelope.gain.setTargetAtTime(0, now, 0.04);
      source.stop(now + 0.22);
    }
  }

  function syncLevels() {
    if (!context) return;
    const now = context.currentTime;
    master.gain.setTargetAtTime(muted ? 0 : masterVolume, now, 0.025);
    effects.gain.setTargetAtTime(paused ? 0 : 1, now, 0.025);
    syncAmbience();
  }

  function createContext() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    const candidate = new Audio();
    const bus = candidate.createGain();
    const compressor = candidate.createDynamicsCompressor();
    const output = candidate.createGain();
    const buffer = candidate.createBuffer(1, candidate.sampleRate, candidate.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    compressor.threshold.value = -17;
    compressor.ratio.value = 4;
    output.gain.value = muted ? 0 : masterVolume;
    bus.gain.value = paused ? 0 : 1;
    bus.connect(compressor);
    compressor.connect(output);
    output.connect(candidate.destination);
    context = candidate;
    master = output;
    effects = bus;
    noise = buffer;
    context.addEventListener('statechange', syncLevels);
    return true;
  }

  async function unlock() {
    try {
      if (!context && !createContext()) return false;
      if (context.state !== 'running') await context.resume();
      syncLevels();
      return context.state === 'running';
    } catch {
      return false;
    }
  }

  function status() {
    if (muted) return 'Audio silenciado';
    if (context && context.state === 'running') return 'Audio activo';
    if (!(window.AudioContext || window.webkitAudioContext)) return 'Audio no disponible';
    return 'Toca para activar el audio';
  }

  window.TemplarAudio = {
    unlock,
    play(event) {
      if (!context || context.state !== 'running' || muted || paused || !Object.prototype.hasOwnProperty.call(cues, event)) return;
      const now = context.currentTime;
      if (now - (lastPlayed.get(event) ?? -Infinity) < 0.055) return;
      lastPlayed.set(event, now);
      cues[event]();
    },
    setMuted(value) {
      muted = Boolean(value);
      try { localStorage.setItem(muteKey, muted ? '1' : '0'); } catch { /* Optional storage. */ }
      syncLevels();
    },
    get muted() {
      return muted;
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
    },
    status,
    async test() {
      const active = await unlock();
      if (!active || muted) return status();
      chime([440, 554, 660], 0.24, 0.16, 'sine', master);
      return 'Audio activo · tono enviado';
    }
  };
})();
