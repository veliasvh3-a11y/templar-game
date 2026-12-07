'use strict';

window.TemplarScenery = (() => {
  const scenes = [
    [
      ["Puente de Brooklyn y horizonte de Manhattan", "nueva-york-brooklyn", "East River", "electric", "Cajas apiladas y taxi amarillo", "Rejilla eléctrica"],
      ["Terminal Grand Central", "nueva-york-grand-central", "Midtown Manhattan", "steam", "Baúles y carro de equipajes", "Salida de vapor"],
      ["Times Square", "nueva-york-times-square", "Midtown Manhattan", "electric", "Quiosco de neón caído y coches apilados", "Placa electrificada"],
    ],
    [
      ["Murallas Reales y Foso Real", "ceuta-murallas-reales", "Foso Real", "folding", "Sacos y almenas derrumbadas", "Púas abatibles"],
      ["Casa de los Dragones de Ceuta", "ceuta-casa-dragones", "Centro de Ceuta", "steam", "Cajas de fruta y puesto volcado", "Rejilla de vapor"],
      ["Monte Hacho y su fortaleza", "ceuta-monte-hacho", "Monte Hacho", "pressure", "Sacos verdes y desprendimiento de roca", "Losa de presión"],
    ],
    [
      ["Sagrada Família", "barcelona-sagrada-familia", "Eixample", "spikes", "Cajas y bloques góticos", "Púas retráctiles"],
      ["Park Güell", "barcelona-park-guell", "Gràcia", "collapse", "Banco roto y bloques de mosaico", "Baldosa que cede"],
      ["Pont del Bisbe, Barrio Gótico", "barcelona-barrio-gotico", "Barrio Gótico", "steam", "Barriles y restos de un arco", "Rejilla de vapor"],
    ],
    [
      ["Palacio de Westminster y Big Ben", "londres-westminster", "Westminster", "steam", "Barreras de piedra y taxi negro", "Salida de vapor"],
      ["Tower Bridge", "londres-tower-bridge", "Ribera del Támesis", "hatch", "Carga portuaria y paneles azules", "Escotilla que se abre"],
      ["Piccadilly Circus", "londres-piccadilly-circus", "West End", "electric", "Pantalla caída y autobús rojo", "Placa electrificada"],
    ],
    [
      ["Victoria Square", "birmingham-victoria-square", "Centro de Birmingham", "spikes", "Jardineras y columna caída", "Púas retráctiles"],
      ["Biblioteca de Birmingham", "birmingham-biblioteca", "Centenary Square", "electric", "Carros de biblioteca y celosía derrumbada", "Registro eléctrico"],
      ["Canales de Birmingham", "birmingham-canales", "Gas Street Basin", "collapse", "Barriles y cajones de canal", "Pavimento que cede"],
    ],
    [
      ["Torre Eiffel", "paris-torre-eiffel", "Ribera del Sena", "steam", "Cajas del muelle y furgoneta", "Salida de vapor"],
      ["Catedral de Notre-Dame", "paris-notre-dame", "Île de la Cité", "spikes", "Piedra tallada y gárgola caída", "Rejilla de púas"],
      ["Arco de Triunfo", "paris-arco-triunfo", "Place Charles de Gaulle", "electric", "Bloques viales y coche atrincherado", "Placa eléctrica"],
    ],
    [
      ["Vieux-Port y Notre-Dame de la Garde", "marsella-puerto-viejo", "Vieux-Port", "steam", "Cajas de pesca y barca varada", "Rejilla de vapor"],
      ["Fort Saint-Jean y Mucem", "marsella-fort-saint-jean", "Entrada del Vieux-Port", "electric", "Bloques de caliza y celosía del MuCEM", "Placa electrificada"],
      ["Catedral de La Major", "marsella-la-major", "La Joliette", "jaws", "Cajas y mampostería a franjas", "Trampa de mandíbula"],
    ],
    [
      ["Puerta de Brandeburgo", "berlin-brandeburgo", "Pariser Platz", "electric", "Bloques de arenisca y coche entre escombros", "Placa eléctrica"],
      ["Reichstag", "berlin-reichstag", "Barrio gubernamental", "steam", "Barreras y restos de cristal y acero", "Escotilla de vapor"],
      ["East Side Gallery y Oberbaumbrücke", "berlin-east-side-gallery", "Ribera del Spree", "spikes", "Fragmentos del muro y escalones de ladrillo", "Púas retráctiles"],
    ],
    [
      ["Duomo de Milán", "milan-duomo", "Piazza del Duomo", "steam", "Losas y pináculos caídos", "Salida de vapor"],
      ["Galería Vittorio Emanuele II", "milan-galleria", "Centro histórico", "electric", "Cajas y escaparate volcado", "Mosaico electrificado"],
      ["Castello Sforzesco", "milan-castello", "Piazza Castello", "spikes", "Almenas y barriles apilados", "Rejilla de púas"],
    ],
    [
      ["Santa Sofía", "constantinopla-santa-sofia", "Recinto de Santa Sofía", "electric", "Arcones y columna de pórfido", "Mosaico que emite chispas"],
      ["Murallas de Teodosio", "constantinopla-murallas", "Murallas de Teodosio", "spikes", "Barricada de ladrillo y almenas caídas", "Placa de púas"],
      ["Hipódromo de Constantinopla", "constantinopla-hipodromo", "Hipódromo de Constantinopla", "folding", "Gradas rotas y carro volcado", "Rejilla de púas curvas"],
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
    const slot = routes.indexOf(mission);
    const entry = scenes[city]?.[slot];
    if (!entry) return null;
    const [name, id, district, trap, props, routeHazard] = entry;
    return { name, district, slot, trap, props, routeHazard, file: 'assets/scenery40/' + id + '.webp', pavement: pavement[id] };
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
