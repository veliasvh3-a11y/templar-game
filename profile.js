'use strict';

const TemplarProfile = (() => {
  const key = 'templar-save-v2';
  const cells = 10;
  const routeNumbers = [1, 4, 10];
  const missionsPerCity = routeNumbers.length;
  const legacyMissionsPerCity = 10;
  const total = TemplarWorld.cities.length * missionsPerCity;
  const legacyTotal = TemplarWorld.cities.length * legacyMissionsPerCity;
  const { wavesPerMission } = TemplarWorld;
  const routeNumber = mission => routeNumbers[(mission - 1) % missionsPerCity];
  const legacyMissionId = mission => Math.floor((mission - 1) / missionsPerCity) * legacyMissionsPerCity + routeNumber(mission);
  const unitCount = 10;
  const number = (value, min, max, fallback = min) =>
    Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;

  const fresh = () => ({
    bank: 45, mobile: 0, support: 0, unlocked: 1, complete: false,
    preparedWeapons: {}, cityWeapons: {}, retries: {}, cityResets: {}, retryFocus: 0,
    slots: Array(cells).fill(null), checkpoints: {}, records: {}, usedInterventions: {}, flights: {}, flightFailures: {},
    settings: { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, gamepad: false, captions: false }
  });

  function repairSlots(profile, candidate) {
    const seen = new Set();
    const available = Array.from({ length: profile.support }, (_, i) => i + 3);
    const slots = Array.from({ length: cells }, (_, i) => {
      const id = candidate?.[i];
      if (!available.includes(id) || seen.has(id)) return null;
      seen.add(id);
      return id;
    });
    const spread = [0, 5, 1, 6, 2, 7, 3, 8, 4, 9];
    for (const id of available) {
      if (!seen.has(id)) slots[spread.find(i => slots[i] === null)] = id;
    }
    return slots;
  }

  function read(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  }

  const money = (value, fallback = 0) => Number.isSafeInteger(value) && value >= 0 ? value : fallback;
  const supportMaxHealth = 60;

  const freshLoadout = () => ({
    weapons: Array.from({ length: unitCount }, () => [0]),
    equipped: Array(unitCount).fill(0)
  });

  const hasPurchasedWeapons = loadout => loadout.weapons.some(inventory => inventory.length > 1);

  function readLoadout(value) {
    if (!value || !Array.isArray(value.weapons)) return null;
    const loadout = freshLoadout();
    for (let id = 0; id < unitCount; id++) {
      const inventory = value.weapons[id];
      if (Array.isArray(inventory)) {
        loadout.weapons[id] = [...new Set([0, ...inventory.filter(weapon => Number.isInteger(weapon) && weapon >= 1 && weapon <= 3)])];
      }
      if (loadout.weapons[id].includes(value.equipped?.[id])) loadout.equipped[id] = value.equipped[id];
    }
    return hasPurchasedWeapons(loadout) ? loadout : null;
  }

  function validCheckpoint(value) {
    if (!value || !['travel', 'deploy'].includes(value.phase) ||
        typeof value.attempt !== 'string' || !/^[a-z0-9-]{1,80}$/.test(value.attempt)) return null;
    const wave = number(value.wave, 1, wavesPerMission, 0);
    const hp = number(value.hp, 1, 100, 0);
    if (!wave || !hp) return null;
    const earned = money(value.earned);
    const supportHealth = {};
    for (let id = 3; id <= 9; id++) {
      const health = value.supportHealth?.[id];
      if (Number.isInteger(health)) supportHealth[id] = number(health, 0, supportMaxHealth);
    }
    const loadout = readLoadout(value.loadout);
    return {
      attempt: value.attempt, phase: value.phase, wave, hp, earned,
      coins: Math.min(money(value.coins), earned), supportHealth, runSeed: number(value.runSeed, 1, 1000000, 1),
      runTime: Number.isFinite(value.runTime) ? Math.min(86400, Math.max(0, value.runTime)) : 0,
      defeated: number(value.defeated, 0, 2000),
      ...(value.retryRequired === true ? { retryRequired: true } : {}),
      ...(loadout ? { loadout } : {})
    };
  }

  const medals = ['bronce', 'plata', 'oro'];

  function saveRecord(previous, health, coins, time) {
    const index = health >= 75 ? 2 : health >= 40 ? 1 : 0;
    return {
      clears: Math.min(1_000_000, (previous?.clears || 0) + 1),
      medal: medals[Math.max(index, medals.indexOf(previous?.medal))],
      health: Math.max(previous?.health || 0, health),
      coins: Math.max(previous?.coins || 0, coins),
      time: previous ? Math.min(previous.time, time) : time
    };
  }

  function readRecord(value) {
    if (!value || !medals.includes(value.medal) || !Number.isInteger(value.clears) || value.clears < 1) return null;
    return {
      clears: number(value.clears, 1, 1_000_000),
      medal: value.medal,
      health: number(value.health, 1, 100),
      coins: money(value.coins),
      time: number(value.time, 1, 86_400_000)
    };
  }

  function load() {
    const profile = fresh();
    try {
      const compact = read(key);
      const saved = compact || read('templar-save-v1');
      const old = saved || read('templar02');
      if (!old) return profile;
      profile.bank = money(old.bank, 45);
      profile.mobile = number(old.mobile, 0, 2);
      profile.support = number(old.support, 0, 7);
      const previousUnlocked = number(saved ? old.unlocked : old.mission, 1, compact ? total : legacyTotal);
      profile.complete = saved
        ? old.complete === true && previousUnlocked === (compact ? total : legacyTotal)
        : old.mission > legacyTotal;
      if (compact) profile.unlocked = previousUnlocked;
      else {
        while (profile.unlocked < total && legacyMissionId(profile.unlocked) < previousUnlocked) profile.unlocked++;
      }
      profile.slots = repairSlots(profile, old.slots);
      const settings = old.settings;
      if (settings && typeof settings === 'object') {
        for (const field of ['reduced', 'gamepad', 'captions']) {
          if (typeof settings[field] === 'boolean') profile.settings[field] = settings[field];
        }
      }
      for (let mission = 1; mission <= profile.unlocked; mission++) {
        const previousId = compact ? mission : legacyMissionId(mission);
        const prepared = readLoadout(old.preparedWeapons?.[previousId]);
        if (prepared) profile.preparedWeapons[mission] = prepared;
        if (old.usedInterventions?.[previousId] === true) profile.usedInterventions[mission] = true;
        const record = readRecord(old.records?.[previousId]);
        if (record) profile.records[mission] = record;
        const checkpoint = validCheckpoint(old.checkpoints?.[previousId]);
        if (checkpoint) profile.checkpoints[mission] = checkpoint;
        const retries = number(old.retries?.[previousId], 0, 2);
        if (retries) profile.retries[mission] = retries;
      }
      for(let i=0;i<TemplarWorld.cities.length;i++) {
        const savedLoadout=readLoadout(old.cityWeapons?.[i]);
        if(savedLoadout) profile.cityWeapons[i]=savedLoadout;
        else if(!old.cityWeapons) {
          const merged=freshLoadout();
          for(let m=i*missionsPerCity+1;m<=(i+1)*missionsPerCity;m++) {
            const previous=profile.preparedWeapons[m] || profile.checkpoints[m]?.loadout;
            if(previous) for(let u=0;u<unitCount;u++) {merged.weapons[u]=[...new Set([...merged.weapons[u],...previous.weapons[u]])];merged.equipped[u]=previous.equipped[u];}
          }
          if(hasPurchasedWeapons(merged)) profile.cityWeapons[i]=merged;
        }
      }
      // Vuelos entre ciudades completados: clave = índice de la ciudad destino.
      if (old.flights && typeof old.flights === 'object' && !Array.isArray(old.flights)) {
        for (const [key, value] of Object.entries(old.flights)) {
          const index = Number(key);
          if (value === true && Number.isInteger(index) && index >= 1 && index < TemplarWorld.cities.length &&
              index * missionsPerCity + 1 <= profile.unlocked) profile.flights[index] = true;
        }
      }
      for (let i=1;i<TemplarWorld.cities.length;i++) {
        const failures=number(old.flightFailures?.[i],0,3);
        if(failures) profile.flightFailures[i]=failures;
      }
      if (compact) {
        for (let first = 1; first + missionsPerCity <= profile.unlocked || (profile.complete && first <= profile.unlocked); first += missionsPerCity) {
          const next = number(old.cityResets?.[first], first, first + missionsPerCity - 1, 0);
          if (next) profile.cityResets[first] = next;
        }
        const focus = number(old.retryFocus, 0, total);
        const first = Math.floor((focus - 1) / missionsPerCity) * missionsPerCity + 1;
        profile.retryFocus = profile.cityResets[first] || 0;
      }
    } catch {
      return profile;
    }
    return profile;
  }

  function persist(profile) {
    try {
      localStorage.setItem(key, JSON.stringify(profile));
      return true;
    } catch {
      return false;
    }
  }

  return {
    load, persist, repairSlots, supportMaxHealth, saveRecord, total, cells,
    missionsPerCity, routeNumber, legacyMissionId, freshLoadout, hasPurchasedWeapons
  };
})();
