'use strict';

window.TemplarWorld = (() => {
  const wavesPerMission = 5;
  const travelEnd = 3000;
  const obstaclesPerRoute = 24;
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

  // Each mission's silhouette is drawn on its own parallax plane. The values
  // following the silhouette type describe the building rather than the route.
  const landmarks = [
    [
      ['Estatua de la Libertad', 'liberty'],
      ['Federal Hall', 'hall', 154, 87, 8, 'pediment'],
      ['Muelles del Hudson en Tribeca', 'water', 'pier'],
      ['Fachadas de hierro de SoHo', 'row', 7, 'iron'],
      ['Puente de Brooklyn', 'suspension', 'stone'],
      ['Doyers Street', 'row', 6, 'signs'],
      ['Tenement Museum', 'row', 5, 'brick'],
      ['Puente de Manhattan', 'suspension', 'steel'],
      ['Edificio Chrysler', 'tower', 'chrysler'],
      ['Empire State Building', 'signature'],
    ],
    [
      ['Faro de Ceuta', 'tower', 'lighthouse'],
      ['Parque Marítimo del Mediterráneo', 'water', 'lagoon'],
      ['Paseo de la Ribera', 'water', 'beach'],
      ['Puente del Foso Real', 'bridge', 3, 150, 43],
      ['Murallas Reales', 'signature'],
      ['Casa de los Dragones', 'row', 3, 'dragons'],
      ['Fortaleza del Monte Hacho', 'fort', 205, 50, 'hill'],
      ['Estación Marítima de Ceuta', 'water', 'terminal'],
      ['Castillo del Desnarigado', 'fort', 144, 45, 'coast'],
      ['Puerta Califal de Ceuta', 'gate', 130, 82, 'horseshoe'],
    ],
    [
      ['Hotel W Barcelona', 'tower', 'sail'],
      ['Santa Maria del Mar', 'church', 130, 129, 'gothic'],
      ['Catedral de Barcelona', 'church', 145, 153, 'spire'],
      ['Sagrada Família', 'signature'],
      ['Fuentes de la Plaça de Catalunya', 'water', 'fountain'],
      ['Mercado de la Boqueria', 'hall', 148, 79, 5, 'market'],
      ['Torre Glòries', 'tower', 'glories'],
      ['Entrada del Park Güell', 'park'],
      ['Palau Nacional', 'dome', 195, 115, 'palace'],
      ['Castell de Montjuïc', 'fort', 205, 55, 'star'],
    ],
    [
      ['Tower Bridge', 'suspension', 'bascule'],
      ['Borough Market', 'hall', 184, 70, 7, 'market'],
      ['London Eye', 'wheel'],
      ['Palacio de Westminster y Big Ben', 'signature'],
      ['Puente de Westminster', 'bridge', 7, 217, 46, 'iron'],
      ['Horse Guards', 'hall', 189, 101, 9, 'clock'],
      ['Aguja de Cleopatra', 'tower', 'obelisk'],
      ['Mercado de Covent Garden', 'hall', 205, 87, 7, 'market'],
      ['Catedral de San Pablo', 'dome', 150, 153, 'cathedral'],
      ['Torre Blanca de Londres', 'fort', 129, 112, 'keep'],
    ],
    [
      ['Gas Street Basin', 'water', 'narrowboats'],
      ['Chamberlain Clock', 'tower', 'clock'],
      ['Custard Factory', 'hall', 195, 107, 9, 'mill'],
      ['Millennium Point', 'hall', 210, 115, 11, 'glass'],
      ['Aston Hall', 'hall', 176, 95, 7, 'gables'],
      ['Antiguos gasómetros de Windsor Street', 'works'],
      ['Canal de Brindleyplace', 'water', 'canal'],
      ['Antigua estación de Curzon Street', 'hall', 146, 94, 4, 'station'],
      ['The Rotunda', 'tower', 'rotunda'],
      ['Esclusas de Farmer’s Bridge', 'water', 'locks'],
    ],
    [
      ['Torre Eiffel', 'signature'],
      ['Canopée des Halles', 'hall', 209, 60, 10, 'canopy'],
      ['Notre-Dame de París', 'church', 159, 130, 'twin'],
      ['Place des Vosges', 'row', 7, 'mansard'],
      ['Pont Marie', 'bridge', 5, 194, 48],
      ['Panthéon de París', 'dome', 159, 134, 'pantheon'],
      ['Pasarelas del canal Saint-Martin', 'bridge', 1, 150, 53, 'iron'],
      ['Moulin Rouge', 'mill'],
      ['Basílica del Sacré-Cœur', 'dome', 168, 155, 'sacre'],
      ['Arco de Triunfo de París', 'gate', 122, 128, 'triumph'],
    ],
    [
      ['Faro de Sainte-Marie y Vieux-Port', 'water', 'sails'],
      ['Vieille Charité', 'dome', 173, 100, 'courtyard'],
      ['Fort Saint-Jean', 'fort', 178, 76, 'harbor'],
      ['Catedral de La Major', 'dome', 205, 138, 'stripes'],
      ['Fort Saint-Nicolas', 'fort', 210, 69, 'star'],
      ['Marché des Capucins', 'row', 5, 'awnings'],
      ['Les Docks de Marseille', 'hall', 201, 88, 11, 'warehouse'],
      ['Palais de la Bourse', 'hall', 174, 101, 8, 'pediment'],
      ['Notre-Dame de la Garde', 'signature'],
      ['Palais du Pharo', 'hall', 192, 90, 9, 'pharo'],
    ],
    [
      ['Reichstag a orillas del Spree', 'dome', 195, 101, 'reichstag'],
      ['Estación de Friedrichstraße', 'hall', 176, 89, 8, 'station'],
      ['Catedral de Berlín', 'dome', 183, 142, 'berlin'],
      ['Fernsehturm', 'tower', 'fernsehturm'],
      ['Konzerthaus y cúpulas de Gendarmenmarkt', 'dome', 219, 118, 'square'],
      ['Rotes Rathaus', 'hall', 174, 115, 8, 'clock'],
      ['Oberbaumbrücke', 'suspension', 'oberbaum'],
      ['Columna de la Victoria', 'tower', 'victory'],
      ['Antiguo patio ferroviario de Anhalter', 'hall', 198, 83, 7, 'rail'],
      ['Puerta de Brandeburgo', 'hall', 170, 95, 6, 'quadriga'],
    ],
    [
      ['Ponte delle Scodelline en el Naviglio Grande', 'bridge', 1, 119, 41],
      ['Columnas de San Lorenzo', 'hall', 203, 70, 13, 'columns'],
      ['Loggia degli Osii', 'hall', 147, 87, 5, 'loggia'],
      ['Duomo de Milán', 'signature'],
      ['Galleria Vittorio Emanuele II', 'gate', 158, 127, 'gallery'],
      ['Palazzo di Brera', 'hall', 155, 91, 8, 'courtyard'],
      ['Darsena de Porta Ticinese', 'water', 'darsena'],
      ['Cortile della Rocchetta', 'fort', 166, 87, 'courtyard'],
      ['Arco della Pace', 'gate', 145, 101, 'peace'],
      ['Castello Sforzesco', 'fort', 218, 111, 'sforza'],
    ],
    [
      ['Ribera del Cuerno de Oro', 'water', 'bosphorus'],
      ['Casas de colores de Balat', 'row', 7, 'balat'],
      ['Torre de Gálata', 'tower', 'galata'],
      ['Mezquita de Süleymaniye', 'dome', 209, 139, 'suleymaniye'],
      ['Mezquita Azul de Sultanahmet', 'signature'],
      ['Mezquita de Fatih', 'dome', 160, 119, 'fatih'],
      ['Mezquita Nueva de Eminönü', 'dome', 182, 128, 'yeni'],
      ['Acueducto de Valente', 'bridge', 8, 226, 76, 'aqueduct'],
      ['Mezquita de Zeyrek', 'dome', 179, 104, 'zeyrek'],
      ['Murallas de Teodosio', 'fort', 218, 96, 'theodosian'],
    ],
  ];

  function missionLandmark(cityIndex, missionNumber) {
    return landmarks[cityIndex]?.[missionNumber - 1] ?? landmarks[cityIndex]?.[0] ?? landmarks[0][0];
  }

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
    let objective = 'Alcanza los puestos de defensa, resiste cinco hordas e iza el lábaro.';
    if (missionNumber === 5) objective = 'Completa cinco defensas y derrota al jefe en la última.';
    if (missionNumber === 10) {
      objective = cityIndex === cities.length - 1
        ? 'Derrota al último jefe tras cinco defensas e iza el lábaro para cerrar la campaña.'
        : 'Derrota al jefe en la quinta defensa y abre la ruta a la siguiente ciudad.';
    }
    const route = routes[routeId];
    const scene = window.TemplarScenery?.scene(cityIndex, missionNumber);
    const landmark = scene?.name ?? missionLandmark(cityIndex, missionNumber)[0];
    const approach = scene ? scene.props + ' · ' + scene.routeHazard + '. ' + route.tip : route.tip;
    return { title, district: scene?.district ?? district, landmark, objective, route: route.name, approach };
  }

  const WIDTH = 640;
  const TILE = 1280;
  const STREET = 280;
  const RASTER_SCALE = 2;
  const frames = new Map();
  const landmarkFrames = new Map();

  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  function box(g, color, x, y, width, height) {
    g.fillStyle = color;
    g.fillRect(Math.floor(x * 2) / 2, Math.floor(y * 2) / 2, width, height);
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
    canvas.width = width * RASTER_SCALE;
    canvas.height = height * RASTER_SCALE;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(RASTER_SCALE, 0, 0, RASTER_SCALE, 0, 0);
    return { canvas, ctx, width, height };
  }

  // Positions, glow and airborne color are authored per city even where
  // buildings share a palette family. The atmosphere is baked at 2×.
  const climates = [
    { sun: [469, 63, 24], air: '#7fa7d2', fire: '#e5825c', cloud: 13, ridge: false },
    { sun: [506, 83, 27], air: '#83c0c3', fire: '#fcb479', cloud: 9, ridge: true },
    { sun: [178, 85, 25], air: '#a796d0', fire: '#f99578', cloud: 11, ridge: false },
    { sun: [523, 67, 21], air: '#91bbc3', fire: '#e5c494', cloud: 24, ridge: false },
    { sun: [165, 91, 24], air: '#a79cb5', fire: '#f4996d', cloud: 22, ridge: false },
    { sun: [476, 69, 25], air: '#91a5e1', fire: '#f1a189', cloud: 14, ridge: false },
    { sun: [529, 93, 26], air: '#85c5c8', fire: '#ffac72', cloud: 10, ridge: true },
    { sun: [144, 71, 22], air: '#77b9b7', fire: '#c4bb85', cloud: 23, ridge: false },
    { sun: [467, 82, 24], air: '#ba9bce', fire: '#ffab92', cloud: 13, ridge: false },
    { sun: [479, 74, 27], air: '#a0a9d2', fire: '#ffab69', cloud: 15, ridge: true },
  ];

  function skyGlow(g, x, y, rx, ry, color, strength) {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const bloom = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    bloom.addColorStop(0, color + strength);
    bloom.addColorStop(.38, color + '28');
    bloom.addColorStop(1, color + '00');
    box(g, bloom, -1, -1, 2, 2);
    g.restore();
  }

  function fillSky(g, city, index) {
    const { sun: [sunX, sunY, radius], air, fire } = climates[index];
    const gradient = g.createLinearGradient(0, 0, 0, STREET);
    gradient.addColorStop(0, city.sky[0]);
    gradient.addColorStop(.47, city.sky[1]);
    gradient.addColorStop(.86, city.sky[2]);
    gradient.addColorStop(1, city.far);
    box(g, gradient, 0, 0, WIDTH, STREET);
    skyGlow(g, WIDTH - sunX, 40, 350, 178, air, '45');
    skyGlow(g, sunX, 193, 330, 116, fire, 'bd');
    skyGlow(g, sunX, sunY, 121, 105, city.moon, 'ca');

    const rng = random(1191 + index);
    for (let i = 0; i < 145; i++) {
      const x = rng() * WIDTH;
      const y = 8 + rng() * 153;
      const distance = Math.hypot((x - sunX) * .8, y - sunY);
      if (distance < radius + 23) continue;
      const bright = i % 17 === 0;
      const tone = bright ? '#ffe4ba8a' : y < 72 ? '#ceebff46' : '#fff0d42c';
      box(g, tone, x, y, bright ? 1 : .5, bright ? 1 : .5);
      if (bright && y < 63) {
        box(g, '#ecf1ff38', x - 1, y + .5, 3, .5);
        box(g, '#ecf1ff38', x + .5, y - 1, .5, 3);
      }
    }

    const disk = g.createLinearGradient(0, sunY - radius, 0, sunY + radius);
    disk.addColorStop(0, '#fff3de');
    disk.addColorStop(.53, city.moon);
    disk.addColorStop(1, fire);
    for (let y = -radius; y <= radius; y += .5) {
      const half = Math.floor(Math.sqrt(radius * radius - y * y) * 2) / 2;
      if (half <= 0) continue;
      box(g, disk, sunX - half, sunY + y, half * 2 + .5, .5);
      if ((index === 3 || index === 7) && half > 4 && Math.round(y * 2) % 4 === 0) {
        box(g, city.light + '39', sunX - half * .7 + rng() * 6, sunY + y, half * .76, .5);
      } else if (y > radius * .4 && half > 6 && Math.round(y * 2) % 5 === 0) {
        box(g, fire + '44', sunX - half + .5, sunY + y, half * 2 - .5, .5);
      }
    }
    for (let k = 0; k < 18; k++) {
      const y = 145 + k * 5.2;
      const w = 34 + rng() * 310;
      const x = rng() * WIDTH - w * .5;
      box(g, k % 3 === 0 ? city.moon + '1c' : city.sky[0] + '13', x, y, w, k % 4 ? .5 : 1);
    }
  }

  function fillClouds(g, city, index, rng) {
    const { air, fire, cloud } = climates[index];
    for (let i = 0; i < 37; i++) {
      const x = rng() * TILE;
      const y = 23 + rng() * 153;
      const w = 34 + rng() * 180;
      const h = 2 + rng() * cloud * (i % 3 === 0 ? 1 : .48);
      const n = .16 + rng() * .15;
      const dark = city.sky[0] + (i % 5 ? '82' : 'bd');
      const underside = y > 114 ? fire + '46' : air + '26';
      // Complete silhouettes straddling either edge keep the cloud tile seamless.
      for (const lap of [x, x - TILE]) {
        polygon(g, dark, [[lap, y], [lap + w * .11, y - h * .33],
          [lap + w * n, y - h * .48], [lap + w * .42, y - h],
          [lap + w * .63, y - h * .58], [lap + w * .81, y - h * .16], [lap + w, y + h * .22],
          [lap + w * .76, y + h * .63], [lap + w * .3, y + h * .68]]);
        polygon(g, underside, [[lap + w * .12, y + h * .23], [lap + w * .34, y + h * .43],
          [lap + w * .64, y + h * .24], [lap + w * .94, y + h * .21],
          [lap + w * .72, y + h * .54], [lap + w * .35, y + h * .72]]);
        box(g, air + '26', lap + w * .36, y - h * .54, w * .29, .5);
        box(g, city.moon + '1f', lap + w * .25, y + h * .69, w * .41, .5);
      }
    }
  }

  function horizonHaze(g, city, start, end, opacity) {
    const mist = g.createLinearGradient(0, start, 0, end);
    mist.addColorStop(0, city.sky[2] + '00');
    mist.addColorStop(.85, city.sky[2] + opacity);
    mist.addColorStop(1, city.sky[1] + '1a');
    box(g, mist, 0, start, TILE, end - start);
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

  function facadeDetails(g, city, x, y, width, base, masonry) {
    const rng = random(Math.floor(x * 47 + y * 81 + width * 103));
    const wallHeight = base - y;
    const floor = Math.min(20, wallHeight * .31);
    const sill = base - floor;
    const shade = '#111a2b';
    box(g, shade + '7b', x + 2, sill, width - 7, .5);
    box(g, city.moon + '44', x + 2, sill + 1, width - 7, .5);
    box(g, city.moon + '5c', x + 3, y + 3, width - 8, .5);
    if (masonry) {
      for (let yy = y + 6; yy < base - 5; yy += 7) {
        const seam = x + 8 + rng() * (width - 16);
        box(g, city.trim + '66', seam, yy, 5 + rng() * 8, .5);
        box(g, shade + '62', seam + 3, yy + .5, 6, .5);
      }
    } else {
      for (let xx = x + 3; xx < x + width - 5; xx += 12) {
        box(g, shade + '65', xx, y + 4, .5, wallHeight - 6);
        box(g, city.trim + '59', xx + .5, y + 4, .5, wallHeight - 6);
      }
    }
    const ventX = x + Math.floor(width * .18);
    box(g, shade, ventX, base - 8, 8, 5);
    box(g, city.trim + '8a', ventX, base - 8, 8, .5);
    for (let yy = 1; yy < 5; yy += 1.5) box(g, city.trim + '80', ventX + 1, base - 8 + yy, 6, .5);
    if (width > 45 && rng() > .33) {
      const door = x + width * .4;
      polygon(g, '#19202cd4', [[door - 3, base - 17], [door + 11, base - 17],
        [door + 16, base - 12], [door - 8, base - 12]]);
      box(g, city.light + '79', door - 7, base - 12, 21, .5);
      box(g, city.trim, door - 5, base - 11.5, 17, .5);
    }
    for (let index = 0; index < 19; index++) {
      const xx = x + 2 + rng() * (width - 8);
      const yy = y + 3 + rng() * (wallHeight - 5);
      box(g, index % 4 ? city.trim + '45' : shade + '9c', xx, yy, .5 + rng() * 2, .5);
    }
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
    const wall = g.createLinearGradient(x, y, x + width, base);
    wall.addColorStop(0, city.moon + (detail ? '28' : '14'));
    wall.addColorStop(.45, city.trim + '08');
    wall.addColorStop(1, '#06101975');
    box(g, wall, x, y, width, height);

    if (!detail) {
      box(g, city.trim + '42', x + .5, y + 1, width - 1, .5);
      if (height > 37) {
        for (let yy = y + 9; yy < base - 4; yy += 9) {
          for (let xx = x + 5.5; xx < x + width - 5; xx += 6.5) {
            if (rng() > .78) box(g, city.light + '58', xx, yy, 1, 2);
          }
        }
      }
      return;
    }
    const dark = '#111824';
    const masonry = ['fort', 'gothic', 'mansard', 'arcade', 'dome', 'spire'].includes(motif);
    box(g, trim, x, y, width, 1.5);
    box(g, city.moon + '72', x - .5, y - .5, width + 1, .5);
    box(g, '#1119259a', x + width - 5, y + 2, 5, height - 2);
    box(g, city.moon + '25', x + .5, y + 2, .5, height - 2);
    const stride = motif === 'tower' || motif === 'block' ? 10 : 14;
    const slit = motif === 'fort' ? 3 : 7;
    for (let yy = y + 11; yy < base - 11; yy += 13.5) {
      for (let xx = x + 5; xx < x + width - 9; xx += stride) {
        const chance = rng();
        box(g, '#151b24af', xx - 1, yy - 1, 6, slit + 2);
        box(g, '#0f1420', xx, yy, 4, slit);
        if (chance > .66) {
          box(g, city.light + (chance > .9 ? 'dd' : '68'), xx + .5, yy + .5, 3, slit - 1);
          box(g, city.moon + '62', xx + .5, yy + .5, 1, Math.max(.5, slit - 2));
        } else {
          box(g, '#6d839650', xx + .5, yy + .5, 1, slit - 1);
        }
        box(g, '#1e242e', xx + 2, yy + .5, .5, slit - 1);
        box(g, trim + 'ae', xx - 1.5, yy + slit + .5, 7, .5);
        if (masonry && chance < .35) box(g, city.trim + '6f', xx - 1, yy - 2, 6, .5);
      }
      if (masonry) box(g, trim + '51', x + 1.5, yy + 10, width - 6, .5);
    }
    if (masonry) {
      for (let wallY = y + 6; wallY < base - 5; wallY += 6) {
        const px = x + .5 + (Math.floor(wallY / 6) % 2) * 2.5;
        box(g, city.moon + '30', px, wallY, 3.5, .5);
        box(g, dark + '6b', px + 2, wallY + .5, 3.5, .5);
      }
    }
    if (width > 30) {
      const door = x + width * .4;
      box(g, dark, door, base - 14, 11, 14);
      box(g, trim, door - 1, base - 15, 13, 1);
      box(g, city.moon + '48', door - .5, base - 13, .5, 11);
      box(g, '#75889462', door + 1.5, base - 11, 2, 9);
      box(g, city.light + '91', door + 8, base - 7, 1, .5);
    }
    facadeDetails(g, city, x, y, width, base, masonry);
  }

  function signatureLandmark(g, index, city, x, y) {
    const c = city.trim;
    const bright = city.light;
    const edge = city.moon + '9c';
    const recess = '#10182652';
    switch (index) {
      case 0:
        box(g, c, x - 31, y - 100, 62, 100);
        box(g, c, x - 20, y - 132, 40, 35);
        box(g, c, x - 11, y - 145, 22, 16);
        box(g, c, x - 6, y - 154, 12, 12);
        box(g, c, x - 1, y - 186, 3, 35);
        box(g, city.light, x - 1, y - 187, 3, 2);
        box(g, recess, x + 17, y - 130, 3, 30);
        box(g, recess, x + 21, y - 100, 10, 100);
        box(g, edge, x - 31, y - 100, .5, 95);
        box(g, edge, x - 20, y - 132, .5, 32);
        for (let col = -23; col <= 19; col += 7) {
          for (let yy = y - 98; yy < y - 16; yy += 7) {
            box(g, '#10192558', x + col, yy, 3.5, 4);
            if ((col + yy) % 4 === 0) box(g, city.light + '58', x + col + .5, yy + .5, 2, 1);
          }
        }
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
        for (let row = 0; row < 7; row++) {
          const yy = y - 40 + row * 5.5;
          for (let xx = x - 72 + (row % 2) * 6; xx < x + 75; xx += 12) {
            if (Math.abs(xx - x) < 24 && row >= 2) continue;
            box(g, edge, xx, yy, 9.5, .5);
            box(g, recess, xx - 1, yy + 1, .5, 3.5);
          }
        }
        box(g, edge, x - 60.5, y - 84, .5, 27);
        box(g, edge, x + 40.5, y - 77, .5, 17);
        break;
      case 2:
        box(g, c, x - 55, y - 57, 110, 57);
        spire(g, c, x, y - 24, 126, 28);
        for (const [offset, height] of [[-43, 86], [-28, 110], [-14, 100], [18, 92], [35, 108], [48, 77]]) {
          spire(g, c, x + offset, y - 34, height, 17);
          box(g, bright + '89', x + offset - 1, y - height - 22, 3, 19);
        }
        box(g, '#222334', x - 13, y - 36, 26, 36);
        for (const [offset, height] of [[-43, 86], [-28, 110], [-14, 100], [18, 92], [35, 108], [48, 77]]) {
          const base = y - 34;
          polygon(g, edge, [[x + offset - 6, base], [x + offset, base - height + 12], [x + offset - 4.5, base]]);
          for (let yy = base - height + 29; yy < base - 2; yy += 11) box(g, recess, x + offset - 1.5, yy, 3, 4);
        }
        box(g, edge, x - 55, y - 51, 108, .5);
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
        box(g, edge, x + 38.5, y - 119, .5, 114);
        box(g, recess, x + 59, y - 100, 6, 100);
        box(g, '#fff0d4a0', x + 45, y - 114, 13, .5);
        for (let yy = y - 94; yy < y - 22; yy += 12) box(g, bright, x + 49, yy, 4, 8);
        for (let xx = x - 67; xx < x + 33; xx += 10) {
          box(g, recess, xx, y - 39, 3, 16);
          box(g, edge, xx - 1, y - 40, 4.5, .5);
        }
        break;
      case 5:
        polygon(g, c, [[x - 58, y], [x - 32, y - 53], [x - 13, y - 109], [x - 4, y - 158], [x + 4, y - 158], [x + 13, y - 109], [x + 32, y - 53], [x + 58, y], [x + 36, y], [x + 22, y - 34], [x, y - 49], [x - 22, y - 34], [x - 36, y]]);
        box(g, c, x - 1, y - 178, 3, 24);
        for (const [offset, width] of [[119, 31], [88, 52], [53, 89]]) box(g, c, x - width / 2, y - offset, width, 5);
        for (let depth = 46; depth <= 146; depth += 9) {
          const t = (158 - depth) / 158;
          const half = 4 + t * t * 43;
          const yy = y - depth;
          polygon(g, edge, [[x - half, yy], [x + half, yy + 8], [x + half, yy + 8.5], [x - half, yy + .5]]);
          polygon(g, edge, [[x + half, yy], [x - half, yy + 8], [x - half, yy + 8.5], [x + half, yy + .5]]);
        }
        box(g, edge, x - 23, y - 53, 46, .5);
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
        for (let yy = y - 51; yy < y - 16; yy += 5.5) {
          box(g, edge, x - 50 + (yy % 2) * 2, yy, 96, .5);
        }
        box(g, edge, x - 39, y - 113, .5, 51);
        box(g, recess, x - 24, y - 112, 6, 47);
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
        dome(g, recess, x, y - 50, 24, 20);
        dome(g, edge, x, y - 52, 16, 13);
        box(g, recess, x - 7, y - 57, 14, 5);
        for (let xx = x - 78; xx < x + 81; xx += 21) {
          spire(g, edge, xx, y - 19, 19, 10);
          box(g, recess, xx - 3, y - 31, 6, 13);
        }
        break;
      case 9:
        box(g, c, x - 77, y - 57, 154, 57);
        box(g, c, x - 42, y - 83, 84, 36);
        dome(g, c, x, y - 82, 88, 41);
        box(g, c, x - 1, y - 132, 3, 13);
        dome(g, c, x - 57, y - 56, 45, 28);
        dome(g, c, x + 57, y - 56, 45, 28);
        for (const offset of [-114, -99, -83, 84, 100, 115]) {
          const yTop = y - 121 - Math.abs(offset) % 18;
          box(g, c, x + offset - 3, yTop, 7, y - yTop);
          box(g, c, x + offset - 5, yTop + 18, 11, 3);
          spire(g, c, x + offset, yTop + 1, 18, 10);
        }
        for (let px = x - 31; px < x + 35; px += 12) box(g, bright, px, y - 78, 4, 6);
        for (let fold = -3; fold <= 3; fold++) {
          const span = fold * 11;
          polygon(g, fold < 0 ? edge : recess, [[x + span, y - 84], [x + span * .55, y - 110], [x, y - 123], [x + span * .64 + 1, y - 109], [x + span + 1, y - 84]]);
        }
        box(g, edge, x - 42, y - 83, 84, .5);
        for (let xx = x - 63; xx <= x + 65; xx += 16) {
          dome(g, recess, xx, y - 27, 8, 8);
          box(g, recess, xx - 4, y - 27, 8, 12);
          box(g, city.light + '56', xx - 2, y - 29, 4, 11);
        }
        break;
    }
  }

  function landmarkInk(g, city) {
    const wall = city.trim;
    const dark = city.middle;
    const shade = '#172333';
    const light = city.moon;
    const edge = light + 'b4';
    const rect = (x, y, w, h, color = wall) => box(g, color, x, y, w, h);
    const poly = (points, color = wall) => polygon(g, color, points);
    const cap = (x, y, w, h, color = dark) => dome(g, color, x, y, w, h);
    const peak = (x, y, h, w, color = dark) => spire(g, color, x, y, h, w);
    const line = (x1, y1, x2, y2, color = edge, width = 1) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    };
    const oval = (x, y, rx, ry, color, width = 0) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      if (width) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.stroke();
      } else {
        g.fillStyle = color;
        g.fill();
      }
    };
    const arch = (x, y, w, h, color = shade) => {
      const curve = Math.min(w * .47, h * .54);
      cap(x, y - h + curve, w, curve, color);
      rect(x - w / 2, y - h + curve, w, h - curve, color);
    };
    const facade = (x, y, w, h, bays, floors, color = wall) => {
      rect(x, y, w, h, color);
      rect(x + w - 5, y + 4, 5, h - 4, '#18223169');
      rect(x - 1, y, w + 2, 2, edge);
      const bay = w / bays;
      const floor = h / floors;
      for (let row = 0; row < floors; row++) {
        const sill = y + (row + .78) * floor;
        for (let col = 0; col < bays; col++) {
          const center = x + (col + .5) * bay;
          const ww = Math.min(12, bay * .45);
          arch(center, sill, ww, floor * .52);
          rect(center - ww * .4, sill - floor * .35, ww * .23, floor * .34, (col + row * 2) % 4 === 1 ? city.light : '#899aa85e');
          rect(center - ww * .57, sill, ww * 1.14, 1, edge);
        }
        rect(x + 2, y + (1 + row) * floor - 1, w - 7, .5, light + '55');
      }
    };
    return { wall, dark, shade, light, edge, rect, poly, cap, peak, line, oval, arch, facade };
  }

  function drawingLandmark(g, city, spec) {
    const [, type, a, b, d, style] = spec;
    const { wall, dark, shade, light, edge, rect, poly, cap, peak, line, oval, arch, facade } = landmarkInk(g, city);

    switch (type) {
      case 'liberty': {
        const copper = '#79a49c';
        poly([[-113, 0], [-83, -16], [68, -16], [108, 0]], dark);
        facade(-25, -56, 50, 49, 3, 2, '#776f68');
        rect(-29, -59, 58, 4, edge);
        rect(-16, -69, 32, 11, '#8e8171');
        poly([[-16, -69], [-11, -89], [-13, -110], [-8, -122], [-23, -153], [-25, -173], [-17, -175], [-15, -152], [0, -132],
          [10, -129], [18, -121], [14, -104], [18, -75], [23, -69]], copper);
        rect(-25, -179, 11, 6, '#be9c68');
        poly([[-24, -180], [-26, -189], [-19, -197], [-17, -188], [-14, -185], [-16, -179]], '#ffca76');
        oval(4, -137, 8, 10, copper);
        for (let i = 0; i < 7; i++) {
          const theta = Math.PI + i * Math.PI / 6;
          line(4 + Math.cos(theta) * 6, -138 + Math.sin(theta) * 5, 4 + Math.cos(theta) * 15, -138 + Math.sin(theta) * 14, '#9eb6a0', 2);
        }
        poly([[15, -125], [25, -122], [22, -101], [12, -105]], '#537c75');
        for (const x of [-10, -4, 2, 9]) line(x / 2, -105, x, -72, '#cce0b88e');
        break;
      }
      case 'hall': {
        const w = a;
        const h = b;
        const top = -h * .72;
        const columnsOnly = style === 'columns' || style === 'quadriga';
        if (!columnsOnly) facade(-w / 2, top, w, -top, d, style === 'market' ? 2 : 3, style === 'mill' || style === 'warehouse' ? '#87625d' : wall);
        rect(-w / 2 - 3, top - 4, w + 6, 5, edge);
        if (style === 'pediment' || style === 'station' || style === 'market' || style === 'pharo') {
          const half = style === 'market' ? w / 2 : w * .32;
          poly([[-half - 4, top], [0, -h], [half + 4, top]], dark);
          line(-half - 4, top, 0, -h, edge, 2);
          line(0, -h, half + 4, top, edge, 2);
          if (style === 'market') {
            oval(0, top - (h + top) * .36, 8, 5, light);
            for (let i = -3; i <= 3; i++) poly([[i * 22 - 11, -32], [i * 22 + 10, -32], [i * 22 + 15, -24], [i * 22 - 14, -24]], i % 2 ? '#915e48' : '#aa926b');
          } else {
            for (let x = -half + 8; x < half; x += (half * 2 - 12) / 5) rect(x, top + 1, 4, -top - 12, edge);
            for (let step = 0; step < 3; step++) rect(-half - step * 6, -11 + step * 3, half * 2 + step * 12, 2, light + '75');
          }
        } else if (columnsOnly) {
          rect(-w / 2 - 7, top - 10, w + 14, 13, dark);
          rect(-w / 2 - 5, top - 8, w + 10, 2, edge);
          rect(-w / 2 - 5, -8, w + 10, 8, dark);
          for (let i = 0; i < d; i++) {
            const x = -w / 2 + i * w / (d - 1);
            rect(x - 4, top + 3, 8, -top - 9);
            rect(x - 4, top + 3, 2, -top - 9, edge);
            rect(x - 6, top + 2, 12, 4);
          }
          if (style === 'quadriga') {
            rect(-24, top - 18, 48, 9, dark);
            for (const x of [-16, -6, 5, 15]) {
              poly([[x - 3, top - 18], [x - 4, top - 25], [x, top - 28], [x + 4, top - 23], [x + 2, top - 17]], '#a6ae83');
            }
            line(0, top - 24, 0, top - 36, edge, 2);
            oval(0, top - 36, 3, 3, edge, 1);
          }
        } else if (style === 'clock' || style === 'mill') {
          const center = style === 'mill' ? w * .29 : 0;
          facade(center - 15, -h, 30, h, 2, 4, style === 'mill' ? '#816567' : '#9a686c');
          peak(center, -h + 1, 14, 32);
          oval(center, -h + 13, 7, 7, light);
          line(center, -h + 9, center, -h + 13, shade);
          line(center, -h + 13, center + 4, -h + 12, shade);
        } else if (style === 'glass' || style === 'canopy') {
          const breadth = w / 2 + 5;
          poly([[-breadth, top - 6], [-w * .33, -h], [-w * .12, top - 9], [w * .23, -h * .94], [breadth, top - 8], [w / 2, top + 8], [-w / 2, top + 8]], style === 'glass' ? '#678c9e' : '#c89964');
          for (let x = -w / 2; x < w / 2; x += 8) line(x, top + 5, x + 5, top - 9, edge);
        } else if (style === 'gables') {
          for (const x of [-w * .35, 0, w * .35]) {
            poly([[x - 21, top], [x, -h], [x + 21, top]], dark);
            rect(x - 2, -h + 11, 4, 11, edge);
          }
          for (const x of [-w * .44, -w * .18, w * .18, w * .44]) rect(x, -h + 7, 7, 26, '#79544c');
        } else if (style === 'rail' || style === 'warehouse') {
          for (let x = -w / 2 + 1; x < w / 2 - 22; x += 27) {
            poly([[x, top], [x + 19, -h], [x + 24, top]], dark);
            rect(x + 8, top - 8, 10, 3, edge);
          }
        } else {
          rect(-w / 2 - 4, top - 5, w + 8, 4, dark);
          const stride = w / d;
          for (let i = 0; i < d; i++) {
            const x = (i + .5) * stride - w / 2;
            arch(x, -1, stride * .71, -top * .37);
            rect(x - stride * .36 - 3, top * .37, 3, -top * .36, edge);
          }
          if (style === 'loggia') {
            rect(-w / 2, top, w, -top * .45, '#a99591');
            for (let i = 0; i < 8; i++) rect(-w / 2 + i * w / 8, top, w / 16, -top * .45, '#686471');
          }
        }
        break;
      }
      case 'row': {
        const palettes = {
          iron: ['#826c6d', '#857872'], signs: ['#855a55', '#937568', '#647d7b'], brick: ['#946859', '#7b564e'],
          dragons: ['#8a7365', '#a0826a', '#8a7365'], mansard: ['#8e5e56', '#a57468'], awnings: ['#9e7a65', '#927465'],
          balat: ['#a6595b', '#a47c51', '#657e86', '#758765', '#907183'],
        };
        const colors = palettes[b];
        for (let i = 0; i < a; i++) {
          const width = Math.min(57, 204 / a);
          const x = (i - a / 2) * width;
          const h = b === 'dragons' ? 95 + (i % 2) * 16 : 54 + (i * 19) % 47;
          facade(x, -h, width - 2, h, 3, 4, colors[i % colors.length]);
          if (b === 'mansard' || b === 'balat') {
            poly([[x, -h], [x + width * .23, -h - 17], [x + width * .76, -h - 17], [x + width, -h]], dark);
            arch(x + width / 2, -h, 8, 13, colors[i % colors.length]);
          }
          if (b === 'signs' || b === 'awnings') {
            const accent = i % 2 ? '#b7654d' : '#669b86';
            poly([[x, -20], [x + width - 2, -20], [x + width + 1, -12], [x - 3, -12]], accent);
            if (b === 'signs') {
              rect(x + width - 6, -h + 6, 6, 27, accent);
              for (let yy = -h + 9; yy < -h + 30; yy += 6) rect(x + width - 5, yy, 4, 2, light);
              oval(x + width / 2, -20, 3, 3, '#ec926b');
            }
          }
          if (b === 'iron') {
            for (let col = 0; col <= 3; col++) rect(x + col * (width - 3) / 3, -h + 5, 1.5, h - 5, edge);
          }
          if (b === 'brick') {
            for (let level = -h + 18; level < -12; level += 17) {
              rect(x + 2, level, width - 6, 3, shade);
              line(x + width - 5, level + 1, x + width / 2, level + 17, '#353340', 1.5);
            }
          }
        }
        if (b === 'dragons') {
          for (const x of [-42, 42]) {
            const facing = Math.sign(x);
            poly([[x - 8, -92], [x, -109], [x + facing * 13, -117], [x + facing * 9, -107], [x + facing * 19, -108],
              [x + facing * 19, -105], [x + facing * 10, -101], [x + facing * 7, -92]], '#55575c');
          }
        }
        break;
      }
      case 'bridge': {
        const start = -b / 2;
        const span = b / a;
        const water = style !== 'aqueduct';
        if (water) rect(-142, -11, 284, 11, '#497380');
        rect(start - 4, -d, b + 8, d - (water ? 8 : 0), style === 'iron' ? '#64776e' : wall);
        rect(start - 7, -d - 3, b + 14, 3, edge);
        for (let i = 0; i < a; i++) {
          const center = start + (i + .5) * span;
          const h = d * (style === 'aqueduct' ? .92 : .78);
          arch(center, water ? -8 : 0, span * .79 + 3, h + 2, edge);
          arch(center, water ? -8 : 0, span * .79, h, water ? '#3d5d69' : shade);
        }
        if (style === 'iron') {
          for (let x = start; x < -start; x += 7) line(x, -d - 9, x, -d - 3, edge);
          line(start, -d - 9, -start, -d - 9, edge);
        }
        if (water) {
          for (let x = -129; x < 128; x += 24) rect(x, -5 - (x % 3), 15, .5, '#a9bec087');
        }
        break;
      }
      case 'suspension': {
        const masonry = a !== 'steel';
        const top = a === 'bascule' ? -111 : a === 'oberbaum' ? -108 : -127;
        const deck = -35;
        const spacing = a === 'bascule' ? 58 : 66;
        const tower = a === 'steel' ? 15 : 23;
        rect(-143, -12, 286, 12, '#587580');
        rect(-144, deck, 288, 6, dark);
        rect(-144, deck - 2, 288, 2, edge);
        for (const x of [-spacing, spacing]) {
          rect(x - tower / 2, top, tower, -top, a === 'oberbaum' ? '#9a6266' : wall);
          if (masonry) {
            arch(x, deck, tower * .63, -deck + 11);
            line(x - tower / 2, top, x - tower / 2, deck, edge, 1.5);
            if (a === 'bascule' || a === 'oberbaum') {
              peak(x, top + 1, 26, tower + 5);
              for (const side of [-1, 1]) peak(x + side * tower * .49, top + 2, 13, 5, edge);
              arch(x, top + 27, 8, 13);
            } else {
              arch(x, deck - 6, tower * .43, 58, edge);
              arch(x, deck - 6, tower * .33, 54);
            }
          } else {
            for (let y = top + 5; y < deck; y += 14) {
              line(x - 7, y, x + 7, y + 10, edge);
              line(x + 7, y, x - 7, y + 10, edge);
            }
          }
        }
        if (a === 'bascule') {
          rect(-spacing, -87, spacing * 2, 5, edge);
          rect(-spacing, -79, spacing * 2, 3, wall);
          for (let x = -spacing; x < spacing; x += 8) line(x, -86, x + 8, -78);
          for (const side of [-1, 1]) line(side * spacing, deck, side * 6, -65, edge, 3);
        } else if (a === 'oberbaum') {
          for (let x = -125; x < 133; x += 26) arch(x, -12, 20, 16, '#6d8392');
          rect(-141, deck + 3, 282, 2, '#ad7174');
        } else {
          for (let x = -146; x < 146; x += 8) {
            const sag = xx => Math.abs(xx) <= spacing ? deck - 9 + (top - deck + 9) * (xx / spacing) ** 2 : top + (Math.abs(xx) - spacing) * .89;
            line(x, sag(x), x + 8, sag(x + 8), edge, 1.3);
            if (x % 16 === -2 || x % 16 === 14) line(x, sag(x), x, deck, light + '88', .75);
          }
        }
        for (let x = -135; x < 136; x += 23) rect(x, -7, 13, .5, '#c2d5cb9a');
        break;
      }
      case 'church': {
        const w = a;
        const h = b;
        const pointed = d !== 'twin';
        facade(-w / 2, -h * .45, w, h * .45, 5, 2);
        for (const side of [-1, 1]) {
          const x = side * w * .34;
          facade(x - 16, -h * .79, 32, h * .79, 2, 4);
          if (pointed) peak(x, -h * .75, h * (d === 'spire' ? .26 : .16), 31);
          else {
            rect(x - 17, -h * .81, 34, 3, edge);
            for (const end of [-1, 1]) rect(x + end * 14 - 1, -h * .84, 3, 5, edge);
          }
        }
        poly([[-w * .29, -h * .45], [0, -h * .61], [w * .29, -h * .45]], wall);
        if (d === 'spire') peak(0, -h * .52, h * .5, 20);
        oval(0, -h * .37, 14, 14, shade);
        oval(0, -h * .37, 11, 11, edge, 1.5);
        for (let ray = 0; ray < 8; ray++) line(0, -h * .37, Math.cos(ray * Math.PI / 4) * 11, -h * .37 + Math.sin(ray * Math.PI / 4) * 11);
        for (const x of [-w * .29, 0, w * .29]) {
          arch(x, 0, 19, 28, edge);
          arch(x, 0, 15, 25);
        }
        break;
      }
      case 'dome':
        domedLandmark(g, city, a, b, d);
        break;
      case 'fort':
        fortLandmark(g, city, a, b, d);
        break;
      case 'tower':
        towerLandmark(g, city, a);
        break;
      case 'water':
        waterfrontLandmark(g, city, a);
        break;
      case 'gate': {
        const w = a;
        const h = b;
        const classical = d === 'triumph' || d === 'peace';
        facade(-w / 2, -h, w, h, 5, 4, classical ? '#a38b7d' : wall);
        for (const inset of [0, 6, 13]) arch(0, 0, w * .52 - inset, h * .71 - inset, [edge, wall, shade][inset === 0 ? 0 : inset === 6 ? 1 : 2]);
        for (const side of [-1, 1]) {
          const x = side * w * .36;
          rect(x - 6, -h + 12, 12, h - 12, edge);
          rect(x - 4, -h + 15, 9, h - 17);
          if (classical) rect(x - 9, -h * .39, 18, 17, '#887569');
        }
        rect(-w / 2 - 6, -h + 10, w + 12, 5, dark);
        rect(-w / 2 - 3, -h - 2, w + 6, 2, edge);
        if (d === 'peace') {
          rect(-21, -h - 8, 42, 8, dark);
          for (const x of [-17, -7, 7, 17]) peak(x, -h - 7, 8, 5, '#9caa85');
        }
        if (d === 'horseshoe') {
          for (let y = -h + 21; y < -12; y += 8) {
            rect(-w / 2 + 1, y, w * .17, 1, edge);
            rect(w * .33, y, w * .16, 1, edge);
          }
          poly([[-38, 0], [-33, -24], [-25, -29], [-18, -22], [-19, 0]], '#9c766a');
          poly([[38, 0], [33, -24], [25, -29], [18, -22], [19, 0]], '#9c766a');
        }
        if (d === 'gallery') {
          cap(0, -h + 3, w * .64, 18, '#7b8592');
          for (const x of [-43, -30, -15, 0, 15, 30, 43]) line(x, -h + 3, x * .49, -h - 12);
          for (const x of [-w * .39, w * .39]) {
            cap(x, -h + 1, 23, 18);
            rect(x - 1, -h - 22, 2, 8, edge);
          }
        }
        break;
      }
      case 'park': {
        const turquoise = '#75a9a0';
        for (const [x, height, color] of [[-60, 86, '#a07268'], [65, 69, '#a58577']]) {
          facade(x - 29, -height + 23, 58, height - 23, 3, 3, color);
          cap(x, -height + 24, 63, 24, turquoise);
          for (let i = -19; i <= 19; i += 5) rect(x + i, -height + 19 + i * i * .013, 3, 2, i % 3 ? light : '#b97666');
        }
        facade(-69, -126, 16, 48, 1, 3, '#7c9795');
        oval(-61, -127, 10, 6, '#82aaa8');
        line(-61, -143, -61, -127, edge, 2);
        line(-67, -139, -55, -139, edge, 2);
        for (let i = 0; i < 8; i++) rect(-36 + i * 2, -2 - i * 4, 72 - i * 4, 2, i % 2 ? light : turquoise);
        break;
      }
      case 'wheel': {
        const h = 88;
        const r = 71;
        oval(0, -h, r, r, edge, 2.5);
        oval(0, -h, r - 4, r - 4, wall, 2);
        for (let i = 0; i < 24; i++) {
          const angle = i * Math.PI / 12;
          const x = Math.cos(angle) * r;
          const y = Math.sin(angle) * r - h;
          line(0, -h, x, y, light + '78', .75);
          oval(x, y, 4, 2.5, edge);
        }
        for (const side of [-1, 1]) line(side * 28, -1, 0, -h, '#7898a2', 4);
        oval(0, -h, 6, 6, wall);
        break;
      }
      case 'mill': {
        facade(-77, -63, 154, 63, 7, 2, '#a05852');
        const red = '#d47666';
        poly([[-28, -57], [-19, -115], [19, -115], [28, -57]], '#994843');
        cap(0, -115, 43, 24, '#983e49');
        for (let i = 0; i < 4; i++) {
          const angle = .62 + i * Math.PI / 2;
          const x = Math.cos(angle);
          const y = Math.sin(angle);
          line(0, -102, x * 64, -102 + y * 64, red, 2.5);
          for (let j = 14; j <= 62; j += 6) {
            const dx = x * j;
            const dy = -102 + y * j;
            line(dx, dy, dx - y * 10, dy + x * 10, red);
          }
          line(x * 13 - y * 10, -102 + y * 13 + x * 10, x * 64 - y * 10, -102 + y * 64 + x * 10, red, 1.5);
        }
        rect(-42, -55, 84, 4, '#ff997c');
        oval(0, -102, 4, 4, light);
        break;
      }
      case 'works': {
        for (const [x, width, h] of [[-43, 113, 93], [58, 78, 71]]) {
          rect(x - width / 2, -h * .61, width, h * .61, '#7c6c6d');
          oval(x, -h * .61, width / 2, 10, '#907f74');
          for (let i = 0; i < 9; i++) {
            const post = x - width / 2 + width * i / 8;
            line(post, 0, post, -h, edge, 1.5);
            if (i < 8) line(post, -h + 1, post + width / 8, -h * .57, '#b8a790', 1);
          }
          oval(x, -h, width / 2, 8, edge, 1.5);
          oval(x, -h * .77, width / 2, 8, light + '83', 1.5);
        }
        break;
      }
    }
  }

  function domedLandmark(g, city, width, height, style) {
    const { wall, dark, shade, light, edge, rect, poly, cap, peak, line, oval, arch, facade } = landmarkInk(g, city);
    const mosque = ['suleymaniye', 'fatih', 'yeni', 'zeyrek'].includes(style);
    const striped = style === 'stripes';
    const flank = ['berlin', 'sacre', 'palace', 'square', 'stripes', 'yeni'].includes(style);
    const mainWidth = width * (style === 'berlin' || style === 'reichstag' ? .42 : .34);
    const color = striped ? '#a99988' : mosque ? '#92796b' : wall;
    const roof = ['berlin', 'reichstag', 'cathedral'].includes(style) ? '#71868b' : mosque ? '#776b67' : dark;
    facade(-width / 2, -height * .42, width, height * .42, 9, 2, color);
    const mainBase = -height * .63;
    if (style === 'square') {
      const half = mainWidth * .54;
      facade(-half, mainBase, half * 2, -mainBase, 5, 3, wall);
      poly([[-half - 3, mainBase], [0, -height * .8], [half + 3, mainBase]], dark);
      line(-half - 3, mainBase, 0, -height * .8);
      line(0, -height * .8, half + 3, mainBase);
      for (let i = -3; i <= 3; i++) rect(i * half / 3 - 1.5, mainBase, 3, -mainBase, edge);
    } else {
      facade(-mainWidth / 2, mainBase, mainWidth, height * .36, 5, 2, color);
      cap(0, mainBase, mainWidth * 1.16, height * .31, roof);
      rect(-mainWidth * .6, mainBase, mainWidth * 1.2, 1.5, edge);
      for (let i = -4; i <= 4; i++) {
        const x = i * mainWidth / 8.5;
        line(x, mainBase - 1, x * .29, -height * .917, light + '61', .6);
      }
    }
    if (style === 'reichstag') {
      oval(0, mainBase - height * .15, mainWidth * .21, height * .12, '#a0aeb295', 1);
      for (let yy = mainBase - height * .27; yy < mainBase; yy += 4) rect(-mainWidth * .31, yy, mainWidth * .62, .5, edge);
      for (const x of [-width * .37, width * .37]) rect(x - 9, -height * .61, 18, height * .18, dark);
    } else if (style !== 'square') {
      rect(-1, -height, 2, 11, edge);
      if (mosque) oval(1, -height - 1, 3.5, 3.5, edge, 1);
      else rect(-3, -height, 6, 2, edge);
    }
    if (flank || style === 'fatih') {
      for (const side of [-1, 1]) {
        const x = side * width * .34;
        const h = height * (style === 'square' ? .64 : style === 'sacre' ? .68 : .53);
        facade(x - 12, -h, 24, h, 2, 3, color);
        cap(x, -h + 1, 28, height * (style === 'sacre' ? .27 : .19), roof);
        rect(x - 1, -h - height * .19, 2, 7, edge);
      }
    }
    if (mosque) {
      const minarets = style === 'suleymaniye' ? [-.52, -.41, .40, .52] : style === 'zeyrek' ? [.51] : [-.48, .48];
      for (const [i, offset] of minarets.entries()) {
        const x = offset * width;
        const top = -height * (.81 + (i % 2) * .055);
        rect(x - 2.5, top, 5, -top, color);
        line(x - 2, top, x - 2, 0, edge, .8);
        peak(x, top, 17, 8, dark);
        for (let balcony = 0; balcony < (style === 'suleymaniye' ? 3 : 2); balcony++) rect(x - 4.5, top + 8 + balcony * 14, 9, 2, edge);
      }
    }
    if (style === 'pantheon' || style === 'cathedral' || style === 'sacre') {
      const half = width * .29;
      poly([[-half, -height * .39], [0, -height * .52], [half, -height * .39]], color);
      line(-half, -height * .39, 0, -height * .52);
      line(0, -height * .52, half, -height * .39);
      for (let i = -3; i <= 3; i++) rect(i * half / 3 - 1.5, -height * .37, 3, height * .36, edge);
    }
    if (style === 'palace' || style === 'sacre') {
      for (let step = 0; step < 5; step++) {
        const w = 55 + step * 12;
        rect(-w / 2, -17 + step * 3, w, 2, edge);
      }
    }
    if (style === 'courtyard' || style === 'zeyrek') {
      for (let x = -width * .45; x <= width * .46; x += width / 10) arch(x, -1, 12, 19, shade);
      if (style === 'zeyrek') cap(width * .29, mainBase + 12, mainWidth * .7, height * .21, roof);
    }
    if (striped) {
      for (let yy = -height * .54; yy < 0; yy += 5.5) rect(-width / 2, yy, width, 2.2, '#647080ac');
      for (const x of [-width * .36, 0, width * .36]) arch(x, 0, 17, 35, shade);
    }
  }

  function fortLandmark(g, city, width, height, style) {
    const { wall, dark, shade, light, edge, rect, poly, cap, line, arch, facade } = landmarkInk(g, city);
    const keep = style === 'keep';
    const radial = style === 'star' || style === 'hill';
    const coast = style === 'coast' || style === 'harbor';
    const center = style === 'sforza' ? 0 : style === 'harbor' ? 35 : -width * .25;
    const color = style === 'sforza' || style === 'courtyard' ? '#85645c' : wall;
    const top = -height * (keep ? .8 : .58);
    if (coast) {
      poly([[-144, 0], [-131, -6], [-84, -5], [-64, -16], [68, -14], [129, 0]], '#4c7480');
    }
    if (radial) {
      poly([[-width * .64, 0], [-width * .47, -height * .56], [width * .19, -height * .68], [width * .56, -height * .30], [width * .64, 0]], dark);
    }
    poly([[-width / 2 - 7, 0], [-width / 2, top], [width / 2, top], [width / 2 + 11, 0]], color);
    for (let x = -width / 2 + 2; x < width / 2 - 5; x += 9) rect(x, top - 4, 5, 5, color);
    for (let y = top + 6; y < -4; y += 6) {
      const shift = Math.round(y / 6) % 2 * 4;
      for (let x = -width / 2 + 3 + shift; x < width / 2 - 4; x += 12) rect(x, y, 8, .5, light + '66');
    }
    const towers = keep ? [-width * .42, width * .42] : style === 'theodosian' ? [-width * .44, -width * .18, width * .18, width * .43]
      : style === 'sforza' ? [-width * .47, 0, width * .47] : [center, width * .34];
    for (const [i, x] of towers.entries()) {
      const h = height * (i === 0 || keep || (style === 'sforza' && x === 0) ? 1 : .79);
      const w = keep ? 17 : style === 'sforza' && x === 0 ? 29 : style === 'harbor' ? 27 : 21;
      facade(x - w / 2, -h, w, h, 2, 4, color);
      rect(x - w / 2 - 3, -h - 3, w + 6, 6, color);
      for (let dx = -w / 2 - 2; dx < w / 2 + 1; dx += 7) rect(x + dx, -h - 8, 4, 8, color);
      rect(x - w / 2 - 3, -h, w + 6, 1, edge);
      if (keep || style === 'sforza' && x === 0) {
        cap(x, -h - 8, w, 13);
        line(x, -h - 22, x, -h - 18);
      }
    }
    if (style === 'courtyard') {
      for (let x = -60; x <= 60; x += 19) arch(x, 0, 13, 30, shade);
    } else {
      arch(style === 'sforza' ? 0 : width * .04, 0, keep ? 18 : 24, 24, shade);
    }
    if (radial) line(-width * .46, -height * .24, width * .52, -height * .29, edge);
    if (coast) {
      for (const [x, y, w] of [[-140, -3, 32], [-117, -8, 23], [104, -5, 37]]) rect(x, y, w, 1, '#b7c9c98b');
    }
  }

  function towerLandmark(g, city, style) {
    const { wall, dark, shade, light, edge, rect, poly, cap, peak, line, oval, arch, facade } = landmarkInk(g, city);
    switch (style) {
      case 'chrysler': {
        facade(-34, -112, 68, 112, 5, 12, '#7a7c89');
        facade(-26, -136, 52, 33, 5, 3, '#748493');
        for (let i = 0; i < 5; i++) {
          const w = 51 - i * 9;
          const y = -133 - i * 8;
          cap(0, y + 4, w, 14, i % 2 ? '#768c9b' : '#9da7a9');
          for (let j = -2; j <= 2; j++) poly([[j * w / 6 - 2, y + 1], [j * w / 6, y - 4], [j * w / 6 + 2, y + 1]], shade);
        }
        line(0, -166, 0, -199, edge, 2);
        break;
      }
      case 'sail':
        poly([[-42, 0], [-42, -151], [-24, -152], [0, -144], [22, -125], [41, -96], [53, -59], [56, -24], [67, 0]], '#7496a7');
        poly([[-42, -151], [-34, -152], [-34, 0], [-42, 0]], '#536c88');
        for (let y = -146; y < -4; y += 5) line(-41, y, Math.min(54, 2 + (y + 140) * .64), y, '#a7c1bd8f', 1);
        for (let x = -28; x < 42; x += 7) line(x, -98 + Math.max(0, x) * .6, x, 0, '#40597770', .8);
        rect(-79, -8, 173, 8, dark);
        break;
      case 'glories': {
        const glass = '#6f8eab';
        oval(0, -113, 35, 55, glass);
        rect(-35, -112, 70, 112, glass);
        for (let y = -158; y < 0; y += 5) {
          const half = y > -109 ? 34 : 34 * Math.sqrt(1 - ((y + 112) / 55) ** 2);
          for (let x = -half + 1; x < half - 2; x += 6) rect(x, y, 4, 2.5, (Math.round(x + y) % 4) ? '#a780a0' : light);
        }
        break;
      }
      case 'fernsehturm':
        poly([[-9, 0], [-3, -125], [3, -125], [9, 0]], wall);
        oval(0, -133, 24, 23, '#8b9091');
        oval(0, -134, 20, 6, '#bac4b7', 1.5);
        for (let x = -18; x < 19; x += 6) line(x, -128, x * .81, -116, light + '89', 1);
        rect(-1.5, -200, 3, 44, '#8f767b');
        for (let y = -196; y < -156; y += 7) rect(-1.5, y, 3, 2, edge);
        rect(-1, -201, 2, 2, '#f08073');
        break;
      case 'rotunda':
        for (let i = 0; i < 16; i++) rect(-33 + 4 * i, -140, 4, 140, i < 4 ? '#88716f' : i < 11 ? '#a09081' : '#6a6371');
        oval(-1, -140, 32, 7, '#887a81');
        for (let y = -132; y < -5; y += 6) {
          rect(-33, y, 64, 2, shade);
          rect(-33, y + 2, 64, .5, edge);
        }
        rect(-33, -134, 64, 2.5, edge);
        break;
      case 'galata':
        facade(-25, -111, 50, 111, 4, 6, '#907c6a');
        rect(-30, -111, 60, 12, '#6d6f70');
        rect(-31, -112, 62, 2, edge);
        peak(0, -111, 50, 62, '#536375');
        for (let x = -24; x < 24; x += 8) arch(x, -101, 5, 9, light);
        line(0, -169, 0, -158, edge);
        break;
      case 'clock':
        poly([[-17, 0], [-12, -114], [12, -114], [17, 0]], '#778887');
        peak(0, -117, 18, 30, '#567476');
        rect(-16, -117, 32, 28, '#567476');
        rect(-18, -118, 36, 2, edge);
        oval(0, -104, 10, 10, light);
        line(0, -104, 5, -104, shade, 1.5);
        line(0, -104, 0, -111, shade, 1.5);
        for (let y = -82; y < -25; y += 17) rect(-3, y, 6, 11, shade);
        break;
      case 'victory':
      case 'obelisk': {
        const victory = style === 'victory';
        const length = victory ? 115 : 93;
        rect(-39, -7, 78, 7, dark);
        rect(-13, -31, 26, 24, wall);
        poly([[-8, -31], [-5, -length], [5, -length], [8, -31]], victory ? '#aa9678' : '#a5846f');
        line(-6, -33, -4, -length, edge, 1);
        if (victory) {
          rect(-8, -length - 4, 16, 5, edge);
          poly([[-6, -length - 4], [-6, -length - 14], [-19, -length - 22], [-7, -length - 20], [0, -length - 17],
            [5, -length - 14], [12, -length - 21], [11, -length - 13], [6, -length - 7], [6, -length - 4]], '#e4be6c');
          oval(0, -length - 20, 3, 4, '#e4be6c');
        } else {
          poly([[-5, -length + 1], [0, -length - 11], [5, -length + 1]], edge);
          for (const x of [-28, 27]) poly([[x - 11, -8], [x - 3, -14], [x + 2, -14], [x + 5, -20], [x + 8, -17], [x + 10, -8]], '#648882');
        }
        break;
      }
      case 'lighthouse':
        poly([[-45, 0], [-19, -12], [38, -12], [64, 0]], dark);
        poly([[-12, -9], [-7, -119], [7, -119], [12, -9]], '#a39f88');
        line(-6, -118, -11, -10, edge, 1.5);
        rect(-10, -132, 20, 11, '#7f967e');
        rect(-6, -130, 12, 7, '#e9bd73');
        cap(0, -131, 22, 8, shade);
        rect(-11, -122, 22, 4, dark);
        poly([[10, -129], [99, -143], [101, -125], [10, -125]], light + '26');
        for (let y = -102; y < -33; y += 18) rect(0, y, 3, 9, shade);
        break;
    }
  }

  function waterfrontLandmark(g, city, style) {
    const { wall, dark, shade, light, edge, rect, poly, oval, arch, line, facade } = landmarkInk(g, city);
    const colors = {
      pier: '#5e838a', lagoon: '#568b87', beach: '#6f9396', terminal: '#6a929a', fountain: '#7fa2ae',
      narrowboats: '#617f72', canal: '#597f72', locks: '#6d817c', sails: '#5a8393', darsena: '#637f88', bosphorus: '#68929b',
    };
    const water = colors[style];
    const canal = style === 'canal' || style === 'locks' || style === 'narrowboats';
    if (style === 'fountain') {
      for (const [x, w, h] of [[-89, 49, 74], [-34, 65, 93], [36, 57, 78]]) facade(x, -h, w, h * .63, 5, 3);
      for (const center of [-65, 53]) {
        oval(center, -12, 42, 11, water);
        oval(center, -15, 42, 10, edge, 1.6);
        for (let spray = -4; spray <= 4; spray++) {
          for (let i = 0; i < 8; i++) {
            rect(center + spray * i * .77, -18 - i * 5 + i * i * .48 + Math.abs(spray) * i * .39, 1.5, 1.5, '#d6ddd9');
          }
        }
      }
      return;
    }
    const basin = g.createLinearGradient(0, -59, 0, 0);
    basin.addColorStop(0, water + '00');
    basin.addColorStop(.24, water + 'ba');
    basin.addColorStop(1, water);
    poly([[-74, -59], [82, -59], [149, 0], [-149, 0]], basin);
    for (let i = 0; i < 24; i++) {
      const x = (36 * i + i * i * 7) % 231 - 118;
      const limit = Math.max(12, 56 - Math.abs(x) * .28);
      rect(x, -2 - (i * 13) % limit, 7 + i % 5 * 4, .5, i % 5 ? '#b7d4ca63' : light + 'a4');
    }
    if (canal || style === 'darsena') {
      for (const [x, w, h] of [[-132, 49, 79], [-81, 46, 62], [65, 60, 77]]) facade(x, -h, w, h - 40, 4, 2, '#8a655d');
      poly([[-143, -40], [-58, -45], [-81, 0], [-146, 0]], dark);
      poly([[66, -44], [145, -53], [147, 0], [91, 0]], dark);
      line(-61, -42, -81, 0, edge, 1.5);
      line(66, -44, 91, 0, edge, 1.5);
      if (style === 'locks') {
        line(-34, -54, -3, -47, '#c5afa0', 3);
        line(-3, -47, 25, -56, '#c5afa0', 3);
        for (const x of [-35, 25]) rect(x, -58, 2, 19, '#c5afa0');
      }
      if (style === 'canal') {
        rect(-64, -76, 110, 31, wall);
        arch(-9, -45, 74, 25, water);
        line(-65, -77, 47, -77, edge, 2);
      }
      for (const [x, y, w] of [[-30, -32, 44], [20, -14, 49]]) {
        poly([[x - w / 2, y - 2], [x + w / 2, y - 2], [x + w * .38, y + 5], [x - w * .39, y + 5]], '#3f4b51');
        rect(x - w * .27, y - 9, w * .54, 8, '#966055');
        for (let dx = -10; dx < 11; dx += 5) rect(x + dx, y - 6, 2, 2, light);
      }
    } else if (style === 'terminal' || style === 'pier') {
      const portWidth = style === 'terminal' ? 140 : 103;
      facade(-portWidth / 2, -94, portWidth, 54, style === 'terminal' ? 7 : 5, 3, '#778995');
      rect(-portWidth / 2 - 6, -96, portWidth + 12, 3, edge);
      for (const side of [-1, 1]) {
        const x = side * (style === 'terminal' ? 81 : 59);
        line(x, -11, x, -44, shade, 3);
        line(x, -42, x + side * 42, -54, edge, 2);
        line(x + side * 40, -53, x + side * 40, -35, edge, .5);
      }
      rect(-117, -42, 234, 5, dark);
    } else if (style === 'beach' || style === 'lagoon') {
      poly([[-147, -48], [-96, -49], [-43, -36], [28, -41], [99, -33], [149, -40], [146, -50], [109, -50],
        [47, -52], [-11, -59], [-110, -64], [-147, -60]], '#bf986f');
      if (style === 'beach') {
        for (const x of [-87, -44, 20, 65, 102]) {
          line(x, -44, x, -68, shade);
          poly([[x - 14, -63], [x, -72], [x + 13, -63]], '#a66458');
          line(x - 13, -63, x + 12, -63);
        }
      } else {
        for (const x of [-101, -70, -36, 29, 66, 104]) {
          line(x - 3, -53, x, -83 - x % 9, '#726858', 2);
          for (const end of [-13, -7, 8, 14]) line(x, -83 - x % 9, x + end, -76 - x % 9, '#628577', 2);
        }
      }
    } else {
      const bosphorus = style === 'bosphorus';
      for (const [i, x] of [-88, -48, -9, 35, 68, 106].entries()) {
        const y = -11 - (i % 3) * 11;
        line(x, y, x, y - 54 + i % 2 * 10, edge);
        if (bosphorus && i % 2 === 0) {
          rect(x - 15, y - 13, 29, 8, '#a49683');
          for (let dx = -11; dx < 13; dx += 4) rect(x + dx, y - 10, 2, 2, shade);
        } else {
          poly([[x + 1, y - 50], [x + 17, y - 10], [x + 1, y - 11]], '#b6a894');
          poly([[x - 1, y - 39], [x - 15, y - 9], [x - 1, y - 9]], '#958f8e');
        }
        poly([[x - 24, y - 6], [x + 23, y - 6], [x + 15, y], [x - 14, y]], dark);
      }
      if (!bosphorus) {
        rect(-126, -87, 11, 37, '#8e9b91');
        rect(-128, -92, 15, 7, light);
        rect(-133, -52, 37, 4, dark);
      }
    }
  }

  const LANDMARK_SPACING = 568;
  let landmarkRim;

  function lightLandmark(layer, city) {
    const { canvas, ctx, width, height } = layer;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const light = ctx.createLinearGradient(width * .32, 0, width * .73, height);
    light.addColorStop(0, city.moon + '4a');
    light.addColorStop(.42, city.moon + '10');
    light.addColorStop(.72, '#16213e15');
    light.addColorStop(1, '#161b2a46');
    box(ctx, light, 0, 0, width, height);
    ctx.restore();

    const rim = landmarkRim ??= surface(width, height);
    rim.ctx.globalCompositeOperation = 'source-over';
    rim.ctx.clearRect(0, 0, width, height);
    rim.ctx.drawImage(canvas, 0, 0, width, height);
    rim.ctx.globalCompositeOperation = 'source-in';
    box(rim.ctx, city.moon + '53', 0, 0, width, height);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(rim.canvas, -.5, -1, width, height);
    ctx.restore();
  }

  function landmarkLayer(index, mission) {
    const spec = missionLandmark(index, mission);
    let layer = landmarkFrames.get(spec);
    if (layer) landmarkFrames.delete(spec);
    else {
      if (landmarkFrames.size >= 2) landmarkFrames.delete(landmarkFrames.keys().next().value);
      layer = surface(304, 212);
      const city = cities[index];
      const { ctx } = layer;
      ctx.save();
      ctx.translate(layer.width / 2, layer.height);
      if (spec[1] === 'signature') signatureLandmark(ctx, index, city, 0, 0);
      else drawingLandmark(ctx, city, spec);
      ctx.restore();
      lightLandmark(layer, city);
    }
    landmarkFrames.set(spec, layer);
    return layer;
  }

  function drawMissionLandmark(g, index, mission, scroll, wave) {
    const layer = landmarkLayer(index, mission);
    const shift = Math.round((scroll * .38 + (wave - 1) * 21) * RASTER_SCALE) / RASTER_SCALE;
    const phase = ((shift % LANDMARK_SPACING) + LANDMARK_SPACING) % LANDMARK_SPACING;
    const width = Math.round(layer.width * 1.12);
    const height = Math.round(layer.height * 1.12);
    const left = WIDTH / 2 - width / 2 - phase;
    for (let x = left; x < WIDTH; x += LANDMARK_SPACING) {
      if (x + width > 0) g.drawImage(layer.canvas, x, 249 - height, width, height);
    }
  }

  function streetCrate(g, city, x, base, size) {
    const w = size * 1.28;
    const edge = city.trim;
    box(g, '#111927a0', x - 2, base - 1, w + 11, 2);
    polygon(g, city.middle, [[x, base - size], [x + w, base - size],
      [x + w + 5, base - size - 4], [x + 5, base - size - 4]]);
    polygon(g, '#141d2a', [[x + w, base - size], [x + w + 5, base - size - 4],
      [x + w + 5, base - 4], [x + w, base]]);
    box(g, city.near, x, base - size, w, size);
    box(g, edge + 'a7', x + .5, base - size + .5, w - 1, 1);
    box(g, edge + '93', x + 1, base - size + 1, 1, size - 2);
    box(g, '#1019259d', x + 3, base - size + 3, w - 6, size - 7);
    box(g, city.moon + '45', x + 3, base - 3, w - 6, .5);
    polygon(g, edge + '81', [[x + 2, base - 3], [x + 4, base - 3],
      [x + w - 2, base - size + 3], [x + w - 4, base - size + 3]]);
  }

  function streetFurniture(g, city, index) {
    const rng = random(993 + 101 * index);
    for (let x = 33; x < TILE - 40; x += 64 + Math.floor(rng() * 39)) {
      const tall = index === 0 || index === 3 || index === 5 || index === 7;
      const style = Math.floor(rng() * 4);
      if (style === 0) {
        streetCrate(g, city, x, STREET, 11);
        streetCrate(g, city, x + 10, STREET, 8);
        if (index === 6 || index === 1) streetCrate(g, city, x + 4, STREET - 10, 7);
      } else if (style === 1 && tall) {
        const pole = 33 + Math.floor(rng() * 9);
        box(g, '#161e2c', x, STREET - pole, 2, pole);
        box(g, city.trim, x, STREET - pole, .5, pole - 1);
        box(g, city.middle, x - 6, STREET - pole + 2, 14, 8);
        box(g, '#121d29', x - 5, STREET - pole + 3, 12, 6);
        box(g, city.light + '92', x - 3, STREET - pole + 5, 5, 1);
        box(g, city.moon + '75', x + 3, STREET - pole + 5, 2, 1);
        box(g, '#151e29', x - 3, STREET - 2, 7, 2);
      } else if (style === 2) {
        const plant = index % 3 !== 2;
        box(g, '#131c2a', x, STREET - 9, 15, 9);
        box(g, city.trim + 'bd', x - .5, STREET - 9, 16, 1.5);
        box(g, city.middle, x + 2, STREET - 7, 11, 1);
        if (plant) for (let n = 0; n < 18; n++) {
          const y = STREET - 8 - rng() * 12;
          box(g, n % 6 ? '#47695d' : '#829475', x + 2 + rng() * 11, y, 1 + rng() * 2, .5 + rng() * 2);
        }
      } else {
        for (let n = 0; n < 3; n++) {
          const post = x + n * 9;
          box(g, '#0f1825', post, STREET - 12, 2, 12);
          box(g, city.trim, post + .5, STREET - 11, .5, 9);
          box(g, city.light + '81', post - .5, STREET - 12, 3, .5);
        }
        polygon(g, city.near, [[x, STREET - 8], [x + 9, STREET - 5], [x + 18, STREET - 8],
          [x + 9, STREET - 6]]);
      }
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

  const surfaces = ['asphalt', 'stone', 'mosaic', 'cobble', 'rail', 'cobble', 'planks', 'rail', 'mosaic', 'stone'];

  function asphalt(g, city) {
    for (let x = 0; x < TILE; x += 78) {
      box(g, '#8a7c6856', x + 7, 37, 31, 1);
      box(g, '#101720b0', x + 13, 61, 25, 4);
      for (let i = 0; i < 6; i++) box(g, city.trim + 'a4', x + 14 + i * 4, 61.5, .5, 3);
    }
  }

  function paving(g, city, narrow) {
    for (let y = 9, row = 0; y < 74; y += 6 + row * .9, row++) {
      const stride = (narrow ? 12 : 23) + row * 4;
      box(g, city.trim + '49', 0, y, TILE, .5);
      box(g, '#121725a0', 0, y + .5, TILE, .5);
      for (let x = (row % 2 - 1) * stride * .5; x < TILE; x += stride) {
        polygon(g, '#11172375', [[x, y + .5], [x + 1, y + .5], [x + 5, y + 6 + row * .9], [x + 4, y + 6 + row * .9]]);
        box(g, city.moon + '24', x + 6, y + 2.5, 7 + row, .5);
      }
    }
  }

  function rails(g, city) {
    for (const y of [26, 42]) {
      box(g, '#141921', 0, y, TILE, 3);
      box(g, city.trim + 'af', 0, y, TILE, 1);
      box(g, city.light + '50', 0, y + .5, TILE, .5);
    }
    for (let x = 1; x < TILE; x += 29) {
      box(g, '#111b2788', x, 20, 2.5, 29);
      box(g, city.trim + '62', x, 32, 2.5, 5);
      box(g, city.light + 'a7', x + 1, 41, .5, 1);
    }
  }

  function mosaic(g, city) {
    paving(g, city, false);
    for (let x = 8; x < TILE - 30; x += 46) {
      const y = 37;
      polygon(g, city.trim + '65', [[x, y], [x + 11, y - 4.5], [x + 24, y], [x + 11, y + 5.5]]);
      polygon(g, city.light + '41', [[x + 6, y], [x + 11, y - 2], [x + 18, y], [x + 11, y + 2]]);
    }
  }

  function planks(g, city) {
    for (let y = 7, row = 0; y < 75; y += 5 + row * 1.2, row++) {
      box(g, '#101622af', 0, y, TILE, 1);
      box(g, city.moon + '29', 0, y + 1, TILE, .5);
      for (let x = (row % 2) * 55; x < TILE; x += 112) {
        box(g, city.light + '52', x + 5, y + 2, 1, 1);
        box(g, '#111520a0', x + 7, y + 1, 1, 4 + row);
        box(g, city.trim + '4a', x + 11, y + 3, 37, .5);
      }
    }
  }

  function groundDetail(g, city, index, rng) {
    const wet = [0, 1, 3, 5, 6, 9].includes(index);
    for (let i = 0; i < 106; i++) {
      const x = rng() * TILE;
      const y = 10 + rng() * 63;
      const w = 3 + rng() * (y * .54);
      const colors = [city.trim + '7e', city.near + 'bd', '#1119259a', city.moon + '3f'];
      const color = colors[i % colors.length];
      if (i % 5 === 0 && wet) {
        polygon(g, '#162c467d', [[x, y], [x + w * .24, y - 2], [x + w * .74, y - 2],
          [x + w, y + 1], [x + w * .75, y + 2], [x + w * .16, y + 2]]);
        box(g, city.moon + '6f', x + w * .14, y, w * .58, .5);
        box(g, city.trim + 'af', x + w * .44, y + 1, w * .36, .5);
      } else {
        box(g, color, x, y, w, i % 4 ? .5 : 1);
        box(g, colors[(i + 1) % colors.length], x + w * .35, y + .5, w * .58, .5);
      }
    }
    for (let x = 40; x < TILE - 22; x += 132 + Math.round(rng() * 29)) {
      const y = 6 + Math.round(rng() * 22);
      box(g, '#0f182596', x + 1, y + 1, 17, 4);
      box(g, city.trim + '8f', x, y, 16, 4);
      box(g, '#111a28', x + .5, y + .5, 15, 3);
      for (let dx = 1; dx < 15; dx += 2) box(g, city.trim, x + dx, y + 1, .5, 2);
      box(g, city.moon + '56', x, y, 16, .5);
    }
  }

  function streetSurface(g, city, index, rng) {
    const street = g.createLinearGradient(0, 0, 0, 80);
    street.addColorStop(0, city.near);
    street.addColorStop(.24, city.trim);
    street.addColorStop(.52, city.near);
    street.addColorStop(1, '#161b25');
    box(g, street, 0, 0, TILE, 80);
    box(g, city.moon + '78', 0, 0, TILE, .5);
    box(g, city.trim, 0, .5, TILE, 1.5);
    box(g, '#10151dae', 0, 5, TILE, 1.5);
    switch (surfaces[index]) {
      case 'rail': rails(g, city); break;
      case 'mosaic': mosaic(g, city); break;
      case 'stone': paving(g, city, false); break;
      case 'cobble': paving(g, city, true); break;
      case 'planks': planks(g, city); break;
      default: asphalt(g, city);
    }
    groundDetail(g, city, index, rng);
    for (let i = 0; i < 410; i++) {
      const y = 8 + rng() * 65;
      box(g, i % 4 ? city.moon + '23' : '#0a121e8a', rng() * (TILE - 12), y,
        1 + rng() * (1 + y * .065), i % 7 ? .5 : 1);
    }
  }

  function lowerForeground(g, city, index, rng, width) {
    const seaWall = index === 1 || index === 6 || index === 9;
    for (let x = 16; x < width; x += 101 + index * 6) {
      // Only foreground silhouettes below the gameplay floor. Their faster
      // travel keeps the route silhouettes and combat silhouettes unobstructed.
      const diagonal = rng() > .54 ? 6 : -6;
      box(g, '#0f1621', x - 5, 17, 16, 20);
      box(g, city.near, x - 5, 17, 14, 2);
      polygon(g, '#151c26', [[x, 17], [x + 5, 17], [x + 5 + diagonal, 2], [x + diagonal, 2]]);
      box(g, city.trim + 'a0', x + diagonal, 2, 6, 1.5);
      if (seaWall) {
        polygon(g, '#18232de0', [[x + 12, 21], [x + 40, 14], [x + 70, 18], [x + 70, 24], [x + 12, 26]]);
        box(g, city.near, x + 17, 21, 28, .5);
      }
    }
  }

  function lightWell(g, city, x, y) {
    const glow = g.createRadialGradient(x, y, 2, x, y, 36);
    glow.addColorStop(0, city.light + '60');
    glow.addColorStop(.45, city.light + '1a');
    glow.addColorStop(1, city.light + '00');
    box(g, glow, x - 36, y - 36, 72, 72);
    polygon(g, city.light + '1b', [[x - 3, y], [x + 4, y], [x + 18, STREET], [x - 19, STREET]]);
  }

  function skylineBand(top) {
    const layer = surface(TILE, STREET - top);
    layer.top = top;
    layer.ctx.translate(0, -top);
    return layer;
  }

  function buildLayers(index) {
    const city = cities[index];
    const sky = surface(WIDTH, STREET);
    const clouds = surface(TILE, 184);
    // Trim fully transparent rows before storing the broad skyline tiles.
    const back = skylineBand(136);
    const middle = skylineBand(132);
    const near = skylineBand(149);
    const front = surface(TILE, 80);
    const low = surface(TILE, 24);
    const farG = back.ctx;
    const midG = middle.ctx;
    const nearG = near.ctx;
    const rng = random(19183 + index * 9353);

    fillSky(sky.ctx, city, index);
    fillClouds(clouds.ctx, city, index, rng);
    for (let i = 0; i < 42; i++) {
      const x = i * 31;
      const h = 25 + rng() * 55;
      if (climates[index].ridge) {
        const points = [[x, 249], [x + 30, 240 - h], [x + 77, 247 - h * .71], [x + 141, 249]];
        polygon(farG, city.far, points);
        polygon(farG, city.moon + '36', [points[0], points[1], [x + 45, 247 - h * .72], [x + 42, 249]]);
        polygon(farG, city.middle + '72', [[x + 30, 240 - h], [x + 43, 251 - h * .61],
          [x + 68, 249 - h * .52], [x + 97, 249], [x + 64, 249]]);
      } else {
        building(farG, city, x, 256, 21 + rng() * 20, h, city.far, rng, false);
      }
    }
    box(farG, city.far, 0, 247, TILE, 33);
    horizonHaze(farG, city, 169, STREET, '79');

    for (let i = 0; i < 23; i++) {
      const x = 5 + i * 56;
      const h = 19 + rng() * (index === 0 ? 64 : 48);
      building(midG, city, x, 260, 31 + rng() * 28, h, city.middle, rng, false);
    }
    box(midG, city.middle, 0, 248, TILE, 32);
    horizonHaze(midG, city, 199, STREET, '41');

    for (let i = 0; i < 18; i++) {
      const x = 4 + i * 72;
      const landmarkGap = (i >= 4 && i <= 8) || (i >= 13 && i <= 16);
      const h = landmarkGap ? 15 + rng() * 16 : 43 + rng() * 45;
      building(nearG, city, x, STREET, 37 + rng() * 32, h, city.near, rng, true);
    }
    for (const x of [126, 356, 562, 796, 1002, 1218]) streetDetail(nearG, city, x, STREET);
    for (let i = 0; i < 10; i++) {
      const x = 14 + i * 127 + rng() * 28;
      if (i % 3) {
        lightWell(nearG, city, x + 16, STREET - 46);
        lamps(nearG, x, STREET, '#1b2029', city.light);
        box(nearG, city.trim + '99', x, STREET - 44, .5, 31);
      } else {
        box(nearG, city.near, x, 250, 33, 30);
        box(nearG, city.trim, x, 250, 32, 3);
        box(nearG, city.trim + '80', x + 4, 260, 24, 2);
        box(nearG, city.moon + '68', x + 2, 250, 28, .5);
      }
    }

    streetFurniture(nearG, city, index);
    streetSurface(front.ctx, city, index, rng);
    lowerForeground(low.ctx, city, index, rng, TILE);
    return { sky, clouds, back, middle, near, front, low };
  }

  function tiled(g, layer, x, y) {
    const { canvas, width, height } = layer;
    const snapped = Math.floor(x * RASTER_SCALE) / RASTER_SCALE;
    const offset = ((snapped % width) + width) % width;
    const head = Math.min(WIDTH, width - offset);
    g.drawImage(canvas, offset * RASTER_SCALE, 0, head * RASTER_SCALE, canvas.height,
      0, y, head, height);
    if (head < WIDTH) {
      const tail = WIDTH - head;
      g.drawImage(canvas, 0, 0, tail * RASTER_SCALE, canvas.height, head, y, tail, height);
    }
  }

  function background(g, { city = 0, mission = 1, wave = 1, scroll = 0, clock = 0, defense = false, reduced = false, illustrated = false } = {}) {
    if (illustrated && window.TemplarScenery?.draw(g, { city, mission, wave, scroll, defense, reduced })) return true;
    const index = cities[city] ? city : 0;
    let layers = frames.get(index);
    // Keep the active city and the most recently viewed neighbor only.
    if (layers) frames.delete(index);
    else {
      if (frames.size >= 2) frames.delete(frames.keys().next().value);
      layers = buildLayers(index);
    }
    frames.set(index, layers);
    const { sky, clouds, back, middle, near, front, low } = layers;
    const district = defense ? (wave - 1) * 163 + (mission - 1) * 111 : (mission - 1) * 111;
    const offset = scroll + district;
    const atmosphere = reduced ? 0 : clock;
    g.drawImage(sky.canvas, 0, 0, sky.width, sky.height);
    tiled(g, clouds, offset * .06 + atmosphere * 1.5, 0);
    tiled(g, back, offset * .16, back.top);
    tiled(g, middle, offset * .37, middle.top);
    drawMissionLandmark(g, index, mission, scroll, wave);
    tiled(g, near, offset * .71, near.top);
    tiled(g, front, offset, STREET);
    tiled(g, low, offset * 1.22, 336);
    const fleck = cities[index].light;
    for (let i = 0; i < 23; i++) {
      const x = ((32 + i * 67 + atmosphere * (10 + i % 5) - offset * .42) % WIDTH + WIDTH) % WIDTH;
      const y = (73 + i * 37 + Math.sin(atmosphere + i) * 10) % 269;
      box(g, fleck + (i % 6 ? '67' : 'bd'), x, y, i % 6 ? .5 : 1.5, .5);
    }
  }

  function obstacles(city, mission, wave, runSeed = 0) {
    const rng = random((city + 1) * 130193 + mission * 719 + wave * 3739 + runSeed * 8719);
    const severity = Math.min(7, Math.floor(city / 2) + Math.floor(mission / 3) + Math.floor(wave / 3));
    const routeId = operation(city, mission)[2];
    const { modules, spacing, rise, trim, deck } = routes[routeId];
    const scene = window.TemplarScenery?.scene(city, mission);
    const route = [];
    let lastModule = -1;
    while (route.length < obstaclesPerRoute) {
      let moduleIndex = Math.floor(rng() * modules.length);
      if (moduleIndex === lastModule) moduleIndex = (moduleIndex + 1) % modules.length;
      lastModule = moduleIndex;
      const module = modules[moduleIndex];
      for (let j = 0; j < module.length && route.length < obstaclesPerRoute; j++) {
        const index = route.length;
        let type = module[j];
        const firstStep = index === 0 && wave === 1;
        const followsSpike = type === 'spike' && route[index - 1]?.type === 'spike';
        if (firstStep || followsSpike) type = 'step';
        let x = 180 + index * 109 + spacing[j] + Math.floor(rng() * 15);
        let width;
        let height;
        switch (type) {
          case 'spike':
            width = 30 + Math.floor(rng() * 11);
            height = 17 + Math.floor(rng() * 6) + severity;
            break;
          case 'platform':
            width = 70 + (routeId === 'docks' ? 7 : 0) + Math.floor(rng() * 16);
            height = Math.min(59, 49 + rise[j] + Math.floor(rng() * 8) + severity);
            break;
          default:
            width = 54 + Math.floor(rng() * 16);
            height = 27 + Math.floor(rng() * 12) + severity;
        }
        const prop = { x, type, width, height, trim, deck };
        if (scene) {
          prop.city = city;
          prop.missionSlot = scene.slot;
          if (type === 'spike') prop.trap = scene.trap;
          else {
            const ratio = window.TemplarObstacleArt?.ratio(city, scene.slot, type);
            if (ratio > 0) prop.height = Math.min(height, Math.max(19, Math.round(width / ratio)));
          }
        }
        const previous = route[index - 1];
        if (previous && previous.type !== 'spike' && type !== 'spike' && (index % 5 === 2 || index % 5 === 3)) {
          prop.x = previous.x + (previous.width + prop.width) / 2 - 2;
          if (index % 5 === 3) prop.height = Math.min(prop.height, previous.height + 5);
        }
        if (previous) {
          const gap = previous.type === 'spike' || type === 'spike' ? 28 : -2;
          prop.x = Math.max(prop.x, previous.x + (previous.width + prop.width) / 2 + gap);
        }
        if (previous && previous.type !== 'spike' && type !== 'spike' && index % 5 === 3 && prop.x - previous.x <= (prop.width + previous.width) / 2 + 2) {
          prop.stack = Math.min(20, Math.max(12, 72 - prop.height));
          prop.height = Math.min(72, prop.height + prop.stack);
        }
        route.push(prop);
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
    const count = 4 + Math.floor((wave - 1) / 2);
    const scene = window.TemplarScenery?.scene(city, mission);
    return candidates.sort((a, b) => a.order - b.order).slice(0, count)
      .sort((a, b) => a.x - b.x).map(({ x }) => ({ x, phase: 'idle', timer: 0,
        ...(scene ? { city, missionSlot: scene.slot } : {}) }));
  }

  function drawMine(g, mine, x, clock, reduced) {
    if (x < -65 || x > WIDTH + 65) return;
    if (mine.phase === 'spent') {
      box(g, '#34303a', x - 11, STREET - 2, 22, 3);
      if (mine.timer <= 0) return;
      const t = Math.max(0, Math.min(1, 1 - mine.timer / .85));
      const size = 10 + 39 * Math.sin(Math.min(1, t * 2.8) * Math.PI / 2);
      const cy = STREET - size * .72 - t * 8;
      const palette = ['#19141c','#64232a','#b83924','#ef681c','#ffad25','#ffe54b','#fff8c4'];
      g.save();
      g.globalAlpha = t > .72 ? (1-t)/.28 : 1;
      const pixel = 3;
      for(let iy=-18;iy<=18;iy++) for(let ix=-18;ix<=18;ix++){
        const px=ix*pixel, py=iy*pixel;
        if(cy+py>STREET+2) continue;
        const angle=Math.atan2(py,px);
        const edge=1+.13*Math.cos(angle*5+t*4)+.09*Math.sin(angle*9-1);
        const d=Math.hypot(px,py*1.04)/(size*edge);
        const noise=Math.sin(ix*17.3+iy*9.1+Math.floor(t*9)*2)*.07;
        if(d+noise>1)continue;
        let c=Math.max(0,Math.min(6,Math.floor((1-d+noise)*7)));
        if(t>.46)c=Math.max(0,c-Math.floor((t-.46)*12));
        box(g,palette[c],Math.round(x+px),Math.round(cy+py),pixel,pixel);
      }
      if(!reduced) for(let j=0;j<18;j++){
        const angle=Math.PI*(.08+j*.84/17), reach=12+t*(42+(j%4)*9);
        const px=x+Math.cos(angle)*reach,py=STREET-Math.sin(angle)*reach+t*t*15;
        box(g,j%3===0?'#fff1a0':'#ed6926',Math.round(px),Math.round(py),j%3+2,2);
      }
      if(t>.4)for(let j=0;j<7;j++){
        const r=5+Math.floor(t*9), px=x+(j-3)*9+Math.sin(j*4)*7,py=STREET-24-t*44-(j%3)*8;
        g.globalAlpha=(1-t)*.65;
        box(g,'#38313a',Math.round(px-r),Math.round(py-r),r*2,r*2);
        box(g,'#59505a',Math.round(px-r+3),Math.round(py-r),r,3);
      }
      g.restore();
      return;
    }
    const warning = mine.phase === 'warning';
    if (!window.TemplarObstacleArt?.draw(g, mine.city, mine.missionSlot, 'mine', x, STREET, 18, 19, mine.phase)) {
      box(g, '#171820', x - 11, STREET - 4, 22, 5);
      box(g, '#523548', x - 8, STREET - 8, 16, 5);
      box(g, '#a66c6f', x - 5, STREET - 10, 10, 2);
      box(g, warning ? '#fff1aa' : '#f07176', x - 2, STREET - 8, 4, 4);
    }
    if (!warning) return;
    const glow = reduced || Math.sin(clock * 39) > 0;
    box(g, glow ? '#ff8b67' : '#a65351', x - 51, STREET + 3, 102, 2);
    box(g, '#1b1624', x - 12, STREET - 32, 24, 12);
    box(g, '#7b3c48', x - 10, STREET - 27, 20, 3);
    box(g, '#fcb974', x - 10, STREET - 27, Math.max(1, Math.round(20 * (1 - mine.timer / .48))), 3);
  }

  function drawObstacle(g, o, x, clock = 0, reduced = false) {
    if (x + o.width / 2 < 0 || x - o.width / 2 > WIDTH) return;
    const left = Math.round(x - o.width / 2);
    const width = o.width;
    const y = STREET - o.height;
    const phase = o.trapPhase ?? 'idle';
    const profile = window.TemplarTraps?.describe(o);
    if (o.stack) {
      box(g, '#252d36', left, STREET - o.stack, width, o.stack);
      box(g, o.deck ?? '#58616c', left + 2, STREET - o.stack + 2, width - 4, o.stack - 4);
      for (let k = 6; k < width - 4; k += 13) box(g, '#303943', left + k, STREET - o.stack + 3, 2, o.stack - 6);
      box(g, o.trim ?? '#939a91', left, STREET - o.stack, width, 2);
    }
    const drawn = window.TemplarObstacleArt?.draw(g, o.city, o.missionSlot, o.type, x, STREET - (o.stack || 0), width, o.height - (o.stack || 0), phase);
    if (profile) {
      if (!drawn) {
        const raised = phase === 'active' ? o.height : phase === 'warning' ? 8 : 4;
        box(g, '#25222a', left, STREET - raised, width, raised);
        box(g, profile.color, left + 1, STREET - raised, width - 2, 1);
      }
      if (phase === 'warning' || phase === 'active') {
        box(g, phase === 'active' ? profile.color : '#f0a75c', left, STREET + 2, width, 2);
        if (phase === 'warning') {
          const progress = 1 - Math.max(0, Math.min(1, (o.trapUntil - clock) / profile.warning));
          box(g, '#1d1923', x - 11, y - 11, 22, 5);
          box(g, '#f2bb79', x - 10, y - 10, Math.max(1, Math.round(20 * progress)), 3);
        } else if (!reduced && o.trap === 'electric') {
          const spark = left + (Math.floor(clock * 41) * 7) % Math.max(1, width - 8);
          polygon(g, '#d4f7ff', [[spark, y + 6], [spark + 6, y], [spark + 3, y + 5], [spark + 7, y + 4], [spark + 1, y + 11]]);
        }
      }
      return;
    }
    if (drawn) return;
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
    const depth = o.height;
    box(g, '#1b242e', left - 2, y + 2, width + 4, depth - 1);
    box(g, o.deck ?? '#58616c', left, y, width, depth);
    box(g, o.trim ?? '#939a91', left, y, width, 2);
    box(g, '#272f3a', left, y + depth - 3, width, 3);
    for (let j = 6; j < width - 3; j += 12) {
      box(g, '#3c4753', left + j, y + 4, 2, depth - 6);
      if (o.type === 'platform') box(g, '#c89953', left + j + 3, y + 4, 5, 2);
    }
    box(g, '#39434b', left + 3, y + 8, width - 6, 2);
    box(g, '#c29c61', left + 2, y + 3, 4, 2);
    box(g, '#c29c61', left + width - 6, y + 3, 4, 2);
  }

  return { cities, wavesPerMission, travelEnd, briefing, background, obstacles, mines, drawMine, drawObstacle };
})();
