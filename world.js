'use strict';

window.TemplarWorld = (() => {
  const cities = [
    { name: 'Nueva York', district: 'Manhattan', sky: ['#121b2c', '#374454', '#b26b58'], far: '#454a5d', middle: '#323c51', near: '#222d3b', trim: '#536070', light: '#d99c67', moon: '#f5bc83', motif: 'tower' },
    { name: 'Ceuta', district: 'Murallas Reales', sky: ['#17232d', '#3b686b', '#c28a66'], far: '#547071', middle: '#3e5b61', near: '#283e45', trim: '#65736e', light: '#e5ad68', moon: '#f7d8a2', motif: 'fort' },
    { name: 'Barcelona', district: 'Eixample', sky: ['#271b37', '#614b6e', '#ce8872'], far: '#66556e', middle: '#493b57', near: '#312b42', trim: '#67526e', light: '#daa273', moon: '#efb681', motif: 'spire' },
    { name: 'Londres', district: 'Westminster', sky: ['#182433', '#415667', '#919898'], far: '#556774', middle: '#394d5c', near: '#293941', trim: '#617279', light: '#d1b377', moon: '#dce1cb', motif: 'gothic' },
    { name: 'Birmingham', district: 'Canales de Brindley', sky: ['#291c2b', '#654452', '#c37b55'], far: '#6a4c55', middle: '#503b45', near: '#382a34', trim: '#735c62', light: '#db8e50', moon: '#fac397', motif: 'mill' },
    { name: 'París', district: 'Ribera del Sena', sky: ['#1b243d', '#465b82', '#bc8e87'], far: '#625e7a', middle: '#414862', near: '#2b334e', trim: '#666e8b', light: '#ebaf7c', moon: '#f3c4a8', motif: 'mansard' },
    { name: 'Marsella', district: 'Vieux-Port', sky: ['#162735', '#31616d', '#c49176'], far: '#5b7780', middle: '#36545e', near: '#243c49', trim: '#577781', light: '#eab589', moon: '#fbd4a2', motif: 'port' },
    { name: 'Berlín', district: 'Mitte', sky: ['#172632', '#3b6065', '#9c9b73'], far: '#50746f', middle: '#375353', near: '#293d43', trim: '#5d7470', light: '#daba75', moon: '#e3da99', motif: 'block' },
    { name: 'Milán', district: 'Piazza del Duomo', sky: ['#201b32', '#694f6c', '#ce907e'], far: '#7c617b', middle: '#533f5a', near: '#3a2c46', trim: '#7b6377', light: '#dfab83', moon: '#f5c2a0', motif: 'arcade' },
    { name: 'Constantinopla', district: 'Cuerno de Oro', sky: ['#27202c', '#6f534d', '#d2a06c'], far: '#775b57', middle: '#594541', near: '#3e3336', trim: '#826b5b', light: '#efb46f', moon: '#ffcb8b', motif: 'dome' },
  ];

  const operations = [
    [
      ['Primer relevo', 'Battery Park', 'crossings'],
      ['Sombras de Broadway', 'Distrito Financiero', 'streets'],
      ['La línea del Hudson', 'Tribeca', 'docks'],
      ['A través del hierro', 'SoHo', 'roofs'],
      ['El asedio del puente', 'Puente de Brooklyn', 'walls'],
      ['Señales en la niebla', 'Chinatown', 'crossings'],
      ['La calle de las puertas', 'Lower East Side', 'streets'],
      ['Vigía del East River', 'Two Bridges', 'docks'],
      ['Luces sobre la avenida', 'Midtown', 'roofs'],
      ['La última torre', 'Manhattan', 'walls'],
    ],
    [
      ['La primera dársena', 'Puerto de Ceuta', 'docks'],
      ['El paso de la explanada', 'La Puntilla', 'streets'],
      ['Tras la cortina de sal', 'Playa de la Ribera', 'crossings'],
      ['Piedra bajo vigilancia', 'Foso Real', 'walls'],
      ['El guardián del foso', 'Murallas Reales', 'walls'],
      ['Los tejados del istmo', 'Almina', 'roofs'],
      ['Balizas del estrecho', 'Monte Hacho', 'crossings'],
      ['El borde del puerto', 'Dársena de Poniente', 'docks'],
      ['La sombra de la fortaleza', 'Recinto del Hacho', 'roofs'],
      ['La llave del estrecho', 'Puerta Califal', 'walls'],
    ],
    [
      ['Entrada de levante', 'Barceloneta', 'docks'],
      ['La ronda de los arcos', 'El Born', 'streets'],
      ['Patios en penumbra', 'Barri Gòtic', 'crossings'],
      ['Azoteas del ensanche', 'Eixample', 'roofs'],
      ['La bestia de la plaza', 'Plaça de Catalunya', 'walls'],
      ['El relevo de la rambla', 'El Raval', 'streets'],
      ['Pasarelas del litoral', 'Poblenou', 'docks'],
      ['El mosaico de la colina', 'Gràcia', 'crossings'],
      ['Las cúpulas del sur', 'Montjuïc', 'roofs'],
      ['La puerta del castillo', 'Castell de Montjuïc', 'walls'],
    ],
    [
      ['El muelle sin campanas', 'Southwark', 'docks'],
      ['Callejones del mercado', 'Borough', 'streets'],
      ['Bajo los viaductos', 'Waterloo', 'crossings'],
      ['El reloj de la ribera', 'Westminster', 'roofs'],
      ['La vigilia del puente', 'Westminster Bridge', 'walls'],
      ['Cruce de las linternas', 'Whitehall', 'streets'],
      ['La columna del Támesis', 'Embankment', 'docks'],
      ['Los arcos del norte', 'Covent Garden', 'crossings'],
      ['Por encima de la niebla', 'City de Londres', 'roofs'],
      ['La última almena', 'Torre de Londres', 'walls'],
    ],
    [
      ['Las primeras esclusas', 'Gas Street Basin', 'docks'],
      ['Un paso entre ladrillos', 'Jewellery Quarter', 'streets'],
      ['Relevo en los talleres', 'Digbeth', 'crossings'],
      ['Humo sobre los almacenes', 'Eastside', 'roofs'],
      ['El guardián de la fundición', 'Aston', 'walls'],
      ['El patio de máquinas', 'Nechells', 'streets'],
      ['La vuelta del canal', 'Brindleyplace', 'docks'],
      ['Los raíles dormidos', 'Curzon Street', 'crossings'],
      ['Cenizas en la estación', 'New Street', 'roofs'],
      ['La última esclusa', 'Canales de Brindley', 'walls'],
    ],
    [
      ['La orilla de los faroles', 'Ribera del Sena', 'docks'],
      ['Las galerías vacías', 'Les Halles', 'streets'],
      ['Bloqueo de los puentes', 'Île de la Cité', 'crossings'],
      ['Plomo sobre las mansardas', 'Le Marais', 'roofs'],
      ['El guardián de la isla', 'Île Saint-Louis', 'walls'],
      ['El cruce de los libreros', 'Barrio Latino', 'streets'],
      ['Reflejos del canal', 'Canal Saint-Martin', 'docks'],
      ['Las escaleras del alba', 'Montmartre', 'crossings'],
      ['Al filo del campanario', 'Butte Montmartre', 'roofs'],
      ['El arco al amanecer', 'Place de l’Étoile', 'walls'],
    ],
    [
      ['El faro entre velas', 'Vieux-Port', 'docks'],
      ['La escalera del casco viejo', 'Le Panier', 'streets'],
      ['Piedra y marea', 'Fort Saint-Jean', 'crossings'],
      ['Tejados sobre el puerto', 'La Joliette', 'roofs'],
      ['El guardián de la bocana', 'Fort Saint-Nicolas', 'walls'],
      ['La plaza de las persianas', 'Noailles', 'streets'],
      ['La grúa inmóvil', 'Les Docks', 'docks'],
      ['Puentes del bulevar', 'La Canebière', 'crossings'],
      ['En la cresta del viento', 'La Garde', 'roofs'],
      ['El último faro', 'Palais du Pharo', 'walls'],
    ],
    [
      ['La ribera partida', 'Ribera del Spree', 'docks'],
      ['Adoquines y raíles', 'Friedrichstraße', 'streets'],
      ['El cruce de columnas', 'Isla de los Museos', 'crossings'],
      ['La luz del este', 'Alexanderplatz', 'roofs'],
      ['El asedio de la plaza', 'Gendarmenmarkt', 'walls'],
      ['Paso entre patios', 'Mitte', 'streets'],
      ['La curva del Spree', 'Oberbaumbrücke', 'docks'],
      ['Sendas del jardín', 'Tiergarten', 'crossings'],
      ['Sobre los almacenes del río', 'Kreuzberg', 'roofs'],
      ['La puerta de piedra', 'Puerta de Brandeburgo', 'walls'],
    ],
    [
      ['El agua bajo los arcos', 'Navigli', 'docks'],
      ['Piedra entre escaparates', 'Porta Ticinese', 'streets'],
      ['La ronda de las galerías', 'Piazza dei Mercanti', 'crossings'],
      ['Las agujas de mármol', 'Piazza del Duomo', 'roofs'],
      ['El guardián de la galería', 'Galleria Vittorio Emanuele II', 'walls'],
      ['El pasaje de los talleres', 'Brera', 'streets'],
      ['La dársena sitiada', 'Darsena', 'docks'],
      ['El patio de las columnas', 'Cortile della Rocchetta', 'crossings'],
      ['Las cornisas de poniente', 'Parco Sempione', 'roofs'],
      ['El último arco de Milán', 'Castello Sforzesco', 'walls'],
    ],
    [
      ['Las boyas del amanecer', 'Cuerno de Oro', 'docks'],
      ['El callejón de los faroles', 'Balat', 'streets'],
      ['Pasarelas del Bósforo', 'Galata', 'crossings'],
      ['Las cúpulas de la colina', 'Süleymaniye', 'roofs'],
      ['La sombra de la cisterna', 'Sultanahmet', 'walls'],
      ['El relevo de los patios', 'Fatih', 'streets'],
      ['La ribera bajo asedio', 'Eminönü', 'docks'],
      ['Los arcos del agua', 'Acueducto de Valente', 'crossings'],
      ['Torres sobre la niebla', 'Zeyrek', 'roofs'],
      ['La última cruzada', 'Murallas de Teodosio', 'walls'],
    ],
  ];

  const routes = {
    crossings: {
      name: 'Cruces escalonados', tip: 'Usa los escalones para medir el salto hacia cada pasarela.',
      modules: [
        ['step', 'platform', 'step', 'spike', 'step'],
        ['step', 'step', 'platform', 'platform', 'spike'],
        ['platform', 'step', 'spike', 'step', 'platform'],
      ],
      spacing: [0, -7, 0, 7, 5], rise: [-2, 0, 4, 3, 0], trim: '#cca565', deck: '#59616c',
    },
    streets: {
      name: 'Calles y patios', tip: 'Aprovecha los descansos entre barreras para reaccionar a los enemigos.',
      modules: [
        ['step', 'step', 'spike', 'step', 'platform'],
        ['step', 'spike', 'step', 'step', 'platform'],
        ['step', 'platform', 'spike', 'step', 'step'],
      ],
      spacing: [0, -9, 6, 8, 0], rise: [0, 2, -3, 0, 2], trim: '#d3a982', deck: '#625960',
    },
    docks: {
      name: 'Muelles', tip: 'Usa las plataformas anchas para preparar el salto de salida.',
      modules: [
        ['step', 'platform', 'platform', 'step', 'spike'],
        ['platform', 'platform', 'step', 'platform', 'step'],
        ['step', 'spike', 'platform', 'platform', 'step'],
      ],
      spacing: [0, 5, -4, 3, 10], rise: [-2, 1, 0, -4, 0], trim: '#b5c5a1', deck: '#4b6261',
    },
    roofs: {
      name: 'Azoteas', tip: 'Encadena superficies a distintas alturas y vigila a los voladores.',
      modules: [
        ['step', 'platform', 'platform', 'platform', 'step'],
        ['platform', 'step', 'platform', 'platform', 'spike'],
        ['step', 'platform', 'step', 'platform', 'platform'],
      ],
      spacing: [0, -5, 0, 5, -1], rise: [1, 6, 11, 6, 0], trim: '#e3b18a', deck: '#645766',
    },
    walls: {
      name: 'Barricadas', tip: 'Espera un hueco libre antes de encadenar saltos entre trampas.',
      modules: [
        ['step', 'spike', 'step', 'spike', 'platform'],
        ['spike', 'step', 'platform', 'spike', 'step'],
        ['step', 'spike', 'platform', 'step', 'spike'],
      ],
      spacing: [0, 6, 0, 4, 0], rise: [0, 2, 0, 2, 1], trim: '#d09375', deck: '#5d5159',
    },
  };

  function operation(cityIndex, missionNumber) {
    return operations[cityIndex]?.[missionNumber - 1] ?? operations[0][0];
  }

  function briefing(cityIndex, missionNumber) {
    const [title, district, routeId] = operation(cityIndex, missionNumber);
    let objective = 'Alcanza los puestos de defensa, resiste siete hordas e iza el lábaro.';
    if (missionNumber === 5) objective = 'Completa siete defensas y derrota al jefe en la última.';
    if (missionNumber === 10) {
      objective = cityIndex === cities.length - 1
        ? 'Derrota al último jefe tras siete defensas e iza el lábaro para cerrar la campaña.'
        : 'Derrota al jefe en la séptima defensa y abre la ruta a la siguiente ciudad.';
    }
    const route = routes[routeId];
    return { title, district, objective, route: route.name, approach: route.tip };
  }

  const WIDTH = 640;
  const TILE = 1280;
  const STREET = 280;
  const frames = new Map();

  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  function box(g, color, x, y, width, height) {
    g.fillStyle = color;
    g.fillRect(Math.floor(x), Math.floor(y), width, height);
  }

  function polygon(g, color, points) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
    g.closePath();
    g.fill();
  }

  function surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function fillSky(g, city, index) {
    const gradient = g.createLinearGradient(0, 0, 0, STREET);
    gradient.addColorStop(0, city.sky[0]);
    gradient.addColorStop(.58, city.sky[1]);
    gradient.addColorStop(1, city.sky[2]);
    box(g, gradient, 0, 0, WIDTH, STREET);
    const rng = random(1191 + index);
    const sunX = [464, 480, 176, 525, 174, 469, 493, 137, 464, 471][index];
    const sunY = 62 + index % 4 * 13;
    for (let i = 0; i < 50; i++) {
      const x = rng() * WIDTH;
      const y = 8 + rng() * 137;
      box(g, i % 8 ? '#ffffff18' : '#ffe3b54a', x, y, i % 8 ? 1 : 2, 1);
    }
    const glow = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 80);
    glow.addColorStop(0, city.moon + '69');
    glow.addColorStop(1, city.moon + '00');
    box(g, glow, sunX - 81, sunY - 81, 162, 162);
    for (let y = -29; y <= 29; y++) {
      const half = Math.floor(Math.sqrt(29 * 29 - y * y));
      box(g, y > 16 && y % 4 === 0 ? city.light : city.moon, sunX - half, sunY + y, half * 2 + 1, 1);
    }
    for (let i = 0; i < 36; i++) {
      const y = 36 + rng() * 172;
      const x = rng() * (WIDTH + 140) - 70;
      const length = 18 + rng() * 124;
      box(g, i % 3 ? city.sky[0] + '28' : city.moon + '16', x, y, length, 1 + i % 4);
      if (i % 5 === 0) box(g, city.sky[0] + '35', x + 7, y + 3, length - 10, 4);
    }
  }

  function lamps(g, x, y, color, light) {
    box(g, color, x, y - 51, 3, 51);
    box(g, color, x + 2, y - 52, 16, 3);
    box(g, color, x + 14, y - 50, 5, 6);
    box(g, light, x + 13, y - 46, 7, 2);
    box(g, light + '20', x + 9, y - 43, 15, 2);
    box(g, color, x - 2, y - 5, 7, 5);
  }

  function spire(g, color, x, y, height, width) {
    polygon(g, color, [[x - width / 2, y], [x - width / 3, y - height * .65], [x, y - height], [x + width / 3, y - height * .65], [x + width / 2, y]]);
    box(g, color, x - 1, y - height - 6, 2, 9);
  }

  function dome(g, color, x, y, width, height) {
    polygon(g, color, [[x - width / 2, y], [x - width * .45, y - height * .36], [x - width * .25, y - height * .73], [x, y - height], [x + width * .25, y - height * .73], [x + width * .45, y - height * .36], [x + width / 2, y]]);
  }

  function building(g, city, x, base, width, height, color, rng, detail) {
    const y = base - height;
    const motif = city.motif;
    const trim = detail ? city.trim : color;
    box(g, color, x, y, width, height);
    if (motif === 'tower' || motif === 'block' || motif === 'mill') {
      box(g, color, x + width * .22, y - 8, width * .56, 8);
      if (height > 75 || motif === 'mill') {
        box(g, color, x + width * .58, y - 21, motif === 'mill' ? 8 : 3, 15);
        box(g, trim, x + width * .54, y - 23, motif === 'mill' ? 12 : 5, 2);
      }
    } else if (motif === 'fort') {
      for (let px = x; px < x + width - 5; px += 11) box(g, color, px, y - 6, 7, 8);
    } else if (motif === 'dome') {
      dome(g, color, x + width / 2, y + 1, width * .78, width * .31);
    } else {
      const peak = motif === 'gothic' || motif === 'spire' ? 18 : 10;
      polygon(g, color, [[x - 3, y + 2], [x + width * .23, y - peak], [x + width * .78, y - peak], [x + width + 3, y + 2]]);
      if (motif === 'port' && height > 70) box(g, color, x + 6, y - 20, 6, 15);
    }
    if (!detail) return;
    box(g, trim, x, y, width, 2);
    box(g, trim + '77', x + width - 4, y + 2, 3, height - 2);
    const stride = motif === 'tower' || motif === 'block' ? 11 : 15;
    for (let yy = y + 10; yy < base - 10; yy += 16) {
      for (let xx = x + 6; xx < x + width - 6; xx += stride) {
        const chance = rng();
        box(g, '#10172075', xx, yy, 5, motif === 'fort' ? 3 : 7);
        if (chance > .72) {
          box(g, city.light + (chance > .93 ? 'aa' : '48'), xx + 1, yy + 1, 3, motif === 'fort' ? 1 : 4);
        }
      }
      if (motif !== 'tower' && motif !== 'block') box(g, trim + '5b', x, yy + 10, width - 3, 1);
    }
    if (width > 30) {
      box(g, '#12191e', x + width * .4, base - 14, 11, 14);
      box(g, trim, x + width * .4 - 1, base - 15, 13, 1);
    }
  }

  function landmark(g, index, city, x, y) {
    const c = city.middle;
    const bright = city.trim;
    switch (index) {
      case 0:
        box(g, c, x - 31, y - 100, 62, 100);
        box(g, c, x - 20, y - 132, 40, 35);
        box(g, c, x - 11, y - 145, 22, 16);
        box(g, c, x - 6, y - 154, 12, 12);
        box(g, c, x - 1, y - 186, 3, 35);
        box(g, city.light, x - 1, y - 187, 3, 2);
        for (let yy = y - 127; yy < y - 5; yy += 8) {
          box(g, bright + '7a', x - 16, yy, 3, 4);
          box(g, bright + '7a', x + 11, yy, 3, 4);
        }
        break;
      case 1:
        polygon(g, c, [[x - 112, y], [x - 88, y - 46], [x - 58, y - 54], [x + 54, y - 54], [x + 84, y - 47], [x + 112, y]]);
        box(g, c, x - 61, y - 86, 27, 35);
        box(g, c, x + 40, y - 80, 29, 33);
        for (let px = x - 87; px < x + 80; px += 12) box(g, c, px, y - 59, 7, 8);
        for (let px = x - 58; px < x - 33; px += 9) box(g, c, px, y - 92, 6, 7);
        for (let px = x + 41; px < x + 68; px += 9) box(g, c, px, y - 86, 6, 7);
        box(g, '#262c36', x - 19, y - 26, 34, 26);
        polygon(g, '#262c36', [[x - 19, y - 24], [x - 11, y - 34], [x + 7, y - 34], [x + 15, y - 24]]);
        box(g, bright + '80', x - 76, y - 42, 153, 2);
        break;
      case 2:
        box(g, c, x - 55, y - 57, 110, 57);
        spire(g, c, x, y - 24, 126, 28);
        for (const [offset, height] of [[-43, 86], [-28, 110], [-14, 100], [18, 92], [35, 108], [48, 77]]) {
          spire(g, c, x + offset, y - 34, height, 17);
          box(g, bright + '89', x + offset - 1, y - height - 22, 3, 19);
        }
        box(g, '#222334', x - 13, y - 36, 26, 36);
        break;
      case 3:
        box(g, c, x - 74, y - 51, 136, 51);
        for (let px = x - 70; px < x + 60; px += 13) spire(g, c, px, y - 51, 12, 9);
        box(g, c, x + 38, y - 120, 27, 120);
        box(g, c, x + 34, y - 101, 35, 25);
        spire(g, c, x + 52, y - 120, 38, 29);
        box(g, '#39343b', x + 43, y - 116, 17, 17);
        box(g, city.light, x + 45, y - 114, 13, 13);
        box(g, '#433843', x + 51, y - 112, 1, 7);
        box(g, '#433843', x + 51, y - 106, 4, 1);
        for (let yy = y - 94; yy < y - 22; yy += 12) box(g, bright, x + 49, yy, 4, 8);
        break;
      case 4:
        box(g, c, x - 84, y - 48, 160, 48);
        polygon(g, c, [[x - 84, y - 48], [x - 62, y - 67], [x - 62, y - 48], [x - 35, y - 67], [x - 35, y - 48], [x - 8, y - 67], [x - 8, y - 48]]);
        for (const [offset, height] of [[-58, 135], [-22, 99], [42, 124]]) {
          polygon(g, c, [[x + offset - 10, y], [x + offset - 6, y - height], [x + offset + 5, y - height], [x + offset + 10, y]]);
          box(g, c, x + offset - 8, y - height - 3, 15, 5);
          box(g, c + '80', x + offset + 7, y - height - 12, 33, 5);
          box(g, c + '55', x + offset + 19, y - height - 19, 51, 5);
        }
        break;
      case 5:
        polygon(g, c, [[x - 58, y], [x - 32, y - 53], [x - 13, y - 109], [x - 4, y - 158], [x + 4, y - 158], [x + 13, y - 109], [x + 32, y - 53], [x + 58, y], [x + 36, y], [x + 22, y - 34], [x, y - 49], [x - 22, y - 34], [x - 36, y]]);
        box(g, c, x - 1, y - 178, 3, 24);
        for (const [offset, width] of [[119, 31], [88, 52], [53, 89]]) box(g, c, x - width / 2, y - offset, width, 5);
        for (let i = 0; i < 4; i++) {
          const yy = y - 79 + i * 7;
          box(g, bright + '80', x - 12, yy, 24, 2);
        }
        break;
      case 6:
        polygon(g, c, [[x - 128, y], [x - 85, y - 25], [x - 54, y - 41], [x - 14, y - 48], [x + 32, y - 46], [x + 71, y - 29], [x + 112, y]]);
        box(g, c, x - 54, y - 65, 110, 24);
        box(g, c, x - 2, y - 87, 53, 25);
        box(g, c, x - 39, y - 114, 21, 54);
        box(g, c, x - 43, y - 118, 29, 6);
        spire(g, c, x - 29, y - 116, 15, 16);
        box(g, city.light, x - 30, y - 132, 3, 5);
        for (let px = x - 46; px < x + 53; px += 12) box(g, bright, px, y - 55, 6, 2);
        break;
      case 7:
        box(g, c, x - 54, y - 67, 87, 13);
        box(g, c, x - 60, y - 53, 99, 7);
        for (let px = x - 54; px < x + 35; px += 16) box(g, c, px, y - 48, 6, 48);
        box(g, c, x - 26, y - 75, 29, 8);
        box(g, c, x - 16, y - 80, 9, 8);
        box(g, c, x + 70, y - 118, 6, 118);
        dome(g, c, x + 73, y - 117, 25, 16);
        polygon(g, c, [[x + 60, y - 117], [x + 73, y - 105], [x + 86, y - 117]]);
        box(g, bright, x + 64, y - 119, 18, 3);
        box(g, c, x + 72, y - 164, 3, 36);
        box(g, city.light, x + 72, y - 165, 3, 2);
        break;
      case 8:
        box(g, c, x - 93, y - 46, 186, 46);
        polygon(g, c, [[x - 75, y - 45], [x, y - 93], [x + 75, y - 45]]);
        for (let i = -5; i <= 5; i++) {
          const h = 70 - Math.abs(i) * 7;
          spire(g, c, x + i * 16, y - 40, h, i === 0 ? 14 : 11);
          box(g, bright, x + i * 16 - 2, y - 56 + Math.abs(i) * 3, 4, 12);
        }
        box(g, city.light, x - 1, y - 119, 3, 4);
        break;
      case 9:
        box(g, c, x - 77, y - 57, 154, 57);
        box(g, c, x - 42, y - 83, 84, 36);
        dome(g, c, x, y - 82, 88, 41);
        box(g, c, x - 1, y - 132, 3, 13);
        dome(g, c, x - 57, y - 56, 45, 28);
        dome(g, c, x + 57, y - 56, 45, 28);
        for (const offset of [-99, -83, 84, 100]) {
          const yTop = y - 121 - Math.abs(offset) % 18;
          box(g, c, x + offset - 3, yTop, 7, y - yTop);
          box(g, c, x + offset - 5, yTop + 18, 11, 3);
          spire(g, c, x + offset, yTop + 1, 18, 10);
        }
        for (let px = x - 31; px < x + 35; px += 12) box(g, bright, px, y - 78, 4, 6);
        break;
    }
  }

  function streetDetail(g, city, x, y) {
    const body = city.near;
    const edge = city.trim;
    const dim = city.trim + 'a0';
    const shadow = '#1a212d';
    switch (city.motif) {
      case 'tower':
        box(g, shadow, x, y - 64, 18, 30);
        polygon(g, edge, [[x - 3, y - 63], [x + 9, y - 70], [x + 21, y - 63]]);
        box(g, dim, x + 1, y - 60, 16, 2);
        box(g, dim, x + 1, y - 53, 16, 2);
        box(g, shadow, x + 3, y - 38, 2, 15);
        box(g, shadow, x + 13, y - 38, 2, 15);
        box(g, body, x - 5, y - 24, 28, 24);
        box(g, dim, x - 4, y - 23, 26, 2);
        break;
      case 'fort':
        box(g, body, x, y - 24, 40, 24);
        for (let dx = 0; dx < 39; dx += 9) box(g, body, x + dx, y - 29, 6, 6);
        for (let dy = 6; dy < 24; dy += 5) box(g, dim, x + 1, y - dy, 38, 1);
        box(g, shadow, x + 15, y - 14, 11, 14);
        polygon(g, shadow, [[x + 15, y - 14], [x + 20, y - 19], [x + 26, y - 14]]);
        break;
      case 'spire':
        box(g, body, x - 9, y - 14, 46, 13);
        for (let dx = -11; dx < 39; dx += 10) {
          box(g, edge, x + dx, y - 22, 4, 17);
          box(g, dim, x + dx - 1, y - 24, 6, 3);
        }
        box(g, dim, x - 11, y - 17, 47, 2);
        break;
      case 'gothic':
        box(g, body, x, y - 36, 17, 36);
        polygon(g, edge, [[x - 2, y - 35], [x + 8, y - 42], [x + 20, y - 35]]);
        box(g, dim, x + 2, y - 33, 13, 2);
        for (let dy = 12; dy < 30; dy += 6) box(g, shadow, x + 3, y - dy, 11, 4);
        box(g, dim, x + 8, y - 30, 1, 23);
        break;
      case 'mill':
        box(g, body, x - 15, y - 25, 55, 25);
        box(g, dim, x - 15, y - 27, 55, 4);
        box(g, edge, x + 31, y - 24, 4, 21);
        box(g, shadow, x - 10, y - 20, 38, 12);
        for (let dx = -8; dx < 28; dx += 5) box(g, dim, x + dx, y - 18, 2, 8);
        break;
      case 'mansard':
        box(g, body, x - 4, y - 31, 39, 31);
        box(g, shadow, x + 1, y - 20, 25, 20);
        polygon(g, edge, [[x - 6, y - 28], [x + 30, y - 28], [x + 35, y - 21], [x - 10, y - 21]]);
        for (let dx = -7; dx <= 31; dx += 8) box(g, city.light + '58', x + dx, y - 23, 3, 3);
        box(g, dim, x + 15, y - 20, 1, 20);
        break;
      case 'port':
        box(g, shadow, x, y - 55, 6, 55);
        box(g, edge, x + 1, y - 55, 2, 47);
        polygon(g, body, [[x, y - 50], [x + 30, y - 67], [x + 33, y - 64], [x + 4, y - 46]]);
        box(g, edge, x + 30, y - 64, 1, 18);
        box(g, shadow, x + 26, y - 46, 9, 2);
        box(g, dim, x + 27, y - 44, 7, 7);
        break;
      case 'block':
        box(g, body, x - 11, y - 17, 43, 17);
        box(g, edge, x - 12, y - 18, 45, 2);
        box(g, shadow, x - 3, y - 9, 28, 9);
        box(g, dim, x + 12, y - 34, 3, 16);
        box(g, '#384e61', x + 8, y - 40, 11, 10);
        box(g, '#adb8b4', x + 10, y - 38, 2, 5);
        box(g, '#adb8b4', x + 15, y - 38, 2, 5);
        box(g, '#adb8b4', x + 12, y - 34, 3, 1);
        break;
      case 'arcade':
        box(g, body, x - 9, y - 26, 47, 26);
        box(g, dim, x - 9, y - 26, 47, 2);
        for (let dx = -5; dx <= 28; dx += 14) {
          box(g, dim, x + dx, y - 20, 5, 20);
          box(g, shadow, x + dx + 5, y - 12, 8, 12);
          polygon(g, shadow, [[x + dx + 5, y - 12], [x + dx + 9, y - 17], [x + dx + 13, y - 12]]);
        }
        break;
      case 'dome':
        box(g, body, x - 10, y - 19, 52, 19);
        box(g, edge, x - 4, y - 28, 2, 28);
        box(g, edge, x + 35, y - 28, 2, 28);
        polygon(g, dim, [[x - 10, y - 27], [x + 42, y - 31], [x + 34, y - 22], [x, y - 21]]);
        box(g, shadow, x + 5, y - 17, 23, 16);
        box(g, dim, x + 2, y - 8, 30, 2);
        break;
    }
  }

  function buildLayers(index) {
    const city = cities[index];
    const sky = surface(WIDTH, STREET);
    fillSky(sky.getContext('2d'), city, index);
    const back = surface(TILE, STREET);
    const middle = surface(TILE, STREET);
    const near = surface(TILE, STREET);
    const front = surface(TILE, 80);
    const farG = back.getContext('2d');
    const midG = middle.getContext('2d');
    const nearG = near.getContext('2d');
    const frontG = front.getContext('2d');
    const rng = random(19183 + index * 9353);

    for (let i = 0; i < 42; i++) {
      const x = i * 31;
      const h = 25 + rng() * 55;
      if (index === 1 || index === 6 || index === 9) {
        polygon(farG, city.far, [[x, 249], [x + 30, 240 - h], [x + 77, 247 - h * .71], [x + 141, 249]]);
      } else {
        building(farG, city, x, 256, 21 + rng() * 20, h, city.far, rng, false);
      }
    }
    box(farG, city.far, 0, 241, TILE, 39);

    for (let i = 0; i < 23; i++) {
      const x = 5 + i * 56;
      const h = 19 + rng() * (index === 0 ? 64 : 48);
      building(midG, city, x, 260, 31 + rng() * 28, h, city.middle, rng, false);
    }
    landmark(midG, index, city, 438, 245);
    landmark(midG, index, city, 1084, 259);
    box(midG, city.middle, 0, 248, TILE, 32);

    for (let i = 0; i < 18; i++) {
      const x = 4 + i * 72;
      const landmarkGap = (i >= 4 && i <= 8) || (i >= 13 && i <= 16);
      const h = landmarkGap ? 15 + rng() * 16 : 43 + rng() * 45;
      building(nearG, city, x, STREET, 37 + rng() * 32, h, city.near, rng, true);
    }
    for (let i = 0; i < 10; i++) {
      const x = 14 + i * 127 + rng() * 28;
      if (i % 3) lamps(nearG, x, STREET, '#1e2530', city.light);
      else {
        box(nearG, city.near, x, 250, 33, 30);
        box(nearG, city.trim, x, 250, 32, 3);
        box(nearG, city.trim + '80', x + 4, 260, 24, 2);
      }
    }
    for (const x of [126, 356, 562, 796, 1002, 1218]) streetDetail(nearG, city, x, STREET);

    const street = frontG.createLinearGradient(0, 0, 0, 80);
    street.addColorStop(0, city.near);
    street.addColorStop(.5, '#242933');
    street.addColorStop(1, '#161b25');
    box(frontG, street, 0, 0, TILE, 80);
    box(frontG, city.trim, 0, 0, TILE, 2);
    box(frontG, '#10151d', 0, 5, TILE, 3);
    box(frontG, city.trim + '47', 0, 20, TILE, 1);
    for (let x = 0; x < TILE - 40; x += 64) {
      box(frontG, city.trim + '61', x + 9, 34, 28, 2);
      box(frontG, city.trim + '40', x + 2, 54, 2, 16);
      box(frontG, city.trim + '40', x, 54, 64, 1);
    }
    for (let i = 0; i < 260; i++) {
      box(frontG, i % 3 ? '#c1a08a23' : '#070d1680', rng() * (TILE - 12), 10 + rng() * 65, 2 + rng() * 8, 1 + i % 2);
    }

    return { sky, back, middle, near, front };
  }

  function tiled(g, canvas, x, y) {
    const offset = ((Math.floor(x) % TILE) + TILE) % TILE;
    g.drawImage(canvas, -offset, y);
    if (offset > TILE - WIDTH) g.drawImage(canvas, TILE - offset, y);
  }

  function background(g, { city = 0, mission = 1, wave = 1, scroll = 0, clock = 0, defense = false } = {}) {
    const index = cities[city] ? city : 0;
    if (!frames.has(index)) {
      if (frames.size >= 3) frames.delete(frames.keys().next().value);
      frames.set(index, buildLayers(index));
    }
    const { sky, back, middle, near, front } = frames.get(index);
    const district = defense ? (wave - 1) * 163 + (mission - 1) * 111 : (mission - 1) * 111;
    const offset = scroll + district;
    g.drawImage(sky, 0, 0);
    tiled(g, back, offset * .16, 0);
    tiled(g, middle, offset * .37, 0);
    tiled(g, near, offset * .71, 0);
    tiled(g, front, offset, STREET);
    const fleck = cities[index].light;
    for (let i = 0; i < 21; i++) {
      const x = ((32 + i * 67 + clock * (10 + i % 5) - offset * .42) % WIDTH + WIDTH) % WIDTH;
      const y = (73 + i * 37 + Math.sin(clock + i) * 10) % 269;
      box(g, fleck + (i % 6 ? '53' : 'aa'), x, y, i % 6 ? 1 : 2, 1);
    }
  }

  function obstacles(city, mission, wave, runSeed = 0) {
    const rng = random((city + 1) * 130193 + mission * 719 + wave * 3739 + runSeed * 8719);
    const severity = Math.min(7, Math.floor(city / 2) + Math.floor(mission / 3) + Math.floor(wave / 3));
    const routeId = operation(city, mission)[2];
    const { modules, spacing, rise, trim, deck } = routes[routeId];
    const route = [];
    let lastModule = -1;
    for (let section = 0; section < 4; section++) {
      let moduleIndex = Math.floor(rng() * modules.length);
      if (moduleIndex === lastModule) moduleIndex = (moduleIndex + 1) % modules.length;
      lastModule = moduleIndex;
      const module = modules[moduleIndex];
      for (let j = 0; j < module.length; j++) {
        const index = route.length;
        let type = module[j];
        const firstStep = index === 0 && wave === 1;
        const followsSpike = type === 'spike' && route[index - 1]?.type === 'spike';
        if (firstStep || followsSpike) type = 'step';
        const x = 180 + index * 109 + spacing[j] + Math.floor(rng() * 15);
        let width;
        let height;
        switch (type) {
          case 'spike':
            width = 23 + Math.floor(rng() * 10);
            height = 13 + Math.floor(rng() * 6) + severity;
            break;
          case 'platform':
            width = 38 + (routeId === 'docks' ? 8 : 0) + Math.floor(rng() * 13);
            height = 38 + rise[j] + Math.floor(rng() * 9) + severity;
            break;
          default:
            width = 33 + Math.floor(rng() * 14);
            height = 16 + Math.floor(rng() * 12) + severity;
        }
        route.push({ x, type, width, height, trim, deck });
      }
    }
    return route;
  }

  function mines(obstacles, city, mission, wave, runSeed = 0) {
    const rng = random((city + 1) * 9739 + mission * 9403 + wave * 8329 + runSeed * 15271);
    const candidates = [];
    for (let i = 1; i < obstacles.length; i++) {
      const first = obstacles[i - 1];
      const next = obstacles[i];
      const left = first.x + first.width / 2;
      const right = next.x - next.width / 2;
      if (right - left >= 52) candidates.push({ x: Math.round((left + right) / 2), order: rng() });
    }
    const count = 3 + Math.floor((wave - 1) / 2);
    return candidates.sort((a, b) => a.order - b.order).slice(0, count)
      .sort((a, b) => a.x - b.x).map(({ x }) => ({ x, phase: 'idle', timer: 0 }));
  }

  function drawMine(g, mine, x, clock, reduced) {
    if (x < -65 || x > WIDTH + 65) return;
    if (mine.phase === 'spent') {
      box(g, '#34303a', x - 11, STREET - 2, 22, 3);
      if (mine.timer <= 0) return;
      const radius = 23 + Math.round((1 - mine.timer / .3) * 32);
      g.save();
      g.globalAlpha = Math.min(1, mine.timer / .23);
      polygon(g, '#c44d48', [[x - radius, STREET], [x, STREET - radius], [x + radius, STREET]]);
      polygon(g, '#f4a557', [[x - radius * .65, STREET], [x + 3, STREET - radius * .8], [x + radius * .62, STREET]]);
      box(g, '#fff0bd', x - 3, STREET - 13, 6, 12);
      g.restore();
      return;
    }
    const warning = mine.phase === 'warning';
    box(g, '#171820', x - 11, STREET - 4, 22, 5);
    box(g, '#523548', x - 8, STREET - 8, 16, 5);
    box(g, '#a66c6f', x - 5, STREET - 10, 10, 2);
    box(g, warning ? '#fff1aa' : '#f07176', x - 2, STREET - 8, 4, 4);
    if (!warning) return;
    const glow = reduced || Math.sin(clock * 39) > 0;
    box(g, glow ? '#ff8b67' : '#a65351', x - 51, STREET + 3, 102, 2);
    box(g, '#1b1624', x - 12, STREET - 32, 24, 12);
    box(g, '#7b3c48', x - 10, STREET - 27, 20, 3);
    box(g, '#fcb974', x - 10, STREET - 27, Math.max(1, Math.round(20 * (1 - mine.timer / .48))), 3);
  }

  function drawObstacle(g, o, x, clock = 0) {
    if (x + o.width / 2 < 0 || x - o.width / 2 > WIDTH) return;
    const left = Math.round(x - o.width / 2);
    const width = o.width;
    const y = STREET - o.height;
    if (o.type === 'spike') {
      box(g, '#161b25', left - 3, STREET - 3, width + 6, 7);
      box(g, '#6d5458', left, STREET - 2, width, 2);
      for (let j = 0; j < width - 3; j += 6) {
        const tip = y + (j % 4 ? 3 : 0);
        polygon(g, '#a99591', [[left + j, STREET - 1], [left + j + 2, tip], [left + j + 5, STREET - 1]]);
        box(g, '#f3d9bd', left + j + 2, tip + 1, 1, 4);
      }
      box(g, Math.floor(clock * 5) % 2 ? '#f47762' : '#ad574b', left - 2, STREET - 6, 2, 3);
      box(g, '#ad574b', left + width, STREET - 6, 2, 3);
      return;
    }
    const floating = o.type === 'platform';
    const depth = floating ? 10 : o.height;
    box(g, '#1b242e', left - 2, y + 2, width + 4, depth - 1);
    box(g, o.deck ?? '#58616c', left, y, width, depth);
    box(g, o.trim ?? '#939a91', left, y, width, 2);
    box(g, '#272f3a', left, y + depth - 3, width, 3);
    for (let j = 6; j < width - 3; j += 12) {
      box(g, '#3c4753', left + j, y + 4, 2, depth - 6);
      if (floating) box(g, '#c89953', left + j + 3, y + 4, 5, 2);
    }
    if (floating) {
      box(g, '#303943', left + 6, y + depth, 3, 9);
      box(g, '#303943', left + width - 9, y + depth, 3, 9);
    } else {
      box(g, '#39434b', left + 3, y + 8, width - 6, 2);
      box(g, '#c29c61', left + 2, y + 3, 4, 2);
      box(g, '#c29c61', left + width - 6, y + 3, 4, 2);
    }
  }

  return { cities, briefing, background, obstacles, mines, drawMine, drawObstacle };
})();
