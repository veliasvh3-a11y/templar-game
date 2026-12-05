'use strict';

const TemplarProfile = (() => {
  const key = 'templar-save-v1';
  const cells = 10;
  const total = 100;
  const owned = Array.from({ length: 10 }, (_, i) => i);
  const number = (value, min, max, fallback = min) =>
    Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;

  const fresh = () => ({
    bank: 45, mobile: 0, support: 0, unlocked: 1, complete: false,
    weapons: owned.map(() => [0]), equipped: owned.map(() => 0),
    slots: Array(cells).fill(null)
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

  function load() {
    const profile = fresh();
    try {
      const saved = read(key);
      const old = saved || read('templar02');
      if (!old) return profile;
      profile.bank = number(old.bank, 0, 1000000, 45);
      profile.mobile = number(old.mobile, 0, 2);
      profile.support = number(old.support, 0, 7);
      profile.unlocked = number(saved ? old.unlocked : old.mission, 1, total);
      profile.complete = saved ? old.complete === true && profile.unlocked === total : old.mission > total;
      for (const id of owned) {
        const previous = number(old.weapon, 0, 3);
        if (!saved) {
          profile.weapons[id] = [...new Set([0, previous])];
          profile.equipped[id] = previous;
          continue;
        }
        const list = old.weapons?.[id];
        if (Array.isArray(list)) profile.weapons[id] = [...new Set([0, ...list.filter(w => Number.isInteger(w) && w >= 1 && w <= 3)])];
        if (profile.weapons[id].includes(old.equipped?.[id])) profile.equipped[id] = old.equipped[id];
      }
      profile.slots = repairSlots(profile, old.slots);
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

  return { load, persist, repairSlots, total, cells };
})();
