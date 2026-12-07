'use strict';

window.TemplarScenery = (() => {
  const scenes = [
    [
      ["Puente de Brooklyn y horizonte de Manhattan", "nueva-york-brooklyn", "East River"],
      ["Times Square", "nueva-york-times-square", "Midtown Manhattan"],
      ["Terminal Grand Central", "nueva-york-grand-central", "Midtown Manhattan"],
    ],
    [
      ["Murallas Reales y Foso Real", "ceuta-murallas-reales", "Foso Real"],
      ["Casa de los Dragones de Ceuta", "ceuta-casa-dragones", "Centro de Ceuta"],
      ["Monte Hacho y su fortaleza", "ceuta-monte-hacho", "Monte Hacho"],
    ],
    [
      ["Park Güell", "barcelona-park-guell", "Gràcia"],
      ["Pont del Bisbe, Barrio Gótico", "barcelona-barrio-gotico", "Barrio Gótico"],
      ["Sagrada Família", "barcelona-sagrada-familia", "Eixample"],
    ],
    [
      ["Tower Bridge", "londres-tower-bridge", "Ribera del Támesis"],
      ["Piccadilly Circus", "londres-piccadilly-circus", "West End"],
      ["Palacio de Westminster y Big Ben", "londres-westminster", "Westminster"],
    ],
    [
      ["Canales de Birmingham", "birmingham-canales", "Gas Street Basin"],
      ["Biblioteca de Birmingham", "birmingham-biblioteca", "Centenary Square"],
      ["Victoria Square", "birmingham-victoria-square", "Centro de Birmingham"],
    ],
    [
      ["Torre Eiffel", "paris-torre-eiffel", "Ribera del Sena"],
      ["Arco de Triunfo", "paris-arco-triunfo", "Place Charles de Gaulle"],
      ["Catedral de Notre-Dame", "paris-notre-dame", "Île de la Cité"],
    ],
    [
      ["Vieux-Port y Notre-Dame de la Garde", "marsella-puerto-viejo", "Vieux-Port"],
      ["Fort Saint-Jean y Mucem", "marsella-fort-saint-jean", "Entrada del Vieux-Port"],
      ["Catedral de La Major", "marsella-la-major", "La Joliette"],
    ],
    [
      ["East Side Gallery y Oberbaumbrücke", "berlin-east-side-gallery", "Ribera del Spree"],
      ["Puerta de Brandeburgo", "berlin-brandeburgo", "Pariser Platz"],
      ["Reichstag", "berlin-reichstag", "Barrio gubernamental"],
    ],
    [
      ["Galería Vittorio Emanuele II", "milan-galleria", "Centro histórico"],
      ["Duomo de Milán", "milan-duomo", "Piazza del Duomo"],
      ["Castello Sforzesco", "milan-castello", "Piazza Castello"],
    ],
    [
      ["Murallas de Teodosio", "constantinopla-murallas", "Murallas de Teodosio"],
      ["Hipódromo de Constantinopla", "constantinopla-hipodromo", "Hipódromo de Constantinopla"],
      ["Santa Sofía", "constantinopla-santa-sofia", "Recinto de Santa Sofía"],
    ],
  ];
  const routes = [1, 4, 10];
  const cache = new Map();
  const failures = new Set();
  const maxCached = 3;
  const width = 640;
  const height = 360;
  const floor = 280;
  let streetShade;

  function scene(city, mission) {
    const entry = scenes[city]?.[routes.indexOf(mission)];
    if (!entry) return null;
    const [name, id, district] = entry;
    return { name, district, file: 'assets/scenery40/' + id + '.webp' };
  }

  function imageFor(city, mission) {
    const entry = scene(city, mission);
    if (!entry || failures.has(entry.file)) return null;
    const { file } = entry;
    let cached = cache.get(file);
    if (cached) cache.delete(file);
    else {
      const image = new Image();
      image.decoding = 'async';
      const ready = new Promise(resolve => {
        image.onload = () => resolve(image);
        image.onerror = () => {
          failures.add(file);
          resolve(null);
        };
      });
      image.src = file;
      cached = { image, ready };
    }
    cache.set(file, cached);
    if (cache.size > maxCached) cache.delete(cache.keys().next().value);
    return cached;
  }

  function load(city, mission) {
    return imageFor(city, mission)?.ready ?? Promise.resolve(null);
  }

  function draw(g, { city, mission, wave, scroll, defense, reduced }) {
    const image = imageFor(city, mission)?.image;
    if (!image?.naturalWidth) return false;

    const wide = 712;
    const pan = defense ? 14 + (wave - 1) * 11 : 9 + Math.max(0, Math.min(1, scroll / 3000)) * 55;
    const span = image.naturalWidth * width / wide;
    const left = image.naturalWidth * pan / wide;
    const horizon = Math.round(image.naturalHeight * .907);
    const pavement = image.naturalHeight - horizon;
    g.drawImage(image, left, 0, span, horizon, 0, 0, width, floor);
    g.drawImage(image, left, horizon, span, pavement, 0, floor, width, height - floor);

    if (!streetShade) {
      const surface = document.createElement('canvas');
      surface.width = 1;
      surface.height = height;
      const ctx = surface.getContext('2d');
      const light = ctx.createLinearGradient(0, 0, 0, height);
      light.addColorStop(0, '#131b3040');
      light.addColorStop(.24, '#131b3010');
      light.addColorStop(.62, '#10172512');
      light.addColorStop(.77, '#10131b65');
      light.addColorStop(1, '#080d18eb');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 1, height);
      streetShade = surface;
    }
    g.drawImage(streetShade, 0, 0, width, height);

    // Small foreground embers move with the camera, in front of the slower illustration.
    if (!defense && !reduced) {
      g.fillStyle = '#ffcb8f62';
      for (let i = 0; i < 10; i++) {
        const x = ((41 + i * 139 - scroll * .6) % width + width) % width;
        g.fillRect(x, 256 + (i * 19) % 46, i % 3 ? 1 : 2, 1);
      }
    }
    return true;
  }

  return { scene, load, draw };
})();
