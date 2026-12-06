# TEMPLAR · The Last Crusade

Juego 2D original de acción lateral y defensa táctica. La campaña Alpha 0.25 contiene diez ciudades, cien misiones y siete hordas por misión.

[Jugar en GitHub Pages](https://veliasvh3-a11y.github.io/templar-game/) · [Cambios y verificación](docs/alpha-0.25.md) · [Créditos de música](docs/music-credits.md)

La escena se dibuja a 1280 × 720 con escenarios y personajes redibujados para esa resolución. El fondo cambia con cada misión y el informe previo identifica el lugar emblemático que aparece.

## Jugar

En pantalla táctil, mantén pulsadas las flechas y combina el movimiento con **Saltar** o **Fuego**. Con teclado, usa **←**/**→** para moverte, **↑** para saltar, **F** para disparar y **Esc** para pausar y **1**, **2** o **3** para escudo, dron o apoyo aéreo. El comandante y los acompañantes disparan solo al pulsar o mantener **F**, **Fuego** o el botón de disparo del mando. Los apoyos estacionarios disparan por su cuenta. Si el navegador bloquea el audio hasta el primer gesto, el menú de pausa incluye **Probar audio**.

En la tienda puedes reclutar hasta dos acompañantes y siete apoyos. Cada arma se compra y se equipa por soldado. Al llegar a un puesto de defensa, toca un apoyo y después su nueva casilla en la cuadrícula. Los apoyos desplegados que sobreviven pueden volver a usarse en la siguiente horda.

Los recorridos incluyen bombas de proximidad. La luz y la señal en el suelo avisan antes de que estallen.

Durante el despliegue puedes comprar y colocar refuerzos. Los apoyos pierden salud y, si caen, quedan fuera hasta la próxima misión.

Las monedas recogidas sirven para activar escudo, dron, ataque aéreo o bendición. La bendición cuesta 150 monedas y recupera toda la salud del comandante. Las monedas de la misión se pueden acumular sin tope. El saldo sin gastar va al tesoro al completar la misión. Escuadrón, armamento, formación y campaña se guardan en el navegador. Los puntos de control se guardan al llegar a cada despliegue y al iniciar el recorrido de la siguiente horda. Para recuperarlos, selecciona la misión y pulsa **Retomar horda**. Cada victoria registra medalla y marcas personales; solo el saldo sin gastar se deposita en el tesoro.

En **Ajustes de juego** puedes ajustar por separado el volumen general, el canto gregoriano, el ambiente y los subtítulos de alertas y la intensidad de efectos. También puedes habilitar el mando con mapeo estándar. Los controles táctiles y de teclado siguen disponibles.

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

GitHub Actions ejecuta ambos proyectos de Playwright por separado. El acceso de pruebas al estado del juego solo se activa en localhost con `?qa=1`.
