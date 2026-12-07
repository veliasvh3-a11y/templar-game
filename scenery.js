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
  // The cut follows the start of the illustrated pavement. Waterfront views also specify
  // the source rectangle of the existing walkway for its continuation across the level.
  const pavement = {
    'nueva-york-brooklyn': [.937, .22, .92, .912, .943],
    'nueva-york-times-square': [.815],
    'nueva-york-grand-central': [.948],
    'ceuta-murallas-reales': [.945, .20, .87, .956, .980],
    'ceuta-casa-dragones': [.929],
    'ceuta-monte-hacho': [.964, .27, .56, .965, .997],
    'barcelona-park-guell': [.900],
    'barcelona-barrio-gotico': [.916],
    'barcelona-sagrada-familia': [.917],
    'londres-tower-bridge': [.948, .135, .89, .953, .997],
    'londres-piccadilly-circus': [.877],
    'londres-westminster': [.974, .22, .61, .963, .999],
    'birmingham-canales': [.882],
    'birmingham-biblioteca': [.853],
    'birmingham-victoria-square': [.932],
    'paris-torre-eiffel': [.961, .03, .99, .974, .997],
    'paris-arco-triunfo': [.832],
    'paris-notre-dame': [.966, .025, .36, .978, .998],
    'marsella-puerto-viejo': [.960, .19, .37, .866, .895],
    'marsella-fort-saint-jean': [.953, .19, .88, .963, .998],
    'marsella-la-major': [.960],
    'berlin-east-side-gallery': [.951, .13, .66, .923, .996],
    'berlin-brandeburgo': [.837],
    'berlin-reichstag': [.882],
    'milan-galleria': [.872],
    'milan-duomo': [.889],
    'milan-castello': [.861],
    'constantinopla-murallas': [.862],
    'constantinopla-hipodromo': [.838],
    'constantinopla-santa-sofia': [.887],
  };
  const routes = [1, 4, 10];
  const cache = new Map();
  const failures = new Set();
  const maxCached = 3;
  const width = 640;
  const height = 360;
  const stage = Object.freeze({ groundY: 306, yScale: 1.32, travelLaneY: 279, defenseLaneY: 249 });
  let streetShade;

  function scene(city, mission) {
    const entry = scenes[city]?.[routes.indexOf(mission)];
    if (!entry) return null;
    const [name, id, district] = entry;
    return { name, district, file: 'assets/scenery40/' + id + '.webp', pavement: pavement[id] };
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
      cached = { image, ready, pavement: entry.pavement };
    }
    cache.set(file, cached);
    if (cache.size > maxCached) cache.delete(cache.keys().next().value);
    return cached;
  }

  function load(city, mission) {
    return imageFor(city, mission)?.ready ?? Promise.resolve(null);
  }

  function extendWalkway(image, left, right, top, bottom) {
    const surface = document.createElement('canvas');
    surface.width = image.naturalWidth;
    surface.height = 160;
    const ctx = surface.getContext('2d');
    const x = Math.round(left * image.naturalWidth);
    const y = Math.round(top * image.naturalHeight);
    const w = Math.round(right * image.naturalWidth) - x;
    const h = Math.round(bottom * image.naturalHeight) - y;
    const depth = Math.max(32, Math.round(h * 1.45));
    const blend = 10;
    const stride = depth - blend;
    const strip = document.createElement('canvas');
    strip.width = surface.width;
    strip.height = depth;
    const stripCtx = strip.getContext('2d');
    const fade = stripCtx.createLinearGradient(0, 0, 0, blend);
    fade.addColorStop(0, '#fff0');
    fade.addColorStop(1, '#fff');
    for (let row = 0; row * stride < surface.height; row++) {
      const shift = (row * 109) % w;
      stripCtx.clearRect(0, 0, strip.width, depth);
      for (let column = 0; column * w - shift < strip.width; column++) {
        const mirrored = column % 2;
        stripCtx.save();
        stripCtx.translate((column + mirrored) * w - shift, 0);
        stripCtx.scale(mirrored ? -1 : 1, 1);
        stripCtx.drawImage(image, x, y, w, h, 0, 0, w, depth);
        stripCtx.restore();
      }
      if (row) {
        stripCtx.globalCompositeOperation = 'destination-in';
        stripCtx.fillStyle = fade;
        stripCtx.fillRect(0, 0, strip.width, depth);
        stripCtx.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(strip, 0, row * stride);
    }
    return surface;
  }

  function draw(g, { city, mission, wave, scroll, defense, reduced }) {
    const frame = imageFor(city, mission);
    if (!frame?.image.naturalWidth) return false;
    const { image } = frame;
    const [groundEdge, ...walkway] = frame.pavement;

    const wide = 674;
    const pan = defense ? 3 + (wave - 1) * 7 : 3 + Math.max(0, Math.min(1, scroll / 3000)) * 28;
    const span = image.naturalWidth * width / wide;
    const left = image.naturalWidth * pan / wide;
    const cut = Math.round(image.naturalHeight * groundEdge);
    const lane = defense ? stage.defenseLaneY : stage.travelLaneY;
    g.drawImage(image, left, 0, span, cut, 0, 0, width, lane);
    if (walkway.length) {
      frame.walkway ??= extendWalkway(image, ...walkway);
      g.drawImage(frame.walkway, left, 0, span, frame.walkway.height, 0, lane, width, height - lane);
      // Shade the join where the waterfront view meets its extended paved foreground.
      g.fillStyle = '#13172149';
      g.fillRect(0, lane, width, 2);
    } else {
      g.drawImage(image, left, cut, span, image.naturalHeight - cut, 0, lane, width, height - lane);
    }

    if (!streetShade) {
      const surface = document.createElement('canvas');
      surface.width = 1;
      surface.height = height;
      const ctx = surface.getContext('2d');
      const light = ctx.createLinearGradient(0, 0, 0, height);
      light.addColorStop(0, '#131b3040');
      light.addColorStop(.24, '#131b3010');
      light.addColorStop(.62, '#10172512');
      light.addColorStop(.77, '#10131b24');
      light.addColorStop(1, '#080d18af');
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
        g.fillRect(x, lane + (i * 19) % 46, i % 3 ? 1 : 2, 1);
      }
    }
    return true;
  }

  return { scene, load, draw, stage };
})();
