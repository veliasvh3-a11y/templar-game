'use strict';

window.TemplarTraps = (() => {
  const patterns = {
    electric: { label: 'Descarga eléctrica', color: '#73eaff', lead: 47, warning: .30, active: .32, cooldown: .76, reach: .52, damage: 10 },
    steam: { label: 'Chorro de vapor', color: '#cedef4', lead: 52, warning: .38, active: .57, cooldown: .86, reach: 1.10, damage: 9 },
    spikes: { label: 'Púas retráctiles', color: '#ffac79', lead: 46, warning: .28, active: .36, cooldown: .75, reach: .84, damage: 11 },
    folding: { label: 'Púas abatibles', color: '#ffab79', lead: 55, warning: .35, active: .27, cooldown: .92, reach: .82, damage: 11 },
    collapse: { label: 'El pavimento cedió', notice: 'Pavimento inestable', color: '#e8b883', lead: 23, warning: .15, active: .44, cooldown: 0, reach: .42, damage: 8, ground: true, oneShot: true },
    hatch: { label: 'Escotilla abierta', notice: 'Escotilla en movimiento', color: '#ffd084', lead: 43, warning: .27, active: .57, cooldown: .93, reach: .48, damage: 9 },
    pressure: { label: 'Losa de presión', color: '#ffd084', lead: 27, warning: .17, active: .25, cooldown: 1.08, reach: .59, damage: 10, ground: true },
    jaws: { label: 'Trampa de mandíbula', color: '#ff9b72', lead: 34, warning: .21, active: .25, cooldown: .95, reach: .76, damage: 12, ground: true }
  };

  function describe(obstacle) {
    return Object.hasOwn(patterns, obstacle.trap) ? patterns[obstacle.trap] : null;
  }

  function changePhase(obstacle, phase, clock, duration = 0) {
    obstacle.trapPhase = phase;
    obstacle.trapStartedAt = clock;
    obstacle.trapUntil = clock + duration;
  }

  function step(obstacle, { x, y, floor, clock }, { warn, damage }) {
    const pattern = describe(obstacle);
    const distance = Math.abs(obstacle.x - x);
    const inside = distance < obstacle.width / 2 - 3;
    if (!pattern) {
      if (inside && y > floor - obstacle.height + 5) damage(11, 'Trampa de pinchos');
      return;
    }

    if (obstacle.trapPhase === 'warning' && clock >= obstacle.trapUntil) {
      changePhase(obstacle, 'active', obstacle.trapUntil, pattern.active);
      obstacle.trapHit = false;
    }
    if (obstacle.trapPhase === 'active' && clock >= obstacle.trapUntil) {
      changePhase(obstacle, pattern.oneShot ? 'spent' : 'cooldown', obstacle.trapUntil, pattern.cooldown);
    }
    if (obstacle.trapPhase === 'cooldown' && clock >= obstacle.trapUntil) {
      changePhase(obstacle, 'idle', obstacle.trapUntil);
    }
    if (!obstacle.trapPhase || obstacle.trapPhase === 'idle') {
      const inRange = distance <= obstacle.width / 2 + pattern.lead;
      if (inRange && (!pattern.ground || y > floor - 8)) {
        changePhase(obstacle, 'warning', clock, pattern.warning);
        warn(pattern.notice ?? pattern.label);
      }
    }
    const clearance = Math.max(7, obstacle.height * pattern.reach);
    if (obstacle.trapPhase === 'active' && !obstacle.trapHit && inside && y > floor - clearance) {
      obstacle.trapHit = true;
      damage(pattern.damage, pattern.label);
    }
  }

  return { describe, step };
})();
