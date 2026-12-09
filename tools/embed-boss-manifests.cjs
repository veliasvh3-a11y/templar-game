#!/usr/bin/env node
// Alpha 0.59 · Copia los manifiestos assets/bosses/bossNN.json en boss-manifests.js.
// El juego los lee primero con fetch(); esta copia solo se usa cuando fetch no está disponible
// (p. ej. Electron con file://). Ejecuta `node tools/embed-boss-manifests.cjs` tras cambiar un atlas.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'assets', 'bosses');
const manifests = {};
for (let city = 0; city < 10; city++) {
  const id = 'boss' + String(city + 1).padStart(2, '0');
  const file = path.join(folder, id + '.json');
  if (!fs.existsSync(file) || !fs.existsSync(path.join(folder, id + '.webp'))) continue;
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    delete data.notes;
    manifests[id] = data;
  } catch (error) {
    console.warn('Manifiesto ignorado:', id, error.message);
  }
}
const body = '// Generado por tools/embed-boss-manifests.cjs. No editar a mano.\n'
  + 'window.TemplarBossManifests = ' + JSON.stringify(manifests) + ';\n';
fs.writeFileSync(path.join(root, 'boss-manifests.js'), body);
console.log('boss-manifests.js:', Object.keys(manifests).join(', ') || '(ninguno)');
