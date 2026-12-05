# TEMPLAR · The Last Crusade

Juego 2D original de acción lateral y defensa táctica. La campaña Alpha 0.11 contiene diez ciudades, cien misiones y siete hordas por misión.

[Jugar en GitHub Pages](https://veliasvh3-a11y.github.io/templar-game/) · [Cambios y verificación](docs/alpha-0.11.md)

## Jugar

En pantalla táctil, mantén pulsadas las flechas y combina el movimiento con **Saltar** o **Fuego**. Con teclado, usa **←**/**→** para moverte, **↑** para saltar, **espacio** para disparar y **Esc** para pausar. Si el navegador bloquea el audio hasta el primer gesto, el menú de pausa incluye **Probar audio**.

En la tienda puedes reclutar hasta dos acompañantes y siete apoyos. Cada arma se compra y se equipa por soldado. Al llegar a un puesto de defensa, toca un apoyo y después su nueva casilla en la cuadrícula. Cada horda reutiliza el escuadrón adquirido. Si pierdes un apoyo en combate, vuelve a estar disponible para la siguiente horda.

Las monedas recogidas sirven para activar escudo, dron o ataque aéreo. El saldo sin gastar va al tesoro al completar la misión. Escuadrón, armamento, formación y campaña se guardan en el navegador. Salir de una misión devuelve a campaña y conserva las compras, pero reinicia esa misión.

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
