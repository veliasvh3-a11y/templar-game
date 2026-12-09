# TEMPLAR · The Last Crusade

Juego 2D original de acción lateral y defensa táctica. La campaña Alpha 0.59 contiene diez ciudades, tres misiones por ciudad y cinco hordas por misión. La tercera misión de cada ciudad termina con un jefe final propio, dibujado con su hoja de sprites. Entre una ciudad y la siguiente, la escuadra cruza el cielo en un vuelo de combate.

[Jugar en GitHub Pages](https://veliasvh3-a11y.github.io/templar-game/) · [Cambios y verificación](docs/alpha-0.59.md) · [Alpha 0.58](docs/alpha-0.58.md) · [Créditos de música](docs/music-credits.md)

La escena se dibuja a 1280 × 720 con las ilustraciones y hojas de sprites entregadas para el juego. El fondo cambia con cada misión y el informe previo identifica el lugar emblemático que aparece.

## Jugar

En pantalla táctil, mantén pulsadas las flechas y combina el movimiento con **Saltar** o **Fuego**. Con teclado, usa **←**/**→** para moverte, **↑** para saltar, **F** para disparar y **Esc** para pausar y **1**, **2** o **3** para escudo, dron o apoyo aéreo. El comandante y los acompañantes disparan solo al pulsar o mantener **F**, **Fuego** o el botón de disparo del mando. Los apoyos estacionarios disparan por su cuenta. Si el navegador bloquea el audio hasta el primer gesto, el menú de pausa incluye **Probar audio**.

En la tienda puedes reclutar hasta dos acompañantes y siete apoyos. En la tienda preparas el armamento para una sola misión. Todos parten con fusil y las mejoras se compran por soldado. Al llegar a un puesto de defensa, toca un apoyo y después su nueva casilla en la cuadrícula. Los apoyos desplegados que sobreviven pueden volver a usarse en la siguiente horda.

Cada recorrido tiene 24 obstáculos, minas de proximidad y más demonios voladores. La luz y la señal en el suelo avisan antes de que estallen las minas.

Durante el despliegue puedes comprar y colocar refuerzos. Los apoyos pierden salud y, si caen, puedes reponerlos en el siguiente despliegue. La reposición cuesta 15 monedas y conserva su armamento. Se cobra primero del saldo de la misión. Si falta alguna moneda, se toma del tesoro.

Al ganar la tercera misión de una ciudad, **Volar a** lleva a la escuadra a la siguiente en un vuelo de unos dos minutos y medio con vista cenital. Pilotas la nave Templar I junto a una nave de escolta. Muévete con las flechas o WASD, dispara con **F** y esquiva con **Espacio** o **Shift**. **5** lanza la **Triple Cruz** cuando está cargada. En pantalla táctil, usa las flechas, **Fuego**, **Esquivar** y **Triple Cruz**. Con mando, la cruceta o el stick mueven, **X** dispara, **A** esquiva y **View** lanza la Triple Cruz. Cada vuelo se juega una vez y sus monedas van al tesoro. Si derriban al comandante, puedes reintentarlo gratis.

Durante una horda puedes activar la **Intervención celestial** una vez gratis por misión con su botón, con **5** en teclado o con **View** en un mando estándar.

Las monedas recogidas sirven para activar escudo, dron, ataque aéreo o bendición. La bendición cuesta 99 monedas y recupera toda la salud del comandante. Las monedas de la misión se pueden acumular sin tope. El saldo sin gastar va al tesoro al completar la misión. Escuadrón, armamento, formación y campaña se guardan en el navegador. Los puntos de control se guardan al llegar a cada despliegue y al iniciar el recorrido de la siguiente horda. Para recuperarlos, selecciona la misión y pulsa **Retomar horda**. Tras una derrota, retomar cuesta 35 monedas del tesoro. El tercer reintento pagado de una misma misión reinicia esa ciudad desde su primera misión. Cada victoria registra medalla y marcas personales; solo el saldo sin gastar se deposita en el tesoro.

En **Ajustes de juego** puedes ajustar los volúmenes general y musical. Allí también puedes activar o desactivar la percusión de combate, el ambiente y los subtítulos de alertas, reducir los efectos visuales o habilitar el mando con mapeo estándar.

## Desarrollo

Sirve el directorio por HTTP. La aplicación no tiene compilación ni dependencias de ejecución.

```sh
python3 -m http.server 4173
```

Para ejecutar las pruebas automatizadas de Chromium y WebKit con perfiles táctiles de iPad, instala las dependencias de desarrollo y los dos navegadores de Playwright.

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm test
```

GitHub Actions ejecuta ambos proyectos de Playwright por separado. El acceso de pruebas al estado del juego solo se activa en localhost con `?qa=1`. Con él, `templarQA.spawnBoss(ciudad)` planta en combate al jefe final de una ciudad (0–9).

Los jefes finales se leen de `assets/bosses/bossNN.webp` y `bossNN.json`. Tras cambiar un manifiesto, `node tools/embed-boss-manifests.cjs` actualiza la copia embebida `boss-manifests.js`, que solo se usa cuando el navegador no puede leer el JSON (por ejemplo, con `file://`).
